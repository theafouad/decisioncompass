import { denyIfUnauthorized, errorResponse } from "@/lib/datasets/auth";
import { buildPipeline, deletePipeline, getPipeline, savePipeline } from "@/lib/etl/service";
import type { Pipeline } from "@/lib/etl/types";
import { jsonBody } from "../../_body";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Ctx) {
  void req.url;
  const p = await getPipeline((await params).id);
  return p ? Response.json({ pipeline: p }) : errorResponse(new Error("Pipeline not found"), 404);
}

export async function PUT(req: Request, { params }: Ctx) {
  const denied = denyIfUnauthorized(req);
  if (denied) return denied;
  try {
    const prev = await getPipeline((await params).id);
    if (!prev) return errorResponse(new Error("Pipeline not found"), 404);
    const p = buildPipeline(await jsonBody<Partial<Pipeline>>(req), prev);
    await savePipeline(p);
    return Response.json({ pipeline: p });
  } catch (e) {
    return errorResponse(e, 422);
  }
}

/** Deletes the pipeline only; the dataset it loaded stays (with its last data) until deleted from the data tab. */
export async function DELETE(req: Request, { params }: Ctx) {
  const denied = denyIfUnauthorized(req);
  if (denied) return denied;
  await deletePipeline((await params).id);
  return Response.json({ ok: true });
}
