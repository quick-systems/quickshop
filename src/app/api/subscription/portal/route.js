import { requireUser, ok, fail } from "@/lib/api";
import { getStripe, isStripeConfigured, getBaseUrl } from "@/lib/stripe";
import { portalConfigId } from "@/lib/plan-billing";
import { ensureIssuerFooter } from "@/lib/issuer";
import { returnUrlFor } from "@/lib/return-url";

export async function POST(request) {
  const { user, error } = await requireUser();
  if (error) return error;
  if (!isStripeConfigured()) return fail("Payments are not configured", 503);
  if (!user.stripeCustomerId) return fail("No subscription to manage", 404);

  const body = await request.json().catch(() => null);
  const returnUrl = returnUrlFor(body?.return_to, getBaseUrl(), "/app/account");

  try {
    const stripe = getStripe();
    await ensureIssuerFooter(stripe, user.stripeCustomerId);
    const portal = await stripe.billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      configuration: await portalConfigId(stripe),
      return_url: returnUrl,
    });
    return ok({ url: portal.url });
  } catch (err) {
    console.error("billing portal failed:", err);
    return fail("Could not open the billing portal", 502);
  }
}
