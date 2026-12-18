import { errorResponse } from "@/lib/datasets/auth";
import { listDocs } from "@/lib/etl/docstore";
import type { Run } from "@/lib/etl/types";

export async function GET(req: Request) {
  const pipelineId = new URL(req.url).searchParams.get("pipelineId");
  try {
    const runs = (await listDocs<Run>("etl_runs", 300)).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    return Response.json({ runs: (pipelineId ? runs.filter((r) => r.pipelineId === pipelineId) : runs).slice(0, 100) });
  } catch (e) {
    return errorResponse(e, 500);
  }
}
