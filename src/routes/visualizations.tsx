import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";

import { EmptyState } from "@/components/empty-state";
import { PageHeader, Panel } from "@/components/primitives";
import {
  columnValues,
  computeStats,
  correlationMatrix,
  formatNumber,
  type Dataset,
} from "@/lib/air-quality";
import { useData } from "@/lib/data-context";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/visualizations")({
  head: () => ({
    meta: [
      { title: "Visualizations — Air Quality Analytics" },
      {
        name: "description",
        content: "Histograms, box plots, scatter plots and correlation heatmaps for air quality data.",
      },
      { property: "og:title", content: "Visualizations — Air Quality Analytics" },
      {
        property: "og:description",
        content: "Histograms, box plots, scatter plots and correlation heatmaps for air quality data.",
      },
    ],
  }),
  component: VisualizationsRoute,
});

const CHART_TYPES = ["Histogram", "Box plot", "Scatter plot", "Correlation"] as const;
type ChartType = (typeof CHART_TYPES)[number];

function VisualizationsRoute() {
  const { dataset, status } = useData();
  if (status !== "ready" || !dataset) return <EmptyState />;
  return <Visualizations dataset={dataset} />;
}

function selectStyles() {
  return "rounded-xl border bg-card px-3 py-2 text-sm font-medium text-foreground shadow-soft focus:outline-none focus:ring-2 focus:ring-ring";
}

function Visualizations({ dataset }: { dataset: Dataset }) {
  const numeric = dataset.numericColumns;
  const [chart, setChart] = useState<ChartType>("Histogram");

  if (numeric.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Charts" title="Interactive Visualizations" />
        <Panel>
          <p className="text-muted-foreground">No numeric columns found for visualization.</p>
        </Panel>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Charts"
        title="Interactive Data Visualizations"
        description="Explore distributions, spread, relationships and correlations in your dataset."
      />

      <div className="flex flex-wrap gap-2">
        {CHART_TYPES.map((t) => (
          <button
            key={t}
            onClick={() => setChart(t)}
            className={cn(
              "rounded-full px-4 py-2 text-sm font-medium transition",
              chart === t
                ? "bg-primary text-primary-foreground shadow-soft"
                : "border bg-card text-muted-foreground hover:bg-muted",
            )}
          >
            {t}
          </button>
        ))}
      </div>

      {chart === "Histogram" && <Histogram dataset={dataset} numeric={numeric} />}
      {chart === "Box plot" && <BoxPlots dataset={dataset} numeric={numeric} />}
      {chart === "Scatter plot" && <ScatterView dataset={dataset} numeric={numeric} />}
      {chart === "Correlation" && <Correlation dataset={dataset} numeric={numeric} />}
    </div>
  );
}

function buildHistogram(values: number[], bins = 30) {
  if (values.length === 0) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (min === max) return [{ label: formatNumber(min), count: values.length }];
  const width = (max - min) / bins;
  const counts = new Array(bins).fill(0);
  for (const v of values) {
    let idx = Math.floor((v - min) / width);
    if (idx >= bins) idx = bins - 1;
    if (idx < 0) idx = 0;
    counts[idx] += 1;
  }
  return counts.map((c, i) => ({
    label: formatNumber(min + i * width, 1),
    count: c,
  }));
}

function Histogram({ dataset, numeric }: { dataset: Dataset; numeric: string[] }) {
  const [col, setCol] = useState(numeric[0]);
  const data = useMemo(() => buildHistogram(columnValues(dataset, col)), [dataset, col]);

  return (
    <Panel
      title="Distribution Analysis"
      description="Frequency distribution of the selected feature"
      actions={
        <select className={selectStyles()} value={col} onChange={(e) => setCol(e.target.value)}>
          {numeric.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      }
    >
      <ResponsiveContainer width="100%" height={380}>
        <BarChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 30 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} interval={Math.ceil(data.length / 12)} angle={-30} textAnchor="end" height={50} />
          <YAxis tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} />
          <Tooltip
            contentStyle={{
              borderRadius: 12,
              border: "1px solid var(--color-border)",
              background: "var(--color-card)",
              color: "var(--color-foreground)",
            }}
          />
          <Bar dataKey="count" fill="var(--color-primary)" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </Panel>
  );
}

