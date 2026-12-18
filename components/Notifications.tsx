"use client";

import Link from "next/link";
import { useState } from "react";
import { ago, useNow } from "@/lib/clock";
import type { Level } from "@/lib/data/market";
import type { Locale } from "@/lib/i18n";
import { dismissToast, markAllRead, markRead, useNotifications, type Notice } from "@/lib/notify-client";

const BORDER: Record<Level, string> = { good: "border-s-[var(--good)]", warning: "border-s-[var(--warning)]", critical: "border-s-[var(--critical)]" };
const DOT: Record<Level, string> = { good: "bg-[var(--good)]", warning: "bg-[var(--warning)]", critical: "bg-[var(--critical)]" };

export function kindLabel(n: Notice, lang: Locale) {
  const ar = { new: "جديد", escalated: "تصاعد", eased: "تراجع", resolved: "عاد للطبيعي" };
  const en = { new: "New", escalated: "Escalated", eased: "Eased", resolved: "Back to normal" };
  return (lang === "ar" ? ar : en)[n.kind];
}

export function NotificationBell({ lang }: { lang: Locale }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const { notices } = useNotifications();
  const now = useNow();
  const [open, setOpen] = useState(false);
  const unread = notices.filter((n) => !n.read).length;

  return (
    <div className="relative">
      <button
        type="button"
        className="relative rounded-lg p-2 text-white/80 transition hover:bg-white/10 hover:text-white"
        aria-label={A(`التنبيهات، ${unread} غير مقروءة`, `Notifications, ${unread} unread`)}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        {unread > 0 && (
          <span className="num absolute -top-1.5 -end-1.5 min-w-5 rounded-full bg-[var(--critical)] px-1 text-center text-[11px] font-bold leading-5 text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <>
          <button aria-label={A("إغلاق", "Close")} className="fixed inset-0 z-30 cursor-default" onClick={() => setOpen(false)} />
          <div className="card absolute end-0 z-40 mt-2 text-ink w-[380px] max-w-[92vw] overflow-hidden p-0 shadow-xl">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <span className="text-sm font-semibold">{A("التنبيهات", "Notifications")}</span>
              {unread > 0 && (
                <button className="text-xs text-brand hover:underline" onClick={markAllRead}>
                  {A("قراءة الكل", "Read all")}
                </button>
              )}
            </div>
            <ul className="max-h-[420px] overflow-y-auto">
              {notices.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted">{A("لا توجد تنبيهات بعد. ستظهر هنا عند تغيّر أي مؤشر.", "No notifications yet. They appear here when an indicator changes.")}</li>}
              {notices.slice(0, 20).map((n) => (
                <li key={n.nid} className={`border-b border-line last:border-0 ${n.read ? "" : "bg-[var(--brand-soft)]/50"}`}>
                  <Link
                    href={`/${lang}${n.href}`}
                    className="flex gap-3 px-4 py-3 hover:bg-bg"
                    onClick={() => {
                      markRead(n.nid);
                      setOpen(false);
                    }}
                  >
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${DOT[n.level]}`} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-semibold leading-snug">{n.title[lang]}</span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-muted">{n.body[lang]}</span>
                      <span className="mt-1 block text-[11px] text-faint">
                        {kindLabel(n, lang)} · {ago(n.at, now, lang)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href={`/${lang}/alerts`} className="block border-t border-line px-4 py-2.5 text-center text-xs font-semibold text-brand hover:bg-bg" onClick={() => setOpen(false)}>
              {A("كل التنبيهات", "All alerts")}
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

export function Toasts({ lang }: { lang: Locale }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const { toasts } = useNotifications();
  return (
    <div className="no-print pointer-events-none fixed bottom-4 end-4 z-50 flex w-[360px] max-w-[92vw] flex-col gap-2" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.nid} role={t.level === "critical" ? "alert" : "status"} className={`toast-in card pointer-events-auto border-s-4 p-4 shadow-lg ${BORDER[t.level]}`}>
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold leading-snug">{t.title[lang]}</div>
              <div className="mt-1 text-xs leading-relaxed text-muted">{t.body[lang]}</div>
              <Link href={`/${lang}${t.href}`} className="mt-2 inline-block text-xs font-semibold text-brand hover:underline" onClick={() => dismissToast(t.nid)}>
                {A("التفاصيل", "Details")}
              </Link>
            </div>
            <button className="text-faint hover:text-ink" aria-label={A("إغلاق", "Dismiss")} onClick={() => dismissToast(t.nid)}>
              ×
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
