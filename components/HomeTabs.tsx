"use client";

import Link from "next/link";
import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import { evaluateAlerts, fiscalPressure, latestPoint } from "@/lib/alerts";
import { levelOf } from "@/lib/data/market";
import { num, signed } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { useLiveMarket } from "@/lib/live-client";
import { AnalyticsPanel } from "./AnalyticsPanel";
import { Sparkline } from "./charts";
import { CompassHero } from "./CompassHero";
import { DataHub } from "./DataHub";
import { Icon, type IconName } from "./icons";
import { StatusChip } from "./ui";

const TABS = ["overview", "live", "data", "analytics"] as const;
type Tab = (typeof TABS)[number];

const readHash = (): Tab => {
  const h = window.location.hash.slice(1) as Tab;
  return TABS.includes(h) ? h : "overview";
};
const subscribeHash = (l: () => void) => {
  window.addEventListener("hashchange", l);
  return () => window.removeEventListener("hashchange", l);
};

export function HomeTabs({ lang, overview }: { lang: Locale; overview: React.ReactNode }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const tab = useSyncExternalStore(subscribeHash, readHash, () => "overview" as Tab);
  const [focusDataset, setFocusDataset] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement>(null);

  const go = useCallback((t: string) => {
    history.replaceState(null, "", `#${t}`);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    barRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const items: { id: Tab; icon: IconName; label: string }[] = [
    { id: "overview", icon: "overview", label: A("نظرة عامة", "Overview") },
    { id: "live", icon: "interest", label: A("مباشر", "Live") },
    { id: "data", icon: "database", label: A("البيانات", "Data") },
    { id: "analytics", icon: "spark", label: A("التحليل", "Analysis") },
  ];

  return (
    <div className="space-y-6">
      <CompassHero lang={lang} onGo={go} />
      <div ref={barRef} className="sticky top-14 z-20 -mx-4 scroll-mt-20 border-b border-line bg-bg/90 px-4 backdrop-blur lg:-mx-8 lg:px-8">
        <div role="tablist" aria-label={A("أقسام لوحة القيادة", "Dashboard sections")} className="flex gap-1 overflow-x-auto sm:gap-4">
          {items.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => go(t.id)}
              className={`group relative flex items-center gap-2 whitespace-nowrap px-3 py-3.5 text-sm font-semibold transition ${
                tab === t.id ? "text-navy" : "text-muted hover:text-ink"
              }`}
            >
              <Icon name={t.icon} size={16} className={tab === t.id ? "text-gold" : ""} /> {t.label}
              {tab === t.id && <span className="absolute inset-x-2 -bottom-px h-[3px] rounded-t bg-navy" aria-hidden />}
            </button>
          ))}
        </div>
      </div>
      <div role="tabpanel" key={tab} className="tab-panel">
        {tab === "overview" && overview}
        {tab === "live" && <LiveTiles lang={lang} />}
        {tab === "data" && (
          <DataHub
            lang={lang}
            onAnalyse={(id) => {
              setFocusDataset(id);
              go("analytics");
            }}
          />
        )}
        {tab === "analytics" && <AnalyticsPanel key={focusDataset ?? "live"} lang={lang} initial={focusDataset} />}
      </div>
    </div>
  );
}

