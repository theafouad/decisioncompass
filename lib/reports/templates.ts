import { ASSUMPTIONS, BUDGET, DEBT_TARGETS, FY, GDP_2627, INTEREST, MACRO, SENSITIVITY, SUBSIDIES, type Cite } from "../data/budget";
import { MARKET, changePct, fyToDate, lastPoint, levelOf, seriesById } from "../data/market";
import { bn, fyLabel, monthLabel, num, pct, signed } from "../format";
import type { L, Locale } from "../i18n";
import { debtDynamics, interestModel, oilModel, OIL_BASE } from "../models";
import type { Block, Report, Section } from "./types";

type Ctx = { lang: Locale; v: number };
const T = (c: Ctx, ar: string, en: string) => (c.lang === "ar" ? ar : en);
/** Variant picker — regeneration cycles phrasing without changing facts. */
const V = <X,>(c: Ctx, opts: X[]) => opts[c.v % opts.length];

export type TemplateMeta = {
  id: string;
  title: L;
  desc: L;
  icon: string;
  kind: "report" | "dashboard";
  href?: string;
};

export const TEMPLATES: TemplateMeta[] = [
  {
    id: "global-rates",
    title: { ar: "تطورات أسعار الفائدة العالمية وانعكاساتها المحتملة على المالية العامة في مصر", en: "Global interest-rate developments and their potential implications for Egypt's public finances" },
    desc: { ar: "قنوات الانتقال، الأثر الكمي على فاتورة الفوائد والعجز، وبدائل السياسة", en: "Transmission channels, quantified impact on interest bill and deficit, policy options" },
    icon: "%",
    kind: "report",
  },
  {
    id: "oil-budget",
    title: { ar: "تأثير ارتفاع أسعار النفط العالمية على الموازنة العامة", en: "Impact of rising global oil prices on the state budget" },
    desc: { ar: "الفجوة مع افتراض 75 دولاراً، سيناريوهات التكلفة، والقنوات الأخرى (السويس، التضخم)", en: "Gap vs the $75 assumption, cost scenarios, other channels (Suez, inflation)" },
    icon: "⛽",
    kind: "report",
  },
  {
    id: "rate-hike-fuel",
    title: { ar: "التكلفة والعائد من قرار رفع أسعار الفائدة في مصر في ظل رفع الدعم عن المنتجات البترولية", en: "Cost–benefit of raising Egypt's policy rate amid the removal of fuel subsidies" },
    desc: { ar: "مصفوفة تكلفة/عائد حسب حجم الرفع، مع نقاط التعادل والبدائل", en: "Cost/benefit matrix by hike size, break-even points and alternatives" },
    icon: "⚖",
    kind: "report",
  },
  {
    id: "commodities",
    title: { ar: "تطورات أسعار السلع العالمية (الطاقة والغذاء) وأثرها على الاقتصاد المصري", en: "Global commodity price developments (energy & food) and their effect on Egypt's economy" },
    desc: { ar: "مرصد الإنذار للطاقة والغذاء، القنوات المالية والتضخمية، والتوصيات", en: "Energy & food alert monitor, fiscal and inflation channels, recommendations" },
    icon: "🌾",
    kind: "report",
  },
  {
    id: "external-debt",
    title: { ar: "تقرير بمؤشرات استدامة الدين الخارجي في مصر", en: "External debt sustainability indicators for Egypt" },
    desc: { ar: "مؤشرات العبء والسيولة، مسار الدين، اختبارات الضغط والفجوات المعرفية", en: "Burden & liquidity indicators, debt path, stress tests and knowledge gaps" },
    icon: "🏦",
    kind: "report",
  },
  {
    id: "dash-interest",
    title: { ar: "لوحة الإنذار المبكر لمخاطر ارتفاع سعر الفائدة وتأثيره على خدمة الدين", en: "Early-warning dashboard: interest-rate risk and debt service" },
    desc: { ar: "محاكاة تفاعلية بالحساسيات الرسمية في البيان المالي", en: "Interactive simulation using the Financial Statement's official sensitivities" },
    icon: "📈",
    kind: "dashboard",
    href: "dashboards/interest",
  },
  {
    id: "dash-oil",
    title: { ar: "لوحة أثر ارتفاع أسعار النفط على الموازنة العامة", en: "Dashboard: impact of higher oil prices on the budget" },
    desc: { ar: "سعر برنت مقابل الافتراض، التحوط، وتمرير الأسعار للمستهلك", en: "Brent vs assumption, hedging and pass-through to consumers" },
    icon: "🛢",
    kind: "dashboard",
    href: "dashboards/oil",
  },
];

const cite = (source: string, page?: number): Cite => ({ source, page });
const sec = (key: string, title: string, blocks: Block[], cites: Cite[]): Section => ({
  id: `${key}-${Math.random().toString(36).slice(2, 8)}`,
  key,
  title,
  blocks,
  cites,
  notes: [],
  history: [],
  mode: "template",
});

const i = 4;
const fyIdx = (c: Ctx) => FY.map((f) => fyLabel(f, c.lang));

