"use client";

import { useRef, useState } from "react";
import { ago, useNow } from "@/lib/clock";
import { importJson, refreshOne, removeOne, uploadFile, useDatasets } from "@/lib/data-client";
import { datasetName } from "@/lib/datasets/catalog";
import type { DatasetMeta } from "@/lib/datasets/types";
import { num } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { Icon, type IconName } from "./icons";

type Method = "file" | "link" | "ready" | "server";
const EVERY = [0, 60, 360, 1440];

export function DataHub({ lang, onAnalyse }: { lang: Locale; onAnalyse: (datasetId: string) => void }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const { items, loaded, catalog, serverFolder } = useDatasets();
  const [method, setMethod] = useState<Method>("file");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [url, setUrl] = useState("");
  const [path, setPath] = useState("");
  const [every, setEvery] = useState(1440);
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const now = useNow();
  const installed = new Set(items.map((d) => d.id));

  const run = async (key: string, job: () => Promise<unknown>, done: string) => {
    setBusy(key);
    setMsg(null);
    try {
      await job();
      setMsg({ ok: true, text: done });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
      setProgress(null);
    }
  };

  const sendFiles = (files: FileList | null) => {
    if (!files?.length) return;
    const list = [...files];
    void run(
      "upload",
      async () => {
        for (const f of list) {
          setProgress(0);
          await uploadFile(f, setProgress);
        }
      },
      A(`تمت إضافة ${num(list.length, lang, 0)} ملف`, `Added ${list.length} file(s)`),
    );
  };

  const everyLabel = (m: number) => (m === 0 ? A("بدون", "Off") : m === 60 ? A("كل ساعة", "Hourly") : m === 360 ? A("كل 6 ساعات", "Every 6h") : A("يومياً", "Daily"));
  const methods: { id: Method; icon: IconName; label: string }[] = [
    { id: "file", icon: "upload", label: A("ملف", "File") },
    { id: "link", icon: "link", label: A("رابط", "Link") },
    { id: "ready", icon: "database", label: A("مصادر جاهزة", "Ready sources") },
    ...(serverFolder ? [{ id: "server" as Method, icon: "server" as IconName, label: A("الخادم", "Server") }] : []),
  ];

  return (
    <div className="space-y-6">
      <section className="card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold">{A("أضف بيانات", "Add data")}</h2>
            <p className="text-xs text-muted">{A("ملفات كبيرة، روابط سحابية، أو مصادر مالية جاهزة تتحدث تلقائياً.", "Large files, cloud links, or ready finance sources that update themselves.")}</p>
          </div>
          <div className="flex gap-1 rounded-xl bg-bg p-1" role="tablist">
            {methods.map((m) => (
              <button
                key={m.id}
                role="tab"
                aria-selected={method === m.id}
                onClick={() => setMethod(m.id)}
                className={`group flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${method === m.id ? "bg-white text-brand shadow-sm" : "text-muted hover:text-ink"}`}
              >
                <Icon name={m.icon} size={15} /> {m.label}
              </button>
            ))}
          </div>
        </div>

        {method === "file" && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              sendFiles(e.dataTransfer.files);
            }}
            className={`group flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-8 text-center transition ${drag ? "border-brand bg-brand-soft" : "border-line-strong"}`}
          >
            <span className="grid h-12 w-12 place-items-center rounded-full bg-brand-soft text-brand">
              <Icon name="upload" size={24} busy={busy === "upload"} />
            </span>
            <div className="text-sm font-semibold">{A("اسحب الملفات هنا", "Drop files here")}</div>
            <div className="text-xs text-muted">CSV · TSV · JSON · NDJSON — {A("حتى ملايين الصفوف", "up to millions of rows")}</div>
            <input ref={fileRef} type="file" multiple accept=".csv,.tsv,.txt,.json,.ndjson,.jsonl" className="hidden" onChange={(e) => sendFiles(e.target.files)} />
            <button className="btn btn-primary" onClick={() => fileRef.current?.click()} disabled={busy !== null}>
              {A("اختر ملفاً", "Choose file")}
            </button>
            {progress !== null && (
              <div className="w-full max-w-sm">
                <div className="h-2 overflow-hidden rounded-full bg-bg">
                  <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
                </div>
                <div className="num mt-1 text-xs text-muted">{progress < 1 ? `${Math.round(progress * 100)}%` : A("جارٍ التحليل…", "Processing…")}</div>
              </div>
            )}
            <p className="text-[11px] text-faint">{A("لملفات Excel: احفظها بصيغة CSV أولاً.", "Excel files: save as CSV first.")}</p>
          </div>
        )}

        {method === "link" && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void run("link", () => importJson({ type: "url", url, refreshEveryMin: every }).then(() => setUrl("")), A("تمت الإضافة", "Added"));
            }}
          >
            <div className="flex flex-wrap gap-2">
              <input dir="ltr" className="input min-w-64 flex-1" placeholder="https://…  ·  s3://bucket/file.csv  ·  gs://…" value={url} onChange={(e) => setUrl(e.target.value)} required />
              <select className="input w-36" value={every} onChange={(e) => setEvery(Number(e.target.value))} aria-label={A("التحديث التلقائي", "Auto-update")}>
                {EVERY.map((m) => (
                  <option key={m} value={m}>
                    {A("تحديث: ", "Update: ")}
                    {everyLabel(m)}
                  </option>
                ))}
              </select>
              <button className="btn btn-primary group" disabled={busy !== null}>
                <Icon name="arrow" size={16} /> {A("أضف", "Add")}
              </button>
            </div>
            <p className="text-xs leading-relaxed text-muted">
              {A(
                "يقبل روابط الويب، وAmazon S3 وGoogle Cloud Storage وAzure Blob (روابط عامة أو موقّعة)، وGoogle Sheets وDrive وDropbox وOneDrive وGitHub.",
                "Accepts web links, Amazon S3, Google Cloud Storage and Azure Blob (public or signed links), Google Sheets, Drive, Dropbox, OneDrive and GitHub.",
              )}
            </p>
          </form>
        )}

        {method === "server" && (
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void run("server", () => importJson({ type: "file", path, refreshEveryMin: every }).then(() => setPath("")), A("تمت الإضافة", "Added"));
            }}
          >
            <input dir="ltr" className="input min-w-64 flex-1" placeholder="exports/2026/revenue.csv" value={path} onChange={(e) => setPath(e.target.value)} required />
            <select className="input w-36" value={every} onChange={(e) => setEvery(Number(e.target.value))}>
              {EVERY.map((m) => (
                <option key={m} value={m}>
                  {everyLabel(m)}
                </option>
              ))}
            </select>
            <button className="btn btn-primary" disabled={busy !== null}>
              {A("أضف", "Add")}
            </button>
          </form>
        )}

        {method === "ready" && (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {catalog.map((c) => {
              const has = installed.has(c.id);
              return (
                <div key={c.id} className="group flex items-start gap-3 rounded-xl border border-line p-3 transition hover:border-brand">
                  <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${c.category === "local" ? "bg-[var(--gold-soft)] text-[var(--gold)]" : "bg-brand-soft text-brand"}`}>
                    <Icon name={c.category === "local" ? "compass" : "markets"} size={16} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold leading-snug">{c.name[lang]}</div>
                    <div className="text-xs text-muted">{c.description[lang]}</div>
                  </div>
                  <button
                    className={`btn btn-sm ${has ? "" : "btn-primary"}`}
                    disabled={has || busy !== null}
                    onClick={() => void run(c.id, () => importJson({ type: "catalog", id: c.id }), A("تمت الإضافة", "Added"))}
                  >
                    {has ? <Icon name="check" size={14} /> : busy === c.id ? <Icon name="refresh" size={14} busy /> : A("أضف", "Add")}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {msg && (
          <p role="status" className={`mt-3 text-sm ${msg.ok ? "text-[var(--good-ink)]" : "text-[var(--critical-ink)]"}`}>
            {msg.text}
          </p>
        )}
      </section>

      <section className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold">
            {A("بياناتك", "Your data")} <span className="num text-muted">({num(items.length, lang, 0)})</span>
          </h2>
          <span className="text-xs text-muted">{A("المصادر المرتبطة تتحدث تلقائياً في الخلفية", "Linked sources update automatically in the background")}</span>
        </div>
        {!loaded ? (
          <div className="h-24 animate-pulse rounded-xl bg-bg" />
        ) : items.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">{A("لا توجد بيانات بعد. أضف ملفاً أو اختر مصدراً جاهزاً.", "No data yet. Add a file or pick a ready source.")}</p>
        ) : (
          <ul className="divide-y divide-line">
            {items.map((d) => (
              <DatasetRow key={d.id} d={d} lang={lang} now={now} busy={busy} onAnalyse={onAnalyse} onRefresh={() => void run(`r-${d.id}`, () => refreshOne(d.id), A("تم التحديث", "Updated"))} onRemove={() => confirm(A(`حذف «${datasetName(d, lang)}»؟`, `Delete "${datasetName(d, lang)}"?`)) && void run(`d-${d.id}`, () => removeOne(d.id), A("تم الحذف", "Deleted"))} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

const SRC: Record<DatasetMeta["source"]["kind"], { icon: IconName; ar: string; en: string }> = {
  upload: { icon: "upload", ar: "ملف", en: "File" },
  url: { icon: "link", ar: "رابط", en: "Link" },
  file: { icon: "server", ar: "الخادم", en: "Server" },
  fred: { icon: "markets", ar: "FRED", en: "FRED" },
  worldbank: { icon: "compass", ar: "البنك الدولي", en: "World Bank" },
  etl: { icon: "database", ar: "قواعد بيانات (ETL)", en: "Databases (ETL)" },
};

function DatasetRow({ d, lang, now, busy, onAnalyse, onRefresh, onRemove }: { d: DatasetMeta; lang: Locale; now: number; busy: string | null; onAnalyse: (id: string) => void; onRefresh: () => void; onRemove: () => void }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const s = SRC[d.source.kind] ?? SRC.file;
  const canRefresh = d.source.kind !== "upload";
  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-bg text-muted">
        <Icon name={s.icon} size={17} />
      </span>
      <div className="min-w-48 flex-1">
        <div className="text-sm font-semibold">{datasetName(d, lang)}</div>
        <div className="text-xs text-muted">
          {s[lang]} · {num(d.rowCount, lang, 0)} {A("صف", "rows")} · {num(d.seriesCount, lang, 0)} {A("سلسلة", "series")}
          {d.firstDate && ` · ${d.firstDate.slice(0, 4)}–${d.lastDate?.slice(0, 4)}`}
          {d.truncated && ` · ${A("مقتطع", "truncated")}`}
        </div>
        <div className="text-[11px] text-faint">
          {A("آخر تحديث", "Updated")} {ago(d.refreshedAt, now, lang)}
          {d.refreshEveryMin ? ` · ${A("تلقائي", "auto")} ${d.refreshEveryMin >= 1440 ? A("يومياً", "daily") : d.refreshEveryMin >= 360 ? A("كل 6 ساعات", "every 6h") : A("كل ساعة", "hourly")}` : ""}
          {d.error && <span className="text-[var(--critical-ink)]"> · {A("فشل آخر تحديث", "last update failed")}: {d.error}</span>}
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        <button className="btn btn-sm btn-primary group" disabled={!d.seriesCount} onClick={() => onAnalyse(d.id)} title={d.seriesCount ? "" : A("لا يوجد عمود تاريخ", "No date column")}>
          <Icon name="spark" size={14} /> {A("حلّل", "Analyse")}
        </button>
        {canRefresh && (
          <button className="btn btn-sm btn-ghost group" onClick={onRefresh} disabled={busy !== null} aria-label={A("تحديث", "Update")} title={A("تحديث", "Update")}>
            <Icon name="refresh" size={15} busy={busy === `r-${d.id}`} />
          </button>
        )}
        <button className="btn btn-sm btn-ghost group text-muted" onClick={onRemove} disabled={busy !== null} aria-label={A("حذف", "Delete")} title={A("حذف", "Delete")}>
          <Icon name="trash" size={15} />
        </button>
      </div>
    </li>
  );
}
