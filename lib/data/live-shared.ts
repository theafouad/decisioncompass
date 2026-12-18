/** Types and snapshot fallback shared by the /api/market server code and the client poller. */
import { MARKET, type Series } from "./market";

export type Point = { date: string; value: number };
export type LiveSeries = Series & { live: boolean; daily?: Point };
export type MarketPayload = { fetchedAt: string | null; liveCount: number; series: LiveSeries[] };

export function snapshotPayload(): MarketPayload {
  return { fetchedAt: null, liveCount: 0, series: MARKET.map((s) => ({ ...s, live: false })) };
}
