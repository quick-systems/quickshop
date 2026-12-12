import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';

import { bridge, closePrisma, dbSkip, dropUsers, makeKey, makeOrder, makeShop, makeUser, testPrisma, uid } from './helpers/db.mjs';
import { jsonRequest, load, nextServer } from './helpers/load.mjs';

const pages = await load('lib/plugin-orders.js');

const users = [];
let prisma;
let routes;
let fx;

before(async () => {
  if (dbSkip) return;
  prisma = await testPrisma();
  const owner = await makeUser(prisma);
  users.push(owner.id);
  fx = { owner, shop: await makeShop(prisma, owner.id), key: await makeKey(prisma, owner.id) };
  const mocks = { 'next/server': nextServer(), '@/lib/prisma': { prisma: bridge(prisma) } };
  routes = {
    complete: await load('app/api/plugin/orders/complete/route.js', { mocks }),
    undelivered: await load('app/api/plugin/orders/undelivered/route.js', { mocks }),
  };
});

after(async () => {
  if (dbSkip) return;
  await dropUsers(prisma, users);
  await closePrisma();
});

async function complete(orderId, claimToken, shopId = fx.shop.id) {
  const body = { shop_id: shopId, order_id: orderId };
  if (claimToken !== undefined) body.claim_token = claimToken;
  const res = await routes.complete.POST(jsonRequest('http://localhost/api/plugin/orders/complete', { body, headers: { 'x-api-key': fx.key.value } }));
  return { status: res.status, body: await res.json() };
}

async function page(shopId, { cursor, limit } = {}) {
  const query = new URLSearchParams({ shop_id: shopId });
  if (cursor) query.set('cursor', cursor);
  if (limit !== undefined) query.set('limit', String(limit));
  const res = await routes.undelivered.GET(jsonRequest(`http://localhost/api/plugin/orders/undelivered?${query}`, { method: 'GET', headers: { 'x-api-key': fx.key.value } }));
  const text = await res.text();
  return { status: res.status, bytes: Buffer.byteLength(text), body: JSON.parse(text) };
}

function actionsOf(bytes) {
  const command = `give {player} diamond ${'x'.repeat(200)}`;
  const actions = [];
  let size = 2;
  while (size < bytes) {
    actions.push({ type: 'command', command });
    size += command.length + 30;
  }
  return JSON.stringify(actions);
}

test('a page limit is clamped to 1..50 and anything unreadable falls back to 50', () => {
  assert.equal(pages.pageLimit(null), 50);
  assert.equal(pages.pageLimit(''), 50);
  assert.equal(pages.pageLimit('abc'), 50);
  assert.equal(pages.pageLimit('0'), 1);
  assert.equal(pages.pageLimit('-5'), 1);
  assert.equal(pages.pageLimit('7.9'), 7);
  assert.equal(pages.pageLimit('500'), 50);
});

test('a page stops before the byte budget, keeps a cursor after the last order it holds, and lists a too large order without its actions', () => {
  const row = (id, bytes) => ({ id, productName: 'Rank', nickname: 'Steve', serverIp: null, actions: actionsOf(bytes), createdAt: new Date(0) });
  const rows = [row('order_a', 200 * 1024), row('order_b', 200 * 1024), row('order_c', 200 * 1024)];
  const cut = pages.buildPage(rows, 50);
  assert.deepEqual([...cut.orders.map((o) => o.id)], ['order_a', 'order_b']);
  assert.equal(cut.last.id, 'order_b');
  assert.ok(Buffer.byteLength(JSON.stringify(cut.orders)) < pages.PLUGIN_PAGE_BYTES);

  const huge = pages.buildPage([row('order_huge', 700 * 1024), row('order_small', 100)], 50);
  assert.deepEqual([...huge.orders.map((o) => o.id)], ['order_huge', 'order_small']);
  assert.equal(huge.orders[0].oversized, true);
  assert.equal(huge.orders[0].actions, '');
  assert.deepEqual([...huge.oversized], ['order_huge']);
  assert.equal(huge.last, null);

  const full = pages.buildPage([row('order_1', 10), row('order_2', 10)], 2);
  assert.equal(full.last.id, 'order_2');
});

