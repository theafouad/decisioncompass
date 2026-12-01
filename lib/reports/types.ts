import type { Cite } from "../data/budget";

export type ChartSpec = {
  kind: "line" | "bar";
  title: string;
  unit: string;
  labels: string[];
  series: { name: string; values: number[]; slot: number }[];
  refLine?: { value: number; label: string };
  stacked?: boolean;
};

export type Block =
  | { type: "p"; text: string }
  | { type: "bullets"; items: string[] }
  | { type: "callout"; tone: "info" | "good" | "warning" | "critical"; text: string }
  | { type: "table"; head: string[]; rows: string[][]; caption?: string }
  | { type: "chart"; chart: ChartSpec };

export type Section = {
  id: string;
  key: string;
  title: string;
  blocks: Block[];
  cites: Cite[];
  notes: { id: string; text: string; at: string }[];
  history: Block[][];
  edited?: boolean;
  mode?: "template" | "ai" | "local" | "manual";
};

export type Report = {
  id: string;
  template: string;
  lang: "ar" | "en";
  title: string;
  subtitle: string;
  createdAt: string;
  updatedAt: string;
  sections: Section[];
  topic?: string;
};

export const isTextBlock = (b: Block) => b.type === "p" || b.type === "bullets" || b.type === "callout";

export function blocksToText(blocks: Block[]) {
  return blocks
    .map((b) =>
      b.type === "p" ? b.text : b.type === "callout" ? b.text : b.type === "bullets" ? b.items.map((x) => `• ${x}`).join("\n") : "",
    )
    .filter(Boolean)
    .join("\n\n");
}

/** Parse plain text back into paragraph/bullet blocks (used after AI / manual edits). */
export function textToBlocks(text: string): Block[] {
  const out: Block[] = [];
  for (const para of text.split(/\n{2,}/).map((s) => s.trim()).filter(Boolean)) {
    const lines = para.split("\n").map((s) => s.trim());
    if (lines.every((l) => /^[•\-*]\s?/.test(l))) out.push({ type: "bullets", items: lines.map((l) => l.replace(/^[•\-*]\s?/, "")) });
    else out.push({ type: "p", text: lines.join(" ") });
  }
  return out;
}
