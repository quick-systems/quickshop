import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { load } from './helpers/load.mjs';

const NEXT = Symbol('next');
const APP = 'https://quickshop.example';

async function proxy(env = { NEXTAUTH_URL: APP }) {
  const mod = await load('proxy.js', {
    env,
    mocks: {
      'next/server': {
        NextResponse: {
          next: () => NEXT,
          json: (body, init) => Response.json(body, init),
        },
      },
    },
  });
  return mod;
}

function apiRequest(path, { method = 'POST', headers = {}, cookies = ['__Secure-next-auth.session-token'] } = {}) {
  const url = new URL(path, APP);
  return {
    method,
    url: url.href,
    nextUrl: url,
    headers: new Headers({ host: url.host, ...headers }),
    cookies: {
      getAll: () => cookies.map((name) => ({ name, value: 'tok' })),
      has: (name) => cookies.includes(name),
    },
  };
}

const blocked = async (result) => {
  assert.notEqual(result, NEXT);
  assert.equal(result.status, 403);
  assert.equal((await result.json()).message, 'Cross-site request blocked');
};

test('a signed-in mutation from a same-site sibling origin is refused', async () => {
  const { proxy: run } = await proxy();
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    await blocked(run(apiRequest('/api/shops/shop_victim/members', { method, headers: { origin: 'https://evil.example', 'content-type': 'text/plain' } })));
  }
  await blocked(run(apiRequest('/api/shops/shop_victim/products', { headers: { origin: 'https://sibling.quickshop.example' } })));
  await blocked(run(apiRequest('/api/upload', { headers: { origin: 'null' } })));
  await blocked(run(apiRequest('/api/credentials', { cookies: ['next-auth.session-token'], headers: { origin: 'http://quickshop.example.evil.test' } })));
});

test('a signed-in mutation without an Origin header passes only when the browser marks it same-origin', async () => {
  const { proxy: run } = await proxy();
  await blocked(run(apiRequest('/api/shops/shop_victim/members')));
  await blocked(run(apiRequest('/api/shops/shop_victim/members', { headers: { 'sec-fetch-site': 'same-site' } })));
  assert.equal(run(apiRequest('/api/shops/shop_victim/members', { headers: { 'sec-fetch-site': 'same-origin' } })), NEXT);
});

test('same-origin mutations, reads and cookie-less calls go through', async () => {
  const { proxy: run } = await proxy();
  assert.equal(run(apiRequest('/api/shops/shop_mine/members', { headers: { origin: APP } })), NEXT);
  assert.equal(run(apiRequest('/api/shops', { method: 'GET', headers: { origin: 'https://evil.example' } })), NEXT);
  assert.equal(run(apiRequest('/api/shops', { cookies: [], headers: { origin: 'https://evil.example' } })), NEXT);
  assert.equal(run(apiRequest('/api/shops', { cookies: ['next-auth.csrf-token'], headers: { origin: 'https://evil.example' } })), NEXT);
});

test('the auth, plugin, webhook and public storefront routes keep working cross-site', async () => {
  const { proxy: run } = await proxy();
  const cross = { headers: { origin: 'https://evil.example' } };
  for (const path of [
    '/api/auth/callback/discord',
    '/api/auth/signout',
    '/api/plugin/orders/complete',
    '/api/webhooks/stripe',
    '/api/storefront/shop_1/checkout',
    '/api/storefront/shop_1/redeem',
  ]) {
    assert.equal(run(apiRequest(path, cross)), NEXT, path);
  }
  await blocked(run(apiRequest('/api/storefront/shop_1/checkout/../../../shops', cross)));
  await blocked(run(apiRequest('/api/authx', cross)));
  await blocked(run(apiRequest('/api/account/deletion', cross)));
});

test('the proxy runs on API routes, on the pages whose <html lang> it passes on, and elsewhere only for requests carrying the custom domain header', async () => {
  const { config } = await proxy();
  assert.deepEqual(JSON.parse(JSON.stringify(config.matcher)), [
    '/api/:path*',
    '/',
    '/docs',
    '/terms',
    '/privacy',
    '/cookies',
    '/seller-terms',
    '/dpa',
    '/pl/:path*',
    '/shop/:id',
    '/shop/:id/products/:slug',
    '/auth',
    '/app',
    '/app/:path*',
    { source: '/:path*', has: [{ type: 'header', key: 'x-qs-custom-domain' }] },
  ]);
});

test('a cross-site form post to a page is passed on like before: the CSRF check covers the API only', async () => {
  const { proxy: run } = await proxy();
  for (const path of ['/', '/docs', '/terms', '/shop/shop_1', '/app/shop/shop_1']) {
    const result = run(apiRequest(path, { headers: { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' } }));
    assert.equal(result, NEXT, path);
  }
});

async function routeFiles(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = new URL(entry.name + (entry.isDirectory() ? '/' : ''), dir);
    if (entry.isDirectory()) out.push(...(await routeFiles(path)));
    else if (entry.name === 'route.js') out.push(path);
  }
  return out;
}

test('no exempt route authenticates with the next-auth session cookie', async () => {
  const api = new URL('../src/app/api/', import.meta.url);
  const exempt = /\/api\/(plugin|webhooks)\/|\/api\/storefront\/[^/]+\/(checkout|redeem)\//;
  const files = (await routeFiles(api)).filter((file) => exempt.test(file.pathname));
  assert.ok(files.length >= 5);
  for (const file of files) {
    const source = await readFile(file, 'utf8');
    assert.doesNotMatch(source, /requireUser|getServerSession|next-auth|session-token/, file.pathname);
  }
});

test('every other mutating route that reads the session is covered by the proxy', async () => {
  const api = new URL('../src/app/api/', import.meta.url);
  const { proxy: run } = await proxy();
  const exempt = /\/api\/(auth|plugin|webhooks)\/|\/api\/storefront\/[^/]+\/(checkout|redeem)\//;
  let covered = 0;
  for (const file of await routeFiles(api)) {
    const source = await readFile(file, 'utf8');
    if (exempt.test(file.pathname)) continue;
    if (!/requireUser|getServerSession/.test(source)) continue;
    const methods = [...source.matchAll(/export (?:async )?function (POST|PUT|PATCH|DELETE)\b/g)].map((m) => m[1]);
    const path = file.pathname.slice(file.pathname.indexOf('/api/')).replace(/\/route\.js$/, '').replace(/\[([^\]]+)\]/g, 'x_$1');
    for (const method of methods) {
      await blocked(run(apiRequest(path, { method, headers: { origin: 'https://evil.example' } })));
      covered++;
    }
  }
  assert.ok(covered >= 25, String(covered));
});
