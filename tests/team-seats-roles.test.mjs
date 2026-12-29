import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { bridge, closePrisma, dbSkip, dropUsers, makeOrder, makeShop, makeUser, testPrisma } from './helpers/db.mjs';
import { jsonRequest, load, nextServer } from './helpers/load.mjs';

// Team seats (per store, by the owner's current plan), roles and their enforcement on the order, voucher,
// sales, MOTD and upload routes, against the scratch database.

let db;
const users = [];
const session = { current: null };
let routes;

const fail = (message, status = 400) => Response.json({ error: true, message }, { status });

async function user(plan = 'BASIC') {
  const row = await makeUser(db, { accountType: plan });
  users.push(row.id);
  return row;
}

const setPlan = (row, plan) => db.user.update({ where: { id: row.id }, data: { accountType: plan } });

before(async () => {
  if (dbSkip) return;
  db = await testPrisma();
  const prisma = bridge(db);
  const access = (uid) => ({ OR: [{ ownerId: uid }, { members: { some: { userId: uid } } }] });
  const mocks = {
    'next/server': { ...nextServer(), after: () => {} },
    '@/lib/prisma': { prisma },
    '@/lib/api': {
      requireUser: async () => {
        const row = session.current ? await db.user.findUnique({ where: { id: session.current } }) : null;
        return row ? { user: row } : { error: fail('Not signed in', 401) };
      },
      requireShop: (id, uid, select) => prisma.shop.findFirst({ where: { id, ...access(uid) }, select: select ?? { id: true } }),
      requireOwnedShop: (id, uid, select) => prisma.shop.findFirst({ where: { id, ownerId: uid }, select: select ?? { id: true } }),
      ok: (data, init) => Response.json({ error: false, ...data }, init),
      fail,
    },
    '@/lib/ratelimit': { rateLimit: async () => ({ ok: true }), tooMany: () => new Response(null, { status: 429 }) },
    '@/lib/mail': { isMailConfigured: () => false, sendMail: async () => {} },
    '@/lib/email-templates': { renderShopInvite: () => '', renderInviteAccepted: () => '', renderAccessRemoved: () => '', renderRefund: () => '' },
    '@/lib/stripe': { getBaseUrl: () => 'http://localhost', isStripeConfigured: () => true, getStripe: () => ({}) },
    '@/lib/stripe-accounts': { findAccountForUser: async () => null },
    '@/lib/r2': { r2Configured: true, shopUploadKey: (shop, kind, name) => `${shop}/${kind}/${name}`, uploadToR2: async (key) => `https://cdn.example/${key}` },
  };
  const at = (path) => load(path, { mocks });
  routes = {
    members: await at('app/api/shops/[id]/members/route.js'),
    member: await at('app/api/shops/[id]/members/[memberId]/route.js'),
    accept: await at('app/api/invites/[token]/route.js'),
    orders: await at('app/api/orders/route.js'),
    order: await at('app/api/orders/[id]/route.js'),
    refund: await at('app/api/orders/[id]/refund/route.js'),
    vouchers: await at('app/api/shops/[id]/vouchers/route.js'),
    voucher: await at('app/api/vouchers/[id]/route.js'),
    sales: await at('app/api/shops/[id]/sales/route.js'),
    motd: await at('app/api/shops/[id]/motd/route.js'),
    upload: await at('app/api/upload/route.js'),
  };
});

after(async () => {
  if (dbSkip) return;
  await dropUsers(db, users);
  await closePrisma();
});

