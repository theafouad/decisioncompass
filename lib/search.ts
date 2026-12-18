// Server-only module (uses fs). Imported only from route handlers / server components.
import { STORE_ROOT } from "./storage";
import { db, supabaseEnabled } from "./supabase";
import { promises as fs } from "fs";
import path from "path";
import kb from "../data/kb.json";
import curated from "../data/curated.json";

export type Chunk = {
  id: string;
  doc: string;
  page: number;
  text: string;
  kind: string;
  curated?: boolean;
  userDoc?: { name: string };
};

export type Hit = Chunk & { score: number; snippet: string };

const STOP = new Set(
  "في من على الى إلى عن مع هذا هذه ذلك التي الذي التى الذى ان أن او أو ثم كما قد لا ما هو هي كان وقد حيث بين خلال نحو وفي ومن the of and to in for on a an is are by with at as from that this".split(" "),
);

/** English → Arabic retrieval glossary so English questions hit Arabic documents. */
const GLOSSARY: Record<string, string> = {
  interest: "الفوائد فائدة الفائدة",
  rate: "سعر أسعار",
  rates: "أسعار الفائدة",
  oil: "البترول النفط برنت برميل",
  brent: "برنت",
  petroleum: "البترول البترولية",
  fuel: "الوقود السولار البنزين",
  debt: "الدين المديونية",
  deficit: "العجز",
  revenue: "الإيرادات",
  revenues: "الإيرادات",
  tax: "الضرائب الضريبية",
  taxes: "الضرائب",
  subsidy: "الدعم",
  subsidies: "الدعم",
  wheat: "القمح",
  food: "الغذاء التموينية السلع",
  exchange: "سعر الصرف",
  dollar: "الدولار",
  inflation: "التضخم",
  growth: "النمو",
  climate: "المناخ المناخية",
  suez: "قناة السويس",
  canal: "قناة",
  budget: "الموازنة",
  external: "الخارجي الخارجية",
  domestic: "المحلي",
  risk: "المخاطر",
  risks: "المخاطر",
  gas: "الغاز",
  electricity: "الكهرباء",
  fertilizer: "الأسمدة",
  hedging: "التحوط",
  hedge: "التحوط",
  primary: "الأولي",
  surplus: "الفائض",
  wages: "الأجور",
  investment: "الاستثمارات",
  sustainability: "الاستدامة",
  service: "خدمة",
  bills: "أذون",
  bonds: "سندات",
  guarantees: "الضمانات",
  energy: "الطاقة",
  commodities: "السلع",
  imports: "الواردات",
  exports: "الصادرات",
  gdp: "الناتج المحلي",
};

