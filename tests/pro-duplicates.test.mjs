import assert from 'node:assert/strict';
import { after, test } from 'node:test';

import { bridge, closePrisma, dbSkip, dropUsers, makeUser, testPrisma } from './helpers/db.mjs';
import { jsonRequest, load } from './helpers/load.mjs';

const SHOP_ITEMS = { data: [{ price: { id: 'price_shop', lookup_key: 'quickshop_pro_monthly' } }] };
const PAY_ITEMS = { data: [{ price: { id: 'price_pay', lookup_key: 'quickpay_pro_monthly' } }] };

const plain = (value) => JSON.parse(JSON.stringify(value));
const calls = (log, name) => log.filter(([call]) => call === name);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const stripeError = (message, code) => Object.assign(new Error(message), code ? { code } : {});

function fakeStripe({ delay = 0 } = {}) {
  const log = [];
  const subscriptions = new Map();
  const invoicePayments = new Map();
  const openSessions = [];
  const refundKeys = new Map();
  const creditNotes = [];
  const refundedPayments = new Set();
  const cancelKeys = new Map();
  const customerKeys = new Map();
  const failures = {};
  const maybeFail = (name) => {
    const error = failures[name]?.shift();
    if (error) throw error;
  };
  const stripe = {
    customers: {
      create: async (params, options) => {
        await pause(delay);
        maybeFail('customers.create');
        if (customerKeys.has(options?.idempotencyKey)) return customerKeys.get(options.idempotencyKey);
        log.push(['customers.create', params, options]);
        const customer = { id: `cus_${customerKeys.size + 1}` };
        customerKeys.set(options?.idempotencyKey, customer);
        return customer;
      },
      retrieve: async (id) => ({ id, invoice_settings: { footer: null } }),
      update: async (id, params) => {
        log.push(['customers.update', id, params]);
        return { id };
      },
    },
    subscriptions: {
      list: async (params) => {
        await pause(delay);
        maybeFail('subscriptions.list');
        log.push(['subscriptions.list', params]);
        return { data: [...subscriptions.values()].filter((sub) => sub.customer === params.customer).map((sub) => structuredClone(sub)) };
      },
      retrieve: async (id) => {
        if (!subscriptions.has(id)) throw stripeError(`No such subscription ${id}`, 'resource_missing');
        return structuredClone(subscriptions.get(id));
      },
      cancel: async (id, params, options) => {
        maybeFail('subscriptions.cancel');
        if (options?.idempotencyKey && cancelKeys.has(options.idempotencyKey)) return cancelKeys.get(options.idempotencyKey);
        log.push(['subscriptions.cancel', id, params, options]);
        subscriptions.get(id).status = 'canceled';
        const result = structuredClone(subscriptions.get(id));
        if (options?.idempotencyKey) cancelKeys.set(options.idempotencyKey, result);
        return result;
      },
    },
    invoicePayments: {
      list: async (params) => {
        maybeFail('invoicePayments.list');
        log.push(['invoicePayments.list', params]);
        const intent = params.payment?.payment_intent;
        if (intent) {
          const found = [...invoicePayments].find(([, entries]) => entries.some((entry) => entry.payment?.payment_intent === intent));
          return { data: found ? [{ invoice: { id: found[0], status: 'paid', parent: { subscription_details: { metadata: { app: 'quickshop' } } } } }] : [] };
        }
        return { data: invoicePayments.get(params.invoice) ?? [] };
      },
    },
    creditNotes: {
      list: async (params) => ({ data: creditNotes.filter((note) => note.invoice === params.invoice) }),
      create: async (params, options) => {
        log.push(['creditNotes.create', params, options]);
        const note = { id: `cn_${creditNotes.length + 1}`, status: 'issued', ...params };
        creditNotes.push(note);
        return note;
      },
    },
    refunds: {
      create: async (params, options) => {
        maybeFail('refunds.create');
        if (refundKeys.has(options?.idempotencyKey)) return refundKeys.get(options.idempotencyKey);
        const target = params.payment_intent || params.charge;
        if (refundedPayments.has(target)) throw stripeError('Charge has already been refunded.', 'charge_already_refunded');
        log.push(['refunds.create', params, options]);
        refundedPayments.add(target);
        const refund = { id: `re_${refundKeys.size + 1}`, status: 'succeeded', amount: 499, ...params };
        refundKeys.set(options?.idempotencyKey, refund);
        return refund;
      },
      list: async (params) => ({ data: [...refundKeys.values()].filter((refund) => refund.payment_intent === params.payment_intent) }),
    },
    checkout: {
      sessions: {
        list: async (params) => {
          await pause(delay);
          maybeFail('checkout.sessions.list');
          log.push(['checkout.sessions.list', params]);
          return { data: openSessions.filter((session) => session.customer === params.customer && session.status === 'open') };
        },
        expire: async (id) => {
          log.push(['checkout.sessions.expire', id]);
          const session = openSessions.find((row) => row.id === id);
          session.status = 'expired';
          return session;
        },
        create: async (params) => {
          await pause(delay);
          maybeFail('checkout.sessions.create');
          log.push(['checkout.sessions.create', params]);
          const session = { id: `cs_${openSessions.length + 1}`, status: 'open', url: `https://checkout.stripe.test/${openSessions.length + 1}`, ...params };
          openSessions.push(session);
          return session;
        },
      },
    },
  };
  return { stripe, log, subscriptions, invoicePayments, openSessions, failures, refundedPayments };
}

