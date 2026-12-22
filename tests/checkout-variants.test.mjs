// Checkout with options, bundles, minimums, stock, publish windows and scheduled sales: every price comes from
// the database, and a cart that cannot be filled is refused before Stripe is called.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { jsonRequest, load } from './helpers/load.mjs';

const plain = (value) => JSON.parse(JSON.stringify(value));

const VIP = {
  id: 'prod_vip', name: 'VIP', price: 5, action: 'lp user {player} parent add vip', hidden: false, maxPerOrder: null, categoryId: null, stock: null,
  config: {
    variantLabel: 'Duration',
    variants: [
      { id: 'v_week', name: '7 days', price: 3, commands: 'lp user {player} parent addtemp vip 7d' },
      { id: 'v_month', name: '30 days', price: 9.99 },
    ],
  },
  category: { internalIp: 'survival' },
};
const KEY = { id: 'prod_key', name: 'Key', price: 1.5, action: 'crate key give {player} vote 1', hidden: false, maxPerOrder: null, categoryId: 'cat_sky', stock: null, config: null, category: { internalIp: 'skyblock' } };
const PACK = { id: 'prod_pack', name: 'Pack', price: 12, action: 'say {player} got {product}', hidden: false, maxPerOrder: null, categoryId: null, stock: null, config: { bundle: [{ productId: 'prod_key', quantity: 3 }] }, category: { internalIp: 'survival' } };

function store({ products, codes = [] }) {
  const rows = products.map((product) => structuredClone(product));
  const calls = { orders: [], sessions: [], stock: [] };
  const prisma = {
    $queryRaw: async () => [{ count: 1, resetAt: new Date(Date.now() + 60000) }],
    shop: { findUnique: async () => ({ id: 'shop_1', name: 'Sky', currency: 'EUR', locale: 'en', game: 'MINECRAFT', onboardingCompleted: true, ownerId: 'user_1', owner: { accountType: 'PRO', deletedAt: null, deletionRequestedAt: null } }) },
    product: {
      findMany: async ({ where }) => rows.filter((row) => where.id.in.includes(row.id) && where.shopId === 'shop_1'),
      updateMany: async ({ where, data }) => {
        const row = rows.find((item) => item.id === where.id);
        if (!row || row.stock == null) return { count: 0 };
        if (where.stock?.gte != null && row.stock < where.stock.gte) return { count: 0 };
        row.stock = data.stock?.decrement != null ? row.stock - data.stock.decrement : data.stock;
        calls.stock.push([row.id, row.stock]);
        return { count: 1 };
      },
      findUnique: async ({ where }) => rows.find((row) => row.id === where.id) ?? null,
    },
    promoCode: { findFirst: async ({ where }) => codes.find((code) => code.code === where.code) ?? null },
    order: {
      count: async () => 0,
      create: async (args) => { calls.orders.push(args.data); return { id: args.data.id }; },
    },
    $transaction: async (fn) => fn(prisma),
  };
  return { rows, calls, prisma };
}

async function checkoutWith(options) {
  const state = store(options);
  const route = await load('app/api/storefront/[id]/checkout/route.js', {
    mocks: {
      '@/lib/prisma': { prisma: state.prisma },
      '@/lib/stripe': {
        isStripeConfigured: () => true,
        getBaseUrl: () => 'http://localhost',
        getStripe: () => ({ checkout: { sessions: { create: async (params) => { state.calls.sessions.push(params); return { id: 'cs_1', url: 'https://checkout.stripe.test/cs_1' }; } } } }),
      },
      '@/lib/stripe-accounts': { findAccountForUser: async () => 'acct_1' },
      '@/lib/promo-codes': {
        DELAYED_PAYMENT_METHODS: [], PROMO_HOLD_SECONDS: 1860, holdsPerBuyer: () => 1,
        reservePromoUse: async () => true, releasePromoUse: async () => {}, holdPromoReservation: async () => {}, sweepPromoReservations: async () => 0,
      },
    },
  });
  const post = async (items, extra = {}) => {
    const res = await route.POST(jsonRequest('http://localhost/api/storefront/shop_1/checkout', { body: { nickname: 'Steve', items, ...extra } }), { params: Promise.resolve({ id: 'shop_1' }) });
    return { status: res.status, body: await res.json() };
  };
  return { ...state, post };
}

