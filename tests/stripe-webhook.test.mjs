import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createContext, SourceTextModule, SyntheticModule } from 'node:vm';
import Stripe from 'stripe';

const platformSecret = 'whsec_platform_fixture';
const connectSecret = 'whsec_connect_fixture';
const stripe = new Stripe('sk_test_fixture');

async function handler({ failOrder = false } = {}) {
  const orders = [];
  const users = [];
  const mails = [];
  let codeUses = 0;
  const prisma = {
    shop: { findUnique: async () => ({ name: 'Fixture shop', owner: { stripeAccountId: 'acct_fixture' } }) },
    product: { findMany: async () => [{ id: 'product_fixture', name: 'Rank', price: 10, action: 'rank {nickname}', category: { internalIp: 'survival' } }] },
    order: {
      findUnique: async ({ where }) => orders.find((order) => order.paymentIntentId === where.paymentIntentId),
      create: async ({ data }) => {
        if (failOrder) throw new Error('Temporary database failure');
        const order = { id: `order_${orders.length}`, ...data };
        orders.push(order);
        return order;
      },
    },
    promoCode: { update: async () => { codeUses++; } },
    user: { update: async (args) => { users.push(args); } },
    theme: { findMany: async () => [] },
  };
  const context = createContext({
    Response,
    console: { error() {} },
    process: { env: { STRIPE_SECRET_KEY: 'sk_test_fixture', STRIPE_WEBHOOK_SECRET: platformSecret, STRIPE_WEBHOOK_SECRET_CONNECT: connectSecret } },
  });
  const mocks = {
    stripe: { default: Stripe },
    '@/lib/config': { PLATFORM_FEE_PERCENT: 5 },
    '@/lib/prisma': { prisma },
    '@/lib/mail': { isMailConfigured: () => true, sendMail: async (mail) => { mails.push(mail); } },
    '@/lib/currencies': { formatMoney: (value, currency) => `${value} ${currency}` },
    '@/lib/email-templates': { renderReceipt: () => 'Receipt' },
  };
  const cache = new Map();
  async function link(specifier) {
    if (cache.has(specifier)) return cache.get(specifier);
    let linkedModule;
    if (specifier === '@/lib/stripe') {
      linkedModule = new SourceTextModule(await readFile(new URL('../src/lib/stripe.js', import.meta.url), 'utf8'), { context });
      cache.set(specifier, linkedModule);
      await linkedModule.link(link);
    } else {
      const exports = mocks[specifier];
      assert.ok(exports, `Unexpected dependency: ${specifier}`);
      linkedModule = new SyntheticModule(Object.keys(exports), function () {
        for (const [key, value] of Object.entries(exports)) this.setExport(key, value);
      }, { context });
      cache.set(specifier, linkedModule);
    }
    return linkedModule;
  }
  const route = new SourceTextModule(await readFile(new URL('../src/app/api/webhooks/stripe/route.js', import.meta.url), 'utf8'), { context });
  await route.link(link);
  await route.evaluate();
  return {
    orders, users, mails,
    get codeUses() { return codeUses; },
    async send(event, secret = connectSecret) {
      const payload = JSON.stringify(event);
      const signature = stripe.webhooks.generateTestHeaderString({ payload, secret });
      return route.namespace.POST(new Request('http://localhost/api/webhooks/stripe', {
        method: 'POST', body: payload, headers: { 'stripe-signature': signature },
      }));
    },
  };
}

function checkout(overrides = {}, eventType = 'checkout.session.completed') {
  return {
    type: eventType, account: 'acct_fixture',
    data: { object: {
      id: 'cs_fixture', mode: 'payment', payment_status: 'paid', payment_intent: 'pi_fixture',
      amount_total: 1000, currency: 'usd', customer_details: { email: 'buyer@example.com' },
      metadata: { shop_id: 'shop_fixture', nickname: 'Player', code_id: 'promo_fixture', items: '[{"id":"product_fixture","q":1}]' },
      ...overrides,
    } },
  };
}

for (const payment_status of ['unpaid', undefined, 'unexpected']) {
  test(`does not fulfill a checkout with payment status ${payment_status}`, async () => {
    const app = await handler();
    assert.equal((await app.send(checkout({ payment_status }))).status, 200);
    assert.equal(app.orders.length, 0);
    assert.equal(app.mails.length, 0);
    assert.equal(app.codeUses, 0);
  });
}

for (const type of ['checkout.session.completed', 'checkout.session.async_payment_succeeded']) {
  test(`fulfills a paid ${type} once`, async () => {
    const app = await handler();
    const event = checkout({}, type);
    assert.equal((await app.send(event)).status, 200);
    assert.equal((await app.send(event)).status, 200);
    assert.equal(app.orders.length, 1);
    assert.equal(app.orders[0].price, 10);
    assert.equal(app.orders[0].serverIp, 'survival');
    assert.equal(app.orders[0].nickname, 'Player');
    assert.equal(app.codeUses, 1);
    assert.equal(app.mails.length, 1);
  });
}

test('waits for delayed payment, then fulfills once across both event types', async () => {
  const app = await handler();
  await app.send(checkout({ payment_status: 'unpaid' }));
  assert.equal(app.orders.length, 0);
  await app.send(checkout({}, 'checkout.session.async_payment_succeeded'));
  await app.send(checkout());
  assert.equal(app.orders.length, 1);
  assert.equal(app.codeUses, 1);
});

test('rejects invalid signatures before writing anything', async () => {
  const app = await handler();
  assert.equal((await app.send(checkout(), 'whsec_wrong')).status, 400);
  assert.equal(app.orders.length, 0);
});

test('ignores checkouts belonging to another connected account', async () => {
  const app = await handler();
  await app.send({ ...checkout(), account: 'acct_other' });
  assert.equal(app.orders.length, 0);
});

test('ignores setup sessions and failed delayed payments', async () => {
  const app = await handler();
  await app.send(checkout({ mode: 'setup' }));
  await app.send(checkout({ payment_status: 'unpaid' }, 'checkout.session.async_payment_failed'));
  assert.equal(app.orders.length, 0);
});

test('returns 500 on database failure so Stripe retries', async () => {
  const app = await handler({ failOrder: true });
  assert.equal((await app.send(checkout())).status, 500);
  assert.equal(app.mails.length, 0);
});

for (const payment_status of ['paid', 'no_payment_required', 'unpaid']) {
  test(`subscription checkout with ${payment_status} has the correct entitlement`, async () => {
    const app = await handler();
    const event = checkout({ mode: 'subscription', payment_status, metadata: { userId: 'user_fixture' }, subscription: 'sub_fixture', customer: 'cus_fixture' });
    delete event.account;
    assert.equal((await app.send(event, platformSecret)).status, 200);
    assert.equal(app.users.length, payment_status === 'unpaid' ? 0 : 1);
    assert.equal(app.orders.length, 0);
  });
}

test('connected-account subscriptions cannot grant platform Pro access', async () => {
  const app = await handler();
  await app.send(checkout({ mode: 'subscription', metadata: { userId: 'user_fixture' } }));
  await app.send({ type: 'customer.subscription.updated', account: 'acct_fixture', data: { object: { id: 'sub_fixture', status: 'active', metadata: { userId: 'user_fixture' } } } });
  assert.equal(app.users.length, 0);
});
