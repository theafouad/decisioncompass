import { notFound } from "next/navigation";
import { IndicatorTable, MarketHighlights } from "@/components/IndicatorTable";
import { MarketsLive } from "@/components/MarketsLive";
import { Card, PageHeader } from "@/components/ui";
import { PLANNED_DATASETS } from "@/lib/data/sources";
import { isLocale } from "@/lib/i18n";

export default async function Markets({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={A("الأسواق", "Markets")}
        title={A("أسعار المؤشرات المؤثرة على الموازنة اليوم", "Today's budget-relevant market prices")}
        desc={A("مرتبة ومقارنة بافتراضات الموازنة، وتتجدد تلقائياً.", "Ranked and compared with budget assumptions; refreshes automatically.")}
      />

      <MarketHighlights lang={lang} />
      <IndicatorTable lang={lang} />

      <h2 className="pt-2 text-[18px] font-bold text-navy">{A("تفاصيل كل مؤشر", "Indicator details")}</h2>
      <MarketsLive lang={lang} />

      <Card title={A("مصادر البيانات وحالة الربط", "Data sources and connection status")}>
        <div className="overflow-x-auto">
          <table className="data">
            <thead>
              <tr>
                <th>{A("المصدر", "Source")}</th>
                <th>{A("المحتوى", "Content")}</th>
                <th>{A("الدورية", "Frequency")}</th>
                <th>{A("الحالة", "Status")}</th>
              </tr>
            </thead>
            <tbody>
              {PLANNED_DATASETS.map((d) => (
                <tr key={d.name}>
                  <td className="font-medium" dir="ltr">
                    <a href={d.url} target="_blank" rel="noreferrer" className="hover:text-brand">
                      {d.name}
                    </a>
                  </td>
                  <td>{d.desc[lang]}</td>
                  <td>{d.freq[lang]}</td>
                  <td>
                    <span className={`chip ${d.status === "snapshot" ? "status-good" : ""}`}>
                      {d.status === "snapshot" ? A("لقطة بيانات مدمجة", "Snapshot loaded") : A("موصل مخطط", "Connector planned")}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
