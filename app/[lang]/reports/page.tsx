import { notFound } from "next/navigation";
import { ReportsHome } from "@/components/ReportsHome";
import { PageHeader } from "@/components/ui";
import { isLocale } from "@/lib/i18n";

export default async function ReportsPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  return (
    <>
      <PageHeader
        eyebrow={A("التقارير", "Reports")}
        title={A("استوديو التقارير التحليلية", "Analytical reports studio")}
        desc={A(
          "اختر قالباً تحليلياً أو اكتب موضوعاً مخصصاً؛ يُعد النظام مسودة مستندة إلى وثائق الوزارة وبيانات الأسواق مع ذكر المصادر، ويمكنك إعادة صياغة أو اختصار أو إعادة توليد أي قسم أو فقرة وإضافة ملاحظات دون فقد بقية المحتوى.",
          "Pick an analytical template or type a custom topic; the system drafts a report grounded in ministry documents and market data with citations. Rephrase, shorten or regenerate any section or paragraph and add notes without losing the rest.",
        )}
      />
      <ReportsHome lang={lang} />
    </>
  );
}
