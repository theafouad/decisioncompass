"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { fiscalPressure, latestPoint } from "@/lib/alerts";
import { levelOf, type Level } from "@/lib/data/market";
import { num, signed } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { useLiveMarket } from "@/lib/live-client";
import { Icon } from "./icons";

type Cat = "all" | "commodities" | "rates" | "fx";
type Row = {
  id: string;
  cat: Exclude<Cat, "all">;
  name: string;
  unit: string;
  value: number | null;
  isRate: boolean;
  m1: number | null; // % (or pp for rates)
  y1: number | null;
  vsRef: number | null; // % (or pp for rates)
  refLabel: string;
  level: Level;
  spark: number[];
  live: boolean;
};
type SortKey = "rank" | "m1" | "y1" | "vsRef";

const CAT: Record<string, Exclude<Cat, "all">> = { brent: "commodities", wheat: "commodities", gas: "commodities", ust10: "rates", fedfunds: "rates", egpusd: "fx" };

/** Ranked market table in the spirit of CoinMarketCap: filter pills, sortable columns, 12-month sparkline. */
export function IndicatorTable({ lang, hrefFor }: { lang: Locale; hrefFor?: (id: string) => string }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const [cat, setCat] = useState<Cat>("all");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "rank", dir: 1 });

  const rows = useIndicatorRows(lang);

  const view = useMemo(() => {
    const r = rows.map((x, i) => ({ ...x, rank: i + 1 })).filter((x) => cat === "all" || x.cat === cat);
    if (sort.key === "rank") return sort.dir === 1 ? r : r.reverse();
    return r.sort((a, b) => ((a[sort.key] ?? -Infinity) - (b[sort.key] ?? -Infinity)) * sort.dir);
  }, [rows, cat, sort]);

  const pills: { id: Cat; label: string }[] = [
    { id: "all", label: A("الكل", "All") },
    { id: "commodities", label: A("الطاقة والسلع", "Energy & commodities") },
    { id: "rates", label: A("أسعار الفائدة", "Interest rates") },
    { id: "fx", label: A("العملات", "Currencies") },
  ];

  const th = { sort, onSort: (k: SortKey) => setSort((s) => (s.key === k ? { key: k, dir: (s.dir * -1) as 1 | -1 } : { key: k, dir: -1 })), label: A("ترتيب", "Sort") };

  return (
    <div>
      <div className="no-scrollbar mb-3 flex items-center gap-2 overflow-x-auto">
        {pills.map((p) => (
          <button
            key={p.id}
            onClick={() => setCat(p.id)}
            className={`shrink-0 rounded-lg px-3.5 py-1.5 text-[13px] font-semibold transition ${cat === p.id ? "bg-brand-soft text-brand" : "text-muted hover:bg-white hover:text-ink"}`}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="card overflow-x-auto p-0">
        <table className="w-full min-w-[820px] border-collapse text-[14px]">
          <thead>
            <tr className="border-b border-line text-start">
              <Th {...th} k="rank" className="w-12 text-center">#</Th>
              <Th {...th} className="text-start">{A("المؤشر", "Indicator")}</Th>
              <Th {...th} className="text-end">{A("آخر قيمة", "Latest")}</Th>
              <Th {...th} k="m1" className="text-end">{A("شهر", "1M")}</Th>
              <Th {...th} k="y1" className="text-end">{A("سنة", "1Y")}</Th>
              <Th {...th} k="vsRef" className="text-end">{A("مقابل الموازنة", "vs budget")}</Th>
              <Th {...th} className="text-center">{A("الحالة", "Status")}</Th>
              <Th {...th} className="text-end">{A("آخر 12 شهراً", "Last 12 months")}</Th>
            </tr>
          </thead>
          <tbody>
            {view.map((r) => {
              const href = hrefFor?.(r.id) ?? `/${lang}/markets#ind-${r.id}`;
              return (
                <tr key={r.id} className="group border-b border-line transition last:border-0 hover:bg-[#f8fafd]">
                  <td className="num px-3 py-3.5 text-center text-[13px] text-faint">{num(r.rank, lang, 0)}</td>
                  <td className="px-3 py-3.5">
                    <Link href={href} className="flex items-center gap-3">
                      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${BADGE[r.cat]}`} aria-hidden>
                        <Icon name={r.cat === "commodities" ? "oil" : r.cat === "rates" ? "interest" : "markets"} size={15} />
                      </span>
                      <span className="min-w-0">
                        <span className="block font-semibold group-hover:text-brand">{r.name}</span>
                        <span className="block text-[11.5px] text-faint">
                          {r.unit}
                          {r.live ? ` · ${A("مباشر", "live")}` : ""}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td className="num px-3 py-3.5 text-end font-semibold">
                    <span key={r.value ?? "na"} className="flash rounded px-1">
                      {r.value == null ? "—" : `${num(r.value, lang, 2)}${r.isRate ? "%" : ""}`}
                    </span>
                  </td>
                  <Delta v={r.m1} rate={r.isRate} lang={lang} />
                  <Delta v={r.y1} rate={r.isRate} lang={lang} />
                  <td className="num px-3 py-3.5 text-end">
                    {r.vsRef == null ? (
                      <span className="text-faint">—</span>
                    ) : (
                      <span title={r.refLabel} className="font-semibold text-ink">
                        {signed(r.vsRef, lang, r.isRate ? 2 : 1)}
                        {r.isRate ? ` ${A("نقطة", "pp")}` : "%"}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3.5 text-center">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${LVL[r.level].cls}`}>
                      <span aria-hidden>{LVL[r.level].mark}</span>
                      {A(LVL[r.level].ar, LVL[r.level].en)}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-end">
                    <div className="inline-block">
                      <MiniSpark values={r.spark} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[11.5px] text-faint">
        {A(
          "التغير الشهري والسنوي محسوب من آخر قراءات شهرية؛ لأسعار الفائدة بالنقاط المئوية. «مقابل الموازنة» = الفرق عن الافتراض المرجعي للموازنة.",
          "1M/1Y changes use the latest monthly readings; for interest rates they are in percentage points. “vs budget” is the gap to the budget's reference assumption.",
        )}
      </p>
    </div>
  );
}

function Th({ k, children, className = "", sort, onSort, label }: { k?: SortKey; children: React.ReactNode; className?: string; sort: { key: SortKey; dir: 1 | -1 }; onSort: (k: SortKey) => void; label: string }) {
  return (
    <th className={`whitespace-nowrap px-3 py-3 text-[12px] font-bold text-ink ${className}`} aria-sort={k && sort.key === k ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
      {k ? (
        <button className="inline-flex items-center gap-1 hover:text-brand" onClick={() => onSort(k)} title={label}>
          {sort.key === k && <span className="text-[9px] text-brand">{sort.dir === 1 ? "▲" : "▼"}</span>}
          {children}
        </button>
      ) : (
        children
      )}
    </th>
  );
}

const BADGE: Record<Exclude<Cat, "all">, string> = {
  commodities: "bg-gold-soft text-gold-ink",
  rates: "bg-brand-soft text-brand",
  fx: "bg-[#e6f5f2] text-[#0b6e61]",
};
export const LVL: Record<Level, { ar: string; en: string; mark: string; cls: string }> = {
  good: { ar: "طبيعي", en: "Normal", mark: "●", cls: "status-good border" },
  warning: { ar: "تحذير", en: "Warning", mark: "!", cls: "status-warning border" },
  critical: { ar: "حرج", en: "Critical", mark: "‼", cls: "status-critical border" },
};

function Delta({ v, rate, lang }: { v: number | null; rate: boolean; lang: Locale }) {
  if (v == null || !Number.isFinite(v)) return <td className="num px-3 py-3.5 text-end text-faint">—</td>;
  const up = v > 0;
  const flat = Math.abs(v) < 0.005;
  return (
    <td className={`num px-3 py-3.5 text-end font-semibold ${flat ? "text-muted" : up ? "text-[#0f8a3c]" : "text-[#d12f2f]"}`}>
      {!flat && <span className="me-0.5 text-[10px]" aria-hidden>{up ? "▲" : "▼"}</span>}
      {num(Math.abs(v), lang, rate ? 2 : 1)}
      {rate ? (lang === "ar" ? " نقطة" : "pp") : "%"}
    </td>
  );
}

function MiniSpark({ values }: { values: number[] }) {
  if (values.length < 2) return <span className="text-faint">—</span>;
  const W = 132;
  const H = 40;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * W, H - 4 - ((v - lo) / span) * (H - 8)]);
  const up = values[values.length - 1] >= values[0];
  const color = up ? "#16a34a" : "#dc2626";
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden style={{ direction: "ltr" }}>
      <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function useIndicatorRows(lang: Locale): Row[] {
  const m = useLiveMarket();
  return useMemo<Row[]>(() => {
    const out: Row[] = [];
    for (const s of m.series) {
      const lp = latestPoint(s);
      const isRate = s.unit.en === "%";
      const pts = s.points;
      // when the latest reading is a fresher daily print, the last monthly point is already "1 month back"
      const fresh = lp.date > pts[pts.length - 1].date ? 0 : 1;
      const back = (k: number) => pts[pts.length - k - fresh]?.value;
      const delta = (a: number | undefined) => (a == null ? null : isRate ? lp.value - a : ((lp.value - a) / a) * 100);
      const ref = s.reference!.value;
      out.push({
        id: s.id,
        cat: CAT[s.id] ?? "commodities",
        name: s.name[lang],
        unit: s.unit[lang],
        value: lp.value,
        isRate,
        m1: delta(back(1)),
        y1: delta(back(12)),
        vsRef: isRate ? lp.value - ref : ((lp.value - ref) / ref) * 100,
        refLabel: s.reference!.label[lang],
        level: levelOf(s, lp.value),
        spark: [...pts.slice(fresh ? -13 : -12).map((p) => p.value), ...(fresh ? [] : [lp.value])],
        live: s.live,
      });
    }
    for (const l of m.local) {
      const v = l.value;
      out.push({
        id: l.id,
        cat: CAT[l.id] ?? "fx",
        name: l.name[lang],
        unit: l.unit[lang],
        value: v,
        isRate: false,
        m1: null,
        y1: null,
        vsRef: v == null ? null : ((v - l.reference.value) / l.reference.value) * 100,
        refLabel: l.reference.label[lang],
        level: v == null ? "good" : v >= l.thresholds.critical ? "critical" : v >= l.thresholds.warning ? "warning" : "good",
        spark: [],
        live: l.live,
      });
    }
    return out;
  }, [m, lang]);

}

/** Three highlight cards above the table: fiscal pressure, biggest monthly movers, largest gaps vs budget. */
export function MarketHighlights({ lang }: { lang: Locale }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const m = useLiveMarket();
  const rows = useIndicatorRows(lang);
  const f = fiscalPressure(m);
  const movers = rows.filter((r) => r.m1 != null && r.cat !== "rates").sort((a, b) => Math.abs(b.m1!) - Math.abs(a.m1!)).slice(0, 3);
  const gaps = rows.filter((r) => r.vsRef != null && !r.isRate).sort((a, b) => Math.abs(b.vsRef!) - Math.abs(a.vsRef!)).slice(0, 3);
  const fmt = (v: number) => `${num(Math.abs(v), lang, 1)}%`;
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <div className="card flex flex-col p-5">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[14px] font-bold">{A("الضغط المقدّر على العجز", "Est. pressure on deficit")}</span>
          <Link href={`/${lang}/alerts`} className="text-[12px] font-semibold text-brand hover:underline">
            {A("التفاصيل", "Details")}
          </Link>
        </div>
        <div key={f.total} className="num flash w-fit rounded text-[30px] font-bold leading-tight">
          {A(`${num(f.total / 1000, lang, 0)} مليار ج`, `EGP ${num(f.total / 1000, lang, 0)}bn`)}
        </div>
        <div className="mt-1 text-[12.5px] text-muted">
          {A(`${num(f.gdpPct, lang, 2)}٪ من الناتج · عجز محتمل ${num(f.deficitGDP, lang, 1)}٪`, `${num(f.gdpPct, lang, 2)}% of GDP · possible deficit ${num(f.deficitGDP, lang, 1)}%`)}
        </div>
        <div className="mt-auto pt-3">
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${LVL[f.level].cls}`}>
            <span aria-hidden>{LVL[f.level].mark}</span> {A(LVL[f.level].ar, LVL[f.level].en)}
          </span>
        </div>
      </div>
      <HiCard title={A("الأكثر تحركاً خلال شهر", "Biggest movers · 1M")}>
        {movers.map((r, i) => (
          <HiRow key={r.id} i={num(i + 1, lang, 0)} name={r.name} value={r.value == null ? "—" : num(r.value, lang, 2)}>
            {Math.abs(r.m1!) < 0.05 ? (
              <span className="text-muted">{fmt(0)}</span>
            ) : (
              <span className={r.m1! > 0 ? "text-[#0f8a3c]" : "text-[#d12f2f]"}>
                {r.m1! > 0 ? "▲" : "▼"} {fmt(r.m1!)}
              </span>
            )}
          </HiRow>
        ))}
      </HiCard>
      <HiCard title={A("الأبعد عن افتراض الموازنة", "Furthest from budget assumption")}>
        {gaps.map((r, i) => (
          <HiRow key={r.id} i={num(i + 1, lang, 0)} name={r.name} value={r.value == null ? "—" : num(r.value, lang, 2)}>
            <span className="text-ink">
              {r.vsRef! >= 0 ? "+" : "−"}
              {fmt(r.vsRef!)}
            </span>
          </HiRow>
        ))}
      </HiCard>
    </div>
  );
}

export function HiCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card p-5">
      <div className="mb-2 text-[14px] font-bold">{title}</div>
      <ol className="space-y-0.5">{children}</ol>
    </div>
  );
}

export function HiRow({ i, name, value, children }: { i: string; name: string; value: string; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 py-1.5 text-[13.5px]">
      <span className="num w-4 text-faint">{i}</span>
      <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
      <span className="num text-muted">{value}</span>
      <span className="num w-16 text-end font-semibold">{children}</span>
    </li>
  );
}
