import assert from 'node:assert/strict';
import { test } from 'node:test';

import { jsonRequest, load } from './helpers/load.mjs';

// Values built inside the test VM have that realm's prototypes; compare them as plain JSON.
const same = (actual, expected, message) => assert.deepEqual(JSON.parse(JSON.stringify(actual)), expected, message);

const NOW = new Date();
const daysAgo = (n, hour = 12) => {
  const d = new Date(Date.UTC(NOW.getUTCFullYear(), NOW.getUTCMonth(), NOW.getUTCDate(), hour));
  d.setUTCDate(d.getUTCDate() - n);
  return d;
};

// A small in-memory stand-in for the Prisma calls the report and export code makes.
function fakeDb(state) {
  const calls = [];
  const pick = (row, select) => (select ? Object.fromEntries(Object.keys(select).filter((key) => key in row).map((key) => [key, row[key]])) : row);
  const matches = (order, where) => {
    if (where.shopId && order.shopId !== where.shopId) return false;
    if (where.createdAt?.gte && order.createdAt < where.createdAt.gte) return false;
    if (where.createdAt?.lt && order.createdAt >= where.createdAt.lt) return false;
    if ('delivered' in where && Boolean(order.delivered) !== where.delivered) return false;
    if (where.refundedAt === null && order.refundedAt) return false;
    if (where.refundedAt?.not === null && !order.refundedAt) return false;
    if (where.serverIp?.equals && String(order.serverIp ?? '').toLowerCase() !== where.serverIp.equals.toLowerCase()) return false;
    return true;
  };
  const db = {
    calls,
    shop: {
      async findFirst({ where }) {
        if (where.id !== state.shop.id) return null;
        const userId = where.members?.some?.userId ?? null;
        return { ownerId: state.shop.ownerId, members: state.members.filter((m) => m.userId === (userId ?? m.userId)).map((m) => ({ role: m.role })) };
      },
      async findUnique({ where, select }) {
        if (where.id !== state.shop.id) return null;
        if (select?.owner) return { ownerId: state.shop.ownerId, owner: state.owner };
        return pick(state.shop, select);
      },
    },
    order: {
      async findMany({ where, select, take }) {
        calls.push({ model: 'order', where, select, take });
        return state.orders
          .filter((o) => matches(o, where))
          .sort((a, b) => b.createdAt - a.createdAt)
          .slice(0, take)
          .map((o) => pick(o, select));
      },
    },
    product: { findMany: async ({ select }) => state.products.map((p) => pick(p, select)) },
    category: { findMany: async ({ where, select }) => state.categories.filter((c) => !(where?.internalIp?.not === null) || c.internalIp).map((c) => pick(c, select)) },
    promoCode: { findMany: async ({ select }) => state.codes.map((c) => pick(c, select)) },
  };
  // shopRole asks with members: { where: { userId } }; keep only that user's membership.
  db.shop.findFirst = async ({ where, select }) => {
    if (where.id !== state.shop.id) return null;
    const userId = select.members.where.userId;
    return { ownerId: state.shop.ownerId, members: state.members.filter((m) => m.userId === userId).map((m) => ({ role: m.role })) };
  };
  return db;
}

