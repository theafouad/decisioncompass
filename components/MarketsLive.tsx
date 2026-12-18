"use client";

import { Chart } from "./charts";
import { CiteList, StatusChip } from "./ui";
import { LiveBadge } from "./LiveBadge";
import { changePct, levelOf } from "@/lib/data/market";
import { latest, useLiveMarket } from "@/lib/live-client";
import { monthLabel, num, signed } from "@/lib/format";
import type { Locale } from "@/lib/i18n";

export function MarketsLive({ lang }: { lang: Locale }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const { series } = useLiveMarket();
  const day = (iso: string) => new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));

  return (
    <div className="space-y-4">
      <LiveBadge lang={lang} />
      <div className="grid gap-6 xl:grid-cols-2">
        {series.map((s) => {
          const lp = latest(s);
          const isDaily = lp === s.daily;
          const ref = s.reference!;
          const dev = ((lp.value - ref.value) / ref.value) * 100;
          return (
            <div key={s.id} id={`ind-${s.id}`} className="card scroll-mt-24 p-5">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-[15px] font-semibold">{s.name[lang]}</h2>
                  <div className="text-xs text-muted">
                    {s.unit[lang]} · {s.live ? A("مباشر", "Live") : A("لقطة", "Snapshot")}
                  </div>
                </div>
                {levelOf(s, lp.value) !== "good" && <StatusChip level={levelOf(s, lp.value)} lang={lang} />}
              </div>
              <div className="mb-4 grid grid-cols-3 gap-3 text-center">
                <Stat
                  label={`${isDaily ? A("آخر قراءة يومية", "Latest daily") : A("آخر قراءة", "Latest")} · ${isDaily ? day(lp.date) : monthLabel(lp.date, lang)}`}
                  value={num(lp.value, lang, 2)}
                />
                <Stat label={A("التغير السنوي (شهري)", "Year-on-year (monthly)")} value={Number.isFinite(changePct(s, 12)) ? `${signed(changePct(s, 12), lang, 1)}%` : "—"} />
                <Stat label={A("الانحراف عن المرجع", "Vs reference")} value={`${signed(dev, lang, 1)}%`} />
              </div>
              <Chart
                lang={lang}
                height={220}
                showTitle={false}
                spec={{
                  kind: "line",
                  title: s.name[lang],
                  unit: s.unit[lang] === "%" ? "%" : "",
                  labels: s.points.map((p) => monthLabel(p.date, lang)),
                  series: [{ name: s.name[lang], values: s.points.map((p) => p.value), slot: 1 }],
                  refLine: { value: ref.value, label: ref.label[lang] },
                }}
              />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-muted">
                  {A("حدود الإنذار", "Alert thresholds")}: {A("تحذير", "warn")} ≥ {num(s.thresholds!.warning, lang, 2)} · {A("حرج", "critical")} ≥ {num(s.thresholds!.critical, lang, 2)}
                </span>
                <CiteList lang={lang} cites={[{ source: s.source }]} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-bg px-2 py-2.5">
      <div className="num text-lg font-bold">{value}</div>
      <div className="text-[11px] leading-tight text-muted">{label}</div>
    </div>
  );
}
