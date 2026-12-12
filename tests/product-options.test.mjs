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
  const page = await readFile(new URL('../src/app/shop/[id]/page.js', import.meta.url), 'utf8');
  assert.match(page, /where: \{ hidden: false \}/);
  const card = await readFile(new URL('../src/components/storefront/StorefrontProducts.js', import.meta.url), 'utf8');
  for (const needle of ['className="qs-card-desc"', 'className="qs-card-was"', 'canAddMore(byId[id], c[id])', 'disabled={!canAddMore(p, cart[p.id])}']) assert.ok(card.includes(needle), needle);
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
      create: async ({ data }) => { writes.push(['create', data]); return { id: 'prod_1', ...data }; },
      findFirst: async () => ({ id: 'prod_1', shopId: 'shop_1', name: 'VIP', icon: null, action: null, price: 5, categoryId: null, compareAtPrice: 8, hidden: false, maxPerOrder: null, shop: { currency: 'USD', name: 'Sky' }, ...owned }),
      update: async ({ data }) => { writes.push(['update', data]); return { id: 'prod_1', name: 'VIP', icon: null, action: null, price: 5, compareAtPrice: null, ...data }; },
    },
    category: { findFirst: async () => null },
  };
  const mocks = {
    '@/lib/prisma': { prisma },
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

test('checkout never sells a hidden product and holds a cart to the product limit', async () => {
  const calls = [];
  const wheres = [];
  const product = { id: 'prod_rank', name: 'Rank', price: 0, action: 'lp user {player} parent add vip', maxPerOrder: 1, category: null };
  const prisma = {
    $queryRaw: async () => [{ count: 1, resetAt: new Date(Date.now() + 60000) }],
    shop: { findUnique: async () => ({ id: 'shop_1', name: 'Sky', currency: 'EUR', game: 'MINECRAFT', onboardingCompleted: true, ownerId: 'user_1', owner: { accountType: 'BASIC' } }) },
    product: { findMany: async ({ where }) => { wheres.push(where); return [product]; } },
    order: { create: async (args) => { calls.push(args); return { id: args.data.id }; } },
  };
  const checkout = await load('app/api/storefront/[id]/checkout/route.js', {
    mocks: {
      '@/lib/prisma': { prisma },
      '@/lib/stripe': { getStripe: () => { throw new Error('no Stripe in this test'); }, isStripeConfigured: () => true, getBaseUrl: () => 'http://localhost', PLATFORM_FEE_PERCENT: 5 },
      '@/lib/stripe-accounts': { findAccountForUser: async () => 'acct_1' },
    },
  });
  const res = await checkout.POST(jsonRequest('http://localhost/api/storefront/shop_1/checkout', { body: { nickname: 'Steve', items: [{ product_id: 'prod_rank', quantity: 5 }] } }), { params: Promise.resolve({ id: 'shop_1' }) });
  assert.equal(res.status, 200);
  assert.equal(wheres[0].hidden, false);
  assert.equal(calls[0].data.items[0].qty, 1);
  assert.equal(JSON.parse(calls[0].data.actions).length, 1);
});
