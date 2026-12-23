// A seller's connected Stripe account that is gone: deleted (in the Stripe dashboard, say) or disconnected from
// the platform. Found when a Stripe call about it fails, confirmed by asking Stripe about the account directly,
// then unlinked from the seller, so the dashboard asks to connect Stripe again and nothing waits on the account.
// stripe is passed in, so this module needs nothing but the database.
import { prisma } from "@/lib/prisma";

// Stripe's answer when the platform can no longer reach a connected account: the account was deleted (in the
// Stripe dashboard, say) or it disconnected from the platform. A key, network, rate or server problem is never one
// of these, so nothing is unlinked because Stripe was briefly unreachable.
const GONE_MESSAGE = /does not have access to account|no such account|application access may have been revoked|account (?:has been|was) (?:deleted|closed)/i;
const NOT_GONE_TYPES = new Set(["StripeAuthenticationError", "StripeConnectionError", "StripeAPIError", "StripeRateLimitError", "StripeIdempotencyError"]);

export function accountGoneError(error) {
  if (!error || typeof error !== "object" || NOT_GONE_TYPES.has(error.type)) return false;
  if (error.code === "account_invalid" || error.raw?.code === "account_invalid") return true;
  return GONE_MESSAGE.test(String(error.message ?? error.raw?.message ?? ""));
}

/** Whether Stripe, asked about the account directly, says it is gone. Any other answer or failure is "no". */
export async function connectedAccountGone(stripe, accountId) {
  if (!stripe || typeof accountId !== "string" || !accountId) return false;
  try {
    const account = await stripe.accounts.retrieve(accountId);
    return account?.deleted === true;
  } catch (error) {
    return accountGoneError(error);
  }
}

/**
 * Unlinks a connected account Stripe says is gone, so the seller sees Stripe as not connected and can connect it
 * again, and nothing that needs the account (deleting a shop, say) waits on it. Only that account is unlinked:
 * if the seller connected another one meanwhile, it stays. Returns whether it unlinked.
 */
export async function forgetGoneAccount(userId, accountId) {
  if (typeof userId !== "string" || !userId || typeof accountId !== "string" || !accountId) return false;
  const { count } = await prisma.user.updateMany({ where: { id: userId, stripeAccountId: accountId }, data: { stripeAccountId: null } });
  if (count) console.warn(`Stripe account ${accountId} is gone; unlinked from user ${userId}`);
  return count > 0;
}

/** For a Stripe call that failed with error: when the account is gone, unlinks it and returns true. */
export async function unlinkIfGone(error, stripe, userId, accountId) {
  if (!accountGoneError(error)) return false;
  if (!(await connectedAccountGone(stripe, accountId))) return false;
  await forgetGoneAccount(userId, accountId);
  return true;
}

/** A connected account that left the platform (account.application.deauthorized): unlinked from whoever had it. */
export async function forgetDeauthorizedAccount(accountId) {
  if (typeof accountId !== "string" || !accountId) return 0;
  const { count } = await prisma.user.updateMany({ where: { stripeAccountId: accountId }, data: { stripeAccountId: null } });
  if (count) console.warn(`Stripe account ${accountId} left the platform; unlinked`);
  return count;
}
