import { prisma } from "@/lib/prisma";
import { constructWebhookEvent, getBaseUrl, getStripe, isStripeConfigured, isWebhookConfigured } from "@/lib/stripe";
import { sendMail, isMailConfigured } from "@/lib/mail";
import { formatMoney } from "@/lib/currencies";
import { renderOrderAlert, renderReceipt } from "@/lib/email-templates";
import { consumePromoReservation, releasePromoReservation } from "@/lib/promo-codes";
import { PRO_CHECKOUT_APP } from "@/lib/pro-plan";
import { ACTIVE_SUBSCRIPTION, legacyPriceIds, subscriptionApp } from "@/lib/plan-billing";
import { ensureIssuerFooter, issuerFooter } from "@/lib/issuer";
import { creditRefunds, invoiceApp, paymentDocuments } from "@/lib/billing-documents";
import { mailBuyerRefund } from "@/lib/buyer-mail";
import { buildOrder, loadOrderProducts, takeStock } from "@/lib/order-lines";
import { consumeStockHold, releaseStockHold } from "@/lib/stock-holds";
import { cartLines, newOrderId } from "@/lib/orders";
import { pickVariant } from "@/lib/product-config";
import { CHECKOUT_SIGNATURE, checkoutMayBeQuickshop, verifyCheckoutPayment } from "@/lib/checkout-proof";
import { PLAN_FIELDS, feePercentForUser, pricePlan } from "@/lib/plans";
import { forgetDeauthorizedAccount } from "@/lib/stripe-gone";

const REVERSAL_RETRY_MS = 3 * 24 * 60 * 60 * 1000;
const CLOSED_DISPUTE = new Set(["won", "lost", "warning_closed"]);
const ORDER_STATE = {
  id: true,
  delivered: true,
  refundedAt: true,
  disputeId: true,
  disputedAt: true,
  disputeClosedAt: true,
};

const ORDER_NOTICE = {
  shopId: true,
  productName: true,
  nickname: true,
  price: true,
  currency: true,
  customerEmail: true,
};

const idOf = (value) => (typeof value === "string" ? value : value?.id ?? null);
const shortText = (value) => (typeof value === "string" && value ? value.slice(0, 64) : null);
const disputeOutcome = (status) => (status === "won" ? "won" : status === "lost" ? "lost" : "other");
const disputeTime = (dispute) => (Number.isFinite(dispute?.created) ? new Date(dispute.created * 1000) : new Date());

// The platform fee checkout charged, in minor units. Sessions from before fee_amount was written record none.
export async function POST(request) {
  if (!isStripeConfigured()) return new Response("Payments are not configured", { status: 503 });
  if (!isWebhookConfigured()) return new Response("Webhook secret missing", { status: 503 });

  const signature = request.headers.get("stripe-signature");
  const payload = await request.text();

  let event;
  try {
    event = constructWebhookEvent(payload, signature);
  } catch (error) {
    console.error("webhook signature check failed:", error.message);
    return new Response("Invalid signature", { status: 400 });
  }

  try {
    if (
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded"
    ) {
      const session = event.data.object;
      if (session?.payment_status === "paid" || session?.payment_status === "no_payment_required") {
        if (session.mode === "subscription" && !event.account) await handleSubscriptionStart(event);
        else if (session.mode === "payment" && session.payment_status === "paid") {
          // Store checkouts are only ever created on the seller's connected account. A payment on the platform
          // account (quickpay shares it) is never a store order, whatever its metadata says, so it is only logged.
          if (event.account) await recordOrder(event);
          else if (session.metadata?.shop_id) console.warn(`${event.type} ${event.id} on the platform account names a shop; ignored`);
        }
      }
    } else if (
      event.account && (
        event.type === "checkout.session.expired" ||
        event.type === "checkout.session.async_payment_failed"
      )
    ) {
      await releaseCheckoutCode(event);
    } else if (
      !event.account && (
        event.type === "customer.subscription.updated" ||
        event.type === "customer.subscription.deleted"
      )
    ) {
      await handleSubscriptionChange(event);
    } else if (event.account && event.type === "charge.refunded") {
      await handleRefund(event);
    } else if (!event.account && event.type === "charge.refunded") {
      await creditProRefund(idOf(event.data.object?.payment_intent));
    } else if (
      event.account && (
        event.type === "charge.dispute.created" ||
        event.type === "charge.dispute.updated"
      )
    ) {
      await handleDisputeOpen(event);
    } else if (event.account && event.type === "charge.dispute.closed") {
      await handleDisputeClosed(event);
    } else if (event.account && event.type === "account.application.deauthorized") {
      // The seller's Stripe account was deleted or disconnected: the dashboard asks them to connect Stripe again.
      await forgetDeauthorizedAccount(event.account);
    }
  } catch (error) {
    console.error(`handling ${event.type} failed:`, error);
    return new Response("Handler failed", { status: 500 });
  }

  return Response.json({ received: true });
}