/* ------------------------------------------------------------------ */
/* 1. Global interest rates                                            */
/* ------------------------------------------------------------------ */
function globalRates(c: Ctx): Section[] {
  const ff = seriesById("fedfunds");
  const us = seriesById("ust10");
  const ffL = lastPoint(ff);
  const usL = lastPoint(us);
  const usMin = Math.min(...us.points.slice(-12).map((p) => p.value));
  const base = interestModel({ rateShockPp: 0, egpUsd: ASSUMPTIONS.egpUsd, passThrough: 1 });
  const scen = [1, 2, 3].map((pp) => interestModel({ rateShockPp: pp, egpUsd: ASSUMPTIONS.egpUsd, passThrough: 1 }));
  const fxScen = [50, 52, 55].map((fx) => interestModel({ rateShockPp: 0, egpUsd: fx, passThrough: 1 }));
  const combo = interestModel({ rateShockPp: 1, egpUsd: 48, passThrough: 1 });

  return [
    sec("summary", T(c, "الملخص التنفيذي", "Executive summary"), [
      {
        type: "p",
        text: V(c, [
          T(c,
            `عادت الأوضاع المالية العالمية إلى التشدد: ارتفع عائد سندات الخزانة الأمريكية لأجل 10 سنوات إلى ${pct(usL.value, c.lang, 2)} في ${monthLabel(usL.date, c.lang)} من أدنى مستوى ${pct(usMin, c.lang, 2)} خلال العام، واستأنف سعر الفائدة الفيدرالي الصعود إلى ${pct(ffL.value, c.lang, 2)}. ويأتي ذلك بينما تفترض موازنة 2027/2026 تراجع متوسط العائد على أذون وسندات الخزانة المحلية إلى نحو ${pct(SENSITIVITY.tBillYield2627, c.lang, 0)} مقابل ${pct(SENSITIVITY.tBillYield2526, c.lang, 0)} في العام السابق.`,
            `Global financial conditions have tightened again: the US 10-year Treasury yield rose to ${pct(usL.value, c.lang, 2)} in ${monthLabel(usL.date, c.lang)} from a 12-month low of ${pct(usMin, c.lang, 2)}, and the Fed Funds rate has resumed rising to ${pct(ffL.value, c.lang, 2)}. This comes while the FY2026/27 budget assumes the average domestic T-bill/bond yield falls to about ${pct(SENSITIVITY.tBillYield2627, c.lang, 0)} from ${pct(SENSITIVITY.tBillYield2526, c.lang, 0)} the year before.`),
          T(c,
            `تتعرض فاتورة الفوائد المصرية — ${bn(BUDGET.interest[i], c.lang)} في موازنة 2027/2026 أي ${pct(base.interestToRevenue, c.lang)} من الإيرادات — لضغوط من موجة تشدد عالمية جديدة؛ إذ بلغ العائد الأمريكي لأجل 10 سنوات ${pct(usL.value, c.lang, 2)} وصعدت الفائدة الفيدرالية إلى ${pct(ffL.value, c.lang, 2)}، في حين بُنيت الموازنة على مسار تيسير محلي يخفض متوسط العائد إلى ${pct(SENSITIVITY.tBillYield2627, c.lang, 0)}.`,
            `Egypt's interest bill — ${bn(BUDGET.interest[i], c.lang)} in the FY2026/27 budget, or ${pct(base.interestToRevenue, c.lang)} of revenue — faces pressure from a new round of global tightening: the US 10-year yield reached ${pct(usL.value, c.lang, 2)} and the Fed Funds rate rose to ${pct(ffL.value, c.lang, 2)}, while the budget was built on a domestic easing path that lowers the average yield to ${pct(SENSITIVITY.tBillYield2627, c.lang, 0)}.`),
        ]),
      },
      {
        type: "bullets",
        items: [
          T(c, `كل 1 نقطة مئوية ارتفاع في أسعار الفائدة المحلية تضيف نحو ${bn(SENSITIVITY.interestPerPp, c.lang, 0)} لفوائد الدين المحلي (الحساسية الرسمية).`, `Each +1pp in domestic rates adds about ${bn(SENSITIVITY.interestPerPp, c.lang, 0)} to domestic interest (official sensitivity).`),
          T(c, `كل جنيه ارتفاع في سعر الدولار يضيف نحو ${bn(SENSITIVITY.externalInterestPerEGP, c.lang, 0)} لفوائد الدين الخارجي.`, `Each +1 EGP/USD adds about ${bn(SENSITIVITY.externalInterestPerEGP, c.lang, 0)} to external interest.`),
          T(c, `وفق البيان المالي يرتفع العجز الكلي من ${pct(4.9, c.lang)} إلى نحو ${pct(SENSITIVITY.deficitAt1pp, c.lang)} مع +1 نقطة، وإلى ${pct(SENSITIVITY.deficitAt2pp, c.lang)} مع +2 نقطة.`, `Per the Financial Statement, the overall deficit rises from ${pct(4.9, c.lang)} to about ${pct(SENSITIVITY.deficitAt1pp, c.lang)} at +1pp and ${pct(SENSITIVITY.deficitAt2pp, c.lang)} at +2pp.`),
        ],
      },
    ], [cite("fred-gs10"), cite("fred-ff"), SENSITIVITY.cites.interest, SENSITIVITY.cites.tbill]),

    sec("global", T(c, "التطورات العالمية", "Global developments"), [
      {
        type: "chart",
        chart: {
          kind: "line",
          title: T(c, "أسعار الفائدة الأمريكية", "US interest rates"),
          unit: "%",
          labels: us.points.map((p) => monthLabel(p.date, c.lang)),
          series: [
            { name: T(c, "عائد 10 سنوات", "10Y yield"), values: us.points.map((p) => p.value), slot: 1 },
            { name: T(c, "الفائدة الفيدرالية", "Fed Funds"), values: ff.points.map((p) => p.value), slot: 2 },
          ],
        },
      },
      {
        type: "p",
        text: T(c,
          `ارتفع العائد الأمريكي لأجل 10 سنوات بنحو ${num((usL.value - usMin) * 100, c.lang, 0)} نقطة أساس عن أدنى مستوياته خلال آخر 12 شهراً، بالتزامن مع ارتفاع أسعار الطاقة منذ مارس 2026 وما تبعه من مخاوف تضخمية. ويرفع ذلك تكلفة الاقتراض الخارجي الجديد للأسواق الناشئة ويضغط على شهية المستثمرين لأدوات الدين المحلية.`,
          `The US 10-year yield is up about ${num((usL.value - usMin) * 100, c.lang, 0)}bp from its 12-month low, alongside the energy price surge since March 2026 and the inflation worries that followed. This raises the cost of new external borrowing for emerging markets and weighs on investor appetite for local-currency debt.`),
      },
    ], [cite("fred-gs10"), cite("fred-ff"), SENSITIVITY.cites.geo]),

    sec("channels", T(c, "قنوات الانتقال إلى المالية العامة المصرية", "Transmission channels to Egypt's public finances"), [
      {
        type: "bullets",
        items: [
          T(c, `تكلفة إعادة التمويل المحلي: تمثل فوائد الأذون ${bn(INTEREST.breakdown2627.tBills, c.lang)} وفوائد السندات ${bn(INTEREST.breakdown2627.tBonds, c.lang)} في 2027/2026؛ وقِصر آجال الدين يجعل الانتقال سريعاً.`, `Domestic refinancing cost: T-bill interest is ${bn(INTEREST.breakdown2627.tBills, c.lang)} and T-bond interest ${bn(INTEREST.breakdown2627.tBonds, c.lang)} in FY2026/27; short maturities make pass-through fast.`),
          T(c, `تدفقات المحافظ وسعر الصرف: خروج الأموال الساخنة يضغط على الجنيه، ويرفع فوائد الدين الخارجي (${bn(INTEREST.external[i], c.lang)}) بنحو ${bn(SENSITIVITY.externalInterestPerEGP, c.lang, 0)} لكل جنيه.`, `Portfolio flows and the exchange rate: hot-money outflows pressure the pound, raising external interest (${bn(INTEREST.external[i], c.lang)}) by about ${bn(SENSITIVITY.externalInterestPerEGP, c.lang, 0)} per EGP.`),
          T(c, "تكلفة الإصدارات الدولية الجديدة: ارتفاع العائد الأمريكي وفروق المخاطر يرفع كوبون أي إصدار سيادي جديد.", "Cost of new international issuance: higher US yields and spreads raise the coupon on any new sovereign issue."),
          T(c, "مسار السياسة النقدية المحلية: التشدد العالمي يحدّ من قدرة البنك المركزي على مواصلة التيسير المفترض في الموازنة.", "Domestic monetary path: global tightening limits the central bank's room to continue the easing assumed in the budget."),
        ],
      },
      {
        type: "chart",
        chart: {
          kind: "bar",
          title: T(c, "مدفوعات الفوائد (مليار جنيه)", "Interest payments (EGP bn)"),
          unit: T(c, "مليار جنيه", "EGP bn"),
          labels: fyIdx(c),
          stacked: true,
          series: [
            { name: T(c, "محلية", "Domestic"), values: INTEREST.domestic.map((v) => v / 1000), slot: 1 },
            { name: T(c, "خارجية", "External"), values: INTEREST.external.map((v) => v / 1000), slot: 2 },
          ],
        },
      },
    ], [INTEREST.cite, SENSITIVITY.cites.interest]),

    sec("impact", T(c, "الأثر الكمي المحتمل", "Potential quantified impact"), [
      {
        type: "table",
        caption: T(c, "سيناريوهات فاتورة الفوائد 2027/2026 — بالحساسيات الرسمية", "FY2026/27 interest-bill scenarios — official sensitivities"),
        head: [T(c, "السيناريو", "Scenario"), T(c, "الفوائد", "Interest"), T(c, "التغير", "Change"), T(c, "الفوائد/الإيرادات", "Interest/revenue"), T(c, "العجز الكلي/الناتج*", "Overall deficit/GDP*")],
        rows: [
          [T(c, "الأساسي (الموازنة)", "Baseline (budget)"), bn(base.interest, c.lang), "—", pct(base.interestToRevenue, c.lang), pct(base.overallDeficitGDP, c.lang)],
          ...scen.map((s, k) => [T(c, `+${k + 1} نقطة فائدة محلية`, `+${k + 1}pp domestic rates`), bn(s.interest, c.lang), signed(s.delta / 1000, c.lang, 0), pct(s.interestToRevenue, c.lang), pct(s.overallDeficitGDP, c.lang)]),
          ...fxScen.map((s, k) => [T(c, `سعر الصرف ${[50, 52, 55][k]} جنيهاً`, `EGP ${[50, 52, 55][k]}/USD`), bn(s.interest, c.lang), signed(s.delta / 1000, c.lang, 0), pct(s.interestToRevenue, c.lang), pct(s.overallDeficitGDP, c.lang)]),
          [T(c, "+1 نقطة و+1 جنيه (سيناريو البيان المالي)", "+1pp & +1 EGP (FS scenario)"), bn(combo.interest, c.lang), signed(combo.delta / 1000, c.lang, 0), pct(combo.interestToRevenue, c.lang), pct(combo.overallDeficitGDP, c.lang)],
        ],
      },
      {
        type: "callout",
        tone: "info",
        text: T(c,
          `* العجز محسوب على ناتج ضمني ≈ ${num(GDP_2627 / 1e6, c.lang, 1)} تريليون جنيه وبافتراض انتقال كامل خلال العام؛ بينما يذكر البيان المالي ${pct(SENSITIVITY.deficitAt1pp, c.lang)} و${pct(SENSITIVITY.deficitAt2pp, c.lang)} لـ +1 و+2 نقطة، ما يشير إلى انتقال جزئي داخل السنة المالية. يُنصح بمطابقة المنهجية مع قطاع الدين العام.`,
          `* Deficit computed on implied GDP ≈ EGP ${num(GDP_2627 / 1e6, c.lang, 1)} tn assuming full in-year pass-through; the Financial Statement cites ${pct(SENSITIVITY.deficitAt1pp, c.lang)} and ${pct(SENSITIVITY.deficitAt2pp, c.lang)} for +1/+2pp, implying partial in-year pass-through. Reconcile methodology with the Public Debt sector.`),
      },
    ], [SENSITIVITY.cites.interest, cite("as", 33)]),

    sec("options", T(c, "البدائل والتوصيات التحليلية", "Options and analytical recommendations"), [
      {
        type: "bullets",
        items: V(c, [[
          T(c, "تسريع إطالة متوسط عمر الدين المحلي (المستهدف 2.5–3 سنوات) لتقليل حساسية الفاتورة لدورة الفائدة.", "Accelerate lengthening domestic debt maturity (target 2.5–3 years) to reduce the bill's sensitivity to the rate cycle."),
          T(c, "تفعيل احتياطي طوارئ لخدمة الدين يعادل أثر +1 نقطة (≈120 مليار جنيه) ضمن الاحتياطيات العامة.", "Earmark a debt-service contingency equal to the +1pp effect (≈EGP 120bn) within general reserves."),
          T(c, "توجيه حصيلة التخارج والإيرادات الاستثنائية لإطفاء الأذون الأعلى تكلفة أولاً.", "Direct divestment and exceptional revenues to retiring the costliest T-bills first."),
          T(c, "تنويع مصادر التمويل الخارجي نحو الميسر والمضمون (قروض دعم الموازنة، الصكوك، مبادلة الديون).", "Diversify external financing toward concessional and guaranteed sources (budget support, sukuk, debt swaps)."),
          T(c, "مراقبة شهرية لمؤشرات الإنذار: العائد الأمريكي، الفائدة الفيدرالية، متوسط عائد الأذون مقابل 18%، وسعر الصرف مقابل 47.", "Monthly monitoring of triggers: US yields, Fed Funds, average T-bill yield vs 18%, and the exchange rate vs 47."),
        ]]),
      },
      { type: "callout", tone: "warning", text: T(c, "التوصيات تحليلية لدعم النقاش وتتطلب تقييم الجهات المختصة قبل الاعتماد.", "Recommendations are analytical inputs and require review by the competent units before adoption.") },
    ], [DEBT_TARGETS.cite, SENSITIVITY.cites.debtMgmt]),
  ];
}

