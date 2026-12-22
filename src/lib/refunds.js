const FEE_PARAM = "refund_application_fee";

export function chargeHasApplicationFee(charge) {
  if (!charge || typeof charge !== "object") return false;
  const fee = charge.application_fee;
  const feeId = typeof fee === "string" ? fee : fee && typeof fee === "object" ? fee.id : null;
  const amount = Number(charge.application_fee_amount ?? (fee && typeof fee === "object" ? fee.amount : 0) ?? 0);
  return Boolean(feeId) && Number.isFinite(amount) && amount > 0;
}

function missingApplicationFee(error) {
  return error?.param === FEE_PARAM || /no application fee to refund/i.test(String(error?.message ?? ""));
}

export async function chargeFor(stripe, paymentIntentId, stripeAccount) {
  const intent = await stripe.paymentIntents.retrieve(paymentIntentId, { expand: ["latest_charge"] }, { stripeAccount });
  const charge = intent?.latest_charge;
  if (charge && typeof charge === "object") return charge;
  if (typeof charge === "string") return stripe.charges.retrieve(charge, {}, { stripeAccount });
  return null;
}

// The payment already carries refunds for its whole amount: an earlier attempt whose answer was lost,
// or a refund made in the Stripe Dashboard. Pending refunds count, as they do in amount_refunded.
export function chargeFullyRefunded(charge) {
  if (!charge || typeof charge !== "object") return false;
  if (charge.refunded === true) return true;
  const amount = Number(charge.amount);
  const refunded = Number(charge.amount_refunded);
  return Number.isFinite(amount) && amount > 0 && Number.isFinite(refunded) && refunded >= amount;
}

// The idempotency key of one refund attempt. A retry of the same attempt reuses it, so Stripe replays the first
// answer instead of refunding twice. Stripe keeps the first answer for a key even when it is an error, so a new
// attempt after Stripe said no needs a new key, which the dashboard sends as attempt. Without one the key is per order.
const ATTEMPT = /^[A-Za-z0-9_-]{8,64}$/;

export function refundAttemptKey(orderId, attempt) {
  return typeof attempt === "string" && ATTEMPT.test(attempt) ? `order-refund-${orderId}:${attempt}` : `order-refund-${orderId}`;
}

function stillRunning(error) {
  const type = error?.type;
  const code = error?.code ?? error?.raw?.code;
  return type === "StripeIdempotencyError" || code === "idempotency_key_in_use" || code === "lock_timeout";
}

// Whether the refund may have happened even though the call failed: Stripe did not answer, answered with a server
// error, or was still working on the same key. Any other Stripe error is a refusal, so nothing was refunded.
export function refundOutcomeUncertain(error) {
  if (error?.type === "StripeConnectionError" || error?.type === "StripeAPIError" || stillRunning(error)) return true;
  const status = Number(error?.statusCode);
  return !Number.isFinite(status) || status >= 500;
}

// Which key the next try uses. "same" when the request may still be running or was never stored (no answer, rate
// limit, the same key still in use), so Stripe either replays its result or runs it once. "new" otherwise: Stripe keeps
// every answer under its key for at least 24 hours, a server error included, so the old key could only replay the
// failure. A new key never refunds twice: refundPayment first checks the payment, which no longer has anything left
// to refund once a refund went through, and Stripe refuses to refund more than was paid.
export function refundRetry(error) {
  if (error?.type === "StripeConnectionError" || error?.type === "StripeRateLimitError" || stillRunning(error)) return "same";
  return "new";
}

export async function refundPayment(stripe, { paymentIntentId, stripeAccount, idempotencyKey }) {
  const charge = await chargeFor(stripe, paymentIntentId, stripeAccount);
  // Nothing is left to refund, so no new refund is created, whatever key this attempt carries.
  if (chargeFullyRefunded(charge)) return { refund: null, applicationFeeRefunded: false, alreadyRefunded: true };
  const withFee = chargeHasApplicationFee(charge);
  const params = withFee ? { payment_intent: paymentIntentId, [FEE_PARAM]: true } : { payment_intent: paymentIntentId };
  try {
    const refund = await stripe.refunds.create(params, { stripeAccount, idempotencyKey });
    return { refund, applicationFeeRefunded: withFee, alreadyRefunded: false };
  } catch (error) {
    if (!withFee || !missingApplicationFee(error)) throw error;
    const refund = await stripe.refunds.create({ payment_intent: paymentIntentId }, { stripeAccount, idempotencyKey: `${idempotencyKey}:no-fee` });
    return { refund, applicationFeeRefunded: false, alreadyRefunded: false };
  }
}

// After a refund call whose outcome is unknown: whether the payment now carries a full refund. A failed read
// counts as no, so the caller falls back to releasing the order and letting charge.refunded settle it.
export async function refundSettled(stripe, { paymentIntentId, stripeAccount }) {
  return chargeFor(stripe, paymentIntentId, stripeAccount).then(chargeFullyRefunded).catch(() => false);
}

export function refundAlreadyDone(error) {
  return error?.code === "charge_already_refunded";
}

export function refundFailureMessage(error) {
  const code = error?.code ?? error?.raw?.code;
  if (code === "charge_disputed") {
    return "This payment is disputed in Stripe, so it cannot be refunded until the dispute closes. No money was returned.";
  }
  if (code === "balance_insufficient" || code === "insufficient_funds") {
    return "Your Stripe balance is too low to cover this refund. Add funds in Stripe and try again. No money was returned.";
  }
  if (missingApplicationFee(error)) {
    return "Stripe refused the refund because this payment carries no platform fee. No money was returned. Try again in a moment.";
  }
  if (refundOutcomeUncertain(error)) {
    return "Stripe did not confirm the refund. Try again in a moment: a refund that already went through is never made twice.";
  }
  return "Stripe could not process the refund. No money was returned.";
}

export function logRefundFailure(error, reference) {
  console.error("refund failed", {
    reference,
    type: error?.type ?? null,
    code: error?.code ?? null,
    param: error?.param ?? null,
    statusCode: error?.statusCode ?? null,
    requestId: error?.requestId ?? error?.raw?.requestId ?? null,
  });
}
