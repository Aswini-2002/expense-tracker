const currency = process.env.APP_CURRENCY ?? "INR";
const locale = process.env.APP_LOCALE ?? "en-IN";

const full = new Intl.NumberFormat(locale, {
  style: "currency",
  currency,
  maximumFractionDigits: 2,
});
const whole = new Intl.NumberFormat(locale, {
  style: "currency",
  currency,
  maximumFractionDigits: 0,
});
const compact = new Intl.NumberFormat(locale, {
  notation: "compact",
  maximumFractionDigits: 1,
});

export const money = (n: number | string) => full.format(Number(n));
export const moneyWhole = (n: number | string) => whole.format(Number(n));
export const moneyCompact = (n: number | string) => compact.format(Number(n));

export const currencySymbol =
  new Intl.NumberFormat(locale, { style: "currency", currency }).formatToParts(0).find((p) => p.type === "currency")?.value ?? "";
