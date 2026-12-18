import { denyIfUnauthorized } from "@/lib/datasets/auth";
import { deleteDataset, getDataset, invalidateList } from "@/lib/datasets/store";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ds = await getDataset(id).catch(() => null);
  return ds ? Response.json({ dataset: ds }) : Response.json({ error: "not found" }, { status: 404 });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = denyIfUnauthorized(req);
  if (denied) return denied;
  const { id } = await params;
  await deleteDataset(id).catch(() => {});
  invalidateList();
  return Response.json({ ok: true });
}
