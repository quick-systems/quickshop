import assert from 'node:assert/strict';
import { test } from 'node:test';

import { load, nextServer } from './helpers/load.mjs';

const USER = { id: 'user_bob', email: 'bob@example.test', discordUsername: 'bob', accountType: 'BASIC', stripeAccountId: 'acct_bob', deletedAt: null };
const PHRASE = 'DELETE bob';
const MINUTE = 60_000;
const ENV = {
  DISCORD_CLIENT_ID: 'qs_id',
  DISCORD_CLIENT_SECRET: 'qs_secret',
  QUICKPAY_DISCORD_CLIENT_ID: 'qp_id',
  QUICKPAY_DISCORD_CLIENT_SECRET: 'qp_secret',
  NEXTAUTH_URL: 'https://quickshop.example',
};

const api = (user) => ({
  requireUser: async () => (user ? { user } : { error: Response.json({ error: true, message: 'Not signed in' }, { status: 401 }) }),
  ok: (data, init) => Response.json({ error: false, ...data }, init),
  fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
});

async function route({
  user = USER,
  sessionRow = { userId: USER.id, createdAt: new Date(Date.now() - MINUTE) },
  blockers = [],
  executeResult = { status: 'ok', deletionId: 'adel_1' },
  executeError = null,
  accounts = [{ access_token: 'at_shop', refresh_token: 'rt_shop', scope: 'identify email' }],
  fetchImpl,
  limitOk = true,
  env = ENV,
} = {}) {
  const calls = { sql: [], fetch: [], limits: [], stripe: [] };
  const prisma = {
    account: { findMany: async () => accounts },
    $queryRaw: async (strings, ...values) => {
      const sql = strings.join('?');
      calls.sql.push({ sql, values });
      if (sql.includes('FROM "quicksystems"."sessions"')) {
        if (values[0] !== 'tok_current' || !sessionRow || sessionRow.userId !== values[1]) return [];
        const age = Date.now() - new Date(sessionRow.createdAt).getTime();
        return [{ recent: age < 10 * MINUTE && age > -MINUTE }];
      }
      if (sql.includes('account_deletion_blockers')) return [{ blockers }];
      if (sql.includes('account_deletion_execute')) {
        if (executeError) throw executeError;
        return [{ result: executeResult }];
      }
      if (sql.includes('account_deletion_record_failure')) return [{ id: 'adel_failed' }];
      if (sql.includes('UPDATE "quicksystems"."account_deletions"')) return [{ id: values[1] }];
      if (sql.includes('"quicksystems"."role_subscriptions"')) return [];
      throw new Error(`unexpected sql ${sql}`);
    },
  };
  const mod = await load('app/api/account/deletion/route.js', {
    env,
    globals: {
      fetch: async (url, init) => {
        calls.fetch.push({ url, init });
        if (fetchImpl) return fetchImpl(url, init);
        return new Response('{}', { status: 200 });
      },
    },
    mocks: {
      '@/lib/api': api(user),
      '@/lib/prisma': { prisma },
      '@/lib/stripe': {
        isStripeConfigured: () => true,
        getStripe: () => ({ accounts: { update: async (accountId, params) => { calls.stripe.push({ accountId, params }); return {}; } } }),
      },
      '@/lib/ratelimit': {
        rateLimit: async (key, limit, windowSec, opts) => {
          calls.limits.push({ key, limit, windowSec, opts });
          return limitOk ? { ok: true } : { ok: false, retryAfter: 30 };
        },
        tooMany: (retryAfter) => Response.json({ error: true }, { status: 429, headers: { 'Retry-After': String(retryAfter) } }),
      },
    },
  });
  return { mod, calls, prisma };
}