// A checkout event Stripe retried can arrive after the seller refunded the payment or the buyer disputed it,
// while the refund and dispute events about the not yet recorded order were turned away. The order starts
// with what the charge already shows, so the plugin never delivers a refunded or disputed payment.
async function chargeHolds(charge, account) {
  const holds = {};
  if (!charge || typeof charge !== "object") return holds;
  if (charge.refunded === true) holds.refundedAt = new Date();
  if (charge.disputed === true && typeof charge.id === "string") {
    const { data } = await getStripe().disputes.list({ charge: charge.id, limit: 1 }, { stripeAccount: account });
    const dispute = data?.[0];
    if (dispute?.id) {
      Object.assign(holds, { disputeId: dispute.id, disputeStatus: shortText(dispute.status), disputedAt: disputeTime(dispute) });
      if (CLOSED_DISPUTE.has(dispute.status)) {
        const outcome = disputeOutcome(dispute.status);
        Object.assign(holds, { disputeClosedAt: new Date(), disputeOutcome: outcome });
        if (outcome === "lost") holds.refundedAt ??= new Date();
      }
    }
  }
  return holds;
}

async function recordOrder(event) {
  const s = event.data.object;
  const meta = s.metadata ?? {};
  if (!meta.shop_id) return;
  // A seller can open a checkout on their own Stripe account with copied metadata; only quickshop's count.
  if (!checkoutMayBeQuickshop(s)) {
    // A signature no key accepts is a paid checkout lost to a key change (see CHECKOUT_SIGNING_SECRET_PREVIOUS)
    // or edited metadata: either way someone has to look, so it is logged as an error.
    const log = meta[CHECKOUT_SIGNATURE] ? console.error : console.warn;
    log(`${event.type} ${event.id}: checkout ${s.id} on ${event.account || "the platform"} was not opened by quickshop; no order recorded`);
    return;
  }

  const shop = await prisma.shop.findUnique({
    where: { id: meta.shop_id },
    select: { name: true, owner: { select: { email: true, deletedAt: true, stripeAccountId: true, feePercentOverride: true, ...PLAN_FIELDS } } },
  });
  if (!shop) {
    await shopGoneNotice(event, s, typeof s.payment_intent === "string" ? s.payment_intent : null);
    return;
  }
  if (!event.account || shop.owner?.stripeAccountId !== event.account) {
    await accountChangedNotice(event, s, shop);
    return;
  }

  // The payment intent is what makes a resent event a no-op (orders.paymentIntentId is unique), so a paid
  // session without one is never turned into an order.
  const paymentIntentId = typeof s.payment_intent === "string" ? s.payment_intent : null;
  if (!paymentIntentId) {
    console.error(`${event.type} ${event.id} for checkout ${s.id} has no payment intent; no order recorded`);
    return;
  }

  const existing = await prisma.order.findUnique({
    where: { paymentIntentId },
    select: { id: true },
  });
  if (existing) return;

  // Stripe has to show the platform fee quickshop set for this checkout, collected by this platform.
  const proof = await verifyCheckoutPayment(getStripe(), {
    session: s,
    account: event.account,
    paymentIntentId,
    feePercent: feePercentForUser(shop.owner),
  });
  if (!proof.ok) {
    console.warn(`${event.type} ${event.id}: checkout ${s.id} on ${event.account} is not a quickshop order (${proof.reason}); no order recorded`);
    return;
  }

  const holds = await chargeHolds(proof.intent?.latest_charge, event.account);
  if (holds.refundedAt || (holds.disputeId && !holds.disputeClosedAt)) {
    console.error(`checkout ${s.id} on ${event.account} was refunded or disputed before its order was recorded; the order is not delivered`);
  }

  const cart = cartLines(meta);
  // Products are read now, not at checkout: a product deleted since is left out of the order, and an option's
  // commands are the ones the seller has set when the order is recorded.
  const byId = await loadOrderProducts(prisma, meta.shop_id, cart.map((line) => line.productId));

  const currency = (s.currency ?? "pln").toUpperCase();
  const zeroDecimal = currency === "JPY";
  const unit = zeroDecimal ? 1 : 100;
  const price = (s.amount_total ?? 0) / unit;
  const orderId = newOrderId();
  for (const line of cart) {
    const product = byId.get(line.productId);
    if (product && line.variantId && !pickVariant(product, line.variantId)) {
      console.error(`order ${orderId}: option ${line.variantId} of ${product.id} is gone; the product's own commands run`);
    }
  }
  const built = buildOrder(cart, byId, { shop: shop.name, currency, orderId, unit });
  const serverIp = built.serverIp;
  const actions = built.actions;
  const orderItems = built.items;
  const single = cart.length === 1 && cart[0].quantity === 1;
  const productName = single ? orderItems[0]?.name || "Product" : built.productName;

  const legacyCode = meta.code_id && meta.code_reserved !== "1" ? meta.code_id : null;
  const reservedCode = meta.code_id && meta.code_reserved === "1" ? meta.code_id : null;
  // Only a reserved code is one checkout checked against this shop; legacy sessions keep no code on the order.
  const promoCodeId = typeof reservedCode === "string" && reservedCode.length <= 64 ? reservedCode : null;
  // What the code took off: the cart at list prices (signed at checkout) minus what Stripe charged.
  const listAmount = Number(meta.list_amount);
  const discountAmount = promoCodeId && Number.isInteger(listAmount) && listAmount >= (s.amount_total ?? 0)
    ? (listAmount - (s.amount_total ?? 0)) / unit
    : null;
  let order;
  try {
    order = await prisma.$transaction(async (tx) => {
      const created = await tx.order.create({
        data: {
          id: orderId,
          shopId: meta.shop_id,
          productId: single ? cart[0].productId : null,
          productName,
          actions: actions.length ? JSON.stringify(actions) : null,
          items: orderItems.length ? orderItems : null,
          serverIp,
          price,
          currency,
          nickname: meta.nickname || null,
          customerEmail: s.customer_details?.email ?? null,
          paymentIntentId,
          applicationFeeAmount: proof.fee,
          ...(promoCodeId ? { promoCodeId, discountAmount } : {}),
          ...holds,
        },
      });
      // Checkout took the units already when it held them; the order keeps them. A checkout without a hold (opened
      // before holds, or whose hold a sweep gave back) takes them now. A paid order is always recorded: a product
      // that sold out meanwhile is set to 0, never oversold twice.
      const held = typeof meta.stock_hold === "string" && meta.stock_hold.length <= 64 && (await consumeStockHold(meta.stock_hold, meta.shop_id, tx));
      if (!held) {
        const short = await takeStock(tx, built.demand, byId);
        if (short.length) console.error(`order ${orderId} took more than the stock left of ${short.join(", ")}; stock set to 0`);
      }
      if (reservedCode) await consumePromoReservation(s.id, tx);
      if (legacyCode) {
        const counted = await tx.promoCode.updateMany({
          where: { id: legacyCode, shopId: meta.shop_id },
          data: { usedCount: { increment: 1 } },
        });
        if (!counted.count) {
          console.error(`order ${created.id} names promo code ${legacyCode}, which is not a code of shop ${meta.shop_id}; not counted`);
        }
      }
      return created;
    });
  } catch (error) {
    // The same event delivered twice at once: the other delivery recorded the order and sends the receipt.
    if (error?.code === "P2002" && (await prisma.order.findUnique({ where: { paymentIntentId }, select: { id: true } }))) return;
    throw error;
  }

  const buyerEmail = s.customer_details?.email ?? null;
  if (buyerEmail && isMailConfigured()) {
    const documents = event.account
      ? await paymentDocuments(getStripe(), { paymentIntentId, invoiceId: idOf(s.invoice), stripeAccount: event.account, intent: proof.intent })
      : null;
    try {
      await sendMail({
        to: buyerEmail,
        subject: `Your receipt from ${shop?.name || "the shop"}`,
        html: renderReceipt({
          shopName: shop?.name || "Shop",
          orderId: order.id,
          nickname: meta.nickname || "",
          items: orderItems,
          total: formatMoney(price, currency),
          currency,
          documents,
        }),
      });
    } catch (e) {
      console.error("receipt email failed:", e);
    }
  }
}

