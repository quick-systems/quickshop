import { test } from 'node:test';
import assert from 'node:assert/strict';

import { jsonRequest, jsxRuntime, load } from './helpers/load.mjs';

const plain = (value) => JSON.parse(JSON.stringify(value));
const same = (actual, expected, message) => assert.deepEqual(plain(actual), expected, message);

const wallet = await load('lib/wallet-view.js');
const settings = await load('lib/shop-settings.js');
const promo = await load('lib/promo-code-form.js');
const analytics = await load('lib/analytics-view.js');
const credentials = await load('lib/credential-view.js');
const clipboard = await load('lib/clipboard.js');

const apiMock = (user, extra = {}) => ({
  requireUser: async () => ({ user }),
  ok: (data, init) => Response.json({ error: false, ...data }, init),
  fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
  ...extra,
});

test('wallet earnings stay per currency instead of one summed dollar figure', () => {
  const stats = { earned: 300, earned_by_currency: [{ currency: 'PLN', amount: 250 }, { currency: 'EUR', amount: 50 }, { currency: 'USD', amount: 0 }, null, { currency: 'GBP', amount: 'x' }] };
  same(wallet.earnedByCurrency(stats), [{ currency: 'PLN', amount: 250 }, { currency: 'EUR', amount: 50 }]);
  same(wallet.earnedByCurrency({ earned: 300 }), []);
  same(wallet.earnedByCurrency(null), []);
});

test('a failed Stripe status check is an error state, never "not connected"', async () => {
  assert.equal(wallet.stripeState(null, { failed: true }), 'error');
  assert.equal(wallet.stripeState(null), 'loading');
  assert.equal(wallet.stripeState({ configured: false, connected: false }), 'unconfigured');
  assert.equal(wallet.stripeState({ configured: true, connected: false }), 'disconnected');
  assert.equal(wallet.stripeState({ configured: true, connected: true, ready: false, pendingReview: true }), 'review');
  assert.equal(wallet.stripeState({ configured: true, connected: true, ready: false }), 'incomplete');
  assert.equal(wallet.stripeState({ configured: true, connected: true, ready: true }), 'ready');

  const failed = await wallet.readStripeStatus(Response.json({ error: 'Could not read your Stripe account' }, { status: 500 }));
  same(failed, { failed: true, status: null });
  const broken = await wallet.readStripeStatus(new Response('<html>', { status: 200 }));
  assert.equal(broken.failed, true);
  const good = await wallet.readStripeStatus(Response.json({ configured: true, connected: false, feePercent: 5 }));
  same(good, { failed: false, status: { configured: true, connected: false, feePercent: 5 } });
  assert.equal(wallet.stripeStateView('error').tone, 'danger');
  assert.equal(wallet.stripeStateView('nope').title, wallet.stripeStateView('loading').title);
  same(wallet.stripeChecklist({ connected: true, detailsSubmitted: true, chargesEnabled: true, payoutsEnabled: false }).map((item) => item.done), [true, true, false]);
  same(wallet.stripeChecklist({ connected: false }), []);
});

test('Stripe account status reports a review only when nothing is due and the account is not rejected', async () => {
  const account = (extra) => ({ id: 'acct_1', charges_enabled: false, payouts_enabled: false, details_submitted: true, requirements: { currently_due: [], past_due: [] }, ...extra });
  let current = account();
  const lib = await load('lib/stripe-accounts.js', {
    mocks: {
      '@/lib/prisma': { prisma: {} },
      '@/lib/ratelimit': { rateLimit: async () => ({ ok: true }) },
      '@/lib/stripe': { getStripe: () => ({ accounts: { retrieve: async () => current } }), PLATFORM_FEE_PERCENT: 5 },
    },
  });
  assert.equal((await lib.getAccountStatus('acct_1')).pendingReview, true);
  current = account({ requirements: { currently_due: ['external_account'], past_due: [] } });
  const due = await lib.getAccountStatus('acct_1');
  assert.equal(due.pendingReview, false);
  assert.equal(due.requirementsCount, 1);
  current = account({ requirements: { currently_due: [], disabled_reason: 'rejected.fraud' } });
  assert.equal((await lib.getAccountStatus('acct_1')).pendingReview, false);
  current = account({ details_submitted: false });
  assert.equal((await lib.getAccountStatus('acct_1')).pendingReview, false);
  current = account({ charges_enabled: true, payouts_enabled: true });
  const ready = await lib.getAccountStatus('acct_1');
  assert.equal(ready.ready, true);
  assert.equal(ready.pendingReview, false);
});

