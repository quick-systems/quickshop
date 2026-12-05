import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

import { secretBoxReady } from "@/lib/secret-box";

export const STATE_COOKIE = "qs_github_oauth";
export const STATE_TTL = 600;
export const GITHUB_SCOPE = "public_repo";
export const GITHUB_AUTHORIZE_URL = "https://github.com/login/oauth/authorize";

const NONCE = /^[A-Za-z0-9_-]{32}$/;
const MAC = /^[A-Za-z0-9_-]{43}$/;
const RETURN_PATHS = [/^\/app\/account$/, /^\/app\/themes\/editor\/[a-z0-9]{8,40}$/i, /^\/app\/themes\/submissions$/];
const DEFAULT_RETURN = "/app/account";

export function submissionsEnabled(env = process.env) {
  return !/^(0|false|no|off)$/i.test(String(env.THEME_SUBMISSIONS_ENABLED ?? "").trim());
}

function redirectUriOk(value) {
  try {
    const url = new URL(value);
    if (url.username || url.password || url.hash) return false;
    if (url.protocol === "https:") return true;
    return url.protocol === "http:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1");
  } catch {
    return false;
  }
}

export function oauthConfig(env = process.env) {
  const clientId = String(env.GITHUB_OAUTH_CLIENT_ID ?? "").trim();
  const clientSecret = String(env.GITHUB_OAUTH_CLIENT_SECRET ?? "").trim();
  const redirectUri = String(env.GITHUB_OAUTH_REDIRECT_URI ?? "").trim();
  const secret = String(env.NEXTAUTH_SECRET ?? "");
  if (!clientId || !clientSecret || !redirectUriOk(redirectUri) || secret.length < 16 || !secretBoxReady(env)) return null;
  return { clientId, clientSecret, redirectUri, secret };
}

export function safeReturnPath(value) {
  return typeof value === "string" && RETURN_PATHS.some((pattern) => pattern.test(value)) ? value : DEFAULT_RETURN;
}

function mac(secret, userId, nonce, expires, target) {
  return createHmac("sha256", secret).update(`github-oauth\n${userId}\n${nonce}\n${expires}\n${target}`).digest("base64url");
}

export function createState(userId, { secret, returnTo, now = Date.now() } = {}) {
  if (!userId || !secret) throw new Error("Cannot create an OAuth state without a user and a secret");
  const nonce = randomBytes(24).toString("base64url");
  const expires = Math.floor(now / 1000) + STATE_TTL;
  const target = Buffer.from(safeReturnPath(returnTo), "utf8").toString("base64url");
  return `${nonce}.${expires}.${target}.${mac(secret, userId, nonce, expires, target)}`;
}

function sameText(a, b) {
  const left = Buffer.from(String(a), "utf8");
  const right = Buffer.from(String(b), "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}

export function verifyState({ state, cookie, userId, secret, now = Date.now() }) {
  if (typeof state !== "string" || !state || state.length > 300) return { ok: false, reason: "missing_state" };
  if (typeof cookie !== "string" || !cookie) return { ok: false, reason: "missing_cookie" };
  if (!sameText(state, cookie)) return { ok: false, reason: "mismatch" };
  const parts = state.split(".");
  if (parts.length !== 4) return { ok: false, reason: "malformed" };
  const [nonce, expiresText, target, signature] = parts;
  if (!NONCE.test(nonce) || !/^\d{1,12}$/.test(expiresText) || !/^[A-Za-z0-9_-]{1,200}$/.test(target) || !MAC.test(signature)) {
    return { ok: false, reason: "malformed" };
  }
  if (!userId || !secret || !sameText(signature, mac(secret, userId, nonce, expiresText, target))) return { ok: false, reason: "wrong_user" };
  const expires = Number(expiresText);
  if (expires * 1000 <= now || expires * 1000 > now + (STATE_TTL + 60) * 1000) return { ok: false, reason: "expired" };
  let returnTo = DEFAULT_RETURN;
  try {
    returnTo = safeReturnPath(Buffer.from(target, "base64url").toString("utf8"));
  } catch {
    returnTo = DEFAULT_RETURN;
  }
  return { ok: true, nonce, returnTo };
}

export function authorizeUrl({ clientId, redirectUri, state }) {
  const url = new URL(GITHUB_AUTHORIZE_URL);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("scope", GITHUB_SCOPE);
  url.searchParams.set("state", state);
  url.searchParams.set("allow_signup", "true");
  return url.toString();
}

export function stateCookie(value, { secure, maxAge = STATE_TTL } = {}) {
  const parts = [`${STATE_COOKIE}=${value}`, "Path=/api/github", "HttpOnly", "SameSite=Lax", `Max-Age=${maxAge}`];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export function clearStateCookie({ secure } = {}) {
  return stateCookie("", { secure, maxAge: 0 });
}

export function readCookie(request, name) {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
  }
  return null;
}

export function hasScope(scopes, wanted = GITHUB_SCOPE) {
  const list = String(scopes ?? "")
    .split(/[\s,]+/)
    .map((scope) => scope.trim())
    .filter(Boolean);
  return list.includes(wanted);
}

export function appOrigin(request, env = process.env) {
  try {
    return new URL(env.NEXTAUTH_URL).origin;
  } catch {
    return new URL(request.url).origin;
  }
}

export function secureCookies(env = process.env) {
  return String(env.NEXTAUTH_URL ?? "").startsWith("https://") || String(env.GITHUB_OAUTH_REDIRECT_URI ?? "").startsWith("https://");
}

export function redirectTo(location, cookies = []) {
  const headers = new Headers({ Location: location, "Cache-Control": "no-store" });
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return new Response(null, { status: 303, headers });
}
