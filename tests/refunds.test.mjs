import assert from "node:assert/strict";
import { test } from "node:test";

import {
  chargeFullyRefunded,
  chargeHasApplicationFee,
  refundAlreadyDone,
  refundAttemptKey,
  refundFailureMessage,
  refundPayment,
  refundRetry,
} from "../src/lib/refunds.js";

function stripeWith({ charge, chargeId = null, failures = [] } = {}) {
  const calls = { retrieve: [], charges: [], refunds: [] };
  const stripe = {
    paymentIntents: {
      retrieve: async (id, params, options) => {
        calls.retrieve.push({ id, params, options });
        return { id, latest_charge: chargeId ?? charge ?? null };
      },
    },
    charges: {
      retrieve: async (id, params, options) => {
        calls.charges.push({ id, options });
        return charge;
      },
    },
    refunds: {
      create: async (params, options) => {
        calls.refunds.push({ params, options });
        const failure = failures.shift();
        if (failure) throw failure;
        return { id: `re_${calls.refunds.length}`, status: "succeeded" };
      },
    },
  };
  return { stripe, calls };
}

const withFee = { id: "ch_fee", application_fee: "fee_1", application_fee_amount: 50 };
const noFee = { id: "ch_nofee", application_fee: null, application_fee_amount: null };
const request = { paymentIntentId: "pi_1", stripeAccount: "acct_seller", idempotencyKey: "order-refund-o1" };

test("a payment that carried a platform fee refunds the fee with the money", async () => {
  const { stripe, calls } = stripeWith({ charge: withFee });
  const result = await refundPayment(stripe, request);
  assert.equal(result.applicationFeeRefunded, true);
  assert.deepEqual(calls.refunds, [{ params: { payment_intent: "pi_1", refund_application_fee: true }, options: { stripeAccount: "acct_seller", idempotencyKey: "order-refund-o1" } }]);
  assert.deepEqual(calls.retrieve[0].params, { expand: ["latest_charge"] });
  assert.deepEqual(calls.retrieve[0].options, { stripeAccount: "acct_seller" });
});

test("a Pro payment without a platform fee is refunded without refund_application_fee", async () => {
  const { stripe, calls } = stripeWith({ charge: noFee });
  const result = await refundPayment(stripe, request);
  assert.equal(result.applicationFeeRefunded, false);
  assert.equal(calls.refunds.length, 1);
  assert.deepEqual(calls.refunds[0].params, { payment_intent: "pi_1" });
  assert.equal("refund_application_fee" in calls.refunds[0].params, false);
});

test("a zero platform fee counts as no fee", async () => {
  assert.equal(chargeHasApplicationFee({ application_fee: "fee_1", application_fee_amount: 0 }), false);
  assert.equal(chargeHasApplicationFee({ application_fee: { id: "fee_1", amount: 0 } }), false);
  assert.equal(chargeHasApplicationFee({ application_fee: { id: "fee_1", amount: 12 } }), true);
  assert.equal(chargeHasApplicationFee(null), false);
});

test("the decision follows the payment, not the shop's current plan", async () => {
  const boughtOnFreeNowPro = stripeWith({ charge: withFee });
  assert.equal((await refundPayment(boughtOnFreeNowPro.stripe, request)).applicationFeeRefunded, true);
  const boughtOnProNowFree = stripeWith({ charge: noFee });
  assert.equal((await refundPayment(boughtOnProNowFree.stripe, request)).applicationFeeRefunded, false);
});

test("an unexpanded charge id is looked up on the connected account", async () => {
  const { stripe, calls } = stripeWith({ chargeId: "ch_fee", charge: withFee });
  const result = await refundPayment(stripe, request);
  assert.equal(result.applicationFeeRefunded, true);
  assert.deepEqual(calls.charges, [{ id: "ch_fee", options: { stripeAccount: "acct_seller" } }]);
});

