import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { jsonRequest, load, nextServer } from './helpers/load.mjs';

const plain = (value) => JSON.parse(JSON.stringify(value));
const delivery = await load('lib/order-delivery.js');
const pages = await load('lib/plugin-orders.js');

// A cart split across servers after a mode moved mid-payment; two modes share part 1.
const SPLIT_ACTIONS = JSON.stringify([
  { type: 'command', command: 'lp user {player} parent add lobbyvip', part: 0, server: 'lobby', mode: 'mode_lobby' },
  { type: 'command', command: 'tag {player}', part: 1, server: 'survival', mode: 'mode_survival' },
  { type: 'command', command: 'kit {player}', part: 1, server: 'survival', mode: 'mode_kits' },
  { type: 'command', command: 'cape {player}', part: 2, server: '', mode: null },
]);

function splitOrder(extra = {}) {
  return {
    id: 'order_split', shopId: 'shop_1', productName: 'Lobby VIP + 2 more', nickname: 'Steve', serverIp: 'lobby + survival',
    actions: SPLIT_ACTIONS, delivered: false, deliveredAt: null, claimToken: null, refundedAt: null, disputeId: null, disputeClosedAt: null,
    createdAt: new Date(Date.UTC(2026, 11, 1)), ...extra,
  };
}

test('a split order reads back as its parts, and an order across servers from before splitting is unroutable', () => {
  const parts = delivery.splitParts(splitOrder());
  assert.deepEqual(plain(parts.map((part) => [part.index, part.server, part.actions.map((action) => action.command)])), [
    [0, 'lobby', ['lp user {player} parent add lobbyvip']],
    [1, 'survival', ['tag {player}', 'kit {player}']],
    [2, '', ['cape {player}']],
  ]);
  assert.deepEqual(plain(parts[0].actions[0]), { type: 'command', command: 'lp user {player} parent add lobbyvip' }, 'the plugin gets plain actions');

  const legacy = { serverIp: 'lobby + survival', actions: JSON.stringify([{ type: 'command', command: 'say hi' }]) };
  assert.equal(delivery.splitParts(legacy), null);
  assert.equal(delivery.unroutable(legacy), true);
  assert.equal(delivery.unroutable({ serverIp: 'lobby', actions: legacy.actions }), false);
  assert.equal(delivery.splitParts({ serverIp: 'lobby', actions: legacy.actions }), null);

  assert.deepEqual(plain(delivery.parsePartId('order_split~1')), { orderId: 'order_split', index: 1 });
  for (const bad of ['order_split', 'order_split~', 'order_split~x', 'order_split~100', 42, null]) assert.equal(delivery.parsePartId(bad), null, String(bad));
  assert.equal(delivery.partId('order_split', 2), 'order_split~2');
});

test('the delivery state lives beside plain plugin tokens without ever matching one', () => {
  assert.deepEqual(plain(delivery.deliveryState(null)), { parts: {}, manual: null });
  assert.deepEqual(plain(delivery.deliveryState(randomUUID())), { parts: {}, manual: null });
  assert.deepEqual(plain(delivery.deliveryState('{not json')), { parts: {}, manual: null });
  const stored = delivery.serialiseState({ parts: { 1: 'tok' }, manual: { by: 'user_1', at: '2026-12-12T00:00:00.000Z' } });
  assert.ok(stored.startsWith('{'));
  assert.ok(!/^[A-Za-z0-9-]{16,64}$/.test(stored), 'a plugin token can never equal the state');
  assert.deepEqual(plain(delivery.deliveryState(stored)), { parts: { 1: 'tok' }, manual: { by: 'user_1', at: '2026-12-12T00:00:00.000Z' } });
});

