import { prisma } from "@/lib/prisma";
import { getStripe, PLATFORM_FEE_PERCENT } from "@/lib/stripe";

/**
 * One Stripe Connect account per quickshop user.
 *
 * The mapping is the `stripeAccountId` column on the user row, which is a
 * single indexed read. It used to be kept only in the connected account's
 * metadata, which meant paging through every account on the platform to find
 * one seller. That is O(all connected accounts) per lookup and it sat on the
 * buyer's checkout path, so it got slower for everyone each time anybody
 * onboarded.
 *
 * The metadata is still written, and still read as a fallback, so sellers who
 * connected before the column existed keep working. That path backfills the
 * column, so it runs at most once per seller.
 */
const METADATA_KEY = "quickshop_user";

/** Remembers the account id for this server instance, including a legacy hit. */
const cache = new Map();

/** Legacy path: page the platform's accounts looking for the metadata key. */
async function scanForAccount(email) {
  const stripe = getStripe();
  for await (const account of stripe.accounts.list({ limit: 100 })) {
    if (account.metadata?.[METADATA_KEY] === email) return account.id;
  }
  return null;
}

/**
 * Writes the account id onto the user row. Never throws: a seller with a
 * working Stripe account must not be blocked because the backfill lost a race
 * with another request (the column is unique).
 */
async function linkAccount(email, accountId) {
  await prisma.user
    .update({ where: { email }, data: { stripeAccountId: accountId } })
    .catch(() => {});
}

export async function findAccountByEmail(email) {
  if (!email) return null;
  if (cache.has(email)) return cache.get(email);

  const user = await prisma.user.findUnique({
    where: { email },
    select: { stripeAccountId: true },
  });
  if (user?.stripeAccountId) {
    cache.set(email, user.stripeAccountId);
    return user.stripeAccountId;
  }

  // No user row means no seller, so there is nothing to scan for.
  if (!user) return null;

  const legacy = await scanForAccount(email);
  if (legacy) {
    await linkAccount(email, legacy);
    cache.set(email, legacy);
    return legacy;
  }

  // Deliberately not cached: a miss means "not connected yet", and caching that
  // would keep showing the seller as disconnected after they finish onboarding.
  return null;
}

export async function createAccount({ email, name }) {
  const stripe = getStripe();

  // The seller pays Stripe's fees and owns refunds, chargebacks and negative
  // balances, so quickshop is never out of pocket. Stripe rejects that split
  // with the Express dashboard ("your platform must collect fees and be liable
  // for negative balances"), so sellers get the full Stripe dashboard instead.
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
    // Still written so the legacy lookup keeps resolving, and so an account can
    // be traced back to a seller from the Stripe dashboard alone.
    metadata: { [METADATA_KEY]: email },
  });

  await linkAccount(email, account.id);
  cache.set(email, account.id);
  return account.id;
}

export async function getOrCreateAccount({ email, name }) {
  const existing = await findAccountByEmail(email);
  if (existing) return existing;
  return createAccount({ email, name });
}

export async function getAccountStatus(accountId) {
  const stripe = getStripe();
  const account = await stripe.accounts.retrieve(accountId);

  const requirements = account.requirements || {};
  const pending = [
    ...(requirements.currently_due || []),
    ...(requirements.past_due || []),
  ];

  return {
    id: account.id,
    chargesEnabled: Boolean(account.charges_enabled),
    payoutsEnabled: Boolean(account.payouts_enabled),
    detailsSubmitted: Boolean(account.details_submitted),
    // Ready to sell only when Stripe will both accept charges and pay them out.
    ready: Boolean(account.charges_enabled && account.payouts_enabled),
    requirementsCount: pending.length,
    disabledReason: requirements.disabled_reason || null,
    country: account.country || null,
    defaultCurrency: account.default_currency || null,
  };
}

/**
 * Platform cut for a sale, in the smallest currency unit (grosz, cents...).
 * Stripe's processing fee is charged to the connected account by direct charges
 * and is deliberately not included here.
 */
export function calculateApplicationFee(amountInMinorUnits, percent = PLATFORM_FEE_PERCENT) {
  const amount = Number(amountInMinorUnits);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.round((amount * percent) / 100);
}
