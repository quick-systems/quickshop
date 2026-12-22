import assert from 'node:assert/strict';
import { test } from 'node:test';

import { jsonRequest, load } from './helpers/load.mjs';

const TOKEN = 'abcd-0123456789abcdef0123';
const CS_TOKEN = 'cs0123456789abcdefABCDEF';
const R2 = 'https://cdn.quickshop.test';
const R2_ENV = { R2_ACCOUNT_ID: 'acc', R2_ACCESS_KEY_ID: 'id', R2_SECRET_ACCESS_KEY: 'secret', R2_BUCKET: 'bucket', R2_PUBLIC_URL: R2 };
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 1, 2, 3]);
const TEBEX_IMAGE = 'https://dunb17ur4ymx4.cloudfront.net/packages/images/e875d1010b2edb7f8c376728ab9dedfffe5bd012.jpg';

const tebexStore = { data: { id: 1, name: 'Blockhaven', currency: 'EUR', webstore_url: 'https://blockhaven.tebex.io' } };
const tebexCategories = {
  data: [
    {
      id: 10, name: 'Ranks', parent: null, order: 1, dynamic: false,
      packages: [
        {
          id: 100, name: 'VIP', description: '<p>Chat colours &amp; a <b>kit</b>.</p><ul><li>/fly</li><li>/hat</li></ul>', image: null,
          media: [{ type: 'image', name: 'vip.jpg', url: TEBEX_IMAGE, featured: false, primary: true }],
          type: 'single', category: { id: 10, name: 'Ranks' }, base_price: 9.99, total_price: 9.99, currency: 'EUR',
          disable_quantity: true, options: [], variables: [], user_limit: 0,
        },
        { id: 101, name: 'Monthly VIP', description: '', image: null, media: [], type: 'subscription', category: { id: 10 }, base_price: 4.99, currency: 'EUR' },
        { id: 102, name: 'Free kit', description: '', image: null, media: [], type: 'single', category: { id: 10 }, base_price: 0, currency: 'EUR' },
      ],
    },
    {
      id: 11, name: 'Keys', parent: { id: 10, name: 'Ranks' }, order: 2, dynamic: false,
      packages: [
        {
          id: 103, name: 'Crate key', description: 'x'.repeat(700), image: 'https://evil.example/key.png', media: [],
          type: 'single', category: { id: 11 }, base_price: '2.50', currency: 'EUR', options: [{ id: 1 }], user_limit: 3,
        },
      ],
    },
    { id: 12, name: 'Bundles', parent: null, dynamic: true, packages: null },
  ],
};

const csInfo = { success: true, data: { store: { name: 'Crafty', domain: 'crafty.craftingstore.net', currency: 'PLN' } } };
const csCategories = { success: true, data: [{ id: 5, name: 'Ranks', order: 1, description: '', parentId: null, enabled: true }, { id: 6, name: 'Old', order: 2, parentId: null, enabled: false }] };
const csPackages = {
  success: true,
  data: [
    { id: 50, categoryId: 5, order: 1, name: 'Knight', price: '19.99', description: '<p>Knight rank</p>', image: 'https://cdn.craftingstore.net/images/knight.png', enabled: true },
    { id: 51, categoryId: 6, order: 2, name: 'Legacy', price: 5, description: '', image: null, enabled: false },
  ],
};

function network(routes) {
  const calls = [];
  const fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    const hit = routes[String(url)];
    if (!hit) return new Response('not found', { status: 404 });
    if (hit.throws) throw hit.throws;
    const body = hit.raw ?? (hit.json !== undefined ? JSON.stringify(hit.json) : null);
    return new Response(body, { status: hit.status ?? 200, headers: hit.headers ?? { 'content-type': 'application/json' } });
  };
  return { calls, fetch };
}

const tebexRoutes = (extra = {}) => ({
  [`https://headless.tebex.io/api/accounts/${TOKEN}`]: { json: tebexStore },
  [`https://headless.tebex.io/api/accounts/${TOKEN}/categories?includePackages=1`]: { json: tebexCategories },
  ...extra,
});

const csRoutes = {
  'https://api.craftingstore.net/v7/information': { json: csInfo },
  'https://api.craftingstore.net/v7/categories': { json: csCategories },
  'https://api.craftingstore.net/v7/packages': { json: csPackages },
};

async function lib(routes, env = {}) {
  const net = network(routes);
  const mod = await load('lib/catalog-import.js', { env, mocks: { aws4fetch: { AwsClient: class {} } }, globals: { fetch: net.fetch } });
  return { mod, calls: net.calls };
}

