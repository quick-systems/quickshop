import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { bridge, closePrisma, dbSkip, dropUsers, makeShop, makeUser, testPrisma } from './helpers/db.mjs';
import { jsonRequest, jsxRuntime, load, nextServer } from './helpers/load.mjs';

const motdLib = await load('lib/motd.js');
const { MOTD_LIMITS, cleanMotdText, hasMotdContent, parseMotdMarkup, publicMotd, readMotd, safeMotdUrl, validateMotd } = motdLib;
const Motd = (await load('components/storefront/StorefrontMotd.js', { jsx: true, mocks: { 'react/jsx-runtime': jsxRuntime() } })).default;

const OWNER = 'user_owner';
const MEMBER = 'user_member';
const OUTSIDER = 'user_outsider';
const OTHER_OWNER = 'user_other';

function children(node) {
  const value = node?.props?.children;
  if (value === undefined || value === null || value === false) return [];
  return Array.from((Array.isArray(value) ? value : [value]).flat(Infinity)).filter((child) => child !== null && child !== undefined && child !== false);
}

function walk(node, visit) {
  if (!node || typeof node !== 'object') return;
  visit(node);
  for (const child of children(node)) walk(child, visit);
}

function findAll(tree, predicate) {
  const found = [];
  walk(tree, (node) => {
    if (predicate(node)) found.push(node);
  });
  return found;
}

function textOf(node) {
  if (node === null || node === undefined || node === false) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (node.type === 'br') return '\n';
  return children(node).map(textOf).join('');
}

const plain = (value) => JSON.parse(JSON.stringify(value));
const byClass = (name) => (node) => typeof node.props?.className === 'string' && node.props.className.split(' ').includes(name);
const full = (patch = {}) => ({
  enabled: true,
  title: 'Welcome',
  body: 'Hello **players**',
  notice: 'Maintenance *soon*',
  highlight: { text: 'Sale', tone: 'success' },
  links: [{ label: 'Discord', url: 'https://discord.gg/abc' }],
  ...patch,
});

test('validation accepts every field at its limit and rejects one character more', () => {
  const atLimit = validateMotd(full({
    title: 't'.repeat(MOTD_LIMITS.title),
    body: 'b'.repeat(MOTD_LIMITS.body),
    notice: 'n'.repeat(MOTD_LIMITS.notice),
    highlight: { text: 'h'.repeat(MOTD_LIMITS.highlight), tone: 'danger' },
    links: Array.from({ length: MOTD_LIMITS.links }, (_, i) => ({ label: 'l'.repeat(MOTD_LIMITS.linkLabel), url: `https://example.com/${i}` })),
  }));
  assert.equal(atLimit.ok, true);
  assert.equal(atLimit.motd.links.length, 5);

  const over = [
    { title: 't'.repeat(81) },
    { body: 'b'.repeat(1001) },
    { notice: 'n'.repeat(201) },
    { highlight: { text: 'h'.repeat(161), tone: 'info' } },
    { links: Array.from({ length: 6 }, (_, i) => ({ label: 'x', url: `https://example.com/${i}` })) },
    { links: [{ label: 'l'.repeat(41), url: 'https://example.com' }] },
    { links: [{ label: 'x', url: `https://example.com/${'a'.repeat(300)}` }] },
    { title: 'x'.repeat(100000) },
  ];
  for (const patch of over) {
    const result = validateMotd(full(patch));
    assert.equal(result.ok, false, JSON.stringify(patch).slice(0, 80));
    assert.match(result.error, /at most|too long/);
  }
});

