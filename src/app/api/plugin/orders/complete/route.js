import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { authPluginShop, markPluginSeen } from "@/lib/plugin-auth";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { NOT_HELD, disputeHeld } from "@/lib/orders";
import { CLAIM_TOKEN, itemTooLarge, orderTooLarge, pluginPart } from "@/lib/plugin-orders";
import { recordOrderEvent } from "@/lib/order-events";
import { FAILED_ORDER_PREFIX, NO_TOKEN, deliveryState, failedDelivery, parsePartId, serialiseState, splitParts, unroutable } from "@/lib/order-delivery";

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
  markPluginSeen(auth);

  if (!orderId) {
    return NextResponse.json({ error: true, message: "Missing order_id" }, { status: 400 });
  }

  const part = parsePartId(orderId);
  if (part) return claimPart(auth.shop.id, part, claimToken);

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
  if (failedDelivery(order)) return stopped();
  if (splitParts(order) || unroutable(order)) {
    return NextResponse.json(
      { error: true, split: true, message: "Order spans several servers, claim its parts or deliver it by hand" },
      { status: 409 }
    );
  }
  if (orderTooLarge(order)) {
    return NextResponse.json(
      { error: true, oversized: true, message: "Order is too large for the plugin, deliver it by hand" },
      { status: 409 }
    );
  }

  const { count } = await prisma.order.updateMany({
    where: {
      id: order.id,
      shopId: auth.shop.id,
      delivered: false,
      refundedAt: null,
      AND: [NOT_HELD, { OR: [{ claimToken: null }, { NOT: { claimToken: { startsWith: FAILED_ORDER_PREFIX } } }] }],
    },
    data: { delivered: true, deliveredAt: new Date(), claimToken, deliveryError: null },
  });
  if (count === 1) {
    await recordOrderEvent({ orderId: order.id, shopId: auth.shop.id, type: "delivered", server: order.serverIp });
    return claimed();
  }
  const latest = await claimState(order.id, auth.shop.id);
  if (latest?.delivered) return deliveredAnswer(order.id, auth.shop.id, latest, claimToken);
  if (!latest?.refundedAt && disputeHeld(latest)) return disputed();
  return refunded();
}

const CLAIM_STATE = { delivered: true, claimToken: true, refundedAt: true, disputeId: true, disputeClosedAt: true };

const PART_SELECT = {
  id: true,
  productName: true,
  nickname: true,
  serverIp: true,
  actions: true,
  ...CLAIM_STATE,
};

// Each write compares the previous state, so concurrent part claims cannot overwrite each other.
async function claimPart(shopId, ref, claimToken) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const order = await prisma.order.findFirst({ where: { id: ref.orderId, shopId }, select: PART_SELECT });
    const part = order ? splitParts(order)?.find((item) => item.index === ref.index) : null;
    if (!part) {
      return NextResponse.json({ error: true, message: "Order not found" }, { status: 404 });
    }
    const state = deliveryState(order.claimToken);
    const swap = (data, extra = {}) =>
      prisma.order
        .updateMany({ where: { id: order.id, shopId, claimToken: order.claimToken, delivered: order.delivered, refundedAt: order.refundedAt, ...extra }, data })
        .then((result) => result.count === 1);

    const mine = state.parts[part.index];
    if (mine) {
      if (!claimToken || mine !== claimToken) return alreadyDelivered();
      if (order.refundedAt) return refunded();
      if (!disputeHeld(order)) return claimed();
      const parts = { ...state.parts };
      delete parts[part.index];
      if (await swap({ claimToken: serialiseState({ ...state, parts }), delivered: false, deliveredAt: null })) return disputed();
      continue;
    }
    if (order.refundedAt) return refunded();
    if (disputeHeld(order)) return disputed();
    if (order.delivered || state.manual) return alreadyDelivered();
    if (state.failedParts?.[part.index]) return stopped();
    if (itemTooLarge(pluginPart(order, part))) {
      return NextResponse.json(
        { error: true, oversized: true, message: "Order is too large for the plugin, deliver it by hand" },
        { status: 409 }
      );
    }
    const parts = { ...state.parts, [part.index]: claimToken ?? NO_TOKEN };
    const done = splitParts(order).every((item) => parts[item.index]);
    const data = { claimToken: serialiseState({ ...state, parts }), ...(done ? { delivered: true, deliveredAt: new Date(), deliveryError: null } : {}) };
    if (await swap(data, { AND: [NOT_HELD] })) {
      await recordOrderEvent({ orderId: order.id, shopId, type: "delivered", server: part.server, detail: `part ${part.index}` });
      return claimed();
    }
  }
  return NextResponse.json({ error: true, message: "The order is busy, try again" }, { status: 503 });
}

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

// A claimed delivery of this order (or part) failed on the server. It is not handed out again until the seller
// retries it, so a plugin never runs its commands a second time on its own.
function stopped() {
  return NextResponse.json(
    { error: true, failed: true, message: "The last delivery of this order failed, it waits until the seller retries it" },
    { status: 409 }
  );
}

function alreadyDelivered() {
  return NextResponse.json(
    { error: true, already_delivered: true, message: "Order already delivered" },
    { status: 409 }
  );
}
