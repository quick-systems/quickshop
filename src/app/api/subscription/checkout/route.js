import { requireUser, ok, fail } from "@/lib/api";
import { getStripe, isStripeConfigured, getBaseUrl } from "@/lib/stripe";
import { getProPriceId } from "@/lib/subscription";
import { returnUrlFor } from "@/lib/return-url";

/** Starts Stripe Checkout for the Pro monthly subscription. */
export async function POST(request) {
  const { user, error } = await requireUser();
  if (error) return error;
  if (!isStripeConfigured()) return fail("Payments are not configured", 503);
  if (user.accountType === "PRO") return fail("You are already on Pro");

  const base = getBaseUrl();

  // Both ends of Checkout land back on the page the seller upgraded from, so
  // whichever page offered Pro is the one that confirms it.
  const body = await request.json().catch(() => null);
  const cancelUrl = returnUrlFor(body?.return_to, base, "/app/account/change-plan");
  // ?pro=1 is what tells the page to show the welcome message.
  const success = new URL(cancelUrl);
  success.searchParams.set("pro", "1");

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
      success_url: success.toString(),
      cancel_url: cancelUrl,
    });

    return ok({ url: checkout.url });
  } catch (err) {
    console.error("subscription checkout failed:", err);
    return fail("Could not start checkout", 502);
  }
}