function baseState(plan = 'PRO') {
  return {
    owner: { accountType: plan, grantedPlan: null, grantedPlanUntil: null },
    shop: {
      id: 'shop_1', name: 'Kraina', currency: 'PLN', ownerId: 'u_owner', logo: null, theme: 'default', themePalette: null, appearance: { radius: 8 },
      locale: 'pl', game: 'MINECRAFT', networkIp: 'play.example.net', motd: null, customDomain: null, seoIndexing: null, seoTitle: null,
      seoDescription: null, preferredDomain: null, serverInfo: null, showServerDetails: null, storefront: { bar: { text: 'hi' } }, customCss: null,
    },
    members: [
      { userId: 'u_manager', role: null },
      { userId: 'u_viewer', role: 'viewer' },
      { userId: 'u_support', role: 'support' },
    ],
    categories: [
      { id: 'cat_surv', name: 'Survival', internalIp: '10.0.0.1:25565', icon: null, position: 0 },
      { id: 'cat_sky', name: 'Skyblock', internalIp: '10.0.0.2:25565', icon: null, position: 1 },
    ],
    products: [
      { id: 'p_vip', name: 'VIP', categoryId: 'cat_surv', price: 20, compareAtPrice: null, hidden: false, stock: null, maxPerOrder: null, config: { variants: [{ id: 'v30', name: '30 days', price: 20 }] }, description: 'Rank', createdAt: daysAgo(100), action: 'lp user {player} parent add vip', icon: null },
      { id: 'p_key', name: 'Key', categoryId: 'cat_sky', price: 5, compareAtPrice: 8, hidden: true, stock: 3, maxPerOrder: 5, config: null, description: '=cmd|x', createdAt: daysAgo(90), action: 'crate give {player} key', icon: null },
    ],
    codes: [{ id: 'code_a', code: 'XMAS', discountPercent: 10, usageLimit: 50, usedCount: 7, expiresAt: null, rules: null }],
    orders: [
      { id: 'o1', shopId: 'shop_1', createdAt: daysAgo(1), price: 25, currency: 'PLN', refundedAt: null, items: [{ productId: 'p_vip', name: 'VIP', qty: 1, price: 20 }, { productId: 'p_key', name: 'Key', qty: 1, price: 5 }], nickname: 'Steve', customerEmail: 'steve@example.com', serverIp: '10.0.0.1:25565', delivered: true, deliveredAt: daysAgo(1), promoCodeId: null, discountAmount: null, applicationFeeAmount: 125 },
      { id: 'o2', shopId: 'shop_1', createdAt: daysAgo(2), price: 18, currency: 'PLN', refundedAt: null, items: [{ productId: 'p_vip', name: 'VIP', qty: 1, price: 20, variantId: 'v30', variantName: '30 days' }], nickname: 'steve', customerEmail: 'steve@example.com', serverIp: '10.0.0.1:25565', delivered: false, promoCodeId: 'code_a', discountAmount: 2, applicationFeeAmount: 90 },
      { id: 'o3', shopId: 'shop_1', createdAt: daysAgo(3), price: 10, currency: 'EUR', refundedAt: null, items: [{ productId: 'p_key', name: 'Key', qty: 2, price: 5 }], nickname: '=HYPERLINK("x")', customerEmail: 'alex@example.com', serverIp: '10.0.0.2:25565', delivered: true, promoCodeId: null, discountAmount: null, applicationFeeAmount: 50 },
      { id: 'o4', shopId: 'shop_1', createdAt: daysAgo(4), price: 20, currency: 'PLN', refundedAt: daysAgo(3), items: [{ productId: 'p_vip', name: 'VIP', qty: 1, price: 20 }], nickname: 'Bob', customerEmail: 'bob@example.com', serverIp: '10.0.0.1:25565', delivered: false, promoCodeId: 'code_a', discountAmount: 2, disputeId: 'dp_1', disputeClosedAt: daysAgo(2), disputeOutcome: 'lost' },
      { id: 'o5', shopId: 'shop_1', createdAt: daysAgo(60), price: 99, currency: 'PLN', refundedAt: null, items: null, productId: 'p_vip', productName: 'VIP old', nickname: 'Old', customerEmail: 'old@example.com', serverIp: null, delivered: true },
    ],
  };
}

async function reportsLib(db = fakeDb(baseState())) {
  return load('lib/reports.js', { mocks: { '@/lib/prisma': { prisma: db } } });
}

const libPromise = reportsLib();

test('a cart order shares its charged total over its lines, and the shares add up exactly', async () => {
  const { lineShares } = await libPromise;
  const shares = lineShares({ price: 10, items: [{ productId: 'a', name: 'A', qty: 1, price: 10 }, { productId: 'b', name: 'B', qty: 2, price: 1 }] });
  assert.equal(shares.reduce((sum, line) => sum + line.share, 0), 1000);
  assert.equal(shares[0].share, 833);
  assert.equal(shares[1].share, 167);
  const thirds = lineShares({ price: 1, items: [1, 2, 3].map((n) => ({ productId: `p${n}`, name: 'x', qty: 1, price: 1 })) });
  same(thirds.map((l) => l.share), [33, 33, 34]);
  const free = lineShares({ price: 0, items: [{ name: 'Gift', qty: 3, price: 0 }] });
  assert.equal(free[0].share, 0);
});

