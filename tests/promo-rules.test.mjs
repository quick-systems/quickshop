import assert from 'node:assert/strict';
import { test } from 'node:test';

import { jsonRequest, load } from './helpers/load.mjs';

const plain = (value) => JSON.parse(JSON.stringify(value));
const same = (actual, expected, message) => assert.deepEqual(plain(actual), expected, message);

const rules = await load('lib/promo-rules.js');
const form = await load('lib/promo-code-form.js');

const NOW = new Date('2026-12-22T12:00:00Z');
const line = (key, unitMinor, quantity, extra = {}) => ({ key, productId: key, categoryId: null, unitMinor, quantity, onSale: false, ...extra });
const total = (lines) => lines.reduce((sum, entry) => sum + entry.unitMinor * entry.quantity, 0);
const code = (extra = {}) => ({ id: 'code_1', discountPercent: 10, expiresAt: null, usageLimit: null, usedCount: 0, rules: null, ...extra });

test('a plain percent code (rules null) takes the percent off every line, sale or not, rounded per unit', () => {
  const cart = [line('a', 999, 3), line('b', 1500, 1, { onSale: true })];
  const result = rules.applyPromo(code({ discountPercent: 15 }), cart, { now: NOW, currency: 'PLN' });
  assert.equal(result.ok, true);
  same(result.lines, [{ key: 'a', unitMinor: 849, quantity: 3 }, { key: 'b', unitMinor: 1275, quantity: 1 }]);
  assert.equal(result.discountMinor, (999 - 849) * 3 + (1500 - 1275));
  assert.equal(total(result.lines), 999 * 3 + 1500 - result.discountMinor);

  const full = rules.applyPromo(code({ discountPercent: 100 }), cart, { now: NOW });
  assert.equal(total(full.lines), 0);
  assert.equal(full.discountMinor, 999 * 3 + 1500);
});

test('a fixed amount is spread so the parts add up exactly, splitting a line by one minor unit when needed', () => {
  const amount = code({ discountPercent: 0, rules: { amountOff: 10, stackWithSales: true } });
  const cart = [line('a', 999, 3), line('b', 333, 7)];
  const result = rules.applyPromo(amount, cart, { now: NOW, currency: 'PLN' });
  assert.equal(result.discountMinor, 1000);
  assert.equal(total(result.lines), 999 * 3 + 333 * 7 - 1000);
  for (const key of ['a', 'b']) {
    const parts = result.lines.filter((entry) => entry.key === key);
    assert.equal(parts.reduce((n, entry) => n + entry.quantity, 0), cart.find((entry) => entry.key === key).quantity);
    if (parts.length === 2) assert.equal(Math.abs(parts[0].unitMinor - parts[1].unitMinor), 1);
  }

  // Many awkward carts: always exact, never below zero, always integer.
  for (let seed = 1; seed < 300; seed++) {
    const lines = [line('x', (seed * 37) % 997 + 1, (seed % 5) + 1), line('y', (seed * 91) % 613 + 1, (seed % 7) + 1), line('z', 1, (seed % 3) + 1)];
    const off = ((seed * 13) % 50) + 0.01 * (seed % 100);
    const out = rules.applyPromo(code({ discountPercent: 0, rules: { amountOff: off } }), lines, { now: NOW, currency: 'EUR' });
    const before = total(lines);
    const expected = Math.min(Math.round(off * 100), before);
    assert.equal(out.discountMinor, expected, `seed ${seed}`);
    assert.equal(total(out.lines), before - expected, `seed ${seed}`);
    for (const entry of out.lines) assert.ok(Number.isInteger(entry.unitMinor) && entry.unitMinor >= 0, `seed ${seed}`);
  }

  // More than the cart: capped at the cart, every unit at 0 for the free-order path.
  const capped = rules.applyPromo(amount, [line('a', 300, 2)], { now: NOW, currency: 'PLN' });
  assert.equal(capped.discountMinor, 600);
  same(capped.lines, [{ key: 'a', unitMinor: 0, quantity: 2 }]);

  // Zero-decimal currencies count whole yen.
  const yen = rules.applyPromo(code({ discountPercent: 0, rules: { amountOff: 100 } }), [line('a', 999, 3)], { now: NOW, currency: 'JPY' });
  assert.equal(yen.discountMinor, 100);
  assert.equal(total(yen.lines), 2997 - 100);
});

