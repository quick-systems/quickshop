import assert from 'node:assert/strict';
import * as hostCrypto from 'node:crypto';
import { after, before, test } from 'node:test';

import { bridge, closePrisma, dbSkip, dropUsers, makeKey, makeLegacyKey, makeShop, makeUser, testPrisma } from './helpers/db.mjs';
import { jsonRequest, load } from './helpers/load.mjs';

const sha = (value) => hostCrypto.createHash('sha256').update(value).digest('hex');
const ORIGIN = 'http://localhost';
const KEY = '0123456789abcdef'.repeat(4);

const api = {
  requireUser: async () => ({ user: { id: 'user_a' } }),
  ok: (data, init) => Response.json({ error: false, ...data }, init),
  fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
};

const pluginRequest = (key, shopId = 'shop_1') =>
  jsonRequest(`http://localhost/api/plugin/test?shop_id=${shopId}`, { method: 'GET', headers: key == null ? {} : { 'x-api-key': key } });

test('plugin keys are SHA-256 hashes with a short prefix and compare only as whole valid hashes', async () => {
  const keys = await load('lib/plugin-keys.js');
  assert.equal(keys.hashPluginKey('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  const fresh = keys.newPluginKey();
  assert.match(fresh.key, /^[0-9a-f]{64}$/);
  assert.equal(fresh.keyHash, sha(fresh.key));
  assert.equal(fresh.keyPrefix, fresh.key.slice(0, 8));
  assert.notEqual(keys.newPluginKey().key, fresh.key);
  assert.equal(keys.sameKeyHash(fresh.keyHash, fresh.keyHash), true);
  assert.equal(keys.sameKeyHash(sha('other'), fresh.keyHash), false);
  assert.equal(keys.sameKeyHash(fresh.keyHash, undefined), false);
  assert.equal(keys.sameKeyHash(undefined, sha('')), false);
  assert.equal(keys.sameKeyHash('zz', 'zz'), false);
});

test('plugin auth looks keys up by hash and runs the constant time compare on hits and misses alike', async () => {
  let compared = 0;
  const lookups = [];
  const rows = new Map([[sha(KEY), { id: 'cred_1', userId: 'user_1', shopId: null, keyHash: sha(KEY) }]]);
  const prisma = {
    credential: {
      findUnique: async ({ where }) => {
        lookups.push(where);
        return rows.get(where.keyHash) ?? null;
      },
      update: async () => ({}),
    },
    shop: {
      findFirst: async ({ where }) => (where.id === 'shop_1' ? { id: 'shop_1', name: 'Shop' } : null),
      update: async () => ({}),
    },
  };
  const { authPluginShop } = await load('lib/plugin-auth.js', {
    mocks: {
      '@/lib/prisma': { prisma },
      'node:crypto': { ...hostCrypto, timingSafeEqual: (a, b) => { compared++; return hostCrypto.timingSafeEqual(a, b); } },
    },
  });

  const good = await authPluginShop(pluginRequest(KEY), 'shop_1');
  assert.equal(good.shop.id, 'shop_1');
  assert.equal(compared, 1);

  const wrong = await authPluginShop(pluginRequest(`${KEY.slice(0, -1)}0`), 'shop_1');
  assert.equal(wrong.error.status, 401);
  assert.equal(compared, 2);

  assert.equal((await authPluginShop(pluginRequest(sha(KEY)), 'shop_1')).error.status, 401);
  assert.equal(compared, 3);

  assert.equal((await authPluginShop(pluginRequest(null), 'shop_1')).error.status, 401);
  assert.equal(compared, 3);

  assert.ok(lookups.every((where) => Object.keys(where).join() === 'keyHash' && where.keyHash !== KEY));
});

test('a team member\'s plugin key delivers only while their role may handle deliveries', async () => {
  const KEY = 'b'.repeat(64);
  let role = 'viewer';
  const prisma = {
    credential: { findUnique: async () => ({ id: 'cred_m', userId: 'user_member', shopId: null, keyHash: sha(KEY) }), update: async () => ({}) },
    shop: {
      findFirst: async ({ select }) => ({ id: 'shop_1', name: 'Shop', ownerId: 'user_owner', ...(select.members ? { members: [{ role }] } : {}) }),
      update: async () => ({}),
    },
  };
  const { authPluginShop } = await load('lib/plugin-auth.js', { mocks: { '@/lib/prisma': { prisma } } });
  assert.equal((await authPluginShop(pluginRequest(KEY), 'shop_1')).error.status, 403);
  role = 'editor';
  assert.equal((await authPluginShop(pluginRequest(KEY), 'shop_1')).error.status, 403);
  role = 'support';
  assert.equal((await authPluginShop(pluginRequest(KEY), 'shop_1')).shop.id, 'shop_1');
  role = null;
  assert.equal((await authPluginShop(pluginRequest(KEY), 'shop_1')).shop.id, 'shop_1', 'a member from before roles keeps working');
});

function credentialStore() {
  const rows = [];
  const pick = (row, select) => Object.fromEntries(Object.keys(select).map((key) => [key, row[key]]));
  const prisma = {
    credential: {
      findMany: async ({ where, select }) => rows.filter((row) => row.userId === where.userId).map((row) => pick(row, select)),
    },
    shop: {
      findFirst: async ({ where }) => (where.id === 'shop_mine' ? { id: 'shop_mine' } : null),
    },
    $transaction: async (fn) =>
      fn({
        $queryRaw: async () => [],
        credential: {
          count: async () => rows.length,
          create: async ({ data, select }) => {
            const row = { id: `cred_${rows.length + 1}`, label: null, lastUsedAt: null, createdAt: new Date(), ...data, shop: data.shopId ? { id: data.shopId, name: 'Mine' } : null };
            rows.push(row);
            return pick(row, select);
          },
        },
      }),
  };
  return { rows, prisma };
}

async function credentialsRoute(store) {
  return load('app/api/credentials/route.js', {
    mocks: {
      '@/lib/prisma': { prisma: store.prisma },
      '@/lib/api': api,
      '@/lib/ratelimit': { rateLimit: async () => ({ ok: true }), tooMany: () => Response.json({ error: true }, { status: 429 }) },
      // shop_mine: owned; shop_viewer: a member whose role cannot handle deliveries; anything else: not on the team.
      '@/lib/shop-roles': {
        ROLE_DENIED: 'Your role in this store does not allow this',
        shopForCapability: async (id) => {
          if (id === 'shop_mine') return { shop: { id: 'shop_mine' }, role: 'owner' };
          if (id === 'shop_viewer') return { shop: { id: 'shop_viewer' }, role: 'viewer', denied: true };
          return { shop: null, role: null };
        },
      },
    },
  });
}

const post = (route, body) => route.POST(jsonRequest(`${ORIGIN}/api/credentials`, { body, headers: { origin: ORIGIN } }));

test('a new key is shown once, stored only as a hash, and never returned by the list again', async () => {
  const store = credentialStore();
  const route = await credentialsRoute(store);
  const res = await post(route, {});
  assert.equal(res.status, 201);
  const { credential } = await res.json();
  assert.match(credential.value, /^[0-9a-f]{64}$/);
  assert.equal(credential.prefix, credential.value.slice(0, 8));
  assert.equal(credential.shopId, null);

  assert.equal(store.rows.length, 1);
  assert.equal('value' in store.rows[0], false);
  assert.equal(store.rows[0].keyHash, sha(credential.value));

  const list = await (await route.GET()).json();
  assert.equal(list.credentials.length, 1);
  const text = JSON.stringify(list);
  assert.equal(text.includes(credential.value), false);
  assert.equal(text.includes(sha(credential.value)), false);
  assert.deepEqual(Object.keys(list.credentials[0]).sort(), ['createdAt', 'id', 'label', 'lastUsedAt', 'prefix', 'shopId', 'shopName']);
});

test('a key can be bound to one shop the user manages, and never to a shop they do not', async () => {
  const store = credentialStore();
  const route = await credentialsRoute(store);
  const bound = await post(route, { shop_id: 'shop_mine' });
  assert.equal(bound.status, 201);
  const body = await bound.json();
  assert.equal(body.credential.shopId, 'shop_mine');
  assert.equal(body.credential.shopName, 'Mine');
  assert.equal(store.rows[0].shopId, 'shop_mine');

  assert.equal((await post(route, { shop_id: 'shop_theirs' })).status, 404);
  assert.equal((await post(route, { shop_id: 'shop_viewer' })).status, 403, 'a member without deliveries gets no plugin key for that store');
  assert.equal((await post(route, { shop_id: { not: 'x' } })).status, 400);
  assert.equal(store.rows.length, 1);
});

const users = [];
let prisma;
let auth;
let fx;

before(async () => {
  if (dbSkip) return;
  prisma = await testPrisma();
  const owner = await makeUser(prisma);
  const other = await makeUser(prisma);
  users.push(owner.id, other.id);
  const shopA = await makeShop(prisma, owner.id);
  const shopB = await makeShop(prisma, owner.id);
  const foreign = await makeShop(prisma, other.id);
  fx = {
    shopA, shopB, foreign,
    wide: await makeKey(prisma, owner.id),
    bound: await makeKey(prisma, owner.id, { shopId: shopA.id }),
    legacy: await makeLegacyKey(prisma, owner.id),
  };
  auth = (await load('lib/plugin-auth.js', { mocks: { '@/lib/prisma': { prisma: bridge(prisma) } } })).authPluginShop;
});

after(async () => {
  if (dbSkip) return;
  await dropUsers(prisma, users);
  await closePrisma();
});

const status = async (key, shopId) => {
  const result = await auth(pluginRequest(key, shopId), shopId);
  return result.error ? result.error.status : 200;
};

test('a hashed key authenticates and the database keeps no plaintext for it', { skip: dbSkip }, async () => {
  assert.equal(await status(fx.wide.value, fx.shopA.id), 200);
  const [row] = await prisma.$queryRaw`SELECT to_jsonb(c) AS doc, "keyHash", "keyPrefix" FROM "quicksystems"."credentials" c WHERE "id" = ${fx.wide.id}`;
  assert.equal(row.doc.value ?? null, null);
  assert.equal(row.keyHash, sha(fx.wide.value));
  assert.equal(row.keyPrefix, fx.wide.value.slice(0, 8));
});

test('a key created before hashing, user wide and without a shop, still authenticates', { skip: dbSkip }, async () => {
  const [row] = await prisma.$queryRaw`SELECT "keyHash", "keyPrefix" FROM "quicksystems"."credentials" WHERE "id" = ${fx.legacy.id}`;
  assert.equal(row.keyHash, sha(fx.legacy.value));
  assert.equal(row.keyPrefix, fx.legacy.value.slice(0, 8));
  assert.equal(await status(fx.legacy.value, fx.shopA.id), 200);
  assert.equal(await status(fx.legacy.value, fx.shopB.id), 200);
});

test('a wrong key is rejected, including the stored hash and a case changed key', { skip: dbSkip }, async () => {
  assert.equal(await status(hostCrypto.randomBytes(32).toString('hex'), fx.shopA.id), 401);
  assert.equal(await status(sha(fx.wide.value), fx.shopA.id), 401);
  assert.equal(await status(fx.wide.value.toUpperCase(), fx.shopA.id), 401);
  assert.equal(await status(fx.wide.value.slice(0, 63), fx.shopA.id), 401);
});

test('a key bound to a shop works only for that shop, a user wide key for every shop the user manages', { skip: dbSkip }, async () => {
  assert.equal(await status(fx.bound.value, fx.shopA.id), 200);
  assert.equal(await status(fx.bound.value, fx.shopB.id), 404);
  assert.equal(await status(fx.bound.value, fx.foreign.id), 404);
  assert.equal(await status(fx.wide.value, fx.shopB.id), 200);
  assert.equal(await status(fx.wide.value, fx.foreign.id), 404);
});
