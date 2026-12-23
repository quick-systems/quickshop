// "Retry delivery" runs the commands the products have now: a command the seller fixed after a failure replaces
// the one the order was bought with, while parts a server already delivered keep theirs.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { jsonRequest, load } from './helpers/load.mjs';

const plain = (value) => JSON.parse(JSON.stringify(value));
const lines = await load('lib/order-lines.js');

const product = (id, action, extra = {}) => ({
  id, name: id, price: 10, action, hidden: false, maxPerOrder: null, categoryId: null, stock: null, config: null, category: null, ...extra,
});
const byId = (...products) => new Map(products.map((item) => [item.id, item]));
const commands = (actions) => JSON.parse(actions).map((action) => action.command);

test('a fixed product command replaces the one a failed order was bought with', () => {
  const order = {
    id: 'order_1', currency: 'PLN', serverIp: null, claimToken: '{"v":1,"failedOrder":"tok-aaaaaaaaaaaaaaaa"}',
    actions: JSON.stringify([{ type: 'command', command: 'giev {{player}} diamond 1' }]),
    items: [{ productId: 'prod_vip', name: 'VIP', qty: 2, price: 10 }],
  };
  const fixed = product('prod_vip', 'give {{player}} diamond 1\nsay {product} {order_id}');
  const result = lines.refreshOrderActions(order, byId(fixed), { shop: 'Shop' });
  assert.equal(result.kept, undefined);
  assert.deepEqual(commands(result.actions), [
    'give {{player}} diamond 1', 'say prod_vip order_1',
    'give {{player}} diamond 1', 'say prod_vip order_1',
  ], 'every unit runs the new commands, with the order id filled in');
  assert.equal(result.serverIp, null);

  const routed = product('prod_vip', 'give {{player}} diamond 1', { categoryId: 'cat_s', category: { internalIp: 'survival' } });
  assert.equal(lines.refreshOrderActions(order, byId(routed)).serverIp, 'survival', 'the order goes where its product is delivered now');
});

test('an option keeps its own commands, and a gone product or option keeps the old commands', () => {
  const order = {
    id: 'order_2', currency: 'PLN', claimToken: null, actions: '[{"type":"command","command":"old"}]',
    items: [{ productId: 'prod_rank', name: 'Rank · 30 days', qty: 1, price: 5, variantId: 'v30' }],
  };
  const rank = product('prod_rank', 'lp user {{player}} parent add vip', {
    config: { variants: [{ id: 'v30', name: '30 days', price: 5, commands: 'lp user {{player}} parent addtemp vip 30d' }] },
  });
  assert.deepEqual(commands(lines.refreshOrderActions(order, byId(rank)).actions), ['lp user {{player}} parent addtemp vip 30d']);

  assert.equal(lines.refreshOrderActions(order, new Map()).kept, 'product-gone');
  assert.equal(lines.refreshOrderActions(order, byId(product('prod_rank', 'x'))).kept, 'product-gone', 'the option was removed');
  assert.equal(lines.refreshOrderActions({ ...order, items: null }, byId(rank)).kept, 'no-items');
  const silent = product('prod_rank', '', { config: { variants: [{ id: 'v30', name: '30 days', price: 5 }] } });
  assert.equal(lines.refreshOrderActions(order, byId(silent)).kept, 'no-commands');
});

test('a split order keeps the commands of the part a server delivered and refreshes only the waiting part', () => {
  const lobby = product('prod_hat', 'give {{player}} hat', { categoryId: 'cat_l', category: { internalIp: 'lobby' } });
  const survival = product('prod_kit', 'kit vip {{player}}', { categoryId: 'cat_s', category: { internalIp: 'survival' } });
  const order = {
    id: 'order_3', currency: 'PLN', serverIp: 'lobby + survival',
    items: [{ productId: 'prod_hat', name: 'Hat', qty: 1, price: 1 }, { productId: 'prod_kit', name: 'Kit', qty: 1, price: 1 }],
    actions: JSON.stringify([
      { type: 'command', command: 'give {{player}} hat_old', part: 0, server: 'lobby', mode: 'cat_l' },
      { type: 'command', command: 'kti vip {{player}}', part: 1, server: 'survival', mode: 'cat_s' },
    ]),
    claimToken: JSON.stringify({ v: 1, parts: { 0: 'tok-lobbyaaaaaaaaaaa' }, failedParts: { 1: 'tok-survivalaaaaaaaa' } }),
  };
  const result = lines.refreshOrderActions(order, byId(lobby, survival));
  assert.deepEqual(plain(JSON.parse(result.actions)), [
    { type: 'command', command: 'give {{player}} hat_old', part: 0, server: 'lobby', mode: 'cat_l' },
    { type: 'command', command: 'kit vip {{player}}', part: 1, server: 'survival', mode: 'cat_s' },
  ]);
  assert.equal(result.serverIp, 'lobby + survival');

  // The kit moved into the lobby's mode since: the waiting part cannot be matched, so nothing changes.
  const moved = { ...survival, categoryId: 'cat_l', category: { internalIp: 'lobby' } };
  assert.equal(lines.refreshOrderActions(order, byId(lobby, moved)).kept, 'split');

  // Nothing delivered yet: the whole order is rebuilt.
  const fresh = lines.refreshOrderActions({ ...order, claimToken: null }, byId(lobby, survival));
  assert.deepEqual(commands(fresh.actions), ['give {{player}} hat', 'kit vip {{player}}']);
});

