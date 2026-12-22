import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import Stripe from 'stripe';

import { bridge, closePrisma, dbSkip, dropUsers, makeShop, makeUser, testPrisma, uid } from './helpers/db.mjs';
import { jsonRequest, load } from './helpers/load.mjs';
import { SIGNING_ENV, nowSeconds, platformFees } from './helpers/checkout-proof.mjs';

const connectSecret = 'whsec_connect_fixture';
const signer = new Stripe('sk_test_fixture');
// The payments of the checkouts below, charged at the fee each checkout signed.
const stripeFees = platformFees();
class FeeStripe extends Stripe {
  constructor(...args) {
    super(...args);
    this.paymentIntents = stripeFees.paymentIntents;
    this.applicationFees = stripeFees.applicationFees;
  }
}
const chargeFor = (session, paymentIntentId) =>
  stripeFees.charge(paymentIntentId, { fee: Number(session.params.metadata.fee_amount), account: seller.stripeAccountId });
const users = [];
let prisma;
let seller;
let shop;
let product;

function fakeStripe({ failCreate = false, statuses = new Map() } = {}) {
  const created = [];
  return {
    created,
    statuses,
    checkout: {
      sessions: {
        create: async (params, options) => {
          if (failCreate) throw new Error('Stripe is down');
          const session = { id: uid('cs'), created: nowSeconds(), url: 'https://checkout.stripe.test/s', params, options };
          created.push(session);
          statuses.set(session.id, 'open');
          return session;
        },
        retrieve: async (id) => ({ id, status: statuses.get(id) }),
      },
    },
  };
}

async function checkoutRoute(stripe) {
  return load('app/api/storefront/[id]/checkout/route.js', {
    // VERCEL: x-real-ip names the buyer, as it does behind Vercel's edge.
    env: { ...SIGNING_ENV, VERCEL: '1' },
    mocks: {
      '@/lib/prisma': { prisma: bridge(prisma) },
      '@/lib/stripe': { getStripe: () => stripe, isStripeConfigured: () => true, getBaseUrl: () => 'http://localhost', PLATFORM_FEE_PERCENT: 5 },
    },
  });
}

async function webhookRoute() {
  return load('app/api/webhooks/stripe/route.js', {
    env: { STRIPE_SECRET_KEY: 'sk_test_fixture', STRIPE_WEBHOOK_SECRET_CONNECT: connectSecret },
    mocks: {
      stripe: { default: FeeStripe },
      '@/lib/prisma': { prisma: bridge(prisma) },
      '@/lib/mail': { isMailConfigured: () => false, sendMail: async () => {} },
      '@/lib/currencies': { formatMoney: (value, currency) => `${value} ${currency}`, ZERO_DECIMAL: new Set(['JPY']) },
      '@/lib/email-templates': { renderReceipt: () => 'Receipt', renderOrderAlert: () => 'Alert', renderRefund: () => 'Refund' },
    },
  });
}

async function sendEvent(route, event) {
  const payload = JSON.stringify(event);
  const signature = signer.webhooks.generateTestHeaderString({ payload, secret: connectSecret });
  return route.POST(new Request('http://localhost/api/webhooks/stripe', { method: 'POST', body: payload, headers: { 'stripe-signature': signature } }));
}

let ip = 0;
function buy(route, code, nickname = 'Steve_1') {
  ip++;
  const request = jsonRequest(`http://localhost/api/storefront/${shop.id}/checkout`, {
    body: { nickname, code, items: [{ product_id: product.id, quantity: 1 }] },
    headers: { 'x-real-ip': `198.51.100.${ip % 250}`, 'x-forwarded-for': `203.0.113.${ip % 250}` },
  });
  return route.POST(request, { params: Promise.resolve({ id: shop.id }) });
}

async function makeCode(data) {
  return prisma.promoCode.create({ data: { id: uid('code'), shopId: shop.id, code: uid('C').toUpperCase(), discountPercent: 50, ...data } });
}

