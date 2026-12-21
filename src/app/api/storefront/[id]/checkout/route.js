import { prisma } from "@/lib/prisma";
import { getStripe, isStripeConfigured, getBaseUrl } from "@/lib/stripe";
import { feePercentForUser } from "@/lib/config";
import { signCheckoutMetadata } from "@/lib/checkout-proof";
import { PLAN_FIELDS } from "@/lib/plans";
import { findAccountForUser } from "@/lib/stripe-accounts";
import { ZERO_DECIMAL, formatMoney, minimumOrder } from "@/lib/currencies";
import { rateLimit, tooMany, getClientKey } from "@/lib/ratelimit";
import { NICKNAME_MESSAGE, parseNickname } from "@/lib/nickname";
import {
  DELAYED_PAYMENT_METHODS,
  PROMO_HOLD_SECONDS,
  holdPromoReservation,
  holdsPerBuyer,
  releasePromoUse,
  reservePromoUse,
  sweepPromoReservations,
} from "@/lib/promo-codes";
import { MIXED_SERVERS_MESSAGE, cartServerIp } from "@/lib/order-routing";
import { normaliseLocale, stripeLocale } from "@/lib/locales";
import { storefrontMessage, storefrontText } from "@/lib/storefront-i18n";
import { orderActions } from "@/lib/product-commands";
import { cartMetadata, newOrderId } from "@/lib/orders";
import { customDomainHome } from "@/lib/custom-domain-server";
import { buyerInvoiceParams, buyerInvoicesFor } from "@/lib/billing-documents";
import { checkoutPaymentMethodParams } from "@/lib/payment-methods";

export const dynamic = "force-dynamic";

const MAX_ITEMS = 20;
const MAX_QTY = 64;
const SESSION_TTL_SECONDS = PROMO_HOLD_SECONDS;

