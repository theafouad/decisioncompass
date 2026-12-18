"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Chart } from "./charts";
import { Logo } from "./Logo";
import { sourceById } from "@/lib/data/sources";
import { num } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { buildReport, buildSection, hasBuilder, TEMPLATES } from "@/lib/reports/templates";
import { download, reportToMarkdown, reportToWordHtml } from "@/lib/reports/export";
import { getReport, saveReport } from "@/lib/reports/store";
import { blocksToText, isTextBlock, textToBlocks, type Block, type Report, type Section } from "@/lib/reports/types";

type Action = "rephrase" | "shorten" | "expand" | "custom";

const UI = {
  ar: {
    building: "جارٍ إعداد التقرير من قاعدة المعرفة…",
    saved: "محفوظ تلقائياً",
    exportMd: "Markdown",
    exportWord: "Word",
    print: "طباعة / PDF",
    regenAll: "إعادة توليد التقرير",
    otherLang: "نسخة إنجليزية",
    contents: "المحتويات",
    addSection: "إضافة قسم",
    rephrase: "إعادة صياغة",
    shorten: "اختصار",
    expand: "توسيع بالأدلة",
    regen: "إعادة توليد",
    edit: "تحرير",
    done: "حفظ التعديل",
    cancel: "إلغاء",
    note: "ملاحظة",
    addNote: "أضف ملاحظة للمراجع…",
    undo: "تراجع",
    up: "أعلى",
    down: "أسفل",
    remove: "حذف القسم",
    instruct: "تعليمات مخصصة",
    instructPh: "مثال: اجعلها موجهة لمعالي الوزير في 3 نقاط",
    apply: "تطبيق",
    working: "جارٍ التنفيذ…",
    modeAi: "ذكاء اصطناعي",
    modeLocal: "تحرير محلي",
    modeManual: "تعديل يدوي",
    modeTemplate: "قالب تحليلي",
    newTitle: "عنوان القسم الجديد",
    newBody: "نص القسم…",
    confirmRegenAll: "سيُعاد توليد كل الأقسام وستُفقد التعديلات اليدوية (تبقى الملاحظات). متابعة؟",
    paraRephrase: "صياغة الفقرة",
    paraShorten: "اختصار الفقرة",
    notFound: "التقرير غير موجود في هذا المتصفح.",
    back: "العودة للتقارير",
    needsAi: "تتطلب هذه العملية مفتاح ذكاء اصطناعي.",
  },
  en: {
    building: "Drafting the report from the knowledge base…",
    saved: "Autosaved",
    exportMd: "Markdown",
    exportWord: "Word",
    print: "Print / PDF",
    regenAll: "Regenerate report",
    otherLang: "Arabic version",
    contents: "Contents",
    addSection: "Add section",
    rephrase: "Rephrase",
    shorten: "Shorten",
    expand: "Expand with evidence",
    regen: "Regenerate",
    edit: "Edit",
    done: "Save edit",
    cancel: "Cancel",
    note: "Note",
    addNote: "Add a reviewer note…",
    undo: "Undo",
    up: "Up",
    down: "Down",
    remove: "Delete section",
    instruct: "Custom instruction",
    instructPh: "e.g. make it a 3-point brief for the Minister",
    apply: "Apply",
    working: "Working…",
    modeAi: "AI",
    modeLocal: "Local edit",
    modeManual: "Manual edit",
    modeTemplate: "Analytical template",
    newTitle: "New section title",
    newBody: "Section text…",
    confirmRegenAll: "All sections will be regenerated and manual edits lost (notes are kept). Continue?",
    paraRephrase: "Rephrase paragraph",
    paraShorten: "Shorten paragraph",
    notFound: "Report not found in this browser.",
    back: "Back to reports",
    needsAi: "This action needs an AI key.",
  },
};

/** Replace the text blocks of a section with new ones, keeping tables/charts in place. */
function mergeText(blocks: Block[], next: Block[]): Block[] {
  const out: Block[] = [];
  let inserted = false;
  for (const b of blocks) {
    if (isTextBlock(b)) {
      if (!inserted) {
        out.push(...next);
        inserted = true;
      }
    } else out.push(b);
  }
  if (!inserted) out.unshift(...next);
  return out;
}

