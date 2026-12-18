import type { L } from "../i18n";

export type Series = {
  id: string;
  name: L;
  unit: L;
  source: string;
  /** Reference level used for alerting (e.g. budget assumption or level at budget preparation). */
  reference?: { value: number; label: L };
  thresholds?: { warning: number; critical: number; direction: "up" | "down" };
  points: { date: string; value: number }[];
};

const months = (start: string, values: number[]) => {
  const [y, m] = start.split("-").map(Number);
  return values.map((value, i) => {
    const d = new Date(Date.UTC(y, m - 1 + i, 1));
    return { date: d.toISOString().slice(0, 10), value };
  });
};

/** Snapshot pulled from FRED (IMF / Federal Reserve). Refreshed via /api/market when network allows. */
export const MARKET: Series[] = [
  {
    id: "brent",
    name: { ar: "خام برنت", en: "Brent crude" },
    unit: { ar: "دولار/برميل", en: "USD/bbl" },
    source: "fred-brent",
    reference: { value: 75, label: { ar: "افتراض الموازنة 75$", en: "Budget assumption $75" } },
    thresholds: { warning: 82.5, critical: 90, direction: "up" },
    points: months("2024-10", [75.27, 73.51, 73.23, 78.19, 75.19, 71.74, 66.93, 64.09, 69.85, 69.56, 67.24, 67.61, 63.98, 63.69, 61.81, 64.59, 69.41, 99.41, 102.81, 103.84, 84.49, 83.73, 88.07, 102.02]),
  },
  {
    id: "wheat",
    name: { ar: "القمح", en: "Wheat" },
    unit: { ar: "دولار/طن", en: "USD/mt" },
    source: "fred-wheat",
    reference: { value: 174.75, label: { ar: "مستوى فبراير 2026 (إعداد الموازنة)", en: "Feb-2026 level (budget prep)" } },
    thresholds: { warning: 192, critical: 210, direction: "up" },
    points: months("2024-10", [197.37, 185.73, 185.79, 190.63, 190.1, 179.61, 174.82, 196.84, 173.19, 165.27, 159.31, 155.12, 157.39, 169.2, 165.63, 169.25, 174.75, 193.88, 202.64, 220.88, 199.65, 228.74, 237.86, 246.85]),
  },
  {
    id: "gas",
    name: { ar: "الغاز الطبيعي (أوروبا)", en: "Natural gas (EU)" },
    unit: { ar: "دولار/مليون وحدة", en: "USD/MMBtu" },
    source: "fred-gas",
    reference: { value: 11.19, label: { ar: "مستوى فبراير 2026", en: "Feb-2026 level" } },
    thresholds: { warning: 13.4, critical: 16.8, direction: "up" },
    points: months("2024-10", [12.76, 13.81, 13.76, 14.76, 15.38, 13.16, 11.57, 11.62, 12.3, 11.47, 10.98, 11.0, 10.9, 10.36, 9.46, 11.99, 11.19, 17.67, 15.39, 16.15, 15.09, 17.93, 20.92, 25.49]),
  },
  {
    id: "ust10",
    name: { ar: "عائد سندات الخزانة الأمريكية 10 سنوات", en: "US 10-year Treasury yield" },
    unit: { ar: "%", en: "%" },
    source: "fred-gs10",
    reference: { value: 4.13, label: { ar: "مستوى فبراير 2026", en: "Feb-2026 level" } },
    thresholds: { warning: 4.6, critical: 5.0, direction: "up" },
    points: months("2024-11", [4.36, 4.39, 4.63, 4.45, 4.28, 4.28, 4.42, 4.38, 4.39, 4.26, 4.12, 4.06, 4.09, 4.14, 4.21, 4.13, 4.25, 4.32, 4.48, 4.47, 4.6, 4.68, 4.99, 5.13]),
  },
  {
    id: "fedfunds",
    name: { ar: "سعر الفائدة الفيدرالي الأمريكي", en: "US Fed Funds rate" },
    unit: { ar: "%", en: "%" },
    source: "fred-ff",
    reference: { value: 3.64, label: { ar: "مستوى فبراير 2026", en: "Feb-2026 level" } },
    thresholds: { warning: 3.9, critical: 4.25, direction: "up" },
    points: months("2024-11", [4.64, 4.48, 4.33, 4.33, 4.33, 4.33, 4.33, 4.33, 4.33, 4.33, 4.22, 4.09, 3.88, 3.72, 3.64, 3.64, 3.64, 3.64, 3.63, 3.63, 3.63, 3.63, 3.75, 3.88]),
  },
];

export const seriesById = (id: string) => MARKET.find((s) => s.id === id)!;

export type Level = "good" | "warning" | "critical";
export function levelOf(s: Series, v = s.points[s.points.length - 1].value): Level {
  if (!s.thresholds) return "good";
  const { warning, critical, direction } = s.thresholds;
  if (direction === "up") return v >= critical ? "critical" : v >= warning ? "warning" : "good";
  return v <= critical ? "critical" : v <= warning ? "warning" : "good";
}

export function lastPoint(s: Series) {
  return s.points[s.points.length - 1];
}

/** Average of points from a given ISO date (inclusive) — e.g. fiscal-year-to-date. */
export function avgSince(s: Series, from: string) {
  const pts = s.points.filter((p) => p.date >= from);
  return pts.length ? pts.reduce((a, p) => a + p.value, 0) / pts.length : NaN;
}

/** Egypt's fiscal year starts on 1 July: the start of the fiscal year containing `date` (ISO). */
export function fiscalYearStart(date: string) {
  const [y, m] = date.split("-").map(Number);
  return `${m >= 7 ? y : y - 1}-07-01`;
}

/**
 * Average of the current fiscal year so far (by today's date, so a lagging series never
 * silently reports last year's average). `value` is NaN until the first month is published.
 * `today` comes from the caller (useToday() in components) so static prerendering stays deterministic.
 */
export function fyToDate(s: Series, today: string) {
  const from = fiscalYearStart(today || s.points[s.points.length - 1].date);
  return { from, value: avgSince(s, from) };
}

export function changePct(s: Series, monthsBack = 12) {
  const p = s.points;
  const a = p[p.length - 1 - monthsBack]?.value;
  const b = p[p.length - 1].value;
  return a ? ((b - a) / a) * 100 : NaN;
}
