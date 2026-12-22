import assert from 'node:assert/strict';
import { test } from 'node:test';

import { jsonRequest, load } from './helpers/load.mjs';

const USER = { id: 'user_a' };
const ORIGIN = 'http://localhost';

function limiter(limited = false) {
  const calls = [];
  return {
    calls,
    mock: {
      rateLimit: async (key, limit, windowSec, options) => {
        calls.push({ key, limit, windowSec, options });
        return limited ? { ok: false, retryAfter: 30 } : { ok: true };
      },
      tooMany: (retryAfter) => Response.json({ error: true, message: 'Too many requests' }, { status: 429, headers: { 'Retry-After': String(retryAfter) } }),
    },
  };
}

const api = {
  requireUser: async () => ({ user: USER }),
  ok: (data, init) => Response.json({ error: false, ...data }, init),
  fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
};

async function productRoutes({ limited = false } = {}) {
  const writes = [];
  const prisma = {
    product: {
      count: async () => 0,
      create: async ({ data }) => {
        writes.push(['create', data]);
        return { id: 'prod_1', ...data, price: data.price, categoryId: null };
      },
      findFirst: async () => ({ id: 'prod_1', shopId: 'shop_1', name: 'VIP', icon: null, action: null, price: 5, categoryId: null, shop: { currency: 'USD' } }),
      update: async ({ data }) => {
        writes.push(['update', data]);
        return { id: 'prod_1', name: 'VIP', icon: null, action: null, price: 5, ...data };
      },
    },
    category: { findFirst: async () => null },
    // user_a owns shop_1 on the Free plan with nothing visible yet.
    shop: {
      findFirst: async () => ({ ownerId: 'user_a', members: [] }),
      findUnique: async ({ select }) => (select?.owner ? { ownerId: 'user_a', owner: { accountType: 'BASIC' } } : { id: 'shop_1', currency: 'USD', owner: { accountType: 'BASIC' } }),
    },
    $transaction: async (fn) => fn(prisma),
    $executeRaw: async () => 0,
  };
  const limits = limiter(limited);
  const mocks = {
    '@/lib/prisma': { prisma },
    '@prisma/client': { Prisma: { DbNull: 'DB_NULL' } },
    '@/lib/api': { ...api, requireShop: async () => ({ id: 'shop_1', currency: 'USD' }) },
    '@/lib/ratelimit': limits.mock,
    '@/lib/shop-access': { shopScopedWhere: () => ({}) },
    '@/lib/uploads': { releaseShopUpload: async () => {} },
  };
  const create = await load('app/api/shops/[id]/products/route.js', { mocks });
  const update = await load('app/api/products/[id]/route.js', { mocks });
  return {
    writes,
    limits,
    create: (body) => create.POST(jsonRequest(`${ORIGIN}/api/shops/shop_1/products`, { body, headers: { origin: ORIGIN } }), { params: Promise.resolve({ id: 'shop_1' }) }),
    update: (body) => update.PATCH(jsonRequest(`${ORIGIN}/api/products/prod_1`, { method: 'PATCH', body, headers: { origin: ORIGIN } }), { params: Promise.resolve({ id: 'prod_1' }) }),
  };
}

test('product create and update refuse oversized names, commands, icons and prices with a 400 instead of a database error', async () => {
  const t = await productRoutes();
  const cases = [
    [{ name: 'x'.repeat(81), price: 5 }, /80 characters/],
    [{ name: '', price: 5 }, /name/],
    [{ name: 'VIP', price: 1e30 }, /between 0.01 and 100000/],
    [{ name: 'VIP', price: 100000.01 }, /between/],
    [{ name: 'VIP', price: 0 }, /between/],
    [{ name: 'VIP', price: -3 }, /between/],
    [{ name: 'VIP', price: 'abc' }, /between/],
    [{ name: 'VIP', price: true }, /between/],
    [{ name: 'VIP', price: 5, action: 'a'.repeat(1001) }, /command/],
    [{ name: 'VIP', price: 5, action: 'give {player} diamond\top {player}' }, /special characters/],
    [{ name: 'VIP', price: 5, action: Array.from({ length: 21 }, (_, i) => `say ${i}`).join('\n') }, /at most 20 commands/],
    [{ name: 'VIP', price: 5, action: ['give {player} diamond', 7] }, /command/],
    [{ name: 'VIP', price: 5, action: ['give {player} diamond\nop {player}'] }, /special characters/],
    [{ name: 'VIP', price: 5, action: 42 }, /command/],
    [{ name: 'VIP', price: 5, icon: `https://x.test/${'a'.repeat(2048)}` }, /image link/],
  ];
  for (const [body, pattern] of cases) {
    for (const call of [t.create, t.update]) {
      const res = await call(body);
      assert.equal(res.status, 400, JSON.stringify(body).slice(0, 80));
      assert.match((await res.json()).message, pattern);
    }
  }
  assert.equal(t.writes.length, 0);

  const ok = await t.create({ name: '  Diamond  ', price: '9.999', action: ' lp user {player} parent set diamond ', icon: '' });
  assert.equal(ok.status, 201);
  assert.deepEqual(JSON.parse(JSON.stringify(t.writes[0][1])), { shopId: 'shop_1', name: 'Diamond', icon: null, action: 'lp user {player} parent set diamond', price: 10, categoryId: null, description: null, compareAtPrice: null, hidden: false, maxPerOrder: null });
  const multi = await t.create({ name: 'Kit', price: 5, action: ' /give {player} diamond 64 \r\n\n  say {player} got {product}\n' });
  assert.equal(multi.status, 201);
  assert.equal(t.writes[1][1].action, 'give {player} diamond 64\nsay {player} got {product}');
  t.writes.splice(1, 1);
  const patched = await t.update({ price: 100000 });
  assert.equal(patched.status, 200);
  assert.deepEqual(JSON.parse(JSON.stringify(t.writes[1][1])), { price: 100000 });
  assert.ok(t.limits.calls.every((call) => call.key === 'product-write:user_a'));

  const limited = await productRoutes({ limited: true });
  assert.equal((await limited.create({ name: 'VIP', price: 5 })).status, 429);
  assert.equal((await limited.update({ price: 5 })).status, 429);
});

