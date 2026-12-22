import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { bridge, closePrisma, dbSkip, dropUsers, makeOrder, makeShop, makeUser, testPrisma, uid } from './helpers/db.mjs';
import { jsonRequest, load, nextServer } from './helpers/load.mjs';

const R2 = 'https://cdn.quickshop.test';
const env = { R2_ACCOUNT_ID: 'acc', R2_ACCESS_KEY_ID: 'id', R2_SECRET_ACCESS_KEY: 'secret', R2_BUCKET: 'bucket', R2_PUBLIC_URL: R2 };
const HEX = '0123456789abcdef';
const DAY = 24 * 60 * 60 * 1000;

const upload = (shopId, kind, user = 'user_aaaaaaaaaaaaaaaa') => `${R2}/shops/${shopId}/${kind}/${user}_${HEX}.png`;

function r2Client(calls, listed = () => []) {
  return class AwsClient {
    async fetch(url, init) {
      calls.push({ url, method: init?.method });
      if (init?.method === 'GET') {
        const keys = listed(url).map((key) => `<Contents><Key>${key}</Key></Contents>`).join('');
        return new Response(`<ListBucketResult><IsTruncated>false</IsTruncated>${keys}</ListBucketResult>`, { status: 200 });
      }
      return new Response(null, { status: 204 });
    }
  };
}

const api = (userId, prisma) => ({
  requireUser: async () => ({ user: { id: userId } }),
  requireShop: async () => null,
  requireOwnedShop: async (id, ownerId, select) => prisma.shop.findFirst({ where: { id, ownerId }, select }),
  ok: (data, init) => Response.json({ error: false, ...data }, init),
  fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
});

function iconPrisma({ product, category, shopLogo = null, others = [] }) {
  const refs = (where, rows) => rows.filter((row) => row.shopId === where.shopId && row.icon === where.icon).length;
  const db = {
    product: {
      findFirst: async () => (product ? { ...product, shop: { currency: 'USD' } } : null),
      update: async ({ data }) => { Object.assign(product, data); return { ...product }; },
      delete: async () => product,
      // No bundle holds this product, so a delete is never refused for being a bundle part.
      findMany: async () => [],
      count: async ({ where }) => refs(where, others.filter((row) => row.kind === 'product')),
    },
    category: {
      findFirst: async () => (category ? { ...category } : null),
      update: async ({ data }) => { Object.assign(category, data); return { ...category, position: 0, _count: { products: 0 } }; },
      delete: async () => category,
      count: async ({ where }) => refs(where, others.filter((row) => row.kind === 'category')),
    },
    shop: {
      count: async ({ where }) => (shopLogo && where.logo === shopLogo ? 1 : 0),
      // The caller owns the shop, so the team-role check lets every change through.
      findFirst: async () => ({ ownerId: 'user_owner', members: [] }),
      findUnique: async () => ({ id: product?.shopId ?? category?.shopId ?? 'shop_mine' }),
    },
    $transaction: async (fn) => fn(db),
    $executeRaw: async () => 0,
  };
  return db;
}

async function iconRoute(path, prisma) {
  const calls = [];
  const route = await load(path, {
    env,
    mocks: {
      aws4fetch: { AwsClient: r2Client(calls) },
      '@/lib/prisma': { prisma },
      '@/lib/api': api('user_owner', prisma),
      '@prisma/client': { Prisma: { DbNull: 'DB_NULL' } },
    },
  });
  return { route, calls };
}

const params = (id) => ({ params: Promise.resolve({ id }) });
const deleted = (calls) => calls.filter((call) => call.method === 'DELETE').map((call) => new URL(call.url).pathname);

test('a replaced or removed product icon is deleted from storage once nothing else uses it', async () => {
  const product = { id: 'prod_1', shopId: 'shop_mine', name: 'Rank', icon: upload('shop_mine', 'products'), action: null, price: 5, categoryId: null };
  const { route, calls } = await iconRoute('app/api/products/[id]/route.js', iconPrisma({ product }));
  const res = await route.PATCH(jsonRequest('http://localhost/api/products/prod_1', { method: 'PATCH', body: { icon: upload('shop_mine', 'products', 'user_bbbbbbbbbbbbbbbb') } }), params('prod_1'));
  assert.equal(res.status, 200);
  assert.deepEqual(deleted(calls), [`/bucket/shops/shop_mine/products/user_aaaaaaaaaaaaaaaa_${HEX}.png`]);

  assert.equal((await route.DELETE(jsonRequest('http://localhost/api/products/prod_1', { method: 'DELETE' }), params('prod_1'))).status, 200);
  assert.equal(deleted(calls).length, 2);
  assert.equal(deleted(calls)[1], `/bucket/shops/shop_mine/products/user_bbbbbbbbbbbbbbbb_${HEX}.png`);
});

