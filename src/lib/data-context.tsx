import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { parseCsv, type Dataset } from "./air-quality";

type Status = "idle" | "loading" | "ready" | "empty" | "error";

interface DataContextValue {
  dataset: Dataset | null;
  status: Status;
  error: string | null;
  fileName: string | null;
  loadFromText: (text: string, fileName: string) => void;
  clear: () => void;
}

const DataContext = createContext<DataContextValue | null>(null);

const STORAGE_KEY = "aq_csv_v1";
const STORAGE_NAME_KEY = "aq_csv_name_v1";
const DEFAULT_CSV_PATH = "/AirQualityUCI.csv";

export function DataProvider({ children }: { children: ReactNode }) {
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  const ingest = useCallback((text: string, name: string, persist: boolean) => {
    try {
      const ds = parseCsv(text);
      if (ds.rows.length === 0) {
        setStatus("empty");
        setError("No usable rows found in the file.");
        return false;
      }
      setDataset(ds);
      setFileName(name);
      setStatus("ready");
      setError(null);
      if (persist) {
        try {
          localStorage.setItem(STORAGE_KEY, text);
          localStorage.setItem(STORAGE_NAME_KEY, name);
        } catch {
          // storage may be full; dataset still works in-memory
        }
      }
      return true;
    } catch (e) {
      setStatus("error");
      setError(e instanceof Error ? e.message : "Failed to parse the CSV file.");
      return false;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const stored = (() => {
      try {
        return localStorage.getItem(STORAGE_KEY);
      } catch {
        return null;
      }
    })();

    if (stored) {
      const name = (() => {
        try {
          return localStorage.getItem(STORAGE_NAME_KEY);
        } catch {
          return null;
        }
      })();
      ingest(stored, name ?? "AirQualityUCI.csv", false);
      return;
    }

    // Try a bundled CSV in /public, otherwise prompt for upload.
    fetch(DEFAULT_CSV_PATH)
      .then((res) => {
        if (!res.ok) throw new Error("not found");
        return res.text();
      })
      .then((text) => {
        if (cancelled) return;
        if (!text || text.trim().length === 0 || text.trimStart().startsWith("<")) {
          throw new Error("empty");
        }
        ingest(text, "AirQualityUCI.csv", true);
      })
      .catch(() => {
        if (!cancelled) setStatus("empty");
      });

    return () => {
      cancelled = true;
    };
  }, [ingest]);

  const loadFromText = useCallback(
    (text: string, name: string) => {
      setStatus("loading");
      ingest(text, name, true);
    },
    [ingest],
  );

  const clear = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(STORAGE_NAME_KEY);
    } catch {
      // ignore
    }
    setDataset(null);
    setFileName(null);
    setStatus("empty");
    setError(null);
  }, []);

  const value = useMemo(
    () => ({ dataset, status, error, fileName, loadFromText, clear }),
    [dataset, status, error, fileName, loadFromText, clear],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useData must be used within DataProvider");
  return ctx;
}