function userRow(extra = {}) {
  return {
    id: 'user_1',
    email: 'seller@example.test',
    accountType: 'BASIC',
    stripeCustomerId: null,
    stripeSubscriptionId: null,
    stripeSubscriptionStatus: null,
    deletedAt: null,
    deletionRequestedAt: null,
    ...extra,
  };
}

function memoryWorld(row = userRow()) {
  const users = [row];
  const locks = new Set();
  const matches = (user, where) => Object.entries(where).every(([key, value]) => (user[key] ?? null) === value);
  const pick = (user, select) => (select ? Object.fromEntries(Object.keys(select).map((key) => [key, user[key]])) : { ...user });
  const prisma = {
    user: {
      findUnique: async ({ where, select }) => {
        const user = users.find((u) => u.id === where.id);
        return user ? pick(user, select) : null;
      },
      findFirst: async ({ where, select }) => {
        const user = users.find((u) => matches(u, where));
        return user ? pick(user, select) : null;
      },
      updateMany: async ({ where, data }) => {
        const hit = users.filter((u) => matches(u, where));
        for (const user of hit) for (const [key, value] of Object.entries(data)) if (value !== undefined) user[key] = value;
        return { count: hit.length };
      },
    },
    shop: { updateMany: async () => ({ count: 0 }) },
    theme: { findMany: async () => [] },
  };
  prisma.$transaction = async (run) => {
    const held = [];
    const tx = {
      ...prisma,
      $queryRaw: async (_strings, key) => {
        if (locks.has(key)) return [{ locked: false }];
        locks.add(key);
        held.push(key);
        return [{ locked: true }];
      },
    };
    try {
      return await run(tx);
    } finally {
      for (const key of held) locks.delete(key);
    }
  };
  return { prisma, users, row: users[0] };
}

const api = (prisma, userId = 'user_1') => ({
  requireUser: async () => {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.deletedAt) return { error: Response.json({ error: true, message: 'Not signed in' }, { status: 401 }) };
    return { user };
  },
  ok: (data, init) => Response.json({ error: false, ...data }, init),
  fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
});

async function checkoutRoute(prisma, stripe, userId = 'user_1') {
  return load('app/api/subscription/checkout/route.js', {
    mocks: {
      '@/lib/api': api(prisma, userId),
      '@/lib/prisma': { prisma },
      '@/lib/stripe': { getStripe: () => stripe, isStripeConfigured: () => true, getBaseUrl: () => 'https://quickshop.test' },
      '@/lib/plan-billing': { ...(await load('lib/plan-billing.js')), planPriceId: async () => 'price_shop' },
      '@/lib/return-url': { returnUrlFor: (_value, base, fallback) => `${base}${fallback}` },
      '@/lib/legal': { legalGate: async () => null, PRO_DOCUMENTS: ['terms'] },
    },
  });
}

const startCheckout = (route) => route.POST(jsonRequest('https://quickshop.test/api/subscription/checkout', { body: {} }));

async function webhookRoute(prisma, stripe, logs = []) {
  let event;
  const record = (...args) => logs.push(args.map(String).join(' '));
  const route = await load('app/api/webhooks/stripe/route.js', {
    mocks: {
      '@/lib/prisma': { prisma },
      '@/lib/stripe': {
        getStripe: () => stripe,
        getBaseUrl: () => 'https://quickshop.test',
        isStripeConfigured: () => true,
        isWebhookConfigured: () => true,
        constructWebhookEvent: () => event,
      },
      '@/lib/mail': { isMailConfigured: () => false, sendMail: async () => {} },
      '@/lib/currencies': { formatMoney: (value, currency) => `${value} ${currency}`, ZERO_DECIMAL: new Set(['JPY']) },
      '@/lib/email-templates': { renderReceipt: () => '', renderOrderAlert: () => '', renderRefund: () => '' },
      '@/lib/promo-codes': { consumePromoReservation: async () => true, releasePromoReservation: async () => true },
      '@/lib/stock-holds': { consumeStockHold: async () => false, releaseStockHold: async () => 0 },
      '@/lib/order-routing': { cartServerIp: () => ({ mixed: false, serverIp: null }), heldServerIp: () => null },
    },
    globals: { console: { error: record, warn: record, log() {}, info() {} } },
  });
  return async (next) => {
    event = next;
    return route.POST(new Request('https://quickshop.test/api/webhooks/stripe', { method: 'POST', body: '{}', headers: { 'stripe-signature': 't=1,v1=x' } }));
  };
}

