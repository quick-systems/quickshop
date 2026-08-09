import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

import { authOptions } from "@/lib/auth";
import { getStripe, isStripeConfigured, getBaseUrl } from "@/lib/stripe";
import { getOrCreateAccount } from "@/lib/stripe-accounts";

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  if (!isStripeConfigured()) {
    return NextResponse.json(
      { error: "Payments are not configured yet. STRIPE_SECRET_KEY is missing." },
      { status: 503 }
    );
  }

  try {
    const stripe = getStripe();
    const accountId = await getOrCreateAccount({
      email: session.user.email,
      name: session.user.name,
    });

    const baseUrl = getBaseUrl();
    const accountLink = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: `${baseUrl}/app/wallet?stripe=refresh`,
      return_url: `${baseUrl}/app/wallet?stripe=return`,
      type: "account_onboarding",
    });

    return NextResponse.json({ url: accountLink.url });
  } catch (error) {
    console.error("Stripe onboarding failed:", error);
    return NextResponse.json({ error: "Could not start Stripe onboarding" }, { status: 500 });
  }
}