test('shop names are trimmed, collapsed and capped, and settings changes are tracked', () => {
  same(settings.cleanShopName('  Pixel   Forge  '), { name: 'Pixel Forge' });
  assert.ok(settings.cleanShopName('   ').error);
  assert.ok(settings.cleanShopName(42).error);
  assert.ok(settings.cleanShopName('x'.repeat(settings.MAX_SHOP_NAME + 1)).error);
  same(settings.cleanShopName('x'.repeat(settings.MAX_SHOP_NAME)), { name: 'x'.repeat(settings.MAX_SHOP_NAME) });

  const saved = { name: 'Pixel Forge', logo: null, currency: 'PLN', networkIp: null, theme: 'aurora' };
  same(settings.changedSettings(saved, settings.settingsSnapshot(saved)), []);
  same(settings.changedSettings(saved, { name: 'Pixel Forge ', logo: '', currency: 'EUR', networkIp: 'play.example.net' }), ['currency', 'networkIp']);
  same(Object.keys(settings.validateSettings({ name: '', networkIp: 'x'.repeat(101) })).sort(), ['name', 'networkIp']);
  same(settings.validateSettings({ name: 'Ok', networkIp: '' }), {});
});

test('the shop API refuses names past the limit on create and on update', async () => {
  const user = { id: 'user_1', accountType: 'BASIC' };
  const writes = [];
  const prisma = {
    shop: { update: async (args) => { writes.push(args); return { id: 'shop_1', ...args.data }; } },
    $transaction: async () => { writes.push('create'); return { id: 'shop_new', name: 'x', currency: 'PLN' }; },
  };
  const patchRoute = await load('app/api/shops/[id]/route.js', {
    mocks: {
      '@/lib/prisma': { prisma },
      '@/lib/api': apiMock(user, {
        requireShop: async () => ({ id: 'shop_1', logo: null, currency: 'PLN', theme: null, ownerId: 'user_1' }),
        requireOwnedShop: async () => null,
      }),
      '@/lib/r2': { deleteShopUpload: async () => {}, deleteShopUploads: async () => {} },
      '@/lib/uploads': { releaseShopUpload: async () => {} },
      '@/lib/fx': { convertRate: async () => 1 },
      '@/lib/orders': { NOT_REFUNDED: {}, keptOrdersForShop: () => ({}) },
      '@/lib/shop-access': { shopAccessWhere: () => ({}), shopOwnerPlan: async () => 'BASIC' },
      '@/lib/stripe': { getStripe: () => null, isStripeConfigured: () => false },
      '@/lib/pending-checkouts': { pendingCheckouts: async () => 0 },
      '@/lib/theme-public': { isOffered: () => true },
    },
  });
  const params = { params: Promise.resolve({ id: 'shop_1' }) };
  const long = await patchRoute.PATCH(jsonRequest('http://localhost/api/shops/shop_1', { method: 'PATCH', body: { name: 'x'.repeat(65) } }), params);
  assert.equal(long.status, 400);
  assert.match((await long.json()).message, /64/);
  assert.equal(writes.length, 0);
  const okay = await patchRoute.PATCH(jsonRequest('http://localhost/api/shops/shop_1', { method: 'PATCH', body: { name: '  Pixel   Forge ' } }), params);
  assert.equal(okay.status, 200);
  assert.equal(writes[0].data.name, 'Pixel Forge');

  const createRoute = await load('app/api/shops/route.js', {
    mocks: {
      '@/lib/prisma': { prisma },
      '@/lib/api': apiMock(user),
      '@/lib/shop-access': { shopAccessWhere: () => ({}) },
      '@/lib/legal': { legalGate: async () => null, SELLER_DOCUMENTS: [] },
    },
  });
  const created = await createRoute.POST(jsonRequest('http://localhost/api/shops', { body: { name: 'y'.repeat(200), currency: 'PLN' } }));
  assert.equal(created.status, 400);
  assert.equal(writes.includes('create'), false);
});

