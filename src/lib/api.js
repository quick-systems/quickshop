import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { findManageableShop, findOwnedShop } from "@/lib/shop-access";

export const ok = (data, init) => NextResponse.json({ error: false, ...data }, init);

export const fail = (message, status = 400) =>
  NextResponse.json({ error: true, message }, { status });

export async function requireUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return { error: fail("Not signed in", 401) };

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) return { error: fail("Not signed in", 401) };

  return { user };
}

export async function requireShop(shopId, userId, select) {
  return findManageableShop(shopId, userId, select);
}

/** Loads a shop only when the signed-in user owns it outright. */
export async function requireOwnedShop(shopId, userId, select) {
  return findOwnedShop(shopId, userId, select);
}

/** Decimal columns come back as Prisma Decimal; the UI wants numbers. */
export const toNumber = (value) => (value == null ? null : Number(value));
