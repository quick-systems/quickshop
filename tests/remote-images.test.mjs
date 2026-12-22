import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

import { jsxRuntime, load } from './helpers/load.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const R2 = 'https://cdn.quickshop.test';
const env = { R2_PUBLIC_URL: R2 };
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 1, 2, 3]);
const SVG = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>');

function upstream(routes) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    const hit = routes[String(url)];
    if (!hit) return new Response('nope', { status: 404 });
    return new Response(hit.body, { status: hit.status ?? 200, headers: hit.headers ?? {} });
  };
  return { calls, fetch };
}

async function proxy(routes) {
  const net = upstream(routes);
  const route = await load('app/api/image/route.js', {
    env,
    mocks: { aws4fetch: { AwsClient: class {} } },
    globals: { fetch: net.fetch, process: { env, cwd: () => ROOT } },
  });
  const get = async (target) => {
    const res = await route.GET(new Request(`http://localhost/api/image?url=${encodeURIComponent(target)}`));
    return { res, bytes: new Uint8Array(await res.arrayBuffer()) };
  };
  return { get, calls: net.calls };
}

test('the image proxy serves allowlisted raster images with nosniff and a sandbox CSP', async () => {
  const app = await proxy({ [`${R2}/a.png`]: { body: PNG, headers: { 'content-type': 'image/png' } } });
  const { res, bytes } = await app.get(`${R2}/a.png`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'image/png');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.match(res.headers.get('content-security-policy'), /sandbox/);
  assert.deepEqual([...bytes], [...PNG]);
  assert.equal(app.calls[0].init.redirect, 'manual');
});

test('SVG, HTML, mislabelled bodies, redirects and oversized bodies never reach the browser', async () => {
  const big = new Uint8Array(6 * 1024 * 1024);
  big.set(PNG);
  const app = await proxy({
    'https://cdn.discordapp.com/a.svg': { body: SVG, headers: { 'content-type': 'image/svg+xml' } },
    'https://cdn.discordapp.com/a.html': { body: '<script>alert(1)</script>', headers: { 'content-type': 'text/html' } },
    'https://cdn.discordapp.com/fake.png': { body: SVG, headers: { 'content-type': 'image/png' } },
    'https://cdn.discordapp.com/redirect.png': { body: null, status: 302, headers: { location: 'https://evil.example/x.svg' } },
    'https://cdn.discordapp.com/big.png': { body: big, headers: { 'content-type': 'image/png' } },
  });
  for (const target of ['a.svg', 'a.html', 'fake.png', 'redirect.png', 'big.png']) {
    const { res, bytes } = await app.get(`https://cdn.discordapp.com/${target}`);
    assert.equal(res.headers.get('content-type'), 'image/png', target);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff', target);
    assert.notDeepEqual([...bytes.slice(0, SVG.length)], [...SVG], target);
    assert.ok(bytes.length < 6 * 1024 * 1024, target);
  }
});

test('the image proxy never fetches hosts outside the allowlist', async () => {
  const app = await proxy({});
  for (const target of ['http://cdn.discordapp.com/a.png', 'https://evil.example/a.png', 'https://cdn.discordapp.com.evil.example/a.png', 'https://user@cdn.discordapp.com/a.png', 'https://cdn.discordapp.com:8443/a.png', 'http://169.254.169.254/latest/meta-data', '%E0%A4%A']) {
    await app.get(target);
  }
  assert.deepEqual(app.calls, []);
});

async function ogImage(logo, routes) {
  const net = upstream(routes);
  const rendered = [];
  const route = await load('app/shop/[id]/opengraph-image.js', {
    jsx: true,
    env,
    mocks: {
      'react/jsx-runtime': jsxRuntime(),
      'next/og': { ImageResponse: class { constructor(element) { rendered.push(element); } } },
      aws4fetch: { AwsClient: class {} },
      // An open store: a closed or unknown one gets no share image at all (store-seo.test.mjs).
      '@/lib/prisma': { prisma: { shop: { findUnique: async () => ({ name: 'Shop', logo, onboardingCompleted: true, owner: { deletedAt: null } }) } } },
    },
    globals: { fetch: net.fetch },
  });
  await route.default({ params: Promise.resolve({ id: 'shop_1' }) });
  const img = rendered[0].props.children.find((child) => child && child.type === 'img');
  return { img, calls: net.calls };
}

test('the share image never fetches a logo outside the R2 public host', async () => {
  for (const logo of ['http://169.254.169.254/latest/meta-data/', 'http://127.0.0.1:9/x.png', 'https://10.0.0.5/x.png', 'https://evil.example/x.png', 'https://cdn.discordapp.com/x.png', `${R2}.evil.example/x.png`]) {
    const { img, calls } = await ogImage(logo, {});
    assert.equal(img, undefined, logo);
    assert.deepEqual(calls, [], logo);
  }
});

test('the share image embeds an R2 raster logo as data and drops SVG or redirects', async () => {
  const good = await ogImage(`${R2}/shops/s/logos/a.png`, { [`${R2}/shops/s/logos/a.png`]: { body: PNG, headers: { 'content-type': 'image/png' } } });
  assert.match(good.img.props.src, /^data:image\/png;base64,/);
  assert.equal(good.calls[0].init.redirect, 'manual');
  const svg = await ogImage(`${R2}/a.svg`, { [`${R2}/a.svg`]: { body: SVG, headers: { 'content-type': 'image/svg+xml' } } });
  assert.equal(svg.img, undefined);
  const moved = await ogImage(`${R2}/a.png`, { [`${R2}/a.png`]: { body: null, status: 301, headers: { location: 'http://169.254.169.254/' } } });
  assert.equal(moved.img, undefined);
  assert.equal(moved.calls.length, 1);
});
