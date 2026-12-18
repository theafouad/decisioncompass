import Link from "next/link";
import { notFound } from "next/navigation";
import { Chart } from "@/components/charts";
import { HomeTabs } from "@/components/HomeTabs";
import { Card, CiteList, Kpi } from "@/components/ui";
import { BUDGET, FY, INTEREST, SENSITIVITY } from "@/lib/data/budget";
import { bn, fyLabel, pct } from "@/lib/format";
import { isLocale } from "@/lib/i18n";
import { TEMPLATES } from "@/lib/reports/templates";

export default async function Overview({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const i = 4;
  const intRev = (BUDGET.interest[i] / BUDGET.revenues[i]) * 100;

  const overview = (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Kpi lang={lang} label={A("الإيرادات العامة", "Total revenue")} value={bn(BUDGET.revenues[i], lang, 0)} sub={A(`${pct(BUDGET.ratios.revenuesGDP[i], lang)} من الناتج`, `${pct(BUDGET.ratios.revenuesGDP[i], lang)} of GDP`)} />
        <Kpi lang={lang} label={A("المصروفات العامة", "Total spending")} value={bn(BUDGET.expenditures[i], lang, 0)} sub={A(`${pct(BUDGET.ratios.expendituresGDP[i], lang)} من الناتج`, `${pct(BUDGET.ratios.expendituresGDP[i], lang)} of GDP`)} />
        <Kpi lang={lang} label={A("مدفوعات الفوائد", "Interest payments")} value={bn(BUDGET.interest[i], lang, 0)} sub={A(`${pct(intRev, lang)} من الإيرادات`, `${pct(intRev, lang)} of revenue`)} level={intRev >= 70 ? "critical" : intRev >= 62 ? "warning" : "good"} />
        <Kpi lang={lang} label={A("العجز الكلي", "Overall deficit")} value={pct(BUDGET.ratios.overallDeficitGDP[i], lang)} sub={A(`مقابل ${pct(7.3, lang)} في 2026/2025`, `vs ${pct(7.3, lang)} in FY2025/26`)} />
        <Kpi lang={lang} label={A("الفائض الأولي", "Primary surplus")} value={pct(BUDGET.ratios.primarySurplusGDP[i], lang)} sub={bn(BUDGET.primarySurplus[i], lang, 0)} />
      </div>

      <div>
        <Card>
          <Chart
            lang={lang}
            height={230}
            spec={{
              kind: "bar",
              title: A("الفوائد مقابل الإيرادات (مليار جنيه)", "Interest vs revenue (EGP bn)"),
              unit: A("مليار جنيه", "EGP bn"),
              labels: FY.map((f) => fyLabel(f, lang)),
              series: [
                { name: A("الإيرادات", "Revenue"), values: BUDGET.revenues.map((v) => v / 1000), slot: 1 },
                { name: A("الفوائد", "Interest"), values: BUDGET.interest.map((v) => v / 1000), slot: 2 },
              ],
            }}
          />
          <p className="mt-3 text-sm leading-relaxed text-muted">
            {A(
              `تراجعت نسبة الفوائد إلى الإيرادات من ${pct((BUDGET.interest[3] / BUDGET.revenues[3]) * 100, lang)} إلى ${pct(intRev, lang)}، لكنها تظل شديدة الحساسية: كل نقطة فائدة تضيف ${bn(SENSITIVITY.interestPerPp, lang, 0)}. الفوائد الخارجية ${bn(INTEREST.external[i], lang, 0)}.`,
              `Interest-to-revenue falls from ${pct((BUDGET.interest[3] / BUDGET.revenues[3]) * 100, lang)} to ${pct(intRev, lang)}, but remains highly sensitive: each point of rates adds ${bn(SENSITIVITY.interestPerPp, lang, 0)}. External interest is ${bn(INTEREST.external[i], lang, 0)}.`,
            )}
          </p>
          <div className="mt-3">
            <CiteList lang={lang} cites={[BUDGET.cite, SENSITIVITY.cites.interest]} />
          </div>
        </Card>
      </div>

    </div>
  );

  const reports = (
    <section>
      <div className="mb-3 flex items-end justify-between">
        <h2 className="text-[18px] font-bold text-navy">{A("أحدث التقارير", "Latest reports")}</h2>
        <Link href={`/${lang}/reports`} className="text-[13px] font-semibold text-brand hover:underline">
          {A("كل التقارير", "All reports")}
        </Link>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {TEMPLATES.filter((t) => t.kind === "report")
          .slice(0, 3)
          .map((t) => (
            <Link key={t.id} href={`/${lang}/reports/${t.id}`} className="doc-card group">
              <div className="h-[3px] bg-gold" aria-hidden />
              <div className="flex flex-1 flex-col gap-1.5 p-5">
                <span className="text-[11px] font-bold text-gold-ink">{A("تقرير تحليلي", "Analytical report")}</span>
                <h3 className="text-[15px] font-bold leading-relaxed text-navy group-hover:text-brand">{t.title[lang]}</h3>
                <p className="text-[12.5px] leading-relaxed text-muted">{t.desc[lang]}</p>
              </div>
            </Link>
          ))}
      </div>
    </section>
  );

  return <HomeTabs lang={lang} overview={overview} reports={reports} />;
}
