import Papa from "papaparse";

export type Row = Record<string, number | string | null>;

export interface Dataset {
  rows: Row[];
  columns: string[];
  numericColumns: string[];
  hasDatetime: boolean;
  rawRowCount: number;
}

// UCI Air Quality uses -200 as the missing-value sentinel.
const MISSING_SENTINEL = -200;

/** Parse a value into a number, supporting comma decimals ("2,6" -> 2.6). */
export function toNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  let s = String(value).trim();
  if (s === "") return null;
  // Comma decimal separator (no thousands grouping expected in this dataset)
  if (s.includes(",") && !s.includes(".")) s = s.replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function isUnnamed(col: string): boolean {
  return col.trim() === "" || /^Unnamed/i.test(col);
}

/** Parse raw CSV text into a cleaned Dataset. */
export function parseCsv(text: string): Dataset {
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: "greedy",
    dynamicTyping: false,
    delimiter: "", // auto-detect (handles ',' and ';')
    transformHeader: (h) => h.trim(),
  });

  const allColumns = (parsed.meta.fields ?? []).filter((c) => !isUnnamed(c));
  const rawRows = parsed.data.filter((r) => r && typeof r === "object");

  const hasDatetime =
    allColumns.some((c) => c.toLowerCase() === "date") &&
    allColumns.some((c) => c.toLowerCase() === "time");

  const dateKey = allColumns.find((c) => c.toLowerCase() === "date");
  const timeKey = allColumns.find((c) => c.toLowerCase() === "time");

  // Identify which columns are numeric: sample first ~200 non-empty values.
  const textColumns = new Set([dateKey, timeKey].filter(Boolean) as string[]);
  const numericColumns: string[] = [];
  for (const col of allColumns) {
    if (textColumns.has(col)) continue;
    let numericHits = 0;
    let seen = 0;
    for (const r of rawRows) {
      const v = r[col];
      if (v === undefined || v === null || String(v).trim() === "") continue;
      seen += 1;
      if (toNumber(v) !== null) numericHits += 1;
      if (seen >= 200) break;
    }
    if (seen > 0 && numericHits / seen >= 0.7) numericColumns.push(col);
  }

  const numericSet = new Set(numericColumns);
  const columns: string[] = [];
  if (hasDatetime) columns.push("datetime");
  for (const col of allColumns) {
    if (col === dateKey || col === timeKey) continue;
    columns.push(col);
  }

  const rows: Row[] = [];
  for (const r of rawRows) {
    const out: Row = {};
    let validDatetime = true;

    if (hasDatetime && dateKey && timeKey) {
      const dt = buildDatetime(r[dateKey], r[timeKey]);
      if (dt === null) {
        validDatetime = false;
      } else {
        out.datetime = dt;
      }
    }
    if (hasDatetime && !validDatetime) continue;

    let allEmpty = true;
    for (const col of allColumns) {
      if (col === dateKey || col === timeKey) continue;
      if (numericSet.has(col)) {
        let n = toNumber(r[col]);
        if (n === MISSING_SENTINEL) n = null;
        out[col] = n;
        if (n !== null) allEmpty = false;
      } else {
        const v = r[col];
        out[col] = v === undefined || v === null ? null : String(v);
        if (out[col] !== null) allEmpty = false;
      }
    }
    if (allEmpty && !hasDatetime) continue;
    rows.push(out);
  }

  return {
    rows,
    columns,
    numericColumns,
    hasDatetime,
    rawRowCount: rawRows.length,
  };
}

/** Build a millisecond timestamp from UCI Date (DD/MM/YYYY) + Time (HH.MM.SS). */
function buildDatetime(dateRaw: unknown, timeRaw: unknown): number | null {
  if (dateRaw === undefined || dateRaw === null) return null;
  const dateStr = String(dateRaw).trim();
  if (dateStr === "") return null;
  const timeStr = String(timeRaw ?? "").trim();

  // Date: support DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD
  let day: number, month: number, year: number;
  const slash = dateStr.split(/[/\-.]/).map((p) => p.trim());
  if (slash.length === 3) {
    if (slash[0].length === 4) {
      year = Number(slash[0]);
      month = Number(slash[1]);
      day = Number(slash[2]);
    } else {
      day = Number(slash[0]);
      month = Number(slash[1]);
      year = Number(slash[2]);
    }
  } else {
    const t = Date.parse(dateStr);
    return Number.isFinite(t) ? t : null;
  }
  if (![day, month, year].every(Number.isFinite)) return null;

  // Time: support HH.MM.SS and HH:MM:SS
  let h = 0,
    mi = 0,
    s = 0;
  if (timeStr) {
    const tp = timeStr.split(/[.:]/).map((p) => Number(p.trim()));
    h = tp[0] ?? 0;
    mi = tp[1] ?? 0;
    s = tp[2] ?? 0;
  }
  const d = new Date(year, (month || 1) - 1, day || 1, h || 0, mi || 0, s || 0);
  const t = d.getTime();
  return Number.isFinite(t) ? t : null;
}

