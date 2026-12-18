"use client";

/**
 * Notifications: compares each live evaluation with the last one the user saw and records
 * escalations, changes and recoveries. Persists in localStorage; shows toasts and, when the
 * user allows it, desktop notifications.
 */
import { useSyncExternalStore } from "react";
import type { Level } from "./data/market";
import type { Alert } from "./alerts";
import type { L, Locale } from "./i18n";

export type Notice = {
  nid: string;
  alertId: string;
  level: Level;
  prev: Level | null;
  kind: "new" | "escalated" | "eased" | "resolved";
  title: L;
  body: L;
  href: string;
  at: string;
  read: boolean;
};

type Prefs = { desktop: boolean; sound: boolean };
type State = { notices: Notice[]; toasts: Notice[]; prefs: Prefs; permission: NotificationPermission | "unsupported" };

const K_LEVELS = "dc.alertLevels.v1";
const K_NOTICES = "dc.notices.v1";
const K_PREFS = "dc.notifyPrefs.v1";
const MAX = 60;
const RANK: Record<Level, number> = { good: 0, warning: 1, critical: 2 };

const read = <T,>(k: string, d: T): T => {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : d;
  } catch {
    return d;
  }
};
const write = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* storage full or blocked: keep in memory */
  }
};

const EMPTY: State = { notices: [], toasts: [], prefs: { desktop: false, sound: false }, permission: "unsupported" };
let state: State = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  state = {
    notices: read<Notice[]>(K_NOTICES, []),
    toasts: [],
    prefs: read<Prefs>(K_PREFS, { desktop: false, sound: false }),
    permission: "Notification" in window ? Notification.permission : "unsupported",
  };
}
function set(next: Partial<State>) {
  state = { ...state, ...next };
  if (next.notices) write(K_NOTICES, state.notices);
  if (next.prefs) write(K_PREFS, state.prefs);
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  load();
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useNotifications(): State {
  return useSyncExternalStore(
    subscribe,
    () => (load(), state),
    () => EMPTY,
  );
}

let navigate: ((href: string) => void) | null = null;
/** The app registers its router so a desktop notification click navigates client-side. */
export function registerNavigator(fn: ((href: string) => void) | null) {
  navigate = fn;
}

const uiLang = (): Locale => (document.documentElement.lang === "en" ? "en" : "ar");

function beep() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.08, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.35);
  } catch {
    /* audio blocked until the user interacts: ignore */
  }
}

function desktop(n: Notice) {
  if (!state.prefs.desktop || state.permission !== "granted") return;
  const lang = uiLang();
  try {
    const dn = new Notification(n.title[lang], { body: n.body[lang], tag: n.alertId, icon: "/icon.svg", lang, dir: lang === "ar" ? "rtl" : "ltr" });
    dn.onclick = () => {
      window.focus();
      navigate?.(`/${lang}${n.href}`);
      dn.close();
    };
  } catch {
    /* some browsers only allow notifications from a service worker */
  }
}

function toast(n: Notice) {
  set({ toasts: [n, ...state.toasts].slice(0, 4) });
  setTimeout(() => dismissToast(n.nid), n.level === "critical" ? 12000 : 8000);
}

/** Feed the latest evaluation. The first ever run records current non-normal alerts without desktop pop-ups. */
export function ingestAlerts(alerts: Alert[]) {
  load();
  const firstRun = localStorage.getItem(K_LEVELS) === null;
  const prev = read<Record<string, Level>>(K_LEVELS, {});
  const now = new Date().toISOString();
  const fresh: Notice[] = [];
  const seen = new Set<string>();

  for (const a of alerts) {
    seen.add(a.id);
    const before = prev[a.id] ?? null;
    if (before === a.level) continue;
    if (before === null && a.level === "good") continue; // nothing to say about a new indicator that is fine
    const kind: Notice["kind"] =
      before === null ? "new" : a.level === "good" ? "resolved" : RANK[a.level] > RANK[before] ? "escalated" : "eased";
    fresh.push({ nid: `${a.id}-${now}`, alertId: a.id, level: a.level, prev: before, kind, title: a.title, body: a.body, href: a.href, at: now, read: false });
  }
  // Alerts that disappeared (e.g. a momentum flag that passed) count as resolved.
  for (const [id, lvl] of Object.entries(prev)) {
    if (!seen.has(id) && lvl !== "good") {
      fresh.push({
        nid: `${id}-${now}`,
        alertId: id,
        level: "good",
        prev: lvl,
        kind: "resolved",
        title: { ar: "انتهى التنبيه", en: "Alert cleared" },
        body: { ar: "لم يعد هذا المؤشر يستدعي التنبيه.", en: "This indicator no longer triggers an alert." },
        href: "/alerts",
        at: now,
        read: false,
      });
    }
  }

  write(K_LEVELS, Object.fromEntries(alerts.map((a) => [a.id, a.level])));
  if (!fresh.length) return;
  set({ notices: [...fresh, ...state.notices].slice(0, MAX) });

  if (firstRun) {
    const n = fresh.filter((f) => f.level !== "good").length;
    if (n)
      toast({
        ...fresh[0],
        nid: `summary-${now}`,
        title: { ar: `${n} تنبيهات نشطة`, en: `${n} active alerts` },
        body: { ar: "افتح مركز التنبيهات للاطلاع على التفاصيل والأثر على الموازنة.", en: "Open the alert centre for details and budget impact." },
        href: "/alerts",
      });
    return;
  }
  const important = fresh.filter((f) => f.kind !== "eased");
  important.forEach((f) => {
    toast(f);
    desktop(f);
  });
  if (state.prefs.sound && important.some((f) => f.level === "critical")) beep();
}

export function dismissToast(nid: string) {
  set({ toasts: state.toasts.filter((t) => t.nid !== nid) });
}
export function markAllRead() {
  set({ notices: state.notices.map((n) => ({ ...n, read: true })) });
}
export function markRead(nid: string) {
  set({ notices: state.notices.map((n) => (n.nid === nid ? { ...n, read: true } : n)) });
}
export function clearNotices() {
  set({ notices: [] });
}
export function setSound(on: boolean) {
  set({ prefs: { ...state.prefs, sound: on } });
}
export async function setDesktop(on: boolean) {
  if (!on) return set({ prefs: { ...state.prefs, desktop: false } });
  if (!("Notification" in window)) return set({ permission: "unsupported" });
  const permission = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
  set({ permission, prefs: { ...state.prefs, desktop: permission === "granted" } });
}
