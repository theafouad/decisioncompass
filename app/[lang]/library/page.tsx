import { notFound } from "next/navigation";
import { Library } from "@/components/Library";
import { PageHeader } from "@/components/ui";
import { isLocale } from "@/lib/i18n";
import stats from "@/data/kb-stats.json";

export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  return (
    <>
      <PageHeader
        eyebrow={A("مكتبة المعرفة", "Knowledge library")}
        title={A("الذاكرة المؤسسية: الدراسات والتقارير والبيانات", "Institutional memory: studies, reports and data")}
        desc={A(
          "بحث موحّد عبر وثائق الوزارة بالعربية والإنجليزية مع ذكر الصفحة، وإضافة تقارير جديدة لتصبح جزءاً من قاعدة المعرفة.",
          "Unified Arabic/English search across ministry documents with page references, plus uploading new reports into the knowledge base.",
        )}
      />
      <Library lang={lang} stats={stats as Record<string, { file: string; pages: number; kept: number }>} />
    </>
  );
}
