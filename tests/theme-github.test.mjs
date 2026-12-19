import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';

import { jsonRequest, load } from './helpers/load.mjs';
import { bridge, closePrisma, dbSkip, dropUsers, makeUser, testPrisma } from './helpers/db.mjs';

const OWNER = { id: 'user_owner', accountType: 'BASIC' };
const OTHER = { id: 'user_other', accountType: 'BASIC' };
const ADMIN = { id: 'user_admin', accountType: 'BASIC' };
const ORIGIN = 'http://localhost';
const UPSTREAM = 'quick-systems/quickshop-themes';
const TOKEN = 'gho_FAKEtokenValue0123456789abcdefABCDEF';
const KEY = randomBytes(32).toString('base64');
const ENV = {
  THEME_SUBMISSIONS_ENABLED: '1',
  GITHUB_OAUTH_CLIENT_ID: 'Iv1.testclient',
  GITHUB_OAUTH_CLIENT_SECRET: 'client-secret-value',
  GITHUB_OAUTH_REDIRECT_URI: 'https://quickshop.example/api/github/callback',
  NEXTAUTH_SECRET: 'nextauth-secret-for-tests-only',
  NEXTAUTH_URL: 'https://quickshop.example',
  THEME_TOKEN_KEY: KEY,
  ADMIN_THEME_USER_IDS: ADMIN.id,
};

const SHA = (c) => c.repeat(40);
const BASE_SHA = SHA('a');
const BASE_TREE = SHA('b');
const NEW_TREE = SHA('d');
const HEAD_SHA = SHA('e');

const box = await load('lib/secret-box.js');
const oauth = await load('lib/github-oauth.js');
const schema = await load('lib/theme-schema.js');
const subs = await load('lib/theme-submissions.js');
const sync = await load('lib/theme-sync.js', { mocks: { '@/lib/prisma': { prisma: {} } } });

function fakeGithub({ login = 'octo', scopes = 'public_repo', forkPolls = 1, overrides = {} } = {}) {
  const calls = [];
  const state = {
    polls: 0,
    pull: { number: 42, state: 'open', merged: false, merged_at: null, head: { sha: HEAD_SHA }, html_url: `https://github.com/${UPSTREAM}/pull/42` },
  };
  const fork = `${login}/quickshop-themes`;
  const json = (status, body, headers = {}) =>
    new Response(body === null ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
  async function fetch(url, init = {}) {
    const u = new URL(url);
    const method = init.method ?? 'GET';
    const key = `${method} ${u.host}${u.pathname}`;
    const body = init.body ? JSON.parse(init.body) : undefined;
    calls.push({ key, headers: { ...(init.headers ?? {}) }, body });
    if (Object.hasOwn(overrides, key)) {
      const o = overrides[key];
      if (typeof o === 'function') return o({ body, state, json });
      return json(o.status, o.body ?? { message: 'nope' }, o.headers);
    }
    const api = 'api.github.com';
    switch (key) {
      case 'POST github.com/login/oauth/access_token':
        return json(200, body?.code === 'good-code' ? { access_token: TOKEN, scope: scopes, token_type: 'bearer' } : { error: 'bad_verification_code' });
      case `GET ${api}/user`:
        return json(200, { id: 1001, login }, { 'x-oauth-scopes': scopes });
      case `DELETE ${api}/applications/${ENV.GITHUB_OAUTH_CLIENT_ID}/grant`:
        return json(204, null);
      case `GET ${api}/repos/${UPSTREAM}`:
        return json(200, { full_name: UPSTREAM, default_branch: 'main' });
      case `GET ${api}/repos/${UPSTREAM}/git/ref/heads/main`:
        return json(200, { object: { sha: BASE_SHA } });
      case `GET ${api}/repos/${UPSTREAM}/git/commits/${BASE_SHA}`:
        return json(200, { tree: { sha: BASE_TREE } });
      case `POST ${api}/repos/${UPSTREAM}/forks`:
        return json(202, { full_name: fork, fork: true, parent: { full_name: UPSTREAM }, owner: { login }, default_branch: 'main' });
      case `GET ${api}/repos/${fork}/git/ref/heads/main`:
        state.polls++;
        return state.polls > forkPolls ? json(200, { object: { sha: BASE_SHA } }) : json(404, { message: 'Not Found' });
      case `POST ${api}/repos/${fork}/merge-upstream`:
        return json(200, { merge_type: 'fast-forward' });
      case `POST ${api}/repos/${fork}/git/trees`:
        return json(201, { sha: NEW_TREE });
      case `POST ${api}/repos/${fork}/git/commits`:
        return json(201, { sha: HEAD_SHA });
      case `POST ${api}/repos/${fork}/git/refs`:
        return json(201, { ref: body.ref });
      case `POST ${api}/repos/${UPSTREAM}/pulls`:
        return json(201, { number: 42, html_url: `https://github.com/${UPSTREAM}/pull/42` });
      case `GET ${api}/repos/${UPSTREAM}/pulls/42`:
        return json(200, state.pull);
      case `GET ${api}/repos/${UPSTREAM}/pulls/42/files`:
        return json(200, (state.prFiles ?? ['themes/night-market/theme.json', 'themes/night-market/style.css']).map((filename) => ({ filename })));
      default:
        return json(404, { message: 'Not Found' });
    }
  }
  const find = (key) => calls.filter((call) => call.key === key);
  return { fetch, calls, state, find, fork };
}

function memoryDb({ themes = {} } = {}) {
  const tables = { themeDraft: [], themeSlug: [], githubConnection: [], themeSubmission: [], themeEvent: [], adminAuditLog: [], themeDeletionRequest: [], themePreviewRun: [] };
  let seq = 0;
  const same = (a, b) => (a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : a === b);
  const matches = (row, where = {}) =>
    Object.entries(where).every(([key, cond]) => {
      if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
        if ('in' in cond) return cond.in.includes(row[key]);
        if ('startsWith' in cond) return String(row[key]).startsWith(cond.startsWith);
      }
      return same(row[key] ?? null, cond ?? null);
    });
  const pick = (row, select) =>
    select ? Object.fromEntries(Object.keys(select).filter((key) => select[key] === true).map((key) => [key, structuredClone(row[key])])) : structuredClone(row);
  const model = (name, { key = 'id', defaults = () => ({}) } = {}) => {
    const rows = tables[name];
    const insert = (data) => {
      const row = { ...defaults(), ...structuredClone(data) };
      if (row[key] === undefined) row[key] = `${name.toLowerCase()}${String(++seq).padStart(6, '0')}`;
      if (rows.some((item) => item[key] === row[key])) throw Object.assign(new Error('unique'), { code: 'P2002' });
      rows.push(row);
      return row;
    };
    return {
      findUnique: async ({ where, select }) => {
        const row = rows.find((item) => matches(item, where));
        return row ? pick(row, select) : null;
      },
      findFirst: async ({ where, select }) => {
        const row = rows.find((item) => matches(item, where));
        return row ? pick(row, select) : null;
      },
      findMany: async ({ where, select, orderBy } = {}) => {
        const out = rows.filter((item) => matches(item, where));
        if (orderBy?.createdAt === 'desc') out.sort((a, b) => b.createdAt - a.createdAt);
        return out.map((row) => pick(row, select));
      },
      count: async ({ where }) => rows.filter((item) => matches(item, where)).length,
      create: async ({ data, select }) => pick(insert(data), select),
      createMany: async ({ data, skipDuplicates }) => {
        let count = 0;
        for (const entry of data) {
          try {
            insert(entry);
            count++;
          } catch (err) {
            if (!skipDuplicates) throw err;
          }
        }
        return { count };
      },
      upsert: async ({ where, create, update }) => {
        const row = rows.find((item) => matches(item, where));
        if (row) return Object.assign(row, structuredClone(update), { updatedAt: new Date() });
        return insert(create);
      },
      update: async ({ where, data, select }) => {
        const row = rows.find((item) => matches(item, where));
        if (!row) throw Object.assign(new Error('missing'), { code: 'P2025' });
        Object.assign(row, structuredClone(data), { updatedAt: new Date(Date.now() + 1) });
        return pick(row, select);
      },
      updateMany: async ({ where, data }) => {
        const hit = rows.filter((item) => matches(item, where));
        for (const row of hit) Object.assign(row, structuredClone(data), { updatedAt: new Date(Date.now() + 1) });
        return { count: hit.length };
      },
      deleteMany: async ({ where }) => {
        const hit = rows.filter((item) => matches(item, where));
        for (const row of hit) rows.splice(rows.indexOf(row), 1);
        return { count: hit.length };
      },
    };
  };
  const now = () => ({ createdAt: new Date(), updatedAt: new Date() });
  const prisma = {
    themeDraft: model('themeDraft', { defaults: () => ({ status: 'draft', baseThemeId: null, ...now() }) }),
    themeSlug: model('themeSlug', { key: 'slug', defaults: () => ({ createdAt: new Date() }) }),
    githubConnection: model('githubConnection', { key: 'userId', defaults: () => ({ revokedAt: null, scopes: '', ...now() }) }),
    themeSubmission: model('themeSubmission', { defaults: () => ({ status: 'submitted', validation: {}, ...now() }) }),
    themeEvent: model('themeEvent', { defaults: () => ({ detail: {}, createdAt: new Date() }) }),
    themeDeletionRequest: model('themeDeletionRequest', { defaults: () => ({ status: 'pending', stage: 'requested', attempts: 0, ...now() }) }),
    theme: {
      findUnique: async ({ where }) => (themes[where.id] ? { id: where.id } : null),
      findMany: async ({ where }) => Object.values(themes).filter((row) => (where?.proOnly ? row.proOnly : true)),
    },
    adminRole: { findUnique: async () => null },
    account: { findFirst: async () => null },
    adminAuditLog: { create: async ({ data }) => { tables.adminAuditLog.push(data); return data; } },
  };
  for (const slug of ['aurora', 'midnight', 'sakura', 'editor']) tables.themeSlug.push({ slug, ownerId: null, createdAt: new Date() });
  prisma.$transaction = async (fn) => fn(prisma);
  return { prisma, tables };
}

