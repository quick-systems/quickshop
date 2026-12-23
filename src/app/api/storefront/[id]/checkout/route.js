import { prisma } from "@/lib/prisma";
import { getStripe, isStripeConfigured, getBaseUrl } from "@/lib/stripe";
import { feePercentForUser } from "@/lib/config";
import { signCheckoutMetadata } from "@/lib/checkout-proof";
import { PLAN_FIELDS } from "@/lib/plans";
import { findAccountForUser } from "@/lib/stripe-accounts";
import { unlinkIfGone } from "@/lib/stripe-gone";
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
import { normaliseLocale, stripeLocale } from "@/lib/locales";
import { storefrontMessage, storefrontText } from "@/lib/storefront-i18n";
import { cartMetadata, cartMetadataLine, newOrderId } from "@/lib/orders";
import { isPublished, itemName, minPerOrder, pickVariant, productVariants, unitPrice } from "@/lib/product-config";
import { buildOrder, loadOrderProducts, stockDemand, stockShortage, takeStock } from "@/lib/order-lines";
import { attachHoldSession, holdStock, newHoldId, releaseStockHold, stockHoldsReady, sweepStockHolds } from "@/lib/stock-holds";
import { applyPromo, buyerUses, promoRules } from "@/lib/promo-rules";
import { customDomainHome } from "@/lib/custom-domain-server";
import { buyerInvoiceParams, buyerInvoicesFor } from "@/lib/billing-documents";
import { checkoutPaymentMethodParams } from "@/lib/payment-methods";

export const dynamic = "force-dynamic";

const MAX_ITEMS = 20;
const MAX_QTY = 64;
const SESSION_TTL_SECONDS = PROMO_HOLD_SECONDS;
const VARIANT_ID = /^v_[a-z0-9]{4,16}$/;