test('a claim token makes a repeated complete call idempotent and a different token is already_delivered', { skip: dbSkip }, async () => {
  const order = await makeOrder(prisma, fx.shop.id);
  const token = randomUUID();
  const first = await complete(order.id, token);
  assert.equal(first.status, 200);
  assert.deepEqual(first.body, { error: false, claimed: true, message: 'order completed' });
  const row = await prisma.order.findUnique({ where: { id: order.id } });
  assert.equal(row.delivered, true);
  assert.equal(row.claimToken, token);

  const repeat = await complete(order.id, token);
  assert.equal(repeat.status, 200);
  assert.equal(repeat.body.claimed, true);

  const other = await complete(order.id, randomUUID());
  assert.equal(other.status, 409);
  assert.deepEqual(other.body, { error: true, already_delivered: true, message: 'Order already delivered' });

  const tokenless = await complete(order.id);
  assert.equal(tokenless.status, 409);
  assert.equal(tokenless.body.already_delivered, true);
});

test('concurrent claims with one token all succeed, with different tokens exactly one wins', { skip: dbSkip }, async () => {
  const same = await makeOrder(prisma, fx.shop.id);
  const token = randomUUID();
  const repeated = await Promise.all(Array.from({ length: 6 }, () => complete(same.id, token)));
  for (const result of repeated) assert.equal(result.body.claimed, true);

  const raced = await makeOrder(prisma, fx.shop.id);
  const tokens = Array.from({ length: 6 }, () => randomUUID());
  const results = await Promise.all(tokens.map((t) => complete(raced.id, t)));
  const winners = results.filter((r) => r.status === 200 && r.body.claimed === true);
  assert.equal(winners.length, 1);
  assert.equal(results.filter((r) => r.status === 409 && r.body.already_delivered === true).length, 5);
  const row = await prisma.order.findUnique({ where: { id: raced.id } });
  assert.equal(row.claimToken, tokens[results.indexOf(winners[0])]);
  assert.equal((await complete(raced.id, row.claimToken)).body.claimed, true);
});

test('a malformed claim token is refused before anything changes', { skip: dbSkip }, async () => {
  const order = await makeOrder(prisma, fx.shop.id);
  for (const bad of [42, '', 'short', 'has spaces in it here', 'x'.repeat(65), { a: 1 }]) {
    const res = await complete(order.id, bad);
    assert.equal(res.status, 400, JSON.stringify(bad));
  }
  const row = await prisma.order.findUnique({ where: { id: order.id } });
  assert.equal(row.delivered, false);
  assert.equal(row.claimToken, null);
});

test('a token never turns a refunded or disputed order into a claim', { skip: dbSkip }, async () => {
  const refunded = await makeOrder(prisma, fx.shop.id, { refundedAt: new Date() });
  const token = randomUUID();
  const res = await complete(refunded.id, token);
  assert.equal(res.status, 409);
  assert.equal(res.body.message, 'Order was refunded');
  assert.equal((await complete(refunded.id, token)).status, 409);

  const disputed = await makeOrder(prisma, fx.shop.id, { disputeId: uid('dp'), disputedAt: new Date() });
  const held = await complete(disputed.id, token);
  assert.equal(held.status, 409);
  assert.equal(held.body.disputed, true);
});

test('a token retry after a refund or an opened dispute is refused instead of told to deliver', { skip: dbSkip }, async () => {
  const order = await makeOrder(prisma, fx.shop.id);
  const token = randomUUID();
  assert.equal((await complete(order.id, token)).body.claimed, true);
  await prisma.order.update({ where: { id: order.id }, data: { refundedAt: new Date() } });
  const afterRefund = await complete(order.id, token);
  assert.equal(afterRefund.status, 409);
  assert.equal(afterRefund.body.refunded, true);
  assert.equal(afterRefund.body.claimed, undefined);

  const held = await makeOrder(prisma, fx.shop.id);
  assert.equal((await complete(held.id, token)).body.claimed, true);
  await prisma.order.update({ where: { id: held.id }, data: { disputeId: uid('dp'), disputedAt: new Date() } });
  const afterDispute = await complete(held.id, token);
  assert.equal(afterDispute.status, 409);
  assert.equal(afterDispute.body.disputed, true);

  await prisma.order.update({ where: { id: held.id }, data: { disputeClosedAt: new Date(), disputeOutcome: 'won' } });
  assert.equal((await complete(held.id, token)).body.claimed, true);
  assert.equal((await complete(held.id, randomUUID())).body.already_delivered, true);
});

