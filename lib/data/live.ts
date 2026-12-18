/**
 * Live market data from FRED's free public CSV endpoint (no API key needed).
 * Server-only: called by /api/market. Falls back to the bundled snapshot per series on any failure.
 */
import { MARKET, type Series } from "./market";
import type { LiveSeries, MarketPayload, Point } from "./live-shared";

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

const TTL_MS = 10 * 60 * 1000; // be polite to FRED: one fetch per series per 10 minutes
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

export async function getLiveMarket(force = false): Promise<MarketPayload> {
  if (!force && cache && Date.now() - cache.at < TTL_MS) return cache.payload;
  const series = await Promise.all(MARKET.map(liveSeries));
  const liveCount = series.filter((s) => s.live).length;
  const payload: MarketPayload = { fetchedAt: liveCount ? new Date().toISOString() : null, liveCount, series };
  if (liveCount) cache = { at: Date.now(), payload }; // never cache a total failure
  return payload;
}
