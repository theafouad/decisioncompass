import { getLiveMarket } from "@/lib/data/live";

// Reading the request keeps this handler dynamic; data is cached in memory for 10 minutes.
export async function GET(req: Request) {
  const force = new URL(req.url).searchParams.get("force") === "1";
  const payload = await getLiveMarket(force);
  return Response.json(payload, { headers: { "Cache-Control": "no-store" } });
}
