// The product write routes against the local scratch database: team roles, the plan's paid product settings,
// bundle rules, the visible-product limit (also under parallel requests) and bulk actions.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { Prisma } from '@prisma/client';

import { bridge, closePrisma, dbSkip, dropUsers, makeShop, makeUser, testPrisma, uid } from './helpers/db.mjs';
import { jsonRequest, load } from './helpers/load.mjs';

const users = [];
let prisma;
let routes;
let current = null;

before(async () => {
  if (dbSkip) return;
  prisma = await testPrisma();
  const mocks = {
    '@/lib/prisma': { prisma: bridge(prisma) },
    '@prisma/client': { Prisma },
    '@/lib/api': {
      requireUser: async () => ({ user: current }),
      ok: (data, init) => Response.json({ error: false, ...data }, init),
      fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
    },
    '@/lib/ratelimit': { rateLimit: async () => ({ ok: true }), tooMany: () => new Response(null, { status: 429 }) },
    '@/lib/uploads': { releaseShopUpload: async () => {} },
    '@/lib/store-seo-server': { forgetStoreSeo() {} },
  };
  routes = {
    list: await load('app/api/shops/[id]/products/route.js', { mocks }),
    one: await load('app/api/products/[id]/route.js', { mocks }),
    bulk: await load('app/api/shops/[id]/products/bulk/route.js', { mocks }),
  };
});

after(async () => {
  if (dbSkip) return;
  await dropUsers(prisma, users);
  await closePrisma();
});

async function seller(accountType = 'BASIC') {
  const user = await makeUser(prisma, { accountType });
  users.push(user.id);
  const shop = await makeShop(prisma, user.id, { onboardingCompleted: true });
  return { user, shop };
}

async function member(shop, role) {
  const user = await makeUser(prisma);
  users.push(user.id);
  await prisma.shopMember.create({ data: { shopId: shop.id, userId: user.id, role } });
  return user;
}

const product = (shop, data = {}) => prisma.product.create({ data: { id: uid('prod'), shopId: shop.id, name: 'Rank', price: 10, ...data } });

async function as(user, fn) {
  current = user;
  const res = await fn();
  return { status: res.status, body: await res.json() };
}

const create = (user, shop, body) => as(user, () => routes.list.POST(jsonRequest(`http://localhost/api/shops/${shop.id}/products`, { body: { name: 'VIP', price: 5, ...body } }), { params: Promise.resolve({ id: shop.id }) }));
const patch = (user, id, body) => as(user, () => routes.one.PATCH(jsonRequest(`http://localhost/api/products/${id}`, { method: 'PATCH', body }), { params: Promise.resolve({ id }) }));
const remove = (user, id) => as(user, () => routes.one.DELETE(jsonRequest(`http://localhost/api/products/${id}`, { method: 'DELETE' }), { params: Promise.resolve({ id }) }));
const bulk = (user, shop, body) => as(user, () => routes.bulk.POST(jsonRequest(`http://localhost/api/shops/${shop.id}/products/bulk`, { body }), { params: Promise.resolve({ id: shop.id }) }));
const list = (user, shop) => as(user, () => routes.list.GET(jsonRequest(`http://localhost/api/shops/${shop.id}/products`, { method: 'GET' }), { params: Promise.resolve({ id: shop.id }) }));

const VARIANTS = { variantLabel: 'Duration', variants: [{ name: '7 days', price: 3 }, { name: '30 days', price: 9 }] };

