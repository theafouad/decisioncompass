/**
 * Minimal server-only Supabase client (PostgREST + Storage over fetch, no SDK).
 * Enabled when SUPABASE_URL and a server key (SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY) are set.
 * Tables are RLS-locked with no policies, so only this server key can read or write them — never expose it to the browser.
 */
const URL_ = process.env.SUPABASE_URL?.replace(/\/+$/, "");
const KEY = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

export const supabaseEnabled = Boolean(URL_ && KEY);

function headers(extra: Record<string, string> = {}): Record<string, string> {
  const h: Record<string, string> = { apikey: KEY!, ...extra };
  // Legacy service_role keys are JWTs and go in Authorization too; new sb_secret_ keys only need apikey.
  if (KEY!.startsWith("eyJ")) h.Authorization = `Bearer ${KEY}`;
  return h;
}

async function call(path: string, init: RequestInit & { headers?: Record<string, string> } = {}) {
  const res = await fetch(`${URL_}${path}`, { ...init, headers: headers(init.headers), cache: "no-store" });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`supabase ${init.method ?? "GET"} ${path.split("?")[0]} → ${res.status} ${body.slice(0, 200)}`);
  }
  return res;
}

/** PostgREST helpers. `query` is the part after the table name, e.g. "?id=eq.x&select=doc". */
export const db = {
  async select<T>(table: string, query: string): Promise<T[]> {
    return (await call(`/rest/v1/${table}${query}`)).json();
  },
  async upsert(table: string, rows: object | object[]) {
    await call(`/rest/v1/${table}`, {
      method: "POST",
      headers: { "content-type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(rows),
    });
  },
  async remove(table: string, query: string) {
    await call(`/rest/v1/${table}${query}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
  },
};

/** Upload a file to a Storage bucket (overwrites an object with the same name). */
export async function putObject(bucket: string, name: string, body: Buffer, contentType = "application/octet-stream") {
  await call(`/storage/v1/object/${bucket}/${encodeURIComponent(name)}`, {
    method: "POST",
    headers: { "content-type": contentType, "x-upsert": "true" },
    body: new Uint8Array(body),
  });
}

/** Cheap connectivity/permission probe for /api/health. */
export async function supabaseHealthy() {
  await db.select("datasets", "?select=id&limit=1");
}
