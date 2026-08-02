import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { authPluginShop } from "@/lib/plugin-auth";
import { rateLimit, tooMany } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

/** Marks one order delivered once the server plugin has run it. */
export async function POST(request) {
  let body = {};
  try {
    body = await request.json();
  } catch {
    // Body optional - fall back to query params below.
  }

  const params = request.nextUrl.searchParams;
  const shopId = body.shop_id || params.get("shop_id");
  const orderId = body.order_id || params.get("order_id");

  const auth = await authPluginShop(request, shopId);
  if (auth.error) {
    return NextResponse.json({ error: true, message: auth.error.message }, { status: auth.error.status });
  }

  const rl = await rateLimit(`plugin:complete:${shopId}`, 300, 60);
  if (!rl.ok) return tooMany(rl.retryAfter);

  if (!orderId) {
    return NextResponse.json({ error: true, message: "Missing order_id" }, { status: 400 });
  }

  const order = await prisma.order.findFirst({
    where: { id: orderId, shopId },
    select: { id: true, delivered: true },
  });
  if (!order) {
    return NextResponse.json({ error: true, message: "Order not found" }, { status: 404 });
  }

  if (!order.delivered) {
    await prisma.order.update({
      where: { id: orderId },
      data: { delivered: true, deliveredAt: new Date() },
    });
  }

  return NextResponse.json({ error: false, message: "order completed" });
}