export interface ColumnStats {
  column: string;
  count: number;
  missing: number;
  mean: number;
  std: number;
  min: number;
  max: number;
  median: number;
  q1: number;
  q3: number;
}

export function columnValues(ds: Dataset, col: string): number[] {
  const out: number[] = [];
  for (const r of ds.rows) {
    const v = r[col];
    if (typeof v === "number" && Number.isFinite(v)) out.push(v);
  }
  return out;
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return NaN;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

export function computeStats(ds: Dataset, col: string): ColumnStats {
  const vals = columnValues(ds, col);
  const n = vals.length;
  const missing = ds.rows.length - n;
  if (n === 0) {
    return {
      column: col,
      count: 0,
      missing,
      mean: NaN,
      std: NaN,
      min: NaN,
      max: NaN,
      median: NaN,
      q1: NaN,
      q3: NaN,
    };
  }
  const mean = vals.reduce((a, b) => a + b, 0) / n;
  const variance = vals.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, n - 1);
  const sorted = [...vals].sort((a, b) => a - b);
  return {
    column: col,
    count: n,
    missing,
    mean,
    std: Math.sqrt(variance),
    min: sorted[0],
    max: sorted[sorted.length - 1],
    median: quantile(sorted, 0.5),
    q1: quantile(sorted, 0.25),
    q3: quantile(sorted, 0.75),
  };
}

export function correlationMatrix(ds: Dataset, cols: string[]): number[][] {
  const series = cols.map((c) => ds.rows.map((r) => r[c]));
  const matrix: number[][] = cols.map(() => cols.map(() => 0));
  for (let i = 0; i < cols.length; i++) {
    for (let j = i; j < cols.length; j++) {
      const xs: number[] = [];
      const ys: number[] = [];
      for (let k = 0; k < ds.rows.length; k++) {
        const a = series[i][k];
        const b = series[j][k];
        if (typeof a === "number" && typeof b === "number") {
          xs.push(a);
          ys.push(b);
        }
      }
      const corr = pearson(xs, ys);
      matrix[i][j] = corr;
      matrix[j][i] = corr;
    }
  }
  return matrix;
}

function pearson(xs: number[], ys: number[]): number {
  const n = xs.length;
  if (n < 2) return 0;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0,
    dx = 0,
    dy = 0;
  for (let i = 0; i < n; i++) {
    const a = xs[i] - mx;
    const b = ys[i] - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  const den = Math.sqrt(dx * dy);
  return den === 0 ? 0 : num / den;
}

export function formatNumber(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return "—";
  if (Math.abs(n) >= 1000) return n.toLocaleString(undefined, { maximumFractionDigits: 0 });
  return n.toLocaleString(undefined, { maximumFractionDigits: digits });
}

export interface AqiLevel {
  label: string;
  token: string;
  icon: string;
  message: string;
  recommendations: string[];
}

export function getAqiLevel(value: number): AqiLevel {
  if (value <= 50)
    return {
      label: "Good",
      token: "aqi-good",
      icon: "🟢",
      message: "Air quality is satisfactory and poses little or no risk.",
      recommendations: [
        "Enjoy outdoor activities freely",
        "Safe for outdoor exercise and sports",
        "Great conditions for walking and hiking",
      ],
    };
  if (value <= 100)
    return {
      label: "Moderate",
      token: "aqi-moderate",
      icon: "🟡",
      message: "Acceptable, but unusually sensitive people may feel minor effects.",
      recommendations: [
        "Sensitive individuals may consider a mask",
        "Keep windows closed during peak hours",
        "Use an air purifier if available",
      ],
    };
  if (value <= 150)
    return {
      label: "Unhealthy for Sensitive Groups",
      token: "aqi-sensitive",
      icon: "🟠",
      message: "Children, elderly and people with respiratory issues should take care.",
      recommendations: [
        "Limit prolonged outdoor exertion",
        "Keep children and elderly indoors at peak hours",
        "Run air conditioning and purifiers",
      ],
    };
  if (value <= 200)
    return {
      label: "Unhealthy",
      token: "aqi-unhealthy",
      icon: "🔴",
      message: "Everyone may begin to experience health effects.",
      recommendations: [
        "Avoid outdoor exercise",
        "Stay indoors with windows closed",
        "Wear an N95 mask outdoors if necessary",
      ],
    };
  if (value <= 300)
    return {
      label: "Very Unhealthy",
      token: "aqi-very-unhealthy",
      icon: "🟣",
      message: "Health alert — everyone may experience serious effects.",
      recommendations: [
        "Avoid all outdoor activities",
        "Seal windows and use high-efficiency purifiers",
        "Seek medical help if breathing is difficult",
      ],
    };
  return {
    label: "Hazardous",
    token: "aqi-hazardous",
    icon: "⚫",
    message: "Emergency conditions — the entire population is affected.",
    recommendations: [
      "Stay indoors at all times",
      "Use industrial-grade air filtration",
      "Monitor emergency alerts and contact services if symptomatic",
    ],
  };
}