test('catalog changes take the catalog role; other members get 403 and strangers 404', { skip: dbSkip }, async () => {
  const { shop } = await seller('PRO');
  const editor = await member(shop, 'editor');
  const support = await member(shop, 'support');
  const stranger = await makeUser(prisma);
  users.push(stranger.id);

  const made = await create(editor, shop, {});
  assert.equal(made.status, 201);
  const id = made.body.product.id;
  assert.equal((await patch(editor, id, { name: 'VIP+' })).status, 200);

  const refused = await create(support, shop, {});
  assert.equal(refused.status, 403);
  assert.equal(refused.body.message, 'Your role in this store does not allow this');
  assert.equal((await patch(support, id, { name: 'x' })).status, 403);
  assert.equal((await remove(support, id)).status, 403);
  assert.equal((await bulk(support, shop, { action: 'hide', ids: [id] })).status, 403);
  const seen = await list(support, shop);
  assert.equal(seen.status, 200, 'every member can look at the catalog');
  assert.equal(seen.body.canEdit, false);

  assert.equal((await create(stranger, shop, {})).status, 404);
  assert.equal((await patch(stranger, id, { name: 'x' })).status, 404);
  assert.equal((await bulk(stranger, shop, { action: 'hide', ids: [id] })).status, 404);
  assert.equal((await list(stranger, shop)).status, 404);
  assert.equal((await prisma.product.findUnique({ where: { id } })).name, 'VIP+');
});

test('options, bundles and stock need Pro, scheduled sales too; free settings never do', { skip: dbSkip }, async () => {
  const { user, shop } = await seller('BASIC');
  for (const [body, feature] of [
    [{ config: VARIANTS }, 'advancedProducts'],
    [{ stock: 10 }, 'advancedProducts'],
    [{ config: { sale: { percent: 10 } } }, 'scheduledPromotions'],
    [{ config: { publishAt: '2027-01-01T00:00:00.000Z' } }, 'scheduledPromotions'],
  ]) {
    const res = await create(user, shop, body);
    assert.equal(res.status, 403, JSON.stringify(body));
    assert.equal(res.body.code, 'plan_feature');
    assert.equal(res.body.feature, feature);
    assert.equal(res.body.upgrade, 'PRO');
  }
  const free = await create(user, shop, { config: { badge: 'new', badgeText: 'Fresh', featured: true, minPerOrder: 2, position: 3 } });
  assert.equal(free.status, 201);
  assert.deepEqual(free.body.product.config, { badge: 'new', badgeText: 'Fresh', featured: true, minPerOrder: 2, position: 3 });
  assert.equal(await prisma.product.count({ where: { shopId: shop.id } }), 1);

  const pro = await seller('PRO');
  const made = await create(pro.user, pro.shop, { config: { ...VARIANTS, sale: { percent: 20, endsAt: '2027-01-01T00:00:00Z', countdown: true } }, stock: 40 });
  assert.equal(made.status, 201);
  assert.equal(made.body.product.stock, 40);
  assert.equal(made.body.product.config.variants.length, 2);
});

test('after a downgrade, saved paid settings keep working and can be removed, but not changed', { skip: dbSkip }, async () => {
  const { user, shop } = await seller('PRO');
  const made = await create(user, shop, { config: VARIANTS, stock: 5 });
  const id = made.body.product.id;
  const stored = made.body.product.config;
  await prisma.user.update({ where: { id: user.id }, data: { accountType: 'BASIC' } });

  assert.equal((await patch(user, id, { name: 'Renamed', config: stored })).status, 200, 'an unchanged config saves');
  const changed = await patch(user, id, { config: { ...stored, variants: [{ ...stored.variants[0], price: 4 }, stored.variants[1]] } });
  assert.equal(changed.status, 403);
  assert.equal(changed.body.feature, 'advancedProducts');
  assert.equal((await patch(user, id, { stock: 50 })).status, 403, 'restocking is a change');
  assert.equal((await patch(user, id, { config: { badge: 'sale' } })).status, 200, 'removing the options is allowed');
  assert.equal((await patch(user, id, { stock: null })).status, 200, 'removing the stock limit is allowed');
  const row = await prisma.product.findUnique({ where: { id } });
  assert.deepEqual(row.config, { badge: 'sale' });
  assert.equal(row.stock, null);
  assert.equal((await patch(user, id, { config: null })).status, 200);
  assert.equal((await prisma.product.findUnique({ where: { id } })).config, null);
});

