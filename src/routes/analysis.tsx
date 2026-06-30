import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, Copy, Database, FileWarning } from "lucide-react";

import { EmptyState } from "@/components/empty-state";
import { MetricCard, PageHeader, Panel } from "@/components/primitives";
import { formatNumber, type Dataset } from "@/lib/air-quality";
import { useData } from "@/lib/data-context";

export const Route = createFileRoute("/analysis")({
  head: () => ({
    meta: [
      { title: "Data Analysis — Air Quality Analytics" },
      { name: "description", content: "Data quality, missing values and dataset insights for air quality data." },
      { property: "og:title", content: "Data Analysis — Air Quality Analytics" },
      { property: "og:description", content: "Data quality, missing values and dataset insights for air quality data." },
    ],
  }),
  component: AnalysisRoute,
});

function AnalysisRoute() {
  const { dataset, status } = useData();
  if (status !== "ready" || !dataset) return <EmptyState />;
  return <Analysis dataset={dataset} />;
}

function Analysis({ dataset }: { dataset: Dataset }) {
  const cols = dataset.columns;
  const rows = dataset.rows;
  const totalCells = rows.length * cols.length;

  const missingByCol = cols.map((c) => {
    let m = 0;
    for (const r of rows) {
      const v = r[c];
      if (v === null || v === undefined || (typeof v === "number" && Number.isNaN(v))) m += 1;
    }
    return { col: c, missing: m, pct: rows.length ? (m / rows.length) * 100 : 0 };
  });
  const missingCount = missingByCol.reduce((a, b) => a + b.missing, 0);
  const completeness = totalCells ? ((totalCells - missingCount) / totalCells) * 100 : 100;

  const seen = new Set<string>();
  let duplicates = 0;
  for (const r of rows) {
    const key = cols.map((c) => String(r[c])).join("|");
    if (seen.has(key)) duplicates += 1;
    else seen.add(key);
  }

  const approxBytes = JSON.stringify(rows.slice(0, 200)).length * (rows.length / Math.min(200, rows.length || 1));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Quality"
        title="Advanced Data Analysis"
        description="Completeness, missing values, duplicates and overall dataset health."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard icon={CheckCircle2} label="Completeness" value={`${completeness.toFixed(1)}%`} accent="accent" />
        <MetricCard icon={FileWarning} label="Missing Values" value={missingCount.toLocaleString()} accent="chart-5" />
        <MetricCard icon={Copy} label="Duplicate Rows" value={duplicates.toLocaleString()} accent="chart-4" />
        <MetricCard icon={Database} label="Approx. Size" value={`${(approxBytes / 1024 / 1024).toFixed(2)} MB`} accent="chart-3" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Missing Values by Column">
          <div className="space-y-2.5">
            {missingByCol
              .filter((m) => m.missing > 0)
              .sort((a, b) => b.missing - a.missing)
              .map((m) => (
                <div key={m.col}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-medium text-foreground">{m.col}</span>
                    <span className="text-muted-foreground">
                      {m.missing.toLocaleString()} ({m.pct.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-chart-5" style={{ width: `${Math.min(100, m.pct)}%` }} />
                  </div>
                </div>
              ))}
            {missingByCol.every((m) => m.missing === 0) ? (
              <p className="text-sm text-muted-foreground">No missing values — your dataset is complete.</p>
            ) : null}
          </div>
        </Panel>

        <Panel title="Dataset Overview">
          <dl className="space-y-3 text-sm">
            <Row label="Total records" value={rows.length.toLocaleString()} />
            <Row label="Total features" value={String(cols.length)} />
            <Row label="Numeric features" value={String(dataset.numericColumns.length)} />
            <Row label="Non-numeric features" value={String(cols.length - dataset.numericColumns.length)} />
            <Row label="Rows parsed from file" value={dataset.rawRowCount.toLocaleString()} />
            <Row label="Has datetime index" value={dataset.hasDatetime ? "Yes" : "No"} />
          </dl>
        </Panel>
      </div>

      <Panel title="Value Ranges" description="Minimum and maximum per numeric feature">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {dataset.numericColumns.map((c) => {
            const vals = rows.map((r) => r[c]).filter((v): v is number => typeof v === "number");
            const min = vals.length ? Math.min(...vals) : NaN;
            const max = vals.length ? Math.max(...vals) : NaN;
            return (
              <div key={c} className="rounded-xl border bg-card p-3">
                <p className="text-sm font-medium text-foreground">{c}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatNumber(min)} → {formatNumber(max)}
                </p>
              </div>
            );
          })}
        </div>
      </Panel>

      <footer className="rounded-2xl gradient-hero p-6 text-center text-primary-foreground">
        <p className="font-display font-semibold">🌍 Air Quality Analytics Dashboard</p>
        <p className="mt-1 text-sm text-primary-foreground/85">
          Built for environmental monitoring & data science — powered by in-browser machine learning.
        </p>
      </footer>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b pb-2 last:border-0 last:pb-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium text-foreground">{value}</dd>
    </div>
  );
}
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/analysis')({
  component: RouteComponent,
})

function RouteComponent() {
  return <div>Hello "/analysis"!</div>
}