function validDraftData(name = 'Night Market') {
  const theme = schema.defaultTheme();
  theme.meta = { ...theme.meta, name, author: '', version: '1.2.0', description: 'Dark market', tags: ['dark'] };
  theme.tokens.colors.accent = '#123456';
  theme.customCss = '.qs-store .qs-card { border-width: 2px }';
  return theme;
}

async function setup({ env = {}, github = fakeGithub(), db = memoryDb(), limited = () => false, user = OWNER } = {}) {
  const session = { user };
  const limiter = { keys: [], counts: new Map() };
  const logs = [];
  const sleeps = [];
  const capture = (...args) => logs.push(args.map(String).join(' '));
  const mocks = {
    '@/lib/prisma': { prisma: db.prisma },
    '@/lib/api': {
      requireUser: async () => (session.user ? { user: session.user } : { error: Response.json({ error: true, message: 'Not signed in' }, { status: 401 }) }),
      ok: (data, init) => Response.json({ error: false, ...data }, init),
      fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
    },
    '@/lib/ratelimit': {
      rateLimit: async (key, max) => {
        limiter.keys.push(key);
        const count = (limiter.counts.get(key) ?? 0) + 1;
        limiter.counts.set(key, count);
        if (limited(key)) return { ok: false, retryAfter: 30 };
        return count > max ? { ok: false, retryAfter: 30 } : { ok: true };
      },
      tooMany: (retryAfter) => Response.json({ error: true, message: 'Too many requests' }, { status: 429, headers: { 'Retry-After': String(retryAfter) } }),
    },
  };
  const options = {
    mocks,
    env: { ...ENV, ...env },
    globals: {
      fetch: github.fetch,
      console: { error: capture, warn: capture, log: capture, info: capture },
      setTimeout: (fn, ms) => {
        sleeps.push(ms);
        return globalThis.setTimeout(fn, 0);
      },
    },
  };
  const routes = {
    connect: await load('app/api/github/connect/route.js', options),
    callback: await load('app/api/github/callback/route.js', options),
    disconnect: await load('app/api/github/disconnect/route.js', options),
    status: await load('app/api/github/status/route.js', options),
    submit: await load('app/api/theme-drafts/[id]/submit/route.js', options),
    list: await load('app/api/theme-submissions/route.js', options),
    refresh: await load('app/api/theme-submissions/[id]/refresh/route.js', options),
  };
  const as = (next) => {
    session.user = next;
  };
  const req = (path, method = 'GET', { body, origin = ORIGIN, cookie } = {}) => {
    const headers = {};
    if (origin) headers.origin = origin;
    if (cookie) headers.cookie = cookie;
    return jsonRequest(`http://localhost${path}`, { method, body, headers });
  };
  const ctx = (id) => ({ params: Promise.resolve({ id }) });
  const api = {
    connect: (returnTo) => routes.connect.GET(req(`/api/github/connect${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ''}`)),
    callback: (query, cookie) => routes.callback.GET(req(`/api/github/callback?${new URLSearchParams(query)}`, 'GET', { cookie, origin: null })),
    disconnect: (origin) => routes.disconnect.POST(req('/api/github/disconnect', 'POST', { origin })),
    status: () => routes.status.GET(req('/api/github/status')),
    submit: (id, origin) => routes.submit.POST(req(`/api/theme-drafts/${id}/submit`, 'POST', { origin }), ctx(id)),
    list: () => routes.list.GET(req('/api/theme-submissions')),
    refresh: (id, origin) => routes.refresh.POST(req(`/api/theme-submissions/${id}/refresh`, 'POST', { origin }), ctx(id)),
  };
  const addDraft = async (ownerId = OWNER.id, data = {}) =>
    db.prisma.themeDraft.create({ data: { ownerId, slug: 'night-market', name: 'Night Market', data: validDraftData(), ...data } });
  const connect = async (userId = OWNER.id, extra = {}) => {
    const sealed = (await load('lib/github-connection.js', { env: { ...ENV, ...env } })).sealToken(userId, TOKEN);
    return db.prisma.githubConnection.create({ data: { userId, githubUserId: '1001', githubLogin: 'octo', scopes: 'public_repo', ...sealed, ...extra } });
  };
  return { api, as, db, github, limiter, logs, sleeps, addDraft, connect };
}

const json = (res) => res.json();
const plain = (value) => JSON.parse(JSON.stringify(value));

const cookieFrom = (res) => {
  const header = res.headers.get('set-cookie') ?? '';
  const match = /qs_github_oauth=([^;]*)/.exec(header);
  return match ? match[1] : null;
};

async function startFlow(t, returnTo) {
  const res = await t.api.connect(returnTo);
  assert.equal(res.status, 303);
  const location = new URL(res.headers.get('location'));
  const state = location.searchParams.get('state');
  return { res, location, state, cookie: `qs_github_oauth=${cookieFrom(res)}` };
}

test('secret box encrypts round trip, detects tampering and fails closed without a key', () => {
  const env = { THEME_TOKEN_KEY: KEY };
  const sealed = box.seal(TOKEN, 'github-token:user_owner', env);
  assert.equal(sealed.keyVersion, 1);
  assert.ok(!sealed.ciphertext.includes(TOKEN));
  assert.notEqual(Buffer.from(sealed.ciphertext, 'base64').toString('utf8'), TOKEN);
  assert.equal(box.open(sealed, 'github-token:user_owner', env), TOKEN);
  assert.notEqual(box.seal(TOKEN, 'github-token:user_owner', env).iv, sealed.iv);

  const flip = (b64) => {
    const bytes = Buffer.from(b64, 'base64');
    bytes[0] ^= 1;
    return bytes.toString('base64');
  };
  assert.throws(() => box.open({ ...sealed, ciphertext: flip(sealed.ciphertext) }, 'github-token:user_owner', env), /could not be decrypted/);
  assert.throws(() => box.open({ ...sealed, tag: flip(sealed.tag) }, 'github-token:user_owner', env), /could not be decrypted/);
  assert.throws(() => box.open({ ...sealed, iv: flip(sealed.iv) }, 'github-token:user_owner', env), /could not be decrypted/);
  assert.throws(() => box.open(sealed, 'github-token:user_other', env), /could not be decrypted/);
  assert.throws(() => box.open({ ...sealed, tag: 'short' }, 'github-token:user_owner', env), /malformed/);
  assert.throws(() => box.open(sealed, 'github-token:user_owner', { THEME_TOKEN_KEY: randomBytes(32).toString('base64') }), /could not be decrypted/);

  for (const bad of [{}, { THEME_TOKEN_KEY: '' }, { THEME_TOKEN_KEY: randomBytes(16).toString('base64') }, { THEME_TOKEN_KEY: 'not base64 at all' }]) {
    assert.equal(box.secretBoxReady(bad), false);
    assert.throws(() => box.seal(TOKEN, 'ctx', bad), /missing or invalid/);
    assert.throws(() => box.open(sealed, 'github-token:user_owner', bad), /missing or invalid/);
    assert.equal(oauth.oauthConfig({ ...ENV, ...bad, THEME_TOKEN_KEY: bad.THEME_TOKEN_KEY }), null);
  }

  const next = randomBytes(32).toString('base64');
  const rotated = { THEME_TOKEN_KEY: `2:${next}`, THEME_TOKEN_KEY_PREVIOUS: `1:${KEY}` };
  assert.equal(box.open(sealed, 'github-token:user_owner', rotated), TOKEN);
  assert.equal(box.needsRotation(sealed, rotated), true);
  const resealed = box.seal(TOKEN, 'github-token:user_owner', rotated);
  assert.equal(resealed.keyVersion, 2);
  assert.throws(() => box.open(resealed, 'github-token:user_owner', env), /not available/);
});

