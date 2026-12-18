"use client";

/**
 * Executive briefing band for the Minister: greeting, Gregorian and Hijri date (Cairo time), live status,
 * and three points derived only from the live feeds and the alert engine (no figures are written by hand here).
 */
import Link from "next/link";
import { evaluateAlerts, fiscalPressure } from "@/lib/alerts";
import { ago, useNow } from "@/lib/clock";
import type { Level } from "@/lib/data/market";
import { num } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { useLiveMarket } from "@/lib/live-client";
import { useIndicatorRows } from "./IndicatorTable";
import { Icon } from "./icons";

const TZ = "Africa/Cairo";
const DOT: Record<Level, string> = { good: "#5ee08a", warning: "#fbb315", critical: "#ff8a8a" };

export function MinisterBrief({ lang }: { lang: Locale }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const m = useLiveMarket();
  const now = useNow();
  const rows = useIndicatorRows(lang);
  const f = fiscalPressure(m);
  const alert = evaluateAlerts(m).find((a) => a.group !== "fiscal" && a.level !== "good");
  const mover = rows.filter((r) => r.m1 != null).sort((a, b) => Math.abs(b.m1!) - Math.abs(a.m1!))[0];

  const d = now ? new Date(now) : null;
  const hour = d ? Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: TZ }).format(d)) : null;
  const greet = hour === null ? "" : hour < 12 ? A("صباح الخير", "Good morning") : hour < 18 ? A("مساء الخير", "Good afternoon") : A("مساء الخير", "Good evening");
  const greg = d ? new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: TZ }).format(d) : "";
  const hijri = d ? new Intl.DateTimeFormat(`${lang === "ar" ? "ar-EG" : "en"}-u-ca-islamic-umalqura`, { day: "numeric", month: "long", year: "numeric", timeZone: TZ }).format(d) : "";
  const state = { good: A("مستقر", "steady"), warning: A("تحت الضغط", "under pressure"), critical: A("ضغط مرتفع", "high pressure") }[f.level];

  const points: { level: Level; text: React.ReactNode; href: string }[] = [
    {
      level: f.level,
      href: "/alerts",
      text: (
        <>
          {A("ضغط الأسواق على العجز ", "Market pressure on the deficit is ")}
          <b className="num text-white">{A(`${num(f.total / 1000, lang, 0)} مليار جنيه سنوياً`, `EGP ${num(f.total / 1000, lang, 0)}bn a year`)}</b>
          {A(` (${num(f.gdpPct, lang, 2)}% من الناتج) — الوضع `, ` (${num(f.gdpPct, lang, 2)}% of GDP): `)}
          <b style={{ color: DOT[f.level] }}>{state}</b>
          {!f.fxKnown && A("؛ سعر الصرف غير متاح الآن", "; exchange rate unavailable now")}
        </>
      ),
    },
    alert
      ? { level: alert.level, href: alert.href, text: <>{alert.title[lang]}</> }
      : { level: "good", href: "/alerts", text: <>{A("لا توجد إنذارات في المؤشرات المتابَعة", "No warnings on the tracked indicators")}</> },
    mover
      ? {
          level: mover.level,
          href: `/markets#ind-${mover.id}`,
          text: (
            <>
              {A("أكبر تحرك خلال شهر: ", "Largest one-month move: ")}
              <b className="text-white">{mover.name}</b>{" "}
              <span className="num font-bold" style={{ color: mover.m1! >= 0 ? DOT.good : DOT.critical }}>
                {mover.m1! >= 0 ? "▲" : "▼"} {num(Math.abs(mover.m1!), lang, mover.isRate ? 2 : 1)}
                {mover.isRate ? A(" نقطة", " pp") : "%"}
              </span>
            </>
          ),
        }
      : { level: "good", href: "/markets", text: <>{A("جارٍ تحميل بيانات الأسواق…", "Loading market data…")}</> },
  ];

  return (
    <section className="minister-brief relative overflow-hidden rounded-2xl text-white shadow-[0_10px_30px_-12px_rgba(11,35,70,0.55)]">
      <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-l from-gold-bright via-gold to-gold-bright" aria-hidden />
      <div className="grid gap-5 p-5 md:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] lg:gap-8">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-semibold">
            <span className="rounded-full border border-gold/50 bg-gold/15 px-2.5 py-0.5 text-gold-bright">{A("الإحاطة اليومية", "Daily brief")}</span>
            <span className="rounded-full border border-white/15 px-2.5 py-0.5 text-white/70">{A("للاستخدام الداخلي", "For internal use")}</span>
          </div>
          <h1 className="mt-3 text-[24px] font-bold leading-tight md:text-[30px]">
            {greet ? `${greet}${lang === "ar" ? "، " : ", "}` : ""}
            <span className="text-gold-bright">{A("معالي الوزير", "Minister")}</span>
          </h1>
          <p className="mt-1.5 text-[13px] text-white/70" suppressHydrationWarning>
            {greg || "\u00a0"}
            {hijri && <span className="text-white/50"> · {hijri}</span>}
          </p>
          <p className="mt-3 flex items-center gap-2 text-[12px] text-white/60">
            <span className={`live-dot ${m.liveCount ? "" : "off"}`} aria-hidden />
            {m.liveCount ? A(`بيانات حيّة · آخر تحديث ${ago(m.fetchedAt, now, lang)}`, `Live data · updated ${ago(m.fetchedAt, now, lang)}`) : A("جارٍ الاتصال بمصادر البيانات", "Connecting to data sources")}
          </p>
          <div className="no-print mt-4 flex flex-wrap gap-2">
            <Link href={`/${lang}/reports`} className="group inline-flex items-center gap-1.5 rounded-lg bg-gold px-3.5 py-2 text-[13px] font-bold text-navy transition hover:bg-gold-bright">
              <Icon name="reports" size={15} /> {A("التقرير التنفيذي", "Executive report")}
            </Link>
            <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-3.5 py-2 text-[13px] font-semibold text-white/85 transition hover:bg-white/10">
              {A("طباعة الإحاطة", "Print brief")}
            </button>
          </div>
        </div>

        <div className="min-w-0">
          <div className="mb-2 text-[12px] font-semibold text-white/55">{A("أهم ما يجب معرفته الآن", "What matters right now")}</div>
          <ol className="space-y-2">
            {points.map((p, i) => (
              <li key={i}>
                <Link href={`/${lang}${p.href}`} className="group flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-3 text-[13.5px] leading-relaxed text-white/85 transition hover:border-gold/40 hover:bg-white/[0.07]">
                  <span className="num mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[12px] font-bold" style={{ borderColor: DOT[p.level], color: DOT[p.level] }}>
                    {num(i + 1, lang, 0)}
                  </span>
                  <span className="min-w-0 flex-1">{p.text}</span>
                  <span className="mt-0.5 shrink-0 text-white/30 transition group-hover:text-gold-bright rtl:rotate-180">→</span>
                </Link>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-[11px] text-white/40">{A("النقاط مستخرجة آلياً من مصادر البيانات الحيّة ومحرك الإنذار؛ التقديرات تقريبية وموثقة في صفحة التنبيهات.", "Points are generated from the live feeds and the alert engine; estimates are approximate and documented on the alerts page.")}</p>
        </div>
      </div>
    </section>
  );
}