test('a bundle holds plain products of the same store, and a bundle part cannot become a bundle', { skip: dbSkip }, async () => {
  const { user, shop } = await seller('PRO');
  const other = await seller('PRO');
  const key = await product(shop, { name: 'Key' });
  const foreign = await product(other.shop, { name: 'Elsewhere' });
  const bundle = await create(user, shop, { name: 'Pack', config: { bundle: [{ productId: key.id, quantity: 3 }] } });
  assert.equal(bundle.status, 201);

  assert.equal((await create(user, shop, { config: { bundle: [{ productId: foreign.id }] } })).body.message, 'Pick bundle products from this store');
  assert.equal((await create(user, shop, { config: { bundle: [{ productId: bundle.body.product.id }] } })).body.message, 'A bundle cannot contain another bundle');
  const nested = await patch(user, key.id, { config: { bundle: [{ productId: (await product(shop)).id }] } });
  assert.equal(nested.status, 400);
  assert.equal(nested.body.message, 'This product is part of a bundle, so it cannot be a bundle itself');
  assert.equal((await patch(user, bundle.body.product.id, { config: { bundle: [{ productId: bundle.body.product.id }] } })).body.message, 'A bundle cannot contain itself');
});

test('a product a bundle delivers cannot be deleted until it leaves the bundle, and parallel saves cannot nest bundles', { skip: dbSkip }, async () => {
  const { user, shop } = await seller('PRO');
  const key = await product(shop, { name: 'Key' });
  const pack = await create(user, shop, { name: 'Pack', config: { bundle: [{ productId: key.id, quantity: 2 }] } });
  assert.equal(pack.status, 201);
  const single = await remove(user, key.id);
  assert.equal(single.status, 409);
  assert.equal(single.body.message, 'This product is part of a bundle. Remove it from the bundle first.');
  assert.equal((await bulk(user, shop, { action: 'delete', ids: [key.id] })).status, 409);
  assert.equal((await bulk(user, shop, { action: 'delete', ids: [key.id, pack.body.product.id] })).status, 200, 'deleting the bundle with its part is fine');

  const a = await product(shop, { name: 'A' });
  const b = await product(shop, { name: 'B' });
  const results = await Promise.all([
    patch(user, a.id, { config: { bundle: [{ productId: b.id, quantity: 1 }] } }),
    patch(user, b.id, { config: { bundle: [{ productId: a.id, quantity: 1 }] } }),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 400], 'only one of two crossing bundles is saved');
});

test('the visible-product limit stops showing more, never hides what is there, and holds under parallel requests', { skip: dbSkip }, async () => {
  const { user, shop } = await seller('BASIC');
  await prisma.product.createMany({ data: Array.from({ length: 24 }, (_, i) => ({ id: uid('prod'), shopId: shop.id, name: `P${i}`, price: 1 })) });
  const hiddenOne = await product(shop, { hidden: true });

  const results = await Promise.all(Array.from({ length: 6 }, (_, i) => create(user, shop, { name: `Race ${i}` })));
  const statuses = results.map((res) => res.status);
  assert.equal(statuses.filter((status) => status === 201).length, 1, statuses.join(','));
  const denied = results.find((res) => res.status === 403).body;
  assert.equal(denied.code, 'plan_limit');
  assert.equal(denied.limit, 'activeProductsPerShop');
  assert.equal(denied.max, 25);
  assert.equal(denied.current, 25);
  assert.equal(await prisma.product.count({ where: { shopId: shop.id, hidden: false } }), 25);

  assert.equal((await create(user, shop, { hidden: true })).status, 201, 'hidden products are not limited');
  assert.equal((await patch(user, hiddenOne.id, { hidden: false })).status, 403);
  assert.equal((await patch(user, hiddenOne.id, { name: 'Still hidden' })).status, 200);
  assert.equal((await bulk(user, shop, { action: 'show', ids: [hiddenOne.id] })).status, 403);
  assert.equal((await prisma.product.findUnique({ where: { id: hiddenOne.id } })).hidden, true);

  // A downgrade keeps every visible product; hiding one frees a place, and showing takes it again.
  const visible = await prisma.product.findFirst({ where: { shopId: shop.id, hidden: false } });
  assert.equal((await bulk(user, shop, { action: 'hide', ids: [visible.id] })).status, 200);
  assert.equal((await patch(user, hiddenOne.id, { hidden: false })).status, 200);
  assert.equal(await prisma.product.count({ where: { shopId: shop.id, hidden: false } }), 25);
  const two = await bulk(user, shop, { action: 'show', ids: [visible.id, (await product(shop, { hidden: true })).id] });
  assert.equal(two.status, 403, 'a bulk show that does not fit as a whole shows nothing');
  assert.equal(await prisma.product.count({ where: { shopId: shop.id, hidden: false } }), 25);
});

