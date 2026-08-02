import { requireUser, ok, fail } from "@/lib/api";
import { getStripe, isStripeConfigured, getBaseUrl } from "@/lib/stripe";
import { getPortalConfigId } from "@/lib/subscription";

/** Opens the Stripe billing portal so a Pro seller can manage or cancel. */
export async function POST() {
  const { user, error } = await requireUser();
  if (error) return error;
  if (!isStripeConfigured()) return fail("Payments are not configured", 503);
  if (!user.stripeCustomerId) return fail("No subscription to manage", 404);

  try {
    const portal = await getStripe().billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      configuration: await getPortalConfigId(),
      return_url: `${getBaseUrl()}/app/account`,
    });
    return ok({ url: portal.url });
  } catch (err) {
    console.error("billing portal failed:", err);
    return fail("Could not open the billing portal", 502);
  }
}
