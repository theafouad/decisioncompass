"use client";

import { refreshMarket, useLiveMarket } from "@/lib/live-client";
import type { Locale } from "@/lib/i18n";

/** Shows whether market data is live from FRED or the bundled snapshot, with a manual refresh. */
export function LiveBadge({ lang }: { lang: Locale }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const m = useLiveMarket();
  const time = (iso: string | null) =>
    iso ? new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso)) : "";
  const live = m.liveCount > 0;
  const label =
    m.status === "loading" && !live
      ? A("جارٍ الاتصال بمصدر البيانات…", "Connecting to data source…")
      : live
        ? A(`بيانات مباشرة · ${m.liveCount} من ${m.series.length + m.local.length} مؤشرات · آخر تحديث ${time(m.fetchedAt)}`, `Live data · ${m.liveCount} of ${m.series.length + m.local.length} indicators · updated ${time(m.fetchedAt)}`)
        : A("تعذّر الاتصال — تُعرض لقطة البيانات المدمجة", "Offline — showing the bundled data snapshot");
  return (
    <div className="flex flex-wrap items-center gap-3 text-xs" aria-live="polite">
      <span className={`chip ${live ? "status-good" : m.status === "offline" ? "status-warning" : ""}`}>
        <span aria-hidden>{live ? "●" : "○"}</span> {label}
      </span>
      <button type="button" className="btn btn-sm" onClick={() => void refreshMarket(true)} disabled={m.status === "loading"}>
        {m.status === "loading" ? A("جارٍ التحديث…", "Refreshing…") : A("تحديث الآن", "Refresh now")}
      </button>
      <span className="text-muted">{A("يتجدد تلقائياً كل دقيقة", "Auto-refreshes every minute")}</span>
    </div>
  );
}