test('the plugin API lists each server only its own waiting parts, shaped like ordinary orders', () => {
  const order = splitOrder({ claimToken: delivery.serialiseState({ parts: { 0: 'tok' } }) });
  const ids = (ip) => plain(pages.pluginItems(order, ip).map((item) => item.id));
  assert.deepEqual(ids('lobby'), ['order_split~2'], 'part 0 is claimed already');
  assert.deepEqual(ids('survival'), ['order_split~1', 'order_split~2']);
  assert.deepEqual(ids(null), ['order_split~1', 'order_split~2']);
  const [item] = pages.pluginItems(order, 'survival');
  assert.deepEqual(plain(item), {
    id: 'order_split~1', product: 'Lobby VIP + 2 more', nickname: 'Steve', server: 'survival',
    actions: JSON.stringify([{ type: 'command', command: 'tag {player}' }, { type: 'command', command: 'kit {player}' }]),
  });
  assert.equal(pages.pluginItems({ ...order, claimToken: delivery.serialiseState({ manual: { by: 'u', at: 'x' } }) }, null).length, 0);
  assert.equal(pages.pluginItems({ id: 'order_old', serverIp: 'a + b', actions: '[{"type":"command","command":"x"}]' }, null).length, 0, 'unroutable orders wait for the owner');
  assert.equal(pages.pluginItems({ id: 'order_z', productName: 'P', serverIp: 'zeta', actions: null }, 'lobby').length, 0);
  assert.equal(pages.pluginItems({ id: 'order_n', productName: 'P', serverIp: null, actions: null }, 'lobby').length, 1);

  const page = pages.buildPage([order, { id: 'order_n', productName: 'P', serverIp: null, actions: null }], 50, (row) => pages.pluginItems(row, 'survival'));
  assert.deepEqual(plain(page.orders.map((item) => item.id)), ['order_split~1', 'order_split~2', 'order_n']);
  assert.equal(page.last, null);
});

function memoryOrders(rows) {
  const matches = (row, where) => Object.entries(where).every(([key, value]) => {
    if (key === 'AND') return value.every((clause) => matches(row, clause));
    if (key === 'OR') return value.some((clause) => matches(row, clause));
    if (value && typeof value === 'object' && !(value instanceof Date)) {
      if ('not' in value) return row[key] !== value.not;
      if ('in' in value) return value.in.includes(row[key]);
      if ('contains' in value) return typeof row[key] === 'string' && row[key].includes(value.contains);
      throw new Error(`unsupported filter ${key}`);
    }
    return (row[key] ?? null) === (value ?? null);
  });
  const writes = [];
  return {
    writes,
    rows,
    order: {
      findFirst: async ({ where }) => {
        const row = rows.find((item) => matches(item, where));
        return row ? { ...row } : null;
      },
      updateMany: async ({ where, data }) => {
        const hit = rows.filter((item) => matches(item, where));
        for (const row of hit) Object.assign(row, data);
        writes.push({ where, data, count: hit.length });
        return { count: hit.length };
      },
    },
  };
}

async function claimRoute(rows) {
  const prisma = memoryOrders(rows);
  const route = await load('app/api/plugin/orders/complete/route.js', { mocks: {
    'next/server': nextServer(),
    '@/lib/prisma': { prisma },
    '@/lib/plugin-auth': { authPluginShop: async () => ({ shop: { id: 'shop_1' } }), markPluginSeen: () => {} },
    '@/lib/ratelimit': { rateLimit: async () => ({ ok: true }), tooMany: () => null },
  } });
  const claim = async (orderId, token) => {
    const body = { shop_id: 'shop_1', order_id: orderId, ...(token ? { claim_token: token } : {}) };
    const res = await route.POST(jsonRequest('http://localhost/api/plugin/orders/complete', { body, headers: { 'x-api-key': 'k' } }));
    return { status: res.status, body: await res.json() };
  };
  return { claim, prisma };
}

test('every server claims its own part once, and the order is delivered when the last part is', async () => {
  const order = splitOrder();
  const { claim } = await claimRoute([order]);
  const lobby = randomUUID();
  const survival = randomUUID();

  assert.equal((await claim('order_split~0', lobby)).body.claimed, true);
  assert.equal(order.delivered, false);
  assert.equal((await claim('order_split~0', lobby)).body.claimed, true, 'a lost answer is retried with the same token');
  assert.equal((await claim('order_split~0', randomUUID())).body.already_delivered, true);
  assert.equal((await claim('order_split~0')).body.already_delivered, true);
  assert.equal((await claim('order_split~1', survival)).body.claimed, true);
  assert.equal(order.delivered, false);
  assert.equal((await claim('order_split~2')).body.claimed, true, 'an older plugin without tokens can claim a part');
  assert.equal(order.delivered, true);
  assert.equal(Object.prototype.toString.call(order.deliveredAt), '[object Date]');
  assert.deepEqual(plain(delivery.deliveryState(order.claimToken).parts), { 0: lobby, 1: survival, 2: delivery.NO_TOKEN });
  assert.equal((await claim('order_split~1', survival)).body.claimed, true, 'still claimed after the whole order is done');
  assert.equal((await claim('order_split~9', randomUUID())).status, 404);
  assert.equal((await claim('order_split', randomUUID())).status, 409);
  const fresh = await claimRoute([splitOrder()]);
  assert.equal((await fresh.claim('order_split', randomUUID())).body.split, true, 'the order itself is never claimed whole');
  assert.equal(fresh.prisma.rows[0].delivered, false);
});

