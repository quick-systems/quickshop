import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';

import { bridge, closePrisma, dbSkip, dropUsers, makeUser, testPrisma } from './helpers/db.mjs';
import { load } from './helpers/load.mjs';

const PRO = { items: { data: [{ price: { id: 'price_pro', lookup_key: 'quickshop_pro_monthly' } }] } };
const OTHER = { items: { data: [{ price: { id: 'price_other', lookup_key: 'quickpay_pro_monthly' } }] } };

function fakeStripe(subscriptions, { listError = null } = {}) {
  const calls = { retrieve: [], list: [] };
  return {
    calls,
    subscriptions: {
      retrieve: async (id) => {
        calls.retrieve.push(id);
        const sub = subscriptions.find((entry) => entry.id === id);
        if (!sub) throw Object.assign(new Error('No such subscription'), { code: 'resource_missing' });
        return sub;
      },
      list: async (params) => {
        calls.list.push(params);
        if (listError) throw listError;
        return { data: subscriptions.filter((entry) => entry.customer === params.customer) };
      },
    },
  };
}

function memoryUser(row) {
  const writes = [];
  const matches = (where) => Object.entries(where).every(([key, value]) => (row[key] ?? null) === value);
  return {
    row,
    writes,
    prisma: {
      user: {
        findUnique: async ({ where }) => (where.id === row.id ? { ...row } : null),
        updateMany: async ({ where, data }) => {
          if (!matches(where)) return { count: 0 };
          writes.push(data);
          Object.assign(row, data);
          return { count: 1 };
        },
      },
    },
  };
}

const lib = (prisma) => load('lib/account-deletion.js', { mocks: { '@/lib/prisma': { prisma } } });

const baseRow = () => ({
  id: 'user_bob',
  stripeCustomerId: 'cus_bob',
  stripeSubscriptionId: 'sub_b',
  stripeSubscriptionStatus: 'active',
  deletedAt: null,
});

test('an untracked past_due quickshop Pro subscription is tracked once the tracked one has ended', async () => {
  const mem = memoryUser({ ...baseRow(), stripeSubscriptionStatus: 'active' });
  const stripe = fakeStripe([
    { id: 'sub_b', customer: 'cus_bob', status: 'canceled', metadata: { userId: 'user_bob' }, ...PRO },
    { id: 'sub_a', customer: 'cus_bob', status: 'past_due', metadata: { userId: 'user_bob' }, ...PRO },
  ]);
  const { refreshSubscriptionStatus } = await lib(mem.prisma);
  await refreshSubscriptionStatus('user_bob', stripe);
  assert.equal(mem.row.stripeSubscriptionId, 'sub_a');
  assert.equal(mem.row.stripeSubscriptionStatus, 'past_due');
  assert.deepEqual(stripe.calls.list.map((params) => [params.customer, params.status]), [['cus_bob', 'all']]);
});

test('a live tracked subscription is only refreshed, the customer is not listed', async () => {
  const mem = memoryUser({ ...baseRow(), stripeSubscriptionStatus: 'active' });
  const stripe = fakeStripe([
    { id: 'sub_b', customer: 'cus_bob', status: 'past_due', ...PRO },
    { id: 'sub_a', customer: 'cus_bob', status: 'active', ...PRO },
  ]);
  const { refreshSubscriptionStatus } = await lib(mem.prisma);
  await refreshSubscriptionStatus('user_bob', stripe);
  assert.equal(mem.row.stripeSubscriptionId, 'sub_b');
  assert.equal(mem.row.stripeSubscriptionStatus, 'past_due');
  assert.equal(stripe.calls.list.length, 0);
});