test('minimum cart compares the cart before the discount and names the amount', () => {
  const min = code({ rules: { minCart: 20 } });
  const short = rules.applyPromo(min, [line('a', 1999, 1)], { now: NOW, currency: 'PLN' });
  same(short, { ok: false, reason: 'min_cart', message: 'This code needs a cart of at least {amount}', vars: { amount: '20.00 zł' } });
  assert.equal(rules.applyPromo(min, [line('a', 2000, 1)], { now: NOW, currency: 'PLN' }).ok, true);
});

test('product and category limits discount only matching lines', () => {
  const cart = [line('p1', 1000, 1, { categoryId: 'ranks' }), line('p2', 1000, 1, { categoryId: 'keys' }), line('p3', 1000, 1)];
  const byCategory = rules.applyPromo(code({ rules: { categoryIds: ['ranks'] } }), cart, { now: NOW });
  same(byCategory.lines.map((entry) => entry.unitMinor), [900, 1000, 1000]);
  const both = rules.applyPromo(code({ rules: { categoryIds: ['ranks'], productIds: ['p3'] } }), cart, { now: NOW });
  same(both.lines.map((entry) => entry.unitMinor), [900, 1000, 900]);
  const none = rules.applyPromo(code({ rules: { productIds: ['other'] } }), cart, { now: NOW });
  assert.equal(none.reason, 'no_eligible_items');

  // A fixed amount only spreads over the eligible lines.
  const fixed = rules.applyPromo(code({ discountPercent: 0, rules: { amountOff: 5, productIds: ['p2'] } }), cart, { now: NOW, currency: 'PLN' });
  same(fixed.lines.map((entry) => entry.unitMinor), [1000, 500, 1000]);
});

test('items on sale get no code discount unless the code stacks', () => {
  const cart = [line('a', 1000, 1, { onSale: true }), line('b', 1000, 1)];
  same(rules.applyPromo(code({ rules: { minCart: 1 } }), cart, { now: NOW }).lines.map((entry) => entry.unitMinor), [1000, 900]);
  same(rules.applyPromo(code({ rules: { minCart: 1, stackWithSales: true } }), cart, { now: NOW }).lines.map((entry) => entry.unitMinor), [900, 900]);
  assert.equal(rules.applyPromo(code({ rules: { stackWithSales: false } }), [cart[0]], { now: NOW }).reason, 'no_eligible_items');
});

test('start, expiry, usage and per-player limits refuse with their reason', () => {
  const cart = [line('a', 1000, 1)];
  assert.equal(rules.applyPromo(code({ rules: { startsAt: '2026-12-23T00:00:00Z' } }), cart, { now: NOW }).reason, 'not_started');
  assert.equal(rules.applyPromo(code({ rules: { startsAt: '2026-12-22T12:00:00Z' } }), cart, { now: NOW }).ok, true);
  assert.equal(rules.applyPromo(code({ expiresAt: new Date('2026-12-22T12:00:00Z') }), cart, { now: NOW }).reason, 'expired');
  assert.equal(rules.applyPromo(code({ usageLimit: 5, usedCount: 5 }), cart, { now: NOW }).reason, 'used_up');
  // Checkout leaves the usage limit to the atomic reservation.
  assert.equal(rules.applyPromo(code({ usageLimit: 5, usedCount: 5 }), cart, { now: NOW, checkUsage: false }).ok, true);
  const perPlayer = code({ rules: { perBuyerLimit: 2 } });
  assert.equal(rules.applyPromo(perPlayer, cart, { now: NOW, buyerUses: 2 }).reason, 'buyer_limit');
  assert.equal(rules.applyPromo(perPlayer, cart, { now: NOW, buyerUses: 1 }).ok, true);
  assert.equal(rules.applyPromo(perPlayer, cart, { now: NOW }).ok, true, 'no count given skips the check');
});

test('buyerUses counts unrefunded orders with the code under the same nickname, any case', async () => {
  const calls = [];
  const db = { order: { count: async (args) => { calls.push(args); return 3; } } };
  assert.equal(await rules.buyerUses(db, 'code_1', ' Steve '), 3);
  same(calls, [{ where: { promoCodeId: 'code_1', nickname: { equals: 'Steve', mode: 'insensitive' }, refundedAt: null } }]);
  assert.equal(await rules.buyerUses(db, 'code_1', ''), 0);
});

