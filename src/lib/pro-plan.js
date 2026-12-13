export const PRO_CHECKOUT_APP = "quickshop";

export const LIVE_SUBSCRIPTION = new Set(["active", "trialing", "past_due"]);

const PLAN_LOOKUP_KEY = /^(quicksystems_(pro|network)_monthly_[a-z]{3}|quickpay_pro_monthly|quickshop_pro_monthly)$/;

// Any subscription selling a seller plan, Pro or Network, including Pro sold before Network existed.
export function isPlanSubscription(subscription) {
  if (subscription?.metadata?.userId) return true;
  const pinned = process.env.STRIPE_PRO_PRICE_ID;
  return (subscription?.items?.data ?? []).some(
    (item) =>
      PLAN_LOOKUP_KEY.test(String(item?.price?.lookup_key ?? "")) ||
      Boolean(item?.price?.metadata?.quicksystems_plan) ||
      (pinned && item?.price?.id === pinned)
  );
}
