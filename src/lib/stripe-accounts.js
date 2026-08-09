import { prisma } from "@/lib/prisma";
import { getStripe, PLATFORM_FEE_PERCENT } from "@/lib/stripe";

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

  return null;
}

export async function createAccount({ email, name }) {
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

export function calculateApplicationFee(amountInMinorUnits, percent = PLATFORM_FEE_PERCENT) {
  const amount = Number(amountInMinorUnits);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.round((amount * percent) / 100);
}
