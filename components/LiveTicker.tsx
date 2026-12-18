"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { evaluateAlerts, fiscalPressure, latestPoint } from "@/lib/alerts";
import { ago, useNow } from "@/lib/clock";
import { levelOf, type Level } from "@/lib/data/market";
import { num, signed } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { useLiveMarket } from "@/lib/live-client";
import { ingestAlerts, registerNavigator } from "@/lib/notify-client";

const TONE: Record<Level, string> = { good: "text-[var(--good-ink)]", warning: "text-[var(--warning-ink)]", critical: "text-[var(--critical-ink)]" };
const MARK: Record<Level, string> = { good: "●", warning: "!", critical: "▲" };

type Item = { id: string; name: string; value: string; delta: string; level: Level };

/** Live strip under the header. Also runs the alert engine on every fresh reading. */
export function LiveTicker({ lang }: { lang: Locale }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const m = useLiveMarket();
  const now = useNow();
  const live = m.liveCount > 0;
  const router = useRouter();

  useEffect(() => {
    registerNavigator((href) => router.push(href));
    return () => registerNavigator(null);
  }, [router]);

  useEffect(() => {
    if (live && m.checkedAt) ingestAlerts(evaluateAlerts(m));
  }, [m.checkedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  const items: Item[] = [];
  for (const l of m.local) {
    if (l.value == null) continue;
    const lvl: Level = l.value >= l.thresholds.critical ? "critical" : l.value >= l.thresholds.warning ? "warning" : "good";
    items.push({ id: l.id, name: l.name[lang], value: num(l.value, lang, 2), delta: `${signed(((l.value - l.reference.value) / l.reference.value) * 100, lang, 1)}%`, level: lvl });
  }
  for (const s of m.series) {
    const lp = latestPoint(s);
    const ref = s.reference!.value;
    const isRate = s.unit.en === "%";
    items.push({
      id: s.id,
      name: s.name[lang],
      value: `${num(lp.value, lang, 2)}${isRate ? "%" : ""}`,
      delta: isRate ? `${signed(lp.value - ref, lang, 2)} ${A("نقطة", "pp")}` : `${signed(((lp.value - ref) / ref) * 100, lang, 1)}%`,
      level: levelOf(s, lp.value),
    });
  }
  const f = fiscalPressure(m);
  items.push({
    id: "fiscal",
    name: A("الضغط المقدّر على العجز", "Est. pressure on deficit"),
    value: A(`${num(f.total / 1000, lang, 0)} مليار جنيه`, `EGP ${num(f.total / 1000, lang, 0)}bn`),
    delta: `${num(f.gdpPct, lang, 2)}% ${A("من الناتج", "of GDP")}`,
    level: f.level,
  });

  const row = (dup: boolean) =>
    items.map((it) => (
      <Link key={`${it.id}-${dup}`} href={`/${lang}/alerts`} aria-hidden={dup || undefined} tabIndex={dup ? -1 : undefined} className="flex items-center gap-2 whitespace-nowrap px-4 hover:underline">
        <span className="text-muted">{it.name}</span>
        <span key={it.value} className="num flash rounded px-1 font-semibold text-ink">
          {it.value}
        </span>
        <span className={`num text-[11px] font-semibold ${TONE[it.level]}`}>
          <span aria-hidden>{MARK[it.level]}</span> {it.delta}
        </span>
      </Link>
    ));

  return (
    <div className="no-print flex items-center border-b border-line bg-white text-xs">
      <div className="flex shrink-0 items-center gap-2 border-e border-line px-4 py-2">
        <span className={`live-dot ${live ? "" : "off"}`} aria-hidden />
        <span className="font-semibold">{live ? A("مباشر", "LIVE") : m.status === "offline" ? A("غير متصل", "Offline") : A("اتصال…", "Connecting…")}</span>
        {live && <span className="hidden text-faint sm:inline">{ago(m.fetchedAt, now, lang)}</span>}
      </div>
      <div className="ticker min-w-0 flex-1 overflow-hidden py-2" role="marquee" aria-label={A("شريط المؤشرات المباشر", "Live indicators ticker")}>
        <div className="ticker-track">
          {row(false)}
          {row(true)}
        </div>
      </div>
    </div>
  );
}