export function Studio({ template, lang }: { template: string; lang: Locale }) {
  const t = UI[lang];
  const [report, setReport] = useState<Report | null>(null);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const variant = useRef<Record<string, number>>({});

  // load or create (deferred out of the effect body; the timeout is cleared if the effect re-runs)
  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);

    function load() {
      const hash = decodeURIComponent(window.location.hash.slice(1));
      const params = new URLSearchParams(hash.includes("=") ? hash : "");
      const id = hash && !hash.includes("=") ? hash : params.get("id");
      if (id) {
        const r = getReport(id);
        if (r) setReport(r);
        else setMissing(true);
        return;
      }
      if (template === "custom") {
        const topic = params.get("topic");
        if (!topic) {
          setMissing(true);
          return;
        }
        setBusy("build");
        fetch("/api/custom-report", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ topic, lang }) })
          .then((r) => r.json())
          .then((j) => {
            saveReport(j.report);
            window.history.replaceState(null, "", `#${j.report.id}`);
            setReport(j.report);
          })
          .finally(() => setBusy(null));
        return;
      }
      if (hasBuilder(template)) {
        const r = buildReport(template, lang);
        saveReport(r);
        window.history.replaceState(null, "", `#${r.id}`);
        setReport(r);
      } else setMissing(true);
    }
  }, [template, lang]);

  const commit = useCallback((r: Report) => {
    setReport(r);
    saveReport(r);
  }, []);

  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 2600);
  };

  const updateSection = (id: string, fn: (s: Section) => Section) => {
    if (!report) return;
    commit({ ...report, sections: report.sections.map((s) => (s.id === id ? fn(s) : s)) });
  };

  const withHistory = (s: Section, blocks: Block[], mode: Section["mode"], extraCites: Section["cites"] = []): Section => ({
    ...s,
    history: [...s.history, s.blocks].slice(-15),
    blocks,
    mode,
    edited: true,
    cites: [...s.cites, ...extraCites.filter((c) => !s.cites.some((x) => x.source === c.source && x.page === c.page))],
  });

  async function runEdit(s: Section, action: Action, opts: { text?: string; blockIndex?: number; instruction?: string } = {}) {
    setBusy(`${s.id}:${action}:${opts.blockIndex ?? "all"}`);
    try {
      const text = opts.text ?? blocksToText(s.blocks.filter(isTextBlock));
      const v = (variant.current[s.id] = (variant.current[s.id] ?? 0) + 1);
      const res = await fetch("/api/edit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, text, lang, title: s.title, instruction: opts.instruction, variant: v }),
      });
      const j = (await res.json()) as { text: string; mode: string; cites?: Section["cites"]; message?: string };
      if (j.mode === "unavailable") {
        flash(j.message ?? t.needsAi);
        return;
      }
      if (j.text.trim() === text.trim()) {
        flash(lang === "ar" ? "لم يتغير النص: هذا الجزء مختصر بالفعل." : "No change: this text is already concise.");
        return;
      }
      const mode = j.mode === "ai" ? "ai" : "local";
      updateSection(s.id, (cur) => {
        if (opts.blockIndex !== undefined) {
          const blocks = cur.blocks.slice();
          const nb = textToBlocks(j.text);
          blocks.splice(opts.blockIndex, 1, ...(nb.length ? nb : [{ type: "p", text: j.text } as Block]));
          return withHistory(cur, blocks, mode, j.cites);
        }
        return withHistory(cur, mergeText(cur.blocks, textToBlocks(j.text)), mode, j.cites);
      });
    } finally {
      setBusy(null);
    }
  }

  async function regenerate(s: Section) {
    if (!report) return;
    setBusy(`${s.id}:regen:all`);
    try {
      const v = (variant.current[s.key] = (variant.current[s.key] ?? 0) + 1);
      let fresh: Section | null = null;
      if (report.template === "custom") {
        const j = await fetch("/api/custom-report", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ topic: report.topic, lang, only: s.key }),
        }).then((r) => r.json());
        fresh = j.section;
      } else fresh = buildSection(report.template, s.key, lang, v);
      if (!fresh) return;
      updateSection(s.id, (cur) => ({ ...withHistory(cur, fresh!.blocks, fresh!.mode ?? "template"), title: fresh!.title, cites: fresh!.cites, edited: false }));
    } finally {
      setBusy(null);
    }
  }

  if (missing)
    return (
      <div className="card mx-auto max-w-xl p-10 text-center">
        <p className="mb-4 text-muted">{t.notFound}</p>
        <Link href={`/${lang}/reports`} className="btn btn-primary">
          {t.back}
        </Link>
      </div>
    );

  if (!report)
    return (
      <div className="report-paper mx-auto flex max-w-[920px] items-center gap-3 p-10 text-muted">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand border-t-transparent" />
        {t.building}
      </div>
    );

  return (
    <ReportView
      report={report}
      lang={lang}
      t={t}
      busy={busy}
      toast={toast}
      commit={commit}
      updateSection={updateSection}
      withHistory={withHistory}
      runEdit={runEdit}
      regenerate={regenerate}
      regenAll={() => {
        if (!confirm(t.confirmRegenAll)) return;
        const v = (variant.current.__all = (variant.current.__all ?? 0) + 1);
        const fresh = buildReport(report.template, lang, v);
        const notesByKey = Object.fromEntries(report.sections.map((s) => [s.key, s.notes]));
        commit({ ...report, sections: fresh.sections.map((s) => ({ ...s, notes: notesByKey[s.key] ?? [] })) });
      }}
    />
  );
}