test('import keys and sources are checked before anything is fetched', async () => {
  const { mod } = await lib({});
  assert.match(mod.checkImportRequest({ source: 'shopify', key: TOKEN }).error, /Tebex or CraftingStore/);
  assert.ok(mod.checkImportRequest({ source: 'tebex', key: 'short' }).error);
  assert.ok(mod.checkImportRequest({ source: 'tebex', key: '../../secret/aaaaaaaa' }).error);
  assert.ok(mod.checkImportRequest({ source: 'tebex', key: `${TOKEN}?x=1` }).error);
  assert.deepEqual({ ...mod.checkImportRequest({ source: 'tebex', key: ` ${TOKEN} ` }) }, { source: 'tebex', key: TOKEN });
});

test('Tebex is read through the Headless API with only the public token, from its own host', async () => {
  const { mod, calls } = await lib(tebexRoutes());
  const catalog = await mod.fetchCatalog('tebex', TOKEN);
  assert.deepEqual(calls.map((call) => new URL(call.url).host), ['headless.tebex.io', 'headless.tebex.io']);
  for (const call of calls) {
    assert.equal(call.init.redirect, 'manual');
    assert.ok(call.init.signal, 'every request has a timeout');
    assert.equal(call.init.headers['X-Tebex-Secret'], undefined);
  }
  assert.equal(catalog.store.currency, 'EUR');
  assert.equal(catalog.packages.length, 4);
  assert.equal(catalog.packages[0].image, TEBEX_IMAGE);
  assert.match(catalog.notes[0], /dynamic category "Bundles"/);
});

test('CraftingStore is read from api.craftingstore.net with the token header', async () => {
  const { mod, calls } = await lib(csRoutes);
  const catalog = await mod.fetchCatalog('craftingstore', CS_TOKEN);
  assert.deepEqual(calls.map((call) => call.url).sort(), Object.keys(csRoutes).sort());
  for (const call of calls) assert.equal(call.init.headers.token, CS_TOKEN);
  assert.equal(catalog.store.currency, 'PLN');
  assert.deepEqual(JSON.parse(JSON.stringify(catalog.packages.map((item) => [item.ref, item.price, item.categoryRef]))), [['p50', 19.99, 'c5'], ['p51', 5, 'c6']]);
});

test('API failures become plain messages and never echo the key', async () => {
  const cases = [
    [{ status: 403, json: { error_message: 'Invalid' } }, 400, /did not accept that public token/],
    [{ status: 404, json: {} }, 400, /did not accept/],
    [{ status: 429, json: {} }, 503, /limiting requests/],
    [{ status: 500, json: {} }, 502, /answered with an error \(500\)/],
    [{ status: 301, headers: { location: 'https://evil.example' } }, 502, /answered with an error \(301\)/],
    [{ raw: '<html>oops</html>' }, 502, /could not read/],
    [{ throws: Object.assign(new Error('timed out'), { name: 'TimeoutError' }) }, 502, /did not answer in time/],
  ];
  for (const [hit, status, message] of cases) {
    const { mod } = await lib(tebexRoutes({ [`https://headless.tebex.io/api/accounts/${TOKEN}`]: hit }));
    await assert.rejects(mod.fetchCatalog('tebex', TOKEN), (error) => {
      assert.equal(error.status, status);
      assert.match(error.message, message);
      assert.ok(!error.message.includes(TOKEN));
      return true;
    });
  }
  const { mod } = await lib({ ...csRoutes, 'https://api.craftingstore.net/v7/information': { json: { success: false, message: 'Invalid token' } } });
  await assert.rejects(mod.fetchCatalog('craftingstore', CS_TOKEN), (error) => error.status === 400 && /did not accept that server token/.test(error.message));
});

test('HTML descriptions become plain text', async () => {
  const { mod } = await lib({});
  assert.equal(mod.htmlToText('<p>Chat colours &amp; a <b>kit</b>.</p><ul><li>/fly</li><li>/hat</li></ul><script>alert(1)</script>'), 'Chat colours & a kit.\n\n- /fly\n- /hat');
  assert.equal(mod.htmlToText('a&#0;b&#x41;&unknown;'), 'a bA&unknown;');
});

