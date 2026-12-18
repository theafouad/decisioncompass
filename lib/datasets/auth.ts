import { timingSafeEqual } from "crypto";

/** When DATA_ADMIN_TOKEN is set, changes need the header `x-admin-token`. Reads stay open. */
export function denyIfUnauthorized(req: Request): Response | null {
  const want = process.env.DATA_ADMIN_TOKEN;
  if (!want) return null;
  const got = req.headers.get("x-admin-token") ?? "";
  const a = Buffer.from(got);
  const b = Buffer.from(want);
  if (a.length === b.length && timingSafeEqual(a, b)) return null;
  return Response.json({ error: "unauthorized", message: "An admin token is required to change data." }, { status: 401 });
}

export const errorResponse = (e: unknown, status = 400) =>
  Response.json({ error: "failed", message: e instanceof Error ? e.message : String(e) }, { status });
