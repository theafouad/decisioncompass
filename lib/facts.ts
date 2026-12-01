import { ASSUMPTIONS, BUDGET, INTEREST, MACRO, SENSITIVITY, SUBSIDIES, type Cite } from "./data/budget";
import { bn, pct } from "./format";
import type { Locale } from "./i18n";

export type Fact = { id: string; keys: string[]; text: string; cite: Cite };

/** Atomic, verifiable facts used to ground answers and custom reports. */
export function facts(lang: Locale): Fact[] {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const i = 4;
  return [
    { id: "rev", keys: ["إيرادات", "revenue", "ضرائب", "tax", "موازنة", "budget"], text: A(`الإيرادات العامة المقدرة في موازنة 2027/2026: ${bn(BUDGET.revenues[i], lang)} (${pct(BUDGET.ratios.revenuesGDP[i], lang)} من الناتج)، منها ضرائب ${bn(BUDGET.taxes[i], lang)} (${pct(BUDGET.ratios.taxesGDP[i], lang)}).`, `FY2026/27 budget revenues: ${bn(BUDGET.revenues[i], lang)} (${pct(BUDGET.ratios.revenuesGDP[i], lang)} of GDP), of which taxes ${bn(BUDGET.taxes[i], lang)} (${pct(BUDGET.ratios.taxesGDP[i], lang)}).`), cite: BUDGET.cite },
    { id: "exp", keys: ["مصروفات", "spending", "expenditure", "إنفاق", "موازنة", "budget"], text: A(`المصروفات العامة: ${bn(BUDGET.expenditures[i], lang)} (${pct(BUDGET.ratios.expendituresGDP[i], lang)} من الناتج)، منها أجور ${bn(BUDGET.wages[i], lang)} واستثمارات ${bn(BUDGET.investments[i], lang)}.`, `Expenditures: ${bn(BUDGET.expenditures[i], lang)} (${pct(BUDGET.ratios.expendituresGDP[i], lang)} of GDP), incl. wages ${bn(BUDGET.wages[i], lang)} and investment ${bn(BUDGET.investments[i], lang)}.`), cite: BUDGET.cite },
    { id: "def", keys: ["عجز", "deficit", "فائض", "surplus", "أولي", "primary"], text: A(`العجز الكلي ${bn(BUDGET.overallDeficit[i], lang)} (${pct(4.9, lang)} من الناتج) والفائض الأولي ${bn(BUDGET.primarySurplus[i] * 1, lang)} (${pct(5.0, lang)}).`, `Overall deficit ${bn(BUDGET.overallDeficit[i], lang)} (${pct(4.9, lang)} of GDP); primary surplus ${bn(BUDGET.primarySurplus[i], lang)} (${pct(5.0, lang)}).`), cite: BUDGET.cite },
    { id: "int", keys: ["فوائد", "فائدة", "interest", "دين", "debt", "خدمة"], text: A(`مدفوعات الفوائد ${bn(BUDGET.interest[i], lang)} في 2027/2026 مقابل ${bn(BUDGET.interest[3], lang)} في 2026/2025؛ منها محلية ${bn(INTEREST.domestic[i], lang)} وخارجية ${bn(INTEREST.external[i], lang)}.`, `Interest payments ${bn(BUDGET.interest[i], lang)} in FY2026/27 vs ${bn(BUDGET.interest[3], lang)} in FY2025/26; domestic ${bn(INTEREST.domestic[i], lang)}, external ${bn(INTEREST.external[i], lang)}.`), cite: INTEREST.cite },
    { id: "sens-int", keys: ["فائدة", "interest", "حساسية", "sensitivity", "عجز", "deficit", "rate"], text: A(`كل 1% ارتفاع في أسعار الفائدة يزيد فوائد الدين المحلي بنحو 120 مليار جنيه، ويرفع العجز الكلي إلى نحو ${pct(SENSITIVITY.deficitAt1pp, lang)} (و${pct(SENSITIVITY.deficitAt2pp, lang)} عند +2%).`, `Each +1% in interest rates raises domestic interest by about EGP 120bn and lifts the overall deficit to about ${pct(SENSITIVITY.deficitAt1pp, lang)} (${pct(SENSITIVITY.deficitAt2pp, lang)} at +2%).`), cite: SENSITIVITY.cites.interest },
    { id: "sens-fx", keys: ["صرف", "exchange", "دولار", "dollar", "خارجي", "external"], text: A("ارتفاع سعر الصرف بجنيه واحد يزيد فوائد الدين الخارجي بنحو 5 مليارات جنيه.", "A one-pound rise in the exchange rate increases external interest by about EGP 5bn."), cite: SENSITIVITY.cites.interest },
    { id: "tbill", keys: ["أذون", "bills", "عائد", "yield", "فائدة", "interest"], text: A(`يتوقع البيان المالي متوسط عائد على الأذون والسندات نحو ${pct(18, lang, 0)} في 2027/2026 مقابل ${pct(22, lang, 0)} في 2026/2025.`, `The Financial Statement expects average T-bill/bond yields of about ${pct(18, lang, 0)} in FY2026/27 vs ${pct(22, lang, 0)} in FY2025/26.`), cite: SENSITIVITY.cites.tbill },
    { id: "oil", keys: ["نفط", "بترول", "برنت", "oil", "brent", "petroleum", "وقود", "fuel"], text: A(`افتراض الموازنة لسعر برنت ${ASSUMPTIONS.brent} دولاراً وسعر الصرف ${ASSUMPTIONS.egpUsd} جنيهاً؛ ودعم المواد البترولية ${bn(SUBSIDIES.petroleum[i], lang)} مقابل ${bn(SUBSIDIES.petroleum[3], lang)} في العام السابق.`, `Budget assumes Brent at $${ASSUMPTIONS.brent} and EGP ${ASSUMPTIONS.egpUsd}/USD; petroleum subsidy ${bn(SUBSIDIES.petroleum[i], lang)} vs ${bn(SUBSIDIES.petroleum[3], lang)} the year before.`), cite: ASSUMPTIONS.cite },
    { id: "hedge", keys: ["تحوط", "hedge", "hedging", "برنت", "brent"], text: A("تحوطت الوزارة في 2026/2025 لنحو 50% من واردات خام برنت في نطاق 76.5–96.5 دولاراً للبرميل، بحماية جزئية حتى يونيو 2026.", "In FY2025/26 the ministry hedged about 50% of Brent imports within $76.5–96.5/bbl, with partial protection until June 2026."), cite: SENSITIVITY.cites.hedge },
    { id: "suez", keys: ["السويس", "قناة", "suez", "canal"], text: A("انخفاض رسوم المرور بقناة السويس 10% / 15% / 20% يخفض ما يؤول للخزانة بنحو 17 / 25 / 34 مليار جنيه.", "A 10% / 15% / 20% fall in Suez Canal fees cuts treasury receipts by about EGP 17 / 25 / 34bn."), cite: SENSITIVITY.cites.suez },
    { id: "tax-growth", keys: ["نمو", "growth", "ضريبية", "tax", "تباطؤ", "slowdown"], text: A("تباطؤ النشاط 0.5 / 0.7 / 1 نقطة يخفض الإيرادات الضريبية إلى 14.2% / 14.0% / 13.8% من الناتج مقابل 14.4% مستهدفة.", "A 0.5 / 0.7 / 1pp slowdown lowers tax revenue to 14.2% / 14.0% / 13.8% of GDP vs the 14.4% target."), cite: SENSITIVITY.cites.tax },
    { id: "macro", keys: ["نمو", "تضخم", "growth", "inflation", "افتراضات", "assumptions", "دين", "debt"], text: A(`افتراضات المدى المتوسط: نمو حقيقي ${MACRO.realGrowth.map((v) => pct(v, lang)).join("، ")}؛ تضخم ${MACRO.inflation.map((v) => pct(v, lang)).join("، ")}؛ دين أجهزة الموازنة ${MACRO.debtGDP.map((v) => pct(v, lang)).join("، ")} من الناتج (2027/2026–2030/2029).`, `Medium-term assumptions: real growth ${MACRO.realGrowth.map((v) => pct(v, lang)).join(", ")}; inflation ${MACRO.inflation.map((v) => pct(v, lang)).join(", ")}; budget-sector debt ${MACRO.debtGDP.map((v) => pct(v, lang)).join(", ")} of GDP (FY2026/27–2029/30).`), cite: MACRO.cite },
    { id: "subs", keys: ["دعم", "subsidy", "subsidies", "تموين", "food", "كهرباء", "electricity", "قمح", "wheat"], text: A(`دعم السلع التموينية ${bn(SUBSIDIES.food[i], lang)}، ودعم الكهرباء ${bn(SUBSIDIES.electricity[i], lang)}، ودعم تنشيط الصادرات ${bn(SUBSIDIES.exports[i], lang)} في 2027/2026.`, `Ration subsidy ${bn(SUBSIDIES.food[i], lang)}, electricity ${bn(SUBSIDIES.electricity[i], lang)}, export promotion ${bn(SUBSIDIES.exports[i], lang)} in FY2026/27.`), cite: SUBSIDIES.cite },
  ];
}

export function matchFacts(q: string, lang: Locale, k = 4) {
  const ql = q.toLowerCase();
  return facts(lang)
    .map((f) => ({ f, s: f.keys.filter((key) => ql.includes(key.toLowerCase())).length }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, k)
    .map((x) => x.f);
}