test('validation enforces types, tones and the object shape', () => {
  assert.equal(validateMotd(null).ok, false);
  assert.equal(validateMotd([]).ok, false);
  assert.equal(validateMotd('x').ok, false);
  assert.equal(validateMotd(full({ enabled: 'yes' })).ok, false);
  assert.equal(validateMotd(full({ title: 5 })).ok, false);
  assert.equal(validateMotd(full({ body: { html: '<b>' } })).ok, false);
  assert.equal(validateMotd(full({ highlight: { text: 'x', tone: 'neon' } })).ok, false);
  assert.equal(validateMotd(full({ highlight: 'x' })).ok, false);
  assert.equal(validateMotd(full({ links: 'https://x.com' })).ok, false);
  assert.equal(validateMotd(full({ links: [{ label: 'x', url: 5 }] })).ok, false);
  assert.equal(validateMotd(full({ links: [{ url: 'https://x.com' }] })).ok, false);

  const minimal = validateMotd({}, { now: new Date('2026-12-01T00:00:00Z') });
  assert.deepEqual(plain(minimal), {
    ok: true,
    motd: { enabled: false, title: '', body: '', notice: '', highlight: { text: '', tone: 'info' }, links: [], updatedAt: '2026-12-01T00:00:00.000Z' },
  });

  const extra = validateMotd(full({ html: '<script>', links: [{ label: '', url: '' }, { label: ' Rules ', url: ' https://example.com/rules ', icon: 'x' }] }));
  assert.equal(extra.ok, true);
  assert.equal(extra.motd.html, undefined);
  assert.deepEqual(plain(extra.motd.links), [{ label: 'Rules', url: 'https://example.com/rules' }]);
});

test('links must be https without credentials; javascript:, data: and http are rejected', () => {
  for (const url of [
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'http://example.com',
    'ftp://example.com',
    '//example.com',
    'https://user:pass@example.com',
    'https://user@example.com',
    'https://@example.com',
    'https://exa mple.com',
    'https://example.com/\u0000',
    'https://example.com/"onmouseover="x',
    'https://',
    `https://example.com/${'a'.repeat(300)}`,
  ]) {
    assert.equal(safeMotdUrl(url), null, url);
    assert.equal(validateMotd(full({ links: [{ label: 'x', url }] })).ok, false, url);
  }
  assert.equal(safeMotdUrl('HTTPS://Example.com/a?b=1#c'), 'https://example.com/a?b=1#c');

  for (const body of ['[x](javascript:alert(1))', '[x](javascript:void0)', '[x](data:text/html,abc)', '[x](http://example.com)', '[x](https://u:p@example.com)', 'see [x]( vbscript:msgbox)']) {
    const result = validateMotd(full({ body }));
    assert.equal(result.ok, false, body);
    assert.match(result.error, /https/);
  }
  assert.equal(validateMotd(full({ body: 'Join [our Discord](https://discord.gg/abc)!' })).ok, true);
  assert.equal(validateMotd(full({ notice: '[x](data:image/png;base64,AAAA)' })).ok, false);
});

test('control, invisible and bidi characters are stripped and line breaks normalised', () => {
  const result = validateMotd(full({
    title: 'Big\u0007 sale\u202e now\u200b\nhere\t!',
    body: 'line one\r\nline two\r\r\n\n\n\nline three \u0000\u001b[31m',
    highlight: { text: '\ufeffhot\u2066 deal\u2069', tone: 'warning' },
    links: [{ label: 'Dis\u0008cord', url: 'https://discord.gg/abc' }],
  }));
  assert.equal(result.ok, true);
  assert.equal(result.motd.title, 'Big sale now here !');
  assert.equal(result.motd.body, 'line one\nline two\n\nline three [31m');
  assert.equal(result.motd.highlight.text, 'hot deal');
  assert.equal(result.motd.links[0].label, 'Discord');
  assert.equal(cleanMotdText('a\u200db'), 'a\u200db');
  assert.equal(cleanMotdText(' a \n b ', false), 'a   b');
});

