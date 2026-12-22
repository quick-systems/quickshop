import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { bridge, closePrisma, dbSkip, dropUsers, makeKey, makeOrder, makeShop, makeUser, testPrisma, uid } from './helpers/db.mjs';
import { jsonRequest, load, nextServer } from './helpers/load.mjs';

// The read-only Network REST API (/api/v1) and its keys, against the scratch database: key kinds never cross
// between the API and the plugin, the owner's plan is read on every request, and paging stays in bounds.

let db;
let keys;
let routes;
let fx;
const users = [];
const session = { current: null };
const limiter = { ok: true, keys: [] };

const fail = (message, status = 400) => Response.json({ error: true, message }, { status });

async function apiKey(userId, { shopId = null } = {}) {
  const { key, keyHash, keyPrefix } = keys.newApiKey();
  await db.credential.create({ data: { id: uid('cred'), userId, shopId, keyHash, keyPrefix } });
  return key;
}

before(async () => {
  if (dbSkip) return;
  db = await testPrisma();
  const prisma = bridge(db);
  const mocks = {
    'next/server': nextServer(),
    '@/lib/prisma': { prisma },
    '@/lib/ratelimit': {
      rateLimit: async (key) => {
        limiter.keys.push(key);
        return limiter.ok ? { ok: true } : { ok: false, retryAfter: 30 };
      },
      tooMany: (retryAfter) => new Response(null, { status: 429, headers: { 'Retry-After': String(retryAfter) } }),
    },
    '@/lib/same-origin': { sameOrigin: () => true },
    '@/lib/api': {
      requireUser: async () => {
        const row = session.current ? await db.user.findUnique({ where: { id: session.current } }) : null;
        return row ? { user: row } : { error: fail('Not signed in', 401) };
      },
      requireOwnedShop: (id, uid, select) => prisma.shop.findFirst({ where: { id, ownerId: uid }, select: select ?? { id: true } }),
      requireShop: (id, uid, select) => prisma.shop.findFirst({ where: { id, OR: [{ ownerId: uid }, { members: { some: { userId: uid } } }] }, select: select ?? { id: true } }),
      ok: (data, init) => Response.json({ error: false, ...data }, init),
      fail,
    },
  };
  const at = (path) => load(path, { mocks });
  keys = await at('lib/api-keys.js');
  routes = {
    shops: await at('app/api/v1/shops/route.js'),
    orders: await at('app/api/v1/shops/[id]/orders/route.js'),
    products: await at('app/api/v1/shops/[id]/products/route.js'),
    sales: await at('app/api/v1/shops/[id]/sales/route.js'),
    plugin: await at('app/api/plugin/test/route.js'),
    apiKeys: await at('app/api/api-keys/route.js'),
    apiKey: await at('app/api/api-keys/[id]/route.js'),
    credentials: await at('app/api/credentials/route.js'),
  };

  const owner = await makeUser(db, { accountType: 'NETWORK' });
  const pro = await makeUser(db, { accountType: 'PRO' });
  const other = await makeUser(db, { accountType: 'NETWORK' });
  users.push(owner.id, pro.id, other.id);
  const shop = await makeShop(db, owner.id);
  const second = await makeShop(db, owner.id);
  const theirs = await makeShop(db, other.id);
  // The owner is on another seller's team: a key must still read only stores its owner owns.
  await db.shopMember.create({ data: { shopId: theirs.id, userId: owner.id } });
  const base = Date.UTC(2026, 10, 1);
  for (let i = 0; i < 5; i++) {
    await makeOrder(db, shop.id, { createdAt: new Date(base + i * 86400000), customerEmail: `buyer${i}@example.test` });
  }
  fx = { owner, pro, other, shop, second, theirs, base };
});

after(async () => {
  if (dbSkip) return;
  await dropUsers(db, users);
  await closePrisma();
});

const v1 = async (route, path, key, params = {}) => {
  const headers = key ? { authorization: `Bearer ${key}` } : {};
  const res = await route.GET(jsonRequest(`http://localhost${path}`, { method: 'GET', headers }), { params: Promise.resolve(params) });
  return { status: res.status, body: res.status === 429 ? null : await res.json() };
};

test('API keys look different from plugin keys and are hashed with their own domain', { skip: dbSkip }, async () => {
  const plugin = await load('lib/plugin-keys.js');
  const { key, keyHash, keyPrefix } = keys.newApiKey();
  assert.match(key, /^qsa_[0-9a-f]{64}$/);
  assert.equal(keyPrefix, key.slice(0, 12));
  assert.notEqual(keyHash, plugin.hashPluginKey(key), 'the plugin lookup hash never finds an API key row');
  assert.equal(keyHash, keys.hashApiKey(key));
  assert.equal(keys.isApiKeyRow({ keyPrefix }), true);
  assert.equal(keys.isApiKeyRow({ keyPrefix: plugin.newPluginKey().keyPrefix }), false);
});

