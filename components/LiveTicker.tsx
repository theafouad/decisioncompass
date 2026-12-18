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


type Item = { id: string; name: string; value: string; delta: string; up: boolean | null; level: Level };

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
    items.push({ id: l.id, name: l.name[lang], value: num(l.value, lang, 2), delta: `${signed(((l.value - l.reference.value) / l.reference.value) * 100, lang, 1)}%`, up: l.value >= l.reference.value, level: lvl });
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
      up: lp.value >= ref,
      level: levelOf(s, lp.value),
    });
  }
  const f = fiscalPressure(m);
  items.push({
    id: "fiscal",
    name: A("الضغط المقدّر على العجز", "Est. pressure on deficit"),
    value: A(`${num(f.total / 1000, lang, 0)} مليار جنيه`, `EGP ${num(f.total / 1000, lang, 0)}bn`),
    delta: `${num(f.gdpPct, lang, 2)}% ${A("من الناتج", "of GDP")}`,
    up: null, // a level, not a change: no arrow
    level: f.level,
  });

  return (
    <div className="no-print border-b border-white/[0.07] bg-[#071a35] text-[11.5px] text-white/60">
      <div className="no-scrollbar flex h-9 items-center gap-5 overflow-x-auto whitespace-nowrap px-4 lg:px-8" aria-label={A("المؤشرات المباشرة", "Live indicators")}>
        <span className="flex shrink-0 items-center gap-1.5">
          <span className={`live-dot ${live ? "" : "off"}`} aria-hidden />
          <span className="font-semibold text-white/85">{live ? A("مباشر", "Live") : m.status === "offline" ? A("غير متصل", "Offline") : A("اتصال…", "Connecting…")}</span>
          {live && <span className="text-white/40">· {ago(m.fetchedAt, now, lang)}</span>}
        </span>
        {items.map((it) => (
          <Link key={it.id} href={`/${lang}/markets`} className="flex shrink-0 items-center gap-1.5 transition hover:text-white" title={A("مقارنة بافتراض الموازنة", "vs budget assumption")}>
            <span>{it.name}:</span>
            <span key={it.value} className="num flash rounded px-0.5 font-semibold text-white">
              {it.value}
            </span>
            {it.up === null ? (
              <span className="num text-white/55">{it.delta}</span>
            ) : (
              <span className={`num font-semibold ${it.up ? "text-[#5ee08a]" : "text-[#ff8a8a]"}`}>
                <span aria-hidden>{it.up ? "▲" : "▼"}</span> {it.delta.replace(/^[+\u2212-]/, "")}
              </span>
            )}
          </Link>
        ))}
      </div>
    </div>
  );
}