/* ------------------------------------------------------------------ */
/* 2. Oil prices and the budget                                        */
/* ------------------------------------------------------------------ */
function oilBudget(c: Ctx): Section[] {
  const s = seriesById("brent");
  const L = lastPoint(s);
  const fy = fyToDate(s, new Date().toISOString().slice(0, 10)); // reports are built in the browser
  const fytd = Number.isFinite(fy.value) ? fy.value : L.value;
  const scen = [85, 95, 105, 120].map((p) => ({ p, r: oilModel({ ...OIL_BASE, brent: p }) }));
  const fytdR = oilModel({ ...OIL_BASE, brent: fytd });
  const suez = SENSITIVITY.suez;
  return [
    sec("summary", T(c, "الملخص التنفيذي", "Executive summary"), [
      {
        type: "p",
        text: V(c, [
          T(c,
            `بلغ متوسط سعر خام برنت منذ بداية العام المالي (يوليو–${monthLabel(L.date, c.lang)}) نحو ${num(fytd, c.lang)} دولاراً للبرميل، أي أعلى بنحو ${num(fytd - ASSUMPTIONS.brent, c.lang)} دولاراً من افتراض الموازنة (75 دولاراً)، وسجل ${num(L.value, c.lang)} دولاراً في آخر قراءة. وبمعامل تكلفة تقديري ${bn(ASSUMPTIONS.oilCostPerUsd, c.lang)} لكل دولار، تبلغ التكلفة الإضافية السنوية المحتملة نحو ${bn(fytdR.cost, c.lang, 0)} إذا استمر هذا المتوسط ودون تمرير للأسعار.`,
            `Brent has averaged about $${num(fytd, c.lang)}/bbl fiscal-year-to-date (July–${monthLabel(L.date, c.lang)}), roughly $${num(fytd - ASSUMPTIONS.brent, c.lang)} above the $75 budget assumption, with a latest reading of $${num(L.value, c.lang)}. At an estimated cost of ${bn(ASSUMPTIONS.oilCostPerUsd, c.lang)} per $1, the potential annual extra cost is about ${bn(fytdR.cost, c.lang, 0)} if this average persists and with no pass-through.`),
          T(c,
            `يتجاوز سعر برنت افتراض الموازنة بفارق واسع: ${num(L.value, c.lang)} دولاراً في ${monthLabel(L.date, c.lang)} ومتوسط ${num(fytd, c.lang)} دولاراً منذ يوليو مقابل 75 دولاراً. في المقابل خُفّضت مخصصات دعم المواد البترولية إلى ${bn(SUBSIDIES.petroleum[i], c.lang)} فقط، ما يجعل أي فجوة سعرية تُموَّل من الاحتياطيات أو بزيادة العجز ما لم تُمرَّر للمستهلك.`,
            `Brent is well above the budget assumption: $${num(L.value, c.lang)} in ${monthLabel(L.date, c.lang)} and a $${num(fytd, c.lang)} average since July vs $75. Meanwhile the petroleum subsidy allocation was cut to just ${bn(SUBSIDIES.petroleum[i], c.lang)}, so any price gap must be financed from reserves or a wider deficit unless passed through to consumers.`),
        ]),
      },
    ], [cite("fred-brent"), ASSUMPTIONS.cite, ASSUMPTIONS.oilCite, SUBSIDIES.cite]),

    sec("market", T(c, "تطورات سوق النفط", "Oil market developments"), [
      {
        type: "chart",
        chart: {
          kind: "line",
          title: T(c, "خام برنت (دولار/برميل)", "Brent crude (USD/bbl)"),
          unit: "$",
          labels: s.points.map((p) => monthLabel(p.date, c.lang)),
          series: [{ name: T(c, "برنت", "Brent"), values: s.points.map((p) => p.value), slot: 1 }],
          refLine: { value: ASSUMPTIONS.brent, label: T(c, "افتراض الموازنة 75$", "Budget $75") },
        },
      },
      {
        type: "p",
        text: T(c,
          `قفز سعر برنت من نحو 69 دولاراً في فبراير 2026 إلى أكثر من 100 دولار في مارس–مايو مع الحرب في إيران واضطراب الملاحة، ثم تراجع جزئياً قبل أن يعاود الارتفاع إلى ${num(L.value, c.lang)} دولاراً. ويشير البيان المالي إلى ارتفاع برنت بأكثر من 40% وأسعار الغاز بأكثر من 50% مقارنة بمستويات العامين السابقين.`,
          `Brent jumped from about $69 in February 2026 to over $100 in March–May with the war in Iran and shipping disruption, eased partially, then climbed back to $${num(L.value, c.lang)}. The Financial Statement notes Brent up more than 40% and gas prices up more than 50% versus the previous two years' levels.`),
      },
    ], [cite("fred-brent"), SENSITIVITY.cites.geo]),

    sec("exposure", T(c, "تعرّض الموازنة", "Budget exposure"), [
      {
        type: "table",
        caption: T(c, "مخصصات الدعم المرتبطة بالطاقة (مليار جنيه)", "Energy-related subsidy allocations (EGP bn)"),
        head: [T(c, "البند", "Item"), ...fyIdx(c).slice(2)],
        rows: [
          [T(c, "دعم المواد البترولية", "Petroleum subsidy"), ...SUBSIDIES.petroleum.slice(2).map((v) => num(v / 1000, c.lang))],
          [T(c, "دعم الكهرباء", "Electricity subsidy"), ...SUBSIDIES.electricity.slice(2).map((v) => num(v / 1000, c.lang))],
          [T(c, "دعم السلع التموينية", "Food (ration) subsidy"), ...SUBSIDIES.food.slice(2).map((v) => num(v / 1000, c.lang))],
        ],
      },
      {
        type: "bullets",
        items: [
          T(c, `انخفض دعم المواد البترولية من ${bn(SUBSIDIES.petroleum[3], c.lang)} إلى ${bn(SUBSIDIES.petroleum[4], c.lang)} (−79%)، ما يعني أن الموازنة تفترض تقريباً استرداد التكلفة عند 75 دولاراً.`, `The petroleum subsidy falls from ${bn(SUBSIDIES.petroleum[3], c.lang)} to ${bn(SUBSIDIES.petroleum[4], c.lang)} (−79%), implying near cost-recovery at $75.`),
          T(c, `ارتفع دعم الكهرباء إلى ${bn(SUBSIDIES.electricity[4], c.lang)}، وهو حساس لأسعار الغاز والوقود المستخدم في التوليد.`, `The electricity subsidy rises to ${bn(SUBSIDIES.electricity[4], c.lang)} and is sensitive to gas and generation-fuel prices.`),
          T(c, `في 2026/2025 تحوّطت الوزارة لنحو 50% من احتياجات برنت في نطاق 76.5–96.5 دولاراً، وأتاح ذلك حماية جزئية حتى يونيو 2026 فقط.`, `In FY2025/26 the ministry hedged about 50% of Brent needs within $76.5–96.5, providing partial protection only until June 2026.`),
        ],
      },
    ], [SUBSIDIES.cite, SENSITIVITY.cites.hedge]),

    sec("scenarios", T(c, "سيناريوهات الأثر المالي", "Fiscal impact scenarios"), [
      {
        type: "table",
        caption: T(c, "تكلفة إضافية سنوية محتملة (دون تمرير أو تحوط، سعر صرف 47)", "Potential annual extra cost (no pass-through or hedge, EGP 47)"),
        head: [T(c, "سعر برنت", "Brent"), T(c, "الفجوة", "Gap"), T(c, "تكلفة إضافية", "Extra cost"), T(c, "% من الناتج", "% of GDP"), T(c, "العجز الكلي", "Overall deficit")],
        rows: scen.map(({ p, r }) => [`$${num(p, c.lang, 0)}`, `$${num(r.gap, c.lang, 0)}`, bn(r.cost, c.lang, 0), pct(r.costGDP, c.lang, 2), pct(r.overallDeficitGDP, c.lang)]),
      },
      {
        type: "callout",
        tone: "warning",
        text: T(c,
          "معامل التكلفة (4.5 مليار جنيه لكل دولار) تقدير صحفي غير رسمي، ويمكن تعديله في لوحة النفط. لا يتضمن البيان المالي حساسية رسمية لسعر النفط؛ يُوصى بأن يصدرها قطاع الموازنة مع الهيئة العامة للبترول.",
          "The cost coefficient (EGP 4.5bn per $1) is an unofficial press estimate and can be adjusted in the oil dashboard. The Financial Statement publishes no official oil-price sensitivity; we recommend the Budget sector issue one with EGPC."),
      },
    ], [ASSUMPTIONS.oilCite, cite("as", 33)]),

    sec("channels", T(c, "قنوات أخرى للتأثير", "Other channels"), [
      {
        type: "bullets",
        items: [
          T(c, `قناة السويس: انخفاض رسوم المرور 10% / 15% / 20% يخفض ما يؤول للخزانة بنحو ${bn(suez.cut10, c.lang, 0)} / ${bn(suez.cut15, c.lang, 0)} / ${bn(suez.cut20, c.lang, 0)} مقارنة بـ ${bn(suez.budget, c.lang, 0)} مدرجة.`, `Suez Canal: a 10% / 15% / 20% fall in transit fees cuts treasury receipts by ${bn(suez.cut10, c.lang, 0)} / ${bn(suez.cut15, c.lang, 0)} / ${bn(suez.cut20, c.lang, 0)} vs ${bn(suez.budget, c.lang, 0)} budgeted.`),
          T(c, `التضخم: تمرير أسعار الوقود يرفع التضخم فوق افتراض ${pct(MACRO.inflation[0], c.lang)}، ما يضغط على أسعار الفائدة وفاتورة الفوائد.`, `Inflation: fuel price pass-through lifts inflation above the ${pct(MACRO.inflation[0], c.lang)} assumption, pressuring rates and the interest bill.`),
          T(c, "الإيرادات: ترتفع حصيلة الإتاوات وحصة الشريك الأجنبي جزئياً مع ارتفاع الأسعار، بما يعوض جانباً من التكلفة.", "Revenues: royalties and partner-share receipts rise partly with prices, offsetting part of the cost."),
          T(c, "ميزان المدفوعات: فاتورة استيراد الوقود والغاز المسال أعلى، ما يضغط على سعر الصرف.", "Balance of payments: higher fuel and LNG import bill pressures the exchange rate."),
        ],
      },
    ], [SENSITIVITY.cites.suez, MACRO.cite]),

    sec("options", T(c, "البدائل والتوصيات", "Options and recommendations"), [
      {
        type: "bullets",
        items: [
          T(c, "تجديد برنامج التحوط لعام 2027/2026 لجزء من الاحتياجات بسقف قريب من 85–90 دولاراً.", "Renew the hedging programme for FY2026/27 on part of the needs with a cap near $85–90."),
          T(c, "تفعيل آلية التسعير التلقائي ربع السنوية مع حماية الفئات الأولى بالرعاية عبر الدعم النقدي.", "Operate the quarterly automatic fuel-pricing mechanism while protecting vulnerable groups through cash transfers."),
          T(c, "تخصيص جزء من الاحتياطيات العامة صراحةً لصدمة الطاقة وتحديد سقف للعجز يستدعي إجراءات تصحيحية.", "Explicitly earmark part of general reserves for an energy shock and set a deficit trigger for corrective measures."),
          T(c, "تسريع إجراءات ترشيد الاستهلاك الحكومي للطاقة وزيادة مساهمة الطاقة المتجددة.", "Accelerate government energy-saving measures and raise the renewable share."),
        ],
      },
    ], [SENSITIVITY.cites.hedge]),
  ];
}