function BoxPlots({ dataset, numeric }: { dataset: Dataset; numeric: string[] }) {
  const [selected, setSelected] = useState<string[]>(numeric.slice(0, 5));

  const toggle = (c: string) =>
    setSelected((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));

  return (
    <Panel title="Box Plot Analysis" description="Quartiles, median and range per feature">
      <div className="mb-5 flex flex-wrap gap-2">
        {numeric.map((c) => (
          <button
            key={c}
            onClick={() => toggle(c)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium transition",
              selected.includes(c)
                ? "border-primary bg-primary/10 text-primary"
                : "bg-card text-muted-foreground hover:bg-muted",
            )}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="space-y-5">
        {selected.map((c) => {
          const s = computeStats(dataset, c);
          const span = s.max - s.min || 1;
          const pct = (v: number) => ((v - s.min) / span) * 100;
          return (
            <div key={c}>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <span className="font-medium text-foreground">{c}</span>
                <span className="text-xs text-muted-foreground">
                  median {formatNumber(s.median)}
                </span>
              </div>
              <div className="relative h-9 rounded-lg bg-muted/50">
                {/* whisker line */}
                <div
                  className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-muted-foreground/40"
                  style={{ left: `${pct(s.min)}%`, width: `${pct(s.max) - pct(s.min)}%` }}
                />
                {/* box */}
                <div
                  className="absolute top-1/2 h-6 -translate-y-1/2 rounded-md bg-primary/25 ring-1 ring-primary/50"
                  style={{ left: `${pct(s.q1)}%`, width: `${Math.max(1, pct(s.q3) - pct(s.q1))}%` }}
                />
                {/* median */}
                <div
                  className="absolute top-1/2 h-6 w-0.5 -translate-y-1/2 bg-primary"
                  style={{ left: `${pct(s.median)}%` }}
                />
              </div>
              <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
                <span>{formatNumber(s.min)}</span>
                <span>{formatNumber(s.max)}</span>
              </div>
            </div>
          );
        })}
        {selected.length === 0 && (
          <p className="text-sm text-muted-foreground">Select at least one feature to display.</p>
        )}
      </div>
    </Panel>
  );
}

function ScatterView({ dataset, numeric }: { dataset: Dataset; numeric: string[] }) {
  const xOptions = dataset.hasDatetime ? ["datetime", ...numeric] : numeric;
  const [x, setX] = useState(xOptions[0]);
  const [y, setY] = useState(numeric[1] ?? numeric[0]);

  const data = useMemo(() => {
    const points: { x: number; y: number }[] = [];
    for (const r of dataset.rows) {
      const xv = r[x];
      const yv = r[y];
      if (typeof xv === "number" && typeof yv === "number" && Number.isFinite(xv) && Number.isFinite(yv)) {
        points.push({ x: xv, y: yv });
      }
    }
    // sample for performance
    if (points.length > 2000) {
      const step = Math.ceil(points.length / 2000);
      return points.filter((_, i) => i % step === 0);
    }
    return points;
  }, [dataset, x, y]);

  const isTime = x === "datetime";

  return (
    <Panel
      title="Scatter Plot Analysis"
      description="Relationship between two variables"
      actions={
        <div className="flex flex-wrap gap-2">
          <select className={selectStyles()} value={x} onChange={(e) => setX(e.target.value)}>
            {xOptions.map((c) => (
              <option key={c} value={c}>
                {c === "datetime" ? "Date / Time" : c}
              </option>
            ))}
          </select>
          <select className={selectStyles()} value={y} onChange={(e) => setY(e.target.value)}>
            {numeric.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      }
    >
      <ResponsiveContainer width="100%" height={420}>
        <ScatterChart margin={{ top: 10, right: 20, left: 0, bottom: 20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
          <XAxis
            type="number"
            dataKey="x"
            name={x}
            domain={["auto", "auto"]}
            tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
            tickFormatter={(v) => (isTime ? new Date(v).toLocaleDateString() : formatNumber(v, 1))}
          />
          <YAxis
            type="number"
            dataKey="y"
            name={y}
            tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
          />
          <ZAxis range={[20, 20]} />
          <Tooltip
            cursor={{ strokeDasharray: "3 3" }}
            contentStyle={{
              borderRadius: 12,
              border: "1px solid var(--color-border)",
              background: "var(--color-card)",
              color: "var(--color-foreground)",
            }}
            formatter={(v: number) => formatNumber(v, 2)}
            labelFormatter={() => ""}
          />
          <Scatter data={data} fill="var(--color-primary)" fillOpacity={0.55} />
        </ScatterChart>
      </ResponsiveContainer>
    </Panel>
  );
}

function corrColor(v: number): string {
  // diverging: blue (neg) -> light -> red (pos)
  const a = Math.abs(v);
  if (v >= 0) return `color-mix(in oklab, var(--color-chart-5) ${Math.round(a * 100)}%, var(--color-card))`;
  return `color-mix(in oklab, var(--color-chart-3) ${Math.round(a * 100)}%, var(--color-card))`;
}

function Correlation({ dataset, numeric }: { dataset: Dataset; numeric: string[] }) {
  const matrix = useMemo(() => correlationMatrix(dataset, numeric), [dataset, numeric]);

  if (numeric.length < 2) {
    return (
      <Panel>
        <p className="text-muted-foreground">Need at least two numeric columns for correlation.</p>
      </Panel>
    );
  }

  return (
    <Panel title="Correlation Heatmap" description="Pearson correlation between numeric features">
      <div className="overflow-x-auto">
        <table className="border-separate border-spacing-0.5 text-xs">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 bg-card p-1" />
              {numeric.map((c) => (
                <th key={c} className="p-1 align-bottom">
                  <div className="mx-auto h-24 w-6 [writing-mode:vertical-rl] rotate-180 whitespace-nowrap text-[11px] font-medium text-muted-foreground">
                    {c}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {numeric.map((rowC, i) => (
              <tr key={rowC}>
                <td className="sticky left-0 z-10 bg-card pr-2 text-right text-[11px] font-medium text-muted-foreground">
                  {rowC}
                </td>
                {numeric.map((colC, j) => {
                  const v = matrix[i][j];
                  return (
                    <td
                      key={colC}
                      className="h-9 w-12 rounded text-center font-medium"
                      style={{
                        background: corrColor(v),
                        color: Math.abs(v) > 0.6 ? "var(--color-card)" : "var(--color-foreground)",
                      }}
                      title={`${rowC} vs ${colC}: ${v.toFixed(2)}`}
                    >
                      {v.toFixed(2)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/visualizations')({
  component: RouteComponent,
})

function RouteComponent() {
  return <div>Hello "/visualizations"!</div>
}
