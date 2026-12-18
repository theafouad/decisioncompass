import { notFound } from "next/navigation";
import { BudgetMap } from "@/components/BudgetMap";
import { PageHeader } from "@/components/ui";
import { isLocale } from "@/lib/i18n";

export default async function BudgetMapPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={A("خريطة الموازنة", "Budget map")}
        title={A("أين تذهب أموال الموازنة؟", "Where does the budget go?")}
        desc={A(
          "خريطة ثلاثية الأبعاد لمصروفات مشروع موازنة 2027/2026 حسب القطاع (التصنيف الوظيفي) والإيرادات حسب المصدر. اضغط على أي قطاع لترى حجمه وحصته وتطوره وأهم الجهات التابعة له.",
          "A 3D map of the FY2026/27 draft budget: spending by sector (functional classification) and revenue by source. Click any sector to see its size, share, trend and main bodies.",
        )}
      />
      <BudgetMap lang={lang} />
    </div>
  );
}
