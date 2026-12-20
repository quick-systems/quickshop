import { signCheckoutMetadata } from '../../src/lib/checkout-proof.js';

// The webhook tests load their routes with this Stripe key, so this signs like the checkout route there.
export const SIGNING_ENV = { STRIPE_SECRET_KEY: 'sk_test_fixture' };

export const nowSeconds = () => Math.floor(Date.now() / 1000);

/** The created time and metadata of a checkout quickshop opened, signed like the checkout route signs it. */
export function quickshopCheckout(metadata, { created = nowSeconds(), fee = '0' } = {}) {
  return { created, metadata: signCheckoutMetadata({ fee_amount: fee, ...metadata }, { now: created * 1000, env: SIGNING_ENV }) };
}

const missing = (kind, id) => Object.assign(new Error(`No such ${kind}: '${id}'`), { statusCode: 404, code: 'resource_missing' });

/**
 * What Stripe shows about the payments of those checkouts: the platform fee on each payment intent and
 * the application fee this platform collected for it. A payment the test did not charge does not exist.
 */
export function platformFees() {
  const intents = new Map();
  const fees = new Map();
  return {
    intents,
    fees,
    /**
     * A payment on `account` carrying `fee`; `collector: 'other'` puts the fee on another Connect platform.
     * Stripe creates the fee a moment after the charge: the first `lag` reads show the charge without it.
     */
    charge(paymentIntentId, { fee = 0, account, collector = 'platform', lag = 0 } = {}) {
      const feeId = fee > 0 ? `fee_${paymentIntentId}` : null;
      intents.set(paymentIntentId, {
        lag,
        intent: {
          id: paymentIntentId,
          application_fee_amount: fee > 0 ? fee : null,
          latest_charge: { id: `ch_${paymentIntentId}`, receipt_url: `https://pay.stripe.com/receipts/${paymentIntentId}`, application_fee: feeId },
        },
      });
      if (feeId && collector === 'platform') fees.set(feeId, { id: feeId, account, amount: fee });
    },
    paymentIntents: {
      retrieve: async (id) => {
        const entry = intents.get(id);
        if (!entry) throw missing('payment_intent', id);
        const intent = structuredClone(entry.intent);
        if (entry.lag > 0) {
          entry.lag--;
          intent.latest_charge.application_fee = null;
        }
        return intent;
      },
    },
    applicationFees: {
      retrieve: async (id) => {
        const fee = fees.get(id);
        if (!fee) throw missing('application_fee', id);
        return { ...fee };
      },
    },
  };
}
