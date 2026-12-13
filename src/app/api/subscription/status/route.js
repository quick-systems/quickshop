import { requireUser, ok } from "@/lib/api";
import { getStripe, isStripeConfigured } from "@/lib/stripe";
import { subscriptionSummary } from "@/lib/plan-billing";
import { isPaidPlan, planOf } from "@/lib/plans";

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;

  const plan = planOf(user);
  let cancelAt = null;
  let currency = null;
  if (isPaidPlan(plan) && user.stripeSubscriptionId && isStripeConfigured()) {
    try {
      const summary = await subscriptionSummary(getStripe(), user);
      cancelAt = summary?.cancelAt ?? null;
      currency = summary?.currency ?? null;
    } catch {}
  }

  return ok({ plan, pro: isPaidPlan(plan), cancelAt, currency });
}
