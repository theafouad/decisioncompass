import { notFound } from "next/navigation";
import { EtlStudio } from "@/components/EtlStudio";
import { PageHeader } from "@/components/ui";
import { isLocale } from "@/lib/i18n";

export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  return (
    <>
      <PageHeader
        eyebrow={A("منصة تكامل البيانات · ETL", "Data integration platform · ETL")}
        title={A("ربط قواعد بيانات الوزارة في مصدر واحد موثوق", "Connect the ministry's databases into one trusted source")}
        desc={A(
          "اربط قواعد البيانات، واستخرج منها بقراءة فقط، واجمعها وحوّلها، ثم حمّلها في مجموعة بيانات تتحدث تلقائياً وتغذي التحليلات والتقارير.",
          "Connect databases, extract read-only, join and transform, then load a dataset that updates itself and feeds analytics and reports.",
        )}
      />
      <EtlStudio lang={lang} />
    </>
  );
}
