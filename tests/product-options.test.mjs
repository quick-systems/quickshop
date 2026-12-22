import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { jsonRequest, load } from './helpers/load.mjs';

const input = await load('lib/product-input.js');
const storefront = await load('lib/storefront-products.js');

test('descriptions keep line breaks, drop trailing spaces and extra blank lines, and stay within 500 characters', () => {
  assert.deepEqual({ ...input.checkProductDescription('') }, { value: null });
  assert.deepEqual({ ...input.checkProductDescription(null) }, { value: null });
  assert.equal(input.checkProductDescription('  Prefix\t[VIP]  \r\n\r\n\r\n\r\nWeekly kit  ').value, 'Prefix [VIP]\n\nWeekly kit');
  assert.equal(input.checkProductDescription(' \n ').value, null);
  assert.equal(input.checkProductDescription('x'.repeat(500)).value.length, 500);
  assert.equal(input.checkProductDescription('x'.repeat(501)).error, input.PRODUCT_MESSAGES.description);
  assert.equal(input.checkProductDescription('bell\u0007').error, input.PRODUCT_MESSAGES.description);
  assert.equal(input.checkProductDescription(42).error, input.PRODUCT_MESSAGES.description);
});

test('the original price is optional, rounded, and has to stay above the price', () => {
  assert.equal(input.checkCompareAtPrice('', 5).value, null);
  assert.equal(input.checkCompareAtPrice(null, 5).value, null);
  assert.equal(input.checkCompareAtPrice('  ', 5).value, null);
  assert.equal(input.checkCompareAtPrice('14.999', 9.99).value, 15);
  assert.equal(input.checkCompareAtPrice(9.99, 9.99).error, input.PRODUCT_MESSAGES.compareAtPrice);
  assert.equal(input.checkCompareAtPrice(4, 5).error, input.PRODUCT_MESSAGES.compareAtPrice);
  for (const bad of ['abc', true, 0, -1, 100000.01]) assert.equal(input.checkCompareAtPrice(bad, 1).error, input.PRODUCT_MESSAGES.compareAtRange, String(bad));
});

test('visibility is a real boolean and the per order limit is a whole number from 1 to 64', () => {
  assert.equal(input.checkProductHidden(true).value, true);
  assert.equal(input.checkProductHidden(false).value, false);
  for (const bad of ['true', 1, null]) assert.ok(input.checkProductHidden(bad).error);
  assert.equal(input.checkMaxPerOrder('').value, null);
  assert.equal(input.checkMaxPerOrder(null).value, null);
  assert.equal(input.checkMaxPerOrder('1').value, 1);
  assert.equal(input.checkMaxPerOrder(64).value, 64);
  for (const bad of [0, 65, 1.5, 'abc', true, -3]) assert.equal(input.checkMaxPerOrder(bad).error, input.PRODUCT_MESSAGES.maxPerOrder, String(bad));
});

test('the storefront shows a sale only when the original price is higher, and keeps a limit only when it is set', () => {
  const sale = storefront.storefrontProduct({ id: 'p', name: 'VIP', icon: null, categoryId: null, price: '9.99', compareAtPrice: '14.99', description: '  Fly \n kit ', maxPerOrder: 1 }, 'USD');
  assert.equal(sale.priceLabel, '$9.99');
  assert.equal(sale.compareAtLabel, '$14.99');
  assert.equal(sale.description, 'Fly \n kit');
  assert.equal(sale.maxPerOrder, 1);
  const plain = storefront.storefrontProduct({ id: 'p', name: 'VIP', price: 10, compareAtPrice: 10, description: ' ', maxPerOrder: null }, 'EUR');
  assert.equal(plain.compareAtLabel, null);
  assert.equal(plain.description, null);
  assert.equal(plain.maxPerOrder, null);
  assert.equal(storefront.canAddMore(sale, 0), true);
  assert.equal(storefront.canAddMore(sale, 1), false);
  assert.equal(storefront.canAddMore(plain, 63), true);
});

test('the storefront page leaves hidden products out and the product card renders the new fields', async () => {
  const page = await readFile(new URL('../src/lib/storefront-data.js', import.meta.url), 'utf8');
  assert.match(page, /where: \{ hidden: false \}/);
  const card = await readFile(new URL('../src/components/storefront/StorefrontProducts.js', import.meta.url), 'utf8');
  for (const needle of ['className="qs-card-desc"', 'className="qs-card-was"', 'addToCart(c, byId[id], variantId)', 'disabled={!canAddMore(p, units)}']) assert.ok(card.includes(needle), needle);
  const contract = await load('lib/theme-contract.js');
  for (const name of ['qs-card-desc', 'qs-card-was']) assert.ok(contract.STORE_CLASSES.includes(name), name);
});

