/**
 * Streaming parser for large tabular data (CSV / TSV / JSON / NDJSON).
 * Memory stays bounded: rows are folded into per-date aggregates and column statistics as they
 * arrive, so a multi-gigabyte file costs O(distinct dates × numeric columns), not O(rows).
 */
import type { Column, ColumnType, DataSeries, Format, SeriesPoint } from "./types";

export type ParseResult = {
  columns: Column[];
  dateColumn?: string;
  groupColumn?: string;
  rowCount: number;
  truncated: boolean;
  bytes: number;
  series: DataSeries[];
  preview: Record<string, string>[];
};

export type ParseOptions = { maxRows?: number; maxBytes?: number; maxSeries?: number };

const SAMPLE = 1000;
const PREVIEW = 20;
const AR_DIGITS = /[٠-٩]/g;

/** "1,234.5", "(12)", "12%", "٣٫٥", "$ 4,000" → number; anything else → NaN. */
export function toNumber(raw: string): number {
  let s = raw.trim();
  if (!s) return NaN;
  s = s.replace(AR_DIGITS, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/٫/g, ".").replace(/٬/g, ",");
  let neg = false;
  if (/^\(.*\)$/.test(s)) {
    neg = true;
    s = s.slice(1, -1);
  }
  s = s.replace(/[%$€£¥\s]|EGP|USD|ج\.م/gi, "").replace(/,(?=\d{3}(\D|$))/g, "");
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return NaN;
  const v = Number(s);
  return neg ? -v : v;
}

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const pad = (n: number) => String(n).padStart(2, "0");
const ok = (y: number, m: number, d: number) => y >= 1800 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= 31;

/** Normalise common date spellings to YYYY-MM-DD; null when it is not a date. */
export function toDate(raw: string): string | null {
  const s = raw.trim().replace(AR_DIGITS, (d) => String(d.charCodeAt(0) - 0x0660));
  if (!s || s.length > 40) return null;
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/);
  if (m && ok(+m[1], +m[2], +m[3])) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/); // day-first, as used in Egypt
  if (m && ok(+m[3], +m[2], +m[1])) return `${m[3]}-${pad(+m[2])}-${pad(+m[1])}`;
  m = s.match(/^(\d{4})[-/.](\d{1,2})$/);
  if (m && ok(+m[1], +m[2], 1)) return `${m[1]}-${pad(+m[2])}-01`;
  m = s.match(/^(\d{4})[-\s]?Q([1-4])$/i);
  if (m) return `${m[1]}-${pad((+m[2] - 1) * 3 + 1)}-01`;
  m = s.match(/^(\d{4})M(\d{1,2})$/i);
  if (m && ok(+m[1], +m[2], 1)) return `${m[1]}-${pad(+m[2])}-01`;
  m = s.match(/^(\d{4})$/);
  if (m && ok(+m[1], 1, 1)) return `${m[1]}-01-01`;
  m = s.match(/^([A-Za-z]{3})[a-z]*[\s-](\d{4})$/);
  if (m && MONTHS[m[1].toLowerCase()]) return `${m[2]}-${pad(MONTHS[m[1].toLowerCase()])}-01`;
  return null;
}

type Acc = { sum: number; n: number };
type Welford = { n: number; mean: number; m2: number; min: number; max: number };

class Aggregator {
  rows = 0;
  truncated = false;
  private sample: Record<string, string>[] = [];
  private header: string[] = [];
  private types: Record<string, ColumnType> = {};
  private filled: Record<string, number> = {};
  private stats: Record<string, Welford> = {};
  private dateCol?: string;
  private groupCol?: string;
  private numeric: string[] = [];
  private buckets = new Map<string, Map<string, Acc>>(); // seriesKey → date → acc
  private seriesInfo = new Map<string, { column: string; group?: string }>();
  preview: Record<string, string>[] = [];
  private decided = false;

  constructor(private opts: Required<ParseOptions>) {}

  push(row: Record<string, string>) {
    if (this.rows >= this.opts.maxRows) {
      this.truncated = true;
      return false;
    }
    this.rows++;
    for (const k of Object.keys(row)) if (!this.header.includes(k)) this.header.push(k);
    if (this.preview.length < PREVIEW) this.preview.push(row);
    if (!this.decided) {
      this.sample.push(row);
      if (this.sample.length >= SAMPLE) this.decide();
      return true;
    }
    this.fold(row);
    return true;
  }

