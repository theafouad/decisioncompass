"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { getDict, type Locale } from "@/lib/i18n";
import { LiveTicker } from "./LiveTicker";
import { NotificationBell, Toasts } from "./Notifications";
import { Icon, type IconName } from "./icons";

function Logo() {
  return (
    <svg viewBox="0 0 40 40" width="32" height="32" aria-hidden className="shrink-0">
      <circle cx="20" cy="20" r="18" fill="none" stroke="var(--gold-bright)" strokeWidth="2" />
      <path d="M20 6 L24 20 L20 34 L16 20 Z" fill="var(--gold-bright)" />
      <path d="M20 6 L24 20 L20 20 Z" fill="#fff" />
      <circle cx="20" cy="20" r="2.2" fill="var(--navy)" />
    </svg>
  );
}

export function Shell({ lang, children }: { lang: Locale; children: React.ReactNode }) {
  const d = getDict(lang);
  const pathname = usePathname() ?? `/${lang}`;
  const rest = pathname.replace(/^\/(ar|en)/, "");
  const other: Locale = lang === "ar" ? "en" : "ar";
  const [open, setOpen] = useState(false);

  const nav: { key: IconName; href: string; label: string }[] = [
    { key: "overview", href: "", label: d.nav.overview },
    { key: "chart", href: "/budget-map", label: d.nav.budget },
    { key: "markets", href: "/markets", label: d.nav.markets },
    { key: "interest", href: "/dashboards/interest", label: d.nav.interest },
    { key: "oil", href: "/dashboards/oil", label: d.nav.oil },
    { key: "reports", href: "/reports", label: d.nav.reports },
    { key: "library", href: "/library", label: d.nav.library },
    { key: "ask", href: "/ask", label: d.nav.ask },
    { key: "alerts", href: "/alerts", label: d.nav.alerts },
  ];
  const isActive = (href: string) => (href === "" ? rest === "" || rest === "/" : rest.startsWith(href));

  return (
    <div className="flex min-h-screen flex-col">
      <header className="no-print sticky top-0 z-30 bg-navy text-white shadow-[0_1px_0_rgb(255_255_255/0.06)]">
        <div className="flex h-14 items-center gap-4 px-4 lg:px-8">
          <Link href={`/${lang}`} className="flex items-center gap-2.5" onClick={() => setOpen(false)}>
            <Logo />
            <span className="whitespace-nowrap text-[15px] font-bold tracking-tight">{d.appName}</span>
          </Link>
          <nav className="hidden h-full items-stretch xl:flex" aria-label={d.sections}>
            {nav.map((n) => (
              <Link
                key={n.key}
                href={`/${lang}${n.href}`}
                aria-current={isActive(n.href) ? "page" : undefined}
                className={`group relative flex items-center gap-1.5 whitespace-nowrap px-2.5 text-[13px] transition 2xl:px-3 ${
                  isActive(n.href) ? "font-semibold text-white" : "text-white/65 hover:text-white"
                }`}
              >
                <Icon name={n.key} size={15} className="hidden 2xl:block" />
                {n.label}
                {isActive(n.href) && <span className="absolute inset-x-3 bottom-0 h-[3px] rounded-t bg-gold-bright" aria-hidden />}
              </Link>
            ))}
          </nav>
          <div className="ms-auto flex items-center gap-1.5">
            <NotificationBell lang={lang} />
            <Link href={`/${other}${rest}`} className="rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-white/80 transition hover:bg-white/10 hover:text-white" hrefLang={other}>
              {d.switchLang}
            </Link>
            <button className="rounded-lg p-2 text-white/80 hover:bg-white/10 xl:hidden" onClick={() => setOpen((o) => !o)} aria-label="menu" aria-expanded={open}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
          </div>
        </div>
        {open && (
          <nav className="grid grid-cols-2 gap-1 border-t border-white/10 px-4 py-3 sm:grid-cols-4 xl:hidden">
            {nav.map((n) => (
              <Link
                key={n.key}
                href={`/${lang}${n.href}`}
                onClick={() => setOpen(false)}
                className={`group flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm ${isActive(n.href) ? "bg-white/12 font-semibold" : "text-white/75 hover:bg-white/8"}`}
              >
                <Icon name={n.key} size={16} /> {n.label}
              </Link>
            ))}
          </nav>
        )}
      </header>
      <LiveTicker lang={lang} />
      <main className="print-page mx-auto w-full max-w-[1760px] flex-1 px-4 py-6 lg:px-8 lg:py-8">{children}</main>
      <footer className="no-print px-4 pb-6 text-center text-[11px] text-faint lg:px-8">{d.disclaimer}</footer>
      <Toasts lang={lang} />
    </div>
  );
}
