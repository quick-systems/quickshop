import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { jsxRuntime, load } from './helpers/load.mjs';

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 1, 2, 3, 4]);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1]);

function upstream(reply) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    return reply(String(url));
  };
  return { calls, fetch };
}

async function avatar(reply = () => new Response(PNG, { headers: { 'content-type': 'image/png' } })) {
  const net = upstream(reply);
  const route = await load('app/api/avatar/[name]/route.js', { globals: { fetch: net.fetch } });
  const get = async (name) => {
    const res = await route.GET(new Request(`http://localhost/api/avatar/${encodeURIComponent(name)}`), { params: Promise.resolve({ name }) });
    return { res, bytes: new Uint8Array(await res.arrayBuffer()) };
  };
  return { get, calls: net.calls };
}

test('the avatar proxy fetches a valid Java nickname from mc-heads on the server and caches it publicly', async () => {
  const app = await avatar();
  const { res, bytes } = await app.get('Notch_123');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'image/png');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('cross-origin-resource-policy'), 'same-origin');
  assert.match(res.headers.get('cache-control'), /^public, max-age=86400/);
  assert.deepEqual(Array.from(bytes), Array.from(PNG));
  assert.equal(app.calls.length, 1);
  assert.equal(app.calls[0].url, 'https://mc-heads.net/avatar/Notch_123/40');
  assert.equal(app.calls[0].init.redirect, 'manual');
  assert.ok(app.calls[0].init.signal, 'the upstream request has a timeout signal');
});

test('the avatar proxy rejects anything that is not a Java nickname without calling mc-heads', async () => {
  const app = await avatar();
  for (const name of ['', 'a'.repeat(17), 'bad name', '../admin', 'Notch.png', '.BedrockUser', 'x%2F..', 'Żaba', 'a/b']) {
    const { res } = await app.get(name);
    assert.equal(res.status, 404, name);
    assert.equal(res.headers.get('content-type'), null, name);
  }
  assert.equal(app.calls.length, 0);
});

test('the avatar proxy only passes through small real PNG responses and falls back to the default avatar', async () => {
  const { DEFAULT_AVATAR } = await load('lib/mc-avatar.js');
  const cases = [
    () => new Response(JPEG, { headers: { 'content-type': 'image/jpeg' } }),
    () => new Response('<svg/>', { headers: { 'content-type': 'image/svg+xml' } }),
    () => new Response('<html>', { headers: { 'content-type': 'text/html' } }),
    () => new Response(JPEG, { headers: { 'content-type': 'image/png' } }),
    () => new Response(PNG, { headers: { 'content-type': 'image/png', 'content-length': String(200 * 1024) } }),
    () => {
      const big = new Uint8Array(100 * 1024);
      big.set(PNG);
      return new Response(big, { headers: { 'content-type': 'image/png' } });
    },
    () => new Response(null, { status: 302, headers: { location: 'https://evil.test/a.png' } }),
    () => new Response(PNG, { status: 403, headers: { 'content-type': 'image/png' } }),
    () => {
      throw new Error('timeout');
    },
  ];
  for (const [index, reply] of cases.entries()) {
    const app = await avatar(reply);
    const { res, bytes } = await app.get('Steve');
    assert.equal(res.status, 200, `case ${index}`);
    assert.equal(res.headers.get('content-type'), 'image/png', `case ${index}`);
    assert.deepEqual(Array.from(bytes), Array.from(DEFAULT_AVATAR), `case ${index}`);
    assert.match(res.headers.get('cache-control'), /^public, max-age=300$/, `case ${index}`);
    assert.deepEqual(app.calls.map((c) => c.url), ['https://mc-heads.net/avatar/Steve/40', 'https://minotar.net/helm/Steve/40'], `case ${index}`);
  }
  assert.deepEqual(Array.from(DEFAULT_AVATAR.subarray(0, 4)), [0x89, 0x50, 0x4e, 0x47]);
});

test('the avatar proxy uses minotar when mc-heads refuses the server', async () => {
  const app = await avatar((url) =>
    url.startsWith('https://mc-heads.net/')
      ? new Response('blocked', { status: 403, headers: { 'content-type': 'text/html' } })
      : new Response(PNG, { headers: { 'content-type': 'image/png' } })
  );
  const { res, bytes } = await app.get('Notch');
  assert.equal(res.status, 200);
  assert.deepEqual(Array.from(bytes), Array.from(PNG));
  assert.match(res.headers.get('cache-control'), /^public, max-age=86400/);
  assert.deepEqual(app.calls.map((c) => c.url), ['https://mc-heads.net/avatar/Notch/40', 'https://minotar.net/helm/Notch/40']);
  assert.equal(app.calls[1].init.redirect, 'manual');
});

test('the storefront points top buyer avatars at the same-origin proxy and skips invalid nicknames', async () => {
  const view = await load('components/storefront/StorefrontView.js', {
    jsx: true,
    mocks: {
      'react/jsx-runtime': jsxRuntime(),
      'next/link': { default: 'a' },
      '@/components/storefront/StorefrontProducts': { default: () => null },
      '@/components/storefront/StorefrontNetwork': { default: () => null },
    },
  });
  const tree = view.renderStorefront({
    look: { className: 'qs-store', attributes: {}, css: '', sections: { hero: [], body: ['topBuyers'] }, catalog: {} },
    shop: { name: 'Shop' },
    products: [],
    categories: [],
    topBuyers: [{ nickname: 'Notch', total: '10' }, { nickname: '.Bedrock', total: '5' }],
  });
  const images = [];
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== 'object') return;
    if (node.type === 'section') return walk(node.props.children);
    if (node.type === 'img') images.push(node.props.src);
    walk(node.props?.children);
  };
  walk(tree);
  assert.deepEqual(images, ['/api/avatar/Notch']);
});

async function files(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = new URL(entry.name + (entry.isDirectory() ? '/' : ''), dir);
    if (entry.isDirectory()) out.push(...(await files(path)));
    else if (/\.(js|jsx|mjs|css)$/.test(entry.name)) out.push(path);
  }
  return out;
}

test('no source file loads Google Fonts or mc-heads in the browser', async () => {
  const src = new URL('../src/', import.meta.url);
  for (const file of await files(src)) {
    const rel = file.href.slice(src.href.length);
    if (rel.startsWith('content/legal-v2/') || rel === 'lib/mc-avatar.js') continue;
    const text = await readFile(file, 'utf8');
    assert.doesNotMatch(text, /fonts\.googleapis\.com|fonts\.gstatic\.com|mc-heads\.net/, rel);
  }
  const css = await readFile(new URL('app/globals.css', src), 'utf8');
  for (const family of ['Imperial Script', 'Modak', 'Pacifico', 'Permanent Marker']) {
    assert.match(css, new RegExp(`font-family: "${family}";[^}]*src: url\\("/fonts/[a-z-]+\\.woff2"\\)`), family);
  }
  for (const name of (css.match(/\/fonts\/[a-z-]+\.woff2/g) ?? [])) {
    const bytes = await readFile(new URL(`../public${name}`, import.meta.url));
    assert.equal(bytes.subarray(0, 4).toString('latin1'), 'wOF2', name);
  }
});
