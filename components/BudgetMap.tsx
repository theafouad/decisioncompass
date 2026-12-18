"use client";

import dynamic from "next/dynamic";
import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { BUDGET, FY, GDP_2627 } from "@/lib/data/budget";
import { ADMIN_LABELS, ECONOMIC_LABELS, REVENUE_SOURCES, SECTOR_CITES, SECTORS, type Admin, type Economic } from "@/lib/data/functional";
import { bn, fyLabel, num, pct, signed } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { Chart } from "./charts";
import { Icon } from "./icons";
import { CiteList } from "./ui";

// WebGL only runs in the browser.
const BudgetCity = dynamic(() => import("./BudgetCity").then((m) => m.BudgetCity), {
  ssr: false,
  loading: () => <div className="grid h-[540px] place-items-center rounded-xl bg-bg text-sm text-muted">…</div>,
});

type Mode = "spending" | "revenue";
const smallQuery = () => window.matchMedia("(max-width: 640px)");
const subscribeSmall = (cb: () => void) => {
  const q = smallQuery();
  q.addEventListener("change", cb);
  return () => q.removeEventListener("change", cb);
};
const Y = 4; // FY2026/27 (draft)

export function BudgetMap({ lang }: { lang: Locale }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const [mode, setMode] = useState<Mode>("spending");
  const [selected, setSelected] = useState<string | null>("health");
  const total = mode === "spending" ? BUDGET.expenditures[Y] : BUDGET.revenues[Y];
  const rows = useMemo(
    () =>
      (mode === "spending" ? SECTORS : REVENUE_SOURCES)
        .map((s) => ({ id: s.id, name: s.name[lang], value: s.totals[Y], prev: s.totals[Y - 1] }))
        .sort((a, b) => b.value - a.value),
    [mode, lang],
  );
  const items = useMemo(
    () => rows.map((r) => ({ id: r.id, value: r.value, label: r.name, valueLabel: bn(r.value, lang, 0), shareLabel: `${num((r.value / total) * 100, lang, 1)}%` })),
    [rows, lang, total],
  );
  const switchMode = (m: Mode) => {
    setMode(m);
    setSelected(m === "spending" ? "health" : "taxes");
  };
  const onSelect = useCallback((id: string) => setSelected(id), []);
  const small = useSyncExternalStore(subscribeSmall, () => smallQuery().matches, () => false);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Fig label={A("إجمالي المصروفات", "Total spending")} value={bn(BUDGET.expenditures[Y], lang, 0)} sub={A(`${pct(BUDGET.ratios.expendituresGDP[Y], lang)} من الناتج`, `${pct(BUDGET.ratios.expendituresGDP[Y], lang)} of GDP`)} />
        <Fig label={A("إجمالي الإيرادات", "Total revenue")} value={bn(BUDGET.revenues[Y], lang, 0)} sub={A(`${pct(BUDGET.ratios.revenuesGDP[Y], lang)} من الناتج`, `${pct(BUDGET.ratios.revenuesGDP[Y], lang)} of GDP`)} />
        <Fig label={A("العجز الكلي", "Overall deficit")} value={bn(BUDGET.overallDeficit[Y], lang, 0)} sub={A(`${pct(BUDGET.ratios.overallDeficitGDP[Y], lang)} من الناتج`, `${pct(BUDGET.ratios.overallDeficitGDP[Y], lang)} of GDP`)} />
        <Fig label={A("كل 100 جنيه إيرادات", "Per EGP 100 of revenue")} value={A(`${num((BUDGET.expenditures[Y] / BUDGET.revenues[Y]) * 100, lang, 0)} جنيه إنفاق`, `EGP ${num((BUDGET.expenditures[Y] / BUDGET.revenues[Y]) * 100, lang, 0)} spent`)} sub={A("مشروع موازنة 2027/2026", "Draft budget FY2026/27")} />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_420px]">
        <section className="card min-w-0 p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div role="tablist" className="flex rounded-xl bg-bg p-1 text-sm font-semibold">
              {(["spending", "revenue"] as const).map((m) => (
                <button key={m} role="tab" aria-selected={mode === m} onClick={() => switchMode(m)} className={`rounded-lg px-4 py-1.5 transition ${mode === m ? "bg-white text-navy shadow-sm" : "text-muted hover:text-ink"}`}>
                  {m === "spending" ? A("المصروفات حسب القطاع", "Spending by sector") : A("الإيرادات حسب المصدر", "Revenue by source")}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted">{A("المساحة = الحصة · اسحب للتدوير · اضغط على أي قطاع", "Area = share · drag to rotate · click any block")}</p>
          </div>
          <BudgetCity items={items} selected={selected} onSelect={onSelect} lang={lang} height={small ? 340 : 540} />
          <ul className="mt-4 grid gap-1.5 sm:grid-cols-2" aria-label={A("القائمة", "List")}>
            {rows.map((r) => {
              const share = (r.value / total) * 100;
              return (
                <li key={r.id}>
                  <button onClick={() => setSelected(r.id)} aria-pressed={selected === r.id} className={`group w-full rounded-lg border px-3 py-2 text-start transition ${selected === r.id ? "border-gold bg-gold-soft" : "border-transparent hover:bg-bg"}`}>
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="truncate font-medium">{r.name}</span>
                      <span className="num shrink-0 text-xs text-muted">
                        {bn(r.value, lang, 0)} · <b className="text-ink">{num(share, lang, 1)}%</b>
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--brand-soft)]">
                      <div className="h-full rounded-full bg-brand" style={{ width: `${Math.max(0.6, share)}%` }} />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <aside className="xl:sticky xl:top-20">{selected && (mode === "spending" ? <SectorPanel id={selected} lang={lang} /> : <RevenuePanel id={selected} lang={lang} />)}</aside>
      </div>
      <CiteList lang={lang} cites={mode === "spending" ? SECTOR_CITES : [BUDGET.cite]} />
    </div>
  );
}

function Fig({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="card p-4">
      <div className="text-[13px] font-medium text-muted">{label}</div>
      <div className="mt-1 text-[22px] font-bold tracking-tight">{value}</div>
      <div className="text-xs text-muted">{sub}</div>
    </div>
  );
}

function Head({ title, value, share, shareOf, gdp, prev, lang }: { title: string; value: number; share: number; shareOf: string; gdp: number; prev: number; lang: Locale }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const ch = ((value - prev) / prev) * 100;
  return (
    <div key={title} className="tab-panel space-y-4">
      <h2 className="text-lg font-bold leading-snug">{title}</h2>
      <div>
        <div className="text-[28px] font-bold leading-none tracking-tight sm:text-[34px]">{bn(value, lang, 0)}</div>
        <div className="mt-1 text-xs text-muted">{A("مشروع موازنة 2027/2026", "Draft budget FY2026/27")}</div>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <Mini label={shareOf} value={`${num(share, lang, 1)}%`} />
        <Mini label={A("من الناتج المحلي", "of GDP")} value={`${num(gdp, lang, 2)}%`} />
        <Mini label={A("عن 2026/2025", "vs FY25/26")} value={`${signed(ch, lang, 1)}%`} tone={ch >= 0 ? "up" : "down"} />
      </div>
    </div>
  );
}

function Mini({ label, value, tone }: { label: string; value: string; tone?: "up" | "down" }) {
  return (
    <div className="rounded-xl bg-bg px-2 py-2.5">
      <div className="num text-base font-bold">
        {tone && <span aria-hidden className="me-0.5 text-[10px] text-muted">{tone === "up" ? "▲" : "▼"}</span>}
        {value}
      </div>
      <div className="text-[11px] leading-tight text-muted">{label}</div>
    </div>
  );
}

function Trend({ totals, lang, title }: { totals: readonly number[]; lang: Locale; title: string }) {
  return (
    <Chart
      lang={lang}
      height={170}
      spec={{
        kind: "bar",
        title,
        unit: lang === "ar" ? "مليار جنيه" : "EGP bn",
        labels: FY.map((f) => fyLabel(f, lang)),
        series: [{ name: title, values: totals.map((v) => v / 1000), slot: 1 }],
      }}
    />
  );
}

function SectorPanel({ id, lang }: { id: string; lang: Locale }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const s = SECTORS.find((x) => x.id === id);
  if (!s) return null;
  const v = s.totals[Y];
  const econ = (Object.keys(ECONOMIC_LABELS) as (keyof Economic)[]).map((k) => ({ k, v: s.economic2627[k] })).sort((a, b) => b.v - a.v);
  const admin = (["adminApparatus", "localAdmin", "serviceAuthorities"] as (keyof Admin)[]).map((k) => ({ k, v: s.admin2627[k] }));
  const ADMIN_COLOR = { adminApparatus: "var(--series-1)", localAdmin: "var(--series-2)", serviceAuthorities: "var(--series-3)" } as const;
  const bodies = s.bodies[lang];

  return (
    <div className="card space-y-5 p-5">
      <Head title={s.name[lang]} value={v} share={(v / BUDGET.expenditures[Y]) * 100} shareOf={A("من إجمالي المصروفات", "of total spending")} gdp={(v / GDP_2627) * 100} prev={s.totals[Y - 1]} lang={lang} />
      <p className="text-sm leading-relaxed text-muted">{s.scope[lang]}</p>

      <Trend totals={s.totals} lang={lang} title={A("تطور المصروفات (مليار جنيه)", "Spending over time (EGP bn)")} />

      <div>
        <h3 className="mb-2 text-sm font-semibold">{A("فيمَ تُنفق؟", "What is it spent on?")}</h3>
        <ul className="space-y-2">
          {econ.map(({ k, v: x }) => (
            <li key={k} className="text-xs">
              <div className="mb-1 flex justify-between gap-2">
                <span className="text-muted">{ECONOMIC_LABELS[k][lang]}</span>
                <span className="num font-semibold">
                  {bn(x, lang, 1)} · {num((x / v) * 100, lang, 0)}%
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-[var(--brand-soft)]">
                <div className="h-full rounded-full bg-brand" style={{ width: `${(x / v) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold">{A("مَن يُنفق؟", "Who spends it?")}</h3>
        <div className="flex h-2 gap-[2px] overflow-hidden rounded-full" role="img" aria-label={admin.map((a) => `${ADMIN_LABELS[a.k][lang]} ${num((a.v / v) * 100, lang, 0)}%`).join("، ")}>
          {admin.filter((a) => a.v > 0).map((a) => (
            <div key={a.k} style={{ width: `${(a.v / v) * 100}%`, background: ADMIN_COLOR[a.k] }} />
          ))}
        </div>
        <ul className="mt-2 space-y-1 text-xs">
          {admin.map((a) => (
            <li key={a.k} className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-muted">
                <span className="h-2 w-2 rounded-[3px]" style={{ background: ADMIN_COLOR[a.k] }} />
                {ADMIN_LABELS[a.k][lang]}
              </span>
              <span className="num font-semibold">
                {bn(a.v, lang, 1)} · {num((a.v / v) * 100, lang, 0)}%
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold">{A("أهم الجهات", "Main bodies")}</h3>
        {bodies.length ? (
          <div className="flex flex-wrap gap-1.5">
            {bodies.map((b) => (
              <span key={b} className="chip">
                {b}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted">{s.bodiesNote?.[lang] ?? A("لا جهات محددة.", "No specific bodies.")}</p>
        )}
      </div>

      <div className="rounded-xl bg-bg p-3 text-xs leading-relaxed text-muted">
        <Icon name="database" size={14} className="me-1 inline" />
        {A(
          "الإيرادات لا تُنشر حسب الوزارة أو القطاع في وثائق الموازنة؛ تُحصَّل مركزياً وتُعرض حسب المصدر — بدّل إلى «الإيرادات حسب المصدر».",
          "Budget documents do not publish revenue by ministry or sector; it is collected centrally and shown by source — switch to “Revenue by source”.",
        )}
      </div>
      <CiteList lang={lang} cites={s.cites} />
    </div>
  );
}

function RevenuePanel({ id, lang }: { id: string; lang: Locale }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const r = REVENUE_SOURCES.find((x) => x.id === id);
  if (!r) return null;
  const v = r.totals[Y];
  const covers = (v / BUDGET.expenditures[Y]) * 100;
  return (
    <div className="card space-y-5 p-5">
      <Head title={r.name[lang]} value={v} share={(v / BUDGET.revenues[Y]) * 100} shareOf={A("من إجمالي الإيرادات", "of total revenue")} gdp={(v / GDP_2627) * 100} prev={r.totals[Y - 1]} lang={lang} />
      <p className="text-sm leading-relaxed text-muted">{r.scope[lang]}</p>
      <div className="rounded-xl bg-gold-soft p-3 text-sm">
        {A(`تغطي ${num(covers, lang, 1)}% من إجمالي المصروفات.`, `Covers ${num(covers, lang, 1)}% of total spending.`)}
      </div>
      <Trend totals={r.totals} lang={lang} title={A("تطور الإيرادات (مليار جنيه)", "Revenue over time (EGP bn)")} />
      <CiteList lang={lang} cites={r.cites} />
    </div>
  );
}
