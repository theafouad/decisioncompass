"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { getDict, type Locale } from "@/lib/i18n";
import { LiveTicker } from "./LiveTicker";
import { NotificationBell, Toasts } from "./Notifications";
import { Icon, type IconName } from "./icons";

export function Shell({ lang, children }: { lang: Locale; children: React.ReactNode }) {
  const d = getDict(lang);
  const pathname = usePathname() ?? `/${lang}`;
  const rest = pathname.replace(/^\/(ar|en)/, "");
  const other: Locale = lang === "ar" ? "en" : "ar";
  const [ai, setAi] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((j) => setAi(Boolean(j.ai)))
      .catch(() => setAi(false));
  }, []);

  const nav: { key: IconName; href: string; label: string }[] = [
    { key: "overview", href: "", label: d.nav.overview },
    { key: "reports", href: "/reports", label: d.nav.reports },
    { key: "interest", href: "/dashboards/interest", label: d.nav.interest },
    { key: "oil", href: "/dashboards/oil", label: d.nav.oil },
    { key: "alerts", href: "/alerts", label: d.nav.alerts },
    { key: "markets", href: "/markets", label: d.nav.markets },
    { key: "library", href: "/library", label: d.nav.library },
    { key: "ask", href: "/ask", label: d.nav.ask },
  ];

  const isActive = (href: string) => (href === "" ? rest === "" || rest === "/" : rest.startsWith(href));

  return (
    <div className="flex min-h-screen">
      <aside
        className={`no-print fixed inset-y-0 start-0 z-30 w-64 shrink-0 border-e border-line bg-[#0b2f38] text-white transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          open ? "translate-x-0" : lang === "ar" ? "translate-x-full" : "-translate-x-full"
        }`}
      >
        <div className="flex h-full flex-col">
          <div className="px-5 pb-5 pt-6">
            <Link href={`/${lang}`} className="flex items-center gap-3" onClick={() => setOpen(false)}>
              <svg viewBox="0 0 40 40" width="36" height="36" aria-hidden>
                <circle cx="20" cy="20" r="18" fill="none" stroke="#d9b45f" strokeWidth="2" />
                <path d="M20 6 L24 20 L20 34 L16 20 Z" fill="#d9b45f" />
                <path d="M20 6 L24 20 L20 20 Z" fill="#fff" />
                <circle cx="20" cy="20" r="2.2" fill="#0b2f38" />
              </svg>
              <div>
                <div className="text-lg font-bold leading-tight">{d.appName}</div>
                <div className="text-[11px] leading-tight text-white/60">{d.tagline}</div>
              </div>
            </Link>
          </div>
          <nav className="flex-1 space-y-0.5 px-3">
            {nav.map((n) => (
              <Link
                key={n.key}
                href={`/${lang}${n.href}`}
                onClick={() => setOpen(false)}
                className={`group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
                  isActive(n.href) ? "bg-white/12 font-semibold text-white" : "text-white/75 hover:bg-white/6 hover:text-white"
                }`}
              >
                <Icon name={n.key} size={18} />
                <span>{n.label}</span>
              </Link>
            ))}
          </nav>
          <div className="space-y-3 px-5 pb-6 text-[11px] leading-relaxed text-white/55">
            <div className="flex items-center gap-2">
              <span className={`inline-block h-2 w-2 rounded-full ${ai ? "bg-emerald-400" : "bg-amber-400"}`} aria-hidden />
              <span>
                {ai === null
                  ? d.loading
                  : ai
                    ? lang === "ar"
                      ? "الذكاء الاصطناعي: مفعّل"
                      : "AI: enabled"
                    : lang === "ar"
                      ? "وضع محلي (بدون مفتاح ذكاء اصطناعي)"
                      : "Local mode (no AI key)"}
              </span>
            </div>
            <p>{d.ministry}</p>
          </div>
        </div>
      </aside>
      {open && <button aria-label="close" className="no-print fixed inset-0 z-20 bg-black/30 lg:hidden" onClick={() => setOpen(false)} />}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-white/85 px-4 py-3 backdrop-blur lg:px-8">
          <button className="btn btn-ghost btn-sm lg:hidden" onClick={() => setOpen(true)} aria-label="menu">
            ☰
          </button>
          <div className="text-sm text-muted">{d.ministry}</div>
          <div className="ms-auto flex items-center gap-2">
            <NotificationBell lang={lang} />
            <Link href={`/${other}${rest}`} className="btn btn-sm" hrefLang={other}>
              {d.switchLang}
            </Link>
          </div>
        </header>
        <LiveTicker lang={lang} />
        <main className="print-page mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 lg:px-8 lg:py-8">{children}</main>
        <footer className="no-print border-t border-line px-8 py-4 text-xs text-faint">{d.disclaimer}</footer>
        <Toasts lang={lang} />
      </div>
    </div>
  );
}
