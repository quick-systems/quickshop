import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { jsonRequest, load } from './helpers/load.mjs';
import { bridge, closePrisma, dbSkip, dropUsers, makeOrder, makeShop, makeUser, testPrisma } from './helpers/db.mjs';

const catalog = await load('lib/theme-catalog.js');
const gallery = await load('lib/gallery.js');
const status = await load('lib/submission-status.js');
const view = await load('lib/theme-admin-view.js');

const plain = (value) => JSON.parse(JSON.stringify(value));
const same = (actual, expected, message) => assert.deepEqual(plain(actual), expected, message);

const RAW = 'https://raw.githubusercontent.com/quick-systems/quickshop-themes/abc/themes';
const shot = (slug, scene, n) => ({ scene, label: scene, url: `${RAW}/${slug}/previews/0${n}.png`, width: 1440, height: 900 });
const theme = (id, extra = {}) => ({
  id,
  name: id[0].toUpperCase() + id.slice(1),
  author: 'xKotelek',
  image: null,
  previews: [],
  proOnly: false,
  retired: false,
  locked: false,
  data: { description: `${id} look`, version: '1.0.0', tags: [] },
  ...extra,
});

const THEMES = [
  theme('aurora', { data: { description: 'Teal glass cards', version: '2.1.0', tags: ['dark', 'teal', 'glass'] }, previews: [shot('aurora', 'hero', 1), shot('aurora', 'catalog', 2)] }),
  theme('neon', { proOnly: true, locked: true, data: { description: 'Arcade neon', version: '1.0.0', tags: ['dark', 'neon'] } }),
  theme('daylight', { data: { description: 'Crisp light storefront', version: '1.2.0', tags: ['light'] } }),
  theme('ink', { retired: true, data: { description: 'Monochrome paper', version: '1.0.0', tags: ['light', 'minimal'] } }),
];

test('the theme store filters by search words, plan, tag and in use', () => {
  const inUse = catalog.inUseCounts([{ theme: 'aurora' }, { theme: 'aurora' }, { theme: 'ink' }, { theme: null }, null]);
  assert.equal(inUse.get('aurora'), 2);
  assert.equal(inUse.get('ink'), 1);
  const ids = (list) => list.map((item) => item.id);
  same(ids(catalog.filterThemes(THEMES, { query: '  GLASS teal ' }, inUse)), ['aurora']);
  same(ids(catalog.filterThemes(THEMES, { query: 'xkotelek arcade' }, inUse)), ['neon']);
  same(ids(catalog.filterThemes(THEMES, { plan: 'pro' }, inUse)), ['neon']);
  same(ids(catalog.filterThemes(THEMES, { plan: 'free', tag: 'light' }, inUse)), ['daylight', 'ink']);
  same(ids(catalog.filterThemes(THEMES, { inUseOnly: true }, inUse)), ['aurora', 'ink']);
  same(ids(catalog.filterThemes(THEMES, { query: 'nothing like this' }, inUse)), []);
  assert.equal(catalog.normaliseQuery('x'.repeat(200)).length, catalog.MAX_QUERY);
  same(catalog.filterThemes(null), []);
});

test('the theme store sorts used themes first, then free, retired and locked last', () => {
  const inUse = new Map([['ink', 1]]);
  same(catalog.sortThemes(THEMES, 'featured', inUse).map((item) => item.id), ['ink', 'aurora', 'daylight', 'neon']);
  same(catalog.sortThemes(THEMES, 'name').map((item) => item.id), ['aurora', 'daylight', 'ink', 'neon']);
  same(catalog.sortThemes(THEMES, 'newest').map((item) => item.id), ['aurora', 'daylight', 'ink', 'neon']);
  assert.notEqual(catalog.sortThemes(THEMES, 'name'), THEMES);
});

test('tag cloud and badges describe the catalogue', () => {
  same(catalog.tagCloud(THEMES, 3), [
    { tag: 'dark', count: 2 },
    { tag: 'light', count: 2 },
    { tag: 'glass', count: 1 },
  ]);
  same(catalog.themeBadges(THEMES[0], 2).map((badge) => badge.label), ['Free', 'In use on 2 shops']);
  same(catalog.themeBadges(THEMES[1]).map((badge) => badge.label), ['Premium', 'Needs Pro']);
  same(catalog.themeBadges(THEMES[3], 1).map((badge) => badge.label), ['Free', 'In use', 'Retired']);
});

