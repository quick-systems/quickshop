// Product facts the marketing pages quote, read from the code so they never drift from it.

import { CURRENCIES } from "@/lib/currencies";
import { LOCALES } from "@/lib/locales";
import { PLAN_CURRENCIES, formatPercent, formatPlanAmount, planCatalog } from "@/lib/plans";
import { THEME_COUNT } from "@/content/stats";

export const PLANS = planCatalog();
export const FEE = {
  BASIC: formatPercent(PLANS.BASIC.feePercent),
  PRO: formatPercent(PLANS.PRO.feePercent),
  NETWORK: formatPercent(PLANS.NETWORK.feePercent),
};
export const FEES_EN = `${FEE.BASIC} on Free, ${FEE.PRO} on Pro and ${FEE.NETWORK} on Network`;
export const FEES_PL = `${FEE.BASIC} w planie Free, ${FEE.PRO} w Pro i ${FEE.NETWORK} w Network`;
export const LANGUAGE_COUNT = LOCALES.length;
export const CURRENCY_COUNT = CURRENCIES.length;
export const CURRENCY_CODES = CURRENCIES.map((currency) => currency.code);
export const THEMES = THEME_COUNT;
export const SHOP_LIMIT = PLANS.BASIC.maxShops;

/** "$12 / €12 / 49 PLN"-style list of a plan's monthly price in every plan currency. */
export const planPrices = (id, order = ["USD", "EUR", "PLN"]) =>
  order.filter((code) => PLAN_CURRENCIES.includes(code)).map((code) => formatPlanAmount(PLANS[id].prices[code], code)).join(" / ");

export const PLUGIN_GITHUB = "https://github.com/quick-systems/minecraft-plugin";
export const PLUGIN_RELEASES = `${PLUGIN_GITHUB}/releases/latest`;
export const USAGE_GUIDELINES = "https://www.minecraft.net/en-us/usage-guidelines";
