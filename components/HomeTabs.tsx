"use client";

import Link from "next/link";
import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import { evaluateAlerts } from "@/lib/alerts";
import type { Locale } from "@/lib/i18n";
import { useLiveMarket } from "@/lib/live-client";
import { AnalyticsPanel } from "./AnalyticsPanel";
import { IndicatorTable, MarketHighlights } from "./IndicatorTable";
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
      <div ref={barRef} className="sticky top-16 z-20 -mx-4 scroll-mt-20 border-b border-line bg-bg/90 px-4 backdrop-blur lg:-mx-8 lg:px-8">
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
  return (
    <div className="space-y-5">
      <MarketHighlights lang={lang} />
      <IndicatorTable lang={lang} />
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
