"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n";
import { deleteReport, loadReports } from "@/lib/reports/store";
import { TEMPLATES } from "@/lib/reports/templates";
import type { Report } from "@/lib/reports/types";

const SUGGEST = {
  ar: ["المخاطر المالية المرتبطة بالتغيرات المناخية", "إيرادات قناة السويس والتوترات الجيوسياسية", "الإيرادات الضريبية ومستهدفات 2027/2026", "دعم الكهرباء والطاقة"],
  en: ["Climate-related fiscal risks", "Suez Canal revenues and geopolitical tensions", "Tax revenue targets FY2026/27", "Electricity and energy subsidies"],
};

export function ReportsHome({ lang }: { lang: Locale }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const router = useRouter();
  const [saved, setSaved] = useState<Report[]>([]);
  const [topic, setTopic] = useState("");
  useEffect(() => setSaved(loadReports()), []);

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
            {A("إعداد التقرير", "Draft brief")}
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
        <h2 className="mb-3 text-[15px] font-semibold">{A("القوالب التحليلية", "Analytical templates")}</h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {TEMPLATES.map((t) => (
            <Link
              key={t.id}
              href={`/${lang}/${t.kind === "dashboard" ? t.href : `reports/${t.id}`}`}
              className="card group flex flex-col gap-3 p-5 transition hover:border-brand hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-soft text-lg text-brand">{t.icon}</span>
                <span className="chip">{t.kind === "dashboard" ? A("لوحة مؤشرات تفاعلية", "Interactive dashboard") : A("تقرير قابل للتحرير", "Editable report")}</span>
              </div>
              <div className="font-semibold leading-relaxed group-hover:text-brand">{t.title[lang]}</div>
              <div className="text-sm leading-relaxed text-muted">{t.desc[lang]}</div>
              <div className="mt-auto pt-1 text-sm font-medium text-brand">{t.kind === "dashboard" ? A("فتح اللوحة ←", "Open dashboard →") : A("إنشاء التقرير ←", "Create report →")}</div>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-[15px] font-semibold">{A("تقاريري المحفوظة", "My saved reports")}</h2>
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
