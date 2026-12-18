"use client";

import { useEffect, useMemo, useState } from "react";
import { analyse, correlation, type Pt } from "@/lib/analytics";
import { loadDataset, useDatasets } from "@/lib/data-client";
import { datasetName } from "@/lib/datasets/catalog";
import type { Dataset } from "@/lib/datasets/types";
import { num } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { useLiveMarket } from "@/lib/live-client";
import { ForecastChart } from "./ForecastChart";
import { Icon } from "./icons";

type Pick = { src: string; key: string };
const LIVE = "live";
const TONE = { good: "border-s-[var(--good)]", info: "border-s-[var(--series-1)]", warning: "border-s-[var(--warning)]", critical: "border-s-[var(--critical)]" };

function useSeriesOptions(lang: Locale, src: string, measure: "mean" | "sum") {
  const m = useLiveMarket();
  const [ds, setDs] = useState<Dataset | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  useEffect(() => {
    if (src === LIVE) return;
    let alive = true;
    loadDataset(src).then(
      (d) => alive && (setDs(d), setLoadingId(null)),
      () => alive && setLoadingId(null),
    );
    return () => {
      alive = false;
    };
  }, [src]);
  const loading = src !== LIVE && (ds?.id !== src || loadingId === src);
  const options = useMemo(() => {
    if (src === LIVE) return m.series.map((s) => ({ key: s.id, name: s.name[lang], points: s.points.map((p) => ({ date: p.date, value: p.value })) as Pt[], multi: false }));
    if (!ds || ds.id !== src) return [];
    const single = ds.series.length === 1;
    return ds.series.map((s) => ({ key: s.key, name: single ? datasetName(ds, lang) : s.name, points: s.points.map((p) => ({ date: p.date, value: measure === "sum" ? p.sum : p.mean })), multi: s.points.some((p) => p.n > 1) }));
  }, [src, ds, m.series, lang, measure]);
  return { options, loading };
}