const lineItems = (session) => plain(session.line_items.map((line) => [line.price_data.product_data.name, line.price_data.unit_amount, line.quantity]));

test('a product with options needs a valid option, and a product without one takes none', async () => {
  const app = await checkoutWith({ products: [VIP, KEY] });
  const missing = await app.post([{ product_id: 'prod_vip', quantity: 1 }]);
  assert.equal(missing.status, 400);
  assert.equal(missing.body.message, 'Choose an option for VIP');
  const gone = await app.post([{ product_id: 'prod_vip', variant_id: 'v_year', quantity: 1 }]);
  assert.equal(gone.status, 409);
  assert.equal(gone.body.stale, true);
  assert.equal((await app.post([{ product_id: 'prod_vip', variant_id: '{"not":"an id"}', quantity: 1 }])).status, 400);
  assert.equal((await app.post([{ product_id: 'prod_key', variant_id: 'v_week', quantity: 1 }])).status, 409, 'a plain product takes no option');
  assert.equal(app.calls.sessions.length, 0);
});

test('two options of one product are two lines, priced from the database whatever the page sends', async () => {
  const app = await checkoutWith({ products: [VIP, KEY] });
  const res = await app.post([
    { product_id: 'prod_vip', variant_id: 'v_month', quantity: 1, price: 0.01, unit_amount: 1 },
    { product_id: 'prod_vip', variant_id: 'v_week', quantity: 2 },
    { product_id: 'prod_vip', variant_id: 'v_month', quantity: 1 },
  ]);
  assert.equal(res.status, 200);
  const [session] = app.calls.sessions;
  assert.deepEqual(lineItems(session), [['VIP · 30 days', 999, 2], ['VIP · 7 days', 300, 2]]);
  assert.deepEqual(JSON.parse(session.metadata.items), [{ id: 'prod_vip', q: 2, v: 'v_month', t: 1998 }, { id: 'prod_vip', q: 2, v: 'v_week', t: 600 }]);
  assert.ok(!('list_amount' in session.metadata), 'without a code there is nothing to compare');
  // The platform fee is taken on the total charged, at the owner's plan rate.
  const { feePercentForUser } = await load('lib/plans.js');
  assert.equal(session.payment_intent_data.application_fee_amount, Math.round((2598 * feePercentForUser({ accountType: 'PRO' })) / 100));
  assert.equal(session.metadata.fee_amount, String(session.payment_intent_data.application_fee_amount));
});

test('minimum and maximum per order count every option of a product and refuse with a message', async () => {
  const app = await checkoutWith({ products: [{ ...VIP, maxPerOrder: 4, config: { ...VIP.config, minPerOrder: 3 } }] });
  const few = await app.post([{ product_id: 'prod_vip', variant_id: 'v_week', quantity: 2 }]);
  assert.equal(few.status, 400);
  assert.equal(few.body.message, 'VIP is sold in orders of at least 3');
  assert.equal(few.body.min, 3);
  const many = await app.post([{ product_id: 'prod_vip', variant_id: 'v_week', quantity: 3 }, { product_id: 'prod_vip', variant_id: 'v_month', quantity: 2 }]);
  assert.equal(many.status, 400);
  assert.equal(many.body.message, 'You can buy at most 4 of VIP in one order');
  assert.equal(app.calls.sessions.length, 0);
  assert.equal((await app.post([{ product_id: 'prod_vip', variant_id: 'v_week', quantity: 2 }, { product_id: 'prod_vip', variant_id: 'v_month', quantity: 1 }])).status, 200);
});

