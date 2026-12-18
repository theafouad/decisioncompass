import { notFound } from "next/navigation";
import { AlertsCenter } from "@/components/AlertsCenter";
import { PageHeader } from "@/components/ui";
import { isLocale } from "@/lib/i18n";

export default async function Alerts({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={A("إنذار مبكر مباشر", "Live early warning")}
        title={A("مركز التنبيهات المباشرة", "Live alert centre")}
        desc={A(
          "يراقب المؤشرات العالمية والمحلية لحظياً، ويقارنها بافتراضات موازنة 2026/27، ويقدّر أثرها على العجز، ويرسل تنبيهاً عند أي تغيّر في مستوى الخطر.",
          "Watches global and local indicators live, compares them with the FY2026/27 budget assumptions, estimates the impact on the deficit, and notifies you whenever a risk level changes.",
        )}
      />
      <AlertsCenter lang={lang} />
    </div>
  );
}
