export const CURRENCIES = [
  { code: "PLN", label: "Polish zloty", symbol: "zl", symbolBefore: false },
  { code: "EUR", label: "Euro", symbol: "€", symbolBefore: false },
  { code: "USD", label: "US dollar", symbol: "$", symbolBefore: true },
  { code: "GBP", label: "British pound", symbol: "£", symbolBefore: true },
  { code: "CAD", label: "Canadian dollar", symbol: "$", symbolBefore: true },
  { code: "AUD", label: "Australian dollar", symbol: "$", symbolBefore: true },
  { code: "CHF", label: "Swiss franc", symbol: "CHF", symbolBefore: true },
  { code: "SEK", label: "Swedish krona", symbol: "kr", symbolBefore: false },
  { code: "NOK", label: "Norwegian krone", symbol: "kr", symbolBefore: false },
  { code: "DKK", label: "Danish krone", symbol: "kr", symbolBefore: false },
  { code: "CZK", label: "Czech koruna", symbol: "Kc", symbolBefore: false },
  { code: "BRL", label: "Brazilian real", symbol: "R$", symbolBefore: true },
  { code: "JPY", label: "Japanese yen", symbol: "¥", symbolBefore: true },
];

export const CURRENCY_CODES = CURRENCIES.map((c) => c.code);

export const isCurrency = (code) => CURRENCY_CODES.includes(String(code).toUpperCase());

/** Zero-decimal currencies Stripe expects as whole units (no cents). */
export const ZERO_DECIMAL = new Set(["JPY"]);

export function minorUnitFactor(code) {
  return ZERO_DECIMAL.has(String(code).toUpperCase()) ? 1 : 100;
}

/** A Stripe integer (Order.applicationFeeAmount) back to a display amount. */
export function fromMinorUnits(minor, code) {
  return Number(minor ?? 0) / minorUnitFactor(code);
}

export function formatMoney(amount, code = "PLN") {
  const meta = CURRENCIES.find((c) => c.code === code) ?? { symbol: code, symbolBefore: false };
  const decimals = ZERO_DECIMAL.has(code) ? 0 : 2;
  const value = Number(amount).toFixed(decimals);
  return meta.symbolBefore ? `${meta.symbol}${value}` : `${value} ${meta.symbol}`;
}

/**
 * The smallest amount Stripe charges in each currency, in major units
 * (https://docs.stripe.com/currencies#minimum-and-maximum-charge-amounts).
 * A paid order must total at least this; free orders skip Stripe and have no
 * minimum. A charge converted to a different payout currency must also meet
 * that currency's minimum, which Stripe reports as amount_too_small.
 */
export const MINIMUM_CHARGE = Object.freeze({
  USD: 0.5, AUD: 0.5, BRL: 0.5, CAD: 0.5, CHF: 0.5, CZK: 15, DKK: 2.5,
  EUR: 0.5, GBP: 0.3, JPY: 50, NOK: 3, PLN: 2, SEK: 3,
});

/**
 * The highest price of one product, about 100,000 US dollars in each currency
 * and always within Stripe's 8 digit limit for a charge (999,999.99, or
 * 99,999,999 for JPY).
 */
export const MAXIMUM_PRICE = Object.freeze({
  USD: 100000, EUR: 100000, GBP: 100000, CHF: 100000, CAD: 100000, AUD: 150000,
  PLN: 400000, BRL: 500000, DKK: 700000, SEK: 999999, NOK: 999999, CZK: 999999, JPY: 10000000,
});

const DEFAULT_MAXIMUM_PRICE = 100000;

/** The smallest paid order in this currency. */
export function minimumOrder(code) {
  return MINIMUM_CHARGE[String(code).toUpperCase()] ?? 0.5;
}

/** The smallest unit of a price in this currency: 0.01, or 1 for JPY. */
export function smallestUnit(code) {
  return 1 / minorUnitFactor(code);
}

/** The price range one product may have in this currency. */
export function priceRange(code) {
  return { min: smallestUnit(code), max: MAXIMUM_PRICE[String(code ?? "").toUpperCase()] ?? DEFAULT_MAXIMUM_PRICE };
}
