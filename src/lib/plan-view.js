import { DEFAULT_PLAN_CURRENCY, formatPercent, formatPlanAmount, planCatalog, planCurrency } from "@/lib/plans";

export function feeLabel(percent) {
  return Number(percent) === 0 ? "No platform fee" : `${formatPercent(percent)} platform fee per sale`;
}

export function shopsLabel(maxShops) {
  return maxShops == null ? "Unlimited shops" : `Up to ${maxShops} shops`;
}

const BLURB = {
  BASIC: "Everything you need to open your first shop.",
  PRO: "A lower fee, Pro themes and your own domain.",
  NETWORK: "No platform fee and no shop limit, for bigger networks.",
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
      period: paid ? "per month" : "forever",
      blurb: BLURB[id],
      feePercent: plan.feePercent,
      features: [
        { label: feeLabel(plan.feePercent), on: true },
        { label: "Unlimited items", on: true },
        { label: "Fast and secure checkout", on: true },
        { label: shopsLabel(plan.maxShops), on: true },
        { label: `${plan.analyticsDays} days of sales history`, on: true },
        { label: "Pro themes", on: plan.proThemes },
        { label: "Custom domain", on: plan.customDomain },
        { label: "Early access to new features", on: paid },
        { label: "24/7 customer support", on: paid },
        { label: "Priority support", on: plan.prioritySupport },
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