test('rules parse to a clean value, and only real rules count as advanced', () => {
  const prices = { min: 0.01, max: 1000 };
  same(rules.parsePromoRules({ minCart: '20,5', productIds: ['b', 'a', 'a'], perBuyerLimit: '1', stackWithSales: true }, { prices }).value, {
    minCart: 20.5,
    productIds: ['a', 'b'],
    perBuyerLimit: 1,
    stackWithSales: true,
  });
  assert.equal(rules.parsePromoRules({ stackWithSales: true, productIds: [] }, { prices }).value, null, 'stacking alone is the plain code');
  same(rules.parsePromoRules({ stackWithSales: false }, { prices }).value, { stackWithSales: false });
  for (const bad of [{ amountOff: 0 }, { amountOff: 5000 }, { perBuyerLimit: 0 }, { perBuyerLimit: 1.5 }, { startsAt: 'soon' }, { productIds: 'p1' }, { stackWithSales: 'yes' }, []]) {
    assert.ok(rules.parsePromoRules(bad, { prices }).error, JSON.stringify(bad));
  }
  assert.equal(rules.advancedRulesUsed(null), false);
  assert.equal(rules.advancedRulesUsed({ stackWithSales: true }), false);
  assert.equal(rules.advancedRulesUsed({ minCart: 5 }), true);
  same(rules.advancedRuleChanges({ minCart: 5, perBuyerLimit: 1 }, { minCart: 5 }), [], 'removing is not a change');
  same(rules.advancedRuleChanges({ minCart: 5 }, { minCart: 6 }), ['minCart']);
  same(rules.advancedRuleChanges(null, { stackWithSales: false }), ['stackWithSales']);
});

test('the code form keeps old percent edits working and switches between percent and amount', () => {
  const prices = { min: 0.01, max: 1000 };
  const current = { discountPercent: 20, usageLimit: 5, expiresAt: null, rules: { minCart: 10 } };
  same(form.parseCodeFields({ usageLimit: 9 }, { prices, current }).value, { discountPercent: 20, usageLimit: 9, expiresAt: null, rules: { minCart: 10 } });
  same(form.parseCodeFields({ kind: 'amount', amountOff: '5' }, { prices, current }).value, { discountPercent: 0, usageLimit: 5, expiresAt: null, rules: { amountOff: 5, minCart: 10 } });
  const amount = { discountPercent: 0, usageLimit: null, expiresAt: null, rules: { amountOff: 5 } };
  same(form.parseCodeFields({ discount: 15 }, { prices, current: amount }).value, { discountPercent: 15, usageLimit: null, expiresAt: null, rules: null });
  assert.ok(form.parseCodeFields({ kind: 'amount' }, { prices }).error);
  assert.ok(form.parseCodeFields({ discount: 0 }, { prices }).error);
  assert.equal(
    form.parseCodeFields({ discount: 5, startsAt: '2026-12-24T00:00:00Z', expiresAt: '2026-12-23T00:00:00Z' }, { prices }).error,
    form.CODE_MESSAGES.dates,
  );
  assert.equal(form.parseCodeFields({}, { prices, current }).changed, false);
  assert.equal(form.promoStatus({ rules: { startsAt: '2026-12-30T00:00:00Z' } }, NOW.getTime()), 'scheduled');
});

