// A currency switch against a real database: every amount of the shop moves in one transaction, and only that shop's.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { bridge, closePrisma, dbSkip, dropUsers, makeShop, makeUser, testPrisma, uid } from './helpers/db.mjs';
import { jsonRequest, load } from './helpers/load.mjs';

const users = [];
let prisma;

before(async () => {
  if (!dbSkip) prisma = await testPrisma();
});

after(async () => {
  if (dbSkip) return;
  await dropUsers(prisma, users);
  await closePrisma();
});

async function store() {
  const user = await makeUser(prisma, { accountType: 'PRO' });
  users.push(user.id);
  const shop = await makeShop(prisma, user.id);
  await prisma.shop.update({ where: { id: shop.id }, data: { currency: 'PLN', storefront: { goal: { enabled: true, title: 'Map', target: 400, disclosure: 'full' }, discord: { enabled: false } } } });
  const add = (data) => prisma.product.create({ data: { id: uid('prod'), shopId: shop.id, name: 'Item', ...data } });
  const rank = await add({ price: 40, compareAtPrice: 60, config: { featured: true, variants: [{ id: 'v_month', name: 'Month', price: 40, compareAtPrice: 60 }, { id: 'v_year', name: 'Year', price: 300 }] } });
  const key = await add({ price: 20, config: { sale: { price: 10, endsAt: '2099-01-01T00:00:00.000Z' } } });
  const plain = await add({ price: 8 });
  const addCode = (data) => prisma.promoCode.create({ data: { id: uid('code'), shopId: shop.id, code: uid('C'), discountPercent: 0, ...data } });
  const fixed = await addCode({ rules: { amountOff: 20, minCart: 100, perBuyerLimit: 1 }, usedCount: 3 });
  const percent = await addCode({ discountPercent: 15 });
  return { user, shop, rank, key, plain, fixed, percent };
}

async function switchTo(user, shop, currency, rate) {
  const db = bridge(prisma);
  const route = await load('app/api/shops/[id]/route.js', {
    mocks: {
      '@/lib/prisma': { prisma: db },
      '@/lib/api': {
        requireUser: async () => ({ user: { id: user.id } }),
        requireShop: (id, userId, select) => db.shop.findFirst({ where: { id, ownerId: userId }, select }),
        requireOwnedShop: async () => null,
        ok: (data) => Response.json({ error: false, ...data }),
        fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
      },
      '@/lib/fx': { convertRate: async () => rate },
      '@/lib/r2': { deleteShopUpload: async () => {}, deleteShopUploads: async () => {} },
      '@/lib/uploads': { releaseShopUpload: async () => {} },
      '@/lib/stripe': { isStripeConfigured: () => false, getStripe: () => null },
      '@/lib/pending-checkouts': { pendingCheckouts: async () => 0 },
    },
  });
  return route.PATCH(jsonRequest(`http://localhost/api/shops/${shop.id}`, { method: 'PATCH', body: { currency } }), { params: Promise.resolve({ id: shop.id }) });
}

const read = async ({ shop, rank, key, plain, fixed, percent }) => {
  const product = (row) => prisma.product.findUnique({ where: { id: row.id } });
  const code = (row) => prisma.promoCode.findUnique({ where: { id: row.id } });
  return { shop: await prisma.shop.findUnique({ where: { id: shop.id } }), rank: await product(rank), key: await product(key), plain: await product(plain), fixed: await code(fixed), percent: await code(percent) };
};

test('every amount of the shop is converted, and another shop keeps its own', { skip: dbSkip }, async () => {
  const [mine, other] = [await store(), await store()];
  const untouched = await read(other);
  const res = await switchTo(mine.user, mine.shop, 'EUR', 0.25);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).converted, 3);

  const now = await read(mine);
  assert.equal(now.shop.currency, 'EUR');
  assert.deepEqual(now.shop.storefront, { goal: { enabled: true, title: 'Map', target: 100, disclosure: 'full' }, discord: { enabled: false } });
  assert.deepEqual([Number(now.rank.price), Number(now.rank.compareAtPrice)], [10, 15]);
  assert.deepEqual(now.rank.config, { featured: true, variants: [{ id: 'v_month', name: 'Month', price: 10, compareAtPrice: 15 }, { id: 'v_year', name: 'Year', price: 75 }] });
  assert.equal(Number(now.key.price), 5);
  assert.deepEqual(now.key.config, { sale: { price: 2.5, endsAt: '2099-01-01T00:00:00.000Z' } });
  assert.deepEqual([Number(now.plain.price), now.plain.config], [2, null]);
  assert.deepEqual([now.fixed.rules, now.fixed.usedCount], [{ amountOff: 5, minCart: 25, perBuyerLimit: 1 }, 3]);
  assert.deepEqual([now.percent.rules, now.percent.discountPercent], [null, 15]);
  assert.deepEqual(await read(other), untouched);
});

test('without a rate nothing in the shop changes', { skip: dbSkip }, async () => {
  const mine = await store();
  const before = await read(mine);
  assert.equal((await switchTo(mine.user, mine.shop, 'EUR', null)).status, 503);
  assert.deepEqual(await read(mine), before);
});