  private decide() {
    this.decided = true;
    const scores = this.header.map((h) => {
      const vals = this.sample.map((r) => r[h] ?? "").filter((v) => v.trim() !== "");
      const nums = vals.filter((v) => !Number.isNaN(toNumber(v))).length;
      const dates = vals.filter((v) => toDate(v) !== null).length;
      const distinct = new Set(vals).size;
      return { h, vals: vals.length, nums, dates, distinct };
    });
    const nameHint = (h: string) => /date|time|period|year|month|day|تاريخ|سنة|شهر|فترة/i.test(h);
    // Date column: mostly parseable as dates; prefer a named one; a bare-year column counts only if named.
    const dateCand = scores
      .filter((s) => s.vals > 0 && s.dates / s.vals >= 0.9 && (nameHint(s.h) || s.nums / s.vals < 0.9))
      .sort((a, b) => Number(nameHint(b.h)) - Number(nameHint(a.h)));
    this.dateCol = dateCand[0]?.h;
    for (const s of scores) {
      this.types[s.h] = s.h === this.dateCol ? "date" : s.vals > 0 && s.nums / s.vals >= 0.9 ? "number" : "text";
    }
    this.numeric = this.header.filter((h) => this.types[h] === "number");
    // Long-format data: split series by one small categorical column (e.g. country, sector).
    const group = scores.filter((s) => this.types[s.h] === "text" && s.distinct >= 2 && s.distinct <= 12 && s.vals >= this.sample.length * 0.9);
    if (this.dateCol && group.length) this.groupCol = group.sort((a, b) => a.distinct - b.distinct)[0].h;
    for (const r of this.sample) this.fold(r);
    this.sample = [];
  }

  private fold(row: Record<string, string>) {
    for (const h of this.header) {
      const v = row[h];
      if (v != null && v.trim() !== "") this.filled[h] = (this.filled[h] ?? 0) + 1;
    }
    const date = this.dateCol ? toDate(row[this.dateCol] ?? "") : null;
    const group = this.groupCol ? (row[this.groupCol] ?? "").trim() || "—" : undefined;
    for (const h of this.numeric) {
      const x = toNumber(row[h] ?? "");
      if (Number.isNaN(x)) continue;
      const w = (this.stats[h] ??= { n: 0, mean: 0, m2: 0, min: Infinity, max: -Infinity });
      w.n++;
      const d = x - w.mean;
      w.mean += d / w.n;
      w.m2 += d * (x - w.mean);
      if (x < w.min) w.min = x;
      if (x > w.max) w.max = x;
      if (!date) continue;
      const key = group ? `${h}::${group}` : h;
      let b = this.buckets.get(key);
      if (!b) {
        if (this.buckets.size >= this.opts.maxSeries) continue;
        b = new Map();
        this.buckets.set(key, b);
        this.seriesInfo.set(key, { column: h, group });
      }
      const a = b.get(date) ?? { sum: 0, n: 0 };
      a.sum += x;
      a.n++;
      b.set(date, a);
    }
  }

  finish(bytes: number): ParseResult {
    if (!this.decided) this.decide();
    const columns: Column[] = this.header.map((h) => {
      const w = this.stats[h];
      return {
        name: h,
        type: this.types[h] ?? "text",
        filled: this.filled[h] ?? 0,
        stats: w && w.n ? { min: w.min, max: w.max, mean: w.mean, std: w.n > 1 ? Math.sqrt(w.m2 / (w.n - 1)) : 0 } : undefined,
      };
    });
    const series: DataSeries[] = [...this.buckets.entries()].map(([key, b]) => {
      const info = this.seriesInfo.get(key)!;
      const points: SeriesPoint[] = [...b.entries()]
        .sort(([a], [c]) => (a < c ? -1 : 1))
        .map(([date, a]) => ({ date, sum: a.sum, n: a.n, mean: a.sum / a.n }));
      return { key, column: info.column, group: info.group, name: info.group ? `${info.column} · ${info.group}` : info.column, points };
    });
    return { columns, dateColumn: this.dateCol, groupColumn: this.groupCol, rowCount: this.rows, truncated: this.truncated, bytes, series, preview: this.preview };
  }
}

/** Incremental CSV tokenizer: handles quotes, escaped quotes and newlines inside quotes across chunks. */
class CsvTokenizer {
  private field = "";
  private row: string[] = [];
  private inQuotes = false;
  private quotePending = false;
  constructor(private delim: string, private onRow: (r: string[]) => boolean) {}

  write(text: string) {
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (this.quotePending) {
        this.quotePending = false;
        if (c === '"') {
          this.field += '"';
          continue;
        }
        this.inQuotes = false;
      }
      if (this.inQuotes) {
        if (c === '"') this.quotePending = true;
        else this.field += c;
        continue;
      }
      if (c === '"' && this.field === "") this.inQuotes = true;
      else if (c === this.delim) {
        this.row.push(this.field);
        this.field = "";
      } else if (c === "\n") {
        if (!this.endRow()) return false;
      } else if (c !== "\r") this.field += c;
    }
    return true;
  }
  private endRow() {
    this.row.push(this.field);
    this.field = "";
    const r = this.row;
    this.row = [];
    if (r.length === 1 && r[0] === "") return true; // blank line
    return this.onRow(r);
  }
  end() {
    if (this.field !== "" || this.row.length) this.endRow();
  }
}

