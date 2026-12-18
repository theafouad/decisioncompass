/**
 * Alert engine: turns a live market payload into prioritised alerts with fiscal impact.
 * Pure and shared (server or client). Every figure comes from the payload or from the
 * documented sensitivities in lib/data/budget.ts; estimates are labelled as such.
 */
import { ASSUMPTIONS, GDP_2627, SENSITIVITY } from "./data/budget";
import { levelOf, type Level } from "./data/market";
import type { LiveSeries, LocalIndicator, MarketPayload, Point } from "./data/live-shared";
import { num, pct, signed } from "./format";
import type { L, Locale } from "./i18n";

export type AlertGroup = "global" | "local" | "fiscal";
export type Alert = {
  id: string;
  group: AlertGroup;
  level: Level;
  title: L;
  body: L;
  /** Estimated annual budget impact, million EGP (positive = cost). */
  impactMn?: number;
  impactNote?: L;
  date: string | null;
  href: string;
  live: boolean;
};

const both = (f: (lang: Locale) => string): L => ({ ar: f("ar"), en: f("en") });
const LEVEL: Record<Level, L> = {
  good: { ar: "ضمن الحدود", en: "within range" },
  warning: { ar: "تحذير", en: "warning" },
  critical: { ar: "حرج", en: "critical" },
};
const RANK: Record<Level, number> = { critical: 2, warning: 1, good: 0 };
const RATES = new Set(["ust10", "fedfunds"]);
const HREF: Record<string, string> = { brent: "/dashboards/oil", ust10: "/dashboards/interest", fedfunds: "/dashboards/interest", egpusd: "/dashboards/interest" };

/** Most recent reading: the daily value when it is newer than the last monthly average. */
export function latestPoint(s: LiveSeries): Point {
  const m = s.points[s.points.length - 1];
  return s.daily && s.daily.date > m.date ? s.daily : m;
}

const bnTxt = (mn: number, lang: Locale) => (lang === "ar" ? `${num(mn / 1000, lang, 0)} مليار جنيه` : `EGP ${num(mn / 1000, lang, 0)}bn`);

/** Budget cost of the current oil price vs the $75 assumption (press estimate, see sources). */
export function oilImpactMn(brent: number) {
  return (brent - ASSUMPTIONS.brent) * ASSUMPTIONS.oilCostPerUsd;
}
/** Extra external interest from the exchange rate vs the budget assumption (official FS p.93 sensitivity). */
export function fxImpactMn(egpUsd: number) {
  return (egpUsd - ASSUMPTIONS.egpUsd) * SENSITIVITY.externalInterestPerEGP;
}

function seriesAlerts(s: LiveSeries): Alert[] {
  const out: Alert[] = [];
  const lp = latestPoint(s);
  const lvl = levelOf(s, lp.value);
  const ref = s.reference!;
  const isRate = RATES.has(s.id);
  const unit = (lang: Locale) => (isRate ? "%" : ` ${s.unit[lang]}`);
  const dev = isRate ? lp.value - ref.value : ((lp.value - ref.value) / ref.value) * 100;
  const devTxt = (lang: Locale) => (isRate ? `${signed(dev, lang, 2)} ${lang === "ar" ? "نقطة" : "pp"}` : `${signed(dev, lang, 1)}%`);
  const impact = s.id === "brent" && lp.value > ASSUMPTIONS.brent ? oilImpactMn(lp.value) : undefined;
  out.push({
    id: s.id,
    group: "global",
    level: lvl,
    title: both((lang) => `${s.name[lang]}: ${LEVEL[lvl][lang]}`),
    body: both((lang) =>
      lang === "ar"
        ? `آخر قراءة ${num(lp.value, lang, 2)}${unit(lang)} مقابل ${ref.label.ar} (${num(ref.value, lang, 2)})، بانحراف ${devTxt(lang)}.`
        : `Latest ${num(lp.value, lang, 2)}${unit(lang)} vs ${ref.label.en} (${num(ref.value, lang, 2)}), a deviation of ${devTxt(lang)}.`,
    ),
    impactMn: impact,
    impactNote: impact
      ? { ar: "تقدير صحفي: 4.5 مليار جنيه لكل دولار فوق افتراض 75 دولاراً، قبل التحوط", en: "Press estimate: EGP 4.5bn per $1 above the $75 assumption, before hedging" }
      : undefined,
    date: lp.date,
    href: HREF[s.id] ?? "/markets",
    live: s.live,
  });

  // Momentum: a sharp month-on-month move is worth flagging even inside the thresholds.
  const p = s.points;
  if (p.length >= 2) {
    const a = p[p.length - 2].value;
    const b = p[p.length - 1].value;
    const move = isRate ? b - a : ((b - a) / a) * 100;
    const big = isRate ? Math.abs(move) >= 0.25 : Math.abs(move) >= 10;
    if (big) {
      const mv = (lang: Locale) => (isRate ? `${signed(move, lang, 2)} ${lang === "ar" ? "نقطة" : "pp"}` : `${signed(move, lang, 1)}%`);
      out.push({
        id: `${s.id}-momentum`,
        group: "global",
        level: "warning",
        title: both((lang) => (lang === "ar" ? `تحرك حاد: ${s.name.ar}` : `Sharp move: ${s.name.en}`)),
        body: both((lang) =>
          lang === "ar" ? `تغيّر المتوسط الشهري بمقدار ${mv(lang)} في شهر واحد.` : `The monthly average moved ${mv(lang)} in a single month.`,
        ),
        date: p[p.length - 1].date,
        href: HREF[s.id] ?? "/markets",
        live: s.live,
      });
    }
  }
  return out;
}

