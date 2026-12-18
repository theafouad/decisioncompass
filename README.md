# بوصلة القرار — Decision Compass

نظام ذكي لدعم قرار وزارة المالية المصرية: يستقبل التقارير والدراسات (عربي/إنجليزي)، ويبني قاعدة معرفة قابلة للبحث، ويُخرج تقارير ولوحات مؤشرات ثنائية اللغة قابلة للتحرير.

An AI-assisted decision-support system for Egypt's Ministry of Finance: ingests Arabic/English reports, builds a searchable knowledge base, and produces bilingual, editable reports and early-warning dashboards.

## التشغيل / Run

```bash
npm install
npm run dev          # http://localhost:3000  →  /ar  أو  /en
```

Optional — full AI rewriting, regeneration and Q&A (`.env.local`):

```
ANTHROPIC_API_KEY=sk-ant-...
CLAUDE_MODEL=claude-sonnet-5-5
```

Without a key the app runs in **local mode**: deterministic report templates, conservative local rephrase/shorten, evidence-based expansion and extractive answers. No numbers are ever invented.

## ما الذي يحتويه / What's inside

| Area | Route | Notes |
|---|---|---|
| Home | `/[lang]` | **Compass hero**: a live needle showing the estimated extra pressure on the deficit (steady / watch / danger), with 3 simple actions. **Tabs** (deep-linkable `#overview`, `#live`, `#data`, `#analytics`): budget KPIs and top alerts, live indicator tiles, the data hub, and smart analytics |
| Data hub | home `#data` | Import **big files** (CSV / TSV / JSON / NDJSON, streamed, millions of rows — tested 3M rows / 126MB in ~8s), **links** (https, `s3://`, `gs://`, Google Sheets / Drive, Dropbox, OneDrive, GitHub; optional auto-refresh hourly / 6h / daily), **ready sources** (World Bank Egypt since 1960, FRED history since the 1960s–80s) and a **server folder** (`IMPORT_DIR`, e.g. a mounted data-lake export). Auto-detects delimiter, dates (ISO, dd/mm/yyyy, quarters, years), Arabic digits, `(5)` negatives and a grouping column |
| Smart analytics | home `#analytics` | Simple, explainable AI: damped Holt forecast with auto-tuned smoothing and ~80% band, back-test vs “no change”, robust outlier detection, regime-change detection, trend strength (R²) and correlation between any two series — explained in plain Arabic/English |
| Reports studio | `/[lang]/reports` | 5 analytical templates + custom topic briefs. Per-section and per-paragraph **rephrase / shorten / expand / regenerate / custom instruction**, manual edit, notes, undo, reorder, add/delete sections, export Markdown / Word / PDF. Autosaved in the browser. |
| Interest early warning | `/[lang]/dashboards/interest` | Official FS sensitivities (+1pp ⇒ +EGP 120bn; +1 EGP ⇒ +EGP 5bn), alert matrix, leading indicators |
| Oil & budget | `/[lang]/dashboards/oil` | Brent vs $75 assumption, hedging, pass-through, FX |
| Markets monitor | `/[lang]/markets` | Brent, wheat, EU gas, UST10Y, Fed Funds (IMF/Fed via FRED) with thresholds. **Live**: `/api/market` pulls FRED's free public CSV (no API key), cached 10 min; pages auto-refresh every 5 min, with a manual refresh and fallback to the bundled snapshot |
| Live alert centre | `/[lang]/alerts` | Live ticker on every page; alert engine compares global markets and USD/EGP with budget assumptions, estimates the deficit impact (oil: press estimate; FX: official FS p.93 sensitivity), and notifies on new / escalated / recovered alerts via a bell, toasts and optional desktop notifications. Refreshes every minute |
| Knowledge library | `/[lang]/library` | Bilingual search (BM25 + Arabic normalisation + EN→AR glossary), upload PDF/TXT/MD/CSV |
| Ask | `/[lang]/ask` | Sourced answers; convert any answer into an editable report |

## الإنتاج / Production