/* ───────────────────────────── Document view ───────────────────────────── */

type T = (typeof UI)["ar"];
type EditOpts = { text?: string; blockIndex?: number; instruction?: string };

function ReportView(p: {
  report: Report;
  lang: Locale;
  t: T;
  busy: string | null;
  toast: string | null;
  commit: (r: Report) => void;
  updateSection: (id: string, fn: (s: Section) => Section) => void;
  withHistory: (s: Section, blocks: Block[], mode: Section["mode"]) => Section;
  runEdit: (s: Section, a: Action, o?: EditOpts) => void;
  regenerate: (s: Section) => void;
  regenAll: () => void;
}) {
  const { report, lang, t, commit } = p;
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const [editMode, setEditMode] = useState(false);
  const [menu, setMenu] = useState<"export" | "more" | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const otherLang: Locale = lang === "ar" ? "en" : "ar";
  const meta = TEMPLATES.find((x) => x.id === report.template);
  const fmtDate = (iso: string) => new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));

  // global reference list (unique by source) and figure/table numbering
  const refs: { source: string; pages: Set<string> }[] = [];
  for (const s of report.sections)
    for (const c of s.cites) {
      if (!c) continue;
      let r = refs.find((x) => x.source === c.source);
      if (!r) refs.push((r = { source: c.source, pages: new Set() }));
      if (c.page) r.pages.add(String(c.page));
    }
  const refNo = (src: string) => refs.findIndex((r) => r.source === src) + 1;
  const figNo = new Map<string, string>();
  let fig = 0;
  let tab = 0;
  for (const s of report.sections)
    s.blocks.forEach((b, bi) => {
      if (b.type === "chart") figNo.set(`${s.id}:${bi}`, `${A("شكل", "Figure")} ${num(++fig, lang, 0)}`);
      if (b.type === "table") figNo.set(`${s.id}:${bi}`, `${A("جدول", "Table")} ${num(++tab, lang, 0)}`);
    });

  // highlight the section in view inside the table of contents
  useEffect(() => {
    const els = report.sections.map((s) => document.getElementById(`sec-${s.id}`)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setActive(vis[0].target.id.slice(4));
      },
      { rootMargin: "-90px 0px -60% 0px" },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [report.sections]);

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const id = setTimeout(() => document.addEventListener("click", close, { once: true }), 0);
    return () => {
      clearTimeout(id);
      document.removeEventListener("click", close);
    };
  }, [menu]);

  // ASCII file names: some browsers drop non-Latin names and save the file as "download"
  const fileBase = `DecisionCompass-${report.template === "custom" ? "brief" : report.template}-${report.lang}-${report.updatedAt.slice(0, 10)}`;
  const numbers = new Map<string, number>();
  let n = 0;
  for (const s of report.sections) if (s.key !== "summary") numbers.set(s.id, ++n);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="no-print sticky top-16 z-20 -mx-4 border-b border-line bg-bg/90 px-4 py-2.5 backdrop-blur lg:-mx-8 lg:px-8">
        <div className="mx-auto flex max-w-[1200px] items-center gap-3">
          <Link href={`/${lang}/reports`} className="btn btn-ghost btn-sm shrink-0">
            {lang === "ar" ? "→" : "←"} {A("التقارير", "Reports")}
          </Link>
          <span className="hidden min-w-0 flex-1 truncate text-[13px] font-semibold text-muted md:block">{report.title}</span>
          <span className="ms-auto hidden items-center gap-1.5 text-[12px] text-good-ink sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--good)]" aria-hidden /> {t.saved}
          </span>
          <div className="flex rounded-lg bg-white p-0.5 text-[13px] font-semibold ring-1 ring-line" role="tablist" aria-label={A("وضع العرض", "View mode")}>
            {([false, true] as const).map((m) => (
              <button
                key={String(m)}
                role="tab"
                aria-selected={editMode === m}
                onClick={() => setEditMode(m)}
                className={`rounded-md px-3 py-1 transition ${editMode === m ? "bg-navy text-white" : "text-muted hover:text-ink"}`}
              >
                {m ? A("تحرير", "Edit") : A("قراءة", "Read")}
              </button>
            ))}
          </div>
          <div className="relative">
            <button className="btn btn-primary btn-sm" onClick={() => setMenu(menu === "export" ? null : "export")} aria-expanded={menu === "export"}>
              {A("تصدير", "Export")} ▾
            </button>
            {menu === "export" && (
              <div className="menu-pop absolute end-0 top-full z-30 mt-1.5 w-56 rounded-xl border border-line bg-white p-1.5 shadow-xl">
                <MenuItem label={A("PDF / طباعة", "PDF / Print")} hint={A("بتنسيق المستند الرسمي", "Formal document layout")} onClick={() => window.print()} />
                <MenuItem label="Word" hint=".doc" onClick={() => download(`${fileBase}.doc`, reportToWordHtml(report), "application/msword;charset=utf-8")} />
                <MenuItem label="Markdown" hint=".md" onClick={() => download(`${fileBase}.md`, reportToMarkdown(report), "text/markdown;charset=utf-8")} />
              </div>
            )}
          </div>
          <div className="relative">
            <button className="btn btn-sm px-2.5" onClick={() => setMenu(menu === "more" ? null : "more")} aria-label={A("المزيد", "More")} aria-expanded={menu === "more"}>
              ⋯
            </button>
            {menu === "more" && (
              <div className="menu-pop absolute end-0 top-full z-30 mt-1.5 w-60 rounded-xl border border-line bg-white p-1.5 shadow-xl">
                {(hasBuilder(report.template) || report.topic) && (
                  <Link
                    className="block rounded-lg px-3 py-2 text-[13px] font-medium hover:bg-bg"
                    href={`/${otherLang}/reports/${report.template}${report.topic ? `#topic=${encodeURIComponent(report.topic)}` : ""}`}
                  >
                    {t.otherLang}
                  </Link>
                )}
                {hasBuilder(report.template) && <MenuItem label={t.regenAll} onClick={p.regenAll} />}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-[1200px] gap-8 lg:grid-cols-[230px_minmax(0,1fr)] print:block">
        {/* Table of contents */}
        <aside className="no-print hidden lg:sticky lg:top-36 lg:block lg:self-start">
          <div className="mb-3 text-[11px] font-bold tracking-wide text-faint">{t.contents}</div>
          <ol className="space-y-0.5 border-s border-line text-[13px]">
            {report.sections.map((s) => {
              const no = numbers.get(s.id);
              const label = no ? `${num(no, lang, 0)}. ${s.title}` : s.title;
              const on = active === s.id;
              return (
                <li key={s.id}>
                  <a
                    href={`#sec-${s.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      document.getElementById(`sec-${s.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                    className={`-ms-px block border-s-2 py-1.5 ps-4 leading-snug transition ${on ? "border-gold font-semibold text-navy" : "border-transparent text-muted hover:text-ink"}`}
                  >
                    {label}
                  </a>
                </li>
              );
            })}
            {refs.length > 0 && (
              <li>
                <a href="#refs" className="-ms-px block border-s-2 border-transparent py-1.5 ps-4 text-muted hover:text-ink">
                  {A("المراجع", "References")}
                </a>
              </li>
            )}
          </ol>
          <div className="mt-6 rounded-xl border border-line bg-white p-4 text-[12px] leading-relaxed text-muted">
            {editMode
              ? A("وضع التحرير: مرّر على أي فقرة لإعادة صياغتها أو اختصارها، أو استخدم أدوات القسم.", "Edit mode: hover any paragraph to rephrase or shorten it, or use the section tools.")
              : A("وضع القراءة يعرض التقرير كما سيُطبع أو يُصدّر. انتقل إلى «تحرير» للتعديل.", "Read mode shows the report as it will print or export. Switch to “Edit” to make changes.")}
          </div>
        </aside>

        {/* The document */}
        <article className={`report-paper min-w-0 ${editMode ? "is-editing" : ""}`}>
          <header className="report-mast">
            <div className="flex items-center gap-3">
              <Logo size={46} />
              <div className="leading-tight">
                <div className="text-[15px] font-bold">{A("وزارة المالية", "Ministry of Finance")}</div>
                <div className="text-[11.5px] text-white/65">{A("جمهورية مصر العربية", "Arab Republic of Egypt")}</div>
              </div>
            </div>
            <div className="text-end leading-tight">
              <div className="text-[12px] font-semibold text-gold-bright">{A("بوصلة القرار", "Decision Compass")}</div>
              <div className="num text-[11px] text-white/55" dir="ltr">
                REF DC-{report.id.slice(-6).toUpperCase()}
              </div>
            </div>
          </header>

          <div className="px-6 pb-8 pt-9 sm:px-12">
            <div className="mb-3 flex items-center gap-2 text-[12px] font-bold text-gold-ink">
              <span className="h-px w-8 bg-gold" aria-hidden />
              {meta ? A("تقرير تحليلي", "Analytical report") : A("إحاطة مخصصة", "Custom brief")}
            </div>
            <h1
              className="text-[26px] font-bold leading-[1.5] text-navy sm:text-[31px]"
              contentEditable={editMode}
              suppressContentEditableWarning
              onBlur={(e) => commit({ ...report, title: e.currentTarget.textContent ?? report.title })}
            >
              {report.title}
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-muted">{report.subtitle}</p>
            <dl className="mt-7 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line text-[12px] sm:grid-cols-4">
              <Meta k={A("تاريخ الإصدار", "Issued")} v={fmtDate(report.updatedAt)} />
              <Meta k={A("الحالة", "Status")} v={A("مسودة للمراجعة", "Draft for review")} />
              <Meta k={A("الأقسام", "Sections")} v={num(report.sections.length, lang, 0)} />
              <Meta k={A("المراجع", "References")} v={num(refs.length, lang, 0)} />
            </dl>
          </div>

          {report.sections.map((s, k) => (
            <DocSection
              key={s.id}
              s={s}
              index={k}
              no={numbers.get(s.id) ?? 0}
              total={report.sections.length}
              lang={lang}
              t={t}
              busy={p.busy}
              edit={editMode}
              figNo={figNo}
              refNo={refNo}
              onAction={(a, o) => p.runEdit(s, a, o)}
              onRegenerate={() => p.regenerate(s)}
              onManual={(blocks) => p.updateSection(s.id, (cur) => p.withHistory(cur, blocks, "manual"))}
              onTitle={(title) => p.updateSection(s.id, (cur) => ({ ...cur, title }))}
              onUndo={() =>
                p.updateSection(s.id, (cur) => (cur.history.length ? { ...cur, blocks: cur.history[cur.history.length - 1], history: cur.history.slice(0, -1) } : cur))
              }
              onNote={(text) => p.updateSection(s.id, (cur) => ({ ...cur, notes: [...cur.notes, { id: Date.now().toString(36), text, at: new Date().toISOString() }] }))}
              onDeleteNote={(nid) => p.updateSection(s.id, (cur) => ({ ...cur, notes: cur.notes.filter((x) => x.id !== nid) }))}
              onMove={(dir) => {
                const arr = report.sections.slice();
                const j = k + dir;
                if (j < 0 || j >= arr.length) return;
                [arr[k], arr[j]] = [arr[j], arr[k]];
                commit({ ...report, sections: arr });
              }}
              onDelete={() => commit({ ...report, sections: report.sections.filter((x) => x.id !== s.id) })}
            />
          ))}

          {editMode && (
            <div className="no-print border-t border-line px-6 py-6 sm:px-12">
              <AddSection
                t={t}
                onAdd={(title, body) =>
                  commit({
                    ...report,
                    sections: [...report.sections, { id: `m-${Date.now().toString(36)}`, key: "manual", title, blocks: textToBlocks(body), cites: [], notes: [], history: [], mode: "manual" }],
                  })
                }
              />
            </div>
          )}

          {refs.length > 0 && (
            <section id="refs" className="scroll-mt-36 border-t border-line px-6 py-8 sm:px-12">
              <h2 className="mb-4 text-[17px] font-bold text-navy">{A("المراجع", "References")}</h2>
              <ol className="space-y-2 text-[13px] leading-relaxed">
                {refs.map((r, i) => {
                  const src = sourceById(r.source);
                  const pages = [...r.pages];
                  return (
                    <li key={r.source} className="flex gap-3">
                      <span className="num w-6 shrink-0 font-semibold text-gold-ink">[{num(i + 1, lang, 0)}]</span>
                      <span>
                        {src?.url ? (
                          <a href={src.url} target="_blank" rel="noreferrer" className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-brand">
                            {src.title[lang]}
                          </a>
                        ) : (
                          <span className="font-medium">{src?.title[lang] ?? r.source}</span>
                        )}
                        {src && <span className="text-muted"> — {src.publisher[lang]}</span>}
                        {pages.length > 0 && (
                          <span className="num text-muted">
                            {" "}
                            · {A("ص", "pp.")} {pages.join("، ")}
                          </span>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}

          <footer className="report-foot">
            <span className="flex items-center gap-2">
              <Logo size={18} /> {A("بوصلة القرار — وزارة المالية", "Decision Compass — Ministry of Finance")}
            </span>
            <span>
              {A(
                "أُعدت هذه المسودة آلياً من وثائق الوزارة وبيانات الأسواق المذكورة في المراجع، وتخضع للمراجعة قبل الاعتماد.",
                "Auto-drafted from the ministry documents and market data listed in the references; subject to review before adoption.",
              )}
            </span>
          </footer>
        </article>
      </div>

      {p.toast && <div className="no-print fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-ink px-4 py-2 text-sm text-white shadow-lg">{p.toast}</div>}
    </div>
  );
}

function Meta({ k, v }: { k: string; v: string }) {
  return (
    <div className="bg-[#fafbfd] px-4 py-3">
      <dt className="text-faint">{k}</dt>
      <dd className="num mt-0.5 font-semibold text-ink">{v}</dd>
    </div>
  );
}

function MenuItem({ label, hint, onClick }: { label: string; hint?: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-start text-[13px] font-medium hover:bg-bg">
      {label}
      {hint && <span className="text-[11px] font-normal text-faint">{hint}</span>}
    </button>
  );
}

function AddSection({ t, onAdd }: { t: T; onAdd: (title: string, body: string) => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  if (!open)
    return (
      <button className="btn btn-sm w-full justify-center border-dashed" onClick={() => setOpen(true)}>
        + {t.addSection}
      </button>
    );
  return (
    <div className="space-y-2">
      <input className="input text-sm" placeholder={t.newTitle} value={title} onChange={(e) => setTitle(e.target.value)} />
      <textarea className="input min-h-24 text-sm" placeholder={t.newBody} value={body} onChange={(e) => setBody(e.target.value)} />
      <div className="flex gap-2">
        <button
          className="btn btn-primary btn-sm"
          disabled={!title.trim()}
          onClick={() => {
            onAdd(title.trim(), body.trim() || "…");
            setTitle("");
            setBody("");
            setOpen(false);
          }}
        >
          {t.addSection}
        </button>
        <button className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
          {t.cancel}
        </button>
      </div>
    </div>
  );
}

function DocSection(props: {
  s: Section;
  index: number;
  no: number;
  total: number;
  lang: Locale;
  t: T;
  busy: string | null;
  edit: boolean;
  figNo: Map<string, string>;
  refNo: (src: string) => number;
  onAction: (a: Action, o?: EditOpts) => void;
  onRegenerate: () => void;
  onManual: (blocks: Block[]) => void;
  onTitle: (t: string) => void;
  onUndo: () => void;
  onNote: (text: string) => void;
  onDeleteNote: (id: string) => void;
  onMove: (dir: -1 | 1) => void;
  onDelete: () => void;
}) {
  const { s, t, lang, busy, edit } = props;
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState("");
  const [instr, setInstr] = useState("");
  const [showInstr, setShowInstr] = useState(false);
  const mine = busy?.startsWith(s.id) ?? false;
  const isBusy = (a: string, bi?: number) => busy === `${s.id}:${a}:${bi ?? "all"}`;
  const hasText = s.blocks.some(isTextBlock);
  const isSummary = s.key === "summary";
  const modeLabel = s.mode === "ai" ? t.modeAi : s.mode === "local" ? t.modeLocal : s.mode === "manual" ? t.modeManual : t.modeTemplate;
  const cites = s.cites.filter((c, i, a) => c && a.findIndex((x) => x && x.source === c.source && x.page === c.page) === i);
  const no = props.no;

  const body = editing ? (
    <div className="no-print space-y-2">
      <textarea className="input min-h-56 text-[15px] leading-loose" value={draft} onChange={(e) => setDraft(e.target.value)} />
      <div className="flex gap-2">
        <button
          className="btn btn-primary btn-sm"
          onClick={() => {
            props.onManual(mergeText(s.blocks, textToBlocks(draft)));
            setEditing(false);
          }}
        >
          {t.done}
        </button>
        <button className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>
          {t.cancel}
        </button>
      </div>
    </div>
  ) : (
    <div className={`doc-body ${mine ? "opacity-60" : ""}`}>
      {s.blocks.map((b, bi) => (
        <DocBlock key={bi} b={b} lang={lang} label={props.figNo.get(`${s.id}:${bi}`)} summary={isSummary}>
          {edit && b.type === "p" && (
            <span className="no-print invisible absolute -top-4 end-0 z-10 flex gap-1 group-hover:visible">
              <button className="btn btn-sm bg-white shadow-sm" disabled={mine} onClick={() => props.onAction("rephrase", { text: b.text, blockIndex: bi })}>
                {isBusy("rephrase", bi) ? "…" : t.paraRephrase}
              </button>
              <button className="btn btn-sm bg-white shadow-sm" disabled={mine} onClick={() => props.onAction("shorten", { text: b.text, blockIndex: bi })}>
                {isBusy("shorten", bi) ? "…" : t.paraShorten}
              </button>
            </span>
          )}
        </DocBlock>
      ))}
    </div>
  );

  return (
    <section id={`sec-${s.id}`} className={`doc-section scroll-mt-36 ${isSummary ? "px-6 pb-8 sm:px-12" : "border-t border-line px-6 py-9 sm:px-12"}`}>
      <div className={isSummary ? "exec-box" : ""}>
        <div className={`flex items-start gap-4 ${isSummary ? "mb-3" : "mb-5"}`}>
          {!isSummary && <span className="sec-num num">{num(no, lang, 0).padStart(2, lang === "ar" ? "٠" : "0")}</span>}
          <h2
            className={`flex-1 font-bold leading-snug text-navy ${isSummary ? "text-[17px]" : "pt-1 text-[21px]"}`}
            contentEditable={edit}
            suppressContentEditableWarning
            onBlur={(e) => props.onTitle(e.currentTarget.textContent ?? s.title)}
          >
            {s.title}
          </h2>
          {edit && <span className={`chip no-print ${s.mode === "ai" ? "border-[#c7d8f6] bg-[#eef4ff] text-[#1b4fa0]" : ""}`}>{modeLabel}</span>}
        </div>

        {edit && (
          <div className="no-print mb-5 flex flex-wrap items-center gap-1 rounded-xl border border-line bg-[#fafbfd] p-1.5">
            {hasText && (
              <>
                <ToolBtn label={t.rephrase} busy={isBusy("rephrase")} disabled={mine} onClick={() => props.onAction("rephrase")} />
                <ToolBtn label={t.shorten} busy={isBusy("shorten")} disabled={mine} onClick={() => props.onAction("shorten")} />
                <ToolBtn label={t.expand} busy={isBusy("expand")} disabled={mine} onClick={() => props.onAction("expand")} />
              </>
            )}
            {s.key !== "manual" && <ToolBtn label={`↻ ${t.regen}`} busy={isBusy("regen")} disabled={mine} onClick={props.onRegenerate} />}
            {hasText && (
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setDraft(blocksToText(s.blocks.filter(isTextBlock)));
                  setEditing(true);
                }}
              >
                ✎ {t.edit}
              </button>
            )}
            <button className="btn btn-ghost btn-sm" onClick={() => setShowInstr((v) => !v)}>
              ✦ {t.instruct}
            </button>
            <span className="flex-1" />
            <button className="btn btn-ghost btn-sm" disabled={!s.history.length} onClick={props.onUndo} title={t.undo} aria-label={t.undo}>
              ↶
            </button>
            <button className="btn btn-ghost btn-sm" disabled={props.index === 0} onClick={() => props.onMove(-1)} title={t.up} aria-label={t.up}>
              ↑
            </button>
            <button className="btn btn-ghost btn-sm" disabled={props.index === props.total - 1} onClick={() => props.onMove(1)} title={t.down} aria-label={t.down}>
              ↓
            </button>
            <button className="btn btn-ghost btn-sm text-[var(--critical-ink)]" onClick={props.onDelete} title={t.remove} aria-label={t.remove}>
              ✕
            </button>
          </div>
        )}

        {edit && showInstr && (
          <div className="no-print mb-4 flex gap-2">
            <input className="input text-sm" placeholder={t.instructPh} value={instr} onChange={(e) => setInstr(e.target.value)} />
            <button
              className="btn btn-primary btn-sm"
              disabled={!instr.trim() || mine}
              onClick={() => {
                props.onAction("custom", { instruction: instr });
                setShowInstr(false);
              }}
            >
              {t.apply}
            </button>
          </div>
        )}

        {body}
      </div>

      {s.notes.length > 0 && (
        <div className="mt-5 space-y-2">
          {s.notes.map((x) => (
            <div key={x.id} className="flex items-start gap-3 rounded-lg border-s-[3px] border-gold bg-gold-soft/60 px-4 py-2.5 text-[13.5px]">
              <span className="shrink-0 font-semibold text-gold-ink">{A("ملاحظة المراجع", "Reviewer note")}</span>
              <span className="flex-1 leading-relaxed">{x.text}</span>
              {edit && (
                <button className="no-print text-xs text-muted hover:text-ink" onClick={() => props.onDeleteNote(x.id)} aria-label={A("حذف الملاحظة", "Delete note")}>
                  ✕
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {edit && (
        <form
          className="no-print mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!note.trim()) return;
            props.onNote(note.trim());
            setNote("");
          }}
        >
          <input className="input text-sm" placeholder={t.addNote} value={note} onChange={(e) => setNote(e.target.value)} />
          <button className="btn btn-sm" disabled={!note.trim()}>
            + {t.note}
          </button>
        </form>
      )}

      {cites.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-x-4 gap-y-1 border-t border-dashed border-line pt-3 text-[11.5px] text-faint">
          <span className="font-semibold text-muted">{A("المصدر", "Source")}</span>
          {cites.map((c) => {
            const src = sourceById(c.source);
            const label = src ? src.title[lang] : c.source;
            return (
              <span key={`${c.source}-${c.page}`} title={label}>
                <span className="num font-semibold text-gold-ink">[{num(props.refNo(c.source), lang, 0)}]</span> {label.length > 54 ? label.slice(0, 52) + "…" : label}
                {c.page ? <span className="num"> · {A("ص", "p.")}{c.page}</span> : null}
              </span>
            );
          })}
        </div>
      )}
    </section>
  );
}

function ToolBtn({ label, busy, disabled, onClick }: { label: string; busy: boolean; disabled: boolean; onClick: () => void }) {
  return (
    <button className="btn btn-ghost btn-sm" disabled={disabled} onClick={onClick}>
      {busy && <span className="h-3 w-3 animate-spin rounded-full border-2 border-brand border-t-transparent" />}
      {label}
    </button>
  );
}

function DocBlock({ b, lang, label, summary, children }: { b: Block; lang: Locale; label?: string; summary?: boolean; children?: React.ReactNode }) {
  switch (b.type) {
    case "p":
      return (
        <div className="group relative">
          {children}
          <p className={summary ? "text-[15.5px]" : ""}>{b.text}</p>
        </div>
      );
    case "bullets":
      return (
        <ul className="doc-list">
          {b.items.map((x, k) => (
            <li key={k}>{x}</li>
          ))}
        </ul>
      );
    case "callout": {
      const tone = { info: "callout-info", good: "callout-good", warning: "callout-warning", critical: "callout-critical" }[b.tone];
      return <div className={`doc-callout ${tone}`}>{b.text}</div>;
    }
    case "table":
      return (
        <figure className="doc-figure">
          <figcaption>
            {label && <span className="text-gold-ink">{label}</span>}
            {b.caption && <span>{label ? " — " : ""}{b.caption}</span>}
          </figcaption>
          <div className="overflow-x-auto">
            <table className="doc-table num">
              <thead>
                <tr>
                  {b.head.map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {b.rows.map((r, k) => (
                  <tr key={k}>
                    {r.map((c, j) => (
                      <td key={j}>{c}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </figure>
      );
    case "chart":
      return (
        <figure className="doc-figure">
          <figcaption>
            {label && <span className="text-gold-ink">{label}</span>}
            <span>
              {label ? " — " : ""}
              {b.chart.title}
            </span>
          </figcaption>
          <Chart spec={b.chart} lang={lang} showTitle={false} />
        </figure>
      );
  }
}
