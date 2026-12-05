import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, test } from 'node:test';

import { jsonRequest, load, nextServer } from './helpers/load.mjs';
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
const ENV = { ADMIN_THEME_USER_IDS: `${ENV_ADMIN.id},${DISCORD_ID}`, ADMIN_PASSWORD: 'stats-password' };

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

function fakeGithub() {
  const state = {
    pull: { number: 7, state: 'open', merged: false, merged_at: null, head: { sha: HEAD_SHA }, merge_commit_sha: null },
    files: {},
    prFiles: null,
    calls: [],
  };
  const fetch = async (url, init = {}) => {
    const u = new URL(url);
    state.calls.push({ url: String(url), method: init.method ?? 'GET', headers: init.headers ?? {} });
    if ((init.method ?? 'GET') !== 'GET') return new Response('no', { status: 405 });
    if (u.host === 'api.github.com' && u.pathname === `/repos/${UPSTREAM}/pulls/7`) return Response.json(state.pull);
    if (u.host === 'api.github.com' && u.pathname === `/repos/${UPSTREAM}/pulls/7/files`) {
      const names = state.prFiles ?? [...new Set(Object.keys(state.files).map((path) => path.split('/').slice(4).join('/')))].filter(Boolean);
      const page = Number(u.searchParams.get('page') ?? 1);
      return Response.json(names.slice((page - 1) * 100, page * 100).map((filename) => ({ filename })));
    }
    if (u.host === 'raw.githubusercontent.com') {
      const body = state.files[u.pathname];
      return body === undefined ? new Response('missing', { status: 404 }) : new Response(body);
    }
    return new Response('unexpected', { status: 500 });
  };
  return {
    state,
    fetch,
    merge(files) {
      state.pull = { ...state.pull, state: 'closed', merged: true, merged_at: '2026-12-02T08:00:00Z', merge_commit_sha: MERGE_SHA };
      state.files = Object.fromEntries(Object.entries(files).map(([path, content]) => [`/${UPSTREAM}/${MERGE_SHA}/${path}`, content]));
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

  const stats = await load('lib/admin-auth.js', { env: { ADMIN_PASSWORD: 'stats-password' }, mocks: { 'next/headers': { cookies: async () => ({ get: () => null }) } } });
  const cookie = stats.sessionCookie();
  assert.ok(stats.verifyToken(cookie.value));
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

test('there is no GitHub merge capability anywhere in the admin code', async () => {
  for (const file of ['lib/theme-review.js', 'lib/theme-admin.js', 'lib/theme-admin-server.js', 'lib/github.js', 'app/api/admin/theme-submissions/[id]/route.js', 'components/admin/ThemeAdmin.js']) {
    const source = await readFile(new URL(`../src/${file}`, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /\/merge["'`]|pulls\/\$\{[^}]+\}\/merge|merge_method|mergePull/, file);
  }
  const t = await setup();
  const row = t.addSubmission({ status: 'approved', prState: 'open' });
  await t.api.act(row.id, { action: 'refresh' });
  assert.ok(t.github.state.calls.every((call) => call.method === 'GET'));
});

const SUBMISSION_STATUSES = ['submitted', 'in_review', 'approved', 'rejected', 'published', 'withdrawn', 'error'];

test('every submission transition is allowed only from its source statuses', async () => {
  const allowed = {
    start_review: ['submitted'],
    approve: ['in_review'],
    reject: ['submitted', 'in_review', 'approved'],
    publish: ['approved'],
  };
  const targets = { start_review: 'in_review', approve: 'approved', reject: 'rejected', publish: 'published' };
  for (const [action, from] of Object.entries(allowed)) {
    for (const status of SUBMISSION_STATUSES) {
      const t = await setup();
      const row = t.addSubmission({ status, draftId: 'draft000001' });
      t.db.tables.themeDraft.push({ id: 'draft000001', ownerId: AUTHOR.id, status: from.includes(status) ? 'submitted' : 'draft' });
      const body = { action };
      if (action === 'reject') body.reason = 'Contrast is too low on buttons';
      if (action === 'publish') Object.assign(body, { confirmManual: true, snapshotHash: review.canonicalTheme(row.snapshot).hash });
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
        assert.deepEqual(t.db.tables.adminAuditLog.map((entry) => entry.action), action === 'publish' ? ['submission_publish_refused'] : []);
      }
    }
  }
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

test('publish needs approval and either a verified merge or an explicit manual confirmation of the exact snapshot', async () => {
  const t = await setup();
  const row = t.addSubmission({ status: 'in_review', draftId: 'draft000001' });
  t.db.tables.themeDraft.push({ id: 'draft000001', ownerId: AUTHOR.id, status: 'in_review' });
  const hash = review.canonicalTheme(row.snapshot).hash;

  let res = await t.api.act(row.id, { action: 'publish', confirmManual: true, snapshotHash: hash });
  assert.equal(res.status, 409);
  assert.equal(t.db.tables.theme.length, 0);

  assert.equal((await t.api.act(row.id, { action: 'approve' })).status, 200);
  assert.equal(t.db.tables.themeDraft[0].status, 'approved');

  res = await t.api.act(row.id, { action: 'publish' });
  assert.equal(res.status, 409);
  assert.match((await json(res)).message, /not merged/);

  res = await t.api.act(row.id, { action: 'publish', confirmManual: true });
  assert.equal(res.status, 400);
  res = await t.api.act(row.id, { action: 'publish', confirmManual: true, snapshotHash: 'f'.repeat(64) });
  assert.equal(res.status, 409);
  assert.match((await json(res)).message, /not the approved snapshot/);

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
  const detail = await json(await t.api.submission(row.id));
  assert.equal(detail.submission.contentCheck.status, 'mismatch');
  assert.ok(detail.readiness.problems.some((problem) => problem.code === 'content_mismatch'));

  t.github.merge({ [`themes/${row.slug}/style.css`]: files[`themes/${row.slug}/style.css`] });
  await t.api.act(row.id, { action: 'refresh' });
  assert.equal(t.db.tables.themeSubmission[0].contentCheck.status, 'missing');

  t.github.merge(files);
  await t.api.act(row.id, { action: 'refresh' });
  stored = t.db.tables.themeSubmission[0];
  assert.equal(stored.contentCheck.status, 'match');
  assert.equal(stored.contentCheck.commit, MERGE_SHA);
  assert.equal(stored.contentCheck.snapshotHash, hash);
  assert.ok(t.db.tables.themeEvent.some((event) => event.action === 'content_checked' && event.detail.status === 'match'));

  res = await t.api.act(row.id, { action: 'publish' });
  assert.equal(res.status, 200);
  stored = t.db.tables.themeSubmission[0];
  assert.equal(stored.status, 'published');
  assert.equal(stored.publishMode, 'merged');
  assert.equal(stored.publishedBy, ADMIN.id);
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
  assert.equal(audit.length, 1);
  assert.equal(audit[0].detail.mode, 'merged');
});

test('a manual publish stores the snapshot, and a snapshot that fails revalidation is never published', async () => {
  const t = await setup();
  const row = t.addSubmission({ status: 'approved' });
  const hash = review.canonicalTheme(row.snapshot).hash;
  const res = await t.api.act(row.id, { action: 'publish', confirmManual: true, snapshotHash: hash });
  assert.equal(res.status, 200);
  assert.equal(t.db.tables.themeSubmission[0].publishMode, 'manual');
  const theme = t.db.tables.theme[0];
  assert.equal(theme.publishMode, 'manual');
  assert.equal(theme.data.commit, undefined);
  assert.equal(t.db.tables.adminAuditLog.at(-1).detail.mode, 'manual');

  const bad = await setup();
  const snapshot = snapshotFor('sub000000001abc');
  snapshot.customCss = 'body { background: url(https://evil.example/x.png) }';
  const broken = bad.addSubmission({ status: 'approved', snapshot });
  const brokenHash = review.hashTheme(snapshot);
  const refused = await bad.api.act(broken.id, { action: 'publish', confirmManual: true, snapshotHash: brokenHash });
  assert.equal(refused.status, 422);
  assert.equal(bad.db.tables.theme.length, 0);
  const approve = await setup();
  const inReview = approve.addSubmission({ status: 'in_review', snapshot });
  assert.equal((await approve.api.act(inReview.id, { action: 'approve' })).status, 422);

  const collide = await setup();
  collide.addTheme({ id: 'night-market', source: 'github' });
  const mine = collide.addSubmission({ status: 'approved' });
  const collision = await collide.api.act(mine.id, { action: 'publish', confirmManual: true, snapshotHash: review.canonicalTheme(mine.snapshot).hash });
  assert.equal(collision.status, 409);
  assert.match((await json(collision)).message, /platform theme/);

  const stolen = await setup();
  const other = stolen.addSubmission({ status: 'approved' });
  stolen.db.tables.themeSlug.find((slug) => slug.slug === 'night-market').ownerId = STRANGER.id;
  assert.equal((await stolen.api.act(other.id, { action: 'publish', confirmManual: true, snapshotHash: review.canonicalTheme(other.snapshot).hash })).status, 409);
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
  await t.api.act(author.id, { action: 'publish', confirmManual: true, snapshotHash: review.canonicalTheme(author.snapshot).hash });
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
  assert.equal(JSON.stringify(overview).includes('snapshot'), false);
});

test('the submission detail shows a diff against the published version and the preview route is admin only', async () => {
  const t = await setup();
  const first = t.addSubmission({ status: 'approved' });
  await t.api.act(first.id, { action: 'publish', confirmManual: true, snapshotHash: review.canonicalTheme(first.snapshot).hash });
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
  assert.match(frame, /if \(!draftId\) return undefined;/);
});

test('the T4 refresh route accepts admins from admin_roles and audits the admin refresh', async () => {
  const source = await readFile(new URL('../src/app/api/theme-submissions/[id]/refresh/route.js', import.meta.url), 'utf8');
  assert.match(source, /await themeAdminSource\(user, \{ prisma \}\)/);
  assert.match(source, /action: "submission_refresh"/);
});

test('a pull request that touches files outside themes/<slug>/ cannot be published, not even manually', async () => {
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
  assert.equal(detail.readiness.manualAvailable, false);
  let res = await t.api.act(row.id, { action: 'publish' });
  assert.equal(res.status, 409);
  assert.match((await json(res)).message, /outside themes\/night-market\//);
  res = await t.api.act(row.id, { action: 'publish', confirmManual: true, snapshotHash: review.canonicalTheme(row.snapshot).hash });
  assert.equal(res.status, 409);
  const refused = t.db.tables.adminAuditLog.filter((entry) => entry.action === 'submission_publish_refused');
  assert.equal(refused.length, 2);
  assert.deepEqual(refused[0].detail.problems, ['outside_files']);
  assert.equal(refused[0].detail.adminSource, 'role');
  assert.equal(t.db.tables.themeSubmission[0].status, 'approved');

  t.github.state.prFiles = [`themes/${row.slug}/theme.json`, `themes/${row.slug}/style.css`];
  await t.api.act(row.id, { action: 'refresh' });
  res = await t.api.act(row.id, { action: 'publish' });
  assert.equal(res.status, 200);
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

test('with THEME_REVIEW_NO_SELF_APPROVAL an admin cannot approve or publish their own submission', async () => {
  for (const [env, expected] of [[{}, 200], [{ THEME_REVIEW_NO_SELF_APPROVAL: 'true' }, 403]]) {
    const t = await setup({ env });
    const row = t.addSubmission({ ownerId: ADMIN.id, status: 'in_review' });
    const res = await t.api.act(row.id, { action: 'approve' });
    assert.equal(res.status, expected);
    if (expected === 403) {
      assert.equal(t.db.tables.themeSubmission[0].status, 'in_review');
      assert.equal(t.db.tables.adminAuditLog.at(-1).action, 'submission_self_review_refused');
      const foreign = t.addSubmission({ slug: 'other-theme', status: 'in_review' });
      assert.equal((await t.api.act(foreign.id, { action: 'approve' })).status, 200);
    }
  }
});

test('admins can release or transfer a claimed slug with a reason, and every change is audited', async () => {
  const t = await setup();
  t.db.tables.themeSlug.push({ slug: 'squatted', ownerId: AUTHOR.id, createdAt: new Date() });
  const listed = await json(await t.api.slugs());
  assert.ok(listed.slugs.some((item) => item.slug === 'squatted' && item.ownerId === AUTHOR.id));
  assert.ok(!listed.slugs.some((item) => item.slug === 'aurora'));

  assert.equal((await t.api.slugAction('squatted', { action: 'release_slug' })).status, 400);
  assert.equal((await t.api.slugAction('squatted', { action: 'release_slug', reason: 'Squatting a brand name' }, {})).status, 403);
  assert.equal((await t.api.slugAction('aurora', { action: 'release_slug', reason: 'Not allowed here' })).status, 409);

  const live = t.addSubmission({ slug: 'busy-slug', status: 'in_review' });
  assert.equal((await t.api.slugAction(live.slug, { action: 'release_slug', reason: 'Still in review' })).status, 409);

  let res = await t.api.slugAction('squatted', { action: 'transfer_slug', toUserId: STRANGER.id, reason: 'Trademark owner asked for it' });
  assert.equal(res.status, 200);
  assert.equal(t.db.tables.themeSlug.find((item) => item.slug === 'squatted').ownerId, STRANGER.id);
  assert.equal((await t.api.slugAction('squatted', { action: 'transfer_slug', toUserId: GONE.id, reason: 'Deleted account' })).status, 404);

  t.addTheme({ id: 'squatted', source: 'submission' });
  assert.equal((await t.api.slugAction('squatted', { action: 'release_slug', reason: 'Published already' })).status, 409);
  t.db.tables.theme.splice(t.db.tables.theme.findIndex((item) => item.id === 'squatted'), 1);

  res = await t.api.slugAction('squatted', { action: 'release_slug', reason: 'Free it for the platform theme' });
  assert.equal(res.status, 200);
  assert.ok(!t.db.tables.themeSlug.some((item) => item.slug === 'squatted'));
  const audit = t.db.tables.adminAuditLog.filter((entry) => entry.targetType === 'theme_slug');
  assert.deepEqual(audit.map((entry) => entry.action), ['transfer_slug', 'release_slug']);
  assert.deepEqual([audit[0].detail.from, audit[0].detail.to, audit[0].detail.reason, audit[0].detail.adminSource], [AUTHOR.id, STRANGER.id, 'Trademark owner asked for it', 'role']);
  assert.ok(t.db.tables.themeEvent.some((event) => event.action === 'slug_released'));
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
    const lib2 = await load('lib/theme-review.js');
    const prisma = bridge(db);
    const actor = { id: admin.id };
    const approve = await lib2.runSubmissionAction({ prisma, admin: actor, app: 'quickshop', id, input: { action: 'approve' } });
    assert.equal(approve.status, 200);
    const notMerged = await lib2.runSubmissionAction({ prisma, admin: actor, app: 'quickshop', id, input: { action: 'publish', confirmManual: false } });
    assert.equal(notMerged.status, 409);
    const hash = lib2.canonicalTheme(snapshot).hash;
    const published = await lib2.runSubmissionAction({ prisma, admin: actor, app: 'quickshop', id, input: { action: 'publish', confirmManual: true, snapshotHash: hash } });
    assert.equal(published.status, 200);
    const theme = await db.theme.findUnique({ where: { id: slug } });
    assert.equal(theme.status, 'published');
    assert.equal(theme.visibility, 'public');
    assert.equal(theme.publishMode, 'manual');
    assert.equal(theme.publishedBy, admin.id);
    assert.equal(theme.submissionId, id);
    await assert.rejects(() => db.theme.update({ where: { id: slug }, data: { status: 'gone' } }));
    await assert.rejects(() => db.theme.update({ where: { id: slug }, data: { visibility: 'secret' } }));
    const withdrawn = await lib2.runThemeAction({ prisma, admin: actor, app: 'quickshop', id: slug, input: { action: 'withdraw' } });
    assert.equal(withdrawn.status, 200);
    assert.equal((await db.themeSubmission.findUnique({ where: { id } })).status, 'withdrawn');
    const audit = await db.adminAuditLog.findMany({ where: { actorId: admin.id }, orderBy: { createdAt: 'asc' } });
    assert.deepEqual(audit.map((entry) => entry.action), ['submission_approve', 'submission_publish_refused', 'submission_publish', 'theme_withdraw']);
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
