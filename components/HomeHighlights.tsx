"use client";

import Link from "next/link";
import { evaluateAlerts, fiscalPressure } from "@/lib/alerts";
import { ago, useNow } from "@/lib/clock";
import type { Level } from "@/lib/data/market";
import { num } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { useLiveMarket } from "@/lib/live-client";
import { HiCard, HiRow, LVL, useIndicatorRows } from "./IndicatorTable";
import { Icon } from "./icons";

const TONE: Record<Level, string> = { good: "#0f9d58", warning: "#d97706", critical: "#dc2626" };

/** CoinMarketCap-style page heading: one title plus a single summary sentence. */
export function HomeHeadline({ lang }: { lang: Locale }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const m = useLiveMarket();
  const now = useNow();
  const f = fiscalPressure(m);
  const rows = useIndicatorRows(lang);
  const brent = rows.find((r) => r.id === "brent");
  const state = { good: A("مستقر", "steady"), warning: A("تحت الضغط", "under pressure"), critical: A("ضغط مرتفع", "high pressure") }[f.level];

  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[24px] font-bold leading-tight tracking-tight text-ink md:text-[28px]">{A("مؤشرات المالية العامة اليوم", "Today's public-finance indicators")}</h1>
        <p className="mt-2 max-w-4xl text-[14px] leading-relaxed text-muted">
          {A("الضغط المقدّر على العجز من تحركات الأسواق ", "Market moves put an estimated ")}
          <b className="num text-ink">{A(`${num(f.total / 1000, lang, 0)} مليار جنيه`, `EGP ${num(f.total / 1000, lang, 0)}bn`)}</b>
          {A(" سنوياً (", " a year on the deficit (")}
          <span className="num">{num(f.gdpPct, lang, 2)}%</span>
          {A(" من الناتج)، والوضع العام ", " of GDP); overall the budget is ")}
          <b style={{ color: TONE[f.level] }}>{state}</b>
          {brent?.value != null && brent.vsRef != null && (
            <>
              {A("، مع خام برنت عند ", ", with Brent at ")}
              <b className="num text-ink">{num(brent.value, lang, 1)}</b>
              {A(" دولاراً للبرميل (", " USD/bbl (")}
              <span className="num" style={{ color: brent.vsRef > 0 ? TONE.good : TONE.critical }}>
                {brent.vsRef > 0 ? "▲" : "▼"} {num(Math.abs(brent.vsRef), lang, 1)}%
              </span>
              {A(" عن افتراض الموازنة)", " vs the budget assumption)")}
            </>
          )}
          .{" "}
          <Link href={`/${lang}/alerts`} className="font-semibold text-brand hover:underline">
            {A("اقرأ المزيد", "Read more")}
          </Link>
        </p>
      </div>
      <span className="flex items-center gap-1.5 text-[12px] text-faint">
        <span className={`live-dot ${m.liveCount ? "" : "off"}`} aria-hidden />
        {m.liveCount ? A(`تحديث ${ago(m.fetchedAt, now, lang)}`, `Updated ${ago(m.fetchedAt, now, lang)}`) : A("جارٍ الاتصال", "Connecting")}
      </span>
    </div>
  );
}

