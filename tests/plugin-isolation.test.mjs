import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { bridge, closePrisma, dbSkip, dropUsers, makeKey, makeOrder, makeShop, makeUser, testPrisma } from './helpers/db.mjs';
import { jsonRequest, load, nextServer } from './helpers/load.mjs';

const users = [];
let prisma;
let routes;
let fx;

async function loadRoutes() {
  const mocks = { 'next/server': nextServer(), '@/lib/prisma': { prisma: bridge(prisma) } };
  return {
    complete: await load('app/api/plugin/orders/complete/route.js', { mocks }),
    undelivered: await load('app/api/plugin/orders/undelivered/route.js', { mocks }),
    check: await load('app/api/plugin/test/route.js', { mocks }),
  };
}

before(async () => {
  if (dbSkip) return;
  prisma = await testPrisma();
  const owner = await makeUser(prisma);
  const other = await makeUser(prisma);
  const member = await makeUser(prisma);
  users.push(owner.id, other.id, member.id);
  const shop = await makeShop(prisma, owner.id);
  const victim = await makeShop(prisma, other.id);
  await prisma.shopMember.create({ data: { shopId: shop.id, userId: member.id } });
  fx = {
    owner, other, member, shop, victim,
    ownerKey: await makeKey(prisma, owner.id),
    otherKey: await makeKey(prisma, other.id),
    memberKey: await makeKey(prisma, member.id),
  };
  routes = await loadRoutes();
});

after(async () => {
  if (dbSkip) return;
  await dropUsers(prisma, users);
  await closePrisma();
});

const complete = (key, body, query = '') =>
  routes.complete.POST(jsonRequest(`http://localhost/api/plugin/orders/complete${query}`, { body, headers: key ? { 'x-api-key': key } : {} }));
const queue = (key, query) =>
  routes.undelivered.GET(jsonRequest(`http://localhost/api/plugin/orders/undelivered?${query}`, { method: 'GET', headers: key ? { 'x-api-key': key } : {} }));

const delivered = async (id) => (await prisma.order.findUnique({ where: { id } })).delivered;

test('filter objects as shop_id or order_id are rejected and never reach another shop', { skip: dbSkip }, async () => {
  const target = await makeOrder(prisma, fx.victim.id);
  const payloads = [
    { shop_id: { not: 'x' }, order_id: target.id },
    { shop_id: { in: [fx.shop.id, fx.victim.id] }, order_id: target.id },
    { shop_id: [fx.shop.id], order_id: target.id },
    { shop_id: fx.shop.id, order_id: { startsWith: target.id.slice(0, 8) } },
    { shop_id: fx.shop.id, order_id: { not: 'x' } },
    { shop_id: fx.shop.id, order_id: 42 },
  ];
  for (const body of payloads) {
    const res = await complete(fx.ownerKey.value, body);
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.equal(await delivered(target.id), false, JSON.stringify(body));
  }
});

test("a valid key cannot complete another shop's order by naming that shop or that order", { skip: dbSkip }, async () => {
  const target = await makeOrder(prisma, fx.victim.id);
  assert.equal((await complete(fx.ownerKey.value, { shop_id: fx.victim.id, order_id: target.id })).status, 404);
  assert.equal((await complete(fx.ownerKey.value, { shop_id: fx.shop.id, order_id: target.id })).status, 404);
  assert.equal((await complete(fx.ownerKey.value, {}, `?shop_id=${fx.shop.id}&order_id=${target.id}`)).status, 404);
  assert.equal(await delivered(target.id), false);
  const mine = await makeOrder(prisma, fx.victim.id);
  assert.equal((await complete(fx.otherKey.value, { shop_id: fx.victim.id, order_id: mine.id })).status, 200);
  assert.equal(await delivered(mine.id), true);
});

test('missing, invalid and revoked keys are refused', { skip: dbSkip }, async () => {
  const target = await makeOrder(prisma, fx.shop.id);
  assert.equal((await complete(null, { shop_id: fx.shop.id, order_id: target.id })).status, 401);
  assert.equal((await complete('not-a-key', { shop_id: fx.shop.id, order_id: target.id })).status, 401);
  const revoked = await makeKey(prisma, fx.owner.id);
  await prisma.credential.delete({ where: { id: revoked.id } });
  assert.equal((await complete(revoked.value, { shop_id: fx.shop.id, order_id: target.id })).status, 401);
  assert.equal((await queue(revoked.value, `shop_id=${fx.shop.id}`)).status, 401);
  assert.equal((await routes.check.GET(jsonRequest(`http://localhost/api/plugin/test?shop_id=${fx.shop.id}`, { method: 'GET', headers: { 'x-api-key': revoked.value } }))).status, 401);
  assert.equal(await delivered(target.id), false);
});

test('a removed member loses plugin access to the shop at once', { skip: dbSkip }, async () => {
  const target = await makeOrder(prisma, fx.shop.id);
  assert.equal((await queue(fx.memberKey.value, `shop_id=${fx.shop.id}`)).status, 200);
  await prisma.shopMember.deleteMany({ where: { shopId: fx.shop.id, userId: fx.member.id } });
  assert.equal((await queue(fx.memberKey.value, `shop_id=${fx.shop.id}`)).status, 404);
  assert.equal((await complete(fx.memberKey.value, { shop_id: fx.shop.id, order_id: target.id })).status, 404);
  assert.equal(await delivered(target.id), false);
});

test("the delivery queue only lists the key's own shop and skips refunded orders", { skip: dbSkip }, async () => {
  const open = await makeOrder(prisma, fx.shop.id);
  const refunded = await makeOrder(prisma, fx.shop.id, { refundedAt: new Date() });
  const foreign = await makeOrder(prisma, fx.victim.id);
  const res = await queue(fx.ownerKey.value, `shop_id=${fx.shop.id}`);
  assert.equal(res.status, 200);
  const ids = (await res.json()).orders.map((o) => o.id);
  assert.ok(ids.includes(open.id));
  assert.ok(!ids.includes(refunded.id));
  assert.ok(!ids.includes(foreign.id));
  assert.equal((await queue(fx.ownerKey.value, `shop_id=${fx.victim.id}`)).status, 404);
});

test('a refunded order cannot be marked delivered', { skip: dbSkip }, async () => {
  const refunded = await makeOrder(prisma, fx.shop.id, { refundedAt: new Date() });
  const res = await complete(fx.ownerKey.value, { shop_id: fx.shop.id, order_id: refunded.id });
  assert.equal(res.status, 409);
  assert.equal(await delivered(refunded.id), false);
  const open = await makeOrder(prisma, fx.shop.id);
  assert.equal((await complete(fx.ownerKey.value, { shop_id: fx.shop.id, order_id: open.id })).status, 200);
  assert.equal((await complete(fx.ownerKey.value, { shop_id: fx.shop.id, order_id: open.id })).status, 409);
  assert.equal(await delivered(open.id), true);
});