const completed = (subscription, userId = 'user_1') => ({
  id: `evt_${subscription}`,
  type: 'checkout.session.completed',
  account: null,
  data: { object: { id: `cs_${subscription}`, mode: 'subscription', payment_status: 'paid', subscription, customer: 'cus_1', client_reference_id: userId, metadata: { userId, plan: 'pro', app: 'quickshop' } } },
});

const subscription = (id, extra = {}) => ({ id, customer: 'cus_1', status: 'active', items: SHOP_ITEMS, metadata: { userId: 'user_1' }, ...extra });

test('the first Pro checkout creates and stores one Stripe customer, and a later checkout reuses it and expires the earlier session', async () => {
  const world = memoryWorld();
  const { stripe, log, openSessions } = fakeStripe();
  const route = await checkoutRoute(world.prisma, stripe);

  const first = await startCheckout(route);
  assert.equal(first.status, 200);
  assert.equal((await first.json()).url, 'https://checkout.stripe.test/1');
  const [create] = calls(log, 'customers.create');
  assert.deepEqual(plain(create[1]), { email: 'seller@example.test', metadata: { userId: 'user_1' } });
  assert.deepEqual(plain(create[2]), { idempotencyKey: 'quickshop-pro-customer:user_1' });
  assert.equal(world.row.stripeCustomerId, 'cus_1');
  const [session] = calls(log, 'checkout.sessions.create');
  assert.equal(session[1].customer, 'cus_1');
  assert.equal(session[1].customer_email, undefined);
  assert.deepEqual(plain(session[1].metadata), { userId: 'user_1', plan: 'pro', app: 'quickshop' });
  assert.deepEqual(plain(session[1].subscription_data), { metadata: { userId: 'user_1', plan: 'pro', app: 'quickshop' } });
  assert.equal(session[1].billing_address_collection, 'required');
  assert.deepEqual(plain(session[1].tax_id_collection), { enabled: true, required: 'never' });
  assert.deepEqual(plain(session[1].customer_update), { name: 'auto', address: 'auto' });
  assert.equal(session[1].automatic_tax, undefined);
  assert.deepEqual(plain(calls(log, 'subscriptions.list')[0][1]), { customer: 'cus_1', status: 'all', limit: 100 });

  const second = await startCheckout(route);
  assert.equal(second.status, 200);
  assert.equal(calls(log, 'customers.create').length, 1);
  assert.deepEqual(calls(log, 'checkout.sessions.expire').map(([, id]) => id), ['cs_1']);
  assert.deepEqual(openSessions.map((row) => row.status), ['expired', 'open']);
});

test('two concurrent Pro checkouts create one customer and leave at most one usable session', async () => {
  const world = memoryWorld();
  const { stripe, log, openSessions } = fakeStripe({ delay: 15 });
  const route = await checkoutRoute(world.prisma, stripe);

  const responses = await Promise.all([startCheckout(route), startCheckout(route)]);
  const statuses = responses.map((response) => response.status).sort();
  assert.deepEqual(statuses, [200, 409]);
  const refused = responses.find((response) => response.status === 409);
  assert.match((await refused.json()).message, /already starting/);
  assert.equal(calls(log, 'customers.create').length, 1);
  assert.equal(world.row.stripeCustomerId, 'cus_1');
  assert.equal(openSessions.filter((row) => row.status === 'open').length, 1);

  const again = await Promise.all([startCheckout(route), startCheckout(route)]);
  assert.deepEqual(again.map((response) => response.status).sort(), [200, 409]);
  assert.equal(calls(log, 'customers.create').length, 1);
  assert.equal(openSessions.filter((row) => row.status === 'open').length, 1);
});

test('a Pro checkout is refused while the customer has a live quickshop Pro subscription', async () => {
  for (const status of ['active', 'trialing', 'past_due']) {
    const world = memoryWorld(userRow({ stripeCustomerId: 'cus_1' }));
    const { stripe, log, subscriptions } = fakeStripe();
    subscriptions.set('sub_1', subscription('sub_1', { status }));
    const route = await checkoutRoute(world.prisma, stripe);
    const response = await startCheckout(route);
    assert.equal(response.status, 409, status);
    assert.match((await response.json()).message, status === 'past_due' ? /Check your billing details/ : /already have a plan/);
    assert.equal(calls(log, 'checkout.sessions.create').length, 0);
    assert.equal(calls(log, 'customers.create').length, 0);
  }

  const world = memoryWorld(userRow({ stripeCustomerId: 'cus_1' }));
  const { stripe, log, subscriptions } = fakeStripe();
  subscriptions.set('sub_old', subscription('sub_old', { status: 'canceled' }));
  const route = await checkoutRoute(world.prisma, stripe);
  assert.equal((await startCheckout(route)).status, 200);
  assert.equal(calls(log, 'checkout.sessions.create').length, 1);
});

