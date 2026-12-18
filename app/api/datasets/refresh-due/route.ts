import { refreshDue, seedIfEmpty } from "@/lib/datasets/service";

/**
 * For external schedulers (cron, serverless): re-imports datasets whose interval has passed.
 * Protect it with CRON_SECRET: send `Authorization: Bearer <secret>`.
 */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "unauthorized" }, { status: 401 });
  const seeded = await seedIfEmpty();
  return Response.json({ ...(await refreshDue()), ...seeded });
}