test('order lines accept the old single-product shape and the newer variant fields', async () => {
  const { orderLines } = await libPromise;
  same(orderLines({ productId: 'p1', productName: 'Old', price: '12.50', items: null }), [{ productId: 'p1', variantId: null, name: 'Old', variant: null, qty: 1, price: 12.5 }]);
  const [a, b, c] = orderLines({ productName: 'Cart', items: [
    { productId: 'p', name: 'VIP', qty: 2, price: 5, variantId: 'v1', variantName: '30 days' },
    { productId: 'p', name: 'VIP', qty: '0', price: -3, variant: { id: 'v2', name: '90 days' } },
    { id: 'q', q: 4, price: 1, variant: 'Gold' },
  ] });
  assert.equal(a.variant, '30 days');
  assert.equal(b.variantId, 'v2');
  assert.equal(b.qty, 1);
  assert.equal(b.price, 0);
  assert.equal(c.productId, 'q');
  assert.equal(c.name, 'Cart');
  assert.equal(c.qty, 4);
  assert.equal(c.variant, 'Gold');
});

test('the summary keeps currencies apart and leaves refunds out of revenue', async () => {
  const { summarise } = await libPromise;
  const { orders } = baseState();
  const summary = summarise(orders);
  assert.equal(summary.orders, 4);
  assert.equal(summary.refunded, 1);
  same(summary.revenue, [
    { currency: 'PLN', revenue: 142, orders: 3, average: 47.33 },
    { currency: 'EUR', revenue: 10, orders: 1, average: 10 },
  ]);
});

test('breakdowns: products and modes per currency, refunds and disputes counted, buyers case-insensitive', async () => {
  const { breakdowns } = await libPromise;
  const state = baseState();
  const report = breakdowns(state.orders, state);

  const vipPln = report.products.rows.filter((row) => row.productId === 'p_vip' && row.currency === 'PLN');
  // o1 shares 25 as 20 + 5, o2 is the 30 days variant at 18, o5 is an old single order of 99.
  same(vipPln.map((row) => [row.variant, row.revenue, row.units, row.orders]).sort(), [['30 days', 18, 1, 1], [null, 119, 2, 2]].sort());
  assert.equal(vipPln.find((row) => !row.variant).name, 'VIP');
  const keys = report.products.rows.filter((row) => row.productId === 'p_key');
  same(keys.map((row) => [row.currency, row.revenue, row.units]).sort(), [['EUR', 10, 2], ['PLN', 5, 1]]);
  // No row mixes currencies: EUR money never lands in a PLN row.
  for (const row of [...report.products.rows, ...report.categories.rows, ...report.servers.rows]) assert.ok(['PLN', 'EUR'].includes(row.currency));

  const survival = report.categories.rows.find((row) => row.categoryId === 'cat_surv' && row.currency === 'PLN');
  assert.equal(survival.revenue, 137);
  assert.equal(survival.name, 'Survival');

  const servers = report.servers.rows;
  assert.ok(servers.every((row) => !JSON.stringify(row).includes('10.0.0')), 'server addresses stay out of the report');
  same(servers.find((row) => row.modes[0] === 'Survival').revenue, 43);
  assert.equal(servers.find((row) => row.unset).revenue, 99);

  assert.equal(report.refunds.count, 1);
  assert.equal(report.refunds.rate, 0.2);
  same(report.refunds.amounts, [{ currency: 'PLN', amount: 20 }]);
  assert.equal(report.disputes.count, 1);
  assert.equal(report.disputes.lost, 1);

  // The refunded order used the code too, but only the kept order counts.
  assert.equal(report.codes.rows.length, 1);
  assert.equal(report.codes.rows[0].code, 'XMAS');
  assert.equal(report.codes.rows[0].orders, 1);
  same(report.codes.rows[0].discount, [{ currency: 'PLN', amount: 2 }]);

  // Steve and steve are one buyer with two orders; Bob was refunded and does not count.
  assert.equal(report.buyers.unique, 3);
  assert.equal(report.buyers.repeat, 1);
  assert.equal(Math.round(report.buyers.repeatShare * 1000), 333);
  assert.equal(Math.round(report.buyers.ordersPerBuyer * 100), 133);

  assert.equal(report.weekdays.reduce((sum, day) => sum + day.orders, 0), 4);
  assert.ok(report.bestDays.every((day) => ['PLN', 'EUR'].includes(day.currency)));
  assert.equal(report.bestDays.find((day) => day.currency === 'PLN').revenue, 99);
});

