import { prisma } from "@/lib/prisma";
import { getStripe, isStripeConfigured, getBaseUrl } from "@/lib/stripe";
import { feePercentForUser } from "@/lib/config";
import { findAccountByEmail } from "@/lib/stripe-accounts";
import { ZERO_DECIMAL } from "@/lib/currencies";
import { rateLimit, tooMany, getClientIp } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

const MAX_ITEMS = 20;
const MAX_QTY = 64;

/**
 * Public storefront checkout for a cart. Creates one hosted Stripe Checkout on
 * the shop owner's connected account, with the platform fee (0% for Pro).
 * Body: { items: [{ product_id, quantity }], nickname, code? }.
 */
export async function POST(request, { params }) {
  if (!isStripeConfigured()) {
    return Response.json({ error: true, message: "Payments are not available right now" }, { status: 503 });
  }

  const { id: shopId } = await params;

  // Stop promo-code guessing and checkout-session spam from one source.
  const rl = await rateLimit(`checkout:${shopId}:${getClientIp(request)}`, 15, 60);
  if (!rl.ok) return tooMany(rl.retryAfter);

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: true, message: "Bad request" }, { status: 400 });
  }

  const nickname = typeof body?.nickname === "string" ? body.nickname.trim() : "";
  const codeInput = typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";
  const rawItems = Array.isArray(body?.items) ? body.items : [];

  if (!nickname || nickname.length > 32) {
    return Response.json({ error: true, message: "Enter your in-game username" }, { status: 400 });
  }

  // Normalise the cart: clamp quantities, drop junk, cap the number of lines.
  const wanted = new Map();
  for (const item of rawItems.slice(0, MAX_ITEMS)) {
    const pid = typeof item?.product_id === "string" ? item.product_id : null;
    if (!pid) continue;
    const qty = Math.min(MAX_QTY, Math.max(1, Math.round(Number(item?.quantity) || 1)));
    wanted.set(pid, (wanted.get(pid) || 0) + qty);
  }
  if (wanted.size === 0) {
    return Response.json({ error: true, message: "Your cart is empty" }, { status: 400 });
  }

  const shop = await prisma.shop.findUnique({
    where: { id: shopId },
    select: {
      id: true,
      currency: true,
      onboardingCompleted: true,
      owner: { select: { email: true, accountType: true } },
    },
  });
  if (!shop) return Response.json({ error: true, message: "Unknown shop" }, { status: 404 });
  if (!shop.onboardingCompleted) {
    return Response.json({ error: true, message: "This shop is not open yet" }, { status: 409 });
  }

  const seller = await findAccountByEmail(shop.owner?.email);
  if (!seller) {
    return Response.json({ error: true, message: "This shop cannot take payments yet" }, { status: 409 });
  }

  const products = await prisma.product.findMany({
    where: { id: { in: [...wanted.keys()] }, shopId },
    select: { id: true, name: true, price: true, action: true, category: { select: { internalIp: true } } },
  });
  if (products.length === 0) {
    return Response.json({ error: true, message: "None of those products exist" }, { status: 404 });
  }

  const currency = shop.currency;
  const zeroDecimal = ZERO_DECIMAL.has(currency);
  const unit = zeroDecimal ? 1 : 100;

  // Optional promo code, applied to every line.
  let discount = null;
  if (codeInput) {
    discount = await prisma.promoCode.findFirst({
      where: { shopId, code: codeInput },
      select: { id: true, discountPercent: true, usageLimit: true, usedCount: true, expiresAt: true },
    });
    if (!discount) return Response.json({ error: true, message: "That code is not valid" }, { status: 422 });
    if (discount.expiresAt && discount.expiresAt < new Date()) {
      return Response.json({ error: true, message: "That code has expired" }, { status: 422 });
    }
    if (discount.usageLimit != null && discount.usedCount >= discount.usageLimit) {
      return Response.json({ error: true, message: "That code has been used up" }, { status: 422 });
    }
  }

  const lineItems = [];
  const metaItems = [];
  const orderItems = [];
  const orderActions = [];
  let serverIp = null; // Backend server this cart runs on (its mode's internal address).
  for (const product of products) {
    const qty = wanted.get(product.id);
    let unitAmount = Math.round(Number(product.price) * unit);
    if (discount) unitAmount = Math.round(unitAmount * (1 - discount.discountPercent / 100));
    if (unitAmount < 0) unitAmount = 0;

    lineItems.push({
      quantity: qty,
      price_data: {
        currency: currency.toLowerCase(),
        unit_amount: unitAmount,
        product_data: { name: product.name },
      },
    });
    metaItems.push({ id: product.id, q: qty });
    orderItems.push({ productId: product.id, name: product.name, qty, price: unitAmount / unit });
    if (!serverIp && product.category?.internalIp) serverIp = product.category.internalIp;
    if (product.action) {
      for (let k = 0; k < qty; k++) orderActions.push({ type: "command", command: product.action });
    }
  }

  const totalAmount = lineItems.reduce((sum, li) => sum + li.price_data.unit_amount * li.quantity, 0);
  const base = getBaseUrl();

  // A 100%-off code (or free items) means nothing to charge - Stripe has a
  // minimum, so record the order directly instead of routing through Stripe.
  if (totalAmount <= 0) {
    const first = orderItems[0];
    const totalQty = orderItems.reduce((n, i) => n + i.qty, 0);
    const productName =
      orderItems.length === 1 && orderItems[0].qty === 1
        ? first.name
        : `${first?.name || "Order"}${totalQty > 1 ? ` + ${totalQty - 1} more` : ""}`;

    await prisma.order.create({
      data: {
        shopId,
        productId: orderItems.length === 1 ? first.productId : null,
        productName,
        actions: orderActions.length ? JSON.stringify(orderActions) : null,
        items: orderItems,
        serverIp,
        price: 0,
        currency,
        nickname,
      },
    });

    if (discount) {
      prisma.promoCode
        .update({ where: { id: discount.id }, data: { usedCount: { increment: 1 } } })
        .catch(() => {});
    }

    return Response.json({ error: false, url: `${base}/shop/${shopId}?paid=1` });
  }

  // Stripe's minimum per paid transaction.
  if (!zeroDecimal && totalAmount < 200) {
    return Response.json({ error: true, message: "Minimum order value is 2.00" }, { status: 422 });
  }

  const feePercent = feePercentForUser(shop.owner.accountType);

  try {
    const session = await getStripe().checkout.sessions.create(
      {
        mode: "payment",
        line_items: lineItems,
        payment_intent_data: {
          application_fee_amount: Math.round((totalAmount * feePercent) / 100),
        },
        metadata: {
          shop_id: shopId,
          nickname,
          items: JSON.stringify(metaItems),
          // Counted when the payment lands, not here - see below.
          ...(discount ? { code_id: discount.id } : {}),
        },
        success_url: `${base}/shop/${shopId}?paid=1`,
        cancel_url: `${base}/shop/${shopId}`,
      },
      { stripeAccount: seller }
    );

    // The code is deliberately NOT counted here. Creating a session is free and
    // unauthenticated, so incrementing at this point lets anyone burn through a
    // limited code's usages - or a shopper exhaust it by abandoning checkout -
    // without a single payment. The webhook increments it once the order is
    // real. (The zero-total path above is different: it records the order
    // immediately, so it counts the use immediately.)
    return Response.json({ error: false, url: session.url });
  } catch (error) {
    console.error("storefront checkout failed:", error);
    return Response.json({ error: true, message: "Could not start checkout" }, { status: 502 });
  }
}