test('part claims follow refunds and disputes like whole orders', async () => {
  const refunded = splitOrder({ refundedAt: new Date() });
  assert.equal((await (await claimRoute([refunded])).claim('order_split~0', randomUUID())).body.refunded, true);

  const held = splitOrder({ disputeId: 'dp_1' });
  assert.equal((await (await claimRoute([held])).claim('order_split~0', randomUUID())).body.disputed, true);
  assert.equal(held.claimToken, null);

  const token = randomUUID();
  const lost = splitOrder({ claimToken: delivery.serialiseState({ parts: { 0: token } }), disputeId: 'dp_2' });
  const { claim } = await claimRoute([lost]);
  assert.equal((await claim('order_split~0', token)).body.disputed, true, 'the answer was lost while a dispute opened: the part is handed back');
  assert.deepEqual(plain(delivery.deliveryState(lost.claimToken).parts), {});

  const legacy = { ...splitOrder(), actions: JSON.stringify([{ type: 'command', command: 'say hi' }]) };
  const old = await claimRoute([legacy]);
  assert.equal((await old.claim('order_split', randomUUID())).status, 409);
  assert.equal(legacy.delivered, false, 'an order across servers from before splitting is never delivered whole by a plugin');
});

test('a part claim that loses a race re-reads the order instead of overwriting the other claim', async () => {
  const order = splitOrder();
  const { claim, prisma } = await claimRoute([order]);
  const first = randomUUID();
  const realFind = prisma.order.findFirst;
  let raced = false;
  prisma.order.findFirst = async (args) => {
    const row = await realFind(args);
    if (!raced) {
      raced = true;
      order.claimToken = delivery.serialiseState({ parts: { 1: first } });
    }
    return row;
  };
  assert.equal((await claim('order_split~0', randomUUID())).body.claimed, true);
  assert.deepEqual(Object.keys(delivery.deliveryState(order.claimToken).parts).sort(), ['0', '1']);
});

test('moving a mode re-routes its waiting parts and splits a part it shares with another mode', () => {
  const order = splitOrder({ claimToken: delivery.serialiseState({ parts: { 0: 'tok' } }) });
  assert.equal(delivery.rerouteParts(order, 'mode_lobby', 'lobby', 'lobby2'), null, 'a claimed part stays where it ran');
  const next = delivery.rerouteParts(order, 'mode_kits', 'survival', 'kits');
  const actions = JSON.parse(next.actions);
  assert.deepEqual(actions.map((action) => [action.command, action.part, action.server]), [
    ['lp user {player} parent add lobbyvip', 0, 'lobby'],
    ['tag {player}', 1, 'survival'],
    ['kit {player}', 3, 'kits'],
    ['cape {player}', 2, ''],
  ]);
  assert.equal(next.serverIp, 'kits + lobby + survival');
  const whole = delivery.rerouteParts(splitOrder(), 'mode_lobby', 'lobby', '');
  assert.equal(JSON.parse(whole.actions)[0].server, '');
  assert.equal(JSON.parse(whole.actions)[0].part, 0, 'a part of one mode keeps its number');
  assert.equal(whole.serverIp, 'survival');
  assert.ok(delivery.splitParts({ ...splitOrder(), ...whole }), 'still split, so claimed parts never run twice');
});

async function rerouter(state) {
  const { rerouteWaitingOrders } = await load('lib/mode-reroute.js');
  const tx = memoryOrders(state.orders);
  tx.category = { count: async () => state.sharedWith };
  tx.product = { findMany: async () => state.products.map((id) => ({ id })) };
  tx.order.findMany = async ({ where }) => {
    const all = await Promise.all(state.orders.map((row) => tx.order.findFirst({ where: { ...where, id: row.id } })));
    return all.filter(Boolean);
  };
  return { reroute: (args) => rerouteWaitingOrders(tx, args), tx };
}

