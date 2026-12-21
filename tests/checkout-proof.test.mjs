import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  CHECKOUT_SIGNATURE,
  CHECKOUT_SIGNED_AT,
  checkoutMayBeQuickshop,
  checkoutSignatureValid,
  signCheckoutMetadata,
  UNSIGNED_CHECKOUTS_BEFORE,
  UNSIGNED_CHECKOUTS_OPENED_BEFORE,
  verifyCheckoutPayment,
} from '../src/lib/checkout-proof.js';
import { platformFees } from './helpers/checkout-proof.mjs';

const env = { STRIPE_SECRET_KEY: 'sk_test_fixture' };
const now = Date.UTC(2027, 0, 10, 12);
const created = now / 1000;
const cart = { shop_id: 'shop_1', nickname: 'Steve_1', items: '[{"id":"prod_1","q":2}]', fee_amount: '75' };

test('signing adds the time and a signature, and keeps every value as it was', () => {
  const signed = signCheckoutMetadata(cart, { now, env });
  assert.deepEqual(Object.keys(signed).sort(), [...Object.keys(cart), CHECKOUT_SIGNATURE, CHECKOUT_SIGNED_AT].sort());
  for (const [key, value] of Object.entries(cart)) assert.equal(signed[key], value, key);
  assert.equal(signed[CHECKOUT_SIGNED_AT], String(created));
  assert.match(signed[CHECKOUT_SIGNATURE], /^v1\.[0-9a-f]{64}$/);
  assert.ok(signed[CHECKOUT_SIGNATURE].length <= 500, 'fits a Stripe metadata value');
  assert.equal(checkoutSignatureValid(signed, created, { env }), true);
});

test('without a key nothing is signed and nothing verifies', () => {
  const plain = signCheckoutMetadata(cart, { now, env: {} });
  assert.deepEqual(plain, cart);
  assert.equal(checkoutSignatureValid(signCheckoutMetadata(cart, { now, env }), created, { env: {} }), false);
});

test('a dedicated signing secret wins over the Stripe key, and a signature from another key fails', () => {
  const own = { ...env, CHECKOUT_SIGNING_SECRET: 'a-separate-secret' };
  const signed = signCheckoutMetadata(cart, { now, env: own });
  assert.equal(checkoutSignatureValid(signed, created, { env: own }), true);
  assert.equal(checkoutSignatureValid(signed, created, { env }), false);
  assert.equal(checkoutSignatureValid(signCheckoutMetadata(cart, { now, env: { STRIPE_SECRET_KEY: 'sk_test_other' } }), created, { env }), false);
});

test('a key change keeps open checkouts verifying through the previous key, and only the current key signs', () => {
  // Setting a dedicated secret: checkouts signed with the Stripe-derived key still count.
  const derived = signCheckoutMetadata(cart, { now, env });
  const own = { ...env, CHECKOUT_SIGNING_SECRET: 'a-separate-secret' };
  assert.equal(checkoutSignatureValid(derived, created, { env: own }), true);
  assert.notEqual(signCheckoutMetadata(cart, { now, env: own })[CHECKOUT_SIGNATURE], derived[CHECKOUT_SIGNATURE], 'the new secret signs');

  // Rolling the secret: the old one verifies only while it is listed as previous.
  const rolled = { ...env, CHECKOUT_SIGNING_SECRET: 'the-next-secret' };
  const old = signCheckoutMetadata(cart, { now, env: own });
  assert.equal(checkoutSignatureValid(old, created, { env: rolled }), false);
  assert.equal(checkoutSignatureValid(old, created, { env: { ...rolled, CHECKOUT_SIGNING_SECRET_PREVIOUS: 'a-separate-secret' } }), true);

  // Rolling the Stripe key while no dedicated secret is set: the old Stripe key goes in as previous.
  const newStripe = { STRIPE_SECRET_KEY: 'sk_test_rolled' };
  assert.equal(checkoutSignatureValid(derived, created, { env: newStripe }), false);
  assert.equal(checkoutSignatureValid(derived, created, { env: { ...newStripe, CHECKOUT_SIGNING_SECRET_PREVIOUS: 'sk_test_fixture' } }), true);

  // An unrelated key still never verifies.
  assert.equal(checkoutSignatureValid(signCheckoutMetadata(cart, { now, env: { STRIPE_SECRET_KEY: 'sk_test_attacker' } }), created, { env: { ...rolled, CHECKOUT_SIGNING_SECRET_PREVIOUS: 'a-separate-secret' } }), false);
});

test('every signed field counts, other metadata does not', () => {
  const signed = signCheckoutMetadata({ ...cart, items_2: '[{"id":"prod_2","q":1}]', code_id: 'code_1', code_reserved: '1' }, { now, env });
  for (const key of ['shop_id', 'nickname', 'items', 'items_2', 'fee_amount', 'code_id', 'code_reserved', CHECKOUT_SIGNED_AT]) {
    assert.equal(checkoutSignatureValid({ ...signed, [key]: `${signed[key]}x` }, created, { env }), false, key);
    const { [key]: _dropped, ...rest } = signed;
    assert.equal(checkoutSignatureValid(rest, created, { env }), false, `without ${key}`);
  }
  for (const key of ['items_3', 'items_20', 'code_id']) {
    if (key in signed) continue;
    assert.equal(checkoutSignatureValid({ ...signed, [key]: 'added' }, created, { env }), false, `added ${key}`);
  }
  assert.equal(checkoutSignatureValid({ ...signed, note: 'added by Stripe or the seller' }, created, { env }), true);
});

