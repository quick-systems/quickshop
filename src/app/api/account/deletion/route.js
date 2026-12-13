import { requireUser, ok, fail } from "@/lib/api";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { sameOrigin } from "@/lib/same-origin";
import { getStripe, isStripeConfigured } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import { finishGithubRevoke, prepareGithubRevoke } from "@/lib/github-revoke";
import {
  confirmationPhrase,
  deletionBlockers,
  deletionWarnings,
  detachStripeAccount,
  discordAccountsFor,
  discordApps,
  executeDeletion,
  recentLogin,
  recordDeletionFailure,
  recordDiscordRevocation,
  refreshSubscriptionStatus,
  revokeDiscordTokens,
} from "@/lib/account-deletion";

export const dynamic = "force-dynamic";

const VIA = "quickshop";
const REAUTH = "Sign in again with Discord to confirm it is you, then delete within 10 minutes.";
const BLOCKED = "Resolve the items below before deleting your account.";

async function revokeAfterDeletion(accounts, readError) {
  const failed = (cause) => ({ at: new Date().toISOString(), results: [{ status: "failed", reason: String(cause?.name || "error").slice(0, 60) }] });
  if (readError) return failed(readError);
  try {
    return await revokeDiscordTokens(accounts, discordApps());
  } catch (cause) {
    return failed(cause);
  }
}

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;
  if (isStripeConfigured()) await refreshSubscriptionStatus(user.id, getStripe());
  return ok({ blockers: await deletionBlockers(user.id), warnings: await deletionWarnings(user.id), phrase: confirmationPhrase(user) });
}

export async function POST(request) {
  if (!sameOrigin(request)) return fail("Cross-site request blocked", 403);

  const { user, error } = await requireUser();
  if (error) return error;

  const limit = await rateLimit(`account-deletion:${user.id}`, 10, 600, { failClosed: true });
  if (!limit.ok) return tooMany(limit.retryAfter);

  let body = null;
  try {
    body = await request.json();
  } catch {
    body = null;
  }

  const phrase = confirmationPhrase(user);
  if (typeof body?.confirm !== "string" || body.confirm !== phrase) {
    return fail(`Type ${phrase} to confirm`, 422);
  }

  if (!(await recentLogin(request, user.id))) {
    return Response.json({ error: true, reauth: true, message: REAUTH }, { status: 403 });
  }

  if (isStripeConfigured()) await refreshSubscriptionStatus(user.id, getStripe());
  const blockers = await deletionBlockers(user.id);
  if (blockers.length) return Response.json({ error: true, message: BLOCKED, blockers }, { status: 409 });

  let discordAccounts = null;
  let discordReadError = null;
  try {
    discordAccounts = await discordAccountsFor(user.id);
  } catch (revokeError) {
    discordReadError = revokeError;
  }

  const githubRevoke = await prepareGithubRevoke(prisma, user.id);

  let result;
  try {
    result = await executeDeletion(user.id, VIA, { at: new Date().toISOString(), status: "pending" });
  } catch (deleteError) {
    console.error("account deletion failed:", deleteError?.message || deleteError);
    await recordDeletionFailure(user.id, VIA, deleteError, null);
    return fail("Your account could not be deleted. Nothing was removed, please try again.", 500);
  }

  if (result?.status === "blocked") {
    return Response.json({ error: true, message: BLOCKED, blockers: result.blockers ?? [] }, { status: 409 });
  }
  if (result?.status === "ok" || result?.status === "already_deleted") {
    const discord = await revokeAfterDeletion(discordAccounts, discordReadError);
    if (result.deletionId) await recordDiscordRevocation(result.deletionId, discord);
    const github = await finishGithubRevoke(githubRevoke);
    const stripe = result.status === "ok" && isStripeConfigured()
      ? await detachStripeAccount(user.stripeAccountId, getStripe())
      : "none";
    return ok({ deleted: true, status: result.status, discord: discord?.results ?? [], stripe, github });
  }
  return fail("Not signed in", 401);
}
