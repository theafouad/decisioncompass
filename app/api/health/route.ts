import { NextResponse } from "next/server";
import { promises as fs, constants } from "node:fs";
import { DATA_DIR, listDatasets } from "@/lib/datasets/store";
import { EPHEMERAL_STORE } from "@/lib/storage";
import { supabaseEnabled, supabaseHealthy } from "@/lib/supabase";

// Liveness/readiness probe for load balancers, Docker HEALTHCHECK and uptime monitors.
export async function GET(req: Request) {
  const started = Date.now();
  const deep = new URL(req.url).searchParams.has("deep");
  let storage: "ok" | "error" = "ok";
  let datasets = 0;
  let failing = 0;
  try {
    if (supabaseEnabled) await supabaseHealthy();
    else {
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.access(DATA_DIR, constants.W_OK);
    }
    if (deep) {
      const list = await listDatasets();
      datasets = list.length;
      failing = list.filter((d) => d.error).length;
    }
  } catch {
    storage = "error";
  }
  const ok = storage === "ok";
  return NextResponse.json(
    {
      status: ok ? "ok" : "degraded",
      uptimeSec: Math.round(process.uptime()),
      storage,
      storageBackend: supabaseEnabled ? "supabase" : EPHEMERAL_STORE ? "tmp (not persistent)" : "files",
      ...(deep ? { datasets, failing } : {}),
      ai: Boolean(process.env.ANTHROPIC_API_KEY),
      tookMs: Date.now() - started,
    },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
