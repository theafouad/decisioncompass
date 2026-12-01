"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Chart } from "./charts";
import { CiteList } from "./ui";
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

  // load or create
  useEffect(() => {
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
      <div className="card p-8 text-center">
        <p className="mb-4 text-muted">{t.notFound}</p>
        <Link href={`/${lang}/reports`} className="btn btn-primary">
          {t.back}
        </Link>
      </div>
    );

  if (!report)
    return (
      <div className="card flex items-center gap-3 p-8 text-muted">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand border-t-transparent" />
        {t.building}
      </div>
    );

  const otherLang: Locale = lang === "ar" ? "en" : "ar";
  const meta = TEMPLATES.find((x) => x.id === report.template);

  return (
    <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
      {/* TOC */}
      <aside className="no-print lg:sticky lg:top-20 lg:self-start">
        <div className="card p-4">
          <div className="mb-2 text-xs font-semibold text-muted">{t.contents}</div>
          <ol className="space-y-1 text-sm">
            {report.sections.map((s, k) => (
              <li key={s.id}>
                <a href={`#sec-${s.id}`} onClick={(e) => { e.preventDefault(); document.getElementById(`sec-${s.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }); }} className="flex gap-2 rounded px-1.5 py-1 hover:bg-bg">
                  <span className="num text-faint">{k + 1}.</span>
                  <span className="leading-snug">{s.title}</span>
                </a>
              </li>
            ))}
          </ol>
          <AddSection
            t={t}
            onAdd={(title, body) =>
              commit({
                ...report,
                sections: [
                  ...report.sections,
                  { id: `m-${Date.now().toString(36)}`, key: "manual", title, blocks: textToBlocks(body), cites: [], notes: [], history: [], mode: "manual" },
                ],
              })
            }
          />
        </div>
      </aside>

      <div className="min-w-0 space-y-5">
        {/* Header */}
        <div className="card p-6">
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-muted">
            <span className="chip">{meta ? (lang === "ar" ? "تقرير تحليلي" : "Analytical report") : lang === "ar" ? "تقرير مخصص" : "Custom brief"}</span>
            <span>{new Date(report.updatedAt).toLocaleString(lang === "ar" ? "ar-EG" : "en-GB")}</span>
            <span className="text-good-ink">● {t.saved}</span>
          </div>
          <h1
            className="text-2xl font-bold leading-snug"
            contentEditable
            suppressContentEditableWarning
            onBlur={(e) => commit({ ...report, title: e.currentTarget.textContent ?? report.title })}
          >
            {report.title}
          </h1>
          <p className="mt-2 text-sm text-muted">{report.subtitle}</p>
          <div className="no-print mt-4 flex flex-wrap gap-2">
            <button className="btn btn-sm" onClick={() => download(`${report.title.slice(0, 60)}.md`, reportToMarkdown(report), "text/markdown;charset=utf-8")}>
              ⬇ {t.exportMd}
            </button>
            <button className="btn btn-sm" onClick={() => download(`${report.title.slice(0, 60)}.doc`, reportToWordHtml(report), "application/msword;charset=utf-8")}>
              ⬇ {t.exportWord}
            </button>
            <button className="btn btn-sm" onClick={() => window.print()}>
              🖨 {t.print}
            </button>
            {hasBuilder(report.template) && (
              <button
                className="btn btn-sm"
                onClick={() => {
                  if (!confirm(t.confirmRegenAll)) return;
                  const v = (variant.current.__all = (variant.current.__all ?? 0) + 1);
                  const fresh = buildReport(report.template, lang, v);
                  const notesByKey = Object.fromEntries(report.sections.map((s) => [s.key, s.notes]));
                  commit({ ...report, sections: fresh.sections.map((s) => ({ ...s, notes: notesByKey[s.key] ?? [] })) });
                }}
              >
                ↻ {t.regenAll}
              </button>
            )}
            {(hasBuilder(report.template) || report.topic) && (
              <Link
                className="btn btn-sm"
                href={`/${otherLang}/reports/${report.template}${report.topic ? `#topic=${encodeURIComponent(report.topic)}` : ""}`}
              >
                🌐 {t.otherLang}
              </Link>
            )}
          </div>
        </div>

        {report.sections.map((s, k) => (
          <SectionCard
            key={s.id}
            s={s}
            index={k}
            total={report.sections.length}
            lang={lang}
            t={t}
            busy={busy}
            onAction={(a, o) => runEdit(s, a, o)}
            onRegenerate={() => regenerate(s)}
            onManual={(blocks) => updateSection(s.id, (cur) => withHistory(cur, blocks, "manual"))}
            onTitle={(title) => updateSection(s.id, (cur) => ({ ...cur, title }))}
            onUndo={() =>
              updateSection(s.id, (cur) => (cur.history.length ? { ...cur, blocks: cur.history[cur.history.length - 1], history: cur.history.slice(0, -1) } : cur))
            }
            onNote={(text) => updateSection(s.id, (cur) => ({ ...cur, notes: [...cur.notes, { id: Date.now().toString(36), text, at: new Date().toISOString() }] }))}
            onDeleteNote={(nid) => updateSection(s.id, (cur) => ({ ...cur, notes: cur.notes.filter((n) => n.id !== nid) }))}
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
      </div>

      {toast && <div className="no-print fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-ink px-4 py-2 text-sm text-white shadow-lg">{toast}</div>}
    </div>
  );
}

function AddSection({ t, onAdd }: { t: (typeof UI)["ar"]; onAdd: (title: string, body: string) => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  if (!open)
    return (
      <button className="btn btn-sm mt-3 w-full justify-center" onClick={() => setOpen(true)}>
        + {t.addSection}
      </button>
    );
  return (
    <div className="mt-3 space-y-2">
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

function SectionCard(props: {
  s: Section;
  index: number;
  total: number;
  lang: Locale;
  t: (typeof UI)["ar"];
  busy: string | null;
  onAction: (a: Action, o?: { text?: string; blockIndex?: number; instruction?: string }) => void;
  onRegenerate: () => void;
  onManual: (blocks: Block[]) => void;
  onTitle: (t: string) => void;
  onUndo: () => void;
  onNote: (text: string) => void;
  onDeleteNote: (id: string) => void;
  onMove: (dir: -1 | 1) => void;
  onDelete: () => void;
}) {
  const { s, t, lang, busy } = props;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState("");
  const [instr, setInstr] = useState("");
  const [showInstr, setShowInstr] = useState(false);
  const mine = busy?.startsWith(s.id) ?? false;
  const isBusy = (a: string, bi?: number) => busy === `${s.id}:${a}:${bi ?? "all"}`;
  const hasText = s.blocks.some(isTextBlock);
  const modeLabel = s.mode === "ai" ? t.modeAi : s.mode === "local" ? t.modeLocal : s.mode === "manual" ? t.modeManual : t.modeTemplate;

  return (
    <section id={`sec-${s.id}`} className="card scroll-mt-24 p-6">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <h2
          className="flex-1 text-lg font-bold text-brand"
          contentEditable
          suppressContentEditableWarning
          onBlur={(e) => props.onTitle(e.currentTarget.textContent ?? s.title)}
        >
          <span className="num me-2 text-faint">{props.index + 1}.</span>
          {s.title}
        </h2>
        <span className={`chip ${s.mode === "ai" ? "border-[#c7d8f6] bg-[#eef4ff] text-[#1b4fa0]" : ""}`}>{modeLabel}</span>
      </div>

      {/* toolbar */}
      <div className="no-print mb-4 flex flex-wrap gap-1.5">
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
            className="btn btn-sm"
            onClick={() => {
              setDraft(blocksToText(s.blocks.filter(isTextBlock)));
              setEditing(true);
            }}
          >
            ✎ {t.edit}
          </button>
        )}
        <button className="btn btn-sm" onClick={() => setShowInstr((v) => !v)}>
          ✦ {t.instruct}
        </button>
        <span className="flex-1" />
        <button className="btn btn-ghost btn-sm" disabled={!s.history.length} onClick={props.onUndo} title={t.undo}>
          ↶ {t.undo}
        </button>
        <button className="btn btn-ghost btn-sm" disabled={props.index === 0} onClick={() => props.onMove(-1)} title={t.up}>
          ↑
        </button>
        <button className="btn btn-ghost btn-sm" disabled={props.index === props.total - 1} onClick={() => props.onMove(1)} title={t.down}>
          ↓
        </button>
        <button className="btn btn-ghost btn-sm text-[var(--critical-ink)]" onClick={props.onDelete} title={t.remove}>
          ✕
        </button>
      </div>

      {showInstr && (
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

      {editing ? (
        <div className="space-y-2">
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
        <div className={`prose-report space-y-3 text-[15px] ${mine ? "opacity-60" : ""}`}>
          {s.blocks.map((b, bi) => (
            <BlockView key={bi} b={b} lang={lang}>
              {b.type === "p" && (
                <span className="no-print invisible absolute -top-3 end-0 flex gap-1 group-hover:visible">
                  <button className="btn btn-sm bg-white shadow-sm" disabled={mine} onClick={() => props.onAction("rephrase", { text: b.text, blockIndex: bi })}>
                    {isBusy("rephrase", bi) ? "…" : t.paraRephrase}
                  </button>
                  <button className="btn btn-sm bg-white shadow-sm" disabled={mine} onClick={() => props.onAction("shorten", { text: b.text, blockIndex: bi })}>
                    {isBusy("shorten", bi) ? "…" : t.paraShorten}
                  </button>
                </span>
              )}
            </BlockView>
          ))}
        </div>
      )}

      {/* notes */}
      {s.notes.length > 0 && (
        <div className="mt-4 space-y-2">
          {s.notes.map((n) => (
            <div key={n.id} className="flex items-start gap-2 rounded-lg border border-[#f1df9f] bg-[#fffaea] px-3 py-2 text-sm">
              <span aria-hidden>📝</span>
              <span className="flex-1 leading-relaxed">{n.text}</span>
              <button className="no-print text-xs text-muted hover:text-ink" onClick={() => props.onDeleteNote(n.id)}>
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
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

      <div className="mt-4 border-t border-line pt-3">
        <CiteList cites={s.cites} lang={lang} />
      </div>
    </section>
  );
}

function ToolBtn({ label, busy, disabled, onClick }: { label: string; busy: boolean; disabled: boolean; onClick: () => void }) {
  return (
    <button className="btn btn-sm" disabled={disabled} onClick={onClick}>
      {busy && <span className="h-3 w-3 animate-spin rounded-full border-2 border-brand border-t-transparent" />}
      {label}
    </button>
  );
}

function BlockView({ b, lang, children }: { b: Block; lang: Locale; children?: React.ReactNode }) {
  switch (b.type) {
    case "p":
      return (
        <div className="group relative">
          {children}
          <p>{b.text}</p>
        </div>
      );
    case "bullets":
      return (
        <ul className="list-disc space-y-1 ps-6 marker:text-gold">
          {b.items.map((x, k) => (
            <li key={k}>{x}</li>
          ))}
        </ul>
      );
    case "callout": {
      const tone = { info: "border-[#cfe0e4] bg-brand-soft/60", good: "status-good", warning: "status-warning", critical: "status-critical" }[b.tone];
      return <div className={`rounded-lg border px-4 py-3 text-sm leading-relaxed ${tone}`}>{b.text}</div>;
    }
    case "table":
      return (
        <div className="overflow-x-auto">
          {b.caption && <div className="mb-2 text-sm font-semibold text-muted">{b.caption}</div>}
          <table className="data num">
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
                    <td key={j} className={j === 0 ? "font-medium" : ""}>
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "chart":
      return (
        <div className="rounded-xl border border-line p-4">
          <Chart spec={b.chart} lang={lang} />
        </div>
      );
  }
}