test('the token retry answer checks refunds and disputes without a database', async () => {
  const token = randomUUID();
  const row = { id: 'order_x', shopId: 'shop_1', delivered: true, claimToken: token, refundedAt: null, disputeId: null, disputeClosedAt: null, productName: 'Rank', nickname: 'Steve', serverIp: null, actions: null };
  const prisma = { order: {
    findFirst: async ({ where }) => (where.id === row.id && where.shopId === row.shopId ? { ...row } : null),
    updateMany: async () => ({ count: 0 }),
  } };
  const route = await load('app/api/plugin/orders/complete/route.js', { mocks: {
    'next/server': nextServer(),
    '@/lib/prisma': { prisma },
    '@/lib/plugin-auth': { authPluginShop: async () => ({ shop: { id: 'shop_1' } }), markPluginSeen: () => {} },
    '@/lib/ratelimit': { rateLimit: async () => ({ ok: true }), tooMany: () => null },
  } });
  const call = async () => {
    const res = await route.POST(jsonRequest('http://localhost/api/plugin/orders/complete', { body: { shop_id: 'shop_1', order_id: 'order_x', claim_token: token }, headers: { 'x-api-key': 'k' } }));
    return { status: res.status, body: await res.json() };
  };
  assert.equal((await call()).body.claimed, true);
  row.refundedAt = new Date();
  assert.deepEqual(await call(), { status: 409, body: { error: true, refunded: true, message: 'Order was refunded' } });
  row.refundedAt = null;
  row.disputeId = 'dp_1';
  assert.equal((await call()).body.disputed, true);
});

test('pages stay under the byte budget and a drain still reaches every order in order', { skip: dbSkip }, async () => {
  const shop = await makeShop(prisma, fx.owner.id);
  const base = Date.UTC(2026, 3, 1);
  const data = Array.from({ length: 12 }, (_, i) => ({ id: `order_b${String(i).padStart(2, '0')}${uid('x').slice(-6)}`, shopId: shop.id, productName: 'Rank', price: 5, currency: 'USD', nickname: 'Steve', actions: actionsOf(150 * 1024), createdAt: new Date(base + i) }));
  await prisma.order.createMany({ data });
  const ids = [];
  let cursor;
  for (let i = 0; i < 20; i++) {
    const res = await page(shop.id, { cursor });
    assert.equal(res.status, 200);
    assert.ok(res.bytes <= pages.PLUGIN_PAGE_BYTES, `page of ${res.bytes} bytes`);
    assert.ok(res.body.orders.length >= 1);
    ids.push(...res.body.orders.map((o) => o.id));
    if (!res.body.next_cursor) break;
    cursor = res.body.next_cursor;
  }
  assert.deepEqual(ids, data.map((o) => o.id));
});

test('an order bigger than the budget is listed without actions, never blocks the queue and cannot be claimed', { skip: dbSkip }, async () => {
  const shop = await makeShop(prisma, fx.owner.id);
  const base = Date.UTC(2026, 4, 1);
  const huge = await makeOrder(prisma, shop.id, { actions: actionsOf(900 * 1024), createdAt: new Date(base) });
  const next = await makeOrder(prisma, shop.id, { actions: JSON.stringify([{ type: 'command', command: 'say {player}' }]), createdAt: new Date(base + 1) });
  const res = await page(shop.id);
  assert.equal(res.status, 200);
  assert.ok(res.bytes < 4096);
  assert.deepEqual(res.body.orders.map((o) => o.id), [huge.id, next.id]);
  assert.equal(res.body.orders[0].oversized, true);
  assert.equal(res.body.orders[0].actions, '');
  assert.equal(res.body.orders[1].oversized, undefined);

  const claim = await complete(huge.id, randomUUID(), shop.id);
  assert.equal(claim.status, 409);
  assert.equal(claim.body.oversized, true);
  assert.equal((await prisma.order.findUnique({ where: { id: huge.id } })).delivered, false);
  assert.equal((await complete(next.id, randomUUID(), shop.id)).body.claimed, true);
});

test('the limit parameter is honoured and clamped', { skip: dbSkip }, async () => {
  const shop = await makeShop(prisma, fx.owner.id);
  const base = Date.UTC(2026, 5, 1);
  await prisma.order.createMany({ data: Array.from({ length: 60 }, (_, i) => ({ id: uid('order'), shopId: shop.id, productName: 'Rank', price: 5, currency: 'USD', nickname: 'Steve', createdAt: new Date(base + i) })) });
  const one = await page(shop.id, { limit: 1 });
  assert.equal(one.body.orders.length, 1);
  assert.ok(one.body.next_cursor);
  const second = await page(shop.id, { limit: 1, cursor: one.body.next_cursor });
  assert.equal(second.body.orders.length, 1);
  assert.notEqual(second.body.orders[0].id, one.body.orders[0].id);
  assert.equal((await page(shop.id, { limit: 0 })).body.orders.length, 1);
  assert.equal((await page(shop.id, { limit: 500 })).body.orders.length, 50);
  assert.equal((await page(shop.id, { limit: 'abc' })).body.orders.length, 50);
  assert.equal((await page(shop.id, { limit: 10 })).body.orders.length, 10);
});