const api = (user) => ({
  requireUser: async () => ({ user }),
  ok: (data, init) => Response.json({ error: false, ...data }, init),
  fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
});

function retryDb(order, products) {
  const events = [];
  const writes = [];
  const prisma = {
    events,
    writes,
    shop: {
      findFirst: async ({ where }) => (where.id === order.shopId ? { ownerId: 'owner', members: [] } : null),
      findUnique: async ({ where }) => (where.id === order.shopId ? { id: order.shopId, name: 'Shop' } : null),
    },
    product: {
      findMany: async ({ where }) => products.filter((item) => where.shopId === order.shopId && where.id.in.includes(item.id)),
    },
    order: {
      findUnique: async ({ where }) => (where.id === order.id ? structuredClone(order) : null),
      updateMany: async ({ where, data }) => {
        writes.push({ where, data });
        const fits = where.id === order.id && order.delivered === false && where.claimToken === order.claimToken && where.actions === order.actions;
        if (fits) Object.assign(order, data);
        return { count: fits ? 1 : 0 };
      },
    },
    orderEvent: { create: async ({ data }) => { events.push(data); return data; } },
  };
  return prisma;
}

async function retry(order, products) {
  const prisma = retryDb(order, products);
  const route = await load('app/api/orders/[id]/requeue/route.js', { mocks: { '@/lib/prisma': { prisma }, '@/lib/api': api({ id: 'owner' }) } });
  const res = await route.POST(jsonRequest(`http://localhost/api/orders/${order.id}/requeue`, { body: {} }), { params: Promise.resolve({ id: order.id }) });
  return { status: res.status, body: await res.json(), prisma };
}

test('retry delivery writes the fixed commands with the cleared failure, and says so', async () => {
  const order = {
    id: 'order_9', shopId: 'shop_1', delivered: false, refundedAt: null, disputeId: null, disputeClosedAt: null,
    currency: 'PLN', serverIp: null, deliveryError: 'Unknown command', lastAttemptAt: new Date(),
    claimToken: '{"v":1,"failedOrder":"tok-aaaaaaaaaaaaaaaa"}',
    actions: JSON.stringify([{ type: 'command', command: 'giev {{player}} diamond 1' }]),
    items: [{ productId: 'prod_vip', name: 'VIP', qty: 1, price: 10 }],
  };
  const products = [product('prod_vip', 'give {{player}} diamond 1')];

  const first = await retry(order, products);
  assert.equal(first.status, 200);
  assert.equal(first.body.commands, 'updated');
  assert.deepEqual(commands(order.actions), ['give {{player}} diamond 1']);
  assert.equal(order.claimToken, null, 'the failure is cleared, so the plugin gets the order again');
  assert.equal(order.deliveryError, null);
  assert.equal(first.prisma.writes[0].where.actions, JSON.stringify([{ type: 'command', command: 'giev {{player}} diamond 1' }]),
    'the write only lands on the commands it read');
  assert.deepEqual(plain(first.prisma.events.map((event) => event.type)), ['requeued']);

  const again = await retry(order, products);
  assert.equal(again.body.commands, 'current');
  assert.equal('actions' in again.prisma.writes[0].data, false, 'unchanged commands are not rewritten');

  const gone = await retry({ ...order, deliveryError: 'x' }, []);
  assert.equal(gone.body.commands, 'kept');
  assert.equal(gone.body.kept, 'product-gone');
});