test('a quickpay plan on the shared customer blocks a second plan, and its subscription and checkout are never touched', async () => {
  const world = memoryWorld(userRow({ stripeCustomerId: 'cus_1' }));
  const { stripe, log, subscriptions, openSessions } = fakeStripe();
  subscriptions.set('sub_pay', subscription('sub_pay', { status: 'past_due', items: PAY_ITEMS }));
  openSessions.push({ id: 'cs_pay', status: 'open', mode: 'subscription', customer: 'cus_1', metadata: { userId: 'user_1', plan: 'pro' } });
  const route = await checkoutRoute(world.prisma, stripe);

  const blocked = await startCheckout(route);
  assert.equal(blocked.status, 409);
  assert.match((await blocked.json()).message, /Check your billing details/);
  assert.equal(calls(log, 'checkout.sessions.expire').length, 0);
  assert.equal(calls(log, 'checkout.sessions.create').length, 0);
  assert.equal(openSessions.find((row) => row.id === 'cs_pay').status, 'open');
  assert.equal(subscriptions.get('sub_pay').status, 'past_due');

  subscriptions.delete('sub_pay');
  assert.equal((await startCheckout(route)).status, 200);
  assert.equal(calls(log, 'checkout.sessions.expire').length, 0);
  assert.equal(openSessions.find((row) => row.id === 'cs_pay').status, 'open');

  const shared = memoryWorld(userRow({ accountType: 'NETWORK', stripeCustomerId: 'cus_1', stripeSubscriptionId: 'sub_pay' }));
  const other = fakeStripe();
  const refused = await (await checkoutRoute(shared.prisma, other.stripe)).POST(jsonRequest('https://quickshop.test/api/subscription/checkout', { body: {} }));
  assert.equal(refused.status, 409);
  assert.match((await refused.json()).message, /already have a plan/);
  assert.equal(other.log.length, 0);
});

test('Stripe errors while starting a checkout leave no session and no half stored customer, and a retry recovers', async () => {
  const world = memoryWorld();
  const { stripe, log, failures, openSessions } = fakeStripe();
  const route = await checkoutRoute(world.prisma, stripe);

  failures['customers.create'] = [stripeError('Stripe is down')];
  assert.equal((await startCheckout(route)).status, 502);
  assert.equal(world.row.stripeCustomerId, null);
  assert.equal(openSessions.length, 0);

  failures['subscriptions.list'] = [stripeError('Stripe is down')];
  assert.equal((await startCheckout(route)).status, 502);
  assert.equal(world.row.stripeCustomerId, 'cus_1');
  assert.equal(openSessions.length, 0);

  failures['checkout.sessions.list'] = [stripeError('Stripe is down')];
  assert.equal((await startCheckout(route)).status, 502);
  assert.equal(openSessions.length, 0);

  assert.equal((await startCheckout(route)).status, 200);
  assert.equal(calls(log, 'customers.create').length, 1);
  assert.equal(openSessions.filter((row) => row.status === 'open').length, 1);

  failures['checkout.sessions.create'] = [stripeError('Stripe is down')];
  assert.equal((await startCheckout(route)).status, 502);
  assert.equal(openSessions.filter((row) => row.status === 'open').length, 0);
});

test('an account being deleted cannot start a Pro checkout and never stores a customer', async () => {
  const pending = memoryWorld(userRow({ deletionRequestedAt: new Date() }));
  const first = fakeStripe();
  assert.equal((await startCheckout(await checkoutRoute(pending.prisma, first.stripe))).status, 409);
  assert.deepEqual(first.log.map(([call]) => call), []);

  const racing = memoryWorld();
  const second = fakeStripe();
  const create = second.stripe.customers.create;
  second.stripe.customers.create = async (...args) => {
    racing.row.deletionRequestedAt = new Date();
    return create(...args);
  };
  const response = await startCheckout(await checkoutRoute(racing.prisma, second.stripe));
  assert.equal(response.status, 409);
  assert.equal(racing.row.stripeCustomerId, null);
  assert.equal(calls(second.log, 'checkout.sessions.create').length, 0);
});

