import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';

import { bridge, closePrisma, dbSkip, dropUsers, makeUser, testPrisma } from './helpers/db.mjs';
import { jsonRequest, load, nextServer } from './helpers/load.mjs';

const ON = { LEGAL_V2_PUBLISHED: 'true' };
const content = await load('content/legal-v2/index.js');
const VERSION = content.currentVersion('terms');
const host = (value) => JSON.parse(JSON.stringify(value));
const api = (user) => ({
  requireUser: async () => (user ? { user } : { error: Response.json({ error: true, message: 'Not signed in' }, { status: 401 }) }),
  ok: (data, init) => Response.json({ error: false, ...data }, init),
  fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
});

function world() {
  const state = { acceptances: [], shops: [], stripe: [], reads: 0 };
  const prisma = {
    legalAcceptance: {
      findMany: async ({ where }) => {
        state.reads += 1;
        return state.acceptances
          .filter((row) => row.userId === where.userId && row.app === where.app && where.document.in.includes(row.document))
          .map(({ document, version }) => ({ document, version }));
      },
      createMany: async ({ data, skipDuplicates }) => {
        assert.equal(skipDuplicates, true);
        for (const row of data) {
          if (!state.acceptances.some((a) => a.userId === row.userId && a.app === row.app && a.document === row.document && a.version === row.version)) {
            state.acceptances.push({ ...row });
          }
        }
        return { count: data.length };
      },
    },
    account: { findMany: async ({ where }) => (where.userId === 'user_a' ? [{ providerAccountId: '123456789012345678' }] : []) },
    user: {
      updateMany: async () => ({ count: 1 }),
      findUnique: async () => ({ accountType: 'BASIC' }),
    },
    shop: {
      count: async () => 0,
      create: async ({ data }) => {
        state.shops.push(data);
        return { id: `shop_${state.shops.length}`, name: data.name, currency: data.currency };
      },
    },
    $executeRaw: async () => 0,
    $queryRaw: async () => [{ locked: true }],
  };
  prisma.$transaction = async (run) => run(prisma);
  const stripe = {
    isStripeConfigured: () => true,
    getBaseUrl: () => 'https://quickshop.test',
    getStripe: () => ({
      accountLinks: {
        create: async ({ account }) => {
          state.stripe.push(['link', account]);
          return { url: `https://connect.stripe.test/${account}` };
        },
      },
      customers: { create: async () => ({ id: 'cus_a' }) },
      subscriptions: { list: async () => ({ data: [] }) },
      checkout: {
        sessions: {
          list: async () => ({ data: [] }),
          create: async () => {
            state.stripe.push(['checkout']);
            return { url: 'https://checkout.stripe.test/pro' };
          },
        },
      },
    }),
  };
  return { state, prisma, stripe };
}

const USER = { id: 'user_a', email: 'a@example.test', name: 'A', accountType: 'BASIC', deletedAt: null };

async function routes(w, env, overrides = {}) {
  const prismaMock = { '@/lib/prisma': { prisma: w.prisma } };
  return {
    shops: await load('app/api/shops/route.js', { env, mocks: { ...prismaMock, '@/lib/api': api(USER), ...overrides } }),
    connect: await load('app/api/stripe/connect/route.js', {
      env,
      mocks: {
        ...prismaMock,
        'next/server': nextServer(),
        'next-auth': { getServerSession: async () => ({ user: { id: USER.id, email: USER.email, name: USER.name } }) },
        '@/lib/auth': { authOptions: {} },
        '@/lib/stripe': w.stripe,
        '@/lib/stripe-accounts': { getOrCreateAccount: async () => 'acct_a' },
        ...overrides,
      },
    }),
    pro: await load('app/api/subscription/checkout/route.js', {
      env,
      mocks: {
        ...prismaMock,
        '@/lib/api': api(USER),
        '@/lib/stripe': w.stripe,
        '@/lib/plan-billing': { ...(await load('lib/plan-billing.js')), planPriceId: async () => 'price_pro' },
        '@/lib/issuer': { ensureIssuerFooter: async () => false },
        ...overrides,
      },
    }),
  };
}

const calls = (r) => ({
  shop: () => r.shops.POST(jsonRequest('https://quickshop.test/api/shops', { body: { name: 'Shop', currency: 'USD' } })),
  connect: () => r.connect.POST(),
  pro: () => r.pro.POST(jsonRequest('https://quickshop.test/api/subscription/checkout', { body: {} })),
});
const NEEDS = { shop: ['terms', 'seller_terms', 'dpa'], connect: ['terms', 'seller_terms', 'dpa'], pro: ['terms', 'seller_terms'] };
const accept = (state, documents, version = VERSION, app = 'quickshop') => {
  for (const document of documents) state.acceptances.push({ userId: 'user_a', app, document, version });
};

test('with the flag off shop creation, Stripe onboarding and Pro checkout never ask for acceptance', async () => {
  const w = world();
  const r = await routes(w, {});
  for (const [name, call] of Object.entries(calls(r))) {
    const response = await call();
    assert.ok(response.status < 400, `${name} ${response.status}`);
  }
  assert.equal(w.state.reads, 0);
});

