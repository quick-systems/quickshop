import crypto from "crypto";
import { cookies } from "next/headers";

const COOKIE = "qs_admin";

/** Eight hours. Long enough for a working session, short enough to expire. */
const TTL_MS = 8 * 60 * 60 * 1000;

/** Admin is off unless a password is configured. */
export const isAdminConfigured = () => Boolean(process.env.ADMIN_PASSWORD);

const password = () => process.env.ADMIN_PASSWORD ?? "";

let warnedFallback = false;

function signingKey() {
  const dedicated = process.env.ADMIN_SESSION_SECRET;
  if (dedicated) return dedicated;
  if (!warnedFallback) {
    warnedFallback = true;
    console.warn("ADMIN_SESSION_SECRET is not set, so the admin cookie is signed with ADMIN_PASSWORD. Set a separate random ADMIN_SESSION_SECRET.");
  }
  return password();
}

/** `expiry.hmac(expiry)`. The HMAC is what makes the expiry unforgeable. */
function sign(expiresAt) {
  const mac = crypto.createHmac("sha256", signingKey()).update(String(expiresAt)).digest("hex");
  return `${expiresAt}.${mac}`;
}

function safeEqual(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

/** Whether a submitted password is the configured one. */
export function checkPassword(input) {
  if (!isAdminConfigured()) return false;
  if (typeof input !== "string" || input.length === 0) return false;
  return safeEqual(input, password());
}

/** Verifies a cookie value: well-formed, unexpired, and signed by this secret. */
export function verifyToken(token) {
  if (!isAdminConfigured() || typeof token !== "string") return false;

  const [expiresAt, mac] = token.split(".");
  if (!expiresAt || !mac) return false;

  const expiry = Number(expiresAt);
  if (!Number.isFinite(expiry) || expiry < Date.now()) return false;

  const expected = crypto.createHmac("sha256", signingKey()).update(expiresAt).digest("hex");
  // Both are hex of the same length, so this cannot throw on length mismatch.
  if (mac.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expected));
}

/** The cookie to set after a correct password. */
export function sessionCookie() {
  const expiresAt = Date.now() + TTL_MS;
  return {
    name: COOKIE,
    value: sign(expiresAt),
    options: {
      httpOnly: true,
      sameSite: "lax",
      // Set only over TLS in production; a local http dev server still works.
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: Math.floor(TTL_MS / 1000),
    },
  };
}

export const COOKIE_NAME = COOKIE;

/** Whether this request carries a valid admin cookie. Server components only. */
export async function isAdmin() {
  const jar = await cookies();
  return verifyToken(jar.get(COOKIE)?.value);
}
