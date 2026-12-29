import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { bridge, closePrisma, dbSkip, dropUsers, makeOrder, makeShop, makeUser, testPrisma, uid } from './helpers/db.mjs';
import { jsonRequest, load, nextServer } from './helpers/load.mjs';

const plain = (value) => JSON.parse(JSON.stringify(value));
const status = await load('lib/plugin-status.js');

// plugin-auth with a prisma that only knows what each test hands it.
const pluginAuth = (prisma) => load('lib/plugin-auth.js', { mocks: { '@/lib/prisma': { prisma } } });
const events = (prisma) => load('lib/order-events.js', { mocks: { '@/lib/prisma': { prisma } } });

test('heartbeat facts are optional, validated and bounded, and a bad one is dropped on its own', async () => {
  const { heartbeatStats } = await pluginAuth({});
  const stats = (query) => plain(heartbeatStats(new URLSearchParams(query)));
  assert.deepEqual(stats(''), { players: null, maxPlayers: null, platform: null, version: null }, 'the current plugin sends none of them');
  assert.deepEqual(stats('players=12&max_players=100&platform=Paper%201.21.4&version=1.9.3'), { players: 12, maxPlayers: 100, platform: 'Paper 1.21.4', version: '1.9.3' });
  assert.deepEqual(stats('players=-1&max_players=abc&platform=%3Cscript%3E&version=1.0%20beta'), { players: null, maxPlayers: null, platform: null, version: null });
  assert.deepEqual(stats('players=1000001&max_players=9999999'), { players: null, maxPlayers: null, platform: null, version: null }, 'absurd counts are ignored');
  assert.equal(stats(`platform=${'a'.repeat(41)}`).platform, null);
  assert.equal(stats(`version=${'1'.repeat(33)}`).version, null);
  assert.deepEqual(stats('players=50&max_players=20'), { players: null, maxPlayers: 20, platform: null, version: null }, 'more players than slots is not believed');
  assert.equal(stats('players=5').players, 5, 'players alone is fine');
  assert.equal(heartbeatStats(null).players, null);
});

test('a heartbeat is written at most once a minute per server and never throws', async () => {
  const calls = [];
  const db = { $executeRaw: async (strings, ...values) => { calls.push(values); return 1; } };
  const { recordHeartbeat } = await pluginAuth(db);
  const memo = new Map();
  const auth = { shop: { id: 'shop_1' }, credentialId: 'cred_1' };
  const t0 = new Date(Date.UTC(2026, 11, 1, 12));
  const at = (seconds) => new Date(t0.getTime() + seconds * 1000);

  assert.equal(await recordHeartbeat(auth, '10.0.0.5', { players: 3 }, { db, now: at(0), memo }), true);
  for (const second of [1, 20, 59]) assert.equal(await recordHeartbeat(auth, '10.0.0.5', {}, { db, now: at(second), memo }), false);
  assert.equal(calls.length, 1, 'polls inside the minute do not reach the database');
  assert.equal(await recordHeartbeat(auth, '10.0.0.6', {}, { db, now: at(5), memo }), true, 'each server has its own minute');
  assert.equal(await recordHeartbeat(auth, '10.0.0.5', {}, { db, now: at(61), memo }), true);
  assert.equal(calls.length, 3);
  assert.equal(await recordHeartbeat(auth, 'x'.repeat(101), {}, { db, now: at(200), memo }), false, 'an absurd address is not stored');
  for (const bad of ['<img src=x onerror=alert(1)>', 'a"b', "a'b", 'a`b', 'a\nb']) {
    assert.equal(await recordHeartbeat(auth, bad, {}, { db, now: at(200), memo }), false, `${JSON.stringify(bad)} is not a server`);
  }
  for (const good of ['[2001:db8::1]:25565', 'play.example.com:25565', 'Lobby 1 (EU)', 'serwer-główny']) {
    assert.equal(await recordHeartbeat(auth, good, {}, { db, now: at(200), memo }), true, `${good} still counts`);
  }
  assert.equal(await recordHeartbeat({}, '', {}, { db, now: at(300), memo }), false);

  const broken = { $executeRaw: async () => { throw new Error('db down'); } };
  assert.equal(await recordHeartbeat(auth, '', {}, { db: broken, now: at(0), memo: new Map() }), false, 'a failing write is swallowed');
  const sync = { $executeRaw: () => { throw new Error('boom'); } };
  assert.equal(await recordHeartbeat(auth, '', {}, { db: sync, now: at(0), memo: new Map() }), false);
});

