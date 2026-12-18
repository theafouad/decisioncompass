/** Import, refresh and auto-refresh of datasets. Server-only. */
import { createReadStream, promises as fs } from "fs";
import path from "path";
import { Readable } from "stream";
import { CATALOG, sourceUrl } from "./catalog";
import { fetchForImport } from "./fetch-url";
import { parseStream, type ParseResult } from "./parse";
import { getDataset, invalidateList, listDatasets, saveDataset } from "./store";
import type { CatalogItem, Dataset, DatasetSource, Format } from "./types";

const MB = 1024 * 1024;
const LIMITS = {
  maxBytes: Number(process.env.MAX_IMPORT_MB || 1024) * MB,
  maxRows: Number(process.env.MAX_IMPORT_ROWS || 5_000_000),
};
export const IMPORT_DIR = process.env.IMPORT_DIR ? path.resolve(process.env.IMPORT_DIR) : null;

const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "data";

export type ImportInput = {
  name: string;
  description?: string;
  category?: Dataset["category"];
  source: DatasetSource;
  refreshEveryMin?: number;
  id?: string;
};

function formatFromName(name?: string): Format | "auto" {
  const ext = name?.split(".").pop()?.toLowerCase();
  if (ext === "csv" || ext === "txt") return "csv";
  if (ext === "tsv" || ext === "tab") return "tsv";
  if (ext === "json") return "json";
  if (ext === "ndjson" || ext === "jsonl") return "ndjson";
  return "auto";
}

async function openSource(src: DatasetSource): Promise<{ stream: ReadableStream<Uint8Array>; format: Format | "auto"; hint?: string }> {
  switch (src.kind) {
    case "url": {
      const f = await fetchForImport(src.ref!);
      if (f.length && f.length > LIMITS.maxBytes) throw new Error(`File is ${Math.round(f.length / MB)} MB; the limit is ${LIMITS.maxBytes / MB} MB (MAX_IMPORT_MB)`);
      return { stream: f.body, format: src.format ?? formatFromName(new URL(f.finalUrl).pathname), hint: f.contentType };
    }
    case "fred":
    case "worldbank": {
      const f = await fetchForImport(sourceUrl(src.kind, src.ref!, src.country));
      return { stream: f.body, format: src.kind === "fred" ? "csv" : "json", hint: f.contentType };
    }
    case "file": {
      if (!IMPORT_DIR) throw new Error("Server-folder import is off. Set IMPORT_DIR to a folder on the server.");
      const full = path.resolve(IMPORT_DIR, src.ref!);
      if (!full.startsWith(IMPORT_DIR + path.sep)) throw new Error("That path is outside IMPORT_DIR");
      await fs.access(full);
      return { stream: Readable.toWeb(createReadStream(full)) as ReadableStream<Uint8Array>, format: src.format ?? formatFromName(full) };
    }
    case "etl": {
      // Database pipeline: runs the extract/join/transform steps and streams the result as NDJSON.
      const { executeForLoad, manualRuns } = await import("../etl/engine");
      const { stream } = await executeForLoad(src.ref!, manualRuns.has(src.ref!) ? "manual" : "schedule");
      return { stream, format: "ndjson" };
    }
    default:
      throw new Error("This source cannot be re-read; upload the file again");
  }
}

function tidy(src: DatasetSource, r: ParseResult): ParseResult {
  // Connector feeds carry bookkeeping columns; keep the value series only.
  if (src.kind === "worldbank") return { ...r, series: r.series.filter((s) => s.column === "value") };
  return r;
}

