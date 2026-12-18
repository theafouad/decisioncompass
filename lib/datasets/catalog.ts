/** Ready-made free sources (no keys). FRED serves full history (decades); the World Bank serves Egypt since 1960. */
import type { CatalogItem } from "./types";

export const CATALOG: CatalogItem[] = [
  // Local — Egypt (World Bank, annual)
  { id: "wb-egy-inflation", kind: "worldbank", ref: "FP.CPI.TOTL.ZG", country: "EGY", category: "local", refreshEveryMin: 1440, starter: true, name: { ar: "التضخم في مصر", en: "Egypt inflation" }, description: { ar: "أسعار المستهلكين، ٪ سنوياً — البنك الدولي", en: "Consumer prices, annual % — World Bank" } },
  { id: "wb-egy-growth", kind: "worldbank", ref: "NY.GDP.MKTP.KD.ZG", country: "EGY", category: "local", refreshEveryMin: 1440, starter: true, name: { ar: "نمو الناتج المحلي في مصر", en: "Egypt GDP growth" }, description: { ar: "٪ سنوياً — البنك الدولي", en: "Annual % — World Bank" } },
  { id: "wb-egy-fx", kind: "worldbank", ref: "PA.NUS.FCRF", country: "EGY", category: "local", refreshEveryMin: 1440, starter: true, name: { ar: "سعر الصرف الرسمي (متوسط سنوي)", en: "Official exchange rate (annual avg.)" }, description: { ar: "جنيه لكل دولار — البنك الدولي", en: "EGP per USD — World Bank" } },
  { id: "wb-egy-debt", kind: "worldbank", ref: "GC.DOD.TOTL.GD.ZS", country: "EGY", category: "local", refreshEveryMin: 1440, name: { ar: "دين الحكومة المركزية", en: "Central government debt" }, description: { ar: "٪ من الناتج — البنك الدولي", en: "% of GDP — World Bank" } },
  { id: "wb-egy-tax", kind: "worldbank", ref: "GC.TAX.TOTL.GD.ZS", country: "EGY", category: "local", refreshEveryMin: 1440, name: { ar: "الإيرادات الضريبية", en: "Tax revenue" }, description: { ar: "٪ من الناتج — البنك الدولي", en: "% of GDP — World Bank" } },
  { id: "wb-egy-lending", kind: "worldbank", ref: "FR.INR.LEND", country: "EGY", category: "local", refreshEveryMin: 1440, name: { ar: "سعر الإقراض", en: "Lending interest rate" }, description: { ar: "٪ — البنك الدولي", en: "% — World Bank" } },
  { id: "wb-egy-remit", kind: "worldbank", ref: "BX.TRF.PWKR.DT.GD.ZS", country: "EGY", category: "local", refreshEveryMin: 1440, name: { ar: "تحويلات العاملين بالخارج", en: "Remittances received" }, description: { ar: "٪ من الناتج — البنك الدولي", en: "% of GDP — World Bank" } },
  { id: "wb-egy-ca", kind: "worldbank", ref: "BN.CAB.XOKA.GD.ZS", country: "EGY", category: "local", refreshEveryMin: 1440, name: { ar: "رصيد الحساب الجاري", en: "Current account balance" }, description: { ar: "٪ من الناتج — البنك الدولي", en: "% of GDP — World Bank" } },
  // Global (FRED)
  { id: "fred-brent-daily", kind: "fred", ref: "DCOILBRENTEU", category: "global", refreshEveryMin: 360, starter: true, name: { ar: "خام برنت يومياً منذ 1987", en: "Brent daily since 1987" }, description: { ar: "دولار/برميل — FRED", en: "USD/bbl — FRED" } },
  { id: "fred-ust10-daily", kind: "fred", ref: "DGS10", category: "global", refreshEveryMin: 360, starter: true, name: { ar: "عائد السندات الأمريكية 10 سنوات", en: "US 10-year yield" }, description: { ar: "٪ يومياً منذ 1962 — FRED", en: "% daily since 1962 — FRED" } },
  { id: "fred-wheat", kind: "fred", ref: "PWHEAMTUSDM", category: "global", refreshEveryMin: 1440, name: { ar: "سعر القمح العالمي", en: "Global wheat price" }, description: { ar: "دولار/طن شهرياً — FRED", en: "USD/mt monthly — FRED" } },
  { id: "fred-dollar", kind: "fred", ref: "DTWEXBGS", category: "global", refreshEveryMin: 360, name: { ar: "مؤشر الدولار الأمريكي", en: "US dollar index (broad)" }, description: { ar: "يومي — FRED", en: "Daily — FRED" } },
  { id: "fred-vix", kind: "fred", ref: "VIXCLS", category: "global", refreshEveryMin: 360, name: { ar: "مؤشر التقلب VIX", en: "Volatility index (VIX)" }, description: { ar: "قياس قلق الأسواق — FRED", en: "Market stress gauge — FRED" } },
  { id: "fred-us-cpi", kind: "fred", ref: "CPIAUCSL", category: "global", refreshEveryMin: 1440, name: { ar: "التضخم الأمريكي (مؤشر الأسعار)", en: "US consumer price index" }, description: { ar: "شهري — FRED", en: "Monthly — FRED" } },
];

export const sourceUrl = (kind: "fred" | "worldbank", ref: string, country = "EGY") =>
  kind === "fred"
    ? `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${encodeURIComponent(ref)}`
    : `https://api.worldbank.org/v2/country/${encodeURIComponent(country)}/indicator/${encodeURIComponent(ref)}?format=json&per_page=20000`;

/** Display name in the UI language: ready sources are bilingual, user datasets keep their own name. */
export function datasetName(d: { id: string; name: string }, lang: "ar" | "en") {
  return CATALOG.find((c) => c.id === d.id)?.name[lang] ?? d.name;
}
