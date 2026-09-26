import { prisma } from "@/lib/prisma";
import { constructWebhookEvent, isStripeConfigured, isWebhookConfigured } from "@/lib/stripe";
import { sendMail, isMailConfigured } from "@/lib/mail";
import { formatMoney } from "@/lib/currencies";
import { renderReceipt } from "@/lib/email-templates";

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
        else if (session.mode === "payment" && session.payment_status === "paid") await recordOrder(event);
      }
    } else if (
      !event.account && (
        event.type === "customer.subscription.updated" ||
        event.type === "customer.subscription.deleted"
      )
    ) {
      await handleSubscriptionChange(event);
    }
  } catch (error) {
    // A 500 makes Stripe retry, which is what we want for a transient failure.
    console.error(`handling ${event.type} failed:`, error);
    return new Response("Handler failed", { status: 500 });
  }

  return Response.json({ received: true });
}

/** Records a storefront cart purchase so the server plugin can deliver it. */
async function recordOrder(event) {
  const s = event.data.object;
  const meta = s.metadata ?? {};
  if (!meta.shop_id) return;

  const shop = await prisma.shop.findUnique({
    where: { id: meta.shop_id },
    select: { name: true, owner: { select: { stripeAccountId: true } } },
  });
  if (!shop) return;
  if (event.account && shop.owner?.stripeAccountId !== event.account) return;

  const paymentIntentId = typeof s.payment_intent === "string" ? s.payment_intent : null;

  // Stripe retries webhooks; the payment intent is the idempotency key.
  if (paymentIntentId) {
    const existing = await prisma.order.findUnique({
      where: { paymentIntentId },
      select: { id: true },
    });
    if (existing) return;
  }

  let items = [];
  try {
    items = JSON.parse(meta.items || "[]");
  } catch {
    items = [];
  }

  const products = await prisma.product.findMany({
    where: { id: { in: items.map((i) => i.id).filter(Boolean) }, shopId: meta.shop_id },
    select: { id: true, name: true, action: true, price: true, category: { select: { internalIp: true } } },
  });
  const byId = new Map(products.map((p) => [p.id, p]));

  const actions = [];
  const orderItems = [];
  let firstName = null;
  let totalQty = 0;
  let serverIp = null; // Backend server this order runs on (mode's internal address).
  for (const it of items) {
    const product = byId.get(it.id);
    if (!product) continue;
    const qty = Math.max(1, Number(it.q) || 1);
    if (!firstName) firstName = product.name;
    if (!serverIp && product.category?.internalIp) serverIp = product.category.internalIp;
    totalQty += qty;
    orderItems.push({ productId: product.id, name: product.name, qty, price: Number(product.price) });
    if (product.action) {
      for (let k = 0; k < qty; k++) actions.push({ type: "command", command: product.action });
    }
  }

  const single = items.length === 1 && (Number(items[0].q) || 1) === 1;
  const productName = single
    ? firstName || "Product"
    : `${firstName || "Order"}${totalQty > 1 ? ` + ${totalQty - 1} more` : ""}`;

  const currency = (s.currency ?? "pln").toUpperCase();
  const zeroDecimal = currency === "JPY";
  const price = (s.amount_total ?? 0) / (zeroDecimal ? 1 : 100);

  const order = await prisma.order.create({
    data: {
      shopId: meta.shop_id,
      productId: single ? items[0].id : null,
      productName,
      actions: actions.length ? JSON.stringify(actions) : null,
      items: orderItems.length ? orderItems : null,
      serverIp,
      price,
      currency,
      nickname: meta.nickname || null,
      customerEmail: s.customer_details?.email ?? null,
      paymentIntentId,
      applicationFeeAmount: s.application_fee_amount ?? null,
    },
  });

  if (meta.code_id) {
    await prisma.promoCode
      .update({ where: { id: meta.code_id }, data: { usedCount: { increment: 1 } } })
      .catch((e) => console.error("promo code count failed:", e));
  }

  const buyerEmail = s.customer_details?.email ?? null;
  if (buyerEmail && isMailConfigured()) {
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
        }),
      });
    } catch (e) {
      console.error("receipt email failed:", e);
    }
  }
}

async function handleSubscriptionStart(event) {
  const s = event.data.object;
  const userId = s.metadata?.userId || s.client_reference_id;
  if (!userId) return;

  await prisma.user.update({
    where: { id: userId },
    data: {
      accountType: "PRO",
      stripeCustomerId: typeof s.customer === "string" ? s.customer : undefined,
      stripeSubscriptionId: typeof s.subscription === "string" ? s.subscription : undefined,
    },
  });
}

async function handleSubscriptionChange(event) {
  const sub = event.data.object;
  const active = sub.status === "active" || sub.status === "trialing";

  // Resolve the user so we can also touch their shops on downgrade.
  let userId = sub.metadata?.userId || null;
  if (!userId) {
    const u = await prisma.user.findFirst({ where: { stripeSubscriptionId: sub.id }, select: { id: true } });
    userId = u?.id ?? null;
  }
  if (!userId) return;

  if (event.type === "customer.subscription.deleted" || !active) {
    await prisma.user.update({
      where: { id: userId },
      data: { accountType: "BASIC", stripeSubscriptionId: null },
    });
    await clearProThemesFor(userId);
  } else {
    await prisma.user.update({
      where: { id: userId },
      data: {
        accountType: "PRO",
        stripeSubscriptionId: sub.id,
        stripeCustomerId: typeof sub.customer === "string" ? sub.customer : undefined,
      },
    });
  }
}

async function clearProThemesFor(userId) {
  const proThemes = await prisma.theme.findMany({ where: { proOnly: true }, select: { id: true } });
  const proIds = proThemes.map((t) => t.id);
  if (!proIds.length) return;

  await prisma.shop.updateMany({
    where: { ownerId: userId, theme: { in: proIds } },
    data: { theme: null, onboardingCompleted: false },
  });
}