test('"sent" is noted once per order every ten minutes and a failure is swallowed', async () => {
  const queries = [];
  const created = [];
  const db = {
    $queryRaw: async (strings, ...values) => {
      queries.push(values);
      return values[1].map((id) => ({ id, deliveryAttempts: 2 }));
    },
    orderEvent: { createMany: async ({ data }) => { created.push(...data); return { count: data.length }; } },
  };
  const { markSent, SENT_EVERY_MS } = await events(db);
  const now = new Date(Date.UTC(2026, 11, 1, 12));
  const rows = [
    { id: 'o_new', lastAttemptAt: null },
    { id: 'o_recent', lastAttemptAt: new Date(now.getTime() - 60 * 1000) },
    { id: 'o_old', lastAttemptAt: new Date(now.getTime() - SENT_EVERY_MS - 1) },
  ];
  assert.equal(await markSent('shop_1', rows, '10.0.0.5', { db, now }), 2);
  assert.deepEqual(plain(queries[0][1]), ['o_new', 'o_old'], 'an order noted a minute ago is not noted again');
  assert.deepEqual(plain(created.map((row) => [row.orderId, row.type, row.server])), [['o_new', 'sent', '10.0.0.5'], ['o_old', 'sent', '10.0.0.5']]);

  assert.equal(await markSent('shop_1', [rows[1]], null, { db, now }), 0);
  assert.equal(queries.length, 1, 'nothing due means no query at all');

  const broken = { $queryRaw: async () => { throw new Error('db down'); } };
  assert.equal(await markSent('shop_1', rows, null, { db: broken, now }), 0);
});

// An undelivered poll with a prisma whose heartbeat and history writes all fail: the plugin still gets its orders.
test('the undelivered poll answers normally when the heartbeat and history cannot be written', async () => {
  const raw = [];
  const prisma = {
    credential: {
      findUnique: async ({ where }) => ({ id: 'cred_1', userId: 'user_1', shopId: null, keyHash: where.keyHash }),
      update: async () => ({}),
    },
    shop: { findFirst: async () => ({ id: 'shop_1', name: 'Craft' }), update: async () => ({}) },
    order: {
      findMany: async () => [
        { id: 'order_a', productName: 'VIP', nickname: 'Steve', actions: '[]', serverIp: null, claimToken: null, createdAt: new Date(), lastAttemptAt: null },
      ],
    },
    $executeRaw: async (strings, ...values) => { raw.push(values); throw new Error('plugin_servers missing'); },
    $queryRaw: async () => { throw new Error('orders locked'); },
    orderEvent: { createMany: async () => { throw new Error('order_events missing'); } },
  };
  const route = await load('app/api/plugin/orders/undelivered/route.js', { mocks: {
    'next/server': nextServer(),
    '@/lib/prisma': { prisma },
    '@/lib/ratelimit': { rateLimit: async () => ({ ok: true }), tooMany: () => null },
  } });
  const res = await route.GET(jsonRequest('http://localhost/api/plugin/orders/undelivered?shop_id=shop_1&ip=10.0.0.5&players=4&max_players=50&version=2.0.0&platform=bad%00', { method: 'GET', headers: { 'x-api-key': 'k' } }));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(body.orders.map((order) => order.id), ['order_a']);
  assert.equal(raw.length, 1, 'the heartbeat was attempted once');
  const values = plain(raw[0]);
  assert.ok(values.includes('10.0.0.5') && values.includes(4) && values.includes(50) && values.includes('2.0.0'));
  assert.ok(!values.some((value) => typeof value === 'string' && value.startsWith('bad')), 'a malformed platform is dropped');

  // The plugin of today: no ip, no facts. Same answer, and the heartbeat goes to the "" server.
  const old = await route.GET(jsonRequest('http://localhost/api/plugin/orders/undelivered?shop_id=shop_1', { method: 'GET', headers: { 'x-api-key': 'k2' } }));
  assert.equal(old.status, 200);
  assert.deepEqual((await old.json()).orders.map((order) => order.id), ['order_a']);
});

