import { notFound } from "next/navigation";
import { InterestDashboard } from "@/components/InterestDashboard";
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
        title={A("الإنذار المبكر لمخاطر ارتفاع سعر الفائدة وتأثيره على خدمة الدين", "Early warning: interest-rate risk and debt service")}
        desc={A(
          "محاكاة فاتورة الفوائد والعجز وفق الحساسيات الرسمية المنشورة في البيان المالي لموازنة 2027/2026، مع مصفوفة إنذار ومؤشرات قائدة عالمية.",
          "Simulates the interest bill and deficit using the official sensitivities published in the FY2026/27 Financial Statement, with an alert matrix and global leading indicators.",
        )}
      />
      <InterestDashboard lang={lang} />
    </>
  );
}