test('OAuth state is bound to the user, the cookie, the return path and a short lifetime', () => {
  const secret = ENV.NEXTAUTH_SECRET;
  const now = Date.now();
  const state = oauth.createState('user_owner', { secret, returnTo: '/app/themes/editor/cmdraft000001', now });
  const good = oauth.verifyState({ state, cookie: state, userId: 'user_owner', secret, now });
  assert.equal(good.ok, true);
  assert.equal(good.returnTo, '/app/themes/editor/cmdraft000001');
  assert.equal(oauth.verifyState({ state, cookie: state, userId: 'user_other', secret, now }).reason, 'wrong_user');
  assert.equal(oauth.verifyState({ state, cookie: null, userId: 'user_owner', secret, now }).reason, 'missing_cookie');
  assert.equal(oauth.verifyState({ state: null, cookie: state, userId: 'user_owner', secret, now }).reason, 'missing_state');
  const other = oauth.createState('user_owner', { secret, now });
  assert.equal(oauth.verifyState({ state, cookie: other, userId: 'user_owner', secret, now }).reason, 'mismatch');
  assert.equal(oauth.verifyState({ state, cookie: state, userId: 'user_owner', secret, now: now + 601_000 }).reason, 'expired');
  assert.equal(oauth.verifyState({ state, cookie: state, userId: 'user_owner', secret: 'another-secret-value', now }).reason, 'wrong_user');
  const [nonce, exp, , mac] = state.split('.');
  const evilTarget = Buffer.from('https://evil.example').toString('base64url');
  const forged = [nonce, exp, evilTarget, mac].join('.');
  assert.equal(oauth.verifyState({ state: forged, cookie: forged, userId: 'user_owner', secret, now }).ok, false);
  assert.equal(oauth.safeReturnPath('https://evil.example'), '/app/account');
  assert.equal(oauth.safeReturnPath('//evil.example'), '/app/account');
  assert.equal(oauth.safeReturnPath('/app/themes/submissions'), '/app/themes/submissions');
  assert.equal(oauth.hasScope('public_repo'), true);
  assert.equal(oauth.hasScope('read:user, public_repo'), true);
  assert.equal(oauth.hasScope('read:user'), false);
  assert.equal(oauth.hasScope('repo'), false);
  assert.equal(oauth.hasScope('repo, read:user'), false);
  assert.equal(oauth.submissionsEnabled({}), true);
  assert.equal(oauth.submissionsEnabled({ THEME_SUBMISSIONS_ENABLED: '' }), true);
  assert.equal(oauth.submissionsEnabled({ THEME_SUBMISSIONS_ENABLED: 'true' }), true);
  for (const off of ['0', 'false', 'FALSE', 'no', 'off', ' off ']) assert.equal(oauth.submissionsEnabled({ THEME_SUBMISSIONS_ENABLED: off }), false, off);
});

test('connect redirects to GitHub with public_repo only and a short lived HttpOnly state cookie', async () => {
  const t = await setup();
  const { res, location, state } = await startFlow(t, '/app/themes/editor/cmdraft000001');
  assert.equal(location.origin + location.pathname, 'https://github.com/login/oauth/authorize');
  assert.equal(location.searchParams.get('scope'), 'public_repo');
  assert.equal(location.searchParams.get('client_id'), ENV.GITHUB_OAUTH_CLIENT_ID);
  assert.equal(location.searchParams.get('redirect_uri'), ENV.GITHUB_OAUTH_REDIRECT_URI);
  const cookie = res.headers.get('set-cookie');
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/);
  assert.match(cookie, /Path=\/api\/github/);
  assert.match(cookie, /Max-Age=600/);
  assert.match(cookie, /Secure/);
  assert.equal(cookieFrom(res), state);
  assert.equal(t.github.calls.length, 0);

  t.as(null);
  assert.equal((await t.api.connect()).status, 401);

  const off = await setup({ env: { THEME_SUBMISSIONS_ENABLED: 'off' } });
  assert.equal((await off.api.connect()).status, 404);
  assert.equal((await off.api.callback({ code: 'good-code', state: 'x' })).status, 404);
  const unconfigured = await setup({ env: { GITHUB_OAUTH_CLIENT_SECRET: '' } });
  assert.equal((await unconfigured.api.connect()).status, 503);
  const noKey = await setup({ env: { THEME_TOKEN_KEY: '' } });
  assert.equal((await noKey.api.connect()).status, 503);

  const limited = await setup();
  for (let i = 0; i < 10; i++) assert.equal((await limited.api.connect()).status, 303);
  assert.equal((await limited.api.connect()).status, 429);
});

test('a cross-site page cannot start the GitHub connect flow for a signed in user', async () => {
  const t = await setup();
  const route = await load('app/api/github/connect/route.js', {
    env: ENV,
    globals: { fetch: t.github.fetch },
    mocks: {
      '@/lib/api': {
        requireUser: async () => ({ user: OWNER }),
        fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
      },
      '@/lib/ratelimit': { rateLimit: async () => ({ ok: true }), tooMany: () => Response.json({}, { status: 429 }) },
    },
  });
  const cross = await route.GET(jsonRequest('http://localhost/api/github/connect', { method: 'GET', headers: { 'sec-fetch-site': 'cross-site' } }));
  assert.equal(cross.status, 403);
  assert.equal(cross.headers.get('set-cookie'), null);
  const same = await route.GET(jsonRequest('http://localhost/api/github/connect', { method: 'GET', headers: { 'sec-fetch-site': 'same-origin' } }));
  assert.equal(same.status, 303);
});

test('callback exchanges the code, stores only an encrypted token and never leaks it', async () => {
  const t = await setup();
  const { state, cookie } = await startFlow(t, '/app/themes/editor/cmdraft000001');
  const res = await t.api.callback({ code: 'good-code', state }, cookie);
  assert.equal(res.status, 303);
  assert.equal(res.headers.get('location'), 'https://quickshop.example/app/themes/editor/cmdraft000001?github=connected');
  assert.match(res.headers.get('set-cookie'), /qs_github_oauth=;.*Max-Age=0/);

  const exchange = t.github.find('POST github.com/login/oauth/access_token')[0];
  assert.deepEqual(exchange.body, {
    client_id: ENV.GITHUB_OAUTH_CLIENT_ID,
    client_secret: ENV.GITHUB_OAUTH_CLIENT_SECRET,
    code: 'good-code',
    redirect_uri: ENV.GITHUB_OAUTH_REDIRECT_URI,
  });
  assert.equal(t.github.find('GET api.github.com/user')[0].headers.Authorization, `Bearer ${TOKEN}`);

  const [row] = t.db.tables.githubConnection;
  assert.equal(row.userId, OWNER.id);
  assert.equal(row.githubLogin, 'octo');
  assert.equal(row.githubUserId, '1001');
  assert.equal(row.scopes, 'public_repo');
  assert.equal(row.keyVersion, 1);
  assert.ok(!JSON.stringify(row).includes(TOKEN));
  const connection = await load('lib/github-connection.js', { env: ENV });
  assert.equal(connection.openToken(row, ENV), TOKEN);
  assert.equal(t.db.tables.themeEvent.at(-1).action, 'github_connected');

  const status = await t.api.status();
  const body = await status.text();
  assert.ok(!body.includes(TOKEN));
  assert.ok(!body.includes(row.tokenCiphertext));
  const parsed = JSON.parse(body);
  assert.deepEqual(parsed.github, { connected: true, login: 'octo', scopes: ['public_repo'], revoked: false, connectedAt: parsed.github.connectedAt });
  assert.equal(parsed.enabled, true);
  assert.equal(parsed.configured, true);

  const replay = await t.api.callback({ code: 'good-code', state }, cookie);
  assert.equal(replay.headers.get('location'), 'https://quickshop.example/app/themes/editor/cmdraft000001?github=invalid');
  assert.equal(t.github.find('POST github.com/login/oauth/access_token').length, 1);

  for (const line of t.logs) assert.ok(!line.includes(TOKEN));
  for (const entry of t.db.tables.themeEvent) assert.ok(!JSON.stringify(entry).includes(TOKEN));
});