function failDb(rows) {
  const written = [];
  const matches = (row, where) => {
    if (where.id !== undefined && row.id !== where.id) return false;
    if (where.shopId !== undefined && row.shopId !== where.shopId) return false;
    if (where.delivered !== undefined && row.delivered !== where.delivered) return false;
    if (where.refundedAt === null && row.refundedAt) return false;
    if (where.claimToken !== undefined && row.claimToken !== where.claimToken) return false;
    if (where.OR && !where.OR.some((clause) => (clause.deliveryError === null ? row.deliveryError == null : row.deliveryError !== clause.deliveryError.not))) return false;
    return true;
  };
  const prisma = {
    events: written,
    order: {
      findFirst: async ({ where }) => {
        const row = rows.find((item) => item.id === where.id && item.shopId === where.shopId);
        return row ? { ...row } : null;
      },
      updateMany: async ({ where, data }) => {
        const hit = rows.filter((row) => matches(row, where));
        for (const row of hit) Object.assign(row, data);
        return { count: hit.length };
      },
    },
    orderEvent: { create: async ({ data }) => { written.push(data); return data; } },
  };
  return prisma;
}

async function failRoute(prisma) {
  const route = await load('app/api/plugin/orders/fail/route.js', { mocks: {
    '@/lib/prisma': { prisma },
    // A key of shop A only ever authenticates as shop A.
    '@/lib/plugin-auth': {
      authPluginShop: async (request) => ({ shop: { id: request.headers.get('x-api-key') === 'key_b' ? 'shop_b' : 'shop_a' }, credentialId: 'cred' }),
      markPluginSeen: () => {},
    },
    '@/lib/ratelimit': { rateLimit: async () => ({ ok: true }), tooMany: () => null },
  } });
  return async (body, key = 'key_a') => {
    const res = await route.POST(jsonRequest('http://localhost/api/plugin/orders/fail', { body, headers: { 'x-api-key': key } }));
    return { status: res.status, body: await res.json() };
  };
}

const pendingOrder = (extra = {}) => ({
  id: 'order_f', shopId: 'shop_a', serverIp: '10.0.0.5', actions: '[]', delivered: false, refundedAt: null, claimToken: null,
  disputeId: null, disputeClosedAt: null, deliveryError: null, lastAttemptAt: null, ...extra,
});

test('a reported failure keeps the order pending, is recorded once, and repeats are idempotent', async () => {
  const order = pendingOrder();
  const prisma = failDb([order]);
  const fail = await failRoute(prisma);

  const first = await fail({ shop_id: 'shop_a', order_id: 'order_f', error: 'Unknown command: givee\nline two' });
  assert.equal(first.status, 200);
  assert.equal(first.body.recorded, true);
  assert.equal(order.delivered, false, 'the order stays pending so the plugin tries again');
  assert.equal(order.deliveryError, 'Unknown command: givee line two');
  assert.deepEqual(plain(prisma.events.map((event) => [event.type, event.server])), [['failed', '10.0.0.5']]);

  const again = await fail({ shop_id: 'shop_a', order_id: 'order_f', error: 'Unknown command: givee\nline two' });
  assert.equal(again.status, 200);
  assert.equal(again.body.recorded, false);
  assert.equal(prisma.events.length, 1, 'a retried report adds no second event');

  assert.equal((await fail({ shop_id: 'shop_a', order_id: 'order_f', error: 'Player not found' })).body.recorded, true, 'a different error is a new failure');
  assert.equal(prisma.events.length, 2);
  assert.equal((await fail({ shop_id: 'shop_a', order_id: 'order_f', error: 'x'.repeat(2000) })).status, 200);
  assert.equal(order.deliveryError.length, 500, 'the error text is bounded');
  assert.equal((await fail({ shop_id: 'shop_a', order_id: 'order_f' })).body.recorded, true, 'a missing error text still records the failure');
});

test('a key of one shop cannot touch another shop\'s orders through the failure endpoint', async () => {
  const theirs = pendingOrder({ id: 'order_b', shopId: 'shop_b' });
  const prisma = failDb([theirs]);
  const fail = await failRoute(prisma);
  const res = await fail({ shop_id: 'shop_a', order_id: 'order_b', error: 'boom' }, 'key_a');
  assert.equal(res.status, 404);
  assert.equal(theirs.deliveryError, null);
  assert.equal(prisma.events.length, 0);
  assert.equal((await fail({ shop_id: 'shop_b', order_id: 'order_b', error: 'boom' }, 'key_b')).body.recorded, true, 'its own key can');
});

