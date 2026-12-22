import assert from 'node:assert/strict';
import { test } from 'node:test';

import { jsonRequest, load } from './helpers/load.mjs';

const widgets = await load('lib/store-widgets.js');
const plain = (value) => JSON.parse(JSON.stringify(value));
const NOW = new Date('2026-12-15T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;

test('owner input is validated, unknown keys are dropped and links are checked', () => {
  const ok = widgets.parseStorefront(
    {
      announcement: { enabled: true, text: '  Winter   sale  ', link: 'https://example.com/sale', linkLabel: 'Shop now', tone: 'sale', dismissible: false, secret: 1 },
      community: { discord: 'https://discord.com/invite/abc-123', address: 'play.example.net:25565' },
      recent: { enabled: false, count: 3, hideNames: true },
      somethingElse: { evil: true },
    },
    null,
  );
  assert.equal(ok.ok, true);
  const out = plain(ok.storefront);
  assert.deepEqual(Object.keys(out).sort(), ['announcement', 'branding', 'community', 'customCssPaused', 'goal', 'recent']);
  assert.equal(out.announcement.text, 'Winter sale');
  assert.equal(out.announcement.secret, undefined);
  assert.equal(out.community.discord, 'https://discord.com/invite/abc-123');
  assert.equal(widgets.discordInvite('https://www.discord.gg/xyz'), 'https://discord.gg/xyz');

  const bad = (input) => widgets.parseStorefront(input, null);
  assert.equal(bad({ announcement: { text: 'x'.repeat(161) } }).ok, false);
  assert.equal(bad({ announcement: { text: 'Hi', link: 'http://example.com' } }).ok, false);
  assert.equal(bad({ announcement: { text: 'Hi', link: 'javascript:alert(1)' } }).ok, false);
  assert.equal(bad({ announcement: { text: 'Hi', tone: 'danger' } }).ok, false);
  assert.equal(bad({ announcement: { enabled: true, text: '' } }).ok, false);
  assert.equal(bad({ community: { discord: 'https://evil.example/invite/abc' } }).ok, false);
  assert.equal(bad({ community: { discord: 'https://discord.com/channels/1/2' } }).ok, false);
  assert.equal(bad({ community: { discord: 'http://discord.gg/abc' } }).ok, false);
  assert.equal(bad({ community: { address: 'play.example.net"><script>' } }).ok, false);
  assert.equal(bad({ goal: { enabled: true, target: -5 } }).ok, false);
  assert.equal(bad({ goal: { enabled: true } }).ok, false);
  assert.equal(bad({ goal: { target: 100, disclosure: 'everything' } }).ok, false);
  assert.equal(bad({ recent: { count: 11 } }).ok, false);
  assert.equal(bad('nope').ok, false);
  // A favicon has to be the store's own upload.
  const own = (url) => url.startsWith('https://cdn.example/shops/shop_1/');
  assert.equal(widgets.parseStorefront({ branding: { favicon: 'https://elsewhere.example/x.png' } }, null, { ownUpload: own }).ok, false);
  assert.equal(widgets.parseStorefront({ branding: { favicon: 'https://cdn.example/shops/shop_1/modes/u_0123456789abcdef.png' } }, null, { ownUpload: own }).ok, true);
});

test('stored values are read leniently, only the parts sent change, and the stored value is compact', () => {
  const stored = { announcement: { enabled: true, text: 'Hi', tone: 'retired-tone' }, goal: 'garbage', unknown: 1 };
  const read = widgets.normaliseStorefront(stored);
  assert.equal(read.announcement.tone, 'info');
  assert.equal(read.goal.enabled, false);
  const next = widgets.parseStorefront({ community: { discord: 'https://discord.gg/abc' } }, { announcement: { enabled: true, text: 'Kept' } });
  assert.equal(next.storefront.announcement.text, 'Kept');
  assert.deepEqual(Object.keys(plain(widgets.storedStorefront(next.storefront))).sort(), ['announcement', 'community']);
  assert.equal(widgets.storedStorefront(widgets.normaliseStorefront(null)), null);
});

test('a scheduled announcement shows only inside its window, and a reversed window is refused', () => {
  const a = { enabled: true, text: 'Sale', tone: 'sale', startsAt: '2026-12-15T10:00:00.000Z', endsAt: '2026-12-15T14:00:00.000Z' };
  const sf = (announcement) => widgets.normaliseStorefront({ announcement });
  assert.ok(widgets.announcementView(sf(a), NOW));
  assert.equal(widgets.announcementView(sf(a), new Date('2026-12-15T09:59:59Z')), null);
  assert.equal(widgets.announcementView(sf(a), new Date('2026-12-15T14:00:00Z')), null);
  assert.ok(widgets.announcementView(sf({ ...a, startsAt: null, endsAt: null }), new Date('2030-01-01T00:00:00Z')));
  assert.equal(widgets.announcementView(sf({ ...a, enabled: false }), NOW), null);
  assert.equal(widgets.parseStorefront({ announcement: { ...a, endsAt: a.startsAt } }, null).ok, false);
  assert.equal(widgets.parseStorefront({ announcement: { ...a, startsAt: 'not a date' } }, null).ok, false);
  // Local times sent as instants with an offset are stored in UTC.
  const parsed = widgets.parseStorefront({ announcement: { ...a, startsAt: '2026-12-15T11:00:00+01:00' } }, null);
  assert.equal(parsed.storefront.announcement.startsAt, '2026-12-15T10:00:00.000Z');
  // A new text gets a new dismissal key, so a dismissed bar shows again.
  assert.notEqual(widgets.dismissKey('shop_1', { text: 'One' }), widgets.dismissKey('shop_1', { text: 'Two' }));
  assert.notEqual(widgets.dismissKey('shop_1', { text: 'One' }), widgets.dismissKey('shop_2', { text: 'One' }));
});

test('nicknames are masked', () => {
  assert.equal(widgets.maskNickname('Steve_'), 'St***_');
  assert.equal(widgets.maskNickname('Steve'), 'S***e');
  assert.equal(widgets.maskNickname('Bob'), 'B***');
  assert.equal(widgets.maskNickname('A'), 'A***');
  assert.equal(widgets.maskNickname(''), null);
  assert.equal(widgets.maskNickname(null), null);
});

test('the goal in percent mode never carries the amount raised or the target', () => {
  const goal = { enabled: true, title: 'Server costs', target: 1234.56, disclosure: 'percent' };
  const view = widgets.goalView(goal, 617.28, { currency: 'USD' });
  assert.deepEqual(plain(view), { title: 'Server costs', mode: 'percent', percent: 50, bar: 50 });
  const text = JSON.stringify(view);
  assert.doesNotMatch(text, /617|1234|1,234|\$/);
  const amount = widgets.goalView({ ...goal, disclosure: 'amount' }, 617.28, { currency: 'USD' });
  assert.equal(amount.raised, '$617.28');
  assert.equal(amount.target, '$1234.56');
  assert.equal(widgets.goalView(goal, 5000, { currency: 'USD' }).bar, 100);
  assert.equal(widgets.goalView({ ...goal, enabled: false }, 1, { currency: 'USD' }), null);
  assert.equal(widgets.monthStartUtc(new Date('2026-12-31T23:30:00-05:00')).toISOString(), '2027-01-01T00:00:00.000Z');
});

test('recent purchases show product, masked name and time only, from the last 30 days', () => {
  const rows = [
    { id: 'order_1', productName: 'VIP', nickname: 'Steve_', createdAt: new Date(NOW - 5 * 60 * 1000), price: 9.99, customerEmail: 'steve@example.com', discordId: '123' },
    { id: 'order_2', productName: 'Key', nickname: 'Alex', createdAt: new Date(NOW - 2 * DAY), price: 1 },
    { id: 'order_3', productName: 'Old', nickname: 'Notch', createdAt: new Date(NOW - 31 * DAY), price: 1 },
  ];
  const view = widgets.recentView({ enabled: true, count: 10, hideNames: false }, rows, { now: NOW, locale: 'en' });
  assert.equal(view.length, 2);
  assert.deepEqual(Object.keys(view[0]).sort(), ['ago', 'name', 'product']);
  assert.equal(view[0].name, 'St***_');
  assert.equal(view[0].ago, '5 minutes ago');
  const text = JSON.stringify(view);
  for (const leak of ['order_', 'steve@', '9.99', '123', 'Steve_', 'Old']) assert.ok(!text.includes(leak), leak);
  const hidden = widgets.recentView({ enabled: true, count: 1, hideNames: true }, rows, { now: NOW });
  assert.deepEqual(plain(hidden).map((item) => item.name), [null]);
  assert.equal(widgets.recentView({ enabled: false, count: 5 }, rows, { now: NOW }), null);
});

test('plan gating counts only what is added or changed; turning a part off never needs a plan', () => {
  const base = widgets.normaliseStorefront(null);
  const withGoal = widgets.normaliseStorefront({ goal: { enabled: true, target: 100 } });
  assert.deepEqual(plain(widgets.paidChanges(base, withGoal)), ['advancedAppearance']);
  assert.deepEqual(plain(widgets.paidChanges(withGoal, withGoal)), []);
  assert.deepEqual(plain(widgets.paidChanges(withGoal, widgets.normaliseStorefront({ goal: { enabled: true, target: 200 } }))), ['advancedAppearance']);
  assert.deepEqual(plain(widgets.paidChanges(withGoal, base)), []);
  const scheduled = widgets.normaliseStorefront({ announcement: { enabled: true, text: 'x', endsAt: '2027-01-01T00:00:00Z' } });
  assert.deepEqual(plain(widgets.paidChanges(base, scheduled)), ['scheduledPromotions']);
  const retexted = widgets.normaliseStorefront({ announcement: { enabled: true, text: 'y', endsAt: '2027-01-01T00:00:00Z' } });
  assert.deepEqual(plain(widgets.paidChanges(scheduled, retexted)), []);
  assert.deepEqual(plain(widgets.paidChanges(base, widgets.normaliseStorefront({ branding: { hideCredit: true } }))), ['branding']);
  assert.deepEqual(plain(widgets.paidChanges(widgets.normaliseStorefront({ branding: { hideCredit: true } }), base)), []);
  assert.equal(widgets.customCssNeedsPlan('', '.qs-store{color:red}'), true);
  assert.equal(widgets.customCssNeedsPlan('.qs-store{color:red}', '.qs-store{color:red}'), false);
  assert.equal(widgets.customCssNeedsPlan('.qs-store{color:red}', ''), false);
});

test('custom CSS and hidden branding follow the live plan; the widget sections are placed around the products', () => {
  const sf = widgets.normaliseStorefront({ branding: { hideCredit: true, favicon: 'https://cdn.example/f.png' } });
  assert.deepEqual(plain(widgets.brandingView(sf, { accountType: 'BASIC' })), { hideCredit: false, favicon: null });
  assert.deepEqual(plain(widgets.brandingView(sf, { accountType: 'PRO' })), { hideCredit: true, favicon: 'https://cdn.example/f.png' });
  const css = '.qs-store .qs-card{border-radius:2px}';
  assert.equal(widgets.liveCustomCss(css, sf, { accountType: 'NETWORK' }), css);
  assert.equal(widgets.liveCustomCss(css, sf, { accountType: 'PRO' }), '');
  assert.equal(widgets.liveCustomCss(css, { ...sf, customCssPaused: true }, { accountType: 'NETWORK' }), '');
  const placed = widgets.placeWidgetSections({ hero: ['info'], body: ['motd', 'products', 'topBuyers'] }, { goal: true, recent: true });
  assert.deepEqual(plain(placed.body), ['motd', 'goal', 'products', 'recent', 'topBuyers']);
  const kept = widgets.placeWidgetSections({ hero: [], body: ['recent', 'products', 'goal'] }, { goal: true, recent: true });
  assert.deepEqual(plain(kept.body), ['recent', 'products', 'goal']);
});

test('the store renders custom CSS after the theme and before the protection rules, and never dangerous CSS', async () => {
  const look = await load('lib/storefront-look.js');
  const own = '.qs-store .qs-card{border-radius:2px}';
  const css = look.storefrontLook(null, { customCss: own }).css;
  const at = css.indexOf('border-radius:2px');
  assert.ok(at > 0);
  assert.ok(at < css.indexOf('.qs-store>.qs-layer'));
  assert.ok(css.indexOf('.qs-announce{') < at);
  for (const bad of ['.qs-store{background:url(https://x.example/a.png)}', '@import "x.css";', '.qs-store{width:expression(alert(1))}', '.qs-store .qs-footer-credit{display:none}', '</style><script>alert(1)</script>']) {
    const out = look.storefrontLook(null, { customCss: bad }).css;
    assert.doesNotMatch(out, /url\(https|@import|expression|<\/style|qs-footer-credit\{display:none/, bad);
  }
});

// The API with a small in-memory store.
function fakeDb({ plan = 'BASIC', storefront = null, customCss = null, members = {} } = {}) {
  const shop = { id: 'shop_1', ownerId: 'owner', currency: 'USD', locale: 'en', networkIp: 'play.example.net', storefront, customCss, owner: { accountType: plan } };
  const writes = [];
  const prisma = {
    shop: {
      findUnique: async ({ where }) => (where.id === shop.id ? structuredClone(shop) : null),
      update: async ({ data }) => {
        writes.push(data);
        if (Object.hasOwn(data, 'storefront')) shop.storefront = data.storefront === 'DbNull' ? null : data.storefront;
        if (Object.hasOwn(data, 'customCss')) shop.customCss = data.customCss;
        return structuredClone(shop);
      },
      count: async () => 0,
    },
    product: { count: async () => 0 },
    category: { count: async () => 0 },
    order: { aggregate: async () => ({ _sum: { price: 42 } }) },
  };
  return { shop, writes, prisma, members };
}

async function route(db, userId = 'owner') {
  const roles = { ...db.members };
  db.prisma.shop.findFirst = async ({ where }) =>
    where.id === db.shop.id ? { ownerId: db.shop.ownerId, members: roles[userId] ? [{ role: roles[userId] }] : [] } : null;
  return load('app/api/shops/[id]/storefront/route.js', {
    mocks: {
      '@prisma/client': { Prisma: { DbNull: 'DbNull' } },
      '@/lib/prisma': { prisma: db.prisma },
      '@/lib/api': {
        requireUser: async () => ({ user: { id: userId } }),
        ok: (data, init) => Response.json({ error: false, ...data }, init),
        fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
      },
      '@/lib/ratelimit': { rateLimit: async () => ({ ok: true }), tooMany: () => new Response(null, { status: 429 }) },
      '@/lib/same-origin': { sameOrigin: () => true },
      '@/lib/r2': {
        ownShopUploadKey: (url, shopId) => (String(url).startsWith(`https://cdn.example/shops/${shopId}/`) ? 'key' : null),
        deleteShopUpload: async () => true,
      },
    },
  });
}

const params = { params: Promise.resolve({ id: 'shop_1' }) };
const patch = (mod, body) => mod.PATCH(jsonRequest('http://localhost/api/shops/shop_1/storefront', { method: 'PATCH', body }), params);

test('API: a Free store saves free widgets and is refused paid ones with an upgrade answer', async () => {
  const db = fakeDb();
  const api = await route(db);
  const saved = await patch(api, { storefront: { announcement: { enabled: true, text: 'Double XP weekend' }, community: { discord: 'https://discord.gg/abc' } } });
  assert.equal(saved.status, 200);
  assert.equal(db.shop.storefront.announcement.text, 'Double XP weekend');

  for (const [body, feature] of [
    [{ storefront: { goal: { enabled: true, target: 500 } } }, 'advancedAppearance'],
    [{ storefront: { recent: { enabled: true } } }, 'advancedAppearance'],
    [{ storefront: { announcement: { endsAt: '2027-01-01T00:00:00Z' } } }, 'scheduledPromotions'],
    [{ storefront: { branding: { hideCredit: true } } }, 'branding'],
    [{ customCss: '.qs-store .qs-card{border-radius:2px}' }, 'customCss'],
  ]) {
    const res = await patch(api, body);
    assert.equal(res.status, 403, feature);
    const data = await res.json();
    assert.equal(data.code, 'plan_feature');
    assert.equal(data.feature, feature);
  }
  assert.equal(db.writes.length, 1);

  const read = await (await api.GET(new Request('http://localhost/api/shops/shop_1/storefront'), params)).json();
  assert.equal(read.features.advancedAppearance, false);
  assert.equal(read.raised, 42);
});

test('API: after a downgrade saved paid widgets stay, can be turned off, but not changed', async () => {
  const db = fakeDb({ plan: 'BASIC', storefront: { goal: { enabled: true, target: 100, disclosure: 'percent' }, announcement: { enabled: true, text: 'Old', endsAt: '2027-01-01T00:00:00.000Z' } } });
  const api = await route(db);
  const other = await patch(api, { storefront: { announcement: { text: 'New text' }, community: { discord: 'https://discord.gg/abc' } } });
  assert.equal(other.status, 200);
  assert.equal(db.shop.storefront.goal.enabled, true);
  assert.equal(db.shop.storefront.announcement.endsAt, '2027-01-01T00:00:00.000Z');
  assert.equal((await patch(api, { storefront: { goal: { target: 200 } } })).status, 403);
  assert.equal((await patch(api, { storefront: { announcement: { endsAt: '2027-02-01T00:00:00Z' } } })).status, 403);
  assert.equal((await patch(api, { storefront: { goal: { enabled: false } } })).status, 200);
  assert.equal(db.shop.storefront.goal.enabled, false);
  assert.equal((await patch(api, { storefront: { announcement: { startsAt: null, endsAt: null } } })).status, 200);
});

test('API: custom CSS needs Network, dangerous CSS is refused, and clearing or pausing always works', async () => {
  const pro = await route(fakeDb({ plan: 'PRO' }));
  assert.equal((await patch(pro, { customCss: '.qs-store{color:#fff}' })).status, 403);

  const db = fakeDb({ plan: 'NETWORK' });
  const api = await route(db);
  for (const bad of ['.qs-store{background:url(https://x.example/a.png)}', '@import "x.css";', '.qs-store .qs-footer-credit{display:none}', 'body{color:red}', '</style><script>alert(1)</script>']) {
    const res = await patch(api, { customCss: bad });
    assert.equal(res.status, 400, bad);
  }
  assert.equal(db.writes.length, 0);
  assert.equal((await patch(api, { customCss: '.qs-store .qs-card{border-radius:2px}' })).status, 200);
  assert.equal(db.shop.customCss, '.qs-store .qs-card{border-radius:2px}');

  db.shop.owner.accountType = 'BASIC';
  const after = await (await api.GET(new Request('http://localhost/'), params)).json();
  assert.equal(after.customCssStored, true);
  assert.equal(after.customCssLive, false);
  assert.equal((await patch(api, { storefront: { customCssPaused: true } })).status, 200);
  assert.equal((await patch(api, { customCss: null })).status, 200);
  assert.equal(db.shop.customCss, null);
});

test('API: members with the storefront capability edit widgets but not branding or CSS; others are refused', async () => {
  const members = { manager: 'manager', viewer: 'viewer' };
  const db = fakeDb({ plan: 'PRO', members });
  const manager = await route(db, 'manager');
  assert.equal((await patch(manager, { storefront: { goal: { enabled: true, target: 50 } } })).status, 200);
  const read = await (await manager.GET(new Request('http://localhost/'), params)).json();
  assert.equal(read.customCss, null);
  assert.equal((await patch(manager, { storefront: { branding: { hideCredit: true } } })).status, 403);
  assert.equal((await patch(manager, { customCss: '' })).status, 200);

  const viewer = await route(db, 'viewer');
  assert.equal((await patch(viewer, { storefront: { announcement: { text: 'x' } } })).status, 403);
  assert.equal((await viewer.GET(new Request('http://localhost/'), params)).status, 403);
  const stranger = await route(db, 'stranger');
  assert.equal((await stranger.GET(new Request('http://localhost/'), params)).status, 404);
});

test('API: a favicon must be the store\'s own upload, and needs branding', async () => {
  const db = fakeDb({ plan: 'PRO' });
  const api = await route(db);
  assert.equal((await patch(api, { storefront: { branding: { favicon: 'https://evil.example/x.png' } } })).status, 400);
  const url = 'https://cdn.example/shops/shop_1/modes/owner_0123456789abcdef.png';
  assert.equal((await patch(api, { storefront: { branding: { favicon: url } } })).status, 200);
  assert.equal(db.shop.storefront.branding.favicon, url);
  const free = await route(fakeDb({ plan: 'BASIC' }));
  assert.equal((await patch(free, { storefront: { branding: { favicon: url } } })).status, 403);
});
