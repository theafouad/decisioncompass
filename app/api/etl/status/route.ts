import { canEncrypt } from "@/lib/etl/secrets";
import { supabaseEnabled } from "@/lib/supabase";

/** What the ETL page needs to know about the server set-up (no secrets). */
export async function GET(req: Request) {
  void req.url;
  return Response.json({
    canEncrypt: canEncrypt(),
    store: supabaseEnabled ? "supabase" : "files",
    adminTokenRequired: !!process.env.DATA_ADMIN_TOKEN,
    privateNetwork: process.env.ALLOW_PRIVATE_DB === "1" || process.env.ALLOW_PRIVATE_IMPORTS === "1",
    sqlite: !!process.env.IMPORT_DIR,
    maxRows: Number(process.env.ETL_MAX_ROWS || 200_000),
  });
}
