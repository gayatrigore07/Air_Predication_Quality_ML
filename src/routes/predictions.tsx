import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2, Sparkles } from "lucide-react";

import { EmptyState } from "@/components/empty-state";
import { MetricCard, PageHeader, Panel } from "@/components/primitives";
import { computeStats, formatNumber, getAqiLevel, type Dataset } from "@/lib/air-quality";
import { useData } from "@/lib/data-context";
import { buildTrainingData, trainModels, type TrainingOutput } from "@/lib/ml";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/predictions")({
  head: () => ({
    meta: [
      { title: "Predictions — Air Quality Analytics" },
      {
        name: "description",
        content: "Forecast pollution levels with the best trained model and get health alerts.",
      },
      { property: "og:title", content: "Predictions — Air Quality Analytics" },
      {
        property: "og:description",
        content: "Forecast pollution levels with the best trained model and get health alerts.",
      },
    ],
  }),
  component: PredictionsRoute,
});

function PredictionsRoute() {
  const { dataset, status } = useData();
  if (status !== "ready" || !dataset) return <EmptyState />;
  return <Predictions dataset={dataset} />;
}

function Predictions({ dataset }: { dataset: Dataset }) {
  const numeric = dataset.numericColumns;
  const [target, setTarget] = useState(numeric[numeric.length - 1]);
  const [output, setOutput] = useState<TrainingOutput | null>(null);
  const [training, setTraining] = useState(false);
  const [inputs, setInputs] = useState<Record<string, number>>({});
  const [result, setResult] = useState<{ value: number; confidence: number } | null>(null);

  const features = useMemo(() => numeric.filter((c) => c !== target), [numeric, target]);
  const stats = useMemo(
    () => Object.fromEntries(features.map((f) => [f, computeStats(dataset, f)])),
    [dataset, features],
  );

  const train = () => {
    setTraining(true);
    setResult(null);
    setTimeout(() => {
      const data = buildTrainingData(dataset, features, target);
      if (data) {
        setOutput(trainModels(data));
        setInputs(Object.fromEntries(features.map((f) => [f, Number(stats[f].mean.toFixed(3))])));
      }
      setTraining(false);
    }, 50);
  };

  const predict = () => {
    if (!output) return;
    const model = output.models[output.bestName];
    const row = features.map((f) => inputs[f] ?? stats[f].mean);
    const value = model.predict(row);
    let confidence = Math.max(0, Math.min(1, output.results[0].r2));
    if (model.ensemblePredict) {
      const preds = model.ensemblePredict(row);
      const mean = preds.reduce((a, b) => a + b, 0) / preds.length;
      const std = Math.sqrt(preds.reduce((a, b) => a + (b - mean) ** 2, 0) / preds.length);
      const rel = Math.abs(mean) > 1e-9 ? std / Math.abs(mean) : 1;
      confidence = Math.max(0, Math.min(1, 1 - rel));
    }
    setResult({ value: Number(value.toFixed(4)), confidence });
  };

  if (numeric.length < 2) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Forecast" title="Predictions" />
        <Panel>
          <p className="text-muted-foreground">Need at least two numeric columns for predictions.</p>
        </Panel>
      </div>
    );
  }

  const best = output?.results[0];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Forecast"
        title="Predictions & Health Alerts"
        description="Train the best model, enter feature values, and predict the target with an air-quality health alert."
      />

      <Panel title="Model Setup" description="Pick a target, then train the best available model">
        <div className="flex flex-wrap items-end gap-4">
          <label className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
            Target variable
            <select
              className="rounded-xl border bg-card px-3 py-2 text-sm font-medium text-foreground shadow-soft focus:outline-none focus:ring-2 focus:ring-ring"
              value={target}
              onChange={(e) => {
                setTarget(e.target.value);
                setOutput(null);
                setResult(null);
              }}
            >
              {numeric.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <button
            onClick={train}
            disabled={training}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-soft transition hover:opacity-90 disabled:opacity-60"
          >
            {training ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
            {training ? "Training…" : "Train best model"}
          </button>
        </div>
        {best ? (
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <MetricCard label="Model" value={best.name} accent="primary" />
            <MetricCard label="R² Score" value={formatNumber(best.r2, 4)} accent="accent" />
            <MetricCard label="MAE" value={formatNumber(best.mae, 4)} accent="chart-3" />
            <MetricCard label="RMSE" value={formatNumber(best.rmse, 4)} accent="chart-4" />
          </div>
        ) : null}
      </Panel>

      {output ? (
        <Panel title="Enter Feature Values" description="Adjust the inputs and generate a prediction">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => {
              const s = stats[f];
              return (
                <label key={f} className="flex flex-col gap-1 text-sm">
                  <span className="font-medium text-foreground">{f}</span>
                  <input
                    type="number"
                    value={inputs[f] ?? ""}
                    step={(s.max - s.min) / 1000 || 0.01}
                    onChange={(e) => setInputs((p) => ({ ...p, [f]: Number(e.target.value) }))}
                    className="rounded-xl border bg-card px-3 py-2 text-foreground shadow-soft focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                  <span className="text-xs text-muted-foreground">
                    {formatNumber(s.min)} – {formatNumber(s.max)}
                  </span>
                </label>
              );
            })}
          </div>
          <button
            onClick={predict}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground shadow-soft transition hover:opacity-90"
          >
            <Sparkles className="size-4" />
            Generate prediction
          </button>
        </Panel>
      ) : null}

      {result ? <PredictionResult value={result.value} confidence={result.confidence} model={output!.bestName} target={target} /> : null}
    </div>
  );
}

function PredictionResult({
  value,
  confidence,
  model,
  target,
}: {
  value: number;
  confidence: number;
  model: string;
  target: string;
}) {
  const aqi = getAqiLevel(value);
  return (
    <>
      <div
        className="overflow-hidden rounded-3xl p-8 text-center shadow-elevated"
        style={{ background: `color-mix(in oklab, var(--color-${aqi.token}) 88%, black 0%)` }}
      >
        <p className="text-sm font-semibold uppercase tracking-wide text-white/85">Prediction Result</p>
        <p className="mt-2 font-display text-6xl font-bold text-white">{formatNumber(value, 2)}</p>
        <p className="mt-1 text-white/90">Predicted {target}</p>
        <p className="mt-3 text-sm text-white/80">
          Model: {model} · Confidence: {(confidence * 100).toFixed(1)}%
        </p>
      </div>

      <Panel
        title="Air Quality Alert"
        className={cn("border-l-4")}
      >
        <div className="flex items-start gap-3">
          <span className="text-2xl">{aqi.icon}</span>
          <div>
            <p className="font-display text-lg font-semibold" style={{ color: `var(--color-${aqi.token})` }}>
              {aqi.label}
            </p>
            <p className="mt-1 text-muted-foreground">{aqi.message}</p>
          </div>
        </div>
        <div className="mt-5">
          <p className="mb-2 text-sm font-semibold text-foreground">Recommended actions</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {aqi.recommendations.map((r) => (
              <li key={r} className="flex items-start gap-2 rounded-xl bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
                <span className="mt-0.5 text-primary">•</span>
                {r}
              </li>
            ))}
          </ul>
        </div>
      </Panel>
    </>
  );
}
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/predictions')({
  component: RouteComponent,
})

function RouteComponent() {
  return <div>Hello "/predictions"!</div>
}