const api = {
  requireUser: async () => ({ user: { id: 'user_a' } }),
  ok: (data, init) => Response.json({ error: false, ...data }, init),
  fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
};

async function productRoutes(owned = {}) {
  const writes = [];
  const prisma = {
    product: {
      count: async () => 0,
      create: async ({ data }) => { writes.push(['create', data]); return { id: 'prod_1', ...data }; },
      findFirst: async () => ({ id: 'prod_1', shopId: 'shop_1', name: 'VIP', icon: null, action: null, price: 5, categoryId: null, compareAtPrice: 8, hidden: false, maxPerOrder: null, shop: { currency: 'USD', name: 'Sky' }, ...owned }),
      update: async ({ data }) => { writes.push(['update', data]); return { id: 'prod_1', name: 'VIP', icon: null, action: null, price: 5, compareAtPrice: null, ...data }; },
    },
    category: { findFirst: async () => null },
    // user_a owns shop_1 on the Free plan with nothing visible yet.
    shop: {
      findFirst: async () => ({ ownerId: 'user_a', members: [] }),
      findUnique: async ({ select }) => (select?.owner ? { ownerId: 'user_a', owner: { accountType: 'BASIC' } } : { id: 'shop_1', currency: 'USD', owner: { accountType: 'BASIC' } }),
    },
    $transaction: async (fn) => fn(prisma),
    $executeRaw: async () => 0,
  };
  const mocks = {
    '@/lib/prisma': { prisma },
    '@prisma/client': { Prisma: { DbNull: 'DB_NULL' } },
    '@/lib/api': { ...api, requireShop: async () => ({ id: 'shop_1', currency: 'USD' }) },
    '@/lib/ratelimit': { rateLimit: async () => ({ ok: true }), tooMany: () => new Response(null, { status: 429 }) },
    '@/lib/shop-access': { shopScopedWhere: () => ({}) },
    '@/lib/uploads': { releaseShopUpload: async () => {} },
  };
  const create = await load('app/api/shops/[id]/products/route.js', { mocks });
  const update = await load('app/api/products/[id]/route.js', { mocks });
  return {
    writes,
    create: (body) => create.POST(jsonRequest('http://localhost/api/shops/shop_1/products', { body }), { params: Promise.resolve({ id: 'shop_1' }) }),
    update: (body) => update.PATCH(jsonRequest('http://localhost/api/products/prod_1', { method: 'PATCH', body }), { params: Promise.resolve({ id: 'prod_1' }) }),
  };
}

test('creating a product stores the options and refuses bad ones before writing', async () => {
  const t = await productRoutes();
  for (const [body, pattern] of [
    [{ description: 'x'.repeat(501) }, /500 characters/],
    [{ compareAtPrice: 4 }, /higher than the price/],
    [{ hidden: 'yes' }, /Visibility/],
    [{ maxPerOrder: 0 }, /from 1 to 64/],
  ]) {
    const res = await t.create({ name: 'VIP', price: 5, ...body });
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.match((await res.json()).message, pattern);
  }
  assert.equal(t.writes.length, 0);
  const res = await t.create({ name: 'VIP', price: 5, description: 'Fly\r\nKit', compareAtPrice: '7.5', hidden: true, maxPerOrder: '1' });
  assert.equal(res.status, 201);
  const data = t.writes[0][1];
  assert.equal(data.description, 'Fly\nKit');
  assert.equal(data.compareAtPrice, 7.5);
  assert.equal(data.hidden, true);
  assert.equal(data.maxPerOrder, 1);
});

test('updating checks the original price against the new or current price, and a price raise ends the sale', async () => {
  const t = await productRoutes();
  const low = await t.update({ compareAtPrice: 5 });
  assert.equal(low.status, 400);
  assert.equal((await t.update({ price: 6 })).status, 200);
  assert.deepEqual({ ...t.writes.at(-1)[1] }, { price: 6 });
  assert.equal((await t.update({ price: 9 })).status, 200);
  assert.deepEqual({ ...t.writes.at(-1)[1] }, { price: 9, compareAtPrice: null });
  assert.equal((await t.update({ price: 9, compareAtPrice: 12, hidden: false, maxPerOrder: '' })).status, 200);
  assert.deepEqual({ ...t.writes.at(-1)[1] }, { price: 9, compareAtPrice: 12, hidden: false, maxPerOrder: null });
});

