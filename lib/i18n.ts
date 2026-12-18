export const locales = ["ar", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "ar";

export function isLocale(v: string): v is Locale {
  return (locales as readonly string[]).includes(v);
}

/** Bilingual string helper used across data + report builders. */
export type L = { ar: string; en: string };
export const tr = (l: L, lang: Locale) => l[lang];

const dict = {
  appName: { ar: "بوصلة القرار", en: "Decision Compass" },
  tagline: { ar: "تقارير وتحليلات لصانعي السياسات", en: "Reports & analytics for policymakers" },
  ministry: { ar: "وزارة المالية — جمهورية مصر العربية", en: "Ministry of Finance — Arab Republic of Egypt" },
  nav: {
    overview: { ar: "لوحة القيادة", en: "Overview" },
    reports: { ar: "التقارير", en: "Reports" },
    interest: { ar: "إنذار مبكر: الفائدة والدين", en: "Early warning: rates & debt" },
    oil: { ar: "أثر النفط على الموازنة", en: "Oil & the budget" },
    alerts: { ar: "مركز التنبيهات المباشرة", en: "Live alert centre" },
    markets: { ar: "مرصد الأسواق والسلع", en: "Markets & commodities" },
    library: { ar: "مكتبة المعرفة", en: "Knowledge library" },
    ask: { ar: "اسأل البوصلة", en: "Ask the Compass" },
  },
  sections: { ar: "الأقسام", en: "Sections" },
  switchLang: { ar: "English", en: "العربية" },
  disclaimer: {
    ar: "أداة مساعدة لدعم القرار وليست بديلاً عن تقدير المسؤول المختص. تحقّق من الأرقام في مصادرها قبل الاعتماد.",
    en: "A decision-support aid, not a substitute for the responsible official's judgement. Verify figures in their sources before relying on them.",
  },
  source: { ar: "المصدر", en: "Source" },
  sources: { ar: "المصادر", en: "Sources" },
  page: { ar: "ص", en: "p." },
  budget: { ar: "الموازنة", en: "Budget" },
  assumption: { ar: "افتراض الموازنة", en: "Budget assumption" },
  latest: { ar: "آخر قراءة", en: "Latest" },
  billionEGP: { ar: "مليار جنيه", en: "EGP bn" },
  pctGDP: { ar: "% من الناتج", en: "% of GDP" },
  create: { ar: "إنشاء", en: "Create" },
  open: { ar: "فتح", en: "Open" },
  delete: { ar: "حذف", en: "Delete" },
  search: { ar: "بحث", en: "Search" },
  loading: { ar: "جارٍ التحميل…", en: "Loading…" },
  tableView: { ar: "عرض كجدول", en: "Show as table" },
  chartView: { ar: "عرض كرسم", en: "Show as chart" },
  reset: { ar: "إعادة الضبط", en: "Reset" },
  status: {
    good: { ar: "ضمن الحدود", en: "Within range" },
    warning: { ar: "تحذير", en: "Warning" },
    critical: { ar: "حرج", en: "Critical" },
  },
} as const;

type Dict = typeof dict;
type Leaf = { ar: string; en: string };
type Resolve<T> = T extends Leaf ? string : { [K in keyof T]: Resolve<T[K]> };

function resolve<T>(node: T, lang: Locale): Resolve<T> {
  if (node && typeof node === "object" && "ar" in (node as object) && "en" in (node as object)) {
    return (node as unknown as Leaf)[lang] as Resolve<T>;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(node as object)) out[k] = resolve(v, lang);
  return out as Resolve<T>;
}

const cache: Partial<Record<Locale, Resolve<Dict>>> = {};
export function getDict(lang: Locale): Resolve<Dict> {
  return (cache[lang] ??= resolve(dict, lang));
}

export function dirOf(lang: Locale) {
  return lang === "ar" ? "rtl" : "ltr";
}
