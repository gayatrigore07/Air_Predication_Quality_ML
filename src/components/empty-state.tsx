import { Activity, BarChart3, Brain, Loader2 } from "lucide-react";

import { DataUploader } from "./data-uploader";
import { useData } from "@/lib/data-context";

export function EmptyState() {
  const { status } = useData();

  if (status === "loading") {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="size-8 animate-spin text-primary" />
        <p>Loading dataset…</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <section className="overflow-hidden rounded-3xl gradient-hero p-8 text-primary-foreground shadow-elevated sm:p-12">
        <p className="text-sm font-semibold uppercase tracking-wide text-primary-foreground/80">
          🌍 Environmental Monitoring
        </p>
        <h1 className="mt-2 max-w-2xl font-display text-3xl font-bold sm:text-5xl">
          Air Quality Analytics Dashboard
        </h1>
        <p className="mt-3 max-w-xl text-primary-foreground/85">
          Explore your air quality dataset with interactive charts, train real machine-learning
          models right in your browser, and forecast pollution levels with health alerts.
        </p>
        <div className="mt-6 flex flex-wrap gap-5 text-sm text-primary-foreground/90">
          <span className="inline-flex items-center gap-2">
            <BarChart3 className="size-4" /> Interactive visualizations
          </span>
          <span className="inline-flex items-center gap-2">
            <Brain className="size-4" /> In-browser ML
          </span>
          <span className="inline-flex items-center gap-2">
            <Activity className="size-4" /> AQI predictions
          </span>
        </div>
      </section>

      <div className="mx-auto max-w-2xl">
        <DataUploader />
      </div>
    </div>
  );
}
