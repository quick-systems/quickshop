import assert from 'node:assert/strict';
import { test } from 'node:test';

import { jsonRequest, load } from './helpers/load.mjs';

const plain = (value) => JSON.parse(JSON.stringify(value));
const view = await load('lib/order-view.js');

const api = (user) => ({
  requireUser: async () => ({ user }),
  requireShop: async () => ({ id: 'shop_1' }),
  ok: (data, init) => Response.json({ error: false, ...data }, init),
  fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
});

// The shop rows shop-roles reads: shop_1 is owned by "owner", with an editor, a support member and a viewer.
const TEAM = { editor: 'editor', support: 'support', viewer: 'viewer', manager: null };
const shopRows = (plan = 'BASIC') => ({
  findFirst: async ({ where, select }) => {
    if (where.id !== 'shop_1') return null;
    const userId = select?.members?.where?.userId;
    const members = userId in TEAM ? [{ role: TEAM[userId] }] : [];
    return { ownerId: 'owner', members };
  },
  findUnique: async ({ where, select }) => {
    if (where.id !== 'shop_1') return null;
    if (select?.owner) return { ownerId: 'owner', owner: { accountType: plan, grantedPlan: null, grantedPlanUntil: null } };
    return { id: 'shop_1', lastPluginAt: null };
  },
});

test('order states: a reported error is failed, waiting for a buyer is not, and the order page status reads the same', () => {
  assert.equal(view.orderState({ delivered: '0', delivery_error: 'boom' }), 'failed');
  assert.equal(view.orderState({ delivered: '1', delivery_error: 'boom' }), 'delivered');
  assert.equal(view.orderState({ delivered: '0', refunded: true, delivery_error: 'boom' }), 'refunded');
  assert.equal(view.orderState({ delivered: '0' }), 'pending');
  const summary = view.summariseOrders([{ delivered: '0', delivery_error: 'x', price: 5 }, { delivered: '0', price: 2 }]);
  assert.equal(summary.counts.failed, 1);
  assert.equal(summary.counts.pending, 1);
  assert.deepEqual(plain(view.filterOrders([{ id: 'a', delivery_error: 'x' }, { id: 'b' }], { state: 'failed' }).map((o) => o.id)), ['a']);

  assert.equal(view.deliveryStatus({ attempts: 0 }), 'pending');
  assert.equal(view.deliveryStatus({ attempts: 7 }), 'sent', 'sent many times without a claim is waiting, not failed');
  assert.equal(view.deliveryStatus({ attempts: 1, error: 'boom' }), 'failed');
  assert.equal(view.deliveryStatus({ delivered: true, error: 'boom' }), 'delivered');
  assert.equal(view.deliveryStatus({ held: true }), 'held');
  assert.equal(view.deliveryStatus({ refunded: true, delivered: true }), 'refunded');
  assert.deepEqual(['pending', 'sent', 'failed', 'delivered', 'refunded', 'held'].filter(view.canRetryDelivery), ['pending', 'sent', 'failed']);
});

test('the delivery timeline runs from paid to refunded, also for orders from before the history', () => {
  const order = { date: 100, delivered: '1', delivered_at: 300, refunded_at: 500, disputed_at: 400, dispute: 'lost', dispute_closed_at: 450, server_ip: 'lobby' };
  const steps = view.deliveryTimeline(order, [
    { type: 'sent', at: 200, server: 'lobby', detail: '1' },
    { type: 'failed', at: 250, server: 'lobby', detail: 'boom' },
    { type: 'delivered', at: 300, server: 'lobby' },
  ]);
  assert.deepEqual(plain(steps.map((step) => step.type)), ['created', 'sent', 'failed', 'delivered', 'disputed', 'dispute_closed', 'refunded']);
  const legacy = view.deliveryTimeline({ date: 100, delivered: '1', delivered_at: 300, server_ip: 'lobby' }, []);
  assert.deepEqual(plain(legacy.map((step) => [step.type, step.server])), [['created', null], ['delivered', 'lobby']]);
  const manual = view.deliveryTimeline({ date: 100, delivered: '1', delivered_at: 300, manual: { at: 290, by_you: true } }, []);
  assert.deepEqual(plain(manual.map((step) => step.type)), ['created', 'manual']);
});