async function build(input: ImportInput, r: ParseResult, prev?: Dataset | null): Promise<Dataset> {
  const now = new Date().toISOString();
  const series = r.series.filter((s) => s.points.length > 0);
  const dates = series.flatMap((s) => [s.points[0]?.date, s.points.at(-1)?.date]).filter(Boolean) as string[];
  dates.sort();
  return {
    id: input.id ?? prev?.id ?? newId(slug(input.name)),
    name: input.name,
    description: input.description,
    category: input.category ?? prev?.category ?? "custom",
    source: input.source,
    status: "ready",
    columns: r.columns,
    dateColumn: r.dateColumn,
    groupColumn: r.groupColumn,
    rowCount: r.rowCount,
    truncated: r.truncated,
    bytes: r.bytes,
    seriesCount: series.length,
    firstDate: dates[0],
    lastDate: dates.at(-1),
    createdAt: prev?.createdAt ?? now,
    refreshedAt: now,
    refreshEveryMin: input.refreshEveryMin ?? prev?.refreshEveryMin ?? 0,
    series,
    preview: r.preview,
  };
}

/** Import from a stream the caller already has (a streamed upload). */
export async function importStream(input: ImportInput, stream: ReadableStream<Uint8Array>, hint?: string) {
  const format = input.source.format ?? formatFromName(input.source.fileName);
  const r = tidy(input.source, await parseStream(stream, format, LIMITS, hint));
  if (r.rowCount === 0) throw new Error("No rows were found in this file");
  const ds = await build(input, r);
  await saveDataset(ds);
  invalidateList();
  return ds;
}

/** Import from a re-readable source (URL, cloud, connector, server folder). */
export async function importSource(input: ImportInput) {
  const prev = input.id ? await getDataset(input.id) : null;
  const { stream, format, hint } = await openSource(input.source);
  const r = tidy(input.source, await parseStream(stream, format, LIMITS, hint));
  if (r.rowCount === 0) throw new Error("No rows were found at this source");
  const ds = await build(input, r, prev);
  await saveDataset(ds);
  invalidateList();
  return ds;
}

const running = new Map<string, Promise<Dataset>>();

export async function refreshDataset(id: string): Promise<Dataset> {
  const busy = running.get(id);
  if (busy) return busy;
  const job = (async () => {
    const prev = await getDataset(id);
    if (!prev) throw new Error("Dataset not found");
    try {
      return await importSource({ id, name: prev.name, description: prev.description, category: prev.category, source: prev.source, refreshEveryMin: prev.refreshEveryMin });
    } catch (e) {
      // Keep the last good data; record the error so the UI can show it.
      const failed = { ...prev, error: e instanceof Error ? e.message : String(e), refreshedAt: new Date().toISOString() };
      await saveDataset(failed);
      invalidateList();
      throw e;
    }
  })().finally(() => running.delete(id));
  running.set(id, job);
  return job;
}

export function importCatalog(item: CatalogItem) {
  return importSource({
    id: item.id,
    name: item.name.en,
    description: item.description.en,
    category: item.category,
    refreshEveryMin: item.refreshEveryMin,
    source: { kind: item.kind, ref: item.ref, country: item.country },
  });
}

/** Re-import every dataset whose refresh interval has passed. Returns ids refreshed and failed. */
export async function refreshDue() {
  const done: string[] = [];
  const failed: { id: string; error: string }[] = [];
  for (const m of await listDatasets()) {
    if (!m.refreshEveryMin || m.source.kind === "upload") continue;
    if (Date.now() - Date.parse(m.refreshedAt) < m.refreshEveryMin * 60_000) continue;
    try {
      await refreshDataset(m.id);
      done.push(m.id);
    } catch (e) {
      failed.push({ id: m.id, error: e instanceof Error ? e.message : String(e) });
    }
  }
  return { done, failed };
}

/** First start with an empty store: import the starter pack in the background. */
export async function seedIfEmpty() {
  if ((await listDatasets()).length) return { seeded: [] as string[] };
  const seeded: string[] = [];
  for (const item of CATALOG.filter((c) => c.starter)) {
    try {
      await importCatalog(item);
      seeded.push(item.id);
    } catch (e) {
      console.warn(`[datasets] starter import ${item.id} failed:`, e instanceof Error ? e.message : e);
    }
  }
  return { seeded };
}