// The codes API against an in-memory store: plan and role enforcement.
function fakeDb({ plan = 'BASIC', role = 'owner', codes = [] } = {}) {
  const state = { codes: codes.map((row) => ({ usedCount: 0, expiresAt: null, rules: null, createdAt: new Date(), shopId: 'shop_1', ...row })), writes: [] };
  const owner = { accountType: plan, grantedPlan: null, grantedPlanUntil: null };
  const prisma = {
    shop: {
      findFirst: async () => ({ ownerId: role === 'owner' ? 'user_1' : 'user_owner', members: role === 'owner' || !role ? [] : [{ role }] }),
      findUnique: async () => ({ id: 'shop_1', currency: 'PLN', ownerId: 'user_owner', owner }),
    },
    promoCode: {
      findMany: async () => state.codes,
      findFirst: async ({ where }) => state.codes.find((row) => row.code === where.code) ?? null,
      findUnique: async ({ where }) => state.codes.find((row) => row.id === where.id) ?? null,
      create: async ({ data }) => {
        state.writes.push(data);
        const row = { id: `code_${state.codes.length + 1}`, usedCount: 0, rules: null, ...data };
        state.codes.push(row);
        return row;
      },
      update: async ({ where, data }) => {
        state.writes.push(data);
        const row = state.codes.find((entry) => entry.id === where.id);
        Object.assign(row, data);
        return row;
      },
      delete: async () => ({}),
    },
    product: { count: async ({ where }) => where.id.in.filter((id) => id.startsWith('prod_')).length, findMany: async () => [] },
    category: { count: async ({ where }) => where.id.in.filter((id) => id.startsWith('cat_')).length, findMany: async () => [] },
    order: { groupBy: async () => [{ promoCodeId: 'code_1', _count: { _all: 2 }, _sum: { price: '30.00', discountAmount: '6.00' } }] },
  };
  return { prisma, state };
}

const apiMock = () => ({
  requireUser: async () => ({ user: { id: 'user_1' } }),
  ok: (data, init) => Response.json({ error: false, ...data }, init),
  fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
});

async function routes(db) {
  const mocks = { '@/lib/prisma': { prisma: db.prisma }, '@/lib/api': apiMock(), '@prisma/client': { Prisma: { DbNull: 'DB_NULL' } } };
  return {
    shopCodes: await load('app/api/shops/[id]/codes/route.js', { mocks }),
    code: await load('app/api/codes/[id]/route.js', { mocks }),
  };
}

const create = (route, body) => route.POST(jsonRequest('http://localhost/api/shops/shop_1/codes', { body }), { params: Promise.resolve({ id: 'shop_1' }) });
const patch = (route, id, body) => route.PATCH(jsonRequest(`http://localhost/api/codes/${id}`, { method: 'PATCH', body }), { params: Promise.resolve({ id }) });

test('Free stores create percent codes with limits and an end date, but not advanced rules', async () => {
  const db = fakeDb({ plan: 'BASIC' });
  const { shopCodes } = await routes(db);
  const plainCode = await create(shopCodes, { code: 'summer', kind: 'percent', discount: 10, usageLimit: 50, expiresAt: '2027-01-31T23:00:00.000Z', stackWithSales: true, productIds: [] });
  assert.equal(plainCode.status, 201);
  const created = (await plainCode.json()).code;
  assert.equal(created.value, 'SUMMER');
  assert.equal(created.rules, null);
  assert.equal(new Date(db.state.writes[0].expiresAt).toISOString(), '2027-01-31T23:00:00.000Z');

  for (const body of [{ kind: 'amount', amountOff: 5 }, { discount: 10, minCart: 20 }, { discount: 10, perBuyerLimit: 1 }, { discount: 10, stackWithSales: false }]) {
    const denied = await create(shopCodes, { code: `X${Math.random().toString(36).slice(2, 6)}`, ...body });
    assert.equal(denied.status, 403, JSON.stringify(body));
    const json = await denied.json();
    assert.equal(json.code, 'plan_feature');
    assert.equal(json.feature, 'advancedCoupons');
  }
  assert.equal(db.state.writes.length, 1);
});

test('a store that lost Pro keeps its rules, may remove them or edit plain fields, but not change them', async () => {
  const db = fakeDb({ plan: 'BASIC', codes: [{ id: 'code_1', code: 'VIP', discountPercent: 10, usageLimit: null, rules: { minCart: 20, perBuyerLimit: 1 } }] });
  const { code } = await routes(db);
  assert.equal((await patch(code, 'code_1', { usageLimit: 100 })).status, 200);
  // The dashboard sends the whole form: unchanged rules pass.
  assert.equal((await patch(code, 'code_1', { kind: 'percent', discount: 15, minCart: '20', perBuyerLimit: 1, productIds: [], categoryIds: [], stackWithSales: false })).status, 200);
  assert.equal((await patch(code, 'code_1', { minCart: 30 })).status, 403);
  const removed = await patch(code, 'code_1', { perBuyerLimit: null });
  assert.equal(removed.status, 200);
  same((await removed.json()).code.rules, { minCart: 20 });
  const cleared = await patch(code, 'code_1', { minCart: null });
  assert.equal(cleared.status, 200);
  assert.equal(db.state.writes.at(-1).rules, 'DB_NULL');
});

