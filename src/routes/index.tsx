import { createFileRoute } from "@tanstack/react-router";
import { CalendarRange, CheckCircle2, Columns3, Database } from "lucide-react";

import { EmptyState } from "@/components/empty-state";
import { MetricCard, PageHeader, Panel } from "@/components/primitives";
import { computeStats, formatNumber, type Dataset } from "@/lib/air-quality";
import { useData } from "@/lib/data-context";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Data Overview — Air Quality Analytics" },
      {
        name: "description",
        content: "Dataset overview, key metrics and statistical summary for your air quality data.",
      },
      { property: "og:title", content: "Data Overview — Air Quality Analytics" },
      {
        property: "og:description",
        content: "Dataset overview, key metrics and statistical summary for your air quality data.",
      },
    ],
  }),
  component: Index,
});

function fmtDate(ms: number): string {
  const d = new Date(ms);
  return Number.isFinite(d.getTime()) ? d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "—";
}

function fmtCell(v: number | string | null, col: string): string {
  if (v === null || v === undefined) return "—";
  if (col === "datetime" && typeof v === "number") {
    const d = new Date(v);
    return d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  }
  if (typeof v === "number") return formatNumber(v, 2);
  return String(v);
}

function Index() {
  const { dataset, status } = useData();
  if (status !== "ready" || !dataset) return <EmptyState />;
  return <Overview dataset={dataset} />;
}

function Overview({ dataset }: { dataset: Dataset }) {
  const totalCells = dataset.rows.length * dataset.columns.length;
  let missing = 0;
  for (const r of dataset.rows) {
    for (const c of dataset.columns) {
      const v = r[c];
      if (v === null || v === undefined || (typeof v === "number" && Number.isNaN(v))) missing += 1;
    }
  }
  const quality = totalCells > 0 ? ((totalCells - missing) / totalCells) * 100 : 100;

  let dateRange = "N/A";
  if (dataset.hasDatetime) {
    const times = dataset.rows
      .map((r) => r.datetime)
      .filter((v): v is number => typeof v === "number");
    if (times.length) dateRange = `${fmtDate(Math.min(...times))} – ${fmtDate(Math.max(...times))}`;
  }

  const stats = dataset.numericColumns.map((c) => computeStats(dataset, c));
  const preview = dataset.rows.slice(0, 10);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title="Dataset Overview & Statistics"
        description="A snapshot of your air quality dataset — record counts, coverage and per-feature statistics."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard icon={Database} label="Total Records" value={dataset.rows.length.toLocaleString()} accent="primary" />
        <MetricCard icon={CalendarRange} label="Date Range" value={<span className="text-base">{dateRange}</span>} accent="chart-3" />
        <MetricCard icon={Columns3} label="Features" value={dataset.columns.length} accent="accent" />
        <MetricCard icon={CheckCircle2} label="Data Quality" value={`${quality.toFixed(1)}%`} hint={`${missing.toLocaleString()} missing cells`} accent="chart-4" />
      </div>

      <Panel title="Dataset Preview" description="First 10 rows">
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/60 text-left">
                {dataset.columns.map((c) => (
                  <th key={c} className="whitespace-nowrap px-3 py-2.5 font-semibold text-foreground">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {preview.map((r, i) => (
                <tr key={i} className="border-t even:bg-muted/30">
                  {dataset.columns.map((c) => (
                    <td key={c} className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                      {fmtCell(r[c], c)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Statistical Summary" description="Descriptive statistics for numeric features">
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/60 text-left">
                {["Feature", "Count", "Mean", "Std", "Min", "25%", "Median", "75%", "Max"].map((h) => (
                  <th key={h} className="whitespace-nowrap px-3 py-2.5 font-semibold text-foreground">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {stats.map((s) => (
                <tr key={s.column} className="border-t even:bg-muted/30">
                  <td className="whitespace-nowrap px-3 py-2 font-medium text-foreground">{s.column}</td>
                  <td className="px-3 py-2 text-muted-foreground">{s.count.toLocaleString()}</td>
                  <td className="px-3 py-2 text-muted-foreground">{formatNumber(s.mean)}</td>
                  <td className="px-3 py-2 text-muted-foreground">{formatNumber(s.std)}</td>
                  <td className="px-3 py-2 text-muted-foreground">{formatNumber(s.min)}</td>
                  <td className="px-3 py-2 text-muted-foreground">{formatNumber(s.q1)}</td>
                  <td className="px-3 py-2 text-muted-foreground">{formatNumber(s.median)}</td>
                  <td className="px-3 py-2 text-muted-foreground">{formatNumber(s.q3)}</td>
                  <td className="px-3 py-2 text-muted-foreground">{formatNumber(s.max)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