/* ------------------------------------------------------------------ */
/* 3. Cost–benefit of a rate hike amid fuel subsidy removal            */
/* ------------------------------------------------------------------ */
function rateHikeFuel(c: Ctx): Section[] {
  const hikes = [0, 1, 2, 3];
  const rows = hikes.map((h) => {
    const m = interestModel({ rateShockPp: h, egpUsd: ASSUMPTIONS.egpUsd, passThrough: 1 });
    const breakEvenFx = (m.dDomestic / SENSITIVITY.externalInterestPerEGP); // EGP appreciation needed to offset via external interest
    return { h, m, breakEvenFx };
  });
  return [
    sec("context", T(c, "السياق", "Context"), [
      {
        type: "p",
        text: T(c,
          `خفّضت موازنة 2027/2026 دعم المواد البترولية بنحو 79% إلى ${bn(SUBSIDIES.petroleum[i], c.lang)}، مع العودة إلى لجنة التسعير التلقائي. يرفع تحريك أسعار الوقود (البنزين والسولار) التضخم على المدى القصير عبر النقل والغذاء، ما يطرح خيار رفع أسعار الفائدة لاحتواء التوقعات التضخمية — في وقت تمثل فيه الفوائد ${pct((BUDGET.interest[i] / BUDGET.expenditures[i]) * 100, c.lang)} من المصروفات.`,
          `The FY2026/27 budget cut the petroleum subsidy by about 79% to ${bn(SUBSIDIES.petroleum[i], c.lang)}, alongside a return to the automatic pricing committee. Raising fuel prices (gasoline, diesel) lifts short-term inflation through transport and food, raising the option of a rate hike to anchor expectations — at a time when interest absorbs ${pct((BUDGET.interest[i] / BUDGET.expenditures[i]) * 100, c.lang)} of spending.`),
      },
      { type: "callout", tone: "info", text: T(c, "قرار سعر الفائدة من اختصاص لجنة السياسة النقدية بالبنك المركزي؛ يقيّم هذا التقرير انعكاساته على المالية العامة فقط.", "The policy-rate decision rests with the CBE's Monetary Policy Committee; this report assesses only its fiscal implications.") },
    ], [SUBSIDIES.cite, cite("as", 33)]),

    sec("costs", T(c, "التكاليف", "Costs"), [
      {
        type: "bullets",
        items: [
          T(c, `مباشرة: ${bn(SENSITIVITY.interestPerPp, c.lang, 0)} لكل نقطة مئوية في فوائد الدين المحلي على أساس سنوي كامل.`, `Direct: ${bn(SENSITIVITY.interestPerPp, c.lang, 0)} per percentage point in domestic interest on a full-year basis.`),
          T(c, `غير مباشرة عبر النمو: تباطؤ النشاط 0.5 / 0.7 / 1 نقطة يخفض الإيرادات الضريبية إلى ${pct(14.2, c.lang)} / ${pct(14.0, c.lang)} / ${pct(13.8, c.lang)} من الناتج مقابل ${pct(14.4, c.lang)} مستهدفة.`, `Indirect via growth: a 0.5 / 0.7 / 1pp slowdown cuts tax revenue to ${pct(14.2, c.lang)} / ${pct(14.0, c.lang)} / ${pct(13.8, c.lang)} of GDP vs the ${pct(14.4, c.lang)} target.`),
          T(c, "مزاحمة الإنفاق الأولي على الصحة والتعليم والحماية الاجتماعية.", "Crowding out primary spending on health, education and social protection."),
        ],
      },
    ], [SENSITIVITY.cites.interest, SENSITIVITY.cites.tax]),

    sec("benefits", T(c, "العوائد", "Benefits"), [
      {
        type: "bullets",
        items: [
          T(c, "احتواء الموجة الثانية من التضخم بعد تحريك الوقود، وتثبيت التوقعات حول مستهدف التضخم.", "Containing second-round inflation after fuel price increases and anchoring expectations."),
          T(c, `دعم الجنيه وجذب تدفقات المحافظ: كل جنيه تحسن في سعر الصرف يوفر نحو ${bn(SENSITIVITY.externalInterestPerEGP, c.lang, 0)} من فوائد الدين الخارجي.`, `Supporting the pound and portfolio inflows: each EGP of appreciation saves about ${bn(SENSITIVITY.externalInterestPerEGP, c.lang, 0)} in external interest.`),
          T(c, "حماية القيمة الحقيقية للإيرادات والأجور، وتقليل الحاجة لزيادات دعم لاحقة.", "Protecting the real value of revenues and wages, reducing the need for later subsidy increases."),
          T(c, "تعزيز المصداقية لدى المؤسسات الدولية وخفض علاوة المخاطر على المدى المتوسط.", "Strengthening credibility with international partners and lowering medium-term risk premia."),
        ],
      },
    ], [SENSITIVITY.cites.interest]),

    sec("matrix", T(c, "مصفوفة التكلفة والعائد", "Cost–benefit matrix"), [
      {
        type: "table",
        caption: T(c, "الأثر المالي حسب حجم الرفع (سنة كاملة)", "Fiscal effect by hike size (full year)"),
        head: [T(c, "حجم الرفع", "Hike"), T(c, "تكلفة الفوائد", "Interest cost"), T(c, "العجز الكلي", "Overall deficit"), T(c, "تحسن الجنيه اللازم للتعادل عبر الفوائد الخارجية", "EGP appreciation to offset via external interest")],
        rows: rows.map(({ h, m, breakEvenFx }) => [
          h === 0 ? T(c, "تثبيت", "Hold") : T(c, `+${h} نقطة`, `+${h}pp`),
          h === 0 ? "—" : bn(m.dDomestic, c.lang, 0),
          pct(m.overallDeficitGDP, c.lang),
          h === 0 ? "—" : T(c, `${num(breakEvenFx, c.lang, 0)} جنيه`, `EGP ${num(breakEvenFx, c.lang, 0)}`),
        ]),
      },
      {
        type: "p",
        text: T(c,
          "تُظهر المصفوفة أن العائد المالي المباشر عبر سعر الصرف وحده لا يعوض تكلفة الفوائد المحلية؛ إذ يتطلب تعويض +1 نقطة تحسناً بنحو 24 جنيهاً. لذا يتوقف تبرير الرفع على عوائد غير مباشرة: احتواء التضخم، استدامة التدفقات، وتجنب صدمة أكبر لاحقاً. ويُفضَّل إن تقرر الرفع أن يكون محدوداً ومؤقتاً ومقترناً بإجراءات إدارة دين تقلل الانتقال إلى الفاتورة.",
          "The matrix shows the direct fiscal gain through the exchange rate alone cannot offset the domestic interest cost: offsetting +1pp would need about EGP 24 of appreciation. The case for a hike therefore rests on indirect benefits — containing inflation, sustaining inflows and avoiding a larger shock later. If a hike is decided, a limited, temporary move paired with debt-management measures that dampen pass-through is preferable."),
      },
    ], [SENSITIVITY.cites.interest]),

    sec("options", T(c, "البدائل والتوصيات", "Options and recommendations"), [
      {
        type: "table",
        head: [T(c, "البديل", "Option"), T(c, "المزايا", "Pros"), T(c, "المخاطر", "Risks")],
        rows: [
          [T(c, "تثبيت الفائدة مع تحريك تدريجي للوقود", "Hold rates, phase fuel increases"), T(c, "لا تكلفة فوائد إضافية", "No added interest cost"), T(c, "تضخم أعلى وضغط على الجنيه", "Higher inflation, FX pressure")],
          [T(c, "رفع محدود (+1) مؤقت", "Limited temporary hike (+1pp)"), T(c, "إشارة مصداقية بتكلفة ~120 مليار", "Credibility signal at ~EGP 120bn"), T(c, "يتطلب تمويلاً من الاحتياطيات", "Needs reserve financing")],
          [T(c, "رفع كبير (+2 أو أكثر)", "Large hike (+2pp or more)"), T(c, "احتواء قوي للتضخم والتدفقات", "Strong inflation & flow response"), T(c, "عجز ≥ 5.4% وتباطؤ النمو", "Deficit ≥5.4%, slower growth")],
        ],
      },
      {
        type: "bullets",
        items: [
          T(c, "التنسيق المسبق بين المالية والمركزي على توقيت تحريك الوقود وقرار الفائدة لتجنب تراكم الصدمات.", "Pre-coordinate MoF–CBE on the timing of fuel adjustments and rate decisions to avoid stacking shocks."),
          T(c, "التوسع في أدوات الدين ذات العائد الثابت الأطول أجلاً قبل أي رفع.", "Extend longer fixed-rate debt issuance before any hike."),
          T(c, "حزمة حماية اجتماعية موجهة تمول من وفورات دعم الوقود.", "A targeted social-protection package financed from fuel-subsidy savings."),
        ],
      },
    ], [SENSITIVITY.cites.debtMgmt]),
  ];
}