test("a refund is always the full amount: no amount is ever sent", async () => {
  for (const charge of [withFee, noFee]) {
    const { stripe, calls } = stripeWith({ charge });
    await refundPayment(stripe, request);
    assert.equal("amount" in calls.refunds[0].params, false);
  }
});

test("when Stripe says the payment has no fee to refund, it refunds once more without the fee and never twice", async () => {
  const missing = Object.assign(new Error("The record ch_x has no application fee to refund. Remove refund_application_fee from the request."), {
    type: "StripeInvalidRequestError",
    param: "refund_application_fee",
    requestId: "req_1",
  });
  const { stripe, calls } = stripeWith({ charge: withFee, failures: [missing] });
  const result = await refundPayment(stripe, request);
  assert.equal(result.applicationFeeRefunded, false);
  assert.equal(calls.refunds.length, 2);
  assert.deepEqual(calls.refunds[1].params, { payment_intent: "pi_1" });
  assert.equal(calls.refunds[1].options.idempotencyKey, "order-refund-o1:no-fee");
});

test("any other Stripe error is thrown and nothing is retried", async () => {
  const declined = Object.assign(new Error("insufficient"), { type: "StripeInvalidRequestError", code: "balance_insufficient" });
  const { stripe, calls } = stripeWith({ charge: withFee, failures: [declined] });
  await assert.rejects(refundPayment(stripe, request), (error) => error.code === "balance_insufficient");
  assert.equal(calls.refunds.length, 1);

  const feeError = Object.assign(new Error("fee transfer failed"), { type: "StripeInvalidRequestError", code: "transfer_failed" });
  const second = stripeWith({ charge: withFee, failures: [feeError] });
  await assert.rejects(refundPayment(second.stripe, request));
  assert.equal(second.calls.refunds.length, 1);
});

test("a missing fee error on a payment we already treated as fee free is not retried", async () => {
  const missing = Object.assign(new Error("no application fee to refund"), { param: "refund_application_fee" });
  const { stripe, calls } = stripeWith({ charge: noFee, failures: [missing] });
  await assert.rejects(refundPayment(stripe, request));
  assert.equal(calls.refunds.length, 1);
});

test("failure messages explain the reason and say that no money was returned, without internals", () => {
  const refused = [
    { code: "charge_disputed", statusCode: 400 },
    { code: "balance_insufficient", statusCode: 400 },
    { param: "refund_application_fee", message: "no application fee to refund", statusCode: 400 },
    { type: "StripeInvalidRequestError", statusCode: 400, message: "Error: at Object.<anonymous> (/srv/app.js:1:1)" },
  ];
  for (const error of refused) {
    const message = refundFailureMessage(error);
    assert.match(message, /No money was returned/);
    assert.doesNotMatch(message, /at Object|\/srv\/|req_|ch_/);
  }
  assert.notEqual(refundFailureMessage({ code: "charge_disputed" }), "Refund failed");
});

test("when Stripe may have refunded, the message never claims that no money was returned", () => {
  const uncertain = [
    { type: "StripeConnectionError" },
    { type: "StripeAPIError", statusCode: 500 },
    { type: "StripeIdempotencyError", statusCode: 409 },
    { code: "lock_timeout", statusCode: 429 },
    { message: "Error: at Object.<anonymous> (/srv/app.js:1:1)" },
  ];
  for (const error of uncertain) {
    const message = refundFailureMessage(error);
    assert.doesNotMatch(message, /No money was returned/);
    assert.match(message, /never made twice/);
    assert.doesNotMatch(message, /at Object|\/srv\/|req_|ch_/);
  }
});

