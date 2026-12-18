/**
 * "Simple AI" analytics for any time series: transparent, explainable algorithms, no external model.
 *  - Frequency detection and resampling (daily → monthly) so every series is comparable
 *  - Linear trend (least squares) with R²
 *  - Holt's linear exponential smoothing whose α and β are LEARNED by grid search on one-step-ahead
 *    error, with a hold-out back-test against a naive forecast and widening prediction intervals
 *  - Robust anomaly detection (rolling median + MAD z-score)
 *  - Regime change detection (best single split in the mean)
 *  - Correlation between series on aligned period-to-period changes
 *  - Plain-language findings in Arabic and English
 */
import type { L, Locale } from "./i18n";
import { num } from "./format";

export type Pt = { date: string; value: number };
export type Freq = "daily" | "weekly" | "monthly" | "quarterly" | "annual";
const PER_YEAR: Record<Freq, number> = { daily: 252, weekly: 52, monthly: 12, quarterly: 4, annual: 1 };

export function detectFreq(p: Pt[]): Freq {
  if (p.length < 3) return "annual";
  const gaps: number[] = [];
  for (let i = 1; i < Math.min(p.length, 400); i++) gaps.push((Date.parse(p[i].date) - Date.parse(p[i - 1].date)) / 864e5);
  gaps.sort((a, b) => a - b);
  const g = gaps[Math.floor(gaps.length / 2)];
  return g <= 4 ? "daily" : g <= 10 ? "weekly" : g <= 45 ? "monthly" : g <= 120 ? "quarterly" : "annual";
}

/** Daily/weekly data becomes monthly averages; at most `max` latest points are kept. */
export function regularise(points: Pt[], max = 360): { freq: Freq; points: Pt[] } {
  const clean = points.filter((p) => Number.isFinite(p.value)).sort((a, b) => (a.date < b.date ? -1 : 1));
  let freq = detectFreq(clean);
  let out = clean;
  if (freq === "daily" || freq === "weekly") {
    const m = new Map<string, { s: number; n: number }>();
    for (const p of clean) {
      const k = p.date.slice(0, 7) + "-01";
      const a = m.get(k) ?? { s: 0, n: 0 };
      a.s += p.value;
      a.n++;
      m.set(k, a);
    }
    out = [...m.entries()].map(([date, a]) => ({ date, value: a.s / a.n }));
    freq = "monthly";
  }
  return { freq, points: out.slice(-max) };
}

export function linearTrend(y: number[]) {
  const n = y.length;
  const xm = (n - 1) / 2;
  const ym = y.reduce((a, b) => a + b, 0) / n;
  let sxy = 0,
    sxx = 0,
    sst = 0;
  y.forEach((v, i) => {
    sxy += (i - xm) * (v - ym);
    sxx += (i - xm) ** 2;
    sst += (v - ym) ** 2;
  });
  const slope = sxx ? sxy / sxx : 0;
  const intercept = ym - slope * xm;
  const sse = y.reduce((a, v, i) => a + (v - (intercept + slope * i)) ** 2, 0);
  return { slope, intercept, r2: sst ? 1 - sse / sst : 0 };
}

function holtFit(y: number[], a: number, b: number) {
  let level = y[0];
  let trend = y.length > 1 ? y[1] - y[0] : 0;
  let sse = 0;
  const fitted: number[] = [y[0]];
  for (let t = 1; t < y.length; t++) {
    const f = level + trend;
    fitted.push(f);
    sse += (y[t] - f) ** 2;
    const prev = level;
    level = a * y[t] + (1 - a) * (level + trend);
    trend = b * (level - prev) + (1 - b) * trend;
  }
  return { level, trend, sse, fitted };
}

/** Learn α, β by minimising one-step-ahead squared error over a 9×9 grid (with damping of the trend). */
export function holt(y: number[], horizon: number) {
  let best = { a: 0.5, b: 0.1, sse: Infinity };
  for (let a = 0.1; a <= 0.91; a += 0.1)
    for (let b = 0.05; b <= 0.91; b += 0.1) {
      const r = holtFit(y, a, b);
      if (r.sse < best.sse) best = { a, b, sse: r.sse };
    }
  const fit = holtFit(y, best.a, best.b);
  const sigma = Math.sqrt(fit.sse / Math.max(1, y.length - 3));
  const phi = 0.9; // damped trend: long horizons do not extrapolate forever
  const forecast: { value: number; lo: number; hi: number }[] = [];
  let damp = 0;
  for (let h = 1; h <= horizon; h++) {
    damp += phi ** h;
    const v = fit.level + damp * fit.trend;
    const w = 1.28 * sigma * Math.sqrt(h); // ~80% interval
    forecast.push({ value: v, lo: v - w, hi: v + w });
  }
  return { alpha: best.a, beta: best.b, sigma, forecast, fitted: fit.fitted };
}

