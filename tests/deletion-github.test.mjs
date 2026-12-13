import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { load } from './helpers/load.mjs';

const USER = { id: 'user_gh', email: 'gh@example.test', discordUsername: 'gh', accountType: 'BASIC', stripeAccountId: null, deletedAt: null };
const PHRASE = 'DELETE gh';
const TOKEN = 'gho_deletiontesttoken123';
const ENV = {
  GITHUB_OAUTH_CLIENT_ID: 'Iv1.testclient',
  GITHUB_OAUTH_CLIENT_SECRET: 'client-secret-value',
  GITHUB_OAUTH_REDIRECT_URI: 'https://quickshop.example/api/github/callback',
  NEXTAUTH_SECRET: 'nextauth-secret-for-tests-only',
  NEXTAUTH_URL: 'https://quickshop.example',
  THEME_TOKEN_KEY: randomBytes(32).toString('base64'),
};

async function sealed(env = ENV) {
  const connection = await load('lib/github-connection.js', { env });
  return connection.sealToken(USER.id, TOKEN, env);
}

async function deletion({ connection = null, github = { status: 204 }, executeResult = { status: 'ok', deletionId: 'adel_1' }, env = ENV } = {}) {
  const order = [];
  const logs = [];
  const rows = connection ? [{ ...connection }] : [];
  const prisma = {
    account: { findMany: async () => [] },
    githubConnection: {
      findUnique: async ({ where }) => rows.find((row) => row.userId === where.userId) ?? null,
      updateMany: async ({ where, data }) => {
        order.push('mark_revoked');
        for (const row of rows) if (row.userId === where.userId && row.revokedAt === null) Object.assign(row, data);
        return { count: 1 };
      },
    },
    $queryRaw: async (strings, ...values) => {
      const sql = strings.join('?');
      if (sql.includes('FROM "quicksystems"."sessions"')) return [{ recent: true }];
      if (sql.includes('account_deletion_blockers')) return [{ blockers: [] }];
      if (sql.includes('account_deletion_execute')) {
        order.push('execute');
        return [{ result: executeResult }];
      }
      if (sql.includes('account_deletion_record_failure')) return [{ id: 'adel_failed' }];
      if (sql.includes('"quicksystems"."role_subscriptions"')) return [];
      throw new Error(`unexpected sql ${sql} ${values.length}`);
    },
  };
  const calls = [];
  const capture = (...args) => logs.push(args.map(String).join(' '));
  const mod = await load('app/api/account/deletion/route.js', {
    env,
    globals: {
      console: { error: capture, warn: capture, log: capture, info: capture },
      fetch: async (url, init) => {
        const target = String(url);
        if (target.startsWith('https://api.github.com/')) {
          order.push('github');
          calls.push({ url: target, init });
          if (github.throws) throw new Error('offline');
          return new Response(null, { status: github.status });
        }
        return new Response('{}', { status: 200 });
      },
    },
    mocks: {
      '@/lib/api': {
        requireUser: async () => ({ user: USER }),
        ok: (data, init) => Response.json({ error: false, ...data }, init),
        fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
      },
      '@/lib/prisma': { prisma },
      '@/lib/stripe': { isStripeConfigured: () => false, getStripe: () => null },
      '@/lib/ratelimit': { rateLimit: async () => ({ ok: true }), tooMany: () => Response.json({}, { status: 429 }) },
    },
  });
  const request = new Request('https://quickshop.example/api/account/deletion', {
    method: 'POST',
    headers: { 'content-type': 'application/json', host: 'quickshop.example', origin: 'https://quickshop.example', cookie: '__Secure-next-auth.session-token=tok' },
    body: JSON.stringify({ confirm: PHRASE }),
  });
  Object.defineProperty(request, 'nextUrl', { value: new URL(request.url) });
  const response = await mod.POST(request);
  return { response, body: await response.json(), order, calls, logs, rows };
}

const row = async (extra = {}) => ({
  userId: USER.id, githubUserId: '42', githubLogin: 'gh-dev', scopes: 'public_repo', createdAt: new Date(), updatedAt: new Date(), revokedAt: null,
  ...(await sealed()), ...extra,
});

