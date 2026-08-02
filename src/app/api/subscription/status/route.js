import { requireUser, ok } from "@/lib/api";
import { getStripe, isStripeConfigured } from "@/lib/stripe";

/** Whether the signed-in user's Pro subscription is set to cancel, and when. */
export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;

  let cancelAt = null;
  if (user.accountType === "PRO" && user.stripeSubscriptionId && isStripeConfigured()) {
    try {
      const sub = await getStripe().subscriptions.retrieve(user.stripeSubscriptionId);
      // A scheduled cancellation shows up either as the cancel_at_period_end flag
      // or as a concrete cancel_at timestamp (the portal sets the latter) - check
      // both. Newer Stripe API also moved the period end onto the subscription item.
      const endTs = sub.cancel_at || sub.current_period_end || sub.items?.data?.[0]?.current_period_end;
      const scheduled = sub.cancel_at_period_end || (sub.cancel_at != null && sub.status !== "canceled");
      if (scheduled && endTs && endTs * 1000 > Date.now()) {
        cancelAt = endTs * 1000;
      }
    } catch {
      // Stripe unreachable - no notice.
    }
  }

  return ok({ pro: user.accountType === "PRO", cancelAt });
}