test('callback refuses missing cookies, other users, expired state, denial, bad codes and missing scope', async () => {
  const t = await setup();
  const flow = await startFlow(t);
  const where = (res) => new URL(res.headers.get('location')).searchParams.get('github');

  assert.equal(where(await t.api.callback({ code: 'good-code', state: flow.state })), 'invalid');
  assert.equal(where(await t.api.callback({ code: 'good-code', state: `${flow.state}x` }, flow.cookie)), 'invalid');
  t.as(OTHER);
  assert.equal(where(await t.api.callback({ code: 'good-code', state: flow.state }, flow.cookie)), 'invalid');
  t.as(null);
  assert.equal(where(await t.api.callback({ code: 'good-code', state: flow.state }, flow.cookie)), 'signin');
  t.as(OWNER);
  assert.equal(t.github.calls.length, 0);

  const expired = oauth.createState(OWNER.id, { secret: ENV.NEXTAUTH_SECRET, now: Date.now() - 11 * 60 * 1000 });
  assert.equal(where(await t.api.callback({ code: 'good-code', state: expired }, `qs_github_oauth=${expired}`)), 'invalid');

  const denied = await startFlow(t);
  assert.equal(where(await t.api.callback({ error: 'access_denied', state: denied.state }, denied.cookie)), 'denied');
  const bad = await startFlow(t);
  assert.equal(where(await t.api.callback({ code: 'bad-code', state: bad.state }, bad.cookie)), 'error');
  const weird = await startFlow(t);
  assert.equal(where(await t.api.callback({ code: '../../x', state: weird.state }, weird.cookie)), 'error');
  assert.equal(t.db.tables.githubConnection.length, 0);

  const narrow = await setup({ github: fakeGithub({ scopes: 'read:user' }) });
  const flow2 = await startFlow(narrow);
  assert.equal(where(await narrow.api.callback({ code: 'good-code', state: flow2.state }, flow2.cookie)), 'scope');
  assert.equal(narrow.db.tables.githubConnection.length, 0);
  const revoke = narrow.github.find(`DELETE api.github.com/applications/${ENV.GITHUB_OAUTH_CLIENT_ID}/grant`);
  assert.equal(revoke.length, 1);
  assert.deepEqual(revoke[0].body, { access_token: TOKEN });

  const broken = await setup({ github: fakeGithub({ overrides: { 'GET api.github.com/user': { status: 500, body: { message: `boom ${TOKEN}` } } } }) });
  const flow3 = await startFlow(broken);
  assert.equal(where(await broken.api.callback({ code: 'good-code', state: flow3.state }, flow3.cookie)), 'error');
  assert.equal(broken.db.tables.githubConnection.length, 0);
  for (const line of broken.logs) assert.ok(!line.includes(TOKEN));
});

test('disconnect deletes the token, revokes the grant best effort and is CSRF protected', async () => {
  const t = await setup();
  await t.connect();
  assert.equal((await t.api.disconnect('https://evil.example')).status, 403);
  assert.equal((await t.api.disconnect(null)).status, 403);
  assert.equal(t.db.tables.githubConnection.length, 1);
  assert.equal(t.github.calls.length, 0);

  const res = await t.api.disconnect();
  assert.equal(res.status, 200);
  assert.deepEqual(await json(res), { error: false, disconnected: true, revoked: true });
  assert.equal(t.db.tables.githubConnection.length, 0);
  const [call] = t.github.find(`DELETE api.github.com/applications/${ENV.GITHUB_OAUTH_CLIENT_ID}/grant`);
  assert.equal(call.headers.Authorization, `Basic ${Buffer.from(`${ENV.GITHUB_OAUTH_CLIENT_ID}:${ENV.GITHUB_OAUTH_CLIENT_SECRET}`).toString('base64')}`);
  assert.deepEqual(call.body, { access_token: TOKEN });
  assert.equal(t.db.tables.themeEvent.at(-1).action, 'github_disconnected');
  assert.equal((await json(await t.api.status())).github.connected, false);

  const failing = await setup({ github: fakeGithub({ overrides: { [`DELETE api.github.com/applications/${ENV.GITHUB_OAUTH_CLIENT_ID}/grant`]: { status: 500 } } }) });
  await failing.connect();
  const kept = await failing.api.disconnect();
  assert.equal(kept.status, 200);
  assert.equal((await json(kept)).revoked, false);
  assert.equal(failing.db.tables.githubConnection.length, 0);

  const off = await setup({ env: { THEME_SUBMISSIONS_ENABLED: 'off' } });
  await off.connect();
  assert.equal((await off.api.disconnect()).status, 200);
  assert.equal(off.db.tables.githubConnection.length, 0);

  t.as(null);
  assert.equal((await t.api.disconnect()).status, 401);
  assert.equal((await t.api.status()).status, 401);
});