test('an untracked account with a live Pro subscription on its customer gets it tracked', async () => {
  const mem = memoryUser({ ...baseRow(), stripeSubscriptionId: null, stripeSubscriptionStatus: null });
  const stripe = fakeStripe([{ id: 'sub_a', customer: 'cus_bob', status: 'unpaid', ...PRO }]);
  const { refreshSubscriptionStatus } = await lib(mem.prisma);
  await refreshSubscriptionStatus('user_bob', stripe);
  assert.equal(mem.row.stripeSubscriptionId, 'sub_a');
  assert.equal(mem.row.stripeSubscriptionStatus, 'unpaid');
});

test('ended and foreign subscriptions are not tracked, and a live quickpay plan on the shared customer is', async () => {
  const mem = memoryUser({ ...baseRow(), stripeSubscriptionId: null, stripeSubscriptionStatus: null });
  const stripe = fakeStripe([
    { id: 'sub_done', customer: 'cus_bob', status: 'canceled', ...PRO },
    { id: 'sub_expired', customer: 'cus_bob', status: 'incomplete_expired', ...PRO },
    { id: 'sub_foreign', customer: 'cus_bob', status: 'active', metadata: { userId: 'user_other' }, ...PRO },
    { id: 'sub_unrelated', customer: 'cus_bob', status: 'active', items: { data: [{ price: { id: 'price_x', lookup_key: 'something_else' } }] } },
  ]);
  const { refreshSubscriptionStatus } = await lib(mem.prisma);
  await refreshSubscriptionStatus('user_bob', stripe);
  assert.equal(mem.row.stripeSubscriptionId, null);
  assert.equal(mem.writes.length, 0);

  const shared = memoryUser({ ...baseRow(), stripeSubscriptionId: null, stripeSubscriptionStatus: null });
  await (await lib(shared.prisma)).refreshSubscriptionStatus('user_bob', fakeStripe([{ id: 'sub_other', customer: 'cus_bob', status: 'active', ...OTHER }]));
  assert.equal(shared.row.stripeSubscriptionId, 'sub_other');
});

test('a tracked id Stripe does not know keeps its live stored status and is not replaced', async () => {
  const mem = memoryUser({ ...baseRow(), stripeSubscriptionId: 'sub_elsewhere', stripeSubscriptionStatus: 'active' });
  const stripe = fakeStripe([{ id: 'sub_a', customer: 'cus_bob', status: 'active', ...PRO }]);
  const { refreshSubscriptionStatus } = await lib(mem.prisma);
  await refreshSubscriptionStatus('user_bob', stripe);
  assert.equal(mem.row.stripeSubscriptionId, 'sub_elsewhere');
  assert.equal(stripe.calls.list.length, 0);

  const ended = memoryUser({ ...baseRow(), stripeSubscriptionId: 'sub_gone', stripeSubscriptionStatus: 'canceled' });
  const second = fakeStripe([{ id: 'sub_a', customer: 'cus_bob', status: 'past_due', ...PRO }]);
  await (await lib(ended.prisma)).refreshSubscriptionStatus('user_bob', second);
  assert.equal(ended.row.stripeSubscriptionId, 'sub_a');
  assert.equal(ended.row.stripeSubscriptionStatus, 'past_due');
});

test('a Stripe failure is swallowed and nothing is written', async () => {
  const mem = memoryUser({ ...baseRow(), stripeSubscriptionId: null, stripeSubscriptionStatus: null });
  const stripe = fakeStripe([], { listError: new Error('api down') });
  const { refreshSubscriptionStatus } = await lib(mem.prisma);
  await refreshSubscriptionStatus('user_bob', stripe);
  assert.equal(mem.writes.length, 0);
});

const users = [];
let prisma;

before(async () => {
  if (!dbSkip) prisma = await testPrisma();
});

after(async () => {
  if (dbSkip) return;
  await dropUsers(prisma, users);
  await closePrisma();
});

