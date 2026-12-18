/**
 * Spending by function (COFOG-based functional classification) — FY2026/27 draft budget.
 * Million EGP. Years follow FY: 2022/23, 2023/24, 2024/25 (actual), 2025/26 (budget), 2026/27 (draft).
 *
 * Sources:
 *  - Totals by year: Financial Statement, table 9 (PDF p.151); Analytical Statement annex 4 table (A) (PDF p.111).
 *  - Economic breakdown FY2026/27: Analytical Statement annex 4 tables (A/1)–(A/9) (PDF pp.113–121);
 *    Financial Statement table 10 (PDF p.152) for "other functions".
 *  - Administrative split FY2026/27: Analytical Statement annex 4 table (B) (PDF p.122).
 *  - Main bodies per sector: Financial Statement (PDF pp.147–150). The page listing the bodies of the
 *    public order, economic affairs and environment sectors (PDF p.148) is not legible in the copy
 *    available, so those sectors show the standard COFOG scope instead.
 *
 * Budget documents do not publish revenue by ministry or sector: revenue is collected centrally and
 * shown by source (taxes, grants, other revenue) — see REVENUE_SOURCES below.
 */
import type { Cite } from "./budget";
import { BUDGET } from "./budget";
import type { L } from "../i18n";

export type Economic = { wages: number; goods: number; interest: number; subsidies: number; other: number; investment: number };
export type Admin = { serviceAuthorities: number; localAdmin: number; adminApparatus: number };

export type Sector = {
  id: string;
  name: L;
  scope: L;
  /** Main bodies named in the Financial Statement; empty when the source page is illegible. */
  bodies: { ar: string[]; en: string[] };
  bodiesNote?: L;
  totals: number[];
  economic2627: Economic;
  admin2627: Admin;
  cites: Cite[];
};

const AS = (page: number): Cite => ({ source: "as", page });
const FS = (page: number): Cite => ({ source: "fs", page });

