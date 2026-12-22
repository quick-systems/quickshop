import assert from 'node:assert/strict';
import { createVerify, generateKeyPairSync } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { after, test } from 'node:test';

import { jsonRequest, load, nextServer } from './helpers/load.mjs';
import { encodePng } from '../scripts/theme-previews.mjs';
import { buildManifest, describePng, paletteIdsOf, requiredPreviewFiles, themeSourceHash } from '../src/lib/theme-preview-manifest.js';
import { bridge, closePrisma, dbSkip, dropUsers, makeUser, testPrisma, uid } from './helpers/db.mjs';

const ADMIN = { id: 'user_admin', name: 'Admin', discordUsername: 'admin', deletedAt: null };
const ENV_ADMIN = { id: 'user_envadmin', name: 'Env', discordUsername: 'env', deletedAt: null };
const DISCORD_ADMIN = { id: 'user_discordadmin', name: 'Disc', discordUsername: 'disc', deletedAt: null };
const AUTHOR = { id: 'user_author', name: 'Author', discordUsername: 'author', deletedAt: null };
const STRANGER = { id: 'user_stranger', name: 'Stranger', discordUsername: 'stranger', deletedAt: null };
const GONE = { id: 'user_gone', name: 'Gone', discordUsername: 'gone', deletedAt: new Date() };
const DISCORD_ID = '123456789012345678';
const ORIGIN = 'http://localhost';
const UPSTREAM = 'quick-systems/quickshop-themes';
const MERGE_SHA = 'c'.repeat(40);
const HEAD_SHA = 'e'.repeat(40);
const MAIN_SHA = 'd'.repeat(40);
const FORK = 'octo/quickshop-themes';
const APP_TOKEN = 'ghs_installation_token_secret_value';
const APP_KEYS = generateKeyPairSync('rsa', { modulusLength: 2048 });
const APP_ENV = {
  THEME_GITHUB_APP_ID: '42',
  THEME_GITHUB_APP_INSTALLATION_ID: '123',
  THEME_GITHUB_APP_PRIVATE_KEY: Buffer.from(APP_KEYS.privateKey.export({ type: 'pkcs1', format: 'pem' })).toString('base64'),
};
const ENV = { ADMIN_THEME_USER_IDS: `${ENV_ADMIN.id},${DISCORD_ID}`, ADMIN_PASSWORD: 'stats-password', ...APP_ENV };

const schema = await load('lib/theme-schema.js');
const subs = await load('lib/theme-submissions.js');
const review = await load('lib/theme-review.js');
const look = await load('lib/storefront-theme.js');
const themePublic = await load('lib/theme-public.js');

function themeData(name = 'Night Market', extra = {}) {
  const theme = schema.defaultTheme();
  theme.meta = { ...theme.meta, name, version: '1.2.0', description: 'Dark market', tags: ['dark'] };
  theme.tokens.colors.accent = '#123456';
  theme.customCss = '.qs-store .qs-card { border-width: 2px }';
  Object.assign(theme, extra);
  const checked = subs.reviewForSubmission(theme);
  assert.ok(checked.ok);
  return checked.theme;
}

function snapshotFor(id, theme = themeData()) {
  return subs.submissionTheme(theme, { login: 'octo', submissionId: id });
}

function memoryDb() {
  const tables = {
    user: [ADMIN, ENV_ADMIN, DISCORD_ADMIN, AUTHOR, STRANGER, GONE].map((user) => ({ ...user })),
    account: [{ userId: DISCORD_ADMIN.id, provider: 'discord', providerAccountId: DISCORD_ID }, { userId: STRANGER.id, provider: 'discord', providerAccountId: '999999999999' }],
    adminRole: [{ userId: ADMIN.id, role: 'themes_admin', grantedAt: new Date(), grantedBy: null }, { userId: GONE.id, role: 'themes_admin', grantedAt: new Date(), grantedBy: null }],
    adminAuditLog: [],
    theme: [],
    themeSubmission: [],
    themeEvent: [],
    themeDeletionRequest: [],
    themePreviewRun: [],
    themeSlug: [{ slug: 'aurora', ownerId: null }, { slug: 'submissions', ownerId: null }],
    themeDraft: [],
    shop: [],
  };
  const touched = new Set();
  let seq = 0;
  const same = (a, b) => (a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : a === b);
  const matches = (row, where = {}) =>
    Object.entries(where).every(([key, cond]) => {
      if (key === 'userId_role') return row.userId === cond.userId && row.role === cond.role;
      if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
        if ('in' in cond) return cond.in.includes(row[key]);
        if ('not' in cond) return !same(row[key] ?? null, cond.not);
      }
      return same(row[key] ?? null, cond ?? null);
    });
  const pick = (name, row, select) => {
    if (!select) return structuredClone(row);
    const out = {};
    for (const [key, value] of Object.entries(select)) {
      if (value === true) out[key] = structuredClone(row[key] ?? null);
      else if (key === 'owner' && (name === 'themeSubmission' || name === 'themeSlug')) {
        const owner = tables.user.find((user) => user.id === row.ownerId);
        out.owner = owner ? pick('user', owner, value.select) : null;
      }
    }
    return out;
  };
  const model = (name) => {
    const rows = tables[name];
    const keyOf = name === 'themeSlug' ? 'slug' : 'id';
    return {
      findUnique: async ({ where, select }) => {
        touched.add(name);
        const row = rows.find((item) => matches(item, where));
        return row ? pick(name, row, select) : null;
      },
      findFirst: async ({ where, select }) => {
        touched.add(name);
        const row = rows.find((item) => matches(item, where));
        return row ? pick(name, row, select) : null;
      },
      findMany: async ({ where, select, orderBy } = {}) => {
        touched.add(name);
        const out = rows.filter((item) => matches(item, where));
        if (orderBy?.createdAt === 'desc') out.sort((a, b) => b.createdAt - a.createdAt);
        return out.map((row) => pick(name, row, select));
      },
      count: async ({ where } = {}) => {
        touched.add(name);
        return rows.filter((item) => matches(item, where)).length;
      },
      groupBy: async ({ by, where }) => {
        touched.add(name);
        const counts = new Map();
        for (const row of rows.filter((item) => matches(item, where))) counts.set(row[by[0]], (counts.get(row[by[0]]) ?? 0) + 1);
        return [...counts].map(([value, count]) => ({ [by[0]]: value, _count: { _all: count } }));
      },
      create: async ({ data, select }) => {
        touched.add(name);
        const row = { createdAt: new Date(Date.now() + ++seq), ...structuredClone(data) };
        if (row[keyOf] === undefined) row[keyOf] = `${name}${String(seq).padStart(6, '0')}`;
        rows.push(row);
        return pick(name, row, select);
      },
      createMany: async ({ data }) => {
        touched.add(name);
        for (const entry of data) rows.push({ id: `${name}${String(++seq).padStart(6, '0')}`, createdAt: new Date(Date.now() + seq), ...structuredClone(entry) });
        return { count: data.length };
      },
      update: async ({ where, data, select }) => {
        touched.add(name);
        const row = rows.find((item) => matches(item, where));
        if (!row) throw Object.assign(new Error('missing'), { code: 'P2025' });
        Object.assign(row, structuredClone(data), { updatedAt: new Date() });
        return pick(name, row, select);
      },
      updateMany: async ({ where, data }) => {
        touched.add(name);
        const hit = rows.filter((item) => matches(item, where));
        for (const row of hit) Object.assign(row, structuredClone(data), { updatedAt: new Date() });
        return { count: hit.length };
      },
      deleteMany: async ({ where }) => {
        touched.add(name);
        const hit = rows.filter((item) => matches(item, where));
        for (const row of hit) rows.splice(rows.indexOf(row), 1);
        return { count: hit.length };
      },
      upsert: async ({ where, create, update }) => {
        touched.add(name);
        const row = rows.find((item) => matches(item, where));
        if (row) return Object.assign(row, structuredClone(update));
        rows.push(structuredClone(create));
        return create;
      },
    };
  };
  const prisma = Object.fromEntries(Object.keys(tables).map((name) => [name, model(name)]));
  prisma.$transaction = async (fn) => fn(prisma);
  return { prisma, tables, touched };
}

const PREVIEW_PNG = encodePng(400, 300, Buffer.alloc(400 * 300 * 3, 90));

function withPreviews(files) {
  const out = { ...files };
  for (const path of Object.keys(files)) {
    const match = /^themes\/([a-z0-9_-]+)\/theme\.json$/.exec(path);
    if (!match) continue;
    const slug = match[1];
    const themeJson = String(files[path]);
    const css = files[`themes/${slug}/style.css`] ?? null;
    const paletteIds = paletteIdsOf(JSON.parse(themeJson));
    const info = describePng(PREVIEW_PNG);
    const required = requiredPreviewFiles(paletteIds);
    const manifest = buildManifest({ slug, paletteIds, sourceHash: themeSourceHash({ themeJson, styleCss: css === null ? null : String(css) }), generatedAt: new Date('2026-12-06T00:00:00Z'), files: new Map(required.map((spec) => [spec.file, info])) });
    for (const spec of required) out[`themes/${slug}/previews/${spec.file}`] = PREVIEW_PNG;
    out[`themes/${slug}/previews/manifest.json`] = JSON.stringify(manifest);
  }
  return out;
}