export function sniffFormat(head: string, hint?: string): Format {
  const h = (hint ?? "").toLowerCase();
  if (/ndjson|jsonl/.test(h)) return "ndjson";
  if (/json/.test(h)) {
    const t = head.trimStart();
    return t.startsWith("{") && /}\s*\n\s*{/.test(t) ? "ndjson" : "json";
  }
  if (/tsv|tab-separated/.test(h)) return "tsv";
  if (/csv|comma-separated|text\/plain/.test(h)) return head.split("\n")[0].includes("\t") && !head.split("\n")[0].includes(",") ? "tsv" : "csv";
  const t = head.trimStart();
  if (t.startsWith("[")) return "json";
  if (t.startsWith("{")) return /}\s*\n\s*{/.test(t) ? "ndjson" : "json";
  const first = head.split("\n")[0];
  return (first.match(/\t/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? "tsv" : "csv";
}

function flatten(o: unknown, prefix = "", out: Record<string, string> = {}, depth = 0): Record<string, string> {
  if (o && typeof o === "object" && !Array.isArray(o) && depth < 2) {
    for (const [k, v] of Object.entries(o as Record<string, unknown>)) flatten(v, prefix ? `${prefix}.${k}` : k, out, depth + 1);
  } else if (prefix) out[prefix] = o == null ? "" : typeof o === "object" ? JSON.stringify(o) : String(o);
  return out;
}

/** Find the array of records in a JSON document (root array, or the largest array property). */
function recordsOf(doc: unknown): unknown[] {
  if (Array.isArray(doc)) {
    // World Bank style: [meta, rows]
    if (doc.length === 2 && !Array.isArray(doc[0]) && Array.isArray(doc[1])) return doc[1];
    return doc;
  }
  if (doc && typeof doc === "object") {
    let best: unknown[] = [];
    for (const v of Object.values(doc as Record<string, unknown>)) {
      const arr = Array.isArray(v) ? v : v && typeof v === "object" ? recordsOf(v) : [];
      if (arr.length > best.length) best = arr;
    }
    return best;
  }
  return [];
}

const MAX_JSON_BYTES = 256 * 1024 * 1024; // whole-document JSON must fit in memory; use NDJSON/CSV beyond this

export async function parseStream(stream: ReadableStream<Uint8Array>, format: Format | "auto", opts: ParseOptions = {}, hint?: string): Promise<ParseResult> {
  const o: Required<ParseOptions> = { maxRows: opts.maxRows ?? 5_000_000, maxBytes: opts.maxBytes ?? 1024 * 1024 * 1024, maxSeries: opts.maxSeries ?? 60 };
  const agg = new Aggregator(o);
  const reader = stream.getReader();
  const dec = new TextDecoder("utf-8");
  let bytes = 0;
  let fmt: Format | null = format === "auto" ? null : format;
  let headBuf = "";
  let stop = false;

  let csv: CsvTokenizer | null = null;
  let header: string[] | null = null;
  let jsonText = "";
  let ndBuf = "";

  const onCsvRow = (r: string[]) => {
    if (!header) {
      header = r.map((h, k) => h.replace(/^\uFEFF/, "").trim() || `column_${k + 1}`);
      return true;
    }
    const rec: Record<string, string> = {};
    header.forEach((h, k) => (rec[h] = r[k] ?? ""));
    return agg.push(rec);
  };
  const feed = (text: string) => {
    if (!fmt) return;
    if (fmt === "csv" || fmt === "tsv") {
      csv ??= new CsvTokenizer(fmt === "tsv" ? "\t" : sniffDelim(text), onCsvRow);
      if (!csv.write(text)) stop = true;
    } else if (fmt === "ndjson") {
      ndBuf += text;
      let nl: number;
      while ((nl = ndBuf.indexOf("\n")) >= 0) {
        const line = ndBuf.slice(0, nl).trim();
        ndBuf = ndBuf.slice(nl + 1);
        if (!line) continue;
        try {
          if (!agg.push(flatten(JSON.parse(line)))) {
            stop = true;
            return;
          }
        } catch {
          /* skip malformed line */
        }
      }
    } else {
      jsonText += text;
      if (jsonText.length > MAX_JSON_BYTES) throw new Error("JSON document too large: convert it to NDJSON or CSV");
    }
  };

  while (!stop) {
    const { value, done } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > o.maxBytes) {
      agg.truncated = true;
      break;
    }
    const text = dec.decode(value, { stream: true });
    if (!fmt) {
      headBuf += text;
      if (headBuf.length < 4096) continue;
      fmt = sniffFormat(headBuf, hint);
      feed(headBuf);
      headBuf = "";
    } else feed(text);
  }
  await reader.cancel().catch(() => {});
  const tail = dec.decode();
  if (!fmt) {
    fmt = sniffFormat(headBuf + tail, hint);
    feed(headBuf + tail);
  } else if (tail) feed(tail);

  if (!stop) {
    if (fmt === "csv" || fmt === "tsv") (csv as CsvTokenizer | null)?.end();
    else if (fmt === "ndjson") feed("\n");
    else if (fmt === "json") {
      const doc = JSON.parse(jsonText || "null");
      for (const r of recordsOf(doc)) if (!agg.push(flatten(r))) break;
    }
  } else agg.truncated = true;
  return agg.finish(bytes);
}

function sniffDelim(text: string) {
  const first = text.split("\n")[0] ?? "";
  const counts = [",", ";", "\t", "|"].map((d) => [d, first.split(d).length - 1] as const);
  return counts.sort((a, b) => b[1] - a[1])[0][1] > 0 ? counts[0][0] : ",";
}