async function releaseCheckoutCode(event) {
  const s = event.data.object;
  const meta = s?.metadata ?? {};
  if (s?.mode !== "payment" || s.payment_status === "paid") return;
  const code = Boolean(meta.code_id) && meta.code_reserved === "1";
  const hold = typeof meta.stock_hold === "string" && meta.stock_hold.length <= 64 ? meta.stock_hold : null;
  if (typeof s.id !== "string" || !meta.shop_id || (!code && !hold)) return;

  const shop = await prisma.shop.findUnique({
    where: { id: meta.shop_id },
    select: { owner: { select: { stripeAccountId: true } } },
  });
  if (!shop || shop.owner?.stripeAccountId !== event.account) return;

  // An expired or failed checkout gives back its code use and the units it held.
  if (code) await releasePromoReservation(s.id);
  if (hold) await releaseStockHold(hold, meta.shop_id);
}

const SHOP_GONE_NOTICE = {
  "checkout.session.completed": {
    subject: "A payment arrived for a deleted shop",
    title: "A payment for a deleted shop",
    lead: "A buyer paid a checkout of a shop you deleted. No order was recorded and nothing will be delivered. Refund the payment in your Stripe Dashboard.",
  },
  "charge.refunded": {
    subject: "A payment of a deleted shop was refunded",
    title: "A payment of a deleted shop was refunded",
    lead: "A payment of a shop you deleted was refunded in Stripe. quickshop no longer has its order, so nothing changed here.",
  },
  "charge.dispute.created": {
    subject: "A buyer disputed a payment of a deleted shop",
    title: "A payment of a deleted shop is disputed",
    lead: "The buyer opened a dispute with their bank for a payment of a shop you deleted. quickshop no longer has its order. Respond to it in your Stripe Dashboard before the deadline Stripe shows.",
  },
  "charge.dispute.closed": {
    subject: "A dispute of a deleted shop was closed",
    title: "A dispute of a deleted shop was closed",
    lead: "Stripe closed a dispute about a payment of a shop you deleted. Check its outcome in your Stripe Dashboard.",
  },
};
SHOP_GONE_NOTICE["checkout.session.async_payment_succeeded"] = SHOP_GONE_NOTICE["checkout.session.completed"];

