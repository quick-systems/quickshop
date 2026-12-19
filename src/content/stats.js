import { CURRENCIES } from "@/lib/currencies";
import { LOCALES } from "@/lib/locales";
import { planCatalog } from "@/lib/plans";

// Themes published in the quickshop-themes repository.
export const THEME_COUNT = 23;

const lowestFee = Math.min(...Object.values(planCatalog()).map((plan) => plan.feePercent));

export const facts = [
  { key: "languages", value: LOCALES.length, label: "Store languages" },
  { key: "currencies", value: CURRENCIES.length, label: "Currencies" },
  { key: "themes", value: THEME_COUNT, label: "Themes" },
  { key: "fee", value: lowestFee, suffix: "%", label: "Fee on Network" },
];

// Shown as offset plus the live count. Set an offset to null to hide that number.
export const usage = {
  stores: { offset: 10, label: "Stores" },
  buyers: { offset: 100, label: "Buyers" },
  volume: { offset: 10000, label: "In sales" },
};

export const VOLUME_CURRENCY = "USD";

// Approximate value of one unit in USD, only for the sales volume figure.
export const USD_RATES = {
  USD: 1,
  EUR: 1.09,
  GBP: 1.27,
  PLN: 0.25,
  CHF: 1.13,
  CAD: 0.73,
  AUD: 0.65,
  SEK: 0.095,
  NOK: 0.093,
  DKK: 0.146,
  CZK: 0.043,
  BRL: 0.18,
  JPY: 0.0066,
};