test('Pro stores save advanced rules; ids from another store are refused', async () => {
  const db = fakeDb({ plan: 'PRO' });
  const { shopCodes } = await routes(db);
  const res = await create(shopCodes, { code: 'RANKS', kind: 'amount', amountOff: '5.50', minCart: 20, categoryIds: ['cat_ranks'], perBuyerLimit: 1, startsAt: '2026-12-24T00:00:00Z' });
  assert.equal(res.status, 201);
  same((await res.json()).code.rules, { amountOff: 5.5, minCart: 20, startsAt: '2026-12-24T00:00:00.000Z', categoryIds: ['cat_ranks'], perBuyerLimit: 1 });
  assert.equal(db.state.writes[0].discountPercent, 0);
  const foreign = await create(shopCodes, { code: 'OTHER', discount: 10, productIds: ['elsewhere_1'] });
  assert.equal(foreign.status, 400);
});

test('codes routes follow team roles: viewers read but cannot change, editors change, outsiders get 404', async () => {
  const viewer = await routes(fakeDb({ plan: 'PRO', role: 'viewer', codes: [{ id: 'code_1', code: 'A', discountPercent: 5, usageLimit: null }] }));
  const list = await viewer.shopCodes.GET(new Request('http://localhost/api/shops/shop_1/codes'), { params: Promise.resolve({ id: 'shop_1' }) });
  assert.equal(list.status, 200);
  const body = await list.json();
  assert.equal(body.can_edit, false);
  same(body.codes[0], { id: 'code_1', value: 'A', discount: 5, usage_limit: null, used_count: 0, expires_at: null, rules: null, orders: 2, revenue: 30, discounted: 6 });
  assert.equal((await create(viewer.shopCodes, { code: 'B', discount: 5 })).status, 403);
  assert.equal((await patch(viewer.code, 'code_1', { discount: 6 })).status, 403);

  const editor = await routes(fakeDb({ plan: 'PRO', role: 'editor', codes: [{ id: 'code_1', code: 'A', discountPercent: 5, usageLimit: null }] }));
  assert.equal((await patch(editor.code, 'code_1', { discount: 6 })).status, 200);

  const outsider = await routes(fakeDb({ role: null }));
  assert.equal((await create(outsider.shopCodes, { code: 'B', discount: 5 })).status, 404);
});

// The storefront preview: rate limited, and it tells nothing about other buyers or usage.
async function previewRoute({ limited = false, code = null, uses = 0, onLimit = () => {} } = {}) {
  const orderCounts = [];
  const prisma = {
    shop: { findUnique: async () => ({ id: 'shop_1', currency: 'PLN', locale: 'en', game: 'MINECRAFT', onboardingCompleted: true }) },
    product: {
      findMany: async () => [
        { id: 'prod_rank', price: '40.00', compareAtPrice: null, hidden: false, maxPerOrder: null, categoryId: 'cat_ranks', config: null },
        { id: 'prod_hidden', price: '10.00', compareAtPrice: null, hidden: true, maxPerOrder: null, categoryId: null, config: null },
      ],
    },
    promoCode: { findFirst: async ({ where }) => (code && where.code === code.code ? code : null) },
    order: { count: async (args) => { orderCounts.push(args); return uses; } },
  };
  const route = await load('app/api/storefront/[id]/promo/route.js', {
    mocks: {
      '@/lib/prisma': { prisma },
      '@/lib/ratelimit': {
        getClientKey: () => 'ip:1',
        rateLimit: async (key, ...rest) => {
          onLimit(key, ...rest);
          return limited && key.startsWith('promo:') ? { ok: false, retryAfter: 30 } : { ok: true };
        },
        tooMany: (retryAfter) => Response.json({ error: true }, { status: 429, headers: { 'Retry-After': String(retryAfter) } }),
      },
    },
  });
  const ask = (body) => route.POST(jsonRequest('http://localhost/api/storefront/shop_1/promo', { body }), { params: Promise.resolve({ id: 'shop_1' }) });
  return { ask, orderCounts };
}