const used = async (id) => (await prisma.promoCode.findUnique({ where: { id } })).usedCount;
const held = (codeId) => prisma.promoCodeReservation.count({ where: { codeId } });

before(async () => {
  if (dbSkip) return;
  prisma = await testPrisma();
  seller = await makeUser(prisma, { stripeAccountId: uid('acct') });
  users.push(seller.id);
  shop = await makeShop(prisma, seller.id, { onboardingCompleted: true });
  product = await prisma.product.create({ data: { id: uid('prod'), shopId: shop.id, name: 'Rank', price: 10, action: 'lp user {player} parent add vip' } });
});

after(async () => {
  if (dbSkip) return;
  await dropUsers(prisma, users);
  await closePrisma();
});

test('concurrent free checkouts with a single-use 100% code create exactly one order', { skip: dbSkip }, async () => {
  const code = await makeCode({ discountPercent: 100, usageLimit: 1 });
  const route = await checkoutRoute(fakeStripe());
  const before = await prisma.order.count({ where: { shopId: shop.id } });
  const results = await Promise.all(Array.from({ length: 12 }, () => buy(route, code.code)));
  const statuses = results.map((r) => r.status).sort();
  assert.equal(statuses.filter((s) => s === 200).length, 1, statuses.join(','));
  assert.equal(statuses.filter((s) => s === 422).length, 11);
  assert.equal(await prisma.order.count({ where: { shopId: shop.id } }), before + 1);
  assert.equal(await used(code.id), 1);
});

test('concurrent paid checkouts never reserve more uses than the limit', { skip: dbSkip }, async () => {
  const code = await makeCode({ usageLimit: 3 });
  const stripe = fakeStripe();
  const route = await checkoutRoute(stripe);
  const results = await Promise.all(Array.from({ length: 10 }, () => buy(route, code.code)));
  assert.equal(results.filter((r) => r.status === 200).length, 3);
  assert.equal(stripe.created.length, 3);
  assert.equal(await used(code.id), 3);
  assert.equal(await held(code.id), 3);
  for (const session of stripe.created) {
    assert.equal(session.params.metadata.code_id, code.id);
    assert.equal(session.params.metadata.code_reserved, '1');
    assert.ok(session.params.expires_at - Date.now() / 1000 >= 30 * 60);
    assert.equal(session.options.stripeAccount, seller.stripeAccountId);
  }
});

test('a second checkout is refused before any webhook, and an expired session gives the use back', { skip: dbSkip }, async () => {
  const code = await makeCode({ usageLimit: 1 });
  const stripe = fakeStripe();
  const route = await checkoutRoute(stripe);
  const hook = await webhookRoute();
  assert.equal((await buy(route, code.code)).status, 200);
  assert.equal((await buy(route, code.code)).status, 422);

  const [session] = stripe.created;
  const expired = (account) => ({
    type: 'checkout.session.expired', account,
    data: { object: { id: session.id, mode: 'payment', payment_status: 'unpaid', status: 'expired', metadata: session.params.metadata } },
  });
  assert.equal((await sendEvent(hook, expired('acct_someone_else'))).status, 200);
  assert.equal(await used(code.id), 1);
  assert.equal((await sendEvent(hook, expired(seller.stripeAccountId))).status, 200);
  assert.equal(await used(code.id), 0);
  assert.equal(await held(code.id), 0);
  assert.equal((await sendEvent(hook, expired(seller.stripeAccountId))).status, 200);
  assert.equal(await used(code.id), 0);
  assert.equal((await buy(route, code.code)).status, 200);
  assert.equal(await used(code.id), 1);
});