test('a first quickshop Pro subscription activates Pro and nothing is canceled or refunded', async () => {
  const world = memoryWorld(userRow({ stripeCustomerId: 'cus_1' }));
  const { stripe, log, subscriptions } = fakeStripe();
  subscriptions.set('sub_1', subscription('sub_1', { latest_invoice: 'in_1' }));
  const logs = [];
  const send = await webhookRoute(world.prisma, stripe, logs);

  assert.equal((await send(completed('sub_1'))).status, 200);
  assert.equal(world.row.accountType, 'PRO');
  assert.equal(world.row.stripeSubscriptionId, 'sub_1');
  assert.equal(calls(log, 'subscriptions.cancel').length, 0);
  assert.equal(calls(log, 'refunds.create').length, 0);
  assert.deepEqual(logs, []);
});

test('a duplicate quickshop Pro subscription is refunded, then canceled without proration, exactly once', async () => {
  const world = memoryWorld(userRow({ accountType: 'PRO', stripeCustomerId: 'cus_1', stripeSubscriptionId: 'sub_1', stripeSubscriptionStatus: 'active' }));
  const { stripe, log, subscriptions, invoicePayments } = fakeStripe();
  subscriptions.set('sub_1', subscription('sub_1'));
  subscriptions.set('sub_2', subscription('sub_2', { latest_invoice: 'in_2' }));
  invoicePayments.set('in_2', [{ id: 'inpay_1', status: 'paid', amount_paid: 499, payment: { type: 'payment_intent', payment_intent: 'pi_2' } }]);
  const logs = [];
  const send = await webhookRoute(world.prisma, stripe, logs);

  assert.equal((await send(completed('sub_2'))).status, 200);
  const order = log.map(([name]) => name).filter((name) => name === 'refunds.create' || name === 'subscriptions.cancel');
  assert.deepEqual(order, ['refunds.create', 'subscriptions.cancel']);
  const [refund] = calls(log, 'refunds.create');
  assert.equal(refund[1].payment_intent, 'pi_2');
  assert.equal(refund[1].reason, 'duplicate');
  assert.deepEqual(plain(refund[2]), { idempotencyKey: 'quickshop-duplicate-pro-refund:pi_2' });
  const notes = calls(log, 'creditNotes.create');
  assert.equal(notes.length, 1);
  const { memo, ...note } = plain(notes[0][1]);
  assert.deepEqual(note, { invoice: 'in_2', amount: 499, refunds: [{ refund: 're_1', amount_refunded: 499 }], reason: 'duplicate', metadata: { refund: 're_1' } });
  assert.match(memo, /^Wystawca \/ Issuer: Karolina Kotecka/);
  assert.match(memo, /art\. 113 ust\. 1 ustawy o VAT/);
  assert.deepEqual(plain(notes[0][2]), { idempotencyKey: 'credit-note:re_1' });
  const [cancel] = calls(log, 'subscriptions.cancel');
  assert.equal(cancel[1], 'sub_2');
  assert.deepEqual(plain(cancel[2]), { prorate: false, invoice_now: false });
  assert.deepEqual(plain(cancel[3]), { idempotencyKey: 'quickshop-duplicate-pro-cancel:sub_2' });
  assert.equal(subscriptions.get('sub_1').status, 'active');
  assert.equal(world.row.accountType, 'PRO');
  assert.equal(world.row.stripeSubscriptionId, 'sub_1');
  assert.equal(logs.length, 1);
  assert.match(logs[0], /duplicate quickshop Pro subscription sub_2 canceled, invoice in_2 refunded; sub_1 stays active/);
  assert.ok(!logs[0].includes('user_1') && !logs[0].includes('seller@example.test'));
});

test('replayed duplicate events neither refund nor cancel twice', async () => {
  const world = memoryWorld(userRow({ accountType: 'PRO', stripeCustomerId: 'cus_1', stripeSubscriptionId: 'sub_1', stripeSubscriptionStatus: 'active' }));
  const { stripe, log, subscriptions, invoicePayments } = fakeStripe();
  subscriptions.set('sub_1', subscription('sub_1'));
  subscriptions.set('sub_2', subscription('sub_2', { latest_invoice: 'in_2' }));
  invoicePayments.set('in_2', [{ id: 'inpay_1', status: 'paid', amount_paid: 499, payment: { type: 'charge', charge: 'ch_2' } }]);
  const send = await webhookRoute(world.prisma, stripe);

  for (const event of [
    completed('sub_2'),
    completed('sub_2'),
    { id: 'evt_upd', type: 'customer.subscription.updated', account: null, data: { object: { id: 'sub_2', status: 'active' } } },
    { id: 'evt_del', type: 'customer.subscription.deleted', account: null, data: { object: { id: 'sub_2', status: 'canceled', metadata: { userId: 'user_1' } } } },
  ]) {
    assert.equal((await send(event)).status, 200);
  }
  assert.equal(calls(log, 'refunds.create').length, 1);
  assert.equal(calls(log, 'refunds.create')[0][1].charge, 'ch_2');
  assert.equal(calls(log, 'subscriptions.cancel').length, 1);
  assert.equal(world.row.accountType, 'PRO');
  assert.equal(world.row.stripeSubscriptionId, 'sub_1');

  subscriptions.get('sub_2').status = 'active';
  assert.equal((await send(completed('sub_2'))).status, 200);
  assert.equal(calls(log, 'refunds.create').length, 1);
  assert.equal(calls(log, 'subscriptions.cancel').length, 1);
});

