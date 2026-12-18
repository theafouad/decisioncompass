import { denyIfUnauthorized, errorResponse } from "@/lib/datasets/auth";
import { testConnection } from "@/lib/etl/connectors";
import { getConnection, saveConnection, toPublic } from "@/lib/etl/service";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = denyIfUnauthorized(req);
  if (denied) return denied;
  const { id } = await params;
  const c = await getConnection(id);
  if (!c) return errorResponse(new Error("Connection not found"), 404);
  const r = await testConnection(c);
  const next = { ...c, lastTest: { ...r, at: new Date().toISOString() } };
  await saveConnection(next);
  return Response.json({ connection: toPublic(next), test: next.lastTest });
}