test('a failure report never changes a delivered, refunded or disputed order, nor a part already claimed', async () => {
  const delivered = pendingOrder({ id: 'o_done', delivered: true });
  const refunded = pendingOrder({ id: 'o_ref', refundedAt: new Date() });
  const disputed = pendingOrder({ id: 'o_disp', disputeId: 'dp_1' });
  const split = pendingOrder({
    id: 'o_split',
    serverIp: 'lobby + survival',
    actions: JSON.stringify([{ type: 'command', command: 'a', part: 0, server: 'lobby' }, { type: 'command', command: 'b', part: 1, server: 'survival' }]),
    claimToken: JSON.stringify({ v: 1, parts: { 0: 'tok' } }),
  });
  const prisma = failDb([delivered, refunded, disputed, split]);
  const fail = await failRoute(prisma);
  assert.equal((await fail({ shop_id: 'shop_a', order_id: 'o_done', error: 'x' })).body.already_delivered, true);
  assert.equal((await fail({ shop_id: 'shop_a', order_id: 'o_ref', error: 'x' })).body.refunded, true);
  assert.equal((await fail({ shop_id: 'shop_a', order_id: 'o_disp', error: 'x' })).body.disputed, true);
  assert.equal((await fail({ shop_id: 'shop_a', order_id: 'o_split~0', error: 'x' })).body.already_delivered, true);
  assert.equal((await fail({ shop_id: 'shop_a', order_id: 'o_split~5', error: 'x' })).status, 404);
  assert.equal((await fail({ shop_id: 'shop_a', order_id: 'o_split', part: 'one', error: 'x' })).status, 400);
  assert.equal(prisma.events.length, 0);
  assert.deepEqual([delivered, refunded, disputed].map((row) => row.deliveryError), [null, null, null]);
  assert.equal(delivered.delivered, true);

  const part = await fail({ shop_id: 'shop_a', order_id: 'o_split~1', error: 'No such world' });
  assert.equal(part.body.recorded, true);
  assert.equal(split.delivered, false);
  assert.deepEqual(plain(prisma.events.map((event) => [event.server, event.detail])), [['survival', 'part 1: No such world']]);
});

const TOKEN = 'tok-1234567890abcdef';
const OTHER = 'tok-fedcba0987654321';

test('the claimer\'s failure report turns a delivered order back into a failed one that waits for the seller', async () => {
  const at = new Date();
  const order = pendingOrder({ id: 'o_claimed', delivered: true, deliveredAt: at, claimToken: TOKEN });
  const prisma = failDb([order]);
  const fail = await failRoute(prisma);

  assert.equal((await fail({ shop_id: 'shop_a', order_id: 'o_claimed', error: 'x' })).body.already_delivered, true, 'no token: as before');
  assert.equal((await fail({ shop_id: 'shop_a', order_id: 'o_claimed', claim_token: OTHER, error: 'x' })).body.already_delivered, true, 'another claim cannot undo it');
  assert.equal((await fail({ shop_id: 'shop_a', order_id: 'o_claimed', claim_token: 'short', error: 'x' })).status, 400);
  assert.equal(order.delivered, true);
  assert.equal(prisma.events.length, 0);

  const res = await fail({ shop_id: 'shop_a', order_id: 'o_claimed', claim_token: TOKEN, error: "Command 1/1 failed with \"Invalid integer '2.00'\": give Steve diamond 2.00" });
  assert.equal(res.status, 200);
  assert.equal(res.body.recorded, true);
  assert.equal(res.body.stopped, true);
  assert.equal(order.delivered, false);
  assert.equal(order.deliveredAt, null);
  assert.match(order.deliveryError, /Invalid integer '2\.00'/);
  assert.ok(order.lastAttemptAt?.getTime() > 0);
  assert.equal(order.claimToken, JSON.stringify({ v: 1, failedOrder: TOKEN }));
  assert.deepEqual(plain(prisma.events.map((event) => [event.type, event.server])), [['failed', '10.0.0.5']]);

  const delivery = await load('lib/order-delivery.js');
  const orders = await load('lib/plugin-orders.js');
  assert.ok(order.claimToken.startsWith(delivery.FAILED_ORDER_PREFIX), 'the queue query leaves it out by prefix');
  assert.equal(delivery.failedDelivery(order), true);
  assert.deepEqual(plain(orders.pluginItems(order)), [], 'never handed to a plugin again on its own');
  assert.equal(delivery.clearFailures(order.claimToken), null, 'Retry delivery clears it');
  assert.equal(delivery.clearFailures(TOKEN), TOKEN);
  assert.equal(delivery.clearFailures(null), null);
});