async function shopGoneNotice(event, session, paymentIntentId) {
  const shopId = session?.metadata?.shop_id;
  console.error(`${event.type} for checkout ${session?.id} of deleted shop ${shopId} on account ${event.account || "platform"}`);
  const notice = SHOP_GONE_NOTICE[event.type];
  if (!notice || !event.account || !isMailConfigured()) return;
  const owner = await prisma.user.findFirst({
    where: { stripeAccountId: event.account, deletedAt: null },
    select: { email: true },
  });
  if (!owner?.email) return;
  try {
    await sendMail({
      to: owner.email,
      subject: notice.subject,
      html: renderOrderAlert({
        shopName: "quickshop",
        title: notice.title,
        lead: notice.lead,
        details: [
          ["Deleted shop", shopId],
          ["Checkout", session?.id],
          ["Payment", paymentIntentId],
          ["Player", session?.metadata?.nickname],
        ].filter(([, value]) => typeof value === "string" && value),
        link: null,
      }),
    });
  } catch (e) {
    console.error(`deleted shop notice for checkout ${session?.id} failed:`, e);
  }
}

/**
 * A buyer paid a checkout opened before the owner connected another Stripe account. The money is on the old
 * account, so no order is recorded; the owner has to hear about it, because nothing else shows the payment.
 */