// A Stripe stand-in with the rules that matter for retries: the first answer for an idempotency key is kept and
// replayed, errors and server errors included (unless the request never started), and a payment is never refunded
// beyond what was paid. Each step says what happens to the next request that Stripe actually runs.
function fakeStripe({ amount = 1000, refunded = 0, steps = [] } = {}) {
  const state = { amountRefunded: refunded, refunds: [], saved: new Map(), executed: 0 };
  const stripeError = (type, code, statusCode) => Object.assign(new Error(code ?? type), { type, code, statusCode });
  const charge = () => ({
    id: "ch_1",
    amount,
    amount_refunded: state.amountRefunded,
    refunded: state.amountRefunded >= amount,
    application_fee: "fee_1",
    application_fee_amount: 50,
  });
  const stripe = {
    paymentIntents: { retrieve: async (id) => ({ id, latest_charge: charge() }) },
    refunds: {
      create: async (params, { idempotencyKey }) => {
        assert.equal(params.amount, undefined);
        const step = steps.shift() ?? "ok";
        if (step === "lost-before") throw stripeError("StripeConnectionError");
        if (step === "rate-limited") throw stripeError("StripeRateLimitError", "rate_limit", 429);
        const saved = state.saved.get(idempotencyKey);
        if (saved) {
          if (saved.error) throw saved.error;
          return saved.refund;
        }
        state.executed += 1;
        const remember = (entry) => {
          state.saved.set(idempotencyKey, entry);
          if (entry.error) throw entry.error;
          return entry.refund;
        };
        if (state.amountRefunded >= amount) return remember({ error: stripeError("StripeInvalidRequestError", "charge_already_refunded", 400) });
        if (step === "refused") return remember({ error: stripeError("StripeInvalidRequestError", "balance_insufficient", 400) });
        if (step === "server-error") return remember({ error: stripeError("StripeAPIError", null, 500) });
        const refund = { id: `re_${state.refunds.length + 1}`, amount: amount - state.amountRefunded, status: "pending" };
        state.amountRefunded = amount;
        state.refunds.push(refund);
        if (step === "server-error-after") return remember({ error: stripeError("StripeAPIError", null, 500) });
        state.saved.set(idempotencyKey, { refund });
        if (step === "lost-after") throw stripeError("StripeConnectionError");
        return refund;
      },
    },
  };
  return { stripe, state };
}

// The order page and the refund route together: one attempt id per refund, kept only when the answer says "same".
function seller(stripe) {
  let attempt = null;
  let ids = 0;
  return async function clickRefund({ attemptId } = {}) {
    attempt ??= attemptId ?? `attempt-${String(++ids).padStart(4, "0")}`;
    try {
      await refundPayment(stripe, { paymentIntentId: "pi_1", stripeAccount: "acct_seller", idempotencyKey: refundAttemptKey("o1", attempt) });
    } catch (error) {
      if (!refundAlreadyDone(error)) {
        if (refundRetry(error) !== "same") attempt = null;
        return { refunded: false, retry: refundRetry(error), message: refundFailureMessage(error) };
      }
    }
    attempt = null;
    return { refunded: true };
  };
}

test("a refund Stripe refused can be tried again at once and is made exactly once", async () => {
  const { stripe, state } = fakeStripe({ steps: ["refused", "ok"] });
  const click = seller(stripe);
  const first = await click();
  assert.deepEqual([first.refunded, first.retry], [false, "new"]);
  assert.match(first.message, /No money was returned/);
  assert.deepEqual(await click(), { refunded: true });
  assert.equal(state.refunds.length, 1);
});

test("the old fixed key per order replayed the refusal, which is why each attempt gets its own key", async () => {
  const { stripe, state } = fakeStripe({ steps: ["refused", "ok"] });
  const fixed = { paymentIntentId: "pi_1", stripeAccount: "acct_seller", idempotencyKey: refundAttemptKey("o1") };
  await assert.rejects(refundPayment(stripe, fixed), (error) => error.code === "balance_insufficient");
  await assert.rejects(refundPayment(stripe, fixed), (error) => error.code === "balance_insufficient");
  assert.equal(state.executed, 1);
  assert.equal(state.refunds.length, 0);
});

