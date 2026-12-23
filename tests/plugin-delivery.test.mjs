import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { bridge, closePrisma, dbSkip, dropUsers, makeKey, makeOrder, makeShop, makeUser, testPrisma, uid } from './helpers/db.mjs';
import { jsonRequest, load, nextServer } from './helpers/load.mjs';

const users = [];
let prisma;
let routes;
let fx;
let created = 0;

function fakeStripe() {
  const sessions = [];
  return {
    sessions,
    checkout: {
      sessions: {
        create: async (params, options) => {
          const session = { id: uid('cs'), url: 'https://checkout.stripe.test/s', params, options };
          sessions.push(session);
          return session;
        },
        retrieve: async (id) => ({ id, status: 'open' }),
      },
    },
  };
}

async function loadRoutes(stripe) {
  const mocks = { 'next/server': nextServer(), '@/lib/prisma': { prisma: bridge(prisma) } };
  const stripeMock = { getStripe: () => stripe, isStripeConfigured: () => true, getBaseUrl: () => 'http://localhost', PLATFORM_FEE_PERCENT: 5 };
  return {
    complete: await load('app/api/plugin/orders/complete/route.js', { mocks }),
    undelivered: await load('app/api/plugin/orders/undelivered/route.js', { mocks }),
    checkout: await load('app/api/storefront/[id]/checkout/route.js', { mocks: { ...mocks, '@/lib/stripe': stripeMock } }),
    redeem: await load('app/api/storefront/[id]/redeem/route.js', { mocks }),
  };
}

before(async () => {
  if (dbSkip) return;
  prisma = await testPrisma();
  const owner = await makeUser(prisma, { stripeAccountId: uid('acct') });
  users.push(owner.id);
  const shop = await makeShop(prisma, owner.id, { onboardingCompleted: true });
  const survival = await prisma.category.create({ data: { id: uid('cat'), shopId: shop.id, name: 'Survival', internalIp: '10.0.0.5:25565' } });
  const lobby = await prisma.category.create({ data: { id: uid('cat'), shopId: shop.id, name: 'Lobby', internalIp: '10.0.0.6:25565' } });
  const product = (data) => prisma.product.create({ data: { id: uid('prod'), shopId: shop.id, name: 'Item', price: 5, ...data } });
  fx = {
    owner, shop, survival, lobby,
    key: await makeKey(prisma, owner.id),
    survivalVip: await product({ name: 'Survival VIP', price: 20, action: 'lp user {player} parent add vip', categoryId: survival.id }),
    survivalTag: await product({ name: 'Survival Tag', price: 2, action: null, categoryId: survival.id }),
    lobbyVip: await product({ name: 'Lobby VIP', price: 2, action: 'lp user {player} parent add lobbyvip', categoryId: lobby.id }),
    cape: await product({ name: 'Cape', price: 3, action: 'cape {player}' }),
    freeSurvival: await product({ name: 'Free kit', price: 0, action: 'kit {player}', categoryId: survival.id }),
    freeLobby: await product({ name: 'Free hat', price: 0, action: 'hat {player}', categoryId: lobby.id }),
  };
  fx.stripe = fakeStripe();
  routes = await loadRoutes(fx.stripe);
});

after(async () => {
  if (dbSkip) return;
  await dropUsers(prisma, users);
  await closePrisma();
});

const complete = (orderId, shopId = fx.shop.id) =>
  routes.complete.POST(jsonRequest('http://localhost/api/plugin/orders/complete', { body: { shop_id: shopId, order_id: orderId }, headers: { 'x-api-key': fx.key.value } }));

async function page(shopId, { cursor, ip } = {}) {
  const query = new URLSearchParams({ shop_id: shopId });
  if (cursor) query.set('cursor', cursor);
  if (ip) query.set('ip', ip);
  const res = await routes.undelivered.GET(jsonRequest(`http://localhost/api/plugin/orders/undelivered?${query}`, { method: 'GET', headers: { 'x-api-key': fx.key.value } }));
  return { status: res.status, body: await res.json() };
}

async function drain(shopId, options = {}) {
  const ids = [];
  const cursors = [];
  let cursor;
  for (let i = 0; i < 20; i++) {
    const { status, body } = await page(shopId, { ...options, cursor });
    assert.equal(status, 200);
    ids.push(...body.orders.map((o) => o.id));
    cursors.push(body.next_cursor);
    if (!body.next_cursor) break;
    cursor = body.next_cursor;
  }
  return { ids, cursors };
}

function buy(items, { nickname = 'Steve_1', route = routes.checkout } = {}) {
  created++;
  const request = jsonRequest(`http://localhost/api/storefront/${fx.shop.id}/checkout`, {
    body: { nickname, items: items.map((p) => ({ product_id: p.id, quantity: 1 })) },
    headers: { 'x-real-ip': `198.51.100.${created % 250}` },
  });
  return route.POST(request, { params: Promise.resolve({ id: fx.shop.id }) });
}

const orderCount = () => prisma.order.count({ where: { shopId: fx.shop.id } });

