"use client";

import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import type { Locale } from "@/lib/i18n";
import { AnalyticsPanel } from "./AnalyticsPanel";
import { IndicatorTable } from "./IndicatorTable";
import { HomeHighlights } from "./HomeHighlights";
import { MinisterBrief } from "./MinisterBrief";
import { DataHub } from "./DataHub";
import { Icon, type IconName } from "./icons";

const TABS = ["live", "overview", "data", "analytics"] as const;
type Tab = (typeof TABS)[number];

const readHash = (): Tab => {
  const h = window.location.hash.slice(1) as Tab;
  return TABS.includes(h) ? h : "live";
};
const subscribeHash = (l: () => void) => {
  window.addEventListener("hashchange", l);
  return () => window.removeEventListener("hashchange", l);
};

export function HomeTabs({ lang, overview, reports }: { lang: Locale; overview: React.ReactNode; reports?: React.ReactNode }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const tab = useSyncExternalStore(subscribeHash, readHash, () => "live" as Tab);
  const [focusDataset, setFocusDataset] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement>(null);

  const go = useCallback((t: string) => {
    history.replaceState(null, "", `#${t}`);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    barRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const items: { id: Tab; icon: IconName; label: string }[] = [
    { id: "live", icon: "markets", label: A("المؤشرات", "Indicators") },
    { id: "overview", icon: "chart", label: A("الموازنة", "Budget") },
    { id: "data", icon: "database", label: A("البيانات", "Data") },
    { id: "analytics", icon: "spark", label: A("التحليل", "Analysis") },
  ];

  return (
    <div className="space-y-6">
      <MinisterBrief lang={lang} />
      <HomeHighlights lang={lang} />
      <div ref={barRef} className="sticky top-16 z-20 -mx-4 scroll-mt-20 bg-bg/90 px-4 py-2 backdrop-blur lg:-mx-8 lg:px-8">
        <div role="tablist" aria-label={A("أقسام الصفحة الرئيسية", "Home sections")} className="no-scrollbar flex gap-1.5 overflow-x-auto">
          {items.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={(e) => {
                e.currentTarget.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
                go(t.id);
              }}
              className={`flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-[13.5px] font-bold transition ${
                tab === t.id ? "bg-navy text-white" : "text-muted hover:bg-white hover:text-ink"
              }`}
            >
              <Icon name={t.icon} size={15} className={tab === t.id ? "text-gold-bright" : ""} /> {t.label}
            </button>
          ))}
        </div>
      </div>
      <div role="tabpanel" key={tab} className="tab-panel">
        {tab === "overview" && overview}
        {tab === "live" && (
          <div className="space-y-8">
            <IndicatorTable lang={lang} />
            {reports}
          </div>
        )}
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