test('the markup parser builds strong, em, line break and link nodes and keeps HTML as text', () => {
  assert.deepEqual(plain(parseMotdMarkup('<img src=x onerror=alert(1)> & <b>hi</b>')), [{ type: 'text', value: '<img src=x onerror=alert(1)> & <b>hi</b>' }]);
  assert.deepEqual(plain(parseMotdMarkup('**bold** and *it*')), [
    { type: 'strong', children: [{ type: 'text', value: 'bold' }] },
    { type: 'text', value: ' and ' },
    { type: 'em', children: [{ type: 'text', value: 'it' }] },
  ]);
  assert.deepEqual(plain(parseMotdMarkup('a\nb')), [{ type: 'text', value: 'a' }, { type: 'br' }, { type: 'text', value: 'b' }]);
  assert.deepEqual(plain(parseMotdMarkup('**a *b* c**')), [
    { type: 'strong', children: [{ type: 'text', value: 'a ' }, { type: 'em', children: [{ type: 'text', value: 'b' }] }, { type: 'text', value: ' c' }] },
  ]);
  assert.deepEqual(plain(parseMotdMarkup('*a **b** c*')), [
    { type: 'em', children: [{ type: 'text', value: 'a ' }, { type: 'strong', children: [{ type: 'text', value: 'b' }] }, { type: 'text', value: ' c' }] },
  ]);
  assert.deepEqual(plain(parseMotdMarkup('***both***')), [{ type: 'strong', children: [{ type: 'em', children: [{ type: 'text', value: 'both' }] }] }]);
  assert.deepEqual(plain(parseMotdMarkup('**[Join](https://discord.gg/x)**')), [
    { type: 'strong', children: [{ type: 'link', href: 'https://discord.gg/x', label: 'Join' }] },
  ]);
  assert.deepEqual(plain(parseMotdMarkup('[**x**](https://a.example)')), [{ type: 'link', href: 'https://a.example/', label: '**x**' }]);

  for (const literal of ['2 * 3 * 4', '****', '**unclosed', 'a*', '*', 'x ** y']) {
    assert.deepEqual(plain(parseMotdMarkup(literal)), [{ type: 'text', value: literal }], literal);
  }
  for (const link of ['[x](javascript:alert(1))', '[x](javascript:void0)', '[x](data:text/html,abc)', '[x](http://e.com)', '[x](https://u:p@e.com)', '[](https://e.com)']) {
    const nodes = parseMotdMarkup(link);
    assert.ok(!JSON.stringify(nodes).includes('"link"'), link);
    assert.equal(nodes.map((node) => node.value ?? '').join(''), link);
  }
  assert.deepEqual(plain(parseMotdMarkup('\u202eevil\u0007')), [{ type: 'text', value: 'evil' }]);
  assert.deepEqual(plain(parseMotdMarkup(42)), []);
});

test('the MOTD component renders the qs-motd classes with safe links and no raw HTML', () => {
  const tree = Motd({ motd: full({ body: 'Hi <b>x</b>\n**bold** [site](https://example.com) [bad](javascript:alert(1))', highlight: { text: 'Sale', tone: 'danger' } }) });
  assert.equal(tree.props.className, 'qs-motd');
  assert.equal(findAll(tree, byClass('qs-motd-highlight'))[0].props['data-tone'], 'danger');
  assert.equal(textOf(findAll(tree, byClass('qs-motd-title'))[0]), 'Welcome');
  const body = findAll(tree, byClass('qs-motd-body'))[0];
  assert.equal(findAll(body, (node) => node.type === 'strong').length, 1);
  assert.equal(findAll(body, (node) => node.type === 'br').length, 1);
  assert.ok(textOf(body).includes('Hi <b>x</b>'));
  assert.ok(textOf(body).includes('[bad](javascript:alert(1))'));
  const notice = findAll(tree, byClass('qs-motd-notice'))[0];
  assert.equal(findAll(notice, (node) => node.type === 'em').length, 1);

  const anchors = findAll(tree, (node) => node.type === 'a');
  assert.deepEqual(anchors.map((a) => a.props.href), ['https://example.com/', 'https://discord.gg/abc']);
  for (const anchor of anchors) {
    assert.equal(anchor.props.rel, 'noopener noreferrer nofollow ugc');
    assert.equal(anchor.props.target, '_blank');
  }
  assert.equal(findAll(tree, byClass('qs-motd-links')).length, 1);
  assert.equal(findAll(tree, byClass('qs-motd-link')).length, 1);
  assert.equal(findAll(tree, (node) => node.props && Object.hasOwn(node.props, 'dangerouslySetInnerHTML')).length, 0);
});