async function deletionRoute(user, stripe) {
  return load('app/api/account/deletion/route.js', {
    env: { NEXTAUTH_URL: 'https://quickshop.example' },
    mocks: {
      '@/lib/prisma': { prisma: bridge(prisma) },
      '@/lib/api': {
        requireUser: async () => ({ user }),
        ok: (data, init) => Response.json({ error: false, ...data }, init),
        fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
      },
      '@/lib/stripe': { isStripeConfigured: () => true, getStripe: () => stripe },
      '@/lib/ratelimit': { rateLimit: async () => ({ ok: true }), tooMany: () => Response.json({}, { status: 429 }) },
    },
  });
}

function deletionPost(phrase, token) {
  const request = new Request('https://quickshop.example/api/account/deletion', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      host: 'quickshop.example',
      origin: 'https://quickshop.example',
      cookie: `__Secure-next-auth.session-token=${token}`,
    },
    body: JSON.stringify({ confirm: phrase }),
  });
  Object.defineProperty(request, 'nextUrl', { value: new URL(request.url) });
  return request;
}

test('deleting through quickshop is blocked by a live Pro subscription the account no longer tracks', { skip: dbSkip }, async () => {
  const customer = `cus_t${randomBytes(6).toString('hex')}`;
  const user = await makeUser(prisma, {
    discordUsername: 'bobdel',
    accountType: 'BASIC',
    stripeCustomerId: customer,
    stripeSubscriptionId: 'sub_b_canceled',
    stripeSubscriptionStatus: 'canceled',
  });
  users.push(user.id);
  const token = `tok_${randomBytes(8).toString('hex')}`;
  await prisma.session.create({ data: { sessionToken: token, userId: user.id, expires: new Date(Date.now() + 86_400_000) } });

  const stripe = fakeStripe([
    { id: 'sub_b_canceled', customer, status: 'canceled', metadata: { userId: user.id }, ...PRO },
    { id: 'sub_a_retrying', customer, status: 'past_due', metadata: { userId: user.id }, ...PRO },
  ]);
  const route = await deletionRoute(user, stripe);

  const before = await (await route.GET()).json();
  assert.deepEqual(before.blockers.map((blocker) => blocker.code), ['pro_subscription']);

  await prisma.user.update({ where: { id: user.id }, data: { stripeSubscriptionId: 'sub_b_canceled', stripeSubscriptionStatus: 'canceled' } });
  const response = await route.POST(deletionPost('DELETE bobdel', token));
  assert.equal(response.status, 409);
  assert.deepEqual((await response.json()).blockers.map((blocker) => blocker.code), ['pro_subscription']);
  const row = await prisma.user.findUnique({ where: { id: user.id } });
  assert.equal(row.deletedAt, null);
  assert.equal(row.stripeSubscriptionId, 'sub_a_retrying');
  assert.equal(row.stripeSubscriptionStatus, 'past_due');
});

test('with every subscription ended the quickshop deletion goes through', { skip: dbSkip }, async () => {
  const customer = `cus_t${randomBytes(6).toString('hex')}`;
  const user = await makeUser(prisma, {
    discordUsername: 'bobgone',
    accountType: 'BASIC',
    stripeCustomerId: customer,
    stripeSubscriptionId: 'sub_b_done',
    stripeSubscriptionStatus: 'canceled',
  });
  users.push(user.id);
  const token = `tok_${randomBytes(8).toString('hex')}`;
  await prisma.session.create({ data: { sessionToken: token, userId: user.id, expires: new Date(Date.now() + 86_400_000) } });
  const stripe = fakeStripe([
    { id: 'sub_b_done', customer, status: 'canceled', ...PRO },
    { id: 'sub_a_done', customer, status: 'incomplete_expired', ...PRO },
  ]);
  const route = await deletionRoute(user, stripe);
  const response = await route.POST(deletionPost('DELETE bobgone', token));
  assert.equal(response.status, 200, JSON.stringify(await response.clone().json()));
  const row = await prisma.user.findUnique({ where: { id: user.id } });
  assert.notEqual(row.deletedAt, null);
});