test('a plugin key never opens /api/v1 and an API key never opens the plugin API', { skip: dbSkip }, async () => {
  const pluginKey = await makeKey(db, fx.owner.id);
  const apiKeyValue = await apiKey(fx.owner.id);
  assert.equal((await v1(routes.shops, '/api/v1/shops', pluginKey.value)).status, 401);
  assert.equal((await v1(routes.shops, '/api/v1/shops', `qsa_${pluginKey.value}`)).status, 401, 'prefixing a plugin key does not help');
  assert.equal((await v1(routes.shops, '/api/v1/shops', null)).status, 401);
  assert.equal((await v1(routes.shops, '/api/v1/shops', apiKeyValue)).status, 200);

  const plugin = (key) => routes.plugin.GET(jsonRequest(`http://localhost/api/plugin/test?shop_id=${fx.shop.id}`, { method: 'GET', headers: { 'x-api-key': key } }));
  assert.equal((await plugin(apiKeyValue)).status, 401);
  assert.equal((await plugin(pluginKey.value)).status, 200);
});

test('the key reads only stores its owner owns, within its scope, and never buyer emails', { skip: dbSkip }, async () => {
  const all = await apiKey(fx.owner.id);
  const listed = await v1(routes.shops, '/api/v1/shops', all);
  assert.deepEqual(listed.body.data.map((s) => s.id).sort(), [fx.shop.id, fx.second.id].sort());
  assert.equal((await v1(routes.orders, `/api/v1/shops/${fx.theirs.id}/orders`, all, { id: fx.theirs.id })).status, 404, 'team membership gives no API access');

  const scoped = await apiKey(fx.owner.id, { shopId: fx.second.id });
  assert.deepEqual((await v1(routes.shops, '/api/v1/shops', scoped)).body.data.map((s) => s.id), [fx.second.id]);
  assert.equal((await v1(routes.orders, `/api/v1/shops/${fx.shop.id}/orders`, scoped, { id: fx.shop.id })).status, 404);

  const orders = await v1(routes.orders, `/api/v1/shops/${fx.shop.id}/orders`, all, { id: fx.shop.id });
  assert.equal(orders.status, 200);
  assert.equal(orders.body.data.length, 5);
  assert.ok(!JSON.stringify(orders.body).includes('@example.test'), 'no buyer emails in the API');
  assert.equal((await v1(routes.products, `/api/v1/shops/${fx.shop.id}/products`, all, { id: fx.shop.id })).status, 200);
});

test('the owner plan is checked on every request and each key has its own rate limit', { skip: dbSkip }, async () => {
  const user = await makeUser(db, { accountType: 'NETWORK' });
  users.push(user.id);
  const key = await apiKey(user.id);
  assert.equal((await v1(routes.shops, '/api/v1/shops', key)).status, 200);
  await db.user.update({ where: { id: user.id }, data: { accountType: 'PRO' } });
  const denied = await v1(routes.shops, '/api/v1/shops', key);
  assert.equal(denied.status, 403);
  assert.equal(denied.body.code, 'plan_feature');
  assert.equal(denied.body.feature, 'apiAccess');
  await db.user.update({ where: { id: user.id }, data: { grantedPlan: 'NETWORK', grantedPlanUntil: null } });
  assert.equal((await v1(routes.shops, '/api/v1/shops', key)).status, 200, 'a Network grant counts');

  limiter.keys.length = 0;
  limiter.ok = false;
  const limited = await v1(routes.shops, '/api/v1/shops', key);
  limiter.ok = true;
  assert.equal(limited.status, 429);
  const row = await db.credential.findUnique({ where: { keyHash: keys.hashApiKey(key) } });
  assert.deepEqual(limiter.keys, [`api-v1:${row.id}`]);
});

test('orders page newest first with a cursor, a since filter and a clamped limit', { skip: dbSkip }, async () => {
  const key = await apiKey(fx.owner.id);
  const path = (query) => `/api/v1/shops/${fx.shop.id}/orders${query}`;
  const get = (query) => v1(routes.orders, path(query), key, { id: fx.shop.id });

  const first = await get('?limit=2');
  assert.equal(first.body.data.length, 2);
  assert.ok(first.body.next_cursor);
  assert.ok(first.body.data[0].created_at > first.body.data[1].created_at);
  const second = await get(`?limit=2&cursor=${encodeURIComponent(first.body.next_cursor)}`);
  const third = await get(`?limit=2&cursor=${encodeURIComponent(second.body.next_cursor)}`);
  assert.equal(third.body.data.length, 1);
  assert.equal(third.body.next_cursor, null);
  const seen = [...first.body.data, ...second.body.data, ...third.body.data].map((o) => o.id);
  assert.equal(new Set(seen).size, 5, 'pages neither repeat nor skip');

  assert.equal((await get('?limit=0')).body.data.length, 1, 'a limit below 1 is clamped to 1');
  assert.equal((await get('?limit=100000')).body.data.length, 5, 'a huge limit is clamped, not refused');
  assert.equal((await get('?cursor=nonsense')).status, 400);

  const since = new Date(fx.base + 3 * 86400000);
  assert.equal((await get(`?since=${since.toISOString()}`)).body.data.length, 2);
  assert.equal((await get(`?since=${Math.floor(since.getTime() / 1000)}`)).body.data.length, 2);
  const combined = await get(`?since=${since.toISOString()}&limit=1`);
  assert.equal(combined.body.data.length, 1);
  assert.equal((await get(`?since=${since.toISOString()}&limit=1&cursor=${encodeURIComponent(combined.body.next_cursor)}`)).body.data.length, 1);
  assert.equal((await get('?since=yesterday')).status, 400);
});

