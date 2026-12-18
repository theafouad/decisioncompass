"use client";

/** One shared poller for /api/market; every chart that reads market data re-renders on update. */
import { useSyncExternalStore } from "react";
import { snapshotPayload, type LiveSeries, type MarketPayload, type Point } from "./data/live-shared";
import { latestPoint } from "./alerts";

export type LiveState = MarketPayload & { status: "idle" | "loading" | "live" | "offline"; checkedAt: string | null };

const POLL_MS = 60 * 1000; // the server caches sources for 5 minutes, so polling is cheap
let state: LiveState = { ...snapshotPayload(), status: "idle", checkedAt: null };
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;
let inflight = false;

function set(next: Partial<LiveState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export async function refreshMarket(force = false) {
  if (inflight) return;
  inflight = true;
  set({ status: "loading" });
  try {
    const res = await fetch(`/api/market${force ? "?force=1" : ""}`, { cache: "no-store" });
    const data = (await res.json()) as MarketPayload;
    const checkedAt = new Date().toISOString();
    if (data.liveCount > 0) set({ ...data, status: "live", checkedAt });
    else set({ status: state.liveCount > 0 ? "live" : "offline", checkedAt });
  } catch {
    set({ status: state.liveCount > 0 ? "live" : "offline", checkedAt: new Date().toISOString() });
  } finally {
    inflight = false;
  }
}

function onVisible() {
  if (document.visibilityState === "visible") void refreshMarket();
}

function subscribe(l: () => void) {
  listeners.add(l);
  if (!timer) {
    void refreshMarket();
    timer = setInterval(() => void refreshMarket(), POLL_MS);
    document.addEventListener("visibilitychange", onVisible);
  }
  return () => {
    listeners.delete(l);
    if (!listeners.size && timer) {
      clearInterval(timer);
      timer = null;
      document.removeEventListener("visibilitychange", onVisible);
    }
  };
}

const serverState: LiveState = { ...snapshotPayload(), status: "idle", checkedAt: null };

export function useLiveMarket(): LiveState {
  return useSyncExternalStore(subscribe, () => state, () => serverState);
}

export function useSeries(id: string): LiveSeries {
  return useLiveMarket().series.find((s) => s.id === id)!;
}

/** Most recent reading: the daily value when FRED has a newer one than the monthly average. */
export const latest: (s: LiveSeries) => Point = latestPoint;
