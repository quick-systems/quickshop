import { requireUser, ok } from "@/lib/api";
import { getStripe, isStripeConfigured } from "@/lib/stripe";

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;

  let cancelAt = null;
  if (user.accountType === "PRO" && user.stripeSubscriptionId && isStripeConfigured()) {
    try {
      const sub = await getStripe().subscriptions.retrieve(user.stripeSubscriptionId);
      const endTs = sub.cancel_at || sub.current_period_end || sub.items?.data?.[0]?.current_period_end;
      const scheduled = sub.cancel_at_period_end || (sub.cancel_at != null && sub.status !== "canceled");
      if (scheduled && endTs && endTs * 1000 > Date.now()) {
        cancelAt = endTs * 1000;
      }
    } catch {}
  }

  return ok({ pro: user.accountType === "PRO", cancelAt });
}
