import { notFound } from "next/navigation";
import { OilDashboard } from "@/components/OilDashboard";
import { PageHeader } from "@/components/ui";
import { isLocale } from "@/lib/i18n";

export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  return (
    <>
      <PageHeader
        eyebrow={A("لوحة مؤشرات", "Dashboard")}
        title={A("أثر ارتفاع أسعار النفط على الموازنة العامة", "Impact of higher oil prices on the budget")}
        desc={A(
          "قارن مسار خام برنت بافتراض الموازنة واختبر أثر التحوط وتمرير الأسعار وسعر الصرف على دعم المواد البترولية والعجز.",
          "Compare Brent with the budget assumption and test how hedging, price pass-through and the exchange rate affect the petroleum subsidy and the deficit.",
        )}
      />
      <OilDashboard lang={lang} />
    </>
  );
}
