import assert from 'node:assert/strict';
import { test } from 'node:test';

import { jsonRequest, load, nextServer } from './helpers/load.mjs';

const R2 = 'https://cdn.quickshop.test';
const env = { R2_ACCOUNT_ID: 'acc', R2_ACCESS_KEY_ID: 'id', R2_SECRET_ACCESS_KEY: 'secret', R2_BUCKET: 'bucket', R2_PUBLIC_URL: R2 };
const HEX = '0123456789abcdef';

function own(shopId, kind = 'logos', user = 'user_aaaaaaaaaaaaaaaa') {
  return `${R2}/shops/${shopId}/${kind}/${user}_${HEX}.png`;
}

async function shopRoute({ logo = null, icons = [], listed = [], orders = [] } = {}) {
  const calls = [];
  const shop = { id: 'shop_mine', logo, currency: 'USD', name: 'Mine', deleted: false };
  const prisma = {
    shop: {
      update: async ({ data }) => Object.assign(shop, data),
      delete: async () => { shop.deleted = true; return shop; },
      count: async ({ where }) => (where.id === shop.id && where.logo === shop.logo ? 1 : 0),
    },
    product: { count: async ({ where }) => icons.filter((icon) => icon === where.icon).length },
    category: { count: async () => 0 },
    order: {
      count: async ({ where }) => orders.filter((order) => (where.disputeClosedAt === null
        ? order.disputeId && !order.disputeClosedAt
        : !order.delivered && !order.refundedAt && order.createdAt >= where.createdAt.gte)).length,
    },
    $queryRaw: async () => [],
    $transaction: async (fn) => fn(prisma),
  };
  class AwsClient {
    async fetch(url, init) {
      calls.push({ url, method: init?.method });
      if (init?.method === 'GET') {
        const keys = listed.map((key) => `<Contents><Key>${key}</Key></Contents>`).join('');
        return new Response(`<ListBucketResult><IsTruncated>false</IsTruncated>${keys}</ListBucketResult>`, { status: 200 });
      }
      return new Response(null, { status: 204 });
    }
  }
  const route = await load('app/api/shops/[id]/route.js', {
    env,
    mocks: {
      'next/server': nextServer(),
      aws4fetch: { AwsClient },
      '@/lib/prisma': { prisma },
      '@/lib/fx': { convertRate: async () => 1 },
      '@/lib/stripe': { isStripeConfigured: () => false, getStripe: () => { throw new Error('Stripe is not configured in this test'); } },
      '@/lib/api': {
        requireUser: async () => ({ user: { id: 'user_owner' } }),
        requireShop: async (id) => (id === shop.id ? { id: shop.id, logo: shop.logo, currency: shop.currency } : null),
        requireOwnedShop: async (id) => (id === shop.id ? { id: shop.id, logo: shop.logo } : null),
        ok: (data, init) => Response.json({ error: false, ...data }, init),
        fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
      },
    },
  });
  const patch = (body) => route.PATCH(jsonRequest('http://localhost/api/shops/shop_mine', { method: 'PATCH', body }), { params: Promise.resolve({ id: 'shop_mine' }) });
  const remove = () => route.DELETE(jsonRequest('http://localhost/api/shops/shop_mine', { method: 'DELETE' }), { params: Promise.resolve({ id: 'shop_mine' }) });
  return { shop, calls, patch, remove };
}

test("replacing a logo that points at another shop's upload never deletes that object", async () => {
  const app = await shopRoute({ logo: own('shop_victim') });
  assert.equal((await app.patch({ logo: null })).status, 200);
  assert.deepEqual(app.calls, []);
});

test('legacy keys, lookalike hosts and traversal paths are never deleted', async () => {
  for (const logo of [
    `${R2}/logos/user_aaaaaaaaaaaaaaaa_${HEX}.png`,
    `${R2}/shops/shop_mine/../shop_victim/logos/user_a_${HEX}.png`,
    `${R2}/shops/shop_mine/logos/%2e%2e/x_${HEX}.png`,
    `${R2}/shops/shop_mine/logos/user_a_${HEX}.png?x=1`,
    `https://cdn.quickshop.test.evil.example/shops/shop_mine/logos/user_a_${HEX}.png`,
    `http://cdn.quickshop.test/shops/shop_mine/logos/user_a_${HEX}.png`,
    `https://user@cdn.quickshop.test/shops/shop_mine/logos/user_a_${HEX}.png`,
    `${R2}/shops/shop_mine/logos/user_a_${HEX}.svg`,
    `${R2}/shops/shop_mine/user_a_${HEX}.png`,
  ]) {
    const app = await shopRoute({ logo });
    assert.equal((await app.patch({ logo: own('shop_mine') })).status, 200, logo);
    assert.deepEqual(app.calls, [], logo);
  }
});

