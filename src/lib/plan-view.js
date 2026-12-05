import { ANALYTICS_DAYS, PLATFORM_FEE_PERCENT, PRO_PRICE_MONTHLY } from "@/lib/config";
import { MAX_SHOPS_BASIC } from "@/lib/shop-settings";

export function formatPlanPrice(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) return null;
  return `$${amount.toFixed(2)}`;
}

export function planCards({ feePercent = PLATFORM_FEE_PERCENT, proPrice = PRO_PRICE_MONTHLY, analytics = ANALYTICS_DAYS } = {}) {
  return [
    {
      key: "basic",
      name: "Basic",
      price: "$0",
      period: "forever",
      features: [
        { label: `${feePercent}% platform fee per sale`, on: feePercent === 0 },
        { label: "Unlimited items", on: true },
        { label: "Fast and secure checkout", on: true },
        { label: `Up to ${MAX_SHOPS_BASIC} stores`, on: true },
        { label: `${analytics.BASIC} days of sales history`, on: true },
        { label: "Exclusive shop themes", on: false },
        { label: "Early access to new features", on: false },
        { label: "24/7 customer support", on: false },
      ],
    },
    {
      key: "premium",
      name: "Pro",
      price: formatPlanPrice(proPrice) ?? "$4.99",
      period: "per month",
      features: [
        { label: "No platform fees", on: true },
        { label: "Unlimited items", on: true },
        { label: "Fast and secure checkout", on: true },
        { label: "Unlimited stores", on: true },
        { label: `${analytics.PRO} days of sales history`, on: true },
        { label: "Exclusive shop themes", on: true },
        { label: "Early access to new features", on: true },
        { label: "24/7 customer support", on: true },
      ],
    },
  ];
}