test('new promo codes reject zero, negative and absurd usage limits and over long codes', async () => {
  same(promo.parseNewCode({ code: ' summer20 ', discount: 20 }), { code: 'SUMMER20', discount: 20, usageLimit: null });
  same(promo.parseNewCode({ code: 'A', discount: 5, usageLimit: 3 }), { code: 'A', discount: 5, usageLimit: 3 });
  for (const usageLimit of [0, -4, 2.5, 'abc', 10_000_001]) assert.ok(promo.parseNewCode({ code: 'A', discount: 5, usageLimit }).error, String(usageLimit));
  assert.ok(promo.parseNewCode({ code: 'x'.repeat(promo.MAX_CODE_LENGTH + 1), discount: 5 }).error);
  assert.ok(promo.parseNewCode({ code: 'TWO WORDS', discount: 5 }).error);
  assert.ok(promo.parseNewCode({ code: 'A', discount: 0 }).error);
  assert.ok(promo.parseNewCode({ code: '', discount: 10 }).error);

  const created = [];
  const route = await load('app/api/shops/[id]/codes/route.js', {
    mocks: {
      '@/lib/prisma': {
        prisma: {
          // The caller owns the shop (team roles, src/lib/shop-roles.js).
          shop: {
            findFirst: async () => ({ ownerId: 'user_1', members: [] }),
            findUnique: async () => ({ id: 'shop_1', currency: 'PLN' }),
          },
          promoCode: {
            findFirst: async () => null,
            create: async ({ data }) => { created.push(data); return { id: 'code_1', code: data.code, discountPercent: data.discountPercent, usageLimit: data.usageLimit, usedCount: 0, expiresAt: null, rules: null }; },
          },
        },
      },
      '@/lib/api': apiMock({ id: 'user_1' }),
    },
  });
  const params = { params: Promise.resolve({ id: 'shop_1' }) };
  const zero = await route.POST(jsonRequest('http://localhost/api/shops/shop_1/codes', { body: { code: 'FREE', discount: 10, usageLimit: 0 } }), params);
  assert.equal(zero.status, 400);
  const negative = await route.POST(jsonRequest('http://localhost/api/shops/shop_1/codes', { body: { code: 'FREE', discount: 10, usageLimit: -5 } }), params);
  assert.equal(negative.status, 400);
  assert.equal(created.length, 0);
  const good = await route.POST(jsonRequest('http://localhost/api/shops/shop_1/codes', { body: { code: 'free', discount: 10, usageLimit: 25 } }), params);
  assert.equal(good.status, 201);
  same((await good.json()).code, { id: 'code_1', value: 'FREE', discount: 10, usage_limit: 25, used_count: 0, expires_at: null, rules: null, orders: 0, revenue: 0, discounted: 0 });
});

test('promo code status and usage come from real counts and dates', () => {
  const now = Date.parse('2026-12-05T12:00:00Z');
  assert.equal(promo.promoStatus({ used_count: 3, usage_limit: 10, expires_at: '2026-12-06T00:00:00Z' }, now), 'active');
  assert.equal(promo.promoStatus({ used_count: 10, usage_limit: 10 }, now), 'used_up');
  assert.equal(promo.promoStatus({ used_count: 1, usage_limit: null, expires_at: '2026-12-01T00:00:00Z' }, now), 'expired');
  assert.equal(promo.usagePercent({ used_count: 37, usage_limit: 100 }), 37);
  assert.equal(promo.usagePercent({ used_count: 150, usage_limit: 100 }), 100);
  assert.equal(promo.usagePercent({ used_count: 3, usage_limit: null }), null);
});