function LiveTiles({ lang }: { lang: Locale }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const m = useLiveMarket();
  const f = fiscalPressure(m);
  const fx = m.local.find((l) => l.id === "egpusd");
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        <div className="card flex flex-col gap-2 border-s-4 border-s-gold p-5">
          <div className="flex items-start justify-between gap-2">
            <span className="text-sm font-semibold">{A("الضغط على العجز", "Pressure on deficit")}</span>
            {f.level !== "good" && <StatusChip level={f.level} lang={lang} />}
          </div>
          <div key={f.total} className="num flash w-fit rounded text-3xl font-bold">
            {A(`${num(f.total / 1000, lang, 0)} مليار`, `EGP ${num(f.total / 1000, lang, 0)}bn`)}
          </div>
          <div className="text-xs text-muted">{A(`${num(f.gdpPct, lang, 2)}٪ من الناتج · عجز محتمل ${num(f.deficitGDP, lang, 1)}٪`, `${num(f.gdpPct, lang, 2)}% of GDP · possible deficit ${num(f.deficitGDP, lang, 1)}%`)}</div>
        </div>
        <div className="card flex flex-col gap-2 p-5">
          <div className="flex items-start justify-between gap-2">
            <span className="text-sm font-semibold">{A("الدولار مقابل الجنيه", "USD/EGP")}</span>
            {fx?.value != null && fx.value >= fx.thresholds.warning && <StatusChip level={fx.value >= fx.thresholds.critical ? "critical" : "warning"} lang={lang} />}
          </div>
          <div key={fx?.value ?? "na"} className="num flash w-fit rounded text-3xl font-bold">
            {fx?.value != null ? num(fx.value, lang, 2) : "—"}
          </div>
          <div className="text-xs text-muted">{fx?.value != null ? A(`افتراض الموازنة 47 · ${fx.date}`, `Budget assumption 47 · ${fx.date}`) : A("المصدر لا يستجيب الآن", "Source not responding")}</div>
        </div>
        {m.series.map((s) => {
          const lp = latestPoint(s);
          const ref = s.reference!.value;
          const isRate = s.unit.en === "%";
          return (
            <Link key={s.id} href={`/${lang}/markets`} className="card group flex flex-col gap-1 p-5 transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex items-start justify-between gap-2">
                <span className="text-[13px] font-medium text-muted">{s.name[lang]}</span>
                {levelOf(s, lp.value) !== "good" && <StatusChip level={levelOf(s, lp.value)} lang={lang} />}
              </div>
              <div className="flex items-baseline gap-2">
                <span key={lp.value} className="num flash rounded text-[28px] font-bold leading-tight text-ink">
                  {num(lp.value, lang, 2)}
                  {isRate ? "%" : ""}
                </span>
                <span className={`num text-xs font-semibold ${lp.value >= ref ? "text-[var(--critical-ink)]" : "text-[var(--good-ink)]"}`}>
                  {lp.value >= ref ? "▲" : "▼"} {isRate ? `${signed(lp.value - ref, lang, 2)} ${A("نقطة", "pp")}` : `${signed(((lp.value - ref) / ref) * 100, lang, 1)}%`}
                </span>
              </div>
              <div className="text-[11px] text-faint">{A("مقابل افتراض الموازنة (الخط المتقطع)", "vs budget assumption (dashed line)")}</div>
              <div className="mt-2">
                <Sparkline values={s.points.slice(-24).map((p) => p.value)} refValue={ref} fluid />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

/** Top active alerts, for the overview tab. */
export function TopAlerts({ lang }: { lang: Locale }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const m = useLiveMarket();
  const act = evaluateAlerts(m).filter((a) => a.level !== "good").slice(0, 4);
  return (
    <section className="card p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold">
          <Icon name="alerts" /> {A("أهم التنبيهات الآن", "Top alerts now")}
        </h2>
        <Link href={`/${lang}/alerts`} className="group inline-flex items-center gap-1 text-xs font-semibold text-brand">
          {A("الكل", "All")} <Icon name="arrow" size={14} />
        </Link>
      </div>
      {act.length === 0 ? (
        <div className="flex items-center gap-3 rounded-xl bg-[#eef8f0] p-4">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-[var(--good-ink)]">
            <Icon name="check" size={18} />
          </span>
          <div>
            <div className="text-sm font-semibold text-[var(--good-ink)]">{A("كل المؤشرات ضمن الحدود", "Everything is within range")}</div>
            <div className="text-xs text-muted">{A("سنُنبّهك فور حدوث أي تغيير.", "You'll be notified as soon as anything changes.")}</div>
          </div>
        </div>
      ) : (
        <ul className="space-y-2">
          {act.map((a) => (
            <li key={a.id}>
              <Link href={`/${lang}${a.href}`} className="flex items-start gap-3 rounded-lg p-2 transition hover:bg-bg">
                <StatusChip level={a.level} lang={lang} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{a.title[lang].split(":")[0]}</span>
                  <span className="block text-xs leading-relaxed text-muted">{a.body[lang]}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
