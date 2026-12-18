/** Types and snapshot fallback shared by the /api/market server code and the client poller. */
import { ASSUMPTIONS } from "./budget";
import { MARKET, type Series } from "./market";
import type { L } from "../i18n";

export type Point = { date: string; value: number };
export type LiveSeries = Series & { live: boolean; daily?: Point };

/** A local (Egyptian) indicator with a single latest reading. `value` is null when no live source answered. */
export type LocalIndicator = {
  id: string;
  name: L;
  unit: L;
  source: L;
  sourceUrl: string;
  reference: { value: number; label: L };
  thresholds: { warning: number; critical: number; direction: "up" | "down" };
  value: number | null;
  date: string | null;
  live: boolean;
};

export type MarketPayload = { fetchedAt: string | null; liveCount: number; series: LiveSeries[]; local: LocalIndicator[] };

export const LOCAL_BASE: Omit<LocalIndicator, "value" | "date" | "live">[] = [
  {
    id: "egpusd",
    name: { ar: "سعر الدولار مقابل الجنيه", en: "USD/EGP exchange rate" },
    unit: { ar: "جنيه/دولار", en: "EGP per USD" },
    source: { ar: "ExchangeRate-API (مجاني، يومي)", en: "ExchangeRate-API (free, daily)" },
    sourceUrl: "https://www.exchangerate-api.com",
    reference: { value: ASSUMPTIONS.egpUsd, label: { ar: `افتراض الموازنة ${ASSUMPTIONS.egpUsd} جنيهاً`, en: `Budget assumption EGP ${ASSUMPTIONS.egpUsd}` } },
    thresholds: { warning: 49, critical: 51, direction: "up" },
  },
];

export function snapshotPayload(): MarketPayload {
  return {
    fetchedAt: null,
    liveCount: 0,
    series: MARKET.map((s) => ({ ...s, live: false })),
    local: LOCAL_BASE.map((b) => ({ ...b, value: null, date: null, live: false })),
  };
}
