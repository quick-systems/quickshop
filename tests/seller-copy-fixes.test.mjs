import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { jsonRequest, jsxRuntime, load, nextServer } from './helpers/load.mjs';

const plain = (value) => JSON.parse(JSON.stringify(value));
const source = (path) => readFile(new URL(`../src/${path}`, import.meta.url), 'utf8');

test('switching currency converts the price and the original price at one rate, in the new currency units', async () => {
  const { convertProductPrices } = await load('lib/shop-settings.js');
  assert.deepEqual(plain(convertProductPrices({ price: 40, compareAtPrice: 60 }, 0.2345, 'EUR')), { price: 9.38, compareAtPrice: 14.07 });
  assert.deepEqual(plain(convertProductPrices({ price: 9.99, compareAtPrice: null }, 160.4, 'JPY')), { price: 1602, compareAtPrice: null });
  assert.deepEqual(plain(convertProductPrices({ price: '0.01', compareAtPrice: '0.02' }, 0.004, 'GBP')), { price: 0.01, compareAtPrice: null }, 'never rounds to nothing, and a sale that is no sale is dropped');
  assert.deepEqual(plain(convertProductPrices({ price: 1, compareAtPrice: 1.5 }, 0.006, 'JPY')), { price: 1, compareAtPrice: null });
});

test('switching currency converts option prices and a fixed sale price too', async () => {
  const { convertProductPrices } = await load('lib/shop-settings.js');
  const config = {
    variantLabel: 'Duration',
    variants: [{ id: 'v_month', name: 'Month', price: 40, compareAtPrice: 60, commands: 'lp user {player} parent set vip' }, { id: 'v_year', name: 'Year', price: 0.01, compareAtPrice: 0.02 }],
    minPerOrder: 2,
  };
  assert.deepEqual(plain(convertProductPrices({ price: 40, compareAtPrice: null, config }, 0.25, 'EUR')), {
    price: 10,
    compareAtPrice: null,
    config: { ...config, variants: [{ ...config.variants[0], price: 10, compareAtPrice: 15 }, { id: 'v_year', name: 'Year', price: 0.01 }] },
  });
  assert.equal(config.variants[0].price, 40, 'the row that was read is left alone');

  const sale = (price, salePrice, rate, currency) => convertProductPrices({ price, config: { sale: { price: salePrice, endsAt: '2027-01-01T00:00:00.000Z' } } }, rate, currency).config.sale.price;
  assert.equal(sale(40, 30, 0.25, 'EUR'), 7.5);
  assert.equal(sale(2, 1.9, 1, 'JPY'), 1, 'a sale stays below the price after rounding');
  assert.equal('config' in convertProductPrices({ price: 40, config: { sale: { percent: 20 }, featured: true } }, 0.25, 'EUR'), false, 'a percent needs no change');
});

test('switching currency converts the money in discount codes and the sales goal, and nothing else in them', async () => {
  const { convertCodeRules, convertGoal } = await load('lib/shop-settings.js');
  assert.deepEqual(plain(convertCodeRules({ amountOff: 15, minCart: 50, perBuyerLimit: 1, productIds: ['prod_1'] }, 0.25, 'EUR')), { amountOff: 3.75, minCart: 12.5, perBuyerLimit: 1, productIds: ['prod_1'] });
  assert.deepEqual(plain(convertCodeRules({ amountOff: 0.01 }, 0.25, 'EUR')), { amountOff: 0.01 }, 'never rounds to nothing');
  assert.equal(convertCodeRules({ perBuyerLimit: 1 }, 0.25, 'EUR'), null);
  assert.equal(convertCodeRules(null, 0.25, 'EUR'), null);
  const storefront = { goal: { enabled: true, title: 'New server', target: 1000, disclosure: 'full' }, recent: { enabled: true } };
  assert.deepEqual(plain(convertGoal(storefront, 0.25, 'EUR')), { ...storefront, goal: { ...storefront.goal, target: 250 } });
  assert.equal(convertGoal({ goal: { enabled: false, target: null } }, 0.25, 'EUR'), null);
  assert.equal(convertGoal(null, 0.25, 'EUR'), null);
});