export function AnalyticsPanel({ lang, initial }: { lang: Locale; initial?: string | null }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const { items } = useDatasets();
  const [pick, setPick] = useState<Pick>({ src: initial ?? LIVE, key: "" });
  const [cmp, setCmp] = useState<Pick>({ src: LIVE, key: "" });
  const [measure, setMeasure] = useState<"mean" | "sum">("mean");
  const [horizon, setHorizon] = useState<number | undefined>(undefined);
  const main = useSeriesOptions(lang, pick.src, measure);
  const other = useSeriesOptions(lang, cmp.src, "mean");
  const cur = main.options.find((o) => o.key === pick.key) ?? main.options[0];
  const cmpSeries = other.options.find((o) => o.key === cmp.key);
  const a = useMemo(() => (cur ? analyse(cur.points, { horizon }) : null), [cur, horizon]);
  const corr = useMemo(() => (cur && cmpSeries && cmpSeries !== cur ? correlation(cur.points, cmpSeries.points) : null), [cur, cmpSeries]);
  const sources = [{ id: LIVE, name: A("الأسواق المباشرة", "Live markets") }, ...items.filter((d) => d.seriesCount > 0).map((d) => ({ id: d.id, name: datasetName(d, lang) }))];

  return (
    <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
      <aside className="card h-fit space-y-5 p-5 lg:sticky lg:top-24">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Icon name="spark" className="text-[var(--gold)]" /> {A("التحليل الذكي", "Smart analysis")}
        </div>
        <Picker sources={sources} value={pick} onChange={setPick} opts={main.options} label={A("السلسلة", "Series")} />
        {cur?.multi && (
          <div className="grid gap-2">
            <span className="text-xs font-semibold text-muted">{A("طريقة التجميع لكل تاريخ", "Combine rows per date")}</span>
            <div className="flex gap-1 rounded-xl bg-bg p-1">
              {(["mean", "sum"] as const).map((k) => (
                <button key={k} onClick={() => setMeasure(k)} className={`flex-1 rounded-lg px-2 py-1 text-xs font-semibold ${measure === k ? "bg-white text-brand shadow-sm" : "text-muted"}`}>
                  {k === "mean" ? A("متوسط", "Average") : A("مجموع", "Total")}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="grid gap-2">
          <span className="text-xs font-semibold text-muted">{A("مدى التوقع", "Forecast range")}</span>
          <select className="input" value={horizon ?? 0} onChange={(e) => setHorizon(Number(e.target.value) || undefined)}>
            <option value={0}>{A("تلقائي", "Auto")}</option>
            {[3, 6, 12, 24].map((h) => (
              <option key={h} value={h}>
                {num(h, lang, 0)} {A("فترات", "periods")}
              </option>
            ))}
          </select>
        </div>
        <div className="border-t border-line pt-4">
          <Picker sources={sources} value={cmp} onChange={setCmp} opts={other.options} label={A("قارن مع (اختياري)", "Compare with (optional)")} />
        </div>
        <p className="text-[11px] leading-relaxed text-faint">
          {A(
            "يتعلّم النموذج من تاريخ السلسلة نفسها (تنعيم أسّي يختار معاملاته تلقائياً)، ويُختبر على آخر فترات قبل عرض التوقع.",
            "The model learns from the series' own history (exponential smoothing that picks its own parameters) and is back-tested on recent periods before forecasting.",
          )}
        </p>
      </aside>

      <div className="space-y-6">
        {main.loading ? (
          <div className="card h-80 animate-pulse" />
        ) : !cur || !a ? (
          <div className="card p-8 text-center text-sm text-muted">{A("اختر سلسلة فيها ٦ نقاط على الأقل.", "Pick a series with at least 6 points.")}</div>
        ) : (
          <div key={`${pick.src}-${cur.key}-${measure}`} className="tab-panel space-y-6">
            <section className="card p-5">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-[15px] font-semibold">{cur.name}</h2>
                <div className="flex gap-3 text-xs text-muted" dir="ltr">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-[3px] w-4 rounded bg-[var(--series-1)]" /> {A("الفعلي", "Actual")}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-[3px] w-4 rounded bg-[var(--series-2)]" /> {A("التوقع", "Forecast")}
                  </span>
                  {a.outliers.length > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[var(--critical)]" /> {A("قيمة شاذة", "Unusual")}
                    </span>
                  )}
                </div>
              </div>
              <ForecastChart a={a} lang={lang} />
            </section>
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
              <Tile label={A("آخر قيمة", "Latest")} value={num(a.last.value, lang, 2)} sub={a.last.date} />
              <Tile label={A("الاتجاه السنوي", "Trend per year")} value={`${a.trend.perYearPct >= 0 ? "+" : "−"}${num(Math.abs(a.trend.perYearPct), lang, 1)}%`} sub={`R² ${num(a.trend.r2, lang, 2)}`} />
              <Tile label={A("التوقع في النهاية", "Forecast at end")} value={num(a.model.forecast[a.horizon - 1].value, lang, 2)} sub={a.futureDates[a.horizon - 1]} />
              <Tile label={A("دقة النموذج", "Model accuracy")} value={a.test ? `${num(Math.max(0, 100 - a.test.mape), lang, 1)}%` : "—"} sub={a.test ? (a.test.beatsNaive ? A("أفضل من الافتراض البسيط", "Beats the simple guess") : a.test.tie ? A("مثل الافتراض البسيط", "Same as simple guess") : A("استخدم بحذر", "Use with care")) : A("بيانات قليلة", "Too little data")} />
            </div>
            <section className="card p-5">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <Icon name="spark" className="text-[var(--gold)]" /> {A("ما الذي تقوله البيانات", "What the data says")}
              </h3>
              <ul className="space-y-2">
                {a.insights.map((ins, k) => (
                  <li key={k} className={`rise-in rounded-lg border-s-4 bg-bg px-3 py-2 text-sm leading-relaxed ${TONE[ins.tone]}`} style={{ animationDelay: `${k * 70}ms` }}>
                    {ins.text[lang]}
                  </li>
                ))}
                {corr && (
                  <li className={`rise-in rounded-lg border-s-4 bg-bg px-3 py-2 text-sm leading-relaxed ${TONE[Math.abs(corr.r) >= 0.5 ? "warning" : "info"]}`}>
                    {A(
                      `الارتباط مع «${cmpSeries!.name}»: ${num(corr.r, lang, 2)} (${Math.abs(corr.r) >= 0.7 ? "قوي" : Math.abs(corr.r) >= 0.4 ? "متوسط" : "ضعيف"}، ${corr.r >= 0 ? "يتحركان معاً" : "يتحركان عكسياً"}) على ${num(corr.n, lang, 0)} فترة مشتركة.`,
                      `Correlation with "${cmpSeries!.name}": ${num(corr.r, lang, 2)} (${Math.abs(corr.r) >= 0.7 ? "strong" : Math.abs(corr.r) >= 0.4 ? "moderate" : "weak"}, ${corr.r >= 0 ? "they move together" : "they move in opposite directions"}) over ${corr.n} shared periods.`,
                    )}
                  </li>
                )}
              </ul>
              <p className="mt-3 text-[11px] text-faint">{A("نتائج إحصائية للمساعدة في القرار، وليست بديلاً عن تقدير الخبير.", "Statistical results to support decisions, not a substitute for expert judgement.")}</p>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

function Picker({ sources, value, onChange, opts, label }: { sources: { id: string; name: string }[]; value: Pick; onChange: (p: Pick) => void; opts: { key: string; name: string }[]; label: string }) {
  return (
    <div className="grid gap-2">
      <span className="text-xs font-semibold text-muted">{label}</span>
      <select className="input" value={value.src} onChange={(e) => onChange({ src: e.target.value, key: "" })}>
        {sources.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
      <select className="input" value={value.key || opts[0]?.key || ""} onChange={(e) => onChange({ ...value, key: e.target.value })} disabled={!opts.length}>
        {opts.map((o) => (
          <option key={o.key} value={o.key}>
            {o.name}
          </option>
        ))}
      </select>
    </div>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card p-4">
      <div className="text-xs text-muted">{label}</div>
      <div className="num mt-1 text-xl font-bold">{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-faint">{sub}</div>}
    </div>
  );
}
