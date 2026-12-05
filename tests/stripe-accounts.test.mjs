import assert from 'node:assert/strict';
import { after, test } from 'node:test';

import { bridge, closePrisma, dbSkip, dropUsers, makeUser, testPrisma } from './helpers/db.mjs';
import { load } from './helpers/load.mjs';

after(closePrisma);

const DAY = 24 * 60 * 60;

async function accounts({ users, connected = [], rateLimitDown = false, storedMisses = new Set(), created = [] }) {
  const pages = [];
  const links = [];
  const counts = new Map();
  const prisma = {
    $queryRaw: async (strings, key) => {
      if (rateLimitDown) throw new Error('db down');
      if (strings.join('?').includes('AS "missed"')) return storedMisses.has(key) ? [{ missed: true }] : [];
      counts.set(key, (counts.get(key) ?? 0) + 1);
      return [{ count: counts.get(key), resetAt: new Date(Date.now() + 3600000) }];
    },
    $executeRaw: async (strings, key) => {
      if (rateLimitDown) throw new Error('db down');
      if (strings.join('?').includes('DELETE')) storedMisses.delete(key);
      else storedMisses.add(key);
      return 1;
    },
    user: {
      findUnique: async ({ where }) => {
        if (where.id) return users.find((u) => u.id === where.id) ?? null;
        if (where.stripeAccountId) return users.find((u) => u.stripeAccountId === where.stripeAccountId) ?? null;
        return null;
      },
      updateMany: async ({ where, data }) => {
        const user = users.find((u) => u.id === where.id && u.stripeAccountId === null);
        if (!user) return { count: 0 };
        user.stripeAccountId = data.stripeAccountId;
        links.push([user.id, data.stripeAccountId]);
        return { count: 1 };
      },
    },
  };
  const stripe = {
    accounts: {
      list: () => ({
        async *[Symbol.asyncIterator]() {
          pages.push(1);
          for (const account of connected) yield account;
        },
      }),
      create: async (params) => {
        created.push(params);
        return { id: `acct_created_${created.length}` };
      },
    },
  };
  const mod = await load('lib/stripe-accounts.js', {
    mocks: {
      '@/lib/prisma': { prisma },
      '@/lib/stripe': { getStripe: () => stripe, PLATFORM_FEE_PERCENT: 5 },
    },
  });
  return { mod, pages, links, users, counts, storedMisses, created };
}

const now = Math.floor(Date.now() / 1000);

test('the stored account id wins and no scan runs', async () => {
  const app = await accounts({ users: [{ id: 'user_a', email: 'a@x.test', createdAt: new Date(), stripeAccountId: 'acct_stored' }], connected: [{ id: 'acct_other', created: now, metadata: { quickshop_user: 'a@x.test' } }] });
  assert.equal(await app.mod.findAccountForUser('user_a'), 'acct_stored');
  assert.equal(app.pages.length, 0);
});

test('public callers never trigger a scan of connected accounts', async () => {
  const app = await accounts({ users: [{ id: 'user_a', email: 'a@x.test', createdAt: new Date(), stripeAccountId: null }], connected: [{ id: 'acct_legacy', created: now, metadata: { quickshop_user: 'a@x.test' } }] });
  for (let i = 0; i < 5; i++) assert.equal(await app.mod.findAccountForUser('user_a', { scope: 'public' }), null);
  assert.equal(app.pages.length, 0);
});

test('a miss is remembered, so repeated status calls do not rescan', async () => {
  const app = await accounts({ users: [{ id: 'user_a', email: 'a@x.test', createdAt: new Date(), stripeAccountId: null }] });
  for (let i = 0; i < 10; i++) assert.equal(await app.mod.findAccountForUser('user_a'), null);
  assert.equal(app.pages.length, 1);
});