function localAlerts(l: LocalIndicator): Alert[] {
  if (l.value == null) return [];
  const v = l.value;
  const { warning, critical, direction } = l.thresholds;
  const lvl: Level = direction === "up" ? (v >= critical ? "critical" : v >= warning ? "warning" : "good") : v <= critical ? "critical" : v <= warning ? "warning" : "good";
  const impact = l.id === "egpusd" && v > ASSUMPTIONS.egpUsd ? fxImpactMn(v) : undefined;
  return [
    {
      id: l.id,
      group: "local",
      level: lvl,
      title: both((lang) => `${l.name[lang]}: ${LEVEL[lvl][lang]}`),
      body: both((lang) =>
        lang === "ar"
          ? `${num(v, lang, 2)} ${l.unit.ar} مقابل ${l.reference.label.ar}.`
          : `${num(v, lang, 2)} ${l.unit.en} vs ${l.reference.label.en}.`,
      ),
      impactMn: impact,
      impactNote: impact
        ? { ar: "حساسية رسمية: كل جنيه فوق الافتراض يضيف 5 مليارات جنيه لفوائد الدين الخارجي (البيان المالي ص 93)", en: "Official sensitivity: each EGP above the assumption adds EGP 5bn of external interest (Financial Statement p.93)" }
        : undefined,
      date: l.date,
      href: HREF[l.id] ?? "/markets",
      live: l.live,
    },
  ];
}

/** Combined pressure on the deficit from the channels we can price. */
export function fiscalPressure(p: MarketPayload) {
  const brent = p.series.find((s) => s.id === "brent");
  const fx = p.local.find((l) => l.id === "egpusd");
  const oil = brent ? Math.max(0, oilImpactMn(latestPoint(brent).value)) : 0;
  const ext = fx?.value != null ? Math.max(0, fxImpactMn(fx.value)) : 0;
  const total = oil + ext;
  const gdpPct = (total / GDP_2627) * 100;
  const level: Level = gdpPct >= 0.6 ? "critical" : gdpPct >= 0.3 ? "warning" : "good";
  return { oil, ext, total, gdpPct, deficitGDP: 4.9 + gdpPct, level, fxKnown: fx?.value != null };
}

function fiscalAlert(p: MarketPayload): Alert {
  const f = fiscalPressure(p);
  return {
    id: "fiscal-pressure",
    group: "fiscal",
    level: f.level,
    title: both((lang) => (lang === "ar" ? `ضغط على عجز الموازنة: ${LEVEL[f.level].ar}` : `Pressure on the budget deficit: ${LEVEL[f.level].en}`)),
    body: both((lang) =>
      lang === "ar"
        ? `التكلفة السنوية المقدّرة من النفط وسعر الصرف ${bnTxt(f.total, lang)} (${pct(f.gdpPct, lang, 2)} من الناتج)، ما قد يرفع العجز الكلي من 4.9٪ إلى نحو ${pct(f.deficitGDP, lang, 1)} إن استمرت المستويات الحالية.${f.fxKnown ? "" : " (سعر الصرف غير متاح حالياً)"}`
        : `Estimated annual cost from oil and the exchange rate is ${bnTxt(f.total, lang)} (${pct(f.gdpPct, lang, 2)} of GDP), which could lift the overall deficit from 4.9% to about ${pct(f.deficitGDP, lang, 1)} if current levels persist.${f.fxKnown ? "" : " (exchange rate unavailable right now)"}`,
    ),
    impactMn: f.total || undefined,
    impactNote: { ar: "تقدير تقريبي: يجمع أثر النفط (تقدير صحفي) وأثر سعر الصرف (حساسية رسمية)، دون التحوط أو آليات التسعير", en: "Rough estimate: oil (press estimate) plus exchange rate (official sensitivity), before hedging or pricing mechanisms" },
    date: p.fetchedAt?.slice(0, 10) ?? null,
    href: "/alerts",
    live: p.liveCount > 0,
  };
}

/** All alerts, including "good" ones (needed to notice recoveries), most severe first. */
export function evaluateAlerts(p: MarketPayload): Alert[] {
  const all = [fiscalAlert(p), ...p.local.flatMap(localAlerts), ...p.series.flatMap(seriesAlerts)];
  return all.sort((a, b) => RANK[b.level] - RANK[a.level]);
}
