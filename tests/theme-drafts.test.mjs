import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import * as React from 'react';
import * as realJsx from 'react/jsx-runtime';
import * as ReactDom from 'react-dom';
import { renderToStaticMarkup } from 'react-dom/server';

import { jsonRequest, jsxRuntime, load } from './helpers/load.mjs';
import { bridge, closePrisma, dbSkip, dropUsers, makeUser, testPrisma } from './helpers/db.mjs';

const OWNER = { id: 'user_owner', accountType: 'BASIC' };
const OTHER = { id: 'user_other', accountType: 'BASIC' };
const PRO = { id: 'user_pro', accountType: 'PRO' };
const ORIGIN = 'http://localhost';

const THEMES = {
  aurora: { id: 'aurora', name: 'Aurora', author: 'quickshop', image: null, proOnly: false, data: { schemaVersion: 2, definition: { schemaVersion: 2, meta: { name: 'Aurora', author: 'quickshop' }, tokens: { colors: { accent: '#0ea5e9' } }, customCss: '.qs-store .qs-card{border-width:2px}' } } },
  neon: { id: 'neon', name: 'Neon', author: 'quickshop', image: null, proOnly: true, data: { schemaVersion: 2, definition: { schemaVersion: 2, meta: { name: 'Neon' }, tokens: { colors: { accent: '#ff00aa' } }, customCss: '.qs-store .qs-btn{color:gold}' } } },
  gone: { id: 'gone', name: 'Gone', author: 'x', image: null, proOnly: false, data: { retired: true } },
};

const theme = await load('lib/theme-schema.js');
const css = await load('lib/theme-css.js');
const drafts = await load('lib/theme-drafts.js');
const look = await load('lib/storefront-look.js');
const storefrontCss = await load('lib/storefront-css.js');
const protect = await load('lib/storefront-protect.js');
const widgetsCss = await load('lib/store-widgets-css.js');
const editor = await load('lib/theme-editor.js');
const contrast = await load('lib/color-contrast.js');

function memoryDb({ themes = THEMES } = {}) {
  const rows = [];
  const writes = { create: 0, update: 0, delete: 0 };
  let seq = 0;
  const pick = (row, select) => (select ? Object.fromEntries(Object.keys(select).filter((key) => select[key] === true).map((key) => [key, structuredClone(row[key])])) : structuredClone(row));
  const matches = (row, where = {}) =>
    Object.entries(where).every(([key, cond]) => {
      if (key === 'owner') return true;
      if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
        if ('in' in cond) return cond.in.includes(row[key]);
        if ('startsWith' in cond) return String(row[key]).startsWith(cond.startsWith);
      }
      return row[key] === cond;
    });
  const themeDraft = {
    findMany: async ({ where, select }) => rows.filter((row) => matches(row, where)).map((row) => pick(row, select)),
    findFirst: async ({ where, select }) => {
      const row = rows.find((item) => matches(item, where));
      return row ? pick(row, select) : null;
    },
    count: async ({ where }) => rows.filter((row) => matches(row, where)).length,
    create: async ({ data, select }) => {
      if (rows.some((row) => row.ownerId === data.ownerId && row.slug === data.slug)) throw Object.assign(new Error('unique'), { code: 'P2002' });
      writes.create++;
      const row = { id: `cmdraft${String(++seq).padStart(6, '0')}`, status: 'draft', baseThemeId: null, createdAt: new Date(), updatedAt: new Date(), ...structuredClone(data) };
      rows.push(row);
      return pick(row, select);
    },
    updateMany: async ({ where, data }) => {
      const hit = rows.filter((row) => matches(row, where));
      for (const row of hit) Object.assign(row, structuredClone(data), { updatedAt: new Date() });
      writes.update += hit.length;
      return { count: hit.length };
    },
    deleteMany: async ({ where }) => {
      const hit = rows.filter((row) => matches(row, where));
      for (const row of hit) rows.splice(rows.indexOf(row), 1);
      writes.delete += hit.length;
      return { count: hit.length };
    },
  };
  const slugs = [];
  const events = [];
  const prisma = {
    themeDraft,
    theme: { findUnique: async ({ where }) => themes[where.id] ?? null },
    themeSubmission: { findMany: async () => [], findFirst: async () => null, updateMany: async () => ({ count: 0 }) },
    themeDeletionRequest: { findFirst: async () => null, findMany: async () => [] },
    themeSlug: { deleteMany: async ({ where }) => ({ count: slugs.filter((row) => row.slug === where.slug && row.ownerId === where.ownerId).length }) },
    themeEvent: { create: async ({ data }) => events.push(data) },
    $queryRaw: async () => [],
  };
  prisma.$transaction = async (fn) => fn(prisma);
  return { prisma, rows, writes, events };
}