function post(body, { origin = 'https://quickshop.example', cookie = '__Secure-next-auth.session-token=tok_current', fetchSite } = {}) {
  const headers = { 'content-type': 'application/json', host: 'quickshop.example' };
  if (origin) headers.origin = origin;
  if (cookie) headers.cookie = cookie;
  if (fetchSite) headers['sec-fetch-site'] = fetchSite;
  const request = new Request('https://quickshop.example/api/account/deletion', {
    method: 'POST',
    headers,
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  Object.defineProperty(request, 'nextUrl', { value: new URL(request.url) });
  return request;
}

const executed = (calls) => calls.sql.filter((entry) => entry.sql.includes('account_deletion_execute'));
const revocations = (calls) => calls.sql.filter((entry) => entry.sql.includes('UPDATE "quicksystems"."account_deletions"'));

test('cross-site deletion requests are refused before anything else runs', async () => {
  for (const options of [{ origin: 'https://evil.example' }, { origin: 'null' }, { origin: null }, { origin: null, fetchSite: 'cross-site' }]) {
    const { mod, calls } = await route();
    const response = await mod.POST(post({ confirm: PHRASE }, options));
    assert.equal(response.status, 403, JSON.stringify(options));
    assert.equal(calls.limits.length, 0);
    assert.equal(executed(calls).length, 0);
  }
  const sameSite = await route();
  assert.equal((await sameSite.mod.POST(post({ confirm: PHRASE }, { origin: null, fetchSite: 'same-origin' }))).status, 200);
});

test('deletion requires a signed-in account', async () => {
  const { mod, calls } = await route({ user: null });
  assert.equal((await mod.POST(post({ confirm: PHRASE }))).status, 401);
  assert.equal((await mod.GET()).status, 401);
  assert.equal(executed(calls).length, 0);
});

test('GET returns the blockers and the confirmation phrase', async () => {
  const blockers = [{ code: 'guild_payouts', items: [{ id: '1', name: 'Server' }] }];
  const { mod } = await route({ blockers });
  assert.deepEqual(await (await mod.GET()).json(), { error: false, blockers, warnings: [], phrase: PHRASE });
});

test('only the exact phrase is accepted', async () => {
  for (const body of [{ confirm: 'DELETE' }, { confirm: 'DELETE BOB' }, { confirm: null }, {}, 'garbage']) {
    const { mod, calls } = await route();
    assert.equal((await mod.POST(post(body))).status, 422, JSON.stringify(body));
    assert.equal(executed(calls).length, 0);
  }
});

test('an old login must be refreshed before deleting', async () => {
  const stale = await route({ sessionRow: { userId: USER.id, createdAt: new Date(Date.now() - 30 * MINUTE) } });
  const response = await stale.mod.POST(post({ confirm: PHRASE }));
  assert.equal(response.status, 403);
  assert.equal((await response.json()).reauth, true);
  assert.equal(executed(stale.calls).length, 0);

  const foreign = await route({ sessionRow: { userId: 'user_other', createdAt: new Date() } });
  assert.equal((await foreign.mod.POST(post({ confirm: PHRASE }))).status, 403);

  const noCookie = await route();
  assert.equal((await noCookie.mod.POST(post({ confirm: PHRASE }, { cookie: null }))).status, 403);
});

test('blockers refuse the deletion and nothing is revoked', async () => {
  const blockers = [{ code: 'shops', items: [{ id: 'shop_1', name: 'Mine' }] }];
  const { mod, calls } = await route({ blockers });
  const response = await mod.POST(post({ confirm: PHRASE }));
  assert.equal(response.status, 409);
  assert.deepEqual((await response.json()).blockers, blockers);
  assert.equal(calls.fetch.length, 0);
  assert.equal(executed(calls).length, 0);
});

test('a confirmed deletion revokes with the issuing app and runs the shared SQL function as quickshop', async () => {
  const { mod, calls } = await route({
    accounts: [
      { access_token: 'at_shop', refresh_token: 'rt_shop', scope: 'identify email' },
      { access_token: 'at_pay', refresh_token: 'rt_pay', scope: 'guilds identify email guilds.members.read' },
    ],
  });
  const response = await mod.POST(post({ confirm: PHRASE }));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).deleted, true);
  assert.deepEqual(calls.fetch.map((call) => call.init.headers.Authorization), [`Basic ${btoa('qs_id:qs_secret')}`, `Basic ${btoa('qp_id:qp_secret')}`]);
  assert.ok(calls.fetch.every((call) => call.url === 'https://discord.com/api/oauth2/token/revoke'));
  const [call] = executed(calls);
  assert.deepEqual(call.values.slice(0, 2), [USER.id, 'quickshop']);
  assert.equal(JSON.parse(call.values[2]).status, 'pending');
  const [recorded] = revocations(calls);
  assert.ok(calls.sql.indexOf(call) < calls.sql.indexOf(recorded));
  assert.deepEqual(JSON.parse(recorded.values[0]).results.map((result) => [result.app, result.status]), [['quickshop', 'revoked'], ['quickpay', 'revoked']]);
  assert.equal(JSON.stringify(calls.sql).includes('rt_shop'), false);
  assert.deepEqual(calls.limits.map((limit) => [limit.key, limit.opts?.failClosed]), [[`account-deletion:${USER.id}`, true]]);
  assert.deepEqual(JSON.parse(JSON.stringify(calls.stripe)), [{ accountId: 'acct_bob', params: { metadata: { quickpay_user: '', quickshop_user: '' } } }]);
});