test('a new mode address takes the mode\'s waiting orders along and leaves the rest alone', async () => {
  const waiting = { id: 'o1', shopId: 'shop_1', serverIp: '10.0.0.5', delivered: false, refundedAt: null, items: [{ productId: 'p_sky' }], actions: null, claimToken: null };
  const delivered = { ...waiting, id: 'o2', delivered: true };
  const refunded = { ...waiting, id: 'o3', refundedAt: new Date() };
  const elsewhere = { ...waiting, id: 'o4', serverIp: '10.0.0.9' };
  const split = { ...splitOrder({ id: 'o5' }), items: null };
  const { reroute } = await rerouter({ orders: [waiting, delivered, refunded, elsewhere, split], sharedWith: 0, products: [] });
  assert.equal(await reroute({ shopId: 'shop_1', categoryId: 'mode_sky', from: '10.0.0.5', to: '10.0.0.6' }), 1);
  assert.deepEqual([waiting, delivered, refunded, elsewhere].map((row) => row.serverIp), ['10.0.0.6', '10.0.0.5', '10.0.0.5', '10.0.0.9']);
  assert.equal(await reroute({ shopId: 'shop_1', categoryId: 'mode_sky', from: null, to: '10.0.0.7' }), 0, 'a mode without an address had no routed orders');
  assert.equal(await reroute({ shopId: 'shop_1', categoryId: 'mode_lobby', from: 'lobby', to: 'lobby2' }), 1);
  assert.equal(split.serverIp, 'lobby2 + survival');
});

test('when another mode keeps the old address, only orders of this mode\'s products move', async () => {
  const mine = { id: 'o1', shopId: 'shop_1', serverIp: 'shared', delivered: false, refundedAt: null, items: [{ productId: 'p_mine' }], productId: null, actions: null };
  const theirs = { ...mine, id: 'o2', items: [{ productId: 'p_theirs' }] };
  const mixed = { ...mine, id: 'o3', items: [{ productId: 'p_mine' }, { productId: 'p_theirs' }] };
  const legacy = { ...mine, id: 'o4', items: null, productId: 'p_mine' };
  const { reroute } = await rerouter({ orders: [mine, theirs, mixed, legacy], sharedWith: 1, products: ['p_mine'] });
  assert.equal(await reroute({ shopId: 'shop_1', categoryId: 'mode_mine', from: 'shared', to: 'new' }), 2);
  assert.deepEqual([mine, theirs, mixed, legacy].map((row) => row.serverIp), ['new', 'shared', 'shared', 'new']);
});

test('the mode API re-routes in one transaction and tells the seller how many orders moved', async () => {
  const calls = [];
  const category = { id: 'cat_1', shopId: 'shop_1', icon: null, internalIp: 'old' };
  const prisma = {
    category: {
      findFirst: async () => ({ ...category }),
      update: async ({ data }) => ({ ...category, ...data, position: 0, _count: { products: 2 } }),
    },
    $transaction: async (fn) => {
      calls.push('transaction');
      return fn(prisma);
    },
  };
  const route = await load('app/api/categories/[id]/route.js', { mocks: {
    'next/server': nextServer(),
    '@/lib/prisma': { prisma },
    '@/lib/api': {
      requireUser: async () => ({ user: { id: 'user_1' } }),
      ok: (data, init) => Response.json({ error: false, ...data }, init),
      fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
    },
    '@/lib/shop-access': { shopScopedWhere: () => ({}) },
    '@/lib/uploads': { releaseShopUpload: async () => {} },
    '@/lib/mode-reroute': { rerouteWaitingOrders: async (tx, args) => { calls.push(['reroute', args]); return 3; } },
    '@/lib/shop-roles': { ROLE_DENIED: 'denied', shopForCapability: async (shopId) => ({ shop: { id: shopId }, role: 'owner' }) },
    '@/lib/entitlements': { planDenied: (denial) => Response.json({ error: true, ...denial }, { status: 403 }) },
    '@/lib/server-limit': { serverLock: async () => {}, serverDenial: async () => null },
  } });
  const patch = (body) => route.PATCH(jsonRequest('http://localhost/api/categories/cat_1', { method: 'PATCH', body }), { params: Promise.resolve({ id: 'cat_1' }) });
  const moved = await (await patch({ internalIp: ' new ' })).json();
  assert.equal(moved.rerouted, 3);
  assert.deepEqual(plain(calls), ['transaction', ['reroute', { shopId: 'shop_1', categoryId: 'cat_1', from: 'old', to: 'new' }]]);
  calls.length = 0;
  assert.equal((await (await patch({ name: 'Sky', internalIp: 'old' })).json()).rerouted, 0);
  assert.deepEqual(calls, [], 'an unchanged address touches no orders');
});