test('the MOTD component renders nothing when disabled or empty and drops unsafe stored links', () => {
  assert.equal(Motd({ motd: null }), null);
  assert.equal(Motd({ motd: full({ enabled: false }) }), null);
  assert.equal(Motd({ motd: { enabled: true, title: ' ', body: '', notice: '', highlight: { text: '' }, links: [] } }), null);
  const tree = Motd({ motd: { enabled: true, title: 'x', links: [{ label: 'a', url: 'javascript:alert(1)' }, { label: 'b', url: 'https://ok.example' }, { label: '', url: 'https://x.example' }], highlight: { text: 'h', tone: 'evil' } } });
  assert.deepEqual(findAll(tree, byClass('qs-motd-link')).map((a) => a.props.href), ['https://ok.example/']);
  assert.equal(findAll(tree, byClass('qs-motd-highlight'))[0].props['data-tone'], 'info');
  assert.equal(hasMotdContent(full({ enabled: false })), false);
  assert.equal(publicMotd({ ...full(), title: 'x'.repeat(500) }), null);
  assert.equal(publicMotd({ ...full(), enabled: false }), null);
  assert.equal(readMotd({ ...full(), updatedAt: 'nope' }).updatedAt, null);
});

test('theme CSS can style the MOTD classes and tones, but not hide the MOTD container', async () => {
  const css = await load('lib/theme-css.js');
  assert.equal(css.checkCustomCss('.qs-store .qs-motd-title{font-size:28px;color:var(--qs-accent)}').ok, true);
  assert.equal(css.checkCustomCss('.qs-store .qs-motd-highlight[data-tone="danger"]{background:red}').ok, true);
  assert.equal(css.checkCustomCss('.qs-store .qs-motd-links{gap:12px}.qs-store .qs-motd-link:hover{color:red}.qs-store .qs-motd-body a{color:red}').ok, true);
  assert.equal(css.checkCustomCss('.qs-store .qs-motd{background:#000;padding:4px}').ok, true);
  assert.equal(css.checkCustomCss('.qs-store .qs-motd{display:none}').ok, false);
  assert.equal(css.checkCustomCss('.qs-store .qs-motd-highlight[data-tone="evil"]{color:red}').ok, false);
  assert.ok(css.DOM_CONTRACT.classes.includes('qs-motd-notice'));
  assert.deepEqual(plain(css.DOM_CONTRACT.dataAttributes['data-tone']), ['info', 'success', 'warning', 'danger']);
});

function memoryPrisma({ shops, members = [], users, themes = {} }) {
  const writes = [];
  const counters = new Map();
  const matches = (shop, where = {}) => Object.entries(where).every(([key, value]) => {
    if (key === 'OR') return value.some((clause) => matches(shop, clause));
    if (key === 'members') return members.some((member) => member.shopId === shop.id && member.userId === value.some.userId && roleMatches(member.role ?? null, value.some));
    return shop[key] === value;
  });
  // The role part of shopCapabilityWhere: { OR: [{ role: null }, { role: { notIn } }] } or { role: { in } }.
  const roleMatches = (role, where) => {
    if (where.OR) return where.OR.some((clause) => roleMatches(role, clause));
    if (!('role' in where)) return true;
    if (where.role === null) return role === null;
    if (where.role.in) return where.role.in.includes(role);
    if (where.role.notIn) return role !== null && !where.role.notIn.includes(role);
    return true;
  };
  const view = (shop) => ({ ...shop, owner: { accountType: users[shop.ownerId]?.accountType ?? 'BASIC' } });
  return {
    writes,
    user: { findUnique: async ({ where }) => users[where.id] ?? null },
    theme: { findUnique: async ({ where }) => themes[where.id] ?? null },
    shop: {
      findFirst: async ({ where, select }) => {
        const shop = shops.find((item) => matches(item, where));
        if (shop && select?.members) {
          const mine = members.filter((member) => member.shopId === shop.id && member.userId === select.members.where.userId);
          return { ownerId: shop.ownerId, members: mine.map((member) => ({ role: member.role ?? null })) };
        }
        return shop ? view(shop) : null;
      },
      findUnique: async ({ where }) => {
        const shop = shops.find((item) => item.id === where.id);
        return shop ? view(shop) : null;
      },
      updateMany: async ({ where, data }) => {
        const hit = shops.filter((item) => matches(item, where));
        for (const shop of hit) Object.assign(shop, structuredClone(data));
        writes.push({ where, data, count: hit.length });
        return { count: hit.length };
      },
    },
    $queryRaw: async (_strings, key) => {
      const count = (counters.get(key) ?? 0) + 1;
      counters.set(key, count);
      return [{ count, resetAt: new Date(Date.now() + 600000) }];
    },
  };
}

