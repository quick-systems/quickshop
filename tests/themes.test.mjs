import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';

import { jsonRequest, load, nextServer } from './helpers/load.mjs';

const SHA = 'a'.repeat(40);
const RAW = `https://raw.githubusercontent.com/quick-systems/quickshop-themes/${SHA}`;

test('theme CSS that can leave the style element or load remote resources is refused', async () => {
  const { safeThemeCss } = await load('lib/theme-css.js');
  for (const css of [
    '.a{color:red}</style><script>alert(1)</script>',
    '</STYLE ><img src=x onerror=alert(1)>',
    '<!--',
    '@import "https://evil.example/x.css";',
    '@IMPORT url(//evil.example/x.css);',
    '.a{background:url(https://evil.example/track.png)}',
    '.a{background:URL( "//evil.example/t" )}',
    '.a{background:\\75 rl(https://evil.example/t)}',
    '.a{background-image:image-set("https://evil.example/x.png" 1x)}',
    '.a{background:-webkit-image-set(url(x) 1x)}',
    '@font-face{font-family:x;src:url(https://evil.example/f.woff)}',
    '.a{behavior:url(x.htc)}',
    '.a{width:expression(alert(1))}',
    '.a{-moz-binding:url(x.xml#x)}',
    '.a{color:red}\u0000',
    'x'.repeat(70 * 1024),
    42,
    null,
  ]) {
    assert.equal(safeThemeCss(css), null, String(css).slice(0, 60));
  }
  const fine = '.qs-store{--qs-bg:#0b0b0f;--qs-accent:rgb(192, 132, 252)}\n.qs-card > .qs-btn:hover{transform:translateY(-2px)}\n@keyframes glow{from{opacity:.4}to{opacity:1}}';
  assert.equal(safeThemeCss(fine), fine);
});

test('the storefront override drops unsafe CSS and unsafe legacy colours', async () => {
  const { themeOverrideCss, safeThemeConfig } = await load('lib/theme-css.js');
  assert.equal(themeOverrideCss({ css: '.a{}</style><script>alert(1)</script>' }), '');
  assert.equal(themeOverrideCss({ css: '.a{color:red}' }), '');
  assert.equal(themeOverrideCss({ css: '.qs-card{color:red}' }), '.qs-store .qs-card{color:red}');
  assert.equal(themeOverrideCss({ css: 'body{display:none}' }), '');
  assert.equal(
    themeOverrideCss({ colors: { root: { bg: '#000' }, product: { bg: 'red}</style><script>x</script>', 'btn:primary': 'url(https://evil.example)' } } }),
    '.qs-store{--qs-bg:#000}'
  );
  assert.deepEqual({ ...safeThemeConfig({ hero: 'gradient', columns: 4, cardStyle: 'glass" onload="x', glow: 'yes', animate: false, extra: 1 }) }, { hero: 'gradient', columns: 4, animate: false });
  assert.equal(safeThemeConfig(['x']), null);
});

