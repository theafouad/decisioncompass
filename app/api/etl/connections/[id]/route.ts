import { denyIfUnauthorized, errorResponse } from "@/lib/datasets/auth";
import { buildConnection, deleteConnection, getConnection, saveConnection, toPublic, type ConnectionInput } from "@/lib/etl/service";
import { jsonBody } from "../../_body";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: Request, { params }: Ctx) {
  const denied = denyIfUnauthorized(req);
  if (denied) return denied;
  const { id } = await params;
  try {
    const prev = await getConnection(id);
    if (!prev) return errorResponse(new Error("Connection not found"), 404);
    const c = buildConnection(await jsonBody<ConnectionInput>(req), prev);
    // Changing where it points invalidates the last test.
    if (c.host !== prev.host || c.port !== prev.port || c.database !== prev.database || c.user !== prev.user || c.file !== prev.file) c.lastTest = undefined;
    await saveConnection(c);
    return Response.json({ connection: toPublic(c) });
  } catch (e) {
    return errorResponse(e, 422);
  }
}

export async function DELETE(req: Request, { params }: Ctx) {
  const denied = denyIfUnauthorized(req);
  if (denied) return denied;
  const { id } = await params;
  try {
    await deleteConnection(id);
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e, 409);
  }
}
