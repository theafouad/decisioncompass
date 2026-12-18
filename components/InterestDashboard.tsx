"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Chart } from "./charts";
import { CiteList, Kpi, StatusChip } from "./ui";
import { ASSUMPTIONS, BUDGET, INTEREST, SENSITIVITY, DEBT_TARGETS } from "@/lib/data/budget";
import { levelOf } from "@/lib/data/market";
import { latest, useLiveMarket, useSeries } from "@/lib/live-client";
import { LiveBadge } from "./LiveBadge";
import { bn, monthLabel, num, pct, signed } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { INTEREST_THRESHOLDS as TH, interestModel, level } from "@/lib/models";

const BASE_YIELD = SENSITIVITY.tBillYield2627;

export function InterestDashboard({ lang }: { lang: Locale }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const [yieldAvg, setYield] = useState(BASE_YIELD);
  const [fx, setFx] = useState(ASSUMPTIONS.egpUsd);
  const [pass, setPass] = useState(100);

  const m = useMemo(() => interestModel({ rateShockPp: yieldAvg - BASE_YIELD, egpUsd: fx, passThrough: pass / 100 }), [yieldAvg, fx, pass]);
  const base = interestModel({ rateShockPp: 0, egpUsd: ASSUMPTIONS.egpUsd, passThrough: 1 });

  const lvRev = level(m.interestToRevenue, TH.interestToRevenue);
  const lvDef = level(m.overallDeficitGDP, TH.overallDeficitGDP);
  const lvExp = level(m.interestToExpenditure, TH.interestToExpenditure);
  const overall = [lvRev, lvDef, lvExp].includes("critical") ? "critical" : [lvRev, lvDef, lvExp].includes("warning") ? "warning" : "good";

  const liveFx = useLiveMarket().local.find((l) => l.id === "egpusd")?.value ?? null;
  const fxNow = liveFx != null ? Math.round(liveFx * 2) / 2 : null;
  const presets = [
    { k: "base", label: A("الأساسي (الموازنة)", "Baseline (budget)"), y: BASE_YIELD, fx: ASSUMPTIONS.egpUsd },
    ...(fxNow != null && fxNow !== ASSUMPTIONS.egpUsd ? [{ k: "now", label: A(`سعر الصرف الحالي (${num(fxNow, lang, 1)})`, `Today's FX (${num(fxNow, lang, 1)})`), y: BASE_YIELD, fx: fxNow }] : []),
    { k: "fs", label: A("سيناريو البيان المالي (+1، +1 جنيه)", "FS scenario (+1pp, +1 EGP)"), y: BASE_YIELD + 1, fx: ASSUMPTIONS.egpUsd + 1 },
    { k: "tight", label: A("تشدد عالمي (+2، 52)", "Global tightening (+2pp, 52)"), y: BASE_YIELD + 2, fx: 52 },
    { k: "severe", label: A("صدمة حادة (+4، 58)", "Severe shock (+4pp, 58)"), y: BASE_YIELD + 4, fx: 58 },
    { k: "prev", label: A("عودة لعوائد 2026/2025 (22%)", "Back to FY25/26 yields (22%)"), y: SENSITIVITY.tBillYield2526, fx: ASSUMPTIONS.egpUsd },
  ];

  const curve = [-2, -1, 0, 1, 2, 3, 4, 5, 6];
  const yields = [16, 17, 18, 19, 20, 21, 22];
  const fxs = [47, 49, 51, 53, 55, 58];
  const us = useSeries("ust10");
  const ff = useSeries("fedfunds");

  return (
    <div className="space-y-6">
      <LiveBadge lang={lang} />
      <div className={`card flex flex-wrap items-center gap-3 p-4 ${overall === "critical" ? "border-[#f4c0c0] bg-[#fff8f8]" : overall === "warning" ? "border-[#f6dc9a] bg-[#fffbf0]" : ""}`}>
        <StatusChip level={overall} lang={lang} label={A(overall === "critical" ? "إنذار: حرج" : overall === "warning" ? "إنذار: تحذير" : "لا إنذار", overall === "critical" ? "Alert: critical" : overall === "warning" ? "Alert: warning" : "No alert")} />
        <p className="min-w-[15rem] flex-1 text-sm leading-relaxed">
          {A(
            `في السيناريو المختار ترتفع فاتورة الفوائد بمقدار ${bn(m.delta, lang, 0)} إلى ${bn(m.interest, lang, 0)}، وتبلغ ${pct(m.interestToRevenue, lang)} من الإيرادات.`,
            `In the selected scenario the interest bill changes by ${bn(m.delta, lang, 0)} to ${bn(m.interest, lang, 0)}, or ${pct(m.interestToRevenue, lang)} of revenue.`,
          )}
        </p>
        <Link href={`/${lang}/reports/global-rates`} className="btn btn-sm">
          {A("تقرير أسعار الفائدة العالمية", "Global rates report")}
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <section className="card space-y-5 p-5 lg:sticky lg:top-20 lg:self-start">
          <h2 className="text-[15px] font-semibold">{A("افتراضات السيناريو", "Scenario inputs")}</h2>
          <Slider
            label={A("متوسط العائد على أذون وسندات الخزانة", "Average T-bill/bond yield")}
            hint={A(`افتراض الموازنة ${pct(BASE_YIELD, lang, 0)}`, `Budget assumption ${pct(BASE_YIELD, lang, 0)}`)}
            value={yieldAvg}
            min={14}
            max={26}
            step={0.25}
            onChange={setYield}
            display={`${pct(yieldAvg, lang, 2)} (${signed(yieldAvg - BASE_YIELD, lang, 2)})`}
          />
          <Slider
            label={A("متوسط سعر الصرف (جنيه/دولار)", "Average exchange rate (EGP/USD)")}
            hint={A(`افتراض الموازنة ${ASSUMPTIONS.egpUsd}${liveFx != null ? ` · السعر الحالي ${num(liveFx, lang, 2)}` : ""}`, `Budget assumption ${ASSUMPTIONS.egpUsd}${liveFx != null ? ` · today ${num(liveFx, lang, 2)}` : ""}`)}
            value={fx}
            min={40}
            max={70}
            step={0.5}
            onChange={setFx}
            display={num(fx, lang)}
          />
          <Slider
            label={A("نسبة انتقال الأثر خلال السنة المالية", "In-year pass-through")}
            hint={A("100% = أثر سنوي كامل؛ أقل يعكس آجال إعادة التسعير", "100% = full-year effect; lower reflects repricing lags")}
            value={pass}
            min={25}
            max={100}
            step={5}
            onChange={setPass}
            display={pct(pass, lang, 0)}
          />
          <div className="space-y-2">
            <div className="text-xs font-semibold text-muted">{A("سيناريوهات جاهزة", "Presets")}</div>
            <div className="flex flex-wrap gap-1.5">
              {presets.map((p) => (
                <button
                  key={p.k}
                  className={`chip cursor-pointer ${yieldAvg === p.y && fx === p.fx && pass === 100 ? "border-brand text-brand" : "hover:border-brand"}`}
                  onClick={() => {
                    setYield(p.y);
                    setFx(p.fx);
                    setPass(100);
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <p className="rounded-lg bg-bg p-3 text-xs leading-relaxed text-muted">
            {A(
              `الحساسيات الرسمية: +1 نقطة ⇐ +120 مليار جنيه فوائد محلية؛ +1 جنيه ⇐ +5 مليارات فوائد خارجية. الناتج الضمني ≈ 24.5 تريليون جنيه.`,
              `Official sensitivities: +1pp ⇒ +EGP 120bn domestic interest; +1 EGP ⇒ +EGP 5bn external interest. Implied GDP ≈ EGP 24.5tn.`,
            )}
          </p>
        </section>

        <div className="min-w-0 space-y-6">
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <Kpi lang={lang} label={A("فاتورة الفوائد", "Interest bill")} value={bn(m.interest, lang, 0)} sub={`${signed(m.delta / 1000, lang, 1)} ${A("مليار مقابل الموازنة", "bn vs budget")}`} />
            <Kpi lang={lang} label={A("الفوائد / الإيرادات", "Interest / revenue")} value={pct(m.interestToRevenue, lang)} level={lvRev} sub={A(`حد التحذير ${TH.interestToRevenue.warning}% · الحرج ${TH.interestToRevenue.critical}%`, `Warn ${TH.interestToRevenue.warning}% · critical ${TH.interestToRevenue.critical}%`)} />
            <Kpi lang={lang} label={A("العجز الكلي / الناتج", "Overall deficit / GDP")} value={pct(m.overallDeficitGDP, lang)} level={lvDef} sub={A(`المستهدف ${pct(4.9, lang)}`, `Target ${pct(4.9, lang)}`)} />
            <Kpi lang={lang} label={A("الفوائد / المصروفات", "Interest / spending")} value={pct(m.interestToExpenditure, lang)} level={lvExp} sub={A(`المستهدف متوسط الأجل ${DEBT_TARGETS.interestShareOfSpending}%`, `Medium-term target ${DEBT_TARGETS.interestShareOfSpending}%`)} />
          </div>

          <section className="card p-5">
            <Chart
              lang={lang}
              spec={{
                kind: "bar",
                stacked: true,
                title: A("الفوائد: الموازنة مقابل السيناريو (مليار جنيه)", "Interest: budget vs scenario (EGP bn)"),
                unit: A("مليار جنيه", "EGP bn"),
                labels: [A("موازنة 2026/2025", "Budget FY25/26"), A("موازنة 2027/2026", "Budget FY26/27"), A("السيناريو", "Scenario")],
                series: [
                  { name: A("محلية", "Domestic"), values: [INTEREST.domestic[3] / 1000, base.domestic / 1000, m.domestic / 1000], slot: 1 },
                  { name: A("خارجية", "External"), values: [INTEREST.external[3] / 1000, base.external / 1000, m.external / 1000], slot: 2 },
                ],
              }}
            />
          </section>

          <section className="card p-5">
            <Chart
              lang={lang}
              spec={{
                kind: "line",
                title: A("العجز الكلي حسب صدمة الفائدة (% من الناتج)", "Overall deficit by rate shock (% of GDP)"),
                unit: "%",
                labels: curve.map((c) => (c > 0 ? `+${c}` : `${c}`)),
                series: [
                  { name: A(`انتقال ${pass}%`, `${pass}% pass-through`), values: curve.map((c) => interestModel({ rateShockPp: c, egpUsd: fx, passThrough: pass / 100 }).overallDeficitGDP), slot: 1 },
                  { name: A("انتقال كامل، صرف 47", "Full pass-through, EGP 47"), values: curve.map((c) => interestModel({ rateShockPp: c, egpUsd: 47, passThrough: 1 }).overallDeficitGDP), slot: 3 },
                ],
                refLine: { value: TH.overallDeficitGDP.critical, label: A("حد الإنذار الحرج", "Critical threshold") },
              }}
            />
            <p className="mt-3 text-xs leading-relaxed text-muted">
              {A(
                `للمقارنة: يذكر البيان المالي عجزاً ${pct(SENSITIVITY.deficitAt1pp, lang)} عند +1 نقطة و${pct(SENSITIVITY.deficitAt2pp, lang)} عند +2 نقطة، ما يتسق مع انتقال جزئي (~40–50%) داخل السنة.`,
                `For reference: the Financial Statement cites a deficit of ${pct(SENSITIVITY.deficitAt1pp, lang)} at +1pp and ${pct(SENSITIVITY.deficitAt2pp, lang)} at +2pp, consistent with partial (~40–50%) in-year pass-through.`,
              )}
            </p>
          </section>

          <section className="card p-5">
            <h2 className="mb-1 text-[15px] font-semibold">{A("مصفوفة الإنذار: الفوائد/الإيرادات", "Alert matrix: interest / revenue")}</h2>
            <p className="mb-4 text-xs text-muted">{A("متوسط العائد (صفوف) × سعر الصرف (أعمدة) — بانتقال السيناريو المختار", "Average yield (rows) × exchange rate (columns) — at the selected pass-through")}</p>
            <div className="overflow-x-auto" dir="ltr">
              <table className="num w-full border-separate border-spacing-[3px] text-center text-xs">
                <thead>
                  <tr>
                    <th className="p-1 text-muted">{A("العائد \\ الصرف", "Yield \\ FX")}</th>
                    {fxs.map((f) => (
                      <th key={f} className="p-1 font-semibold text-muted">
                        {num(f, lang, 0)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {yields.map((y) => (
                    <tr key={y}>
                      <td className="p-1 font-semibold text-muted">{pct(y, lang, 0)}</td>
                      {fxs.map((f) => {
                        const r = interestModel({ rateShockPp: y - BASE_YIELD, egpUsd: f, passThrough: pass / 100 }).interestToRevenue;
                        const lv = level(r, TH.interestToRevenue);
                        const sel = Math.abs(y - yieldAvg) < 0.5 && Math.abs(f - fx) < 1;
                        return (
                          <td key={f} className={`rounded-md border p-2 status-${lv} ${sel ? "ring-2 ring-ink" : ""}`} title={`${y}% × ${f}`}>
                            <span aria-hidden className="me-1">{lv === "critical" ? "‼" : lv === "warning" ? "!" : "✓"}</span>
                            {num(r, lang, 1)}%
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card p-5">
            <h2 className="mb-3 text-[15px] font-semibold">{A("المؤشرات القائدة (عالمية)", "Leading indicators (global)")}</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {[us, ff].map((s) => (
                <div key={s.id} className="rounded-xl border border-line p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold">{s.name[lang]}</div>
                      <div className="num text-xs text-muted">
                        {pct(latest(s).value, lang, 2)} · {monthLabel(latest(s).date, lang)}
                      </div>
                    </div>
                    <StatusChip level={levelOf(s, latest(s).value)} lang={lang} />
                  </div>
                  <Chart
                    compact
                    height={90}
                    lang={lang}
                    spec={{ kind: "line", title: s.name[lang], unit: "%", labels: s.points.map((p) => p.date), series: [{ name: s.name[lang], values: s.points.map((p) => p.value), slot: 1 }], refLine: { value: s.reference!.value, label: "" } }}
                  />
                </div>
              ))}
            </div>
          </section>

          <CiteList lang={lang} cites={[SENSITIVITY.cites.interest, SENSITIVITY.cites.tbill, BUDGET.cite, INTEREST.cite, DEBT_TARGETS.cite, { source: "fred-gs10" }, { source: "fred-ff" }]} />
        </div>
      </div>
    </div>
  );
}

export function Slider(props: { label: string; hint?: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; display: string }) {
  return (
    <label className="block space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium">{props.label}</span>
        <span className="num text-sm font-bold text-brand">{props.display}</span>
      </div>
      <input type="range" min={props.min} max={props.max} step={props.step} value={props.value} onChange={(e) => props.onChange(Number(e.target.value))} dir="ltr" />
      {props.hint && <div className="text-xs text-muted">{props.hint}</div>}
    </label>
  );
}
