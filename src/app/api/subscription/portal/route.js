import { requireUser, ok, fail } from "@/lib/api";
import { getStripe, isStripeConfigured, getBaseUrl } from "@/lib/stripe";
import { getPortalConfigId } from "@/lib/subscription";
import { returnUrlFor } from "@/lib/return-url";

/** Opens the Stripe billing portal so a Pro seller can manage or cancel. */
export async function POST(request) {
  const { user, error } = await requireUser();
  if (error) return error;
  if (!isStripeConfigured()) return fail("Payments are not configured", 503);
  if (!user.stripeCustomerId) return fail("No subscription to manage", 404);

  // Stripe drops the seller back wherever they opened the portal from, so this
  // behaves like a modal no matter which page carries the button.
  const body = await request.json().catch(() => null);
  const returnUrl = returnUrlFor(body?.return_to, getBaseUrl(), "/app/account");

  try {
    const portal = await getStripe().billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      configuration: await getPortalConfigId(),
      return_url: returnUrl,
    });
    return ok({ url: portal.url });
  } catch (err) {
    console.error("billing portal failed:", err);
    return fail("Could not open the billing portal", 502);
  }
}