async function accountChangedNotice(event, session, shop) {
  const shopId = session?.metadata?.shop_id;
  const paymentIntentId = typeof session?.payment_intent === "string" ? session.payment_intent : null;
  console.error(`${event.type} ${event.id}: checkout ${session?.id} of shop ${shopId} was paid on ${event.account || "the platform"}, not on the account the shop uses now; no order recorded`);
  // Only a checkout quickshop signed is worth a mail: anyone can put a shop id into their own session.
  if (!event.account || !session?.metadata?.[CHECKOUT_SIGNATURE]) return;
  const owner = shop.owner;
  if (!owner?.email || owner.deletedAt || !isMailConfigured()) return;
  try {
    await sendMail({
      to: owner.email,
      subject: "A payment arrived on your previous Stripe account",
      html: renderOrderAlert({
        shopName: shop.name || "quickshop",
        title: "A payment on your previous Stripe account",
        lead: "A buyer paid a checkout that was opened before you connected another Stripe account. No order was recorded and nothing will be delivered. Refund the payment in the Dashboard of the previous account, or hand the items out yourself.",
        details: [
          ["Checkout", session?.id],
          ["Payment", paymentIntentId],
          ["Player", session?.metadata?.nickname],
        ].filter(([, value]) => typeof value === "string" && value),
        link: null,
      }),
    });
  } catch (e) {
    console.error(`previous account notice for checkout ${session?.id} failed:`, e);
  }
}

async function orderNotRecordedYet(event, paymentIntentId, what) {
  const sessions = await getStripe().checkout.sessions.list(
    { payment_intent: paymentIntentId, limit: 1 },
    { stripeAccount: event.account }
  );
  const session = sessions?.data?.[0];
  const shopId = session?.metadata?.shop_id;
  if (typeof shopId !== "string" || !shopId) return;
  const shop = await prisma.shop.findUnique({
    where: { id: shopId },
    select: { owner: { select: { stripeAccountId: true } } },
  });
  if (!shop) {
    await shopGoneNotice(event, session, paymentIntentId);
    return;
  }
  const age = Date.now() - Number(event.created) * 1000;
  if (!Number.isFinite(age) || age > REVERSAL_RETRY_MS) return;
  if (shop.owner?.stripeAccountId === event.account) {
    throw new Error(`no order is recorded yet for ${what} payment ${paymentIntentId}`);
  }
}

async function connectedOrder(event, paymentIntentId, what) {
  const order = await prisma.order.findUnique({
    where: { paymentIntentId },
    select: {
      ...ORDER_STATE,
      ...ORDER_NOTICE,
      shop: { select: { name: true, owner: { select: { stripeAccountId: true, email: true, deletedAt: true } } } },
    },
  });
  if (!order) {
    await orderNotRecordedYet(event, paymentIntentId, what);
    return null;
  }
  if (!event.account || order.shop?.owner?.stripeAccountId !== event.account) return null;
  return order;
}

async function lockedOrder(tx, orderId) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quickshop:order:${orderId}`}))`;
  return tx.order.findUnique({ where: { id: orderId }, select: ORDER_STATE });
}

async function handleRefund(event) {
  const charge = event.data.object;
  const paymentIntentId = idOf(charge?.payment_intent);
  if (!paymentIntentId) return;

  if (charge?.refunded !== true) {
    await creditPartialRefund(event, paymentIntentId);
    return;
  }
  const order = await connectedOrder(event, paymentIntentId, "refunded");
  if (!order) return;
  const creditNotes = await creditBuyerRefund(paymentIntentId, event.account);
  if (order.refundedAt) return;

  const { count } = await prisma.order.updateMany({
    where: { id: order.id, refundedAt: null },
    data: { refundedAt: new Date() },
  });
  if (!count) return;
  await mailBuyerRefund(getStripe(), { order: { ...order, paymentIntentId }, shopName: order.shop?.name, stripeAccount: event.account, creditNotes });
  if (order.delivered) console.error(`order ${order.id} was refunded in Stripe after it was delivered`);
  await notifySeller(order, {
    subject: `An order of ${order.shop?.name || "your shop"} was refunded in Stripe`,
    title: "An order was refunded in Stripe",
    lead: order.delivered
      ? "The payment was refunded outside quickshop after the order was delivered. The order stays delivered and is marked refunded."
      : "The payment was refunded outside quickshop. The order is marked refunded and the plugin will not deliver it.",
  });
}

// A partial refund made in the Stripe Dashboard keeps the order, but its invoice still gets a credit note.
async function creditPartialRefund(event, paymentIntentId) {
  const order = await prisma.order.findUnique({
    where: { paymentIntentId },
    select: { id: true, shop: { select: { owner: { select: { stripeAccountId: true } } } } },
  });
  if (!order || order.shop?.owner?.stripeAccountId !== event.account) return;
  await creditBuyerRefund(paymentIntentId, event.account);
}

