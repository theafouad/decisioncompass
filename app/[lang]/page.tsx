import Link from "next/link";
import { notFound } from "next/navigation";
import { Chart } from "@/components/charts";
import { HomeTabs, TopAlerts } from "@/components/HomeTabs";
import { Card, CiteList, Kpi } from "@/components/ui";
import { BUDGET, FY, INTEREST, SENSITIVITY } from "@/lib/data/budget";
import { MARKET } from "@/lib/data/market";
import { bn, fyLabel, num, pct } from "@/lib/format";
import { isLocale } from "@/lib/i18n";
import { TEMPLATES } from "@/lib/reports/templates";
import kbStats from "@/data/kb-stats.json";

export default async function Overview({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const i = 4;
  const intRev = (BUDGET.interest[i] / BUDGET.revenues[i]) * 100;
  const docs = Object.keys(kbStats).length;
  const pages = Object.values(kbStats as Record<string, { kept: number }>).reduce((a, v) => a + v.kept, 0);

  const overview = (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Kpi lang={lang} label={A("الإيرادات العامة", "Total revenue")} value={bn(BUDGET.revenues[i], lang, 0)} sub={A(`${pct(BUDGET.ratios.revenuesGDP[i], lang)} من الناتج`, `${pct(BUDGET.ratios.revenuesGDP[i], lang)} of GDP`)} />
        <Kpi lang={lang} label={A("المصروفات العامة", "Total spending")} value={bn(BUDGET.expenditures[i], lang, 0)} sub={A(`${pct(BUDGET.ratios.expendituresGDP[i], lang)} من الناتج`, `${pct(BUDGET.ratios.expendituresGDP[i], lang)} of GDP`)} />
        <Kpi lang={lang} label={A("مدفوعات الفوائد", "Interest payments")} value={bn(BUDGET.interest[i], lang, 0)} sub={A(`${pct(intRev, lang)} من الإيرادات`, `${pct(intRev, lang)} of revenue`)} level={intRev >= 70 ? "critical" : intRev >= 62 ? "warning" : "good"} />
        <Kpi lang={lang} label={A("العجز الكلي", "Overall deficit")} value={pct(BUDGET.ratios.overallDeficitGDP[i], lang)} sub={A(`مقابل ${pct(7.3, lang)} في 2026/2025`, `vs ${pct(7.3, lang)} in FY2025/26`)} />
        <Kpi lang={lang} label={A("الفائض الأولي", "Primary surplus")} value={pct(BUDGET.ratios.primarySurplusGDP[i], lang)} sub={bn(BUDGET.primarySurplus[i], lang, 0)} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <TopAlerts lang={lang} />
        <Card title={A("عبء الفوائد", "Interest burden")}>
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

      <Card title={A("تقارير جاهزة", "Ready reports")} actions={<Link href={`/${lang}/reports`} className="text-xs font-medium text-brand">{A("كل التقارير", "All reports")}</Link>}>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {TEMPLATES.map((t) => (
            <Link key={t.id} href={`/${lang}/${t.kind === "dashboard" ? t.href : `reports/${t.id}`}`} className="group rounded-xl border border-line p-4 transition hover:border-brand hover:bg-brand-soft/40">
              <div className="mb-2 flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-soft text-sm text-brand">{t.icon}</span>
                <span className="chip">{t.kind === "dashboard" ? A("لوحة مؤشرات", "Dashboard") : A("تقرير", "Report")}</span>
              </div>
              <div className="text-sm font-semibold leading-relaxed group-hover:text-brand">{t.title[lang]}</div>
              <div className="mt-1 text-xs leading-relaxed text-muted">{t.desc[lang]}</div>
            </Link>
          ))}
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <Kpi lang={lang} label={A("وثائق في قاعدة المعرفة", "Documents in knowledge base")} value={num(docs, lang, 0)} sub={A(`${num(pages, lang, 0)} صفحة مفهرسة + مقتطفات محققة`, `${num(pages, lang, 0)} indexed pages + verified excerpts`)} />
        <Kpi lang={lang} label={A("سلاسل بيانات السوق", "Market data series")} value={num(MARKET.length, lang, 0)} sub={A("شهرية — صندوق النقد والاحتياطي الفيدرالي (FRED)", "Monthly — IMF & Federal Reserve (FRED)")} />
        <Kpi lang={lang} label={A("حساسيات رسمية مدمجة", "Official sensitivities built in")} value={num(6, lang, 0)} sub={A("الفائدة، الصرف، النمو/الضرائب، السويس، التحوط، العجز", "Rates, FX, growth/tax, Suez, hedging, deficit")} />
      </div>
    </div>
  );

  return <HomeTabs lang={lang} overview={overview} />;
}
