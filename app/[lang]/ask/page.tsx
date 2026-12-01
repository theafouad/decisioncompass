import { notFound } from "next/navigation";
import { Ask } from "@/components/Ask";
import { PageHeader } from "@/components/ui";
import { isLocale } from "@/lib/i18n";

export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  return (
    <>
      <PageHeader
        eyebrow={A("اسأل البوصلة", "Ask the Compass")}
        title={A("أسئلة تحليلية بإجابات موثقة", "Analytical questions, sourced answers")}
        desc={A(
          "اطرح سؤالاً بالعربية أو الإنجليزية؛ يستدعي النظام المؤشرات المهيكلة والمقتطفات ذات الصلة من الوثائق ويعرضها مع مصادرها.",
          "Ask in Arabic or English; the system retrieves structured indicators and relevant document excerpts and shows them with their sources.",
        )}
      />
      <Ask lang={lang} />
    </>
  );
}
