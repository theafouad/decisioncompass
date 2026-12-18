import { denyIfUnauthorized, errorResponse } from "@/lib/datasets/auth";
import { buildConnection, listConnections, saveConnection, toPublic, type ConnectionInput } from "@/lib/etl/service";
import { jsonBody } from "../_body";

export async function GET(req: Request) {
  void req.url;
  try {
    return Response.json({ connections: await listConnections() });
  } catch (e) {
    return errorResponse(e, 500);
  }
}

export async function POST(req: Request) {
  const denied = denyIfUnauthorized(req);
  if (denied) return denied;
  try {
    const c = buildConnection(await jsonBody<ConnectionInput>(req));
    await saveConnection(c);
    return Response.json({ connection: toPublic(c) }, { status: 201 });
  } catch (e) {
    return errorResponse(e, 422);
  }
}