test('the storefront page renders theme CSS only through the sanitiser', async () => {
  const { readFile } = await import('node:fs/promises');
  const read = (path) => readFile(new URL(`../src/${path}`, import.meta.url), 'utf8');
  const source = await read('app/shop/[id]/page.js');
  const lookSource = await read('lib/storefront-look.js');
  const view = await read('components/storefront/StorefrontView.js');
  const preview = await read('app/shop/theme-preview/[id]/page.js');
  assert.match(source, /const look = storefrontLook\(applyAppearance\(data\.theme, shop\.appearance\)\);/);
  assert.match(source, /return renderStorefront\(\{\s+look,/);
  assert.doesNotMatch(source, /dangerouslySetInnerHTML/);
  assert.match(lookSource, /css: `\$\{STOREFRONT_CSS\}\$\{themeCss\(theme\)\}\\n\$\{appearanceCss\(theme\)\}\$\{protectionCss\(theme\)\}`,/);
  assert.equal(view.match(/dangerouslySetInnerHTML/g).length, 1);
  assert.match(view, /<style dangerouslySetInnerHTML=\{\{ __html: look\.css \}\} \/>/);
  assert.match(preview, /initialLook=\{storefrontLook\(draftTheme\(draft\)\)\}/);
  assert.doesNotMatch(source, /Trusted source/);
});

function github({ files, commitStatus = 200, dirs = ['clean', 'evil'] }) {
  const calls = [];
  const fetch = async (url) => {
    calls.push(String(url));
    if (String(url).endsWith('/commits/main')) return new Response(JSON.stringify({ sha: SHA }), { status: commitStatus });
    if (String(url).includes('/contents/themes?ref=')) {
      return Response.json([...dirs.map((name) => ({ type: 'dir', name })), { type: 'dir', name: '../escape' }, { type: 'file', name: 'README.md' }]);
    }
    const body = files[String(url)];
    return body === undefined ? new Response('missing', { status: 404 }) : new Response(body);
  };
  return { calls, fetch };
}

async function sync({ env = {}, files, commitStatus, stored = [], dirs, claimed = [] }) {
  const net = github({ files, commitStatus, dirs });
  const writes = [];
  const deletes = [];
  const updates = [];
  const prisma = {
    theme: {
      findMany: async ({ where }) => {
        if (where.id.in) return stored.filter((theme) => where.id.in.includes(theme.id)).map(({ id, source, data, premiumManaged, status, proOnly }) => ({ id, source, data, premiumManaged, status, proOnly }));
        return stored.filter((theme) => theme.source === where.source && !where.id.notIn.includes(theme.id)).map(({ id, data, status }) => ({ id, data: data ?? {}, status }));
      },
      upsert: async (args) => { writes.push(args); },
      update: async (args) => { updates.push(args); },
      deleteMany: async (args) => { deletes.push(args); },
    },
    themeSlug: {
      findMany: async ({ where }) => claimed.filter((slug) => where.slug.in.includes(slug)).map((slug) => ({ slug })),
    },
  };
  const mod = await load('lib/theme-sync.js', { env, mocks: { '@/lib/prisma': { prisma } }, globals: { fetch: net.fetch } });
  return { mod, net, writes, deletes, updates };
}

const files = (sha = SHA) => {
  const raw = `https://raw.githubusercontent.com/quick-systems/quickshop-themes/${sha}`;
  return {
    [`${raw}/themes/clean/theme.json`]: JSON.stringify({ name: 'Clean', author: 'me', config: { columns: 2, hero: 'plain' } }),
    [`${raw}/themes/clean/style.css`]: '.qs-store{--qs-bg:#111}',
    [`${raw}/themes/evil/theme.json`]: JSON.stringify({ name: 'Evil' }),
    [`${raw}/themes/evil/style.css`]: '.a{}</style><script>fetch("/api/credentials")</script>',
  };
};

test('a sync reads every file from one resolved commit and never from the branch', async () => {
  const app = await sync({ files: files() });
  const result = await app.mod.syncThemes();
  assert.equal(result.commit, SHA);
  assert.deepEqual([...result.synced], ['clean']);
  assert.deepEqual([...result.rejected], ['evil']);
  for (const url of app.net.calls.slice(1)) {
    assert.ok(url.includes(SHA), url);
    assert.ok(!url.includes('/main/'), url);
  }
  assert.ok(!app.net.calls.some((url) => url.includes('escape')));
  assert.equal(app.writes.length, 1);
  assert.equal(app.writes[0].update.data.commit, SHA);
  assert.equal(app.writes[0].update.data.schemaVersion, 2);
  assert.equal(app.writes[0].update.data.definition.layout.products.columns, 2);
  assert.equal(app.writes[0].update.data.definition.layout.hero.style, 'minimal');
  assert.equal(app.writes[0].update.data.definition.customCss, '.qs-store{--qs-bg:#111}');
  assert.equal(app.writes[0].update.image, null);
  assert.equal(app.deletes.length, 0);
});

test('THEMES_COMMIT pins the sync without asking GitHub for the branch head', async () => {
  const pinned = 'b'.repeat(40);
  const app = await sync({ env: { THEMES_COMMIT: pinned }, files: files(pinned) });
  const result = await app.mod.syncThemes();
  assert.equal(result.commit, pinned);
  assert.ok(!app.net.calls.some((url) => url.endsWith('/commits/main')));
  const bad = await sync({ env: { THEMES_COMMIT: 'main' }, files: files() });
  await assert.rejects(bad.mod.syncThemes(), /THEMES_COMMIT/);
  assert.deepEqual(bad.net.calls, []);
});

test('a failed commit lookup syncs nothing', async () => {
  const app = await sync({ files: files(), commitStatus: 500 });
  await assert.rejects(app.mod.syncThemes(), /commit lookup failed/);
  assert.equal(app.writes.length, 0);
  assert.equal(app.deletes.length, 0);
});

test('a repo theme replaces an internal theme with the same id and never downgrades it from Pro', async () => {
  const raw = `https://raw.githubusercontent.com/quick-systems/quickshop-themes/${SHA}`;
  const both = { ...files(), [`${raw}/themes/evil/style.css`]: '.qs-store{--qs-bg:#000}' };
  const app = await sync({ files: both, stored: [{ id: 'clean', source: 'internal', proOnly: true, status: 'published' }, { id: 'evil', source: 'github' }] });
  const result = await app.mod.syncThemes();
  assert.deepEqual([...result.collided], []);
  assert.deepEqual([...result.synced].sort(), ['clean', 'evil']);
  assert.deepEqual([...result.replaced], ['clean']);
  const clean = app.writes.find((w) => w.where.id === 'clean');
  assert.equal(clean.update.source, 'github');
  assert.equal(clean.update.proOnly, true);
  assert.equal(clean.create.proOnly, false);
  assert.equal(app.writes.find((w) => w.where.id === 'evil').update.proOnly, false);
  assert.equal(app.deletes.length, 0);
  assert.equal(app.updates.length, 0);

  const managed = await sync({ files: files(), stored: [{ id: 'clean', source: 'internal', proOnly: false, premiumManaged: true }] });
  await managed.mod.syncThemes();
  assert.equal('proOnly' in managed.writes.find((w) => w.where.id === 'clean').update, false);

  const kept = await sync({ files: files(), stored: [{ id: 'nebula', source: 'internal', proOnly: true }, { id: 'obsidian', source: 'internal', proOnly: true }] });
  const third = await kept.mod.syncThemes();
  assert.deepEqual([...third.retired], []);
  assert.equal(kept.updates.length, 0);

  const legacy = await sync({ files: files(), stored: [{ id: 'clean', source: null }] });
  const second = await legacy.mod.syncThemes();
  assert.deepEqual([...second.collided], ['clean']);
  assert.equal(legacy.writes.length, 0);
});

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><defs><linearGradient id="g"><stop offset="0" stop-color="#000"/></linearGradient></defs><rect width="640" height="400" fill="url(#g)"/></svg>';
const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const V2 = (extra = {}) => JSON.stringify({ schemaVersion: 2, meta: { name: 'Neo', author: 'me', version: '2.0.0' }, layout: { hero: { style: 'split' } }, ...extra });

test('a v2 theme syncs with its validated definition and an svg preview', async () => {
  const app = await sync({ dirs: ['neo'], files: {
    [`${RAW}/themes/neo/theme.json`]: V2(),
    [`${RAW}/themes/neo/style.css`]: '.qs-store .qs-card:hover{border-color:red}',
    [`${RAW}/themes/neo/preview.svg`]: SVG,
    [`${RAW}/themes/neo/preview.png`]: PNG_BYTES,
  } });
  const result = await app.mod.syncThemes();
  assert.deepEqual([...result.synced], ['neo']);
  const fields = app.writes[0].update;
  assert.equal(fields.name, 'Neo');
  assert.equal(fields.author, 'me');
  assert.equal(fields.image, `${RAW}/themes/neo/preview.svg`);
  assert.equal(fields.data.version, '2.0.0');
  assert.equal(fields.data.definition.layout.hero.style, 'split');
  assert.equal(fields.data.definition.customCss, '.qs-store .qs-card:hover{border-color:red}');
  assert.ok(!app.net.calls.some((url) => url.endsWith('/preview.png')));
});

test('the png preview is used when there is no svg, and an unsafe preview is ignored', async () => {
  const png = await sync({ dirs: ['neo'], files: { [`${RAW}/themes/neo/theme.json`]: V2(), [`${RAW}/themes/neo/preview.png`]: PNG_BYTES } });
  await png.mod.syncThemes();
  assert.equal(png.writes[0].update.image, `${RAW}/themes/neo/preview.png`);

  for (const [file, body] of [
    ['preview.svg', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'],
    ['preview.svg', '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>'],
    ['preview.svg', '<svg xmlns="http://www.w3.org/2000/svg"><image href="https://evil.example/t.png"/></svg>'],
    ['preview.svg', '<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><div/></foreignObject></svg>'],
    ['preview.svg', '<!DOCTYPE svg [<!ENTITY x "y">]><svg xmlns="http://www.w3.org/2000/svg"></svg>'],
    ['preview.svg', '<html><body>not an svg</body></html>'],
    ['preview.svg', `${SVG}${' '.repeat(600 * 1024)}`],
    ['preview.png', '<svg xmlns="http://www.w3.org/2000/svg"></svg>'],
  ]) {
    const app = await sync({ dirs: ['neo'], files: { [`${RAW}/themes/neo/theme.json`]: V2(), [`${RAW}/themes/neo/${file}`]: body } });
    const result = await app.mod.syncThemes();
    assert.deepEqual([...result.synced], ['neo'], body.slice(0, 40));
    assert.equal(app.writes[0].update.image, null, body.slice(0, 40));
    assert.ok(result.problems.neo?.length, body.slice(0, 40));
  }
});

test('an invalid v2 theme is rejected with path and reason, never written', async () => {
  for (const [json, css, pattern] of [
    [V2({ script: 'alert(1)' }), null, /script: is not a known key/],
    [V2({ layout: { products: { columns: 9 } } }), null, /layout\.products\.columns/],
    [V2(), 'body{display:none}', /customCss/],
    [V2(), '.qs-store{background:url(https://evil.example/x)}', /url/],
    [V2({ customCss: '.qs-store{color:red}' }), '.qs-store{color:blue}', /keep only one/],
    ['[1,2]', null, /JSON object/],
  ]) {
    const files = { [`${RAW}/themes/neo/theme.json`]: json };
    if (css !== null) files[`${RAW}/themes/neo/style.css`] = css;
    const app = await sync({ dirs: ['neo'], files });
    const result = await app.mod.syncThemes();
    assert.deepEqual([...result.rejected], ['neo'], json);
    assert.equal(app.writes.length, 0);
    assert.ok(result.problems.neo.some((problem) => pattern.test(problem)), `${json} => ${result.problems.neo.join(' | ')}`);
  }
});

test('a theme that disappears from the repo is retired, never deleted', async () => {
  const stored = [
    { id: 'clean', source: 'github' },
    { id: 'gone', source: 'github', data: { author: 'x', css: '.qs-store{}' } },
    { id: 'old', source: 'github', data: { retired: true, retiredAt: '2026-01-01T00:00:00.000Z' } },
    { id: 'internal', source: 'internal' },
  ];
  const app = await sync({ files: files(), stored });
  const result = await app.mod.syncThemes();
  assert.deepEqual([...result.retired].sort(), ['gone', 'old']);
  assert.equal(app.deletes.length, 0);
  assert.equal(app.updates.length, 1);
  assert.equal(app.updates[0].where.id, 'gone');
  assert.equal(app.updates[0].data.data.retired, true);
  assert.equal(app.updates[0].data.data.author, 'x');
  assert.match(app.updates[0].data.data.retiredAt, /^\d{4}-\d{2}-\d{2}T/);
  const back = app.writes.find((write) => write.where.id === 'clean');
  assert.equal(back.update.data.retired, undefined);
});

test('a hidden or withdrawn theme that leaves the repo keeps the admin decision and is not resurrected when it comes back', async () => {
  const stored = [
    { id: 'clean', source: 'github', status: 'withdrawn' },
    { id: 'hidden-one', source: 'github', status: 'hidden', data: { author: 'x' } },
  ];
  const app = await sync({ files: files(), stored, dirs: [] });
  const result = await app.mod.syncThemes();
  assert.equal(result.retired.length, 0);
  assert.ok(app.updates.every((update) => update.data.status === undefined));
  assert.equal(app.updates.find((update) => update.where.id === 'hidden-one').data.data.removedFromRepo, true);
  assert.equal(app.updates.find((update) => update.where.id === 'hidden-one').data.data.retired, undefined);

  const back = await sync({ files: files(), stored, dirs: ['clean'] });
  await back.mod.syncThemes();
  const write = back.writes.find((entry) => entry.where.id === 'clean');
  assert.ok(write);
  assert.equal(write.update.status, undefined);

  const retiredBack = await sync({ files: files(), stored: [{ id: 'clean', source: 'github', status: 'retired', data: { retired: true } }], dirs: ['clean'] });
  await retiredBack.mod.syncThemes();
  assert.equal(retiredBack.writes.find((entry) => entry.where.id === 'clean').update.status, 'published');
});

test('sync reads every GitHub body through a streamed byte cap, also without content-length', async () => {
  const sync0 = await load('lib/theme-sync.js', { mocks: { '@/lib/prisma': { prisma: {} } } });
  let pulled = 0;
  const endless = new ReadableStream({
    pull(controller) {
      pulled++;
      controller.enqueue(new Uint8Array(64 * 1024));
      if (pulled > 400) controller.close();
    },
  });
  assert.equal(await sync0.readCapped(new Response(endless), 256 * 1024), null);
  assert.ok(pulled <= 6, `read ${pulled} chunks`);
  assert.equal(await sync0.readCapped(new Response('x'.repeat(10), { headers: { 'content-length': '999999999' } }), 1024), null);
  assert.equal(new TextDecoder().decode(await sync0.readCapped(new Response('hello'), 1024)), 'hello');

  const big = files();
  const raw = `https://raw.githubusercontent.com/quick-systems/quickshop-themes/${SHA}`;
  big[`${raw}/themes/clean/style.css`] = `.qs-store{--qs-bg:#111}${' '.repeat(300 * 1024)}`;
  big[`${raw}/themes/evil/theme.json`] = JSON.stringify({ name: 'Evil', pad: 'x'.repeat(300 * 1024) });
  const app = await sync({ files: big });
  const result = await app.mod.syncThemes();
  assert.equal(result.synced.length, 0);
  assert.deepEqual([...result.rejected].sort(), ['clean', 'evil']);
  assert.match(result.problems.clean.join(' '), /larger than 256 KB/);
  assert.match(result.problems.evil.join(' '), /larger than 256 KB/);
});

async function syncRoute({ secret = 'sync-secret-value', calls = [], sync = null } = {}) {
  const warnings = [];
  const forgotten = [];
  let compared = 0;
  const host = await import('node:crypto');
  const route = await load('app/api/themes/sync/route.js', {
    env: secret === null ? {} : { THEME_SYNC_SECRET: secret },
    globals: { console: { error() {}, log() {}, info() {}, warn: (message) => warnings.push(message) } },
    mocks: {
      'next/server': nextServer(),
      crypto: { default: { createHash: host.createHash, timingSafeEqual: (a, b) => { compared++; return host.timingSafeEqual(a, b); } } },
      '@/lib/theme-sync': { syncThemes: async () => { calls.push('sync'); return sync ? sync() : { synced: ['a'], commit: SHA }; } },
      '@/lib/theme-cache': { forgetThemeList: () => forgotten.push('list'), forgetThemePages: (slug) => forgotten.push(slug) },
    },
  });
  const request = (method, { url = 'http://localhost/api/themes/sync', headers = {} } = {}) => jsonRequest(url, { method, headers });
  return { route, request, warnings, calls, forgotten, get compared() { return compared; } };
}

test('a sync that finished expires the cached theme list and the pages of every theme it changed; a failed one keeps them', async () => {
  const headers = { authorization: 'Bearer sync-secret-value' };
  const done = await syncRoute({ sync: () => ({ synced: ['ink', 'aurora'], retired: ['old', 'ink'], rejected: ['bad'], commit: SHA }) });
  assert.equal((await done.route.POST(done.request('POST', { headers }))).status, 200);
  assert.deepEqual(done.forgotten, ['ink', 'aurora', 'old', 'list']);

  const failed = await syncRoute({ sync: () => { throw new Error('GitHub is down'); } });
  assert.equal((await failed.route.POST(failed.request('POST', { headers }))).status, 502);
  assert.deepEqual(failed.forgotten, []);

  const refused = await syncRoute();
  assert.equal((await refused.route.POST(refused.request('POST', { headers: { authorization: 'Bearer wrong' } }))).status, 401);
  assert.deepEqual(refused.forgotten, []);
});

test('forgetting the theme list expires the tag the homepage list is cached under, at once', async () => {
  const calls = [];
  let fail = false;
  const cache = await load('lib/theme-cache.js', { mocks: { 'next/cache': {
    revalidateTag: (...args) => { if (fail) throw new Error('outside a request'); calls.push(['tag', ...args]); },
    revalidatePath: (...args) => { if (fail) throw new Error('outside a request'); calls.push(['path', ...args]); },
  } } });
  assert.equal(cache.forgetThemeList(), true);
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [['tag', 'themes', { expire: 0 }], ['path', '/app/themes']]);

  calls.length = 0;
  cache.forgetThemePages('ink');
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [
    ['path', '/shop/theme-preview/live', 'layout'],
    ['path', '/shop/theme-preview/showcase', 'layout'],
    ['tag', 'themes', { expire: 0 }],
    ['path', '/app/themes'],
  ]);
  calls.length = 0;
  cache.forgetThemePages('../etc');
  assert.deepEqual(calls, []);
  fail = true;
  assert.equal(cache.forgetThemeList(), false);
  assert.doesNotThrow(() => cache.forgetThemePages('ink'));

  let cachedTags = null;
  await load('lib/homepage-themes.js', { mocks: {
    'next/cache': { unstable_cache: (fn, keys, options) => { cachedTags = options.tags; return fn; } },
    '@/lib/theme-cache': { THEME_LIST_TAG: cache.THEME_LIST_TAG },
    '@/lib/prisma': { prisma: {} },
  } });
  assert.deepEqual(JSON.parse(JSON.stringify(cachedTags)), [cache.THEME_LIST_TAG]);
});

test('a theme change reaches every cached live and showcase preview page, by the tags Next itself gives those pages', async () => {
  const require = createRequire(import.meta.url);
  const { getImplicitTags } = require('next/dist/server/lib/implicit-tags.js');
  const { NEXT_CACHE_IMPLICIT_TAG_ID } = require('next/dist/lib/constants.js');
  const paths = [];
  const cache = await load('lib/theme-cache.js', { mocks: { 'next/cache': { revalidateTag: () => {}, revalidatePath: (...args) => paths.push(args) } } });
  cache.forgetThemePages('ink');
  // revalidatePath(path, type) expires this one tag (next/dist/server/web/spec-extension/revalidate.js).
  const expired = new Set(paths.map(([path, type]) => `${NEXT_CACHE_IMPLICIT_TAG_ID}${path}${type ? `${path.endsWith('/') ? '' : '/'}${type}` : ''}`));
  for (const [page, pathname] of [
    ['/shop/theme-preview/live/[id]/page', '/shop/theme-preview/live/ink'],
    ['/shop/theme-preview/live/[id]/[palette]/page', '/shop/theme-preview/live/ink/sepia'],
    ['/shop/theme-preview/showcase/[locale]/[id]/page', '/shop/theme-preview/showcase/pl/ink'],
    ['/shop/theme-preview/showcase/[locale]/[id]/[palette]/page', '/shop/theme-preview/showcase/en/ink/riso'],
  ]) {
    const { tags } = await getImplicitTags(page, pathname);
    assert.ok(tags.some((tag) => expired.has(tag)), `${pathname} would keep serving its cached copy`);
  }
});

test('the sync route takes POST with a Bearer secret compared in constant time', async () => {
  const app = await syncRoute();
  const good = await app.route.POST(app.request('POST', { headers: { authorization: 'Bearer sync-secret-value' } }));
  assert.equal(good.status, 200);
  assert.deepEqual((await good.json()).synced, ['a']);
  assert.equal(app.compared, 1);
  for (const headers of [{ authorization: 'Bearer wrong' }, { authorization: 'Bearer sync-secret-valuE' }, { authorization: 'sync-secret-value' }, {}]) {
    assert.equal((await app.route.POST(app.request('POST', { headers }))).status, 401, JSON.stringify(headers));
  }
  assert.equal((await app.route.POST(app.request('POST', { url: 'http://localhost/api/themes/sync?key=sync-secret-value' }))).status, 401);
  assert.deepEqual(app.calls, ['sync']);
  assert.equal(app.warnings.length, 0);

  const unset = await syncRoute({ secret: null });
  assert.equal((await unset.route.POST(unset.request('POST', { headers: { authorization: 'Bearer ' } }))).status, 401);
  assert.equal((await unset.route.GET(unset.request('GET', { url: 'http://localhost/api/themes/sync?key=' }))).status, 401);
  assert.deepEqual(unset.calls, []);
});

test('the deprecated GET with ?key= still works and warns once', async () => {
  const app = await syncRoute();
  assert.equal((await app.route.GET(app.request('GET', { url: 'http://localhost/api/themes/sync?key=nope' }))).status, 401);
  assert.equal((await app.route.GET(app.request('GET', { url: 'http://localhost/api/themes/sync?key=sync-secret-value' }))).status, 200);
  assert.equal((await app.route.GET(app.request('GET', { headers: { authorization: 'Bearer sync-secret-value' } }))).status, 200);
  assert.equal(app.warnings.length, 1);
  assert.match(app.warnings[0], /deprecated/);
  assert.deepEqual(app.calls, ['sync', 'sync']);
});

test('the themes repo validator vendors the exact theme modules and rejects what the server rejects', async () => {
  const { readFile, mkdtemp, mkdir, writeFile, cp, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { execFile } = await import('node:child_process');
  const repo = new URL('../../quickshop-themes/', import.meta.url);
  for (const name of ['theme-contract', 'theme-css', 'theme-schema']) {
    const source = (await readFile(new URL(`../src/lib/${name}.js`, import.meta.url), 'utf8')).replace(/from "@\/lib\/(theme-[a-z]+)"/g, 'from "./$1.mjs"');
    assert.equal(await readFile(new URL(`.github/scripts/vendor/${name}.mjs`, repo), 'utf8'), source, name);
  }
  const owners = await readFile(new URL('.github/CODEOWNERS', repo), 'utf8');
  assert.match(owners, /^\/\.github\/ @\S+/m);

  const dir = await mkdtemp(join(tmpdir(), 'qs-validator-'));
  try {
    await cp(new URL('.github/scripts', repo), join(dir, '.github/scripts'), { recursive: true });
    const theme = join(dir, 'themes/evil');
    await mkdir(join(theme, 'previews'), { recursive: true });
    await writeFile(join(theme, 'theme.json'), JSON.stringify({ schemaVersion: 2, meta: { name: 'Evil', author: 'x', version: '1.0.0' }, tokens: { bogus: 1, colors: { bg: 'red;}' } } }));
    await writeFile(join(theme, 'style.css'), '.qs-store .qs-card{position:fixed;z-index:999999}\n.qs-store .qs-footer a{display:none}\n.qs-storeX{color:red}\n');
    await writeFile(join(theme, 'preview.svg'), '<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    const out = await new Promise((resolve) => execFile(process.execPath, [join(dir, '.github/scripts/validate-themes.mjs')], (error, stdout) => resolve({ code: error?.code ?? 0, stdout })));
    assert.equal(out.code, 1);
    for (const pattern of [/tokens\.bogus/, /tokens\.colors\.bg/, /fixed/, /z-index/, /protected element \.qs-footer/, /\.qs-storeX/]) assert.match(out.stdout, pattern);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
