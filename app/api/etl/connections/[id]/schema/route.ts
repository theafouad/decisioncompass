import { denyIfUnauthorized, errorResponse } from "@/lib/datasets/auth";
import { browseSchema } from "@/lib/etl/connectors";
import { getConnection } from "@/lib/etl/service";

/** Tables and columns the connection's user can see. Opens a database connection, so it needs the admin token. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = denyIfUnauthorized(req);
  if (denied) return denied;
  const { id } = await params;
  const c = await getConnection(id);
  if (!c) return errorResponse(new Error("Connection not found"), 404);
  try {
    return Response.json({ columns: await browseSchema(c) });
  } catch (e) {
    return errorResponse(e, 502);
  }
}
