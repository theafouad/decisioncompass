import os from "os";
import path from "path";

/**
 * Root folder for everything the app writes at runtime (datasets, uploaded documents, user knowledge base).
 * - DATA_ROOT overrides it (point it at a mounted volume in production).
 * - On Vercel only /tmp is writable, so we default there (data is per-instance and not persistent).
 * - Otherwise ./data next to the app.
 * The turbopackIgnore hints stop Turbopack from tracing the whole project because of these runtime paths.
 */
export const STORE_ROOT = path.resolve(
  /*turbopackIgnore: true*/ process.env.DATA_ROOT || (process.env.VERCEL ? path.join(os.tmpdir(), "decisioncompass") : path.join(/*turbopackIgnore: true*/ process.cwd(), "data")),
);

/** True when runtime writes land on ephemeral storage (Vercel /tmp without a DATA_ROOT volume). */
export const EPHEMERAL_STORE = !!process.env.VERCEL && !process.env.DATA_ROOT;