test('a refunded or disputed claimed order is not changed by a failure report', async () => {
  const refunded = pendingOrder({ id: 'o_r', delivered: true, claimToken: TOKEN, refundedAt: new Date() });
  const disputed = pendingOrder({ id: 'o_d', delivered: true, claimToken: TOKEN, disputeId: 'dp_1' });
  const prisma = failDb([refunded, disputed]);
  const fail = await failRoute(prisma);
  assert.equal((await fail({ shop_id: 'shop_a', order_id: 'o_r', claim_token: TOKEN, error: 'x' })).body.refunded, true);
  assert.equal((await fail({ shop_id: 'shop_a', order_id: 'o_d', claim_token: TOKEN, error: 'x' })).body.disputed, true);
  assert.equal(refunded.delivered, true);
  assert.equal(disputed.delivered, true);
  assert.equal(prisma.events.length, 0);
});

test('the claimer of a part can fail that part only, and the part is not handed out again', async () => {
  const split = pendingOrder({
    id: 'o_parts',
    delivered: true,
    deliveredAt: new Date(),
    serverIp: 'lobby + survival',
    actions: JSON.stringify([{ type: 'command', command: 'a', part: 0, server: 'lobby' }, { type: 'command', command: 'b', part: 1, server: 'survival' }]),
    claimToken: JSON.stringify({ v: 1, parts: { 0: TOKEN, 1: OTHER } }),
  });
  const prisma = failDb([split]);
  const fail = await failRoute(prisma);
  assert.equal((await fail({ shop_id: 'shop_a', order_id: 'o_parts~1', claim_token: TOKEN, error: 'x' })).body.already_delivered, true, 'the token of another part does not count');
  assert.equal((await fail({ shop_id: 'shop_a', order_id: 'o_parts~1', error: 'x' })).body.already_delivered, true);

  const res = await fail({ shop_id: 'shop_a', order_id: 'o_parts~1', claim_token: OTHER, error: 'No player was found' });
  assert.equal(res.body.stopped, true);
  assert.equal(split.delivered, false);
  assert.equal(split.deliveredAt, null);
  assert.equal(split.deliveryError, 'No player was found');
  const delivery = await load('lib/order-delivery.js');
  const state = delivery.deliveryState(split.claimToken);
  assert.deepEqual(plain(state.parts), { 0: TOKEN });
  assert.deepEqual(plain(state.failedParts), { 1: OTHER });
  assert.deepEqual(plain(delivery.openParts(split)), [], 'neither the delivered nor the failed part is open');
  assert.deepEqual(plain(prisma.events.map((event) => [event.server, event.detail])), [['survival', 'part 1: No player was found']]);
  assert.deepEqual(plain(delivery.deliveryState(delivery.clearFailures(split.claimToken))), { parts: { 0: TOKEN }, manual: null });
});

test('server health turns quiet after five minutes and offline after a day', () => {
  const now = Date.UTC(2026, 11, 1, 12);
  assert.equal(status.serverHealth(null, now), 'never');
  assert.equal(status.serverHealth(new Date(now - 60 * 1000), now), 'online');
  assert.equal(status.serverHealth(new Date(now - 5 * 60 * 1000), now), 'online');
  assert.equal(status.serverHealth(new Date(now - 5 * 60 * 1000 - 1), now), 'stale');
  assert.equal(status.serverHealth(new Date(now - 24 * 60 * 60 * 1000 - 1), now), 'offline');
  assert.equal(status.serverKey(' Play.Example.NET '), 'play.example.net');
});

// Against a scratch database: the SQL conditions themselves.
let prisma;
const users = [];
before(async () => {
  if (!dbSkip) prisma = await testPrisma();
});
after(async () => {
  if (dbSkip) return;
  await dropUsers(prisma, users);
  await closePrisma();
});

