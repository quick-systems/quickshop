import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

import { authOptions } from "@/lib/auth";
import { getStripe, isStripeConfigured } from "@/lib/stripe";
import { findAccountByEmail } from "@/lib/stripe-accounts";

const STRIPE_DASHBOARD_URL = "https://dashboard.stripe.com/";

/**
 * Sends the seller to their Stripe dashboard.
 *
 * Sellers own their accounts (full dashboard), so they sign in at stripe.com
 * with their own credentials. Login links only exist for Express and Custom
 * accounts, which is why they are only attempted as a fallback.
 */
export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  if (!isStripeConfigured()) {
    return NextResponse.json({ error: "Payments are not configured yet." }, { status: 503 });
  }

  try {
    const accountId = await findAccountByEmail(session.user.email);
    if (!accountId) {
      return NextResponse.json({ error: "No Stripe account connected" }, { status: 404 });
    }

    const stripe = getStripe();
    const account = await stripe.accounts.retrieve(accountId);

    if (account.controller?.stripe_dashboard?.type === "full") {
      return NextResponse.json({ url: STRIPE_DASHBOARD_URL });
    }

    const loginLink = await stripe.accounts.createLoginLink(accountId);
    return NextResponse.json({ url: loginLink.url });
  } catch (error) {
    console.error("Stripe dashboard link failed:", error);
    return NextResponse.json({ url: STRIPE_DASHBOARD_URL });
  }
}
