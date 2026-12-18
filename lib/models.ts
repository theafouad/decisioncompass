import { ASSUMPTIONS, BUDGET, GDP_2627, INTEREST, SENSITIVITY, SUBSIDIES } from "./data/budget";

const i = 4; // FY2026/27 index

export type InterestInputs = {
  rateShockPp: number; // change in average domestic borrowing cost vs budget (pp)
  egpUsd: number; // average exchange rate
  passThrough: number; // share of the annual effect realised within the fiscal year (0–1)
};

export const INTEREST_BASE: InterestInputs = { rateShockPp: 0, egpUsd: ASSUMPTIONS.egpUsd, passThrough: 1 };

export function interestModel(x: InterestInputs) {
  const dDomestic = SENSITIVITY.interestPerPp * x.rateShockPp * x.passThrough;
  const dExternal = SENSITIVITY.externalInterestPerEGP * (x.egpUsd - ASSUMPTIONS.egpUsd);
  const interest = BUDGET.interest[i] + dDomestic + dExternal;
  const delta = dDomestic + dExternal;
  const revenues = BUDGET.revenues[i];
  const expenditures = BUDGET.expenditures[i] + delta;
  const overallDeficit = BUDGET.overallDeficit[i] + delta;
  return {
    interest,
    domestic: INTEREST.domestic[i] + dDomestic,
    external: INTEREST.external[i] + dExternal,
    delta,
    dDomestic,
    dExternal,
    interestToRevenue: (interest / revenues) * 100,
    interestToExpenditure: (interest / expenditures) * 100,
    interestToGDP: (interest / GDP_2627) * 100,
    overallDeficitGDP: (overallDeficit / GDP_2627) * 100,
    primarySurplusGDP: BUDGET.ratios.primarySurplusGDP[i], // interest shocks leave the primary balance unchanged
  };
}

/** Early-warning thresholds for the rates dashboard. */
export const INTEREST_THRESHOLDS = {
  interestToRevenue: { warning: 62, critical: 70 }, // % — base 59.7
  overallDeficitGDP: { warning: 5.2, critical: 5.6 }, // % — base 4.9
  interestToExpenditure: { warning: 47, critical: 50 }, // % — target medium-term 35
};

export type OilInputs = {
  brent: number;
  egpUsd: number;
  costPerUsd: number; // EGP mn per +$1/bbl at the budget exchange rate
  fuelPassThrough: number; // share of the price gap passed to consumers via the fuel pricing committee (0–1)
  hedgeShare: number; // share of needs hedged (0–1)
  hedgeFloor: number; // hedge price range: lower bound USD/bbl
  hedgeCap: number; // hedge price range: upper bound USD/bbl
};

export const OIL_BASE: OilInputs = {
  brent: ASSUMPTIONS.brent,
  egpUsd: ASSUMPTIONS.egpUsd,
  costPerUsd: ASSUMPTIONS.oilCostPerUsd,
  fuelPassThrough: 0,
  hedgeShare: 0,
  hedgeFloor: SENSITIVITY.hedge2526.low,
  hedgeCap: SENSITIVITY.hedge2526.high,
};

export function oilModel(x: OilInputs) {
  const gap = x.brent - ASSUMPTIONS.brent;
  const fx = x.egpUsd / ASSUMPTIONS.egpUsd;
  // Hedged volume pays the market price kept inside the contracted range (FS p.90: $76.5–96.5 in FY25/26),
  // so it is protected above the cap but does not benefit below the floor. Unhedged volume pays market.
  const hedgedPrice = Math.min(Math.max(x.brent, x.hedgeFloor), x.hedgeCap);
  const effectiveGap = (1 - x.hedgeShare) * gap + x.hedgeShare * (hedgedPrice - ASSUMPTIONS.brent);
  const gross = effectiveGap * x.costPerUsd * fx;
  // the dollar-denominated allocation itself is re-priced by the exchange rate
  const fxOnBase = (fx - 1) * SUBSIDIES.petroleum[i];
  const cost = (gross + fxOnBase) * (1 - x.fuelPassThrough);
  const petroleumNeed = SUBSIDIES.petroleum[i] + cost;
  const overallDeficit = BUDGET.overallDeficit[i] + cost;
  return {
    gap,
    cost,
    petroleumNeed,
    petroleumAllocation: SUBSIDIES.petroleum[i],
    overallDeficitGDP: (overallDeficit / GDP_2627) * 100,
    costGDP: (cost / GDP_2627) * 100,
    primarySurplusGDP: ((BUDGET.primarySurplus[i] - cost) / GDP_2627) * 100,
  };
}

export const OIL_THRESHOLDS = {
  costBn: { warning: 40_000, critical: 100_000 },
  overallDeficitGDP: { warning: 5.2, critical: 5.6 },
};

export function level(v: number, t: { warning: number; critical: number }) {
  return v >= t.critical ? "critical" : v >= t.warning ? "warning" : "good";
}

/** Simple external-debt sustainability arithmetic (illustrative, editable inputs). */
export function debtDynamics(p: { debt0: number; r: number; g: number; pi: number; pb: number; years: number }) {
  // d_t = d_{t-1} * (1 + r) / ((1 + g)(1 + pi)) − pb
  const out: number[] = [p.debt0];
  for (let t = 1; t <= p.years; t++) {
    const prev = out[t - 1];
    out.push((prev * (1 + p.r / 100)) / ((1 + p.g / 100) * (1 + p.pi / 100)) - p.pb);
  }
  return out;
}