test('the product form uses the same limits and messages as the server', async () => {
  const { readFile } = await import('node:fs/promises');
  const form = await readFile(new URL('../src/components/dash/ProductForm.js', import.meta.url), 'utf8');
  assert.match(form, /from "@\/lib\/product-input"/);
  assert.match(form, /maxLength=\{PRODUCT_LIMITS\.name\}/);
  const editor = await readFile(new URL('../src/components/dash/CommandEditor.js', import.meta.url), 'utf8');
  assert.match(form, /<CommandEditor/);
  assert.match(form, /checkProductAction\(commandRowsAction\(commands\)\)/);
  assert.match(editor, /maxLength=\{PRODUCT_LIMITS\.action\}/);
  assert.match(editor, /PRODUCT_LIMITS\.commands/);
  assert.match(form, /productPriceLimits\(currency\)/);
  assert.match(form, /max=\{priceLimits\.max\}/);
  assert.match(form, /checkProductPrice\(form\.price, currency\)/);
  const input = await load('lib/product-input.js');
  assert.equal(input.checkProductPrice('0.004').error, input.PRODUCT_MESSAGES.price);
  assert.equal(input.checkProductPrice('0.01').value, 0.01);
});

async function credentialRoute({ existing = 0, limited = false } = {}) {
  const state = { count: existing, created: 0, locks: 0, rows: [] };
  const tx = {
    $queryRaw: async (strings) => {
      assert.match(strings.join('?'), /FOR UPDATE/);
      state.locks++;
      return [{ id: USER.id }];
    },
    credential: {
      count: async ({ where }) => {
        assert.equal(where.userId, USER.id);
        return state.count;
      },
      create: async ({ data }) => {
        state.count++;
        state.created++;
        state.rows.push(data);
        return { id: `cred_${state.created}`, keyPrefix: data.keyPrefix, shopId: data.shopId, label: null, lastUsedAt: null, createdAt: new Date(), shop: null };
      },
    },
  };
  const prisma = { $transaction: async (fn) => fn(tx), credential: { findMany: async () => [] } };
  const limits = limiter(limited);
  const route = await load('app/api/credentials/route.js', {
    mocks: { '@/lib/prisma': { prisma }, '@/lib/api': api, '@/lib/ratelimit': limits.mock },
  });
  const post = (origin = ORIGIN) => route.POST(jsonRequest(`${ORIGIN}/api/credentials`, { body: {}, headers: origin ? { origin } : {} }));
  return { state, limits, post };
}

test('creating plugin credentials is capped per user, rate limited fail closed and same origin only', async () => {
  const fresh = await credentialRoute();
  const res = await fresh.post();
  assert.equal(res.status, 201);
  assert.match((await res.json()).credential.value, /^[0-9a-f]{64}$/);
  assert.deepEqual(fresh.limits.calls.map((call) => [call.key, call.limit, call.windowSec, call.options?.failClosed]), [['credential-create:user_a', 10, 3600, true]]);
  assert.equal(fresh.state.locks, 1);

  const full = await credentialRoute({ existing: 10 });
  const refused = await full.post();
  assert.equal(refused.status, 409);
  assert.match((await refused.json()).message, /at most 10 credentials/);
  assert.equal(full.state.created, 0);

  const nine = await credentialRoute({ existing: 9 });
  assert.equal((await nine.post()).status, 201);
  assert.equal((await nine.post()).status, 409);

  const limited = await credentialRoute({ limited: true });
  assert.equal((await limited.post()).status, 429);
  assert.equal(limited.state.created, 0);

  const cross = await credentialRoute();
  assert.equal((await cross.post('https://evil.example')).status, 403);
  assert.equal(cross.state.created, 0);
});
