import { aiEnabled, claude } from "@/lib/ai";
import { matchFacts } from "@/lib/facts";
import type { Locale } from "@/lib/i18n";
import { textToBlocks, type Block, type Report, type Section } from "@/lib/reports/types";
import { search } from "@/lib/search";
import { SOURCES } from "@/lib/data/sources";

const docTitle = (id: string, lang: Locale) => SOURCES.find((s) => s.id === id)?.title[lang] ?? id;

export async function POST(req: Request) {
  const { topic, lang, only } = (await req.json()) as { topic: string; lang: Locale; only?: string };
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const hits = await search(topic, { k: 8 });
  const fx = matchFacts(topic, lang, 6);
  const cites = [...fx.map((f) => f.cite), ...hits.slice(0, 5).map((h) => ({ source: h.doc, page: h.page }))];
  const mk = (key: string, title: string, blocks: Block[]): Section => ({
    id: `${key}-${Math.random().toString(36).slice(2, 8)}`,
    key,
    title,
    blocks,
    cites,
    notes: [],
    history: [],
    mode: aiEnabled() ? "ai" : "template",
  });

  let sections: Section[] = [];
  const ctx = [
    ...fx.map((f) => `[FACT ${f.cite.source}${f.cite.page ? ` p.${f.cite.page}` : ""}] ${f.text}`),
    ...hits.map((h) => `[DOC ${h.doc} p.${h.page}] ${h.text.slice(0, 1000)}`),
  ].join("\n---\n");

  if (aiEnabled()) {
    try {
      const raw = await claude(
        `Write a policy brief in ${lang === "ar" ? "Arabic" : "English"} on the topic: "${topic}".
Use ONLY the context. Output exactly these sections, each starting with a line "## <title>":
1) ${A("الملخص التنفيذي", "Executive summary")} 2) ${A("التحليل", "Analysis")} 3) ${A("التداعيات المحتملة على المالية العامة", "Potential fiscal implications")} 4) ${A("البدائل والتوصيات", "Options and recommendations")} 5) ${A("الفجوات المعرفية", "Knowledge gaps")}.
Cite inline as (source p.X). Use "• " bullets where helpful.\n\nCONTEXT:\n${ctx}`,
        { maxTokens: 2500 },
      );
      sections = raw
        .split(/^##\s+/m)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s, k) => {
          const [title, ...rest] = s.split("\n");
          return mk(`ai-${k}`, title.trim(), textToBlocks(rest.join("\n")));
        });
    } catch (e) {
      console.error(e);
    }
  }

  if (!sections.length) {
    sections = [
      mk("summary", A("الملخص التنفيذي", "Executive summary"), [
        {
          type: "p",
          text: A(
            `يجمع هذا التقرير ما تتضمنه قاعدة المعرفة حول «${topic}»: ${fx.length} مؤشراً مُهيكلاً و${hits.length} مقتطفاً من وثائق وزارة المالية.`,
            `This brief compiles what the knowledge base holds on “${topic}”: ${fx.length} structured indicators and ${hits.length} excerpts from Ministry of Finance documents.`,
          ),
        },
        ...(fx.length ? [{ type: "bullets", items: fx.map((f) => f.text) } as Block] : []),
      ]),
      mk("evidence", A("الأدلة من الوثائق", "Evidence from documents"), [
        {
          type: "table",
          head: [A("الوثيقة", "Document"), A("الصفحة", "Page"), A("المقتطف", "Excerpt")],
          rows: hits.slice(0, 6).map((h) => [docTitle(h.doc, lang), String(h.page), h.snippet.replace(/\s+/g, " ").slice(0, 280)]),
        },
      ]),
      mk("analysis", A("التحليل", "Analysis"), [
        {
          type: "callout",
          tone: "info",
          text: A(
            "مسودة تحليل آلية مستخلصة من الأدلة. فعّل مفتاح الذكاء الاصطناعي لتوليد تحليل سردي كامل، أو حرّر هذا القسم يدوياً.",
            "Extractive draft. Enable the AI key for a full narrative analysis, or edit this section manually.",
          ),
        },
        ...hits.slice(0, 3).map((h) => ({ type: "p", text: `${h.snippet.replace(/\s+/g, " ")} (${h.doc.toUpperCase()} ${A("ص", "p.")}${h.page})` }) as Block),
      ]),
      mk("gaps", A("الفجوات المعرفية والخطوات التالية", "Knowledge gaps and next steps"), [
        {
          type: "bullets",
          items: [
            A("التحقق من أحدث بيانات التنفيذ الفعلي من التقرير المالي الشهري.", "Check the latest outturn in the Monthly Financial Report."),
            A("مقارنة التوقعات بأحدث تقارير صندوق النقد والبنك الدولي.", "Compare with the latest IMF/World Bank projections."),
            A("تحديد الحساسيات الكمية غير المنشورة وطلبها من القطاع المختص.", "Identify unpublished quantitative sensitivities and request them from the competent sector."),
          ],
        },
      ]),
    ];
  }

  if (only) {
    const s = sections.find((x) => x.key === only) ?? sections[0];
    return Response.json({ section: s });
  }

  const now = new Date().toISOString();
  const report: Report = {
    id: `r-${Date.now().toString(36)}`,
    template: "custom",
    lang,
    title: topic,
    subtitle: A("تقرير مخصص — إعداد آلي من قاعدة المعرفة", "Custom brief — auto-drafted from the knowledge base"),
    createdAt: now,
    updatedAt: now,
    sections,
    topic,
  };
  return Response.json({ report, mode: aiEnabled() ? "ai" : "extractive" });
}
