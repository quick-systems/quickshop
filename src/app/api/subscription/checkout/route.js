import { requireUser, ok, fail } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { getStripe, isStripeConfigured, getBaseUrl } from "@/lib/stripe";
import { ACTIVE_SUBSCRIPTION, liveSubscriptions, planCheckoutParams, planPriceId } from "@/lib/plan-billing";
import { PRO_CHECKOUT_APP } from "@/lib/pro-plan";
import { isPaidPlan, planCurrency, planFromKey, planKey, planName, grantCoversForGood, planStatus } from "@/lib/plans";
import { ensureIssuerFooter } from "@/lib/issuer";
import { returnUrlFor } from "@/lib/return-url";
import { legalGate, PRO_DOCUMENTS } from "@/lib/legal";

const ALREADY_SUBSCRIBED = "You already have a plan. Switch or cancel it from your account page.";
// A live subscription whose last payment failed: a second one would bill twice, the card is what needs fixing.
const PAYMENT_DUE = "Your plan is not active right now. Check your billing details first.";
const CHECKOUT_BUSY = "A checkout is already starting. Try again in a moment.";
const CLOSED = "This account is being deleted";

async function billingCustomer(stripe, user) {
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

async function expireOpenCheckouts(stripe, customer, userId) {
  const list = await stripe.checkout.sessions.list({ customer, status: "open", limit: 100 });
  for (const open of list?.data ?? []) {
    const meta = open?.metadata ?? {};
    if (open?.mode !== "subscription" || meta.app !== PRO_CHECKOUT_APP || !planFromKey(meta.plan) || meta.userId !== userId) continue;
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

  const body = await request.json().catch(() => null);
  const plan = planFromKey(body?.plan ?? "pro");
  const currency = planCurrency(body?.currency ?? "USD");
  if (!isPaidPlan(plan ?? "")) return fail("Choose Pro or Network");
  if (!currency) return fail("Choose PLN, EUR or USD");
  if (isPaidPlan(user.accountType)) return fail(ALREADY_SUBSCRIBED, 409);
  if (grantCoversForGood(planStatus(user).grant, plan)) return fail(`${planName(plan)} is already included in your grant, with no end date`, 409);
  const gate = await legalGate(user.id, PRO_DOCUMENTS);
  if (gate) return gate;

  const base = getBaseUrl();
  const cancelUrl = returnUrlFor(body?.return_to, base, "/app/account/change-plan");
  const success = new URL(cancelUrl);
  success.searchParams.set("checkout", planKey(plan));

  try {
    return await withCheckoutLock(user.id, async () => {
      const stripe = getStripe();
      const customer = await billingCustomer(stripe, user);
      if (!customer) return fail(CLOSED, 409);
      const live = await liveSubscriptions(stripe, customer);
      if (live.length) return fail(live.some((sub) => ACTIVE_SUBSCRIPTION.has(sub.status)) ? ALREADY_SUBSCRIBED : PAYMENT_DUE, 409);
      await expireOpenCheckouts(stripe, customer, user.id);
      await ensureIssuerFooter(stripe, customer);

      const price = await planPriceId(stripe, plan, currency);
      const checkout = await stripe.checkout.sessions.create(
        planCheckoutParams({ plan, price, customer, userId: user.id, app: PRO_CHECKOUT_APP, successUrl: success.toString(), cancelUrl })
      );
      return ok({ url: checkout.url });
    });
  } catch (err) {
    console.error("subscription checkout failed:", err);
    return fail("Could not start checkout", 502);
  }
}
