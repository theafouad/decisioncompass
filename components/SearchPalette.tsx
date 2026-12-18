"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { getDict, type Locale } from "@/lib/i18n";
import { TEMPLATES } from "@/lib/reports/templates";
import { Icon, type IconName } from "./icons";

type Hit = { id: string; group: string; label: string; hint: string; href: string; icon: IconName; kw: string };

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[\u064B-\u0652]/g, "");

/** CoinMarketCap-style quick search over pages and report templates. */
export function SearchPalette({ lang, onClose }: { lang: Locale; onClose: () => void }) {
  const d = getDict(lang);
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const router = useRouter();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const all = useMemo<Hit[]>(() => {
    const P = A("الصفحات", "Pages");
    const R = A("التقارير", "Reports");
    const pages: Hit[] = [
      { id: "home", group: P, label: d.nav.overview, hint: A("الملخص اللحظي والتنبيهات", "Live summary and alerts"), href: "", icon: "overview", kw: "home dashboard رئيسية" },
      { id: "budget", group: P, label: d.nav.budget, hint: A("الإنفاق حسب القطاع ثلاثي الأبعاد", "3D spending by sector"), href: "/budget-map", icon: "chart", kw: "budget map sectors موازنة قطاعات صحة تعليم" },
      { id: "data", group: P, label: d.nav.data, hint: A("ربط قواعد البيانات وخطوط ETL", "Database connections and ETL pipelines"), href: "/data", icon: "database", kw: "etl database sql postgres mysql oracle قواعد بيانات ربط تكامل" },
      { id: "markets", group: P, label: d.nav.markets, hint: A("النفط والفائدة والعملات", "Oil, rates, FX"), href: "/markets", icon: "markets", kw: "markets brent oil dollar fx اسواق برنت دولار صرف" },
      { id: "interest", group: P, label: d.nav.interest, hint: A("سيناريوهات خدمة الدين", "Debt-service scenarios"), href: "/dashboards/interest", icon: "interest", kw: "interest debt rates فائدة دين" },
      { id: "oil", group: P, label: d.nav.oil, hint: A("سيناريوهات برنت والتحوط", "Brent and hedging scenarios"), href: "/dashboards/oil", icon: "oil", kw: "oil brent hedge نفط تحوط" },
      { id: "alerts", group: P, label: d.nav.alerts, hint: A("الإنذار المبكر", "Early warning"), href: "/alerts", icon: "alerts", kw: "alerts warning تنبيهات انذار" },
      { id: "reports", group: P, label: d.nav.reports, hint: A("كل القوالب والتقارير المحفوظة", "All templates and saved reports"), href: "/reports", icon: "reports", kw: "reports تقارير" },
      { id: "library", group: P, label: d.nav.library, hint: A("وثائق الموازنة", "Budget documents"), href: "/library", icon: "library", kw: "library documents مكتبة وثائق" },
      { id: "ask", group: P, label: d.nav.ask, hint: A("سؤال مع المصادر", "Q&A with sources"), href: "/ask", icon: "ask", kw: "ask question سؤال" },
    ];
    const reps: Hit[] = TEMPLATES.map((t) => ({
      id: `t-${t.id}`,
      group: R,
      label: t.title[lang],
      hint: t.desc[lang],
      href: t.kind === "dashboard" ? `/${t.href}` : `/reports/${t.id}`,
      icon: "reports" as IconName,
      kw: `${t.title.ar} ${t.title.en} ${t.desc.ar} ${t.desc.en}`,
    }));
    return [...pages, ...reps];
  }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const hits = useMemo(() => {
    const terms = norm(q.trim()).split(/\s+/).filter(Boolean);
    if (!terms.length) return all;
    return all.filter((h) => {
      const hay = norm(`${h.label} ${h.hint} ${h.kw}`);
      return terms.every((t) => hay.includes(t));
    });
  }, [q, all]);

  useEffect(() => {
    inputRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const go = (h: Hit | undefined) => {
    if (!h) return;
    onClose();
    router.push(`/${lang}${h.href}`);
  };

  let lastGroup = "";
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#071a35]/55 px-4 pt-[10vh] backdrop-blur-sm" onMouseDown={onClose}>
      <div className="menu-pop w-full max-w-[620px] overflow-hidden rounded-2xl bg-white shadow-2xl" onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-label={A("بحث", "Search")}>
        <div className="flex items-center gap-3 border-b border-line px-4">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="var(--muted)" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setIdx((i) => Math.min(i + 1, hits.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setIdx((i) => Math.max(i - 1, 0));
              } else if (e.key === "Enter") go(hits[idx]);
              else if (e.key === "Escape") onClose();
            }}
            placeholder={A("ابحث عن صفحة أو تقرير… مثال: النفط، الدين، الموازنة", "Search pages or reports… e.g. oil, debt, budget")}
            className="h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-faint"
          />
          <kbd className="rounded border border-line px-1.5 text-[11px] text-muted">Esc</kbd>
        </div>
        <div className="max-h-[60vh] overflow-y-auto p-2">
          {hits.length === 0 && <div className="px-4 py-10 text-center text-sm text-muted">{A("لا توجد نتائج", "No results")}</div>}
          {hits.map((h, k) => {
            const head = h.group !== lastGroup ? ((lastGroup = h.group), <div key={`g-${h.group}`} className="px-3 pb-1 pt-3 text-[11px] font-semibold text-faint">{h.group}</div>) : null;
            return (
              <div key={h.id}>
                {head}
                <button
                  onMouseEnter={() => setIdx(k)}
                  onClick={() => go(h)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start transition ${k === idx ? "bg-brand-soft" : ""}`}
                >
                  <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${k === idx ? "bg-navy text-gold-bright" : "bg-bg text-brand"}`}>
                    <Icon name={h.icon} size={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold">{h.label}</span>
                    <span className="block truncate text-[12px] text-muted">{h.hint}</span>
                  </span>
                  {k === idx && <span className="text-[11px] text-faint">↵</span>}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
