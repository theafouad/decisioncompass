import type { L } from "../i18n";

export type SourceKind = "mof-pdf" | "dataset" | "press" | "intl";

export type Source = {
  id: string;
  title: L;
  publisher: L;
  date: string;
  kind: SourceKind;
  url?: string;
  file?: string;
  frequency?: L;
  status?: "ingested" | "snapshot" | "connector-planned";
};

export const SOURCES: Source[] = [
  {
    id: "fs",
    title: { ar: "البيان المالي عن مشروع الموازنة العامة للدولة 2027/2026", en: "Financial Statement on the Draft State Budget FY2026/27" },
    publisher: { ar: "وزارة المالية", en: "Ministry of Finance" },
    date: "2026-04",
    kind: "mof-pdf",
    file: "albyan_almaly_llsnt_almalyt_2026_2027_bbae8dce6d.pdf",
    url: "https://mof.gov.eg",
    status: "ingested",
  },
  {
    id: "as",
    title: { ar: "البيان التحليلي لمشروع الموازنة العامة للدولة 2027/2026", en: "Analytical Statement of the Draft State Budget FY2026/27" },
    publisher: { ar: "وزارة المالية", en: "Ministry of Finance" },
    date: "2026-04",
    kind: "mof-pdf",
    file: "albyan_althlyla_llsnt_almalyt_2026_2027_a2287b9c0c.pdf",
    url: "https://mof.gov.eg",
    status: "ingested",
  },
  {
    id: "ss",
    title: { ar: "البيان الإحصائي — موازنات الهيئات العامة الاقتصادية 2027/2026", en: "Statistical Statement — Economic Authorities' Budgets FY2026/27" },
    publisher: { ar: "وزارة المالية", en: "Ministry of Finance" },
    date: "2026-04",
    kind: "mof-pdf",
    file: "albyan_alihsaya_llsnt_almalyt_2026_2027_4be083fd13 (1).pdf",
    url: "https://mof.gov.eg",
    status: "ingested",
  },
  {
    id: "bc",
    title: { ar: "منشور إعداد الموازنة العامة للعام المالي 2027/2026", en: "Budget Preparation Circular FY2026/27" },
    publisher: { ar: "وزارة المالية", en: "Ministry of Finance" },
    date: "2025-12",
    kind: "mof-pdf",
    file: "mnshwr_iedad_almwaznt_lleam_almaly_2026_2027_078496cfd6.pdf",
    url: "https://mof.gov.eg",
    status: "ingested",
  },
  {
    id: "cr",
    title: { ar: "تقرير المخاطر المالية المرتبطة بالتغيرات المناخية — ملحق موازنة 2027/2026", en: "Climate-related Fiscal Risks Report — FY2026/27 Budget Annex" },
    publisher: { ar: "وزارة المالية", en: "Ministry of Finance" },
    date: "2026-06",
    kind: "mof-pdf",
    file: "tqryr_en_almkhatr_almalyt_almrtbtt_baltghyrat_almnakhyt_mlhq_lmwaznt_aleam_almaly_2026_2027_ywnyw_2026_98454c378e.pdf",
    url: "https://mof.gov.eg",
    status: "ingested",
  },
  {
    id: "fred-brent",
    title: { ar: "السعر العالمي لخام برنت (دولار/برميل)", en: "Global price of Brent crude (USD/bbl)" },
    publisher: { ar: "صندوق النقد الدولي عبر FRED", en: "IMF via FRED (St. Louis Fed)" },
    date: "2026-09",
    kind: "dataset",
    url: "https://fred.stlouisfed.org/series/POILBREUSDM",
    frequency: { ar: "شهري", en: "Monthly" },
    status: "snapshot",
  },
  {
    id: "fred-wheat",
    title: { ar: "السعر العالمي للقمح (دولار/طن)", en: "Global price of wheat (USD/mt)" },
    publisher: { ar: "صندوق النقد الدولي عبر FRED", en: "IMF via FRED" },
    date: "2026-09",
    kind: "dataset",
    url: "https://fred.stlouisfed.org/series/PWHEAMTUSDM",
    frequency: { ar: "شهري", en: "Monthly" },
    status: "snapshot",
  },
  {
    id: "fred-gas",
    title: { ar: "سعر الغاز الطبيعي في أوروبا (دولار/مليون وحدة حرارية)", en: "Natural gas price, EU (USD/MMBtu)" },
    publisher: { ar: "صندوق النقد الدولي عبر FRED", en: "IMF via FRED" },
    date: "2026-09",
    kind: "dataset",
    url: "https://fred.stlouisfed.org/series/PNGASEUUSDM",
    frequency: { ar: "شهري", en: "Monthly" },
    status: "snapshot",
  },
  {
    id: "fred-ff",
    title: { ar: "سعر الفائدة الفعلي على الأموال الفيدرالية الأمريكية", en: "US Federal Funds effective rate" },
    publisher: { ar: "الاحتياطي الفيدرالي عبر FRED", en: "Federal Reserve via FRED" },
    date: "2026-10",
    kind: "dataset",
    url: "https://fred.stlouisfed.org/series/FEDFUNDS",
    frequency: { ar: "شهري", en: "Monthly" },
    status: "snapshot",
  },
  {
    id: "fred-gs10",
    title: { ar: "عائد سندات الخزانة الأمريكية لأجل 10 سنوات", en: "US Treasury 10-year yield" },
    publisher: { ar: "الاحتياطي الفيدرالي عبر FRED", en: "Federal Reserve via FRED" },
    date: "2026-10",
    kind: "dataset",
    url: "https://fred.stlouisfed.org/series/GS10",
    frequency: { ar: "شهري", en: "Monthly" },
    status: "snapshot",
  },
  {
    id: "press-assumptions",
    title: { ar: "افتراضات الموازنة: برنت 75 دولاراً وسعر صرف 47 جنيهاً (مؤتمر وزير المالية 11 أبريل 2026)", en: "Budget assumptions: Brent $75, EGP 47/USD (Finance Minister press conference, 11 Apr 2026)" },
    publisher: { ar: "الأهرام أونلاين / إنتربرايز", en: "Ahram Online / EnterpriseAM" },
    date: "2026-04",
    kind: "press",
    url: "https://english.ahram.org.eg/News/565961.aspx",
  },
  {
    id: "press-oil-k",
    title: { ar: "تقدير صحفي: كل دولار إضافي في سعر البرميل يرفع الأعباء بنحو 4.5 مليار جنيه", en: "Press estimate: each extra $1/bbl adds ~EGP 4.5bn in costs" },
    publisher: { ar: "بانكير نيوز", en: "Banker News" },
    date: "2026-07",
    kind: "press",
    url: "https://banker.news/145897",
  },
  {
    id: "imf-2026",
    title: { ar: "صندوق النقد الدولي — تقرير خبراء مصر 2026", en: "IMF — Egypt Staff Report 2026" },
    publisher: { ar: "صندوق النقد الدولي", en: "International Monetary Fund" },
    date: "2026",
    kind: "intl",
    url: "https://www.imf.org/-/media/files/publications/cr/2026/english/1egyea2026002.pdf",
  },
];