test('with the flag on each guarded route returns 409 legal_acceptance_required until the current versions are accepted', async () => {
  for (const [name, needs] of Object.entries(NEEDS)) {
    const w = world();
    const r = await routes(w, ON);
    const blocked = await calls(r)[name]();
    assert.equal(blocked.status, 409, name);
    const body = await blocked.json();
    assert.equal(body.code, 'legal_acceptance_required');
    assert.equal(body.error, true);
    assert.deepEqual(body.documents.map((d) => d.id), needs);
    assert.ok(body.documents.every((d) => d.version === VERSION && d.url.startsWith('/')));
    assert.equal(w.state.shops.length + w.state.stripe.length, 0);

    accept(w.state, needs, '2020-01-01');
    accept(w.state, needs, VERSION, 'quickpay');
    assert.equal((await calls(r)[name]()).status, 409, `${name} old version or other app`);

    accept(w.state, needs);
    const allowed = await calls(r)[name]();
    assert.ok(allowed.status < 400, `${name} ${allowed.status}`);
  }
});

test('a new document version needs a new acceptance', async () => {
  const w = world();
  accept(w.state, ['terms', 'seller_terms', 'dpa']);
  const bumped = { ...content, currentVersion: (id) => (id === 'dpa' ? '2027-02-01' : content.currentVersion(id)) };
  const legal = await load('lib/legal.js', { env: ON, mocks: { '@/lib/prisma': { prisma: w.prisma }, '@/content/legal-v2': bumped } });
  const gate = await legal.legalGate('user_a', ['terms', 'seller_terms', 'dpa']);
  assert.equal(gate.status, 409);
  assert.deepEqual((await gate.json()).documents.map((d) => [d.id, d.version]), [['dpa', '2027-02-01']]);
  await legal.recordAcceptances('user_a', ['dpa']);
  assert.deepEqual(host(w.state.acceptances.at(-1)), { userId: 'user_a', app: 'quickshop', document: 'dpa', version: '2027-02-01' });
  assert.equal(await legal.legalGate('user_a', ['terms', 'seller_terms', 'dpa']), null);
});

async function acceptRoute(w, env = ON, { user = USER, limitOk = true } = {}) {
  const limits = [];
  const route = await load('app/api/legal/accept/route.js', {
    env,
    mocks: {
      '@/lib/prisma': { prisma: w.prisma },
      '@/lib/api': api(user),
      '@/lib/ratelimit': {
        rateLimit: async (...args) => {
          limits.push(args);
          return { ok: limitOk, retryAfter: 60 };
        },
        tooMany: (retryAfter) => Response.json({ error: true }, { status: 429, headers: { 'Retry-After': String(retryAfter) } }),
      },
    },
  });
  return { route, limits };
}

const acceptRequest = (body, headers = { origin: 'https://quickshop.test', host: 'quickshop.test' }) =>
  jsonRequest('https://quickshop.test/api/legal/accept', { body, headers });
const all = () => ['terms', 'seller_terms', 'dpa'].map((id) => ({ id, version: VERSION }));

test('the accept endpoint stores the current versions for the session user, once', async () => {
  const w = world();
  const { route, limits } = await acceptRoute(w);
  const response = await route.POST(acceptRequest({ documents: all() }));
  assert.equal(response.status, 200);
  assert.equal((await route.POST(acceptRequest({ documents: all(), userId: 'user_b' }))).status, 200);
  assert.deepEqual(host(w.state.acceptances), ['terms', 'seller_terms', 'dpa'].map((document) => ({ userId: 'user_a', app: 'quickshop', document, version: VERSION })));
  assert.deepEqual(host(limits[0]), ['legal-accept:user_a', 20, 3600, { failClosed: true }]);
});

test('the accept endpoint validates input, versions, origin, session, rate limit and the flag', async () => {
  const w = world();
  const { route } = await acceptRoute(w);
  for (const body of [
    'nope',
    {},
    { documents: [] },
    { documents: [{ id: 'privacy', version: VERSION }] },
    { documents: [{ id: 'terms', version: '' }] },
    { documents: [{ id: 'terms', version: 'v'.repeat(40) }] },
    { documents: [{ id: 'terms', version: VERSION }, { id: 'terms', version: VERSION }] },
    { documents: [...all(), { id: 'dpa', version: VERSION }] },
  ]) {
    assert.equal((await route.POST(acceptRequest(body))).status, 400, JSON.stringify(body));
  }
  const stale = await route.POST(acceptRequest({ documents: [{ id: 'seller_terms', version: '2025-01-01' }] }));
  assert.equal(stale.status, 409);
  assert.equal((await stale.json()).code, 'legal_version_changed');

  assert.equal((await route.POST(acceptRequest({ documents: all() }, { origin: 'https://evil.example', host: 'quickshop.test' }))).status, 403);
  assert.equal((await route.POST(acceptRequest({ documents: all() }, { 'sec-fetch-site': 'cross-site' }))).status, 403);
  assert.equal((await (await acceptRoute(w, ON, { user: null })).route.POST(acceptRequest({ documents: all() }))).status, 401);
  assert.equal((await (await acceptRoute(w, ON, { limitOk: false })).route.POST(acceptRequest({ documents: all() }))).status, 429);
  assert.equal((await (await acceptRoute(w, {})).route.POST(acceptRequest({ documents: all() }))).status, 404);
  assert.equal(w.state.acceptances.length, 0);
});

