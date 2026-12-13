import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

import { authOptions } from "@/lib/auth";
import { isStripeConfigured } from "@/lib/stripe";
import { feePercentForUser } from "@/lib/config";
import { PLAN_FIELDS } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { findAccountForUser, getAccountStatus } from "@/lib/stripe-accounts";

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

  try {
    const accountId = await findAccountForUser(session.user.id);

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
