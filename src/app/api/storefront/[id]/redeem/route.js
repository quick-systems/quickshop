import { prisma } from "@/lib/prisma";
import { rateLimit, tooMany, getClientKey } from "@/lib/ratelimit";
import { NICKNAME_MESSAGE, parseNickname } from "@/lib/nickname";
import { MIXED_SERVERS_MESSAGE, cartServerIp } from "@/lib/order-routing";
import { normaliseLocale } from "@/lib/locales";
import { storefrontMessage, storefrontText } from "@/lib/storefront-i18n";
import { orderActions } from "@/lib/product-commands";
import { newOrderId } from "@/lib/orders";

export const dynamic = "force-dynamic";

export async function POST(request, { params }) {
  const { id: shopId } = await params;

  const clientKey = getClientKey(request);
  // Per visitor first: the shop id comes from the URL, so per-shop keys alone could be multiplied at will.
  const visitor = await rateLimit(`storefront:${clientKey}`, 60, 60);
  if (!visitor.ok) return tooMany(visitor.retryAfter);
  const rl = await rateLimit(`redeem:${shopId}:${clientKey}`, 8, 60);
  if (!rl.ok) return tooMany(rl.retryAfter);

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: true, message: "Bad request" }, { status: 400 });
  }
  let locale = normaliseLocale(body?.locale);
  const say = (message) => storefrontMessage(locale, message);

  const code = typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";
  const typedNickname = typeof body?.nickname === "string" ? body.nickname.trim() : "";

  if (!typedNickname) {
    return Response.json({ error: true, message: say(NICKNAME_MESSAGE) }, { status: 400 });
  }
  if (!code) return Response.json({ error: true, message: say("Enter a voucher code") }, { status: 400 });

  const voucher = await prisma.voucher.findFirst({
    where: { code, shopId },
    select: {
      id: true,
      redeemedAt: true,
      product: { select: { id: true, name: true, price: true, action: true, category: { select: { internalIp: true } } } },
      shop: {
        select: {
          name: true,
          currency: true,
          locale: true,
          game: true,
          onboardingCompleted: true,
          owner: { select: { deletedAt: true, deletionRequestedAt: true } },
        },
      },
    },
  });

  if (!voucher) return Response.json({ error: true, message: say("That voucher code is not valid") }, { status: 404 });
  locale = normaliseLocale(voucher.shop.locale);
  if (!voucher.shop.onboardingCompleted) {
    return Response.json({ error: true, message: say("This shop is not open yet") }, { status: 409 });
  }
  const owner = voucher.shop.owner;
  if (!owner || owner.deletedAt || owner.deletionRequestedAt) {
    return Response.json({ error: true, message: say("This shop is closed") }, { status: 409 });
  }
  const nickname = parseNickname(typedNickname, voucher.shop.game);
  if (!nickname) {
    return Response.json({ error: true, message: say(NICKNAME_MESSAGE) }, { status: 400 });
  }
  if (voucher.redeemedAt) {
    return Response.json({ error: true, message: say("This voucher has already been redeemed") }, { status: 409 });
  }
  const route = cartServerIp(voucher.product ? [voucher.product] : []);
  if (route.mixed) {
    return Response.json({ error: true, message: say(MIXED_SERVERS_MESSAGE) }, { status: 400 });
  }

  const product = voucher.product;
  const orderId = newOrderId();
  const commands = product ? orderActions([{ product, qty: 1 }], { shop: voucher.shop.name, currency: voucher.shop.currency, orderId }) : [];
  const actions = commands.length ? JSON.stringify(commands) : null;

  // The voucher is used up only together with its order, so a failed write never burns it.
  const redeemed = await prisma.$transaction(async (tx) => {
    const claimed = await tx.voucher.updateMany({
      where: { id: voucher.id, redeemedAt: null },
      data: { redeemedAt: new Date(), redeemedByNick: nickname },
    });
    if (claimed.count === 0) return false;
    await tx.order.create({
      data: {
        id: orderId,
        shopId,
        productId: product?.id ?? null,
        productName: product?.name ?? "Voucher",
        actions,
        items: product ? [{ productId: product.id, name: product.name, qty: 1, price: 0 }] : null,
        serverIp: route.serverIp,
        price: 0,
        currency: voucher.shop.currency,
        nickname,
      },
    });
    return true;
  });
  if (!redeemed) {
    return Response.json({ error: true, message: say("This voucher has already been redeemed") }, { status: 409 });
  }

  return Response.json({ error: false, product: product?.name ?? storefrontText(locale, "yourItem") });
}