export function normalizeAr(s: string) {
  return s
    .normalize("NFKC")
    .replace(/[ً-ْٰـ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ی/g, "ي")
    .replace(/ک/g, "ك")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .toLowerCase();
}

const sortKey = (w: string) => w.split("").sort().join("");

/**
 * Token keys. Arabic words also get an anagram key so text whose ligatures were
 * extracted in swapped order (a common Arabic-PDF defect, e.g. "املالية") still matches.
 */
function keys(word: string): string[] {
  if (!/[؀-ۿ]/.test(word)) return word.length > 1 ? [word] : [];
  let w = word;
  for (const p of ["وال", "بال", "فال", "كال", "لل", "ال"]) {
    if (w.startsWith(p) && w.length - p.length >= 2) {
      w = w.slice(p.length);
      break;
    }
  }
  const out = new Set<string>([sortKey(w)]);
  // swapped-ligature variant: "ا?ل…" → drop the article letters at positions 0 and 2
  if (word.length > 4 && word[0] === "ا" && word[2] === "ل") out.add(sortKey(word[1] + word.slice(3)));
  if (w.length > 4 && (w.endsWith("ات") || w.endsWith("ين") || w.endsWith("ون"))) out.add(sortKey(w.slice(0, -2)));
  if (w.length > 3 && w.endsWith("ه")) out.add(sortKey(w.slice(0, -1)));
  return [...out].filter((k) => k.length >= 2);
}

export function tokenize(text: string): string[] {
  const words = normalizeAr(text).match(/[؀-ۿ]+|[a-z]+|\d+(?:[.,]\d+)?/g) ?? [];
  const out: string[] = [];
  for (const w of words) {
    if (STOP.has(w)) continue;
    out.push(...keys(w));
  }
  return out;
}

function expandQuery(q: string) {
  const extra = (q.toLowerCase().match(/[a-z]+/g) ?? []).map((w) => GLOSSARY[w] ?? "").join(" ");
  return `${q} ${extra}`;
}

type Index = { chunks: Chunk[]; tf: Map<string, number>[]; len: number[]; df: Map<string, number>; avg: number };
let INDEX: Index | null = null;
let indexStamp = "";

const USER_KB = path.join(/*turbopackIgnore: true*/ STORE_ROOT, "user-kb.json");

let kbCache: { at: number; chunks: Chunk[] } | null = null;

export async function loadUserChunks(): Promise<Chunk[]> {
  if (supabaseEnabled) {
    // short cache: every search builds the index from these chunks, avoid a round-trip per query
    if (kbCache && Date.now() - kbCache.at < 5000) return kbCache.chunks;
    const rows = await db.select<{ chunks: Chunk[] }>("user_kb", "?id=eq.1&select=chunks");
    kbCache = { at: Date.now(), chunks: rows[0]?.chunks ?? [] };
    return kbCache.chunks;
  }
  try {
    return JSON.parse(await fs.readFile(USER_KB, "utf-8")) as Chunk[];
  } catch {
    return [];
  }
}

export async function saveUserChunks(chunks: Chunk[]) {
  if (supabaseEnabled) {
    await db.upsert("user_kb", { id: 1, chunks, updated_at: new Date().toISOString() });
    kbCache = null;
    INDEX = null;
    return;
  }
  await fs.mkdir(path.dirname(USER_KB), { recursive: true });
  await fs.writeFile(USER_KB, JSON.stringify(chunks), "utf-8");
  INDEX = null;
}

async function getIndex(): Promise<Index> {
  const user = await loadUserChunks();
  const stamp = String(user.length);
  if (INDEX && stamp === indexStamp) return INDEX;
  const chunks: Chunk[] = [...(curated as Chunk[]), ...(kb as Chunk[]), ...user];
  const tf: Map<string, number>[] = [];
  const len: number[] = [];
  const df = new Map<string, number>();
  for (const c of chunks) {
    const m = new Map<string, number>();
    const toks = tokenize(c.text);
    for (const t of toks) m.set(t, (m.get(t) ?? 0) + 1);
    for (const t of m.keys()) df.set(t, (df.get(t) ?? 0) + 1);
    tf.push(m);
    len.push(toks.length);
  }
  INDEX = { chunks, tf, len, df, avg: len.reduce((a, b) => a + b, 0) / Math.max(1, len.length) };
  indexStamp = stamp;
  return INDEX;
}

function snippet(text: string, qTokens: Set<string>, size = 320) {
  const words = text.split(/\s+/);
  let best = 0;
  let bestScore = -1;
  for (let i = 0; i < words.length; i += 6) {
    const win = words.slice(i, i + 40).join(" ");
    const s = tokenize(win).filter((t) => qTokens.has(t)).length;
    if (s > bestScore) {
      bestScore = s;
      best = i;
    }
  }
  const out = words.slice(best, best + 55).join(" ");
  return (best > 0 ? "… " : "") + (out.length > size ? out.slice(0, size) + " …" : out);
}

export async function search(query: string, opts: { k?: number; docs?: string[]; kind?: string } = {}): Promise<Hit[]> {
  const idx = await getIndex();
  const q = tokenize(expandQuery(query));
  if (!q.length) return [];
  const qset = new Set(q);
  const N = idx.chunks.length;
  const k1 = 1.4;
  const b = 0.7;
  const scored: { i: number; s: number }[] = [];
  idx.chunks.forEach((c, i) => {
    if (opts.docs && !opts.docs.includes(c.doc)) return;
    if (opts.kind && c.kind !== opts.kind) return;
    let s = 0;
    for (const t of qset) {
      const f = idx.tf[i].get(t);
      if (!f) continue;
      const n = idx.df.get(t) ?? 0;
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      s += (idf * f * (k1 + 1)) / (f + k1 * (1 - b + (b * idx.len[i]) / idx.avg));
    }
    if (s > 0) {
      if (c.curated) s *= 1.35; // verified transcriptions
      if (c.kind === "table") s *= 0.85;
      scored.push({ i, s });
    }
  });
  scored.sort((a, b2) => b2.s - a.s);
  const seen = new Set<string>();
  const out: Hit[] = [];
  for (const { i, s } of scored) {
    const c = idx.chunks[i];
    const key = `${c.doc}:${c.page}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ ...c, score: Math.round(s * 100) / 100, snippet: snippet(c.text, qset) });
    if (out.length >= (opts.k ?? 8)) break;
  }
  return out;
}

export async function kbStats() {
  const idx = await getIndex();
  const byDoc: Record<string, { chunks: number; pages: Set<number> }> = {};
  for (const c of idx.chunks) {
    const d = c.userDoc ? `user:${c.userDoc.name}` : c.doc;
    byDoc[d] ??= { chunks: 0, pages: new Set() };
    byDoc[d].chunks++;
    byDoc[d].pages.add(c.page);
  }
  return Object.fromEntries(Object.entries(byDoc).map(([k, v]) => [k, { chunks: v.chunks, pages: v.pages.size }]));
}
