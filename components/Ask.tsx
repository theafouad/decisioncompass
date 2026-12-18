"use client";

import Link from "next/link";
import { useState } from "react";
import { sourceById } from "@/lib/data/sources";
import type { Locale } from "@/lib/i18n";

type Fact = { id: string; text: string; cite: { source: string; page?: number } };
type Hit = { id: string; doc: string; page: number; snippet: string; curated?: boolean; userDoc?: { name: string } };
type Turn = { q: string; mode?: string; answer?: string; facts?: Fact[]; hits?: Hit[]; loading?: boolean };

const EXAMPLES = {
  ar: [
    "ما أثر ارتفاع سعر الفائدة 1% على العجز الكلي؟",
    "كم تبلغ مدفوعات الفوائد الخارجية وما حساسيتها لسعر الصرف؟",
    "ما افتراض سعر البترول في الموازنة وهل هناك تحوط؟",
    "ما أثر تراجع إيرادات قناة السويس على الخزانة؟",
    "ما أبرز المخاطر المالية المرتبطة بالتغيرات المناخية؟",
  ],
  en: [
    "What is the effect of a 1% rate increase on the overall deficit?",
    "How large is external interest and how sensitive is it to the exchange rate?",
    "What oil price does the budget assume and is there hedging?",
    "How would lower Suez Canal revenue affect the treasury?",
    "What are the main climate-related fiscal risks?",
  ],
};

export function Ask({ lang }: { lang: Locale }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const [q, setQ] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);

  async function ask(question: string) {
    if (!question.trim()) return;
    setQ("");
    setTurns((t) => [{ q: question, loading: true }, ...t]);
    const j = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ q: question, lang }) }).then((r) => r.json());
    setTurns((t) => [{ q: question, ...j }, ...t.slice(1)]);
  }

  const srcLabel = (c: { source: string; page?: number }) => `${sourceById(c.source)?.title[lang] ?? c.source}${c.page ? ` — ${A("ص", "p.")}${c.page}` : ""}`;

  return (
    <div className="space-y-6">
      <section className="card p-5">
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            ask(q);
          }}
        >
          <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={A("اكتب سؤالك…", "Type your question…")} />
          <button className="btn btn-primary justify-center" disabled={!q.trim()}>
            {A("اسأل", "Ask")}
          </button>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          {EXAMPLES[lang].map((e) => (
            <button key={e} className="chip max-w-full whitespace-normal text-start leading-snug hover:border-brand hover:text-brand" onClick={() => ask(e)}>
              {e}
            </button>
          ))}
        </div>
      </section>

      {turns.map((t, k) => (
        <section key={k} className="card space-y-4 p-5">
          <div className="flex items-start gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-soft text-sm text-brand">؟</span>
            <h2 className="pt-1 font-semibold leading-relaxed">{t.q}</h2>
          </div>
          {t.loading ? (
            <div className="flex items-center gap-2 text-sm text-muted">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand border-t-transparent" />
              {A("جارٍ البحث في قاعدة المعرفة…", "Searching the knowledge base…")}
            </div>
          ) : (
            <>
              {t.answer && <div className="prose-report whitespace-pre-line text-[15px] leading-loose">{t.answer}</div>}
              {!t.answer && (
                <p className="rounded-lg bg-bg p-3 text-xs text-muted">
                  {A(
                    "إجابة استخلاصية: أبرز المؤشرات والمقتطفات المطابقة. فعّل مفتاح الذكاء الاصطناعي للحصول على إجابة سردية مُركّبة.",
                    "Extractive answer: the best-matching indicators and excerpts. Enable the AI key for a synthesised narrative answer.",
                  )}
                </p>
              )}
              {!!t.facts?.length && (
                <div>
                  <div className="mb-2 text-xs font-semibold text-muted">{A("مؤشرات مهيكلة", "Structured indicators")}</div>
                  <ul className="space-y-2">
                    {t.facts.map((f) => (
                      <li key={f.id} className="rounded-lg border border-line p-3 text-sm leading-relaxed">
                        {f.text}
                        <div className="mt-1 text-xs text-muted">{srcLabel(f.cite)}</div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {!!t.hits?.length && (
                <div>
                  <div className="mb-2 text-xs font-semibold text-muted">{A("مقتطفات من الوثائق", "Document excerpts")}</div>
                  <div className="space-y-2">
                    {t.hits.slice(0, t.answer ? 4 : 6).map((h) => (
                      <div key={h.id} className="rounded-lg border border-line p-3">
                        <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-brand">{h.userDoc?.name ?? sourceById(h.doc)?.title[lang] ?? h.doc}</span>
                          <span className="chip">
                            {A("ص", "p.")}
                            {h.page}
                          </span>
                          {h.curated && <span className="chip status-good">{A("محقق", "Verified")}</span>}
                        </div>
                        <p className="text-sm leading-loose" dir="auto">
                          {h.snippet}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex gap-2">
                <Link className="btn btn-sm" href={`/${lang}/reports/custom#topic=${encodeURIComponent(t.q)}`}>
                  {A("اجعله تقريراً", "Make a report")}
                </Link>
              </div>
            </>
          )}
        </section>
      ))}
    </div>
  );
}