test('stock left, bundle parts included, is checked before payment and names the product', async () => {
  const short = await checkoutWith({ products: [{ ...KEY, stock: 2 }] });
  const res = await short.post([{ product_id: 'prod_key', quantity: 3 }]);
  assert.equal(res.status, 409);
  assert.equal(res.body.message, 'Only 2 of Key left');
  assert.equal(res.body.left, 2);
  assert.equal(res.body.product_id, 'prod_key');
  const out = await checkoutWith({ products: [{ ...KEY, stock: 0 }] });
  assert.equal((await out.post([{ product_id: 'prod_key', quantity: 1 }])).body.message, 'Key is sold out');

  // One pack holds three keys, so two packs need six of the five keys left.
  const packs = await checkoutWith({ products: [PACK, { ...KEY, stock: 5 }] });
  const refused = await packs.post([{ product_id: 'prod_pack', quantity: 2 }]);
  assert.equal(refused.status, 409);
  assert.equal(refused.body.message, 'Only 5 of Key left');
  assert.equal((await packs.post([{ product_id: 'prod_pack', quantity: 1 }])).status, 200);
  assert.equal(packs.calls.stock.length, 0, 'a paid checkout takes stock only when the payment is recorded');
});

test('a product outside its publish window is unavailable like a hidden one', async () => {
  const later = { ...KEY, config: { publishAt: new Date(Date.now() + 3600000).toISOString() } };
  const ended = { ...VIP, id: 'prod_old', name: 'Old', config: { unpublishAt: new Date(Date.now() - 1000).toISOString() } };
  const app = await checkoutWith({ products: [later, ended, PACK] });
  const res = await app.post([{ product_id: 'prod_key', quantity: 1 }, { product_id: 'prod_pack', quantity: 1 }]);
  assert.equal(res.status, 409);
  assert.deepEqual(res.body.unavailable, ['prod_key']);
  assert.equal(res.body.message, 'No longer available and removed from your cart: Key');
  const none = await app.post([{ product_id: 'prod_old', quantity: 1 }]);
  assert.equal(none.status, 404);
  assert.equal(app.calls.sessions.length, 0);
});

test('a running sale lowers the price, and a code applies on top through the code rules', async () => {
  const onSale = { ...KEY, price: 10, config: { sale: { percent: 20, startsAt: new Date(Date.now() - 60000).toISOString() } } };
  const app = await checkoutWith({ products: [onSale], codes: [{ id: 'code_1', code: 'TEN', discountPercent: 10, usageLimit: null, usedCount: 0, expiresAt: null, rules: null }] });
  const sale = await app.post([{ product_id: 'prod_key', quantity: 2 }]);
  assert.equal(sale.status, 200);
  assert.deepEqual(lineItems(app.calls.sessions[0]), [['Key', 800, 2]]);
  const coded = await app.post([{ product_id: 'prod_key', quantity: 2 }], { code: 'ten' });
  assert.equal(coded.status, 200);
  const session = app.calls.sessions[1];
  assert.deepEqual(lineItems(session), [['Key', 720, 2]]);
  assert.equal(session.metadata.code_id, 'code_1');
  assert.equal(session.metadata.list_amount, '1600');
  assert.deepEqual(JSON.parse(session.metadata.items), [{ id: 'prod_key', q: 2, t: 1440 }]);

  const ruled = await checkoutWith({ products: [onSale], codes: [{ id: 'code_2', code: 'NOSALE', discountPercent: 10, usageLimit: null, usedCount: 0, expiresAt: null, rules: { stackWithSales: false } }] });
  const refused = await ruled.post([{ product_id: 'prod_key', quantity: 1 }], { code: 'NOSALE' });
  assert.equal(refused.status, 422);
  assert.equal(refused.body.message, 'That code does not apply to the items in your cart');
});

