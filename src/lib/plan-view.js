import { msg } from "@/lib/msg";
import { DEFAULT_PLAN_CURRENCY, formatPercent, formatPlanAmount, planCatalog, planCurrency } from "@/lib/plans";

export function feeLabel(percent) {
  return Number(percent) === 0 ? msg("No platform fee") : `${formatPercent(percent)} platform fee per sale`;
}

export function shopsLabel(maxShops) {
  if (maxShops == null) return msg("Unlimited stores");
  return maxShops === 1 ? msg("1 store") : `Up to ${maxShops} stores`;
}

function serversLabel(max) {
  if (max == null) return msg("Unlimited servers per store");
  return max === 1 ? msg("1 server per store") : `Up to ${max} servers per store`;
}

function productsLabel(max) {
  return max == null ? msg("Unlimited visible products") : `Up to ${max} visible products per store`;
}

function teamLabel(max) {
  return max ? `Up to ${max} team members per store` : msg("Owner only, no team members");
}

const BLURB = {
  BASIC: msg("Everything you need to open your first shop."),
  PRO: msg("A lower fee, more stores and the tools to run sales."),
  NETWORK: msg("No platform fee and no plan limits, for networks with staff."),
};

// What each card lists after the limits: the paid features, on or off for the plan. Labels are English, the key
// the page translates.
const FEATURE_LINES = [
  [msg("Premium themes"), (plan) => plan.features.premiumThemes],
  [msg("Custom domain"), (plan) => plan.features.customDomain],
  [msg("Variants, bundles and stock"), (plan) => plan.features.advancedProducts],
  [msg("Scheduled sales and publishing"), (plan) => plan.features.scheduledPromotions],
  [msg("Advanced discount codes"), (plan) => plan.features.advancedCoupons],
  [msg("Store widgets and branding controls"), (plan) => plan.features.advancedAppearance && plan.features.branding],
  [msg("Reports, CSV exports and store backup"), (plan) => plan.features.advancedAnalytics && plan.features.exports],
  [msg("Team roles"), (plan) => plan.features.advancedRoles],
  [msg("Read-only API and custom CSS"), (plan) => plan.features.apiAccess && plan.features.customCss],
  [msg("Network overview"), (plan) => plan.features.networkManagement],
  [msg("Priority support"), (plan) => plan.features.prioritySupport],
];

export function planCards(currency = DEFAULT_PLAN_CURRENCY, catalog = planCatalog()) {
  const code = planCurrency(currency) ?? DEFAULT_PLAN_CURRENCY;
  return ["BASIC", "PRO", "NETWORK"].map((id) => {
    const plan = catalog[id];
    const paid = id !== "BASIC";
    const limits = plan.limits ?? {};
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
        { label: shopsLabel(plan.maxShops), on: true },
        { label: serversLabel(limits.serversPerShop), on: true },
        { label: productsLabel(limits.activeProductsPerShop), on: true },
        { label: teamLabel(limits.teamMembers), on: true },
        { label: `${plan.analyticsDays} days of sales charts`, on: true },
        ...FEATURE_LINES.map(([label, test]) => ({ label, on: Boolean(test(plan)) })),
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