```bash
cp .env.example .env.local      # then adjust
npm run build
cp -r public .next/standalone/ && cp -r .next/static .next/standalone/.next/
node .next/standalone/server.js # PORT=3000 by default
```

```bash
docker build -t decision-compass .
docker run -p 3000:3000 -v dc-data:/data --env-file .env.local decision-compass
```

* `output: "standalone"`, security headers, non-root container, `HEALTHCHECK` on **`/api/health`** (`?deep` adds dataset counts).
* Datasets are stored as JSON files under `DATA_DIR` (default `$DATA_ROOT/datasets`; mount a volume). On Vercel the default is `/tmp`, which is per-instance and not persistent — set `SUPABASE_URL` and `SUPABASE_SECRET_KEY` to store datasets, the user knowledge base and uploads in Supabase instead (schema in `supabase/migrations/`; `/api/health` reports `storageBackend`). Starter pack is imported on first start; due datasets are re-imported every 5 minutes in-process, or call `POST /api/datasets/refresh-due` with `Authorization: Bearer $CRON_SECRET` from an external scheduler (serverless hosts).
* Set `DATA_ADMIN_TOKEN` to require a token for adding / updating / deleting data. Link imports block private and cloud-metadata addresses (SSRF) unless `ALLOW_PRIVATE_IMPORTS=1` (for on-prem sources).
* Outbound hosts needed: `fred.stlouisfed.org`, `api.worldbank.org`, `open.er-api.com` (+ any link you import). Without them the app falls back to bundled snapshots.
* All variables are documented in `.env.example`.

## البيانات / Data

* `data/kb.json` — generated by `python scripts/ingest.py` from `../../pdf` (requires `pdftotext`). Pages with broken Arabic font encoding are skipped automatically.
* `data/curated.json` — hand-verified transcriptions of the Financial Statement's Fiscal Risks chapter (PDF pp. 88–94), whose text layer is unusable.
* `lib/data/budget.ts` — structured figures from the Analytical Statement (Table 1, interest, subsidies), the Budget Circular (macro assumptions) and the Financial Statement (sensitivities), each with source + page.
* `lib/data/market.ts` — monthly snapshot from FRED (IMF primary commodity prices, Federal Reserve), used offline.
* `lib/data/live.ts` — live fetch of the same FRED series plus daily Brent / 10Y / Fed Funds readings, and USD/EGP from ExchangeRate-API's free open endpoint. The server must be able to reach `fred.stlouisfed.org` and `open.er-api.com`; without them it falls back to the snapshot (USD/EGP shows as unavailable).
* `lib/datasets/` — streaming parser, store, URL normalisation + SSRF guard, catalog and import service; `lib/analytics.ts` — the analytics engine.
* `lib/etl/` — database ETL: connectors (PostgreSQL/Supabase, MySQL/MariaDB, SQL Server, Oracle thin mode, SQLite), a read-only SQL guard, AES-256-GCM password encryption (`ETL_SECRET`), the pipeline engine (extract from several databases → join on a key, optionally by day/month/year → transforms → load into a dataset that refreshes on schedule) and run history. UI at `/[lang]/data`. With Supabase, run `supabase/migrations/20261219000000_etl_documents.sql` first. Queries are SELECT-only, run in read-only transactions where supported, and should use a SELECT-only database user.
* `lib/alerts.ts` — alert rules and fiscal-impact estimates; `lib/notify-client.ts` — notification history and preferences (stored in the browser).
* `kar.pdf` in the PDF folder is unrelated and is not ingested.

## ملاحظات منهجية / Method notes

* The oil cost coefficient (EGP 4.5bn per $1/bbl) is a press estimate — the Financial Statement publishes no official oil sensitivity. It is editable in the dashboard.
* Deficit ratios use implied GDP ≈ EGP 24.5tn (overall deficit ÷ 4.9%). The FS quotes 5.1% / 5.4% deficits for +1/+2pp, consistent with ~50% in-year pass-through; the dashboard exposes this as a parameter.
* The tool supports — it does not replace — the responsible official.