function requeueDb(order) {
  const events = [];
  const writes = [];
  const prisma = {
    events,
    writes,
    shop: shopRows(),
    order: {
      findUnique: async ({ where }) => (where.id === order.id ? { ...order } : null),
      // Applies only when every condition the route sends still holds, like the database would.
      updateMany: async ({ where, data }) => {
        writes.push(where);
        const held = order.disputeId && !order.disputeClosedAt;
        const fits = where.id === order.id && where.shopId === order.shopId && where.delivered === false && order.delivered === false
          && where.refundedAt === null && !order.refundedAt && Array.isArray(where.AND) && !held;
        if (fits) Object.assign(order, data);
        return { count: fits ? 1 : 0 };
      },
    },
    orderEvent: { create: async ({ data }) => { events.push(data); return data; } },
  };
  return prisma;
}

async function requeue(order, userId = 'owner') {
  const prisma = requeueDb(order);
  const route = await load('app/api/orders/[id]/requeue/route.js', { mocks: { '@/lib/prisma': { prisma }, '@/lib/api': api({ id: userId }) } });
  const res = await route.POST(jsonRequest(`http://localhost/api/orders/${order.id}/requeue`, { body: {} }), { params: Promise.resolve({ id: order.id }) });
  return { status: res.status, body: await res.json(), prisma };
}

const order = (extra = {}) => ({
  id: 'order_r', shopId: 'shop_1', delivered: false, refundedAt: null, disputeId: null, disputeClosedAt: null,
  deliveryError: 'Unknown command', lastAttemptAt: new Date(), deliveryAttempts: 3, ...extra,
});

test('retry delivery clears the error and notes it, and never turns a delivered order back into a pending one', async () => {
  const failed = order();
  const done = await requeue(failed);
  assert.equal(done.status, 200);
  assert.equal(failed.deliveryError, null);
  assert.equal(failed.lastAttemptAt, null, 'the next poll notes the order as sent again at once');
  assert.equal(failed.deliveryAttempts, 3, 'attempts are history and stay');
  assert.deepEqual(plain(done.prisma.events.map((event) => [event.type, event.detail])), [['requeued', 'owner']]);
  assert.equal(done.prisma.writes[0].delivered, false, 'the write itself requires an undelivered order');

  const delivered = order({ delivered: true });
  const refused = await requeue(delivered);
  assert.equal(refused.status, 409);
  assert.equal(delivered.delivered, true);
  assert.equal(delivered.deliveryError, 'Unknown command');
  assert.equal(refused.prisma.events.length, 0);

  // Delivered between the read and the write: the guarded write matches nothing and nothing changes.
  const racing = order();
  const prisma = requeueDb(racing);
  const read = prisma.order.findUnique;
  prisma.order.findUnique = async (args) => {
    const row = await read(args);
    racing.delivered = true;
    return row;
  };
  const route = await load('app/api/orders/[id]/requeue/route.js', { mocks: { '@/lib/prisma': { prisma }, '@/lib/api': api({ id: 'owner' }) } });
  const res = await route.POST(jsonRequest('http://localhost/api/orders/order_r/requeue', { body: {} }), { params: Promise.resolve({ id: 'order_r' }) });
  assert.equal(res.status, 409);
  assert.equal(racing.delivered, true);
  assert.equal(racing.deliveryError, 'Unknown command');

  for (const extra of [{ refundedAt: new Date() }, { disputeId: 'dp_1' }]) {
    const row = order(extra);
    assert.equal((await requeue(row)).status, 409, JSON.stringify(Object.keys(extra)));
    assert.equal(row.deliveryError, 'Unknown command');
  }
});

