import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, test } from 'node:test';
import { createContext, SourceTextModule, SyntheticModule } from 'node:vm';
import Stripe from 'stripe';

import { bridge, closePrisma, dbSkip, dropUsers, makeUser, testPrisma } from './helpers/db.mjs';
import { quickshopCheckout } from './helpers/checkout-proof.mjs';

const platformSecret = 'whsec_platform_fixture';
const connectSecret = 'whsec_connect_fixture';
const stripe = new Stripe('sk_test_fixture');

function proSubscription(overrides = {}) {
  return { id: 'sub_fixture', status: 'active', customer: 'cus_fixture', metadata: { userId: 'user_fixture' }, items: { data: [{ price: { id: 'price_fixture', lookup_key: 'quickshop_pro_monthly' } }] }, ...overrides };
}

const CODE_SHOPS = new Map([['promo_fixture', 'shop_fixture'], ['promo_other_shop', 'shop_other']]);

const RANK = { id: 'product_fixture', name: 'Rank', price: 10, action: 'rank {nickname}', category: { internalIp: 'survival' } };

async function handler({ failOrder = false, subscription = proSubscription(), storedSubscriptionId = 'sub_fixture', products = [RANK], deletedAt = null, beforeWrite = null, db = null, proThemes = [], invoices = new Map(), refunds = new Map(), charges = () => ({ fee: 50 }), now = null, customerId = 'cus_fixture' } = {}) {
  const stripeCalls = [];
  // Platform-side lookups of the application fee a payment carries.
  const feeCalls = [];
  const intentReads = new Map();
  const creditNotes = [];
  const orders = [];
  const shopUpdates = [];
  const users = [];
  const mails = [];
  const deauthorized = [];
  const retrieved = [];
  const canceled = [];
  const stockWrites = [];
  let codeUses = 0;
  class FixtureStripe extends Stripe {
    constructor(...args) {
      super(...args);
      this.subscriptions = {
        retrieve: async (id) => { retrieved.push(id); return typeof subscription === 'function' ? subscription(id) : subscription; },
        cancel: async (id, params, options) => { canceled.push({ id, params, options }); return { id, status: 'canceled' }; },
      };
      this.paymentIntents = {
        retrieve: async (id, params, options) => {
          stripeCalls.push(['paymentIntents.retrieve', id, options]);
          // What Stripe shows about the payment: the platform fee on it and the application fee it created,
          // which Stripe adds a moment after the charge (`lag` reads without it).
          const { fee = 0, lag = 0, refunded = false, dispute = null } = charges(id);
          const reads = (intentReads.get(id) ?? 0) + 1;
          intentReads.set(id, reads);
          const created = fee > 0 && reads > lag;
          return { id, application_fee_amount: fee > 0 ? fee : null, latest_charge: { id: `ch_${id}`, receipt_url: `https://pay.stripe.com/receipts/${id}`, application_fee: created ? `fee_${id}` : null, refunded, disputed: Boolean(dispute) } };
        },
      };
      this.disputes = {
        list: async (params, options) => {
          stripeCalls.push(['disputes.list', params, options]);
          const { dispute = null } = charges(params.charge.replace(/^ch_/, ''));
          return { data: dispute ? [dispute] : [] };
        },
      };
      this.applicationFees = {
        retrieve: async (id, params, options) => {
          feeCalls.push([id, options]);
          const { fee = 0, collector = 'platform', account = 'acct_fixture' } = charges(id.replace(/^fee_/, ''));
          if (collector !== 'platform') throw Object.assign(new Error(`No such application fee: '${id}'`), { statusCode: 404, code: 'resource_missing' });
          return { id, account, amount: fee };
        },
      };
      this.invoices = {
        retrieve: async (id, params, options) => { stripeCalls.push(['invoices.retrieve', id, options]); return [...invoices.values()].find((invoice) => invoice.id === id); },
      };
      this.invoicePayments = {
        list: async (params, options) => {
          stripeCalls.push(['invoicePayments.list', params, options]);
          const invoice = invoices.get(params.payment?.payment_intent);
          return { data: invoice ? [{ invoice }] : [] };
        },
      };
      this.refunds = { list: async (params) => ({ data: refunds.get(params.payment_intent) ?? [] }) };
      this.creditNotes = {
        list: async (params) => ({ data: creditNotes.filter((note) => note.params.invoice === params.invoice).map((note) => ({ status: 'issued', refunds: note.params.refunds })) }),
        create: async (params, options) => { creditNotes.push({ params, options }); return { id: `cn_${creditNotes.length}`, ...params }; },
      };
    }
  }
  const account = { id: 'user_fixture', accountType: 'PRO', stripeSubscriptionId: storedSubscriptionId, stripeSubscriptionStatus: null, stripeCustomerId: customerId, deletedAt };
  const matches = (where) => Object.entries(where).every(([key, value]) => account[key] === value);
  const prisma = db ?? {
    shop: {
      findUnique: async () => ({ name: 'Fixture shop', owner: { stripeAccountId: 'acct_fixture' } }),
      updateMany: async (args) => { shopUpdates.push(args); return { count: 1 }; },
    },
    product: {
      findMany: async () => products,
      // Stock is taken with a conditional update, like Postgres does it: only while enough is left.
      updateMany: async ({ where, data }) => {
        const row = products.find((item) => item.id === where.id);
        if (!row || row.stock == null) return { count: 0 };
        if (where.stock?.gte != null && row.stock < where.stock.gte) return { count: 0 };
        row.stock = data.stock?.decrement != null ? row.stock - data.stock.decrement : data.stock;
        stockWrites.push([row.id, row.stock]);
        return { count: 1 };
      },
      findUnique: async ({ where }) => products.find((item) => item.id === where.id) ?? null,
    },
    order: {
      findUnique: async ({ where }) => orders.find((order) => order.paymentIntentId === where.paymentIntentId),
      create: async ({ data }) => {
        if (failOrder) throw new Error('Temporary database failure');
        // orders.paymentIntentId is unique in the database.
        if (data.paymentIntentId && orders.some((order) => order.paymentIntentId === data.paymentIntentId)) {
          throw Object.assign(new Error('Unique constraint failed on the fields: (`paymentIntentId`)'), { code: 'P2002' });
        }
        const order = { id: `order_${orders.length}`, ...data };
        orders.push(order);
        return order;
      },
    },
    promoCode: {
      updateMany: async ({ where }) => {
        if (CODE_SHOPS.get(where.id) !== where.shopId) return { count: 0 };
        codeUses++;
        return { count: 1 };
      },
    },
    user: {
      update: async (args) => { users.push(args); },
      updateMany: async (args) => {
        if (beforeWrite) await beforeWrite(account);
        if (!matches(args.where)) return { count: 0 };
        users.push(args);
        for (const [key, value] of Object.entries(args.data)) if (value !== undefined) account[key] = value;
        return { count: 1 };
      },
      findFirst: async ({ where }) => (matches(where) ? { ...account } : null),
    },
    theme: { findMany: async () => proThemes },
    $transaction: async (fn) => fn(prisma),
  };
  const context = createContext({
    Response,
    URL,
    // A fixed clock for code that reads Date.now(), when a test needs one.
    ...(now === null ? {} : { Date: class extends Date { static now() { return now; } } }),
    console: { error() {}, warn() {}, info() {} },
    process: { env: { STRIPE_SECRET_KEY: 'sk_test_fixture', STRIPE_WEBHOOK_SECRET: platformSecret, STRIPE_WEBHOOK_SECRET_CONNECT: connectSecret } },
  });
  const mocks = {
    stripe: { default: FixtureStripe },
    '@/lib/config': { PLATFORM_FEE_PERCENT: 5 },
    '@/lib/prisma': { prisma },
    '@/lib/mail': { isMailConfigured: () => true, sendMail: async (mail) => { mails.push(mail); } },
    '@/lib/currencies': { formatMoney: (value, currency) => `${value} ${currency}`, ZERO_DECIMAL: new Set(['JPY']) },
    '@/lib/email-templates': { renderReceipt: (receipt) => JSON.stringify(receipt), renderOrderAlert: (alert) => JSON.stringify(alert), renderRefund: (refund) => JSON.stringify(refund) },
    '@/lib/promo-codes': { consumePromoReservation: async () => true, releasePromoReservation: async () => true },
    '@/lib/stock-holds': { consumeStockHold: async () => false, releaseStockHold: async () => 0 },
    '@/lib/stripe-gone': { forgetDeauthorizedAccount: async (account) => { deauthorized.push(account); return 1; } },
    '@/lib/msg': { msg: (text) => text },
  };
  const cache = new Map();
  async function link(specifier) {
    if (cache.has(specifier)) return cache.get(specifier);
    let linkedModule;
    if (['@/lib/stripe', '@/lib/order-routing', '@/lib/order-delivery', '@/lib/pro-plan', '@/lib/plans', '@/lib/plan-billing', '@/lib/issuer', '@/content/legal-v2/owner', '@/lib/product-commands', '@/lib/product-config', '@/lib/order-lines', '@/lib/orders', '@/lib/billing-documents', '@/lib/buyer-mail', '@/lib/checkout-proof'].includes(specifier)) {
      linkedModule = new SourceTextModule(await readFile(new URL(`../src/${specifier.slice(2)}.js`, import.meta.url), 'utf8'), { context });
      cache.set(specifier, linkedModule);
      await linkedModule.link(link);
    } else if (specifier.startsWith('node:')) {
      const host = await import(specifier);
      linkedModule = new SyntheticModule(Object.keys(host), function () {
        for (const [key, value] of Object.entries(host)) this.setExport(key, value);
      }, { context });
      cache.set(specifier, linkedModule);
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
    orders, users, mails, retrieved, canceled, account, shopUpdates, stripeCalls, creditNotes, feeCalls, stockWrites, deauthorized,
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

// A payment checkout naming a shop is signed like the checkout route signs it, at a 50 fee unless its
// metadata names one; `unsigned: true` keeps the metadata as given, like a checkout quickshop did not open.
function checkout({ unsigned = false, ...overrides } = {}, eventType = 'checkout.session.completed') {
  const object = {
    id: 'cs_fixture', mode: 'payment', payment_status: 'paid', payment_intent: 'pi_fixture',
    amount_total: 1000, currency: 'usd', customer_details: { email: 'buyer@example.com' },
    metadata: { shop_id: 'shop_fixture', nickname: 'Player', code_id: 'promo_fixture', items: '[{"id":"product_fixture","q":1}]' },
    ...overrides,
  };
  if (!unsigned && object.mode === 'payment' && object.metadata?.shop_id) {
    Object.assign(object, quickshopCheckout(object.metadata, { created: object.created, fee: object.metadata.fee_amount ?? '50' }));
  }
  return { type: eventType, account: 'acct_fixture', data: { object } };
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

test('a seller account that left the platform is unlinked, a platform-level event of that type is not', async () => {
  const app = await handler();
  assert.equal((await app.send({ type: 'account.application.deauthorized', account: 'acct_fixture', data: { object: { id: 'ca_1' } } })).status, 200);
  assert.deepEqual(app.deauthorized, ['acct_fixture']);
  await app.send({ type: 'account.application.deauthorized', data: { object: { id: 'ca_2' } } });
  assert.deepEqual(app.deauthorized, ['acct_fixture']);
});

test('ignores checkouts belonging to another connected account', async () => {
  const app = await handler();
  await app.send({ ...checkout(), account: 'acct_other' });
  assert.equal(app.orders.length, 0);
});

test('a paid checkout on the platform account never becomes an order, whatever shop it names', async () => {
  for (const type of ['checkout.session.completed', 'checkout.session.async_payment_succeeded']) {
    const app = await handler();
    const event = checkout({}, type);
    delete event.account;
    assert.equal((await app.send(event, platformSecret)).status, 200);
    assert.equal(app.orders.length, 0);
    assert.equal(app.codeUses, 0);
    assert.equal(app.mails.length, 0);
  }
});

test('a paid checkout without a payment intent is not recorded, so a resent event can never add a second order', async () => {
  const app = await handler();
  const event = checkout({ payment_intent: null });
  assert.equal((await app.send(event)).status, 200);
  assert.equal((await app.send(event)).status, 200);
  assert.equal(app.orders.length, 0);
  assert.equal(app.mails.length, 0);
});

test('the same event delivered twice at once records one order and sends one receipt', async () => {
  const app = await handler();
  const event = checkout();
  const statuses = (await Promise.all([app.send(event), app.send(event)])).map((res) => res.status);
  assert.deepEqual(statuses, [200, 200]);
  assert.equal(app.orders.length, 1);
  assert.equal(app.mails.length, 1);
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

function platformEvent(type, object) {
  return { type, data: { object } };
}

test('a stale active subscription update after cancellation does not restore Pro', async () => {
  const app = await handler({ subscription: proSubscription({ status: 'canceled' }) });
  await app.send(platformEvent('customer.subscription.updated', proSubscription({ status: 'active' })), platformSecret);
  assert.deepEqual(app.retrieved, ['sub_fixture']);
  assert.equal(app.users.length, 1);
  assert.equal(app.users[0].data.accountType, 'BASIC');
  assert.ok(!app.users.some((u) => u.data.accountType === 'PRO'));
});

test('a stale checkout.session.completed after cancellation does not restore Pro', async () => {
  const app = await handler({ subscription: proSubscription({ status: 'canceled' }) });
  const event = checkout({ mode: 'subscription', metadata: { userId: 'user_fixture' }, subscription: 'sub_fixture', customer: 'cus_fixture' });
  delete event.account;
  assert.equal((await app.send(event, platformSecret)).status, 200);
  assert.deepEqual(app.retrieved, ['sub_fixture']);
  assert.equal(app.users.length, 0);
});

test('an old deletion event cannot downgrade a seller who now pays for a different subscription', async () => {
  const app = await handler({ subscription: proSubscription({ id: 'sub_old', status: 'canceled' }), storedSubscriptionId: 'sub_new' });
  await app.send(platformEvent('customer.subscription.deleted', proSubscription({ id: 'sub_old', status: 'canceled' })), platformSecret);
  assert.equal(app.users.length, 0);
});

test('a stale deletion event cannot downgrade a subscription that is active again', async () => {
  const app = await handler();
  await app.send(platformEvent('customer.subscription.deleted', proSubscription({ status: 'canceled' })), platformSecret);
  assert.equal(app.users.length, 1);
  assert.equal(app.users[0].data.accountType, 'PRO');
});

test('a subscription for another product grants nothing, and a quickpay plan grants the same shared plan', async () => {
  const other = proSubscription({ metadata: {}, items: { data: [{ price: { id: 'price_other', lookup_key: 'some_other_monthly' } }] } });
  const app = await handler({ subscription: other });
  await app.send(platformEvent('customer.subscription.updated', other), platformSecret);
  assert.equal(app.users.length, 0);

  const quickpay = proSubscription({ metadata: { userId: 'user_fixture', app: 'quickpay' }, items: { data: [{ price: { id: 'price_net', lookup_key: 'quicksystems_network_monthly_eur' } }] } });
  const shared = await handler({ subscription: quickpay });
  await shared.send(platformEvent('customer.subscription.updated', quickpay), platformSecret);
  assert.equal(shared.users.length, 1);
  assert.equal(shared.users[0].data.accountType, 'NETWORK');
});

test('a userId in subscription metadata never grants a plan on its own: only a plan price does', async () => {
  for (const items of [[], [{ price: { id: 'price_other', lookup_key: 'some_other_monthly' } }], [{ price: { id: 'price_role', metadata: { quicksystems_plan: 'gold' } } }]]) {
    const sub = proSubscription({ id: 'sub_other', metadata: { userId: 'user_fixture', app: 'quickshop' }, items: { data: items } });
    const app = await handler({ subscription: sub, storedSubscriptionId: null });
    await app.send(platformEvent('customer.subscription.updated', sub), platformSecret);
    assert.equal(app.users.length, 0, JSON.stringify(items));
    assert.equal(app.canceled.length, 0);
  }
});

test("a plan subscription billed to someone else's customer never changes the account its metadata names", async () => {
  const foreign = proSubscription({ id: 'sub_attacker', customer: 'cus_attacker', metadata: { userId: 'user_fixture' }, items: { data: [{ price: { id: 'price_net', lookup_key: 'quicksystems_network_monthly_eur' } }] } });
  const app = await handler({ subscription: foreign, storedSubscriptionId: null });
  await app.send(platformEvent('customer.subscription.updated', foreign), platformSecret);
  assert.equal(app.users.length, 0);

  const event = checkout({ mode: 'subscription', metadata: { userId: 'user_fixture' }, client_reference_id: 'user_fixture', subscription: 'sub_attacker', customer: 'cus_attacker' });
  delete event.account;
  assert.equal((await app.send(event, platformSecret)).status, 200);
  assert.equal(app.users.length, 0);

  // An account without a customer is reached only through its own checkout, never by metadata alone.
  const fresh = await handler({ subscription: foreign, storedSubscriptionId: null, customerId: null });
  await fresh.send(platformEvent('customer.subscription.updated', foreign), platformSecret);
  assert.equal(fresh.users.length, 0);
});

test('a checkout grants the plan only when its subscription bills the same customer as the session', async () => {
  const app = await handler({ storedSubscriptionId: null });
  const mismatched = checkout({ mode: 'subscription', metadata: { userId: 'user_fixture' }, subscription: 'sub_fixture', customer: 'cus_other' });
  delete mismatched.account;
  assert.equal((await app.send(mismatched, platformSecret)).status, 200);
  assert.equal(app.users.length, 0);

  const matching = checkout({ mode: 'subscription', metadata: { userId: 'user_fixture' }, subscription: 'sub_fixture', customer: 'cus_fixture' });
  delete matching.account;
  assert.equal((await app.send(matching, platformSecret)).status, 200);
  assert.equal(app.users.length, 1);
  assert.equal(app.users[0].data.accountType, 'PRO');
  assert.equal(app.users[0].data.stripeSubscriptionId, 'sub_fixture');
});

test('a Stripe outage while re-reading the subscription returns 500 so Stripe retries', async () => {
  const app = await handler({ subscription: () => { throw new Error('Stripe unavailable'); } });
  const res = await app.send(platformEvent('customer.subscription.updated', proSubscription()), platformSecret);
  assert.equal(res.status, 500);
  assert.equal(app.users.length, 0);
});

test('a paid cart spanning two servers is recorded once and split so each server runs only its own commands', async () => {
  const lobby = { id: 'product_lobby', name: 'Lobby VIP', price: 2, action: 'lp user {player} parent add lobbyvip', categoryId: 'mode_lobby', category: { internalIp: 'lobby' } };
  const tag = { id: 'product_tag', name: 'Tag', price: 2, action: 'tag {player}', categoryId: 'mode_survival', category: { internalIp: 'survival' } };
  const cape = { id: 'product_cape', name: 'Cape', price: 1, action: 'cape {player}', categoryId: null, category: null };
  const app = await handler({ products: [tag, lobby, cape] });
  const items = JSON.stringify([{ id: 'product_tag', q: 2 }, { id: 'product_lobby', q: 1 }, { id: 'product_cape', q: 1 }]);
  assert.equal((await app.send(checkout({ metadata: { shop_id: 'shop_fixture', nickname: 'Player', items } }))).status, 200);
  assert.equal(app.orders.length, 1);
  assert.equal(app.orders[0].serverIp, 'lobby + survival');
  assert.deepEqual(JSON.parse(app.orders[0].actions), [
    { type: 'command', command: 'tag {player}', part: 1, server: 'survival', mode: 'mode_survival' },
    { type: 'command', command: 'tag {player}', part: 1, server: 'survival', mode: 'mode_survival' },
    { type: 'command', command: 'lp user {player} parent add lobbyvip', part: 0, server: 'lobby', mode: 'mode_lobby' },
    { type: 'command', command: 'cape {player}', part: 2, server: '', mode: null },
  ]);
});

test('a paid cart on one server, with or without unrouted products, keeps that server', async () => {
  const free = { id: 'product_free', name: 'Cape', price: 1, action: 'cape {player}', category: null };
  const app = await handler({ products: [free, RANK] });
  const items = JSON.stringify([{ id: 'product_free', q: 2 }, { id: 'product_fixture', q: 1 }]);
  await app.send(checkout({ metadata: { shop_id: 'shop_fixture', nickname: 'Player', items } }));
  assert.equal(app.orders[0].serverIp, 'survival');
  assert.equal(JSON.parse(app.orders[0].actions).length, 3);
});

test('a paid order runs every command of a product once per unit, with the order variables filled in', async () => {
  const kit = { id: 'product_kit', name: 'Starter kit', price: 4.5, action: 'give {player} diamond 64\n/broadcast {player} bought {product} for {price} {currency} at {shop} ({order_id})', category: null };
  const app = await handler({ products: [kit] });
  const items = JSON.stringify([{ id: 'product_kit', q: 2 }]);
  await app.send(checkout({ currency: 'eur', metadata: { shop_id: 'shop_fixture', nickname: 'Player', items } }));
  const order = app.orders[0];
  assert.match(order.id, /^order_[0-9a-f]{16}$/);
  const line = `broadcast {player} bought Starter kit for 4.50 EUR at Fixture shop (${order.id})`;
  assert.deepEqual(JSON.parse(order.actions), [
    { type: 'command', command: 'give {player} diamond 64' },
    { type: 'command', command: line },
    { type: 'command', command: 'give {player} diamond 64' },
    { type: 'command', command: line },
  ]);
});

test('a legacy code_id naming another shop\'s promo code is never counted', async () => {
  const app = await handler();
  const event = checkout({ payment_intent: 'pi_forged', metadata: { shop_id: 'shop_fixture', nickname: 'Player', code_id: 'promo_other_shop', items: '[{"id":"product_fixture","q":1}]' } });
  assert.equal((await app.send(event)).status, 200);
  assert.equal(app.orders.length, 1);
  assert.equal(app.codeUses, 0);
});

test('a past_due Pro subscription keeps its id and records the status instead of clearing them', async () => {
  const app = await handler({ subscription: proSubscription({ status: 'past_due' }) });
  assert.equal((await app.send(platformEvent('customer.subscription.updated', proSubscription({ status: 'past_due' })), platformSecret)).status, 200);
  assert.equal(app.users.length, 1);
  assert.equal(app.users[0].data.accountType, 'BASIC');
  assert.equal('stripeSubscriptionId' in app.users[0].data, false);
  assert.equal(app.users[0].where.deletedAt, null);
  assert.equal(app.account.stripeSubscriptionId, 'sub_fixture');
  assert.equal(app.account.stripeSubscriptionStatus, 'past_due');
});

test('a recovered subscription never sets a deleted account to Pro and is canceled in Stripe', async () => {
  const app = await handler({ deletedAt: new Date('2026-11-01T00:00:00Z'), storedSubscriptionId: 'sub_fixture' });
  app.account.accountType = 'BASIC';
  assert.equal((await app.send(platformEvent('customer.subscription.updated', proSubscription({ status: 'active' })), platformSecret)).status, 200);
  assert.equal(app.users.length, 0);
  assert.equal(app.account.accountType, 'BASIC');
  assert.deepEqual(app.canceled.map((c) => c.id), ['sub_fixture']);
  assert.match(app.canceled[0].options.idempotencyKey, /sub_fixture/);
});

test('a subscription checkout for a deleted account grants nothing and cancels the subscription', async () => {
  const app = await handler({ deletedAt: new Date('2026-11-01T00:00:00Z'), storedSubscriptionId: null });
  app.account.accountType = 'BASIC';
  const event = checkout({ mode: 'subscription', metadata: { userId: 'user_fixture' }, subscription: 'sub_fixture', customer: 'cus_fixture' });
  delete event.account;
  assert.equal((await app.send(event, platformSecret)).status, 200);
  assert.equal(app.users.length, 0);
  assert.equal(app.account.accountType, 'BASIC');
  assert.deepEqual(app.canceled.map((c) => c.id), ['sub_fixture']);
});

test('a deletion that lands between the read and the Pro write is not overwritten', async () => {
  const app = await handler({ beforeWrite: (row) => { row.deletedAt = new Date(); } });
  app.account.accountType = 'BASIC';
  assert.equal((await app.send(platformEvent('customer.subscription.updated', proSubscription({ status: 'active' })), platformSecret)).status, 200);
  assert.equal(app.users.length, 0);
  assert.equal(app.account.accountType, 'BASIC');
  assert.deepEqual(app.canceled.map((c) => c.id), ['sub_fixture']);
});

test('events for a deleted account with an ended or foreign subscription cancel nothing', async () => {
  const ended = await handler({ deletedAt: new Date(), subscription: proSubscription({ status: 'canceled' }) });
  await ended.send(platformEvent('customer.subscription.deleted', proSubscription({ status: 'canceled' })), platformSecret);
  assert.equal(ended.users.length, 0);
  assert.equal(ended.canceled.length, 0);
  const other = proSubscription({ metadata: { userId: 'user_fixture', app: 'quickpay' }, items: { data: [{ price: { id: 'price_other', lookup_key: 'quickpay_pro_monthly' } }] } });
  const foreign = await handler({ deletedAt: new Date(), subscription: other });
  await foreign.send(platformEvent('customer.subscription.updated', other), platformSecret);
  assert.equal(foreign.users.length, 0);
  assert.equal(foreign.canceled.length, 0);
});

test('a new active subscription does not replace a different one that is still active', async () => {
  const app = await handler({
    storedSubscriptionId: 'sub_current',
    subscription: (id) => proSubscription({ id, status: 'active' }),
  });
  await app.send(platformEvent('customer.subscription.updated', proSubscription({ id: 'sub_second' })), platformSecret);
  assert.equal(app.users.length, 0);
  assert.equal(app.account.stripeSubscriptionId, 'sub_current');
});

test('the receipt links the Stripe receipt and the invoice Checkout made, and only looks one up when there is one', async () => {
  const invoice = { id: 'in_fixture', status: 'paid', number: 'SHOP-0042', hosted_invoice_url: 'https://invoice.stripe.com/i/fixture', invoice_pdf: 'https://pay.stripe.com/invoice/fixture/pdf' };
  const app = await handler({ invoices: new Map([['pi_fixture', invoice]]) });
  await app.send(checkout({ invoice: 'in_fixture' }));
  const receipt = JSON.parse(app.mails[0].html);
  assert.deepEqual(receipt.documents, {
    receiptUrl: 'https://pay.stripe.com/receipts/pi_fixture',
    invoiceUrl: 'https://invoice.stripe.com/i/fixture',
    invoicePdf: 'https://pay.stripe.com/invoice/fixture/pdf',
    invoiceNumber: 'SHOP-0042',
  });
  assert.ok(app.stripeCalls.every(([, , options]) => options?.stripeAccount === 'acct_fixture'));

  const plain = await handler();
  await plain.send(checkout({ payment_intent: 'pi_plain' }));
  const documents = JSON.parse(plain.mails[0].html).documents;
  assert.equal(documents.receiptUrl, 'https://pay.stripe.com/receipts/pi_plain');
  assert.equal(documents.invoicePdf, null);
  assert.deepEqual(plain.stripeCalls.map(([name]) => name), ['paymentIntents.retrieve']);
});

test('a platform refund of a quickshop Pro invoice gets one credit note, other invoices are left to their app', async () => {
  const pro = (id, app) => ({ id, status: 'paid', parent: { subscription_details: { metadata: app ? { app, userId: 'user_fixture' } : { userId: 'user_fixture' } } } });
  const app = await handler({
    invoices: new Map([['pi_shop', pro('in_shop', 'quickshop')], ['pi_pay', pro('in_pay', null)]]),
    refunds: new Map([['pi_shop', [{ id: 're_shop', status: 'succeeded', amount: 499, reason: 'duplicate' }]], ['pi_pay', [{ id: 're_pay', status: 'succeeded', amount: 499 }]]]),
  });
  const refund = (pi) => platformEvent('charge.refunded', { id: `ch_${pi}`, object: 'charge', refunded: true, payment_intent: pi });
  assert.equal((await app.send(refund('pi_shop'), platformSecret)).status, 200);
  assert.equal((await app.send(refund('pi_shop'), platformSecret)).status, 200);
  assert.equal((await app.send(refund('pi_pay'), platformSecret)).status, 200);
  assert.equal(app.creditNotes.length, 1);
  const [{ params, options }] = app.creditNotes;
  assert.equal(params.invoice, 'in_shop');
  assert.equal(params.amount, 499);
  assert.equal(params.reason, 'duplicate');
  assert.equal(options.stripeAccount, undefined);
  assert.equal(options.idempotencyKey, 'credit-note:re_shop');
  assert.equal(app.orders.length, 0);
});

test('a failing credit note never fails the refund event', async () => {
  const app = await handler({ invoices: new Map([['pi_shop', { id: 'in_shop', status: 'paid', parent: { subscription_details: { metadata: { app: 'quickshop' } } } }]]) });
  const res = await app.send(platformEvent('charge.refunded', { id: 'ch_x', object: 'charge', refunded: true, payment_intent: 'pi_shop' }), platformSecret);
  assert.equal(res.status, 200);
});

const pgUsers = [];
after(async () => {
  if (dbSkip) return;
  const prisma = await testPrisma();
  await dropUsers(prisma, pgUsers);
  await closePrisma();
});

async function blockerCodes(prisma, userId) {
  const [{ blockers }] = await prisma.$queryRaw`SELECT "quicksystems"."account_deletion_blockers"(${userId}) AS "blockers"`;
  return blockers.map((b) => b.code);
}

test('a past_due quickshop Pro subscription keeps the shared deletion blocker until it ends', { skip: dbSkip }, async () => {
  const prisma = await testPrisma();
  const user = await makeUser(prisma, { accountType: 'PRO', stripeSubscriptionId: 'sub_pg_due', stripeSubscriptionStatus: 'active' });
  pgUsers.push(user.id);
  let status = 'past_due';
  const app = await handler({ db: bridge(prisma), subscription: (id) => proSubscription({ id, status, metadata: { userId: user.id } }) });
  await app.send(platformEvent('customer.subscription.updated', proSubscription({ id: 'sub_pg_due', status: 'past_due', metadata: { userId: user.id } })), platformSecret);
  let row = await prisma.user.findUnique({ where: { id: user.id } });
  assert.equal(row.accountType, 'BASIC');
  assert.equal(row.stripeSubscriptionId, 'sub_pg_due');
  assert.equal(row.stripeSubscriptionStatus, 'past_due');
  assert.ok((await blockerCodes(prisma, user.id)).includes('pro_subscription'));
  const [{ result }] = await prisma.$queryRaw`SELECT "quicksystems"."account_deletion_execute"(${user.id}, 'quickshop', NULL::jsonb) AS "result"`;
  assert.equal(result.status, 'blocked');
  assert.equal((await prisma.user.findUnique({ where: { id: user.id } })).deletedAt, null);

  status = 'canceled';
  await app.send(platformEvent('customer.subscription.deleted', proSubscription({ id: 'sub_pg_due', status: 'canceled', metadata: { userId: user.id } })), platformSecret);
  row = await prisma.user.findUnique({ where: { id: user.id } });
  assert.equal(row.stripeSubscriptionStatus, 'canceled');
  assert.equal((await blockerCodes(prisma, user.id)).includes('pro_subscription'), false);
});

test('a recovered subscription leaves a tombstoned row untouched in the database', { skip: dbSkip }, async () => {
  const prisma = await testPrisma();
  const deletedAt = new Date('2026-11-01T00:00:00Z');
  const user = await makeUser(prisma, { accountType: 'BASIC', stripeSubscriptionId: 'sub_pg_tomb', stripeSubscriptionStatus: 'past_due', deletedAt });
  pgUsers.push(user.id);
  const app = await handler({ db: bridge(prisma), subscription: (id) => proSubscription({ id, status: 'active', metadata: { userId: user.id } }) });
  assert.equal((await app.send(platformEvent('customer.subscription.updated', proSubscription({ id: 'sub_pg_tomb', metadata: { userId: user.id } })), platformSecret)).status, 200);
  const row = await prisma.user.findUnique({ where: { id: user.id } });
  assert.equal(row.accountType, 'BASIC');
  assert.equal(row.stripeSubscriptionStatus, 'past_due');
  assert.equal(row.deletedAt.toISOString(), deletedAt.toISOString());
  assert.deepEqual(app.canceled.map((c) => c.id), ['sub_pg_tomb']);
});

test('a downgrade keeps the stored Pro theme, and the store renders the default theme until the plan is back', async () => {
  const app = await handler({ subscription: proSubscription({ status: 'canceled' }), proThemes: [{ id: 'neon' }] });
  assert.equal((await app.send(platformEvent('customer.subscription.deleted', proSubscription({ status: 'canceled' })), platformSecret)).status, 200);
  assert.equal(app.users[0].data.accountType, 'BASIC');
  // Nothing on the shops is written: the seller's theme choice and the shop's state stay as they were.
  assert.equal(app.shopUpdates.length, 0);
  const { load } = await import('./helpers/load.mjs');
  const look = await load('lib/storefront-theme.js');
  const row = { id: 'neon', proOnly: true, data: {} };
  assert.equal(look.resolveStoreTheme(row, 'BASIC').reason, 'pro');
  assert.equal(look.resolveStoreTheme(row, 'BASIC').applied, false);
  assert.equal(look.resolveStoreTheme(row, 'PRO').applied, true);
});

test('the order records the platform fee Stripe shows on the payment, which has to be the fee quickshop signed', async () => {
  const items = '[{"id":"product_fixture","q":1}]';
  for (const fee of [50, 0, 1000]) {
    const app = await handler({ charges: () => ({ fee }) });
    const metadata = { shop_id: 'shop_fixture', nickname: 'Player', items, fee_amount: String(fee) };
    assert.equal((await app.send(checkout({ metadata }))).status, 200);
    assert.equal(app.orders.length, 1, String(fee));
    assert.equal(app.orders[0].applicationFeeAmount, fee);
  }
  // A signed fee that is not a whole amount of minor units never matches a payment, so nothing is recorded.
  for (const fee_amount of ['abc', '-5', '12.5', '']) {
    const app = await handler();
    const metadata = { shop_id: 'shop_fixture', nickname: 'Player', items, fee_amount };
    assert.equal((await app.send(checkout({ metadata }))).status, 200);
    assert.equal(app.orders.length, 0, fee_amount);
  }
});

test('a checkout event retried after the payment was refunded or disputed records the order held, never deliverable', async () => {
  const items = '[{"id":"product_fixture","q":1}]';
  const metadata = { shop_id: 'shop_fixture', nickname: 'Player', items, fee_amount: '50' };
  const deliverable = (order) => !order.refundedAt && (!order.disputeId || Boolean(order.disputeClosedAt));

  const refunded = await handler({ charges: () => ({ fee: 50, refunded: true }) });
  assert.equal((await refunded.send(checkout({ metadata }))).status, 200);
  assert.equal(refunded.orders.length, 1);
  // The route runs in its own realm, so its dates are checked by their type tag.
  const isDate = (value) => Object.prototype.toString.call(value) === '[object Date]';
  assert.ok(isDate(refunded.orders[0].refundedAt), 'a fully refunded charge records a refunded order');
  assert.equal(deliverable(refunded.orders[0]), false);
  assert.ok(!refunded.stripeCalls.some(([name]) => name === 'disputes.list'), 'no dispute lookup for an undisputed charge');

  const open = { id: 'dp_open', status: 'needs_response', created: 1_800_000_000 };
  const disputed = await handler({ charges: () => ({ fee: 50, dispute: open }) });
  assert.equal((await disputed.send(checkout({ metadata }))).status, 200);
  const held = disputed.orders[0];
  assert.equal(held.disputeId, 'dp_open');
  assert.equal(held.disputeStatus, 'needs_response');
  assert.equal(held.disputedAt.getTime(), 1_800_000_000_000);
  assert.equal(held.disputeClosedAt, undefined);
  assert.equal(held.refundedAt, undefined);
  assert.equal(deliverable(held), false, 'an open dispute holds the order');
  const lookup = disputed.stripeCalls.find(([name]) => name === 'disputes.list');
  assert.deepEqual(JSON.parse(JSON.stringify(lookup.slice(1))), [{ charge: `ch_${held.paymentIntentId}`, limit: 1 }, { stripeAccount: 'acct_fixture' }]);

  const lost = await handler({ charges: () => ({ fee: 50, dispute: { id: 'dp_lost', status: 'lost', created: 1_800_000_000 } }) });
  await lost.send(checkout({ metadata }));
  assert.equal(lost.orders[0].disputeOutcome, 'lost');
  assert.ok(isDate(lost.orders[0].refundedAt), 'a lost dispute is a refund');
  assert.equal(deliverable(lost.orders[0]), false);

  const won = await handler({ charges: () => ({ fee: 50, dispute: { id: 'dp_won', status: 'won', created: 1_800_000_000 } }) });
  await won.send(checkout({ metadata }));
  assert.equal(won.orders[0].disputeOutcome, 'won');
  assert.equal(deliverable(won.orders[0]), true, 'a won dispute leaves the order deliverable');

  const clean = await handler({ charges: () => ({ fee: 50 }) });
  await clean.send(checkout({ metadata }));
  assert.equal(deliverable(clean.orders[0]), true);
  assert.equal(clean.orders[0].refundedAt, undefined);
});

// A seller owns their Stripe account: they can open a Checkout Session on it themselves, with any metadata
// and without the platform fee, and its events reach quickshop like the ones of quickshop's own checkouts.
const SELLER_ITEMS = '[{"id":"product_fixture","q":1}]';
const sellerMade = (metadata, type) => checkout({ unsigned: true, created: Math.floor(Date.now() / 1000), metadata }, type);
const nothingRecorded = (app) => {
  assert.equal(app.orders.length, 0);
  assert.equal(app.mails.length, 0);
  assert.equal(app.codeUses, 0);
};

test('a checkout the seller opened on their own account with copied metadata and no platform fee records no order', async () => {
  for (const metadata of [
    { shop_id: 'shop_fixture', nickname: 'Player', items: SELLER_ITEMS },
    { shop_id: 'shop_fixture', nickname: 'Player', items: SELLER_ITEMS, fee_amount: '50' },
    { shop_id: 'shop_fixture', nickname: 'Player', items: SELLER_ITEMS, fee_amount: '0', code_id: 'promo_fixture', code_reserved: '1' },
    { shop_id: 'shop_fixture', nickname: 'Player', items: SELLER_ITEMS, fee_amount: '50', qs_at: String(Math.floor(Date.now() / 1000)), qs_sig: 'v1.' + 'a'.repeat(64) },
  ]) {
    const app = await handler({ charges: () => ({ fee: 0 }) });
    for (const type of ['checkout.session.completed', 'checkout.session.async_payment_succeeded']) {
      assert.equal((await app.send(sellerMade(metadata, type))).status, 200);
    }
    nothingRecorded(app);
    assert.deepEqual(app.feeCalls, []);
  }
});

test('signed metadata edited after signing records no order', async () => {
  const signed = checkout({ metadata: { shop_id: 'shop_fixture', nickname: 'Player', items: SELLER_ITEMS, fee_amount: '50' } }).data.object;
  const edits = [
    { fee_amount: '0' },
    { nickname: 'Someone' },
    { items: '[{"id":"product_fixture","q":64}]' },
    { items_2: '[{"id":"product_fixture","q":1}]' },
    { code_id: 'promo_fixture' },
    { shop_id: 'shop_other' },
    { qs_at: String(Number(signed.metadata.qs_at) + 1) },
    { qs_sig: signed.metadata.qs_sig.replace(/.$/, (c) => (c === '0' ? '1' : '0')) },
  ];
  for (const edit of edits) {
    const app = await handler({ charges: () => ({ fee: 0 }) });
    const event = checkout({ unsigned: true, created: signed.created, metadata: { ...signed.metadata, ...edit } });
    assert.equal((await app.send(event)).status, 200);
    assert.equal(app.orders.length, 0, Object.keys(edit)[0]);
  }
});

test('metadata copied from a real checkout onto a session opened later records no order', async () => {
  const signed = checkout({ metadata: { shop_id: 'shop_fixture', nickname: 'Player', items: SELLER_ITEMS, fee_amount: '50' } }).data.object;
  const app = await handler({ charges: () => ({ fee: 0 }) });
  for (const later of [11 * 60, 24 * 60 * 60]) {
    assert.equal((await app.send(checkout({ unsigned: true, payment_intent: `pi_copy_${later}`, created: signed.created + later, metadata: signed.metadata }))).status, 200);
  }
  nothingRecorded(app);
});

test('a signed checkout records no order unless Stripe shows the signed fee, collected by this platform', async () => {
  const metadata = { shop_id: 'shop_fixture', nickname: 'Player', items: SELLER_ITEMS, fee_amount: '50' };
  for (const [charge, why] of [
    [{ fee: 0 }, 'no fee'],
    [{ fee: 49 }, 'a lower fee'],
    [{ fee: 51 }, 'another fee than signed'],
    [{ fee: 50, collector: 'other' }, 'a fee another Connect platform collected'],
    [{ fee: 50, account: 'acct_someone_else' }, 'a fee from another account'],
  ]) {
    const app = await handler({ charges: () => charge });
    assert.equal((await app.send(checkout({ metadata }))).status, 200);
    assert.equal(app.orders.length, 0, why);
    assert.equal(app.mails.length, 0, why);
  }
  const app = await handler({ charges: () => ({ fee: 50 }) });
  assert.equal((await app.send(checkout({ metadata }))).status, 200);
  assert.equal(app.orders.length, 1);
  assert.equal(app.orders[0].applicationFeeAmount, 50);
  assert.deepEqual(app.feeCalls, [['fee_pi_fixture', undefined]]);
});

test('a checkout event that arrives before Stripe created the platform fee waits for it and records the order once', async () => {
  const app = await handler({ charges: () => ({ fee: 50, lag: 1 }) });
  assert.equal((await app.send(checkout())).status, 200);
  assert.equal(app.orders.length, 1);
  assert.equal(app.orders[0].applicationFeeAmount, 50);
  assert.deepEqual(app.stripeCalls.map(([name]) => name), ['paymentIntents.retrieve', 'paymentIntents.retrieve']);
});

test('a Stripe outage while checking the fee returns 500 so Stripe retries, and the retry records the order once', async () => {
  let down = true;
  const app = await handler({ charges: () => { if (down) throw Object.assign(new Error('Stripe is down'), { statusCode: 503 }); return { fee: 50 }; } });
  const event = checkout();
  assert.equal((await app.send(event)).status, 500);
  assert.equal(app.orders.length, 0);
  down = false;
  assert.equal((await app.send(event)).status, 200);
  assert.equal((await app.send(event)).status, 200);
  assert.equal(app.orders.length, 1);
});

test('a checkout opened before signing shipped is recorded only with the plan fee collected by this platform', async () => {
  const { UNSIGNED_CHECKOUTS_BEFORE, UNSIGNED_CHECKOUTS_OPENED_BEFORE } = await import('../src/lib/checkout-proof.js');
  const before = UNSIGNED_CHECKOUTS_OPENED_BEFORE - 60 * 60;
  const inWindow = Date.UTC(2026, 11, 22);
  const metadata = { shop_id: 'shop_fixture', nickname: 'Player', items: SELLER_ITEMS, fee_amount: '0' };
  // The fixture seller is on Free, 5% of 1000.
  const paid = await handler({ charges: () => ({ fee: 50 }), now: inWindow });
  assert.equal((await paid.send(checkout({ unsigned: true, created: before, metadata }))).status, 200);
  assert.equal(paid.orders.length, 1);
  assert.equal(paid.orders[0].applicationFeeAmount, 50);
  for (const charge of [{ fee: 0 }, { fee: 49 }, { fee: 50, collector: 'other' }]) {
    const app = await handler({ charges: () => charge, now: inWindow });
    assert.equal((await app.send(checkout({ unsigned: true, created: before, metadata }))).status, 200);
    assert.equal(app.orders.length, 0, JSON.stringify(charge));
  }
  // A seller's own unsigned session opened after signing shipped is never an order, even with the right fee.
  const opened = await handler({ charges: () => ({ fee: 50 }), now: inWindow });
  assert.equal((await opened.send(checkout({ unsigned: true, created: UNSIGNED_CHECKOUTS_OPENED_BEFORE + 60, metadata }))).status, 200);
  assert.equal(opened.orders.length, 0);
  // Once the window closes an old unsigned session is not recorded either.
  const late = await handler({ charges: () => ({ fee: 50 }), now: UNSIGNED_CHECKOUTS_BEFORE * 1000 + 1 });
  assert.equal((await late.send(checkout({ unsigned: true, created: before, metadata }))).status, 200);
  assert.equal(late.orders.length, 0);
});

test('a cart spread over several metadata values is recorded whole', async () => {
  const products = Array.from({ length: 20 }, (_, i) => ({ id: `prod_${i.toString(16).padStart(16, '0')}`, name: `Item ${i}`, price: 1, action: `give {player} item${i}`, category: null }));
  const lines = products.map((product) => ({ id: product.id, q: 64 }));
  const app = await handler({ products });
  const metadata = { shop_id: 'shop_fixture', nickname: 'Player', items: JSON.stringify(lines.slice(0, 12)), items_2: JSON.stringify(lines.slice(12)) };
  assert.equal((await app.send(checkout({ amount_total: 128000, metadata }))).status, 200);
  assert.equal(app.orders.length, 1);
  assert.equal(app.orders[0].items.length, 20);
  assert.equal(app.orders[0].productName, 'Item 0 + 1279 more');
  assert.equal(JSON.parse(app.orders[0].actions).length, 20 * 64);
});

const VIP = {
  id: 'prod_vip', name: 'VIP', price: 5, action: 'lp user {player} parent add vip', categoryId: 'mode_survival', stock: null,
  config: { variants: [{ id: 'v_week', name: '7 days', price: 3, commands: 'lp user {player} parent addtemp vip 7d\nsay {product} for {price}' }, { id: 'v_month', name: '30 days', price: 9 }] },
  category: { internalIp: 'survival' },
};

test('a paid option runs its own commands, carries its name and records what the buyer paid per unit', async () => {
  const app = await handler({ products: [structuredClone(VIP)] });
  const items = JSON.stringify([{ id: 'prod_vip', q: 2, v: 'v_week', t: 540 }, { id: 'prod_vip', q: 1, v: 'v_month', t: 900 }]);
  assert.equal((await app.send(checkout({ amount_total: 1440, metadata: { shop_id: 'shop_fixture', nickname: 'Player', items } }))).status, 200);
  const [order] = app.orders;
  assert.deepEqual(JSON.parse(JSON.stringify(order.items)), [
    { productId: 'prod_vip', name: 'VIP · 7 days', qty: 2, price: 2.7, variantId: 'v_week', variant: '7 days' },
    { productId: 'prod_vip', name: 'VIP · 30 days', qty: 1, price: 9, variantId: 'v_month', variant: '30 days' },
  ]);
  assert.equal(order.productName, 'VIP · 7 days + 2 more');
  assert.deepEqual(JSON.parse(order.actions).map((action) => action.command), [
    'lp user {player} parent addtemp vip 7d', 'say VIP · 7 days for 3.00',
    'lp user {player} parent addtemp vip 7d', 'say VIP · 7 days for 3.00',
    'lp user {player} parent add vip',
  ]);
  assert.equal(order.serverIp, 'survival');
});

test('each unit of a bundle runs every part\'s commands on the part\'s own server, and stock is taken once per payment', async () => {
  const key = { id: 'prod_key', name: 'Key', price: 1, action: 'crate key give {player} vote 1', categoryId: 'mode_sky', stock: 10, config: null, category: { internalIp: 'skyblock' } };
  const pack = { id: 'prod_pack', name: 'Pack', price: 12, action: 'say {player} got {product}', categoryId: 'mode_survival', stock: 3, config: { bundle: [{ productId: 'prod_key', quantity: 3 }] }, category: { internalIp: 'survival' } };
  const app = await handler({ products: [pack, key] });
  const event = checkout({ amount_total: 2400, metadata: { shop_id: 'shop_fixture', nickname: 'Player', items: JSON.stringify([{ id: 'prod_pack', q: 2, t: 2400 }]) } });
  assert.equal((await app.send(event)).status, 200);
  assert.equal((await app.send(event)).status, 200, 'a resent event is a no-op');
  assert.equal(app.orders.length, 1);
  const [order] = app.orders;
  assert.equal(order.serverIp, 'skyblock + survival');
  const actions = JSON.parse(order.actions);
  assert.deepEqual(actions.filter((action) => action.server === 'survival').map((action) => action.command), ['say {player} got Pack', 'say {player} got Pack']);
  assert.deepEqual(actions.filter((action) => action.server === 'skyblock').map((action) => action.command), Array(6).fill('crate key give {player} vote 1'));
  assert.deepEqual(app.stockWrites, [['prod_pack', 1], ['prod_key', 4]]);
});

test('a paid order for more than the stock left is still recorded and sets the stock to 0', async () => {
  const key = { id: 'prod_key', name: 'Key', price: 1, action: 'key {player}', stock: 1, config: null, category: null };
  const app = await handler({ products: [key] });
  assert.equal((await app.send(checkout({ amount_total: 300, metadata: { shop_id: 'shop_fixture', nickname: 'Player', items: JSON.stringify([{ id: 'prod_key', q: 3 }]) } }))).status, 200);
  assert.equal(app.orders.length, 1);
  assert.equal(JSON.parse(app.orders[0].actions).length, 3);
  assert.equal(key.stock, 0);
});

test('an order records the reserved code and what it took off; without a code it records neither', async () => {
  const app = await handler({ products: [structuredClone(VIP)] });
  const items = JSON.stringify([{ id: 'prod_vip', q: 2, v: 'v_month', t: 1620 }]);
  await app.send(checkout({ amount_total: 1620, metadata: { shop_id: 'shop_fixture', nickname: 'Player', code_id: 'promo_fixture', code_reserved: '1', list_amount: '1800', items } }));
  assert.equal(app.orders[0].promoCodeId, 'promo_fixture');
  assert.equal(app.orders[0].discountAmount, 1.8);
  assert.equal(app.orders[0].items[0].price, 8.1);

  const plainApp = await handler({ products: [structuredClone(VIP)] });
  await plainApp.send(checkout({ payment_intent: 'pi_plain', metadata: { shop_id: 'shop_fixture', nickname: 'Player', items: JSON.stringify([{ id: 'prod_vip', q: 1, v: 'v_month' }]) } }));
  assert.ok(!('promoCodeId' in plainApp.orders[0]));
  assert.equal(plainApp.orders[0].items[0].price, 9, 'a session without paid amounts records the list price');
});

test('an option removed after payment still records the paid order with the product\'s own commands', async () => {
  const app = await handler({ products: [structuredClone(VIP)] });
  await app.send(checkout({ metadata: { shop_id: 'shop_fixture', nickname: 'Player', items: JSON.stringify([{ id: 'prod_vip', q: 1, v: 'v_gone' }]) } }));
  assert.equal(app.orders.length, 1);
  assert.equal(app.orders[0].items[0].name, 'VIP');
  assert.deepEqual(JSON.parse(app.orders[0].actions).map((action) => action.command), ['lp user {player} parent add vip']);
});
