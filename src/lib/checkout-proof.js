import { Buffer } from "node:buffer";
import { createHmac, timingSafeEqual } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";

// A seller owns their Stripe account and can open a Checkout Session on it with any metadata. Its events
// reach quickshop through Connect like ours do, so metadata alone never proves that quickshop opened the
// checkout or that the platform fee was charged. Quickshop signs the metadata of every checkout it opens,
// and before an order is recorded Stripe itself has to show the signed fee on the payment, collected by
// this platform.

export const CHECKOUT_SIGNATURE = "qs_sig";
export const CHECKOUT_SIGNED_AT = "qs_at";

const VERSION = "v1";
const SIGNED_FIELDS = new Set(["shop_id", "nickname", "fee_amount", "code_id", "code_reserved", "stock_hold", CHECKOUT_SIGNED_AT]);
const CART_FIELD = /^items(_\d{1,2})?$/;
// Stripe stamps the session when quickshop creates it, right after signing; a copied signature on a session
// opened later does not match.
const SIGNED_AT_SLACK_SECONDS = 10 * 60;

// Sessions opened before signing shipped live for 31 minutes (and a delayed payment method can confirm a few
// days later). An unsigned session counts only when Stripe created it before signing went live (the signing
// release was serving from 2026-12-20 16:55 UTC; 17:00 leaves its rollout a margin) and the payment arrives
// before UNSIGNED_CHECKOUTS_BEFORE, and even then only when Stripe shows this platform's fee for the seller's
// plan. A seller cannot open one today: Stripe sets `created` itself.
export const UNSIGNED_CHECKOUTS_OPENED_BEFORE = Date.UTC(2026, 11, 20, 17, 0, 0) / 1000;
export const UNSIGNED_CHECKOUTS_BEFORE = Date.UTC(2026, 11, 27) / 1000;

function legacyUnsigned(meta, created, now) {
  return !meta[CHECKOUT_SIGNATURE] && Number(created) < UNSIGNED_CHECKOUTS_OPENED_BEFORE && now / 1000 < UNSIGNED_CHECKOUTS_BEFORE;
}

const keyFrom = (root) => (root ? createHmac("sha256", String(root)).update("quickshop checkout metadata v1").digest() : null);

function signingKey(env = process.env) {
  return keyFrom(env.CHECKOUT_SIGNING_SECRET || env.STRIPE_SECRET_KEY);
}

// Checkouts stay open for up to 24 hours and a delayed payment method confirms days later, so a key change
// must not orphan them: the key derived from STRIPE_SECRET_KEY still verifies after a dedicated secret is
// set, and CHECKOUT_SIGNING_SECRET_PREVIOUS (the old secret, or the old Stripe key it was derived from)
// verifies after a change. Only the current key signs.
function verifyingKeys(env = process.env) {
  const roots = [env.CHECKOUT_SIGNING_SECRET || env.STRIPE_SECRET_KEY, env.STRIPE_SECRET_KEY, env.CHECKOUT_SIGNING_SECRET_PREVIOUS];
  return [...new Set(roots.filter(Boolean).map(String))].map(keyFrom);
}

function signedPayload(meta) {
  const keys = Object.keys(meta)
    .filter((key) => SIGNED_FIELDS.has(key) || CART_FIELD.test(key))
    .sort();
  return JSON.stringify(keys.map((key) => [key, String(meta[key])]));
}

function digest(key, meta) {
  return createHmac("sha256", key).update(signedPayload(meta)).digest("hex");
}

/** The metadata with the time and signature added. Without a key it is returned unsigned. */
export function signCheckoutMetadata(meta, { now = Date.now(), env = process.env } = {}) {
  const key = signingKey(env);
  if (!key) return meta;
  const stamped = { ...meta, [CHECKOUT_SIGNED_AT]: String(Math.floor(now / 1000)) };
  return { ...stamped, [CHECKOUT_SIGNATURE]: `${VERSION}.${digest(key, stamped)}` };
}

