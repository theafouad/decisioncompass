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
        title={A("التقارير", "Reports")}
        desc={A("تقارير تحليلية بتنسيق رسمي جاهزة للطباعة والتصدير، أو اكتب أي موضوع ليُعد النظام إحاطة موثقة بالمصادر.", "Formal, print-ready analytical reports — or type any topic for a sourced brief.")}
      />
      <ReportsHome lang={lang} />
    </>
  );
}
