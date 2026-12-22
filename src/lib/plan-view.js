import { msg } from "@/lib/msg";
import { DEFAULT_PLAN_CURRENCY, formatPercent, formatPlanAmount, planCatalog, planCurrency } from "@/lib/plans";

export function feeLabel(percent) {
  return Number(percent) === 0 ? msg("No platform fee") : `${formatPercent(percent)} platform fee per sale`;
}

export function shopsLabel(maxShops) {
  return maxShops == null ? msg("Unlimited shops") : `Up to ${maxShops} shops`;
}

const BLURB = {
  BASIC: msg("Everything you need to open your first shop."),
  PRO: msg("A lower fee, premium themes and your own domain."),
  NETWORK: msg("No platform fee and no shop limit, for bigger networks."),
};

export function planCards(currency = DEFAULT_PLAN_CURRENCY, catalog = planCatalog()) {
  const code = planCurrency(currency) ?? DEFAULT_PLAN_CURRENCY;
  return ["BASIC", "PRO", "NETWORK"].map((id) => {
    const plan = catalog[id];
    const paid = id !== "BASIC";
    return {
      id,
      key: plan.key,
      name: plan.name,
      price: formatPlanAmount(plan.prices[code], code),
      amount: plan.prices[code],
      currency: code,
      period: paid ? msg("per month") : msg("forever"),
      blurb: BLURB[id],
      feePercent: plan.feePercent,
      features: [
        { label: feeLabel(plan.feePercent), on: true },
        { label: msg("Unlimited items"), on: true },
        { label: msg("Fast and secure checkout"), on: true },
        { label: shopsLabel(plan.maxShops), on: true },
        { label: `${plan.analyticsDays} days of sales charts`, on: true },
        { label: msg("Premium themes"), on: plan.proThemes },
        { label: msg("Custom domain"), on: plan.customDomain },
        { label: msg("Priority support"), on: plan.prioritySupport },
      ],
    };
  });
}

export function priceParts(amount, currency) {
  const text = formatPlanAmount(amount, currency);
  const match = /^([^\d]*)([\d.]+)(.*)$/.exec(text);
  if (!match) return { prefix: "", value: 0, decimals: 0, suffix: text };
  return { prefix: match[1], value: Number(match[2]), decimals: match[2].includes(".") ? 2 : 0, suffix: match[3] };
}
