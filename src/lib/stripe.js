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

export { PLATFORM_FEE_PERCENT };

export function getBaseUrl() {
  return (process.env.NEXTAUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}