test('repeat-buyer math with no nicknames and with only one-time buyers', async () => {
  const { buyerStats } = await libPromise;
  same(buyerStats([]), { unique: 0, repeat: 0, repeatShare: 0, ordersPerBuyer: 0, withoutNickname: 0 });
  const stats = buyerStats([{ nickname: 'A' }, { nickname: ' a ' }, { nickname: 'A', refundedAt: new Date() }, { nickname: 'B' }, { nickname: '' }, { nickname: null }]);
  assert.equal(stats.unique, 2);
  assert.equal(stats.repeat, 1);
  assert.equal(stats.repeatShare, 0.5);
  assert.equal(stats.ordersPerBuyer, 1.5);
  assert.equal(stats.withoutNickname, 2);
});

test('the window never reaches further back than the plan allows', async () => {
  const { reportWindow } = await libPromise;
  const now = new Date('2026-12-22T15:00:00Z');
  const free = reportWindow('BASIC', { days: 365 }, now);
  assert.equal(free.days, 30);
  assert.equal(free.from, '2026-11-23');
  assert.equal(free.to, '2026-12-22');
  assert.equal(free.clamped, true);
  assert.equal(free.end.toISOString(), '2026-12-23T00:00:00.000Z');

  const asked = reportWindow('BASIC', { from: '2025-01-01', to: '2026-12-10' }, now);
  assert.equal(asked.from, '2026-11-23');
  assert.equal(asked.to, '2026-12-10');
  assert.equal(asked.clamped, true);

  const pro = reportWindow('PRO', { from: '2026-10-01', to: '2026-10-31' }, now);
  same([pro.from, pro.to, pro.days, pro.clamped], ['2026-10-01', '2026-10-31', 31, false]);
  assert.equal(reportWindow('PRO', { days: 365 }, now).days, 90);
  assert.equal(reportWindow('NETWORK', { days: 365 }, now).days, 365);

  const future = reportWindow('PRO', { from: '2026-12-20', to: '2027-05-01' }, now);
  assert.equal(future.to, '2026-12-22');
  const swapped = reportWindow('PRO', { from: '2026-12-21', to: '2026-12-01' }, now);
  assert.equal(swapped.from, '2026-12-01');
  assert.equal(swapped.days, 1);
  const junk = reportWindow('PRO', { from: '2026-02-30', to: 'nope', days: 'x' }, now);
  same([junk.from, junk.to, junk.days], ['2026-11-23', '2026-12-22', 30]);
});

test('the daily series holds one currency and skips refunds', async () => {
  const { dailySeries, reportWindow } = await libPromise;
  const window = reportWindow('BASIC', { days: 7 });
  const series = dailySeries(baseState().orders, window, 'PLN');
  assert.equal(series.length, 7);
  assert.equal(series.reduce((sum, p) => sum + p.total, 0), 43);
  assert.equal(series.reduce((sum, p) => sum + p.count, 0), 2);
});

// ---------- API routes ----------

const okJson = (data, init) => Response.json({ error: false, ...data }, init);
const failJson = (message, status = 400) => Response.json({ error: true, message }, { status });

async function route(path, state, userId, limits = []) {
  const db = fakeDb(state);
  const mod = await load(path, {
    mocks: {
      '@/lib/prisma': { prisma: db },
      '@/lib/api': { requireUser: async () => ({ user: { id: userId } }), ok: okJson, fail: failJson },
      '@/lib/ratelimit': {
        rateLimit: async (key, limit, windowSec) => {
          limits.push({ key, limit, windowSec });
          return { ok: true, remaining: limit, retryAfter: 0 };
        },
        tooMany: () => Response.json({ error: true }, { status: 429 }),
      },
    },
  });
  return { mod, db };
}

const params = { params: Promise.resolve({ id: 'shop_1' }) };
const get = (url) => jsonRequest(`http://localhost${url}`, { method: 'GET' });

test('reports API: Free gets the summary inside 30 days and a plan prompt instead of breakdowns', async () => {
  const { mod, db } = await route('app/api/shops/[id]/reports/route.js', baseState('BASIC'), 'u_owner');
  const res = await mod.GET(get('/api/shops/shop_1/reports?days=365'), params);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.advanced, undefined);
  assert.equal(body.advancedLocked.code, 'plan_feature');
  assert.equal(body.advancedLocked.feature, 'advancedAnalytics');
  assert.equal(body.advancedLocked.upgrade, 'PRO');
  assert.equal(body.exportsLocked.feature, 'exports');
  assert.equal(body.filters, null);
  assert.equal(body.window.days, 30);
  assert.equal(body.window.clamped, true);
  const query = db.calls.find((call) => call.model === 'order');
  assert.ok(Date.now() - query.where.createdAt.gte.getTime() <= 31 * 86400000);
  assert.equal(query.select.nickname, undefined, 'the summary reads no buyer data');
  assert.equal(query.select.customerEmail, undefined);
  same(body.summary.revenue.map((r) => r.currency), ['PLN', 'EUR']);
});

