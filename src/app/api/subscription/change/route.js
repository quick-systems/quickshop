import { requireUser, ok, fail } from "@/lib/api";
import { getStripe, isStripeConfigured, getBaseUrl } from "@/lib/stripe";
import { ACTIVE_SUBSCRIPTION, planChangeUrl, planOfSubscription, portalConfigId } from "@/lib/plan-billing";
import { isPaidPlan, planFromKey, planKey, planName, grantCoversForGood, planStatus } from "@/lib/plans";
import { ensureIssuerFooter } from "@/lib/issuer";
import { returnUrlFor } from "@/lib/return-url";
import { legalGate, PRO_DOCUMENTS } from "@/lib/legal";

// Switches between Pro and Network on Stripe's confirmation page, which shows the prorated amount.
export async function POST(request) {
  const { user, error } = await requireUser();
  if (error) return error;
  if (!isStripeConfigured()) return fail("Payments are not configured", 503);
  if (user.deletionRequestedAt) return fail("This account is being deleted", 409);

  const body = await request.json().catch(() => null);
  const plan = planFromKey(body?.plan);
  if (!isPaidPlan(plan ?? "")) return fail("Choose Pro or Network");
  if (!isPaidPlan(user.accountType) || !user.stripeSubscriptionId || !user.stripeCustomerId) return fail("Start a plan first", 409);
  if (grantCoversForGood(planStatus(user).grant, plan)) return fail(`${planName(plan)} is already included in your grant, with no end date`, 409);
  const gate = await legalGate(user.id, PRO_DOCUMENTS);
  if (gate) return gate;

  const returnUrl = returnUrlFor(body?.return_to, getBaseUrl(), "/app/account/change-plan");
  const done = new URL(returnUrl);
  done.searchParams.set("switched", planKey(plan));

  try {
    const stripe = getStripe();
    const subscription = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);
    if (!ACTIVE_SUBSCRIPTION.has(subscription?.status)) return fail("Your plan is not active right now. Check your billing details first.", 409);
    if (subscription.cancel_at_period_end || subscription.cancel_at) return fail("Your plan is set to cancel. Renew it in billing before switching.", 409);
    if (planOfSubscription(subscription) === plan) return fail(`You are already on ${planName(plan)}`, 409);
    await ensureIssuerFooter(stripe, user.stripeCustomerId);
    const url = await planChangeUrl(stripe, {
      customer: user.stripeCustomerId,
      subscription,
      plan,
      returnUrl,
      doneUrl: done.toString(),
      configuration: await portalConfigId(stripe),
    });
    return ok({ url });
  } catch (err) {
    console.error("plan change failed:", err);
    return fail("Could not open the plan change", 502);
  }
}