test('a paid session consumes its reservation without counting the use twice', { skip: dbSkip }, async () => {
  const code = await makeCode({ usageLimit: 2 });
  const stripe = fakeStripe();
  const route = await checkoutRoute(stripe);
  const hook = await webhookRoute();
  assert.equal((await buy(route, code.code)).status, 200);
  const [session] = stripe.created;
  const paid = {
    type: 'checkout.session.completed', account: seller.stripeAccountId,
    data: { object: { id: session.id, created: session.created, mode: 'payment', payment_status: 'paid', payment_intent: uid('pi'), amount_total: 500, currency: 'usd', metadata: session.params.metadata } },
  };
  chargeFor(session, paid.data.object.payment_intent);
  assert.equal((await sendEvent(hook, paid)).status, 200);
  assert.equal((await sendEvent(hook, paid)).status, 200);
  assert.equal(await used(code.id), 1);
  assert.equal(await held(code.id), 0);
  assert.equal(await prisma.order.count({ where: { paymentIntentId: paid.data.object.payment_intent } }), 1);
  const late = { ...paid, type: 'checkout.session.expired', data: { object: { ...paid.data.object, payment_status: 'paid' } } };
  assert.equal((await sendEvent(hook, late)).status, 200);
  assert.equal(await used(code.id), 1);
});

test('a failed session creation releases the reserved use', { skip: dbSkip }, async () => {
  const code = await makeCode({ usageLimit: 1 });
  const route = await checkoutRoute(fakeStripe({ failCreate: true }));
  assert.equal((await buy(route, code.code)).status, 502);
  assert.equal(await used(code.id), 0);
  assert.equal(await held(code.id), 0);
});

test('a full code reclaims stale reservations whose sessions Stripe reports expired', { skip: dbSkip }, async () => {
  const code = await makeCode({ usageLimit: 2, usedCount: 2 });
  const statuses = new Map([['cs_stale_expired_' + code.id, 'expired'], ['cs_stale_open_' + code.id, 'open']]);
  const old = new Date(Date.now() - 2 * 60 * 60 * 1000);
  for (const sessionId of statuses.keys()) {
    await prisma.promoCodeReservation.create({ data: { sessionId, codeId: code.id, createdAt: old } });
  }
  const route = await checkoutRoute(fakeStripe({ statuses }));
  assert.equal((await buy(route, code.code)).status, 200);
  assert.equal(await used(code.id), 2);
  assert.equal(await prisma.promoCodeReservation.count({ where: { sessionId: 'cs_stale_expired_' + code.id } }), 0);
  assert.equal(await prisma.promoCodeReservation.count({ where: { sessionId: 'cs_stale_open_' + code.id } }), 1);
  assert.equal((await buy(route, code.code)).status, 422);
});

test('an expired code is refused and never reserved', { skip: dbSkip }, async () => {
  const code = await makeCode({ usageLimit: 5, expiresAt: new Date(Date.now() - 1000) });
  const route = await checkoutRoute(fakeStripe());
  assert.equal((await buy(route, code.code)).status, 422);
  assert.equal(await used(code.id), 0);
});

function buyFrom(route, code, address, nickname = 'Steve_1') {
  const request = jsonRequest(`http://localhost/api/storefront/${shop.id}/checkout`, {
    body: { nickname, code, items: [{ product_id: product.id, quantity: 1 }] },
    headers: { 'x-real-ip': address },
  });
  return route.POST(request, { params: Promise.resolve({ id: shop.id }) });
}

test('one source opening many unpaid checkouts cannot hold every use of a code', { skip: dbSkip }, async () => {
  const code = await makeCode({ usageLimit: 3 });
  const stripe = fakeStripe();
  const route = await checkoutRoute(stripe);
  const attacker = '192.0.2.10';
  const results = [];
  for (let i = 0; i < 6; i++) results.push(await buyFrom(route, code.code, attacker, `Bot_${i}x`));
  assert.deepEqual(results.map((r) => r.status), [200, 429, 429, 429, 429, 429]);
  assert.ok(Number(results[1].headers.get('retry-after')) > 0);
  assert.equal(await used(code.id), 1);
  assert.equal(await held(code.id), 1);
  assert.equal((await buyFrom(route, code.code, '192.0.2.11', 'Alex_1')).status, 200);
  assert.equal((await buyFrom(route, code.code, '192.0.2.12', 'Sam_12')).status, 200);
  assert.equal(await used(code.id), 3);
  assert.equal(stripe.created.length, 3);
});