test("replacing this shop's own upload deletes exactly that object", async () => {
  const app = await shopRoute({ logo: own('shop_mine') });
  assert.equal((await app.patch({ logo: own('shop_mine', 'logos', 'user_bbbbbbbbbbbbbbbb') })).status, 200);
  assert.deepEqual(app.calls, [{ url: `https://acc.r2.cloudflarestorage.com/bucket/shops/shop_mine/logos/user_aaaaaaaaaaaaaaaa_${HEX}.png`, method: 'DELETE' }]);
});

test('an upload still used as a product icon is kept', async () => {
  const app = await shopRoute({ logo: own('shop_mine'), icons: [own('shop_mine')] });
  assert.equal((await app.patch({ logo: null })).status, 200);
  assert.deepEqual(app.calls, []);
});

const deletes = (calls) => calls.filter((call) => call.method === 'DELETE');

test('deleting a shop only removes its own logo upload', async () => {
  const mine = await shopRoute({ logo: own('shop_mine') });
  assert.equal((await mine.remove()).status, 200);
  assert.equal(deletes(mine.calls).length, 1);
  const foreign = await shopRoute({ logo: own('shop_victim') });
  assert.equal((await foreign.remove()).status, 200);
  assert.deepEqual(deletes(foreign.calls), []);
});

test('deleting a shop removes every upload under its own prefix and nothing else', async () => {
  const key = (kind, user = 'user_aaaaaaaaaaaaaaaa') => `shops/shop_mine/${kind}/${user}_${HEX}.png`;
  const app = await shopRoute({
    listed: [key('logos'), key('products'), key('modes', 'user_bbbbbbbbbbbbbbbb'), 'shops/shop_mine/../shop_victim/logos/x.png', `shops/shop_victim/logos/user_a_${HEX}.png`, 'shops/shop_mine/notes.txt'],
  });
  assert.equal((await app.remove()).status, 200);
  const list = app.calls.filter((call) => call.method === 'GET');
  assert.equal(list.length, 1);
  assert.equal(new URL(list[0].url).searchParams.get('prefix'), 'shops/shop_mine/');
  assert.deepEqual(deletes(app.calls).map((call) => new URL(call.url).pathname).sort(), [
    `/bucket/${key('logos')}`, `/bucket/${key('modes', 'user_bbbbbbbbbbbbbbbb')}`, `/bucket/${key('products')}`,
  ].sort());
});

test('a shop with an open dispute or a recent paid undelivered order is not deleted', async () => {
  const now = new Date();
  const old = new Date(Date.now() - 200 * 24 * 60 * 60 * 1000);
  const disputed = await shopRoute({ logo: own('shop_mine'), orders: [{ disputeId: 'dp_1', disputeClosedAt: null, delivered: true, createdAt: old }] });
  const res = await disputed.remove();
  assert.equal(res.status, 409);
  assert.match((await res.json()).message, /dispute/);
  assert.equal(disputed.shop.deleted, false);
  assert.deepEqual(disputed.calls, []);

  const pending = await shopRoute({ orders: [{ delivered: false, refundedAt: null, createdAt: now }] });
  const pendingRes = await pending.remove();
  assert.equal(pendingRes.status, 409);
  assert.match((await pendingRes.json()).message, /not delivered/);
  assert.equal(pending.shop.deleted, false);

  const settled = await shopRoute({ orders: [
    { delivered: false, refundedAt: now, createdAt: now },
    { delivered: true, createdAt: now },
    { delivered: false, refundedAt: null, createdAt: old },
    { disputeId: 'dp_2', disputeClosedAt: now, delivered: true, createdAt: now },
  ] });
  assert.equal((await settled.remove()).status, 200);
  assert.equal(settled.shop.deleted, true);
});

test('logo and theme values must be strings, and logos must be https URLs', async () => {
  const app = await shopRoute();
  for (const logo of [{ not: 'x' }, 42, ['a'], 'javascript:alert(1)', 'http://169.254.169.254/latest', 'data:image/png;base64,AAAA', `https://x.test/${'a'.repeat(600)}`]) {
    assert.equal((await app.patch({ logo })).status, 400, JSON.stringify(logo).slice(0, 40));
  }
  assert.equal((await app.patch({ theme: { not: 'x' } })).status, 404);
  assert.equal(app.shop.logo, null);
  assert.equal((await app.patch({ logo: 'https://cdn.discordapp.com/icons/1/a.png' })).status, 200);
  assert.deepEqual(app.calls, []);
});