async function motdRoute(world, { sessionUser = OWNER } = {}) {
  const session = { current: sessionUser ? { user: { id: sessionUser } } : null };
  const prisma = memoryPrisma(world);
  const route = await load('app/api/shops/[id]/motd/route.js', {
    mocks: {
      'next/server': nextServer(),
      'next-auth': { getServerSession: async () => session.current },
      '@/lib/auth': { authOptions: {} },
      '@/lib/prisma': { prisma },
    },
  });
  const origin = { origin: 'http://localhost' };
  const call = {
    get: (id) => route.GET(jsonRequest(`http://localhost/api/shops/${id}/motd`, { method: 'GET' }), { params: Promise.resolve({ id }) }),
    patch: (id, body, headers = origin) =>
      route.PATCH(jsonRequest(`http://localhost/api/shops/${id}/motd`, { method: 'PATCH', body, headers }), { params: Promise.resolve({ id }) }),
    as: (userId) => { session.current = userId ? { user: { id: userId } } : null; },
  };
  return { prisma, call };
}

const world = () => ({
  users: {
    [OWNER]: { id: OWNER, accountType: 'BASIC', deletedAt: null },
    [MEMBER]: { id: MEMBER, accountType: 'BASIC', deletedAt: null },
    [OUTSIDER]: { id: OUTSIDER, accountType: 'BASIC', deletedAt: null },
    [OTHER_OWNER]: { id: OTHER_OWNER, accountType: 'PRO', deletedAt: null },
  },
  shops: [
    { id: 'shop_a', ownerId: OWNER, theme: 'neon', motd: null },
    { id: 'shop_b', ownerId: OTHER_OWNER, theme: 'neon', motd: { ...full(), title: 'Other shop', updatedAt: '2026-11-01T00:00:00.000Z' } },
  ],
  members: [{ shopId: 'shop_a', userId: MEMBER }],
  themes: { neon: { proOnly: true, data: { schemaVersion: 2, definition: { schemaVersion: 2, meta: { name: 'Neon' }, tokens: { colors: { accent: '#ff00aa' } }, customCss: '.qs-store .qs-motd-title{color:gold}' } } } },
});

test('the owner and shop members read and save the MOTD; outsiders and other shops get a 404', async () => {
  const { prisma, call } = await motdRoute(world());

  const empty = await call.get('shop_a');
  assert.equal(empty.status, 200);
  const emptyBody = await empty.json();
  assert.equal(emptyBody.motd, null);
  assert.equal(emptyBody.limits.body, 1000);
  assert.ok(emptyBody.preview.css.includes('.qs-motd-highlight'));
  assert.ok(!emptyBody.preview.css.includes('gold'), 'a Pro theme of a Basic owner previews as the default theme, like the storefront');
  assert.equal(emptyBody.preview.root.className.split(' ')[0], 'qs-store');

  const saved = await call.patch('shop_a', full());
  assert.equal(saved.status, 200);
  const savedBody = await saved.json();
  assert.equal(savedBody.motd.title, 'Welcome');
  assert.ok(Date.parse(savedBody.motd.updatedAt) > Date.now() - 60000);
  // The write re-checks access in the same statement: the owner, or a member whose role includes the storefront.
  assert.deepEqual(plain(prisma.writes[0].where), {
    id: 'shop_a',
    OR: [{ ownerId: OWNER }, { members: { some: { userId: OWNER, OR: [{ role: null }, { role: { notIn: ['editor', 'support', 'viewer'] } }] } } }],
  });

  call.as(MEMBER);
  assert.equal((await call.get('shop_a')).status, 200);
  const partial = await call.patch('shop_a', { enabled: false, updatedAt: '1999-01-01T00:00:00.000Z' });
  assert.equal(partial.status, 200);
  const partialBody = await partial.json();
  assert.equal(partialBody.motd.enabled, false);
  assert.equal(partialBody.motd.title, 'Welcome');
  assert.notEqual(partialBody.motd.updatedAt, '1999-01-01T00:00:00.000Z');

  call.as(OUTSIDER);
  assert.equal((await call.get('shop_a')).status, 404);
  assert.equal((await call.patch('shop_a', { title: 'pwned' })).status, 404);

  call.as(OTHER_OWNER);
  const proPreview = await (await call.get('shop_b')).json();
  assert.ok(proPreview.preview.css.includes('.qs-store .qs-motd-title:where(:not(.qs-layer *)){color:gold}'));
  assert.ok(proPreview.preview.css.includes('--qs-accent:#ff00aa'));
  assert.equal(proPreview.motd.title, 'Other shop');

  call.as(OWNER);
  assert.equal((await call.get('shop_b')).status, 404);
  assert.equal((await call.patch('shop_b', { title: 'pwned' })).status, 404);
  assert.equal(world().shops[1].motd.title, 'Other shop');
  assert.ok(prisma.writes.every((write) => write.where.id === 'shop_a'));

  call.as(null);
  assert.equal((await call.get('shop_a')).status, 401);
  assert.equal((await call.patch('shop_a', { title: 'x' })).status, 401);
});

