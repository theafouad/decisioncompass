import { denyIfUnauthorized, errorResponse } from "@/lib/datasets/auth";
import { runQuery } from "@/lib/etl/connectors";
import { getConnection } from "@/lib/etl/service";
import { jsonBody } from "../_body";

/** Try one read-only query and return the first rows. */
export async function POST(req: Request) {
  const denied = denyIfUnauthorized(req);
  if (denied) return denied;
  try {
    const b = await jsonBody<{ connectionId: string; query: string }>(req);
    const c = await getConnection(String(b.connectionId ?? ""));
    if (!c) return errorResponse(new Error("Choose a connection"), 404);
    const t0 = Date.now();
    const r = await runQuery(c, String(b.query ?? ""), 50);
    return Response.json({ ...r, ms: Date.now() - t0 });
  } catch (e) {
    return errorResponse(e, 422);
  }
}