test('install state explains owner only, installed, retired and Pro limits', () => {
  const owned = { id: 's1', owned: true, theme: 'daylight' };
  assert.equal(catalog.installState(owned, THEMES[0]).action, 'install');
  assert.equal(catalog.installState({ ...owned, theme: 'aurora' }, THEMES[0]).action, 'installed');
  assert.equal(catalog.installState({ ...owned, owned: false }, THEMES[0]).action, 'owner-only');
  assert.equal(catalog.installState(owned, THEMES[1]).action, 'needs-pro');
  assert.equal(catalog.installState(owned, THEMES[3]).action, 'unavailable');
  assert.equal(catalog.installState({ ...owned, theme: 'ink' }, THEMES[3]).action, 'installed');
  const shops = [
    { id: 'a', name: 'Zed', owned: false, theme: null },
    { id: 'b', name: 'Alpha', owned: true, theme: 'aurora' },
    { id: 'c', name: 'Beta', owned: true, theme: null },
  ];
  same(catalog.sortShopsForInstall(shops, THEMES[0]).map((shop) => shop.id), ['c', 'b', 'a']);
});

test('gallery helpers keep scene order, fall back to the cover and step with the keyboard', () => {
  assert.equal(gallery.galleryScenes(THEMES[0]).length, 2);
  same(gallery.galleryScenes({ image: `${RAW}/x/preview.svg` }), [{ scene: 'cover', label: 'Preview', url: `${RAW}/x/preview.svg`, width: null, height: null }]);
  same(gallery.galleryScenes({}), []);
  assert.equal(gallery.coverPreview(THEMES[0]).scene, 'hero');
  assert.equal(gallery.sceneFor(THEMES[0], 'catalog').url, `${RAW}/aurora/previews/02.png`);
  assert.equal(gallery.sceneFor(THEMES[0], 'mobile'), null);
  assert.equal(gallery.nextIndex(0, 5, 'ArrowRight'), 1);
  assert.equal(gallery.nextIndex(4, 5, 'ArrowRight'), 0);
  assert.equal(gallery.nextIndex(0, 5, 'ArrowLeft'), 4);
  assert.equal(gallery.nextIndex(2, 5, 'Home'), 0);
  assert.equal(gallery.nextIndex(2, 5, 'End'), 4);
  assert.equal(gallery.nextIndex(2, 5, 'Enter'), null);
  assert.equal(gallery.nextIndex(9, 5, 'ArrowRight'), 1);
  assert.equal(gallery.nextIndex(0, 0, 'ArrowRight'), null);
  const other = { previews: [shot('b', 'mobile', 5), shot('b', 'hero', 1)] };
  same(gallery.sceneUnion(other, THEMES[0]).map((item) => item.scene), ['hero', 'catalog', 'mobile']);
  assert.equal(gallery.isPortrait({ width: 780, height: 1688 }), true);
  assert.equal(gallery.isPortrait({ width: 1440, height: 900 }), false);
});

test('the submission timeline shows progress, failures and dates', () => {
  const created = '2026-12-01T10:00:00Z';
  const updated = '2026-12-03T10:00:00Z';
  const states = (value) => status.submissionTimeline({ status: value, createdAt: created, updatedAt: updated }).map((step) => `${step.key}:${step.state}`);
  same(states('submitted'), ['submitted:current', 'in_review:upcoming', 'approved:upcoming', 'published:upcoming']);
  same(states('in_review'), ['submitted:done', 'in_review:current', 'approved:upcoming', 'published:upcoming']);
  same(states('approved'), ['submitted:done', 'in_review:done', 'approved:current', 'published:upcoming']);
  same(states('published'), ['submitted:done', 'in_review:done', 'approved:done', 'published:done']);
  same(states('rejected'), ['submitted:done', 'rejected:failed']);
  same(states('withdrawn'), ['submitted:done', 'withdrawn:stopped']);
  same(states('error'), ['submitted:done', 'error:failed']);
  const review = status.submissionTimeline({ status: 'in_review', createdAt: created, updatedAt: updated });
  assert.equal(review[0].at, created);
  assert.equal(review[1].at, updated);
  assert.equal(review[2].at, null);
  assert.equal(status.submissionTimeline({ status: 'submitted', createdAt: created, updatedAt: updated })[0].at, created);
  assert.equal(status.STATUS_LABELS.in_review, 'In review');
  assert.match(status.statusHint('rejected'), /editable again/);
  assert.equal(status.statusHint('unknown'), null);
});