export async function POST(request, { params }) {
  const { id: shopId } = await params;

  const clientKey = getClientKey(request);
  // Per visitor first: the shop id comes from the URL, so per-shop keys alone could be multiplied at will.
  const visitor = await rateLimit(`storefront:${clientKey}`, 60, 60);
  if (!visitor.ok) return tooMany(visitor.retryAfter);
  const rl = await rateLimit(`checkout:${shopId}:${clientKey}`, 15, 60);
  if (!rl.ok) return tooMany(rl.retryAfter);

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: true, message: "Bad request" }, { status: 400 });
  }
  let locale = normaliseLocale(body?.locale);
  const say = (message, vars) => storefrontMessage(locale, message, vars);
  if (!isStripeConfigured()) {
    return Response.json({ error: true, message: say("Payments are not available right now") }, { status: 503 });
  }

  const codeInput = typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";
  const rawItems = Array.isArray(body?.items) ? body.items : [];

  const wanted = new Map();
  for (const item of rawItems.slice(0, MAX_ITEMS)) {
    const pid = typeof item?.product_id === "string" ? item.product_id : null;
    if (!pid) continue;
    const qty = Math.min(MAX_QTY, Math.max(1, Math.round(Number(item?.quantity) || 1)));
    wanted.set(pid, (wanted.get(pid) || 0) + qty);
  }
  if (wanted.size === 0) {
    return Response.json({ error: true, message: say("Your cart is empty") }, { status: 400 });
  }

  const shop = await prisma.shop.findUnique({
    where: { id: shopId },
    select: {
      id: true,
      name: true,
      currency: true,
      locale: true,
      game: true,
      onboardingCompleted: true,
      ownerId: true,
      customDomain: true,
      customDomainVerifiedAt: true,
      owner: { select: { ...PLAN_FIELDS, feePercentOverride: true, deletedAt: true, deletionRequestedAt: true } },
    },
  });
  if (!shop) return Response.json({ error: true, message: say("Unknown shop") }, { status: 404 });
  locale = normaliseLocale(shop.locale);
  if (!shop.owner || shop.owner.deletedAt || shop.owner.deletionRequestedAt) {
    return Response.json({ error: true, message: say("This shop cannot take payments") }, { status: 409 });
  }
  if (!shop.onboardingCompleted) {
    return Response.json({ error: true, message: say("This shop is not open yet") }, { status: 409 });
  }

  const nickname = parseNickname(body?.nickname, shop.game);
  if (!nickname) {
    return Response.json({ error: true, message: say(NICKNAME_MESSAGE) }, { status: 400 });
  }

  const seller = await findAccountForUser(shop.ownerId, { scope: "public" });
  if (!seller) {
    return Response.json({ error: true, message: say("This shop cannot take payments yet") }, { status: 409 });
  }

  const found = await prisma.product.findMany({
    where: { id: { in: [...wanted.keys()] }, shopId },
    select: { id: true, name: true, price: true, action: true, hidden: true, maxPerOrder: true, category: { select: { internalIp: true } } },
  });
  const products = found.filter((product) => !product.hidden);
  const unavailable = [...wanted.keys()].filter((id) => !products.some((product) => product.id === id));
  if (products.length === 0) {
    return Response.json({ error: true, unavailable, message: say("None of those products exist") }, { status: 404 });
  }
  if (unavailable.length) {
    const names = found.filter((product) => product.hidden).map((product) => product.name);
    const message = storefrontText(locale, "unavailableRemoved", { products: names.join(", ") || storefrontText(locale, "yourItem") });
    return Response.json({ error: true, unavailable, message }, { status: 409 });
  }
  const route = cartServerIp(products);
  if (route.mixed) {
    return Response.json({ error: true, message: say(MIXED_SERVERS_MESSAGE) }, { status: 400 });
  }
  const serverIp = route.serverIp;

  const currency = shop.currency;
  // A shop sells in one currency and the total is priced here, from the database. The page sends the
  // currency it showed: if the seller switched currencies since it loaded, the buyer reloads to see the
  // new prices instead of paying an amount in a currency they were never shown. Nothing is converted.
  const shown = typeof body?.currency === "string" ? body.currency.trim().toUpperCase() : "";
  if (shown && shown !== currency) {
    return Response.json({ error: true, stale: true, message: say("The prices on this page are out of date. Reload the page to see the current prices.") }, { status: 409 });
  }
  const zeroDecimal = ZERO_DECIMAL.has(currency);
  const unit = zeroDecimal ? 1 : 100;

  let discount = null;
  if (codeInput) {
    discount = await prisma.promoCode.findFirst({
      where: { shopId, code: codeInput },
      select: { id: true, discountPercent: true, usageLimit: true, usedCount: true, expiresAt: true },
    });
    if (!discount) return Response.json({ error: true, message: say("That code is not valid") }, { status: 422 });
    if (discount.expiresAt && discount.expiresAt < new Date()) {
      return Response.json({ error: true, message: say("That code has expired") }, { status: 422 });
    }
  }

  const lineItems = [];
  const metaItems = [];
  const orderItems = [];
  const orderLines = [];
  for (const product of products) {
    const qty = product.maxPerOrder ? Math.min(product.maxPerOrder, wanted.get(product.id)) : wanted.get(product.id);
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
    orderLines.push({ product, qty });
  }

  const totalAmount = lineItems.reduce((sum, li) => sum + li.price_data.unit_amount * li.quantity, 0);
  const storefront = customDomainHome(request.headers, shop) ?? `${getBaseUrl()}/shop/${shopId}`;

  const releaseCode = () => {
    if (!discount) return Promise.resolve();
    return releasePromoUse(discount.id).catch((e) => console.error("promo code release failed:", e));
  };
  const takeUse = async () => {
    if (await reservePromoUse(discount.id)) return true;
    if (discount.usageLimit == null) return false;
    const released = await sweepPromoReservations(discount.id, async (sessionId) => {
      const stale = await getStripe().checkout.sessions.retrieve(sessionId, {}, { stripeAccount: seller });
      return stale?.status;
    }).catch((e) => {
      console.error("promo code sweep failed:", e);
      return 0;
    });
    return released > 0 && reservePromoUse(discount.id);
  };
  const reserveCode = async () => {
    if (!discount) return { ok: true };
    if (!(await takeUse())) return { ok: false };
    if (discount.usageLimit == null) return { ok: true };
    const hold = await rateLimit(`promo-hold:${discount.id}:${clientKey}`, holdsPerBuyer(discount.usageLimit), PROMO_HOLD_SECONDS, {
      failClosed: true,
    });
    if (hold.ok) return { ok: true };
    await releaseCode();
    return { ok: false, retryAfter: hold.retryAfter };
  };
  const refused = (reserved) => {
    if (!reserved.retryAfter) {
      return Response.json({ error: true, message: say("That code has been used up") }, { status: 422 });
    }
    return Response.json(
      { error: true, message: say("You already have a checkout open with this code. Finish it or try again later.") },
      { status: 429, headers: { "Retry-After": String(reserved.retryAfter) } }
    );
  };

  if (totalAmount <= 0) {
    const first = orderItems[0];
    const totalQty = orderItems.reduce((n, i) => n + i.qty, 0);
    const productName =
      orderItems.length === 1 && orderItems[0].qty === 1
        ? first.name
        : `${first?.name || "Order"}${totalQty > 1 ? ` + ${totalQty - 1} more` : ""}`;

    const reserved = await reserveCode();
    if (!reserved.ok) return refused(reserved);

    const orderId = newOrderId();
    const actions = orderActions(orderLines, { shop: shop.name, currency, orderId });
    try {
      await prisma.order.create({
        data: {
          id: orderId,
          shopId,
          productId: orderItems.length === 1 ? first.productId : null,
          productName,
          actions: actions.length ? JSON.stringify(actions) : null,
          items: orderItems,
          serverIp,
          price: 0,
          currency,
          nickname,
        },
      });
    } catch (error) {
      await releaseCode();
      throw error;
    }

    return Response.json({ error: false, url: `${storefront}?paid=1` });
  }

  const minimum = minimumOrder(currency);
  if (totalAmount < Math.round(minimum * unit)) {
    return Response.json(
      { error: true, message: say("Minimum order value is {amount}", { amount: formatMoney(minimum, currency) }) },
      { status: 422 }
    );
  }

  const feePercent = feePercentForUser(shop.owner);
  const applicationFee = Math.round((totalAmount * feePercent) / 100);
  const invoices = await buyerInvoicesFor(getStripe(), seller);

  const reserved = await reserveCode();
  if (!reserved.ok) return refused(reserved);

  let session;
  try {
    session = await getStripe().checkout.sessions.create(
      {
        mode: "payment",
        locale: stripeLocale(locale),
        expires_at: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
        line_items: lineItems,
        ...checkoutPaymentMethodParams(),
        ...(discount?.usageLimit != null ? { excluded_payment_method_types: DELAYED_PAYMENT_METHODS } : {}),
        payment_intent_data: {
          application_fee_amount: applicationFee,
        },
        ...buyerInvoiceParams(invoices, { shop_id: shopId }),
        // Signed, so the webhook records an order only for checkouts quickshop opened, at this fee.
        metadata: signCheckoutMetadata({
          shop_id: shopId,
          nickname,
          ...cartMetadata(metaItems),
          fee_amount: String(applicationFee),
          ...(discount ? { code_id: discount.id, code_reserved: "1" } : {}),
        }),
        success_url: `${storefront}?paid=1`,
        cancel_url: storefront,
      },
      { stripeAccount: seller }
    );
  } catch (error) {
    console.error("storefront checkout failed:", error);
    await releaseCode();
    // After conversion to the payout currency the total can still be below Stripe's minimum.
    if (error?.code === "amount_too_small" || error?.raw?.code === "amount_too_small") {
      return Response.json({ error: true, message: say("This order is below the smallest payment this shop can accept. Add more items.") }, { status: 422 });
    }
    return Response.json({ error: true, message: say("Could not start checkout") }, { status: 502 });
  }

  if (discount) {
    await holdPromoReservation(session.id, discount.id).catch((e) =>
      console.error("promo code reservation record failed:", e)
    );
  }

  return Response.json({ error: false, url: session.url });
}