async function creditBuyerRefund(paymentIntentId, stripeAccount) {
  try {
    return await creditRefunds(getStripe(), { paymentIntentId, stripeAccount });
  } catch (error) {
    console.error(`credit note for refunded payment ${paymentIntentId} failed:`, error?.code ?? error?.message ?? error);
    return [];
  }
}

async function creditProRefund(paymentIntentId) {
  if (!paymentIntentId) return;
  try {
    await creditRefunds(getStripe(), {
      paymentIntentId,
      owns: (invoice) => invoiceApp(invoice) === PRO_CHECKOUT_APP,
      memo: issuerFooter(),
    });
  } catch (error) {
    console.error(`credit note for refunded Pro payment ${paymentIntentId} failed:`, error?.code ?? error?.message ?? error);
  }
}

async function notifySeller(order, { subject, title, lead }) {
  const owner = order.shop?.owner;
  if (!owner?.email || owner.deletedAt || !isMailConfigured()) return;
  try {
    await sendMail({
      to: owner.email,
      subject,
      html: renderOrderAlert({
        shopName: order.shop.name || "Shop",
        title,
        lead,
        details: [
          ["Order", order.id],
          ["Product", order.productName],
          ["Player", order.nickname],
          ["Total", formatMoney(Number(order.price), order.currency)],
        ],
        link: `${getBaseUrl()}/app/shop/${encodeURIComponent(order.shopId)}/orders/${encodeURIComponent(order.id)}`,
      }),
    });
  } catch (e) {
    console.error(`seller notice for order ${order.id} failed:`, e);
  }
}

async function disputePaymentIntent(dispute, account) {
  const direct = idOf(dispute.payment_intent);
  if (direct) return direct;
  if (dispute.charge && typeof dispute.charge === "object" && dispute.charge.payment_intent) {
    return idOf(dispute.charge.payment_intent);
  }
  const chargeId = idOf(dispute.charge);
  if (!chargeId) return null;
  const charge = await getStripe().charges.retrieve(chargeId, {}, { stripeAccount: account });
  return idOf(charge?.payment_intent);
}

async function disputedOrder(event) {
  const dispute = event.data.object;
  if (!event.account || typeof dispute?.id !== "string" || !dispute.id) return null;
  const paymentIntentId = await disputePaymentIntent(dispute, event.account);
  if (!paymentIntentId) return null;
  const order = await connectedOrder(event, paymentIntentId, "disputed");
  return order ? { order, dispute } : null;
}

async function handleDisputeOpen(event) {
  const found = await disputedOrder(event);
  if (!found) return;
  const { order, dispute } = found;
  const status = shortText(dispute.status);
  const openedAt = disputeTime(dispute);

  const opened = await prisma.$transaction(async (tx) => {
    const current = await lockedOrder(tx, order.id);
    if (!current) return null;
    if (current.disputeId === dispute.id) {
      if (!current.disputeClosedAt) await tx.order.update({ where: { id: order.id }, data: { disputeStatus: status } });
      return null;
    }
    if (CLOSED_DISPUTE.has(dispute.status)) return null;
    if (current.disputeId && current.disputedAt && current.disputedAt > openedAt) return null;
    await tx.order.update({
      where: { id: order.id },
      data: { disputeId: dispute.id, disputeStatus: status, disputedAt: openedAt, disputeClosedAt: null, disputeOutcome: null },
    });
    if (!current.delivered && !current.refundedAt) console.error(`order ${order.id} is held while dispute ${dispute.id} is open`);
    return current;
  });
  if (!opened) return;

  const held = !opened.delivered && !opened.refundedAt;
  await notifySeller(order, {
    subject: `A buyer disputed a payment at ${order.shop?.name || "your shop"}`,
    title: "A payment is disputed",
    lead: held
      ? "The buyer opened a dispute with their bank. The order is held from delivery until Stripe closes the dispute. Respond to it in your Stripe Dashboard."
      : "The buyer opened a dispute with their bank. Respond to it in your Stripe Dashboard before the deadline Stripe shows.",
  });
}

