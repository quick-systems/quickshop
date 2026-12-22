// Keys for the read-only Network REST API (/api/v1). They live in the credentials table next to plugin keys but
// are a different kind of key: they start with "qsa_" (plugin keys are 64 hex characters, so they never do) and
// their hash is SHA-256 over a domain tag plus the key, where a plugin key's hash is SHA-256 over the key alone.
// A plugin key therefore never matches an API key row and an API key never matches a plugin key row, whichever
// endpoint it is sent to, without any change to the plugin's key lookup.
import { createHash, randomBytes } from "node:crypto";

import { prisma } from "@/lib/prisma";
import { featureCheck, planDenied } from "@/lib/entitlements";
import { PLAN_FIELDS } from "@/lib/plans";
import { sameKeyHash } from "@/lib/plugin-keys";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { API_REQUESTS_PER_MINUTE } from "@/lib/api-limits";

export const API_KEY_PREFIX = "qsa_";
// Shown in the dashboard to tell keys apart: the "qsa_" marker plus 8 characters of the secret.
export const API_KEY_PREFIX_LENGTH = API_KEY_PREFIX.length + 8;
export { API_REQUESTS_PER_MINUTE, MAX_API_KEYS } from "@/lib/api-limits";

const API_KEY = /^qsa_[0-9a-f]{64}$/;

/** Prisma filters that keep the two kinds of key apart in lists and counts. */
export const API_KEY_WHERE = Object.freeze({ keyPrefix: { startsWith: API_KEY_PREFIX } });
export const PLUGIN_KEY_WHERE = Object.freeze({ NOT: { keyPrefix: { startsWith: API_KEY_PREFIX } } });

export const isApiKeyRow = (row) => typeof row?.keyPrefix === "string" && row.keyPrefix.startsWith(API_KEY_PREFIX);

export function hashApiKey(key) {
  return createHash("sha256").update(`quickshop-api-key:${String(key)}`, "utf8").digest("hex");
}

export function newApiKey() {
  const key = `${API_KEY_PREFIX}${randomBytes(32).toString("hex")}`;
  return { key, keyHash: hashApiKey(key), keyPrefix: key.slice(0, API_KEY_PREFIX_LENGTH) };
}

/** The key from "Authorization: Bearer qsa_...", or null when the header is missing or not an API key. */
export function bearerKey(request) {
  const header = String(request.headers.get("authorization") ?? "");
  const match = header.match(/^Bearer\s+(\S+)$/i);
  return match && API_KEY.test(match[1]) ? match[1] : null;
}

const apiError = (message, status, extra) => Response.json({ error: true, message, ...extra }, { status });

/**
 * Authenticates a /api/v1 request. Returns { auth } with the key's owner and scope, or { error } with the
 * response to send. The owner's plan is read on every request, so a key stops working (403 plan_feature) the
 * moment the plan no longer includes API access, and works again after an upgrade. Each key has its own rate
 * limit.
 */
export async function authApiRequest(request, db = prisma) {
  const key = bearerKey(request);
  if (!key) {
    return { error: apiError("Send an API key as Authorization: Bearer qsa_...", 401, { code: "unauthorized" }) };
  }

  const keyHash = hashApiKey(key);
  const credential = await db.credential.findUnique({
    where: { keyHash },
    select: { id: true, userId: true, shopId: true, keyHash: true, keyPrefix: true, user: { select: { deletedAt: true, ...PLAN_FIELDS } } },
  });
  if (!sameKeyHash(keyHash, credential?.keyHash) || !isApiKeyRow(credential) || !credential.user || credential.user.deletedAt) {
    return { error: apiError("Invalid API key", 401, { code: "unauthorized" }) };
  }

  const denied = featureCheck(credential.user, "apiAccess");
  if (denied) return { error: planDenied(denied) };

  const limit = await rateLimit(`api-v1:${credential.id}`, API_REQUESTS_PER_MINUTE, 60);
  if (!limit.ok) return { error: tooMany(limit.retryAfter) };

  // Last used is a hint for the dashboard, so it never holds up or fails the request.
  db.credential.update({ where: { id: credential.id }, data: { lastUsedAt: new Date() } }).catch(() => {});

  return { auth: { credentialId: credential.id, userId: credential.userId, shopId: credential.shopId ?? null } };
}

/** Stores an API key may read: the ones its owner owns (not ones they are only on the team of), within its scope. */
export function apiShopWhere(auth) {
  return { ownerId: auth.userId, ...(auth.shopId ? { id: auth.shopId } : {}) };
}

/** One store the key may read, or null (answer 404, the same as a store that does not exist). */
export function apiShop(auth, shopId, select = { id: true, name: true, currency: true }, db = prisma) {
  if (typeof shopId !== "string" || !shopId || (auth.shopId && auth.shopId !== shopId)) return Promise.resolve(null);
  return db.shop.findFirst({ where: { id: shopId, ...apiShopWhere(auth) }, select });
}

export const apiNotFound = () => apiError("No store with that id for this key", 404, { code: "not_found" });
export const apiBadRequest = (message) => apiError(message, 400, { code: "bad_request" });

/**
 * The since filter of the orders endpoint: an ISO 8601 date or time, or unix seconds. Undefined when absent,
 * null when it does not parse.
 */
export function parseSince(raw) {
  if (raw == null || raw === "") return undefined;
  const text = String(raw).trim();
  const date = /^\d{1,12}$/.test(text) ? new Date(Number(text) * 1000) : /^\d{4}-\d{2}-\d{2}/.test(text) ? new Date(text) : null;
  return date && Number.isFinite(date.getTime()) ? date : null;
}

const unix = (date) => (date ? Math.floor(new Date(date).getTime() / 1000) : null);

/** An order as the API shows it. Buyer emails are never part of it. */
export function apiOrder(order) {
  return {
    id: order.id,
    product_id: order.productId ?? null,
    product: order.productName,
    items: Array.isArray(order.items) ? order.items : [],
    nickname: order.nickname ?? null,
    price: Number(order.price),
    discount: order.discountAmount == null ? null : Number(order.discountAmount),
    currency: order.currency,
    delivered: Boolean(order.delivered),
    delivered_at: unix(order.deliveredAt),
    refunded_at: unix(order.refundedAt),
    disputed: Boolean(order.disputeId),
    created_at: unix(order.createdAt),
  };
}

export const API_ORDER_FIELDS = Object.freeze({
  id: true,
  productId: true,
  productName: true,
  items: true,
  nickname: true,
  price: true,
  discountAmount: true,
  currency: true,
  delivered: true,
  deliveredAt: true,
  refundedAt: true,
  disputeId: true,
  createdAt: true,
});

/** The sales days parameter: whole days from 1 to the plan's report history, 30 when absent; null when invalid. */
export function salesDays(raw, maxDays) {
  if (raw == null || raw === "") return Math.min(30, maxDays);
  if (!/^\d{1,4}$/.test(String(raw))) return null;
  const days = Number(raw);
  return days >= 1 && days <= maxDays ? days : null;
}