test('a free order runs the option\'s commands, splits bundle parts to their own server, takes stock and keeps the code', async () => {
  const app = await checkoutWith({
    products: [VIP, PACK, { ...KEY, stock: 10 }],
    codes: [{ id: 'code_free', code: 'FREE', discountPercent: 100, usageLimit: null, usedCount: 0, expiresAt: null, rules: null }],
  });
  const res = await app.post([{ product_id: 'prod_vip', variant_id: 'v_week', quantity: 1 }, { product_id: 'prod_pack', quantity: 2 }], { code: 'FREE' });
  assert.equal(res.status, 200);
  assert.equal(app.calls.sessions.length, 0);
  const [order] = app.calls.orders;
  assert.equal(order.price, 0);
  assert.equal(order.promoCodeId, 'code_free');
  assert.equal(order.discountAmount, 27);
  assert.deepEqual(plain(order.items), [
    { productId: 'prod_vip', name: 'VIP · 7 days', qty: 1, price: 0, variantId: 'v_week', variant: '7 days' },
    { productId: 'prod_pack', name: 'Pack', qty: 2, price: 0 },
  ]);
  assert.equal(order.serverIp, 'skyblock + survival');
  const actions = JSON.parse(order.actions);
  const on = (server) => actions.filter((action) => action.server === server).map((action) => action.command);
  assert.deepEqual(on('survival'), ['lp user {player} parent addtemp vip 7d', 'say {player} got Pack', 'say {player} got Pack']);
  assert.deepEqual(on('skyblock'), Array(6).fill('crate key give {player} vote 1'));
  assert.deepEqual(app.calls.stock, [['prod_key', 4]]);
  assert.equal(app.rows.find((row) => row.id === 'prod_key').stock, 4);
});

test('a free order whose stock ran out since the check is refused and records nothing', async () => {
  const app = await checkoutWith({
    products: [{ ...KEY, stock: 1 }],
    codes: [{ id: 'code_free', code: 'FREE', discountPercent: 100, usageLimit: null, usedCount: 0, expiresAt: null, rules: null }],
  });
  // Another order takes the last key between the check and the write.
  const take = app.prisma.product.findMany;
  app.prisma.product.findMany = async (args) => {
    const rows = await take(args);
    app.rows[0].stock = 0;
    return rows.map((row) => ({ ...row, stock: 1 }));
  };
  const res = await app.post([{ product_id: 'prod_key', quantity: 1 }], { code: 'FREE' });
  assert.equal(res.status, 409);
  assert.equal(res.body.message, 'Key is sold out');
  assert.equal(app.calls.orders.length, 0);
});

// A per-player limit counts paid orders, which Stripe confirms later, so open checkouts must hold uses too.
test('a per-player code limit holds open checkouts and re-counts free orders under a lock', async () => {
  const once = { id: 'code_once', code: 'ONCE', discountPercent: 10, usageLimit: null, usedCount: 0, expiresAt: null, rules: { perBuyerLimit: 1, stackWithSales: true } };
  const app = await checkoutWith({ products: [KEY], codes: [once] });
  const holds = new Map();
  app.prisma.$queryRaw = async (strings, ...values) => {
    const key = String(values[0]);
    const count = (holds.get(key) ?? 0) + 1;
    holds.set(key, count);
    return [{ count, resetAt: new Date(Date.now() + 60000) }];
  };
  const first = await app.post([{ product_id: 'prod_key', quantity: 1 }], { code: 'ONCE' });
  assert.equal(first.status, 200);
  const second = await app.post([{ product_id: 'prod_key', quantity: 1 }], { code: 'ONCE' });
  assert.equal(second.status, 429, 'a second open checkout cannot take the same single use');
  assert.equal(app.calls.sessions.length, 1);
  assert.ok([...holds.keys()].some((key) => key === 'promo-buyer:code_once:steve'));

  // Free order: the count outside the transaction saw no use, another request landed before this one took the lock.
  const free = { ...once, id: 'code_free', code: 'FREE', discountPercent: 100 };
  const racing = await checkoutWith({ products: [KEY], codes: [free] });
  let counted = 0;
  racing.prisma.order.count = async () => (counted++ === 0 ? 0 : 1);
  const locks = [];
  racing.prisma.$executeRaw = async (strings, ...values) => { locks.push(values[0]); return 0; };
  const refused = await racing.post([{ product_id: 'prod_key', quantity: 1 }], { code: 'FREE' });
  assert.equal(refused.status, 422);
  assert.equal(refused.body.message, 'You have already used this code');
  assert.deepEqual(locks.filter((key) => String(key).startsWith('quickshop:')), ['quickshop:promo-buyer:code_free:steve']);
  assert.equal(racing.calls.orders.length, 0);
});
