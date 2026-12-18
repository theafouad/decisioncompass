/**
 * Offline text operations used when no LLM key is configured.
 * They are deliberately conservative: they never invent numbers.
 */
import type { Locale } from "./i18n";

const splitSentences = (p: string) =>
  p
    .split(/(?<=[.!?؟؛])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

/** Keep roughly the first 60% of comma-separated clauses of each sentence. */
function trimClauses(para: string, lang: Locale) {
  const sep = lang === "ar" ? "،" : ", ";
  return splitSentences(para)
    .map((sn) => {
      const parts = sn.split(sep);
      if (parts.length < 2) return sn;
      const kept = parts.slice(0, Math.ceil(parts.length * 0.6)).join(sep).trim();
      return /[.!?؟]$/.test(kept) ? kept : kept + ".";
    })
    .join(" ");
}

export function shorten(text: string, lang: Locale): string {
  const paras = text.split(/\n{2,}/);
  return paras
    .map((para) => {
      const lines = para.split("\n");
      if (lines.every((l) => /^[•\-*]/.test(l.trim()))) {
        const keep = Math.max(1, Math.ceil(lines.length * 0.6));
        return lines
          .slice(0, keep)
          .map((l) => {
            const body = l.replace(/^[•\-*]\s?/, "");
            const cut = body.split(lang === "ar" ? /[،:؛]/ : /[,:;]/)[0];
            return `• ${cut.length > 25 ? cut.trim() : body}`;
          })
          .join("\n");
      }
      const ss = splitSentences(para);
      if (ss.length <= 1) {
        const parts = para.split(lang === "ar" ? "،" : ", ");
        return parts.length > 2 ? parts.slice(0, Math.ceil(parts.length / 2)).join(lang === "ar" ? "،" : ", ") + "." : para;
      }
      const first = ss[0];
      const numeric = ss.slice(2).find((s) => /\d/.test(s));
      const out = [first, numeric].filter(Boolean).join(" ");
      return out.length < para.length * 0.9 ? out : trimClauses(para, lang);
    })
    .join("\n\n");
}

const AR_SWAPS: [string, string][] = [
  ["ويأتي ذلك", "ويتزامن ذلك"],
  ["يشير", "يُظهر"],
  ["ارتفع", "صعد"],
  ["تراجع", "انخفض"],
  ["بنحو", "بما يقارب"],
  ["في حين", "بينما"],
  ["كما", "وكذلك"],
  ["لذا", "ومن ثم"],
  ["يُوصى", "يُقترح"],
  ["ما يجعل", "الأمر الذي يجعل"],
  ["في المقابل", "على الجانب الآخر"],
  ["مقارنة بـ", "قياساً إلى"],
];
const EN_SWAPS: [string, string][] = [
  ["This comes while", "This coincides with"],
  ["rose to", "climbed to"],
  ["about", "roughly"],
  ["while", "whereas"],
  ["Meanwhile", "At the same time"],
  ["therefore", "consequently"],
  ["We recommend", "It is advisable"],
  ["shows", "indicates"],
  ["is up", "has risen"],
  ["so ", "hence "],
];

export function rephrase(text: string, lang: Locale, variant = 1): string {
  const swaps = lang === "ar" ? AR_SWAPS : EN_SWAPS;
  let out = text;
  swaps.forEach(([a, b], k) => {
    if ((k + variant) % 2 === 0) out = out.split(a).join(b);
    else out = out.split(b).join(a);
  });
  // reorder: move the first numeric sentence of each paragraph to the front
  out = out
    .split(/\n{2,}/)
    .map((para) => {
      if (/^[•\-*]/.test(para.trim())) return para;
      const ss = splitSentences(para);
      if (ss.length < 2 || variant % 2 === 0) return para;
      const k = ss.findIndex((s, idx) => idx > 0 && /\d/.test(s));
      if (k <= 0) return para;
      return [ss[k], ...ss.filter((_, j) => j !== k)].join(" ");
    })
    .join("\n\n");
  return out;
}