/** External datasets listed in the challenge brief — connectors to be wired. */
export const PLANNED_DATASETS: { name: string; desc: L; freq: L; url: string; status: Source["status"] }[] = [
  { name: "MoF Monthly Financial Report", desc: { ar: "مؤشرات التقرير المالي الشهري", en: "Monthly fiscal indicators" }, freq: { ar: "شهري", en: "Monthly" }, url: "https://mof.gov.eg", status: "connector-planned" },
  { name: "World Bank Pink Sheet", desc: { ar: "أسعار الحبوب والزيوت والسكر والأسمدة والمعادن والطاقة", en: "Grains, oils, sugar, fertilizers, metals, energy" }, freq: { ar: "شهري", en: "Monthly" }, url: "https://www.worldbank.org/en/research/commodity-markets", status: "connector-planned" },
  { name: "FAO Food Price Index", desc: { ar: "مؤشر أسعار الغذاء العالمي ومؤشراته الفرعية", en: "Global food price index & sub-indices" }, freq: { ar: "شهري", en: "Monthly" }, url: "https://www.fao.org/worldfoodsituation/foodpricesindex/en/", status: "connector-planned" },
  { name: "IMF Primary Commodity Prices", desc: { ar: "أسعار السلع الأولية (غذاء، معادن، طاقة)", en: "Primary commodity prices" }, freq: { ar: "شهري", en: "Monthly" }, url: "https://www.imf.org/en/Research/commodity-prices", status: "snapshot" },
  { name: "AMIS Market Monitor", desc: { ar: "وضع أسواق القمح والأرز والذرة وفول الصويا", en: "Wheat, rice, maize, soy market situation" }, freq: { ar: "شهري", en: "Monthly" }, url: "https://www.amis-outlook.org/amis-monitoring", status: "connector-planned" },
  { name: "USDA WASDE / PSD Online", desc: { ar: "الإنتاج والاستهلاك والتجارة والمخزون حسب الدولة", en: "Production, use, trade, stocks by country" }, freq: { ar: "شهري", en: "Monthly" }, url: "https://apps.fas.usda.gov/psdonline/", status: "connector-planned" },
  { name: "CME Group (CBOT)", desc: { ar: "العقود الآجلة للقمح والذرة وفول الصويا", en: "Wheat, corn, soy futures" }, freq: { ar: "يومي", en: "Daily" }, url: "https://www.cmegroup.com", status: "connector-planned" },
  { name: "UN Comtrade", desc: { ar: "الواردات CIF والصادرات FOB لكل دولة وسلعة", en: "CIF imports / FOB exports by country & product" }, freq: { ar: "شهري/سنوي", en: "Monthly/annual" }, url: "https://comtradeplus.un.org", status: "connector-planned" },
  { name: "ITC Trade Map", desc: { ar: "بيانات الصادرات والواردات", en: "Export/import statistics" }, freq: { ar: "شهري/سنوي", en: "Monthly/annual" }, url: "https://www.trademap.org", status: "connector-planned" },
  { name: "FAOSTAT Fertilizers / IFASTAT", desc: { ar: "إنتاج واستخدام وتجارة الأسمدة", en: "Fertilizer production, use & trade" }, freq: { ar: "سنوي", en: "Annual" }, url: "https://www.fao.org/faostat/", status: "connector-planned" },
];

export const sourceById = (id: string) => SOURCES.find((s) => s.id === id);
