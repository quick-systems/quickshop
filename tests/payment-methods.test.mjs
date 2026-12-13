import assert from 'node:assert/strict';
import { test } from 'node:test';

import { jsonRequest, load, nextServer } from './helpers/load.mjs';

const plain = (value) => JSON.parse(JSON.stringify(value));
const methods = await load('lib/payment-methods.js');

const pref = (value, overridable = true) => ({ overridable, preference: value, value });
const config = (fields) => ({
  id: 'pmc_child',
  object: 'payment_method_configuration',
  active: true,
  is_default: true,
  livemode: false,
  name: 'Default',
  parent: 'pmc_parent',
  application: 'ca_platform',
  card: { available: true, display_preference: pref('on') },
  apple_pay: { available: true, display_preference: pref('on') },
  blik: { available: true, display_preference: pref('on') },
  p24: { available: false, display_preference: pref('on') },
  paypal: { available: false, display_preference: pref('off', false) },
  ideal: { available: false, display_preference: pref('off') },
  ...fields,
});

test('the view splits active, waiting and off methods and keeps cards and wallets first', () => {
  const view = plain(methods.paymentMethodsView(config({ zip: { available: true, display_preference: pref('on') } })));
  assert.deepEqual(view.active.map((method) => method.label), ['Cards', 'Apple Pay', 'BLIK', 'Zip']);
  assert.deepEqual(view.active.find((method) => method.type === 'blik').currencies, ['PLN']);
  assert.deepEqual(view.waiting.map((method) => method.label), ['Przelewy24']);
  assert.equal(view.off, 2);
  assert.equal(methods.paymentMethodLabel('new_thing'), 'New thing');
});

test('the configuration that applies to quickshop checkouts is picked', () => {
  const own = { id: 'pmc_own', active: true, is_default: true, parent: null, application: null };
  const other = { id: 'pmc_other', active: true, is_default: true, parent: 'pmc_x', application: 'ca_other' };
  const ours = { id: 'pmc_ours', active: true, is_default: true, parent: 'pmc_parent', application: 'ca_platform' };
  const extra = { id: 'pmc_extra', active: true, is_default: false, parent: 'pmc_quickshop', application: 'ca_platform' };
  assert.equal(methods.pickConfiguration([own, other, ours, extra], { application: 'ca_platform' }).id, 'pmc_ours');
  assert.equal(methods.pickConfiguration([own, ours]).id, 'pmc_ours', 'a child of a platform config wins over the account\'s own');
  assert.equal(methods.pickConfiguration([own, ours, extra], { parent: 'pmc_quickshop' }).id, 'pmc_extra');
  assert.equal(methods.pickConfiguration([own], { parent: 'pmc_quickshop' }), null);
  assert.equal(methods.pickConfiguration([{ ...ours, active: false }]), null);
});

test('a dedicated configuration is passed to checkout only when the owner sets a valid one', () => {
  assert.deepEqual(plain(methods.checkoutPaymentMethodParams({})), {});
  assert.deepEqual(plain(methods.checkoutPaymentMethodParams({ STRIPE_SHOP_PAYMENT_METHOD_CONFIGURATION: 'card' })), {});
  assert.deepEqual(plain(methods.checkoutPaymentMethodParams({ STRIPE_SHOP_PAYMENT_METHOD_CONFIGURATION: 'pmc_1AbCdEfGhIj' })), { payment_method_configuration: 'pmc_1AbCdEfGhIj' });
});

async function methodsRoute({ list, signedIn = true, account = 'acct_seller', env = {} }) {
  const calls = [];
  const route = await load('app/api/stripe/payment-methods/route.js', {
    env: { STRIPE_CONNECT_APPLICATION_ID: 'ca_platform', ...env },
    mocks: {
      'next-auth': { getServerSession: async () => (signedIn ? { user: { id: 'user_1' } } : null) },
      'next/server': nextServer(),
      '@/lib/auth': { authOptions: {} },
      '@/lib/ratelimit': { rateLimit: async () => ({ ok: true }), tooMany: () => new Response(null, { status: 429 }) },
      '@/lib/stripe-accounts': { findAccountForUser: async () => account },
      '@/lib/stripe': {
        isStripeConfigured: () => true,
        getStripe: () => ({
          paymentMethodConfigurations: {
            list: async (params, options) => {
              calls.push({ params, options });
              return { data: list };
            },
          },
        }),
      },
    },
  });
  const res = await route.GET();
  return { res, body: await res.json(), calls };
}

