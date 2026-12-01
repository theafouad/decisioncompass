import { aiEnabled, claude } from "@/lib/ai";
import { matchFacts } from "@/lib/facts";
import type { Locale } from "@/lib/i18n";
import { search } from "@/lib/search";

export async function POST(req: Request) {
  const { q, lang } = (await req.json()) as { q: string; lang: Locale };
  if (!q?.trim()) return Response.json({ error: "empty" }, { status: 400 });
  const [hits, fx] = [await search(q, { k: 6 }), matchFacts(q, lang, 5)];

  if (aiEnabled()) {
    try {
      const ctx = [
        ...fx.map((f) => `[FACT ${f.cite.source}${f.cite.page ? ` p.${f.cite.page}` : ""}] ${f.text}`),
        ...hits.map((h) => `[DOC ${h.doc} p.${h.page}] ${h.text.slice(0, 1100)}`),
      ].join("\n---\n");
      const answer = await claude(
        `${lang === "ar" ? "أجب عن السؤال التالي بالعربية" : "Answer the following question in English"} using ONLY the context. Cite sources inline as (source p.X). If the context is insufficient, say what is missing and which dataset would fill it. End with 2–3 analytical implications for policymakers.\n\nQUESTION: ${q}\n\nCONTEXT:\n${ctx}`,
        { maxTokens: 1200 },
      );
      return Response.json({ mode: "ai", answer, facts: fx, hits });
    } catch (e) {
      console.error(e);
    }
  }
  return Response.json({ mode: "extractive", facts: fx, hits });
}