test('reports API: Pro gets breakdowns and export filters; a viewer may read them; support and strangers may not', async () => {
  const pro = await route('app/api/shops/[id]/reports/route.js', baseState('PRO'), 'u_viewer');
  const body = await (await pro.mod.GET(get('/api/shops/shop_1/reports?days=90'), params)).json();
  assert.equal(body.advancedLocked, null);
  assert.equal(body.window.days, 90);
  assert.ok(body.advanced.products.rows.length > 0);
  assert.equal(body.owner, false);
  same(body.filters.modes.map((m) => m.name), ['Survival', 'Skyblock']);
  assert.ok(!JSON.stringify(body).includes('@example.com'), 'reports carry no buyer emails');

  const support = await route('app/api/shops/[id]/reports/route.js', baseState('PRO'), 'u_support');
  assert.equal((await support.mod.GET(get('/api/shops/shop_1/reports'), params)).status, 403);
  const stranger = await route('app/api/shops/[id]/reports/route.js', baseState('PRO'), 'u_nobody');
  assert.equal((await stranger.mod.GET(get('/api/shops/shop_1/reports'), params)).status, 404);
});

const ORDERS_EXPORT = 'app/api/shops/[id]/orders/export/route.js';

test('orders export: Free is refused with a plan denial, and so is a role without reports', async () => {
  const free = await route(ORDERS_EXPORT, baseState('BASIC'), 'u_owner');
  const res = await free.mod.GET(get('/api/shops/shop_1/orders/export'), params);
  assert.equal(res.status, 403);
  const body = await res.json();
  assert.equal(body.code, 'plan_feature');
  assert.equal(body.feature, 'exports');
  assert.equal(free.db.calls.length, 0);

  const support = await route(ORDERS_EXPORT, baseState('PRO'), 'u_support');
  const denied = await support.mod.GET(get('/api/shops/shop_1/orders/export'), params);
  assert.equal(denied.status, 403);
  assert.match((await denied.json()).message, /role/);
});

test('orders export: the owner gets buyer emails, a member gets nicknames only, formulas are defused', async () => {
  const limits = [];
  const owner = await route(ORDERS_EXPORT, baseState('PRO'), 'u_owner', limits);
  const res = await owner.mod.GET(get('/api/shops/shop_1/orders/export?days=30'), params);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-disposition'), /attachment; filename="Kraina-orders-\d{4}-\d{2}-\d{2}-\d{4}-\d{2}-\d{2}\.csv"/);
  assert.equal(res.headers.get('x-export-truncated'), '0');
  const bytes = new Uint8Array(await res.arrayBuffer());
  // The byte order mark that tells Excel the file is UTF-8 (Response.text() would hide it).
  assert.deepEqual([...bytes.slice(0, 3)], [0xef, 0xbb, 0xbf]);
  const text = new TextDecoder().decode(bytes);
  const lines = text.trim().split('\r\n');
  assert.ok(lines[0].split(',').includes('email'));
  assert.equal(lines.length, 5, 'header plus the four orders inside 30 days');
  assert.ok(text.includes('steve@example.com'));
  assert.ok(text.includes(`"'=HYPERLINK(""x"")"`));
  assert.ok(text.includes('1x VIP (30 days)'));
  assert.ok(text.includes(',XMAS,'));
  assert.ok(text.includes(',Survival,'));
  assert.ok(!text.includes('10.0.0.1'), 'server addresses stay out of the file');
  assert.ok(limits.some((l) => l.key === 'reports:export:u_owner'));

  const manager = await route(ORDERS_EXPORT, baseState('PRO'), 'u_manager');
  const memberText = await (await manager.mod.GET(get('/api/shops/shop_1/orders/export?days=30'), params)).text();
  assert.ok(!memberText.split('\r\n')[0].includes('email'));
  assert.ok(!memberText.includes('@example.com'));
  const query = manager.db.calls.find((call) => call.model === 'order');
  assert.equal(query.select.customerEmail, undefined, 'a member export never reads emails');
});

