import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import pg from 'pg';

import { bridge, closePrisma, dbSkip, dropUsers, makeShop, makeUser, testPrisma } from './helpers/db.mjs';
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

async function shopsRoute(user) {
  return load('app/api/shops/route.js', {
    mocks: {
      '@/lib/prisma': { prisma: bridge(prisma) },
      // The seller has already accepted the current legal documents; the gate itself is covered in legal-acceptance.
      '@/lib/legal': { legalGate: async () => null, SELLER_DOCUMENTS: ['terms', 'seller_terms', 'dpa'] },
      '@/lib/api': {
        requireUser: async () => ({ user }),
        ok: (data, init) => Response.json({ error: false, ...data }, init),
        fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
      },
    },
  });
}

const create = (route, name) => route.POST(jsonRequest('http://localhost/api/shops', { body: { name, currency: 'USD' } }));

test('parallel shop creation cannot push a free account past its limit', { skip: dbSkip }, async () => {
  const user = await makeUser(prisma);
  users.push(user.id);
  const route = await shopsRoute(user);
  const results = await Promise.all(Array.from({ length: 8 }, (_, i) => create(route, `Race ${i}`)));
  const statuses = results.map((r) => r.status);
  assert.equal(statuses.filter((s) => s === 201).length, 1, statuses.join(','));
  assert.equal(statuses.filter((s) => s === 403).length, 7);
  assert.equal(await prisma.shop.count({ where: { ownerId: user.id } }), 1);
});

test('a downgrade between the session read and the insert is honoured, and the stores already open stay', { skip: dbSkip }, async () => {
  const user = await makeUser(prisma, { accountType: 'PRO' });
  users.push(user.id);
  for (let i = 0; i < 5; i++) await makeShop(prisma, user.id);
  await prisma.user.update({ where: { id: user.id }, data: { accountType: 'BASIC' } });
  const route = await shopsRoute({ ...user, accountType: 'PRO' });
  const refused = await create(route, 'Late');
  assert.equal(refused.status, 403);
  const body = await refused.json();
  assert.equal(body.code, 'plan_limit');
  assert.equal(body.limit, 'shops');
  assert.equal(body.max, 1);
  assert.equal(body.upgrade, 'NETWORK');
  assert.match(body.message, /Everything you already have keeps working/);
  assert.equal(await prisma.shop.count({ where: { ownerId: user.id } }), 5);
  const listed = await (await route.GET()).json();
  assert.equal(listed.shops.length, 5);
});

test('Pro stops at five stores, Network is capped only by fair use', { skip: dbSkip }, async () => {
  const pro = await makeUser(prisma, { accountType: 'PRO' });
  users.push(pro.id);
  for (let i = 0; i < 5; i++) await makeShop(prisma, pro.id);
  const refused = await create(await shopsRoute(pro), 'Pro 6');
  assert.equal(refused.status, 403);
  const body = await refused.json();
  assert.equal(body.upgrade, 'NETWORK');
  assert.match(body.message, /Pro includes up to 5 stores\. Network raises the limit/);

  const user = await makeUser(prisma, { accountType: 'NETWORK' });
  users.push(user.id);
  for (let i = 0; i < 10; i++) await makeShop(prisma, user.id);
  const route = await shopsRoute(user);
  const results = await Promise.all(Array.from({ length: 3 }, (_, i) => create(route, `Network ${i}`)));
  assert.deepEqual(results.map((r) => r.status), [201, 201, 201]);

  const busy = await makeUser(prisma, { accountType: 'NETWORK' });
  users.push(busy.id);
  for (let i = 0; i < 100; i++) await makeShop(prisma, busy.id);
  const capped = await create(await shopsRoute(busy), 'Network 101');
  assert.equal(capped.status, 403);
  const cap = await capped.json();
  assert.equal(cap.upgrade, null);
  assert.match(cap.message, /fair-use limit of 100 stores/);
});

test('a closed or closing account cannot create a shop', { skip: dbSkip }, async () => {
  for (const data of [{ deletionRequestedAt: new Date() }, { deletedAt: new Date(), deletionRequestedAt: new Date() }]) {
    const user = await makeUser(prisma, data);
    users.push(user.id);
    const route = await shopsRoute(user);
    assert.equal((await create(route, 'After close')).status, 409);
    assert.equal(await prisma.shop.count({ where: { ownerId: user.id } }), 0);
  }
});

test('a shop create racing the account deletion never lands on the tombstone', { skip: dbSkip }, async () => {
  const user = await makeUser(prisma);
  users.push(user.id);
  const route = await shopsRoute(user);
  const deletion = new pg.Client({ connectionString: process.env.QUICKSHOP_TEST_DATABASE_URL });
  await deletion.connect();
  try {
    await deletion.query('BEGIN');
    await deletion.query('SELECT 1 FROM "quicksystems"."users" WHERE "id" = $1 FOR UPDATE', [user.id]);
    const pending = create(route, 'Racing');
    await new Promise((resolve) => setTimeout(resolve, 300));
    await deletion.query('UPDATE "quicksystems"."users" SET "deletedAt" = now(), "deletionRequestedAt" = now() WHERE "id" = $1', [user.id]);
    await deletion.query('COMMIT');
    assert.equal((await pending).status, 409);
  } finally {
    await deletion.end();
  }
  assert.equal(await prisma.shop.count({ where: { ownerId: user.id } }), 0);
});

test('storefront checkout refuses a shop whose owner account is closed or closing', async () => {
  for (const owner of [{ accountType: 'BASIC', deletedAt: new Date('2026-11-01T00:00:00Z'), deletionRequestedAt: new Date('2026-11-01T00:00:00Z') }, { accountType: 'PRO', deletedAt: null, deletionRequestedAt: new Date() }, null]) {
    const calls = [];
    const stub = {
      shop: { findUnique: async () => ({ id: 'shop_1', currency: 'USD', game: 'MINECRAFT', onboardingCompleted: true, ownerId: 'user_1', owner }) },
      product: { findMany: async () => { calls.push('products'); return []; } },
    };
    const checkout = await load('app/api/storefront/[id]/checkout/route.js', {
      mocks: {
        '@/lib/prisma': { prisma: stub },
        '@/lib/ratelimit': { rateLimit: async () => ({ ok: true }), tooMany: () => null, getClientKey: () => 'client' },
        '@/lib/stripe': { getStripe: () => { throw new Error('no Stripe in this test'); }, isStripeConfigured: () => true, getBaseUrl: () => 'http://localhost', PLATFORM_FEE_PERCENT: 5 },
        '@/lib/stripe-accounts': { findAccountForUser: async () => { calls.push('seller'); return 'acct_1'; } },
      },
    });
    const res = await checkout.POST(jsonRequest('http://localhost/api/storefront/shop_1/checkout', { body: { nickname: 'Steve', items: [{ product_id: 'prod_1', quantity: 1 }] } }), { params: Promise.resolve({ id: 'shop_1' }) });
    assert.equal(res.status, 409, JSON.stringify(owner));
    assert.deepEqual(calls, []);
  }
});