export const SECTORS: Sector[] = [
  {
    id: "general",
    name: { ar: "الخدمات العامة", en: "General public services" },
    scope: {
      ar: "الأجهزة التنفيذية والتشريعية والشئون القانونية، البحوث الأساسية، معاملات الدين العام والتحويلات ذات الطبيعة العامة. يشمل فوائد الدين العام (٢٫٤ تريليون جنيه).",
      en: "Executive and legislative organs, legal affairs, basic research, public-debt transactions and general transfers. Includes public-debt interest (EGP 2.4tn).",
    },
    bodies: {
      ar: ["رئاسة الجمهورية", "مجلس النواب", "مجلس الشيوخ", "مجلس الوزراء", "المجالس التخصصية", "دواوين عموم المحافظات", "الجهاز المركزي للمحاسبات", "وزارة المالية ومصالحها", "وزارة الخارجية والتعاون الدولي والمصريين بالخارج"],
      en: ["Presidency", "House of Representatives", "Senate", "Cabinet", "Specialised councils", "Governorate offices", "Central Auditing Organisation", "Ministry of Finance and its agencies", "Ministry of Foreign Affairs, International Cooperation and Egyptians Abroad"],
    },
    totals: [908087, 1505806, 2090300, 2718663, 3026519],
    economic2627: { wages: 212511, goods: 131250, interest: 2399330, subsidies: 80765, other: 92874, investment: 109789 },
    admin2627: { serviceAuthorities: 11073, localAdmin: 80084, adminApparatus: 2935362 },
    cites: [FS(151), AS(113), AS(122), FS(147)],
  },
  {
    id: "order",
    name: { ar: "النظام العام وشئون السلامة العامة", en: "Public order and safety" },
    scope: { ar: "وفق التصنيف الدولي: خدمات الشرطة، الحماية المدنية والإطفاء، المحاكم، السجون.", en: "Per COFOG: police, civil protection and fire services, law courts, prisons." },
    bodies: { ar: [], en: [] },
    bodiesNote: { ar: "قائمة الجهات في البيان المالي (ص148) غير مقروءة في النسخة المتاحة.", en: "The list of bodies in the Financial Statement (p.148) is not legible in the available copy." },
    totals: [107354, 127804, 148366, 140859, 172107],
    economic2627: { wages: 123637, goods: 22520, interest: 0, subsidies: 4386, other: 1826, investment: 19738 },
    admin2627: { serviceAuthorities: 3645, localAdmin: 0, adminApparatus: 168462 },
    cites: [FS(151), AS(114), AS(122)],
  },
  {
    id: "economic",
    name: { ar: "الشئون الاقتصادية", en: "Economic affairs" },
    scope: { ar: "وفق التصنيف الدولي: الزراعة والري، الوقود والطاقة، الصناعة، النقل، الاتصالات.", en: "Per COFOG: agriculture and irrigation, fuel and energy, industry, transport, communications." },
    bodies: { ar: [], en: [] },
    bodiesNote: { ar: "قائمة الجهات في البيان المالي (ص148) غير مقروءة في النسخة المتاحة.", en: "The list of bodies in the Financial Statement (p.148) is not legible in the available copy." },
    totals: [136395, 173739, 198498, 155867, 192104],
    economic2627: { wages: 33792, goods: 21571, interest: 1762, subsidies: 20074, other: 9073, investment: 105832 },
    admin2627: { serviceAuthorities: 98104, localAdmin: 8935, adminApparatus: 85065 },
    cites: [FS(151), AS(115), AS(122)],
  },
  {
    id: "environment",
    name: { ar: "حماية البيئة", en: "Environmental protection" },
    scope: { ar: "وفق التصنيف الدولي: إدارة المخلفات، الحد من التلوث، حماية التنوع البيولوجي.", en: "Per COFOG: waste management, pollution abatement, biodiversity protection." },
    bodies: { ar: [], en: [] },
    bodiesNote: { ar: "قائمة الجهات في البيان المالي (ص148) غير مقروءة في النسخة المتاحة.", en: "The list of bodies in the Financial Statement (p.148) is not legible in the available copy." },
    totals: [6665, 6911, 8240, 5645, 6563],
    economic2627: { wages: 2364, goods: 2093, interest: 149, subsidies: 141, other: 254, investment: 1562 },
    admin2627: { serviceAuthorities: 4459, localAdmin: 0, adminApparatus: 2104 },
    cites: [FS(151), AS(116), AS(122)],
  },
  {
    id: "housing",
    name: { ar: "الإسكان والمرافق المجتمعية", en: "Housing and community amenities" },
    scope: { ar: "الإسكان والتنمية العمرانية، مياه الشرب والصرف الصحي.", en: "Housing and urban development, drinking water and sanitation." },
    bodies: {
      ar: ["وزارة الإسكان والمرافق والمجتمعات العمرانية", "مديريات الإسكان بالمحافظات", "الجهاز المركزي للتعمير", "الهيئة العامة للتخطيط العمراني", "الهيئة القومية لمياه الشرب والصرف الصحي", "الجهاز التنفيذي لمياه الشرب والصرف الصحي"],
      en: ["Ministry of Housing, Utilities and Urban Communities", "Governorate housing directorates", "Central Agency for Reconstruction", "General Organisation for Physical Planning", "National Organisation for Potable Water and Sanitary Drainage", "Executive Agency for Water and Sanitation"],
    },
    totals: [90638, 99426, 133591, 142519, 177367],
    economic2627: { wages: 1793, goods: 1409, interest: 12699, subsidies: 9115, other: 103, investment: 152248 },
    admin2627: { serviceAuthorities: 116227, localAdmin: 576, adminApparatus: 60564 },
    cites: [FS(151), AS(117), AS(122), FS(149)],
  },
  {
    id: "health",
    name: { ar: "الصحة", en: "Health" },
    scope: { ar: "المستشفيات والعيادات الخارجية، المستشفيات المتخصصة، المراكز الطبية ومراكز الأمومة، الصحة العامة، البحوث الصحية.", en: "Hospitals and outpatient clinics, specialised hospitals, medical and maternity centres, public health, health research." },
    bodies: {
      ar: ["وزارة الصحة", "مديريات الشئون الصحية بالمحافظات", "المستشفيات العامة", "المستشفيات الجامعية", "المراكز الطبية المتخصصة", "الهيئة العامة للمستشفيات والمعاهد التعليمية", "هيئة الدواء المصرية", "معهد بحوث أمراض العيون"],
      en: ["Ministry of Health", "Governorate health directorates", "General hospitals", "University hospitals", "Specialised medical centres", "General Organisation for Teaching Hospitals and Institutes", "Egyptian Drug Authority", "Research Institute of Ophthalmology"],
    },
    totals: [146549, 191077, 234450, 246191, 301995],
    economic2627: { wages: 129432, goods: 65458, interest: 1527, subsidies: 16915, other: 3753, investment: 84910 },
    admin2627: { serviceAuthorities: 101889, localAdmin: 79425, adminApparatus: 120681 },
    cites: [FS(151), AS(118), AS(122), FS(149)],
  },
  {
    id: "culture",
    name: { ar: "الشباب والثقافة والشئون الدينية", en: "Youth, culture and religion" },
    scope: { ar: "الخدمات الشبابية والرياضية، الثقافية، الإذاعة والنشر، الخدمات الدينية.", en: "Youth and sports services, culture, broadcasting and publishing, religious services." },
    bodies: {
      ar: ["وزارة الشباب والرياضة", "مديريات الشباب والرياضة بالمحافظات", "وزارة الثقافة", "المجلس الأعلى للآثار", "المركز القومي للسينما", "المجلس الأعلى لتنظيم الإعلام", "الهيئة العامة لقصور الثقافة", "وزارة الدولة للإعلام", "الهيئة العامة للاستعلامات", "مكتبة الإسكندرية", "الهيئة العامة لدار الكتب والوثائق القومية"],
      en: ["Ministry of Youth and Sports", "Governorate youth and sports directorates", "Ministry of Culture", "Supreme Council of Antiquities", "National Film Centre", "Supreme Council for Media Regulation", "General Organisation for Culture Palaces", "Ministry of State for Media", "State Information Service", "Bibliotheca Alexandrina", "National Library and Archives"],
    },
    totals: [58250, 69962, 79780, 81423, 91659],
    economic2627: { wages: 62828, goods: 9130, interest: 8, subsidies: 7023, other: 1569, investment: 11101 },
    admin2627: { serviceAuthorities: 15431, localAdmin: 4116, adminApparatus: 72112 },
    cites: [FS(151), AS(119), AS(122), FS(149)],
  },
  {
    id: "education",
    name: { ar: "التعليم", en: "Education" },
    scope: { ar: "التعليم قبل الجامعي بكافة مراحله، التعليم العالي، الخدمات المساعدة للتعليم، البحوث التعليمية.", en: "Pre-university education at all stages, higher education, education support services, education research." },
    bodies: {
      ar: ["وزارة التربية والتعليم والتعليم الفني", "مديريات التربية والتعليم بالمحافظات", "وزارة التعليم العالي", "الجامعات", "المركز القومي للبحوث التربوية", "المركز القومي للامتحانات", "الهيئة العامة لمحو الأمية وتعليم الكبار", "الهيئة العامة للأبنية التعليمية", "صندوق تطوير التعليم"],
      en: ["Ministry of Education and Technical Education", "Governorate education directorates", "Ministry of Higher Education", "Universities", "National Centre for Educational Research", "National Centre for Examinations", "Adult Education Authority", "General Authority for Educational Buildings", "Education Development Fund"],
    },
    totals: [210504, 265468, 319311, 315095, 367328],
    economic2627: { wages: 251297, goods: 34679, interest: 1367, subsidies: 8244, other: 6320, investment: 65421 },
    admin2627: { serviceAuthorities: 112069, localAdmin: 198049, adminApparatus: 57210 },
    cites: [FS(151), AS(120), AS(122), FS(150)],
  },
  {
    id: "social",
    name: { ar: "الحماية الاجتماعية", en: "Social protection" },
    scope: { ar: "المساندة في حالات العجز والشيخوخة، الضمان الاجتماعي، معاش الطفل، دعم المعاشات الضمانية والتأمينية الاستثنائية.", en: "Support for disability and old age, social security, child pension, support for exceptional social and insurance pensions." },
    bodies: {
      ar: ["وزارة التضامن الاجتماعي", "مديريات الشئون الاجتماعية بالمحافظات", "المجلس القومي للطفولة والأمومة", "المركز القومي للبحوث الاجتماعية والجنائية"],
      en: ["Ministry of Social Solidarity", "Governorate social affairs directorates", "National Council for Childhood and Motherhood", "National Centre for Social and Criminological Research"],
    },
    totals: [418397, 502502, 564189, 636877, 693328],
    economic2627: { wages: 2739, goods: 492, interest: 2980, subsidies: 685658, other: 54, investment: 1405 },
    admin2627: { serviceAuthorities: 804, localAdmin: 2583, adminApparatus: 689941 },
    cites: [FS(151), AS(121), AS(122), FS(150)],
  },
  {
    id: "other",
    name: { ar: "أنشطة وظيفية متنوعة", en: "Other functions" },
    scope: { ar: "بنود لا تُصنَّف ضمن القطاعات التسعة، ومعظمها مصروفات أخرى (احتياطيات).", en: "Items outside the nine sectors, mostly 'other expenditure' (reserves)." },
    bodies: { ar: [], en: [] },
    totals: [101755, 112499, 128141, 130824, 147505],
    economic2627: { wages: 388, goods: 118, interest: 0, subsidies: 5, other: 145306, investment: 1688 },
    admin2627: { serviceAuthorities: 0, localAdmin: 0, adminApparatus: 147505 },
    cites: [FS(151), FS(152), AS(122)],
  },
];