async function checkoutRoute(products, { locale = 'en' } = {}) {
  const calls = [];
  const prisma = {
    $queryRaw: async () => [{ count: 1, resetAt: new Date(Date.now() + 60000) }],
    shop: { findUnique: async () => ({ id: 'shop_1', name: 'Sky', currency: 'EUR', locale, game: 'MINECRAFT', onboardingCompleted: true, ownerId: 'user_1', owner: { accountType: 'BASIC' } }) },
    product: { findMany: async ({ where }) => products.filter((product) => where.id.in.includes(product.id)) },
    order: { create: async (args) => { calls.push(['order', args]); return { id: args.data.id }; } },
    $transaction: async (fn) => fn(prisma),
  };
  const route = await load('app/api/storefront/[id]/checkout/route.js', {
    mocks: {
      '@/lib/prisma': { prisma },
      '@/lib/stripe': { getStripe: () => { calls.push(['stripe']); throw new Error('no Stripe in this test'); }, isStripeConfigured: () => true, getBaseUrl: () => 'http://localhost', PLATFORM_FEE_PERCENT: 5 },
      '@/lib/stripe-accounts': { findAccountForUser: async () => 'acct_1' },
    },
  });
  const post = (items) => route.POST(jsonRequest('http://localhost/api/storefront/shop_1/checkout', { body: { nickname: 'Steve', items } }), { params: Promise.resolve({ id: 'shop_1' }) });
  return { calls, post };
}

const RANK = { id: 'prod_rank', name: 'Rank', price: 0, action: 'lp user {player} parent add vip', hidden: false, maxPerOrder: 1, category: null };
const CAPE = { id: 'prod_cape', name: 'Cape', price: 3, action: 'cape {player}', hidden: true, maxPerOrder: null, category: null };

test('checkout refuses a cart over the product limit with a message, instead of quietly charging for fewer', async () => {
  const t = await checkoutRoute([RANK]);
  const res = await t.post([{ product_id: 'prod_rank', quantity: 5 }]);
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.message, 'You can buy at most 1 of Rank in one order');
  assert.equal(body.max, 1);
  assert.deepEqual(t.calls, []);

  const ok = await t.post([{ product_id: 'prod_rank', quantity: 1 }]);
  assert.equal(ok.status, 200);
  const order = t.calls.find(([name]) => name === 'order')[1];
  assert.equal(order.data.items[0].qty, 1);
  assert.equal(JSON.parse(order.data.actions).length, 1);
});

test('a cart with a hidden or deleted product is refused before any order or payment, naming what left the cart', async () => {
  const t = await checkoutRoute([RANK, CAPE]);
  const res = await t.post([{ product_id: 'prod_rank', quantity: 1 }, { product_id: 'prod_cape', quantity: 1 }, { product_id: 'prod_gone', quantity: 2 }]);
  assert.equal(res.status, 409);
  const body = await res.json();
  assert.deepEqual(body.unavailable, ['prod_cape', 'prod_gone']);
  assert.equal(body.message, 'No longer available and removed from your cart: Cape');
  assert.deepEqual(t.calls, []);

  const polish = await checkoutRoute([RANK, CAPE], { locale: 'pl' });
  const translated = await (await polish.post([{ product_id: 'prod_rank', quantity: 1 }, { product_id: 'prod_cape', quantity: 1 }])).json();
  assert.equal(translated.message, 'Już niedostępne, usunięto z koszyka: Cape');

  const onlyHidden = await checkoutRoute([CAPE]);
  const none = await onlyHidden.post([{ product_id: 'prod_cape', quantity: 1 }]);
  assert.equal(none.status, 404);
  assert.deepEqual((await none.json()).unavailable, ['prod_cape']);
  assert.deepEqual(onlyHidden.calls, []);
});

test('the storefront drops unavailable products from the cart and the list and tells the buyer', async () => {
  const source = await readFile(new URL('../src/components/storefront/StorefrontProducts.js', import.meta.url), 'utf8');
  for (const needle of ['Array.isArray(data.unavailable)', 't("unavailableRemoved"', 'setGone(', 'className="qs-banner qs-notice" role="status"', '<p className="qs-err" role="alert">']) {
    assert.ok(source.includes(needle), needle);
  }
  const i18n = await load('lib/storefront-i18n.js');
  const locales = await load('lib/locales.js');
  for (const code of locales.LOCALE_CODES) {
    const text = i18n.storefrontText(code, 'unavailableRemoved', { products: 'VIP' });
    assert.ok(text.includes('VIP') && !text.includes('{products}'), code);
    if (code !== 'en') assert.notEqual(text, i18n.storefrontText('en', 'unavailableRemoved', { products: 'VIP' }), code);
  }
});