test('a product icon still used elsewhere, or not one of this shop\'s uploads, is kept', async () => {
  const shared = upload('shop_mine', 'products');
  const product = { id: 'prod_1', shopId: 'shop_mine', name: 'Rank', icon: shared, action: null, price: 5, categoryId: null };
  const { route, calls } = await iconRoute('app/api/products/[id]/route.js', iconPrisma({ product, others: [{ kind: 'category', shopId: 'shop_mine', icon: shared }] }));
  assert.equal((await route.PATCH(jsonRequest('http://localhost/api/products/prod_1', { method: 'PATCH', body: { icon: null } }), params('prod_1'))).status, 200);
  assert.deepEqual(deleted(calls), []);

  const foreign = { id: 'prod_2', shopId: 'shop_mine', name: 'Rank', icon: upload('shop_victim', 'products'), action: null, price: 5, categoryId: null };
  const other = await iconRoute('app/api/products/[id]/route.js', iconPrisma({ product: foreign }));
  assert.equal((await other.route.DELETE(jsonRequest('http://localhost/api/products/prod_2', { method: 'DELETE' }), params('prod_2'))).status, 200);
  assert.deepEqual(deleted(other.calls), []);

  const logo = upload('shop_mine', 'logos');
  const asLogo = { id: 'prod_3', shopId: 'shop_mine', name: 'Rank', icon: logo, action: null, price: 5, categoryId: null };
  const kept = await iconRoute('app/api/products/[id]/route.js', iconPrisma({ product: asLogo, shopLogo: logo }));
  assert.equal((await kept.route.DELETE(jsonRequest('http://localhost/api/products/prod_3', { method: 'DELETE' }), params('prod_3'))).status, 200);
  assert.deepEqual(deleted(kept.calls), []);
});

test('a replaced or removed mode icon is deleted from storage once nothing else uses it', async () => {
  const category = { id: 'cat_1', shopId: 'shop_mine', name: 'Survival', icon: upload('shop_mine', 'modes'), internalIp: null };
  const { route, calls } = await iconRoute('app/api/categories/[id]/route.js', iconPrisma({ category }));
  assert.equal((await route.PATCH(jsonRequest('http://localhost/api/categories/cat_1', { method: 'PATCH', body: { name: 'Skyblock' } }), params('cat_1'))).status, 200);
  assert.deepEqual(deleted(calls), []);
  assert.equal((await route.PATCH(jsonRequest('http://localhost/api/categories/cat_1', { method: 'PATCH', body: { icon: null } }), params('cat_1'))).status, 200);
  assert.deepEqual(deleted(calls), [`/bucket/shops/shop_mine/modes/user_aaaaaaaaaaaaaaaa_${HEX}.png`]);

  const second = { id: 'cat_2', shopId: 'shop_mine', name: 'Lobby', icon: upload('shop_mine', 'modes', 'user_bbbbbbbbbbbbbbbb'), internalIp: null };
  const gone = await iconRoute('app/api/categories/[id]/route.js', iconPrisma({ category: second }));
  assert.equal((await gone.route.DELETE(jsonRequest('http://localhost/api/categories/cat_2', { method: 'DELETE' }), params('cat_2'))).status, 200);
  assert.deepEqual(deleted(gone.calls), [`/bucket/shops/shop_mine/modes/user_bbbbbbbbbbbbbbbb_${HEX}.png`]);
});

const users = [];
let prisma;
let fx;

before(async () => {
  if (dbSkip) return;
  prisma = await testPrisma();
  const owner = await makeUser(prisma);
  users.push(owner.id);
  fx = { owner };
});

after(async () => {
  if (dbSkip) return;
  await dropUsers(prisma, users);
  await closePrisma();
});

