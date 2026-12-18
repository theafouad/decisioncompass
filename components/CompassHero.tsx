"use client";

import Link from "next/link";
import { evaluateAlerts, fiscalPressure } from "@/lib/alerts";
import { ago, useNow } from "@/lib/clock";
import { num } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { useLiveMarket } from "@/lib/live-client";
import { Icon } from "./icons";

// Dial: the needle sweeps from −90° (calm, west) to +90° (high pressure, east) over 0–0.9% of GDP.
const angleFor = (gdpPct: number) => -90 + Math.max(0, Math.min(1, gdpPct / 0.9)) * 180;
const C = 160;
const polar = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [C + r * Math.cos(a), C + r * Math.sin(a)] as const;
};
const arc = (from: number, to: number, r: number) => {
  const [x1, y1] = polar(from, r);
  const [x2, y2] = polar(to, r);
  return `M${x1} ${y1} A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2}`;
};

export function CompassHero({ lang, onGo }: { lang: Locale; onGo: (tab: string) => void }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const m = useLiveMarket();
  const now = useNow();
  const f = fiscalPressure(m);
  const active = evaluateAlerts(m).filter((a) => a.level !== "good").length;
  const ready = m.status !== "idle";
  const angle = ready ? angleFor(f.gdpPct) : -90;
  const state = {
    good: { t: A("مستقر", "Steady"), d: A("المؤشرات قريبة من افتراضات الموازنة.", "Indicators are close to the budget assumptions."), c: "#34d399" },
    warning: { t: A("تحت الضغط", "Under pressure"), d: A("بعض المؤشرات تبتعد عن افتراضات الموازنة وتستحق المتابعة.", "Some indicators are drifting from the budget assumptions."), c: "#fbbf24" },
    critical: { t: A("ضغط مرتفع", "High pressure"), d: A("انحرافات كبيرة قد تزيد العجز. راجع التنبيهات الآن.", "Large deviations could widen the deficit. Review the alerts now."), c: "#f87171" },
  }[f.level];
  const ticks = Array.from({ length: 72 }, (_, k) => k * 5);

  return (
    <section className="hero relative overflow-hidden rounded-2xl text-white shadow-lg">
      <div className="grid items-center gap-8 p-6 md:grid-cols-[1.2fr_1fr] md:p-10">
        <div className="space-y-5">
          <div className="rise-in inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs text-white/80">
            <span className={`live-dot ${m.liveCount ? "" : "off"}`} aria-hidden />
            {m.liveCount ? A(`مباشر · ${ago(m.fetchedAt, now, lang)}`, `Live · ${ago(m.fetchedAt, now, lang)}`) : A("جارٍ الاتصال بالمصادر", "Connecting to sources")}
          </div>
          <h1 className="rise-in text-3xl font-bold leading-tight md:text-[44px]" style={{ animationDelay: "80ms" }}>
            {A("إلى أين تتجه المالية العامة الآن؟", "Where are public finances heading now?")}
          </h1>
          <p className="rise-in max-w-xl text-[15px] leading-relaxed text-white/75" style={{ animationDelay: "160ms" }}>
            <b style={{ color: state.c }}>{state.t}.</b> {state.d}{" "}
            {A(
              `الضغط المقدّر على العجز ${num(f.total / 1000, lang, 0)} مليار جنيه سنوياً.`,
              `Estimated pressure on the deficit: EGP ${num(f.total / 1000, lang, 0)}bn a year.`,
            )}
          </p>
          <div className="rise-in flex flex-wrap gap-3" style={{ animationDelay: "240ms" }}>
            <button onClick={() => onGo("analytics")} className="group inline-flex items-center gap-2 rounded-xl bg-[#d9b45f] px-5 py-2.5 text-sm font-semibold text-[#0b2f38] transition hover:bg-[#e6c677]">
              <Icon name="spark" /> {A("حلّل", "Analyse")}
            </button>
            <button onClick={() => onGo("data")} className="group inline-flex items-center gap-2 rounded-xl bg-white/10 px-5 py-2.5 text-sm font-semibold transition hover:bg-white/20">
              <Icon name="upload" /> {A("أضف بيانات", "Add data")}
            </button>
            <Link href={`/${lang}/alerts`} className="group inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white/85 transition hover:text-white">
              <Icon name="alerts" /> {A(`التنبيهات (${num(active, lang, 0)})`, `Alerts (${num(active, lang, 0)})`)}
            </Link>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[340px]">
          <svg viewBox="0 0 320 320" className="w-full" role="img" aria-label={A(`البوصلة: ${state.t}، ${num(f.gdpPct, lang, 2)}٪ من الناتج`, `Compass: ${state.t}, ${num(f.gdpPct, lang, 2)}% of GDP`)}>
            <defs>
              <radialGradient id="dial" cx="50%" cy="40%" r="65%">
                <stop offset="0%" stopColor="#164e5b" />
                <stop offset="100%" stopColor="#0a2830" />
              </radialGradient>
            </defs>
            <circle cx={C} cy={C} r={150} fill="url(#dial)" stroke="#d9b45f" strokeOpacity="0.6" strokeWidth="2" />
            <g className="compass-ring" opacity="0.55">
              {ticks.map((t) => {
                const [x1, y1] = polar(t, 142);
                const [x2, y2] = polar(t, t % 45 === 0 ? 128 : 136);
                return <line key={t} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#d9b45f" strokeWidth={t % 45 === 0 ? 2 : 1} />;
              })}
            </g>
            <path d={arc(-90, -20, 112)} stroke="#34d399" strokeWidth="10" fill="none" strokeLinecap="round" opacity="0.85" />
            <path d={arc(-14, 34, 112)} stroke="#fbbf24" strokeWidth="10" fill="none" strokeLinecap="round" opacity="0.85" />
            <path d={arc(40, 90, 112)} stroke="#f87171" strokeWidth="10" fill="none" strokeLinecap="round" opacity="0.85" />
            <g fill="#ffffff" fillOpacity="0.55" fontSize="12" fontWeight="700" textAnchor="middle">
              <text x={C} y={36}>N</text>
              <text x={C} y={292}>S</text>
              <text x={292} y={C + 4}>E</text>
              <text x={28} y={C + 4}>W</text>
            </g>
            <g className="compass-needle" style={{ transform: `rotate(${angle}deg)` }}>
              <g className="compass-needle-idle">
                <path d={`M${C} 58 L${C + 13} ${C} L${C} ${C + 8} L${C - 13} ${C} Z`} fill={state.c} />
                <path d={`M${C} 262 L${C + 13} ${C} L${C} ${C - 8} L${C - 13} ${C} Z`} fill="#ffffff" fillOpacity="0.85" />
              </g>
            </g>
            <circle cx={C} cy={C} r={11} fill="#0b2f38" stroke="#d9b45f" strokeWidth="3" />
          </svg>
          <div dir="ltr" className="mt-1 grid grid-cols-3 gap-2 text-center text-[11px] text-white/70">
            <span>{A("مستقر", "Steady")}</span>
            <span>{A("انتباه", "Watch")}</span>
            <span>{A("خطر", "Danger")}</span>
          </div>
          <div className="mt-3 text-center">
            <div className="num text-2xl font-bold" style={{ color: state.c }}>
              {num(f.gdpPct, lang, 2)}%
            </div>
            <div className="text-xs text-white/60">{A("من الناتج: ضغط إضافي محتمل على العجز", "of GDP: possible extra pressure on the deficit")}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
