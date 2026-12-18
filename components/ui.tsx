import type { Cite } from "@/lib/data/budget";
import { sourceById } from "@/lib/data/sources";
import type { Locale } from "@/lib/i18n";

export type Level = "good" | "warning" | "critical";

const STATUS_ICON: Record<Level, string> = { good: "✓", warning: "!", critical: "‼" };
const STATUS_LABEL: Record<Level, { ar: string; en: string }> = {
  good: { ar: "ضمن الحدود", en: "Within range" },
  warning: { ar: "تحذير", en: "Warning" },
  critical: { ar: "حرج", en: "Critical" },
};

export function StatusChip({ level, lang, label }: { level: Level; lang: Locale; label?: string }) {
  return (
    <span className={`chip status-${level}`}>
      <span aria-hidden className="font-bold">
        {STATUS_ICON[level]}
      </span>
      {label ?? STATUS_LABEL[level][lang]}
    </span>
  );
}

export function PageHeader({ title, desc, actions, eyebrow }: { title: string; desc?: string; actions?: React.ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-3xl">
        {eyebrow && <div className="mb-1 text-xs font-semibold tracking-wide text-gold">{eyebrow}</div>}
        <h1 className="text-2xl font-bold leading-snug text-ink lg:text-[28px]">{title}</h1>
        {desc && <p className="mt-2 text-[15px] leading-relaxed text-muted">{desc}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Kpi({
  label,
  value,
  sub,
  level,
  lang,
  children,
}: {
  label: string;
  value: string;
  sub?: React.ReactNode;
  level?: Level;
  lang: Locale;
  children?: React.ReactNode;
}) {
  return (
    <div className="card flex flex-col gap-2 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="text-[13px] font-medium leading-snug text-muted">{label}</div>
        {level && level !== "good" && <StatusChip level={level} lang={lang} />}
      </div>
      <div className="text-[20px] font-bold leading-tight tracking-tight text-ink sm:text-[26px] sm:leading-none">{value}</div>
      {sub && <div className="text-xs leading-relaxed text-muted">{sub}</div>}
      {children}
    </div>
  );
}

export function CiteList({ cites, lang }: { cites: Cite[]; lang: Locale }) {
  const uniq = cites.filter((c, i, a) => c && a.findIndex((x) => x && x.source === c.source && x.page === c.page) === i);
  if (!uniq.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
      <span className="font-semibold">{lang === "ar" ? "المصادر:" : "Sources:"}</span>
      {uniq.map((c) => {
        const s = sourceById(c.source);
        const label = s ? s.title[lang] : c.source;
        const short = label.length > 46 ? label.slice(0, 44) + "…" : label;
        const page = c.page ? ` — ${lang === "ar" ? "ص" : "p."}${c.page}` : "";
        return s?.url ? (
          <a key={`${c.source}-${c.page}`} href={s.url} target="_blank" rel="noreferrer" className="chip hover:border-line hover:text-ink" title={label}>
            {short}
            {page}
          </a>
        ) : (
          <span key={`${c.source}-${c.page}`} className="chip" title={label}>
            {short}
            {page}
          </span>
        );
      })}
    </div>
  );
}

export function Card({ title, children, actions, className = "" }: { title?: string; children: React.ReactNode; actions?: React.ReactNode; className?: string }) {
  return (
    <section className={`card p-5 ${className}`}>
      {(title || actions) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="text-[15px] font-semibold">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}
