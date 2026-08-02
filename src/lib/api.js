import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const ok = (data, init) => NextResponse.json({ error: false, ...data }, init);

export const fail = (message, status = 400) =>
  NextResponse.json({ error: true, message }, { status });

/**
 * The signed-in user, or an error response.
 *
 * Every route derives identity from the session rather than trusting an email
 * in the query string, which is how the old PHP API worked and why anyone could
 * read anyone else's data.
 */
export async function requireUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return { error: fail("Not signed in", 401) };

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) return { error: fail("Not signed in", 401) };

  return { user };
}

/** Loads a shop only when the signed-in user owns it. */
export async function requireShop(shopId, userId, select) {
  return prisma.shop.findFirst({
    where: { id: shopId, ownerId: userId },
    select: select ?? { id: true, name: true, currency: true },
  });
}

/** Decimal columns come back as Prisma Decimal; the UI wants numbers. */
export const toNumber = (value) => (value == null ? null : Number(value));
