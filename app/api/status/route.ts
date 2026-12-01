import { aiEnabled } from "@/lib/ai";

// Reading the request keeps this handler dynamic (env may change between deploys).
export async function GET(req: Request) {
  void req.url;
  return Response.json({ ai: aiEnabled(), model: aiEnabled() ? process.env.CLAUDE_MODEL || "claude-sonnet-5-5" : null });
}
