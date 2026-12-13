import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

import { authOptions } from "@/lib/auth";
import { getStripe, isStripeConfigured } from "@/lib/stripe";
import { findAccountForUser } from "@/lib/stripe-accounts";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { STRIPE_PAYMENT_METHODS_URL, accountPaymentMethods } from "@/lib/payment-methods";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  if (!isStripeConfigured()) return NextResponse.json({ configured: false, connected: false });

  const limit = await rateLimit(`stripe-payment-methods:${session.user.id}`, 30, 600);
  if (!limit.ok) return tooMany(limit.retryAfter);

  try {
    const accountId = await findAccountForUser(session.user.id);
    if (!accountId) return NextResponse.json({ configured: true, connected: false });
    const methods = await accountPaymentMethods(getStripe(), accountId);
    return NextResponse.json({ configured: true, connected: true, manageUrl: STRIPE_PAYMENT_METHODS_URL, methods });
  } catch (error) {
    console.error("reading payment methods failed:", error?.code ?? error?.type ?? error?.message ?? error);
    return NextResponse.json({ error: "Could not read your payment methods" }, { status: 502 });
  }
}
