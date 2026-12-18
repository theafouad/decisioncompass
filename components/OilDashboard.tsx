"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Chart } from "./charts";
import { Slider } from "./InterestDashboard";
import { CiteList, Kpi, StatusChip } from "./ui";
import { ASSUMPTIONS, SENSITIVITY, SUBSIDIES } from "@/lib/data/budget";
import { avgSince } from "@/lib/data/market";
import { latest, useSeries } from "@/lib/live-client";
import { LiveBadge } from "./LiveBadge";
import { bn, monthLabel, num, pct, signed } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { level, OIL_BASE, OIL_THRESHOLDS as TH, oilModel } from "@/lib/models";

export function OilDashboard({ lang }: { lang: Locale }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const brentS = useSeries("brent");
  const lp = latest(brentS);
  // Before the first month of the fiscal year is published, fall back to the latest reading.
  const fyRaw = avgSince(brentS, "2026-07-01");
  const hasFy = Number.isFinite(fyRaw);
  const fytd = hasFy ? fyRaw : lp.value;

  const [brent, setBrent] = useState(Math.round(fytd));
  const [fx, setFx] = useState(ASSUMPTIONS.egpUsd);
  const [k, setK] = useState(ASSUMPTIONS.oilCostPerUsd / 1000);
  const [pass, setPass] = useState(0);
  const [hedge, setHedge] = useState(0);
  const [cap, setCap] = useState(SENSITIVITY.hedge2526.high);

  const inp = { ...OIL_BASE, brent, egpUsd: fx, costPerUsd: k * 1000, fuelPassThrough: pass / 100, hedgeShare: hedge / 100, hedgeCap: cap };
  const m = useMemo(() => oilModel(inp), [brent, fx, k, pass, hedge, cap]); // eslint-disable-line react-hooks/exhaustive-deps
  const lvCost = level(m.cost, TH.costBn);
  const lvDef = level(m.overallDeficitGDP, TH.overallDeficitGDP);
  const overall = [lvCost, lvDef].includes("critical") ? "critical" : [lvCost, lvDef].includes("warning") ? "warning" : "good";

  const prices = [60, 70, 75, 80, 90, 100, 110, 120, 130];

  return (
    <div className="space-y-6">
      <LiveBadge lang={lang} />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi lang={lang} label={A("برنت — آخر قراءة", "Brent — latest")} value={`$${num(lp.value, lang)}`} sub={`${monthLabel(lp.date, lang)} · ${signed(lp.value - ASSUMPTIONS.brent, lang)} ${A("عن الافتراض", "vs assumption")}`} level={lp.value >= 90 ? "critical" : lp.value >= 82.5 ? "warning" : "good"} />
        <Kpi lang={lang} label={A("متوسط العام المالي حتى الآن", "Fiscal-year-to-date average")} value={hasFy ? `$${num(fytd, lang)}` : "—"} sub={hasFy ? A("يوليو 2026 حتى آخر شهر متاح", "Jul 2026 to latest month") : A("لا بيانات شهرية بعد لهذا العام المالي", "No monthly data yet for this fiscal year")} />
        <Kpi lang={lang} label={A("افتراض الموازنة", "Budget assumption")} value={`$${ASSUMPTIONS.brent}`} sub={A(`سعر صرف ${ASSUMPTIONS.egpUsd} جنيهاً`, `EGP ${ASSUMPTIONS.egpUsd}/USD`)} />
        <Kpi lang={lang} label={A("مخصص دعم المواد البترولية", "Petroleum subsidy allocation")} value={bn(SUBSIDIES.petroleum[4], lang)} sub={A(`مقابل ${bn(SUBSIDIES.petroleum[3], lang, 0)} في 2026/2025`, `vs ${bn(SUBSIDIES.petroleum[3], lang, 0)} in FY25/26`)} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <section className="card space-y-5 p-5 lg:sticky lg:top-20 lg:self-start">
          <h2 className="text-[15px] font-semibold">{A("افتراضات السيناريو", "Scenario inputs")}</h2>
          <Slider label={A("متوسط سعر برنت للعام المالي", "FY average Brent price")} hint={A("الافتراضي = متوسط العام المالي حتى الآن", "Default = fiscal-year-to-date average")} value={brent} min={50} max={150} step={1} onChange={setBrent} display={`$${num(brent, lang, 0)}`} />
          <Slider label={A("سعر الصرف (جنيه/دولار)", "Exchange rate (EGP/USD)")} value={fx} min={40} max={70} step={0.5} onChange={setFx} display={num(fx, lang)} />
          <Slider label={A("تكلفة كل دولار زيادة (مليار جنيه)", "Cost per +$1/bbl (EGP bn)")} hint={A("تقدير صحفي 4.5 — يُستبدل بالحساسية الرسمية عند توفرها", "Press estimate 4.5 — replace with the official sensitivity when available")} value={k} min={2} max={8} step={0.1} onChange={setK} display={num(k, lang)} />
          <Slider label={A("نسبة التمرير لأسعار الوقود", "Fuel price pass-through")} hint={A("عبر لجنة التسعير التلقائي", "Via the automatic pricing committee")} value={pass} min={0} max={100} step={5} onChange={setPass} display={pct(pass, lang, 0)} />
          <Slider label={A("نسبة الاحتياجات المغطاة بالتحوط", "Share of needs hedged")} hint={A("غطت الوزارة ~50% في 2026/2025", "MoF hedged ~50% in FY25/26")} value={hedge} min={0} max={80} step={5} onChange={setHedge} display={pct(hedge, lang, 0)} />
          {hedge > 0 && <Slider label={A("سقف التحوط (دولار)", "Hedge cap (USD)")} value={cap} min={75} max={120} step={0.5} onChange={setCap} display={`$${num(cap, lang)}`} />}
        </section>

        <div className="min-w-0 space-y-6">
          <div className={`card flex flex-wrap items-center gap-3 p-4 ${overall === "critical" ? "border-[#f4c0c0] bg-[#fff8f8]" : overall === "warning" ? "border-[#f6dc9a] bg-[#fffbf0]" : ""}`}>
            <StatusChip level={overall} lang={lang} />
            <p className="flex-1 text-sm leading-relaxed">
              {A(
                `عند ${num(brent, lang, 0)} دولاراً تبلغ التكلفة الإضافية المحتملة ${bn(m.cost, lang, 0)} (${pct(m.costGDP, lang, 2)} من الناتج)، ويحتاج دعم المواد البترولية إلى ${bn(m.petroleumNeed, lang, 0)} مقابل ${bn(m.petroleumAllocation, lang, 1)} مدرجة، ليصل العجز الكلي إلى ${pct(m.overallDeficitGDP, lang)}.`,
                `At $${num(brent, lang, 0)} the potential extra cost is ${bn(m.cost, lang, 0)} (${pct(m.costGDP, lang, 2)} of GDP); the petroleum subsidy would need ${bn(m.petroleumNeed, lang, 0)} vs ${bn(m.petroleumAllocation, lang, 1)} budgeted, taking the overall deficit to ${pct(m.overallDeficitGDP, lang)}.`,
              )}
            </p>
            <Link href={`/${lang}/reports/oil-budget`} className="btn btn-sm">
              {A("تقرير أثر النفط", "Oil impact report")}
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
            <Kpi lang={lang} label={A("تكلفة إضافية على الموازنة", "Extra budget cost")} value={bn(m.cost, lang, 0)} level={lvCost} sub={A(`${pct(m.costGDP, lang, 2)} من الناتج`, `${pct(m.costGDP, lang, 2)} of GDP`)} />
            <Kpi lang={lang} label={A("العجز الكلي / الناتج", "Overall deficit / GDP")} value={pct(m.overallDeficitGDP, lang)} level={lvDef} sub={A(`المستهدف ${pct(4.9, lang)}`, `Target ${pct(4.9, lang)}`)} />
            <Kpi lang={lang} label={A("الفائض الأولي / الناتج", "Primary surplus / GDP")} value={pct(m.primarySurplusGDP, lang)} sub={A(`المستهدف ${pct(5, lang)}`, `Target ${pct(5, lang)}`)} />
          </div>

          <section className="card p-5">
            <Chart
              lang={lang}
              spec={{
                kind: "line",
                title: A("خام برنت مقابل افتراض الموازنة (دولار/برميل)", "Brent vs budget assumption (USD/bbl)"),
                unit: "$",
                labels: brentS.points.map((p) => monthLabel(p.date, lang)),
                series: [{ name: A("برنت", "Brent"), values: brentS.points.map((p) => p.value), slot: 1 }],
                refLine: { value: ASSUMPTIONS.brent, label: A("افتراض الموازنة 75$", "Budget $75") },
              }}
            />
          </section>

          <section className="card p-5">
            <Chart
              lang={lang}
              spec={{
                kind: "bar",
                title: A("التكلفة الإضافية حسب سعر برنت (مليار جنيه)", "Extra cost by Brent price (EGP bn)"),
                unit: A("مليار جنيه", "EGP bn"),
                labels: prices.map((p) => `$${p}`),
                series: [
                  { name: A("السيناريو الحالي", "Current settings"), values: prices.map((p) => Math.max(0, oilModel({ ...inp, brent: p }).cost / 1000)), slot: 1 },
                  { name: A("بدون تحوط أو تمرير", "No hedge or pass-through"), values: prices.map((p) => Math.max(0, oilModel({ ...OIL_BASE, brent: p, egpUsd: fx, costPerUsd: k * 1000 }).cost / 1000)), slot: 2 },
                ],
              }}
            />
          </section>

          <section className="card p-5">
            <h2 className="mb-3 text-[15px] font-semibold">{A("قنوات مرتبطة", "Related channels")}</h2>
            <table className="data num">
              <thead>
                <tr>
                  <th>{A("القناة", "Channel")}</th>
                  <th>{A("الأثر الرسمي المنشور", "Published official effect")}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{A("قناة السويس: انخفاض الرسوم 10% / 15% / 20%", "Suez Canal: fees −10% / −15% / −20%")}</td>
                  <td>{A("−17 / −25 / −34 مليار جنيه", "−17 / −25 / −34 EGP bn")}</td>
                </tr>
                <tr>
                  <td>{A("تحوط 2026/2025", "FY25/26 hedge")}</td>
                  <td>{A("50% من واردات برنت في نطاق 76.5–96.5 دولاراً حتى يونيو 2026", "50% of Brent imports at $76.5–96.5 until June 2026")}</td>
                </tr>
                <tr>
                  <td>{A("دعم الكهرباء (حساس للغاز)", "Electricity subsidy (gas-sensitive)")}</td>
                  <td>{bn(SUBSIDIES.electricity[4], lang)}</td>
                </tr>
              </tbody>
            </table>
          </section>

          <CiteList lang={lang} cites={[{ source: "fred-brent" }, ASSUMPTIONS.cite, ASSUMPTIONS.oilCite, SUBSIDIES.cite, SENSITIVITY.cites.hedge, SENSITIVITY.cites.suez]} />
        </div>
      </div>
    </div>
  );
}