test('the session has to be created when the metadata was signed', () => {
  const signed = signCheckoutMetadata(cart, { now, env });
  assert.equal(checkoutSignatureValid(signed, created + 9 * 60, { env }), true);
  assert.equal(checkoutSignatureValid(signed, created + 11 * 60, { env }), false);
  assert.equal(checkoutSignatureValid(signed, created - 11 * 60, { env }), false);
  assert.equal(checkoutSignatureValid(signed, undefined, { env }), false);
});

test('a malformed signature never throws and never verifies', () => {
  const signed = signCheckoutMetadata(cart, { now, env });
  for (const sig of ['', 'v1.', 'v1.zz', 'v2.' + signed[CHECKOUT_SIGNATURE].slice(3), signed[CHECKOUT_SIGNATURE].slice(0, -2), 42, null]) {
    assert.equal(checkoutSignatureValid({ ...signed, [CHECKOUT_SIGNATURE]: sig }, created, { env }), false, String(sig));
  }
  assert.equal(checkoutSignatureValid(null, created, { env }), false);
});

test('unsigned checkouts are only considered when Stripe opened them before signing shipped, and only until the window closes', () => {
  const before = UNSIGNED_CHECKOUTS_OPENED_BEFORE - 1;
  const inWindow = Date.UTC(2026, 11, 22) ;
  assert.equal(UNSIGNED_CHECKOUTS_OPENED_BEFORE, Date.UTC(2026, 11, 20, 17) / 1000);
  assert.equal(checkoutMayBeQuickshop({ created: before, metadata: cart }, { env, now: inWindow }), true);
  // A seller opening an unsigned session on their own account after signing shipped never counts, even inside the window.
  assert.equal(checkoutMayBeQuickshop({ created: UNSIGNED_CHECKOUTS_OPENED_BEFORE, metadata: cart }, { env, now: inWindow }), false);
  assert.equal(checkoutMayBeQuickshop({ created: inWindow / 1000 - 60, metadata: cart }, { env, now: inWindow }), false);
  // After the window an old unsigned session no longer counts either.
  assert.equal(checkoutMayBeQuickshop({ created: before, metadata: cart }, { env, now: UNSIGNED_CHECKOUTS_BEFORE * 1000 }), false);
  assert.equal(checkoutMayBeQuickshop({ created: before, metadata: { ...cart, [CHECKOUT_SIGNATURE]: 'v1.bad' } }, { env, now: inWindow }), false);
  assert.equal(checkoutMayBeQuickshop({ created, metadata: signCheckoutMetadata(cart, { now, env }) }, { env }), true);
});

test('the payment check asks Stripe on the connected account and the fee on the platform', async () => {
  const stripe = platformFees();
  const calls = [];
  const spy = {
    paymentIntents: { retrieve: async (id, params, options) => { calls.push(['intent', id, params, options]); return stripe.paymentIntents.retrieve(id); } },
    applicationFees: { retrieve: async (id, ...rest) => { calls.push(['fee', id, ...rest]); return stripe.applicationFees.retrieve(id); } },
  };
  stripe.charge('pi_1', { fee: 75, account: 'acct_seller' });
  const session = { created, amount_total: 1500, metadata: signCheckoutMetadata(cart, { now, env }) };
  const proof = await verifyCheckoutPayment(spy, { session, account: 'acct_seller', paymentIntentId: 'pi_1', feePercent: 5, env });
  assert.equal(proof.ok, true);
  assert.equal(proof.fee, 75);
  assert.deepEqual(calls, [
    ['intent', 'pi_1', { expand: ['latest_charge'] }, { stripeAccount: 'acct_seller' }],
    ['fee', 'fee_pi_1'],
  ]);
});

test('a fee Stripe has not created yet is looked up again, and a payment whose fee never shows fails so the webhook is retried', async () => {
  const session = { created, amount_total: 1500, metadata: signCheckoutMetadata(cart, { now, env }) };
  const late = platformFees();
  late.charge('pi_late', { fee: 75, account: 'acct_seller', lag: 2 });
  const proof = await verifyCheckoutPayment(late, { session, account: 'acct_seller', paymentIntentId: 'pi_late', feePercent: 5, env, waits: [0, 0, 0] });
  assert.equal(proof.ok, true);
  assert.equal(proof.fee, 75);
  assert.equal(proof.intent.latest_charge.application_fee, 'fee_pi_late');

  const never = platformFees();
  never.charge('pi_never', { fee: 75, account: 'acct_seller', lag: 99 });
  await assert.rejects(verifyCheckoutPayment(never, { session, account: 'acct_seller', paymentIntentId: 'pi_never', feePercent: 5, env, waits: [0, 0] }), /not there yet/);

  // A fee another platform holds is final: it is not waited for.
  const other = platformFees();
  other.charge('pi_other', { fee: 75, account: 'acct_seller', collector: 'other', lag: 1 });
  const rejected = await verifyCheckoutPayment(other, { session, account: 'acct_seller', paymentIntentId: 'pi_other', feePercent: 5, env, waits: [0, 0] });
  assert.equal(rejected.ok, false);
  assert.match(rejected.reason, /another platform/);
});