const ADMIN_THEMES = [
  { id: 'aurora', name: 'Aurora', author: 'xKotelek', tags: ['teal'], status: 'published', visibility: 'public', proOnly: false, shops: 3, addedAt: '2026-11-01T00:00:00Z' },
  { id: 'neon', name: 'Neon Arcade', author: 'xKotelek', tags: ['neon'], status: 'hidden', visibility: 'unlisted', proOnly: true, shops: 9, addedAt: '2026-11-20T00:00:00Z' },
  { id: 'ink', name: 'Ink', author: 'someone', tags: [], status: 'retired', visibility: 'public', proOnly: false, shops: 0, addedAt: '2026-10-01T00:00:00Z' },
];
const SUBMISSIONS = [
  { id: 's1', name: 'Sunrise', slug: 'sunrise', status: 'in_review', author: { discordUsername: 'mira' }, createdAt: '2026-12-01T00:00:00Z' },
  { id: 's2', name: 'Moss', slug: 'moss', status: 'rejected', author: { name: 'Tom' }, githubLogin: 'tomhale', createdAt: '2026-11-20T00:00:00Z' },
  { id: 's3', name: 'Lagoon', slug: 'lagoon', status: 'submitted', author: {}, repo: 'tom/quickshop-themes', createdAt: '2026-12-03T00:00:00Z' },
];

test('admin theme lists filter, sort and paginate without mutating the source', () => {
  const ids = (list) => list.map((item) => item.id);
  same(ids(view.filterAdminThemes(ADMIN_THEMES, { premium: 'pro' })), ['neon']);
  same(ids(view.filterAdminThemes(ADMIN_THEMES, { status: 'retired' })), ['ink']);
  same(ids(view.filterAdminThemes(ADMIN_THEMES, { visibility: 'public', premium: 'free' })), ['aurora', 'ink']);
  same(ids(view.filterAdminThemes(ADMIN_THEMES, { query: 'TEAL' })), ['aurora']);
  same(ids(view.sortAdminThemes(ADMIN_THEMES, 'shops')), ['neon', 'aurora', 'ink']);
  same(ids(view.sortAdminThemes(ADMIN_THEMES, 'added')), ['neon', 'aurora', 'ink']);
  same(ids(view.sortAdminThemes(ADMIN_THEMES, 'status')), ['aurora', 'neon', 'ink']);
  same(ids(view.sortAdminThemes(ADMIN_THEMES)), ['aurora', 'ink', 'neon']);
  same(ids(ADMIN_THEMES), ['aurora', 'neon', 'ink']);

  same(ids(view.filterAdminSubmissions(SUBMISSIONS)), ['s1', 's3']);
  same(ids(view.filterAdminSubmissions(SUBMISSIONS, { status: 'all', query: 'tomhale' })), ['s2']);
  same(ids(view.filterAdminSubmissions(SUBMISSIONS, { status: 'rejected' })), ['s2']);
  same(ids(view.filterAdminSubmissions(SUBMISSIONS, { status: 'all', query: 'tom/quick' })), ['s3']);
  same(ids(view.sortAdminSubmissions(SUBMISSIONS)), ['s3', 's1', 's2']);
  same(ids(view.sortAdminSubmissions(SUBMISSIONS, 'oldest')), ['s2', 's1', 's3']);
  same(ids(view.sortAdminSubmissions(SUBMISSIONS, 'status')), ['s3', 's1', 's2']);
  same(view.countByStatus(SUBMISSIONS), { in_review: 1, rejected: 1, submitted: 1 });

  const list = Array.from({ length: 23 }, (_, index) => index);
  const { items, ...meta } = view.paginate(list, 1, 10);
  same(meta, { page: 1, pages: 3, total: 23, from: 1, to: 10 });
  same(items, list.slice(0, 10));
  same(view.paginate(list, 3, 10).items, [20, 21, 22]);
  assert.equal(view.paginate(list, 99, 10).page, 3);
  assert.equal(view.paginate(list, -1, 10).page, 1);
  same(view.paginate([], 1), { items: [], page: 1, pages: 1, total: 0, from: 0, to: 0 });
});