test('scans are capped across all users and fail closed when the limiter is down', async () => {
  const many = Array.from({ length: 65 }, (_, i) => ({ id: `user_${i}`, email: `${i}@x.test`, createdAt: new Date(), stripeAccountId: null }));
  const app = await accounts({ users: many });
  for (const user of many) await app.mod.findAccountForUser(user.id);
  assert.equal(app.pages.length, 60);

  const down = await accounts({ users: [{ id: 'user_a', email: 'a@x.test', createdAt: new Date(), stripeAccountId: null }], rateLimitDown: true });
  assert.equal(await down.mod.findAccountForUser('user_a'), null);
  assert.equal(down.pages.length, 0);
});

test("a deleted seller's account is never re-bound to a newer user with the same email", async () => {
  const newcomer = { id: 'user_new', email: 'reused@x.test', createdAt: new Date(), stripeAccountId: null };
  const app = await accounts({
    users: [newcomer],
    connected: [
      { id: 'acct_deleted_seller', created: now - 30 * DAY, metadata: { quickshop_user: 'reused@x.test' } },
      { id: 'acct_other_user_id', created: now, metadata: { quickshop_user: 'reused@x.test', quickshop_user_id: 'user_gone' } },
    ],
  });
  assert.equal(await app.mod.findAccountForUser('user_new'), null);
  assert.deepEqual(app.links, []);
  assert.equal(newcomer.stripeAccountId, null);
});

test('an account already bound to another user row is skipped', async () => {
  const app = await accounts({
    users: [
      { id: 'user_new', email: 'a@x.test', createdAt: new Date(Date.now() - 1000), stripeAccountId: null },
      { id: 'user_holder', email: 'pseudonymised@x.test', createdAt: new Date(0), stripeAccountId: 'acct_taken' },
    ],
    connected: [{ id: 'acct_taken', created: now, metadata: { quickshop_user: 'a@x.test' } }],
  });
  assert.equal(await app.mod.findAccountForUser('user_new'), null);
  assert.deepEqual(app.links, []);
});

test("a legacy account created for this very user is linked once by user id", async () => {
  const user = { id: 'user_a', email: 'a@x.test', createdAt: new Date(Date.now() - 60 * 1000), stripeAccountId: null };
  const app = await accounts({ users: [user], connected: [{ id: 'acct_mine', created: now, metadata: { quickshop_user: 'a@x.test' } }] });
  assert.equal(await app.mod.findAccountForUser('user_a'), 'acct_mine');
  assert.deepEqual(app.links, [['user_a', 'acct_mine']]);
  assert.equal(await app.mod.findAccountForUser('user_a'), 'acct_mine');
  assert.equal(app.pages.length, 1);
});

test('an id-tagged account matches only its own user', async () => {
  const user = { id: 'user_a', email: 'a@x.test', createdAt: new Date(), stripeAccountId: null };
  const app = await accounts({ users: [user], connected: [{ id: 'acct_tagged', created: now - DAY, metadata: { quickshop_user: 'changed@x.test', quickshop_user_id: 'user_a' } }] });
  assert.equal(await app.mod.findAccountForUser('user_a'), 'acct_tagged');
});

test('non-string user ids are refused without touching the database', async () => {
  const app = await accounts({ users: [] });
  for (const id of [{ not: 'x' }, ['user_a'], 42, '', null]) assert.equal(await app.mod.findAccountForUser(id), null);
});

test('an exhausted global scan budget never blocks a new seller from connecting Stripe', async () => {
  const many = Array.from({ length: 70 }, (_, i) => ({ id: `user_${i}`, email: `${i}@x.test`, createdAt: new Date(), stripeAccountId: null }));
  const seller = { id: 'user_seller', email: 'seller@x.test', createdAt: new Date(), stripeAccountId: null };
  const app = await accounts({ users: [...many, seller] });
  for (const user of many) await app.mod.findAccountForUser(user.id);
  assert.equal(app.pages.length, 60);
  const accountId = await app.mod.getOrCreateAccount({ userId: seller.id, email: seller.email, name: 'Seller' });
  assert.equal(accountId, 'acct_created_1');
  assert.equal(seller.stripeAccountId, 'acct_created_1');
  assert.equal(app.created[0].metadata.quickshop_user_id, seller.id);
  assert.equal(app.pages.length, 60);
});

