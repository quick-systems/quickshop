import { requireUser, fail } from "@/lib/api";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import {
  authorizeUrl,
  createState,
  oauthConfig,
  redirectTo,
  secureCookies,
  stateCookie,
  submissionsEnabled,
} from "@/lib/github-oauth";

export const dynamic = "force-dynamic";

export async function GET(request) {
  if (!submissionsEnabled()) return fail("Not found", 404);
  if (request.headers.get("sec-fetch-site") === "cross-site") return fail("Start connecting GitHub from your quickshop account page", 403);

  const { user, error } = await requireUser();
  if (error) return error;

  const config = oauthConfig();
  if (!config) return fail("GitHub connection is not configured", 503);

  const limit = await rateLimit(`github:connect:${user.id}`, 10, 600);
  if (!limit.ok) return tooMany(limit.retryAfter);

  const returnTo = new URL(request.url).searchParams.get("returnTo");
  const state = createState(user.id, { secret: config.secret, returnTo });
  return redirectTo(authorizeUrl({ clientId: config.clientId, redirectUri: config.redirectUri, state }), [
    stateCookie(state, { secure: secureCookies() }),
  ]);
}