test('the wallet reads payment methods from the seller\'s own account', async () => {
  const { res, body, calls } = await methodsRoute({ list: [config()] });
  assert.equal(res.status, 200);
  assert.equal(calls[0].options.stripeAccount, 'acct_seller');
  assert.deepEqual(body.methods.active.map((method) => method.type), ['card', 'apple_pay', 'blik']);
  assert.equal(body.manageUrl, 'https://dashboard.stripe.com/settings/payment_methods');

  assert.equal((await methodsRoute({ list: [], signedIn: false })).res.status, 401);
  const none = await methodsRoute({ list: [], account: null });
  assert.equal(none.body.connected, false);
  assert.equal(none.calls.length, 0);
});

function checkoutPrisma() {
  return {
    $queryRaw: async () => [{ count: 1, resetAt: new Date(Date.now() + 60000) }],
    shop: {
      findUnique: async () => ({
        id: 'shop_1', name: 'Craft', currency: 'PLN', locale: 'pl', game: 'MINECRAFT', onboardingCompleted: true, ownerId: 'user_1',
        owner: { accountType: 'BASIC', feePercentOverride: null, deletedAt: null, deletionRequestedAt: null },
      }),
    },
    product: { findMany: async () => [{ id: 'prod_1', name: 'VIP', price: 20, action: 'lp user {player} parent add vip', hidden: false, maxPerOrder: null, category: null }] },
  };
}

async function checkout(env) {
  const sessions = [];
  const route = await load('app/api/storefront/[id]/checkout/route.js', {
    env: { NEXT_PUBLIC_PLATFORM_FEE_PERCENT: '5', ...env },
    mocks: {
      '@/lib/prisma': { prisma: checkoutPrisma() },
      '@/lib/stripe': {
        isStripeConfigured: () => true,
        getBaseUrl: () => 'http://localhost',
        getStripe: () => ({
          checkout: { sessions: { create: async (params, options) => {
            sessions.push({ params, options });
            return { id: 'cs_1', url: 'https://checkout.stripe.test/cs_1' };
          } } },
          accounts: { retrieve: async (id) => ({ id, metadata: { quicksystems_buyer_invoices: 'on' } }) },
        }),
      },
      '@/lib/stripe-accounts': { findAccountForUser: async () => 'acct_1' },
    },
  });
  const res = await route.POST(jsonRequest('http://localhost/api/storefront/shop_1/checkout', { body: { nickname: 'Steve', items: [{ product_id: 'prod_1', quantity: 1 }] } }), { params: Promise.resolve({ id: 'shop_1' }) });
  assert.equal(res.status, 200);
  return sessions[0];
}

test('checkout lets Stripe pick the seller\'s methods and keeps fees, metadata and invoices', async () => {
  const { params, options } = await checkout({});
  assert.equal(options.stripeAccount, 'acct_1', 'a direct charge on the seller\'s account');
  assert.equal(params.payment_method_types, undefined, 'dynamic payment methods, never a fixed list');
  assert.equal(params.payment_method_configuration, undefined);
  assert.equal(params.excluded_payment_method_types, undefined);
  assert.ok(params.payment_intent_data.application_fee_amount > 0);
  assert.equal(params.metadata.shop_id, 'shop_1');
  assert.equal(params.metadata.nickname, 'Steve');
  assert.equal(params.invoice_creation?.enabled, true);

  const dedicated = await checkout({ STRIPE_SHOP_PAYMENT_METHOD_CONFIGURATION: 'pmc_1QuickShop0001' });
  assert.equal(dedicated.params.payment_method_configuration, 'pmc_1QuickShop0001');
  assert.equal(dedicated.params.payment_method_types, undefined);
});