test('Stripe failures while ending a duplicate return 500 and the retry refunds and cancels once', async () => {
  const world = memoryWorld(userRow({ accountType: 'PRO', stripeCustomerId: 'cus_1', stripeSubscriptionId: 'sub_1' }));
  const { stripe, log, subscriptions, invoicePayments, failures, refundedPayments } = fakeStripe();
  subscriptions.set('sub_1', subscription('sub_1'));
  subscriptions.set('sub_2', subscription('sub_2', { latest_invoice: 'in_2' }));
  invoicePayments.set('in_2', [{ id: 'inpay_1', status: 'paid', amount_paid: 499, payment: { type: 'payment_intent', payment_intent: 'pi_2' } }]);
  const send = await webhookRoute(world.prisma, stripe);

  failures['invoicePayments.list'] = [stripeError('Stripe is down')];
  assert.equal((await send(completed('sub_2'))).status, 500);
  failures['refunds.create'] = [stripeError('Stripe is down')];
  assert.equal((await send(completed('sub_2'))).status, 500);
  assert.equal(calls(log, 'subscriptions.cancel').length, 0);
  assert.equal(subscriptions.get('sub_2').status, 'active');

  failures['subscriptions.cancel'] = [stripeError('Stripe is down')];
  assert.equal((await send(completed('sub_2'))).status, 500);
  assert.equal(calls(log, 'refunds.create').length, 1);
  assert.equal(subscriptions.get('sub_2').status, 'active');

  assert.equal((await send(completed('sub_2'))).status, 200);
  assert.equal(calls(log, 'refunds.create').length, 1);
  assert.equal(calls(log, 'subscriptions.cancel').length, 1);
  assert.equal(subscriptions.get('sub_2').status, 'canceled');
  assert.equal(world.row.stripeSubscriptionId, 'sub_1');

  const refundedElsewhere = memoryWorld(userRow({ accountType: 'PRO', stripeCustomerId: 'cus_1', stripeSubscriptionId: 'sub_1' }));
  const other = fakeStripe();
  other.subscriptions.set('sub_1', subscription('sub_1'));
  other.subscriptions.set('sub_3', subscription('sub_3', { latest_invoice: 'in_3' }));
  other.invoicePayments.set('in_3', [{ id: 'inpay_3', status: 'paid', amount_paid: 499, payment: { type: 'payment_intent', payment_intent: 'pi_3' } }]);
  other.refundedPayments.add('pi_3');
  const otherSend = await webhookRoute(refundedElsewhere.prisma, other.stripe);
  assert.equal((await otherSend(completed('sub_3'))).status, 200);
  assert.equal(calls(other.log, 'refunds.create').length, 0);
  assert.equal(calls(other.log, 'subscriptions.cancel').length, 1);
  assert.ok(refundedPayments.has('pi_2'));
});

test('a lost concurrent write is retried and the loser is ended as a duplicate, and endless racing returns 500', async () => {
  const world = memoryWorld();
  const { stripe, log, subscriptions } = fakeStripe();
  subscriptions.set('sub_1', subscription('sub_1'));
  subscriptions.set('sub_2', subscription('sub_2'));
  const updateMany = world.prisma.user.updateMany;
  let first = true;
  world.prisma.user.updateMany = async (args) => {
    if (first && args.data?.stripeSubscriptionId === 'sub_2') {
      first = false;
      Object.assign(world.row, { accountType: 'PRO', stripeSubscriptionId: 'sub_1' });
    }
    return updateMany(args);
  };
  const send = await webhookRoute(world.prisma, stripe);
  assert.equal((await send(completed('sub_2'))).status, 200);
  assert.equal(world.row.stripeSubscriptionId, 'sub_1');
  assert.deepEqual(calls(log, 'subscriptions.cancel').map(([, id]) => id), ['sub_2']);

  const stuck = memoryWorld();
  const racing = fakeStripe();
  racing.subscriptions.set('sub_9', subscription('sub_9'));
  stuck.prisma.user.updateMany = async () => ({ count: 0 });
  const stuckSend = await webhookRoute(stuck.prisma, racing.stripe);
  assert.equal((await stuckSend(completed('sub_9'))).status, 500);
  assert.equal(calls(racing.log, 'subscriptions.cancel').length, 0);
});