test('concurrent complete calls give exactly one claimed:true and every other caller 409 already_delivered', { skip: dbSkip }, async () => {
  const order = await makeOrder(prisma, fx.shop.id);
  const results = await Promise.all(Array.from({ length: 8 }, () => complete(order.id)));
  const bodies = await Promise.all(results.map((r) => r.json()));
  const claimed = results.filter((r, i) => r.status === 200 && bodies[i].claimed === true && bodies[i].error === false);
  assert.equal(claimed.length, 1);
  for (const [i, res] of results.entries()) {
    if (res.status === 200) continue;
    assert.equal(res.status, 409);
    assert.deepEqual(bodies[i], { error: true, already_delivered: true, message: 'Order already delivered' });
  }
  const row = await prisma.order.findUnique({ where: { id: order.id } });
  assert.equal(row.delivered, true);
  assert.ok(row.deliveredAt);
});

test('a second complete call for a delivered order is 409 already_delivered and never claimed', { skip: dbSkip }, async () => {
  const order = await makeOrder(prisma, fx.shop.id);
  const first = await complete(order.id);
  assert.equal(first.status, 200);
  assert.deepEqual(await first.json(), { error: false, claimed: true, message: 'order completed' });
  const second = await complete(order.id);
  assert.equal(second.status, 409);
  const body = await second.json();
  assert.equal(body.error, true);
  assert.equal(body.already_delivered, true);
  assert.equal(body.claimed, undefined);
  assert.equal(body.message, 'Order already delivered');
});

test('a refunded order is 409 refunded, never claimed and never already_delivered', { skip: dbSkip }, async () => {
  const order = await makeOrder(prisma, fx.shop.id, { refundedAt: new Date() });
  const res = await complete(order.id);
  assert.equal(res.status, 409);
  const body = await res.json();
  assert.equal(body.message, 'Order was refunded');
  assert.equal(body.claimed, undefined);
  assert.equal(body.already_delivered, undefined);
  assert.equal((await prisma.order.findUnique({ where: { id: order.id } })).delivered, false);
});

test('a refund racing the claim leaves the order undelivered and the claim refused', { skip: dbSkip }, async () => {
  const order = await makeOrder(prisma, fx.shop.id);
  const [res] = await Promise.all([complete(order.id), prisma.order.update({ where: { id: order.id }, data: { refundedAt: new Date() } })]);
  const row = await prisma.order.findUnique({ where: { id: order.id } });
  if (res.status === 200) {
    assert.equal((await res.json()).claimed, true);
    assert.equal(row.delivered, true);
  } else {
    assert.equal(res.status, 409);
    assert.equal((await res.json()).message, 'Order was refunded');
    assert.equal(row.delivered, false);
  }
});

test('the undelivered queue pages by keyset cursor in createdAt, id order without gaps or repeats', { skip: dbSkip }, async () => {
  const shop = await makeShop(prisma, fx.owner.id);
  const base = Date.UTC(2026, 0, 1);
  const rows = [];
  for (let i = 0; i < 123; i++) {
    rows.push({ id: `order_p${String(i).padStart(4, '0')}${uid('x').slice(-6)}`, shopId: shop.id, productName: 'Rank', price: 5, currency: 'USD', nickname: 'Steve', createdAt: new Date(base + Math.floor(i / 7) * 1000) });
  }
  await prisma.order.createMany({ data: rows });
  const expected = [...rows].sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1)).map((r) => r.id);

  const legacy = await page(shop.id);
  assert.equal(legacy.status, 200);
  assert.equal(legacy.body.error, false);
  assert.deepEqual(legacy.body.orders.map((o) => o.id), expected.slice(0, 50));
  assert.deepEqual(Object.keys(legacy.body.orders[0]).sort(), ['actions', 'id', 'nickname', 'product', 'server']);

  const { ids, cursors } = await drain(shop.id);
  assert.deepEqual(ids, expected);
  assert.equal(cursors.length, 3);
  assert.equal(cursors.at(-1), null);

  await complete(expected[0], shop.id);
  const after = await drain(shop.id);
  assert.deepEqual(after.ids, expected.slice(1));
});

test('held orders for offline buyers no longer hide newer orders from the next pages', { skip: dbSkip }, async () => {
  const shop = await makeShop(prisma, fx.owner.id);
  const base = Date.UTC(2026, 1, 1);
  const held = Array.from({ length: 60 }, (_, i) => ({ id: uid('order'), shopId: shop.id, productName: 'Rank', price: 5, currency: 'USD', nickname: `NeverJoins${i}`, createdAt: new Date(base + i) }));
  await prisma.order.createMany({ data: held });
  const victim = await makeOrder(prisma, shop.id, { nickname: 'VictimPlayer', createdAt: new Date(base + 1000) });
  const first = await page(shop.id);
  assert.ok(!first.body.orders.some((o) => o.id === victim.id));
  const { ids } = await drain(shop.id);
  assert.ok(ids.includes(victim.id));
  assert.equal(ids.length, 61);
});

