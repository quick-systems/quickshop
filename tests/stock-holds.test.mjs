// Open checkouts hold the units they sell: the last unit goes to one buyer, an expired checkout gives it back once,
// and a paid one keeps it without taking it a second time.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { bridge, closePrisma, dbSkip, dropUsers, makeShop, makeUser, testPrisma, uid } from './helpers/db.mjs';
import { load } from './helpers/load.mjs';

const users = [];
let prisma;
let holds;

before(async () => {
  if (dbSkip) return;
  prisma = await testPrisma();
  holds = await load('lib/stock-holds.js', { mocks: { '@/lib/prisma': { prisma: bridge(prisma) } } });
});

after(async () => {
  if (dbSkip) return;
  await dropUsers(prisma, users);
  await closePrisma();
});

async function store() {
  const user = await makeUser(prisma, { accountType: 'PRO' });
  users.push(user.id);
  const shop = await makeShop(prisma, user.id);
  const limited = await prisma.product.create({ data: { id: uid('prod'), shopId: shop.id, name: 'Last', price: 5, stock: 1 } });
  const open = await prisma.product.create({ data: { id: uid('prod'), shopId: shop.id, name: 'Open', price: 5 } });
  const byId = new Map([[limited.id, limited], [open.id, open]]);
  return { shop, limited, open, byId };
}

const stockOf = async (id) => (await prisma.product.findUnique({ where: { id }, select: { stock: true } })).stock;

test('the table is found, and two checkouts for the last unit hold it once', { skip: dbSkip }, async () => {
  assert.equal(await holds.stockHoldsReady(), true);
  const { shop, limited, open, byId } = await store();
  const demand = new Map([[limited.id, 1], [open.id, 3]]);
  const [a, b] = await Promise.all([
    holds.holdStock(holds.newHoldId(), shop.id, demand, byId),
    holds.holdStock(holds.newHoldId(), shop.id, demand, byId),
  ]);
  const results = [a, b].map((result) => (result.short ? 'short' : 'held')).sort();
  assert.deepEqual(results, ['held', 'short']);
  const won = a.held ? a : b;
  assert.deepEqual(JSON.parse(JSON.stringify(won.held)), [[limited.id, 1]], 'only products with a limit are held');
  assert.equal((a.short ?? b.short), limited.id);
  assert.equal(await stockOf(limited.id), 0);
});

test('an expired checkout gives its units back once; a paid one keeps them and drops the hold', { skip: dbSkip }, async () => {
  const { shop, limited, byId } = await store();
  const demand = new Map([[limited.id, 1]]);

  const expired = holds.newHoldId();
  assert.ok((await holds.holdStock(expired, shop.id, demand, byId)).held);
  assert.equal(await stockOf(limited.id), 0);
  assert.equal(await holds.releaseStockHold(expired, 'another_shop'), 0, 'another store cannot release it');
  const twice = await Promise.all([holds.releaseStockHold(expired, shop.id), holds.releaseStockHold(expired, shop.id)]);
  assert.deepEqual(twice.sort(), [0, 1]);
  assert.equal(await stockOf(limited.id), 1, 'given back exactly once');

  const paid = holds.newHoldId();
  assert.ok((await holds.holdStock(paid, shop.id, demand, byId)).held);
  assert.equal(await holds.consumeStockHold(paid, shop.id), true);
  assert.equal(await holds.consumeStockHold(paid, shop.id), false);
  assert.equal(await holds.releaseStockHold(paid, shop.id), 0, 'a late expiry after payment gives nothing back');
  assert.equal(await stockOf(limited.id), 0);
});

test('the sweep gives back holds whose checkout expired or never opened, never a completed one', { skip: dbSkip }, async () => {
  const { shop, limited, byId } = await store();
  await prisma.product.update({ where: { id: limited.id }, data: { stock: 4 } });
  const demand = new Map([[limited.id, 1]]);
  const ids = { expired: holds.newHoldId(), complete: holds.newHoldId(), never: holds.newHoldId(), fresh: holds.newHoldId() };
  const fourLeft = new Map([[limited.id, { ...byId.get(limited.id), stock: 4 }]]);
  for (const id of Object.values(ids)) assert.ok((await holds.holdStock(id, shop.id, demand, fourLeft)).held);
  assert.equal(await stockOf(limited.id), 0);
  await holds.attachHoldSession(ids.expired, 'cs_expired');
  await holds.attachHoldSession(ids.complete, 'cs_complete');
  await holds.attachHoldSession(ids.fresh, 'cs_fresh');
  await prisma.$executeRaw`UPDATE "quicksystems"."stock_holds" SET "createdAt" = now() - interval '2 hours' WHERE "holdId" IN (${ids.expired}, ${ids.complete}, ${ids.never})`;

  const asked = [];
  const freed = await holds.sweepStockHolds(shop.id, async (sessionId) => {
    asked.push(sessionId);
    return sessionId === 'cs_expired' ? 'expired' : 'complete';
  });
  assert.equal(freed, 2);
  assert.deepEqual(asked.sort(), ['cs_complete', 'cs_expired']);
  const left = await prisma.$queryRaw`SELECT "holdId" FROM "quicksystems"."stock_holds" WHERE "shopId" = ${shop.id} ORDER BY "holdId"`;
  assert.deepEqual(left.map((row) => row.holdId).sort(), [ids.complete, ids.fresh].sort());
  assert.equal(await stockOf(limited.id), 2);
});