test('reading, exporting and deleting the account are never gated', async () => {
  for (const path of [
    'app/api/account/export/route.js',
    'app/api/account/deletion/route.js',
    'app/api/account/stats/route.js',
    'lib/account-deletion.js',
    'app/api/stripe/status/route.js',
    'app/api/stripe/dashboard/route.js',
    'app/api/subscription/portal/route.js',
    'app/api/orders/route.js',
  ]) {
    const source = await readFile(new URL(`../src/${path}`, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /@\/lib\/legal|legalGate/, path);
  }
});

let prisma;
const users = [];

before(async () => {
  if (!dbSkip) prisma = await testPrisma();
});

after(async () => {
  if (dbSkip) return;
  await prisma.legalAcceptance.deleteMany({ where: { userId: { in: users } } });
  await prisma.$executeRawUnsafe('DELETE FROM "quicksystems"."rate_limits" WHERE "key" = ANY($1)', users.map((id) => `legal-accept:${id}`));
  await prisma.shop.deleteMany({ where: { ownerId: { in: users } } });
  await dropUsers(prisma, users);
  await closePrisma();
});

test('against the database a seller is blocked, accepts and then creates a shop, and the rows are kept per version', { skip: dbSkip }, async () => {
  const user = await makeUser(prisma);
  users.push(user.id);
  const mocks = (current) => ({ '@/lib/prisma': { prisma: bridge(prisma) }, '@/lib/api': api(current) });
  const shops = await load('app/api/shops/route.js', { env: ON, mocks: mocks(user) });
  const create = () => shops.POST(jsonRequest('https://quickshop.test/api/shops', { body: { name: 'Legal shop', currency: 'USD' } }));
  assert.equal((await create()).status, 409);
  assert.equal(await prisma.shop.count({ where: { ownerId: user.id } }), 0);

  const accepted = await load('app/api/legal/accept/route.js', { env: ON, mocks: mocks(user) });
  const response = await accepted.POST(acceptRequest({ documents: all() }));
  assert.equal(response.status, 200);
  assert.equal((await accepted.POST(acceptRequest({ documents: all() }))).status, 200);
  const rows = await prisma.legalAcceptance.findMany({ where: { userId: user.id }, orderBy: { document: 'asc' } });
  assert.deepEqual(rows.map((r) => [r.app, r.document, r.version]), [['quickshop', 'dpa', VERSION], ['quickshop', 'seller_terms', VERSION], ['quickshop', 'terms', VERSION]]);

  assert.equal((await create()).status, 201);
  assert.equal(await prisma.shop.count({ where: { ownerId: user.id } }), 1);
});

test('the dashboard banner asks only sellers who accepted an older version, and only with the flag on', async () => {
  const w = world();
  accept(w.state, ['terms', 'seller_terms', 'dpa']);
  const bumped = { ...content, currentVersion: (id) => (id === 'dpa' ? '2027-02-01' : content.currentVersion(id)) };
  const legal = await load('lib/legal.js', { env: ON, mocks: { '@/lib/prisma': { prisma: w.prisma }, '@/content/legal-v2': bumped } });
  assert.deepEqual(host((await legal.reacceptanceNeeded('user_a')).map((doc) => [doc.id, doc.version])), [['dpa', '2027-02-01']]);
  assert.deepEqual(host(await legal.reacceptanceNeeded('user_b')), []);
  const off = await load('lib/legal.js', { env: {}, mocks: { '@/lib/prisma': { prisma: w.prisma }, '@/content/legal-v2': bumped } });
  const reads = w.state.reads;
  assert.deepEqual(host(await off.reacceptanceNeeded('user_a')), []);
  assert.equal(w.state.reads, reads);
  await legal.recordAcceptances('user_a', ['dpa']);
  assert.deepEqual(host(await legal.reacceptanceNeeded('user_a')), []);

  const { readFile } = await import('node:fs/promises');
  const layout = await readFile(new URL('../src/app/app/layout.js', import.meta.url), 'utf8');
  assert.match(layout, /reacceptanceNeeded\(user\.id\)/);
  assert.match(layout, /<LegalReacceptBanner documents=\{legal\} \/>/);
  const banner = await readFile(new URL('../src/components/legal/LegalReacceptBanner.js', import.meta.url), 'utf8');
  assert.equal(banner, await readFile(new URL('../../quickpay/src/components/legal/LegalReacceptBanner.js', import.meta.url), 'utf8'));
  assert.match(banner, /requestLegalAcceptance\(documents\)/);
});