async function currencyRoute({ rate, products, codes = [], storefront = null }) {
  const writes = [];
  const prisma = {
    $transaction: async (ops) => Promise.all(ops),
    product: {
      findMany: async () => products.map((product) => ({ ...product })),
      update: async (args) => { writes.push({ product: args.where.id, ...args.data }); return {}; },
    },
    promoCode: {
      findMany: async () => codes.map((code) => ({ ...code })),
      update: async (args) => { writes.push({ code: args.where.id, ...args.data }); return {}; },
    },
    shop: { update: async (args) => { writes.push({ shop: args.data }); return { id: 'shop_1', ...args.data }; } },
  };
  const route = await load('app/api/shops/[id]/route.js', {
    mocks: {
      'next/server': nextServer(),
      '@/lib/prisma': { prisma },
      '@/lib/api': {
        requireUser: async () => ({ user: { id: 'user_1' } }),
        requireShop: async () => ({ id: 'shop_1', logo: null, currency: 'PLN', theme: null, themePalette: null, ownerId: 'user_1', storefront }),
        requireOwnedShop: async () => null,
        ok: (data, init) => Response.json({ error: false, ...data }, init),
        fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
      },
      '@/lib/fx': { convertRate: async () => rate },
      '@/lib/r2': { deleteShopUpload: async () => {}, deleteShopUploads: async () => {} },
      '@/lib/uploads': { releaseShopUpload: async () => {} },
      '@/lib/stripe': { isStripeConfigured: () => false, getStripe: () => null },
      '@/lib/pending-checkouts': { pendingCheckouts: async () => 0 },
    },
  });
  const patch = (body) => route.PATCH(jsonRequest('http://localhost/api/shops/shop_1', { method: 'PATCH', body }), { params: Promise.resolve({ id: 'shop_1' }) });
  return { writes, patch };
}

test('a currency switch without an exchange rate changes nothing instead of keeping the old numbers', async () => {
  const { writes, patch } = await currencyRoute({ rate: null, products: [{ id: 'p1', price: 100, compareAtPrice: 150 }] });
  const res = await patch({ name: 'Craft', currency: 'EUR' });
  assert.equal(res.status, 503);
  assert.match((await res.json()).message, /nothing was changed/);
  assert.deepEqual(writes, []);
});

test('a currency switch converts every product, original prices included', async () => {
  const { writes, patch } = await currencyRoute({ rate: 0.25, products: [{ id: 'p1', price: 100, compareAtPrice: 150 }, { id: 'p2', price: 10, compareAtPrice: null }] });
  const res = await patch({ currency: 'EUR' });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).converted, 2);
  assert.deepEqual(plain(writes), [
    { shop: { currency: 'EUR' } },
    { product: 'p1', price: 25, compareAtPrice: 37.5 },
    { product: 'p2', price: 2.5, compareAtPrice: null },
  ]);

  const empty = await currencyRoute({ rate: null, products: [] });
  assert.equal((await empty.patch({ currency: 'EUR' })).status, 200, 'a shop without products needs no rate');
  assert.deepEqual(plain(empty.writes), [{ shop: { currency: 'EUR' } }]);
});

test('a currency switch converts options, sales, codes and the goal in the same write as the prices', async () => {
  const shop = {
    products: [{ id: 'p1', price: 100, compareAtPrice: null, config: { variants: [{ id: 'v_month', name: 'Month', price: 100 }] } }],
    codes: [{ id: 'c1', rules: { amountOff: 20, minCart: 80 } }, { id: 'c2', rules: null }],
    storefront: { goal: { enabled: true, title: '', target: 400, disclosure: 'percent' } },
  };
  const { writes, patch } = await currencyRoute({ rate: 0.25, ...shop });
  assert.equal((await patch({ currency: 'EUR' })).status, 200);
  assert.deepEqual(plain(writes), [
    { shop: { currency: 'EUR', storefront: { goal: { enabled: true, title: '', target: 100, disclosure: 'percent' } } } },
    { product: 'p1', price: 25, compareAtPrice: null, config: { variants: [{ id: 'v_month', name: 'Month', price: 25 }] } },
    { code: 'c1', rules: { amountOff: 5, minCart: 20 } },
  ]);

  for (const only of [{ products: [], codes: shop.codes }, { products: [], storefront: shop.storefront }]) {
    const noRate = await currencyRoute({ rate: null, ...only });
    assert.equal((await noRate.patch({ currency: 'EUR' })).status, 503, 'a code or a goal needs the rate as well');
    assert.deepEqual(noRate.writes, []);
  }
});

test('plugin connection hints name only the config keys the plugin has', async () => {
  const { pluginConnection, shopPluginConnection } = await load('lib/plugin-status.js');
  const hints = [
    shopPluginConnection(null, true).detail,
    shopPluginConnection(null, false).detail,
    pluginConnection([{ id: 'cred_1', lastUsedAt: null }]).detail,
  ];
  for (const hint of hints) assert.doesNotMatch(hint, /apiBaseUrl/);
  assert.match(hints[0], /shopId and apiKey/);
  assert.match(hints[1], /for this shop above/);
});

