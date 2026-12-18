/** Shared helpers for the ETL API routes. */
export async function jsonBody<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new Error("Send a JSON body");
  }
}