test('orders export filters by status, product and server mode, and refuses bad filters', async () => {
  const run = async (qs, user = 'u_owner') => {
    const { mod } = await route(ORDERS_EXPORT, baseState('NETWORK'), user);
    return mod.GET(get(`/api/shops/shop_1/orders/export?${qs}`), params);
  };
  const ids = async (res) => (await res.text()).trim().split('\r\n').slice(1).map((line) => line.split(',')[0]).sort();
  same(await ids(await run('status=refunded&days=30')), ['o4']);
  same(await ids(await run('status=delivered&days=90')), ['o1', 'o3', 'o5']);
  same(await ids(await run('status=pending&days=30')), ['o2']);
  same(await ids(await run('product=p_key&days=30')), ['o1', 'o3']);
  same(await ids(await run('mode=cat_sky&days=30')), ['o3']);
  assert.equal((await run('status=everything')).status, 400);
  assert.equal((await run('mode=cat_other')).status, 400);
});

test('orders export: a Pro window stops at 90 days however early from is', async () => {
  const state = baseState('PRO');
  state.orders.push({ id: 'o_old', shopId: 'shop_1', createdAt: daysAgo(200), price: 1, currency: 'PLN', items: null, productName: 'x', delivered: true });
  const { mod, db } = await route(ORDERS_EXPORT, state, 'u_owner');
  const text = await (await mod.GET(get('/api/shops/shop_1/orders/export?from=2000-01-01'), params)).text();
  assert.ok(!text.includes('o_old'));
  const query = db.calls.find((call) => call.model === 'order');
  assert.ok(Date.now() - query.where.createdAt.gte.getTime() <= 91 * 86400000);
});

test('products export lists the catalogue without console commands', async () => {
  const { mod } = await route('app/api/shops/[id]/products/export/route.js', baseState('PRO'), 'u_viewer');
  const res = await mod.GET(get('/api/shops/shop_1/products/export'), params);
  assert.equal(res.status, 200);
  const text = await res.text();
  assert.ok(text.includes('p_vip,VIP,Survival,20,,PLN,yes,,,30 days 20,Rank,'));
  assert.ok(text.includes('p_key,Key,Skyblock,5,8,PLN,no,3,5,,'));
  assert.ok(text.includes(`'=cmd|x`));
  assert.ok(!text.includes('lp user') && !text.includes('crate give'));

  const free = await route('app/api/shops/[id]/products/export/route.js', baseState('BASIC'), 'u_owner');
  assert.equal((await free.mod.GET(get('/api/shops/shop_1/products/export'), params)).status, 403);
});

test('store backup: owner only, needs exports, has commands and config, no code usage', async () => {
  const BACKUP = 'app/api/shops/[id]/backup/route.js';
  const manager = await route(BACKUP, baseState('NETWORK'), 'u_manager');
  assert.equal((await manager.mod.GET(get('/api/shops/shop_1/backup'), params)).status, 403);
  const stranger = await route(BACKUP, baseState('NETWORK'), 'u_nobody');
  assert.equal((await stranger.mod.GET(get('/api/shops/shop_1/backup'), params)).status, 404);
  const free = await route(BACKUP, baseState('BASIC'), 'u_owner');
  const denied = await free.mod.GET(get('/api/shops/shop_1/backup'), params);
  assert.equal(denied.status, 403);
  assert.equal((await denied.json()).feature, 'exports');

  const owner = await route(BACKUP, baseState('PRO'), 'u_owner');
  const res = await owner.mod.GET(get('/api/shops/shop_1/backup'), params);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /application\/json/);
  const backup = await res.json();
  assert.equal(backup.format, 'quickshop-store-backup');
  assert.equal(backup.settings.name, 'Kraina');
  same(backup.settings.storefront, { bar: { text: 'hi' } });
  assert.equal(backup.settings.ownerId, undefined);
  assert.equal(backup.products.find((p) => p.id === 'p_vip').commands, 'lp user {player} parent add vip');
  same(backup.products.find((p) => p.id === 'p_vip').config.variants[0].name, '30 days');
  assert.equal(backup.categories[0].internalIp, '10.0.0.1:25565');
  same(backup.discountCodes, [{ code: 'XMAS', discountPercent: 10, usageLimit: 50, expiresAt: null, rules: null }]);
  assert.ok(!JSON.stringify(backup).includes('@example.com'));
});