test('destructive admin theme actions ask for a clear confirmation', () => {
  const aurora = ADMIN_THEMES[0];
  assert.equal(view.themeActionConfirm(aurora, { action: 'withdraw' }).danger, true);
  assert.match(view.themeActionConfirm(aurora, { action: 'withdraw' }).text, /3 shops use it and keeps working/);
  assert.equal(view.themeActionConfirm(aurora, { action: 'set_premium', proOnly: true }).danger, true);
  assert.match(view.themeActionConfirm(aurora, { action: 'set_premium', proOnly: true }).text, /default look/);
  assert.equal(view.themeActionConfirm(aurora, { action: 'set_premium', proOnly: false }).danger, false);
  assert.equal(view.themeActionConfirm(aurora, { action: 'set_visibility', visibility: 'hidden' }).danger, true);
  assert.equal(view.themeActionConfirm(aurora, { action: 'hide' }).confirm, 'Hide theme');
  assert.equal(view.themeActionConfirm(ADMIN_THEMES[2], { action: 'restore' }).title, 'Restore Ink?');
  assert.equal(view.themeActionConfirm(aurora, { action: 'edit_metadata' }), null);
});

test('admin overview rows carry sanitised preview metadata for the gallery', async () => {
  const review = await load('lib/theme-review.js');
  const row = review.adminTheme({
    id: 'aurora',
    name: 'Aurora',
    image: `${RAW}/aurora/previews/01.png`,
    data: { previews: [shot('aurora', 'hero', 1), { scene: 'catalog', url: 'https://evil.example/x.png' }, shot('aurora', 'mobile', 5)] },
  });
  same(row.previews.map((item) => item.scene), ['hero', 'mobile']);
  assert.equal(row.previews[0].label, 'Header and hero');
  assert.equal(row.image, `${RAW}/aurora/previews/01.png`);
  assert.equal(review.adminTheme({ id: 'x', name: 'X', image: 'https://evil.example/a.png', data: null }).image, null);
});

