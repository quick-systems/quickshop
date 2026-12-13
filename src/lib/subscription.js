import { getStripe } from "@/lib/stripe";
import { PRO_PRICE_MONTHLY } from "@/lib/config";
import { PRO_LOOKUP_KEY as LOOKUP_KEY } from "@/lib/pro-plan";

let cachedPriceId = null;

export async function getProPriceId() {
  if (process.env.STRIPE_PRO_PRICE_ID) return process.env.STRIPE_PRO_PRICE_ID;
  if (cachedPriceId) return cachedPriceId;

  const stripe = getStripe();

  const existing = await stripe.prices.list({ lookup_keys: [LOOKUP_KEY], active: true, limit: 1 });
  if (existing.data[0]) {
    cachedPriceId = existing.data[0].id;
    return cachedPriceId;
  }

  const price = await stripe.prices.create({
    unit_amount: Math.round(PRO_PRICE_MONTHLY * 100),
    currency: "usd",
    recurring: { interval: "month" },
    lookup_key: LOOKUP_KEY,
    product_data: { name: "quickshop Pro" },
  });
  cachedPriceId = price.id;
  console.log(`Created quickshop Pro price ${price.id} - set STRIPE_PRO_PRICE_ID to pin it.`);
  return cachedPriceId;
}

let cachedPortalConfig = null;

export async function getPortalConfigId() {
  if (process.env.STRIPE_PORTAL_CONFIG_ID) return process.env.STRIPE_PORTAL_CONFIG_ID;
  if (cachedPortalConfig) return cachedPortalConfig;

  const config = await getStripe().billingPortal.configurations.create({
    business_profile: { headline: "quickshop Pro" },
    features: {
      subscription_cancel: { enabled: true, mode: "at_period_end" },
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      customer_update: { enabled: true, allowed_updates: ["name", "email", "address", "tax_id"] },
    },
  });
  cachedPortalConfig = config.id;
  return config.id;
}