async function handleDisputeClosed(event) {
  const found = await disputedOrder(event);
  if (!found) return;
  const { order, dispute } = found;
  const outcome = disputeOutcome(dispute.status);
  const openedAt = disputeTime(dispute);

  const closed = await prisma.$transaction(async (tx) => {
    const current = await lockedOrder(tx, order.id);
    if (!current) return null;
    const now = new Date();
    const data = {};
    const closing = { disputeStatus: shortText(dispute.status), disputeClosedAt: now, disputeOutcome: outcome };
    if (current.disputeId === dispute.id) {
      if (!current.disputeClosedAt) Object.assign(data, closing);
    } else if (!current.disputeId || (current.disputeClosedAt && (!current.disputedAt || current.disputedAt <= openedAt))) {
      Object.assign(data, { disputeId: dispute.id, disputedAt: openedAt, ...closing });
    }
    if (outcome === "lost" && !current.refundedAt) data.refundedAt = now;
    if (!Object.keys(data).length) return null;
    await tx.order.update({ where: { id: order.id }, data });
    return data.disputeClosedAt ? current : null;
  });
  if (!closed) return;

  const lead = outcome === "won"
    ? closed.delivered || closed.refundedAt
      ? "Stripe closed the dispute in your favour."
      : "Stripe closed the dispute in your favour. The order is no longer held and the plugin can deliver it."
    : outcome === "lost"
      ? closed.delivered
        ? "Stripe closed the dispute in the buyer's favour. The order stays delivered and is marked refunded."
        : "Stripe closed the dispute in the buyer's favour. The order is marked refunded and will not be delivered."
      : "Stripe closed the dispute. Check its outcome in your Stripe Dashboard.";
  await notifySeller(order, {
    subject: `A dispute at ${order.shop?.name || "your shop"} was closed`,
    title: "A dispute was closed",
    lead,
  });
}

const TERMINAL_SUBSCRIPTION = new Set(["canceled", "incomplete_expired"]);

function isActive(subscription) {
  return ACTIVE_SUBSCRIPTION.has(subscription?.status);
}

// The plan a subscription sells, read only from the prices Stripe bills: a plan price, or the pinned legacy Pro
// price. The shared subscriptionPlan also counts any subscription with a userId in its metadata as Pro, which a
// webhook must not trust, so a subscription for any other product grants nothing here.
function planOfSubscription(sub) {
  const plans = (sub?.items?.data ?? []).map((item) => pricePlan(item?.price, legacyPriceIds()));
  if (plans.includes("NETWORK")) return "NETWORK";
  if (plans.includes("PRO")) return "PRO";
  return null;
}

const customerOf = (sub) => (typeof sub?.customer === "string" ? sub.customer : (sub?.customer?.id ?? null));

async function subscriptionUser(sub, checkoutUserId) {
  const userId = checkoutUserId || sub.metadata?.userId || null;
  const where = userId ? { id: userId } : { stripeSubscriptionId: sub.id };
  return prisma.user.findFirst({ where, select: { id: true, deletedAt: true, stripeSubscriptionId: true, stripeCustomerId: true } });
}

// A subscription grants a plan only to the account that pays for it. Checkout always runs on the account's own
// Stripe customer, so a subscription billed to another customer never changes this account, whatever user id its
// metadata names. An account with no customer yet is matched only through the checkout quickshop opened for it.
function paysForAccount(sub, user, viaCheckout) {
  if (user.stripeSubscriptionId === sub.id) return true;
  const customer = customerOf(sub);
  if (!customer) return false;
  if (user.stripeCustomerId) return user.stripeCustomerId === customer;
  return viaCheckout;
}

async function closeTombstoneSubscription(sub, userId) {
  console.error(`subscription ${sub.id} event for deleted account ${userId} ignored`);
  if (TERMINAL_SUBSCRIPTION.has(sub.status) || !planOfSubscription(sub) || subscriptionApp(sub) !== PRO_CHECKOUT_APP) return;
  await getStripe().subscriptions.cancel(sub.id, {}, { idempotencyKey: `quickshop-tombstone-cancel-${sub.id}` });
}

async function refundLatestInvoice(sub) {
  const invoiceId = idOf(sub.latest_invoice);
  if (!invoiceId) return null;
  const stripe = getStripe();
  const payments = await stripe.invoicePayments.list({ invoice: invoiceId, status: "paid", limit: 10 });
  let refunded = null;
  for (const entry of payments?.data ?? []) {
    const intent = idOf(entry?.payment?.payment_intent);
    const charge = intent ? null : idOf(entry?.payment?.charge);
    if ((!intent && !charge) || entry.amount_paid === 0) continue;
    try {
      await stripe.refunds.create(
        { ...(intent ? { payment_intent: intent } : { charge }), reason: "duplicate", metadata: { quickshop: "duplicate_pro_subscription" } },
        { idempotencyKey: `quickshop-duplicate-pro-refund:${intent || charge}` }
      );
    } catch (error) {
      if (error?.code !== "charge_already_refunded") throw error;
    }
    if (intent) await creditProRefund(intent);
    refunded = invoiceId;
  }
  return refunded;
}

