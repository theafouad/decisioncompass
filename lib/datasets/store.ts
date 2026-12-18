/**
 * File-based dataset store. One JSON document per dataset under DATA_DIR (default <STORE_ROOT>/datasets),
 * written atomically (temp file + rename) so a crash never leaves a half-written dataset.
 * Point DATA_DIR at a mounted volume in production; the interface is small enough to swap for a database.
 */
import { promises as fs } from "fs";
import path from "path";
import type { Dataset, DatasetMeta } from "./types";
import { STORE_ROOT } from "../storage";

export const DATA_DIR = path.resolve(/*turbopackIgnore: true*/ process.env.DATA_DIR || path.join(STORE_ROOT, "datasets"));
const ID = /^[a-z0-9-]{3,64}$/;

const file = (id: string) => {
  if (!ID.test(id)) throw new Error("invalid dataset id");
  return path.join(DATA_DIR, `${id}.json`);
};

export async function saveDataset(ds: Dataset) {
  await fs.mkdir(/*turbopackIgnore: true*/ DATA_DIR, { recursive: true });
  const target = file(ds.id);
  const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(ds));
  await fs.rename(tmp, target);
}

export async function getDataset(id: string): Promise<Dataset | null> {
  try {
    return JSON.parse(await fs.readFile(file(id), "utf8")) as Dataset;
  } catch {
    return null;
  }
}

export async function deleteDataset(id: string) {
  await fs.rm(file(id), { force: true });
}

export function metaOf(ds: Dataset): DatasetMeta {
  const { series: _s, preview: _p, ...meta } = ds;
  void _s;
  void _p;
  return meta;
}

let listCache: { at: number; items: DatasetMeta[] } | null = null;
export function invalidateList() {
  listCache = null;
}

export async function listDatasets(): Promise<DatasetMeta[]> {
  if (listCache && Date.now() - listCache.at < 2000) return listCache.items;
  let names: string[] = [];
  try {
    names = (await fs.readdir(/*turbopackIgnore: true*/ DATA_DIR)).filter((n) => n.endsWith(".json"));
  } catch {
    return [];
  }
  const items: DatasetMeta[] = [];
  for (const n of names) {
    const ds = await getDataset(n.slice(0, -5));
    if (ds) items.push(metaOf(ds));
  }
  items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  listCache = { at: Date.now(), items };
  return items;
}