test('theme pages use plain lazy images, never raw HTML, and the install goes through the legal gate', async () => {
  const files = ['components/PreviewGallery.js', 'components/ThemeCard.js', 'app/app/themes/page.js', 'app/app/themes/[id]/install/page.js', 'components/admin/ThemeAdmin.js', 'app/app/themes/submissions/page.js'];
  for (const file of files) {
    const source = await readFile(new URL(`../src/${file}`, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /dangerouslySetInnerHTML/, file);
    assert.doesNotMatch(source, /[\u2013\u2014]/, file);
  }
  const galleryCode = await readFile(new URL('../src/components/PreviewGallery.js', import.meta.url), 'utf8');
  assert.match(galleryCode, /unoptimized/);
  assert.match(galleryCode, /loading=\{eager \? "eager" : "lazy"\}/);
  const install = await readFile(new URL('../src/app/app/themes/[id]/install/page.js', import.meta.url), 'utf8');
  assert.match(install, /legalFetch\(`\/api\/shops\/\$\{encodeURIComponent\(shop\.id\)\}`/);
});

test('the shop sales chart leaves refunded orders out, like the earned totals', async () => {
  const source = await readFile(new URL('../src/app/api/shops/[id]/sales/route.js', import.meta.url), 'utf8');
  assert.match(source, /"refundedAt" IS NULL/);
  const seen = [];
  const route = await load('app/api/shops/[id]/sales/route.js', {
    mocks: {
      '@/lib/prisma': { prisma: { $queryRaw: async (strings) => { seen.push(strings.join('?')); return []; } } },
      '@/lib/api': {
        requireUser: async () => ({ user: { id: 'u1' } }),
        requireShop: async () => ({ id: 's1' }),
        ok: (data) => Response.json({ error: false, ...data }),
        fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
      },
      '@/lib/config': { analyticsDaysFor: () => 30 },
      '@/lib/shop-access': { shopOwnerPlan: async () => 'BASIC' },
      '@/lib/shop-roles': { ROLE_DENIED: 'denied', shopForCapability: async () => ({ shop: { id: 's1' }, role: 'owner' }) },
    },
  });
  const res = await route.GET(jsonRequest('http://localhost/api/shops/s1/sales?days=7', { method: 'GET' }), { params: Promise.resolve({ id: 's1' }) });
  assert.equal(res.status, 200);
  assert.match(seen[0], /"refundedAt" IS NULL/);
});

const users = [];
after(async () => {
  if (dbSkip) return;
  const prisma = await testPrisma();
  await dropUsers(prisma, users);
  await closePrisma();
});

test('the shop sales chart total matches kept orders on a real database', { skip: dbSkip }, async () => {
  const prisma = await testPrisma();
  const owner = await makeUser(prisma);
  users.push(owner.id);
  const shop = await makeShop(prisma, owner.id);
  await makeOrder(prisma, shop.id, { price: 10 });
  await makeOrder(prisma, shop.id, { price: 25 });
  await makeOrder(prisma, shop.id, { price: 40, refundedAt: new Date() });
  const route = await load('app/api/shops/[id]/sales/route.js', {
    mocks: {
      '@/lib/prisma': { prisma: bridge(prisma) },
      '@/lib/api': {
        requireUser: async () => ({ user: owner }),
        requireShop: async (id, userId) => (id === shop.id && userId === owner.id ? { id } : null),
        ok: (data) => Response.json({ error: false, ...data }),
        fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
      },
      '@/lib/config': { analyticsDaysFor: () => 30 },
      '@/lib/shop-access': { shopOwnerPlan: async () => 'BASIC' },
    },
  });
  const res = await route.GET(jsonRequest(`http://localhost/api/shops/${shop.id}/sales?days=30`, { method: 'GET' }), { params: Promise.resolve({ id: shop.id }) });
  const data = await res.json();
  assert.equal(data.totalOrders, 2);
  assert.equal(data.totalRevenue, 35);
  await prisma.order.deleteMany({ where: { shopId: shop.id } });
  await prisma.shop.delete({ where: { id: shop.id } });
});

test('order list helpers name every state, keep refunds out of revenue and filter by state and search', async () => {
  const view = await load('lib/order-view.js');
  const orders = [
    { id: 'o1', product: 'VIP rank', nickname: 'Steve', delivered: '1', price: 25, currency: 'PLN' },
    { id: 'o2', product: 'Key', nickname: 'Alex', delivered: '0', price: 9.99, currency: 'PLN' },
    { id: 'o3', product: 'MVP rank', nickname: 'Lumen', delivered: '0', refunded: true, price: 49.99, currency: 'PLN' },
    { id: 'o4', product: 'Key', nickname: 'Notch', delivered: '0', held: true, price: 5, currency: 'EUR' },
  ];
  same(orders.map(view.orderState), ['delivered', 'pending', 'refunded', 'held']);
  const summary = view.summariseOrders(orders);
  same(summary.counts, { all: 4, delivered: 1, pending: 1, failed: 0, held: 1, refunded: 1 });
  same(summary.revenue, [
    { currency: 'PLN', amount: 34.99 },
    { currency: 'EUR', amount: 5 },
  ]);
  same(view.filterOrders(orders, { state: 'pending' }).map((order) => order.id), ['o2']);
  same(view.filterOrders(orders, { query: 'KEY' }).map((order) => order.id), ['o2', 'o4']);
  same(view.filterOrders(orders, { query: 'lumen', state: 'refunded' }).map((order) => order.id), ['o3']);
  same(view.filterOrders(orders, { query: 'o4' }).map((order) => order.id), ['o4']);
});

test('the dashboard earned total is split per currency instead of adding PLN and EUR together', async () => {
  const route = await load('app/api/account/stats/route.js', {
    mocks: {
      '@/lib/prisma': {
        prisma: {
          shop: { count: async () => 2 },
          shopMember: { count: async () => 0 },
          order: {
            aggregate: async () => ({ _count: 3, _sum: { price: 60 } }),
            groupBy: async (args) => {
              assert.deepEqual(plain(args.by), ['currency']);
              assert.equal(args.where.refundedAt, null);
              return [
                { currency: 'EUR', _sum: { price: 10 } },
                { currency: 'PLN', _sum: { price: 50 } },
                { currency: 'USD', _sum: { price: 0 } },
              ];
            },
          },
          $queryRaw: async () => [],
        },
      },
      '@/lib/api': { requireUser: async () => ({ user: { id: 'u1', accountType: 'BASIC' } }), ok: (data) => Response.json({ error: false, ...data }) },
    },
  });
  const data = await (await route.GET()).json();
  same(data.stats.earned_by_currency, [
    { currency: 'PLN', amount: 50 },
    { currency: 'EUR', amount: 10 },
  ]);
  assert.equal(data.stats.earned, 60);
  const page = await readFile(new URL('../src/app/app/page.js', import.meta.url), 'utf8');
  assert.doesNotMatch(page, /`\$\$\{earned/);
});

test('the theme admin shows a theme waiting for its previews as in progress and links back to the admin panel', async () => {
  const source = await readFile(new URL('../src/components/admin/ThemeAdmin.js', import.meta.url), 'utf8');
  assert.match(source, /waiting_previews: "Waiting for previews"/);
  assert.match(source, /waiting_previews: "info"/);
  assert.match(source, /submission\.status === "merged" && submission\.operation\?\.result === "waiting"/);
  assert.match(source, /back=\{\{ href: "\/admin", label: "Admin panel" \}\}/);
  assert.doesNotMatch(source, />\s*Stats\s*</);
});
