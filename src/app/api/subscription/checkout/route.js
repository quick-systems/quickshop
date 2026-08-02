import { requireUser, ok, fail } from "@/lib/api";
import { getStripe, isStripeConfigured, getBaseUrl } from "@/lib/stripe";
import { getProPriceId } from "@/lib/subscription";

/** Starts Stripe Checkout for the Pro monthly subscription. */
export async function POST() {
  const { user, error } = await requireUser();
  if (error) return error;
  if (!isStripeConfigured()) return fail("Payments are not configured", 503);
  if (user.accountType === "PRO") return fail("You are already on Pro");

  const base = getBaseUrl();

  try {
    const price = await getProPriceId();
    const checkout = await getStripe().checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price, quantity: 1 }],
      customer: user.stripeCustomerId || undefined,
      customer_email: user.stripeCustomerId ? undefined : user.email || undefined,
      client_reference_id: user.id,
      metadata: { userId: user.id, plan: "pro" },
      subscription_data: { metadata: { userId: user.id } },
      allow_promotion_codes: true,
      success_url: `${base}/app/account?pro=1`,
      cancel_url: `${base}/app/account/change-plan`,
    });

    return ok({ url: checkout.url });
  } catch (err) {
    console.error("subscription checkout failed:", err);
    return fail("Could not start checkout", 502);
  }
}