test('PATCH refuses cross-site requests before touching the session', async () => {
  const { prisma, call } = await motdRoute(world());
  for (const headers of [{}, { origin: 'https://evil.example' }, { origin: 'null' }, { 'sec-fetch-site': 'cross-site' }]) {
    const res = await call.patch('shop_a', { title: 'csrf' }, headers);
    assert.equal(res.status, 403, JSON.stringify(headers));
  }
  assert.equal((await call.patch('shop_a', { title: 'ok' }, { 'sec-fetch-site': 'same-origin' })).status, 200);
  assert.equal(prisma.writes.length, 1);
});

test('PATCH validates input, answers 400 on bad fields and 413 on oversized bodies', async () => {
  const { prisma, call } = await motdRoute(world());
  const bad = await call.patch('shop_a', { links: [{ label: 'x', url: 'javascript:alert(1)' }] });
  assert.equal(bad.status, 400);
  assert.match((await bad.json()).message, /https/);
  assert.equal((await call.patch('shop_a', { title: 'x'.repeat(81) })).status, 400);
  assert.equal((await call.patch('shop_a', '{not json')).status, 400);
  assert.equal((await call.patch('shop_a', [1, 2])).status, 400);
  assert.equal((await call.patch('shop_a', {})).status, 400);
  assert.equal((await call.patch('shop_a', { body: 'x'.repeat(40 * 1024) })).status, 413);
  const declared = await call.patch('shop_a', { title: 'x' }, { origin: 'http://localhost', 'content-length': String(MOTD_LIMITS.bytes + 1) });
  assert.equal(declared.status, 413);
  assert.equal(prisma.writes.length, 0);
});

test('PATCH is rate limited per user', async () => {
  const { prisma, call } = await motdRoute(world());
  for (let i = 0; i < 30; i++) assert.equal((await call.patch('shop_a', { title: `v${i}` })).status, 200);
  const limited = await call.patch('shop_a', { title: 'one more' });
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get('retry-after')) > 0);
  assert.equal(prisma.writes.length, 30);
  call.as(MEMBER);
  assert.equal((await call.patch('shop_a', { title: 'member' })).status, 200);
});

async function renderStore({ motd, sections, theme = null }) {
  const definition = sections ? { schemaVersion: 2, meta: { name: 'Custom' }, layout: { sections } } : null;
  const shop = {
    id: 'shop_1', name: 'Craft', logo: null, currency: 'USD', theme, networkIp: null, onboardingCompleted: true, motd,
    owner: { accountType: 'BASIC' }, categories: [], products: [],
  };
  const prisma = {
    shop: { findUnique: async () => shop },
    theme: { findUnique: async () => (definition ? { proOnly: false, data: { schemaVersion: 2, definition } } : null) },
    $queryRaw: async () => [{ nickname: 'Steve', total: 10 }],
  };
  const page = await load('app/shop/[id]/page.js', {
    jsx: true,
    mocks: {
      'react/jsx-runtime': jsxRuntime(),
      'next/link': { default: 'Link' },
      'next/navigation': { notFound: () => { throw new Error('NEXT_NOT_FOUND'); } },
      '@/lib/prisma': { prisma },
      '@/lib/mcstatus': { fetchPlayerCount: async () => null },
      '@/components/storefront/StorefrontProducts': { default: function StorefrontProducts() {} },
      '@/components/storefront/StorefrontNetwork': { default: function StorefrontNetwork() {} },
      '@/components/storefront/StorefrontMotd': { default: Motd },
    },
  });
  const tree = await page.default({ params: Promise.resolve({ id: 'shop_1' }), searchParams: Promise.resolve({}) });
  const sectionIds = findAll(tree, (node) => node.type === 'section').map((node) => node.props['data-section']);
  const motdNodes = findAll(tree, (node) => node.type === Motd);
  const css = findAll(tree, (node) => node.type === 'style')[0].props.dangerouslySetInnerHTML.__html;
  return { tree, sectionIds, motdNodes, css };
}

