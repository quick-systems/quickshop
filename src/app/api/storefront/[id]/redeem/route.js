import { prisma } from "@/lib/prisma";
import { rateLimit, tooMany, getClientIp } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

/**
 * Public voucher redemption. A player enters a prepaid voucher code + their
 * in-game name; the voucher is marked used and a delivery order is created
 * (price 0), which the server plugin then runs. No payment.
 * Body: { code, nickname }.
 */
export async function POST(request, { params }) {
  const { id: shopId } = await params;

  // Voucher codes are guessable en masse - throttle attempts per IP + shop.
  const rl = await rateLimit(`redeem:${shopId}:${getClientIp(request)}`, 8, 60);
  if (!rl.ok) return tooMany(rl.retryAfter);

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: true, message: "Bad request" }, { status: 400 });
  }

  const code = typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";
  const nickname = typeof body?.nickname === "string" ? body.nickname.trim() : "";

  if (!nickname || nickname.length > 32) {
    return Response.json({ error: true, message: "Enter your in-game username" }, { status: 400 });
  }
  if (!code) return Response.json({ error: true, message: "Enter a voucher code" }, { status: 400 });

  const voucher = await prisma.voucher.findFirst({
    where: { code, shopId },
    select: {
      id: true,
      redeemedAt: true,
      product: { select: { id: true, name: true, action: true, category: { select: { internalIp: true } } } },
      shop: { select: { currency: true, onboardingCompleted: true } },
    },
  });

  if (!voucher) return Response.json({ error: true, message: "That voucher code is not valid" }, { status: 404 });
  if (!voucher.shop.onboardingCompleted) {
    return Response.json({ error: true, message: "This shop is not open yet" }, { status: 409 });
  }
  if (voucher.redeemedAt) {
    return Response.json({ error: true, message: "This voucher has already been redeemed" }, { status: 409 });
  }

  // Guard the update on redeemedAt still being null, so two people can't redeem
  // the same code at once.
  const claimed = await prisma.voucher.updateMany({
    where: { id: voucher.id, redeemedAt: null },
    data: { redeemedAt: new Date(), redeemedByNick: nickname },
  });
  if (claimed.count === 0) {
    return Response.json({ error: true, message: "This voucher has already been redeemed" }, { status: 409 });
  }

  const product = voucher.product;
  const actions = product?.action ? JSON.stringify([{ type: "command", command: product.action }]) : null;

  await prisma.order.create({
    data: {
      shopId,
      productId: product?.id ?? null,
      productName: product?.name ?? "Voucher",
      actions,
      items: product ? [{ productId: product.id, name: product.name, qty: 1, price: 0 }] : null,
      serverIp: product?.category?.internalIp ?? null,
      price: 0,
      currency: voucher.shop.currency,
      nickname,
    },
  });

  return Response.json({ error: false, product: product?.name ?? "your item" });
}
