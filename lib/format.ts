import type { Locale } from "./i18n";

const nf = (lang: Locale, digits = 1) =>
  new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US", {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  });

export function num(v: number, lang: Locale, digits = 1) {
  return nf(lang, digits).format(v);
}

/** Million EGP → "2,419.8 مليار جنيه" */
export function bn(millions: number, lang: Locale, digits = 1) {
  return lang === "ar" ? `${num(millions / 1000, lang, digits)} مليار جنيه` : `EGP ${num(millions / 1000, lang, digits)}bn`;
}

export function pct(v: number, lang: Locale, digits = 1) {
  return lang === "ar" ? `${num(v, lang, digits)}٪` : `${num(v, lang, digits)}%`;
}

export function signed(v: number, lang: Locale, digits = 1) {
  const s = num(Math.abs(v), lang, digits);
  return v > 0 ? `+${s}` : v < 0 ? `−${s}` : s;
}

export function monthLabel(iso: string, lang: Locale) {
  const d = new Date(iso + "T00:00:00Z");
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-US", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  }).format(d);
}

export function fyLabel(fy: string, lang: Locale) {
  // "2026/27" → Arabic official style "2027/2026"
  if (lang === "en") return `FY${fy}`;
  const [a, b] = fy.split("/");
  return `${2000 + Number(b)}/${a}`;
}
