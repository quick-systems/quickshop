export const PRO_LOOKUP_KEY = "quickshop_pro_monthly";

export function isQuickshopPro(subscription) {
  const pinned = process.env.STRIPE_PRO_PRICE_ID;
  return (subscription?.items?.data ?? []).some(
    (item) => item?.price?.lookup_key === PRO_LOOKUP_KEY || (pinned && item?.price?.id === pinned)
  );
}