test('Discord being down or rejecting the token never blocks the deletion', async () => {
  for (const fetchImpl of [async () => { throw new Error('ECONNRESET'); }, async () => new Response('', { status: 500 })]) {
    const { mod, calls } = await route({ fetchImpl });
    assert.equal((await mod.POST(post({ confirm: PHRASE }))).status, 200);
    assert.equal(JSON.parse(revocations(calls)[0].values[0]).results[0].status, 'failed');
  }
  const unconfigured = await route({ env: { NEXTAUTH_URL: ENV.NEXTAUTH_URL } });
  assert.equal((await unconfigured.mod.POST(post({ confirm: PHRASE }))).status, 200);
  assert.equal(unconfigured.calls.fetch.length, 0);
});

test('Discord tokens are revoked only after the deletion succeeded, never when it is blocked or fails', async () => {
  const blocked = await route({ executeResult: { status: 'blocked', blockers: [{ code: 'shops' }] } });
  assert.equal((await blocked.mod.POST(post({ confirm: PHRASE }))).status, 409);
  assert.equal(blocked.calls.fetch.length, 0);
  assert.equal(revocations(blocked.calls).length, 0);

  const failed = await route({ executeError: new Error('could not serialize access') });
  assert.equal((await failed.mod.POST(post({ confirm: PHRASE }))).status, 500);
  assert.equal(failed.calls.fetch.length, 0);
  assert.equal(failed.calls.sql.find((entry) => entry.sql.includes('account_deletion_record_failure')).values[3], 'null');
});

test('running the deletion again is a no-op success', async () => {
  const { mod } = await route({ executeResult: { status: 'already_deleted' } });
  const response = await mod.POST(post({ confirm: PHRASE }));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).status, 'already_deleted');
});

test('a failed transaction is recorded and reported as retryable', async () => {
  const { mod, calls } = await route({ executeError: new Error('could not serialize access') });
  assert.equal((await mod.POST(post({ confirm: PHRASE }))).status, 500);
  const failure = calls.sql.find((entry) => entry.sql.includes('account_deletion_record_failure'));
  assert.deepEqual(failure.values.slice(0, 3), [USER.id, 'quickshop', 'could not serialize access']);
});

test('deletion attempts are rate limited per account', async () => {
  const { mod, calls } = await route({ limitOk: false });
  assert.equal((await mod.POST(post({ confirm: PHRASE }))).status, 429);
  assert.equal(executed(calls).length, 0);
});

