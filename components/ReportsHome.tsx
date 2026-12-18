"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n";
import { deleteReport, loadReports } from "@/lib/reports/store";
import { TEMPLATES } from "@/lib/reports/templates";
import type { Report } from "@/lib/reports/types";
import { Logo } from "./Logo";

const SUGGEST = {
  ar: ["المخاطر المالية المرتبطة بالتغيرات المناخية", "إيرادات قناة السويس والتوترات الجيوسياسية", "الإيرادات الضريبية ومستهدفات 2027/2026", "دعم الكهرباء والطاقة"],
  en: ["Climate-related fiscal risks", "Suez Canal revenues and geopolitical tensions", "Tax revenue targets FY2026/27", "Electricity and energy subsidies"],
};

export function ReportsHome({ lang }: { lang: Locale }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const router = useRouter();
  const [saved, setSaved] = useState<Report[]>([]);
  const [topic, setTopic] = useState("");
  // saved reports live in localStorage: read them after mount (deferred so the first paint matches the server render)
  useEffect(() => {
    const t = setTimeout(() => setSaved(loadReports()), 0);
    return () => clearTimeout(t);
  }, []);

  const go = (tp: string) => router.push(`/${lang}/reports/custom#topic=${encodeURIComponent(tp)}`);

  return (
    <div className="space-y-8">
      <section className="card p-5">
        <h2 className="mb-1 text-[15px] font-semibold">{A("تقرير مخصص حول أي موضوع", "Custom brief on any topic")}</h2>
        <p className="mb-3 text-sm text-muted">{A("يبحث النظام في الوثائق العربية والإنجليزية والمؤشرات المهيكلة ثم يُعد مسودة قابلة للتحرير.", "Searches Arabic and English documents plus structured indicators, then drafts an editable brief.")}</p>
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (topic.trim()) go(topic.trim());
          }}
        >
          <input className="input" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder={A("مثال: أثر تراجع إيرادات قناة السويس على العجز", "e.g. Impact of lower Suez Canal revenue on the deficit")} />
          <button className="btn btn-primary justify-center" disabled={!topic.trim()}>
            {A("اكتب التقرير", "Write report")}
          </button>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          {SUGGEST[lang].map((s) => (
            <button key={s} className="chip hover:border-brand hover:text-brand" onClick={() => go(s)}>
              {s}
            </button>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-[18px] font-bold text-navy">{A("التقارير التحليلية", "Analytical reports")}</h2>
            <p className="text-[13px] text-muted">{A("مستندات جاهزة للعرض على متخذي القرار، مبنية على أحدث البيانات مع ذكر المصادر.", "Decision-ready documents built on the latest data, fully sourced.")}</p>
          </div>
        </div>
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {TEMPLATES.filter((t) => t.kind === "report").map((t, k) => (
            <Link key={t.id} href={`/${lang}/reports/${t.id}`} className="doc-card group">
              <div className="flex items-center justify-between bg-navy px-5 py-3 text-white">
                <span className="flex items-center gap-2 text-[12px] font-semibold">
                  <Logo size={22} /> {A("وزارة المالية", "Ministry of Finance")}
                </span>
                <span className="num text-[11px] text-gold-bright">{String(k + 1).padStart(2, "0")}</span>
              </div>
              <div className="h-[3px] bg-gold" aria-hidden />
              <div className="flex flex-1 flex-col gap-2 p-5">
                <span className="text-[11px] font-bold text-gold-ink">{A("تقرير تحليلي", "Analytical report")}</span>
                <h3 className="text-[16px] font-bold leading-relaxed text-navy">{t.title[lang]}</h3>
                <p className="text-[13px] leading-relaxed text-muted">{t.desc[lang]}</p>
                <div className="mt-auto flex items-center justify-between pt-3 text-[13px]">
                  <span className="text-faint">{A("PDF · Word · Markdown", "PDF · Word · Markdown")}</span>
                  <span className="font-semibold text-brand transition group-hover:translate-x-[-2px]">{A("فتح التقرير ←", "Open report →")}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-[15px] font-bold text-navy">{A("لوحات تفاعلية مرتبطة", "Related interactive dashboards")}</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {TEMPLATES.filter((t) => t.kind === "dashboard").map((t) => (
            <Link key={t.id} href={`/${lang}/${t.href}`} className="card group flex min-w-0 items-center gap-4 p-4 transition hover:border-brand">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-lg text-brand transition group-hover:bg-navy group-hover:text-gold-bright">{t.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold group-hover:text-brand">{t.title[lang]}</span>
                <span className="block truncate text-[12.5px] text-muted">{t.desc[lang]}</span>
              </span>
              <span className="text-brand">{lang === "ar" ? "←" : "→"}</span>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-[15px] font-bold text-navy">{A("تقاريري المحفوظة", "My saved reports")}</h2>
        {saved.length === 0 ? (
          <div className="card p-6 text-sm text-muted">{A("لا توجد تقارير محفوظة بعد. تُحفظ التقارير تلقائياً في هذا المتصفح.", "No saved reports yet. Reports autosave in this browser.")}</div>
        ) : (
          <div className="card divide-y divide-line">
            {saved.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <Link href={`/${r.lang}/reports/${r.template}#${r.id}`} className="font-medium hover:text-brand">
                    {r.title}
                  </Link>
                  <div className="text-xs text-muted">
                    {r.lang === "ar" ? "عربي" : "English"} · {r.sections.length} {A("أقسام", "sections")} · {new Date(r.updatedAt).toLocaleString(lang === "ar" ? "ar-EG" : "en-GB")}
                  </div>
                </div>
                <Link href={`/${r.lang}/reports/${r.template}#${r.id}`} className="btn btn-sm">
                  {A("فتح", "Open")}
                </Link>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    deleteReport(r.id);
                    setSaved(loadReports());
                  }}
                >
                  {A("حذف", "Delete")}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