/** Back-test: train on all but the last `h` points; compare with a naive "no change" forecast. */
export function backtest(y: number[], h: number) {
  if (y.length < h + 8) return null;
  const train = y.slice(0, -h);
  const test = y.slice(-h);
  const f = holt(train, h).forecast.map((x) => x.value);
  const naive = train[train.length - 1];
  const mape = (pred: (i: number) => number) => (test.reduce((a, v, i) => a + Math.abs((v - pred(i)) / (v || 1)), 0) / h) * 100;
  const model = mape((i) => f[i]);
  const base = mape(() => naive);
  // A tie (e.g. a flat series) is not a win.
  const tie = Math.abs(model - base) < 0.05;
  return { mape: model, naiveMape: base, beatsNaive: !tie && model < base, tie };
}

export function anomalies(y: number[], window = 9, z = 4) {
  const out: { index: number; score: number }[] = [];
  const half = Math.floor(window / 2);
  const med = (a: number[]) => {
    const s = [...a].sort((x, w) => x - w);
    return s[Math.floor(s.length / 2)];
  };
  const resid = y.map((v, i) => v - med(y.slice(Math.max(0, i - half), i + half + 1)));
  const m = med(resid);
  // Floor the spread at 1% of the typical level so smooth series do not flag ordinary wiggles.
  const scale = med(y.map((v) => Math.abs(v))) * 0.01;
  // …and at the typical step between neighbours, so curves (turning points lag the running median) are not flagged.
  const step = y.length > 2 ? med(y.slice(1).map((v, i) => Math.abs(v - y[i]))) : 0;
  const mad = Math.max(med(resid.map((r) => Math.abs(r - m))), scale, step, 1e-9);
  resid.forEach((r, i) => {
    const score = (0.6745 * (r - m)) / mad;
    if (Math.abs(score) >= z) out.push({ index: i, score });
  });
  return out;
}

/** The single split point that best separates two different average levels (if it is meaningful). */
export function changePoint(y: number[], minSeg = 6) {
  if (y.length < minSeg * 2) return null;
  const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
  const sse = (a: number[]) => {
    const m = mean(a);
    return a.reduce((s, v) => s + (v - m) ** 2, 0);
  };
  const total = sse(y);
  let best = { i: -1, gain: 0 };
  for (let i = minSeg; i <= y.length - minSeg; i++) {
    const g = total - sse(y.slice(0, i)) - sse(y.slice(i));
    if (g > best.gain) best = { i, gain: g };
  }
  if (best.i < 0) return null;
  const a = y.slice(0, best.i);
  const b = y.slice(best.i);
  const pooled = Math.sqrt((sse(a) + sse(b)) / (y.length - 2)) || 1e-9;
  const t = Math.abs(mean(b) - mean(a)) / (pooled * Math.sqrt(1 / a.length + 1 / b.length));
  return t >= 4 ? { index: best.i, before: mean(a), after: mean(b), t } : null;
}

const changes = (p: Pt[]) => {
  const m = new Map<string, number>();
  for (let i = 1; i < p.length; i++) if (p[i - 1].value) m.set(p[i].date, p[i].value / p[i - 1].value - 1);
  return m;
};

