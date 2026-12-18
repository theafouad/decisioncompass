"use client";

/** A shared one-second clock for "updated N seconds ago" labels. */
import { useSyncExternalStore } from "react";

let now = Date.now();
const ls = new Set<() => void>();
let t: ReturnType<typeof setInterval> | null = null;

function subscribe(l: () => void) {
  ls.add(l);
  if (!t)
    t = setInterval(() => {
      now = Date.now();
      ls.forEach((f) => f());
    }, 1000);
  return () => {
    ls.delete(l);
    if (!ls.size && t) {
      clearInterval(t);
      t = null;
    }
  };
}

export function useNow() {
  return useSyncExternalStore(subscribe, () => now, () => 0);
}

export function ago(iso: string | null, nowMs: number, lang: "ar" | "en") {
  if (!iso || !nowMs) return "";
  const s = Math.max(0, Math.round((nowMs - Date.parse(iso)) / 1000));
  const rtf = new Intl.RelativeTimeFormat(lang === "ar" ? "ar-EG" : "en", { numeric: "auto" });
  if (s < 60) return rtf.format(-s, "second");
  if (s < 3600) return rtf.format(-Math.round(s / 60), "minute");
  if (s < 86400) return rtf.format(-Math.round(s / 3600), "hour");
  return rtf.format(-Math.round(s / 86400), "day");
}

const never = () => () => {};
/** Today's date (ISO, browser time). Empty string while prerendering on the server. */
export function useToday() {
  return useSyncExternalStore(never, () => new Date().toISOString().slice(0, 10), () => "");
}