async function routes({ db = memoryDb(), limited = () => false } = {}) {
  const session = { user: OWNER };
  const limiter = { keys: [] };
  const mocks = {
    '@/lib/prisma': { prisma: db.prisma },
    '@/lib/api': {
      requireUser: async () => (session.user ? { user: session.user } : { error: Response.json({ error: true, message: 'Not signed in' }, { status: 401 }) }),
      ok: (data, init) => Response.json({ error: false, ...data }, init),
      fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
    },
    '@/lib/ratelimit': {
      rateLimit: async (key) => {
        limiter.keys.push(key);
        return limited(key) ? { ok: false, retryAfter: 30 } : { ok: true };
      },
      tooMany: (retryAfter) => Response.json({ error: true, message: 'Too many requests' }, { status: 429, headers: { 'Retry-After': String(retryAfter) } }),
    },
  };
  const list = await load('app/api/theme-drafts/route.js', { mocks });
  const one = await load('app/api/theme-drafts/[id]/route.js', { mocks });
  const validate = await load('app/api/theme-drafts/[id]/validate/route.js', { mocks });
  const preview = await load('app/api/theme-drafts/[id]/preview/route.js', { mocks });
  const as = (user) => {
    session.user = user;
  };
  const req = (path, method, body, origin = ORIGIN) =>
    jsonRequest(`http://localhost${path}`, { method, body, headers: origin ? { origin } : {} });
  const ctx = (id) => ({ params: Promise.resolve({ id }) });
  const api = {
    list: () => list.GET(req('/api/theme-drafts', 'GET')),
    create: (body, origin) => list.POST(req('/api/theme-drafts', 'POST', body, origin)),
    get: (id) => one.GET(req(`/api/theme-drafts/${id}`, 'GET'), ctx(id)),
    patch: (id, body, origin) => one.PATCH(req(`/api/theme-drafts/${id}`, 'PATCH', body, origin), ctx(id)),
    remove: (id, origin) => one.DELETE(req(`/api/theme-drafts/${id}`, 'DELETE', undefined, origin), ctx(id)),
    validate: (id, body, origin) => validate.POST(req(`/api/theme-drafts/${id}/validate`, 'POST', body, origin), ctx(id)),
    preview: (id, body, origin) => preview.POST(req(`/api/theme-drafts/${id}/preview`, 'POST', body, origin), ctx(id)),
  };
  return { api, as, db, limiter };
}

const json = async (res) => res.json();
const plain = (value) => JSON.parse(JSON.stringify(value));

test('a signed in user creates a blank draft and lists only their own drafts', async () => {
  const { api, as, db } = await routes();
  const res = await api.create({ name: 'Night Market' });
  assert.equal(res.status, 201);
  const { draft } = await json(res);
  assert.equal(draft.slug, 'night-market');
  assert.equal(draft.status, 'draft');
  assert.equal(draft.editable, true);
  assert.equal(draft.theme.schemaVersion, 2);
  assert.equal(draft.theme.meta.name, 'Night Market');
  assert.equal(theme.validateTheme(db.rows[0].data).ok, true);
  assert.equal(db.rows[0].ownerId, OWNER.id);

  const again = await json(await api.create({ name: 'Night Market' }));
  assert.equal(again.draft.slug, 'night-market-2');

  as(OTHER);
  await api.create({ name: 'Mine' });
  const otherList = await json(await api.list());
  assert.deepEqual(otherList.drafts.map((item) => item.name), ['Mine']);
  assert.equal(otherList.limit, 20);
  assert.ok(!JSON.stringify(otherList).includes('Night Market'));

  as(null);
  assert.equal((await api.list()).status, 401);
  assert.equal((await api.create({ name: 'x' })).status, 401);
});

test('another user cannot read, update, delete, validate or preview a draft', async () => {
  const { api, as, db } = await routes();
  const { draft } = await json(await api.create({ name: 'Private' }));
  const before = JSON.stringify(db.rows);

  as(OTHER);
  const fresh = theme.defaultTheme();
  assert.equal((await api.get(draft.id)).status, 404);
  assert.equal((await api.patch(draft.id, { theme: fresh })).status, 404);
  assert.equal((await api.patch(draft.id, { slug: 'stolen' })).status, 404);
  assert.equal((await api.remove(draft.id)).status, 404);
  assert.equal((await api.validate(draft.id, { theme: fresh })).status, 404);
  assert.equal((await api.preview(draft.id, { theme: fresh })).status, 404);
  assert.equal((await api.get('../../etc')).status, 404);
  assert.equal(JSON.stringify(db.rows), before);
  assert.equal(db.writes.update + db.writes.delete, 0);

  as(OWNER);
  assert.equal((await api.get(draft.id)).status, 200);
  assert.equal((await api.remove(draft.id)).status, 200);
  assert.equal(db.rows.length, 0);
  assert.equal((await api.get(draft.id)).status, 404);
});