/** Pearson correlation of period-to-period changes on the dates both series share. */
export function correlation(a: Pt[], b: Pt[]) {
  const ca = changes(a);
  const cb = changes(b);
  const xs: number[] = [];
  const ys: number[] = [];
  for (const [d, v] of ca) {
    if (!cb.has(d)) continue;
    xs.push(v);
    ys.push(cb.get(d)!);
  }
  if (xs.length < 8) return null;
  const mx = xs.reduce((s, v) => s + v, 0) / xs.length;
  const my = ys.reduce((s, v) => s + v, 0) / ys.length;
  let sxy = 0,
    sxx = 0,
    syy = 0;
  xs.forEach((x, i) => {
    sxy += (x - mx) * (ys[i] - my);
    sxx += (x - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  });
  return sxx && syy ? { r: sxy / Math.sqrt(sxx * syy), n: xs.length } : null;
}

export type Insight = { tone: "good" | "info" | "warning" | "critical"; text: L };

export type Analysis = {
  freq: Freq;
  points: Pt[];
  last: Pt;
  trend: ReturnType<typeof linearTrend> & { perYearPct: number };
  model: ReturnType<typeof holt>;
  horizon: number;
  futureDates: string[];
  test: ReturnType<typeof backtest>;
  outliers: ReturnType<typeof anomalies>;
  regime: ReturnType<typeof changePoint>;
  yoyPct: number | null;
  volatilityPct: number;
  insights: Insight[];
};

function addPeriods(date: string, freq: Freq, k: number) {
  const d = new Date(date + "T00:00:00Z");
  if (freq === "annual") d.setUTCFullYear(d.getUTCFullYear() + k);
  else if (freq === "quarterly") d.setUTCMonth(d.getUTCMonth() + 3 * k);
  else d.setUTCMonth(d.getUTCMonth() + k);
  return d.toISOString().slice(0, 10);
}

const both = (f: (l: Locale) => string): L => ({ ar: f("ar"), en: f("en") });

export function analyse(raw: Pt[], opts: { horizon?: number } = {}): Analysis | null {
  const { freq, points } = regularise(raw);
  if (points.length < 6) return null;
  const y = points.map((p) => p.value);
  const per = PER_YEAR[freq];
  const horizon = opts.horizon ?? (freq === "annual" ? 5 : freq === "quarterly" ? 8 : 12);
  const t = linearTrend(y);
  const meanY = Math.abs(y.reduce((a, b) => a + b, 0) / y.length) || 1;
  const trend = { ...t, perYearPct: ((t.slope * per) / meanY) * 100 };
  const model = holt(y, horizon);
  const test = backtest(y, Math.min(horizon, Math.max(2, Math.floor(y.length / 5))));
  const outliers = anomalies(y);
  const regime = changePoint(y);
  const last = points[points.length - 1];
  const yearAgo = y.length > per ? y[y.length - 1 - per] : null;
  const yoyPct = yearAgo ? ((last.value - yearAgo) / Math.abs(yearAgo)) * 100 : null;
  const rets = y.slice(1).map((v, i) => (y[i] ? v / y[i] - 1 : 0));
  const sd = (a: number[]) => {
    const m = a.reduce((s, v) => s + v, 0) / (a.length || 1);
    return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / Math.max(1, a.length - 1));
  };
  const volatilityPct = sd(rets) * 100;
  const recentVol = sd(rets.slice(-Math.min(per, rets.length))) * 100;
  const futureDates = Array.from({ length: horizon }, (_, k) => addPeriods(last.date, freq, k + 1));
  const end = model.forecast[horizon - 1];
  const chg = ((end.value - last.value) / Math.abs(last.value || 1)) * 100;

  const insights: Insight[] = [];
  const dir = Math.abs(trend.perYearPct) < 1 || trend.r2 < 0.2 ? "flat" : trend.slope > 0 ? "up" : "down";
  insights.push({
    tone: "info",
    text: both((l) =>
      dir === "flat"
        ? l === "ar"
          ? `لا يوجد اتجاه عام واضح على المدى الطويل (قوة الاتجاه R² = ${num(trend.r2, l, 2)}).`
          : `No clear long-run trend (trend strength R² = ${num(trend.r2, l, 2)}).`
        : l === "ar"
          ? `الاتجاه العام ${dir === "up" ? "صاعد" : "هابط"} بنحو ${num(Math.abs(trend.perYearPct), l, 1)}٪ سنوياً (قوة الاتجاه R² = ${num(trend.r2, l, 2)}).`
          : `The long-run trend is ${dir === "up" ? "rising" : "falling"} by about ${num(Math.abs(trend.perYearPct), l, 1)}% a year (R² = ${num(trend.r2, l, 2)}).`,
    ),
  });
  insights.push({
    tone: Math.abs(chg) >= 10 ? "warning" : "info",
    text: both((l) =>
      l === "ar"
        ? `التوقع بعد ${arCount(horizon, freq)}: ${num(end.value, l, 2)} (${chg >= 0 ? "+" : "−"}${num(Math.abs(chg), l, 1)}٪)، ويتراوح غالباً بين ${num(end.lo, l, 2)} و${num(end.hi, l, 2)}.`
        : `Forecast in ${num(horizon, l, 0)} ${freqWord(freq, l)}: ${num(end.value, l, 2)} (${chg >= 0 ? "+" : "−"}${num(Math.abs(chg), l, 1)}%), likely between ${num(end.lo, l, 2)} and ${num(end.hi, l, 2)}.`,
    ),
  });
  if (test)
    insights.push({
      tone: test.beatsNaive ? "good" : test.tie ? "info" : "warning",
      text: both((l) =>
        l === "ar"
          ? `دقة النموذج في اختبار على بيانات سابقة: متوسط خطأ ${num(test.mape, l, 1)}٪ ${test.beatsNaive ? "— أفضل من افتراض ثبات القيمة" : test.tie ? "— مماثل لافتراض ثبات القيمة" : `— ليس أفضل من افتراض ثبات القيمة (${num(test.naiveMape, l, 1)}٪)، فتعامل مع التوقع بحذر`}.`
          : `Back-test accuracy: average error ${num(test.mape, l, 1)}% ${test.beatsNaive ? "— better than assuming no change" : test.tie ? "— same as assuming no change" : `— no better than assuming no change (${num(test.naiveMape, l, 1)}%), so treat the forecast with caution`}.`,
      ),
    });
  if (yoyPct != null && Math.abs(yoyPct) >= 15)
    insights.push({
      tone: Math.abs(yoyPct) >= 30 ? "critical" : "warning",
      text: both((l) => (l === "ar" ? `تغيّر كبير خلال عام: ${yoyPct > 0 ? "+" : "−"}${num(Math.abs(yoyPct), l, 1)}٪.` : `Large change over a year: ${yoyPct > 0 ? "+" : "−"}${num(Math.abs(yoyPct), l, 1)}%.`)),
    });
  if (volatilityPct > 0 && recentVol > volatilityPct * 1.5)
    insights.push({
      tone: "warning",
      text: both((l) =>
        l === "ar"
          ? `التقلب ارتفع مؤخراً إلى ${num(recentVol, l, 1)}٪ لكل ${freqWord(freq, l, true)} مقابل ${num(volatilityPct, l, 1)}٪ في المتوسط.`
          : `Volatility has risen recently to ${num(recentVol, l, 1)}% per ${freqWord(freq, l, true)} vs ${num(volatilityPct, l, 1)}% on average.`,
      ),
    });
  if (regime)
    insights.push({
      tone: "info",
      text: both((l) =>
        l === "ar"
          ? `تحوّل في المستوى منذ ${points[regime.index].date.slice(0, 7)}: المتوسط انتقل من ${num(regime.before, l, 2)} إلى ${num(regime.after, l, 2)}.`
          : `A shift in level from ${points[regime.index].date.slice(0, 7)}: the average moved from ${num(regime.before, l, 2)} to ${num(regime.after, l, 2)}.`,
      ),
    });
  const recentOut = outliers.filter((o) => o.index >= y.length - Math.max(3, Math.round(per / 4)));
  if (outliers.length)
    insights.push({
      tone: recentOut.length ? "warning" : "info",
      text: both((l) =>
        l === "ar"
          ? `عدد القيم الشاذة: ${num(outliers.length, l, 0)}${recentOut.length ? `، منها ${num(recentOut.length, l, 0)} حديثة (آخرها ${points[recentOut.at(-1)!.index].date}) — تستحق المراجعة` : ""}.`
          : `Unusual values: ${num(outliers.length, l, 0)}${recentOut.length ? `, ${num(recentOut.length, l, 0)} of them recent (latest ${points[recentOut.at(-1)!.index].date}) — worth checking` : ""}.`,
      ),
    });
  return { freq, points, last, trend, model, horizon, futureDates, test, outliers, regime, yoyPct, volatilityPct, insights };
}

/** Arabic counted noun: 3–10 take the plural, 11+ the singular accusative. */
function arCount(n: number, f: Freq) {
  const sing = { daily: "يوماً", weekly: "أسبوعاً", monthly: "شهراً", quarterly: "ربعاً", annual: "سنة" }[f];
  const pl = { daily: "أيام", weekly: "أسابيع", monthly: "أشهر", quarterly: "أرباع", annual: "سنوات" }[f];
  return `${num(n, "ar", 0)} ${n >= 3 && n <= 10 ? pl : sing}`;
}

function freqWord(f: Freq, l: Locale, single = false) {
  const ar = { daily: ["أيام", "يوم"], weekly: ["أسابيع", "أسبوع"], monthly: ["أشهر", "شهر"], quarterly: ["أرباع", "ربع"], annual: ["سنوات", "سنة"] };
  const en = { daily: ["days", "day"], weekly: ["weeks", "week"], monthly: ["months", "month"], quarterly: ["quarters", "quarter"], annual: ["years", "year"] };
  return (l === "ar" ? ar : en)[f][single ? 1 : 0];
}