test('the Tebex preview maps what it can and names what the seller finishes by hand', async () => {
  const { mod } = await lib(tebexRoutes(), R2_ENV);
  const catalog = await mod.fetchCatalog('tebex', TOKEN);
  const plan = mod.planImport(catalog, { shopCurrency: 'PLN', existingProducts: ['vip'], existingCategories: [{ id: 'cat_1', name: 'ranks' }] });
  const by = Object.fromEntries(plan.packages.map((item) => [item.ref, item]));

  assert.match(plan.notes[0], /does not share package commands/);
  assert.ok(plan.notes.some((note) => /in EUR and this shop sells in PLN/.test(note)));
  assert.equal(by.p100.description, 'Chat colours & a kit.\n\n- /fly\n- /hat');
  assert.equal(by.p100.image, TEBEX_IMAGE);
  assert.equal(by.p100.maxPerOrder, 1);
  assert.equal(by.p100.exists, true);
  assert.equal(by.p100.blocked, null);
  assert.match(by.p101.blocked, /subscription/);
  assert.match(by.p102.blocked, /free/);
  assert.equal(by.p103.price, 2.5);
  assert.equal(by.p103.categoryName, 'Ranks / Keys');
  assert.equal(by.p103.image, null);
  assert.ok(by.p103.description.length <= 500);
  for (const pattern of [/Description shortened/, /options or variables/, /3 per player/, /hosted outside Tebex/]) {
    assert.ok(by.p103.issues.some((issue) => pattern.test(issue)), String(pattern));
  }
  assert.deepEqual(JSON.parse(JSON.stringify(plan.categories.map((category) => [category.name, category.exists]))), [['Ranks', true], ['Ranks / Keys', false]]);
});

test('the CraftingStore preview keeps switched off packages visible with a note', async () => {
  const { mod } = await lib(csRoutes, R2_ENV);
  const plan = mod.planImport(await mod.fetchCatalog('craftingstore', CS_TOKEN), { shopCurrency: 'PLN' });
  const [knight, legacy] = plan.packages;
  assert.equal(knight.image, 'https://cdn.craftingstore.net/images/knight.png');
  assert.equal(knight.description, 'Knight rank');
  assert.match(legacy.issues.join(' '), /switched off on CraftingStore/);
  assert.ok(!plan.notes.some((note) => /are in/.test(note)), 'same currency, no warning');
});

function fakeDb() {
  const state = { categories: [{ id: 'cat_old', shopId: 'shop_a', name: 'Ranks' }], products: [{ shopId: 'shop_a', name: 'Existing' }] };
  let seq = 0;
  const api = {
    category: {
      findMany: async ({ where }) => state.categories.filter((row) => row.shopId === where.shopId).map(({ id, name }) => ({ id, name })),
      create: async ({ data }) => {
        const row = { id: `cat_${++seq}`, ...data };
        state.categories.push(row);
        return { id: row.id };
      },
    },
    product: {
      findMany: async ({ where }) => state.products.filter((row) => row.shopId === where.shopId).map(({ name }) => ({ name })),
      create: async ({ data }) => {
        const row = { id: `prod_${++seq}`, ...data };
        state.products.push(row);
        return { id: row.id, name: row.name };
      },
    },
  };
  return { state, prisma: { ...api, $transaction: async (fn) => fn(api) } };
}

const routeApi = (shop) => ({
  requireUser: async () => ({ user: { id: 'user_seller' } }),
  requireShop: async (id) => (id === shop.id ? shop : null),
  ok: (data, init) => Response.json({ error: false, ...data }, init),
  fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
});

async function importRoutes(routes, { limited = false } = {}) {
  const db = fakeDb();
  const net = network(routes);
  const puts = [];
  const logs = [];
  const shop = { id: 'shop_a', currency: 'PLN' };
  const common = {
    env: R2_ENV,
    mocks: {
      '@/lib/prisma': { prisma: db.prisma },
      '@/lib/api': routeApi(shop),
      // The import routes take the catalog capability (tests/product-catalog.test.mjs covers the roles).
      '@/lib/product-save': { catalogShop: async (id) => (id === shop.id ? { shop, role: 'owner' } : { status: 404, message: 'Unknown shop' }) },
      '@/lib/ratelimit': {
        rateLimit: async () => (limited ? { ok: false, retryAfter: 60 } : { ok: true }),
        tooMany: (retryAfter) => Response.json({ error: true, message: 'Too many requests' }, { status: 429, headers: { 'Retry-After': String(retryAfter) } }),
      },
      aws4fetch: {
        AwsClient: class {
          async sign(url, init) {
            return { url, method: init?.method, headers: new Headers(init?.headers) };
          }
          async fetch() {
            return new Response(null, { status: 200 });
          }
        },
      },
    },
    globals: { fetch: (url, init) => (init?.method === 'PUT' ? (puts.push({ url, method: init.method }), Promise.resolve(new Response(null, { status: 200 }))) : net.fetch(url, init)), console: { error: (...args) => logs.push(args.join(' ')), warn() {}, log() {}, info() {} } },
  };
  const preview = await load('app/api/shops/[id]/import/preview/route.js', common);
  const run = await load('app/api/shops/[id]/import/route.js', common);
  return { preview, run, db, puts, logs, calls: net.calls };
}