test('premium themes are never a starting point, retired and unknown bases are refused', async () => {
  const { api, as } = await routes();
  const locked = await api.create({ baseThemeId: 'neon' });
  assert.equal(locked.status, 403);
  assert.match((await json(locked)).message, /Premium themes can't be used as a starting point/);
  assert.equal((await api.create({ baseThemeId: 'gone' })).status, 404);
  assert.equal((await api.create({ baseThemeId: 'missing' })).status, 404);
  assert.equal((await api.create({ baseThemeId: { $ne: null } })).status, 404);

  const free = await json(await api.create({ baseThemeId: 'aurora' }));
  assert.equal(free.draft.baseThemeId, 'aurora');
  assert.equal(free.draft.theme.meta.name, 'Aurora copy');
  assert.equal(free.draft.theme.tokens.colors.accent, '#0ea5e9');
  assert.equal(free.draft.theme.customCss, '.qs-store .qs-card{border-width:2px}');
  assert.equal(free.draft.theme.meta.author, '');

  // Not even on Pro: a copy could be submitted as a free 1:1 version of the premium theme.
  as(PRO);
  const pro = await api.create({ baseThemeId: 'neon', name: 'My neon' });
  assert.equal(pro.status, 403);
});

test('drafts are capped per user and request bodies are size limited', async () => {
  const { api, as, db } = await routes();
  for (let i = 0; i < 20; i++) assert.equal((await api.create({ name: `Theme ${i}` })).status, 201);
  const capped = await api.create({ name: 'One more' });
  assert.equal(capped.status, 409);
  assert.match((await json(capped)).message, /20/);
  assert.equal(db.rows.length, 20);

  as(OTHER);
  assert.equal((await api.create({ name: 'Other user is not capped' })).status, 201);
  assert.equal((await api.create({ name: 'x'.repeat(5000) })).status, 413);
  assert.equal((await api.create({ name: 'x'.repeat(101) })).status, 400);
  assert.equal((await api.create({ name: '<b>' })).status, 400);
  assert.equal((await api.create({ name: 'Ok', slug: 'Bad Slug' })).status, 400);

  const { draft } = await json(await api.create({ name: 'Sized' }));
  const huge = { ...theme.defaultTheme(), junk: 'x'.repeat(140 * 1024) };
  const tooBig = await api.patch(draft.id, { theme: huge });
  assert.equal(tooBig.status, 413);
  const overBody = await api.patch(draft.id, { theme: theme.defaultTheme(), pad: 'y'.repeat(170 * 1024) });
  assert.equal(overBody.status, 413);
  assert.equal((await api.validate(draft.id, { theme: huge })).status, 413);
  assert.equal((await api.patch(draft.id, '{not json')).status, 400);
});

test('saving runs the shared validator, surfaces field and CSS errors with positions and stores nothing invalid', async () => {
  const { api, db } = await routes();
  const { draft } = await json(await api.create({ name: 'Checked' }));
  const stored = JSON.stringify(db.rows[0].data);

  const broken = theme.defaultTheme();
  broken.tokens.colors.bg = 'url(javascript:alert(1))';
  broken.layout.sections = ['info'];
  broken.customCss = '.qs-store .qs-card{color:red}\n\nbody{display:none}\n.qs-store .qs-btn{position:fixed}';
  const res = await api.patch(draft.id, { theme: broken });
  assert.equal(res.status, 400);
  const body = await json(res);
  const paths = body.errors.map((error) => error.path);
  assert.ok(paths.includes('tokens.colors.bg'));
  assert.ok(paths.includes('layout.sections'));
  assert.ok(!paths.includes('customCss'));
  assert.equal(body.cssErrors.length, 2);
  assert.deepEqual(body.cssErrors.map((error) => [error.line, error.column]), [[3, 1], [4, 19]]);
  assert.match(body.cssErrors[0].message, /body is not allowed/);
  assert.match(body.cssErrors[1].message, /position/);
  assert.equal(JSON.stringify(db.rows[0].data), stored);

  const checked = await json(await api.validate(draft.id, { theme: broken }));
  assert.equal(checked.valid, false);
  assert.deepEqual(checked.cssErrors, body.cssErrors);
  assert.equal(JSON.stringify(db.rows[0].data), stored);

  const good = theme.defaultTheme();
  good.meta.name = 'Renamed';
  good.tokens.colors.accent = '#123456';
  good.customCss = '.qs-store .qs-card{border-radius:4px}';
  const ok = await json(await api.validate(draft.id, { theme: good }));
  assert.deepEqual([ok.valid, ok.errors, ok.cssErrors], [true, [], []]);
  const saved = await api.patch(draft.id, { theme: good });
  assert.equal(saved.status, 200);
  assert.equal((await json(saved)).draft.name, 'Renamed');
  assert.equal(db.rows[0].name, 'Renamed');
  assert.equal(db.rows[0].data.tokens.colors.accent, '#123456');

  assert.equal((await api.patch(draft.id, { theme: { schemaVersion: 1 } })).status, 400);
  assert.equal((await api.patch(draft.id, { theme: [] })).status, 400);
});

test('slugs are validated and unique per owner', async () => {
  const { api } = await routes();
  const first = (await json(await api.create({ name: 'Alpha' }))).draft;
  const second = (await json(await api.create({ name: 'Beta', slug: 'beta-theme' }))).draft;
  assert.equal(second.slug, 'beta-theme');
  assert.equal((await api.create({ name: 'Gamma', slug: 'beta-theme' })).status, 409);
  assert.equal((await api.patch(first.id, { slug: 'beta-theme' })).status, 409);
  for (const slug of ['ab', 'Has Space', '-lead', 'trail-', 'double--dash', 'a'.repeat(41), 42]) {
    assert.equal((await api.patch(first.id, { slug })).status, 400, String(slug));
  }
  const renamed = await json(await api.patch(first.id, { slug: 'alpha-2' }));
  assert.equal(renamed.draft.slug, 'alpha-2');
});

test('only draft and rejected drafts can be changed or deleted', async () => {
  const { api, db } = await routes();
  const { draft } = await json(await api.create({ name: 'Locked' }));
  for (const status of ['submitted', 'in_review', 'approved', 'published', 'withdrawn']) {
    db.rows[0].status = status;
    assert.equal((await api.patch(draft.id, { theme: theme.defaultTheme() })).status, 409, status);
    const read = await json(await api.get(draft.id));
    assert.equal(read.draft.editable, false);
  }
  db.rows[0].status = 'rejected';
  assert.equal((await api.patch(draft.id, { slug: 'locked-2' })).status, 200);
  db.rows[0].status = 'submitted';
  const removed = await api.remove(draft.id);
  assert.equal(removed.status, 200);
  assert.equal((await json(removed)).outcome, 'deleted');
  assert.equal(db.rows.length, 0);
});

test('writes, validation and previews are rate limited per user', async () => {
  const { api, as, db } = await routes();
  const { draft } = await json(await api.create({ name: 'Limited' }));
  const limitedRoutes = await routes({ db, limited: () => true });
  limitedRoutes.as(OWNER);
  const res = await limitedRoutes.api.create({ name: 'Nope' });
  assert.equal(res.status, 429);
  assert.equal(res.headers.get('retry-after'), '30');
  assert.equal((await limitedRoutes.api.patch(draft.id, { theme: theme.defaultTheme() })).status, 429);
  assert.equal((await limitedRoutes.api.remove(draft.id)).status, 429);
  assert.equal((await limitedRoutes.api.validate(draft.id, { theme: theme.defaultTheme() })).status, 429);
  assert.equal((await limitedRoutes.api.preview(draft.id, { theme: theme.defaultTheme() })).status, 429);
  assert.equal(db.rows.length, 1);
  assert.deepEqual(
    [...new Set(limitedRoutes.limiter.keys.map((key) => key.split(':').slice(0, 2).join(':')))].sort(),
    ['theme-drafts:create', 'theme-drafts:preview', 'theme-drafts:validate', 'theme-drafts:write']
  );
  assert.ok(limitedRoutes.limiter.keys.every((key) => key.endsWith(`:${OWNER.id}`)));
  as(OWNER);
});

test('cross-site requests are refused before any work, and the proxy covers the routes', async () => {
  const { api, db, limiter } = await routes();
  const { draft } = await json(await api.create({ name: 'Csrf' }));
  const evil = 'https://evil.example';
  limiter.keys.length = 0;
  assert.equal((await api.create({ name: 'x' }, evil)).status, 403);
  assert.equal((await api.patch(draft.id, { slug: 'evil-slug' }, evil)).status, 403);
  assert.equal((await api.remove(draft.id, evil)).status, 403);
  assert.equal((await api.validate(draft.id, { theme: theme.defaultTheme() }, evil)).status, 403);
  assert.equal((await api.preview(draft.id, { theme: theme.defaultTheme() }, evil)).status, 403);
  assert.equal((await api.create({ name: 'x' }, null)).status, 403);
  assert.equal(db.rows.length, 1);
  assert.equal(db.rows[0].slug, 'csrf');
  assert.deepEqual(limiter.keys, []);

  const NEXT = Symbol('next');
  const proxy = await load('proxy.js', {
    env: { NEXTAUTH_URL: 'https://quickshop.example' },
    mocks: { 'next/server': { NextResponse: { next: () => NEXT, json: (body, init) => Response.json(body, init) } } },
  });
  for (const [method, path] of [['POST', '/api/theme-drafts'], ['PATCH', '/api/theme-drafts/abc12345'], ['DELETE', '/api/theme-drafts/abc12345'], ['POST', '/api/theme-drafts/abc12345/preview']]) {
    const url = new URL(path, 'https://quickshop.example');
    const request = {
      method,
      url: url.href,
      nextUrl: url,
      headers: new Headers({ origin: evil, host: 'quickshop.example' }),
      cookies: { getAll: () => [{ name: '__Secure-next-auth.session-token', value: 'x' }] },
    };
    const res = proxy.proxy(request);
    assert.notEqual(res, NEXT, `${method} ${path}`);
    assert.equal(res.status, 403);
  }
});

test('the unsaved preview endpoint renders through the production CSS path and never persists', async () => {
  const { api, db } = await routes();
  const { draft } = await json(await api.create({ name: 'Preview' }));
  const stored = JSON.stringify(db.rows);
  const writes = { ...db.writes };

  const candidate = theme.defaultTheme();
  candidate.tokens.colors.accent = '#00ff88';
  candidate.layout.header.style = 'classic';
  candidate.layout.hero.style = 'split';
  candidate.components.button.variant = 'outline';
  candidate.layout.sections = ['network', 'products', 'motd'];
  candidate.customCss = '.qs-store .qs-card{border-width:3px}';
  const res = await api.preview(draft.id, { theme: candidate });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const body = await json(res);
  const validated = theme.validateTheme(candidate).theme;
  const root = css.storeRootProps(validated);
  assert.equal(body.look.css, `${storefrontCss.STOREFRONT_CSS}${widgetsCss.WIDGETS_CSS}${css.themeCss(validated)}\n${protect.protectionCss(validated)}`);
  assert.ok(body.look.css.includes('--qs-accent:#00ff88'));
  assert.ok(body.look.css.includes('.qs-store .qs-card:where(:not(.qs-layer *)){border-width:3px}.qs-store .qs-card:where(.qs-layer *){border-width:3px}'));
  assert.equal(body.look.className, root.className);
  assert.deepEqual(body.look.attributes, plain(root.attributes));
  assert.equal(body.look.attributes['data-header'], 'classic');
  assert.equal(body.look.heroStyle, 'split');
  assert.deepEqual(body.look.sections.hero, ['network']);
  assert.deepEqual(body.look.sections.body, ['products', 'motd']);

  const evil = { ...candidate, customCss: '.qs-store .qs-card{color:red}</style><script>alert(1)</script>' };
  const rejected = await api.preview(draft.id, { theme: evil });
  assert.equal(rejected.status, 400);
  const rejectedBody = await json(rejected);
  assert.ok(rejectedBody.cssErrors.length > 0);
  assert.equal(rejectedBody.look, undefined);
  assert.equal((await api.preview(draft.id, { theme: { ...candidate, customCss: 'body{background:url(https://x.test/a.png)}' } })).status, 400);
  assert.equal((await api.preview(draft.id, { theme: { ...candidate, meta: { name: '<img src=x>' } } })).status, 400);

  assert.equal(JSON.stringify(db.rows), stored);
  assert.deepEqual(db.writes, writes);
});

function Frame() {}

async function previewPage({ user, row }) {
  const lookups = [];
  const prisma = {
    themeDraft: {
      findFirst: async ({ where, select }) => {
        lookups.push(where);
        if (!row || row.id !== where.id || row.ownerId !== where.ownerId || where.owner?.deletedAt !== null) return null;
        return Object.fromEntries(Object.keys(select).map((key) => [key, row[key]]));
      },
    },
  };
  const page = await load('app/shop/theme-preview/[id]/page.js', {
    jsx: true,
    mocks: {
      'react/jsx-runtime': jsxRuntime(),
      'next-auth': { getServerSession: async () => (user ? { user: { id: user.id } } : null) },
      '@/lib/auth': { authOptions: {} },
      'next/navigation': { notFound: () => { throw new Error('NEXT_NOT_FOUND'); } },
      '@/lib/prisma': { prisma },
      '@/components/storefront/ThemePreviewFrame': { default: Frame },
    },
  });
  return { page, lookups };
}

test('the preview page loads only for the draft owner, is noindex and uses only sample data', async () => {
  const data = theme.defaultTheme();
  data.tokens.colors.bg = '#101820';
  data.layout.footer.style = 'columns';
  const row = { id: 'cmdraft000001', ownerId: OWNER.id, data };

  const { page, lookups } = await previewPage({ user: OWNER, row });
  assert.deepEqual(page.metadata.robots.index, false);
  assert.deepEqual(page.metadata.robots.follow, false);
  const tree = await page.default({ params: Promise.resolve({ id: row.id }) });
  assert.equal(tree.type, Frame);
  assert.equal(tree.props.draftId, row.id);
  assert.deepEqual(plain(tree.props.initialLook), plain(look.storefrontLook(data)));
  assert.ok(tree.props.initialLook.css.includes('--qs-bg:#101820'));
  assert.equal(tree.props.sample.shop.id, 'theme-preview');
  assert.equal(tree.props.sample.shop.name, 'Blockhaven Network');
  assert.equal(tree.props.sample.products.length, 6);
  assert.equal(tree.props.sample.motd.enabled, true);
  assert.deepEqual(plain(lookups[0]), { id: row.id, ownerId: OWNER.id, owner: { deletedAt: null } });

  for (const [user, id] of [[OTHER, row.id], [null, row.id], [OWNER, 'not a valid id!'], [OWNER, 'cmdraft999999']]) {
    const { page: other } = await previewPage({ user, row });
    await assert.rejects(() => other.default({ params: Promise.resolve({ id }) }), /NEXT_NOT_FOUND/);
  }
});

const Link = ({ href, children }) => realJsx.jsx('a', { href, children });
const reactMocks = { 'react/jsx-runtime': realJsx, react: React, 'react-dom': ReactDom, 'next/link': { default: Link } };

function rootTag(html) {
  return /<div class="qs-store[^"]*"[^>]*>/.exec(html)?.[0];
}

