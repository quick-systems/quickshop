import { NextResponse } from "next/server";

import { authPluginShop, markPluginSeen } from "@/lib/plugin-auth";
import { rateLimit, tooMany } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

/** Lets the server plugin verify its API key + shop id are valid. */
export async function GET(request) {
  const shopId = request.nextUrl.searchParams.get("shop_id");
  const auth = await authPluginShop(request, shopId);
  if (auth.error) {
    return NextResponse.json({ error: true, message: auth.error.message }, { status: auth.error.status });
  }

  const rl = await rateLimit(`plugin:test:${auth.shop.id}`, 20, 60);
  if (!rl.ok) return tooMany(rl.retryAfter);
  markPluginSeen(auth);

  return NextResponse.json({ error: false, shop: auth.shop.name });
}
