import crypto from "crypto";
import { getServerSession } from "next-auth";
import { cookies } from "next/headers";

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireThemeAdmin } from "@/lib/theme-admin";

// The admin panel is per person: only a signed-in account with the themes_admin role (the platform admin
// role, granted in admin_roles) can open it, and only after ADMIN_PASSWORD as a second check. The cookie
// names that account, so it is worthless to anyone else and dies with the role. Discord's own two-factor
// login protects the account itself.

const COOKIE = "qs_admin";

const TTL_MS = 8 * 60 * 60 * 1000;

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

const USER_ID = /^[A-Za-z0-9_-]{1,64}$/;

const mac = (expiresAt, userId) => crypto.createHmac("sha256", signingKey()).update(`${expiresAt}.${userId}`).digest("hex");

function sign(expiresAt, userId) {
  return `${expiresAt}.${userId}.${mac(expiresAt, userId)}`;
}

function safeEqual(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function checkPassword(input) {
  if (!isAdminConfigured()) return false;
  if (typeof input !== "string" || input.length === 0) return false;
  return safeEqual(input, password());
}

export function verifyToken(token, userId) {
  if (!isAdminConfigured() || typeof token !== "string" || typeof userId !== "string" || !USER_ID.test(userId)) return false;

  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [expiresAt, owner, given] = parts;
  if (owner !== userId) return false;

  const expiry = Number(expiresAt);
  if (!/^\d{1,16}$/.test(expiresAt) || !Number.isFinite(expiry) || expiry < Date.now()) return false;

  const expected = mac(expiresAt, userId);
  if (given.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

export function sessionCookie(userId) {
  if (typeof userId !== "string" || !USER_ID.test(userId)) throw new Error("An admin cookie needs the admin's user id");
  const expiresAt = Date.now() + TTL_MS;
  return {
    name: COOKIE,
    value: sign(expiresAt, userId),
    options: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: Math.floor(TTL_MS / 1000),
    },
  };
}

export const COOKIE_NAME = COOKIE;

/** The signed-in account when it holds the admin role, else null. */
export async function adminIdentity() {
  const session = await getServerSession(authOptions);
  const result = await requireThemeAdmin(session, { prisma });
  return result.admin ?? null;
}

export async function isAdmin(admin) {
  const identity = admin === undefined ? await adminIdentity() : admin;
  if (!identity?.id) return false;
  const jar = await cookies();
  return verifyToken(jar.get(COOKIE)?.value, identity.id);
}
