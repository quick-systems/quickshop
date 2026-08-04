import Stripe from "stripe";

import { PLATFORM_FEE_PERCENT } from "@/lib/config";

let client = null;

/**
 * Server-side Stripe client. Throws a readable error instead of a cryptic
 * "apiKey is required" when the env var is missing.
 */
export function getStripe() {
  if (client) return client;

  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    throw new Error("STRIPE_SECRET_KEY is not set. Add it to .env.local to enable payments.");
  }

  client = new Stripe(key);
  return client;
}

export function isStripeConfigured() {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

/** True when at least one webhook signing secret is configured. */
export function isWebhookConfigured() {
  return Boolean(process.env.STRIPE_WEBHOOK_SECRET || process.env.STRIPE_WEBHOOK_SECRET_CONNECT);
}

/**
 * Verifies a webhook payload against every configured signing secret.
 *
 * Stripe allows one endpoint for the platform account and one for connected
 * accounts, and each has its own signing secret. Both point at
 * /api/webhooks/stripe, so a delivery can be signed with either: platform
 * events (the Pro subscription lifecycle) carry `STRIPE_WEBHOOK_SECRET`, while
 * connected-account events (storefront orders, which are direct charges) carry
 * `STRIPE_WEBHOOK_SECRET_CONNECT`. Trying both keeps verification strict - the
 * payload still has to match a real secret, we just do not know in advance
 * which endpoint delivered it.
 */
export function constructWebhookEvent(payload, signature) {
  const secrets = [
    process.env.STRIPE_WEBHOOK_SECRET,
    process.env.STRIPE_WEBHOOK_SECRET_CONNECT,
  ].filter(Boolean);
  if (!secrets.length) throw new Error("No Stripe webhook signing secret is set.");

  let lastError;
  for (const secret of secrets) {
    try {
      return getStripe().webhooks.constructEvent(payload, signature, secret);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

export { PLATFORM_FEE_PERCENT };

export function getBaseUrl() {
  return (process.env.NEXTAUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}