test('the sales API compares with the previous period only when it fits the plan history', async () => {
  const day = (offset) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - offset);
    return d.toISOString().slice(0, 10);
  };
  const rows = [
    { day: day(0), total: 100, count: 2 },
    { day: day(6), total: 50, count: 1 },
    { day: day(7), total: 40, count: 1 },
    { day: day(13), total: 10, count: 1 },
    { day: day(14), total: 999, count: 9 },
  ];
  let plan = 'BASIC';
  const intervals = [];
  const route = await load('app/api/shops/[id]/sales/route.js', {
    mocks: {
      '@/lib/prisma': {
        prisma: {
          $queryRaw: async (strings, ...values) => { intervals.push(values[1]); return rows; },
          shop: { findFirst: async () => ({ ownerId: 'user_1', members: [] }), findUnique: async () => ({ id: 'shop_1' }) },
        },
      },
      '@/lib/api': apiMock({ id: 'user_1' }, { requireShop: async () => ({ id: 'shop_1' }) }),
      '@/lib/shop-access': { shopOwnerPlan: async () => plan },
    },
  });
  const params = { params: Promise.resolve({ id: 'shop_1' }) };
  const ask = async (days) => (await route.GET(jsonRequest(`http://localhost/api/shops/shop_1/sales?days=${days}`, { method: 'GET' }), params)).json();

  const week = await ask(7);
  assert.equal(week.totalRevenue, 150);
  assert.equal(week.totalOrders, 3);
  assert.equal(week.previousRevenue, 50);
  assert.equal(week.previousOrders, 2);
  assert.equal(intervals.at(-1), '14 days');

  const month = await ask(30);
  assert.equal(month.previousRevenue, null);
  assert.equal(month.previousOrders, null);
  assert.equal(intervals.at(-1), '30 days');

  plan = 'PRO';
  const proMonth = await ask(30);
  assert.equal(typeof proMonth.previousRevenue, 'number');
  assert.equal(intervals.at(-1), '60 days');
  const capped = await ask(90);
  assert.equal(capped.previousRevenue, null);
});

test('period changes are only shown from real previous figures', () => {
  assert.equal(analytics.periodChange(100, null), null);
  same(analytics.periodChange(150, 100), { direction: 'up', percent: 50, label: '+50%' });
  same(analytics.periodChange(50, 100), { direction: 'down', percent: -50, label: '-50%' });
  same(analytics.periodChange(0, 0), { direction: 'flat', percent: 0, label: 'No change' });
  same(analytics.periodChange(20, 0), { direction: 'up', percent: null, label: 'New sales' });
  same(analytics.rangeOptions([7, 30, 90], 30), [{ days: 7, locked: false }, { days: 30, locked: false }, { days: 90, locked: true }]);
  const summary = analytics.salesSummary({ series: [], totalRevenue: 90, totalOrders: 3, previousRevenue: 60, previousOrders: null });
  assert.equal(summary.average, 30);
  assert.equal(summary.revenueChange.label, '+50%');
  assert.equal(summary.ordersChange, null);
  assert.equal(analytics.salesSummary({ series: [{ total: 0, count: 0 }] }).empty, true);
});

test('a new credential shows the value the server stored, not a client side token', () => {
  const response = { error: false, credential: { id: 'cred_1', value: 'server-value-123', createdAt: '2026-12-05T00:00:00Z' }, credential_id: 'cred_1' };
  same(credentials.createdCredential(response), { id: 'cred_1', value: 'server-value-123', prefix: 'server-v', shopId: null, shopName: null, lastUsedAt: null, createdAt: '2026-12-05T00:00:00Z' });
  assert.equal(credentials.createdCredential({ credential_id: 'cred_1' }), null);
  assert.equal(credentials.createdCredential({ credential: { id: 'cred_1', value: '' } }), null);
  assert.equal(credentials.maskSecret('abcdefghijkl', 4), 'abcd••••••••');
  assert.equal(credentials.maskSecret('abc'), 'abc');
});

test('the account page no longer invents credential values on the client', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/app/app/account/page.js', import.meta.url), 'utf8');
  assert.equal(source.includes('generateRandomToken'), false);
  assert.ok(source.includes('createdCredential(data)'));
});

