import { denyIfUnauthorized, errorResponse } from "@/lib/datasets/auth";
import { buildPipeline, listPipelines, savePipeline } from "@/lib/etl/service";
import type { Pipeline } from "@/lib/etl/types";
import { jsonBody } from "../_body";

export async function GET(req: Request) {
  void req.url;
  try {
    return Response.json({ pipelines: await listPipelines() });
  } catch (e) {
    return errorResponse(e, 500);
  }
}

export async function POST(req: Request) {
  const denied = denyIfUnauthorized(req);
  if (denied) return denied;
  try {
    const p = buildPipeline(await jsonBody<Partial<Pipeline>>(req));
    await savePipeline(p);
    return Response.json({ pipeline: p }, { status: 201 });
  } catch (e) {
    return errorResponse(e, 422);
  }
}
