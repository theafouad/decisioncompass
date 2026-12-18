/**
 * ETL pipeline engine. Server-only.
 * Extract (one SELECT per source, any mix of databases) → join on key columns → transforms → load into a dataset.
 * The loaded dataset has source kind "etl", so its refresh schedule re-runs the pipeline through the normal
 * dataset refresh (refreshDue), and every run is written to the run history.
 */
import { Readable } from "stream";
import { getDoc, listDocs, newId, putDoc } from "./docstore";
import { ETL_LIMITS, runQuery } from "./connectors";
import type { Connection, ExtractStep, KeyMatch, Pipeline, Row, Run, RunStep, Transform } from "./types";

const MAX_RUNS_KEPT = 300;

/* ───────── value helpers ───────── */

const isEmpty = (v: unknown) => v === null || v === undefined || v === "";

function num(v: unknown): number {
  if (typeof v === "number") return v;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (typeof v !== "string") return NaN;
  const s = v.trim().replace(/,(?=\d{3}(\D|$))/g, "");
  return s && /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s) ? Number(s) : NaN;
}

/** "2026-03-15", "2026-03-15T10:00:00Z", "2026/3/15", "15/03/2026" → "2026-03-15" (or null). */
function isoDay(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  let m = /^(\d{4})[-/](\d{1,2})(?:[-/](\d{1,2}))?/.exec(s);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${(m[3] ?? "1").padStart(2, "0")}`;
  m = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/.exec(s);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return null;
}

function periodKey(v: unknown, p: "day" | "month" | "quarter" | "year"): string | null {
  const d = isoDay(v);
  if (!d) return null;
  if (p === "day") return d;
  if (p === "month") return `${d.slice(0, 7)}-01`;
  if (p === "year") return `${d.slice(0, 4)}-01-01`;
  const q = Math.floor((Number(d.slice(5, 7)) - 1) / 3) * 3 + 1;
  return `${d.slice(0, 4)}-${String(q).padStart(2, "0")}-01`;
}

function joinKey(v: unknown, match: KeyMatch = "exact"): string | null {
  if (isEmpty(v)) return null;
  if (match === "exact") {
    const n = num(v);
    return Number.isFinite(n) && typeof v !== "string" ? String(n) : String(v).trim().toLowerCase();
  }
  return periodKey(v, match);
}

/* ───────── join ───────── */

function join(left: Row[], right: Row[], alias: string, j: NonNullable<ExtractStep["join"]>): Row[] {
  const leftCols = new Set(left.flatMap((r) => Object.keys(r)));
  if (left.length && !leftCols.has(j.leftKey)) throw new Error(`Join: column "${j.leftKey}" is not in the rows so far.`);
  if (right.length && !(j.rightKey in right[0])) throw new Error(`Join: column "${j.rightKey}" is not in source "${alias}".`);
  // Right-side columns that clash with existing ones get the source alias as a prefix.
  const rename = (k: string) => (k === j.rightKey ? null : leftCols.has(k) ? `${alias}_${k}` : k);
  const index = new Map<string, Row[]>();
  for (const r of right) {
    const k = joinKey(r[j.rightKey], j.match);
    if (k === null) continue;
    const list = index.get(k);
    if (list) list.push(r);
    else index.set(k, [r]);
  }
  const project = (r: Row) => {
    const o: Row = {};
    for (const [k, v] of Object.entries(r)) {
      const name = rename(k);
      if (name) o[name] = v;
    }
    return o;
  };
  const out: Row[] = [];
  const used = new Set<string>();
  for (const l of left) {
    const k = joinKey(l[j.leftKey], j.match);
    const hits = k === null ? undefined : index.get(k);
    if (hits) {
      used.add(k!);
      for (const r of hits) out.push({ ...l, ...project(r) });
    } else if (j.type !== "inner") out.push({ ...l });
    if (out.length > ETL_LIMITS.maxRows) throw new Error(`The join produced more than ${ETL_LIMITS.maxRows.toLocaleString()} rows. Check the join keys.`);
  }
  if (j.type === "full")
    for (const [k, rows] of index) if (!used.has(k)) for (const r of rows) out.push({ [j.leftKey]: r[j.rightKey], ...project(r) });
  return out;
}

/* ───────── transforms ───────── */

function cmp(v: unknown, op: Extract<Transform, { op: "filter" }>["cmp"], raw = ""): boolean {
  if (op === "notEmpty") return !isEmpty(v);
  if (op === "contains") return String(v ?? "").toLowerCase().includes(raw.toLowerCase());
  const a = num(v);
  const b = num(raw);
  const both = Number.isFinite(a) && Number.isFinite(b);
  const da = isoDay(v);
  const db = isoDay(raw);
  const x: number | string = both ? a : da && db ? da : String(v ?? "");
  const y: number | string = both ? b : da && db ? db : raw;
  switch (op) {
    case "=":
      return x === y;
    case "!=":
      return x !== y;
    case ">":
      return x > y;
    case ">=":
      return x >= y;
    case "<":
      return x < y;
    case "<=":
      return x <= y;
  }
}

function apply(rows: Row[], t: Transform): Row[] {
  switch (t.op) {
    case "select": {
      if (!t.columns.length) return rows;
      return rows.map((r) => {
        const o: Row = {};
        for (const c of t.columns) o[c.as?.trim() || c.from] = r[c.from] ?? null;
        return o;
      });
    }
    case "filter":
      return rows.filter((r) => cmp(r[t.column], t.cmp, t.value));
    case "derive": {
      const lit = num(t.b);
      return rows.map((r) => {
        const a = num(r[t.a]);
        const b = t.b in r ? num(r[t.b]) : lit;
        let v = NaN;
        if (t.fn === "+") v = a + b;
        else if (t.fn === "-") v = a - b;
        else if (t.fn === "*") v = a * b;
        else if (t.fn === "/") v = b === 0 ? NaN : a / b;
        return { ...r, [t.as]: Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : null };
      });
    }
    case "cast":
      return rows.map((r) => {
        const v = r[t.column];
        const c = t.to === "number" ? (Number.isFinite(num(v)) ? num(v) : null) : t.to === "date" ? isoDay(v) : isEmpty(v) ? null : String(v);
        return { ...r, [t.column]: c };
      });
    case "sort":
      return [...rows].sort((p, q) => {
        const a = p[t.column];
        const b = q[t.column];
        const na = num(a);
        const nb = num(b);
        const r = Number.isFinite(na) && Number.isFinite(nb) ? na - nb : String(a ?? "").localeCompare(String(b ?? ""));
        return t.dir === "desc" ? -r : r;
      });
    case "aggregate": {
      const by = t.groupBy ?? [];
      const groups = new Map<string, { key: Row; acc: { sum: number; n: number; min: number; max: number; count: number }[] }>();
      for (const r of rows) {
        const key: Row = {};
        if (t.dateColumn) {
          const d = periodKey(r[t.dateColumn], t.period ?? "month");
          if (d === null) continue;
          key[t.dateColumn] = d;
        }
        for (const g of by) key[g] = r[g] ?? null;
        const k = JSON.stringify(key);
        let g = groups.get(k);
        if (!g) {
          g = { key, acc: t.measures.map(() => ({ sum: 0, n: 0, min: Infinity, max: -Infinity, count: 0 })) };
          groups.set(k, g);
        }
        t.measures.forEach((m, i) => {
          const a = g!.acc[i];
          if (!isEmpty(r[m.column])) a.count++;
          const v = num(r[m.column]);
          if (!Number.isFinite(v)) return;
          a.sum += v;
          a.n++;
          if (v < a.min) a.min = v;
          if (v > a.max) a.max = v;
        });
      }
      const out = [...groups.values()].map(({ key, acc }) => {
        const o: Row = { ...key };
        t.measures.forEach((m, i) => {
          const a = acc[i];
          const v = m.fn === "count" ? a.count : !a.n ? null : m.fn === "sum" ? a.sum : m.fn === "avg" ? a.sum / a.n : m.fn === "min" ? a.min : a.max;
          o[m.as?.trim() || `${m.fn}_${m.column}`] = typeof v === "number" ? Math.round(v * 1e6) / 1e6 : v;
        });
        return o;
      });
      if (t.dateColumn) out.sort((a, b) => String(a[t.dateColumn!]).localeCompare(String(b[t.dateColumn!])));
      return out;
    }
  }
}

const label = (t: Transform) =>
  t.op === "select"
    ? `select ${t.columns.length} columns`
    : t.op === "filter"
      ? `filter ${t.column} ${t.cmp} ${t.value ?? ""}`.trim()
      : t.op === "derive"
        ? `${t.as} = ${t.a} ${t.fn} ${t.b}`
        : t.op === "cast"
          ? `cast ${t.column} → ${t.to}`
          : t.op === "sort"
            ? `sort ${t.column} ${t.dir}`
            : `aggregate by ${t.period ?? "group"} (${t.measures.length})`;

/* ───────── execution ───────── */

export type StepPreview = { label: string; rows: number; ms: number; columns: string[]; sample: Row[] };
export type Execution = { rows: Row[]; steps: RunStep[]; previews: StepPreview[] };

const columnsOf = (rows: Row[]) => [...new Set(rows.slice(0, 200).flatMap((r) => Object.keys(r)))];

export function validatePipeline(p: Pipeline) {
  if (!p.name?.trim()) throw new Error("Give the pipeline a name.");
  if (!p.sources?.length) throw new Error("Add at least one source query.");
  if (p.sources.length > 6) throw new Error("A pipeline can combine up to 6 sources.");
  if ((p.transforms?.length ?? 0) > 30) throw new Error("Up to 30 transform steps.");
  const aliases = new Set<string>();
  p.sources.forEach((s, i) => {
    if (!/^[a-z][a-z0-9_]{0,23}$/.test(s.alias)) throw new Error(`Source ${i + 1}: the short name must be lowercase letters, digits or _ (e.g. rev).`);
    if (aliases.has(s.alias)) throw new Error(`Two sources share the short name "${s.alias}".`);
    aliases.add(s.alias);
    if (!s.connectionId) throw new Error(`Source ${i + 1}: choose a connection.`);
    if (i > 0 && (!s.join?.leftKey || !s.join?.rightKey)) throw new Error(`Source ${i + 1}: choose the columns to join on.`);
  });
}

/** Run a pipeline in memory. sampleRows > 0 = preview mode (each source is capped, previews are kept). */
export async function execute(p: Pipeline, sampleRows = 0): Promise<Execution> {
  validatePipeline(p);
  const steps: RunStep[] = [];
  const previews: StepPreview[] = [];
  const record = (lbl: string, rows: Row[], t0: number) => {
    const ms = Date.now() - t0;
    const cols = columnsOf(rows);
    steps.push({ label: lbl, rows: rows.length, ms, columns: cols.length });
    if (sampleRows) previews.push({ label: lbl, rows: rows.length, ms, columns: cols, sample: rows.slice(0, 8) });
  };
  let rows: Row[] = [];
  for (const [i, s] of p.sources.entries()) {
    const conn = await getDoc<Connection>("etl_connections", s.connectionId);
    if (!conn) throw new Error(`Source "${s.alias}": its connection was deleted.`);
    let t0 = Date.now();
    const r = await runQuery(conn, s.query, sampleRows || ETL_LIMITS.maxRows);
    if (r.truncated && !sampleRows) throw new Error(`Source "${s.alias}" returned more than ${ETL_LIMITS.maxRows.toLocaleString()} rows. Aggregate in SQL or raise ETL_MAX_ROWS.`);
    record(`extract ${s.alias} · ${conn.name}`, r.rows, t0);
    if (i === 0) rows = r.rows;
    else {
      t0 = Date.now();
      rows = join(rows, r.rows, s.alias, s.join!);
      record(`${s.join!.type} join ${s.alias} on ${s.join!.leftKey} = ${s.join!.rightKey}${s.join!.match && s.join!.match !== "exact" ? ` (${s.join!.match})` : ""}`, rows, t0);
    }
  }
  for (const t of p.transforms ?? []) {
    const t0 = Date.now();
    rows = apply(rows, t);
    record(label(t), rows, t0);
  }
  return { rows, steps, previews };
}

function ndjson(rows: Row[]): ReadableStream<Uint8Array> {
  let i = 0;
  return Readable.toWeb(
    new Readable({
      read() {
        const chunk: string[] = [];
        for (let n = 0; n < 2000 && i < rows.length; n++, i++) chunk.push(JSON.stringify(rows[i]));
        this.push(chunk.length ? chunk.join("\n") + "\n" : null);
      },
    }),
  ) as ReadableStream<Uint8Array>;
}

async function saveRun(run: Run) {
  await putDoc("etl_runs", run);
  // Keep the history bounded.
  const all = await listDocs<Run>("etl_runs", MAX_RUNS_KEPT + 50);
  if (all.length > MAX_RUNS_KEPT) {
    const { deleteDoc } = await import("./docstore");
    for (const old of all.slice(MAX_RUNS_KEPT)) await deleteDoc("etl_runs", old.id);
  }
}

/** Execute and record the run. Used by the dataset refresh (openSource "etl") and by runPipeline. */
export async function executeForLoad(pipelineId: string, trigger: Run["trigger"]): Promise<{ stream: ReadableStream<Uint8Array>; run: Run; pipeline: Pipeline }> {
  const p = await getDoc<Pipeline>("etl_pipelines", pipelineId);
  if (!p) throw new Error("This pipeline was deleted");
  const started = Date.now();
  const run: Run = {
    id: newId("run"),
    pipelineId: p.id,
    pipelineName: p.name,
    trigger,
    status: "ok",
    startedAt: new Date(started).toISOString(),
    finishedAt: "",
    ms: 0,
    rows: 0,
    steps: [],
    datasetId: p.load.datasetId,
  };
  try {
    const ex = await execute(p);
    if (!ex.rows.length) throw new Error("The pipeline produced no rows.");
    Object.assign(run, { rows: ex.rows.length, steps: ex.steps, finishedAt: new Date().toISOString(), ms: Date.now() - started });
    await saveRun(run);
    await putDoc("etl_pipelines", { ...p, lastRun: { id: run.id, status: "ok", at: run.finishedAt, rows: run.rows } });
    return { stream: ndjson(ex.rows), run, pipeline: p };
  } catch (e) {
    Object.assign(run, { status: "error", error: e instanceof Error ? e.message : String(e), finishedAt: new Date().toISOString(), ms: Date.now() - started });
    await saveRun(run);
    await putDoc("etl_pipelines", { ...p, lastRun: { id: run.id, status: "error", at: run.finishedAt, rows: 0 } });
    throw e;
  }
}

/** Pipelines being run by hand right now (so the run history says "manual", not "schedule"). */
export const manualRuns = new Set<string>();

/** Manual run: execute, load into the pipeline's dataset (created on first run), link it back. */
export async function runPipeline(pipelineId: string) {
  const { importSource, refreshDataset } = await import("../datasets/service");
  const p = await getDoc<Pipeline>("etl_pipelines", pipelineId);
  if (!p) throw new Error("Pipeline not found");
  const { getDataset } = await import("../datasets/store");
  const existing = p.load.datasetId ? await getDataset(p.load.datasetId) : null;
  manualRuns.add(p.id);
  const ds = await (existing
    ? refreshDataset(existing.id)
    : importSource({
        name: p.load.datasetName || p.name,
        description: p.description || `ETL pipeline: ${p.name}`,
        category: "local",
        source: { kind: "etl", ref: p.id, format: "ndjson" },
        refreshEveryMin: p.load.refreshEveryMin,
      })
  ).finally(() => manualRuns.delete(p.id));
  const fresh = (await getDoc<Pipeline>("etl_pipelines", p.id)) ?? p;
  if (fresh.load.datasetId !== ds.id) await putDoc("etl_pipelines", { ...fresh, load: { ...fresh.load, datasetId: ds.id } });
  const runs = await listDocs<Run>("etl_runs", 20);
  return { dataset: ds, run: runs.find((r) => r.pipelineId === p.id) ?? null };
}