/** True when quickshop signed this metadata and the session was created when it was signed. */
export function checkoutSignatureValid(meta, sessionCreated, { env = process.env } = {}) {
  const keys = verifyingKeys(env);
  const signature = meta?.[CHECKOUT_SIGNATURE];
  if (!keys.length || typeof signature !== "string" || !signature.startsWith(`${VERSION}.`)) return false;
  const signedAt = Number(meta[CHECKOUT_SIGNED_AT]);
  const created = Number(sessionCreated);
  if (!Number.isInteger(signedAt) || !Number.isFinite(created) || Math.abs(created - signedAt) > SIGNED_AT_SLACK_SECONDS) return false;
  const given = Buffer.from(signature.slice(VERSION.length + 1), "hex");
  return keys.some((key) => {
    const expected = Buffer.from(digest(key, meta), "hex");
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

/** Cheap first check, before any lookup: signed by quickshop, or old enough to predate signing. */
export function checkoutMayBeQuickshop(session, { env = process.env, now = Date.now() } = {}) {
  const meta = session?.metadata ?? {};
  if (checkoutSignatureValid(meta, session?.created, { env })) return true;
  return legacyUnsigned(meta, session?.created, now);
}

// Stripe creates the application fee a few seconds after the charge (2 to 3 s in test mode), and the
// checkout event can arrive before it. A payment that carries a platform fee always gets one, so a
// missing fee means "not yet": look again for a few seconds, then let the webhook fail so Stripe retries.
export const FEE_WAITS_MS = [1500, 2000, 2500];

const idOf = (value) => (typeof value === "string" ? value : value?.id ?? null);

const notStripeObject = (error) =>
  error?.statusCode === 404 || error?.code === "resource_missing" || error?.raw?.code === "resource_missing";

/**
 * Whether a paid checkout on a seller's account is a quickshop order, and the platform fee Stripe shows for it.
 * feePercent is the seller's plan fee, used only for checkouts opened before signing shipped.
 * Returns { ok: true, fee } or { ok: false, reason }. A Stripe outage throws, so the webhook is retried.
 */
export async function verifyCheckoutPayment(stripe, { session, account, paymentIntentId, feePercent, env = process.env, waits = FEE_WAITS_MS, now = Date.now() }) {
  const meta = session?.metadata ?? {};
  const signed = checkoutSignatureValid(meta, session?.created, { env });
  const legacy = !signed && legacyUnsigned(meta, session?.created, now);
  if (!signed && !legacy) return { ok: false, reason: "not signed by quickshop" };

  let expected;
  if (signed) {
    if (typeof meta.fee_amount !== "string" || !/^\d{1,12}$/.test(meta.fee_amount)) return { ok: false, reason: "no signed fee" };
    expected = Number(meta.fee_amount);
  } else {
    const percent = Number(feePercent);
    if (!Number.isFinite(percent) || percent < 0) return { ok: false, reason: "no fee for the plan" };
    expected = Math.round((Number(session?.amount_total ?? 0) * percent) / 100);
  }

  const readIntent = () => stripe.paymentIntents.retrieve(paymentIntentId, { expand: ["latest_charge"] }, { stripeAccount: account });
  let intent = await readIntent();
  const fee = Number(intent?.application_fee_amount ?? 0);
  if (signed ? fee !== expected : fee < expected) return { ok: false, reason: `platform fee ${fee}, expected ${expected}`, intent };
  if (fee === 0) return { ok: true, fee, intent };

  // Any Connect platform the seller joins can put a fee on their payments; only a fee this platform holds counts.
  let feeId = idOf(intent?.latest_charge?.application_fee);
  for (const wait of waits) {
    if (feeId) break;
    await sleep(wait);
    intent = await readIntent();
    feeId = idOf(intent?.latest_charge?.application_fee);
  }
  if (!feeId) throw new Error(`the platform fee of ${paymentIntentId} is not there yet`);
  try {
    const collected = await stripe.applicationFees.retrieve(feeId);
    if (idOf(collected?.account) !== account) return { ok: false, reason: "the fee is for another account", intent };
  } catch (error) {
    if (notStripeObject(error)) return { ok: false, reason: "the fee belongs to another platform", intent };
    throw error;
  }
  return { ok: true, fee, intent };
}
