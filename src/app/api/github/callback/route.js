import { prisma } from "@/lib/prisma";
import { requireUser, fail } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";
import { createGithub } from "@/lib/github";
import { sealToken } from "@/lib/github-connection";
import {
  STATE_COOKIE,
  STATE_TTL,
  appOrigin,
  clearStateCookie,
  hasScope,
  oauthConfig,
  readCookie,
  redirectTo,
  secureCookies,
  submissionsEnabled,
  verifyState,
} from "@/lib/github-oauth";
import { eventRow } from "@/lib/theme-submissions";

export const dynamic = "force-dynamic";

const CODE = /^[A-Za-z0-9_-]{1,100}$/;

export async function GET(request) {
  if (!submissionsEnabled()) return fail("Not found", 404);

  const origin = appOrigin(request);
  const cleared = clearStateCookie({ secure: secureCookies() });
  const back = (path, result) => redirectTo(`${origin}${path}?github=${result}`, [cleared]);

  const { user, error } = await requireUser();
  if (error) return back("/app/account", "signin");

  const config = oauthConfig();
  if (!config) return back("/app/account", "unavailable");

  const params = new URL(request.url).searchParams;
  const checked = verifyState({
    state: params.get("state"),
    cookie: readCookie(request, STATE_COOKIE),
    userId: user.id,
    secret: config.secret,
  });
  if (!checked.ok) return back("/app/account", "invalid");

  const fresh = await rateLimit(`github:state:${checked.nonce}`, 1, STATE_TTL + 60, { failClosed: true });
  if (!fresh.ok) return back(checked.returnTo, "invalid");

  const denied = params.get("error");
  if (denied) return back(checked.returnTo, denied === "access_denied" ? "denied" : "error");

  const code = params.get("code");
  if (!code || !CODE.test(code)) return back(checked.returnTo, "error");

  let token;
  let profile;
  try {
    const exchanged = await createGithub().exchangeCode({
      clientId: config.clientId,
      clientSecret: config.clientSecret,
      code,
      redirectUri: config.redirectUri,
    });
    token = exchanged.accessToken;
    profile = await createGithub({ token }).getUser();
    profile.scopes = profile.scopes ?? exchanged.scopes;
  } catch (err) {
    console.error(`GitHub connect failed for ${user.id}: ${err?.code ?? "error"} ${err?.status ?? ""}`.trim());
    return back(checked.returnTo, err?.code === "rate_limited" ? "busy" : "error");
  }

  if (!hasScope(profile.scopes)) {
    try {
      await createGithub().revokeGrant({ clientId: config.clientId, clientSecret: config.clientSecret, accessToken: token });
    } catch {
      console.error(`GitHub grant revoke failed for ${user.id}`);
    }
    return back(checked.returnTo, "scope");
  }

  const fields = {
    githubUserId: profile.id,
    githubLogin: profile.login.slice(0, 100),
    ...sealToken(user.id, token),
    scopes: String(profile.scopes ?? "").slice(0, 200),
    revokedAt: null,
  };
  await prisma.githubConnection.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...fields },
    update: fields,
  });
  await prisma.themeEvent.create({
    data: eventRow({ actorId: user.id, action: "github_connected", detail: { login: fields.githubLogin } }),
  });

  return back(checked.returnTo, "connected");
}
