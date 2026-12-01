import { aiEnabled, claude } from "@/lib/ai";
import { rephrase, shorten } from "@/lib/local-edit";
import { search } from "@/lib/search";
import type { Locale } from "@/lib/i18n";

type Body = {
  action: "rephrase" | "shorten" | "expand" | "translate" | "custom";
  text: string;
  lang: Locale;
  title?: string;
  instruction?: string;
  variant?: number;
};

const INSTR: Record<Body["action"], (b: Body) => string> = {
  rephrase: (b) => (b.lang === "ar" ? "أعد صياغة النص التالي بأسلوب رسمي واضح مع الحفاظ على جميع الأرقام والمعنى." : "Rephrase the following text in a clear official style, preserving every number and the meaning."),
  shorten: (b) => (b.lang === "ar" ? "اختصر النص التالي إلى نحو نصف طوله مع الإبقاء على أهم الأرقام والاستنتاجات." : "Shorten the following text to about half its length, keeping the key numbers and conclusions."),
  expand: (b) => (b.lang === "ar" ? "وسّع النص التالي بفقرة تحليلية إضافية مستندة فقط إلى المقتطفات المرفقة، مع ذكر المصدر." : "Expand the following text with one extra analytical paragraph grounded only in the attached excerpts, citing the source."),
  translate: (b) => (b.lang === "ar" ? "ترجم النص التالي إلى العربية الفصحى الرسمية." : "Translate the following text into formal English."),
  custom: (b) => b.instruction || "",
};

export async function POST(req: Request) {
  const b = (await req.json()) as Body;
  if (!b.text?.trim()) return Response.json({ error: "empty" }, { status: 400 });

  let evidence = "";
  let cites: { source: string; page?: number }[] = [];
  if (b.action === "expand" || b.action === "custom") {
    const hits = await search(`${b.title ?? ""} ${b.text.slice(0, 300)}`, { k: 3 });
    cites = hits.map((h) => ({ source: h.doc, page: h.page }));
    evidence = hits.map((h) => `[${h.doc} p.${h.page}] ${h.text.slice(0, 900)}`).join("\n---\n");
  }

  if (aiEnabled()) {
    try {
      const prompt = `${INSTR[b.action](b)}\n${b.title ? `Section title: ${b.title}\n` : ""}${
        evidence ? `\nEXCERPTS FROM MINISTRY DOCUMENTS:\n${evidence}\n` : ""
      }\nTEXT:\n${b.text}\n\nReturn only the resulting text. Use blank lines between paragraphs and "• " for bullet lines.`;
      const text = await claude(prompt);
      return Response.json({ text, mode: "ai", cites });
    } catch (e) {
      console.error(e);
      // fall through to local
    }
  }

  const v = b.variant ?? 1;
  switch (b.action) {
    case "shorten":
      return Response.json({ text: shorten(b.text, b.lang), mode: "local" });
    case "rephrase":
      return Response.json({ text: rephrase(b.text, b.lang, v), mode: "local" });
    case "expand": {
      const hits = await search(`${b.title ?? ""} ${b.text.slice(0, 300)}`, { k: 2 });
      const add = hits
        .map((h) =>
          b.lang === "ar"
            ? `وتشير الوثائق ذات الصلة (${h.doc.toUpperCase()}، ص ${h.page}) إلى: «${h.snippet.replace(/\s+/g, " ").slice(0, 260)}».`
            : `Related ministry documents (${h.doc.toUpperCase()}, p.${h.page}) note: “${h.snippet.replace(/\s+/g, " ").slice(0, 260)}”.`,
        )
        .join("\n\n");
      return Response.json({ text: `${b.text}\n\n${add}`, mode: "local", cites: hits.map((h) => ({ source: h.doc, page: h.page })) });
    }
    default:
      return Response.json({
        text: b.text,
        mode: "unavailable",
        message: b.lang === "ar" ? "هذه العملية تتطلب تفعيل مفتاح الذكاء الاصطناعي (ANTHROPIC_API_KEY)." : "This action requires an AI key (ANTHROPIC_API_KEY).",
      });
  }
}
