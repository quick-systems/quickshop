import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { authPluginShop } from "@/lib/plugin-auth";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { NOT_HELD, disputeHeld } from "@/lib/orders";
import { CLAIM_TOKEN, orderTooLarge } from "@/lib/plugin-orders";

export const dynamic = "force-dynamic";

function stringParam(value) {
  return typeof value === "string" && value ? value : null;
}

export async function POST(request) {
  let body = {};
  try {
    body = await request.json();
  } catch {
  }
  if (!body || typeof body !== "object") body = {};

  const params = request.nextUrl.searchParams;
  const rawShop = body.shop_id || params.get("shop_id");
  const rawOrder = body.order_id || params.get("order_id");
  const rawToken = body.claim_token ?? params.get("claim_token");
  if (rawShop != null && typeof rawShop !== "string") {
    return NextResponse.json({ error: true, message: "shop_id must be a string" }, { status: 400 });
  }
  if (rawOrder != null && typeof rawOrder !== "string") {
    return NextResponse.json({ error: true, message: "order_id must be a string" }, { status: 400 });
  }
  if (rawToken != null && (typeof rawToken !== "string" || !CLAIM_TOKEN.test(rawToken))) {
    return NextResponse.json({ error: true, message: "claim_token must be 16 to 64 letters, digits or dashes" }, { status: 400 });
  }
  const claimToken = rawToken ?? null;
  const shopId = stringParam(rawShop);
  const orderId = stringParam(rawOrder);

  const auth = await authPluginShop(request, shopId);
  if (auth.error) {
    return NextResponse.json({ error: true, message: auth.error.message }, { status: auth.error.status });
  }

  const rl = await rateLimit(`plugin:complete:${auth.shop.id}`, 300, 60);
  if (!rl.ok) return tooMany(rl.retryAfter);

  if (!orderId) {
    return NextResponse.json({ error: true, message: "Missing order_id" }, { status: 400 });
  }

  const order = await prisma.order.findFirst({
    where: { id: orderId, shopId: auth.shop.id },
    select: {
      id: true,
      delivered: true,
      claimToken: true,
      refundedAt: true,
      disputeId: true,
      disputeClosedAt: true,
      productName: true,
      nickname: true,
      serverIp: true,
      actions: true,
    },
  });
  if (!order) {
    return NextResponse.json({ error: true, message: "Order not found" }, { status: 404 });
  }
  if (order.delivered) return deliveredAnswer(order.id, auth.shop.id, order, claimToken);
  if (order.refundedAt) return refunded();
  if (disputeHeld(order)) {
    return disputed();
  }
  if (orderTooLarge(order)) {
    return NextResponse.json(
      { error: true, oversized: true, message: "Order is too large for the plugin, deliver it by hand" },
      { status: 409 }
    );
  }

  const { count } = await prisma.order.updateMany({
    where: { id: order.id, shopId: auth.shop.id, delivered: false, refundedAt: null, AND: [NOT_HELD] },
    data: { delivered: true, deliveredAt: new Date(), claimToken },
  });
  if (count === 1) return claimed();
  const latest = await claimState(order.id, auth.shop.id);
  if (latest?.delivered) return deliveredAnswer(order.id, auth.shop.id, latest, claimToken);
  if (!latest?.refundedAt && disputeHeld(latest)) return disputed();
  return refunded();
}

const CLAIM_STATE = { delivered: true, claimToken: true, refundedAt: true, disputeId: true, disputeClosedAt: true };

function claimState(orderId, shopId) {
  return prisma.order.findFirst({ where: { id: orderId, shopId }, select: CLAIM_STATE });
}

function settledAnswer(state, claimToken) {
  if (!state?.delivered || !claimToken || state.claimToken !== claimToken) return null;
  if (state.refundedAt) return refunded();
  if (disputeHeld(state)) return null;
  return claimed();
}

async function deliveredAnswer(orderId, shopId, state, claimToken) {
  if (!claimToken || state.claimToken !== claimToken) return alreadyDelivered();
  const settled = settledAnswer(state, claimToken);
  if (settled) return settled;
  const { count } = await prisma.order.updateMany({
    where: {
      id: orderId,
      shopId,
      delivered: true,
      claimToken,
      refundedAt: null,
      disputeId: { not: null },
      disputeClosedAt: null,
    },
    data: { delivered: false, deliveredAt: null, claimToken: null },
  });
  if (count) return disputed();
  const latest = await claimState(orderId, shopId);
  if (latest?.refundedAt) return refunded();
  return settledAnswer(latest, claimToken) || disputed();
}

function refunded() {
  return NextResponse.json({ error: true, refunded: true, message: "Order was refunded" }, { status: 409 });
}

function claimed() {
  return NextResponse.json({ error: false, claimed: true, message: "order completed" });
}

function disputed() {
  return NextResponse.json(
    { error: true, disputed: true, message: "Order is held while its payment is disputed" },
    { status: 409 }
  );
}

function alreadyDelivered() {
  return NextResponse.json(
    { error: true, already_delivered: true, message: "Order already delivered" },
    { status: 409 }
  );
}
