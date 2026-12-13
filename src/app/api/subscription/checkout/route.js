import { requireUser, ok, fail } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { getStripe, isStripeConfigured, getBaseUrl } from "@/lib/stripe";
import { getProPriceId } from "@/lib/subscription";
import { isQuickshopPro, LIVE_SUBSCRIPTION, PRO_CHECKOUT_APP } from "@/lib/pro-plan";
import { returnUrlFor } from "@/lib/return-url";
import { legalGate, PRO_DOCUMENTS } from "@/lib/legal";
import { proCheckoutBilling } from "@/lib/billing-documents";

const ALREADY_SUBSCRIBED = "You already have a Pro subscription. Manage it from your account page.";
const CHECKOUT_BUSY = "A Pro checkout is already starting. Try again in a moment.";
const CLOSED = "This account is being deleted";

async function proCustomer(stripe, user) {
  if (user.stripeCustomerId) return user.stripeCustomerId;
  const customer = await stripe.customers.create(
    { email: user.email || undefined, metadata: { userId: user.id } },
    { idempotencyKey: `quickshop-pro-customer:${user.id}` }
  );
  const saved = await prisma.user.updateMany({
    where: { id: user.id, stripeCustomerId: null, deletedAt: null, deletionRequestedAt: null },
    data: { stripeCustomerId: customer.id },
  });
  if (saved.count) return customer.id;
  const current = await prisma.user.findUnique({
    where: { id: user.id },
    select: { stripeCustomerId: true, deletedAt: true, deletionRequestedAt: true },
  });
  if (!current || current.deletedAt || current.deletionRequestedAt) return null;
  return current.stripeCustomerId || null;
}

async function hasLiveProSubscription(stripe, customer) {
  const list = await stripe.subscriptions.list({ customer, status: "all", limit: 100 });
  return (list?.data ?? []).some((sub) => LIVE_SUBSCRIPTION.has(sub?.status) && isQuickshopPro(sub));
}

async function expireOpenCheckouts(stripe, customer, userId) {
  const list = await stripe.checkout.sessions.list({ customer, status: "open", limit: 100 });
  for (const open of list?.data ?? []) {
    const meta = open?.metadata ?? {};
    if (open?.mode !== "subscription" || meta.app !== PRO_CHECKOUT_APP || meta.plan !== "pro" || meta.userId !== userId) continue;
    await stripe.checkout.sessions.expire(open.id).catch(() => null);
  }
}

async function withCheckoutLock(userId, run) {
  return prisma.$transaction(
    async (tx) => {
      const [row] = await tx.$queryRaw`SELECT pg_try_advisory_xact_lock(hashtext(${`quickshop:pro-checkout:${userId}`})) AS "locked"`;
      if (!row?.locked) return fail(CHECKOUT_BUSY, 409);
      return run();
    },
    { maxWait: 5000, timeout: 30000 }
  );
}

export async function POST(request) {
  const { user, error } = await requireUser();
  if (error) return error;
  if (!isStripeConfigured()) return fail("Payments are not configured", 503);
  if (user.deletionRequestedAt) return fail(CLOSED, 409);
  if (user.accountType === "PRO") return fail("You are already on Pro");
  const gate = await legalGate(user.id, PRO_DOCUMENTS);
  if (gate) return gate;

  const base = getBaseUrl();

  const body = await request.json().catch(() => null);
  const cancelUrl = returnUrlFor(body?.return_to, base, "/app/account/change-plan");
  const success = new URL(cancelUrl);
  success.searchParams.set("pro", "1");

  try {
    return await withCheckoutLock(user.id, async () => {
      const stripe = getStripe();
      const customer = await proCustomer(stripe, user);
      if (!customer) return fail(CLOSED, 409);
      if (await hasLiveProSubscription(stripe, customer)) return fail(ALREADY_SUBSCRIBED, 409);
      await expireOpenCheckouts(stripe, customer, user.id);

      const price = await getProPriceId();
      const checkout = await stripe.checkout.sessions.create({
        mode: "subscription",
        line_items: [{ price, quantity: 1 }],
        customer,
        client_reference_id: user.id,
        metadata: { userId: user.id, plan: "pro", app: PRO_CHECKOUT_APP },
        subscription_data: { metadata: { userId: user.id, app: PRO_CHECKOUT_APP } },
        allow_promotion_codes: true,
        ...proCheckoutBilling(),
        success_url: success.toString(),
        cancel_url: cancelUrl,
      });

      return ok({ url: checkout.url });
    });
  } catch (err) {
    console.error("subscription checkout failed:", err);
    return fail("Could not start checkout", 502);
  }
}