async function call(route, method, url, { as, params = {}, body, headers } = {}) {
  session.current = as?.id ?? null;
  const request = jsonRequest(`http://localhost${url}`, { method, body, headers: { origin: 'http://localhost', ...headers } });
  const res = await route[method](request, { params: Promise.resolve(params) });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

const invite = (shop, as, identifier, role) => call(routes.members, 'POST', `/api/shops/${shop.id}/members`, { as, params: { id: shop.id }, body: { identifier, ...(role ? { role } : {}) } });
const accept = (token, as) => call(routes.accept, 'POST', `/api/invites/${token}`, { as, params: { token } });
const team = (shop, as) => call(routes.members, 'GET', `/api/shops/${shop.id}/members`, { as, params: { id: shop.id } });
const setRole = (shop, as, memberId, role) => call(routes.member, 'PATCH', `/api/shops/${shop.id}/members/${memberId}`, { as, params: { id: shop.id, memberId }, body: { role } });
const tokenOf = (link) => link.split('/app/invite/')[1];

test('Free has no seats, Pro has 3 counting pending invites, and re-inviting the same person takes no new seat', { skip: dbSkip }, async () => {
  const owner = await user('BASIC');
  const shop = await makeShop(db, owner.id);
  const free = await invite(shop, owner, 'first@example.test');
  assert.equal(free.status, 403);
  assert.equal(free.body.code, 'plan_limit');
  assert.equal(free.body.limit, 'teamMembers');
  assert.equal(free.body.upgrade, 'PRO');

  await setPlan(owner, 'PRO');
  for (const n of [1, 2, 3]) assert.equal((await invite(shop, owner, `p${n}@example.test`)).status, 201);
  const fourth = await invite(shop, owner, 'p4@example.test');
  assert.equal(fourth.status, 403);
  assert.equal(fourth.body.max, 3);
  assert.equal(fourth.body.current, 3);
  assert.equal((await invite(shop, owner, 'p2@example.test')).status, 201, 'a resend replaces the pending invite');
  assert.equal(await db.shopInvite.count({ where: { shopId: shop.id, acceptedAt: null } }), 3);
  const seen = await team(shop, owner);
  assert.deepEqual({ ...seen.body.seats }, { used: 3, members: 0, invites: 3, max: 3 });
});

test('invites sent at the same moment cannot pass the seat limit together', { skip: dbSkip }, async () => {
  const owner = await user('PRO');
  const shop = await makeShop(db, owner.id);
  const results = await Promise.all(Array.from({ length: 6 }, (_, n) => invite(shop, owner, `race${n}@example.test`)));
  assert.equal(results.filter((r) => r.status === 201).length, 3);
  assert.equal(results.filter((r) => r.status === 403).length, 3);
  assert.equal(await db.shopInvite.count({ where: { shopId: shop.id } }), 3);
});

test('accepting after the owner downgraded is refused with a clear message and the invite stays pending', { skip: dbSkip }, async () => {
  const owner = await user('PRO');
  const shop = await makeShop(db, owner.id);
  const invitee = await user();
  const sent = await invite(shop, owner, invitee.email);
  assert.equal(sent.status, 201);
  const token = tokenOf(sent.body.invite.link);

  await setPlan(owner, 'BASIC');
  const refused = await accept(token, invitee);
  assert.equal(refused.status, 409);
  assert.match(refused.body.message, /no free team seat/);
  const stored = await db.shopInvite.findUnique({ where: { token } });
  assert.equal(stored.acceptedAt, null);
  assert.equal(await db.shopMember.count({ where: { shopId: shop.id } }), 0);

  await setPlan(owner, 'PRO');
  const joined = await accept(token, invitee);
  assert.equal(joined.status, 200);
  assert.equal(await db.shopMember.count({ where: { shopId: shop.id, userId: invitee.id } }), 1);
});

test('a team over the limit after a downgrade keeps every member, and only adding more is refused', { skip: dbSkip }, async () => {
  const owner = await user('BASIC');
  const shop = await makeShop(db, owner.id);
  const a = await user();
  const b = await user();
  await db.shopMember.createMany({ data: [{ shopId: shop.id, userId: a.id }, { shopId: shop.id, userId: b.id, role: 'viewer' }] });

  const seen = await team(shop, owner);
  assert.equal(seen.status, 200);
  assert.equal(seen.body.members.length, 2);
  assert.deepEqual({ ...seen.body.seats }, { used: 2, members: 2, invites: 0, max: 0 });
  assert.equal(seen.body.roles.advanced, false);
  assert.equal((await invite(shop, owner, 'more@example.test')).status, 403);
  assert.equal((await team(shop, a)).status, 200, 'grandfathered members keep their access');
  assert.equal(seen.body.members.find((m) => m.name === b.name && m.email === b.email).role, 'viewer', 'a saved role stays after a downgrade');
});

test('only the owner sees the addresses of the others; a teammate sees names and their own address', { skip: dbSkip }, async () => {
  const owner = await user('NETWORK');
  const shop = await makeShop(db, owner.id);
  const a = await user();
  const b = await user();
  await db.shopMember.createMany({ data: [{ shopId: shop.id, userId: a.id }, { shopId: shop.id, userId: b.id, role: 'viewer' }] });
  assert.equal((await invite(shop, owner, 'waiting@example.test')).status, 201);

  const full = (await team(shop, owner)).body;
  assert.equal(full.owner.email, owner.email);
  assert.deepEqual(full.members.map((m) => m.email).sort(), [a.email, b.email].sort());
  assert.equal(full.invites[0].email, 'waiting@example.test');

  const seen = (await team(shop, a)).body;
  assert.equal(seen.owner.email, null);
  assert.equal(seen.owner.name, owner.name);
  assert.equal(seen.members.find((m) => m.isYou).email, a.email);
  assert.equal(seen.members.find((m) => !m.isYou).email, null);
  assert.equal(seen.members.find((m) => !m.isYou).name, b.name);
  assert.equal(seen.invites[0].label, 'w***@example.test');
  assert.doesNotMatch(JSON.stringify(seen), /waiting@/);
});

test('only the owner assigns roles; roles other than manager need Network, manager is always allowed', { skip: dbSkip }, async () => {
  const owner = await user('PRO');
  const shop = await makeShop(db, owner.id);
  const mate = await user();
  const outsider = await user('NETWORK');
  const member = await db.shopMember.create({ data: { shopId: shop.id, userId: mate.id } });

  const pro = await setRole(shop, owner, member.id, 'editor');
  assert.equal(pro.status, 403);
  assert.equal(pro.body.code, 'plan_feature');
  assert.equal(pro.body.feature, 'advancedRoles');
  assert.equal(pro.body.upgrade, 'NETWORK');
  assert.equal((await setRole(shop, owner, member.id, 'manager')).status, 200);
  assert.equal((await setRole(shop, owner, member.id, 'admin')).status, 400);
  assert.equal((await setRole(shop, mate, member.id, 'manager')).status, 403, 'a member cannot change roles');
  assert.equal((await setRole(shop, outsider, member.id, 'manager')).status, 404, 'an outsider learns nothing');

  await setPlan(owner, 'NETWORK');
  assert.equal((await setRole(shop, owner, member.id, 'support')).status, 200);
  assert.equal((await db.shopMember.findUnique({ where: { id: member.id } })).role, 'support');

  await setPlan(owner, 'PRO');
  assert.equal((await setRole(shop, owner, member.id, 'viewer')).status, 403, 'after a downgrade no other narrow role');
  assert.equal((await setRole(shop, owner, member.id, 'manager')).status, 200, 'back to manager always works');
  assert.equal((await db.shopMember.findUnique({ where: { id: member.id } })).role, null, 'manager is stored as null');
});

test('an invitation can carry a role on Network, which the new member gets on acceptance', { skip: dbSkip }, async () => {
  const owner = await user('PRO');
  const shop = await makeShop(db, owner.id);
  const invitee = await user();
  const pro = await invite(shop, owner, invitee.email, 'viewer');
  assert.equal(pro.status, 403);
  assert.equal(pro.body.feature, 'advancedRoles');

  await setPlan(owner, 'NETWORK');
  const sent = await invite(shop, owner, invitee.email, 'viewer');
  assert.equal(sent.status, 201);
  assert.equal(sent.body.invite.role, 'viewer');
  const token = tokenOf(sent.body.invite.link);
  assert.equal((await call(routes.accept, 'GET', `/api/invites/${token}`, { params: { token } })).body.invite.role, 'viewer');
  assert.equal((await accept(token, invitee)).status, 200);
  assert.equal((await db.shopMember.findFirst({ where: { shopId: shop.id, userId: invitee.id } })).role, 'viewer');

  const forged = `${token.split('.')[0]}.manager`;
  assert.equal((await accept(forged, invitee)).status, 404, 'changing the role in a link breaks the link');
});

test('each role reaches exactly its capabilities on orders, refunds, vouchers, sales, MOTD and uploads', { skip: dbSkip }, async () => {
  const owner = await user('NETWORK');
  const shop = await makeShop(db, owner.id);
  const outsider = await user();
  const people = { owner };
  for (const role of ['manager', 'editor', 'support', 'viewer']) {
    people[role] = await user();
    await db.shopMember.create({ data: { shopId: shop.id, userId: people[role].id, role: role === 'manager' ? null : role } });
  }
  people.outsider = outsider;
  const product = await db.product.create({ data: { shopId: shop.id, name: 'Rank', price: 5 } });
  const order = await makeOrder(db, shop.id, { customerEmail: 'buyer@example.test', paymentIntentId: `pi_${shop.id}` });

  const upload = (as, kind) => {
    session.current = as.id;
    const form = new FormData();
    form.append('file', new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0])], 'a.png', { type: 'image/png' }));
    form.append('kind', kind);
    form.append('shop_id', shop.id);
    return routes.upload.POST(new Request('http://localhost/api/upload', { method: 'POST', body: form })).then((r) => r.status);
  };

  const checks = {
    // The list keeps its old answer for a store that is not yours: 200 with no orders (asserted below).
    orders: (as) => call(routes.orders, 'GET', `/api/orders?shop_id=${shop.id}`, { as }).then((r) => r.status),
    order: (as) => call(routes.order, 'GET', `/api/orders/${order.id}`, { as, params: { id: order.id } }).then((r) => r.status),
    // An allowed refund passes the role check and stops at the missing Stripe account (409).
    refund: (as) => call(routes.refund, 'POST', `/api/orders/${order.id}/refund`, { as, params: { id: order.id }, body: {} }).then((r) => r.status),
    vouchers: (as) => call(routes.vouchers, 'GET', `/api/shops/${shop.id}/vouchers`, { as, params: { id: shop.id } }).then((r) => r.status),
    voucherCreate: (as) => call(routes.vouchers, 'POST', `/api/shops/${shop.id}/vouchers`, { as, params: { id: shop.id }, body: { productId: product.id } }).then((r) => r.status),
    sales: (as) => call(routes.sales, 'GET', `/api/shops/${shop.id}/sales?days=7`, { as, params: { id: shop.id } }).then((r) => r.status),
    motd: (as) => call(routes.motd, 'GET', `/api/shops/${shop.id}/motd`, { as, params: { id: shop.id } }).then((r) => r.status),
    motdSave: (as) => call(routes.motd, 'PATCH', `/api/shops/${shop.id}/motd`, { as, params: { id: shop.id }, body: { title: 'Hi' } }).then((r) => r.status),
    productImage: (as) => upload(as, 'products'),
    logo: (as) => upload(as, 'logos'),
  };
  const expected = {
    orders: { owner: 200, manager: 200, editor: 200, support: 200, viewer: 200, outsider: 200 },
    order: { owner: 200, manager: 200, editor: 200, support: 200, viewer: 200, outsider: 404 },
    refund: { owner: 409, manager: 409, editor: 403, support: 403, viewer: 403, outsider: 404 },
    vouchers: { owner: 200, manager: 200, editor: 200, support: 403, viewer: 403, outsider: 404 },
    voucherCreate: { owner: 201, manager: 201, editor: 201, support: 403, viewer: 403, outsider: 404 },
    sales: { owner: 200, manager: 200, editor: 200, support: 403, viewer: 200, outsider: 404 },
    motd: { owner: 200, manager: 200, editor: 403, support: 403, viewer: 403, outsider: 404 },
    motdSave: { owner: 200, manager: 200, editor: 403, support: 403, viewer: 403, outsider: 404 },
    productImage: { owner: 200, manager: 200, editor: 200, support: 403, viewer: 403, outsider: 404 },
    logo: { owner: 200, manager: 200, editor: 403, support: 403, viewer: 403, outsider: 404 },
  };
  const actual = {};
  for (const [name, check] of Object.entries(checks)) {
    actual[name] = {};
    for (const who of Object.keys(expected[name])) actual[name][who] = await check(people[who]);
  }
  assert.deepEqual(actual, expected);
  assert.equal((await call(routes.orders, 'GET', `/api/orders?shop_id=${shop.id}`, { as: outsider })).body.orders.length, 0);
  assert.equal((await call(routes.orders, 'GET', `/api/orders?shop_id=${shop.id}`, { as: people.viewer })).body.orders.length, 1);

  const denied = await call(routes.refund, 'POST', `/api/orders/${order.id}/refund`, { as: people.support, params: { id: order.id }, body: {} });
  assert.equal(denied.body.message, 'Your role in this store does not allow this');
  assert.equal((await db.order.findUnique({ where: { id: order.id } })).refundedAt, null, 'a refused refund never holds the order');

  const voucher = await db.voucher.create({ data: { shopId: shop.id, productId: product.id, code: `VCH-${shop.id}` } });
  const del = (as) => call(routes.voucher, 'DELETE', `/api/vouchers/${voucher.id}`, { as, params: { id: voucher.id } }).then((r) => r.status);
  assert.equal(await del(people.viewer), 403);
  assert.equal(await del(outsider), 404);
  assert.equal(await del(people.editor), 200);

  const email = async (who) => (await call(routes.order, 'GET', `/api/orders/${order.id}`, { as: people[who], params: { id: order.id } })).body.order.customer;
  assert.equal(await email('owner'), 'buyer@example.test');
  assert.equal(await email('manager'), 'buyer@example.test');
  for (const who of ['editor', 'support', 'viewer']) assert.equal(await email(who), null, `${who} does not see buyer emails`);
  const shown = (await call(routes.order, 'GET', `/api/orders/${order.id}`, { as: people.support, params: { id: order.id } })).body.order;
  assert.equal(shown.role, 'support');
  assert.equal(shown.can_refund, false);
});