async function shopDelete(shopId, { stripe = null, user = { id: fx.owner.id } } = {}) {
  const calls = [];
  const db = bridge(prisma);
  const route = await load('app/api/shops/[id]/route.js', {
    env,
    mocks: {
      'next/server': nextServer(),
      aws4fetch: { AwsClient: r2Client(calls, (url) => {
        const prefix = new URL(url).searchParams.get('prefix');
        return prefix === `shops/${shopId}/` ? [`shops/${shopId}/products/user_aaaaaaaaaaaaaaaa_${HEX}.png`] : [];
      }) },
      '@/lib/prisma': { prisma: db },
      '@/lib/fx': { convertRate: async () => 1 },
      '@/lib/stripe': { isStripeConfigured: () => Boolean(stripe), getStripe: () => stripe },
      '@/lib/api': { ...api(fx.owner.id, db), requireUser: async () => ({ user }) },
    },
  });
  const res = await route.DELETE(jsonRequest(`http://localhost/api/shops/${shopId}`, { method: 'DELETE' }), params(shopId));
  return { res, calls };
}

test('shop deletion refuses while a dispute is open or a recent paid order is undelivered, in the database', { skip: dbSkip }, async () => {
  const shop = await makeShop(prisma, fx.owner.id);
  const disputed = await makeOrder(prisma, shop.id, { delivered: true, disputeId: uid('dp'), disputedAt: new Date() });
  let { res, calls } = await shopDelete(shop.id);
  assert.equal(res.status, 409);
  assert.match((await res.json()).message, /dispute/);
  assert.ok(await prisma.shop.findUnique({ where: { id: shop.id } }));
  assert.ok(await prisma.order.findUnique({ where: { id: disputed.id } }));
  assert.deepEqual(calls, []);

  await prisma.order.update({ where: { id: disputed.id }, data: { disputeClosedAt: new Date(), disputeOutcome: 'won' } });
  const pending = await makeOrder(prisma, shop.id, { delivered: false });
  ({ res } = await shopDelete(shop.id));
  assert.equal(res.status, 409);
  assert.match((await res.json()).message, /not delivered/);
  assert.ok(await prisma.shop.findUnique({ where: { id: shop.id } }));

  await prisma.order.update({ where: { id: pending.id }, data: { refundedAt: new Date() } });
  await makeOrder(prisma, shop.id, { delivered: false, createdAt: new Date(Date.now() - 200 * DAY) });
  ({ res, calls } = await shopDelete(shop.id));
  assert.equal(res.status, 200);
  assert.equal(await prisma.shop.findUnique({ where: { id: shop.id } }), null);
  assert.deepEqual(deleted(calls), [`/bucket/shops/${shop.id}/products/user_aaaaaaaaaaaaaaaa_${HEX}.png`]);
});

function checkoutStripe(shopId, { pending = [], error = null } = {}) {
  const calls = [];
  const sessions = pending.map((id) => ({ id, status: 'complete', payment_status: 'unpaid', metadata: { shop_id: shopId } }));
  return {
    calls,
    checkout: {
      sessions: {
        list: async (params, options) => {
          calls.push({ params, options });
          if (error) throw error;
          if (params.payment_intent) return { data: sessions.filter((session) => session.intent === params.payment_intent) };
          return { data: params.status === 'complete' ? sessions : [], has_more: false };
        },
      },
    },
    paymentIntents: { search: async () => ({ data: [], has_more: false }) },
  };
}

test('shop deletion refuses while a checkout of the shop waits for a delayed payment, and fails closed when Stripe cannot say', { skip: dbSkip }, async () => {
  const user = { id: fx.owner.id, stripeAccountId: uid('acct') };
  const shop = await makeShop(prisma, fx.owner.id);

  const waiting = checkoutStripe(shop.id, { pending: ['cs_sepa'] });
  let { res, calls } = await shopDelete(shop.id, { stripe: waiting, user });
  assert.equal(res.status, 409);
  assert.match((await res.json()).message, /delayed payment/);
  assert.ok(await prisma.shop.findUnique({ where: { id: shop.id } }));
  assert.deepEqual(calls, []);
  assert.ok(waiting.calls.length && waiting.calls.every((call) => call.options.stripeAccount === user.stripeAccountId));

  ({ res } = await shopDelete(shop.id, { stripe: checkoutStripe(shop.id, { error: new Error('stripe down') }), user }));
  assert.equal(res.status, 503);
  assert.ok(await prisma.shop.findUnique({ where: { id: shop.id } }));

  ({ res } = await shopDelete(shop.id, { stripe: checkoutStripe('shop_other', { pending: ['cs_other'] }), user }));
  assert.equal(res.status, 200);
  assert.equal(await prisma.shop.findUnique({ where: { id: shop.id } }), null);
});