test('submitting forks, commits one validated theme, opens a PR and records everything', async () => {
  const t = await setup();
  const draft = await t.addDraft();
  await t.connect();
  const res = await t.api.submit(draft.id);
  assert.equal(res.status, 201, JSON.stringify(await res.clone().json()));
  const { submission } = await json(res);
  assert.equal(submission.status, 'submitted');
  assert.equal(submission.statusLabel, 'Submitted');
  assert.equal(submission.prNumber, 42);
  assert.equal(submission.prUrl, `https://github.com/${UPSTREAM}/pull/42`);
  assert.equal(submission.prState, 'open');
  assert.match(submission.branch, /^theme\/night-market-[a-z0-9]{8}$/);
  assert.equal(submission.forkFullName, 'octo/quickshop-themes');
  assert.equal(submission.version, '1.2.0');

  const keys = t.github.calls.map((call) => call.key);
  assert.deepEqual(keys, [
    `GET api.github.com/repos/${UPSTREAM}`,
    `GET api.github.com/repos/${UPSTREAM}/git/ref/heads/main`,
    `GET api.github.com/repos/${UPSTREAM}/git/commits/${BASE_SHA}`,
    `POST api.github.com/repos/${UPSTREAM}/forks`,
    'GET api.github.com/repos/octo/quickshop-themes/git/ref/heads/main',
    'GET api.github.com/repos/octo/quickshop-themes/git/ref/heads/main',
    'POST api.github.com/repos/octo/quickshop-themes/git/trees',
    'POST api.github.com/repos/octo/quickshop-themes/git/commits',
    'POST api.github.com/repos/octo/quickshop-themes/git/refs',
    `POST api.github.com/repos/${UPSTREAM}/pulls`,
  ]);
  for (const call of t.github.calls) assert.equal(call.headers.Authorization, `Bearer ${TOKEN}`);
  assert.deepEqual(t.sleeps.filter((ms) => ms >= 1000), [2000]);
  assert.ok(!keys.some((key) => /merge$|\/merges|merge-upstream|PUT /.test(key)));
  assert.ok(!t.github.calls.some((call) => call.key.includes(`/repos/${UPSTREAM}/git/`) && call.key.startsWith('POST')));

  const tree = t.github.find('POST api.github.com/repos/octo/quickshop-themes/git/trees')[0].body;
  assert.equal(tree.base_tree, BASE_TREE);
  const files = Object.fromEntries(tree.tree.map((entry) => [entry.path, entry]));
  assert.deepEqual(Object.keys(files).sort(), ['themes/night-market/preview.svg', 'themes/night-market/style.css', 'themes/night-market/theme.json']);
  for (const entry of tree.tree) assert.deepEqual([entry.mode, entry.type], ['100644', 'blob']);
  const themeJson = JSON.parse(files['themes/night-market/theme.json'].content);
  assert.equal(themeJson.meta.author, 'octo');
  assert.equal(themeJson.meta.submissionId, submission.id);
  assert.equal(themeJson.customCss, undefined);
  assert.equal(schema.validateTheme({ ...themeJson, customCss: files['themes/night-market/style.css'].content }).ok, true);
  assert.equal(files['themes/night-market/style.css'].content.trim(), '.qs-store .qs-card{border-width:2px}');
  assert.equal(sync.isSafeSvg(files['themes/night-market/preview.svg'].content), true);
  assert.match(files['themes/night-market/preview.svg'].content, /#123456/);

  const commit = t.github.find('POST api.github.com/repos/octo/quickshop-themes/git/commits')[0].body;
  assert.deepEqual(commit.parents, [BASE_SHA]);
  assert.equal(commit.tree, NEW_TREE);
  assert.match(commit.message, new RegExp(submission.id));
  const ref = t.github.find('POST api.github.com/repos/octo/quickshop-themes/git/refs')[0].body;
  assert.deepEqual(ref, { ref: `refs/heads/${submission.branch}`, sha: HEAD_SHA });

  const pr = t.github.find(`POST api.github.com/repos/${UPSTREAM}/pulls`)[0].body;
  assert.equal(pr.base, 'main');
  assert.equal(pr.head, `octo:${submission.branch}`);
  assert.equal(pr.title, 'Theme submission: night-market 1.2.0');
  for (const text of ['`Night Market`', '`night-market`', '`1.2.0`', '`octo`', `\`${submission.id}\``, 'Schema: passed', 'safe CSS checker', 'Publishing requires review']) {
    assert.ok(pr.body.includes(text), `PR body mentions ${text}`);
  }
  assert.ok(!pr.body.includes(TOKEN));

  const [row] = t.db.tables.themeSubmission;
  assert.equal(row.id, submission.id);
  assert.equal(row.draftId, draft.id);
  assert.equal(row.ownerId, OWNER.id);
  assert.equal(row.slug, 'night-market');
  assert.equal(row.headSha, HEAD_SHA);
  assert.equal(row.validation.ok, true);
  assert.equal(row.validation.submittedHeadSha, HEAD_SHA);
  assert.deepEqual(row.validation.warnings, []);
  assert.equal(row.snapshot.meta.author, 'octo');
  assert.equal(row.snapshot.customCss, '.qs-store .qs-card{border-width:2px}');
  assert.equal(t.db.tables.themeDraft[0].status, 'submitted');
  assert.equal(t.db.tables.themeSlug.find((item) => item.slug === 'night-market').ownerId, OWNER.id);
  assert.deepEqual(t.db.tables.themeEvent.map((event) => event.action), ['submitted']);
  assert.equal(t.db.tables.themeEvent[0].actorKind, 'user');

  const again = await t.api.submit(draft.id);
  assert.equal(again.status, 409);
  for (const line of t.logs) assert.ok(!line.includes(TOKEN));

  const listed = await json(await t.api.list());
  assert.deepEqual(listed.submissions.map((item) => item.id), [submission.id]);
  assert.equal(listed.submissions[0].name, 'Night Market');
  assert.ok(!JSON.stringify(listed).includes(TOKEN));
  t.as(OTHER);
  assert.deepEqual((await json(await t.api.list())).submissions, []);
});

test('with the flag unset submissions are on, and a submission only enters the review queue', async () => {
  const t = await setup({ env: { THEME_SUBMISSIONS_ENABLED: undefined } });
  assert.equal((await json(await t.api.status())).enabled, true);
  const draft = await t.addDraft();
  await t.connect();
  const res = await t.api.submit(draft.id);
  assert.equal(res.status, 201, JSON.stringify(await res.clone().json()));
  const { submission } = await json(res);
  assert.equal(submission.status, 'submitted');
  assert.equal(submission.prState, 'open');
  assert.equal(t.db.tables.themeSubmission[0].status, 'submitted');
  assert.equal(t.db.tables.themeDraft[0].status, 'submitted');
  assert.equal((t.db.tables.theme ?? []).length, 0);
  assert.ok(t.github.calls.every((call) => !/\/merge\b/.test(call.key)));
  assert.ok(t.db.tables.themeEvent.every((event) => !['approved', 'published'].includes(event.action)));

  const invalid = await setup({ env: { THEME_SUBMISSIONS_ENABLED: undefined } });
  const broken = validDraftData();
  broken.customCss = '@import url(https://evil.example/x.css);';
  const bad = await invalid.addDraft(OWNER.id, { slug: 'broken-theme', data: broken });
  await invalid.connect();
  const refused = await invalid.api.submit(bad.id);
  assert.equal(refused.status, 422);
  assert.ok((await json(refused)).cssErrors.length > 0);
  assert.equal(invalid.db.tables.themeSubmission.length, 0);
  assert.equal(invalid.github.calls.length, 0);
});

test('slug ownership: another user cannot take a claimed slug, reserved and platform slugs are refused', async () => {
  const db = memoryDb({ themes: { obsidian: { id: 'obsidian', name: 'Obsidian', proOnly: true, data: {} } } });
  const t = await setup({ db });
  const mine = await t.addDraft();
  await t.connect();
  assert.equal((await t.api.submit(mine.id)).status, 201);

  t.as(OTHER);
  await t.connect(OTHER.id);
  const theirs = await t.addDraft(OTHER.id);
  const calls = t.github.calls.length;
  const taken = await t.api.submit(theirs.id);
  assert.equal(taken.status, 409);
  assert.match((await json(taken)).message, /another theme author/);
  for (const slug of ['aurora', 'editor', 'midnight', 'sakura', 'submissions']) {
    t.limiter.counts.clear();
    const draft = await t.addDraft(OTHER.id, { slug });
    const res = await t.api.submit(draft.id);
    assert.equal(res.status, 409, slug);
    assert.match((await json(res)).message, /reserved|another theme author/);
  }
  t.limiter.counts.clear();
  const platform = await t.addDraft(OTHER.id, { slug: 'obsidian' });
  assert.equal((await t.api.submit(platform.id)).status, 409);
  assert.equal(t.github.calls.length, calls);
  assert.equal(t.db.tables.themeSubmission.length, 1);
  assert.equal(t.db.tables.themeSlug.find((row) => row.slug === 'night-market').ownerId, OWNER.id);
  assert.equal(t.db.tables.themeDraft.find((row) => row.id === theirs.id).status, 'draft');
});

test('an invalid theme, a missing or revoked connection and authz stop before any GitHub call', async () => {
  const t = await setup();
  await t.connect();
  const broken = validDraftData();
  broken.customCss = 'body { background: url(https://evil.example/x.png) }';
  const bad = await t.addDraft(OWNER.id, { slug: 'broken-theme', data: broken });
  const res = await t.api.submit(bad.id);
  assert.equal(res.status, 422);
  const body = await json(res);
  assert.ok(body.cssErrors.length > 0);
  const badMeta = validDraftData();
  badMeta.meta.name = '<script>';
  const meta = await t.addDraft(OWNER.id, { slug: 'bad-meta', data: badMeta });
  assert.equal((await t.api.submit(meta.id)).status, 422);
  assert.equal(t.github.calls.length, 0);
  assert.equal(t.db.tables.themeSubmission.length, 0);
  assert.ok(!t.db.tables.themeSlug.some((row) => row.slug === 'broken-theme'));

  const fresh = await setup();
  const draft = await fresh.addDraft();
  const none = await fresh.api.submit(draft.id);
  assert.equal(none.status, 409);
  assert.equal((await json(none)).code, 'github_not_connected');
  await fresh.connect(OWNER.id, { revokedAt: new Date() });
  const revoked = await fresh.api.submit(draft.id);
  assert.equal(revoked.status, 409);
  assert.equal((await json(revoked)).code, 'github_reconnect');
  assert.equal(fresh.github.calls.length, 0);

  const scoped = await setup();
  const d2 = await scoped.addDraft();
  await scoped.connect(OWNER.id, { scopes: 'read:user' });
  assert.equal((await json(await scoped.api.submit(d2.id))).code, 'github_reconnect');

  const other = await setup();
  const d3 = await other.addDraft();
  await other.connect();
  other.as(OTHER);
  await other.connect(OTHER.id);
  assert.equal((await other.api.submit(d3.id)).status, 404);
  assert.equal((await other.api.submit('../../etc')).status, 404);
  other.as(null);
  assert.equal((await other.api.submit(d3.id)).status, 401);
  assert.equal((await other.api.list()).status, 401);
  assert.equal(other.github.calls.length, 0);

  const off = await setup({ env: { THEME_SUBMISSIONS_ENABLED: '0' } });
  const d4 = await off.addDraft();
  await off.connect();
  assert.equal((await off.api.submit(d4.id)).status, 404);
  assert.equal((await off.api.refresh('abcdef0123456789abcdef01')).status, 404);
  assert.equal((await json(await off.api.status())).enabled, false);
});

test('a token revoked on GitHub is marked, the draft unlocks and the user is asked to reconnect', async () => {
  const github = fakeGithub({ overrides: { [`POST api.github.com/repos/${UPSTREAM}/forks`]: { status: 401, body: { message: 'Bad credentials' } } } });
  const t = await setup({ github });
  const draft = await t.addDraft();
  await t.connect();
  const res = await t.api.submit(draft.id);
  assert.equal(res.status, 409);
  const body = await json(res);
  assert.equal(body.code, 'github_reconnect');
  assert.match(body.message, /Connect GitHub again/);
  assert.ok(t.db.tables.githubConnection[0].revokedAt instanceof Date);
  assert.equal(t.db.tables.themeDraft[0].status, 'draft');
  const [failed] = t.db.tables.themeSubmission;
  assert.equal(failed.status, 'error');
  assert.match(failed.lastError, /Connect GitHub again/);
  assert.deepEqual(t.db.tables.themeEvent.map((event) => event.action), ['submit_failed']);
  assert.deepEqual(t.db.tables.themeEvent[0].detail, { code: 'unauthorized', status: 401 });
  const status = await json(await t.api.status());
  assert.deepEqual([status.github.connected, status.github.revoked], [false, true]);
  for (const line of t.logs) assert.ok(!line.includes(TOKEN));
});

test('submissions are rate limited per user, GitHub rate limits surface as 429 and CSRF is refused', async () => {
  const limitedRoutes = await setup({ limited: (key) => key.startsWith('theme-submit:') });
  const d1 = await limitedRoutes.addDraft();
  await limitedRoutes.connect();
  const limited = await limitedRoutes.api.submit(d1.id);
  assert.equal(limited.status, 429);
  assert.equal(limitedRoutes.github.calls.length, 0);
  assert.ok(limitedRoutes.limiter.keys.includes(`theme-submit:${OWNER.id}`));

  const busy = await setup({
    github: fakeGithub({ overrides: { [`POST api.github.com/repos/${UPSTREAM}/pulls`]: { status: 403, body: { message: 'API rate limit exceeded' }, headers: { 'x-ratelimit-remaining': '0', 'retry-after': '120' } } } }),
  });
  const d2 = await busy.addDraft();
  await busy.connect();
  const res = await busy.api.submit(d2.id);
  assert.equal(res.status, 429);
  assert.equal(res.headers.get('retry-after'), '120');
  assert.equal(busy.db.tables.themeDraft[0].status, 'draft');
  assert.equal(busy.db.tables.themeSubmission[0].status, 'error');
  assert.equal(busy.db.tables.githubConnection[0].revokedAt, null);

  const slow = await setup({ github: fakeGithub({ forkPolls: 99 }) });
  const d3 = await slow.addDraft();
  await slow.connect();
  const pending = await slow.api.submit(d3.id);
  assert.equal(pending.status, 502);
  assert.match((await json(pending)).message, /still being created/);
  assert.equal(slow.github.find('GET api.github.com/repos/octo/quickshop-themes/git/ref/heads/main').length, 6);
  assert.equal(slow.github.find(`POST api.github.com/repos/${UPSTREAM}/pulls`).length, 0);

  const t = await setup();
  const d4 = await t.addDraft();
  await t.connect();
  t.limiter.keys.length = 0;
  for (const origin of ['https://evil.example', null]) {
    assert.equal((await t.api.submit(d4.id, origin)).status, 403);
    assert.equal((await t.api.refresh('abcdef0123456789abcdef01', origin)).status, 403);
  }
  assert.deepEqual(t.limiter.keys, []);
  assert.equal(t.github.calls.length, 0);

  const NEXT = Symbol('next');
  const proxy = await load('proxy.js', {
    env: { NEXTAUTH_URL: 'https://quickshop.example' },
    mocks: { 'next/server': { NextResponse: { next: () => NEXT, json: (body, init) => Response.json(body, init) } } },
  });
  for (const path of ['/api/github/disconnect', '/api/theme-drafts/abc12345/submit', '/api/theme-submissions/abc12345/refresh']) {
    const url = new URL(path, 'https://quickshop.example');
    const request = {
      method: 'POST',
      url: url.href,
      nextUrl: url,
      headers: new Headers({ origin: 'https://evil.example', host: 'quickshop.example' }),
      cookies: { getAll: () => [{ name: '__Secure-next-auth.session-token', value: 'x' }] },
    };
    const out = proxy.proxy(request);
    assert.notEqual(out, NEXT, path);
    assert.equal(out.status, 403);
  }
});

test('a possible copy of a premium theme is flagged for the reviewer but not blocked', async () => {
  const proDefinition = validDraftData('Obsidian');
  proDefinition.tokens.colors = { ...proDefinition.tokens.colors, bg: '#010101', fg: '#fefefe', card: '#111111', accent: '#ff00aa', accent2: '#aa00ff' };
  proDefinition.customCss = '.qs-store .qs-btn{color:gold}';
  const db = memoryDb({ themes: { obsidian: { id: 'obsidian', name: 'Obsidian', proOnly: true, data: { schemaVersion: 2, definition: proDefinition } } } });
  const t = await setup({ db, user: { id: OWNER.id, accountType: 'PRO' } });
  const copy = structuredClone(proDefinition);
  copy.meta.name = 'Totally mine';
  // A draft started from a premium theme (made before bases were closed) is not submitted at all.
  const based = await t.addDraft(OWNER.id, { slug: 'based-on-premium', data: copy, baseThemeId: 'obsidian' });
  await t.connect();
  const refused = await t.api.submit(based.id);
  assert.equal(refused.status, 403);
  assert.match((await json(refused)).message, /premium theme/);
  // A copy made by hand is let through but flagged for the reviewer.
  const draft = await t.addDraft(OWNER.id, { slug: 'totally-mine', data: copy });
  const res = await t.api.submit(draft.id);
  assert.equal(res.status, 201);
  const { submission } = await json(res);
  assert.equal(submission.warnings.length, 1);
  assert.match(submission.warnings[0], /premium theme \(Obsidian\)/);
  const [row] = t.db.tables.themeSubmission;
  assert.equal(row.validation.warnings[0].code, 'possible_premium_copy');
  assert.equal(row.validation.warnings[0].themeId, 'obsidian');
  assert.ok(row.validation.warnings[0].reasons.includes('design tokens are identical'));
  assert.ok(row.validation.warnings[0].reasons.includes('custom CSS is identical'));
  assert.ok(!row.validation.warnings[0].reasons.includes('started from this premium theme'));
  const pr = t.github.find(`POST api.github.com/repos/${UPSTREAM}/pulls`)[0].body;
  assert.match(pr.body, /Possible copy of a premium theme/);

  const own = validDraftData('Different');
  own.tokens.colors.accent = '#00ff00';
  assert.deepEqual(plain(subs.premiumCopyWarnings(own, [{ id: 'obsidian', name: 'Obsidian', data: { schemaVersion: 2, definition: proDefinition } }])), []);
});

test('status refresh maps PR state, withdraws closed PRs, flags head changes and checks authz', async () => {
  assert.deepEqual(plain(subs.pullState({ state: 'open', merged: false, head: { sha: HEAD_SHA } })), { prState: 'open', prMergedAt: null, headSha: HEAD_SHA });
  const merged = subs.pullState({ state: 'closed', merged: true, merged_at: '2026-12-01T10:00:00Z', head: { sha: 'zz' } });
  assert.equal(merged.prState, 'merged');
  assert.equal(merged.prMergedAt.toISOString(), '2026-12-01T10:00:00.000Z');
  assert.equal(merged.headSha, null);
  assert.equal(subs.pullState({ state: 'closed', merged: false }).prState, 'closed');
  assert.equal(subs.pullState({ state: 'closed', merged_at: '2026-12-01T10:00:00Z' }).prState, 'merged');

  const t = await setup();
  const draft = await t.addDraft();
  await t.connect();
  const { submission } = await json(await t.api.submit(draft.id));

  t.github.state.pull = { ...t.github.state.pull, state: 'closed', merged: true, merged_at: '2026-12-02T08:00:00Z' };
  const res = await t.api.refresh(submission.id);
  assert.equal(res.status, 200);
  const after = (await json(res)).submission;
  assert.equal(after.prState, 'merged');
  assert.equal(after.status, 'submitted');
  assert.equal(new Date(after.prMergedAt).toISOString(), '2026-12-02T08:00:00.000Z');
  assert.ok(t.db.tables.themeEvent.some((event) => event.action === 'pr_merged'));
  assert.equal(t.github.find(`GET api.github.com/repos/${UPSTREAM}/pulls/42`)[0].headers.Authorization, `Bearer ${TOKEN}`);

  const withToken = await setup({ env: { GITHUB_TOKEN: 'ghp_readonly' } });
  const d2 = await withToken.addDraft();
  await withToken.connect();
  const s2 = (await json(await withToken.api.submit(d2.id))).submission;
  withToken.github.state.pull = { ...withToken.github.state.pull, state: 'closed', merged: false, head: { sha: SHA('f') } };
  const closed = (await json(await withToken.api.refresh(s2.id))).submission;
  assert.equal(withToken.github.find(`GET api.github.com/repos/${UPSTREAM}/pulls/42`)[0].headers.Authorization, 'Bearer ghp_readonly');
  assert.equal(closed.prState, 'closed');
  assert.equal(closed.status, 'withdrawn');
  assert.equal(closed.headChanged, true);
  assert.equal(withToken.db.tables.themeDraft[0].status, 'draft');
  const actions = withToken.db.tables.themeEvent.map((event) => event.action);
  for (const action of ['pr_head_changed', 'pr_closed', 'withdrawn']) assert.ok(actions.includes(action), action);
  assert.equal(withToken.db.tables.themeEvent.find((event) => event.action === 'withdrawn').actorKind, 'system');

  withToken.as(OTHER);
  assert.equal((await withToken.api.refresh(s2.id)).status, 404);
  assert.equal((await withToken.api.refresh('nope')).status, 404);
  withToken.as(ADMIN);
  const adminRes = await withToken.api.refresh(s2.id);
  assert.equal(adminRes.status, 200);
  assert.equal(withToken.db.tables.adminAuditLog.at(-1).actorId, ADMIN.id);
  assert.equal(withToken.db.tables.adminAuditLog.at(-1).action, 'submission_refresh');
  withToken.as(null);
  assert.equal((await withToken.api.refresh(s2.id)).status, 401);

  const gone = await setup({ github: fakeGithub({ overrides: { [`GET api.github.com/repos/${UPSTREAM}/pulls/42`]: { status: 401 } } }) });
  const d3 = await gone.addDraft();
  await gone.connect();
  const s3 = (await json(await gone.api.submit(d3.id))).submission;
  assert.equal((await gone.api.refresh(s3.id)).status, 502);
  assert.ok(gone.db.tables.githubConnection[0].revokedAt instanceof Date);
  assert.match(gone.db.tables.themeSubmission[0].lastError, /Connect GitHub again/);
});

test('a failed submission releases a slug it claimed, so it cannot be squatted by failing on purpose', async () => {
  const failing = fakeGithub({ overrides: { [`POST api.github.com/repos/${UPSTREAM}/forks`]: { status: 500 } } });
  const db = memoryDb();
  const t = await setup({ github: failing, db });
  const draft = await t.addDraft(OWNER.id, { slug: 'default-pro' });
  await t.connect();
  const res = await t.api.submit(draft.id);
  assert.equal(res.status, 502);
  assert.equal(t.db.tables.themeSubmission[0].status, 'error');
  assert.ok(!t.db.tables.themeSlug.some((row) => row.slug === 'default-pro'));

  const other = await setup({ db, user: OTHER });
  const theirs = await other.addDraft(OTHER.id, { slug: 'default-pro' });
  await other.connect(OTHER.id);
  const second = await other.api.submit(theirs.id);
  assert.equal(second.status, 201, JSON.stringify(await second.clone().json()));
  assert.equal(other.db.tables.themeSlug.find((row) => row.slug === 'default-pro').ownerId, OTHER.id);

  const kept = await setup({ github: fakeGithub({ overrides: { [`POST api.github.com/repos/${UPSTREAM}/forks`]: { status: 500 } } }), db, user: OTHER });
  const again = await kept.addDraft(OTHER.id, { slug: 'default-pro', name: 'Second try' });
  assert.equal((await kept.api.submit(again.id)).status, 502);
  assert.equal(kept.db.tables.themeSlug.find((row) => row.slug === 'default-pro').ownerId, OTHER.id);
});

test('an admin refresh through the owner route never uses the submitter token', async () => {
  const t = await setup({ env: { ADMIN_THEME_USER_IDS: 'user_admin' } });
  const draft = await t.addDraft();
  await t.connect();
  const { submission } = await json(await t.api.submit(draft.id));
  t.github.calls.length = 0;
  t.as({ id: 'user_admin', accountType: 'BASIC' });
  const res = await t.api.refresh(submission.id);
  assert.equal(res.status, 200);
  const calls = t.github.calls.filter((call) => call.key.startsWith(`GET api.github.com/repos/${UPSTREAM}/pulls/42`));
  assert.ok(calls.length >= 2);
  for (const call of calls) assert.equal(call.headers.Authorization, undefined);
  const audit = t.db.tables.adminAuditLog.at(-1);
  assert.equal(audit.action, 'submission_refresh');
  assert.equal(audit.detail.adminSource, 'env');

  t.as(OWNER);
  t.github.calls.length = 0;
  t.github.state.prFiles = ['themes/night-market/theme.json', 'themes/aurora/style.css'];
  await t.api.refresh(submission.id);
  for (const call of t.github.calls) assert.equal(call.headers.Authorization, `Bearer ${TOKEN}`);
  assert.deepEqual(t.db.tables.themeSubmission[0].validation.prFiles.outside, ['themes/aurora/style.css']);
  assert.ok(t.db.tables.themeEvent.some((event) => event.action === 'pr_outside_files'));
});

test('a near copy of a premium theme with nudged colours and a few extra rules is still flagged with the nearest theme', async () => {
  const { readFile } = await import('node:fs/promises');
  const dir = new URL('../../quickshop-themes/themes/neon/', import.meta.url);
  const definition = JSON.parse(await readFile(new URL('theme.json', dir), 'utf8'));
  definition.customCss = await readFile(new URL('style.css', dir), 'utf8');
  const neon = schema.validateTheme(definition).theme;
  const pro = [{ id: 'neon', name: 'Neon', data: { schemaVersion: 2, definition: neon } }];

  const copy = structuredClone(neon);
  copy.meta.name = 'Not neon';
  const nudge = (hex) => `${hex.slice(0, 6)}${hex[6] === '0' ? '1' : '0'}`;
  for (const key of ['bg', 'fg', 'accent', 'accent2']) copy.tokens.colors[key] = nudge(copy.tokens.colors[key]);
  copy.customCss = `${neon.customCss}\n.qs-store .qs-card{border-width:2px}\n.qs-store .qs-title{letter-spacing:.01em}\n.qs-store .qs-tab{font-weight:700}\n.qs-store .qs-sub{font-style:italic}`;
  const checked = schema.validateTheme(copy);
  assert.ok(checked.ok, JSON.stringify(checked.errors));

  const warnings = subs.premiumCopyWarnings(checked.theme, pro);
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].themeId, 'neon');
  assert.ok(warnings[0].reasons.some((reason) => /design tokens are nearly identical/.test(reason)));
  assert.ok(warnings[0].reasons.some((reason) => /custom CSS reuses/.test(reason)));
  const nearest = subs.nearestPremium(checked.theme, pro);
  assert.equal(nearest.themeId, 'neon');
  assert.ok(nearest.tokens >= 0.75 && nearest.css >= 0.6);

  const own = validDraftData('Different');
  own.tokens.colors.accent = '#00ff00';
  assert.deepEqual(plain(subs.premiumCopyWarnings(own, pro)), []);
  assert.ok(subs.nearestPremium(own, pro).score < 0.5);
});

