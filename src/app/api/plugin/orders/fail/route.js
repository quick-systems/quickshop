// A plugin reports that running an order failed. Only newer plugins call this; older ones simply leave the order
// pending. The order stays pending so the plugin tries it again on a later poll, and the seller sees the error.
import { prisma } from "@/lib/prisma";
import { authPluginShop, markPluginSeen } from "@/lib/plugin-auth";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { disputeHeld } from "@/lib/orders";
import { cleanDetail, recordOrderEvent } from "@/lib/order-events";
import { deliveryState, parsePartId, splitParts } from "@/lib/order-delivery";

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
  if (order.refundedAt) return json({ error: true, refunded: true, message: "Order was refunded" }, 409);
  if (order.delivered) return json({ error: true, already_delivered: true, message: "Order already delivered" }, 409);
  if (disputeHeld(order)) return json({ error: true, disputed: true, message: "Order is held while its payment is disputed" }, 409);

  let server = order.serverIp;
  if (ref.index != null) {
    const part = splitParts(order)?.find((item) => item.index === ref.index);
    if (!part) return json({ error: true, message: "Order not found" }, 404);
    if (deliveryState(order.claimToken).parts[part.index]) return json({ error: true, already_delivered: true, message: "Order already delivered" }, 409);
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
