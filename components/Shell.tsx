"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getDict, type Locale } from "@/lib/i18n";
import { LiveTicker } from "./LiveTicker";
import { NotificationBell, Toasts } from "./Notifications";
import { SearchPalette } from "./SearchPalette";
import { Icon, type IconName } from "./icons";
import { Logo } from "./Logo";

type NavLeaf = { key: IconName; href: string; label: string; desc: string };
type NavItem = { id: string; label: string; href?: string; children?: NavLeaf[] };

export function Shell({ lang, children }: { lang: Locale; children: React.ReactNode }) {
  const d = getDict(lang);
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const pathname = usePathname() ?? `/${lang}`;
  const rest = pathname.replace(/^\/(ar|en)/, "");
  const other: Locale = lang === "ar" ? "en" : "ar";
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const [search, setSearch] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  const leaves = {
    markets: { key: "markets", href: "/markets", label: d.nav.markets, desc: A("النفط والفائدة والعملات لحظياً", "Oil, rates and FX, live") },
    interest: { key: "interest", href: "/dashboards/interest", label: d.nav.interest, desc: A("أثر الفائدة والصرف على خدمة الدين", "Rate & FX impact on debt service") },
    oil: { key: "oil", href: "/dashboards/oil", label: d.nav.oil, desc: A("سيناريوهات سعر برنت والتحوط", "Brent scenarios and hedging") },
    alerts: { key: "alerts", href: "/alerts", label: d.nav.alerts, desc: A("الإنذار المبكر وحدود المخاطر", "Early warnings and thresholds") },
    reports: { key: "reports", href: "/reports", label: d.nav.reports, desc: A("تقارير تحليلية جاهزة للعرض", "Presentation-ready analytical reports") },
    library: { key: "library", href: "/library", label: d.nav.library, desc: A("وثائق الموازنة والبيان المالي", "Budget documents and statements") },
    ask: { key: "ask", href: "/ask", label: d.nav.ask, desc: A("سؤال بلغة طبيعية مع المصادر", "Natural-language Q&A with sources") },
  } satisfies Record<string, NavLeaf>;

  const nav: NavItem[] = [
    { id: "home", label: d.nav.overview, href: "" },
    { id: "indicators", label: A("المؤشرات", "Indicators"), children: [leaves.markets, leaves.interest, leaves.oil, leaves.alerts] },
    { id: "budget", label: d.nav.budget, href: "/budget-map" },
    { id: "data", label: d.nav.data, href: "/data" },
    { id: "reports", label: d.nav.reports, children: [leaves.reports, leaves.library, leaves.ask] },
  ];
  const isActive = (href: string) => (href === "" ? rest === "" || rest === "/" : rest.startsWith(href));
  const groupActive = (n: NavItem) => (n.href !== undefined ? isActive(n.href) : n.children!.some((c) => isActive(c.href)));

  // close dropdowns on outside click / Escape; "/" or Ctrl+K opens search
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setMenu(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(null);
      const typing = (e.target as HTMLElement)?.closest?.("input, textarea, [contenteditable='true']");
      if ((e.key === "/" && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) {
        e.preventDefault();
        setSearch(true);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div className="flex min-h-screen flex-col">
      <LiveTicker lang={lang} />
      <header className="no-print sticky top-0 z-30 border-b border-white/[0.06] bg-navy text-white shadow-[0_6px_20px_-12px_rgb(4_14_30/0.6)]">
        <div className="mx-auto flex h-16 max-w-[1760px] items-center gap-3 px-3 sm:px-4 lg:gap-6 lg:px-8">
          <Link href={`/${lang}`} className="flex min-w-0 items-center gap-2.5 sm:gap-3" onClick={() => setOpen(false)}>
            <Logo size={40} />
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate text-[16px] font-bold tracking-tight sm:text-[18px]">{d.appName}</span>
              <span className="hidden whitespace-nowrap text-[10.5px] font-medium text-gold-bright/90 sm:block">{A("وزارة المالية · منظومة دعم القرار", "Ministry of Finance · Decision support")}</span>
            </span>
          </Link>

          <nav ref={navRef} className="hidden h-full items-stretch lg:flex" aria-label={d.sections}>
            {nav.map((n) => {
              const active = groupActive(n);
              const cls = `relative flex items-center gap-1 whitespace-nowrap px-3.5 text-[14px] font-semibold transition ${active ? "text-white" : "text-white/70 hover:text-white"}`;
              const bar = active && <span className="absolute inset-x-3.5 bottom-0 h-[3px] rounded-t bg-gold-bright" aria-hidden />;
              if (n.href !== undefined)
                return (
                  <Link key={n.id} href={`/${lang}${n.href}`} aria-current={active ? "page" : undefined} className={cls}>
                    {n.label}
                    {bar}
                  </Link>
                );
              const isOpen = menu === n.id;
              return (
                <div key={n.id} className="relative flex" onMouseEnter={() => setMenu(n.id)} onMouseLeave={() => setMenu((m) => (m === n.id ? null : m))}>
                  <button className={cls} aria-expanded={isOpen} aria-haspopup="true" onClick={() => setMenu(isOpen ? null : n.id)}>
                    {n.label}
                    <svg viewBox="0 0 12 12" width="10" height="10" className={`transition ${isOpen ? "rotate-180" : ""}`} aria-hidden>
                      <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    {bar}
                  </button>
                  {isOpen && (
                    <div className="absolute start-0 top-full z-40 pt-1.5">
                      <div className="menu-pop w-[300px] rounded-2xl border border-line bg-white p-2 text-ink shadow-[0_20px_50px_-20px_rgb(11_35_70/0.45)]">
                        {n.children!.map((c) => (
                          <Link
                            key={c.key}
                            href={`/${lang}${c.href}`}
                            onClick={() => setMenu(null)}
                            className={`group flex items-start gap-3 rounded-xl px-3 py-2.5 transition hover:bg-bg ${isActive(c.href) ? "bg-brand-soft/70" : ""}`}
                          >
                            <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand transition group-hover:bg-navy group-hover:text-gold-bright">
                              <Icon name={c.key} size={18} />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-[14px] font-semibold">{c.label}</span>
                              <span className="block text-[12px] leading-snug text-muted">{c.desc}</span>
                            </span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          <div className="ms-auto flex shrink-0 items-center gap-1 sm:gap-2">
            <button
              onClick={() => setSearch(true)}
              className="hidden h-9 w-[220px] items-center gap-2 rounded-lg bg-white/[0.08] px-3 text-[13px] text-white/55 ring-1 ring-white/10 transition hover:bg-white/[0.12] hover:text-white/80 md:flex xl:w-[260px]"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <span className="flex-1 text-start">{A("ابحث", "Search")}</span>
              <kbd className="rounded bg-white/10 px-1.5 text-[11px] font-semibold text-white/60">/</kbd>
            </button>
            <button onClick={() => setSearch(true)} className="rounded-lg p-2 text-white/80 hover:bg-white/10 md:hidden" aria-label={A("بحث", "Search")}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </button>
            <NotificationBell lang={lang} />
            <Link href={`/${other}${rest}`} className="rounded-lg px-2 py-1.5 text-[13px] font-semibold text-white/75 transition hover:bg-white/10 hover:text-white" hrefLang={other}>
              {lang === "ar" ? "EN" : "ع"}
            </Link>
            <button className="rounded-lg p-2 text-white/80 hover:bg-white/10 lg:hidden" onClick={() => setOpen((o) => !o)} aria-label="menu" aria-expanded={open}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
          </div>
        </div>
        {open && (
          <nav className="space-y-3 border-t border-white/10 px-4 py-4 lg:hidden">
            {nav.map((n) =>
              n.href !== undefined ? (
                <Link key={n.id} href={`/${lang}${n.href}`} onClick={() => setOpen(false)} className={`block rounded-lg px-3 py-2 text-[15px] font-semibold ${isActive(n.href) ? "bg-white/12" : "text-white/80"}`}>
                  {n.label}
                </Link>
              ) : (
                <div key={n.id}>
                  <div className="px-3 pb-1 text-[11px] font-semibold text-gold-bright/80">{n.label}</div>
                  <div className="grid grid-cols-2 gap-1">
                    {n.children!.map((c) => (
                      <Link
                        key={c.key}
                        href={`/${lang}${c.href}`}
                        onClick={() => setOpen(false)}
                        className={`flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm ${isActive(c.href) ? "bg-white/12 font-semibold" : "text-white/75 hover:bg-white/8"}`}
                      >
                        <Icon name={c.key} size={16} /> {c.label}
                      </Link>
                    ))}
                  </div>
                </div>
              ),
            )}
          </nav>
        )}
      </header>
      {search && <SearchPalette lang={lang} onClose={() => setSearch(false)} />}
      <main className="print-page mx-auto w-full max-w-[1760px] flex-1 px-4 py-6 lg:px-8 lg:py-8">{children}</main>
      <footer className="no-print border-t border-line bg-white">
        <div className="mx-auto flex max-w-[1760px] flex-col items-center gap-2 px-4 py-5 text-center text-[11px] text-faint sm:flex-row sm:justify-between sm:text-start lg:px-8">
          <span className="flex items-center gap-2 font-semibold text-muted">
            <Logo size={20} /> {d.appName} · {d.ministry}
          </span>
          <span className="max-w-3xl">{d.disclaimer}</span>
        </div>
      </footer>
      <Toasts lang={lang} />
    </div>
  );
}
