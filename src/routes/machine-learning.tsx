import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Brain, Loader2, Play, Target, TrendingUp } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { EmptyState } from "@/components/empty-state";
import { MetricCard, PageHeader, Panel } from "@/components/primitives";
import { formatNumber, type Dataset } from "@/lib/air-quality";
import { useData } from "@/lib/data-context";
import { buildTrainingData, interpretR2, trainModels, type TrainingOutput } from "@/lib/ml";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/machine-learning")({
  head: () => ({
    meta: [
      { title: "Machine Learning — Air Quality Analytics" },
      {
        name: "description",
        content: "Train and compare regression models in your browser on air quality data.",
      },
      { property: "og:title", content: "Machine Learning — Air Quality Analytics" },
      {
        property: "og:description",
        content: "Train and compare regression models in your browser on air quality data.",
      },
    ],
  }),
  component: MLRoute,
});

function MLRoute() {
  const { dataset, status } = useData();
  if (status !== "ready" || !dataset) return <EmptyState />;
  return <MachineLearning dataset={dataset} />;
}

const selectStyles =
  "rounded-xl border bg-card px-3 py-2 text-sm font-medium text-foreground shadow-soft focus:outline-none focus:ring-2 focus:ring-ring";

function MachineLearning({ dataset }: { dataset: Dataset }) {
  const numeric = dataset.numericColumns;
  const [target, setTarget] = useState(numeric[numeric.length - 1]);
  const [output, setOutput] = useState<TrainingOutput | null>(null);
  const [training, setTraining] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const features = useMemo(() => numeric.filter((c) => c !== target), [numeric, target]);

  const run = () => {
    setTraining(true);
    setErr(null);
    setOutput(null);
    setTimeout(() => {
      try {
        const data = buildTrainingData(dataset, features, target);
        if (!data) {
          setErr("Not enough valid (non-missing) rows to train. Try a different target.");
          setTraining(false);
          return;
        }
        setOutput(trainModels(data));
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Training failed.");
      } finally {
        setTraining(false);
      }
    }, 50);
  };

  if (numeric.length < 2) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Modeling" title="Machine Learning" />
        <Panel>
          <p className="text-muted-foreground">Need at least two numeric columns to train models.</p>
        </Panel>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Modeling"
        title="Automated Machine Learning"
        description="Train Linear Regression, Decision Tree and Random Forest models in your browser and compare their accuracy."
      />

      <Panel title="Model Configuration" description="Choose what the models should predict">
        <div className="flex flex-wrap items-end gap-4">
          <label className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
            Target variable
            <select className={selectStyles} value={target} onChange={(e) => setTarget(e.target.value)}>
              {numeric.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <button
            onClick={run}
            disabled={training}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-soft transition hover:opacity-90 disabled:opacity-60"
          >
            {training ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
            {training ? "Training…" : "Train models"}
          </button>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <MetricCard icon={Target} label="Target" value={target} accent="primary" />
          <MetricCard icon={Brain} label="Features used" value={features.length} accent="accent" />
          <MetricCard icon={TrendingUp} label="Numeric columns" value={numeric.length} accent="chart-3" />
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">Features:</span>{" "}
          {features.slice(0, 6).join(", ")}
          {features.length > 6 ? ` … +${features.length - 6} more` : ""}
        </p>
        {err ? <p className="mt-3 text-sm text-destructive">{err}</p> : null}
      </Panel>

      {output ? <Results output={output} target={target} /> : null}
    </div>
  );
}

function Results({ output, target }: { output: TrainingOutput; target: string }) {
  const { results, bestName, predictionsByModel, data, featureImportance } = output;
  const best = results.find((r) => r.name === bestName)!;

  const scatter = data.yTest.map((y, i) => ({ x: y, y: predictionsByModel[bestName][i] }));
  const residuals = data.yTest.map((y, i) => ({
    x: predictionsByModel[bestName][i],
    y: y - predictionsByModel[bestName][i],
  }));
  const minY = Math.min(...data.yTest);
  const maxY = Math.max(...data.yTest);

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard icon={Brain} label="Best Model" value={bestName} accent="primary" />
        <MetricCard label="R² Score" value={formatNumber(best.r2, 4)} hint={interpretR2(best.r2)} accent="accent" />
        <MetricCard label="MAE" value={formatNumber(best.mae, 4)} accent="chart-3" />
        <MetricCard label="RMSE" value={formatNumber(best.rmse, 4)} accent="chart-4" />
      </div>

      <Panel title="Model Performance Comparison" description={`Trained on ${data.XTrain.length.toLocaleString()} samples, tested on ${data.XTest.length.toLocaleString()}`}>
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/60 text-left">
                {["Model", "R² Score", "MAE", "MSE", "RMSE"].map((h) => (
                  <th key={h} className="px-3 py-2.5 font-semibold text-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {results.map((r) => (
                <tr key={r.name} className={cn("border-t", r.name === bestName ? "bg-primary/5" : "even:bg-muted/30")}>
                  <td className="px-3 py-2 font-medium text-foreground">
                    {r.name}
                    {r.name === bestName ? <span className="ml-2 rounded-full bg-primary/15 px-2 py-0.5 text-xs text-primary">best</span> : null}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">{formatNumber(r.r2, 4)}</td>
                  <td className="px-3 py-2 text-muted-foreground">{formatNumber(r.mae, 4)}</td>
                  <td className="px-3 py-2 text-muted-foreground">{formatNumber(r.mse, 4)}</td>
                  <td className="px-3 py-2 text-muted-foreground">{formatNumber(r.rmse, 4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Actual vs Predicted" description={`${bestName} on the test set`}>
          <ResponsiveContainer width="100%" height={320}>
            <ScatterChart margin={{ top: 10, right: 15, left: 0, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis type="number" dataKey="x" name="Actual" tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} tickFormatter={(v) => formatNumber(v, 1)} />
              <YAxis type="number" dataKey="y" name="Predicted" tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} tickFormatter={(v) => formatNumber(v, 1)} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatNumber(Number(v), 2)} labelFormatter={() => ""} />
              <ReferenceLine segment={[{ x: minY, y: minY }, { x: maxY, y: maxY }]} stroke="var(--color-chart-5)" strokeDasharray="5 5" />
              <Scatter data={scatter} fill="var(--color-primary)" fillOpacity={0.5} />
            </ScatterChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Residuals" description="Prediction error vs predicted value">
          <ResponsiveContainer width="100%" height={320}>
            <ScatterChart margin={{ top: 10, right: 15, left: 0, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis type="number" dataKey="x" name="Predicted" tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} tickFormatter={(v) => formatNumber(v, 1)} />
              <YAxis type="number" dataKey="y" name="Residual" tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} tickFormatter={(v) => formatNumber(v, 1)} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatNumber(Number(v), 2)} labelFormatter={() => ""} />
              <ReferenceLine y={0} stroke="var(--color-chart-5)" strokeDasharray="5 5" />
              <Scatter data={residuals} fill="var(--color-accent)" fillOpacity={0.5} />
            </ScatterChart>
          </ResponsiveContainer>
        </Panel>
      </div>

      <Panel title="Feature Importance" description={`Permutation importance for ${bestName} — predicting ${target}`}>
        <ResponsiveContainer width="100%" height={Math.max(220, featureImportance.slice(0, 10).length * 38)}>
          <BarChart data={featureImportance.slice(0, 10)} layout="vertical" margin={{ top: 5, right: 20, left: 20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" horizontal={false} />
            <XAxis type="number" tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} tickFormatter={(v) => `${(v * 100).toFixed(0)}%`} />
            <YAxis type="category" dataKey="feature" width={90} tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} />
            <Tooltip contentStyle={tooltipStyle} formatter={(v) => `${(Number(v) * 100).toFixed(1)}%`} />
            <Bar dataKey="importance" fill="var(--color-primary)" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </Panel>
    </>
  );
}

const tooltipStyle = {
  borderRadius: 12,
  border: "1px solid var(--color-border)",
  background: "var(--color-card)",
  color: "var(--color-foreground)",
} as const;
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/machine-learning')({
  component: RouteComponent,
})

function RouteComponent() {
  return <div>Hello "/machine-learning"!</div>
}
