import { execFile } from "child_process";
import { STORE_ROOT } from "@/lib/storage";
import { putObject, supabaseEnabled } from "@/lib/supabase";
import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { promisify } from "util";
import { loadUserChunks, saveUserChunks, type Chunk } from "@/lib/search";

const run = promisify(execFile);

function chunkText(text: string, doc: string, name: string, page = 1): Chunk[] {
  const out: Chunk[] = [];
  let buf = "";
  for (const ln of text.split(/\n/)) {
    if (buf.length + ln.length > 900 && buf) {
      out.push({ id: `${doc}-${out.length}`, doc, page, text: buf.trim(), kind: "text", userDoc: { name } });
      buf = "";
    }
    buf += ln.trim() + "\n";
  }
  if (buf.trim()) out.push({ id: `${doc}-${out.length}`, doc, page, text: buf.trim(), kind: "text", userDoc: { name } });
  return out;
}

async function pdfToPages(file: string): Promise<string[] | null> {
  try {
    const { stdout } = await run("pdftotext", ["-layout", file, "-"], { maxBuffer: 64 * 1024 * 1024 });
    return stdout.split("\f");
  } catch {
    return null; // poppler not installed
  }
}

export async function POST(req: Request) {
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return Response.json({ error: "no file" }, { status: 400 });
  const name = file.name;
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const doc = `u-${Date.now().toString(36)}`;
  const buf = Buffer.from(await file.arrayBuffer());

  // keep the original file: Supabase Storage when configured (persistent), otherwise the local store
  const safe = `${doc}-${name.replace(/[^\w.\-؀-ۿ]+/g, "_")}`;
  if (supabaseEnabled) {
    await putObject("uploads", `${doc}-${name.replace(/[^\w.\-]+/g, "_")}`, buf, file.type || undefined);
  } else {
    const dir = path.join(/*turbopackIgnore: true*/ STORE_ROOT, "uploads");
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, safe), buf);
  }

  let chunks: Chunk[] = [];
  if (["txt", "md", "csv", "json", "html"].includes(ext)) {
    chunks = chunkText(buf.toString("utf-8").normalize("NFKC"), doc, name);
  } else if (ext === "pdf") {
    const tmp = path.join(os.tmpdir(), `${doc}.pdf`);
    await fs.writeFile(tmp, buf);
    const pages = await pdfToPages(tmp);
    if (!pages) {
      return Response.json({
        ok: false,
        stored: true,
        error: "pdftotext-missing",
        message: "PDF stored. Install poppler (pdftotext) on the server or run `python scripts/ingest.py` to index it.",
      });
    }
    pages.forEach((p, k) => {
      const t = p.normalize("NFKC").replace(/[‎‏‪-‮]/g, "").trim();
      if (t.length > 60) chunks.push(...chunkText(t, doc, name, k + 1));
    });
  } else {
    return Response.json({ error: "unsupported", message: "Supported: PDF, TXT, MD, CSV, JSON, HTML" }, { status: 415 });
  }

  const existing = await loadUserChunks();
  await saveUserChunks([...existing, ...chunks]);
  return Response.json({ ok: true, doc, name, chunks: chunks.length, pages: new Set(chunks.map((c) => c.page)).size });
}

export async function GET(req: Request) {
  void req.url; // keep dynamic: reflects uploads at request time
  const user = await loadUserChunks();
  const docs: Record<string, { name: string; chunks: number }> = {};
  for (const c of user) {
    docs[c.doc] ??= { name: c.userDoc?.name ?? c.doc, chunks: 0 };
    docs[c.doc].chunks++;
  }
  return Response.json({ docs: Object.entries(docs).map(([id, v]) => ({ id, ...v })) });
}