async function uploadRoute(manageable, { limiterDown = false, user = 'user_aaaaaaaaaaaaaaaa' } = {}) {
  const puts = [];
  const counts = new Map();
  // Uploads are signed by aws4fetch and sent with the runtime fetch, so the body keeps its length.
  class AwsClient {
    async sign(url, init) {
      return { url, method: init?.method, headers: new Headers(init?.headers) };
    }
    async fetch(url, init) {
      return new Response(null, { status: 200 });
    }
  }
  const fetch = async (url, init) => {
    puts.push({ url, method: init?.method, length: init?.body?.byteLength });
    return new Response(null, { status: 200 });
  };
  const route = await load('app/api/upload/route.js', {
    env,
    globals: { fetch },
    mocks: {
      aws4fetch: { AwsClient },
      '@/lib/ratelimit': {
        rateLimit: async (key, limit, windowSec, options) => {
          if (limiterDown) return options?.failClosed ? { ok: false, retryAfter: windowSec } : { ok: true };
          counts.set(key, (counts.get(key) ?? 0) + 1);
          return counts.get(key) > limit ? { ok: false, retryAfter: 60 } : { ok: true };
        },
        tooMany: (retryAfter) => new Response(null, { status: 429, headers: { 'Retry-After': String(retryAfter) } }),
      },
      '@/lib/api': {
        requireUser: async () => ({ user: { id: user } }),
        requireShop: async (id) => (manageable.includes(id) ? { id } : null),
        ok: (data, init) => Response.json({ error: false, ...data }, init),
        fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
      },
      '@/lib/shop-roles': {
        ROLE_DENIED: 'Your role in this store does not allow this',
        shopForCapability: async (id) => (manageable.includes(id) ? { shop: { id }, role: 'manager' } : { shop: null, role: null }),
      },
    },
  });
  const send = (fields, headers = {}) => {
    const form = new FormData();
    form.append('file', new File([new Uint8Array([137, 80, 78, 71])], 'a.png', { type: 'image/png' }));
    for (const [key, value] of Object.entries(fields)) form.append(key, value);
    return route.POST(new Request('http://localhost/api/upload', { method: 'POST', body: form, headers }));
  };
  return { puts, send, counts, route };
}

test("uploads go under the shop's own prefix, and only for a shop the user manages", async () => {
  const app = await uploadRoute(['shop_mine']);
  const res = await app.send({ kind: 'logos', shop_id: 'shop_mine' });
  assert.equal(res.status, 200);
  // R2 refuses uploads without a length (411), so the body goes out as fixed-length bytes.
  assert.equal(app.puts[0].length, 4);
  const { url } = await res.json();
  assert.match(url, /^https:\/\/cdn\.quickshop\.test\/shops\/shop_mine\/logos\/user_aaaaaaaaaaaaaaaa_[0-9a-f]{16}\.png$/);
  assert.equal((await app.send({ kind: 'logos', shop_id: 'shop_victim' })).status, 404);
  assert.equal(app.puts.length, 1);
});

test('a file whose bytes do not match its declared image type is refused and never stored', async () => {
  const app = await uploadRoute(['shop_mine']);
  const post = (bytes, type, name) => {
    const form = new FormData();
    form.append('file', new File([bytes], name, { type }));
    form.append('shop_id', 'shop_mine');
    return app.route.POST(new Request('http://localhost/api/upload', { method: 'POST', body: form }));
  };
  const html = new TextEncoder().encode('<html><script>alert(1)</script></html>');
  for (const type of ['image/png', 'image/jpeg', 'image/gif', 'image/webp']) {
    const res = await post(html, type, 'x.png');
    assert.equal(res.status, 400, type);
    assert.match((await res.json()).message, /not a valid PNG, JPG, WEBP or GIF image/);
  }
  assert.equal(app.puts.length, 0);
  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20]);
  assert.equal((await post(webp, 'image/webp', 'a.webp')).status, 200);
  assert.equal((await post(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), 'image/jpeg', 'a.jpg')).status, 200);
  assert.equal((await post(new TextEncoder().encode('GIF89a'), 'image/gif', 'a.gif')).status, 200);
  assert.equal(app.puts.length, 3);
});