test('sales take days from 1 to the plan history and products page by id', { skip: dbSkip }, async () => {
  const key = await apiKey(fx.owner.id);
  const sales = (days) => v1(routes.sales, `/api/v1/shops/${fx.shop.id}/sales${days == null ? '' : `?days=${days}`}`, key, { id: fx.shop.id });
  const week = await sales(7);
  assert.equal(week.status, 200);
  assert.equal(week.body.data.series.length, 7);
  assert.equal(week.body.data.series.at(-1).day, new Date().toISOString().slice(0, 10));
  assert.equal((await sales(null)).body.data.days, 30);
  assert.equal((await sales(365)).status, 200);
  for (const bad of [0, 366, -1, 'abc', 1.5]) assert.equal((await sales(bad)).status, 400, `days=${bad}`);

  for (let i = 0; i < 3; i++) await db.product.create({ data: { shopId: fx.second.id, name: `P${i}`, price: 1 + i } });
  const page = await v1(routes.products, `/api/v1/shops/${fx.second.id}/products?limit=2`, key, { id: fx.second.id });
  assert.equal(page.body.data.length, 2);
  const rest = await v1(routes.products, `/api/v1/shops/${fx.second.id}/products?limit=2&cursor=${page.body.next_cursor}`, key, { id: fx.second.id });
  assert.equal(rest.body.data.length, 1);
  assert.equal(rest.body.next_cursor, null);
  assert.equal((await v1(routes.products, `/api/v1/shops/${fx.second.id}/products?cursor=bad%20id`, key, { id: fx.second.id })).status, 400);
});

test('API keys are created only on Network, for owned stores, shown once, kept out of the plugin key list, and revocable', { skip: dbSkip }, async () => {
  const create = async (as, body = {}) => {
    session.current = as.id;
    const res = await routes.apiKeys.POST(jsonRequest('http://localhost/api/api-keys', { body }));
    return { status: res.status, body: await res.json() };
  };
  const pro = await create(fx.pro);
  assert.equal(pro.status, 403);
  assert.equal(pro.body.feature, 'apiAccess');
  assert.equal((await create(fx.owner, { shop_id: fx.theirs.id })).status, 404, 'a store you are only on the team of cannot be scoped');

  await db.credential.deleteMany({ where: { userId: fx.owner.id, keyPrefix: { startsWith: 'qsa_' } } });
  const pluginKey = await makeKey(db, fx.owner.id);
  const made = await create(fx.owner, { shop_id: fx.shop.id });
  assert.equal(made.status, 201);
  assert.match(made.body.key.value, /^qsa_/);
  const stored = await db.credential.findUnique({ where: { id: made.body.key.id } });
  assert.equal(stored.keyHash, keys.hashApiKey(made.body.key.value));
  assert.ok(!JSON.stringify(stored).includes(made.body.key.value.slice(12)), 'only the hash is stored');

  session.current = fx.owner.id;
  const listed = await (await routes.apiKeys.GET()).json();
  assert.ok(listed.keys.some((k) => k.id === made.body.key.id));
  assert.ok(listed.keys.every((k) => k.value === undefined));
  const plugins = await (await routes.credentials.GET()).json();
  assert.ok(plugins.credentials.every((c) => !c.prefix.startsWith('qsa_')), 'API keys stay out of the plugin key list');

  session.current = fx.other.id;
  const foreign = await routes.apiKey.DELETE(jsonRequest(`http://localhost/api/api-keys/${made.body.key.id}`, { method: 'DELETE' }), { params: Promise.resolve({ id: made.body.key.id }) });
  assert.equal(foreign.status, 404);
  session.current = fx.owner.id;
  const revoked = await routes.apiKey.DELETE(jsonRequest(`http://localhost/api/api-keys/${made.body.key.id}`, { method: 'DELETE' }), { params: Promise.resolve({ id: made.body.key.id }) });
  assert.equal(revoked.status, 200);
  assert.equal((await v1(routes.shops, '/api/v1/shops', made.body.key.value)).status, 401);

  for (let i = 0; i < 5; i++) assert.equal((await create(fx.owner)).status, 201);
  assert.equal((await create(fx.owner)).status, 409, 'at most 5 API keys');
  assert.ok(await db.credential.findUnique({ where: { id: pluginKey.id } }), 'plugin keys do not count against API keys');
});