/* ------------------------------------------------------------------ */
/* 4. Commodities                                                      */
/* ------------------------------------------------------------------ */
function commodities(c: Ctx): Section[] {
  const ids = ["brent", "gas", "wheat"];
  const lvl = (l: string) => (l === "critical" ? T(c, "حرج", "Critical") : l === "warning" ? T(c, "تحذير", "Warning") : T(c, "طبيعي", "Normal"));
  const w = seriesById("wheat");
  const g = seriesById("gas");
  const b = seriesById("brent");
  return [
    sec("summary", T(c, "الملخص التنفيذي", "Executive summary"), [
      {
        type: "p",
        text: T(c,
          `تشهد أسعار السلع الاستراتيجية موجة ارتفاع جديدة: برنت ${num(lastPoint(b).value, c.lang)} دولاراً (${signed(changePct(b, 12), c.lang, 0)}% سنوياً)، والغاز الأوروبي ${num(lastPoint(g).value, c.lang)} دولاراً/مليون وحدة (${signed(changePct(g, 12), c.lang, 0)}%)، والقمح ${num(lastPoint(w).value, c.lang, 0)} دولاراً/طن (${signed(changePct(w, 12), c.lang, 0)}%) في ${monthLabel(lastPoint(w).date, c.lang)}. وتتجاوز جميعها المستويات التي أُعدت عليها الموازنة.`,
          `Strategic commodity prices are in a new upswing: Brent $${num(lastPoint(b).value, c.lang)} (${signed(changePct(b, 12), c.lang, 0)}% y/y), EU gas $${num(lastPoint(g).value, c.lang)}/MMBtu (${signed(changePct(g, 12), c.lang, 0)}%), and wheat $${num(lastPoint(w).value, c.lang, 0)}/mt (${signed(changePct(w, 12), c.lang, 0)}%) in ${monthLabel(lastPoint(w).date, c.lang)}. All exceed the levels the budget was prepared on.`),
      },
    ], [cite("fred-brent"), cite("fred-gas"), cite("fred-wheat")]),

    sec("monitor", T(c, "مرصد الإنذار", "Alert monitor"), [
      {
        type: "table",
        head: [T(c, "السلعة", "Commodity"), T(c, "آخر قراءة", "Latest"), T(c, "المرجع", "Reference"), T(c, "الانحراف", "Deviation"), T(c, "الحالة", "Status")],
        rows: MARKET.filter((s) => ids.includes(s.id)).map((s) => {
          const lp = lastPoint(s);
          const ref = s.reference!.value;
          return [s.name[c.lang], `${num(lp.value, c.lang)} ${s.unit[c.lang]}`, `${num(ref, c.lang)} — ${s.reference!.label[c.lang]}`, `${signed(((lp.value - ref) / ref) * 100, c.lang, 0)}%`, lvl(levelOf(s))];
        }),
      },
    ], ids.map((id) => cite(seriesById(id).source))),

    sec("energy", T(c, "الطاقة", "Energy"), [
      {
        type: "chart",
        chart: {
          kind: "line",
          title: T(c, "مؤشر أسعار الطاقة (فبراير 2026 = 100)", "Energy price index (Feb 2026 = 100)"),
          unit: T(c, "مؤشر", "index"),
          labels: b.points.map((p) => monthLabel(p.date, c.lang)),
          series: [
            { name: T(c, "برنت", "Brent"), values: b.points.map((p) => (p.value / 69.41) * 100), slot: 1 },
            { name: T(c, "الغاز الأوروبي", "EU gas"), values: g.points.map((p) => (p.value / 11.19) * 100), slot: 2 },
          ],
          refLine: { value: 100, label: T(c, "إعداد الموازنة", "Budget prep") },
        },
      },
      { type: "p", text: T(c, `ارتفاع الغاز يمس مباشرة دعم الكهرباء (${bn(SUBSIDIES.electricity[i], c.lang)}) وفاتورة استيراد الغاز المسال، بينما يمس برنت دعم المواد البترولية والتضخم.`, `Higher gas prices hit the electricity subsidy (${bn(SUBSIDIES.electricity[i], c.lang)}) and the LNG import bill directly, while Brent affects the petroleum subsidy and inflation.`) },
    ], [cite("fred-brent"), cite("fred-gas"), SUBSIDIES.cite]),

    sec("food", T(c, "الغذاء", "Food"), [
      {
        type: "chart",
        chart: {
          kind: "line",
          title: T(c, "القمح (دولار/طن)", "Wheat (USD/mt)"),
          unit: "$",
          labels: w.points.map((p) => monthLabel(p.date, c.lang)),
          series: [{ name: T(c, "القمح", "Wheat"), values: w.points.map((p) => p.value), slot: 1 }],
          refLine: { value: w.reference!.value, label: w.reference!.label[c.lang] },
        },
      },
      {
        type: "p",
        text: T(c,
          `ارتفع سعر القمح بنحو ${num(((lastPoint(w).value - 174.75) / 174.75) * 100, c.lang, 0)}% منذ فبراير 2026. ومصر من أكبر مستوردي القمح عالمياً، ويبلغ دعم السلع التموينية ${bn(SUBSIDIES.food[i], c.lang)} في 2027/2026، ما يجعل استمرار الارتفاع ضغطاً مباشراً على هذا البند وعلى تضخم الغذاء.`,
          `Wheat is up about ${num(((lastPoint(w).value - 174.75) / 174.75) * 100, c.lang, 0)}% since February 2026. Egypt is among the world's largest wheat importers and the ration subsidy is ${bn(SUBSIDIES.food[i], c.lang)} in FY2026/27, so sustained increases directly pressure this line and food inflation.`),
      },
    ], [cite("fred-wheat"), SUBSIDIES.cite]),

    sec("options", T(c, "التوصيات والفجوات المعرفية", "Recommendations and knowledge gaps"), [
      {
        type: "bullets",
        items: [
          T(c, "مراجعة تقديرات دعم السلع التموينية في المراجعة نصف السنوية وفق متوسط أسعار القمح الفعلية.", "Revisit the ration-subsidy estimate at mid-year review against actual average wheat prices."),
          T(c, "تنويع مصادر استيراد القمح والاستفادة من العقود الآجلة أو التحوط حيثما أمكن.", "Diversify wheat import origins and use forwards/hedging where possible."),
          T(c, "ربط اللوحة بمؤشر الفاو للغذاء والـPink Sheet لتغطية الزيوت والسكر والأسمدة.", "Connect the FAO Food Price Index and Pink Sheet to cover oils, sugar and fertilizers."),
          T(c, "فجوة: لا تتوفر في الوثائق الحالية حساسية رسمية لسعر القمح أو الغاز على الموازنة.", "Gap: current documents contain no official sensitivity of the budget to wheat or gas prices."),
        ],
      },
    ], []),
  ];
}