export const ECONOMIC_LABELS: Record<keyof Economic, L> = {
  wages: { ar: "الأجور وتعويضات العاملين", en: "Wages and compensation" },
  goods: { ar: "شراء السلع والخدمات", en: "Goods and services" },
  interest: { ar: "الفوائد", en: "Interest" },
  subsidies: { ar: "الدعم والمنح والمزايا الاجتماعية", en: "Subsidies, grants and social benefits" },
  other: { ar: "مصروفات أخرى", en: "Other expenditure" },
  investment: { ar: "الاستثمارات", en: "Investment" },
};

export const ADMIN_LABELS: Record<keyof Admin, L> = {
  adminApparatus: { ar: "الجهاز الإداري (الوزارات)", en: "Central administration (ministries)" },
  localAdmin: { ar: "الإدارة المحلية (المحافظات)", en: "Local administration (governorates)" },
  serviceAuthorities: { ar: "الهيئات الخدمية", en: "Public service authorities" },
};

export type RevenueSource = { id: string; name: L; scope: L; totals: readonly number[]; cites: Cite[] };

/** Revenue by source (Analytical Statement p.33). Not published by ministry. */
export const REVENUE_SOURCES: RevenueSource[] = [
  { id: "taxes", name: { ar: "الإيرادات الضريبية", en: "Tax revenue" }, scope: { ar: "ضرائب الدخل والأرباح، الضريبة على القيمة المضافة، الجمارك، وغيرها.", en: "Income and profit taxes, VAT, customs and others." }, totals: BUDGET.taxes, cites: [BUDGET.cite] },
  { id: "other-rev", name: { ar: "إيرادات أخرى", en: "Other revenue" }, scope: { ar: "عوائد الملكية (فوائض الهيئات والشركات)، بيع السلع والخدمات، وغيرها.", en: "Property income (surpluses of authorities and companies), sales of goods and services, others." }, totals: BUDGET.otherRevenues, cites: [BUDGET.cite] },
  { id: "grants", name: { ar: "المنح", en: "Grants" }, scope: { ar: "منح من حكومات أجنبية ومنظمات دولية.", en: "Grants from foreign governments and international organisations." }, totals: BUDGET.grants, cites: [BUDGET.cite] },
];

export const SECTOR_CITES: Cite[] = [FS(151), FS(152), AS(111), AS(122)];