const items = [{ product_id: 'prod_rank', quantity: 1 }, { product_id: 'prod_hidden', quantity: 1 }];

test('the promo preview is rate limited under its own key, closed when the limiter fails', async () => {
  const keys = [];
  const { ask } = await previewRoute({ limited: true, onLimit: (key, limit, windowSec, options) => keys.push({ key, limit, options }) });
  const res = await ask({ code: 'ANY', items });
  assert.equal(res.status, 429);
  assert.ok(keys.some((entry) => entry.key === 'promo:shop_1:ip:1' && entry.options?.failClosed === true));
});

test('the promo preview prices published products only and never leaks usage or other buyers', async () => {
  const fields = ['error', 'valid', 'message', 'discountLabel', 'totalBefore', 'totalAfter'];
  const unknown = await (await previewRoute()).ask({ code: 'NOPE', items });
  const unknownBody = await unknown.json();
  same(unknownBody, { error: false, valid: false, message: 'That code is not valid', discountLabel: null, totalBefore: '40.00 zł', totalAfter: '40.00 zł' });

  const usedUp = { id: 'code_9', code: 'GONE', discountPercent: 10, usageLimit: 3, usedCount: 3, expiresAt: null, rules: null };
  same(await (await (await previewRoute({ code: usedUp })).ask({ code: 'gone', items })).json(), unknownBody, 'used up reads like unknown');

  const expired = { ...usedUp, code: 'OLD', usageLimit: null, expiresAt: new Date('2020-01-01') };
  same(await (await (await previewRoute({ code: expired })).ask({ code: 'OLD', items })).json(), unknownBody, 'expired reads like unknown');

  const perPlayer = { id: 'code_7', code: 'ONCE', discountPercent: 25, usageLimit: 100, usedCount: 42, expiresAt: null, rules: { perBuyerLimit: 1, stackWithSales: true } };
  // The per-player limit is checkout's: the preview never looks up the nickname it is sent, so it cannot tell
  // whether another player already used a code.
  const player = await previewRoute({ code: perPlayer, uses: 1 });
  const usedByPlayer = await (await player.ask({ code: 'ONCE', items, nickname: 'Notch' })).json();
  same(usedByPlayer, await (await (await previewRoute({ code: perPlayer, uses: 0 })).ask({ code: 'ONCE', items, nickname: 'Notch' })).json(), "another player's use changes nothing");
  assert.equal(player.orderCounts.length, 0);

  const later = { ...usedUp, code: 'SOON', usageLimit: null, usedCount: 0, rules: { startsAt: new Date(Date.now() + 86400000).toISOString() } };
  same(await (await (await previewRoute({ code: later })).ask({ code: 'SOON', items })).json(), unknownBody, 'not started yet reads like unknown');

  const fresh = await (await (await previewRoute({ code: perPlayer, uses: 0 })).ask({ code: 'ONCE', items, nickname: 'Notch' })).json();
  same(fresh, { error: false, valid: true, message: null, discountLabel: '-25%', discount: '10.00 zł', totalBefore: '40.00 zł', totalAfter: '30.00 zł' });
  for (const text of [JSON.stringify(fresh), JSON.stringify(usedByPlayer)]) {
    assert.doesNotMatch(text, /42|100|usedCount|usageLimit|code_7/, 'no usage counts or ids');
  }
  assert.ok(Object.keys(unknownBody).every((key) => fields.includes(key)));

  const minimum = { ...perPlayer, code: 'BIG', rules: { minCart: 50 } };
  same(await (await (await previewRoute({ code: minimum })).ask({ code: 'BIG', items })).json(), {
    error: false,
    valid: false,
    message: 'This code needs a cart of at least 50.00 zł',
    discountLabel: null,
    totalBefore: '40.00 zł',
    totalAfter: '40.00 zł',
  });

  const fixed = { ...perPlayer, code: 'FIVE', discountPercent: 0, rules: { amountOff: 5, categoryIds: ['cat_ranks'], stackWithSales: true } };
  const fixedBody = await (await (await previewRoute({ code: fixed })).ask({ code: 'FIVE', items })).json();
  assert.equal(fixedBody.discountLabel, '-5.00 zł');
  assert.equal(fixedBody.totalAfter, '35.00 zł');
});