test('a used per-user scan budget or a down limiter still creates the account without a scan', async () => {
  const user = { id: 'user_a', email: 'a@x.test', createdAt: new Date(), stripeAccountId: null };
  const app = await accounts({ users: [user] });
  app.counts.set('stripe-scan:user_a', 3);
  assert.equal(await app.mod.getOrCreateAccount({ userId: 'user_a', email: 'a@x.test', name: 'A' }), 'acct_created_1');
  assert.equal(app.pages.length, 0);

  const downUser = { id: 'user_b', email: 'b@x.test', createdAt: new Date(), stripeAccountId: null };
  const down = await accounts({ users: [downUser], rateLimitDown: true });
  assert.equal(await down.mod.getOrCreateAccount({ userId: 'user_b', email: 'b@x.test', name: 'B' }), 'acct_created_1');
  assert.equal(down.pages.length, 0);
});

test('a miss is stored per user, so status calls from any instance never spend the global budget again', async () => {
  const user = { id: 'user_a', email: 'a@x.test', createdAt: new Date(), stripeAccountId: null };
  const storedMisses = new Set();
  const first = await accounts({ users: [user], storedMisses });
  assert.equal(await first.mod.findAccountForUser('user_a'), null);
  assert.equal(first.pages.length, 1);
  assert.ok(storedMisses.has('stripe-scan-miss:user_a'));
  for (let i = 0; i < 5; i++) {
    const other = await accounts({ users: [user], storedMisses });
    assert.equal(await other.mod.findAccountForUser('user_a'), null);
    assert.equal(other.pages.length, 0);
    assert.equal(other.counts.get('stripe-scan') ?? 0, 0);
  }
  const later = await accounts({ users: [user], storedMisses });
  assert.equal(await later.mod.getOrCreateAccount({ userId: 'user_a', email: 'a@x.test', name: 'A' }), 'acct_created_1');
  assert.equal(later.pages.length, 0);
  assert.equal(storedMisses.has('stripe-scan-miss:user_a'), false);
});

test('the stored miss survives a new instance in Postgres and is cleared once an account is created', { skip: dbSkip }, async () => {
  const prisma = await testPrisma();
  const user = await makeUser(prisma);
  try {
    const pages = [];
    const stripe = {
      accounts: {
        list: () => ({ async *[Symbol.asyncIterator]() { pages.push(1); } }),
        create: async () => ({ id: `acct_t${user.id.slice(-10)}` }),
      },
    };
    const instance = () => load('lib/stripe-accounts.js', {
      mocks: { '@/lib/prisma': { prisma: bridge(prisma) }, '@/lib/stripe': { getStripe: () => stripe, PLATFORM_FEE_PERCENT: 5 } },
    });
    assert.equal(await (await instance()).findAccountForUser(user.id), null);
    assert.equal(await (await instance()).findAccountForUser(user.id), null);
    assert.equal(pages.length, 1);
    const key = `stripe-scan-miss:${user.id}`;
    assert.equal(await prisma.$queryRawUnsafe('SELECT count(*)::int AS n FROM "quicksystems"."rate_limits" WHERE "key" = $1', key).then((r) => r[0].n), 1);
    assert.equal(await (await instance()).getOrCreateAccount({ userId: user.id, email: user.email, name: 'T' }), `acct_t${user.id.slice(-10)}`);
    assert.equal(pages.length, 1);
    assert.equal(await prisma.$queryRawUnsafe('SELECT count(*)::int AS n FROM "quicksystems"."rate_limits" WHERE "key" = $1', key).then((r) => r[0].n), 0);
  } finally {
    await dropUsers(prisma, [user.id]);
  }
});