test('quickshop never cancels or refunds a quickpay plan, and ends its own second subscription for the shared plan', async () => {
  const keepsShop = memoryWorld(userRow({ accountType: 'PRO', stripeCustomerId: 'cus_1', stripeSubscriptionId: 'sub_shop' }));
  const first = fakeStripe();
  first.subscriptions.set('sub_shop', subscription('sub_shop'));
  first.subscriptions.set('sub_pay', subscription('sub_pay', { items: PAY_ITEMS, latest_invoice: 'in_pay' }));
  first.invoicePayments.set('in_pay', [{ id: 'inpay_pay', status: 'paid', amount_paid: 499, payment: { type: 'payment_intent', payment_intent: 'pi_pay' } }]);
  const sendFirst = await webhookRoute(keepsShop.prisma, first.stripe);
  for (const event of [
    completed('sub_pay'),
    { id: 'evt_pay_upd', type: 'customer.subscription.updated', account: null, data: { object: { id: 'sub_pay' } } },
  ]) {
    assert.equal((await sendFirst(event)).status, 200);
  }
  assert.deepEqual(first.log.map(([call]) => call), []);
  assert.equal(first.subscriptions.get('sub_pay').status, 'active');
  assert.equal(keepsShop.row.stripeSubscriptionId, 'sub_shop');

  const keepsPay = memoryWorld(userRow({ accountType: 'PRO', stripeCustomerId: 'cus_1', stripeSubscriptionId: 'sub_pay' }));
  const second = fakeStripe();
  second.subscriptions.set('sub_pay', subscription('sub_pay', { items: PAY_ITEMS, latest_invoice: 'in_pay' }));
  second.subscriptions.set('sub_shop', subscription('sub_shop', { latest_invoice: 'in_shop' }));
  second.invoicePayments.set('in_pay', [{ id: 'inpay_pay', status: 'paid', amount_paid: 499, payment: { type: 'payment_intent', payment_intent: 'pi_pay' } }]);
  const sendSecond = await webhookRoute(keepsPay.prisma, second.stripe);
  assert.equal((await sendSecond(completed('sub_shop'))).status, 200);
  assert.deepEqual(calls(second.log, 'subscriptions.cancel').map(([, id]) => id), ['sub_shop']);
  assert.equal(calls(second.log, 'refunds.create').filter(([, params]) => params.payment_intent === 'pi_pay').length, 0);
  assert.equal(second.subscriptions.get('sub_pay').status, 'active');
  assert.equal(keepsPay.row.stripeSubscriptionId, 'sub_pay');

  const closed = memoryWorld(userRow({ deletedAt: new Date(), stripeSubscriptionId: 'sub_pay' }));
  const third = fakeStripe();
  third.subscriptions.set('sub_pay', subscription('sub_pay', { items: PAY_ITEMS }));
  const sendThird = await webhookRoute(closed.prisma, third.stripe);
  assert.equal((await sendThird({ id: 'evt_pay', type: 'customer.subscription.updated', account: null, data: { object: { id: 'sub_pay' } } })).status, 200);
  assert.equal(third.log.length, 0);
  assert.equal(third.subscriptions.get('sub_pay').status, 'active');
});

const pgUsers = [];
after(async () => {
  if (dbSkip) return;
  const prisma = await testPrisma();
  await dropUsers(prisma, pgUsers);
  await closePrisma();
});

test('two concurrent Pro checkouts against Postgres create one customer and one usable session', { skip: dbSkip }, async () => {
  const prisma = await testPrisma();
  const user = await makeUser(prisma);
  pgUsers.push(user.id);
  const { stripe, log, openSessions } = fakeStripe({ delay: 40 });
  const route = await checkoutRoute(bridge(prisma), stripe, user.id);

  const responses = await Promise.all([startCheckout(route), startCheckout(route), startCheckout(route)]);
  const statuses = responses.map((response) => response.status);
  assert.ok(statuses.every((status) => status === 200 || status === 409), statuses.join());
  assert.ok(statuses.includes(200) && statuses.includes(409), statuses.join());
  assert.equal(calls(log, 'customers.create').length, 1);
  assert.equal(openSessions.filter((row) => row.status === 'open').length, 1);
  const stored = await prisma.user.findUnique({ where: { id: user.id }, select: { stripeCustomerId: true } });
  assert.equal(stored.stripeCustomerId, 'cus_1');

  assert.equal((await startCheckout(route)).status, 200);
  assert.equal(calls(log, 'customers.create').length, 1);
  assert.equal(openSessions.filter((row) => row.status === 'open').length, 1);
});