test('retry delivery needs the deliveries capability and hides other shops\' orders', async () => {
  for (const [user, expected] of [['owner', 200], ['manager', 200], ['support', 200], ['editor', 403], ['viewer', 403], ['stranger', 404]]) {
    const row = order();
    const res = await requeue(row, user);
    assert.equal(res.status, expected, user);
    assert.equal(row.deliveryError === null, expected === 200, user);
  }
});

test('the delivery view is for roles that see orders and offers retry only to roles that may deliver', async () => {
  const row = { id: 'order_v', shopId: 'shop_1', serverIp: '10.0.0.5', actions: '[]', delivered: false, refundedAt: null, disputeId: null, disputeClosedAt: null, deliveryAttempts: 2, lastAttemptAt: new Date(), deliveryError: null };
  const prisma = {
    shop: shopRows(),
    order: { findUnique: async ({ where }) => (where.id === row.id ? { ...row } : null) },
    orderEvent: { findMany: async () => [{ type: 'requeued', server: null, detail: 'support', createdAt: new Date() }] },
    pluginServer: { findMany: async () => [{ server: '10.0.0.5', lastSeenAt: new Date(), players: 4, maxPlayers: 20, platform: 'Paper', pluginVersion: '2.0.0' }] },
    category: { findMany: async () => [{ name: 'Survival', internalIp: '10.0.0.5' }] },
  };
  const get = async (userId) => {
    const route = await load('app/api/orders/[id]/delivery/route.js', { mocks: { '@/lib/prisma': { prisma }, '@/lib/api': api({ id: userId }) } });
    const res = await route.GET(jsonRequest('http://localhost/api/orders/order_v/delivery', { method: 'GET' }), { params: Promise.resolve({ id: 'order_v' }) });
    return { status: res.status, body: await res.json() };
  };
  const support = await get('support');
  assert.equal(support.status, 200);
  assert.equal(support.body.delivery.status, 'sent');
  assert.equal(support.body.delivery.can_retry, true);
  assert.deepEqual(plain(support.body.delivery.servers.map((server) => [server.address, server.modes, server.health, server.players])), [['10.0.0.5', ['Survival'], 'online', 4]]);
  assert.equal(support.body.delivery.events[0].detail, null, 'user ids are not sent to the page');
  assert.equal(support.body.delivery.events[0].by_you, true);
  const viewer = await get('viewer');
  assert.equal(viewer.status, 200);
  assert.equal(viewer.body.delivery.can_retry, false);
  assert.equal(viewer.body.delivery.events[0].by_you, false);
  assert.equal((await get('stranger')).status, 404);
});

// Server modes against the serversPerShop limit. cats are the shop's modes; plan is the owner's plan.
function modesDb(cats, plan = 'BASIC') {
  const db = {
    locks: 0,
    shop: shopRows(plan),
    category: {
      findMany: async ({ where }) => cats
        .filter((c) => c.shopId === where.shopId && c.internalIp != null && (!where.id?.not || c.id !== where.id.not))
        .map((c) => ({ internalIp: c.internalIp })),
      count: async ({ where }) => cats.filter((c) => c.shopId === where.shopId).length,
      create: async ({ data }) => {
        const row = { id: `cat_${cats.length + 1}`, ...data };
        cats.push(row);
        return row;
      },
      findFirst: async ({ where }) => cats.find((c) => c.id === where.id) ?? null,
      update: async ({ where, data }) => {
        const row = cats.find((c) => c.id === where.id);
        Object.assign(row, data);
        return { ...row, position: 0, _count: { products: 0 } };
      },
    },
    $executeRaw: async () => {
      db.locks += 1;
      return 1;
    },
    $transaction: async (fn) => fn(db),
  };
  return db;
}

