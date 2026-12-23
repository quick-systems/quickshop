import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

import { authOptions } from "@/lib/auth";
import { getStripe, isStripeConfigured } from "@/lib/stripe";
import { feePercentForUser } from "@/lib/config";
import { PLAN_FIELDS } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { findAccountForUser, getAccountStatus } from "@/lib/stripe-accounts";
import { unlinkIfGone } from "@/lib/stripe-gone";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const seller = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { ...PLAN_FIELDS, feePercentOverride: true },
  });
  const feePercent = feePercentForUser(seller);

  if (!isStripeConfigured()) {
    return NextResponse.json({ configured: false, connected: false, feePercent });
  }

  let accountId = null;
  try {
    accountId = await findAccountForUser(session.user.id);

    if (!accountId) {
      return NextResponse.json({ configured: true, connected: false, feePercent });
    }

    const status = await getAccountStatus(accountId);
    return NextResponse.json({ configured: true, connected: true, feePercent, ...status });
  } catch (error) {
    // Deleted or disconnected on Stripe's side: unlinked here, so the dashboard asks to connect Stripe again.
    if (accountId && (await unlinkIfGone(error, getStripe(), session.user.id, accountId).catch(() => false))) {
      return NextResponse.json({ configured: true, connected: false, removed: true, feePercent });
    }
    console.error("Stripe status failed:", error);
    return NextResponse.json({ error: "Could not read your Stripe account" }, { status: 500 });
  }
}
