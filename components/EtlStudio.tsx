"use client";

/**
 * Data platform (ETL): database connections, pipeline builder with step previews and lineage, run history.
 * Everything here talks to /api/etl/*; passwords go to the server once and are never read back.
 */
import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { call } from "@/lib/data-client";
import { ago, useNow } from "@/lib/clock";
import { num } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { DB_KINDS, type DbKind, type ExtractStep, type Pipeline, type PublicConnection, type Row, type Run, type SchemaColumn, type Transform } from "@/lib/etl/types";
import { Icon } from "./icons";

type Status = { canEncrypt: boolean; store: string; adminTokenRequired: boolean; privateNetwork: boolean; sqlite: boolean; maxRows: number };
type StepPreview = { label: string; rows: number; ms: number; columns: string[]; sample: Row[] };
type Preview = { steps: StepPreview[]; rows: number; ms: number; sample: Row[] };
type Tab = "connections" | "pipelines" | "runs";
type Draft = Omit<Pipeline, "id" | "createdAt" | "updatedAt"> & { id?: string };

const json = (body: unknown, method = "POST"): RequestInit => ({ method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const KIND_LABEL = Object.fromEntries(DB_KINDS.map((k) => [k.kind, k.label])) as Record<DbKind, string>;
const KIND_TINT: Record<DbKind, string> = { postgres: "#1f5fbf", mysql: "#0f9d8a", mssql: "#c2410c", oracle: "#a51d1e", sqlite: "#56637a" };
const EVERY = [0, 60, 360, 1440, 10080];

const emptyDraft = (): Draft => ({
  name: "",
  description: "",
  sources: [{ alias: "src1", connectionId: "", query: "SELECT *\nFROM table_name" }],
  transforms: [],
  load: { datasetName: "", refreshEveryMin: 1440 },
});

function useEtl() {
  const [connections, setConnections] = useState<PublicConnection[]>([]);
  const [pipelines, setPipelines] = useState<Pipeline[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [status, setStatus] = useState<Status | null>(null);
  const [loaded, setLoaded] = useState(false);
  const reload = useCallback(async () => {
    const [c, p, r, s] = await Promise.all([
      call<{ connections: PublicConnection[] }>("/api/etl/connections"),
      call<{ pipelines: Pipeline[] }>("/api/etl/pipelines"),
      call<{ runs: Run[] }>("/api/etl/runs"),
      call<Status>("/api/etl/status"),
    ]);
    setConnections(c.connections);
    setPipelines(p.pipelines);
    setRuns(r.runs);
    setStatus(s);
    setLoaded(true);
  }, []);
  useEffect(() => {
    const t = setTimeout(() => void reload().catch(() => setLoaded(true)), 0);
    return () => clearTimeout(t);
  }, [reload]);
  return { connections, pipelines, runs, status, loaded, reload };
}

export function EtlStudio({ lang }: { lang: Locale }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const etl = useEtl();
  const [tab, setTab] = useState<Tab>("connections");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);

  const say = (ok: boolean, text: string) => setMsg({ ok, text });
  const fail = (e: unknown) => say(false, e instanceof Error ? e.message : String(e));

  const okRuns = etl.runs.filter((r) => r.status === "ok").length;
  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "connections", label: A("قواعد البيانات المتصلة", "Connected databases"), count: etl.connections.length },
    { id: "pipelines", label: A("خطوط البيانات", "Pipelines"), count: etl.pipelines.length },
    { id: "runs", label: A("سجل التشغيل", "Run log"), count: etl.runs.length },
  ];

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={A("قواعد بيانات متصلة", "Connected databases")} value={num(etl.connections.length, lang, 0)} sub={A(`${num(etl.connections.filter((c) => c.lastTest?.ok).length, lang, 0)} اجتازت الاختبار`, `${etl.connections.filter((c) => c.lastTest?.ok).length} passed the test`)} icon="database" />
        <Stat label={A("خطوط بيانات", "Pipelines")} value={num(etl.pipelines.length, lang, 0)} sub={A(`${num(etl.pipelines.filter((p) => p.load.refreshEveryMin).length, lang, 0)} مجدولة`, `${etl.pipelines.filter((p) => p.load.refreshEveryMin).length} scheduled`)} icon="refresh" />
        <Stat
          label={A("نجاح التشغيل", "Run success")}
          value={etl.runs.length ? `${num((okRuns / etl.runs.length) * 100, lang, 0)}%` : "—"}
          sub={A(`آخر ${num(etl.runs.length, lang, 0)} تشغيل`, `last ${etl.runs.length} runs`)}
          icon="check"
        />
        <Stat
          label={A("الأمان", "Security")}
          value={A("قراءة فقط", "Read-only")}
          sub={etl.status ? (etl.status.canEncrypt ? A("كلمات المرور مشفّرة AES-256", "Passwords encrypted AES-256") : A("التشفير غير مفعّل: ETL_SECRET", "Encryption off: set ETL_SECRET")) : "…"}
          icon="server"
          warn={etl.status ? !etl.status.canEncrypt : false}
        />
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-xl border border-line bg-white p-1" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-[13px] font-semibold transition ${tab === t.id ? "bg-navy text-white shadow-sm" : "text-muted hover:text-ink"}`}
            >
              {t.label}
              <span className={`num rounded-full px-1.5 text-[11px] ${tab === t.id ? "bg-white/15 text-gold-bright" : "bg-bg text-faint"}`}>{num(t.count, lang, 0)}</span>
            </button>
          ))}
        </div>
        {etl.status && (
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            <span className="chip">{A("التخزين:", "Store:")} {etl.status.store === "supabase" ? "Supabase" : A("ملفات الخادم", "Server files")}</span>
            <span className="chip">{etl.status.privateNetwork ? A("الشبكة الداخلية مسموحة", "Internal network allowed") : A("الشبكة الداخلية مغلقة", "Internal network blocked")}</span>
            <span className="chip num">{A("حد الصفوف", "Row cap")} {num(etl.status.maxRows, lang, 0)}</span>
          </div>
        )}
      </div>

      {msg && (
        <div role="status" className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm ${msg.ok ? "status-good" : "status-critical"}`}>
          <span className="min-w-0 break-words">
            {msg.ok ? "✓ " : "‼ "}
            {msg.text}
          </span>
          <button className="text-xs opacity-70 hover:opacity-100" onClick={() => setMsg(null)} aria-label={A("إغلاق", "Close")}>
            ✕
          </button>
        </div>
      )}

      {tab === "connections" && <Connections lang={lang} etl={etl} say={say} fail={fail} />}
      {tab === "pipelines" && (
        <Pipelines
          lang={lang}
          etl={etl}
          draft={draft}
          setDraft={setDraft}
          say={say}
          fail={fail}
          showRuns={() => setTab("runs")}
          needConnection={() => setTab("connections")}
        />
      )}
      {tab === "runs" && <Runs lang={lang} runs={etl.runs} reload={etl.reload} />}
    </div>
  );
}

function Stat({ label, value, sub, icon, warn }: { label: string; value: string; sub: string; icon: "database" | "refresh" | "check" | "server"; warn?: boolean }) {
  return (
    <div className="card group flex min-w-0 items-center gap-3 p-3 sm:p-4">
      <span className={`hidden h-11 w-11 shrink-0 place-items-center rounded-xl sm:grid ${warn ? "bg-[#fff6e0] text-warning-ink" : "bg-navy text-gold-bright"}`}>
        <Icon name={icon} size={20} />
      </span>
      <div className="min-w-0">
        <div className="text-[12px] text-muted">{label}</div>
        <div className="num text-[20px] font-bold leading-tight">{value}</div>
        <div className={`truncate text-[11px] ${warn ? "text-warning-ink" : "text-faint"}`}>{sub}</div>
      </div>
    </div>
  );
}

type Etl = ReturnType<typeof useEtl>;
type Say = (ok: boolean, text: string) => void;

/* ───────────────────────── Connections ───────────────────────── */

type ConnForm = { id?: string; name: string; kind: DbKind; host: string; port: string; database: string; user: string; password: string; passwordEnv: string; pwMode: "store" | "env"; ssl: "off" | "require" | "verify"; file: string };
const blankConn = (kind: DbKind = "postgres"): ConnForm => ({ name: "", kind, host: "", port: String(DB_KINDS.find((k) => k.kind === kind)?.port ?? ""), database: "", user: "", password: "", passwordEnv: "", pwMode: "store", ssl: "require", file: "" });

function Connections({ lang, etl, say, fail }: { lang: Locale; etl: Etl; say: Say; fail: (e: unknown) => void }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const now = useNow();
  const [form, setForm] = useState<ConnForm | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [schemaOf, setSchemaOf] = useState<PublicConnection | null>(null);

  const save = async () => {
    if (!form) return;
    setBusy("save");
    try {
      const body = {
        name: form.name,
        kind: form.kind,
        host: form.host,
        port: form.port ? Number(form.port) : undefined,
        database: form.database,
        user: form.user,
        ssl: form.ssl,
        file: form.file,
        ...(form.pwMode === "env" ? { passwordEnv: form.passwordEnv } : form.password ? { password: form.password } : {}),
      };
      const r = await call<{ connection: PublicConnection }>(form.id ? `/api/etl/connections/${form.id}` : "/api/etl/connections", json(body, form.id ? "PUT" : "POST"));
      setForm(null);
      await etl.reload();
      const t = await call<{ test: { ok: boolean; message: string; ms: number } }>(`/api/etl/connections/${r.connection.id}/test`, { method: "POST" });
      await etl.reload();
      say(t.test.ok, t.test.ok ? A(`تم حفظ «${r.connection.name}» والاتصال يعمل (${t.test.ms} م.ث).`, `Saved “${r.connection.name}” and it connects (${t.test.ms} ms).`) : A(`تم الحفظ لكن الاتصال فشل: ${t.test.message}`, `Saved, but the connection failed: ${t.test.message}`));
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const test = async (c: PublicConnection) => {
    setBusy(`test-${c.id}`);
    try {
      const t = await call<{ test: { ok: boolean; message: string; ms: number } }>(`/api/etl/connections/${c.id}/test`, { method: "POST" });
      await etl.reload();
      say(t.test.ok, t.test.ok ? A(`«${c.name}» يعمل (${t.test.ms} م.ث).`, `“${c.name}” works (${t.test.ms} ms).`) : `${c.name}: ${t.test.message}`);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const remove = async (c: PublicConnection) => {
    if (!window.confirm(A(`حذف الاتصال «${c.name}»؟`, `Delete the connection “${c.name}”?`))) return;
    try {
      await call(`/api/etl/connections/${c.id}`, { method: "DELETE" });
      await etl.reload();
      say(true, A("تم حذف الاتصال.", "Connection deleted."));
    } catch (e) {
      fail(e);
    }
  };

  const edit = (c: PublicConnection) =>
    setForm({ ...blankConn(c.kind), id: c.id, name: c.name, host: c.host ?? "", port: c.port ? String(c.port) : "", database: c.database ?? "", user: c.user ?? "", ssl: c.ssl ?? "require", file: c.file ?? "", passwordEnv: c.passwordEnv ?? "", pwMode: c.passwordEnv ? "env" : "store" });

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)]">
      <div className="space-y-3">
        {!etl.loaded && <div className="card h-28 animate-pulse" />}
        {etl.loaded && !etl.connections.length && (
          <div className="card flex flex-col items-center gap-2 p-8 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-brand-soft text-brand">
              <Icon name="database" size={24} />
            </span>
            <div className="font-semibold">{A("لا توجد قواعد بيانات متصلة بعد", "No databases connected yet")}</div>
            <p className="max-w-md text-sm text-muted">
              {A("اربط قواعد بيانات الوزارة (PostgreSQL أو MySQL أو SQL Server أو Oracle أو SQLite) بمستخدم صلاحيته قراءة فقط، ثم اجمعها في خط بيانات واحد.", "Connect ministry databases (PostgreSQL, MySQL, SQL Server, Oracle or SQLite) with a read-only user, then combine them in one pipeline.")}
            </p>
          </div>
        )}
        {etl.connections.map((c) => (
          <article key={c.id} className="card flex flex-wrap items-center gap-4 p-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-white" style={{ background: KIND_TINT[c.kind] }}>
              <Icon name="database" size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate text-[15px] font-semibold">{c.name}</h3>
                <span className="chip">{KIND_LABEL[c.kind]}</span>
                {c.lastTest ? (
                  <span className={`chip ${c.lastTest.ok ? "status-good" : "status-critical"}`} title={c.lastTest.message}>
                    {c.lastTest.ok ? "✓" : "‼"} {c.lastTest.ok ? A("متصل", "Connected") : A("فشل الاتصال", "Failed")} · {ago(c.lastTest.at, now, lang)}
                  </span>
                ) : (
                  <span className="chip">{A("لم يُختبر", "Not tested")}</span>
                )}
              </div>
              <div dir="ltr" className="num mt-1 truncate text-start text-[12px] text-muted">
                {c.kind === "sqlite" ? c.file : `${c.user}@${c.host}:${c.port ?? ""}/${c.database ?? ""}`}
                {c.kind !== "sqlite" && ` · ssl ${c.ssl ?? "require"}`}
                {c.passwordEnv && ` · $${c.passwordEnv}`}
              </div>
              {c.lastTest && !c.lastTest.ok && <div className="mt-1 text-[12px] text-critical-ink">{c.lastTest.message}</div>}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button className="btn btn-sm group" onClick={() => void test(c)} disabled={busy !== null}>
                <Icon name="refresh" size={14} busy={busy === `test-${c.id}`} /> {A("اختبار", "Test")}
              </button>
              <button className="btn btn-sm" onClick={() => setSchemaOf(c)}>
                {A("الجداول", "Tables")}
              </button>
              <button className="btn btn-sm btn-ghost" onClick={() => edit(c)}>
                {A("تعديل", "Edit")}
              </button>
              <button className="btn btn-sm btn-ghost group text-critical-ink" onClick={() => void remove(c)} aria-label={A("حذف", "Delete")}>
                <Icon name="trash" size={14} />
              </button>
            </div>
          </article>
        ))}
        {schemaOf && <SchemaBrowser key={schemaOf.id} lang={lang} conn={schemaOf} onClose={() => setSchemaOf(null)} />}
      </div>

      <aside className="card h-fit p-5 lg:sticky lg:top-20">
        {!form ? (
          <div className="space-y-3">
            <h2 className="text-[15px] font-semibold">{A("ربط قاعدة بيانات", "Connect a database")}</h2>
            <div className="grid grid-cols-2 gap-2">
              {DB_KINDS.map((k) => (
                <button key={k.kind} onClick={() => setForm(blankConn(k.kind))} className="group rounded-xl border border-line p-3 text-start transition hover:border-brand hover:bg-brand-soft/50">
                  <span className="mb-1.5 block h-1.5 w-8 rounded-full" style={{ background: KIND_TINT[k.kind] }} />
                  <span className="block text-[13px] font-semibold">{k.label}</span>
                  <span className="block text-[11px] text-muted">{k.note[lang]}</span>
                </button>
              ))}
            </div>
            <ul className="space-y-1.5 border-t border-line pt-3 text-[12px] text-muted">
              <li>• {A("الاستعلامات قراءة فقط (SELECT) ولا تغيّر قاعدة البيانات المصدر.", "Queries are read-only (SELECT) and never change the source database.")}</li>
              <li>• {A("كلمة المرور تُحفظ مشفّرة على الخادم ولا تُعرض مرة أخرى.", "The password is stored encrypted on the server and never shown again.")}</li>
              <li>• {A("يُفضّل مستخدم بصلاحية SELECT فقط.", "A SELECT-only database user is recommended.")}</li>
            </ul>
          </div>
        ) : (
          <ConnectionForm lang={lang} form={form} setForm={setForm} busy={busy === "save"} onSave={() => void save()} status={etl.status} />
        )}
      </aside>
    </div>
  );
}

function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] font-semibold text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-faint">{hint}</span>}
    </label>
  );
}

function ConnectionForm({ lang, form, setForm, busy, onSave, status }: { lang: Locale; form: ConnForm; setForm: (f: ConnForm | null) => void; busy: boolean; onSave: () => void; status: Status | null }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const set = (p: Partial<ConnForm>) => setForm({ ...form, ...p });
  const sqlite = form.kind === "sqlite";
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSave();
      }}
    >
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold">
          {form.id ? A("تعديل الاتصال", "Edit connection") : A("اتصال جديد", "New connection")} · <span style={{ color: KIND_TINT[form.kind] }}>{KIND_LABEL[form.kind]}</span>
        </h2>
        <button type="button" className="text-xs text-muted hover:text-ink" onClick={() => setForm(null)}>
          {A("إلغاء", "Cancel")}
        </button>
      </div>
      <Field label={A("اسم الاتصال", "Connection name")}>
        <input className="input w-full" value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder={A("مثال: قاعدة الإيرادات", "e.g. Revenue database")} required />
      </Field>
      {sqlite ? (
        <Field label={A("مسار الملف داخل IMPORT_DIR", "File path inside IMPORT_DIR")} hint={status && !status.sqlite ? A("IMPORT_DIR غير مضبوط على الخادم.", "IMPORT_DIR is not set on the server.") : undefined}>
          <input dir="ltr" className="input w-full" value={form.file} onChange={(e) => set({ file: e.target.value })} placeholder="budget.db" required />
        </Field>
      ) : (
        <>
          <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
            <Field label={A("الخادم", "Server")}>
              <input dir="ltr" className="input w-full" value={form.host} onChange={(e) => set({ host: e.target.value })} placeholder="db.mof.gov.eg" required />
            </Field>
            <Field label={A("المنفذ", "Port")}>
              <input dir="ltr" inputMode="numeric" className="input num w-full" value={form.port} onChange={(e) => set({ port: e.target.value.replace(/\D/g, "") })} />
            </Field>
          </div>
          <Field label={form.kind === "oracle" ? A("اسم الخدمة", "Service name") : A("قاعدة البيانات", "Database")}>
            <input dir="ltr" className="input w-full" value={form.database} onChange={(e) => set({ database: e.target.value })} placeholder={form.kind === "oracle" ? "ORCLPDB1" : "treasury"} required={form.kind !== "mysql"} />
          </Field>
          <Field label={A("المستخدم (قراءة فقط)", "User (read-only)")}>
            <input dir="ltr" className="input w-full" value={form.user} onChange={(e) => set({ user: e.target.value })} autoComplete="off" required />
          </Field>
          <div>
            <div className="mb-1 flex gap-1 rounded-lg bg-bg p-0.5 text-[12px]">
              {(["store", "env"] as const).map((m) => (
                <button key={m} type="button" onClick={() => set({ pwMode: m })} className={`flex-1 rounded-md px-2 py-1 font-semibold ${form.pwMode === m ? "bg-white text-brand shadow-sm" : "text-muted"}`}>
                  {m === "store" ? A("كلمة مرور مشفّرة", "Encrypted password") : A("متغير بيئة", "Environment variable")}
                </button>
              ))}
            </div>
            {form.pwMode === "store" ? (
              <input
                dir="ltr"
                type="password"
                className="input w-full"
                value={form.password}
                onChange={(e) => set({ password: e.target.value })}
                autoComplete="new-password"
                placeholder={form.id ? A("اتركها فارغة للإبقاء على الحالية", "Leave empty to keep the saved one") : "••••••••"}
                aria-label={A("كلمة المرور", "Password")}
              />
            ) : (
              <input dir="ltr" className="input w-full" value={form.passwordEnv} onChange={(e) => set({ passwordEnv: e.target.value.toUpperCase() })} placeholder="DB_TREASURY_PASSWORD" aria-label={A("اسم متغير البيئة", "Environment variable name")} />
            )}
            {form.pwMode === "store" && status && !status.canEncrypt && (
              <p className="mt-1 text-[11px] text-warning-ink">{A("لحفظ كلمات المرور اضبط ETL_SECRET على الخادم، أو استخدم متغير بيئة.", "To save passwords set ETL_SECRET on the server, or use an environment variable.")}</p>
            )}
          </div>
          <Field label={A("تشفير الاتصال (SSL/TLS)", "Connection encryption (SSL/TLS)")}>
            <select className="input w-full" value={form.ssl} onChange={(e) => set({ ssl: e.target.value as ConnForm["ssl"] })}>
              <option value="require">{A("مطلوب (موصى به)", "Required (recommended)")}</option>
              <option value="verify">{A("مطلوب مع التحقق من الشهادة", "Required, verify certificate")}</option>
              <option value="off">{A("بدون (شبكة داخلية فقط)", "Off (internal network only)")}</option>
            </select>
          </Field>
        </>
      )}
      <button className="btn btn-primary w-full justify-center" disabled={busy}>
        {busy ? A("جارٍ الحفظ والاختبار…", "Saving and testing…") : A("حفظ واختبار الاتصال", "Save and test")}
      </button>
    </form>
  );
}

function SchemaBrowser({ lang, conn, onClose }: { lang: Locale; conn: PublicConnection; onClose: () => void }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const [cols, setCols] = useState<SchemaColumn[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [sql, setSql] = useState("");
  const [result, setResult] = useState<{ columns: string[]; rows: Row[]; ms: number; truncated: boolean } | null>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    let live = true;
    call<{ columns: SchemaColumn[] }>(`/api/etl/connections/${conn.id}/schema`)
      .then((r) => live && setCols(r.columns))
      .catch((e: unknown) => live && setErr(e instanceof Error ? e.message : String(e)));
    return () => {
      live = false;
    };
  }, [conn.id]);

  const tables = useMemo(() => {
    const m = new Map<string, SchemaColumn[]>();
    for (const c of cols ?? []) {
      const k = c.schema && !["public", "dbo"].includes(c.schema) && conn.kind !== "mysql" ? `${c.schema}.${c.table}` : c.table;
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(c);
    }
    return [...m.entries()].filter(([t, cs]) => !q || t.toLowerCase().includes(q.toLowerCase()) || cs.some((c) => c.column.toLowerCase().includes(q.toLowerCase())));
  }, [cols, q, conn.kind]);

  const tryIt = async () => {
    setRunning(true);
    setErr(null);
    try {
      setResult(await call("/api/etl/query", json({ connectionId: conn.id, query: sql })));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setResult(null);
    } finally {
      setRunning(false);
    }
  };

  return (
    <section className="card overflow-hidden">
      <header className="flex items-center justify-between gap-2 border-b border-line bg-[#f6f8fb] px-4 py-3">
        <div className="min-w-0">
          <div className="text-[13px] font-semibold">
            {A("مستكشف الجداول", "Table explorer")} · {conn.name}
          </div>
          <div className="text-[11px] text-muted">{cols ? A(`${num(tables.length, lang, 0)} جدول`, `${tables.length} tables`) : A("جارٍ القراءة…", "Reading…")}</div>
        </div>
        <button className="btn btn-sm btn-ghost" onClick={onClose}>
          {A("إغلاق", "Close")}
        </button>
      </header>
      <div className="grid md:grid-cols-[14rem_minmax(0,1fr)]">
        <div className="max-h-[26rem] overflow-y-auto border-b border-line p-2 md:border-b-0 md:border-e">
          <input className="input mb-2 w-full" value={q} onChange={(e) => setQ(e.target.value)} placeholder={A("ابحث عن جدول أو عمود", "Find a table or column")} />
          {tables.map(([t, cs]) => (
            <div key={t}>
              <button
                onClick={() => {
                  setOpen(open === t ? null : t);
                  setSql(`SELECT ${cs.slice(0, 8).map((c) => c.column).join(", ")}\nFROM ${t}`);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-start text-[12px] ${open === t ? "bg-brand-soft font-semibold text-brand" : "hover:bg-bg"}`}
              >
                <span dir="ltr" className="truncate">
                  {t}
                </span>
                <span className="num text-faint">{cs.length}</span>
              </button>
              {open === t && (
                <ul dir="ltr" className="mb-1 ms-3 border-s border-line ps-2 text-[11px] text-muted">
                  {cs.map((c) => (
                    <li key={c.column} className="flex justify-between gap-2 py-0.5">
                      <span className="truncate">{c.column}</span>
                      <span className="text-faint">{c.type}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
        <div className="min-w-0 space-y-2 p-3">
          <textarea dir="ltr" spellCheck={false} className="input h-28 w-full font-mono text-[12px]" value={sql} onChange={(e) => setSql(e.target.value)} placeholder="SELECT … FROM …" aria-label="SQL" />
          <div className="flex items-center gap-2">
            <button className="btn btn-sm btn-primary" onClick={() => void tryIt()} disabled={running || !sql.trim()}>
              {running ? A("جارٍ التنفيذ…", "Running…") : A("جرّب الاستعلام", "Try query")}
            </button>
            <span className="text-[11px] text-faint">{A("أول 50 صفاً · قراءة فقط", "First 50 rows · read-only")}</span>
          </div>
          {err && <p className="rounded-lg bg-[#fdeaea] px-3 py-2 text-[12px] text-critical-ink">{err}</p>}
          {result && <RowsTable rows={result.rows} columns={result.columns} lang={lang} note={`${num(result.rows.length, lang, 0)} ${A("صف", "rows")} · ${result.ms} ms`} />}
        </div>
      </div>
    </section>
  );
}

function RowsTable({ rows, columns, lang, note }: { rows: Row[]; columns?: string[]; lang: Locale; note?: string }) {
  const cols = columns?.length ? columns : [...new Set(rows.flatMap((r) => Object.keys(r)))];
  if (!rows.length) return <p className="text-[12px] text-muted">{lang === "ar" ? "لا توجد صفوف." : "No rows."}</p>;
  return (
    <div className="overflow-hidden rounded-lg border border-line">
      <div className="max-h-72 overflow-auto">
        <table dir="ltr" className="data text-[12px]">
          <thead className="sticky top-0">
            <tr>
              {cols.map((c) => (
                <th key={c} className="whitespace-nowrap">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {cols.map((c) => (
                  <td key={c} className={`whitespace-nowrap ${typeof r[c] === "number" ? "num text-end" : ""}`}>
                    {r[c] === null || r[c] === undefined ? <span className="text-faint">—</span> : typeof r[c] === "number" ? (r[c] as number).toLocaleString("en-US", { maximumFractionDigits: 4 }) : String(r[c])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {note && <div className="border-t border-line bg-[#f6f8fb] px-3 py-1.5 text-[11px] text-muted">{note}</div>}
    </div>
  );
}

/* ───────────────────────── Pipelines ───────────────────────── */

function Pipelines({
  lang,
  etl,
  draft,
  setDraft,
  say,
  fail,
  showRuns,
  needConnection,
}: {
  lang: Locale;
  etl: Etl;
  draft: Draft | null;
  setDraft: (d: Draft | null) => void;
  say: Say;
  fail: (e: unknown) => void;
  showRuns: () => void;
  needConnection: () => void;
}) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const now = useNow();
  const [busy, setBusy] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);

  const open = (p?: Pipeline) => {
    setPreview(null);
    setDraft(p ? structuredClone(p) : { ...emptyDraft(), sources: [{ ...emptyDraft().sources[0], connectionId: etl.connections[0]?.id ?? "" }] });
  };

  const runNow = async (p: Pipeline) => {
    setBusy(`run-${p.id}`);
    try {
      const r = await call<{ dataset: { id: string; name: string; rowCount: number }; run: Run | null }>(`/api/etl/pipelines/${p.id}/run`, { method: "POST" });
      await etl.reload();
      say(true, A(`تم تشغيل «${p.name}»: ${num(r.dataset.rowCount, lang, 0)} صف في مجموعة البيانات «${r.dataset.name}». تجدها في تبويب «البيانات» و«التحليلات».`, `Ran “${p.name}”: ${r.dataset.rowCount.toLocaleString()} rows in dataset “${r.dataset.name}”. Find it in the Data and Analytics tabs.`));
    } catch (e) {
      await etl.reload();
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const remove = async (p: Pipeline) => {
    if (!window.confirm(A(`حذف خط البيانات «${p.name}»؟ مجموعة البيانات الناتجة تبقى.`, `Delete the pipeline “${p.name}”? Its dataset stays.`))) return;
    try {
      await call(`/api/etl/pipelines/${p.id}`, { method: "DELETE" });
      if (draft?.id === p.id) setDraft(null);
      await etl.reload();
    } catch (e) {
      fail(e);
    }
  };

  if (!etl.connections.length && etl.loaded)
    return (
      <div className="card flex flex-col items-center gap-3 p-8 text-center">
        <div className="font-semibold">{A("اربط قاعدة بيانات أولاً", "Connect a database first")}</div>
        <p className="max-w-md text-sm text-muted">{A("خط البيانات يستخرج من قاعدة بيانات أو أكثر، يربطها ويحوّلها، ثم يحمّلها في مجموعة بيانات تتحدث تلقائياً.", "A pipeline extracts from one or more databases, joins and transforms them, then loads a dataset that updates itself.")}</p>
        <button className="btn btn-primary" onClick={needConnection}>
          {A("ربط قاعدة بيانات", "Connect a database")}
        </button>
      </div>
    );

  return (
    <div className="space-y-4">
      {!draft && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted">{A("استخراج ← ربط ← تحويل ← تحميل في مجموعة بيانات واحدة.", "Extract → join → transform → load into one dataset.")}</p>
            <button className="btn btn-primary" onClick={() => open()}>
              + {A("خط بيانات جديد", "New pipeline")}
            </button>
          </div>
          {!etl.pipelines.length && <div className="card p-6 text-center text-sm text-muted">{A("لا توجد خطوط بيانات بعد.", "No pipelines yet.")}</div>}
          {etl.pipelines.map((p) => (
            <article key={p.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[15px] font-semibold">{p.name}</h3>
                    {p.lastRun && (
                      <span className={`chip ${p.lastRun.status === "ok" ? "status-good" : "status-critical"}`}>
                        {p.lastRun.status === "ok" ? "✓" : "‼"} {p.lastRun.status === "ok" ? A(`${num(p.lastRun.rows, lang, 0)} صف`, `${p.lastRun.rows.toLocaleString()} rows`) : A("فشل", "Failed")} · {ago(p.lastRun.at, now, lang)}
                      </span>
                    )}
                    <span className="chip">{p.load.refreshEveryMin ? everyLabel(p.load.refreshEveryMin, lang) : A("يدوي", "Manual")}</span>
                  </div>
                  {p.description && <p className="mt-0.5 text-[12px] text-muted">{p.description}</p>}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button className="btn btn-sm btn-primary group" onClick={() => void runNow(p)} disabled={busy !== null}>
                    <Icon name="refresh" size={14} busy={busy === `run-${p.id}`} /> {busy === `run-${p.id}` ? A("جارٍ التشغيل…", "Running…") : A("تشغيل الآن", "Run now")}
                  </button>
                  <button className="btn btn-sm" onClick={() => open(p)}>
                    {A("تعديل", "Edit")}
                  </button>
                  <button className="btn btn-sm btn-ghost group text-critical-ink" onClick={() => void remove(p)} aria-label={A("حذف", "Delete")}>
                    <Icon name="trash" size={14} />
                  </button>
                </div>
              </div>
              <Lineage lang={lang} p={p} conns={etl.connections} />
            </article>
          ))}
        </div>
      )}

      {draft && (
        <Builder
          lang={lang}
          draft={draft}
          setDraft={setDraft}
          conns={etl.connections}
          preview={preview}
          setPreview={setPreview}
          busy={busy}
          setBusy={setBusy}
          onSaved={async (p, ran) => {
            await etl.reload();
            setDraft(null);
            setPreview(null);
            if (ran) await runNow(p);
            else say(true, A(`تم حفظ «${p.name}».`, `Saved “${p.name}”.`));
          }}
          fail={fail}
          showRuns={showRuns}
        />
      )}
    </div>
  );
}

const everyLabel = (m: number, lang: Locale) => {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  return m === 0 ? A("يدوي فقط", "Manual only") : m === 60 ? A("كل ساعة", "Hourly") : m === 360 ? A("كل 6 ساعات", "Every 6 hours") : m === 1440 ? A("يومياً", "Daily") : m === 10080 ? A("أسبوعياً", "Weekly") : A(`كل ${m} دقيقة`, `Every ${m} min`);
};

/** Source databases → join → transforms → dataset, with row counts from the last preview when available. */
function Lineage({ lang, p, conns, preview }: { lang: Locale; p: Draft; conns: PublicConnection[]; preview?: Preview | null }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const rowsAt = (prefix: string) => preview?.steps.find((s) => s.label.startsWith(prefix))?.rows;
  const node = "rounded-xl border px-3 py-2 text-[12px] leading-tight";
  const arrow = <span className="shrink-0 text-gold rtl:rotate-180">→</span>;
  return (
    <div className="no-scrollbar mt-3 flex items-center gap-2 overflow-x-auto rounded-xl bg-[#f6f8fb] p-3">
      <div className="flex shrink-0 flex-col gap-1.5">
        {p.sources.map((s) => {
          const c = conns.find((x) => x.id === s.connectionId);
          const n = rowsAt(`extract ${s.alias}`);
          return (
            <div key={s.alias} className={`${node} flex items-center gap-2 border-line bg-white`}>
              <span className="h-6 w-1.5 rounded-full" style={{ background: c ? KIND_TINT[c.kind] : "#cdd5e1" }} />
              <span>
                <span className="block font-semibold">{c?.name ?? A("اتصال محذوف", "Missing connection")}</span>
                <span className="num block text-faint">
                  <span dir="ltr">{s.alias}</span>
                  {n !== undefined && ` · ${A(`${num(n, lang, 0)} صف`, `${n.toLocaleString()} rows`)}`}
                </span>
              </span>
            </div>
          );
        })}
      </div>
      {p.sources.length > 1 && (
        <>
          {arrow}
          <div className={`${node} shrink-0 border-[#c9d7ee] bg-brand-soft text-brand`}>
            <span className="block font-semibold">{A("ربط", "Join")}</span>
            <span dir="ltr" className="block text-start">
              {p.sources
                .slice(1)
                .map((s) => `${s.join?.type ?? "left"} ${s.join?.match && s.join.match !== "exact" ? `(${s.join.match})` : ""}`.trim())
                .join(" · ")}
            </span>
          </div>
        </>
      )}
      {p.transforms.length > 0 && (
        <>
          {arrow}
          <div className={`${node} shrink-0 border-line bg-white`}>
            <span className="block font-semibold">{A(`${num(p.transforms.length, lang, 0)} تحويل`, `${p.transforms.length} transforms`)}</span>
            <span dir="ltr" className="block text-start text-faint">
              {p.transforms.map((t) => t.op).join(" › ")}
            </span>
          </div>
        </>
      )}
      {arrow}
      <div className={`${node} shrink-0 border-gold/50 bg-gold-soft text-gold-ink`}>
        <span className="block font-semibold">{p.load.datasetName || p.name || A("مجموعة بيانات", "Dataset")}</span>
        <span className="block">
          {preview ? A(`${num(preview.rows, lang, 0)} صف`, `${preview.rows.toLocaleString()} rows`) : everyLabel(p.load.refreshEveryMin, lang)}
        </span>
      </div>
    </div>
  );
}

const TRANSFORM_NEW: Record<Transform["op"], () => Transform> = {
  select: () => ({ op: "select", columns: [{ from: "", as: "" }] }),
  filter: () => ({ op: "filter", column: "", cmp: "notEmpty", value: "" }),
  derive: () => ({ op: "derive", as: "", a: "", fn: "-", b: "" }),
  cast: () => ({ op: "cast", column: "", to: "number" }),
  aggregate: () => ({ op: "aggregate", dateColumn: "", period: "month", groupBy: [], measures: [{ column: "", fn: "sum", as: "" }] }),
  sort: () => ({ op: "sort", column: "", dir: "asc" }),
};

function Builder({
  lang,
  draft,
  setDraft,
  conns,
  preview,
  setPreview,
  busy,
  setBusy,
  onSaved,
  fail,
  showRuns,
}: {
  lang: Locale;
  draft: Draft;
  setDraft: (d: Draft | null) => void;
  conns: PublicConnection[];
  preview: Preview | null;
  setPreview: (p: Preview | null) => void;
  busy: string | null;
  setBusy: (b: string | null) => void;
  onSaved: (p: Pipeline, ran: boolean) => Promise<void>;
  fail: (e: unknown) => void;
  showRuns: () => void;
}) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const [err, setErr] = useState<string | null>(null);
  const set = (p: Partial<Draft>) => setDraft({ ...draft, ...p });
  const setSource = (i: number, p: Partial<ExtractStep>) => set({ sources: draft.sources.map((s, j) => (j === i ? { ...s, ...p } : s)) });
  const setT = (i: number, t: Transform) => set({ transforms: draft.transforms.map((x, j) => (j === i ? t : x)) });

  // Column suggestions come from the last preview (every step's output columns).
  const cols = useMemo(() => [...new Set(preview?.steps.flatMap((s) => s.columns) ?? [])], [preview]);
  const colsOf = (alias: string) => preview?.steps.find((s) => s.label.startsWith(`extract ${alias}`))?.columns ?? [];

  const body = () => ({ ...draft, load: { ...draft.load, datasetName: draft.load.datasetName || draft.name } });

  const runPreview = async () => {
    setBusy("preview");
    setErr(null);
    try {
      setPreview(await call<Preview>("/api/etl/preview", json(body())));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const save = async (andRun: boolean) => {
    setBusy("save");
    setErr(null);
    try {
      const r = await call<{ pipeline: Pipeline }>(draft.id ? `/api/etl/pipelines/${draft.id}` : "/api/etl/pipelines", json(body(), draft.id ? "PUT" : "POST"));
      setBusy(null);
      await onSaved(r.pipeline, andRun);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setBusy(null);
    }
  };
  void fail;

  const addSource = () => {
    const prevAlias = draft.sources[0]?.alias ?? "src1";
    set({
      sources: [
        ...draft.sources,
        { alias: `src${draft.sources.length + 1}`, connectionId: conns[0]?.id ?? "", query: "SELECT *\nFROM table_name", join: { type: "left", leftKey: colsOf(prevAlias)[0] ?? "", rightKey: "", match: "exact" } },
      ],
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button className="text-[13px] text-muted hover:text-ink" onClick={() => setDraft(null)}>
          <span className="inline-block rtl:rotate-180">←</span> {A("كل خطوط البيانات", "All pipelines")}
        </button>
        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={() => void runPreview()} disabled={busy !== null}>
            {busy === "preview" ? A("جارٍ المعاينة…", "Previewing…") : A("معاينة", "Preview")}
          </button>
          <button className="btn" onClick={() => void save(false)} disabled={busy !== null}>
            {A("حفظ", "Save")}
          </button>
          <button className="btn btn-primary" onClick={() => void save(true)} disabled={busy !== null}>
            {A("حفظ وتشغيل", "Save and run")}
          </button>
        </div>
      </div>

      {err && <p className="rounded-xl border px-4 py-2.5 text-sm status-critical">‼ {err}</p>}

      <section className="card p-4">
        <div className="grid gap-3 md:grid-cols-2">
          <Field label={A("اسم خط البيانات", "Pipeline name")}>
            <input className="input w-full" value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder={A("مثال: الإيرادات مقابل خدمة الدين", "e.g. Revenue vs debt service")} />
          </Field>
          <Field label={A("الوصف", "Description")}>
            <input className="input w-full" value={draft.description ?? ""} onChange={(e) => set({ description: e.target.value })} />
          </Field>
        </div>
        <Lineage lang={lang} p={draft} conns={conns} preview={preview} />
      </section>

      <Stage n={1} title={A("الاستخراج من قواعد البيانات", "Extract from databases")} hint={A("استعلام SELECT واحد لكل مصدر. يمكن الجمع بين أنواع مختلفة من قواعد البيانات.", "One SELECT per source. Different database types can be combined.")}>
        {draft.sources.map((s, i) => (
          <div key={i} className="rounded-xl border border-line p-3">
            <div className="mb-2 grid gap-2 sm:grid-cols-[8rem_minmax(0,1fr)_auto]">
              <Field label={A("اسم قصير", "Short name")}>
                <input dir="ltr" className="input w-full" value={s.alias} onChange={(e) => setSource(i, { alias: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "") })} />
              </Field>
              <Field label={A("الاتصال", "Connection")}>
                <select className="input w-full" value={s.connectionId} onChange={(e) => setSource(i, { connectionId: e.target.value })}>
                  <option value="">{A("اختر…", "Choose…")}</option>
                  {conns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} · {KIND_LABEL[c.kind]}
                    </option>
                  ))}
                </select>
              </Field>
              {i > 0 && (
                <button className="btn btn-sm btn-ghost self-end text-critical-ink" onClick={() => set({ sources: draft.sources.filter((_, j) => j !== i) })}>
                  {A("إزالة", "Remove")}
                </button>
              )}
            </div>
            <textarea dir="ltr" spellCheck={false} className="input h-24 w-full font-mono text-[12px]" value={s.query} onChange={(e) => setSource(i, { query: e.target.value })} aria-label="SQL" />
            {i > 0 && s.join && (
              <div className="mt-2 grid gap-2 rounded-lg bg-brand-soft/60 p-2.5 sm:grid-cols-4">
                <Field label={A("نوع الربط", "Join type")}>
                  <select className="input w-full" value={s.join.type} onChange={(e) => setSource(i, { join: { ...s.join!, type: e.target.value as "inner" } })}>
                    <option value="left">{A("كل صفوف ما سبق (left)", "Keep all previous rows (left)")}</option>
                    <option value="inner">{A("المتطابق فقط (inner)", "Matches only (inner)")}</option>
                    <option value="full">{A("الكل من الطرفين (full)", "Everything (full)")}</option>
                  </select>
                </Field>
                <Field label={A("عمود ما سبق", "Previous column")}>
                  <ColInput value={s.join.leftKey} options={cols} onChange={(v) => setSource(i, { join: { ...s.join!, leftKey: v } })} />
                </Field>
                <Field label={A(`عمود ${s.alias}`, `${s.alias} column`)}>
                  <ColInput value={s.join.rightKey} options={colsOf(s.alias)} onChange={(v) => setSource(i, { join: { ...s.join!, rightKey: v } })} />
                </Field>
                <Field label={A("المطابقة", "Match on")}>
                  <select className="input w-full" value={s.join.match ?? "exact"} onChange={(e) => setSource(i, { join: { ...s.join!, match: e.target.value as "exact" } })}>
                    <option value="exact">{A("القيمة نفسها", "Same value")}</option>
                    <option value="day">{A("نفس اليوم", "Same day")}</option>
                    <option value="month">{A("نفس الشهر", "Same month")}</option>
                    <option value="year">{A("نفس السنة", "Same year")}</option>
                  </select>
                </Field>
              </div>
            )}
          </div>
        ))}
        <button className="btn btn-sm" onClick={addSource} disabled={draft.sources.length >= 6}>
          + {A("ربط قاعدة بيانات أخرى", "Join another database")}
        </button>
      </Stage>

      <Stage n={2} title={A("التحويل", "Transform")} hint={A("اختيار وإعادة تسمية، تصفية، أعمدة محسوبة، تحويل أنواع، تجميع شهري أو سنوي.", "Select and rename, filter, computed columns, type casts, monthly or yearly totals.")}>
        {draft.transforms.map((t, i) => (
          <TransformCard
            key={i}
            lang={lang}
            t={t}
            cols={cols}
            onChange={(x) => setT(i, x)}
            onRemove={() => set({ transforms: draft.transforms.filter((_, j) => j !== i) })}
            onMove={(d) => {
              const j = i + d;
              if (j < 0 || j >= draft.transforms.length) return;
              const next = [...draft.transforms];
              [next[i], next[j]] = [next[j], next[i]];
              set({ transforms: next });
            }}
            rows={preview?.steps[draft.sources.length * 2 - 1 + i]?.rows}
          />
        ))}
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(TRANSFORM_NEW) as Transform["op"][]).map((op) => (
            <button key={op} className="btn btn-sm" onClick={() => set({ transforms: [...draft.transforms, TRANSFORM_NEW[op]()] })}>
              + {opLabel(op, lang)}
            </button>
          ))}
        </div>
      </Stage>

      <Stage n={3} title={A("التحميل", "Load")} hint={A("النتيجة تصبح مجموعة بيانات تظهر في «البيانات» و«التحليلات» وتتحدث حسب الجدول.", "The result becomes a dataset in Data and Analytics, refreshed on schedule.")}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={A("اسم مجموعة البيانات", "Dataset name")}>
            <input className="input w-full" value={draft.load.datasetName} onChange={(e) => set({ load: { ...draft.load, datasetName: e.target.value } })} placeholder={draft.name} />
          </Field>
          <Field label={A("التحديث التلقائي", "Auto-update")}>
            <select className="input w-full" value={draft.load.refreshEveryMin} onChange={(e) => set({ load: { ...draft.load, refreshEveryMin: Number(e.target.value) } })}>
              {EVERY.map((m) => (
                <option key={m} value={m}>
                  {everyLabel(m, lang)}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </Stage>

      {preview && (
        <section className="card p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[15px] font-semibold">{A("نتيجة المعاينة", "Preview result")}</h3>
            <span className="text-[12px] text-muted">
              {A("على عينة حتى 2,000 صف لكل مصدر", "On a sample of up to 2,000 rows per source")} · {preview.ms} ms ·{" "}
              <button className="underline" onClick={showRuns}>
                {A("سجل التشغيل", "Run log")}
              </button>
            </span>
          </div>
          <ol className="mb-3 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {preview.steps.map((s, i) => (
              <li key={i} className="flex items-center justify-between gap-2 rounded-lg border border-line px-3 py-1.5 text-[12px]">
                <span dir="ltr" className="truncate">
                  <span className="num text-faint">{i + 1}.</span> {s.label}
                </span>
                <span className="num shrink-0 font-semibold">{s.rows.toLocaleString()}</span>
              </li>
            ))}
          </ol>
          <RowsTable rows={preview.sample} lang={lang} note={A(`أول ${num(preview.sample.length, lang, 0)} من ${num(preview.rows, lang, 0)} صف`, `First ${preview.sample.length} of ${preview.rows.toLocaleString()} rows`)} />
        </section>
      )}
    </div>
  );
}

function Stage({ n, title, hint, children }: { n: number; title: string; hint: string; children: React.ReactNode }) {
  return (
    <section className="card p-4">
      <header className="mb-3 flex items-start gap-3">
        <span className="num grid h-7 w-7 shrink-0 place-items-center rounded-full bg-navy text-[13px] font-bold text-gold-bright">{n}</span>
        <div>
          <h3 className="text-[15px] font-semibold">{title}</h3>
          <p className="text-[12px] text-muted">{hint}</p>
        </div>
      </header>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function ColInput({ value, options, onChange, placeholder }: { value: string; options: string[]; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <select dir="ltr" className="input w-full" value={options.includes(value) || !value ? value : "__custom"} onChange={(e) => e.target.value !== "__custom" && onChange(e.target.value)}>
      <option value="">{placeholder ?? "—"}</option>
      {!options.includes(value) && value && (
        <option value="__custom" disabled>
          {value}
        </option>
      )}
      {options.map((c) => (
        <option key={c} value={c}>
          {c}
        </option>
      ))}
    </select>
  );
}

function ColField({ value, options, onChange, placeholder }: { value: string; options: string[]; onChange: (v: string) => void; placeholder?: string }) {
  // Free text with suggestions: works before the first preview too.
  const id = `cols${useId().replace(/:/g, "")}`;
  return (
    <>
      <input dir="ltr" className="input w-full" list={id} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
      <datalist id={id}>
        {options.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
    </>
  );
}

const opLabel = (op: Transform["op"], lang: Locale) =>
  ({
    select: lang === "ar" ? "اختيار أعمدة" : "Select columns",
    filter: lang === "ar" ? "تصفية" : "Filter",
    derive: lang === "ar" ? "عمود محسوب" : "Computed column",
    cast: lang === "ar" ? "تحويل نوع" : "Change type",
    aggregate: lang === "ar" ? "تجميع" : "Aggregate",
    sort: lang === "ar" ? "ترتيب" : "Sort",
  })[op];

function TransformCard({ lang, t, cols, onChange, onRemove, onMove, rows }: { lang: Locale; t: Transform; cols: string[]; onChange: (t: Transform) => void; onRemove: () => void; onMove: (d: number) => void; rows?: number }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  return (
    <div className="rounded-xl border border-line p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold">
          {opLabel(t.op, lang)}
          {rows !== undefined && <span className="num ms-2 text-[11px] font-normal text-faint">{A(`← ${num(rows, lang, 0)} صف`, `→ ${rows.toLocaleString()} rows`)}</span>}
        </span>
        <span className="flex gap-1 text-[12px]">
          <button className="rounded px-1.5 text-muted hover:bg-bg" onClick={() => onMove(-1)} aria-label={A("لأعلى", "Up")}>
            ↑
          </button>
          <button className="rounded px-1.5 text-muted hover:bg-bg" onClick={() => onMove(1)} aria-label={A("لأسفل", "Down")}>
            ↓
          </button>
          <button className="rounded px-1.5 text-critical-ink hover:bg-bg" onClick={onRemove} aria-label={A("إزالة", "Remove")}>
            ✕
          </button>
        </span>
      </div>
      {t.op === "select" && (
        <div className="space-y-1.5">
          {t.columns.map((c, i) => (
            <div key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-1.5">
              <ColField value={c.from} options={cols} onChange={(v) => onChange({ ...t, columns: t.columns.map((x, j) => (j === i ? { ...x, from: v } : x)) })} placeholder={A("العمود", "Column")} />
              <input dir="ltr" className="input w-full" value={c.as ?? ""} onChange={(e) => onChange({ ...t, columns: t.columns.map((x, j) => (j === i ? { ...x, as: e.target.value } : x)) })} placeholder={A("الاسم الجديد (اختياري)", "New name (optional)")} />
              <button className="px-1 text-faint hover:text-critical-ink" onClick={() => onChange({ ...t, columns: t.columns.filter((_, j) => j !== i) })} aria-label={A("إزالة", "Remove")}>
                ✕
              </button>
            </div>
          ))}
          <button className="text-[12px] font-semibold text-brand" onClick={() => onChange({ ...t, columns: [...t.columns, { from: "", as: "" }] })}>
            + {A("عمود", "Column")}
          </button>
        </div>
      )}
      {t.op === "filter" && (
        <div className="grid gap-1.5 sm:grid-cols-3">
          <ColField value={t.column} options={cols} onChange={(v) => onChange({ ...t, column: v })} placeholder={A("العمود", "Column")} />
          <select className="input w-full" value={t.cmp} onChange={(e) => onChange({ ...t, cmp: e.target.value as typeof t.cmp })}>
            {(["notEmpty", "=", "!=", ">", ">=", "<", "<=", "contains"] as const).map((c) => (
              <option key={c} value={c}>
                {c === "notEmpty" ? A("غير فارغ", "not empty") : c === "contains" ? A("يحتوي", "contains") : c}
              </option>
            ))}
          </select>
          {t.cmp !== "notEmpty" && <input dir="ltr" className="input w-full" value={t.value ?? ""} onChange={(e) => onChange({ ...t, value: e.target.value })} placeholder={A("القيمة", "Value")} />}
        </div>
      )}
      {t.op === "derive" && (
        <div className="grid items-center gap-1.5 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)]">
          <input dir="ltr" className="input w-full" value={t.as} onChange={(e) => onChange({ ...t, as: e.target.value })} placeholder={A("اسم العمود الجديد", "New column")} />
          <span className="text-center text-muted">=</span>
          <ColField value={t.a} options={cols} onChange={(v) => onChange({ ...t, a: v })} placeholder="a" />
          <select className="input" value={t.fn} onChange={(e) => onChange({ ...t, fn: e.target.value as typeof t.fn })} aria-label={A("العملية", "Operation")}>
            {(["+", "-", "*", "/"] as const).map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
          <ColField value={t.b} options={cols} onChange={(v) => onChange({ ...t, b: v })} placeholder={A("عمود أو رقم", "column or number")} />
        </div>
      )}
      {t.op === "cast" && (
        <div className="grid gap-1.5 sm:grid-cols-2">
          <ColField value={t.column} options={cols} onChange={(v) => onChange({ ...t, column: v })} placeholder={A("العمود", "Column")} />
          <select className="input w-full" value={t.to} onChange={(e) => onChange({ ...t, to: e.target.value as typeof t.to })}>
            <option value="number">{A("رقم", "Number")}</option>
            <option value="date">{A("تاريخ", "Date")}</option>
            <option value="text">{A("نص", "Text")}</option>
          </select>
        </div>
      )}
      {t.op === "sort" && (
        <div className="grid gap-1.5 sm:grid-cols-2">
          <ColField value={t.column} options={cols} onChange={(v) => onChange({ ...t, column: v })} placeholder={A("العمود", "Column")} />
          <select className="input w-full" value={t.dir} onChange={(e) => onChange({ ...t, dir: e.target.value as "asc" })}>
            <option value="asc">{A("تصاعدي", "Ascending")}</option>
            <option value="desc">{A("تنازلي", "Descending")}</option>
          </select>
        </div>
      )}
      {t.op === "aggregate" && (
        <div className="space-y-1.5">
          <div className="grid gap-1.5 sm:grid-cols-3">
            <ColField value={t.dateColumn ?? ""} options={cols} onChange={(v) => onChange({ ...t, dateColumn: v })} placeholder={A("عمود التاريخ (اختياري)", "Date column (optional)")} />
            <select className="input w-full" value={t.period ?? "month"} onChange={(e) => onChange({ ...t, period: e.target.value as "month" })} aria-label={A("الفترة", "Period")}>
              <option value="day">{A("يومي", "Daily")}</option>
              <option value="month">{A("شهري", "Monthly")}</option>
              <option value="quarter">{A("ربع سنوي", "Quarterly")}</option>
              <option value="year">{A("سنوي", "Yearly")}</option>
            </select>
            <input dir="ltr" className="input w-full" value={(t.groupBy ?? []).join(", ")} onChange={(e) => onChange({ ...t, groupBy: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} placeholder={A("تجميع حسب (أعمدة، اختياري)", "Group by (columns, optional)")} />
          </div>
          {t.measures.map((m, i) => (
            <div key={i} className="grid grid-cols-[6rem_minmax(0,1fr)_minmax(0,1fr)_auto] gap-1.5">
              <select className="input" value={m.fn} onChange={(e) => onChange({ ...t, measures: t.measures.map((x, j) => (j === i ? { ...x, fn: e.target.value as "sum" } : x)) })} aria-label={A("الدالة", "Function")}>
                {(["sum", "avg", "min", "max", "count"] as const).map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
              <ColField value={m.column} options={cols} onChange={(v) => onChange({ ...t, measures: t.measures.map((x, j) => (j === i ? { ...x, column: v } : x)) })} placeholder={A("العمود", "Column")} />
              <input dir="ltr" className="input w-full" value={m.as ?? ""} onChange={(e) => onChange({ ...t, measures: t.measures.map((x, j) => (j === i ? { ...x, as: e.target.value } : x)) })} placeholder={A("الاسم (اختياري)", "Name (optional)")} />
              <button className="px-1 text-faint hover:text-critical-ink" onClick={() => onChange({ ...t, measures: t.measures.filter((_, j) => j !== i) })} aria-label={A("إزالة", "Remove")}>
                ✕
              </button>
            </div>
          ))}
          <button className="text-[12px] font-semibold text-brand" onClick={() => onChange({ ...t, measures: [...t.measures, { column: "", fn: "sum", as: "" }] })}>
            + {A("مقياس", "Measure")}
          </button>
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── Runs ───────────────────────── */

function Runs({ lang, runs, reload }: { lang: Locale; runs: Run[]; reload: () => Promise<void> }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const now = useNow();
  const [open, setOpen] = useState<string | null>(null);
  const trig = (t: Run["trigger"]) => (t === "manual" ? A("يدوي", "Manual") : t === "schedule" ? A("مجدول", "Scheduled") : A("معاينة", "Preview"));
  return (
    <section className="card overflow-hidden">
      <header className="flex items-center justify-between border-b border-line px-4 py-3">
        <h3 className="text-[15px] font-semibold">{A("سجل التشغيل", "Run log")}</h3>
        <button className="btn btn-sm group" onClick={() => void reload()}>
          <Icon name="refresh" size={14} /> {A("تحديث", "Refresh")}
        </button>
      </header>
      {!runs.length ? (
        <p className="p-6 text-center text-sm text-muted">{A("لم يُشغَّل أي خط بيانات بعد.", "No pipeline has run yet.")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="data">
            <thead>
              <tr>
                <th>{A("الوقت", "Time")}</th>
                <th>{A("خط البيانات", "Pipeline")}</th>
                <th>{A("التشغيل", "Trigger")}</th>
                <th>{A("الحالة", "Status")}</th>
                <th className="text-end">{A("الصفوف", "Rows")}</th>
                <th className="text-end">{A("المدة", "Duration")}</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((r) => (
                <FragmentRow key={r.id} r={r} open={open === r.id} toggle={() => setOpen(open === r.id ? null : r.id)} lang={lang} now={now} trig={trig(r.trigger)} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function FragmentRow({ r, open, toggle, lang, now, trig }: { r: Run; open: boolean; toggle: () => void; lang: Locale; now: number; trig: string }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  return (
    <>
      <tr className="cursor-pointer hover:bg-[#f8fafc]" onClick={toggle} aria-expanded={open}>
        <td className="whitespace-nowrap text-muted" title={r.startedAt}>
          {ago(r.startedAt, now, lang)}
        </td>
        <td className="font-semibold">{r.pipelineName}</td>
        <td>
          <span className="chip">{trig}</span>
        </td>
        <td>
          <span className={`chip ${r.status === "ok" ? "status-good" : "status-critical"}`}>
            {r.status === "ok" ? "✓" : "‼"} {r.status === "ok" ? A("نجح", "Succeeded") : A("فشل", "Failed")}
          </span>
        </td>
        <td className="num text-end">{r.rows.toLocaleString()}</td>
        <td dir="ltr" className="num text-end">{r.ms < 1000 ? `${r.ms} ms` : `${(r.ms / 1000).toFixed(1)} s`}</td>
      </tr>
      {open && (
        <tr>
          <td colSpan={6} className="bg-[#f8fafc]">
            {r.error && <p className="mb-2 text-[12px] text-critical-ink">‼ {r.error}</p>}
            <ol dir="ltr" className="grid gap-1 text-[12px] sm:grid-cols-2">
              {r.steps.map((s, i) => (
                <li key={i} className="flex justify-between gap-2 rounded border border-line bg-white px-2 py-1">
                  <span className="truncate">
                    {i + 1}. {s.label}
                  </span>
                  <span className="num shrink-0 text-muted">
                    {s.rows.toLocaleString()} · {s.ms} ms
                  </span>
                </li>
              ))}
            </ol>
          </td>
        </tr>
      )}
    </>
  );
}