async function endDuplicate(sub, keptId) {
  const refunded = await refundLatestInvoice(sub);
  if (!TERMINAL_SUBSCRIPTION.has(sub.status)) {
    await getStripe().subscriptions.cancel(
      sub.id,
      { prorate: false, invoice_now: false },
      { idempotencyKey: `quickshop-duplicate-pro-cancel:${sub.id}` }
    );
  }
  console.error(
    `duplicate quickshop Pro subscription ${sub.id} canceled${refunded ? `, invoice ${refunded} refunded` : ", nothing to refund"}; ${keptId} stays active`
  );
}

async function syncSubscription(sub, checkoutUserId, attempt = 0) {
  const user = await subscriptionUser(sub, checkoutUserId);
  if (!user) return;
  if (!paysForAccount(sub, user, Boolean(checkoutUserId))) {
    console.error(`subscription ${sub.id} is not billed to the customer of account ${user.id}; nothing changed`);
    return;
  }
  if (user.deletedAt) {
    await closeTombstoneSubscription(sub, user.id);
    return;
  }

  if (!isActive(sub)) {
    // The stored theme stays: the storefront shows the default theme while the plan lacks premium themes
    // (resolveStoreTheme), and the seller's choice comes back with the plan.
    await prisma.user.updateMany({
      where: { id: user.id, stripeSubscriptionId: sub.id, deletedAt: null },
      data: { accountType: "BASIC", stripeSubscriptionStatus: shortText(sub.status) },
    });
    return;
  }
  const plan = planOfSubscription(sub);
  if (!plan) return;

  if (user.stripeSubscriptionId && user.stripeSubscriptionId !== sub.id) {
    const current = await getStripe().subscriptions.retrieve(user.stripeSubscriptionId).catch((error) => {
      if (error?.code === "resource_missing") return null;
      throw error;
    });
    if (isActive(current) && planOfSubscription(current)) {
      if (subscriptionApp(sub) === PRO_CHECKOUT_APP) await endDuplicate(sub, current.id);
      return;
    }
  }
  const written = await prisma.user.updateMany({
    where: { id: user.id, stripeSubscriptionId: user.stripeSubscriptionId, deletedAt: null },
    data: {
      accountType: plan,
      stripeSubscriptionId: sub.id,
      stripeSubscriptionStatus: shortText(sub.status),
      stripeCustomerId: typeof sub.customer === "string" ? sub.customer : undefined,
    },
  });
  if (written.count) {
    if (typeof sub.customer === "string" && subscriptionApp(sub) === PRO_CHECKOUT_APP) {
      await ensureIssuerFooter(getStripe(), sub.customer).catch((error) =>
        console.error(`issuer footer for ${sub.customer} failed:`, error?.code ?? error?.message ?? error)
      );
    }
    return;
  }
  if (attempt < 2) return syncSubscription(sub, user.id, attempt + 1);
  throw new Error(`subscription ${sub.id} kept racing another change for user ${user.id}; Stripe will retry`);
}

async function handleSubscriptionStart(event) {
  const s = event.data.object;
  const userId = s.metadata?.userId || s.client_reference_id;
  if (!userId || typeof s.subscription !== "string") return;

  const subscription = await getStripe().subscriptions.retrieve(s.subscription);
  if (!isActive(subscription) || !planOfSubscription(subscription)) return;
  // The session and the subscription Stripe made from it bill the same customer; anything else is not this checkout.
  const sessionCustomer = typeof s.customer === "string" ? s.customer : (s.customer?.id ?? null);
  if (!sessionCustomer || sessionCustomer !== customerOf(subscription)) return;
  await syncSubscription(subscription, userId);
}

async function handleSubscriptionChange(event) {
  const snapshot = event.data.object;
  if (typeof snapshot?.id !== "string") return;
  const sub = await getStripe().subscriptions.retrieve(snapshot.id);
  await syncSubscription(sub);
}
