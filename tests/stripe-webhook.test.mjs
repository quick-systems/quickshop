import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, test } from 'node:test';
import { createContext, SourceTextModule, SyntheticModule } from 'node:vm';
import Stripe from 'stripe';

import { bridge, closePrisma, dbSkip, dropUsers, makeUser, testPrisma } from './helpers/db.mjs';

const platformSecret = 'whsec_platform_fixture';
const connectSecret = 'whsec_connect_fixture';
const stripe = new Stripe('sk_test_fixture');

function proSubscription(overrides = {}) {
  return { id: 'sub_fixture', status: 'active', customer: 'cus_fixture', metadata: { userId: 'user_fixture' }, items: { data: [{ price: { id: 'price_fixture', lookup_key: 'quickshop_pro_monthly' } }] }, ...overrides };
}

const CODE_SHOPS = new Map([['promo_fixture', 'shop_fixture'], ['promo_other_shop', 'shop_other']]);

const RANK = { id: 'product_fixture', name: 'Rank', price: 10, action: 'rank {nickname}', category: { internalIp: 'survival' } };

async function handler({ failOrder = false, subscription = proSubscription(), storedSubscriptionId = 'sub_fixture', products = [RANK], deletedAt = null, beforeWrite = null, db = null, proThemes = [], invoices = new Map(), refunds = new Map() } = {}) {
  const stripeCalls = [];
  const creditNotes = [];
  const orders = [];
  const shopUpdates = [];
  const users = [];
  const mails = [];
  const retrieved = [];
  const canceled = [];
  let codeUses = 0;
  class FixtureStripe extends Stripe {
    constructor(...args) {
      super(...args);
      this.subscriptions = {
        retrieve: async (id) => { retrieved.push(id); return typeof subscription === 'function' ? subscription(id) : subscription; },
        cancel: async (id, params, options) => { canceled.push({ id, params, options }); return { id, status: 'canceled' }; },
      };
      this.paymentIntents = {
        retrieve: async (id, params, options) => { stripeCalls.push(['paymentIntents.retrieve', id, options]); return { id, latest_charge: { id: `ch_${id}`, receipt_url: `https://pay.stripe.com/receipts/${id}` } }; },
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
  const account = { id: 'user_fixture', accountType: 'PRO', stripeSubscriptionId: storedSubscriptionId, stripeSubscriptionStatus: null, deletedAt };
  const matches = (where) => Object.entries(where).every(([key, value]) => account[key] === value);
  const prisma = db ?? {
    shop: {
      findUnique: async () => ({ name: 'Fixture shop', owner: { stripeAccountId: 'acct_fixture' } }),
      updateMany: async (args) => { shopUpdates.push(args); return { count: 1 }; },
    },
    product: { findMany: async () => products },
    order: {
      findUnique: async ({ where }) => orders.find((order) => order.paymentIntentId === where.paymentIntentId),
      create: async ({ data }) => {
        if (failOrder) throw new Error('Temporary database failure');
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
  };
  const cache = new Map();
  async function link(specifier) {
    if (cache.has(specifier)) return cache.get(specifier);
    let linkedModule;
    if (['@/lib/stripe', '@/lib/order-routing', '@/lib/order-delivery', '@/lib/pro-plan', '@/lib/plans', '@/lib/plan-billing', '@/lib/issuer', '@/content/legal-v2/owner', '@/lib/product-commands', '@/lib/orders', '@/lib/billing-documents', '@/lib/buyer-mail'].includes(specifier)) {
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
    orders, users, mails, retrieved, canceled, account, shopUpdates, stripeCalls, creditNotes,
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

test('a downgrade switches Pro themes back to the default theme and keeps the shop online', async () => {
  const app = await handler({ subscription: proSubscription({ status: 'canceled' }), proThemes: [{ id: 'neon' }] });
  assert.equal((await app.send(platformEvent('customer.subscription.deleted', proSubscription({ status: 'canceled' })), platformSecret)).status, 200);
  assert.equal(app.users[0].data.accountType, 'BASIC');
  assert.equal(app.shopUpdates.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(app.shopUpdates[0].where)), { ownerId: 'user_fixture', theme: { in: ['neon'] } });
  assert.deepEqual(JSON.parse(JSON.stringify(app.shopUpdates[0].data)), { theme: null, themePalette: null });
  assert.ok(!('onboardingCompleted' in app.shopUpdates[0].data));
});
