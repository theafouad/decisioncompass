import { CATALOG } from "@/lib/datasets/catalog";
import { IMPORT_DIR } from "@/lib/datasets/service";

export async function GET(req: Request) {
  void req.url;
  return Response.json({ catalog: CATALOG, serverFolder: Boolean(IMPORT_DIR), tokenRequired: Boolean(process.env.DATA_ADMIN_TOKEN) });
}
