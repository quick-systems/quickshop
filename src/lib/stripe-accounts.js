import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/ratelimit";
import { getStripe, PLATFORM_FEE_PERCENT } from "@/lib/stripe";
import { buyerInvoicesOn } from "@/lib/billing-documents";

const METADATA_KEY = "quickshop_user";
const METADATA_ID_KEY = "quickshop_user_id";
const MISS_TTL_MS = 10 * 60 * 1000;
const MAX_REMEMBERED_MISSES = 10_000;
const SCANS_PER_USER_PER_HOUR = 3;
const SCANS_PER_HOUR = 60;
const MISS_KEY_PREFIX = "stripe-scan-miss:";
const STORED_MISS_DAYS = "365 days";

const misses = new Map();

function rememberMiss(userId) {
  if (misses.size >= MAX_REMEMBERED_MISSES) misses.clear();
  misses.set(userId, Date.now());
}

async function storedMiss(userId) {
  try {
    const rows = await prisma.$queryRaw`
      SELECT "resetAt" > now() AS "missed"
      FROM "quicksystems"."rate_limits"
      WHERE "key" = ${`${MISS_KEY_PREFIX}${userId}`}`;
    return rows?.[0]?.missed === true;
  } catch (error) {
    console.error("reading a Stripe scan miss failed:", error);
    return false;
  }
}

async function storeMiss(userId) {
  rememberMiss(userId);
  try {
    await prisma.$executeRaw`
      INSERT INTO "quicksystems"."rate_limits" ("key", "count", "resetAt")
      VALUES (${`${MISS_KEY_PREFIX}${userId}`}, 1, now() + ${STORED_MISS_DAYS}::interval)
      ON CONFLICT ("key") DO UPDATE SET "count" = 1, "resetAt" = EXCLUDED."resetAt"`;
  } catch (error) {
    console.error("recording a Stripe scan miss failed:", error);
  }
}

async function forgetMiss(userId) {
  misses.delete(userId);
  try {
    await prisma.$executeRaw`DELETE FROM "quicksystems"."rate_limits" WHERE "key" = ${`${MISS_KEY_PREFIX}${userId}`}`;
  } catch (error) {
    console.error("clearing a Stripe scan miss failed:", error);
  }
}

export function accountBelongsTo(account, user) {
  const metadata = account?.metadata ?? {};
  if (metadata[METADATA_ID_KEY]) return metadata[METADATA_ID_KEY] === user.id;
  if (!user.email || metadata[METADATA_KEY] !== user.email) return false;
  const createdAt = new Date(user.createdAt).getTime();
  return Number.isFinite(createdAt) && Number(account.created) * 1000 >= createdAt;
}

async function scanForAccount(user) {
  const stripe = getStripe();
  for await (const account of stripe.accounts.list({ limit: 100 })) {
    if (!accountBelongsTo(account, user)) continue;
    const holder = await prisma.user.findUnique({ where: { stripeAccountId: account.id }, select: { id: true } });
    if (!holder || holder.id === user.id) return account.id;
  }
  return null;
}

async function linkAccount(userId, accountId) {
  try {
    const { count } = await prisma.user.updateMany({
      where: { id: userId, stripeAccountId: null },
      data: { stripeAccountId: accountId },
    });
    return count === 1;
  } catch (error) {
    console.error("linking a Stripe account failed:", error);
    return false;
  }
}

async function mayScan(userId) {
  const perUser = await rateLimit(`stripe-scan:${userId}`, SCANS_PER_USER_PER_HOUR, 3600, { failClosed: true });
  if (!perUser.ok) return false;
  const overall = await rateLimit("stripe-scan", SCANS_PER_HOUR, 3600, { failClosed: true });
  return overall.ok;
}

async function lookupAccount(userId, { scan }) {
  if (typeof userId !== "string" || !userId) return { accountId: null, settled: true };

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, createdAt: true, stripeAccountId: true },
  });
  if (!user) return { accountId: null, settled: true };
  if (user.stripeAccountId) return { accountId: user.stripeAccountId, settled: true };
  if (!scan) return { accountId: null, settled: true };

  const missedAt = misses.get(user.id);
  if (missedAt && Date.now() - missedAt < MISS_TTL_MS) return { accountId: null, settled: true };
  if (await storedMiss(user.id)) {
    rememberMiss(user.id);
    return { accountId: null, settled: true };
  }
  if (!(await mayScan(user.id))) return { accountId: null, settled: false };

  const legacy = await scanForAccount(user);
  if (legacy) {
    if (await linkAccount(user.id, legacy)) {
      await forgetMiss(user.id);
      return { accountId: legacy, settled: true };
    }
    const stored = await prisma.user.findUnique({ where: { id: user.id }, select: { stripeAccountId: true } });
    if (stored?.stripeAccountId) return { accountId: stored.stripeAccountId, settled: true };
  }

  await storeMiss(user.id);
  return { accountId: null, settled: true };
}

export async function findAccountForUser(userId, { scope = "owner" } = {}) {
  const { accountId } = await lookupAccount(userId, { scan: scope !== "public" });
  return accountId;
}

export async function createAccount({ userId, email, name }) {
  const stripe = getStripe();

  const account = await stripe.accounts.create({
    email,
    controller: {
      fees: { payer: "account" },
      losses: { payments: "stripe" },
      requirement_collection: "stripe",
      stripe_dashboard: { type: "full" },
    },
    business_profile: {
      name: name || undefined,
      product_description: "In-game items sold through a quickshop store",
    },
    capabilities: {
      card_payments: { requested: true },
      transfers: { requested: true },
    },
    metadata: { [METADATA_KEY]: email, [METADATA_ID_KEY]: userId },
  });

  if (!(await linkAccount(userId, account.id))) {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { stripeAccountId: true } });
    if (user?.stripeAccountId) return user.stripeAccountId;
    throw new Error("Could not link the new Stripe account");
  }
  await forgetMiss(userId);
  return account.id;
}

export async function getOrCreateAccount({ userId, email, name }) {
  const { accountId } = await lookupAccount(userId, { scan: true });
  if (accountId) return accountId;
  return createAccount({ userId, email, name });
}

export async function getAccountStatus(accountId) {
  const stripe = getStripe();
  const account = await stripe.accounts.retrieve(accountId);

  const requirements = account.requirements || {};
  const pending = [
    ...(requirements.currently_due || []),
    ...(requirements.past_due || []),
  ];

  const ready = Boolean(account.charges_enabled && account.payouts_enabled);

  return {
    id: account.id,
    chargesEnabled: Boolean(account.charges_enabled),
    payoutsEnabled: Boolean(account.payouts_enabled),
    detailsSubmitted: Boolean(account.details_submitted),
    ready,
    pendingReview:
      Boolean(account.details_submitted) &&
      !ready &&
      pending.length === 0 &&
      !String(requirements.disabled_reason || "").startsWith("rejected"),
    requirementsCount: pending.length,
    disabledReason: requirements.disabled_reason || null,
    country: account.country || null,
    defaultCurrency: account.default_currency || null,
    buyerInvoices: buyerInvoicesOn(account),
  };
}

export function calculateApplicationFee(amountInMinorUnits, percent = PLATFORM_FEE_PERCENT) {
  const amount = Number(amountInMinorUnits);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.round((amount * percent) / 100);
}
