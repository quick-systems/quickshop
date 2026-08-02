import { NextResponse } from "next/server";

import { authPluginShop } from "@/lib/plugin-auth";

export const dynamic = "force-dynamic";

/** Lets the server plugin verify its API key + shop id are valid. */
export async function GET(request) {
  const shopId = request.nextUrl.searchParams.get("shop_id");
  const auth = await authPluginShop(request, shopId);
  if (auth.error) {
    return NextResponse.json({ error: true, message: auth.error.message }, { status: auth.error.status });
  }

  return NextResponse.json({ error: false, shop: auth.shop.name });
}
