/**
 * Tiny document store for ETL configuration (connections, pipelines, run history). Server-only.
 * Supabase table `app_docs` (collection, id, doc) when configured, otherwise one JSON file per document
 * under <STORE_ROOT>/etl/<collection>/, written atomically.
 */
import { promises as fs } from "fs";
import path from "path";
import { STORE_ROOT } from "../storage";
import { db, supabaseEnabled } from "../supabase";

export type Collection = "etl_connections" | "etl_pipelines" | "etl_runs";
const ID = /^[a-z0-9-]{3,80}$/;
const ROOT = path.join(/*turbopackIgnore: true*/ STORE_ROOT, "etl");

function file(col: Collection, id: string) {
  if (!ID.test(id)) throw new Error("invalid id");
  return path.join(ROOT, col, `${id}.json`);
}

/** Turn "table not found" from Supabase into a fix the operator can act on. */
async function sb<T>(job: () => Promise<T>): Promise<T> {
  try {
    return await job();
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e);
    if (/app_docs/.test(m) && /PGRST205|42P01|does not exist|schema cache/.test(m))
      throw new Error("The ETL table is missing in Supabase. Run supabase/migrations/20261219000000_etl_documents.sql in the Supabase SQL editor.");
    throw e;
  }
}

export const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export async function putDoc<T extends { id: string }>(col: Collection, doc: T) {
  if (supabaseEnabled) {
    file(col, doc.id);
    await sb(() => db.upsert("app_docs", { collection: col, id: doc.id, doc, updated_at: new Date().toISOString() }));
    return;
  }
  const target = file(col, doc.id);
  await fs.mkdir(/*turbopackIgnore: true*/ path.dirname(target), { recursive: true });
  const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(doc));
  await fs.rename(tmp, target);
}

export async function getDoc<T>(col: Collection, id: string): Promise<T | null> {
  if (!ID.test(id)) return null;
  if (supabaseEnabled) {
    const rows = await sb(() => db.select<{ doc: T }>("app_docs", `?collection=eq.${col}&id=eq.${id}&select=doc`));
    return rows[0]?.doc ?? null;
  }
  try {
    return JSON.parse(await fs.readFile(file(col, id), "utf8")) as T;
  } catch {
    return null;
  }
}

export async function listDocs<T>(col: Collection, limit = 500): Promise<T[]> {
  if (supabaseEnabled) {
    const rows = await sb(() => db.select<{ doc: T }>("app_docs", `?collection=eq.${col}&select=doc&order=updated_at.desc&limit=${limit}`));
    return rows.map((r) => r.doc);
  }
  const dir = path.join(ROOT, col);
  let names: string[] = [];
  try {
    names = (await fs.readdir(/*turbopackIgnore: true*/ dir)).filter((n) => n.endsWith(".json"));
  } catch {
    return [];
  }
  const docs = await Promise.all(
    names.map(async (n) => {
      try {
        const full = path.join(dir, n);
        const [raw, st] = await Promise.all([fs.readFile(full, "utf8"), fs.stat(full)]);
        return { doc: JSON.parse(raw) as T, t: st.mtimeMs };
      } catch {
        return null;
      }
    }),
  );
  return docs
    .filter((d): d is { doc: T; t: number } => !!d)
    .sort((a, b) => b.t - a.t)
    .slice(0, limit)
    .map((d) => d.doc);
}

export async function deleteDoc(col: Collection, id: string) {
  if (!ID.test(id)) return;
  if (supabaseEnabled) {
    await sb(() => db.remove("app_docs", `?collection=eq.${col}&id=eq.${id}`));
    return;
  }
  await fs.rm(file(col, id), { force: true });
}
