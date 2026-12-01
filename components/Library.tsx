"use client";

import { useEffect, useState } from "react";
import { SOURCES, sourceById } from "@/lib/data/sources";
import type { Locale } from "@/lib/i18n";

type Hit = { id: string; doc: string; page: number; snippet: string; score: number; curated?: boolean; kind: string; userDoc?: { name: string } };
type Stats = Record<string, { file: string; pages: number; kept: number }>;

export function Library({ lang, stats }: { lang: Locale; stats: Stats }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<string>("");
  const [userDocs, setUserDocs] = useState<{ id: string; name: string; chunks: number }[]>([]);
  const [upMsg, setUpMsg] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const refreshUser = () =>
    fetch("/api/ingest")
      .then((r) => r.json())
      .then((j) => setUserDocs(j.docs ?? []))
      .catch(() => {});
  useEffect(() => {
    refreshUser();
  }, []);

  async function runSearch(query = q) {
    if (!query.trim()) return;
    setLoading(true);
    try {
      const j = await fetch(`/api/search?q=${encodeURIComponent(query)}&k=12${filter ? `&docs=${filter}` : ""}`).then((r) => r.json());
      setHits(j.hits ?? []);
    } finally {
      setLoading(false);
    }
  }

  async function upload(f: File) {
    setUploading(true);
    setUpMsg(null);
    const fd = new FormData();
    fd.append("file", f);
    try {
      const j = await fetch("/api/ingest", { method: "POST", body: fd }).then((r) => r.json());
      if (j.ok) setUpMsg(A(`تمت فهرسة «${j.name}»: ${j.chunks} مقطعاً من ${j.pages} صفحة.`, `Indexed “${j.name}”: ${j.chunks} chunks from ${j.pages} pages.`));
      else setUpMsg(j.message ?? j.error);
      refreshUser();
    } finally {
      setUploading(false);
    }
  }

  const docTitle = (h: Hit) => h.userDoc?.name ?? sourceById(h.doc)?.title[lang] ?? h.doc;
  const mof = SOURCES.filter((s) => s.kind === "mof-pdf");
  const ext = SOURCES.filter((s) => s.kind !== "mof-pdf");

  return (
    <div className="space-y-6">
      <section className="card p-5">
        <form
          className="flex flex-col gap-2 md:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            runSearch();
          }}
        >
          <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={A("ابحث بالعربية أو الإنجليزية: مثال «حساسية الفوائد لسعر الصرف» أو “hedging oil”", "Search in Arabic or English: e.g. “interest sensitivity exchange rate” or «التحوط»")} />
          <select className="input md:w-64" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">{A("كل الوثائق", "All documents")}</option>
            {mof.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title[lang].slice(0, 48)}
              </option>
            ))}
          </select>
          <button className="btn btn-primary justify-center" disabled={loading || !q.trim()}>
            {loading ? "…" : A("بحث", "Search")}
          </button>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          {(lang === "ar" ? ["تحوط برنت", "قناة السويس", "الإيرادات الضريبية", "المخاطر المناخية", "الضمانات الحكومية"] : ["hedging brent", "suez canal", "tax revenue", "climate risks", "guarantees"]).map((s) => (
            <button
              key={s}
              className="chip hover:border-brand hover:text-brand"
              onClick={() => {
                setQ(s);
                runSearch(s);
              }}
            >
              {s}
            </button>
          ))}
        </div>

        {hits && (
          <div className="mt-5 space-y-3">
            <div className="text-xs text-muted">{A(`${hits.length} نتيجة`, `${hits.length} results`)}</div>
            {hits.map((h) => (
              <article key={h.id} className="rounded-xl border border-line p-4">
                <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-brand">{docTitle(h)}</span>
                  <span className="chip">
                    {A("ص", "p.")}
                    {h.page}
                  </span>
                  {h.curated && <span className="chip status-good">{A("مقتطف محقق", "Verified excerpt")}</span>}
                  {h.kind === "table" && <span className="chip">{A("جدول", "Table")}</span>}
                  <span className="ms-auto num text-faint">{h.score}</span>
                </div>
                <p className="text-sm leading-loose text-ink/90" dir="auto">
                  {h.snippet}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="card p-5">
          <h2 className="mb-3 text-[15px] font-semibold">{A("وثائق وزارة المالية المفهرسة", "Indexed Ministry of Finance documents")}</h2>
          <div className="divide-y divide-line">
            {mof.map((s) => {
              const st = stats[s.id];
              return (
                <div key={s.id} className="flex items-start gap-3 py-3">
                  <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#fdeaea] text-[10px] font-bold text-[var(--critical-ink)]">PDF</span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium leading-relaxed">{s.title[lang]}</div>
                    <div className="text-xs text-muted">
                      {s.publisher[lang]} · {s.date}
                      {st && ` · ${A(`${st.kept} من ${st.pages} صفحة مقروءة آلياً`, `${st.kept} of ${st.pages} pages machine-readable`)}`}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-3 rounded-lg bg-bg p-3 text-xs leading-relaxed text-muted">
            {A(
              "بعض صفحات البيان المالي بها ترميز خطوط عربية تالف؛ استُبعدت آلياً من الفهرسة وأضيفت مقتطفات محققة يدوياً لفصل المخاطر المالية (ص 88–94). يُوصى بإضافة OCR عربي (tesseract-ara) لاستكمالها.",
              "Some Financial Statement pages have broken Arabic font encoding; they were excluded automatically and hand-verified excerpts were added for the Fiscal Risks chapter (pp. 88–94). Adding Arabic OCR (tesseract-ara) would recover the rest.",
            )}
          </p>
        </section>

        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="mb-1 text-[15px] font-semibold">{A("إضافة تقرير أو دراسة", "Add a report or study")}</h2>
            <p className="mb-3 text-xs leading-relaxed text-muted">{A("PDF أو TXT أو MD أو CSV — عربي أو إنجليزي. يُفهرس فوراً ويصبح متاحاً في البحث والتقارير المخصصة.", "PDF, TXT, MD or CSV — Arabic or English. Indexed immediately and available to search and custom briefs.")}</p>
            <label className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line-strong p-6 text-sm text-muted hover:border-brand hover:text-brand ${uploading ? "opacity-60" : ""}`}>
              <span className="text-2xl">⬆</span>
              {uploading ? A("جارٍ الفهرسة…", "Indexing…") : A("اختر ملفاً", "Choose a file")}
              <input type="file" className="hidden" accept=".pdf,.txt,.md,.csv,.json,.html" disabled={uploading} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
            </label>
            {upMsg && <p className="mt-3 text-xs leading-relaxed">{upMsg}</p>}
            {userDocs.length > 0 && (
              <ul className="mt-4 space-y-1 text-sm">
                {userDocs.map((d) => (
                  <li key={d.id} className="flex justify-between gap-2">
                    <span className="truncate">{d.name}</span>
                    <span className="num text-xs text-muted">{d.chunks}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-5">
            <h2 className="mb-3 text-[15px] font-semibold">{A("مصادر خارجية مستخدمة", "External sources used")}</h2>
            <ul className="space-y-2 text-sm">
              {ext.map((s) => (
                <li key={s.id}>
                  <a href={s.url} target="_blank" rel="noreferrer" className="leading-relaxed hover:text-brand">
                    {s.title[lang]}
                  </a>
                  <div className="text-xs text-muted">
                    {s.publisher[lang]} · {s.date}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
