import { denyIfUnauthorized, errorResponse } from "@/lib/datasets/auth";
import { CATALOG } from "@/lib/datasets/catalog";
import { importCatalog, importSource } from "@/lib/datasets/service";
import { listDatasets, metaOf } from "@/lib/datasets/store";
import type { Format } from "@/lib/datasets/types";

export async function GET(req: Request) {
  void req.url; // dynamic: reflects the store at request time
  return Response.json({ datasets: await listDatasets() });
}

type Body =
  | { type: "url"; url: string; name?: string; format?: Format; refreshEveryMin?: number }
  | { type: "file"; path: string; name?: string; format?: Format; refreshEveryMin?: number }
  | { type: "catalog"; id: string }
  | { type: "fred"; series: string; name?: string; refreshEveryMin?: number }
  | { type: "worldbank"; indicator: string; country?: string; name?: string; refreshEveryMin?: number };

/** Import from a link (web, cloud storage, shared sheet), a server folder, or a built-in connector. */
export async function POST(req: Request) {
  const denied = denyIfUnauthorized(req);
  if (denied) return denied;
  let b: Body;
  try {
    b = (await req.json()) as Body;
  } catch {
    return errorResponse(new Error("Send a JSON body"));
  }
  try {
    let ds;
    if (b.type === "catalog") {
      const item = CATALOG.find((c) => c.id === b.id);
      if (!item) return errorResponse(new Error("Unknown catalog item"), 404);
      ds = await importCatalog(item);
    } else if (b.type === "url") {
      if (!b.url) throw new Error("Enter a link");
      const name = b.name?.trim() || decodeURIComponent(new URL(b.url.replace(/^(s3|gs):\/\//, "https://")).pathname.split("/").pop() || "Imported data");
      ds = await importSource({ name, source: { kind: "url", ref: b.url.trim(), format: b.format }, refreshEveryMin: b.refreshEveryMin ?? 0 });
    } else if (b.type === "file") {
      ds = await importSource({ name: b.name?.trim() || b.path.split("/").pop()!, source: { kind: "file", ref: b.path, format: b.format }, refreshEveryMin: b.refreshEveryMin ?? 0 });
    } else if (b.type === "fred") {
      const ref = b.series.trim().toUpperCase();
      if (!/^[A-Z0-9_]{2,40}$/.test(ref)) throw new Error("That is not a FRED series code");
      ds = await importSource({ name: b.name?.trim() || `FRED ${ref}`, category: "global", source: { kind: "fred", ref }, refreshEveryMin: b.refreshEveryMin ?? 360 });
    } else if (b.type === "worldbank") {
      const ref = b.indicator.trim().toUpperCase();
      const country = (b.country ?? "EGY").trim().toUpperCase();
      if (!/^[A-Z0-9.]{3,40}$/.test(ref) || !/^[A-Z]{2,3}$/.test(country)) throw new Error("Check the indicator and country codes");
      ds = await importSource({ name: b.name?.trim() || `World Bank ${ref} · ${country}`, category: country === "EGY" ? "local" : "global", source: { kind: "worldbank", ref, country }, refreshEveryMin: b.refreshEveryMin ?? 1440 });
    } else return errorResponse(new Error("Unknown import type"));
    return Response.json({ dataset: metaOf(ds) }, { status: 201 });
  } catch (e) {
    return errorResponse(e, 422);
  }
}
