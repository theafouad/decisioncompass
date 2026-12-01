import { search, kbStats } from "@/lib/search";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = url.searchParams.get("q") ?? "";
  if (!q.trim()) return Response.json({ stats: await kbStats() });
  const docs = url.searchParams.get("docs")?.split(",").filter(Boolean);
  const hits = await search(q, { k: Number(url.searchParams.get("k") ?? 10), docs });
  return Response.json({ hits });
}
