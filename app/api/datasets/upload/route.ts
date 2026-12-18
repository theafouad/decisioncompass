import { denyIfUnauthorized, errorResponse } from "@/lib/datasets/auth";
import { importStream } from "@/lib/datasets/service";
import { metaOf } from "@/lib/datasets/store";

/**
 * Streamed upload for large files: the raw file is the request body (not multipart), so it is
 * parsed as it arrives and never held in memory. Query: name, file (original file name).
 */
export async function POST(req: Request) {
  const denied = denyIfUnauthorized(req);
  if (denied) return denied;
  if (!req.body) return errorResponse(new Error("Empty upload"));
  const q = new URL(req.url).searchParams;
  const fileName = (q.get("file") ?? "upload.csv").slice(0, 200);
  const name = (q.get("name") || fileName.replace(/\.[^.]+$/, "")).slice(0, 120);
  try {
    const ds = await importStream({ name, source: { kind: "upload", fileName } }, req.body, req.headers.get("content-type") ?? undefined);
    return Response.json({ dataset: metaOf(ds) }, { status: 201 });
  } catch (e) {
    return errorResponse(e, 422);
  }
}
