/**
 * Background jobs, started once per server instance (Node.js runtime only):
 *  - seed the starter datasets on an empty store (AUTO_SEED=off to disable)
 *  - re-import datasets whose refresh interval has passed, every 5 minutes (DATA_AUTO_REFRESH=off to disable)
 * On serverless hosts, call POST /api/datasets/refresh-due from a cron job instead.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { refreshDue, seedIfEmpty } = await import("./lib/datasets/service");
  if (process.env.AUTO_SEED !== "off") {
    setTimeout(() => {
      seedIfEmpty()
        .then((r) => r.seeded.length && console.log(`[datasets] imported starter pack: ${r.seeded.join(", ")}`))
        .catch((e) => console.warn("[datasets] seed failed:", e));
    }, 3000);
  }
  if (process.env.DATA_AUTO_REFRESH !== "off") {
    const tick = () =>
      refreshDue()
        .then((r) => r.done.length + r.failed.length && console.log(`[datasets] auto-refresh: ${r.done.length} updated, ${r.failed.length} failed`))
        .catch((e) => console.warn("[datasets] auto-refresh failed:", e));
    setInterval(tick, 5 * 60_000).unref?.();
  }
}