async function deliverRoute(order, userId = 'user_owner') {
  const prisma = memoryOrders([order]);
  const route = await load('app/api/orders/[id]/deliver/route.js', { mocks: {
    '@/lib/prisma': { prisma: { order: { findFirst: async () => ({ ...order, shop: { ownerId: 'user_owner' } }), updateMany: prisma.order.updateMany } } },
    '@/lib/api': {
      requireUser: async () => ({ user: { id: userId } }),
      ok: (data, init) => Response.json({ error: false, ...data }, init),
      fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
    },
    '@/lib/shop-access': { shopScopedWhere: () => ({}) },
  } });
  return async () => {
    const res = await route.POST(jsonRequest('http://localhost/api/orders/order_x/deliver', { body: {} }), { params: Promise.resolve({ id: order.id }) });
    return { status: res.status, body: await res.json() };
  };
}

test('only the owner marks an order delivered, once, and the plugin never runs it afterwards', async () => {
  const base = { id: 'order_x', shopId: 'shop_1', productName: 'Rank', nickname: 'Steve', serverIp: null, actions: '[{"type":"command","command":"x"}]', delivered: false, deliveredAt: null, claimToken: null, refundedAt: null, disputeId: null, disputeClosedAt: null };

  const member = { ...base };
  assert.equal((await (await deliverRoute(member, 'user_member'))()).status, 403);
  assert.equal(member.delivered, false);
  for (const [extra, status] of [[{ refundedAt: new Date() }, 409], [{ delivered: true }, 409], [{ disputeId: 'dp_1' }, 409]]) {
    const row = { ...base, ...extra };
    assert.equal((await (await deliverRoute(row))()).status, status, JSON.stringify(Object.keys(extra)));
  }

  const order = { ...base };
  const res = await (await deliverRoute(order))();
  assert.equal(res.status, 200);
  assert.equal(order.delivered, true);
  const state = delivery.deliveryState(order.claimToken);
  assert.equal(state.manual.by, 'user_owner');
  assert.ok(Date.parse(state.manual.at));

  const { claim } = await claimRoute([order]);
  assert.equal((await claim('order_x', randomUUID())).body.already_delivered, true, 'a queued claim is answered delivered, so nothing runs');
  assert.equal((await claim('order_x')).body.already_delivered, true);

  const split = splitOrder({ claimToken: delivery.serialiseState({ parts: { 0: 'tok' } }) });
  assert.equal((await (await deliverRoute(split))()).status, 200);
  assert.equal(delivery.deliveryState(split.claimToken).parts[0], 'tok', 'the parts already claimed are kept for the record');
  assert.equal((await (await claimRoute([split])).claim('order_split~1', randomUUID())).body.already_delivered, true);
});

test('the order page offers the owner a confirmed Mark as delivered and shows parts and manual delivery', async () => {
  const page = await readFile(new URL('../src/app/app/shop/[id]/orders/[orderId]/page.js', import.meta.url), 'utf8');
  assert.match(page, /fetch\(`\/api\/orders\/\$\{orderId\}\/deliver`, \{ method: "POST" \}\)/);
  assert.match(page, /showPopup\(\s*t\("Mark this order as delivered\?"\)/);
  assert.match(page, /order\.owned && !delivered && !order\.refunded_at && !order\.held/);
  assert.match(page, /DELIVERIES/);
  assert.match(page, /Delivered by hand/);
  const api = await readFile(new URL('../src/app/api/orders/[id]/route.js', import.meta.url), 'utf8');
  assert.match(api, /owned: order\.shop\.ownerId === user\.id/);
});
