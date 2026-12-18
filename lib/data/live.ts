/**
 * Live data from free public sources (no API keys):
 *  - FRED's CSV endpoint for global markets (monthly + daily series)
 *  - ExchangeRate-API's open endpoint for USD/EGP
 * Server-only: called by /api/market. Each series falls back to the bundled snapshot on failure;
 * a local indicator with no live answer stays empty (null), never invented.
 */
import { MARKET, type Series } from "./market";
import { LOCAL_BASE, type LiveSeries, type LocalIndicator, type MarketPayload, type Point } from "./live-shared";

/** Monthly FRED series behind each snapshot (same ids as lib/data/sources.ts). */
const MONTHLY: Record<string, string> = {
  brent: "POILBREUSDM",
  wheat: "PWHEAMTUSDM",
  gas: "PNGASEUUSDM",
  ust10: "GS10",
  fedfunds: "FEDFUNDS",
};
/** Daily FRED series, where one exists, for the most recent reading. */
const DAILY: Record<string, string> = {
  brent: "DCOILBRENTEU",
  ust10: "DGS10",
  fedfunds: "DFF",
};

const TTL_MS = 5 * 60 * 1000; // be polite to the sources: at most one fetch per 5 minutes
let cache: { at: number; payload: MarketPayload } | null = null;

async function fredCsv(id: string, start: string): Promise<Point[]> {
  const url = `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}&cosd=${start}`;
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`FRED ${id}: HTTP ${res.status}`);
  const lines = (await res.text()).trim().split(/\r?\n/).slice(1); // header: observation_date,<ID>
  const out: Point[] = [];
  for (const line of lines) {
    const [date, raw] = line.split(",");
    const value = Number(raw);
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && raw !== "." && Number.isFinite(value)) out.push({ date, value });
  }
  return out;
}

async function liveSeries(s: Series): Promise<LiveSeries> {
  const start = s.points[0].date;
  const dailyStart = new Date(Date.now() - 45 * 864e5).toISOString().slice(0, 10);
  const [monthly, daily] = await Promise.allSettled([
    MONTHLY[s.id] ? fredCsv(MONTHLY[s.id], start) : Promise.reject(new Error("no monthly id")),
    DAILY[s.id] ? fredCsv(DAILY[s.id], dailyStart) : Promise.reject(new Error("no daily id")),
  ]);
  const pts = monthly.status === "fulfilled" && monthly.value.length >= 2 ? monthly.value : null;
  const lastDaily = daily.status === "fulfilled" ? daily.value.at(-1) : undefined;
  return { ...s, points: pts ?? s.points, live: !!pts, daily: lastDaily };
}

async function usdEgp(): Promise<{ value: number; date: string }> {
  const res = await fetch("https://open.er-api.com/v6/latest/USD", { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`FX: HTTP ${res.status}`);
  const j = (await res.json()) as { result?: string; time_last_update_unix?: number; rates?: Record<string, number> };
  const v = j.rates?.EGP;
  if (j.result !== "success" || typeof v !== "number" || !Number.isFinite(v)) throw new Error("FX: no EGP rate");
  const date = new Date((j.time_last_update_unix ?? Date.now() / 1000) * 1000).toISOString().slice(0, 10);
  return { value: v, date };
}

async function liveLocal(): Promise<LocalIndicator[]> {
  const [fx] = await Promise.allSettled([usdEgp()]);
  return LOCAL_BASE.map((b) => {
    if (b.id === "egpusd" && fx.status === "fulfilled") return { ...b, value: fx.value.value, date: fx.value.date, live: true };
    return { ...b, value: null, date: null, live: false };
  });
}

export async function getLiveMarket(force = false): Promise<MarketPayload> {
  if (!force && cache && Date.now() - cache.at < TTL_MS) return cache.payload;
  const [series, local] = await Promise.all([Promise.all(MARKET.map(liveSeries)), liveLocal()]);
  const liveCount = series.filter((s) => s.live).length + local.filter((l) => l.live).length;
  const payload: MarketPayload = { fetchedAt: liveCount ? new Date().toISOString() : null, liveCount, series, local };
  if (liveCount) cache = { at: Date.now(), payload }; // never cache a total failure
  return payload;
}