test('parallel checkouts from one source keep at most its share of holds', { skip: dbSkip }, async () => {
  const code = await makeCode({ usageLimit: 20 });
  const route = await checkoutRoute(fakeStripe());
  const results = await Promise.all(Array.from({ length: 10 }, (_, i) => buyFrom(route, code.code, '2001:db8:aa:1::' + (i + 1), `Bot_${i}y`)));
  assert.equal(results.filter((r) => r.status === 200).length, 2, results.map((r) => r.status).join(','));
  assert.equal(results.filter((r) => r.status === 429).length, 8);
  assert.equal(await used(code.id), 2);
  assert.equal(await held(code.id), 2);
});

test('unlimited codes are not capped per source and holds end with the Stripe session', { skip: dbSkip }, async () => {
  const code = await makeCode({ usageLimit: null });
  const stripe = fakeStripe();
  const route = await checkoutRoute(stripe);
  for (let i = 0; i < 3; i++) assert.equal((await buyFrom(route, code.code, '192.0.2.20')).status, 200);
  for (const session of stripe.created) {
    const ttl = session.params.expires_at - Date.now() / 1000;
    assert.ok(ttl >= 30 * 60 && ttl <= 32 * 60, String(ttl));
  }
});

test('the sweep reclaims a hold as soon as its Stripe session has expired', { skip: dbSkip }, async () => {
  const code = await makeCode({ usageLimit: 1, usedCount: 1 });
  const sessionId = 'cs_just_expired_' + code.id;
  await prisma.promoCodeReservation.create({ data: { sessionId, codeId: code.id, createdAt: new Date(Date.now() - 32 * 60 * 1000) } });
  const route = await checkoutRoute(fakeStripe({ statuses: new Map([[sessionId, 'expired']]) }));
  assert.equal((await buyFrom(route, code.code, '192.0.2.30')).status, 200);
  assert.equal(await prisma.promoCodeReservation.count({ where: { sessionId } }), 0);
  assert.equal(await used(code.id), 1);
});

const endWindow = (codeId, address) => prisma.$executeRaw`UPDATE "quicksystems"."rate_limits" SET "resetAt" = now() - interval '1 second' WHERE "key" = ${`promo-hold:${codeId}:${address}`}`;

const delayed = (session, type, extra = {}) => {
  const object = { id: session.id, created: session.created, mode: 'payment', status: 'complete', payment_intent: uid('pi'), amount_total: 500, currency: 'usd', metadata: session.params.metadata, ...extra };
  if (object.payment_intent) chargeFor(session, object.payment_intent);
  return { type, account: seller.stripeAccountId, data: { object } };
};

