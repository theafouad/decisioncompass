"use client";

import Link from "next/link";
import { evaluateAlerts, fiscalPressure, type Alert } from "@/lib/alerts";
import { ago, useNow } from "@/lib/clock";
import { num, pct } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { useLiveMarket } from "@/lib/live-client";
import { clearNotices, markAllRead, setDesktop, setSound, useNotifications } from "@/lib/notify-client";
import { LiveBadge } from "./LiveBadge";
import { kindLabel } from "./Notifications";
import { Kpi, StatusChip } from "./ui";

const GROUP = { global: { ar: "عالمي", en: "Global" }, local: { ar: "محلي", en: "Local" }, fiscal: { ar: "مالي", en: "Fiscal" } };

export function AlertsCenter({ lang }: { lang: Locale }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const m = useLiveMarket();
  const n = useNotifications();
  const now = useNow();
  const alerts = evaluateAlerts(m);
  const active = alerts.filter((a) => a.level !== "good");
  const calm = alerts.filter((a) => a.level === "good");
  const f = fiscalPressure(m);
  const bnTxt = (mn: number) => A(`${num(mn / 1000, lang, 0)} مليار جنيه`, `EGP ${num(mn / 1000, lang, 0)}bn`);
  const fx = m.local.find((l) => l.id === "egpusd");

  return (
    <div className="space-y-6">
      <LiveBadge lang={lang} />
      {m.liveCount === 0 && m.status === "offline" && (
        <div className="card border-[#f6dc9a] bg-[#fffbf0] p-4 text-sm">
          {A(
            "تعذّر الوصول إلى مصادر البيانات المباشرة، فالتقييم أدناه مبني على لقطة البيانات المدمجة وقد لا يعكس الوضع الحالي. لن تُرسل إشعارات حتى يعود الاتصال.",
            "Live sources are unreachable, so the assessment below uses the bundled snapshot and may not reflect current conditions. No notifications are sent until the connection returns.",
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi lang={lang} label={A("الضغط المقدّر على العجز", "Estimated pressure on the deficit")} value={bnTxt(f.total)} sub={A(`${pct(f.gdpPct, lang, 2)} من الناتج سنوياً`, `${pct(f.gdpPct, lang, 2)} of GDP a year`)} level={f.level} />
        <Kpi lang={lang} label={A("العجز الكلي المحتمل", "Possible overall deficit")} value={pct(f.deficitGDP, lang, 1)} sub={A("مقابل 4.9٪ في مشروع الموازنة", "vs 4.9% in the draft budget")} />
        <Kpi lang={lang} label={A("أثر النفط (تقدير صحفي)", "Oil impact (press estimate)")} value={bnTxt(f.oil)} sub={A("4.5 مليار جنيه لكل دولار فوق 75", "EGP 4.5bn per $1 above $75")} />
        <Kpi
          lang={lang}
          label={A("أثر سعر الصرف (حساسية رسمية)", "FX impact (official sensitivity)")}
          value={f.fxKnown ? bnTxt(f.ext) : A("غير متاح", "Unavailable")}
          sub={fx?.value != null ? A(`${num(fx.value, lang, 2)} جنيه/دولار مقابل 47`, `EGP ${num(fx.value, lang, 2)}/USD vs 47`) : A("مصدر سعر الصرف لا يستجيب", "FX source not responding")}
        />
      </div>

      <section className="space-y-3">
        <h2 className="text-[15px] font-semibold">
          {A("التنبيهات النشطة", "Active alerts")} <span className="num text-muted">({num(active.length, lang, 0)})</span>
        </h2>
        {active.length === 0 && <div className="card p-5 text-sm text-muted">{A("لا توجد تنبيهات نشطة الآن.", "No active alerts right now.")}</div>}
        <div className="grid gap-4 lg:grid-cols-2">
          {active.map((a) => (
            <AlertCard key={a.id} a={a} lang={lang} bnTxt={bnTxt} />
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <section className="card p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-[15px] font-semibold">{A("سجل الإشعارات", "Notification history")}</h2>
            <div className="flex gap-3 text-xs">
              <button className="text-brand hover:underline" onClick={markAllRead}>
                {A("تحديد الكل كمقروء", "Mark all read")}
              </button>
              <button className="text-muted hover:underline" onClick={clearNotices}>
                {A("مسح السجل", "Clear")}
              </button>
            </div>
          </div>
          {n.notices.length === 0 ? (
            <p className="text-sm text-muted">{A("سيُسجَّل هنا كل تغيّر في مستوى أي مؤشر، مع وقته.", "Every change in an indicator's level is logged here with its time.")}</p>
          ) : (
            <ol className="space-y-3">
              {n.notices.map((x) => (
                <li key={x.nid} className="flex gap-3 text-sm">
                  <StatusChip level={x.level} lang={lang} />
                  <div className="min-w-0 flex-1">
                    <div className={x.read ? "" : "font-semibold"}>{x.title[lang]}</div>
                    <div className="text-xs text-muted">{x.body[lang]}</div>
                  </div>
                  <div className="shrink-0 text-end text-[11px] text-faint">
                    <div>{kindLabel(x, lang)}</div>
                    <div>{ago(x.at, now, lang)}</div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="card space-y-4 p-5">
          <h2 className="text-[15px] font-semibold">{A("إعدادات الإشعارات", "Notification settings")}</h2>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-1" checked={n.prefs.desktop} disabled={n.permission === "unsupported" || n.permission === "denied"} onChange={(e) => void setDesktop(e.target.checked)} />
            <span>
              {A("إشعارات سطح المكتب", "Desktop notifications")}
              <span className="block text-xs text-muted">
                {n.permission === "denied"
                  ? A("محظورة في إعدادات المتصفح لهذا الموقع.", "Blocked in this site's browser settings.")
                  : n.permission === "unsupported"
                    ? A("المتصفح لا يدعمها.", "Not supported by this browser.")
                    : A("تصلك حتى لو كانت الصفحة في الخلفية، ما دامت مفتوحة.", "Reach you even when the tab is in the background, while it is open.")}
              </span>
            </span>
          </label>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-1" checked={n.prefs.sound} onChange={(e) => setSound(e.target.checked)} />
            <span>
              {A("تنبيه صوتي للحالات الحرجة", "Sound for critical alerts")}
              <span className="block text-xs text-muted">{A("نغمة قصيرة عند تصاعد أي مؤشر إلى المستوى الحرج.", "A short tone when any indicator escalates to critical.")}</span>
            </span>
          </label>
          <div className="border-t border-line pt-4 text-xs leading-relaxed text-muted">
            <p className="mb-2 font-semibold text-ink">{A("كيف تعمل التنبيهات", "How alerts work")}</p>
            <ul className="list-disc space-y-1 ps-4">
              <li>{A("تُحدَّث البيانات كل دقيقة؛ المصادر تُستدعى مرة كل 5 دقائق كحد أقصى.", "Data refreshes every minute; sources are queried at most every 5 minutes.")}</li>
              <li>{A("يُرسل إشعار عند ظهور تنبيه جديد أو تصاعده أو عودته للطبيعي.", "You are notified when an alert appears, escalates or returns to normal.")}</li>
              <li>{A("حدود الإنذار: النفط 82.5/90 دولاراً، الصرف 49/51 جنيهاً، والضغط على العجز 0.3٪/0.6٪ من الناتج.", "Thresholds: oil $82.5/$90, FX EGP 49/51, deficit pressure 0.3%/0.6% of GDP.")}</li>
              <li>{A("التحرك الحاد: تغيّر شهري ≥ 10٪ للسلع أو ≥ 0.25 نقطة للفائدة.", "Sharp move: a monthly change of ≥10% for commodities or ≥0.25pp for rates.")}</li>
            </ul>
          </div>
        </section>
      </div>

      <section className="card p-5">
        <h2 className="mb-3 text-[15px] font-semibold">{A("مؤشرات ضمن الحدود", "Indicators within range")}</h2>
        {calm.length === 0 ? (
          <p className="text-sm text-muted">{A("كل المؤشرات خارج الحدود الطبيعية حالياً.", "Every indicator is outside its normal range right now.")}</p>
        ) : (
          <ul className="grid gap-2 text-sm sm:grid-cols-2">
            {calm.map((a) => (
              <li key={a.id} className="flex items-center gap-2">
                <StatusChip level="good" lang={lang} />
                <span>{a.title[lang].split(":")[0]}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function AlertCard({ a, lang, bnTxt }: { a: Alert; lang: Locale; bnTxt: (mn: number) => string }) {
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const border = a.level === "critical" ? "border-s-[var(--critical)]" : "border-s-[var(--warning)]";
  return (
    <div className={`card border-s-4 p-5 ${border}`}>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <StatusChip level={a.level} lang={lang} />
        <span className="chip">{GROUP[a.group][lang]}</span>
        {!a.live && <span className="chip">{A("لقطة", "Snapshot")}</span>}
        {a.date && <span className="ms-auto text-[11px] text-faint">{a.date}</span>}
      </div>
      <h3 className="text-sm font-semibold">{a.title[lang]}</h3>
      <p className="mt-1 text-sm leading-relaxed text-muted">{a.body[lang]}</p>
      {a.impactMn != null && (
        <div className="mt-3 rounded-lg bg-bg p-3 text-xs">
          <span className="font-semibold text-ink">
            {A("الأثر السنوي المقدّر:", "Estimated annual impact:")} <span className="num">{bnTxt(a.impactMn)}</span>
          </span>
          {a.impactNote && <span className="mt-1 block text-muted">{a.impactNote[lang]}</span>}
        </div>
      )}
      <Link href={`/${lang}${a.href}`} className="mt-3 inline-block text-xs font-semibold text-brand hover:underline">
        {A("فتح التحليل", "Open analysis")}
      </Link>
    </div>
  );
}