test('the storefront renders the MOTD in its theme slot and nothing when it is off or missing', async () => {
  const shown = await renderStore({ motd: { ...full(), updatedAt: '2026-11-30T00:00:00.000Z' } });
  assert.deepEqual(shown.sectionIds, ['motd', 'products', 'topBuyers']);
  assert.equal(shown.motdNodes.length, 1);
  const rendered = Motd(shown.motdNodes[0].props);
  assert.equal(textOf(findAll(rendered, byClass('qs-motd-title'))[0]), 'Welcome');
  assert.ok(shown.css.includes('.qs-motd{'));

  const reordered = await renderStore({ motd: full(), theme: 'custom', sections: ['info', 'products', 'topBuyers', 'motd'] });
  assert.deepEqual(reordered.sectionIds, ['products', 'topBuyers', 'motd']);

  const dropped = await renderStore({ motd: full(), theme: 'custom', sections: ['info', 'products', 'topBuyers'] });
  assert.deepEqual(dropped.sectionIds, ['products', 'topBuyers']);

  for (const motd of [null, { ...full(), enabled: false }, { enabled: true }, { ...full(), links: [{ label: 'x', url: 'javascript:alert(1)' }] }]) {
    const hidden = await renderStore({ motd });
    assert.deepEqual(hidden.sectionIds, ['products', 'topBuyers'], JSON.stringify(motd));
    assert.equal(hidden.motdNodes.length, 0);
  }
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

test('the shops.motd JSONB column exists and the route stores the MOTD for owners and members only', { skip: dbSkip }, async () => {
  const [column] = await db.$queryRaw`SELECT data_type, is_nullable FROM information_schema.columns WHERE table_schema = 'quicksystems' AND table_name = 'shops' AND column_name = 'motd'`;
  assert.deepEqual({ ...column }, { data_type: 'jsonb', is_nullable: 'YES' });

  const owner = await makeUser(db);
  const member = await makeUser(db);
  const outsider = await makeUser(db);
  createdUsers.push(owner.id, member.id, outsider.id);
  const shop = await makeShop(db, owner.id);
  const other = await makeShop(db, outsider.id);
  await db.shopMember.create({ data: { shopId: shop.id, userId: member.id } });

  const session = { current: null };
  const route = await load('app/api/shops/[id]/motd/route.js', {
    mocks: {
      'next/server': nextServer(),
      'next-auth': { getServerSession: async () => session.current },
      '@/lib/auth': { authOptions: {} },
      '@/lib/prisma': { prisma: bridge(db) },
    },
  });
  const patch = (userId, id, body) => {
    session.current = { user: { id: userId } };
    return route.PATCH(jsonRequest(`http://localhost/api/shops/${id}/motd`, { method: 'PATCH', body, headers: { origin: 'http://localhost' } }), { params: Promise.resolve({ id }) });
  };

  assert.equal((await patch(owner.id, shop.id, full())).status, 200);
  assert.equal((await patch(member.id, shop.id, { title: 'From a member' })).status, 200);
  assert.equal((await patch(outsider.id, shop.id, { title: 'pwned' })).status, 404);
  assert.equal((await patch(owner.id, other.id, { title: 'pwned' })).status, 404);

  const stored = await db.shop.findUnique({ where: { id: shop.id }, select: { motd: true } });
  assert.equal(stored.motd.title, 'From a member');
  assert.equal(stored.motd.links[0].url, 'https://discord.gg/abc');
  assert.equal(publicMotd(stored.motd).body, 'Hello **players**');
  const untouched = await db.shop.findUnique({ where: { id: other.id }, select: { motd: true } });
  assert.equal(untouched.motd, null);
});