/* ------------------------------------------------------------------ */
/* 5. External debt sustainability                                     */
/* ------------------------------------------------------------------ */
function externalDebt(c: Ctx): Section[] {
  const extUsd = INTEREST.external.map((v) => v / ASSUMPTIONS.egpUsd); // USD mn at budget rate (2026/27 only meaningful)
  const path = MACRO.debtGDP;
  const shock = debtDynamics({ debt0: 75.5, r: 17 + 2, g: MACRO.realGrowth[0] - 1, pi: MACRO.inflation[0], pb: 5.0, years: 3 });
  const baseDD = debtDynamics({ debt0: 75.5, r: 17, g: MACRO.realGrowth[0], pi: MACRO.inflation[0], pb: 5.0, years: 3 });
  return [
    sec("summary", T(c, "الملخص التنفيذي", "Executive summary"), [
      {
        type: "p",
        text: T(c,
          `تستهدف الحكومة خفض دين أجهزة الموازنة من ${pct(path[0], c.lang)} من الناتج في 2027/2026 إلى ${pct(path[3], c.lang)} في 2030/2029، وخفض الدين الخارجي لأجهزة الموازنة بنحو 1–2 مليار دولار سنوياً. وتبلغ فوائد الدين الخارجي ${bn(INTEREST.external[i], c.lang)} (≈ ${num(extUsd[i] / 1000, c.lang, 2)} مليار دولار بسعر 47) بانخفاض عن ${bn(INTEREST.external[3], c.lang)} في العام السابق.`,
          `The government targets cutting budget-sector debt from ${pct(path[0], c.lang)} of GDP in FY2026/27 to ${pct(path[3], c.lang)} in FY2029/30 and reducing budget-sector external debt by $1–2bn a year. External interest is ${bn(INTEREST.external[i], c.lang)} (≈ $${num(extUsd[i] / 1000, c.lang, 2)}bn at EGP 47), down from ${bn(INTEREST.external[3], c.lang)} the year before.`),
      },
    ], [MACRO.cite, DEBT_TARGETS.cite, INTEREST.cite]),

    sec("indicators", T(c, "مؤشرات الاستدامة المتاحة", "Available sustainability indicators"), [
      {
        type: "table",
        head: [T(c, "المؤشر", "Indicator"), T(c, "2026/2025", "FY2025/26"), T(c, "2027/2026", "FY2026/27"), T(c, "المرجع/المستهدف", "Benchmark/target")],
        rows: [
          [T(c, "فوائد خارجية / الإيرادات", "External interest / revenue"), pct((INTEREST.external[3] / BUDGET.revenues[3]) * 100, c.lang), pct((INTEREST.external[4] / BUDGET.revenues[4]) * 100, c.lang), "—"],
          [T(c, "فوائد خارجية / إجمالي الفوائد", "External / total interest"), pct((INTEREST.external[3] / BUDGET.interest[3]) * 100, c.lang), pct((INTEREST.external[4] / BUDGET.interest[4]) * 100, c.lang), "—"],
          [T(c, "إجمالي الفوائد / المصروفات", "Total interest / spending"), pct((BUDGET.interest[3] / BUDGET.expenditures[3]) * 100, c.lang), pct((BUDGET.interest[4] / BUDGET.expenditures[4]) * 100, c.lang), pct(DEBT_TARGETS.interestShareOfSpending, c.lang, 0)],
          [T(c, "دين أجهزة الموازنة / الناتج", "Budget-sector debt / GDP"), "—", pct(path[0], c.lang), T(c, `< ${pct(70, c.lang, 0)} بحلول 2030/2029`, `< ${pct(70, c.lang, 0)} by FY2029/30`)],
          [T(c, "الفائض الأولي / الناتج", "Primary surplus / GDP"), pct(BUDGET.ratios.primarySurplusGDP[3], c.lang), pct(BUDGET.ratios.primarySurplusGDP[4], c.lang), "—"],
        ],
      },
    ], [INTEREST.cite, cite("as", 33), DEBT_TARGETS.cite, MACRO.cite]),

    sec("path", T(c, "مسار الدين واختبار الضغط", "Debt path and stress test"), [
      {
        type: "chart",
        chart: {
          kind: "line",
          title: T(c, "دين أجهزة الموازنة (% من الناتج)", "Budget-sector debt (% of GDP)"),
          unit: "%",
          labels: MACRO.years.map((y) => fyLabel(y, c.lang)),
          series: [
            { name: T(c, "المستهدف الرسمي", "Official target"), values: path, slot: 1 },
            { name: T(c, "حساب تقريبي — أساسي", "Rough arithmetic — base"), values: baseDD, slot: 3 },
            { name: T(c, "صدمة: +2 فائدة، −1 نمو", "Shock: +2pp rate, −1pp growth"), values: shock, slot: 2 },
          ],
        },
      },
      {
        type: "callout",
        tone: "info",
        text: T(c,
          "المسار التقريبي يستخدم معادلة ديناميكية الدين المبسطة بمتوسط فائدة 17% ونمو حقيقي وتضخم من افتراضات المنشور وفائض أولي 5%، دون أثر سعر الصرف أو التدفقات غير الموازنية؛ وهو للتوضيح وليس بديلاً عن إطار تحليل استدامة الدين (DSA).",
          "The rough path uses simplified debt-dynamics arithmetic with a 17% average rate, circular growth/inflation assumptions and a 5% primary surplus, excluding FX effects and below-the-line flows; it is illustrative and not a substitute for a full DSA."),
      },
    ], [MACRO.cite]),

    sec("fx", T(c, "حساسية سعر الصرف", "Exchange-rate sensitivity"), [
      {
        type: "table",
        head: [T(c, "سعر الصرف", "EGP/USD"), T(c, "فوائد خارجية", "External interest"), T(c, "التغير", "Change")],
        rows: [47, 50, 52, 55, 60].map((fx) => {
          const m = interestModel({ rateShockPp: 0, egpUsd: fx, passThrough: 1 });
          return [num(fx, c.lang, 0), bn(m.external, c.lang), signed(m.dExternal / 1000, c.lang, 0)];
        }),
      },
    ], [SENSITIVITY.cites.interest]),

    sec("gaps", T(c, "الفجوات المعرفية والخطوات التالية", "Knowledge gaps and next steps"), [
      {
        type: "bullets",
        items: [
          T(c, "رصيد الدين الخارجي الكلي وهيكل الاستحقاقات من البنك المركزي (ربط بيانات النشرة الإحصائية الشهرية).", "Total external debt stock and maturity profile from the CBE (connect the monthly statistical bulletin)."),
          T(c, "خدمة الدين الخارجي (أصل + فوائد) إلى الصادرات والاحتياطيات — المؤشرات القياسية لإطار DSA.", "External debt service (principal + interest) to exports and reserves — standard DSA thresholds."),
          T(c, "سيناريو صندوق النقد السلبي: نفط 103 دولارات ونمو 3.0% في 2027/2026 — يُوصى بمطابقته مع مسار الوزارة.", "IMF downside scenario: oil at $103 and 3.0% growth in FY2026/27 — reconcile with the ministry's path."),
        ],
      },
    ], [cite("imf-2026")]),
  ];
}

const BUILDERS: Record<string, (c: Ctx) => Section[]> = {
  "global-rates": globalRates,
  "oil-budget": oilBudget,
  "rate-hike-fuel": rateHikeFuel,
  commodities,
  "external-debt": externalDebt,
};

export function hasBuilder(id: string) {
  return id in BUILDERS;
}

export function buildReport(template: string, lang: Locale, v = 0): Report {
  const meta = TEMPLATES.find((t) => t.id === template)!;
  const now = new Date().toISOString();
  return {
    id: `r-${Date.now().toString(36)}`,
    template,
    lang,
    title: meta.title[lang],
    subtitle: lang === "ar" ? "إعداد آلي بواسطة بوصلة القرار — للمراجعة قبل الاعتماد" : "Auto-drafted by Decision Compass — for review before adoption",
    createdAt: now,
    updatedAt: now,
    sections: BUILDERS[template]({ lang, v }),
  };
}

/** Rebuild a single section (used by "regenerate section"). */
export function buildSection(template: string, key: string, lang: Locale, v: number): Section | null {
  const b = BUILDERS[template];
  if (!b) return null;
  return b({ lang, v }).find((s) => s.key === key) ?? null;
}
