import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { authPluginShop, markPluginSeen } from "@/lib/plugin-auth";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { NOT_HELD, NOT_REFUNDED } from "@/lib/orders";
import { SERVER_JOIN, SPLIT_MARKER } from "@/lib/order-delivery";
import { buildPage, pageLimit, pluginItems } from "@/lib/plugin-orders";

export const dynamic = "force-dynamic";

const CURSOR_ID = /^[A-Za-z0-9_-]{1,64}$/;

function encodeCursor(order) {
  return Buffer.from(`${order.createdAt.getTime()}.${order.id}`).toString("base64url");
}

function decodeCursor(value) {
  if (typeof value !== "string" || !value || value.length > 200) return null;
  const raw = Buffer.from(value, "base64url").toString("utf8");
  const dot = raw.indexOf(".");
  if (dot < 1) return null;
  const ms = raw.slice(0, dot);
  const id = raw.slice(dot + 1);
  if (!/^\d{1,15}$/.test(ms) || !CURSOR_ID.test(id)) return null;
  return { createdAt: new Date(Number(ms)), id };
}

export async function GET(request) {
  const shopId = request.nextUrl.searchParams.get("shop_id");
  const ip = request.nextUrl.searchParams.get("ip")?.trim();
  const auth = await authPluginShop(request, shopId);
  if (auth.error) {
    return NextResponse.json({ error: true, message: auth.error.message }, { status: auth.error.status });
  }

  const rl = await rateLimit(`plugin:undelivered:${auth.shop.id}`, 180, 60);
  if (!rl.ok) return tooMany(rl.retryAfter);
  markPluginSeen(auth);

  const rawCursor = request.nextUrl.searchParams.get("cursor");
  const cursor = rawCursor ? decodeCursor(rawCursor) : null;
  if (rawCursor && !cursor) {
    return NextResponse.json({ error: true, message: "Invalid cursor" }, { status: 400 });
  }

  const where = { shopId: auth.shop.id, delivered: false, ...NOT_REFUNDED };
  const and = [NOT_HELD];
  // Orders across servers are narrowed to this server's parts in pluginItems.
  if (ip) {
    and.push({
      OR: [{ serverIp: ip }, { serverIp: null }, { serverIp: { contains: SERVER_JOIN } }, { actions: { contains: SPLIT_MARKER } }],
    });
  }
  if (cursor) {
    and.push({
      OR: [
        { createdAt: { gt: cursor.createdAt } },
        { createdAt: cursor.createdAt, id: { gt: cursor.id } },
      ],
    });
  }
  where.AND = and;

  const limit = pageLimit(request.nextUrl.searchParams.get("limit"));
  const rows = await prisma.order.findMany({
    where,
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: limit,
    select: { id: true, productName: true, nickname: true, actions: true, serverIp: true, claimToken: true, createdAt: true },
  });
  const { orders, oversized, last } = buildPage(rows, limit, (row) => pluginItems(row, ip || null));
  for (const id of oversized) {
    console.warn(`Order ${id} of shop ${auth.shop.id} is too large for the plugin API, it is listed without its actions`);
  }

  return NextResponse.json({
    error: false,
    next_cursor: last ? encodeCursor(last) : null,
    orders,
  });
}
