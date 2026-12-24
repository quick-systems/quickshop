// A plugin reports that running an order failed. Only newer plugins call this; with older ones the order stays
// delivered, since they claim it before they run it. Without a claim token the order stays pending, so it is offered
// again on a later poll, and the seller sees the error. With the claim token of a delivered order (or the part token
// of a claimed part) the report comes from the server that claimed it: the order goes back to not delivered with the
// error, and it is not handed to a plugin again until the seller retries it or marks it delivered, so commands that
// did work never run twice.
import { prisma } from "@/lib/prisma";
import { authPluginShop, markPluginSeen } from "@/lib/plugin-auth";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { disputeHeld } from "@/lib/orders";
import { cleanDetail, recordOrderEvent } from "@/lib/order-events";
import { deliveryState, failedOrderState, parsePartId, serialiseState, splitParts } from "@/lib/order-delivery";
import { CLAIM_TOKEN } from "@/lib/plugin-orders";

export const dynamic = "force-dynamic";

const json = (body, status = 200) => Response.json(body, { status });

function partIndex(value) {
  if (value == null || value === "") return null;
  const number = typeof value === "number" ? value : typeof value === "string" && /^\d{1,2}$/.test(value) ? Number(value) : NaN;
  return Number.isInteger(number) && number >= 0 && number <= 99 ? number : NaN;
}

export async function POST(request) {
  let body = {};
  try {
    body = await request.json();
  } catch {
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) body = {};

  const params = request.nextUrl.searchParams;
  const rawShop = body.shop_id ?? params.get("shop_id");
  const rawOrder = body.order_id ?? params.get("order_id");
  if (rawShop != null && typeof rawShop !== "string") return json({ error: true, message: "shop_id must be a string" }, 400);
  if (rawOrder != null && typeof rawOrder !== "string") return json({ error: true, message: "order_id must be a string" }, 400);
  const rawToken = body.claim_token ?? params.get("claim_token");
  if (rawToken != null && (typeof rawToken !== "string" || !CLAIM_TOKEN.test(rawToken))) {
    return json({ error: true, message: "claim_token must be 16 to 64 letters, digits or dashes" }, 400);
  }
  const claimToken = rawToken ?? null;

  const auth = await authPluginShop(request, rawShop || null);
  if (auth.error) return json({ error: true, message: auth.error.message }, auth.error.status);

  const rl = await rateLimit(`plugin:fail:${auth.shop.id}`, 120, 60);
  if (!rl.ok) return tooMany(rl.retryAfter);
  markPluginSeen(auth);

  if (!rawOrder || rawOrder.length > 80) return json({ error: true, message: "Missing order_id" }, 400);
  const ref = parsePartId(rawOrder) ?? { orderId: rawOrder, index: partIndex(body.part ?? params.get("part")) };
  if (Number.isNaN(ref.index)) return json({ error: true, message: "part must be a whole number from 0 to 99" }, 400);
  const error = cleanDetail(body.error ?? params.get("error")) ?? "The plugin reported an error without a message";

  const order = await prisma.order.findFirst({
    where: { id: ref.orderId, shopId: auth.shop.id },
    select: { id: true, serverIp: true, actions: true, delivered: true, refundedAt: true, claimToken: true, disputeId: true, disputeClosedAt: true, deliveryError: true },
  });
  if (!order) return json({ error: true, message: "Order not found" }, 404);
  if (order.refundedAt) return refunded();
  if (ref.index == null && order.delivered) {
    if (!claimToken || order.claimToken !== claimToken) return alreadyDelivered();
    if (disputeHeld(order)) return disputed();
    return failClaimed(auth.shop.id, order, claimToken, error);
  }
  if (disputeHeld(order)) return disputed();

  let server = order.serverIp;
  if (ref.index != null) {
    const part = splitParts(order)?.find((item) => item.index === ref.index);
    if (!part) return json({ error: true, message: "Order not found" }, 404);
    const state = deliveryState(order.claimToken);
    const mine = state.parts[part.index];
    if (mine) {
      if (!claimToken || mine !== claimToken || state.manual) return alreadyDelivered();
      return failClaimedPart(auth.shop.id, ref, claimToken, error);
    }
    if (order.delivered || state.manual) return alreadyDelivered();
    server = part.server;
  }

  // The same report again (a plugin retrying the call, or failing the same way on every poll) changes nothing and
  // adds no second event, so the history shows each distinct failure once.
  if (order.deliveryError === error) return json({ error: false, recorded: false, message: "Failure already recorded" });
  const { count } = await prisma.order.updateMany({
    where: { id: order.id, shopId: auth.shop.id, delivered: false, refundedAt: null, OR: [{ deliveryError: null }, { deliveryError: { not: error } }] },
    data: { deliveryError: error, lastAttemptAt: new Date() },
  });
  if (count !== 1) {
    const latest = await prisma.order.findFirst({ where: { id: order.id, shopId: auth.shop.id }, select: { delivered: true, refundedAt: true, deliveryError: true } });
    if (latest?.refundedAt) return json({ error: true, refunded: true, message: "Order was refunded" }, 409);
    if (latest?.delivered) return json({ error: true, already_delivered: true, message: "Order already delivered" }, 409);
    return json({ error: false, recorded: false, message: "Failure already recorded" });
  }
  await recordOrderEvent({ orderId: order.id, shopId: auth.shop.id, type: "failed", server, detail: ref.index != null ? `part ${ref.index}: ${error}` : error });
  return json({ error: false, recorded: true, message: "Failure recorded, the order stays pending" });
}

