import { denyIfUnauthorized, errorResponse } from "@/lib/datasets/auth";
import { refreshDataset } from "@/lib/datasets/service";
import { metaOf } from "@/lib/datasets/store";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = denyIfUnauthorized(req);
  if (denied) return denied;
  const { id } = await params;
  try {
    return Response.json({ dataset: metaOf(await refreshDataset(id)) });
  } catch (e) {
    return errorResponse(e, 422);
  }
}
