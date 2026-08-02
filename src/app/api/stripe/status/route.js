import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

import { authOptions } from "@/lib/auth";
import { isStripeConfigured } from "@/lib/stripe";
import { feePercentForUser } from "@/lib/config";
import { findAccountByEmail, getAccountStatus } from "@/lib/stripe-accounts";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  // Pro sellers pay no per-sale fee.
  const feePercent = feePercentForUser(session.user.accountType);

  if (!isStripeConfigured()) {
    return NextResponse.json({ configured: false, connected: false, feePercent });
  }

  try {
    const accountId = await findAccountByEmail(session.user.email);

    if (!accountId) {
      return NextResponse.json({ configured: true, connected: false, feePercent });
    }

    const status = await getAccountStatus(accountId);
    return NextResponse.json({ configured: true, connected: true, feePercent, ...status });
  } catch (error) {
    console.error("Stripe status failed:", error);
    return NextResponse.json({ error: "Could not read your Stripe account" }, { status: 500 });
  }
}