// The claimer of a whole order says a command failed: the order is not delivered after all. The write repeats the
// claim token, so only the claim that is still current can undo it.
async function failClaimed(shopId, order, claimToken, error) {
  const { count } = await prisma.order.updateMany({
    where: { id: order.id, shopId, delivered: true, refundedAt: null, claimToken },
    data: { delivered: false, deliveredAt: null, claimToken: failedOrderState(claimToken), deliveryError: error, lastAttemptAt: new Date() },
  });
  if (count !== 1) {
    const latest = await prisma.order.findFirst({ where: { id: order.id, shopId }, select: { refundedAt: true } });
    if (latest?.refundedAt) return refunded();
    return alreadyDelivered();
  }
  await recordOrderEvent({ orderId: order.id, shopId, type: "failed", server: order.serverIp, detail: error });
  return stopped();
}

// The same for one claimed part of a split order. Each write compares the previous state, like the part claims.
async function failClaimedPart(shopId, ref, claimToken, error) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const order = await prisma.order.findFirst({
      where: { id: ref.orderId, shopId },
      select: { id: true, serverIp: true, actions: true, delivered: true, refundedAt: true, claimToken: true, disputeId: true, disputeClosedAt: true },
    });
    const part = order ? splitParts(order)?.find((item) => item.index === ref.index) : null;
    if (!part) return json({ error: true, message: "Order not found" }, 404);
    if (order.refundedAt) return refunded();
    const state = deliveryState(order.claimToken);
    if (!claimToken || state.parts[part.index] !== claimToken || state.manual) return alreadyDelivered();
    if (disputeHeld(order)) return disputed();
    const parts = { ...state.parts };
    delete parts[part.index];
    const next = serialiseState({ ...state, parts, failedParts: { ...(state.failedParts ?? {}), [part.index]: claimToken } });
    const { count } = await prisma.order.updateMany({
      where: { id: order.id, shopId, claimToken: order.claimToken, delivered: order.delivered, refundedAt: null },
      data: { claimToken: next, delivered: false, deliveredAt: null, deliveryError: error, lastAttemptAt: new Date() },
    });
    if (count === 1) {
      await recordOrderEvent({ orderId: order.id, shopId, type: "failed", server: part.server, detail: `part ${part.index}: ${error}` });
      return stopped();
    }
  }
  return json({ error: true, message: "The order is busy, try again" }, 503);
}

function stopped() {
  return json({ error: false, recorded: true, stopped: true, message: "Failure recorded, the order waits until the seller retries it or marks it delivered" });
}

function refunded() {
  return json({ error: true, refunded: true, message: "Order was refunded" }, 409);
}

function disputed() {
  return json({ error: true, disputed: true, message: "Order is held while its payment is disputed" }, 409);
}

function alreadyDelivered() {
  return json({ error: true, already_delivered: true, message: "Order already delivered" }, 409);
}