test('a cursor keeps the server ip filter and a malformed cursor is refused', { skip: dbSkip }, async () => {
  const shop = await makeShop(prisma, fx.owner.id);
  const base = Date.UTC(2026, 2, 1);
  const data = Array.from({ length: 70 }, (_, i) => ({ id: uid('order'), shopId: shop.id, productName: 'Rank', price: 5, currency: 'USD', nickname: 'Steve', createdAt: new Date(base + i), serverIp: i % 3 === 0 ? '10.0.0.5:25565' : i % 3 === 1 ? '10.0.0.6:25565' : null }));
  await prisma.order.createMany({ data });
  const { ids } = await drain(shop.id, { ip: '10.0.0.5:25565' });
  assert.deepEqual(ids, data.filter((o) => o.serverIp !== '10.0.0.6:25565').map((o) => o.id));
  for (const cursor of ['not-a-cursor', Buffer.from('x.order_1').toString('base64url'), Buffer.from('1.order 1').toString('base64url')]) {
    assert.equal((await page(shop.id, { cursor })).status, 400, cursor);
  }
});

test('a held order spanning two servers is offered to no plugin, with or without an ip', { skip: dbSkip }, async () => {
  const shop = await makeShop(prisma, fx.owner.id);
  const heldOrder = await makeOrder(prisma, shop.id, { serverIp: '10.0.0.5:25565 + 10.0.0.6:25565' });
  const open = await makeOrder(prisma, shop.id);
  const routed = await makeOrder(prisma, shop.id, { serverIp: '10.0.0.5:25565' });
  const all = (await page(shop.id)).body.orders.map((o) => o.id);
  assert.deepEqual(all.sort(), [open.id, routed.id].sort());
  for (const ip of ['10.0.0.5:25565', '10.0.0.6:25565', '10.0.0.5:25565 + 10.0.0.6:25565']) {
    assert.ok(!(await page(shop.id, { ip })).body.orders.some((o) => o.id === heldOrder.id), ip);
  }
});

test('checkout takes a paid cart whose products route to different servers', { skip: dbSkip }, async () => {
  const sessions = fx.stripe.sessions.length;
  const res = await buy([fx.survivalVip, fx.lobbyVip]);
  assert.equal(res.status, 200);
  assert.equal(fx.stripe.sessions.length, sessions + 1);
});

test('a free cart that spans two servers is split into one part per server', { skip: dbSkip }, async () => {
  const res = await buy([fx.freeSurvival, fx.freeLobby], { nickname: 'Split_1' });
  assert.equal(res.status, 200);
  const order = await prisma.order.findFirst({ where: { shopId: fx.shop.id, nickname: 'Split_1' } });
  assert.equal(order.serverIp, '10.0.0.5:25565 + 10.0.0.6:25565');
  const actions = JSON.parse(order.actions);
  assert.deepEqual(actions.map((action) => [action.server, action.command]).sort(), [['10.0.0.5:25565', 'kit {player}'], ['10.0.0.6:25565', 'hat {player}']]);
  const survival = (await page(fx.shop.id, { ip: '10.0.0.5:25565' })).body.orders.filter((o) => o.id.startsWith(`${order.id}~`));
  const lobby = (await page(fx.shop.id, { ip: '10.0.0.6:25565' })).body.orders.filter((o) => o.id.startsWith(`${order.id}~`));
  assert.equal(survival.length, 1);
  assert.equal(lobby.length, 1);
  assert.notEqual(survival[0].id, lobby[0].id, 'each server gets its own part');
});

test('a cart on one server, with unrouted products, still checks out and routes to that server', { skip: dbSkip }, async () => {
  const sessions = fx.stripe.sessions.length;
  const paid = await buy([fx.survivalVip, fx.survivalTag, fx.cape]);
  assert.equal(paid.status, 200);
  assert.equal(fx.stripe.sessions.length, sessions + 1);

  const res = await buy([fx.freeSurvival], { nickname: 'Alex_2' });
  assert.equal(res.status, 200);
  const order = await prisma.order.findFirst({ where: { shopId: fx.shop.id, nickname: 'Alex_2' } });
  assert.equal(order.serverIp, '10.0.0.5:25565');
  assert.equal(JSON.parse(order.actions).length, 1);
});

test('a voucher order routes to its product server', { skip: dbSkip }, async () => {
  const voucher = await prisma.voucher.create({ data: { id: uid('vouch'), shopId: fx.shop.id, productId: fx.lobbyVip.id, code: uid('V').toUpperCase() } });
  const request = jsonRequest(`http://localhost/api/storefront/${fx.shop.id}/redeem`, { body: { code: voucher.code, nickname: 'Redeemer_1' }, headers: { 'x-real-ip': '192.0.2.10' } });
  const res = await routes.redeem.POST(request, { params: Promise.resolve({ id: fx.shop.id }) });
  assert.equal(res.status, 200);
  const order = await prisma.order.findFirst({ where: { shopId: fx.shop.id, nickname: 'Redeemer_1' } });
  assert.equal(order.serverIp, '10.0.0.6:25565');
});