test("a refund whose answer was lost is retried with the same key and Stripe replays it instead of refunding again", async () => {
  const { stripe, state } = fakeStripe({ steps: ["lost-after"] });
  const click = seller(stripe);
  const first = await click();
  assert.deepEqual([first.refunded, first.retry], [false, "same"]);
  assert.doesNotMatch(first.message, /No money was returned/);
  assert.deepEqual(await click(), { refunded: true });
  assert.equal(state.refunds.length, 1);
  assert.equal(state.executed, 1);
});

test("a new key after a lost answer still never refunds twice: the payment has nothing left to refund", async () => {
  const { stripe, state } = fakeStripe({ steps: ["lost-after"] });
  const click = seller(stripe);
  await click({ attemptId: "attempt-first-tab" });
  const other = seller(stripe);
  assert.deepEqual(await other({ attemptId: "attempt-other-tab" }), { refunded: true });
  assert.equal(state.refunds.length, 1);
  assert.equal(state.executed, 1);
});

test("a request that never reached Stripe is retried with the same key and runs once", async () => {
  for (const step of ["lost-before", "rate-limited"]) {
    const { stripe, state } = fakeStripe({ steps: [step] });
    const click = seller(stripe);
    assert.equal((await click()).retry, "same");
    assert.deepEqual(await click(), { refunded: true });
    assert.equal(state.refunds.length, 1);
  }
});

test("a server error is never replayed for a day: the next try gets a new key, and the payment decides", async () => {
  const failed = fakeStripe({ steps: ["server-error"] });
  const click = seller(failed.stripe);
  const first = await click();
  assert.deepEqual([first.refunded, first.retry], [false, "new"]);
  assert.deepEqual(await click(), { refunded: true });
  assert.equal(failed.state.refunds.length, 1);

  const wentThrough = fakeStripe({ steps: ["server-error-after"] });
  const again = seller(wentThrough.stripe);
  assert.equal((await again()).refunded, false);
  assert.deepEqual(await again(), { refunded: true });
  assert.equal(wentThrough.state.refunds.length, 1);
  assert.equal(wentThrough.state.executed, 1);
});

test("two refunds started at once with different keys return the money once", async () => {
  const { stripe, state } = fakeStripe();
  const results = await Promise.all([seller(stripe)({ attemptId: "attempt-tab-one" }), seller(stripe)({ attemptId: "attempt-tab-two" })]);
  assert.deepEqual(results, [{ refunded: true }, { refunded: true }]);
  assert.equal(state.refunds.length, 1);
});

test("a payment partly refunded in the Stripe Dashboard gets the rest, never more", async () => {
  const { stripe, state } = fakeStripe({ amount: 1000, refunded: 400 });
  assert.deepEqual(await seller(stripe)(), { refunded: true });
  assert.deepEqual(state.refunds.map((refund) => refund.amount), [600]);
  assert.equal(state.amountRefunded, 1000);
});

test("a payment that is already fully refunded is not sent to Stripe again", async () => {
  const { stripe, state } = fakeStripe({ refunded: 1000 });
  const result = await refundPayment(stripe, request);
  assert.equal(result.alreadyRefunded, true);
  assert.equal(state.executed, 0);
  assert.equal(chargeFullyRefunded({ amount: 1000, amount_refunded: 1000 }), true);
  assert.equal(chargeFullyRefunded({ amount: 1000, amount_refunded: 0, refunded: true }), true);
  assert.equal(chargeFullyRefunded({ amount: 1000, amount_refunded: 999 }), false);
  assert.equal(chargeFullyRefunded(null), false);
});

test("only a well formed attempt id makes its own key; anything else falls back to the key of the order", () => {
  assert.equal(refundAttemptKey("o1", "1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed"), "order-refund-o1:1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed");
  for (const attempt of [undefined, null, "", "short", "x".repeat(65), "has space in it", "a/b/c/d/e/f", 12345678, { id: "attempt-1234" }]) {
    assert.equal(refundAttemptKey("o1", attempt), "order-refund-o1");
  }
});
