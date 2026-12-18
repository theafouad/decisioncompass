import { denyIfUnauthorized, errorResponse } from "@/lib/datasets/auth";
import { execute } from "@/lib/etl/engine";
import { buildPipeline } from "@/lib/etl/service";
import type { Pipeline } from "@/lib/etl/types";
import { jsonBody } from "../_body";

/** Dry-run a pipeline draft on a sample (nothing is saved or loaded) and return every step's output. */
export async function POST(req: Request) {
  const denied = denyIfUnauthorized(req);
  if (denied) return denied;
  try {
    const p = buildPipeline(await jsonBody<Partial<Pipeline>>(req));
    const t0 = Date.now();
    const ex = await execute(p, 2000);
    return Response.json({ steps: ex.previews, rows: ex.rows.length, ms: Date.now() - t0, sample: ex.rows.slice(0, 20) });
  } catch (e) {
    return errorResponse(e, 422);
  }
}