test('a checkout with a usage-limited code offers no delayed payment method and an unpaid completion keeps its hold, so the limit holds', { skip: dbSkip }, async () => {
  const promo = await load('lib/promo-codes.js', { mocks: { '@/lib/prisma': { prisma: {} } } });
  const code = await makeCode({ usageLimit: 2 });
  const stripe = fakeStripe();
  const route = await checkoutRoute(stripe);
  const hook = await webhookRoute();
  assert.equal((await buyFrom(route, code.code, '192.0.2.40', 'Bot_1z')).status, 200);
  const first = stripe.created.at(-1);
  assert.deepEqual([...first.params.excluded_payment_method_types], [...promo.DELAYED_PAYMENT_METHODS]);
  for (const method of ['sepa_debit', 'us_bank_account', 'bacs_debit', 'boleto', 'oxxo', 'konbini', 'customer_balance', 'multibanco']) {
    assert.ok(first.params.excluded_payment_method_types.includes(method), method);
  }
  assert.equal(first.params.payment_method_types, undefined);

  const pi = uid('pi');
  assert.equal((await sendEvent(hook, delayed(first, 'checkout.session.completed', { payment_status: 'unpaid', payment_intent: pi }))).status, 200);
  assert.equal(await used(code.id), 1);
  assert.equal(await held(code.id), 1);
  await endWindow(code.id, '192.0.2.40');
  assert.equal((await buyFrom(route, code.code, '192.0.2.41', 'Alex_1')).status, 200);
  assert.equal((await buyFrom(route, code.code, '192.0.2.40', 'Bot_2z')).status, 422);
  assert.equal((await buyFrom(route, code.code, '192.0.2.42', 'Sam_12')).status, 422);
  assert.equal(await used(code.id), 2);

  assert.equal((await sendEvent(hook, delayed(first, 'checkout.session.async_payment_succeeded', { payment_status: 'paid', payment_intent: pi }))).status, 200);
  assert.equal(await used(code.id), 2);
  assert.equal(await held(code.id), 1);
  assert.equal(await prisma.order.count({ where: { paymentIntentId: pi } }), 1);

  const open = await makeCode({ usageLimit: null });
  assert.equal((await buyFrom(route, open.code, '192.0.2.43')).status, 200);
  assert.equal(stripe.created.at(-1).params.excluded_payment_method_types, undefined);
  assert.equal((await buy(route, '')).status, 200);
  assert.equal(stripe.created.at(-1).params.excluded_payment_method_types, undefined);
});

test('a delayed payment that succeeds later counts its use once, and a failure gives the held use back', { skip: dbSkip }, async () => {
  const code = await makeCode({ usageLimit: 5 });
  const stripe = fakeStripe();
  const route = await checkoutRoute(stripe);
  const hook = await webhookRoute();
  assert.equal((await buyFrom(route, code.code, '192.0.2.50')).status, 200);
  const session = stripe.created.at(-1);
  const pi = uid('pi');
  await sendEvent(hook, delayed(session, 'checkout.session.completed', { payment_status: 'unpaid', payment_intent: pi }));
  assert.equal(await used(code.id), 1);
  assert.equal(await held(code.id), 1);
  const succeeded = delayed(session, 'checkout.session.async_payment_succeeded', { payment_status: 'paid', payment_intent: pi });
  assert.equal((await sendEvent(hook, succeeded)).status, 200);
  assert.equal((await sendEvent(hook, succeeded)).status, 200);
  assert.equal(await used(code.id), 1);
  assert.equal(await prisma.order.count({ where: { paymentIntentId: pi } }), 1);

  assert.equal((await buyFrom(route, code.code, '192.0.2.51')).status, 200);
  const other = stripe.created.at(-1);
  await sendEvent(hook, delayed(other, 'checkout.session.completed', { payment_status: 'unpaid' }));
  assert.equal(await used(code.id), 2);
  await sendEvent(hook, delayed(other, 'checkout.session.async_payment_failed', { payment_status: 'unpaid' }));
  assert.equal(await used(code.id), 1);
  assert.equal(await held(code.id), 0);
});

test('a delayed success that arrives before the unpaid completion does not count the use twice', { skip: dbSkip }, async () => {
  const code = await makeCode({ usageLimit: 5 });
  const stripe = fakeStripe();
  const route = await checkoutRoute(stripe);
  const hook = await webhookRoute();
  assert.equal((await buyFrom(route, code.code, '192.0.2.60')).status, 200);
  const session = stripe.created.at(-1);
  const pi = uid('pi');
  await sendEvent(hook, delayed(session, 'checkout.session.async_payment_succeeded', { payment_status: 'paid', payment_intent: pi }));
  assert.equal(await used(code.id), 1);
  assert.equal(await held(code.id), 0);
  await sendEvent(hook, delayed(session, 'checkout.session.completed', { payment_status: 'unpaid', payment_intent: pi }));
  assert.equal(await used(code.id), 1);
});
