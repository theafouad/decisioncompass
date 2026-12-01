/**
 * Structured fiscal facts extracted from the Ministry of Finance FY2026/27 budget documents.
 * All monetary values are in MILLION EGP unless stated. `cite` = [sourceId, pdfPage].
 */
export type Cite = { source: string; page?: number };

export const FY = ["2022/23", "2023/24", "2024/25", "2025/26", "2026/27"] as const;
export const FY_KIND = ["actual", "actual", "actual", "budget", "draft"] as const;

export const BUDGET = {
  cite: { source: "as", page: 33 } as Cite,
  revenues: [1563921.3, 2543689.6, 2644113.4, 3119610.5, 4054875.3],
  taxes: [1258582.3, 1628998.4, 2202281.3, 2654710.4, 3529294.4],
  grants: [5431.8, 11908.5, 16902.8, 9486.3, 19761.3],
  otherRevenues: [299907.3, 902782.7, 424929.3, 455413.8, 505819.5],
  expenditures: [2184593.6, 3055194.4, 3904865.3, 4573963.4, 5176474.6],
  wages: [412463.4, 512694.7, 588055.4, 679110.5, 820781.3],
  goodsServices: [127780.0, 146402.2, 186200.0, 217570.3, 288719.3],
  interest: [774202.6, 1364088.7, 1919097.6, 2298029.6, 2419822.5],
  subsidiesSocial: [454100.9, 573008.1, 645498.8, 742554.0, 832326.2],
  otherExpenditures: [127059.7, 147263.0, 179113.2, 201804.7, 261132.1],
  investments: [288987.1, 311737.8, 386900.3, 434894.3, 553693.3],
  cashDeficit: [620672.3, 511504.9, 1260751.9, 1454353.0, 1121599.3],
  overallDeficit: [609900.6, 504496.4, 1290092.2, 1490970.0, 1202641.4],
  grossBorrowing: [1479002.0, 1787701.6, 2892356.0, 3575590.3, 4010575.2],
  debtRepayments: [869101.4, 1283205.2, 1602263.8, 2084620.3, 2807933.8],
  primarySurplus: [164302, 859592, 629005, 807060, 1217181],
  ratios: {
    revenuesGDP: [15.5, 18.3, 14.6, 15.3, 16.5],
    taxesGDP: [12.5, 11.7, 12.1, 13.0, 14.4],
    expendituresGDP: [21.6, 22.0, 21.5, 22.4, 21.1],
    overallDeficitGDP: [6.0, 3.6, 7.1, 7.3, 4.9],
    primarySurplusGDP: [1.6, 6.2, 3.5, 4.0, 5.0],
  },
};

/** Implied nominal GDP FY2026/27 (overall deficit ÷ its GDP ratio) ≈ EGP 24.5 tn. */
export const GDP_2627 = BUDGET.overallDeficit[4] / 0.049;

export const INTEREST = {
  cite: { source: "as", page: 52 } as Cite,
  external: [108045.6, 187495.0, 231435.0, 248549.9, 215702.4],
  domestic: [666157.0, 1176593.7, 1687662.6, 2049479.8, 2204120.1],
  breakdown2627: {
    tBills: 1195851.5,
    tBonds: 624480.9,
    cbeBonds: 191609.6,
    externalPublicDebt: 214888.2,
  },
};

export const SUBSIDIES = {
  cite: { source: "as", page: 53 } as Cite,
  food: [121810.0, 133278.2, 165401.3, 160000.0, 178300.0],
  petroleum: [125631.8, 165132.7, 155572.7, 75033.0, 15840.0],
  electricity: [2081.4, 2423.0, 10000.0, 75000.0, 104160.0],
  exports: [1959.4, 12840.4, 17989.9, 44500.0, 48043.3],
  healthInsurance: [1872.1, 3353.0, 7415.1, 10895.7, 21624.9],
};

/** Medium-term macro assumptions — Budget Circular FY2026/27, p.9 */
export const MACRO = {
  cite: { source: "bc", page: 9 } as Cite,
  years: ["2026/27", "2027/28", "2028/29", "2029/30"],
  realGrowth: [5.3, 5.7, 5.9, 6.2],
  inflation: [11.5, 9.0, 8.0, 7.5],
  avgInterestOnDebt: [17, 14, 12, 12],
  overallDeficitGDP: [4.9, 4.9, 4.9, 4.9],
  debtGDP: [75.5, 72, 70, 68.4],
};

/** Official sensitivities published in the Financial Statement (Fiscal Risks chapter). */
export const SENSITIVITY = {
  interestPerPp: 120_000, // +1pp domestic rates → +EGP 120bn domestic interest (FS p.93)
  externalInterestPerEGP: 5_000, // +1 EGP/USD → +EGP 5bn external interest (FS p.93)
  scenarioInterestTotal: 2_544_400, // +1pp & +1 EGP scenario (FS p.93)
  deficitAt1pp: 5.1, // FS p.93
  deficitAt2pp: 5.4, // FS p.93
  tBillYield2627: 18, // FS p.92
  tBillYield2526: 22, // FS p.92
  inflationTargetFS: 9.3, // FS p.92
  suez: { budget: 169_000, cut10: 17_000, cut15: 25_000, cut20: 34_000 }, // FS p.91
  taxGrowth: [
    { slowdown: 0.5, taxGDP: 14.2 },
    { slowdown: 0.7, taxGDP: 14.0 },
    { slowdown: 1.0, taxGDP: 13.8 },
  ], // FS p.89
  hedge2526: { share: 0.5, low: 76.5, high: 96.5 }, // FS p.90
  cites: {
    interest: { source: "fs", page: 93 } as Cite,
    tbill: { source: "fs", page: 92 } as Cite,
    suez: { source: "fs", page: 91 } as Cite,
    hedge: { source: "fs", page: 90 } as Cite,
    tax: { source: "fs", page: 89 } as Cite,
    geo: { source: "fs", page: 88 } as Cite,
    debtMgmt: { source: "fs", page: 94 } as Cite,
  },
};

/** Headline assumptions announced with the draft budget (press conference, 11 Apr 2026). */
export const ASSUMPTIONS = {
  brent: 75,
  egpUsd: 47,
  oilCostPerUsd: 4_500, // EGP mn per +$1/bbl — press estimate, editable in the dashboard
  cite: { source: "press-assumptions" } as Cite,
  oilCite: { source: "press-oil-k" } as Cite,
};

/** Debt-management targets (Budget Circular p.11; FS p.94). */
export const DEBT_TARGETS = {
  debtGDP2930: 70,
  interestShareOfSpending: 35,
  externalDebtCutUsdBn: [1, 2],
  gfnCutGDP: 10,
  cite: { source: "bc", page: 11 } as Cite,
};

export const last = <T,>(a: readonly T[]) => a[a.length - 1];
export const ratio = (a: number, b: number) => (a / b) * 100;
