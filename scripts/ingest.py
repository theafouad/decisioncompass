#!/usr/bin/env python3
"""
بوصلة القرار — Knowledge-base ingestion
Extracts text page-by-page from the PDFs in ../../pdf (or a folder passed as argv[1]),
normalises Arabic presentation forms, drops pages whose text layer is unusable,
chunks the rest and writes data/kb.json.

Requires `pdftotext` (poppler-utils).  Usage:
    python scripts/ingest.py            # default ../../pdf
    python scripts/ingest.py D:/reports  # any folder of PDFs
"""
import json, os, re, subprocess, sys, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
PDF_DIR = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "..", "..", "pdf")
OUT = os.path.join(ROOT, "data", "kb.json")

# Known documents get stable ids; any other PDF in the folder is ingested with a slug id.
KNOWN = {
    "albyan_almaly": "fs",
    "albyan_althlyla": "as",
    "albyan_alihsaya": "ss",
    "mnshwr_iedad_almwaznt": "bc",
    "tqryr_en_almkhatr_almalyt": "cr",
}
SKIP = {"kar.pdf"}  # unrelated file found in the folder

COMMON = set(
    "في من على إلى الى أن ان التي الذي عن مع هذا هذه العام المالي الموازنة الدولة نحو مليار جنيه "
    "خلال وذلك كما بين الناتج المحلي العامة".split()
)


def norm(t: str) -> str:
    t = unicodedata.normalize("NFKC", t)
    t = re.sub("[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufffd\uf0b7\uf0d8\uf0fc\uf0a7]", "", t)
    t = t.translate(str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789"))
    t = re.sub(r"[ \t]+", " ", t)
    t = re.sub(r"\n\s*\n+", "\n", t)
    return t.strip()


def doc_id(fn: str) -> str:
    for k, v in KNOWN.items():
        if fn.startswith(k):
            return v
    return re.sub(r"[^a-z0-9]+", "-", fn.lower().rsplit(".", 1)[0])[:40]


def main():
    chunks, stats = [], {}
    for fn in sorted(os.listdir(PDF_DIR)):
        if not fn.lower().endswith(".pdf") or fn in SKIP:
            continue
        did = doc_id(fn)
        raw = subprocess.run(["pdftotext", "-layout", os.path.join(PDF_DIR, fn), "-"],
                             capture_output=True).stdout.decode("utf-8", "ignore")
        pages = raw.split("\f")
        kept = 0
        for i, p in enumerate(pages):
            t = norm(p)
            if len(t) < 80:
                continue
            toks = re.findall(r"[\u0600-\u06FF]+", t)
            quality = sum(1 for w in toks if w in COMMON) / max(1, len(toks))
            numeric = len(re.findall(r"\d", t)) / max(1, len(t))
            if quality < 0.06 and numeric < 0.15:
                continue  # broken font mapping — text layer unusable
            kept += 1
            kind = "table" if numeric > 0.15 else "text"
            buf = ""
            for ln in t.split("\n"):
                if len(buf) + len(ln) > 900 and buf:
                    chunks.append({"id": f"{did}-p{i+1}-{len(chunks)}", "doc": did, "page": i + 1,
                                   "text": buf.strip(), "kind": kind})
                    buf = ""
                buf += ln.strip() + "\n"
            if buf.strip():
                chunks.append({"id": f"{did}-p{i+1}-{len(chunks)}", "doc": did, "page": i + 1,
                               "text": buf.strip(), "kind": kind})
        stats[did] = {"file": fn, "pages": len(pages), "kept": kept}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(chunks, f, ensure_ascii=False)
    with open(os.path.join(ROOT, "data", "kb-stats.json"), "w", encoding="utf-8") as f:
        json.dump(stats, f, ensure_ascii=False, indent=1)
    print(json.dumps(stats, ensure_ascii=False, indent=1))
    print(f"{len(chunks)} chunks -> {OUT}")


if __name__ == "__main__":
    main()