test('two Pro subscriptions activating at once against Postgres keep one and end the other once', { skip: dbSkip }, async () => {
  const prisma = await testPrisma();
  const user = await makeUser(prisma, { stripeCustomerId: 'cus_1' });
  pgUsers.push(user.id);
  const { stripe, log, subscriptions, invoicePayments } = fakeStripe();
  for (const id of ['sub_a', 'sub_b']) {
    subscriptions.set(id, subscription(id, { latest_invoice: `in_${id}`, metadata: { userId: user.id } }));
    invoicePayments.set(`in_${id}`, [{ id: `inpay_${id}`, status: 'paid', amount_paid: 499, payment: { type: 'payment_intent', payment_intent: `pi_${id}` } }]);
  }
  const sendA = await webhookRoute(bridge(prisma), stripe);
  const sendB = await webhookRoute(bridge(prisma), stripe);

  const responses = await Promise.all([sendA(completed('sub_a', user.id)), sendB(completed('sub_b', user.id))]);
  assert.deepEqual(responses.map((response) => response.status), [200, 200]);
  for (const id of ['sub_a', 'sub_b']) {
    await sendA({ id: `evt_${id}_upd`, type: 'customer.subscription.updated', account: null, data: { object: { id } } });
  }

  const row = await prisma.user.findUnique({ where: { id: user.id }, select: { accountType: true, stripeSubscriptionId: true } });
  assert.equal(row.accountType, 'PRO');
  const kept = row.stripeSubscriptionId;
  const ended = kept === 'sub_a' ? 'sub_b' : 'sub_a';
  assert.ok(['sub_a', 'sub_b'].includes(kept));
  assert.equal(subscriptions.get(kept).status, 'active');
  assert.equal(subscriptions.get(ended).status, 'canceled');
  assert.deepEqual(calls(log, 'subscriptions.cancel').map(([, id]) => id), [ended]);
  assert.deepEqual(calls(log, 'refunds.create').map(([, params]) => params.payment_intent), [`pi_${ended}`]);
});

test('subscription events never touch a granted plan, and the grant still applies after the subscription ends', async () => {
  const plans = await load('lib/plans.js');
  const world = memoryWorld(userRow({ stripeCustomerId: 'cus_1', grantedPlan: 'NETWORK', grantedPlanUntil: null, grantedPlanNote: 'owner' }));
  const { stripe, subscriptions } = fakeStripe();
  subscriptions.set('sub_1', subscription('sub_1'));
  const send = await webhookRoute(world.prisma, stripe);
  const writes = [];
  const updateMany = world.prisma.user.updateMany;
  world.prisma.user.updateMany = async (args) => {
    writes.push(Object.keys(args.data));
    return updateMany(args);
  };

  await send(completed('sub_1'));
  assert.equal(world.row.accountType, 'PRO');
  subscriptions.get('sub_1').status = 'canceled';
  await send({ id: 'evt_gone', type: 'customer.subscription.deleted', account: null, data: { object: { id: 'sub_1', status: 'canceled', metadata: { userId: 'user_1' } } } });
  assert.equal(world.row.accountType, 'BASIC');
  assert.deepEqual([world.row.grantedPlan, world.row.grantedPlanUntil, world.row.grantedPlanNote], ['NETWORK', null, 'owner']);
  assert.equal(plans.planOf(world.row), 'NETWORK');
  assert.ok(writes.length >= 2);
  assert.ok(writes.every((keys) => !keys.some((key) => key.startsWith('granted'))), JSON.stringify(writes));
});

test('a seller on a granted plan can subscribe to keep it after the grant, but never pays for what a grant with no end date gives', async () => {
  const until = new Date(Date.now() + 30 * 86_400_000);
  const timed = memoryWorld(userRow({ grantedPlan: 'NETWORK', grantedPlanUntil: until, grantedPlanNote: 'trial' }));
  const first = fakeStripe();
  const route = await checkoutRoute(timed.prisma, first.stripe);
  const response = await route.POST(jsonRequest('https://quickshop.test/api/subscription/checkout', { body: { plan: 'network' } }));
  assert.equal(response.status, 200);
  assert.equal(calls(first.log, 'checkout.sessions.create').length, 1);

  const forever = memoryWorld(userRow({ grantedPlan: 'PRO', grantedPlanUntil: null, grantedPlanNote: 'owner' }));
  const second = fakeStripe();
  const foreverRoute = await checkoutRoute(forever.prisma, second.stripe);
  const covered = await foreverRoute.POST(jsonRequest('https://quickshop.test/api/subscription/checkout', { body: { plan: 'pro' } }));
  assert.equal(covered.status, 409);
  assert.match((await covered.json()).message, /Pro is already included in your grant/);
  assert.equal(calls(second.log, 'checkout.sessions.create').length, 0);
  const above = await foreverRoute.POST(jsonRequest('https://quickshop.test/api/subscription/checkout', { body: { plan: 'network' } }));
  assert.equal(above.status, 200);
});