test('the heartbeat upsert writes once a minute across instances, keeps the facts it has, and caps servers per shop', { skip: dbSkip }, async () => {
  const owner = await makeUser(prisma);
  users.push(owner.id);
  const shop = await makeShop(prisma, owner.id);
  const db = bridge(prisma);
  const { recordHeartbeat, MAX_SERVERS_PER_SHOP } = await pluginAuth(db);
  const auth = { shop: { id: shop.id }, credentialId: 'cred_x' };
  const t0 = new Date(Date.now() - 10 * 60 * 1000);
  const at = (seconds) => new Date(t0.getTime() + seconds * 1000);
  // A fresh memo per call stands for another server instance, so only the SQL condition throttles.
  const beat = (server, stats, seconds) => recordHeartbeat(auth, server, stats, { db, now: at(seconds), memo: new Map() });

  assert.equal(await beat('10.0.0.5', { players: 3, maxPlayers: 20, platform: 'Paper', version: '2.0.0' }, 0), true);
  assert.equal(await beat('10.0.0.5', { players: 9 }, 30), false, 'another instance inside the minute does not write');
  let row = await prisma.pluginServer.findUnique({ where: { shopId_server: { shopId: shop.id, server: '10.0.0.5' } } });
  assert.equal(row.players, 3);
  assert.equal(row.lastSeenAt.getTime(), t0.getTime(), 'timestamps are stored as given');

  assert.equal(await beat('10.0.0.5', { players: 9 }, 61), true);
  row = await prisma.pluginServer.findUnique({ where: { shopId_server: { shopId: shop.id, server: '10.0.0.5' } } });
  assert.equal(row.players, 9);
  assert.equal(row.maxPlayers, null, 'players are what the last heartbeat said');
  assert.equal(row.platform, 'Paper', 'platform and version stay when a heartbeat leaves them out');
  assert.equal(row.pluginVersion, '2.0.0');
  assert.equal(row.firstSeenAt.getTime(), t0.getTime());

  await prisma.pluginServer.createMany({
    data: Array.from({ length: MAX_SERVERS_PER_SHOP - 1 }, (_, i) => ({ shopId: shop.id, server: `spam-${i}`, lastSeenAt: t0 })),
  });
  assert.equal(await beat('one-too-many', {}, 0), false, 'a new server past the cap is not stored');
  assert.equal(await beat('10.0.0.5', {}, 200), true, 'a known one still updates');
  assert.equal(await prisma.pluginServer.count({ where: { shopId: shop.id } }), MAX_SERVERS_PER_SHOP);
});

test('markSent bumps attempts once per window and writes the history row', { skip: dbSkip }, async () => {
  const owner = await makeUser(prisma);
  users.push(owner.id);
  const shop = await makeShop(prisma, owner.id);
  const order = await makeOrder(prisma, shop.id, { id: uid('order') });
  const delivered = await makeOrder(prisma, shop.id, { id: uid('order'), delivered: true });
  const db = bridge(prisma);
  const { markSent, SENT_EVERY_MS } = await events(db);
  const now = new Date();
  assert.equal(await markSent(shop.id, [order, delivered], '10.0.0.5', { db, now }), 1, 'a delivered order is never noted');
  const stale = { ...order, lastAttemptAt: null };
  assert.equal(await markSent(shop.id, [stale], '10.0.0.5', { db, now: new Date(now.getTime() + 1000) }), 0, 'the SQL repeats the window, so a racing poll adds nothing');
  assert.equal(await markSent(shop.id, [stale], '10.0.0.6', { db, now: new Date(now.getTime() + SENT_EVERY_MS + 1000) }), 1);
  const row = await prisma.order.findUnique({ where: { id: order.id } });
  assert.equal(row.deliveryAttempts, 2);
  const history = await prisma.orderEvent.findMany({ where: { orderId: order.id }, orderBy: { createdAt: 'asc' } });
  assert.deepEqual(history.map((event) => [event.type, event.server, event.detail]), [['sent', '10.0.0.5', '1'], ['sent', '10.0.0.6', '2']]);
  assert.equal(await markSent('shop_other', [stale], null, { db, now: new Date(now.getTime() + 3 * SENT_EVERY_MS) }), 0, 'another shop id matches nothing');
});