function styleOf(html) {
  return /<style>([\s\S]*?)<\/style>/.exec(html)?.[1];
}

test('preview equals reality: the storefront page and the preview frame render the same root and CSS', async () => {
  const definition = theme.defaultTheme();
  definition.meta.name = 'Parity';
  definition.tokens.colors.accent = '#ff5500';
  definition.layout.header = { style: 'minimal', sticky: true };
  definition.layout.navigation.style = 'tabs';
  definition.components.productCard.showPriceBadge = true;
  definition.responsive.mobile.columns = 1;
  definition.customCss = '.qs-store .qs-title{letter-spacing:0}';

  const shop = {
    id: 'shop_1', name: 'Parity <script>alert(1)</script>', logo: null, currency: 'USD', theme: 'parity', networkIp: null, onboardingCompleted: true, motd: null,
    owner: { accountType: 'BASIC' },
    categories: [{ id: 'cat_1', name: 'Ranks', icon: null }],
    products: [{ id: 'p1', name: '<img src=x onerror=alert(1)>', icon: null, price: 5, categoryId: 'cat_1' }],
  };
  const prisma = {
    shop: { findUnique: async () => shop },
    theme: { findUnique: async () => ({ proOnly: false, data: { schemaVersion: 2, definition } }) },
    $queryRaw: async () => [],
  };
  const storefront = await load('app/shop/[id]/page.js', {
    jsx: true,
    mocks: {
      ...reactMocks,
      'next/navigation': { notFound: () => { throw new Error('NEXT_NOT_FOUND'); } },
      '@/lib/prisma': { prisma },
      '@/lib/mcstatus': { fetchPlayerCount: async () => null },
    },
  });
  const liveHtml = renderToStaticMarkup(await storefront.default({ params: Promise.resolve({ id: 'shop_1' }), searchParams: Promise.resolve({}) }));

  const frame = await load('components/storefront/ThemePreviewFrame.js', { jsx: true, mocks: reactMocks });
  const preview = await load('lib/theme-preview.js');
  const validated = theme.validateTheme(definition).theme;
  const previewHtml = renderToStaticMarkup(
    React.createElement(frame.default, { draftId: 'cmdraft000001', initialLook: look.storefrontLook(validated), sample: preview.previewSample() })
  );

  assert.ok(rootTag(liveHtml));
  assert.equal(rootTag(previewHtml), rootTag(liveHtml));
  assert.equal(styleOf(previewHtml), styleOf(liveHtml));
  assert.ok(styleOf(liveHtml).includes('--qs-accent:#ff5500'));
  assert.ok(rootTag(liveHtml).includes('data-header="minimal"'));
  assert.ok(rootTag(liveHtml).includes('data-sticky="true"'));
  assert.ok(rootTag(liveHtml).includes('data-m-cols="1"'));

  assert.ok(!liveHtml.includes('<script>alert(1)</script>'));
  assert.ok(liveHtml.includes('Parity &lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!liveHtml.includes('<img src=x'));
  assert.ok(previewHtml.includes('Blockhaven Network'));
  assert.ok(previewHtml.includes('qs-motd'));
  assert.ok(previewHtml.includes('Summer season is live'));
  assert.ok(!previewHtml.includes('Parity &lt;script'));
});

test('custom CSS errors carry offsets, lines and columns, and the checker output is unchanged by comments', () => {
  const source = '/* intro */\n.qs-store .qs-card{\n  color:red;\n  position:fixed;\n}\n#id{color:red}';
  const result = css.checkCustomCss(source);
  assert.equal(result.ok, false);
  assert.deepEqual(plain(result.issues.map((issue) => [issue.line, issue.column])), [[4, 3], [6, 1]]);
  assert.equal(source.slice(result.issues[0].offset, result.issues[0].offset + 8), 'position');
  assert.equal(result.errors.length, result.issues.length);

  assert.deepEqual(plain(css.checkCustomCss('.qs-store{color:red}\n\\66oo').issues.map((issue) => [issue.line, issue.column])), [[2, 1]]);
  assert.deepEqual(css.checkCustomCss('.qs-store{color:red}/* open').issues[0].offset, 20);
  assert.equal(css.checkCustomCss('.qs-store/* x */.qs-card{color:/* y */red}').css, '.qs-store .qs-card{color:red}');
  assert.equal(css.checkCustomCss('.qs-store .qs-card{color:red}').issues.length, 0);
});

test('slugs, contrast warnings and editor history behave predictably', () => {
  assert.equal(drafts.slugify('  Żółty Night  Market!! '), 'zolty-night-market');
  assert.equal(drafts.slugify('x'), '');
  assert.equal(drafts.slugify('a'.repeat(80)).length, 40);
  assert.equal(drafts.checkSlug('night-market').slug, 'night-market');
  assert.ok(drafts.checkSlug('night--market').error);

  assert.equal(contrast.contrastRatio('#fff', '#000'), 21);
  assert.equal(contrast.contrastRatio('hsl(0 0% 0%)', '#000'), null);
  const warnings = contrast.contrastWarnings({ ...theme.defaultTheme().tokens.colors, fg: '#111', bg: '#000' });
  assert.ok(warnings.some((warning) => warning.label === 'Text on background'));
  assert.deepEqual(plain(contrast.contrastWarnings(theme.defaultTheme().tokens.colors).filter((warning) => warning.fg === 'fg')), []);

  let history = editor.createHistory({ a: 1 });
  history = editor.pushHistory(history, { a: 2 }, { key: 'a', now: 1000 });
  history = editor.pushHistory(history, { a: 3 }, { key: 'a', now: 1200 });
  assert.equal(history.past.length, 1);
  history = editor.pushHistory(history, { a: 4 }, { key: 'b', now: 1300 });
  assert.equal(history.past.length, 2);
  history = editor.undo(history);
  assert.deepEqual(plain(history.present), { a: 3 });
  history = editor.redo(history);
  assert.deepEqual(plain(history.present), { a: 4 });
  assert.deepEqual(plain(editor.setIn({ x: { y: 1 } }, ['x', 'z'], 2)), { x: { y: 1, z: 2 } });
  assert.deepEqual(plain(editor.moveSection(['a', 'b', 'c'], 0, -1)), ['a', 'b', 'c']);
  assert.deepEqual(plain(editor.moveSection(['a', 'b', 'c'], 2, -1)), ['a', 'c', 'b']);
  assert.deepEqual(plain(editor.dropSection(['a', 'b', 'c'], 0, 2)), ['b', 'c', 'a']);
  assert.deepEqual(plain(editor.toggleSection(['products'], 'products')), ['products']);
  assert.deepEqual(plain(editor.toggleSection(['products'], 'motd')), ['products', 'motd']);
  assert.deepEqual(plain(editor.toggleSection(['products'], 'evil')), ['products']);
  const reset = editor.resetToBase({ ...theme.defaultTheme(), meta: { name: 'Mine', tags: ['x'] } }, { ...theme.defaultTheme(), meta: { name: 'Base' } });
  assert.equal(reset.meta.name, 'Mine');
});

let db = null;
const createdUsers = [];

before(async () => {
  if (!dbSkip) db = await testPrisma();
});

after(async () => {
  if (db) await dropUsers(db, createdUsers);
  await closePrisma();
});

test('theme_drafts exists with owner isolation, a unique slug per owner, and is purged when the owner is deleted', { skip: dbSkip }, async () => {
  const columns = await db.$queryRaw`SELECT column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_schema = 'quicksystems' AND table_name = 'theme_drafts' ORDER BY column_name`;
  const byName = Object.fromEntries(columns.map((column) => [column.column_name, column]));
  assert.deepEqual(Object.keys(byName).sort(), ['baseThemeId', 'createdAt', 'data', 'id', 'name', 'ownerId', 'slug', 'status', 'updatedAt']);
  assert.equal(byName.data.data_type, 'jsonb');
  assert.equal(byName.baseThemeId.is_nullable, 'YES');
  assert.match(byName.status.column_default, /draft/);

  const owner = await makeUser(db);
  const other = await makeUser(db);
  createdUsers.push(owner.id, other.id);

  const session = { current: null };
  const mocks = {
    'next/server': { NextResponse: { json: (body, init) => Response.json(body, init) } },
    'next-auth': { getServerSession: async () => session.current },
    '@/lib/auth': { authOptions: {} },
    '@/lib/prisma': { prisma: bridge(db) },
  };
  const list = await load('app/api/theme-drafts/route.js', { mocks });
  const one = await load('app/api/theme-drafts/[id]/route.js', { mocks });
  const as = (user) => {
    session.current = { user: { id: user.id } };
  };
  const send = (handler, path, method, body, id) =>
    handler(jsonRequest(`http://localhost${path}`, { method, body, headers: { origin: ORIGIN } }), { params: Promise.resolve({ id }) });

  as(owner);
  const created = await send(list.POST, '/api/theme-drafts', 'POST', { name: 'Database Theme' });
  assert.equal(created.status, 201);
  const { draft } = await created.json();
  assert.equal(draft.slug, 'database-theme');
  const twin = await (await send(list.POST, '/api/theme-drafts', 'POST', { name: 'Database Theme' })).json();
  assert.equal(twin.draft.slug, 'database-theme-2');

  const next = { ...draft.theme, meta: { ...draft.theme.meta, name: 'Stored name' } };
  assert.equal((await send(one.PATCH, `/api/theme-drafts/${draft.id}`, 'PATCH', { theme: next }, draft.id)).status, 200);

  as(other);
  assert.equal((await send(one.GET, `/api/theme-drafts/${draft.id}`, 'GET', undefined, draft.id)).status, 404);
  assert.equal((await send(one.PATCH, `/api/theme-drafts/${draft.id}`, 'PATCH', { slug: 'taken-over' }, draft.id)).status, 404);
  assert.equal((await send(one.DELETE, `/api/theme-drafts/${draft.id}`, 'DELETE', undefined, draft.id)).status, 404);
  const otherList = await (await send(list.GET, '/api/theme-drafts', 'GET')).json();
  assert.deepEqual(otherList.drafts, []);
  const otherSame = await send(list.POST, '/api/theme-drafts', 'POST', { name: 'Database Theme' });
  assert.equal((await otherSame.json()).draft.slug, 'database-theme');

  const row = await db.themeDraft.findUnique({ where: { id: draft.id } });
  assert.equal(row.name, 'Stored name');
  assert.equal(row.ownerId, owner.id);
  await assert.rejects(() => db.themeDraft.create({ data: { ownerId: owner.id, slug: 'database-theme', name: 'dup', data: {} } }));
  await assert.rejects(() => db.$executeRawUnsafe(`UPDATE "quicksystems"."theme_drafts" SET "status" = 'bogus' WHERE "id" = '${draft.id}'`));

  await db.user.update({ where: { id: owner.id }, data: { deletedAt: new Date() } });
  assert.equal(await db.themeDraft.count({ where: { ownerId: owner.id } }), 0);
  assert.equal(await db.themeDraft.count({ where: { ownerId: other.id } }), 1);
});
