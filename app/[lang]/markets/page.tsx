import { notFound } from "next/navigation";
import { Chart } from "@/components/charts";
import { Card, CiteList, PageHeader, StatusChip } from "@/components/ui";
import { MARKET, changePct, lastPoint, levelOf } from "@/lib/data/market";
import { PLANNED_DATASETS } from "@/lib/data/sources";
import { monthLabel, num, signed } from "@/lib/format";
import { isLocale } from "@/lib/i18n";

export default async function Markets({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={A("مرصد الأسواق", "Markets monitor")}
        title={A("مرصد الأسواق والسلع العالمية", "Global markets & commodities monitor")}
        desc={A(
          "متابعة شهرية للمتغيرات العالمية الأكثر تأثيراً على الموازنة، مع مقارنة كل مؤشر بمستواه عند إعداد الموازنة وتصنيف حالة الإنذار.",
          "Monthly tracking of the global variables that matter most for the budget, each compared with its level at budget preparation and classified by alert status.",
        )}
      />

      <div className="grid gap-6 xl:grid-cols-2">
        {MARKET.map((s) => {
          const lp = lastPoint(s);
          const ref = s.reference!;
          const dev = ((lp.value - ref.value) / ref.value) * 100;
          return (
            <Card key={s.id}>
              <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-[15px] font-semibold">{s.name[lang]}</h2>
                  <div className="text-xs text-muted">{s.unit[lang]}</div>
                </div>
                <StatusChip level={levelOf(s)} lang={lang} />
              </div>
              <div className="mb-4 grid grid-cols-3 gap-3 text-center">
                <Stat label={`${A("آخر قراءة", "Latest")} · ${monthLabel(lp.date, lang)}`} value={num(lp.value, lang, 2)} />
                <Stat label={A("التغير السنوي", "Year-on-year")} value={`${signed(changePct(s, 12), lang, 1)}%`} />
                <Stat label={A("الانحراف عن المرجع", "Vs reference")} value={`${signed(dev, lang, 1)}%`} />
              </div>
              <Chart
                lang={lang}
                height={200}
                spec={{
                  kind: "line",
                  title: s.name[lang],
                  unit: s.unit[lang] === "%" ? "%" : "",
                  labels: s.points.map((p) => monthLabel(p.date, lang)),
                  series: [{ name: s.name[lang], values: s.points.map((p) => p.value), slot: 1 }],
                  refLine: { value: ref.value, label: ref.label[lang] },
                }}
              />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-muted">
                  {A("حدود الإنذار", "Alert thresholds")}: {A("تحذير", "warn")} ≥ {num(s.thresholds!.warning, lang, 2)} · {A("حرج", "critical")} ≥ {num(s.thresholds!.critical, lang, 2)}
                </span>
                <CiteList lang={lang} cites={[{ source: s.source }]} />
              </div>
            </Card>
          );
        })}
      </div>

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

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-bg px-2 py-2">
      <div className="num text-lg font-bold">{value}</div>
      <div className="text-[11px] leading-tight text-muted">{label}</div>
    </div>
  );
}