test('tokens sealed with a previous key keep working and are re-encrypted with the current key on use', async () => {
  const rotated = { THEME_TOKEN_KEY: `2:${randomBytes(32).toString('base64')}`, THEME_TOKEN_KEY_PREVIOUS: `1:${KEY}` };
  const t = await setup({ env: rotated });
  const draft = await t.addDraft();
  const old = (await load('lib/github-connection.js', { env: ENV })).sealToken(OWNER.id, TOKEN, ENV);
  await t.db.prisma.githubConnection.create({ data: { userId: OWNER.id, githubUserId: '1001', githubLogin: 'octo', scopes: 'public_repo', ...old } });
  assert.equal((await t.api.submit(draft.id)).status, 201);
  const [row] = t.db.tables.githubConnection;
  assert.equal(row.keyVersion, 2);
  assert.notEqual(row.tokenCiphertext, old.tokenCiphertext);
  const connection = await load('lib/github-connection.js', { env: { ...ENV, ...rotated } });
  assert.equal(connection.openToken(row, { ...ENV, ...rotated }), TOKEN);
  assert.equal(t.github.find(`POST api.github.com/repos/${UPSTREAM}/pulls`)[0].headers.Authorization, `Bearer ${TOKEN}`);
});

test('generated files are safe: escaped preview, no mentions in the PR body, sync compatible theme.json', () => {
  const theme = validDraftData('A & B "quoted"');
  theme.meta.name = 'A & B @someone';
  const snapshot = subs.submissionTheme(subs.reviewForSubmission(theme).theme, { login: 'octo', submissionId: 'abcdef0123456789abcdef01' });
  const files = subs.themeFiles(snapshot, 'a-b');
  assert.equal(sync.isSafeSvg(files['themes/a-b/preview.svg']), true);
  assert.match(files['themes/a-b/preview.svg'], /A &amp; B @someone/);
  const body = subs.pullBody({ theme: snapshot, slug: 'a-b', submissionId: 'abcdef0123456789abcdef01', login: 'octo', validation: subs.validationSummary(snapshot, []) });
  assert.ok(body.includes('`A & B @someone`'));
  assert.ok(!/(^|[^`])@someone/.test(body.replace(/`[^`]*`/g, '')));
  const definition = JSON.parse(files['themes/a-b/theme.json']);
  assert.equal(definition.customCss, undefined);
  assert.equal(schema.validateTheme(definition).ok, true);
  assert.equal(subs.branchName('a-b', 'abcdef0123456789abcdef01'), 'theme/a-b-abcdef01');
  assert.equal(subs.submissionsRepo({}), UPSTREAM);
  assert.equal(subs.submissionsRepo({ THEME_SUBMISSIONS_REPO: 'bad repo' }), null);
  assert.equal(subs.publicSubmission({ id: 'x', slug: 's', version: '1.0.0', status: 'error', prUrl: 'javascript:alert(1)', validation: {}, snapshot: {} }).prUrl, null);
  assert.equal(schema.validateTheme({ schemaVersion: 2, meta: { name: 'x', submissionId: 'BAD ID' } }).ok, false);
});

let db = null;
const createdUsers = [];

before(async () => {
  if (!dbSkip) db = await testPrisma();
});

after(async () => {
  if (db) {
    await db.themeSubmission.deleteMany({ where: { ownerId: { in: createdUsers } } });
    await db.themeSlug.deleteMany({ where: { ownerId: { in: createdUsers } } });
    await dropUsers(db, createdUsers);
  }
  await closePrisma();
});

test('the GitHub tables exist with constraints, reserved slugs, draft SET NULL and token purge on deletion', { skip: dbSkip }, async () => {
  const columns = async (table) =>
    (await db.$queryRaw`SELECT column_name FROM information_schema.columns WHERE table_schema = 'quicksystems' AND table_name = ${table} ORDER BY column_name`).map((row) => row.column_name);
  assert.deepEqual(await columns('github_connections'), ['createdAt', 'githubLogin', 'githubUserId', 'keyVersion', 'revokedAt', 'scopes', 'tokenCiphertext', 'tokenIv', 'tokenTag', 'updatedAt', 'userId']);
  assert.deepEqual(await columns('theme_slugs'), ['createdAt', 'ownerId', 'slug']);
  assert.deepEqual(await columns('theme_events'), ['action', 'actorId', 'actorKind', 'createdAt', 'detail', 'draftId', 'id', 'submissionId', 'themeId']);
  for (const column of ['snapshot', 'validation', 'prNumber', 'prUrl', 'prState', 'prMergedAt', 'headSha', 'branch', 'forkFullName', 'lastSyncAt', 'lastError', 'draftId', 'version']) {
    assert.ok((await columns('theme_submissions')).includes(column), column);
  }
  const reserved = await db.themeSlug.findMany({ where: { slug: { in: ['aurora', 'midnight', 'sakura', 'editor', 'daylight', 'neon', 'blocky', 'ink', 'kingdom', 'cyber', 'grove', 'lagoon'] } } });
  assert.equal(reserved.length, 12);
  assert.ok(reserved.every((row) => row.ownerId === null));

  const owner = await makeUser(db);
  const other = await makeUser(db);
  createdUsers.push(owner.id, other.id);
  const slug = `t4-${owner.id.slice(-8)}`;

  const env = { ...ENV, ADMIN_THEME_USER_IDS: '' };
  const github = fakeGithub();
  const session = { current: { user: { id: owner.id } } };
  const mocks = {
    'next/server': { NextResponse: { json: (body, init) => Response.json(body, init) } },
    'next-auth': { getServerSession: async () => session.current },
    '@/lib/auth': { authOptions: {} },
    '@/lib/prisma': { prisma: bridge(db) },
  };
  const options = { mocks, env, globals: { fetch: github.fetch, setTimeout: (fn) => globalThis.setTimeout(fn, 0) } };
  const submit = await load('app/api/theme-drafts/[id]/submit/route.js', options);
  const refresh = await load('app/api/theme-submissions/[id]/refresh/route.js', options);
  const connection = await load('lib/github-connection.js', { env });
  const send = (handler, path, id) =>
    handler(jsonRequest(`http://localhost${path}`, { method: 'POST', headers: { origin: ORIGIN } }), { params: Promise.resolve({ id }) });

  const draft = await db.themeDraft.create({ data: { ownerId: owner.id, slug, name: 'DB theme', data: validDraftData('DB theme') } });
  await db.githubConnection.create({
    data: { userId: owner.id, githubUserId: '1001', githubLogin: 'octo', scopes: 'public_repo', ...connection.sealToken(owner.id, TOKEN, env) },
  });
  const res = await send(submit.POST, `/api/theme-drafts/${draft.id}/submit`, draft.id);
  assert.equal(res.status, 201, JSON.stringify(await res.clone().json()));
  const { submission } = await res.json();
  const row = await db.themeSubmission.findUnique({ where: { id: submission.id } });
  assert.equal(row.status, 'submitted');
  assert.equal(row.prNumber, 42);
  assert.equal(row.snapshot.meta.submissionId, submission.id);
  assert.equal((await db.themeSlug.findUnique({ where: { slug } })).ownerId, owner.id);
  assert.equal((await db.themeDraft.findUnique({ where: { id: draft.id } })).status, 'submitted');
  assert.equal(await db.themeEvent.count({ where: { submissionId: submission.id, action: 'submitted' } }), 1);

  github.state.pull = { ...github.state.pull, state: 'closed', merged: false };
  const refreshed = await send(refresh.POST, `/api/theme-submissions/${submission.id}/refresh`, submission.id);
  assert.equal(refreshed.status, 200);
  assert.equal((await db.themeSubmission.findUnique({ where: { id: submission.id } })).status, 'withdrawn');
  assert.equal((await db.themeDraft.findUnique({ where: { id: draft.id } })).status, 'draft');

  session.current = { user: { id: other.id } };
  const otherDraft = await db.themeDraft.create({ data: { ownerId: other.id, slug, name: 'Copycat', data: validDraftData('Copycat') } });
  await db.githubConnection.create({
    data: { userId: other.id, githubUserId: '1002', githubLogin: 'other', scopes: 'public_repo', ...connection.sealToken(other.id, TOKEN, env) },
  });
  assert.equal((await send(submit.POST, `/api/theme-drafts/${otherDraft.id}/submit`, otherDraft.id)).status, 409);
  assert.equal((await send(refresh.POST, `/api/theme-submissions/${submission.id}/refresh`, submission.id)).status, 404);

  await assert.rejects(() => db.$executeRawUnsafe(`UPDATE "quicksystems"."theme_submissions" SET "status" = 'bogus' WHERE "id" = '${submission.id}'`));
  await assert.rejects(() => db.$executeRawUnsafe(`UPDATE "quicksystems"."theme_submissions" SET "prState" = 'weird' WHERE "id" = '${submission.id}'`));
  await assert.rejects(() => db.themeEvent.create({ data: { actorKind: 'robot', action: 'x' } }));
  await assert.rejects(() => db.themeSlug.create({ data: { slug: 'Bad Slug', ownerId: owner.id } }));

  await db.themeDraft.delete({ where: { id: draft.id } });
  const orphan = await db.themeSubmission.findUnique({ where: { id: submission.id } });
  assert.equal(orphan.draftId, null);
  assert.equal(orphan.snapshot.meta.name, 'DB theme');

  await db.user.update({ where: { id: owner.id }, data: { deletedAt: new Date() } });
  assert.equal(await db.githubConnection.count({ where: { userId: owner.id } }), 0);
  assert.equal(await db.githubConnection.count({ where: { userId: other.id } }), 1);
  assert.equal(await db.themeSubmission.count({ where: { id: submission.id } }), 1);
});