test('bulk actions change only this store\'s products: hide, show, set mode and delete', { skip: dbSkip }, async () => {
  const { user, shop } = await seller('PRO');
  const other = await seller('PRO');
  const a = await product(shop);
  const b = await product(shop);
  const theirs = await product(other.shop);
  const mode = await prisma.category.create({ data: { id: uid('cat'), shopId: shop.id, name: 'Survival' } });
  const foreignMode = await prisma.category.create({ data: { id: uid('cat'), shopId: other.shop.id, name: 'Skyblock' } });

  const hidden = await bulk(user, shop, { action: 'hide', ids: [a.id, b.id, theirs.id] });
  assert.equal(hidden.status, 200);
  assert.equal(hidden.body.count, 2);
  assert.equal((await prisma.product.findUnique({ where: { id: theirs.id } })).hidden, false);
  assert.equal((await bulk(user, shop, { action: 'show', ids: [a.id] })).body.count, 1);

  assert.equal((await bulk(user, shop, { action: 'category', ids: [a.id, b.id], categoryId: mode.id })).status, 200);
  assert.equal((await prisma.product.findUnique({ where: { id: b.id } })).categoryId, mode.id);
  assert.equal((await bulk(user, shop, { action: 'category', ids: [a.id], categoryId: foreignMode.id })).status, 404);
  assert.equal((await bulk(user, shop, { action: 'category', ids: [a.id], categoryId: null })).status, 200);
  assert.equal((await prisma.product.findUnique({ where: { id: a.id } })).categoryId, null);

  assert.equal((await bulk(user, shop, { action: 'explode', ids: [a.id] })).status, 400);
  assert.equal((await bulk(user, shop, { action: 'hide', ids: [] })).status, 400);
  assert.equal((await bulk(user, shop, { action: 'delete', ids: [theirs.id] })).status, 404);
  const gone = await bulk(user, shop, { action: 'delete', ids: [a.id, b.id] });
  assert.equal(gone.status, 200);
  assert.equal(await prisma.product.count({ where: { shopId: shop.id } }), 0);
  assert.ok(await prisma.product.findUnique({ where: { id: theirs.id } }));
});

test('console commands are shown to catalog roles only', { skip: dbSkip }, async () => {
  const { user: owner, shop } = await seller('NETWORK');
  const one = await product(shop, {
    action: 'lp user {player} parent add vip',
    config: { variants: [{ id: 'v1', name: '7 days', price: 3, commands: 'give {player} diamond 1' }] },
  });
  const read = (user) => as(user, () => routes.one.GET(jsonRequest(`http://localhost/api/products/${one.id}`, { method: 'GET' }), { params: Promise.resolve({ id: one.id }) }));

  for (const user of [owner, await member(shop, 'manager'), await member(shop, 'editor')]) {
    assert.equal((await read(user)).body.product.action, 'lp user {player} parent add vip');
    const [row] = (await list(user, shop)).body.products;
    assert.equal(row.action, 'lp user {player} parent add vip');
    assert.equal(row.config.variants[0].commands, 'give {player} diamond 1');
  }
  for (const role of ['support', 'viewer']) {
    const user = await member(shop, role);
    assert.equal((await read(user)).status, 403);
    const answer = await list(user, shop);
    assert.equal(answer.status, 200, `${role} still sees the catalog`);
    assert.equal(answer.body.products[0].action, null);
    assert.equal(answer.body.products[0].config.variants[0].name, '7 days');
    assert.equal(/lp user|diamond/.test(JSON.stringify(answer.body)), false);
  }
});