test('top buyers leave out refunded orders and orders in another currency', async () => {
  const queries = [];
  const shop = {
    id: 'shop_1', name: 'Craft', logo: null, currency: 'EUR', locale: 'en', theme: null, networkIp: null, motd: null, onboardingCompleted: true,
    owner: { accountType: 'BASIC' }, categories: [], products: [],
  };
  const page = await load('app/shop/[id]/page.js', {
    jsx: true,
    mocks: {
      'react/jsx-runtime': jsxRuntime(),
      'next/link': { default: 'Link' },
      'next/navigation': { notFound: () => { throw new Error('NEXT_NOT_FOUND'); } },
      '@/lib/prisma': {
        prisma: {
          shop: { findUnique: async () => shop },
          theme: { findUnique: async () => null },
          $queryRaw: async (strings, ...values) => { queries.push({ sql: strings.join('?'), values }); return []; },
        },
      },
      '@/lib/mcstatus': { fetchPlayerCount: async () => null },
      '@/components/storefront/StorefrontProducts': { default: function StorefrontProducts() {} },
      '@/components/storefront/StorefrontNetwork': { default: function StorefrontNetwork() {} },
      '@/components/storefront/StorefrontMotd': { default: function StorefrontMotd() {} },
    },
  });
  await page.default({ params: Promise.resolve({ id: 'shop_1' }), searchParams: Promise.resolve({}) });
  const top = queries.find((query) => /GROUP BY LOWER\(nickname\)/.test(query.sql));
  assert.ok(top);
  assert.match(top.sql, /"refundedAt" IS NULL/);
  assert.match(top.sql, /"currency"::text = \?/);
  assert.deepEqual(top.values, ['shop_1', 'EUR']);
});

test('max uses has one rule on create and on edit', async () => {
  const promo = await load('lib/promo-code-form.js');
  assert.equal(promo.parseUsageLimit('').usageLimit, null);
  assert.equal(promo.parseUsageLimit(null).usageLimit, null);
  assert.equal(promo.parseUsageLimit('25').usageLimit, 25);
  assert.equal(promo.parseUsageLimit(promo.MAX_USAGE_LIMIT).usageLimit, promo.MAX_USAGE_LIMIT);
  for (const bad of [0, -1, 1.5, 'abc', true, promo.MAX_USAGE_LIMIT + 1, 9999999]) {
    assert.equal(promo.parseUsageLimit(bad).error, promo.USAGE_LIMIT_MESSAGE, String(bad));
  }
  assert.equal(promo.parseNewCode({ code: 'SUMMER', discount: 20, usageLimit: 9999999 }).error, promo.USAGE_LIMIT_MESSAGE);
  assert.match(promo.USAGE_LIMIT_MESSAGE, /1,000,000/);

  const writes = [];
  const route = await load('app/api/codes/[id]/route.js', {
    mocks: {
      'next/server': nextServer(),
      '@/lib/prisma': {
        prisma: {
          // The caller owns the shop of the code (team roles, src/lib/shop-roles.js).
          shop: {
            findFirst: async () => ({ ownerId: 'user_1', members: [] }),
            findUnique: async () => ({ id: 'shop_1', currency: 'PLN' }),
          },
          promoCode: {
            findUnique: async () => ({ id: 'code_1', shopId: 'shop_1', code: 'SUMMER', discountPercent: 20, usageLimit: null, usedCount: 0, expiresAt: null, rules: null }),
            update: async (args) => { writes.push(args.data); return { id: 'code_1', code: 'SUMMER', discountPercent: 20, usedCount: 0, ...args.data }; },
          },
        },
      },
      '@prisma/client': { Prisma: { DbNull: 'DB_NULL' } },
      '@/lib/api': {
        requireUser: async () => ({ user: { id: 'user_1' } }),
        ok: (data, init) => Response.json({ error: false, ...data }, init),
        fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
      },
    },
  });
  const patch = (body) => route.PATCH(jsonRequest('http://localhost/api/codes/code_1', { method: 'PATCH', body }), { params: Promise.resolve({ id: 'code_1' }) });
  const tooMany = await patch({ usageLimit: 9999999 });
  assert.equal(tooMany.status, 400);
  assert.equal((await tooMany.json()).message, promo.USAGE_LIMIT_MESSAGE);
  assert.equal((await patch({ usageLimit: null })).status, 200);
  assert.equal((await patch({ usageLimit: 50 })).status, 200);
  assert.deepEqual(plain(writes), [{ usageLimit: null }, { usageLimit: 50 }]);
});

test('storefront and dashboard copy matches what the code does', async () => {
  const products = await source('components/storefront/StorefrontProducts.js');
  assert.doesNotMatch(products, />\s*All items\s*</, 'the All items tab is translated');
  assert.match(products, /\{t\("allItems"\)\}/);

  const vouchers = await source('app/app/shop/[id]/vouchers/page.js');
  assert.doesNotMatch(vouchers, /redeems it in game/, 'vouchers are redeemed on the store page');

  const header = await source('components/HeaderDash.js');
  assert.match(header, /suffix: "\/team"/, 'the shop menu links to the team page');

  const checkout = await source('app/api/storefront/[id]/checkout/route.js');
  assert.match(checkout, /say\("Payments are not available right now"\)/);
});