function fakeGithub() {
  const state = {
    pull: {
      number: 7,
      state: 'open',
      merged: false,
      merged_at: null,
      mergeable: true,
      mergeable_state: 'clean',
      base: { ref: 'main', repo: { full_name: UPSTREAM, default_branch: 'main' } },
      head: { sha: HEAD_SHA, ref: 'theme/night-market-1', repo: { full_name: FORK } },
      merge_commit_sha: null,
    },
    files: {},
    prFiles: null,
    checkRuns: [{ name: 'validate', status: 'completed', conclusion: 'success' }],
    behindBy: 0,
    tokenStatus: 201,
    tokenPermissions: { contents: 'write', pull_requests: 'write', checks: 'read', statuses: 'read', metadata: 'read' },
    pullStatus: 200,
    mergeStatus: 200,
    mergeFilesLater: false,
    mergeGate: null,
    afterMergePull: null,
    reviews: [],
    merges: [],
    jwts: [],
    calls: [],
  };
  const publishMain = (files) => {
    for (const key of Object.keys(state.files)) if (key.startsWith(`/${UPSTREAM}/${MAIN_SHA}/`)) delete state.files[key];
    const set = state.noPreviews ? files : withPreviews(files);
    for (const [path, content] of Object.entries(set)) state.files[`/${UPSTREAM}/${MAIN_SHA}/${path}`] = content;
  };
  const fakeMerge = (files) => {
    state.pull = { ...state.pull, state: 'closed', merged: true, merged_at: '2026-12-02T08:00:00Z', merge_commit_sha: MERGE_SHA };
    for (const [path, content] of Object.entries(files)) state.files[`/${UPSTREAM}/${MERGE_SHA}/${path}`] = content;
    publishMain(files);
  };
  const headFiles = () =>
    Object.fromEntries(
      Object.entries(state.files)
        .filter(([path]) => path.startsWith(`/${FORK}/${HEAD_SHA}/`))
        .map(([path, content]) => [path.slice(`/${FORK}/${HEAD_SHA}/`.length), content])
    );
  const fetch = async (url, init = {}) => {
    const u = new URL(url);
    const method = init.method ?? 'GET';
    const auth = init.headers?.Authorization ?? null;
    state.calls.push({ url: String(url), method, headers: init.headers ?? {}, body: init.body ?? null });
    const api = u.host === 'api.github.com';
    if (api && method === 'POST' && u.pathname === '/app/installations/123/access_tokens') {
      const jwt = String(auth).replace(/^Bearer /, '');
      const [header, payload, signature] = jwt.split('.');
      const valid = createVerify('RSA-SHA256').update(`${header}.${payload}`).verify(APP_KEYS.publicKey, Buffer.from(signature, 'base64url'));
      state.jwts.push({ valid, payload: JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')), body: JSON.parse(init.body) });
      if (!valid) return Response.json({ message: 'bad jwt' }, { status: 401 });
      if (state.tokenStatus !== 201) return Response.json({ message: 'nope' }, { status: state.tokenStatus });
      return Response.json({ token: APP_TOKEN, permissions: state.tokenPermissions }, { status: 201 });
    }
    const prPath = `/repos/${UPSTREAM}/pulls/7`;
    if (api && u.pathname === prPath && method === 'GET') {
      if (state.pullStatus !== 200) return Response.json({ message: 'boom' }, { status: state.pullStatus });
      if (state.pull === null) return Response.json({ message: 'boom' }, { status: 500 });
      return Response.json(state.pull);
    }
    if (api && u.pathname === `${prPath}/files`) {
      const names = state.prFiles ?? Object.keys(headFiles());
      const page = Number(u.searchParams.get('page') ?? 1);
      return Response.json(names.slice((page - 1) * 100, page * 100).map((filename) => ({ filename })));
    }
    if (api && u.pathname === `/repos/${UPSTREAM}/commits/${HEAD_SHA}/check-runs`) return Response.json({ total_count: state.checkRuns.length, check_runs: state.checkRuns });
    if (api && u.pathname === `/repos/${UPSTREAM}/branches/main`) return Response.json({ name: 'main', commit: { sha: MAIN_SHA } });
    if (api && u.pathname === `/repos/${UPSTREAM}/compare/${MAIN_SHA}...${HEAD_SHA}`) return Response.json({ status: state.behindBy ? 'diverged' : 'ahead', behind_by: state.behindBy, ahead_by: 1 });
    if (api && method === 'POST' && u.pathname === `${prPath}/reviews`) {
      assert.equal(auth, `Bearer ${APP_TOKEN}`);
      state.reviews.push(JSON.parse(init.body));
      return Response.json({ id: 1, state: 'APPROVED' });
    }
    if (api && method === 'PUT' && u.pathname === `${prPath}/merge`) {
      assert.equal(auth, `Bearer ${APP_TOKEN}`);
      const body = JSON.parse(init.body);
      state.merges.push(body);
      if (state.mergeGate) await state.mergeGate;
      if (state.mergeStatus !== 200 && state.mergeStatus !== 'merged_then_502') return Response.json({ message: 'Required status check "validate" is expected.' }, { status: state.mergeStatus });
      fakeMerge(state.mergeFilesLater ? {} : headFiles());
      if (state.afterMergePull) state.pull = { ...state.pull, ...state.afterMergePull };
      if (state.mergeStatus === 'merged_then_502') return Response.json({ message: 'bad gateway' }, { status: 502 });
      return Response.json({ merged: true, sha: MERGE_SHA, message: 'Pull Request successfully merged' });
    }
    if (u.host === 'raw.githubusercontent.com') {
      const body = state.files[u.pathname];
      return body === undefined ? new Response('missing', { status: 404 }) : new Response(body);
    }
    if (method !== 'GET') return new Response('no', { status: 405 });
    return new Response('unexpected', { status: 500 });
  };
  return {
    state,
    fetch,
    merge(files) {
      state.pull = { ...state.pull, state: 'closed', merged: true, merged_at: '2026-12-02T08:00:00Z', merge_commit_sha: MERGE_SHA };
      for (const key of Object.keys(state.files)) if (key.startsWith(`/${UPSTREAM}/${MERGE_SHA}/`)) delete state.files[key];
      for (const [path, content] of Object.entries(files)) state.files[`/${UPSTREAM}/${MERGE_SHA}/${path}`] = content;
      publishMain(files);
    },
    publishMain,
    head(files) {
      for (const [path, content] of Object.entries(files)) state.files[`/${FORK}/${HEAD_SHA}/${path}`] = content;
    },
    publishMergedFiles() {
      for (const [path, content] of Object.entries(headFiles())) state.files[`/${UPSTREAM}/${MERGE_SHA}/${path}`] = content;
      publishMain(headFiles());
    },
  };
}

async function setup({ env = {}, user = ADMIN, limited = false } = {}) {
  const db = memoryDb();
  const github = fakeGithub();
  const current = { session: user ? { user: { id: user.id } } : null };
  const limits = [];
  const mocks = {
    'next-auth': { getServerSession: async () => current.session },
    '@/lib/auth': { authOptions: {} },
    '@/lib/prisma': { prisma: db.prisma },
    '@/lib/ratelimit': {
      rateLimit: async (key, limit, windowSec, options) => {
        limits.push({ key, limit, windowSec, options });
        return limited ? { ok: false, retryAfter: 30 } : { ok: true, retryAfter: 0 };
      },
    },
  };
  const options = { env: { ...ENV, ...env }, mocks, globals: { fetch: github.fetch } };
  const overview = await load('app/api/admin/themes/route.js', options);
  const theme = await load('app/api/admin/themes/[id]/route.js', options);
  const submission = await load('app/api/admin/theme-submissions/[id]/route.js', options);
  const slugList = await load('app/api/admin/theme-slugs/route.js', options);
  const slugRoute = await load('app/api/admin/theme-slugs/[slug]/route.js', options);
  const params = (id) => ({ params: Promise.resolve({ id }) });
  const post = (path, body, headers = { origin: ORIGIN }) => jsonRequest(`${ORIGIN}${path}`, { body, headers });
  const get = (path) => jsonRequest(`${ORIGIN}${path}`, { method: 'GET' });
  const api = {
    overview: () => overview.GET(get('/api/admin/themes')),
    theme: (id) => theme.GET(get(`/api/admin/themes/${id}`), params(id)),
    themeAction: (id, body, headers) => theme.POST(post(`/api/admin/themes/${id}`, body, headers), params(id)),
    submission: (id) => submission.GET(get(`/api/admin/theme-submissions/${id}`), params(id)),
    act: (id, body, headers) => submission.POST(post(`/api/admin/theme-submissions/${id}`, body, headers), params(id)),
    slugs: () => slugList.GET(get('/api/admin/theme-slugs')),
    slugAction: (slug, body, headers) => slugRoute.POST(post(`/api/admin/theme-slugs/${slug}`, body, headers), { params: Promise.resolve({ slug }) }),
  };
  let next = 0;
  const addSubmission = (data = {}) => {
    const id = `sub${String(++next).padStart(9, '0')}abc`;
    const snapshot = data.snapshot ?? snapshotFor(id);
    const row = {
      id,
      draftId: data.draftId ?? null,
      ownerId: AUTHOR.id,
      slug: 'night-market',
      version: '1.2.0',
      status: 'submitted',
      validation: { ok: true, warnings: [], submittedHeadSha: HEAD_SHA },
      snapshot,
      prNumber: 7,
      prUrl: `https://github.com/${UPSTREAM}/pull/7`,
      prState: 'open',
      prMergedAt: null,
      headSha: HEAD_SHA,
      branch: 'theme/night-market-1',
      forkFullName: 'octo/quickshop-themes',
      lastSyncAt: null,
      lastError: null,
      reviewNote: null,
      mergeCommitSha: null,
      contentCheck: null,
      createdAt: new Date(Date.now() - 1000 + next),
      updatedAt: new Date(),
      ...data,
    };
    db.tables.themeSubmission.push(row);
    if (!db.tables.themeSlug.some((slug) => slug.slug === row.slug)) db.tables.themeSlug.push({ slug: row.slug, ownerId: AUTHOR.id });
    return row;
  };
  const addTheme = (data = {}) => {
    const row = {
      id: 'aurora',
      name: 'Aurora',
      author: 'quick systems',
      image: null,
      data: schema.storedThemeData(themeData('Aurora'), { commit: 'a'.repeat(40) }),
      proOnly: false,
      source: 'github',
      syncedAt: new Date('2026-11-01T00:00:00Z'),
      status: 'published',
      visibility: 'public',
      version: '1.0.0',
      submissionId: null,
      premiumManaged: false,
      createdAt: new Date('2026-11-01T00:00:00Z'),
      ...data,
    };
    db.tables.theme.push(row);
    return row;
  };
  return { db, github, api, limits, addSubmission, addTheme, as: (who) => { current.session = who ? { user: { id: who.id } } : null; } };
}

const json = async (res) => res.json();

test('themes admin access comes from admin_roles or the bootstrap allowlist, never from the stats password', async () => {
  const admin = await load('lib/theme-admin.js');
  const { prisma } = memoryDb();
  const env = { ADMIN_THEME_USER_IDS: `${ENV_ADMIN.id}, ${DISCORD_ID}` };
  assert.equal(await admin.themeAdminSource(ADMIN, { prisma, env: {} }), 'role');
  assert.equal(await admin.themeAdminSource(ENV_ADMIN, { prisma, env }), 'env');
  assert.equal(await admin.themeAdminSource(DISCORD_ADMIN, { prisma, env }), 'env');
  assert.equal(await admin.themeAdminSource(DISCORD_ADMIN, { prisma, env: {} }), null);
  assert.equal(await admin.themeAdminSource(STRANGER, { prisma, env }), null);
  assert.equal(await admin.themeAdminSource(GONE, { prisma, env: { ADMIN_THEME_USER_IDS: GONE.id } }), null);
  assert.equal(await admin.isThemeAdmin(null, { prisma, env }), false);

  const anonymous = await admin.requireThemeAdmin(null, { prisma, env });
  assert.deepEqual([anonymous.status, anonymous.message, anonymous.admin], [401, 'Sign in with Discord to manage themes', undefined]);
  assert.equal((await admin.requireThemeAdmin({ user: { id: GONE.id } }, { prisma, env })).status, 401);
  assert.equal((await admin.requireThemeAdmin({ user: { id: STRANGER.id } }, { prisma, env })).status, 403);
  assert.equal((await admin.requireThemeAdmin({ user: { id: ADMIN.id } }, { prisma, env })).admin.source, 'role');

  for (const [who, status] of [[null, 401], [STRANGER, 403], [GONE, 401], [ADMIN, 200], [ENV_ADMIN, 200], [DISCORD_ADMIN, 200]]) {
    const t = await setup({ user: who });
    assert.equal((await t.api.overview()).status, status, who?.id ?? 'anonymous');
  }

  const stats = await load('lib/admin-auth.js', {
    env: { ADMIN_PASSWORD: 'stats-password' },
    mocks: {
      'next/headers': { cookies: async () => ({ get: () => null }) },
      'next-auth': { getServerSession: async () => null },
      '@/lib/auth': { authOptions: {} },
      '@/lib/prisma': { prisma: {} },
    },
  });
  const cookie = stats.sessionCookie(ADMIN.id);
  assert.ok(stats.verifyToken(cookie.value, ADMIN.id));
  const t = await setup({ user: null });
  const res = await t.api.overview();
  assert.equal(res.status, 401);
  const withCookie = jsonRequest(`${ORIGIN}/api/admin/themes/aurora`, { body: { action: 'hide' }, headers: { origin: ORIGIN, cookie: `qs_admin=${cookie.value}` } });
  const route = await load('app/api/admin/themes/[id]/route.js', {
    env: ENV,
    mocks: {
      'next-auth': { getServerSession: async () => null },
      '@/lib/auth': { authOptions: {} },
      '@/lib/prisma': { prisma: memoryDb().prisma },
      '@/lib/ratelimit': { rateLimit: async () => ({ ok: true }) },
    },
  });
  assert.equal((await route.POST(withCookie, { params: Promise.resolve({ id: 'aurora' }) })).status, 401);
  for (const file of ['lib/theme-admin.js', 'lib/theme-admin-server.js', 'app/admin/themes/page.js', 'app/api/admin/themes/route.js']) {
    const source = await readFile(new URL(`../src/${file}`, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /admin-auth|qs_admin|ADMIN_PASSWORD/, file);
  }
});

test('admin routes require a same origin request, rate limit mutations and are covered by the CSRF proxy', async () => {
  const t = await setup();
  t.addTheme();
  assert.equal((await t.api.themeAction('aurora', { action: 'hide' }, {})).status, 403);
  assert.equal((await t.api.themeAction('aurora', { action: 'hide' }, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await t.api.act('sub000000001abc', { action: 'start_review' }, { origin: 'https://evil.example' })).status, 403);
  assert.equal(t.db.tables.theme[0].status, 'published');
  assert.equal(t.db.tables.adminAuditLog.length, 0);

  assert.equal((await t.api.themeAction('aurora', { action: 'hide' })).status, 200);
  assert.equal(t.limits.at(-1).key, `theme-admin:${ADMIN.id}`);
  assert.equal(t.limits.at(-1).options.failClosed, true);

  const limited = await setup({ limited: true });
  limited.addTheme();
  const res = await limited.api.themeAction('aurora', { action: 'hide' });
  assert.equal(res.status, 429);
  assert.equal(res.headers.get('retry-after'), '30');
  assert.equal(limited.db.tables.theme[0].status, 'published');

  const big = await t.api.themeAction('aurora', { action: 'edit_metadata', description: 'x'.repeat(20000) });
  assert.equal(big.status, 413);
  assert.equal((await t.api.themeAction('../etc', { action: 'hide' })).status, 404);
  assert.equal((await t.api.act('BAD-ID', { action: 'approve' })).status, 404);
  assert.equal((await t.api.themeAction('aurora', { action: 'merge' })).status, 400);
  assert.equal((await t.api.act('sub000000001abc', { action: 'merge' })).status, 400);

  const { proxy } = await load('proxy.js', { mocks: { 'next/server': { NextResponse: { next: () => new Response(null, { status: 200 }), json: (body, init) => Response.json(body, init) } } } });
  const blocked = jsonRequest(`${ORIGIN}/api/admin/themes/aurora`, { body: {}, headers: { origin: 'https://evil.example' } });
  Object.defineProperty(blocked, 'cookies', { value: { getAll: () => [{ name: '__Secure-next-auth.session-token', value: 'x' }] } });
  assert.equal(proxy(blocked).status, 403);
});

test('only Approve & Merge writes to GitHub, through the GitHub App module, and refresh stays read only', async () => {
  for (const file of ['lib/theme-review.js', 'lib/theme-admin.js', 'lib/theme-admin-server.js', 'app/api/admin/theme-submissions/[id]/route.js', 'components/admin/ThemeAdmin.js']) {
    const source = await readFile(new URL(`../src/${file}`, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /\/merge["'`]|pulls\/\$\{[^}]+\}\/merge|merge_method/, file);
  }
  const app = await readFile(new URL('../src/lib/theme-github-app.js', import.meta.url), 'utf8');
  assert.match(app, /merge_method: "squash"/);
  assert.doesNotMatch(app, /console\./);
  const t = await setup();
  const row = t.addSubmission({ status: 'approved', prState: 'open' });
  await t.api.act(row.id, { action: 'refresh' });
  assert.ok(t.github.state.calls.every((call) => call.method === 'GET'));
});

const SUBMISSION_STATUSES = ['submitted', 'in_review', 'approved', 'merging', 'merged', 'merge_failed', 'publishing', 'publish_failed', 'rejected', 'published', 'withdrawn', 'error'];

test('every submission transition is allowed only from its source statuses', async () => {
  const allowed = {
    start_review: ['submitted'],
    reject: ['submitted', 'in_review', 'approved', 'merge_failed'],
  };
  const targets = { start_review: 'in_review', reject: 'rejected' };
  for (const [action, from] of Object.entries(allowed)) {
    for (const status of SUBMISSION_STATUSES) {
      const t = await setup();
      const row = t.addSubmission({ status, draftId: 'draft000001' });
      t.db.tables.themeDraft.push({ id: 'draft000001', ownerId: AUTHOR.id, status: from.includes(status) ? 'submitted' : 'draft' });
      const body = { action };
      if (action === 'reject') body.reason = 'Contrast is too low on buttons';
      const res = await t.api.act(row.id, body);
      if (from.includes(status)) {
        assert.equal(res.status, 200, `${action} from ${status}`);
        assert.equal(t.db.tables.themeSubmission[0].status, targets[action]);
        const event = t.db.tables.themeEvent.at(-1);
        assert.equal(event.actorKind, 'admin');
        assert.equal(event.actorId, ADMIN.id);
        assert.equal(event.submissionId, row.id);
        const audit = t.db.tables.adminAuditLog.at(-1);
        assert.deepEqual([audit.actorId, audit.app, audit.action, audit.targetType, audit.targetId], [ADMIN.id, 'quickshop', `submission_${action}`, 'theme_submission', row.id]);
      } else {
        assert.equal(res.status, 409, `${action} from ${status}`);
        assert.equal(t.db.tables.themeSubmission[0].status, status);
        assert.equal(t.db.tables.themeEvent.length, 0);
        assert.deepEqual(t.db.tables.adminAuditLog, []);
      }
    }
  }
  const t = await setup();
  const row = t.addSubmission({ status: 'in_review' });
  assert.equal((await t.api.act(row.id, { action: 'approve' })).status, 400);
  assert.equal(t.db.tables.themeSubmission[0].status, 'in_review');
});

test('reject needs a reason, which is stored and shown to the author, and unlocks the draft', async () => {
  const t = await setup();
  const row = t.addSubmission({ status: 'in_review', draftId: 'draft000001' });
  t.db.tables.themeDraft.push({ id: 'draft000001', ownerId: AUTHOR.id, status: 'in_review' });
  for (const reason of [undefined, '', '  ', 'no', 'x'.repeat(1001)]) {
    assert.equal((await t.api.act(row.id, { action: 'reject', reason })).status, 400);
  }
  assert.equal(t.db.tables.themeSubmission[0].status, 'in_review');
  const res = await t.api.act(row.id, { action: 'reject', reason: 'The <b>hero</b> text is unreadable\r\non mobile' });
  assert.equal(res.status, 200);
  const stored = t.db.tables.themeSubmission[0];
  assert.equal(stored.status, 'rejected');
  assert.equal(stored.reviewNote, 'The <b>hero</b> text is unreadable\non mobile');
  assert.equal(stored.reviewedBy, ADMIN.id);
  assert.equal(t.db.tables.themeDraft[0].status, 'rejected');
  assert.equal(t.db.tables.themeEvent.at(-1).detail.reason, stored.reviewNote);
  const author = subs.publicSubmission(stored);
  assert.equal(author.reviewNote, stored.reviewNote);
  assert.equal(subs.publicSubmission({ ...stored, status: 'approved' }).reviewNote, null);
  const page = await readFile(new URL('../src/app/app/themes/submissions/page.js', import.meta.url), 'utf8');
  assert.match(page, /\{item\.reviewNote\}/);
  assert.doesNotMatch(page, /dangerouslySetInnerHTML/);
});

test('publish needs a verified merge of exactly the approved snapshot and there is no manual publish', async () => {
  const t = await setup();
  const row = t.addSubmission({ status: 'in_review', draftId: 'draft000001' });
  t.db.tables.themeDraft.push({ id: 'draft000001', ownerId: AUTHOR.id, status: 'in_review' });
  const hash = review.canonicalTheme(row.snapshot).hash;

  let res = await t.api.act(row.id, { action: 'publish' });
  assert.equal(res.status, 409);
  assert.equal(t.db.tables.themeSubmission[0].status, 'in_review');
  res = await t.api.act(row.id, { action: 'publish', confirmManual: true, snapshotHash: hash });
  assert.equal(res.status, 400);
  assert.equal(t.db.tables.theme.length, 0);

  t.db.tables.themeSubmission[0].status = 'approved';
  res = await t.api.act(row.id, { action: 'publish' });
  assert.equal(res.status, 409);
  assert.match((await json(res)).message, /not merged/);
  assert.equal(t.db.tables.themeSubmission[0].status, 'approved');
  assert.equal(t.db.tables.theme.length, 0);

  const files = subs.themeFiles(row.snapshot, row.slug);
  const tampered = { ...files, [`themes/${row.slug}/style.css`]: '.qs-store .qs-card{border-width:9px}\n' };
  t.github.merge(tampered);
  res = await t.api.act(row.id, { action: 'refresh' });
  assert.equal(res.status, 200);
  let stored = t.db.tables.themeSubmission[0];
  assert.equal(stored.prState, 'merged');
  assert.equal(stored.mergeCommitSha, MERGE_SHA);
  assert.equal(stored.contentCheck.status, 'mismatch');
  assert.deepEqual(stored.contentCheck.mismatches, ['customCss']);
  res = await t.api.act(row.id, { action: 'publish' });
  assert.equal(res.status, 409);
  assert.match((await json(res)).message, /differ/);
  assert.equal(t.db.tables.themeSubmission[0].status, 'publish_failed');
  assert.equal(t.db.tables.theme.length, 0);
  const detail = await json(await t.api.submission(row.id));
  assert.equal(detail.submission.contentCheck.status, 'mismatch');
  assert.ok(detail.readiness.problems.some((problem) => problem.code === 'content_mismatch'));
  assert.equal(detail.retryPublish, true);

  t.github.merge({ [`themes/${row.slug}/style.css`]: files[`themes/${row.slug}/style.css`] });
  res = await t.api.act(row.id, { action: 'publish' });
  assert.equal(res.status, 502);
  assert.equal(t.db.tables.themeSubmission[0].contentCheck.status, 'missing');

  t.github.merge(files);
  res = await t.api.act(row.id, { action: 'publish' });
  assert.equal(res.status, 200);
  stored = t.db.tables.themeSubmission[0];
  assert.equal(stored.status, 'published');
  assert.equal(stored.publishMode, 'merged');
  assert.equal(stored.publishedBy, ADMIN.id);
  assert.equal(stored.contentCheck.status, 'match');
  assert.equal(stored.contentCheck.snapshotHash, hash);
  const theme = t.db.tables.theme.find((item) => item.id === row.slug);
  assert.equal(theme.source, 'submission');
  assert.equal(theme.status, 'published');
  assert.equal(theme.visibility, 'public');
  assert.equal(theme.proOnly, false);
  assert.equal(theme.publishMode, 'merged');
  assert.equal(theme.submissionId, row.id);
  assert.equal(theme.data.commit, MERGE_SHA);
  assert.equal(theme.data.snapshotHash, hash);
  assert.equal(theme.data.definition.customCss, '.qs-store .qs-card{border-width:2px}');
  assert.equal(t.db.tables.themeDraft[0].status, 'draft');
  const published = t.db.tables.themeEvent.find((event) => event.action === 'published');
  assert.deepEqual([published.actorKind, published.actorId, published.themeId], ['admin', ADMIN.id, row.slug]);
  const audit = t.db.tables.adminAuditLog.filter((entry) => entry.action === 'submission_publish');
  assert.deepEqual(audit.map((entry) => entry.detail.result), ['failed', 'failed', 'failed', 'failed', 'published']);
  assert.equal(audit.at(-1).detail.mode, 'merged');
  assert.equal(t.github.state.merges.length, 0);
});

test('a snapshot that fails revalidation, a platform slug collision or a lost slug is never published', async () => {
  const publishMerged = async (t, row) => {
    t.github.merge(subs.themeFiles(row.snapshot, row.slug));
    await t.api.act(row.id, { action: 'refresh' });
    return t.api.act(row.id, { action: 'publish' });
  };
  const bad = await setup();
  const snapshot = snapshotFor('sub000000001abc');
  snapshot.customCss = 'body { background: url(https://evil.example/x.png) }';
  const broken = bad.addSubmission({ status: 'approved', snapshot });
  bad.github.merge({ [`themes/${broken.slug}/theme.json`]: JSON.stringify({ ...snapshot, schemaVersion: 2 }) });
  const refused = await bad.api.act(broken.id, { action: 'publish' });
  assert.ok([409, 422].includes(refused.status));
  assert.equal(bad.db.tables.theme.length, 0);
  const merge = await bad.api.act(bad.addSubmission({ slug: 'broken-two', status: 'in_review', snapshot }).id, { action: 'approve_merge', headSha: HEAD_SHA, snapshotHash: 'f'.repeat(64) });
  assert.equal(merge.status, 422);

  const collide = await setup();
  collide.addTheme({ id: 'night-market', source: 'github' });
  const mine = collide.addSubmission({ status: 'approved' });
  const collision = await publishMerged(collide, mine);
  assert.equal(collision.status, 409);
  assert.match((await json(collision)).message, /platform theme/);
  assert.equal(collide.db.tables.themeSubmission[0].status, 'publish_failed');

  const stolen = await setup();
  const other = stolen.addSubmission({ status: 'approved' });
  stolen.db.tables.themeSlug.find((slug) => slug.slug === 'night-market').ownerId = STRANGER.id;
  assert.equal((await publishMerged(stolen, other)).status, 409);
  assert.equal(stolen.db.tables.theme.length, 0);
});

test('refresh maps a closed pull request to withdrawn and records a changed head', async () => {
  const t = await setup();
  const row = t.addSubmission({ status: 'in_review', draftId: 'draft000001' });
  t.db.tables.themeDraft.push({ id: 'draft000001', ownerId: AUTHOR.id, status: 'in_review' });
  t.github.state.pull = { ...t.github.state.pull, state: 'closed', head: { sha: 'f'.repeat(40) } };
  const res = await t.api.act(row.id, { action: 'refresh' });
  assert.equal(res.status, 200);
  const stored = t.db.tables.themeSubmission[0];
  assert.equal(stored.status, 'withdrawn');
  assert.equal(stored.validation.headChanged, true);
  assert.equal(t.db.tables.themeDraft[0].status, 'draft');
  const actions = t.db.tables.themeEvent.map((event) => event.action);
  for (const action of ['pr_head_changed', 'pr_closed', 'withdrawn', 'admin_refresh']) assert.ok(actions.includes(action), action);
  assert.equal(t.db.tables.adminAuditLog.at(-1).action, 'submission_refresh');

  const down = await setup();
  const r2 = down.addSubmission();
  down.github.state.pull = null;
  const failing = await load('lib/theme-review.js');
  const result = await failing.runSubmissionAction({
    prisma: down.db.prisma,
    admin: ADMIN,
    app: 'quickshop',
    id: r2.id,
    input: { action: 'refresh' },
    reader: { getPull: async () => { throw Object.assign(new Error('GitHub rate limit reached. Try again later.'), { code: 'rate_limited' }); } },
    repo: UPSTREAM,
  });
  assert.equal(result.status, 429);
  assert.match(down.db.tables.themeSubmission[0].lastError, /rate limit/);
  assert.equal(down.db.tables.adminAuditLog.at(-1).action, 'submission_refresh_failed');
});

test('theme status transitions, metadata, premium and visibility are server side and audited', async () => {
  const allowed = { hide: ['published'], withdraw: ['published', 'hidden'], restore: ['hidden', 'withdrawn'] };
  for (const [action, from] of Object.entries(allowed)) {
    for (const status of ['published', 'hidden', 'withdrawn', 'retired']) {
      const t = await setup();
      t.addTheme({ status });
      const res = await t.api.themeAction('aurora', { action });
      assert.equal(res.status, from.includes(status) ? 200 : 409, `${action} from ${status}`);
      assert.equal(t.db.tables.adminAuditLog.length, from.includes(status) ? 1 : 0);
    }
  }

  const t = await setup();
  t.addTheme();
  for (const body of [
    { action: 'edit_metadata' },
    { action: 'edit_metadata', name: '' },
    { action: 'edit_metadata', name: '<script>' },
    { action: 'edit_metadata', description: 'a'.repeat(501) },
    { action: 'edit_metadata', tags: ['UPPER CASE'] },
    { action: 'edit_metadata', tags: Array.from({ length: 9 }, (_, i) => `t${i}`) },
    { action: 'set_premium', proOnly: 'yes' },
    { action: 'set_visibility', visibility: 'secret' },
  ]) {
    assert.equal((await t.api.themeAction('aurora', body)).status, 400, JSON.stringify(body).slice(0, 80));
  }
  assert.equal(t.db.tables.adminAuditLog.length, 0);

  let res = await t.api.themeAction('aurora', { action: 'edit_metadata', name: 'Aurora Borealis', description: 'Northern lights', tags: ['Night', 'glow'] });
  assert.equal(res.status, 200);
  const row = t.db.tables.theme[0];
  assert.equal(row.name, 'Aurora Borealis');
  assert.equal(row.data.description, 'Northern lights');
  assert.deepEqual(row.data.tags, ['night', 'glow']);
  assert.equal(row.data.definition.meta.name, 'Aurora Borealis');
  assert.deepEqual(row.data.adminMeta, { name: 'Aurora Borealis', description: 'Northern lights', tags: ['night', 'glow'] });
  assert.ok(schema.validateTheme(row.data.definition).ok);

  res = await t.api.themeAction('aurora', { action: 'set_premium', proOnly: true });
  assert.equal(res.status, 200);
  assert.equal(row.proOnly, true);
  assert.equal(row.premiumManaged, true);
  res = await t.api.themeAction('aurora', { action: 'set_visibility', visibility: 'unlisted' });
  assert.equal(row.visibility, 'unlisted');

  const audit = t.db.tables.adminAuditLog.map((entry) => entry.action);
  assert.deepEqual(audit, ['theme_edit_metadata', 'theme_set_premium', 'theme_set_visibility']);
  assert.ok(t.db.tables.adminAuditLog.every((entry) => entry.actorId === ADMIN.id && entry.app === 'quickshop' && entry.targetId === 'aurora'));
  const events = t.db.tables.themeEvent.map((event) => [event.action, event.actorKind, event.actorId, event.themeId]);
  assert.deepEqual(events, [
    ['theme_metadata_updated', 'admin', ADMIN.id, 'aurora'],
    ['theme_premium_set', 'admin', ADMIN.id, 'aurora'],
    ['theme_visibility_set', 'admin', ADMIN.id, 'aurora'],
  ]);
  const history = await json(await t.api.theme('aurora'));
  assert.equal(history.events.length, 3);
  assert.equal(history.events[0].actor, 'admin');

  const overview = await json(await t.api.overview());
  assert.equal(overview.themes[0].proOnly, true);
  assert.equal(overview.themes[0].visibility, 'unlisted');
});

async function patchShop(theme, { plan = 'BASIC', current = null } = {}) {
  const shop = { id: 'shop_1', ownerId: AUTHOR.id, members: [], logo: null, currency: 'USD', theme: current };
  const prisma = {
    theme: { findUnique: async ({ where }) => (where.id === theme.id ? structuredClone(theme) : null) },
    shop: { findUnique: async () => ({ owner: { accountType: plan } }), update: async ({ data }) => Object.assign(shop, data) },
  };
  const route = await load('app/api/shops/[id]/route.js', {
    mocks: {
      'next/server': nextServer(),
      '@/lib/prisma': { prisma },
      '@/lib/api': {
        requireUser: async () => ({ user: { id: AUTHOR.id } }),
        requireShop: async () => ({ id: shop.id, logo: null, currency: 'USD', theme: shop.theme, ownerId: shop.ownerId }),
        requireOwnedShop: async () => null,
        ok: (data, init) => Response.json({ error: false, ...data }, init),
        fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
      },
      '@/lib/fx': { convertRate: async () => 1 },
      '@/lib/r2': { deleteShopUpload: async () => {}, deleteShopUploads: async () => {} },
      '@/lib/uploads': { releaseShopUpload: async () => {} },
      '@/lib/stripe': { isStripeConfigured: () => false, getStripe: () => null },
      '@/lib/pending-checkouts': { pendingCheckouts: async () => 0 },
    },
  });
  const res = await route.PATCH(jsonRequest('http://localhost/api/shops/shop_1', { method: 'PATCH', body: { theme: theme.id } }), { params: Promise.resolve({ id: 'shop_1' }) });
  return { status: res.status, shop };
}

test('premium toggled by an admin changes selection and rendering on the server, and sync keeps the admin decision', async () => {
  const t = await setup();
  t.addTheme();
  assert.equal((await patchShop(t.db.tables.theme[0])).status, 200);
  await t.api.themeAction('aurora', { action: 'set_premium', proOnly: true });
  const row = t.db.tables.theme[0];
  assert.equal((await patchShop(row)).status, 403);
  assert.equal((await patchShop(row, { plan: 'PRO' })).status, 200);
  assert.equal(look.resolveStoreTheme(row, 'BASIC').reason, 'pro');
  assert.equal(look.resolveStoreTheme(row, 'PRO').applied, true);
  await t.api.themeAction('aurora', { action: 'set_premium', proOnly: false });
  assert.equal(look.resolveStoreTheme(row, 'BASIC').applied, true);

  const listed = themePublic.publicTheme(row, 'BASIC');
  assert.equal(listed.locked, false);

  const SHA = 'a'.repeat(40);
  const RAW = `https://raw.githubusercontent.com/${UPSTREAM}/${SHA}`;
  const upserts = [];
  const stored = [
    { id: 'aurora', source: 'github', premiumManaged: true, status: 'published', data: { adminMeta: { name: 'Aurora Borealis' } } },
    { id: 'midnight', source: 'github', premiumManaged: false, status: 'retired', data: { retired: true } },
  ];
  const sync = await load('lib/theme-sync.js', {
    env: { THEMES_COMMIT: SHA, PRO_THEME_IDS: 'aurora,midnight' },
    globals: {
      fetch: async (url) => {
        if (String(url).includes('/contents/themes?ref=')) return Response.json(['aurora', 'midnight', 'night-market'].map((name) => ({ type: 'dir', name })));
        const theme = JSON.stringify({ schemaVersion: 2, meta: { name: 'Synced', version: '2.0.0' } });
        if (String(url).endsWith('/theme.json')) return new Response(theme);
        return new Response('missing', { status: 404 });
      },
    },
    mocks: {
      '@/lib/prisma': {
        prisma: {
          theme: {
            findMany: async ({ where }) => (where.id.in ? stored.filter((item) => where.id.in.includes(item.id)) : []),
            upsert: async (args) => upserts.push(args),
            update: async () => {},
          },
          themeSlug: { findMany: async ({ where }) => (where.slug.in.includes('night-market') ? [{ slug: 'night-market' }] : []) },
        },
      },
    },
  });
  const result = await sync.syncThemes();
  assert.deepEqual([...result.synced].sort(), ['aurora', 'midnight']);
  assert.deepEqual([...result.awaitingReview], ['night-market']);
  const aurora = upserts.find((args) => args.where.id === 'aurora');
  assert.equal('proOnly' in aurora.update, false);
  assert.equal(aurora.create.proOnly, true);
  assert.equal(aurora.update.name, 'Aurora Borealis');
  assert.equal(aurora.update.data.definition.meta.name, 'Aurora Borealis');
  const midnight = upserts.find((args) => args.where.id === 'midnight');
  assert.equal(midnight.update.proOnly, true);
  assert.equal(midnight.update.status, 'published');
  assert.ok(!upserts.some((args) => args.where.id === 'night-market'));
  assert.ok(!String(RAW).includes('main'));
});

test('hidden and withdrawn themes leave the catalogue but keep working for shops that use them', async () => {
  const t = await setup();
  const author = t.addSubmission({ status: 'approved' });
  t.github.merge(subs.themeFiles(author.snapshot, author.slug));
  await t.api.act(author.id, { action: 'refresh' });
  assert.equal((await t.api.act(author.id, { action: 'publish' })).status, 200);
  t.db.tables.shop.push({ id: 'shop_1', theme: 'night-market' }, { id: 'shop_2', theme: 'night-market' });
  let overview = await json(await t.api.overview());
  assert.equal(overview.themes.find((theme) => theme.id === 'night-market').shops, 2);

  for (const action of ['hide', 'withdraw']) {
    const res = await t.api.themeAction('night-market', { action, reason: 'Broken on mobile' });
    assert.equal(res.status, 200);
    const row = t.db.tables.theme.find((theme) => theme.id === 'night-market');
    assert.equal(themePublic.isOffered(row), false);
    assert.equal(themePublic.isListed(row), false);
    assert.equal(look.resolveStoreTheme(row, 'BASIC').applied, true);
    assert.equal((await patchShop(row, { current: 'night-market' })).status, 200);
    assert.equal((await patchShop(row)).status, 404);
  }
  assert.equal(t.db.tables.themeSubmission[0].status, 'withdrawn');
  assert.equal(t.db.tables.themeEvent.at(-1).detail.reason, 'Broken on mobile');

  assert.equal((await t.api.themeAction('night-market', { action: 'restore' })).status, 200);
  const row = t.db.tables.theme.find((theme) => theme.id === 'night-market');
  assert.equal(row.status, 'published');
  assert.equal(themePublic.isListed(row), true);
  assert.equal(t.db.tables.themeSubmission[0].status, 'published');

  await t.api.themeAction('night-market', { action: 'set_visibility', visibility: 'unlisted' });
  assert.equal(themePublic.isOffered(row), true);
  assert.equal(themePublic.isListed(row), false);
  await t.api.themeAction('night-market', { action: 'set_visibility', visibility: 'hidden' });
  assert.equal(themePublic.isOffered(row), false);
  assert.equal(themePublic.isRetired({ status: 'retired', data: {} }), true);

  overview = await json(await t.api.overview());
  const sub = overview.submissions[0];
  assert.equal(sub.author.discordUsername, 'author');
  assert.equal(sub.prUrl, `https://github.com/${UPSTREAM}/pull/7`);
  assert.equal(JSON.stringify(overview).includes('"snapshot"'), false);
  assert.equal(JSON.stringify(overview).includes('customCss'), false);
});

test('the submission detail shows a diff against the published version and the preview route is admin only', async () => {
  const t = await setup();
  const first = t.addSubmission({ status: 'approved' });
  t.github.merge(subs.themeFiles(first.snapshot, first.slug));
  await t.api.act(first.id, { action: 'refresh' });
  assert.equal((await t.api.act(first.id, { action: 'publish' })).status, 200);
  const changed = themeData('Night Market');
  changed.tokens.colors.accent = '#654321';
  changed.customCss = '.qs-store .qs-card{border-width:3px}';
  changed.meta.version = '1.3.0';
  const second = t.addSubmission({ status: 'in_review', version: '1.3.0', snapshot: snapshotFor('sub000000002abc', changed) });
  const detail = await json(await t.api.submission(second.id));
  const paths = detail.diff.changes.map((change) => change.path);
  assert.ok(paths.includes('tokens.colors.accent'));
  assert.ok(paths.includes('meta.version'));
  assert.deepEqual(detail.diff.css.removed, ['.qs-store .qs-card{border-width:2px}']);
  assert.deepEqual(detail.diff.css.added, ['.qs-store .qs-card{border-width:3px}']);
  assert.equal(detail.diff.previous.id, 'night-market');
  assert.equal(detail.previewPath, `/shop/theme-preview/submission/${second.id}`);
  assert.equal(detail.readiness.ok, false);

  const page = await readFile(new URL('../src/app/shop/theme-preview/submission/[id]/page.js', import.meta.url), 'utf8');
  assert.match(page, /requireThemeAdmin\(session, \{ prisma \}\)/);
  assert.match(page, /if \(!access\.admin\) notFound\(\);/);
  assert.match(page, /canonicalTheme\(row\.snapshot\)/);
  assert.match(page, /robots: \{ index: false/);
  const frame = await readFile(new URL('../src/components/storefront/ThemePreviewFrame.js', import.meta.url), 'utf8');
  assert.match(frame, /if \(!url\) return undefined;/);
});

test('the T4 refresh route accepts admins from admin_roles and audits the admin refresh', async () => {
  const source = await readFile(new URL('../src/app/api/theme-submissions/[id]/refresh/route.js', import.meta.url), 'utf8');
  assert.match(source, /await themeAdminSource\(user, \{ prisma \}\)/);
  assert.match(source, /action: "submission_refresh"/);
});

test('a pull request that touches files outside themes/<slug>/ cannot be merged or published', async () => {
  const t = await setup();
  const row = t.addSubmission({ status: 'approved' });
  const files = subs.themeFiles(row.snapshot, row.slug);
  t.github.merge(files);
  t.github.state.prFiles = [`themes/${row.slug}/theme.json`, `themes/${row.slug}/style.css`, 'themes/aurora/style.css', '.github/workflows/sync.yml'];
  assert.equal((await t.api.act(row.id, { action: 'refresh' })).status, 200);
  const stored = t.db.tables.themeSubmission[0];
  assert.deepEqual(stored.validation.prFiles.outside, ['themes/aurora/style.css', '.github/workflows/sync.yml']);
  assert.equal(stored.contentCheck.status, 'match');
  assert.ok(t.db.tables.themeEvent.some((event) => event.action === 'pr_outside_files'));
  const detail = await json(await t.api.submission(row.id));
  assert.deepEqual(detail.submission.validation.outsideFiles, ['themes/aurora/style.css', '.github/workflows/sync.yml']);
  assert.ok(detail.readiness.problems.some((problem) => problem.code === 'outside_files'));
  let res = await t.api.act(row.id, { action: 'publish' });
  assert.equal(res.status, 409);
  assert.match((await json(res)).message, /outside themes\/night-market\//);
  const failed = t.db.tables.adminAuditLog.filter((entry) => entry.action === 'submission_publish');
  assert.equal(failed.length, 1);
  assert.deepEqual([failed[0].detail.result, failed[0].detail.code], ['failed', 'outside_files']);
  assert.equal(failed[0].detail.adminSource, 'role');
  assert.equal(t.db.tables.themeSubmission[0].status, 'publish_failed');
  assert.equal(t.db.tables.theme.length, 0);

  t.github.state.prFiles = [`themes/${row.slug}/theme.json`, `themes/${row.slug}/style.css`];
  await t.api.act(row.id, { action: 'refresh' });
  res = await t.api.act(row.id, { action: 'publish' });
  assert.equal(res.status, 200);

  const open = await setup();
  const pending = open.addSubmission({ status: 'in_review' });
  open.github.head(subs.themeFiles(pending.snapshot, pending.slug));
  open.github.state.prFiles = [`themes/${pending.slug}/theme.json`, '.github/workflows/sync.yml'];
  res = await open.api.act(pending.id, { action: 'approve_merge', headSha: HEAD_SHA, snapshotHash: review.canonicalTheme(pending.snapshot).hash });
  assert.equal(res.status, 409);
  assert.equal((await json(res)).code, 'outside_files');
  assert.equal(open.github.state.merges.length, 0);
});

test('audit rows record whether the admin came from admin_roles or the env allowlist', async () => {
  const fromRole = await setup();
  const row = fromRole.addSubmission();
  await fromRole.api.act(row.id, { action: 'start_review' });
  assert.equal(fromRole.db.tables.adminAuditLog.at(-1).detail.adminSource, 'role');
  const fromEnv = await setup({ user: ENV_ADMIN });
  const other = fromEnv.addSubmission();
  await fromEnv.api.act(other.id, { action: 'start_review' });
  assert.equal(fromEnv.db.tables.adminAuditLog.at(-1).detail.adminSource, 'env');
});

test('the only theme admin can Approve & Merge their own submission, the old self approval switch is gone', async () => {
  const t = await setup({ env: { THEME_REVIEW_NO_SELF_APPROVAL: 'true' } });
  const row = t.addSubmission({ ownerId: ADMIN.id, status: 'in_review' });
  t.db.tables.themeSlug.find((slug) => slug.slug === row.slug).ownerId = ADMIN.id;
  t.github.head(subs.themeFiles(row.snapshot, row.slug));
  const res = await t.api.act(row.id, { action: 'approve_merge', headSha: HEAD_SHA, snapshotHash: review.canonicalTheme(row.snapshot).hash });
  assert.equal(res.status, 200, JSON.stringify(await res.clone().json()));
  assert.equal(t.db.tables.themeSubmission[0].status, 'published');
  for (const repoName of ['quickshop', 'quickpay']) {
    const example = await readFile(new URL(`../../${repoName}/.env.example`, import.meta.url), 'utf8').catch(() => '');
    assert.doesNotMatch(example, /THEME_REVIEW_NO_SELF_APPROVAL/);
  }
  const source = await readFile(new URL('../src/lib/theme-review.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /NO_SELF_APPROVAL|selfReview/);
});

test('slugs cannot be freed by hand: admins only transfer them, never during an open deletion, and every change is audited', async () => {
  const t = await setup();
  t.db.tables.themeSlug.push({ slug: 'squatted', ownerId: AUTHOR.id, createdAt: new Date() });
  const listed = await json(await t.api.slugs());
  assert.ok(listed.slugs.some((item) => item.slug === 'squatted' && item.ownerId === AUTHOR.id));
  assert.ok(!listed.slugs.some((item) => item.slug === 'aurora'));

  for (const body of [{ action: 'release_slug', reason: 'Squatting a brand name' }, { action: 'free_slug', reason: 'Squatting a brand name' }]) {
    const res = await t.api.slugAction('squatted', body);
    assert.equal(res.status, 400);
    assert.match((await json(res)).message, /Unknown action/);
  }
  assert.ok(t.db.tables.themeSlug.some((item) => item.slug === 'squatted'));
  assert.equal((await t.api.slugAction('squatted', { action: 'transfer_slug', toUserId: STRANGER.id, reason: 'Trademark owner asked for it' }, {})).status, 403);
  assert.equal((await t.api.slugAction('aurora', { action: 'transfer_slug', toUserId: STRANGER.id, reason: 'Not allowed here' })).status, 409);

  const live = t.addSubmission({ slug: 'busy-slug', status: 'in_review' });
  assert.equal((await t.api.slugAction(live.slug, { action: 'transfer_slug', toUserId: STRANGER.id, reason: 'Still in review' })).status, 409);

  t.db.tables.themeDeletionRequest.push({ id: 'del00000001', slug: 'squatted', status: 'pending', stage: 'requested' });
  const blocked = await t.api.slugAction('squatted', { action: 'transfer_slug', toUserId: STRANGER.id, reason: 'During a deletion' });
  assert.equal(blocked.status, 409);
  assert.match((await json(blocked)).message, /released automatically/);
  t.db.tables.themeDeletionRequest.length = 0;

  const res = await t.api.slugAction('squatted', { action: 'transfer_slug', toUserId: STRANGER.id, reason: 'Trademark owner asked for it' });
  assert.equal(res.status, 200);
  assert.equal(t.db.tables.themeSlug.find((item) => item.slug === 'squatted').ownerId, STRANGER.id);
  assert.equal((await t.api.slugAction('squatted', { action: 'transfer_slug', toUserId: GONE.id, reason: 'Deleted account' })).status, 404);
  const audit = t.db.tables.adminAuditLog.filter((entry) => entry.targetType === 'theme_slug');
  assert.deepEqual(audit.map((entry) => entry.action), ['transfer_slug']);
  assert.deepEqual([audit[0].detail.from, audit[0].detail.to, audit[0].detail.reason, audit[0].detail.adminSource], [AUTHOR.id, STRANGER.id, 'Trademark owner asked for it', 'role']);
  const panel = await readFile(new URL('../src/components/admin/ThemeAdmin.js', import.meta.url), 'utf8');
  assert.doesNotMatch(panel, /release_slug|Release slug|Free up slug/);
});


after(async () => {
  if (!dbSkip) await closePrisma();
});

test('database: admin tables, constraints, defaults, seeded slug and the publish flow on a real schema', { skip: dbSkip }, async () => {
  const db = await testPrisma();
  const users = [];
  try {
    const admin = await makeUser(db);
    const author = await makeUser(db);
    users.push(admin.id, author.id);
    await db.adminRole.create({ data: { userId: admin.id, role: 'themes_admin' } });
    await assert.rejects(() => db.adminRole.create({ data: { userId: author.id, role: 'superuser' } }));
    await assert.rejects(() => db.adminAuditLog.create({ data: { app: 'other', action: 'x', targetType: 'theme' } }));
    const seeded = await db.themeSlug.findUnique({ where: { slug: 'submissions' } });
    assert.equal(seeded.ownerId, null);

    const lib = await load('lib/theme-admin.js');
    assert.equal(await lib.themeAdminSource(admin, { prisma: bridge(db), env: {} }), 'role');
    assert.equal(await lib.themeAdminSource(author, { prisma: bridge(db), env: {} }), null);

    const slug = `t${uid('s').slice(-10)}`.toLowerCase().replace(/[^a-z0-9-]/g, '');
    await db.themeSlug.create({ data: { slug, ownerId: author.id } });
    const id = `sub${Date.now().toString(36)}abcdef`.slice(0, 24);
    const snapshot = subs.submissionTheme(themeData('DB Theme'), { login: 'octo', submissionId: id });
    await db.themeSubmission.create({ data: { id, ownerId: author.id, slug, version: '1.2.0', status: 'in_review', snapshot, validation: { ok: true } } });
    const rawMain = {};
    const lib2 = await load('lib/theme-review.js', {
      globals: {
        fetch: async (url) => {
          const u = new URL(String(url));
          const body = rawMain[u.pathname];
          return body === undefined ? new Response('missing', { status: 404 }) : new Response(body);
        },
      },
    });
    const prisma = bridge(db);
    const actor = { id: admin.id };
    const hash = lib2.canonicalTheme(snapshot).hash;
    await assert.rejects(() => db.themeSubmission.update({ where: { id }, data: { status: 'approved_only' } }));
    for (const status of ['merging', 'merged', 'merge_failed', 'publishing', 'publish_failed', 'in_review']) {
      await db.themeSubmission.update({ where: { id }, data: { status } });
    }
    const notMerged = await lib2.runSubmissionAction({ prisma, admin: actor, app: 'quickshop', id, input: { action: 'publish' }, reader: { getPull: async () => ({ state: 'open', merged: false, head: { sha: HEAD_SHA } }) }, repo: UPSTREAM });
    assert.equal(notMerged.status, 409);

    const files = subs.themeFiles(snapshot, slug);
    let merges = 0;
    let pull = {
      number: 7,
      state: 'open',
      merged: false,
      mergeable: true,
      mergeable_state: 'clean',
      base: { ref: 'main', repo: { full_name: UPSTREAM, default_branch: 'main' } },
      head: { sha: HEAD_SHA, ref: 'theme/db', repo: { full_name: FORK } },
    };
    for (const [path, content] of Object.entries(withPreviews(files))) rawMain[`/${UPSTREAM}/${MAIN_SHA}/${path}`] = content;
    const reader = {
      getPull: async () => pull,
      branchHead: async () => MAIN_SHA,
      readFile: async (repoName, commit, file) => files[file] ?? null,
      checkRuns: async () => [{ name: 'validate', status: 'completed', conclusion: 'success' }],
    };
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    const writer = {
      getPull: async () => pull,
      listPullFiles: async () => ({ files: Object.keys(files), complete: true }),
      checkRuns: async () => [{ name: 'validate', status: 'completed', conclusion: 'success' }],
      branchHead: async () => MAIN_SHA,
      compare: async () => ({ behindBy: 0, aheadBy: 1 }),
      approve: async () => ({}),
      merge: async () => {
        merges++;
        await gate;
        pull = { ...pull, state: 'closed', merged: true, merged_at: new Date().toISOString(), merge_commit_sha: MERGE_SHA };
        return { merged: true, sha: MERGE_SHA };
      },
    };
    await db.themeSubmission.update({ where: { id }, data: { prNumber: 7, headSha: HEAD_SHA, branch: 'theme/db', forkFullName: FORK, prState: 'open', validation: { ok: true, submittedHeadSha: HEAD_SHA } } });
    const input = { action: 'approve_merge', headSha: HEAD_SHA, snapshotHash: hash };
    const run = () => lib2.runSubmissionAction({ prisma, admin: actor, app: 'quickshop', id, input, reader, writer, repo: UPSTREAM });
    const first = run();
    const second = run();
    await new Promise((resolve) => setTimeout(resolve, 50));
    release();
    const results = await Promise.all([first, second]);
    assert.deepEqual(results.map((result) => result.status).sort(), [200, 409]);
    assert.equal(merges, 1);
    assert.equal((await run()).status, 409);
    assert.equal(merges, 1);
    const theme = await db.theme.findUnique({ where: { id: slug } });
    assert.equal(theme.status, 'published');
    assert.equal(theme.visibility, 'public');
    assert.equal(theme.publishMode, 'merged');
    assert.equal(theme.publishedBy, admin.id);
    assert.equal(theme.submissionId, id);
    const row = await db.themeSubmission.findUnique({ where: { id } });
    assert.deepEqual([row.status, row.prState, row.mergeCommitSha], ['published', 'merged', MERGE_SHA]);
    await assert.rejects(() => db.theme.update({ where: { id: slug }, data: { status: 'gone' } }));
    await assert.rejects(() => db.theme.update({ where: { id: slug }, data: { visibility: 'secret' } }));
    const withdrawn = await lib2.runThemeAction({ prisma, admin: actor, app: 'quickshop', id: slug, input: { action: 'withdraw' } });
    assert.equal(withdrawn.status, 200);
    assert.equal((await db.themeSubmission.findUnique({ where: { id } })).status, 'withdrawn');
    const audit = await db.adminAuditLog.findMany({ where: { actorId: admin.id }, orderBy: { createdAt: 'asc' } });
    assert.deepEqual(audit.map((entry) => entry.action).sort(), ['submission_approve_merge', 'submission_approve_merge_refused', 'submission_approve_merge_refused', 'submission_publish', 'submission_publish', 'theme_withdraw'].sort());
    assert.ok(audit.every((entry) => Object.hasOwn(entry.detail, 'adminSource')));
    const events = await db.themeEvent.findMany({ where: { actorId: admin.id } });
    assert.ok(events.every((event) => event.actorKind === 'admin'));

    await db.user.update({ where: { id: admin.id }, data: { deletedAt: new Date() } });
    assert.equal(await db.adminRole.count({ where: { userId: admin.id } }), 0);

    await assert.rejects(db.adminAuditLog.deleteMany({ where: { actorId: admin.id } }), /append only/);
    await db.$transaction([
      db.$executeRawUnsafe('ALTER TABLE "quicksystems"."admin_audit_log" DISABLE TRIGGER "admin_audit_log_append_only"'),
      db.adminAuditLog.deleteMany({ where: { actorId: admin.id } }),
      db.$executeRawUnsafe('ALTER TABLE "quicksystems"."admin_audit_log" ENABLE TRIGGER "admin_audit_log_append_only"'),
    ]);
    await db.themeEvent.deleteMany({ where: { OR: [{ submissionId: id }, { themeId: slug }] } });
    await db.theme.delete({ where: { id: slug } });
  } finally {
    await dropUsers(db, users);
  }
});

async function mergeable(t, data = {}) {
  const row = t.addSubmission({ status: 'in_review', draftId: 'draft000001', ...data });
  t.db.tables.themeDraft.push({ id: 'draft000001', ownerId: row.ownerId, status: 'in_review' });
  t.github.head(subs.themeFiles(row.snapshot, row.slug));
  const hash = review.canonicalTheme(row.snapshot).hash;
  return { row, hash, body: { action: 'approve_merge', headSha: HEAD_SHA, snapshotHash: hash } };
}

const mergeCalls = (t) => t.github.state.calls.filter((call) => call.method === 'PUT');

test('Approve & Merge approves, squash merges the reviewed commit, verifies the merge and publishes', async () => {
  const t = await setup();
  const { row, hash, body } = await mergeable(t);
  const detail = await json(await t.api.submission(row.id));
  assert.deepEqual(detail.approveMerge, { available: true, configured: true, configProblems: [], headSha: HEAD_SHA, snapshotHash: hash, checks: 'success' });

  const res = await t.api.act(row.id, body);
  const out = await json(res);
  assert.equal(res.status, 200, JSON.stringify(out));
  assert.equal(out.submission.status, 'published');
  assert.equal(out.submission.mergeCommitSha, MERGE_SHA);

  const { state } = t.github;
  assert.equal(state.jwts.length, 1);
  assert.equal(state.jwts[0].valid, true);
  assert.equal(state.jwts[0].payload.iss, '42');
  assert.ok(state.jwts[0].payload.exp - state.jwts[0].payload.iat <= 600);
  assert.deepEqual(state.jwts[0].body, { repositories: ['quickshop-themes'], permissions: { contents: 'write', pull_requests: 'write', checks: 'read', statuses: 'read', metadata: 'read' } });
  assert.deepEqual(state.merges, [{ sha: HEAD_SHA, merge_method: 'squash', commit_title: 'Add theme night-market (#7)' }]);
  assert.equal(state.reviews.length, 1);
  assert.equal(state.reviews[0].event, 'APPROVE');
  assert.equal(state.reviews[0].commit_id, HEAD_SHA);

  const stored = t.db.tables.themeSubmission[0];
  assert.deepEqual([stored.status, stored.prState, stored.mergeCommitSha, stored.publishMode], ['published', 'merged', MERGE_SHA, 'merged']);
  assert.equal(stored.contentCheck.status, 'match');
  assert.equal(stored.validation.operation.result, 'published');
  const theme = t.db.tables.theme.find((item) => item.id === row.slug);
  assert.deepEqual([theme.status, theme.source, theme.submissionId, theme.data.commit, theme.data.snapshotHash], ['published', 'submission', row.id, MERGE_SHA, hash]);
  assert.equal(t.db.tables.themeDraft[0].status, 'draft');
  assert.deepEqual(t.db.tables.themeEvent.map((event) => event.action), ['merge_started', 'merged', 'published']);

  const audit = t.db.tables.adminAuditLog;
  assert.deepEqual(audit.map((entry) => entry.action), ['submission_approve_merge', 'submission_publish']);
  assert.deepEqual(
    [audit[0].actorId, audit[0].targetId, audit[0].detail.result, audit[0].detail.prNumber, audit[0].detail.headSha, audit[0].detail.mergeCommitSha, audit[0].detail.review],
    [ADMIN.id, row.id, 'merged', 7, HEAD_SHA, MERGE_SHA, 'approved']
  );
  assert.match(audit[0].detail.at, /^\d{4}-\d{2}-\d{2}T/);
  assert.equal(audit[1].detail.result, 'published');
  const everything = JSON.stringify([t.db.tables, out, (await json(await t.api.submission(row.id)))]);
  assert.ok(!everything.includes(APP_TOKEN));
  assert.ok(!everything.includes('PRIVATE KEY'));
});

test('Approve & Merge needs a signed in themes_admin, a same origin request and the exact reviewed version', async () => {
  const t = await setup();
  const { row, body } = await mergeable(t);
  t.as(null);
  assert.equal((await t.api.act(row.id, body)).status, 401);
  t.as(STRANGER);
  const forbidden = await t.api.act(row.id, body);
  assert.equal(forbidden.status, 403);
  assert.match((await json(forbidden)).message, /themes_admin/);
  t.as(ADMIN);
  assert.equal((await t.api.act(row.id, { ...body, role: 'themes_admin' }, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await t.api.act(row.id, { action: 'approve_merge' })).status, 400);
  assert.equal((await t.api.act(row.id, { ...body, headSha: 'nothex' })).status, 400);
  assert.equal(t.github.state.calls.filter((call) => call.method !== 'GET').length, 0);

  const changed = await t.api.act(row.id, { ...body, snapshotHash: 'f'.repeat(64) });
  assert.equal(changed.status, 409);
  assert.equal((await json(changed)).code, 'snapshot_changed');
  assert.equal(t.db.tables.themeSubmission[0].status, 'in_review');
  assert.equal(t.db.tables.adminAuditLog.at(-1).action, 'submission_approve_merge_refused');
  assert.equal(t.db.tables.adminAuditLog.at(-1).detail.code, 'snapshot_changed');

  const moved = await setup();
  const second = await mergeable(moved);
  const newer = await moved.api.act(second.row.id, { ...second.body, headSha: 'a'.repeat(40) });
  assert.equal(newer.status, 409);
  assert.equal((await json(newer)).code, 'head_changed');
  assert.equal(moved.db.tables.themeSubmission[0].status, 'merge_failed');
  assert.equal(mergeCalls(moved).length, 0);

  const tampered = await setup();
  const third = await mergeable(tampered);
  tampered.github.head({ [`themes/${third.row.slug}/style.css`]: '.qs-store .qs-card{border-width:9px}\n' });
  const differs = await tampered.api.act(third.row.id, third.body);
  assert.equal((await json(differs)).code, 'content_mismatch');
  assert.equal(mergeCalls(tampered).length, 0);
  assert.equal(tampered.db.tables.theme.length, 0);
});

test('Approve & Merge stops on failed, pending or missing validate checks, a stale branch and conflicts', async () => {
  const cases = [
    ['checks_failed', (t) => { t.github.state.checkRuns = [{ name: 'validate', status: 'completed', conclusion: 'failure' }]; }],
    ['checks_pending', (t) => { t.github.state.checkRuns = [{ name: 'validate', status: 'in_progress', conclusion: null }]; }],
    ['checks_missing', (t) => { t.github.state.checkRuns = [{ name: 'lint', status: 'completed', conclusion: 'success' }]; }],
    ['branch_behind', (t) => { t.github.state.behindBy = 3; }],
    ['branch_behind', (t) => { t.github.state.pull = { ...t.github.state.pull, mergeable_state: 'behind' }; }],
    ['conflict', (t) => { t.github.state.pull = { ...t.github.state.pull, mergeable: false, mergeable_state: 'dirty' }; }],
    ['mergeability_pending', (t) => { t.github.state.pull = { ...t.github.state.pull, mergeable: null }; }],
    ['pr_mismatch', (t) => { t.github.state.pull = { ...t.github.state.pull, base: { ref: 'main', repo: { full_name: 'evil/quickshop-themes', default_branch: 'main' } } }; }],
    ['pr_mismatch', (t) => { t.github.state.pull = { ...t.github.state.pull, head: { ...t.github.state.pull.head, repo: { full_name: 'mallory/quickshop-themes' } } }; }],
    ['pr_mismatch', (t) => { t.github.state.pull = { ...t.github.state.pull, base: { ref: 'release', repo: { full_name: UPSTREAM, default_branch: 'main' } } }; }],
    ['pr_closed', (t) => { t.github.state.pull = { ...t.github.state.pull, state: 'closed' }; }],
    ['already_merged', (t) => { t.github.state.pull = { ...t.github.state.pull, state: 'closed', merged: true, merged_at: '2026-12-02T08:00:00Z', merge_commit_sha: MERGE_SHA }; }],
    ['github_error', (t) => { t.github.state.pullStatus = 500; }],
    ['merge_refused', (t) => { t.github.state.mergeStatus = 405; }],
    ['head_changed', (t) => { t.github.state.mergeStatus = 409; }],
  ];
  for (const [code, arrange] of cases) {
    const t = await setup();
    const { row, body } = await mergeable(t);
    arrange(t);
    const res = await t.api.act(row.id, body);
    const out = await json(res);
    assert.ok(res.status >= 400, code);
    assert.equal(out.code, code, `${code}: ${out.message}`);
    assert.ok(out.message.length > 10, code);
    const stored = t.db.tables.themeSubmission[0];
    assert.equal(stored.status, 'merge_failed', code);
    assert.equal(stored.validation.operation.code, code);
    assert.equal(stored.lastError, out.message);
    assert.equal(t.db.tables.theme.length, 0, code);
    if (!['merge_refused', 'head_changed'].includes(code)) assert.equal(t.github.state.merges.length, 0, code);
    const audit = t.db.tables.adminAuditLog.at(-1);
    assert.deepEqual([audit.action, audit.detail.result, audit.detail.code, audit.detail.prNumber], ['submission_approve_merge', 'failed', code, 7]);
    const detail = await json(await t.api.submission(row.id));
    assert.equal(detail.approveMerge.available, true, code);
    assert.equal(detail.submission.operation.message, out.message);
  }

  const t = await setup();
  const { row, body } = await mergeable(t);
  t.github.state.checkRuns = [{ name: 'validate', status: 'completed', conclusion: 'failure' }];
  assert.equal((await t.api.act(row.id, body)).status, 409);
  t.github.state.checkRuns = [{ name: 'validate', status: 'completed', conclusion: 'success' }];
  assert.equal((await t.api.act(row.id, body)).status, 200);
  assert.equal(t.github.state.merges.length, 1);
});

test('double clicks, retries and parallel requests merge a pull request exactly once', async () => {
  const t = await setup();
  const { row, body } = await mergeable(t);
  let release;
  t.github.state.mergeGate = new Promise((resolve) => { release = resolve; });
  const first = t.api.act(row.id, body);
  await new Promise((resolve) => setTimeout(resolve, 20));
  const parallel = await Promise.all([t.api.act(row.id, body), t.api.act(row.id, body)]);
  for (const res of parallel) {
    assert.equal(res.status, 409);
    assert.equal((await json(res)).code, 'in_progress');
  }
  release();
  assert.equal((await first).status, 200);
  const again = await t.api.act(row.id, body);
  assert.equal(again.status, 409);
  assert.equal((await json(again)).code, 'already_merged');
  assert.equal(t.github.state.merges.length, 1);
  assert.equal(t.db.tables.adminAuditLog.filter((entry) => entry.action === 'submission_approve_merge_refused').length, 3);
  assert.equal((await t.api.act(row.id, { action: 'publish' })).status, 409);

  const stale = await setup();
  const prior = await mergeable(stale);
  stale.github.state.mergeStatus = 'merged_then_502';
  const ambiguous = await stale.api.act(prior.row.id, prior.body);
  assert.equal(ambiguous.status, 200);
  assert.equal(stale.db.tables.themeSubmission[0].status, 'published');
  assert.equal(stale.github.state.merges.length, 1);

  const crashed = await setup();
  const lost = await mergeable(crashed, { status: 'merging', updatedAt: new Date(Date.now() - 10 * 60 * 1000) });
  crashed.db.tables.themeSubmission[0].validation.operation = { kind: 'merge', headSha: HEAD_SHA, result: 'running' };
  crashed.github.state.pull = { ...crashed.github.state.pull, state: 'closed', merged: true, merged_at: '2026-12-02T08:00:00Z', merge_commit_sha: MERGE_SHA };
  crashed.github.publishMergedFiles();
  const resumed = await crashed.api.act(lost.row.id, lost.body);
  assert.equal(resumed.status, 200, JSON.stringify(await resumed.clone().json()));
  assert.equal(crashed.github.state.merges.length, 0);
  assert.equal(crashed.db.tables.themeSubmission[0].status, 'published');

  const busy = await setup();
  const running = await mergeable(busy, { status: 'merging', updatedAt: new Date() });
  const locked = await busy.api.act(running.row.id, running.body);
  assert.equal((await json(locked)).code, 'in_progress');
  assert.equal(busy.github.state.calls.filter((call) => call.method !== 'GET').length, 0);
});

test('a merge that succeeds while the merged files are not readable yet is published later without merging again', async () => {
  const t = await setup();
  const { row, body } = await mergeable(t);
  t.github.state.mergeFilesLater = true;
  const res = await t.api.act(row.id, body);
  const out = await json(res);
  assert.equal(res.status, 502);
  assert.equal(out.merged, true);
  assert.equal(out.code, 'content_missing');
  let stored = t.db.tables.themeSubmission[0];
  assert.deepEqual([stored.status, stored.prState, stored.mergeCommitSha], ['publish_failed', 'merged', MERGE_SHA]);
  assert.equal(t.db.tables.theme.length, 0);
  assert.ok(t.db.tables.themeEvent.some((event) => event.action === 'merged'));
  const detail = await json(await t.api.submission(row.id));
  assert.equal(detail.retryPublish, true);
  assert.equal(detail.approveMerge.available, false);

  assert.equal((await json(await t.api.act(row.id, body))).code, 'already_merged');
  assert.equal((await t.api.act(row.id, { action: 'publish' })).status, 502);
  t.github.publishMergedFiles();
  const retried = await t.api.act(row.id, { action: 'publish' });
  assert.equal(retried.status, 200);
  stored = t.db.tables.themeSubmission[0];
  assert.equal(stored.status, 'published');
  assert.equal(t.github.state.merges.length, 1);
  const publishes = t.db.tables.adminAuditLog.filter((entry) => entry.action === 'submission_publish').map((entry) => entry.detail.result);
  assert.deepEqual(publishes, ['failed', 'failed', 'published']);

  const lost = await setup();
  const other = await mergeable(lost);
  lost.github.state.afterMergePull = { state: 'open', merged: false, merged_at: null, merge_commit_sha: null };
  const unconfirmed = await lost.api.act(other.row.id, other.body);
  assert.equal((await json(unconfirmed)).code, 'merge_unconfirmed');
  assert.equal(lost.db.tables.themeSubmission[0].status, 'merge_failed');
  assert.equal(lost.db.tables.theme.length, 0);
});

test('without the GitHub App, or with an app lacking access or permissions, nothing is merged', async () => {
  const none = await setup({ env: { THEME_GITHUB_APP_ID: '', THEME_GITHUB_APP_PRIVATE_KEY: '' } });
  const a = await mergeable(none);
  assert.equal((await json(await none.api.submission(a.row.id))).approveMerge.configured, false);
  const missing = await none.api.act(a.row.id, a.body);
  assert.equal(missing.status, 503);
  assert.equal((await json(missing)).code, 'app_missing');
  assert.equal(none.db.tables.themeSubmission[0].status, 'in_review');

  const badKey = await setup({ env: { THEME_GITHUB_APP_PRIVATE_KEY: 'not a key' } });
  const b = await mergeable(badKey);
  assert.equal((await json(await badKey.api.act(b.row.id, b.body))).code, 'app_missing');

  for (const [arrange, code] of [
    [(t) => { t.github.state.tokenStatus = 404; }, 'app_access'],
    [(t) => { t.github.state.tokenStatus = 422; }, 'app_access'],
    [(t) => { t.github.state.tokenPermissions = { contents: 'read', pull_requests: 'write', checks: 'read', statuses: 'read', metadata: 'read' }; }, 'app_permissions'],
  ]) {
    const t = await setup();
    const c = await mergeable(t);
    arrange(t);
    const res = await t.api.act(c.row.id, c.body);
    assert.equal(res.status, 503);
    assert.equal((await json(res)).code, code);
    assert.equal(t.db.tables.themeSubmission[0].status, 'merge_failed');
    assert.equal(t.github.state.merges.length, 0);
  }
});

test('the GitHub App private key is accepted only as single line Base64 of a PEM file', async () => {
  const app = await load('lib/theme-github-app.js');
  const pem = APP_KEYS.privateKey.export({ type: 'pkcs1', format: 'pem' });
  const pkcs8 = APP_KEYS.privateKey.export({ type: 'pkcs8', format: 'pem' });
  const b64 = (text) => Buffer.from(text).toString('base64');
  const codes = (env) => JSON.parse(JSON.stringify(app.githubAppConfigCheck({ ...APP_ENV, ...env }).problems.map((problem) => problem.code)));

  assert.deepEqual(codes({}), []);
  assert.deepEqual(codes({ THEME_GITHUB_APP_PRIVATE_KEY: b64(pkcs8) }), []);
  assert.deepEqual(codes({ THEME_GITHUB_APP_PRIVATE_KEY: `  ${b64(pem)}\n\n` }), []);
  assert.deepEqual(codes({ THEME_GITHUB_APP_PRIVATE_KEY: b64(pem).replace(/=+$/, '') }), []);
  assert.deepEqual(codes({ THEME_GITHUB_APP_PRIVATE_KEY: b64(pem.replace(/\n/g, '\r\n')) }), []);

  assert.deepEqual(codes({ THEME_GITHUB_APP_PRIVATE_KEY: '' }), ['key_missing']);
  assert.deepEqual(codes({ THEME_GITHUB_APP_PRIVATE_KEY: '   \n' }), ['key_missing']);
  assert.deepEqual(codes({ THEME_GITHUB_APP_PRIVATE_KEY: undefined }), ['key_missing']);
  for (const bad of ['not base64!', 'abc*def', `${b64(pem).slice(0, 40)} ${b64(pem).slice(40)}`, `${b64(pem).slice(0, 40)}\n${b64(pem).slice(40)}`, 'A', 'QQ=a', pem, pem.replace(/\n/g, '\\n')]) {
    assert.deepEqual(codes({ THEME_GITHUB_APP_PRIVATE_KEY: bad }), ['key_not_base64'], bad.slice(0, 20));
  }
  assert.deepEqual(codes({ THEME_GITHUB_APP_PRIVATE_KEY: b64('hello world, not a key') }), ['key_not_pem']);
  assert.deepEqual(codes({ THEME_GITHUB_APP_PRIVATE_KEY: b64(Buffer.from([0xff, 0xfe, 0x00, 0x01])) }), ['key_not_pem']);
  assert.deepEqual(codes({ THEME_GITHUB_APP_PRIVATE_KEY: b64(pem.replace('-----END RSA PRIVATE KEY-----', '-----END PRIVATE KEY-----')) }), ['key_not_pem']);
  assert.deepEqual(codes({ THEME_GITHUB_APP_PRIVATE_KEY: b64(pem.replace('RSA PRIVATE KEY', 'ENCRYPTED PRIVATE KEY').replace('RSA PRIVATE KEY', 'ENCRYPTED PRIVATE KEY')) }), ['key_not_pem']);
  assert.deepEqual(codes({ THEME_GITHUB_APP_PRIVATE_KEY: b64('-----BEGIN RSA PRIVATE KEY-----\nAAAA\n-----END RSA PRIVATE KEY-----\n') }), ['key_invalid']);
  const ec = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ type: 'pkcs8', format: 'pem' });
  assert.deepEqual(codes({ THEME_GITHUB_APP_PRIVATE_KEY: b64(ec) }), ['key_invalid']);

  assert.deepEqual(codes({ THEME_GITHUB_APP_ID: '' }), ['app_id_missing']);
  assert.deepEqual(codes({ THEME_GITHUB_APP_ID: 'quickshop-theme-merge' }), ['app_id_invalid']);
  assert.deepEqual(codes({ THEME_GITHUB_APP_INSTALLATION_ID: '' }), ['installation_missing']);
  assert.deepEqual(codes({ THEME_GITHUB_APP_INSTALLATION_ID: '12a' }), ['installation_invalid']);
  assert.deepEqual(codes({ THEME_GITHUB_APP_ID: '', THEME_GITHUB_APP_INSTALLATION_ID: '', THEME_GITHUB_APP_PRIVATE_KEY: '' }), ['app_id_missing', 'installation_missing', 'key_missing']);
  assert.equal(app.githubAppConfig({ ...APP_ENV, THEME_GITHUB_APP_PRIVATE_KEY: 'x' }), null);

  const failing = app.githubAppConfigCheck({ ...APP_ENV, THEME_GITHUB_APP_PRIVATE_KEY: b64('-----BEGIN RSA PRIVATE KEY-----\nAAAA\n-----END RSA PRIVATE KEY-----\n') });
  assert.ok(!JSON.stringify(failing).includes('AAAA'));
  assert.ok(failing.problems.every((problem) => !problem.message.includes('BEGIN')));

  const config = app.githubAppConfig(APP_ENV);
  assert.equal(config.appId, '42');
  assert.equal(config.installationId, '123');
  const jwt = app.appJwt(config, Date.UTC(2026, 11, 6));
  const [header, payload, signature] = jwt.split('.');
  assert.equal(createVerify('RSA-SHA256').update(`${header}.${payload}`).verify(APP_KEYS.publicKey, Buffer.from(signature, 'base64url')), true);
  assert.deepEqual(JSON.parse(Buffer.from(header, 'base64url')), { alg: 'RS256', typ: 'JWT' });
  const claims = JSON.parse(Buffer.from(payload, 'base64url'));
  assert.equal(claims.iss, '42');
  assert.ok(claims.exp - claims.iat <= 600);
  assert.throws(() => app.githubWriter({ config, repo: '../etc' }));
});

test('the GitHub App status check authenticates the app, reaches only the themes repository and never returns secrets', async () => {
  const t = await setup();
  const route = await load('app/api/admin/theme-app/route.js', {
    env: { ...ENV },
    mocks: {
      'next-auth': { getServerSession: async () => ({ user: { id: ADMIN.id } }) },
      '@/lib/auth': { authOptions: {} },
      '@/lib/prisma': { prisma: t.db.prisma },
      '@/lib/ratelimit': { rateLimit: async () => ({ ok: true }) },
    },
    globals: { fetch: async (url, init = {}) => {
      const u = new URL(url);
      if (u.pathname === `/repos/${UPSTREAM}`) {
        assert.equal(init.headers.Authorization, `Bearer ${APP_TOKEN}`);
        return Response.json({ full_name: UPSTREAM });
      }
      return t.github.fetch(url, init);
    } },
  });
  const res = await route.GET(jsonRequest(`${ORIGIN}/api/admin/theme-app`, { method: 'GET' }));
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.deepEqual(body.app, { ok: true, repo: UPSTREAM, config: { ok: true, problems: [] }, access: { ok: true, repository: UPSTREAM, code: null, message: null } });
  assert.equal(t.github.state.jwts[0].valid, true);
  const text = JSON.stringify(body);
  assert.ok(!text.includes(APP_TOKEN) && !text.includes('PRIVATE') && !text.includes(APP_ENV.THEME_GITHUB_APP_PRIVATE_KEY.slice(0, 30)));

  t.github.state.tokenStatus = 404;
  const denied = await (await route.GET(jsonRequest(`${ORIGIN}/api/admin/theme-app`, { method: 'GET' }))).json();
  assert.deepEqual([denied.app.ok, denied.app.access.code], [false, 'app_access']);

  const broken = await load('app/api/admin/theme-app/route.js', {
    env: { ...ENV, THEME_GITHUB_APP_PRIVATE_KEY: 'bm90IGEga2V5' },
    mocks: {
      'next-auth': { getServerSession: async () => ({ user: { id: STRANGER.id } }) },
      '@/lib/auth': { authOptions: {} },
      '@/lib/prisma': { prisma: t.db.prisma },
      '@/lib/ratelimit': { rateLimit: async () => ({ ok: true }) },
    },
    globals: { fetch: t.github.fetch },
  });
  assert.equal((await broken.GET(jsonRequest(`${ORIGIN}/api/admin/theme-app`, { method: 'GET' }))).status, 403);
  const server = await load('lib/theme-admin-server.js', { env: { ...ENV, THEME_GITHUB_APP_PRIVATE_KEY: 'bm90IGEga2V5' }, mocks: { 'next-auth': { getServerSession: async () => null }, '@/lib/auth': { authOptions: {} }, '@/lib/prisma': { prisma: t.db.prisma }, '@/lib/ratelimit': { rateLimit: async () => ({ ok: true }) } } });
  const status = await server.themeAppStatus();
  assert.deepEqual(JSON.parse(JSON.stringify(status.config.problems.map((problem) => problem.code))), ['key_not_pem']);
  assert.equal(status.access, null);
});

test('a pull request merged directly on GitHub is published only after its merged files are verified, never merged again', async () => {
  const t = await setup();
  const row = t.addSubmission({ status: 'in_review', draftId: 'draft000001' });
  t.db.tables.themeDraft.push({ id: 'draft000001', ownerId: AUTHOR.id, status: 'in_review' });
  t.github.merge(subs.themeFiles(row.snapshot, row.slug));
  assert.equal((await t.api.act(row.id, { action: 'refresh' })).status, 200);
  const detail = await json(await t.api.submission(row.id));
  assert.equal(detail.approveMerge.available, false);
  assert.equal(detail.retryPublish, true);
  const merge = await t.api.act(row.id, { action: 'approve_merge', headSha: HEAD_SHA, snapshotHash: review.canonicalTheme(row.snapshot).hash });
  assert.equal((await json(merge)).code, 'already_merged');
  assert.equal(t.db.tables.themeSubmission[0].status, 'in_review');
  const res = await t.api.act(row.id, { action: 'publish' });
  assert.equal(res.status, 200, JSON.stringify(await res.clone().json()));
  assert.equal(t.db.tables.themeSubmission[0].status, 'published');
  assert.equal(t.db.tables.theme[0].data.commit, MERGE_SHA);
  assert.equal(t.github.state.merges.length, 0);
  assert.equal(t.github.state.calls.filter((call) => call.method !== 'GET').length, 0);

  const open = await setup();
  const pending = open.addSubmission({ status: 'in_review' });
  const refused = await open.api.act(pending.id, { action: 'publish' });
  assert.equal(refused.status, 409);
  assert.equal(open.db.tables.themeSubmission[0].status, 'in_review');
  assert.equal((await json(await open.api.submission(pending.id))).retryPublish, false);
});


test('a merged submission waits for its previews and is published by the pipeline when the preview pull request merges', async () => {
  const t = await setup();
  const { row, body } = await mergeable(t);
  t.github.state.noPreviews = true;
  const res = await t.api.act(row.id, body);
  const out = await json(res);
  // Waiting for the preview images is progress, not a failure: 202, no error, the submission stays merged.
  assert.equal(res.status, 202);
  assert.equal(out.error, false);
  assert.equal(out.waiting, true);
  assert.equal(out.code, 'previews_pending');
  assert.equal(out.merged, true);
  assert.match(out.message, /Waiting for the preview images/);
  const waiting = t.db.tables.themeSubmission[0];
  assert.equal(waiting.status, 'merged');
  assert.equal(waiting.lastError, null);
  assert.equal(waiting.validation.operation.result, 'waiting');
  assert.equal(waiting.validation.operation.code, 'previews_pending');
  assert.equal(t.db.tables.theme.length, 0);
  const shown = await json(await t.api.submission(row.id));
  assert.equal(shown.submission.operation.result, 'waiting');

  t.github.state.noPreviews = false;
  t.github.publishMain(Object.fromEntries(Object.entries(t.github.state.files).filter(([path]) => path.startsWith(`/${UPSTREAM}/${MERGE_SHA}/`)).map(([path, content]) => [path.slice(`/${UPSTREAM}/${MERGE_SHA}/`.length), content])));
  t.db.tables.themePreviewRun.push({ id: 'run1', slugs: [row.slug], status: 'pr_open', prNumber: 7, branch: 'theme/night-market-1', createdAt: new Date() });
  const pipeline = await load('app/api/themes/pipeline/route.js', {
    env: { ...ENV, THEME_SYNC_SECRET: 'pipe-secret' },
    mocks: { '@/lib/prisma': { prisma: t.db.prisma }, '@/lib/theme-cache': { forgetThemePages: () => {} } },
    globals: { fetch: t.github.fetch },
  });
  const advance = (secret) => pipeline.POST(jsonRequest(`${ORIGIN}/api/themes/pipeline`, { body: { action: 'advance', pr: 7 }, headers: { authorization: `Bearer ${secret}` } }));
  assert.equal((await advance('wrong')).status, 401);
  const done = await advance('pipe-secret');
  const result = await json(done);
  assert.equal(done.status, 200, JSON.stringify(result));
  assert.deepEqual(JSON.parse(JSON.stringify(result.published)), [{ submission: row.id, slug: row.slug, status: 'published' }]);
  assert.equal(t.db.tables.themeSubmission[0].status, 'published');
  const theme = t.db.tables.theme.find((item) => item.id === row.slug);
  assert.equal(theme.previewStatus, 'ready');
  assert.equal(theme.image, `https://raw.githubusercontent.com/${UPSTREAM}/${MAIN_SHA}/themes/${row.slug}/previews/cover.png`);
  assert.equal(theme.data.previews.length, 5);
  assert.equal(theme.data.previews.at(-1).scene, 'mobile');
  assert.equal(t.db.tables.themePreviewRun[0].status, 'merged');
  assert.equal(t.github.state.merges.length, 1);
});
