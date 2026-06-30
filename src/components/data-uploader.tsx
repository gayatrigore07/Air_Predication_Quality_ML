import { useCallback, useRef, useState } from "react";
import { CloudUpload, FileSpreadsheet, Loader2 } from "lucide-react";

import { useData } from "@/lib/data-context";
import { cn } from "@/lib/utils";

export function DataUploader({ compact = false }: { compact?: boolean }) {
  const { loadFromText, status, error } = useData();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [reading, setReading] = useState(false);

  const handleFile = useCallback(
    (file: File) => {
      setReading(true);
      const reader = new FileReader();
      reader.onload = () => {
        setReading(false);
        loadFromText(String(reader.result ?? ""), file.name);
      };
      reader.onerror = () => setReading(false);
      reader.readAsText(file);
    },
    [loadFromText],
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) handleFile(file);
    },
    [handleFile],
  );

  const busy = reading || status === "loading";

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border-2 border-dashed bg-card text-center transition-colors",
        dragging ? "border-primary bg-primary/5" : "border-border",
        compact ? "p-6" : "p-10",
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
        }}
      />
      <span className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        {busy ? <Loader2 className="size-7 animate-spin" /> : <CloudUpload className="size-7" />}
      </span>
      <h3 className="mt-4 font-display text-lg font-semibold text-foreground">
        {busy ? "Reading your file…" : "Upload AirQualityUCI.csv"}
      </h3>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">
        Drag &amp; drop your CSV here, or browse to select it. Your data stays in your browser —
        nothing is uploaded to a server.
      </p>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        className="mt-5 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-soft transition hover:opacity-90 disabled:opacity-60"
      >
        <FileSpreadsheet className="size-4" />
        Browse files
      </button>
      {error ? <p className="mt-3 text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
