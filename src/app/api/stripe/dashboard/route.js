import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

import { authOptions } from "@/lib/auth";
import { getStripe, isStripeConfigured } from "@/lib/stripe";
import { findAccountForUser } from "@/lib/stripe-accounts";
import { unlinkIfGone } from "@/lib/stripe-gone";

const STRIPE_DASHBOARD_URL = "https://dashboard.stripe.com/";

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  if (!isStripeConfigured()) {
    return NextResponse.json({ error: "Payments are not configured yet." }, { status: 503 });
  }

  let accountId = null;
  try {
    accountId = await findAccountForUser(session.user.id);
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
    if (accountId && (await unlinkIfGone(error, getStripe(), session.user.id, accountId).catch(() => false))) {
      return NextResponse.json({ error: "Your Stripe account was deleted or disconnected. Connect Stripe again." }, { status: 404 });
    }
    console.error("Stripe dashboard link failed:", error);
    return NextResponse.json({ url: STRIPE_DASHBOARD_URL });
  }
}