test('every upload needs a shop the caller manages, so nothing lands outside a shop prefix', async () => {
  const app = await uploadRoute(['shop_mine']);
  assert.equal((await app.send({ kind: 'logos' })).status, 400);
  assert.equal((await app.send({ kind: 'junk-0' })).status, 400);
  assert.equal((await app.send({ kind: 'logos', shop_id: '' })).status, 400);
  assert.equal(app.puts.length, 0);
  const res = await app.send({ kind: 'junk-0', shop_id: 'shop_mine' });
  assert.equal(res.status, 200);
  assert.match((await res.json()).url, /\/shops\/shop_mine\/logos\/user_aaaaaaaaaaaaaaaa_[0-9a-f]{16}\.png$/);
  for (const kind of ['modes', 'products']) {
    const ok = await app.send({ kind, shop_id: 'shop_mine' });
    assert.match((await ok.json()).url, new RegExp(`/shops/shop_mine/${kind}/`));
  }
});

test('uploads are metered per user and per shop and fail closed', async () => {
  const app = await uploadRoute(['shop_mine', 'shop_two']);
  const statuses = [];
  for (let i = 0; i < 32; i++) statuses.push((await app.send({ kind: 'logos', shop_id: i % 2 ? 'shop_mine' : 'shop_two' })).status);
  assert.deepEqual(statuses.slice(0, 30), Array(30).fill(200));
  assert.deepEqual(statuses.slice(30), [429, 429]);
  assert.equal(app.puts.length, 30);

  const team = await uploadRoute(['shop_shared']);
  for (let i = 0; i < 60; i++) team.counts.set('upload-shop:shop_shared', i + 1);
  assert.equal((await team.send({ kind: 'logos', shop_id: 'shop_shared' })).status, 429);
  assert.equal(team.puts.length, 0);

  const down = await uploadRoute(['shop_mine'], { limiterDown: true });
  assert.equal((await down.send({ kind: 'logos', shop_id: 'shop_mine' })).status, 429);
  assert.equal(down.puts.length, 0);
});

test('a body declared larger than the cap is refused before it is parsed', async () => {
  const app = await uploadRoute(['shop_mine']);
  const res = await app.send({ kind: 'logos', shop_id: 'shop_mine' }, { 'content-length': String(50 * 1024 * 1024) });
  assert.equal(res.status, 413);
  assert.equal(app.puts.length, 0);
  assert.equal(app.counts.size, 0);
});

test('a chunked body without a Content-Length is cut off at the cap while it streams', async () => {
  const app = await uploadRoute(['shop_mine']);
  const form = new FormData();
  form.append('kind', 'logos');
  form.append('shop_id', 'shop_mine');
  form.append('file', new File([new Uint8Array(3 * 1024 * 1024)], 'a.png', { type: 'image/png' }));
  const encoded = new Response(form);
  const contentType = encoded.headers.get('content-type');
  const bytes = new Uint8Array(await encoded.arrayBuffer());
  let pulled = 0;
  let canceled = false;
  const body = new ReadableStream({
    pull(controller) {
      if (pulled >= bytes.length) return controller.close();
      const chunk = bytes.subarray(pulled, pulled + 64 * 1024);
      pulled += chunk.byteLength;
      controller.enqueue(chunk);
    },
    cancel() { canceled = true; },
  }, { highWaterMark: 0 });
  const request = new Request('http://localhost/api/upload', { method: 'POST', body, duplex: 'half', headers: { 'content-type': contentType } });
  assert.equal(request.headers.get('content-length'), null);
  const res = await app.route.POST(request);
  assert.equal(res.status, 413);
  assert.equal(canceled, true);
  assert.ok(pulled < 3 * 1024 * 1024, String(pulled));
  assert.equal(app.puts.length, 0);
});

test('a small chunked upload without a Content-Length still works', async () => {
  const app = await uploadRoute(['shop_mine']);
  const form = new FormData();
  form.append('kind', 'logos');
  form.append('shop_id', 'shop_mine');
  form.append('file', new File([new Uint8Array([137, 80, 78, 71])], 'a.png', { type: 'image/png' }));
  const encoded = new Response(form);
  const request = new Request('http://localhost/api/upload', { method: 'POST', body: encoded.body, duplex: 'half', headers: { 'content-type': encoded.headers.get('content-type') } });
  const res = await app.route.POST(request);
  assert.equal(res.status, 200);
  assert.equal(app.puts.length, 1);
});