test('a token retry during an open dispute hands the claim back, so a won dispute lists the order again', { skip: dbSkip }, async () => {
  const shop = await makeShop(prisma, fx.owner.id);
  const order = await makeOrder(prisma, shop.id);
  const token = randomUUID();
  assert.equal((await complete(order.id, token, shop.id)).body.claimed, true);
  await prisma.order.update({ where: { id: order.id }, data: { disputeId: uid('dp'), disputedAt: new Date() } });

  const retry = await complete(order.id, token, shop.id);
  assert.equal(retry.status, 409);
  assert.equal(retry.body.disputed, true);
  const reverted = await prisma.order.findUnique({ where: { id: order.id } });
  assert.equal(reverted.delivered, false);
  assert.equal(reverted.deliveredAt, null);
  assert.equal(reverted.claimToken, null);
  assert.deepEqual((await page(shop.id)).body.orders, []);
  assert.equal((await complete(order.id, token, shop.id)).body.disputed, true);

  await prisma.order.update({ where: { id: order.id }, data: { disputeClosedAt: new Date(), disputeOutcome: 'won' } });
  assert.deepEqual((await page(shop.id)).body.orders.map((o) => o.id), [order.id]);
  const fresh = randomUUID();
  assert.equal((await complete(order.id, fresh, shop.id)).body.claimed, true);
  const delivered = await prisma.order.findUnique({ where: { id: order.id } });
  assert.equal(delivered.delivered, true);
  assert.equal(delivered.claimToken, fresh);
});

test('a claim handed back during a dispute that is then lost is never listed or claimed', { skip: dbSkip }, async () => {
  const shop = await makeShop(prisma, fx.owner.id);
  const order = await makeOrder(prisma, shop.id);
  const token = randomUUID();
  assert.equal((await complete(order.id, token, shop.id)).body.claimed, true);
  await prisma.order.update({ where: { id: order.id }, data: { disputeId: uid('dp'), disputedAt: new Date() } });
  assert.equal((await complete(order.id, token, shop.id)).body.disputed, true);
  await prisma.order.update({ where: { id: order.id }, data: { disputeClosedAt: new Date(), disputeOutcome: 'lost', refundedAt: new Date() } });
  assert.deepEqual((await page(shop.id)).body.orders, []);
  const late = await complete(order.id, randomUUID(), shop.id);
  assert.equal(late.status, 409);
  assert.equal(late.body.refunded, true);
  assert.equal((await prisma.order.findUnique({ where: { id: order.id } })).delivered, false);
});

test('a dispute token retry hands back only its own held claim and answers from the latest state', async () => {
  const token = randomUUID();
  const row = { id: 'order_y', shopId: 'shop_1', delivered: true, claimToken: token, refundedAt: null, disputeId: 'dp_1', disputeClosedAt: null, productName: 'Rank', nickname: 'Steve', serverIp: null, actions: null };
  const updates = [];
  let onUpdate = () => ({ count: 1 });
  const prisma = { order: {
    findFirst: async ({ where }) => (where.id === row.id && where.shopId === row.shopId ? { ...row } : null),
    updateMany: async (args) => {
      updates.push(args);
      return onUpdate(args);
    },
  } };
  const route = await load('app/api/plugin/orders/complete/route.js', { mocks: {
    'next/server': nextServer(),
    '@/lib/prisma': { prisma },
    '@/lib/plugin-auth': { authPluginShop: async () => ({ shop: { id: 'shop_1' } }), markPluginSeen: () => {} },
    '@/lib/ratelimit': { rateLimit: async () => ({ ok: true }), tooMany: () => null },
  } });
  const call = async (claimToken = token) => {
    const res = await route.POST(jsonRequest('http://localhost/api/plugin/orders/complete', { body: { shop_id: 'shop_1', order_id: 'order_y', claim_token: claimToken }, headers: { 'x-api-key': 'k' } }));
    return { status: res.status, body: await res.json() };
  };

  assert.equal((await call()).body.disputed, true);
  assert.equal(updates.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(updates[0])), {
    where: { id: 'order_y', shopId: 'shop_1', delivered: true, claimToken: token, refundedAt: null, disputeId: { not: null }, disputeClosedAt: null },
    data: { delivered: false, deliveredAt: null, claimToken: null },
  });

  assert.equal((await call(randomUUID())).body.already_delivered, true);
  assert.equal(updates.length, 1);

  onUpdate = () => {
    row.disputeClosedAt = new Date();
    return { count: 0 };
  };
  assert.equal((await call()).body.claimed, true);

  row.disputeClosedAt = null;
  onUpdate = () => {
    row.refundedAt = new Date();
    return { count: 0 };
  };
  assert.equal((await call()).body.refunded, true);
});
