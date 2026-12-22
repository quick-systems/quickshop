// The delivery side of one order for the order page: status, attempts, the plugin's last error, the history, and
// the server(s) the order routes to with their last heartbeat. Anyone on the team who may see orders reads it.
import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { heldByDispute } from "@/lib/orders";
import { splitParts } from "@/lib/order-delivery";
import { canRetryDelivery, deliveryStatus } from "@/lib/order-view";
import { serverHealth, serverKey } from "@/lib/plugin-status";
import { ROLE_DENIED, roleCan, shopForCapability } from "@/lib/shop-roles";

export const dynamic = "force-dynamic";

const unix = (date) => (date ? Math.floor(new Date(date).getTime() / 1000) : null);

export async function GET(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  if (typeof id !== "string" || !id || id.length > 80) return fail("Unknown order", 404);
  const order = await prisma.order.findUnique({
    where: { id },
    select: {
      id: true,
      shopId: true,
      serverIp: true,
      actions: true,
      delivered: true,
      refundedAt: true,
      disputeId: true,
      disputeClosedAt: true,
      deliveryAttempts: true,
      lastAttemptAt: true,
      deliveryError: true,
    },
  });
  if (!order) return fail("Unknown order", 404);
  const access = await shopForCapability(order.shopId, user.id, "orders", { id: true, lastPluginAt: true });
  if (!access.shop) return fail("Unknown order", 404);
  if (access.denied) return fail(ROLE_DENIED, 403);

  const [events, seen, modes] = await Promise.all([
    prisma.orderEvent.findMany({
      where: { orderId: order.id, shopId: order.shopId },
      orderBy: { createdAt: "asc" },
      take: 200,
      select: { type: true, server: true, detail: true, createdAt: true },
    }),
    prisma.pluginServer.findMany({
      where: { shopId: order.shopId },
      orderBy: { lastSeenAt: "desc" },
      take: 100,
      select: { server: true, lastSeenAt: true, players: true, maxPlayers: true, platform: true, pluginVersion: true },
    }),
    prisma.category.findMany({ where: { shopId: order.shopId, internalIp: { not: null } }, select: { name: true, internalIp: true } }),
  ]);

  const status = deliveryStatus({
    delivered: order.delivered,
    refunded: Boolean(order.refundedAt),
    held: heldByDispute(order),
    error: order.deliveryError,
    attempts: order.deliveryAttempts,
  });

  // Where the order goes: each part's server for a split order, else its own address. No address means any server
  // of the shop delivers it, so the freshest heartbeat stands for it.
  const parts = splitParts(order);
  const addresses = [...new Set(parts ? parts.map((part) => part.server || "") : [order.serverIp || ""])];
  const servers = addresses.map((address) => {
    const key = serverKey(address);
    const row = key ? seen.find((item) => serverKey(item.server) === key) : seen[0];
    const lastSeen = row?.lastSeenAt ?? (!key ? access.shop.lastPluginAt : null);
    return {
      address: address || null,
      modes: key ? modes.filter((mode) => serverKey(mode.internalIp) === key).map((mode) => mode.name) : [],
      last_seen_at: unix(lastSeen),
      health: serverHealth(lastSeen),
      players: row?.players ?? null,
      max_players: row?.maxPlayers ?? null,
      platform: row?.platform ?? null,
      version: row?.pluginVersion ?? null,
    };
  });

  return ok({
    delivery: {
      status,
      attempts: order.deliveryAttempts ?? 0,
      last_attempt_at: unix(order.lastAttemptAt),
      error: order.deliveryError ?? null,
      events: events.map((event) => ({
        type: event.type,
        server: event.server,
        // Who requeued or marked an order is a user id; the page only needs to know whether it was the caller.
        detail: event.type === "requeued" || event.type === "manual" ? null : event.detail,
        by_you: event.type === "requeued" || event.type === "manual" ? event.detail === user.id : undefined,
        at: unix(event.createdAt),
      })),
      servers,
      can_retry: roleCan(access.role, "deliveries") && canRetryDelivery(status),
    },
  });
}
