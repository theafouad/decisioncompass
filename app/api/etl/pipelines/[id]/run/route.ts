import { denyIfUnauthorized, errorResponse } from "@/lib/datasets/auth";
import { runPipeline } from "@/lib/etl/engine";
import { metaOf } from "@/lib/datasets/store";

/** Run now: extract → join → transform → load into the pipeline's dataset. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = denyIfUnauthorized(req);
  if (denied) return denied;
  try {
    const { dataset, run } = await runPipeline((await params).id);
    return Response.json({ dataset: metaOf(dataset), run });
  } catch (e) {
    return errorResponse(e, 422);
  }
}