test('deleted or deleting accounts cannot sign in and their sessions are rejected', async () => {
  const closed = { deletedAt: new Date(), deletionRequestedAt: new Date() };
  const sessions = new Map([
    ['tok_closed', { session: {}, user: { id: 'user_gone', ...closed } }],
    ['tok_open', { session: {}, user: { id: 'user_ok', deletedAt: null, deletionRequestedAt: null } }],
  ]);
  const mod = await load('lib/auth.js', {
    mocks: {
      'next-auth/providers/discord': { default: (options) => ({ id: 'discord', options }) },
      '@next-auth/prisma-adapter': { PrismaAdapter: () => ({ getSessionAndUser: async (token) => sessions.get(token) ?? null }) },
      '@/lib/prisma': {
        prisma: {
          account: {
            findUnique: async ({ where }) => (where.provider_providerAccountId.providerAccountId === '111' ? { id: 'acc', user: closed } : null),
          },
          $queryRaw: async (strings, email) => (email === 'gone@example.test' ? [{ id: 'user_gone' }] : []),
          user: {
            findUnique: async ({ where }) =>
              where.email === 'gone@example.test' || where.id === 'user_gone'
                ? { id: 'user_gone', accounts: [], credentials: [], sessions: [], ...closed }
                : null,
          },
        },
      },
      '@/lib/mail': { sendMail: async () => {}, isMailConfigured: () => false },
      '@/lib/email-templates': { renderWelcome: () => '' },
      '@/lib/stripe': { getBaseUrl: () => 'http://localhost' },
    },
  });
  const signIn = (id, profile) => mod.authOptions.callbacks.signIn({ account: { provider: 'discord', providerAccountId: id }, profile });
  assert.notEqual(await signIn('111', { email: 'x@example.test', verified: true }), true);
  assert.notEqual(await signIn('999', { email: 'gone@example.test', verified: true }), true);
  assert.equal(await signIn('999', { email: 'fresh@example.test', verified: true }), true);
  assert.equal(await mod.authOptions.adapter.getSessionAndUser('tok_closed'), null);
  assert.equal((await mod.authOptions.adapter.getSessionAndUser('tok_open')).user.id, 'user_ok');
});

test('requireUser rejects a tombstoned account', async () => {
  const mod = await load('lib/api.js', {
    mocks: {
      'next-auth': { getServerSession: async () => ({ user: { id: 'user_gone' } }) },
      'next/server': nextServer(),
      '@/lib/auth': { authOptions: {} },
      '@/lib/prisma': { prisma: { user: { findUnique: async () => ({ id: 'user_gone', deletedAt: new Date() }) } } },
      '@/lib/shop-access': { findManageableShop: async () => null, findOwnedShop: async () => null },
    },
  });
  const { error } = await mod.requireUser();
  assert.equal(error.status, 401);
});

test('the data export mails the data of both apps from the shared SQL function', async () => {
  const sent = [];
  const exported = {
    account: { id: USER.id, email: USER.email, name: 'Bob' },
    shops: [{ id: 'shop_1', name: 'Mine', products: [{}], orders: [{}, {}], promoCodes: [], vouchers: [], categories: [] }],
    credentials: [],
    withdrawals: [],
    sales: [{ id: 'sale_1' }],
    guilds: [],
  };
  const mod = await load('app/api/account/export/route.js', {
    env: { SMTP_HOST: 'smtp.example', SMTP_USER: 'u', SMTP_PASSWORD: 'p' },
    mocks: {
      nodemailer: { default: { createTransport: () => ({ sendMail: async (mail) => sent.push(mail) }) } },
      '@/lib/api': api(USER),
      '@/lib/ratelimit': { rateLimit: async () => ({ ok: true }), tooMany: () => null },
      '@/lib/utils': { escapeHtml: (value) => String(value ?? '') },
      '@/lib/prisma': { prisma: { $queryRaw: async (strings) => (strings.join('?').includes('account_data_export') ? [{ data: exported }] : []) } },
    },
  });
  const response = await mod.POST();
  assert.equal(response.status, 200);
  const attachment = JSON.parse(sent[0].attachments[0].content);
  assert.equal(attachment.sales[0].id, 'sale_1');
  assert.equal(attachment.totals.orders, 2);
  assert.equal(attachment.account.plan, 'Free');
});