async function modeRoutes(db, userId = 'owner') {
  const mocks = {
    '@/lib/prisma': { prisma: db },
    '@/lib/api': api({ id: userId }),
    '@/lib/store-seo-server': { forgetStoreSeo() {} },
    '@/lib/uploads': { releaseShopUpload: async () => {} },
    '@/lib/shop-access': { shopScopedWhere: () => ({}) },
    '@/lib/mode-reroute': { rerouteWaitingOrders: async () => 0 },
  };
  const list = await load('app/api/shops/[id]/categories/route.js', { mocks });
  const one = await load('app/api/categories/[id]/route.js', { mocks });
  const create = async (body) => {
    const res = await list.POST(jsonRequest('http://localhost/api/shops/shop_1/categories', { body }), { params: Promise.resolve({ id: 'shop_1' }) });
    return { status: res.status, body: await res.json() };
  };
  const patch = async (id, body) => {
    const res = await one.PATCH(jsonRequest(`http://localhost/api/categories/${id}`, { method: 'PATCH', body }), { params: Promise.resolve({ id }) });
    return { status: res.status, body: await res.json() };
  };
  return { create, patch };
}

test('a store on Free routes to one server: a second address is refused with a plan denial, the same one is fine', async () => {
  const cats = [{ id: 'cat_1', shopId: 'shop_1', name: 'Survival', internalIp: '10.0.0.5' }];
  const db = modesDb(cats);
  const { create } = await modeRoutes(db);
  const denied = await create({ name: 'Lobby', internalIp: '10.0.0.6' });
  assert.equal(denied.status, 403);
  assert.equal(denied.body.code, 'plan_limit');
  assert.equal(denied.body.limit, 'serversPerShop');
  assert.equal(denied.body.upgrade, 'PRO');
  assert.equal(cats.length, 1);
  assert.ok(db.locks >= 1, 'the check runs under the store lock');
  assert.equal((await create({ name: 'Kits', internalIp: ' 10.0.0.5 ' })).status, 201, 'the same server again adds nothing');
  assert.equal((await create({ name: 'Anywhere' })).status, 201, 'a mode without an address adds no server');

  const pro = modesDb([{ id: 'cat_1', shopId: 'shop_1', name: 'Survival', internalIp: '10.0.0.5' }], 'PRO');
  assert.equal((await (await modeRoutes(pro)).create({ name: 'Lobby', internalIp: '10.0.0.6' })).status, 201);
});

test('a store over its server limit keeps every mode, may edit, move within and clear addresses, but not add one', async () => {
  const cats = [
    { id: 'cat_1', shopId: 'shop_1', name: 'Survival', internalIp: '10.0.0.5' },
    { id: 'cat_2', shopId: 'shop_1', name: 'Lobby', internalIp: '10.0.0.6' },
    { id: 'cat_3', shopId: 'shop_1', name: 'SkyBlock', internalIp: '10.0.0.7' },
  ];
  const { patch } = await modeRoutes(modesDb(cats));
  assert.equal((await patch('cat_1', { name: 'Survival 2', internalIp: '10.0.0.5' })).status, 200, 'renaming keeps working');
  assert.equal((await patch('cat_2', { internalIp: ' 10.0.0.6 ' })).status, 200, 'the same address in other spacing is no new server');
  assert.equal((await patch('cat_3', { internalIp: '10.0.0.5' })).status, 200, 'moving to a server it already routes to');
  const added = await patch('cat_2', { internalIp: '10.0.0.9' });
  assert.equal(added.status, 403);
  assert.equal(added.body.code, 'plan_limit');
  assert.equal(cats[1].internalIp, '10.0.0.6', 'a refused save changes nothing');
  assert.equal((await patch('cat_2', { internalIp: '' })).status, 200, 'clearing an address always works');
  assert.equal(cats[1].internalIp, null);
  assert.deepEqual(cats.map((c) => c.id), ['cat_1', 'cat_2', 'cat_3'], 'nothing is removed');
});