test('plan cards show Free, Pro and Network in the chosen currency with the configured prices and fees', async () => {
  const view = await load('lib/plan-view.js', { env: { NEXT_PUBLIC_PLAN_PRICE_PRO_EUR: '15', NEXT_PUBLIC_PLAN_FEE_PERCENT_FREE: '7' } });
  const card = (cards, key) => cards.find((item) => item.key === key);
  const label = (item, text) => item.features.find((feature) => feature.label === text);

  const eur = view.planCards('EUR');
  same(eur.map((item) => item.key), ['free', 'pro', 'network']);
  assert.equal(card(eur, 'pro').price, '€15');
  assert.equal(card(eur, 'network').price, '€29');
  assert.ok(label(card(eur, 'free'), '7% platform fee per sale'));
  assert.ok(label(card(eur, 'pro'), '1.5% platform fee per sale'));
  assert.ok(label(card(eur, 'network'), 'No platform fee'));
  assert.ok(label(card(eur, 'free'), '1 store'));
  assert.ok(label(card(eur, 'free'), '1 server per store'));
  assert.ok(label(card(eur, 'free'), 'Up to 25 visible products per store'));
  assert.ok(label(card(eur, 'free'), 'Owner only, no team members'));
  assert.ok(label(card(eur, 'pro'), 'Up to 5 stores'));
  assert.ok(label(card(eur, 'pro'), 'Up to 5 servers per store'));
  assert.ok(label(card(eur, 'pro'), 'Up to 250 visible products per store'));
  assert.ok(label(card(eur, 'pro'), 'Up to 3 team members per store'));
  assert.ok(label(card(eur, 'network'), 'Unlimited stores'));
  assert.ok(label(card(eur, 'network'), 'Up to 15 team members per store'));
  assert.equal(label(card(eur, 'pro'), 'Variants, bundles and stock').on, true);
  assert.equal(label(card(eur, 'free'), 'Variants, bundles and stock').on, false);
  assert.equal(label(card(eur, 'pro'), 'Team roles').on, false);
  assert.equal(label(card(eur, 'network'), 'Team roles').on, true);
  assert.equal(label(card(eur, 'pro'), 'Read-only API and custom CSS').on, false);
  // No card claims something the plan does not have.
  for (const item of eur) assert.equal(label(item, 'Unlimited items'), undefined);
  assert.ok(label(card(eur, 'network'), '365 days of sales charts'));
  assert.equal(label(card(eur, 'pro'), 'Priority support').on, false);
  assert.equal(label(card(eur, 'network'), 'Priority support').on, true);
  assert.equal(label(card(eur, 'free'), 'Premium themes').on, false);
  // Only benefits the product delivers are listed.
  for (const item of eur) for (const text of ['Early access to new features', '24/7 customer support']) assert.equal(label(item, text), undefined, text);

  const pln = view.planCards('PLN');
  assert.equal(card(pln, 'pro').price, '49 PLN');
  assert.equal(card(pln, 'network').price, '119 PLN');
  assert.equal(card(view.planCards('GBP'), 'pro').price, '$12');
  same(view.priceParts(49, 'PLN'), { prefix: '', value: 49, decimals: 0, suffix: ' PLN' });
  same(view.priceParts(12, 'USD'), { prefix: '$', value: 12, decimals: 0, suffix: '' });
});

test('the welcome page reads its route type from the params promise', async () => {
  const Welcome = () => null;
  const page = await load('app/app/new/[type]/page.js', { jsx: true, mocks: { 'react/jsx-runtime': jsxRuntime(), './WelcomePage': { default: Welcome } } });
  const element = await page.default({ params: Promise.resolve({ type: 'basic' }) });
  assert.equal(element.type, Welcome);
  assert.equal(element.props.type, 'basic');
});

test('copying text reports failure instead of throwing', async () => {
  assert.equal(await clipboard.copyText('x', null), false);
  assert.equal(await clipboard.copyText('x', { clipboard: { writeText: async () => { throw new Error('denied'); } } }), false);
  const seen = [];
  assert.equal(await clipboard.copyText('hello', { clipboard: { writeText: async (text) => { seen.push(text); } } }), true);
  same(seen, ['hello']);
});