// Thrown inside the free order's transaction when stock ran out since the cart was checked, to roll it back.
class SoldOut extends Error {}
class BuyerLimit extends Error {}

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

  // One line per product and option: the same product in two options is two lines, the same option twice is one.
  const wanted = new Map();
  for (const item of rawItems.slice(0, MAX_ITEMS)) {
    const pid = typeof item?.product_id === "string" ? item.product_id : null;
    if (!pid) continue;
    const vid = typeof item?.variant_id === "string" && item.variant_id ? item.variant_id : null;
    const qty = Math.min(MAX_QTY, Math.max(1, Math.round(Number(item?.quantity) || 1)));
    const key = `${pid}|${vid ?? ""}`;
    const line = wanted.get(key) ?? { key, productId: pid, variantId: vid, quantity: 0 };
    line.quantity += qty;
    wanted.set(key, line);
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

  const now = new Date();
  const productIds = [...new Set([...wanted.values()].map((line) => line.productId))];
  const byId = await loadOrderProducts(prisma, shopId, productIds);
  const found = productIds.map((id) => byId.get(id)).filter(Boolean);
  // A product outside its publish window is as unavailable as a hidden one.
  const products = found.filter((product) => isPublished(product, now));
  const unavailable = productIds.filter((id) => !products.some((product) => product.id === id));
  if (products.length === 0) {
    return Response.json({ error: true, unavailable, message: say("None of those products exist") }, { status: 404 });
  }
  if (unavailable.length) {
    const names = found.filter((product) => !isPublished(product, now)).map((product) => product.name);
    const message = storefrontText(locale, "unavailableRemoved", { products: names.join(", ") || storefrontText(locale, "yourItem") });
    return Response.json({ error: true, unavailable, message }, { status: 409 });
  }

  // A product with options needs one of them; a product without takes none. An option the seller removed
  // since the page loaded is stale, so the buyer reloads instead of paying for something else.
  const lines = [];
  for (const line of wanted.values()) {
    const product = byId.get(line.productId);
    const variant = pickVariant(product, line.variantId);
    if (variant === undefined) {
      if (line.variantId == null && productVariants(product).length) {
        return Response.json(
          { error: true, product_id: product.id, message: say("Choose an option for {product}", { product: product.name }) },
          { status: 400 }
        );
      }
      const known = typeof line.variantId === "string" && VARIANT_ID.test(line.variantId);
      return Response.json(
        { error: true, stale: known, product_id: product.id, message: say("{product} is no longer sold in that option. Reload the page to see the current options.", { product: product.name }) },
        { status: known ? 409 : 400 }
      );
    }
    lines.push({ ...line, product, variant });
  }

  // Limits per order count every option of a product together.
  const perProduct = new Map();
  for (const line of lines) perProduct.set(line.productId, (perProduct.get(line.productId) ?? 0) + line.quantity);
  for (const product of products) {
    const quantity = perProduct.get(product.id) ?? 0;
    if (product.maxPerOrder && quantity > product.maxPerOrder) {
      return Response.json(
        { error: true, product_id: product.id, max: product.maxPerOrder, message: say("You can buy at most {count} of {product} in one order", { count: product.maxPerOrder, product: product.name }) },
        { status: 400 }
      );
    }
    const min = minPerOrder(product);
    if (quantity < min) {
      return Response.json(
        { error: true, product_id: product.id, min, message: say("{product} is sold in orders of at least {count}", { count: min, product: product.name }) },
        { status: 400 }
      );
    }
  }

  // Stock covers bundle parts too. This only stops a cart that cannot be filled; the units are taken below, when
  // the checkout opens (held until it is paid or expires), or by the webhook for a store without holds yet.
  const demand = stockDemand(lines, byId);
  const shortage = stockShortage(demand, byId);
  if (shortage) {
    const { product, left } = shortage;
    return Response.json(
      {
        error: true,
        product_id: product.id,
        left,
        message: left === 0 ? say("{product} is sold out", { product: product.name }) : say("Only {count} of {product} left", { count: left, product: product.name }),
      },
      { status: 409 }
    );
  }

  // A cart may hold products of several server modes: the order is split into one part per server, and each
  // server's plugin delivers only its own part.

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
      select: { id: true, discountPercent: true, usageLimit: true, usedCount: true, expiresAt: true, rules: true },
    });
    if (!discount) return Response.json({ error: true, message: say("That code is not valid") }, { status: 422 });
    if (discount.expiresAt && discount.expiresAt < now) {
      return Response.json({ error: true, message: say("That code has expired") }, { status: 422 });
    }
  }

  // Every price comes from the database: the option's price (or the product's), then a running sale.
  const priced = lines.map((line) => {
    const price = unitPrice(line.product, line.variant, now);
    return {
      ...line,
      name: itemName(line.product, line.variant),
      unitMinor: Math.max(0, Math.round(price.price * unit)),
      onSale: Boolean(price.sale),
    };
  });
  const listTotal = priced.reduce((sum, line) => sum + line.unitMinor * line.quantity, 0);

  let charged = priced.map((line) => ({ key: line.key, unitMinor: line.unitMinor, quantity: line.quantity }));
  const perBuyerLimit = discount ? promoRules(discount)?.perBuyerLimit ?? null : null;
  let uses;
  if (discount) {
    uses = perBuyerLimit != null ? await buyerUses(prisma, discount.id, nickname) : undefined;
    const applied = applyPromo(
      discount,
      priced.map((line) => ({ key: line.key, productId: line.productId, categoryId: line.product.categoryId ?? null, unitMinor: line.unitMinor, quantity: line.quantity, onSale: line.onSale })),
      { now, buyerUses: uses, currency, checkUsage: false }
    );
    if (!applied.ok) return Response.json({ error: true, message: say(applied.message, applied.vars) }, { status: 422 });
    charged = applied.lines;
  }

  const byKey = new Map(priced.map((line) => [line.key, line]));
  const lineItems = [];
  const paidByKey = new Map();
  for (const line of charged) {
    const source = byKey.get(line.key);
    if (!source || line.quantity <= 0) continue;
    const unitAmount = Math.max(0, Math.round(line.unitMinor));
    paidByKey.set(line.key, (paidByKey.get(line.key) ?? 0) + unitAmount * line.quantity);
    lineItems.push({
      quantity: line.quantity,
      price_data: {
        currency: currency.toLowerCase(),
        unit_amount: unitAmount,
        product_data: { name: source.name },
      },
    });
  }
  const cart = priced.map((line) => ({
    productId: line.productId,
    variantId: line.variant?.id ?? null,
    quantity: line.quantity,
    paidMinor: paidByKey.get(line.key) ?? 0,
  }));
  const metaItems = cart.map(cartMetadataLine);

  const totalAmount = lineItems.reduce((sum, li) => sum + li.price_data.unit_amount * li.quantity, 0);
  // A discount can bring one line to nothing next to paid lines. Stripe's page only lists what it charges, so free
  // lines stay out of it; delivery reads the signed cart metadata, which still holds every line.
  const stripeLineItems = lineItems.filter((li) => li.price_data.unit_amount > 0);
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
  // A per-player limit counts paid orders, which only exist once Stripe confirms. Until then each open checkout
  // holds one of the player's remaining uses for as long as a checkout can stay open, so opening several at once
  // cannot pass the limit. The hold is a fixed window, so at a window's edge a player can at most reach twice the
  // remaining uses; it fails closed when the limiter is down.
  const holdBuyerUse = async () => {
    if (perBuyerLimit == null) return { ok: true };
    const remaining = Math.max(1, perBuyerLimit - (uses ?? 0));
    const key = `promo-buyer:${discount.id}:${String(nickname).trim().toLowerCase()}`;
    return rateLimit(key, remaining, PROMO_HOLD_SECONDS, { failClosed: true });
  };
  const reserveCode = async () => {
    if (!discount) return { ok: true };
    const buyerHold = await holdBuyerUse();
    if (!buyerHold.ok) return { ok: false, retryAfter: buyerHold.retryAfter ?? PROMO_HOLD_SECONDS };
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
    const reserved = await reserveCode();
    if (!reserved.ok) return refused(reserved);

    const orderId = newOrderId();
    const built = buildOrder(cart, byId, { shop: shop.name, currency, orderId, unit });
    try {
      await prisma.$transaction(async (tx) => {
        // A free order is written here and now, so the per-player count is taken again under a lock that two
        // requests for the same player and code share, and the order lands before the lock is released.
        if (perBuyerLimit != null) {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quickshop:promo-buyer:${discount.id}:${String(nickname).trim().toLowerCase()}`}))`;
          if ((await buyerUses(tx, discount.id, nickname)) >= perBuyerLimit) throw new BuyerLimit();
        }
        // Nothing is charged yet, so a product that sold out since the check refuses the order instead.
        const short = await takeStock(tx, built.demand, byId, { strict: true });
        if (short.length) throw new SoldOut(short[0]);
        await tx.order.create({
          data: {
            id: orderId,
            shopId,
            productId: built.items.length === 1 ? built.items[0].productId : null,
            productName: built.productName,
            actions: built.actions.length ? JSON.stringify(built.actions) : null,
            items: built.items,
            serverIp: built.serverIp,
            price: 0,
            currency,
            nickname,
            ...(discount ? { promoCodeId: discount.id, discountAmount: listTotal / unit } : {}),
          },
        });
      });
    } catch (error) {
      await releaseCode();
      if (error instanceof BuyerLimit) {
        return Response.json({ error: true, message: say("You have already used this code") }, { status: 422 });
      }
      if (error instanceof SoldOut) {
        const product = byId.get(error.message);
        return Response.json({ error: true, product_id: product?.id, left: 0, message: say("{product} is sold out", { product: product?.name ?? "" }) }, { status: 409 });
      }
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

  // Take the units now, so two buyers cannot pay for the last one at once. Holds that outlived their checkout are
  // given back first when a product looks sold out.
  let holdId = null;
  if (await stockHoldsReady()) {
    holdId = newHoldId();
    let hold = await holdStock(holdId, shopId, demand, byId);
    if (hold.short) {
      const freed = await sweepStockHolds(shopId, async (sessionId) => {
        const stale = await getStripe().checkout.sessions.retrieve(sessionId, {}, { stripeAccount: seller });
        return stale?.status;
      }).catch((e) => {
        console.error("stock hold sweep failed:", e);
        return 0;
      });
      if (freed) hold = await holdStock(holdId, shopId, demand, byId);
    }
    if (hold.short) {
      await releaseCode();
      const product = byId.get(hold.short);
      return Response.json({ error: true, product_id: product?.id, left: 0, message: say("{product} is sold out", { product: product?.name ?? "" }) }, { status: 409 });
    }
    if (!hold.held.length) holdId = null;
  }
  const releaseHold = () => (holdId ? releaseStockHold(holdId, shopId).catch((e) => console.error("stock hold release failed:", e)) : Promise.resolve());

  let session;
  try {
    session = await getStripe().checkout.sessions.create(
      {
        mode: "payment",
        locale: stripeLocale(locale),
        expires_at: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
        line_items: stripeLineItems,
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
          ...(discount ? { code_id: discount.id, code_reserved: "1", list_amount: String(listTotal) } : {}),
          ...(holdId ? { stock_hold: holdId } : {}),
        }),
        success_url: `${storefront}?paid=1`,
        cancel_url: storefront,
      },
      { stripeAccount: seller }
    );
  } catch (error) {
    console.error("storefront checkout failed:", error);
    await releaseCode();
    await releaseHold();
    // After conversion to the payout currency the total can still be below Stripe's minimum.
    if (error?.code === "amount_too_small" || error?.raw?.code === "amount_too_small") {
      return Response.json({ error: true, message: say("This order is below the smallest payment this shop can accept. Add more items.") }, { status: 422 });
    }
    // The seller deleted or disconnected their Stripe account: unlinked, so the shop reads as not taking payments
    // until they connect Stripe again.
    if (await unlinkIfGone(error, getStripe(), shop.ownerId, seller).catch(() => false)) {
      return Response.json({ error: true, message: say("This shop cannot take payments yet") }, { status: 409 });
    }
    return Response.json({ error: true, message: say("Could not start checkout") }, { status: 502 });
  }

  if (holdId) await attachHoldSession(holdId, session.id);
  if (discount) {
    await holdPromoReservation(session.id, discount.id).catch((e) =>
      console.error("promo code reservation record failed:", e)
    );
  }

  return Response.json({ error: false, url: session.url });
}