test('changing modes needs the catalog capability', async () => {
  const cats = [{ id: 'cat_1', shopId: 'shop_1', name: 'Survival', internalIp: null }];
  for (const [user, expected] of [['editor', 201], ['manager', 201], ['support', 403], ['viewer', 403], ['stranger', 404]]) {
    const { create, patch } = await modeRoutes(modesDb(cats, 'NETWORK'), user);
    assert.equal((await create({ name: `By ${user}` })).status, expected, `create as ${user}`);
    assert.equal((await patch('cat_1', { name: `Renamed by ${user}` })).status, expected === 201 ? 200 : expected, `edit as ${user}`);
  }
});

async function networkGet(user, prisma = {}) {
  const route = await load('app/api/network/route.js', { mocks: { '@/lib/prisma': { prisma }, '@/lib/api': api(user) } });
  const res = await route.GET(new Request('http://localhost/api/network'));
  return { status: res.status, body: await res.json() };
}

test('the network overview is a Network plan feature, checked on the server', async () => {
  for (const accountType of ['BASIC', 'PRO']) {
    const res = await networkGet({ id: 'owner', accountType, grantedPlan: null, grantedPlanUntil: null });
    assert.equal(res.status, 403, accountType);
    assert.equal(res.body.code, 'plan_feature');
    assert.equal(res.body.feature, 'networkManagement');
    assert.equal(res.body.upgrade, 'NETWORK');
    assert.equal(res.body.stores, undefined, 'no store data leaks with the denial');
  }
  const granted = await networkGet({ id: 'owner', accountType: 'BASIC', grantedPlan: 'NETWORK', grantedPlanUntil: null }, { shop: { findMany: async () => [] } });
  assert.equal(granted.status, 200, 'a granted Network plan counts');
});

test('the network overview adds up each store and only the caller\'s own', async () => {
  const seen = [];
  const recent = new Date();
  const prisma = {
    shop: {
      findMany: async ({ where }) => {
        seen.push(where);
        return [
          { id: 's1', name: 'One', logo: null, currency: 'PLN', lastPluginAt: recent },
          { id: 's2', name: 'Two', logo: null, currency: 'EUR', lastPluginAt: null },
        ];
      },
    },
    order: {
      groupBy: async ({ by, where }) => {
        if (by.includes('currency')) return [
          { shopId: 's1', currency: 'PLN', _sum: { price: '10.10' }, _count: { _all: 2 } },
          { shopId: 's1', currency: 'EUR', _sum: { price: '5' }, _count: { _all: 1 } },
          { shopId: 's2', currency: 'EUR', _sum: { price: '0.20' }, _count: { _all: 1 } },
        ];
        return where.deliveryError === null ? [{ shopId: 's1', _count: { _all: 3 } }] : [{ shopId: 's2', _count: { _all: 1 } }];
      },
    },
    pluginServer: {
      findMany: async () => [
        { shopId: 's1', lastSeenAt: recent },
        { shopId: 's1', lastSeenAt: new Date(Date.now() - 60 * 60 * 1000) },
        { shopId: 's2', lastSeenAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000) },
      ],
    },
  };
  const res = await networkGet({ id: 'owner', accountType: 'NETWORK' }, prisma);
  assert.equal(res.status, 200);
  assert.deepEqual(plain(seen[0]), { ownerId: 'owner' }, 'only stores the caller owns');
  const [one, two] = res.body.stores;
  assert.deepEqual([one.orders, one.pending, one.failed, one.servers], [3, 3, 0, { online: 1, stale: 1, offline: 0 }]);
  assert.deepEqual([two.orders, two.pending, two.failed, two.servers], [1, 0, 1, { online: 0, stale: 0, offline: 1 }]);
  assert.deepEqual(res.body.totals.revenue, [{ currency: 'PLN', amount: 10.1 }, { currency: 'EUR', amount: 5.2 }]);
  assert.equal(res.body.totals.orders, 4);
  assert.ok(two.last_plugin_at > 0, 'a server heartbeat counts as plugin contact');
});
