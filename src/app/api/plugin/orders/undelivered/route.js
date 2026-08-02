import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { authPluginShop } from "@/lib/plugin-auth";
import { rateLimit, tooMany } from "@/lib/ratelimit";

// Server plugins poll this; never cache it.
export const dynamic = "force-dynamic";

/**
 * Undelivered orders for a shop, for the server plugin to claim and run.
 *
 * On a BungeeCord/Waterfall network the plugin runs on several backend servers.
 * Each instance passes its own internal address as `?ip=`, and only gets orders
 * routed to that server (plus any unrouted order, so a paid item never strands).
 * Omit `ip` and you get every undelivered order - fine for a single server.
 */
export async function GET(request) {
  const shopId = request.nextUrl.searchParams.get("shop_id");
  const ip = request.nextUrl.searchParams.get("ip")?.trim();
  const auth = await authPluginShop(request, shopId);
  if (auth.error) {
    return NextResponse.json({ error: true, message: auth.error.message }, { status: auth.error.status });
  }

  // Generous cap so a whole network of servers polls freely, but a leaked key
  // can't hammer the API. ~180/min covers many servers on a short interval.
  const rl = await rateLimit(`plugin:undelivered:${shopId}`, 180, 60);
  if (!rl.ok) return tooMany(rl.retryAfter);

  const where = { shopId, delivered: false };
  if (ip) where.OR = [{ serverIp: ip }, { serverIp: null }];

  const orders = await prisma.order.findMany({
    where,
    orderBy: { createdAt: "asc" },
    take: 50,
    select: { id: true, productName: true, nickname: true, actions: true, serverIp: true },
  });

  return NextResponse.json({
    error: false,
    orders: orders.map((o) => ({
      id: o.id,
      product: o.productName,
      nickname: o.nickname ?? "",
      server: o.serverIp ?? "",
      actions: o.actions ?? "",
    })),
  });
}