test('deleting an account revokes the GitHub grant only after the SQL deletion succeeded', async () => {
  const run = await deletion({ connection: await row() });
  assert.equal(run.response.status, 200);
  assert.equal(run.body.github, 'revoked');
  assert.deepEqual(run.order, ['execute', 'github']);
  const [call] = run.calls;
  assert.equal(call.url, `https://api.github.com/applications/${ENV.GITHUB_OAUTH_CLIENT_ID}/grant`);
  assert.equal(call.init.method, 'DELETE');
  assert.equal(call.init.headers.Authorization, `Basic ${Buffer.from(`${ENV.GITHUB_OAUTH_CLIENT_ID}:${ENV.GITHUB_OAUTH_CLIENT_SECRET}`).toString('base64')}`);
  assert.deepEqual(JSON.parse(call.init.body), { access_token: TOKEN });
  assert.ok(!JSON.stringify(run.body).includes(TOKEN));
  for (const line of run.logs) assert.ok(!line.includes(TOKEN));
});

test('a blocked or failed deletion never revokes the GitHub grant', async () => {
  const blocked = await deletion({ connection: await row(), executeResult: { status: 'blocked', blockers: [{ code: 'shops' }] } });
  assert.equal(blocked.response.status, 409);
  assert.deepEqual(blocked.order, ['execute']);
  assert.equal(blocked.calls.length, 0);
  assert.equal(blocked.rows[0].revokedAt, null);
});

test('a GitHub failure never blocks the account deletion', async () => {
  for (const [github, attempts] of [[{ status: 500 }, 3], [{ status: 401 }, 1], [{ throws: true }, 3]]) {
    const run = await deletion({ connection: await row(), github });
    assert.equal(run.response.status, 200, JSON.stringify(github));
    assert.equal(run.body.deleted, true);
    assert.equal(run.body.github, 'failed');
    assert.deepEqual(run.order, ['execute', ...Array(attempts).fill('github')]);
    assert.ok(run.logs.some((line) => line.includes(`after ${attempts} attempt`)));
    for (const line of run.logs) assert.ok(!line.includes(USER.id));
    for (const line of run.logs) assert.ok(!line.includes(TOKEN));
  }
  const unreadable = await deletion({ connection: await row({ tokenTag: Buffer.alloc(16).toString('base64') }) });
  assert.equal(unreadable.body.deleted, true);
  assert.equal(unreadable.body.github, 'failed');
  assert.deepEqual(unreadable.order, ['execute']);

  const unconfigured = await deletion({ connection: await row(), env: { ...ENV, GITHUB_OAUTH_CLIENT_SECRET: '' } });
  assert.equal(unconfigured.body.deleted, true);
  assert.equal(unconfigured.body.github, 'failed');
  assert.deepEqual(unconfigured.order, ['execute']);
});

test('accounts without a live GitHub connection are deleted without calling GitHub', async () => {
  const none = await deletion();
  assert.equal(none.body.github, 'none');
  assert.deepEqual(none.order, ['execute']);
  const revoked = await deletion({ connection: await row({ revokedAt: new Date() }) });
  assert.equal(revoked.body.github, 'already_revoked');
  assert.deepEqual(revoked.order, ['execute']);
});

test('both apps share one byte identical revoke helper and call it after executeDeletion', async () => {
  const disconnect = await readFile(new URL('../src/app/api/github/disconnect/route.js', import.meta.url), 'utf8');
  const route = await readFile(new URL('../src/app/api/account/deletion/route.js', import.meta.url), 'utf8');
  assert.match(disconnect, /await revokeGithubGrant\(row\)/);
  assert.ok(route.indexOf('prepareGithubRevoke(prisma, user.id)') < route.indexOf('executeDeletion(user.id, VIA,'));
  assert.ok(route.indexOf('executeDeletion(user.id, VIA,') < route.indexOf('finishGithubRevoke(githubRevoke)'));
  assert.ok(route.indexOf('deletionBlockers(user.id);\n  if (blockers.length)') < route.indexOf('prepareGithubRevoke(prisma, user.id)'));
  for (const file of ['github-revoke.js', 'secret-box.js']) {
    const mine = await readFile(new URL(`../src/lib/${file}`, import.meta.url), 'utf8');
    const other = await readFile(new URL(`../../quickpay/src/lib/${file}`, import.meta.url), 'utf8').catch(() => null);
    if (other !== null) assert.equal(other, mine, file);
  }
});
