/**
 * Optional LLM layer. Set ANTHROPIC_API_KEY (and optionally CLAUDE_MODEL) in .env.local
 * to enable full rewriting, regeneration and Q&A. Without a key the app falls back to
 * deterministic local operations and extractive answers.
 */
export const aiEnabled = () => Boolean(process.env.ANTHROPIC_API_KEY);

const SYSTEM_BASE = `You are "Decision Compass" (بوصلة القرار), an analytical assistant for Egypt's Ministry of Finance.
Rules:
- Be precise, neutral and concise; write like a senior fiscal analyst briefing leadership.
- NEVER invent numbers. Use only figures present in the provided text or context. If a figure is missing, say so.
- Keep every number that appears in the input unless told to shorten.
- You support the decision-maker; you do not replace the responsible official.
- Answer in the requested language (Arabic = Modern Standard Arabic, official style).`;

export async function claude(user: string, opts: { system?: string; maxTokens?: number } = {}) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("no-key");
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: process.env.CLAUDE_MODEL || "claude-sonnet-5-5",
      max_tokens: opts.maxTokens ?? 1500,
      system: `${SYSTEM_BASE}\n${opts.system ?? ""}`,
      messages: [{ role: "user", content: user }],
    }),
  });
  if (!res.ok) throw new Error(`anthropic ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = (await res.json()) as { content: { type: string; text?: string }[] };
  return data.content.map((b) => b.text ?? "").join("").trim();
}