/** Four highlight cards: deficit pressure, compass gauge, movers, top alerts. */
export function HomeHighlights({ lang }: { lang: Locale }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const m = useLiveMarket();
  const f = fiscalPressure(m);
  const rows = useIndicatorRows(lang);
  const movers = rows.filter((r) => r.m1 != null && !r.isRate).sort((a, b) => Math.abs(b.m1!) - Math.abs(a.m1!)).slice(0, 3);
  const alerts = evaluateAlerts(m).filter((a) => a.level !== "good").slice(0, 3);
  const pct = (v: number) => `${num(Math.abs(v), lang, 1)}%`;

  return (
    <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 xl:grid-cols-4 [&>*]:w-[82%] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-auto">
      {/* deficit pressure */}
      <Link href={`/${lang}/alerts`} className="card group flex flex-col p-5 transition hover:border-line-strong">
        <div className="mb-1 flex items-center justify-between text-[14px] font-bold">
          {A("الضغط على العجز", "Deficit pressure")}
          <span className="text-faint transition group-hover:text-brand">{lang === "ar" ? "‹" : "›"}</span>
        </div>
        <div key={f.total} className="num flash w-fit rounded text-[28px] font-bold leading-tight">
          {A(`${num(f.total / 1000, lang, 0)} مليار ج`, `EGP ${num(f.total / 1000, lang, 0)}bn`)}
        </div>
        <div className="mt-1 text-[12.5px] text-muted">
          {A(`${num(f.gdpPct, lang, 2)}٪ من الناتج · عجز محتمل ${num(f.deficitGDP, lang, 1)}٪`, `${num(f.gdpPct, lang, 2)}% of GDP · possible deficit ${num(f.deficitGDP, lang, 1)}%`)}
        </div>
        <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-3 text-[12px]">
          <span className="text-muted">
            {A("النفط", "Oil")} <b className="num text-ink">{num(f.oil / 1000, lang, 0)}</b>
          </span>
          <span className="text-muted">
            {A("سعر الصرف", "FX")} <b className="num text-ink">{f.fxKnown ? num(f.ext / 1000, lang, 0) : "—"}</b>
          </span>
          <span className="text-faint">{A("مليار ج", "EGP bn")}</span>
        </div>
      </Link>

      {/* compass gauge (the Fear & Greed of the budget) */}
      <Link href={`/${lang}/alerts`} className="card group flex flex-col items-center p-5 transition hover:border-line-strong">
        <div className="mb-1 flex w-full items-center justify-between text-[14px] font-bold">
          {A("بوصلة الموازنة", "Budget compass")}
          <span className="text-faint transition group-hover:text-brand">{lang === "ar" ? "‹" : "›"}</span>
        </div>
        <Gauge gdpPct={f.gdpPct} label={`${num(f.gdpPct, lang, 2)}%`} ready={m.status !== "idle"} />
        <div className="mt-1 text-center">
          <div className="text-[15px] font-bold" style={{ color: TONE[f.level] }}>
            {A(LVL[f.level].ar === "طبيعي" ? "مستقر" : LVL[f.level].ar, f.level === "good" ? "Steady" : LVL[f.level].en)}
          </div>
          <div className="text-[11.5px] text-faint">{A("ضغط إضافي كنسبة من الناتج", "Extra pressure, % of GDP")}</div>
        </div>
      </Link>

      {/* movers */}
      <HiCard title={A("الأكثر تحركاً خلال شهر", "Biggest movers · 1M")}>
        {movers.map((r, i) => (
          <HiRow key={r.id} i={num(i + 1, lang, 0)} name={r.name} value={r.value == null ? "—" : num(r.value, lang, 2)}>
            {Math.abs(r.m1!) < 0.05 ? (
              <span className="text-muted">{pct(0)}</span>
            ) : (
              <span className={r.m1! > 0 ? "text-[#0f8a3c]" : "text-[#d12f2f]"}>
                {r.m1! > 0 ? "▲" : "▼"} {pct(r.m1!)}
              </span>
            )}
          </HiRow>
        ))}
      </HiCard>

      {/* alerts */}
      <div className="card flex flex-col p-5">
        <div className="mb-2 flex items-center justify-between text-[14px] font-bold">
          {A("أهم التنبيهات", "Top alerts")}
          <Link href={`/${lang}/alerts`} className="text-[12px] font-semibold text-brand hover:underline">
            {A("الكل", "All")}
          </Link>
        </div>
        {alerts.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 py-2 text-center">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-[#eef8f0] text-[var(--good-ink)]">
              <Icon name="check" size={20} />
            </span>
            <div className="text-[13px] font-semibold text-[var(--good-ink)]">{A("كل المؤشرات ضمن الحدود", "Everything within range")}</div>
            <div className="text-[11.5px] text-faint">{A("سنُنبّهك فور حدوث أي تغيير", "You'll be notified of any change")}</div>
          </div>
        ) : (
          <ul className="space-y-1">
            {alerts.map((a) => (
              <li key={a.id}>
                <Link href={`/${lang}${a.href}`} className="flex items-start gap-2 rounded-lg px-1 py-1.5 text-[13px] hover:bg-bg">
                  <span className={`mt-0.5 shrink-0 rounded-full px-1.5 text-[10.5px] font-bold ${LVL[a.level].cls}`}>{LVL[a.level].mark}</span>
                  <span className="line-clamp-2 font-medium leading-snug">{a.title[lang]}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Gauge({ gdpPct, label, ready }: { gdpPct: number; label: string; ready: boolean }) {
  const cx = 100;
  const cy = 100;
  const r = 78;
  const pt = (deg: number, rr = r) => {
    const a = ((deg - 180) * Math.PI) / 180;
    return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)] as const;
  };
  const arc = (from: number, to: number) => {
    const [x1, y1] = pt(from);
    const [x2, y2] = pt(to);
    return `M${x1} ${y1} A${r} ${r} 0 0 1 ${x2} ${y2}`;
  };
  const deg = ready ? Math.max(0, Math.min(1, gdpPct / 0.9)) * 180 : 0;
  const [kx, ky] = pt(deg);
  return (
    <svg viewBox="0 0 200 112" className="w-full max-w-[220px]" aria-hidden style={{ direction: "ltr" }}>
      <path d={arc(2, 68)} stroke="#16a34a" strokeWidth="11" fill="none" strokeLinecap="round" />
      <path d={arc(76, 120)} stroke="#f59e0b" strokeWidth="11" fill="none" strokeLinecap="round" />
      <path d={arc(128, 178)} stroke="#dc2626" strokeWidth="11" fill="none" strokeLinecap="round" />
      <circle cx={kx} cy={ky} r="9" fill="#fff" stroke="var(--navy)" strokeWidth="3" style={{ transition: "cx 1.2s ease, cy 1.2s ease" }} />
      <text x={cx} y={cy - 4} textAnchor="middle" className="num" fontSize="26" fontWeight="700" fill="var(--ink)">
        {label}
      </text>
    </svg>
  );
}