const params = { params: Promise.resolve({ id: 'shop_a' }) };

test('the preview route answers with the plan and keeps the key out of logs and replies', async () => {
  const app = await importRoutes(tebexRoutes());
  const res = await app.preview.POST(jsonRequest('http://localhost/api/shops/shop_a/import/preview', { body: { source: 'tebex', key: TOKEN } }), params);
  assert.equal(res.status, 200);
  const text = await res.text();
  assert.ok(!text.includes(TOKEN));
  const { preview } = JSON.parse(text);
  assert.equal(preview.packages.length, 4);
  assert.equal(app.db.state.products.length, 1, 'a preview writes nothing');

  const failing = await importRoutes(tebexRoutes({ [`https://headless.tebex.io/api/accounts/${TOKEN}`]: { status: 403, json: {} } }));
  const refused = await failing.preview.POST(jsonRequest('http://localhost/api/shops/shop_a/import/preview', { body: { source: 'tebex', key: TOKEN } }), params);
  assert.equal(refused.status, 400);
  assert.ok(!failing.logs.join('\n').includes(TOKEN));
});

test('importing creates hidden drafts with their server modes and copies allowed images to storage', async () => {
  const app = await importRoutes(tebexRoutes({ [TEBEX_IMAGE]: { raw: PNG, headers: { 'content-type': 'image/png' } } }));
  const res = await app.run.POST(
    jsonRequest('http://localhost/api/shops/shop_a/import', { body: { source: 'tebex', key: TOKEN, packages: ['p100', 'p101', 'p103'] } }),
    params
  );
  assert.equal(res.status, 201);
  const { result } = await res.json();
  assert.deepEqual(result.created.map((item) => item.name), ['VIP', 'Crate key']);
  assert.deepEqual(result.skipped.map((item) => item.ref), ['p101']);
  assert.equal(result.categoriesCreated, 1);

  const made = app.db.state.products.filter((row) => row.id);
  assert.ok(made.every((row) => row.hidden === true && row.action === null && row.shopId === 'shop_a'));
  const vip = made.find((row) => row.name === 'VIP');
  assert.equal(vip.categoryId, 'cat_old', 'an existing mode with the same name is reused');
  assert.equal(vip.maxPerOrder, 1);
  assert.match(vip.icon, new RegExp(`^${R2}/shops/shop_a/products/user_seller_[0-9a-f]{16}\\.png$`));
  assert.equal(made.find((row) => row.name === 'Crate key').icon, null);
  assert.deepEqual(app.db.state.categories.map((row) => row.name), ['Ranks', 'Ranks / Keys']);
  assert.deepEqual(app.puts.map((put) => put.method), ['PUT']);
  assert.ok(!app.calls.some((call) => new URL(call.url).host === 'evil.example'), 'images outside the platform CDN are never fetched');
});

test('importing refuses empty or oversized selections and respects the limiter', async () => {
  const app = await importRoutes(tebexRoutes());
  const empty = await app.run.POST(jsonRequest('http://localhost/api/shops/shop_a/import', { body: { source: 'tebex', key: TOKEN, packages: [] } }), params);
  assert.equal(empty.status, 400);
  const many = Array.from({ length: 61 }, (_, i) => `p${i + 1}`);
  const tooMany = await app.run.POST(jsonRequest('http://localhost/api/shops/shop_a/import', { body: { source: 'tebex', key: TOKEN, packages: many } }), params);
  assert.equal(tooMany.status, 400);
  assert.equal(app.calls.length, 0);

  const limited = await importRoutes(tebexRoutes(), { limited: true });
  const res = await limited.run.POST(jsonRequest('http://localhost/api/shops/shop_a/import', { body: { source: 'tebex', key: TOKEN, packages: ['p100'] } }), params);
  assert.equal(res.status, 429);
  assert.equal(limited.calls.length, 0);
  const other = await limited.preview.POST(jsonRequest('http://localhost/api/shops/shop_b/import/preview', { body: { source: 'tebex', key: TOKEN } }), { params: Promise.resolve({ id: 'shop_b' }) });
  assert.equal(other.status, 404);
});
