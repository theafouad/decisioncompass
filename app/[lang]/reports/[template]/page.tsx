import { notFound } from "next/navigation";
import { Studio } from "@/components/Studio";
import { isLocale, locales } from "@/lib/i18n";
import { TEMPLATES } from "@/lib/reports/templates";

export function generateStaticParams() {
  const ids = [...TEMPLATES.filter((t) => t.kind === "report").map((t) => t.id), "custom"];
  return locales.flatMap((lang) => ids.map((template) => ({ lang, template })));
}

export default async function ReportPage({ params }: { params: Promise<{ lang: string; template: string }> }) {
  const { lang, template } = await params;
  if (!isLocale(lang)) notFound();
  return <Studio template={template} lang={lang} />;
}
