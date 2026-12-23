import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import { test } from 'node:test';

import { jsonRequest, load, nextServer } from './helpers/load.mjs';

const previews = await load('lib/theme-previews.js');
const script = await import('../scripts/theme-previews.mjs');
const host = (value) => JSON.parse(JSON.stringify(value));

const SHA = 'c'.repeat(40);
const REPO = 'quick-systems/quickshop-themes';
const RAW = `https://raw.githubusercontent.com/${REPO}/${SHA}`;

function png(width, height, extra = 0) {
  const bytes = new Uint8Array(33 + extra);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes;
}

const V2 = JSON.stringify({ schemaVersion: 2, meta: { name: 'Neo', author: 'me', version: '1.0.0' } });
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="640" height="400" fill="#000"/></svg>';
const blob = (path, size = 1000) => ({ path, type: 'blob', size });

async function sync({ tree, files, treeStatus = 200, stored = [] }) {
  const calls = [];
  const writes = [];
  const fetch = async (url) => {
    const href = String(url);
    calls.push(href);
    if (href.endsWith('/commits/main')) return Response.json({ sha: SHA });
    if (href.includes('/contents/themes?ref=')) return Response.json([{ type: 'dir', name: 'neo' }]);
    if (href.includes('/git/trees/')) return treeStatus === 200 ? Response.json({ sha: SHA, tree, truncated: false }) : new Response('no', { status: treeStatus });
    const body = files[href];
    return body === undefined ? new Response('missing', { status: 404 }) : new Response(body);
  };
  const prisma = {
    theme: {
      findMany: async ({ where }) => (where.id.in ? stored.filter((row) => where.id.in.includes(row.id)) : []),
      upsert: async (args) => { writes.push(args); },
      update: async () => {},
    },
    themeSlug: { findMany: async () => [] },
  };
  const mod = await load('lib/theme-sync.js', { mocks: { '@/lib/prisma': { prisma } }, globals: { fetch } });
  const result = await mod.syncThemes();
  return { result, calls, writes };
}

test('the preview scenes and file names are fixed and ordered', () => {
  assert.deepEqual(host(previews.PREVIEW_SCENES.map((scene) => scene.id)), ['hero', 'catalog', 'motd', 'checkout', 'mobile']);
  assert.deepEqual(host(previews.PREVIEW_SCENES.map((scene) => scene.viewport)), [
    { width: 1440, height: 900 }, { width: 1440, height: 900 }, { width: 1440, height: 900 }, { width: 1440, height: 900 }, { width: 390, height: 844 },
  ]);
  assert.equal(previews.MIN_PREVIEWS, 3);
  assert.equal(previews.MAX_PREVIEWS, 5);
  assert.deepEqual([0, 1, 2, 3, 4].map(previews.previewFileName), ['01.png', '02.png', '03.png', '04.png', '05.png']);
  assert.throws(() => previews.previewFileName(5), /out of range/);
  assert.throws(() => previews.previewFileName(-1), /out of range/);
  assert.equal(previews.previewPath('aurora', 2), 'themes/aurora/previews/03.png');
  assert.throws(() => previews.previewPath('../x', 0), /invalid theme slug/);
  assert.equal(previews.sceneForFile('04.png').id, 'checkout');
  assert.equal(previews.sceneForFile('06.png'), null);
  assert.equal(previews.sceneForFile('1.png'), null);
  assert.ok(Object.isFrozen(previews.PREVIEW_SCENES) && Object.isFrozen(previews.PREVIEW_SCENES[0]));
});

test('png checks read the real header and reject odd sizes', () => {
  assert.deepEqual(host(previews.pngSize(png(1440, 900))), { width: 1440, height: 900 });
  assert.equal(previews.pngSize(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>')), null);
  const noHeader = png(1440, 900);
  noHeader[12] = 0x41;
  assert.equal(previews.pngSize(noHeader), null);
  assert.equal(previews.checkPreviewPng(png(1440, 900)).ok, true);
  assert.match(previews.checkPreviewPng(png(1440, 100)).problem, /dimensions/);
  assert.match(previews.checkPreviewPng(png(9000, 900)).problem, /dimensions/);
  assert.match(previews.checkPreviewPng(png(1440, 900, 1024 * 1024)).problem, /1 MB/);
  assert.match(previews.checkPreviewPng(new Uint8Array(40)).problem, /not a PNG/);
});

test('the previews folder listing needs 3 to 5 files named 01.png onwards without gaps', () => {
  const tree = (names, slug = 'neo') => names.map((name) => blob(`themes/${slug}/previews/${name}`));
  assert.deepEqual(host(previews.previewFilesFromTree(tree(['01.png', '02.png', '03.png']), 'neo')), { files: ['01.png', '02.png', '03.png'], problem: null });
  assert.deepEqual(host(previews.previewFilesFromTree(tree(['05.png', '03.png', '01.png', '02.png', '04.png']), 'neo')).files, ['01.png', '02.png', '03.png', '04.png', '05.png']);
  assert.deepEqual(host(previews.previewFilesFromTree(tree(['cover.png', 'manifest.json', '01.png', '02.png', '03.png', '04.png', '05.png', 'palettes/dusk.png']), 'neo')), { files: ['01.png', '02.png', '03.png', '04.png', '05.png'], problem: null });
  assert.deepEqual(host(previews.previewFilesFromTree([], 'neo')), { files: [], problem: null });
  assert.deepEqual(host(previews.previewFilesFromTree(tree(['01.png'], 'other'), 'neo')), { files: [], problem: null });
  assert.match(previews.previewFilesFromTree(tree(['01.png', '02.png']), 'neo').problem, /3 to 5/);
  assert.match(previews.previewFilesFromTree(tree(['01.png', '02.png', '04.png']), 'neo').problem, /without gaps/);
  assert.match(previews.previewFilesFromTree(tree(['01.png', '02.png', '03.png', 'x.gif']), 'neo').problem, /01\.png to 05\.png/);
  assert.match(previews.previewFilesFromTree(tree(['01.png', '02.png', '03.png', '06.png']), 'neo').problem, /01\.png to 05\.png/);
  assert.deepEqual(host(previews.previewFilesFromTree([{ path: 'themes/neo/previews/01.png', type: 'tree' }], 'neo')).files, []);
  assert.deepEqual(host(previews.previewFilesFromTree(tree(['01.png']), '../neo')).files, []);
});

test('public previews keep only known scenes with raw GitHub URLs', () => {
  const list = previews.publicPreviews([
    { scene: 'hero', file: '01.png', url: `${RAW}/themes/neo/previews/01.png`, width: 1440, height: 900 },
    { scene: 'evil', url: `${RAW}/themes/neo/previews/02.png` },
    { scene: 'catalog', url: 'javascript:alert(1)' },
    { scene: 'motd', url: 'https://evil.example/x.png' },
    { scene: 'checkout', url: `${RAW}/themes/neo/previews/04.png" onerror="x` },
    null,
    { scene: 'hero', url: `${RAW}/themes/neo/previews/01.png` },
    { scene: 'mobile', url: `${RAW}/themes/neo/previews/05.png`, width: '780' },
  ]);
  assert.deepEqual(host(list), [
    { scene: 'hero', label: 'Header and hero', url: `${RAW}/themes/neo/previews/01.png`, width: 1440, height: 900 },
    { scene: 'mobile', label: 'Mobile home', url: `${RAW}/themes/neo/previews/05.png`, width: null, height: null },
  ]);
  assert.deepEqual(host(previews.publicPreviews(undefined)), []);
  assert.deepEqual(host(previews.publicPreviews('x')), []);
});

test('a sync stores up to five validated previews at the pinned commit and uses the first as cover', async () => {
  const names = ['01.png', '02.png', '03.png', '04.png', '05.png'];
  const files = { [`${RAW}/themes/neo/theme.json`]: V2, [`${RAW}/themes/neo/preview.svg`]: SVG };
  names.forEach((name, index) => { files[`${RAW}/themes/neo/previews/${name}`] = index === 4 ? png(780, 1688) : png(1440, 900); });
  const tree = [blob('themes/neo/theme.json'), ...names.map((name) => blob(`themes/neo/previews/${name}`)), blob('README.md')];
  const app = await sync({ tree, files });
  assert.deepEqual([...app.result.synced], ['neo']);
  assert.equal(app.result.problems.neo, undefined);
  const fields = app.writes[0].update;
  assert.equal(fields.image, `${RAW}/themes/neo/previews/01.png`);
  assert.deepEqual(host(fields.data.previews), names.map((name, index) => ({
    scene: previews.PREVIEW_SCENES[index].id,
    file: name,
    url: `${RAW}/themes/neo/previews/${name}`,
    width: index === 4 ? 780 : 1440,
    height: index === 4 ? 1688 : 900,
  })));
  assert.equal(app.calls.filter((url) => url.includes('/git/trees/')).length, 1);
  assert.ok(app.calls.some((url) => url === `https://api.github.com/repos/${REPO}/git/trees/${SHA}?recursive=1`));
  assert.ok(!app.calls.some((url) => url.endsWith('/preview.svg')));
  for (const url of app.calls.slice(1)) assert.ok(url.includes(SHA), url);
});

test('a broken previews folder is ignored with a problem and the legacy preview is kept', async () => {
  const base = { [`${RAW}/themes/neo/theme.json`]: V2, [`${RAW}/themes/neo/preview.svg`]: SVG };
  const three = ['01.png', '02.png', '03.png'];
  const cases = [
    ['not a png', { '02.png': new TextEncoder().encode('<html>') }, three, /not a PNG/],
    ['too large', { '03.png': png(1440, 900, 1024 * 1024) }, three, /1 MB/],
    ['tiny', { '01.png': png(10, 10) }, three, /dimensions/],
    ['missing file', { '03.png': undefined }, three, /could not be fetched \(404\)/],
    ['too few', {}, ['01.png', '02.png'], /3 to 5/],
    ['gap', {}, ['01.png', '02.png', '04.png'], /without gaps/],
  ];
  for (const [label, overrides, listed, pattern] of cases) {
    const files = { ...base };
    for (const name of listed) files[`${RAW}/themes/neo/previews/${name}`] = png(1440, 900);
    for (const [name, body] of Object.entries(overrides)) {
      if (body === undefined) delete files[`${RAW}/themes/neo/previews/${name}`];
      else files[`${RAW}/themes/neo/previews/${name}`] = body;
    }
    const app = await sync({ tree: listed.map((name) => blob(`themes/neo/previews/${name}`)), files });
    assert.deepEqual([...app.result.synced], ['neo'], label);
    assert.deepEqual(host(app.writes[0].update.data.previews), [], label);
    assert.equal(app.writes[0].update.image, `${RAW}/themes/neo/preview.svg`, label);
    assert.ok(app.result.problems.neo.some((problem) => pattern.test(problem)), `${label}: ${app.result.problems.neo}`);
  }

  const noTree = await sync({ tree: [], files: base, treeStatus: 403 });
  assert.deepEqual([...noTree.result.synced], ['neo']);
  assert.equal(noTree.writes[0].update.image, `${RAW}/themes/neo/preview.svg`);
  assert.deepEqual(host(noTree.writes[0].update.data.previews), []);
});

test('the themes API returns previews for every listed theme, also when a Pro theme is locked', async () => {
  const shot = (scene, n) => ({ scene, file: `0${n}.png`, url: `${RAW}/themes/pro/previews/0${n}.png`, width: 1440, height: 900 });
  const rows = {
    pro: { id: 'pro', name: 'Pro', author: 'x', image: `${RAW}/themes/pro/previews/01.png`, proOnly: true, status: 'published', visibility: 'public', data: { schemaVersion: 2, author: 'x', version: '1.0.0', description: 'Pro', tags: [], definition: { customCss: '.qs-store .qs-btn{color:gold}' }, previews: [shot('hero', 1), shot('catalog', 2), shot('motd', 3)] } },
    old: { id: 'old', name: 'Old', author: 'y', image: null, proOnly: false, status: 'published', visibility: 'public', data: { author: 'y', css: '.qs-store{}' } },
  };
  const routes = async (accountType) => {
    const prisma = {
      theme: { findMany: async () => Object.values(rows), findUnique: async ({ where }) => rows[where.id] ?? null },
      shop: { findMany: async () => [], count: async () => 0 },
    };
    const api = {
      requireUser: async () => ({ user: { id: 'u1', accountType } }),
      ok: (data, init) => Response.json({ error: false, ...data }, init),
      fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
    };
    const mocks = { 'next/server': nextServer(), '@/lib/prisma': { prisma }, '@/lib/api': api };
    return {
      list: await load('app/api/themes/route.js', { mocks }),
      one: await load('app/api/themes/[id]/route.js', { mocks }),
    };
  };
  const basic = await routes('BASIC');
  const { themes } = await (await basic.list.GET()).json();
  const pro = themes.find((theme) => theme.id === 'pro');
  assert.equal(pro.locked, true);
  assert.deepEqual(pro.previews, [
    { scene: 'hero', label: 'Header and hero', url: `${RAW}/themes/pro/previews/01.png`, width: 1440, height: 900 },
    { scene: 'catalog', label: 'Product grid with a hovered card', url: `${RAW}/themes/pro/previews/02.png`, width: 1440, height: 900 },
    { scene: 'motd', label: 'Message of the day and categories', url: `${RAW}/themes/pro/previews/03.png`, width: 1440, height: 900 },
  ]);
  assert.equal(pro.image, `${RAW}/themes/pro/previews/01.png`);
  assert.equal(pro.data.previews, undefined);
  assert.ok(!JSON.stringify(pro).includes('gold'));
  assert.deepEqual(themes.find((theme) => theme.id === 'old').previews, []);

  const single = await (await basic.one.GET(jsonRequest('http://localhost/api/themes/pro', { method: 'GET' }), { params: Promise.resolve({ id: 'pro' }) })).json();
  assert.equal(single.theme.previews.length, 3);
  assert.ok(!JSON.stringify(single).includes('gold'));

  const paid = await routes('PRO');
  const full = (await (await paid.list.GET()).json()).themes.find((theme) => theme.id === 'pro');
  assert.equal(full.locked, false);
  assert.equal(full.previews.length, 3);
});

test('the capture route is off unless THEME_PREVIEW_DIR is an absolute local folder', async () => {
  const capture = await load('lib/theme-capture.js');
  assert.equal(capture.captureThemesDir({}), null);
  assert.equal(capture.captureThemesDir({ THEME_PREVIEW_DIR: 'themes' }), null);
  assert.equal(capture.captureThemesDir({ THEME_PREVIEW_DIR: '/srv/themes', VERCEL: '1' }), null);
  assert.equal(capture.captureThemesDir({ THEME_PREVIEW_DIR: '/srv/themes', VERCEL_ENV: 'preview' }), null);
  assert.equal(capture.captureThemesDir({ THEME_PREVIEW_DIR: ' /srv/themes ' }), '/srv/themes');
  assert.equal(capture.captureThemesDir({ THEME_PREVIEW_DIR: '/srv/themes', NODE_ENV: 'production' }), null);
  assert.equal(capture.captureThemesDir({ THEME_PREVIEW_DIR: '/srv/themes', NODE_ENV: 'development' }), '/srv/themes');
  for (const slug of ['../etc', 'a/b', '', 'UP', '.hidden', 'a'.repeat(65)]) assert.equal(capture.validCaptureSlug(slug), false, slug);
  assert.equal(capture.validCaptureSlug('neon'), true);
  assert.equal(capture.stillFlag('1'), true);
  assert.equal(capture.stillFlag(undefined), false);

  const disk = {
    '/t/neo/theme.json': V2,
    '/t/neo/style.css': '.qs-store .qs-card{border-color:red}',
    '/t/bad/theme.json': JSON.stringify({ schemaVersion: 2, meta: { name: 'Bad' }, layout: { products: { columns: 9 } } }),
    '/t/evil/theme.json': V2,
    '/t/evil/style.css': '.qs-store{background:url(https://evil.example/x)}',
    '/t/old/theme.json': JSON.stringify({ name: 'Old', author: 'me' }),
    '/t/old/style.css': '.qs-store{--qs-bg:#111}',
  };
  const reads = [];
  const read = async (file) => {
    reads.push(file);
    if (Object.hasOwn(disk, file)) return disk[file];
    throw Object.assign(new Error('missing'), { code: 'ENOENT' });
  };
  const ok = await capture.loadCaptureTheme('/t', 'neo', { read });
  assert.equal(ok.ok, true);
  assert.equal(ok.theme.customCss, '.qs-store .qs-card{border-color:red}');
  assert.match((await capture.loadCaptureTheme('/t', 'bad', { read })).errors.join(' '), /layout\.products\.columns/);
  assert.equal((await capture.loadCaptureTheme('/t', 'evil', { read })).ok, false);
  assert.equal((await capture.loadCaptureTheme('/t', 'old', { read })).ok, true);
  assert.deepEqual(host(await capture.loadCaptureTheme('/t', 'none', { read })), { ok: false, errors: ['theme.json is missing'] });
  const before = reads.length;
  assert.equal((await capture.loadCaptureTheme('/t', '../neo', { read })).ok, false);
  assert.equal(reads.length, before);

  const page = await readFile(new URL('../src/app/shop/theme-preview/capture/[slug]/page.js', import.meta.url), 'utf8');
  assert.match(page, /if \(!dir\) notFound\(\);/);
  // Demo data only: the sample is the fixed preview store, at most trimmed (?items) or without its logo (?logo=0).
  assert.match(page, /sample=\{captureSample\(query\)\}/);
  assert.match(page, /const sample = previewSample\(\);/);
  assert.doesNotMatch(page, /prisma|dangerouslySetInnerHTML|getServerSession/);
});

test('the preview script helpers are pure and refuse remote targets', () => {
  assert.deepEqual(script.scenePlan().map((scene) => `${scene.number}:${scene.file}:${scene.id}`), ['1:01.png:hero', '2:02.png:catalog', '3:03.png:motd', '4:04.png:checkout', '5:05.png:mobile']);
  assert.deepEqual(script.scenePlan([2, 5]).map((scene) => scene.file), ['02.png', '05.png']);
  assert.equal(script.outputFile('/x/themes', 'neon', 4), '/x/themes/neon/previews/04.png');
  assert.throws(() => script.outputFile('/x/themes', '../neon', 1));
  assert.equal(script.captureUrl('http://127.0.0.1:3201', 'neon'), 'http://127.0.0.1:3201/shop/theme-preview/capture/neon?still=1');
  assert.throws(() => script.captureUrl('http://127.0.0.1:3201', 'a/b'));

  const parsed = script.parseArgs(['--base', 'http://localhost:3201/x', '--themes', '../t', '--only', 'neon, ink', '--scenes', '5,1,1']);
  assert.equal(parsed.base, 'http://localhost:3201');
  assert.deepEqual(parsed.only, ['neon', 'ink']);
  assert.deepEqual(parsed.scenes, [1, 5]);
  assert.equal(parsed.cover, false);
  assert.deepEqual(script.parseArgs(['--base', 'http://127.0.0.1:1', '--themes', 't']).scenes, [1, 2, 3, 4, 5]);
  assert.equal(script.parseArgs(['--help']).help, true);
  for (const argv of [
    ['--themes', 't'],
    ['--base', 'https://quickshop.kotelek.dev', '--themes', 't'],
    ['--base', 'file:///etc/passwd', '--themes', 't'],
    ['--base', 'http://localhost:1'],
    ['--base', 'http://localhost:1', '--themes', 't', '--only', '../x'],
    ['--base', 'http://localhost:1', '--themes', 't', '--scenes', '0'],
    ['--base', 'http://localhost:1', '--themes', 't', '--scenes', '6'],
    ['--base', 'http://localhost:1', '--themes', 't', '--what'],
    ['--base'],
  ]) assert.throws(() => script.parseArgs(argv), undefined, argv.join(' '));

  const head = script.headPng('Steve');
  assert.deepEqual(host(previews.pngSize(head)), { width: 8, height: 8 });
  assert.deepEqual(script.headPng('Steve'), head);
  assert.notDeepEqual(script.headPng('Alex'), head);
});

test('the generated cover svg is a plain image that the sync accepts', async () => {
  const sync = await load('lib/theme-sync.js', { mocks: { '@/lib/prisma': { prisma: {} } } });
  const svg = script.coverSvg({ meta: { name: 'Neon <Arcade> & "x"' }, tokens: { colors: { bg: '#000', accent: 'url(javascript:alert(1))' } }, layout: { hero: { style: 'banner' }, header: { style: 'classic' }, products: { columns: 4 } } });
  assert.equal(sync.isSafeSvg(svg), true);
  assert.ok(svg.includes('Neon &lt;Arcade&gt; &amp; &quot;x&quot;'));
  assert.ok(!svg.includes('javascript'));
  for (const hero of ['gradient', 'minimal', 'split']) assert.equal(sync.isSafeSvg(script.coverSvg({ layout: { hero: { style: hero } } })), true);
});

const THEMES_DIR = new URL('../../quickshop-themes/themes/', import.meta.url);

async function bundledThemes(t) {
  try {
    return (await readdir(THEMES_DIR)).filter((name) => /^[a-z0-9][a-z0-9_-]*$/.test(name)).sort();
  } catch {
    t.skip('quickshop-themes is not checked out next to quickshop');
    return null;
  }
}

test('every bundled theme ships 3 to 5 valid previews and a safe cover svg', async (t) => {
  const names = await bundledThemes(t);
  if (!names) return;
  assert.ok(names.length >= 10, `${names.length} themes`);
  const sync = await load('lib/theme-sync.js', { mocks: { '@/lib/prisma': { prisma: {} } } });
  for (const name of names) {
    const files = (await readdir(new URL(`${name}/previews/`, THEMES_DIR), { withFileTypes: true })).filter((entry) => entry.isFile() && !entry.name.startsWith('.')).map((entry) => entry.name).sort();
    const tree = files.map((file) => blob(`themes/${name}/previews/${file}`));
    const listed = previews.previewFilesFromTree(tree, name);
    assert.equal(listed.problem, null, name);
    assert.ok(listed.files.length >= 3, name);
    for (const [index, file] of listed.files.entries()) {
      const bytes = new Uint8Array(await readFile(new URL(`${name}/previews/${file}`, THEMES_DIR)));
      const checked = previews.checkPreviewPng(bytes, file);
      assert.equal(checked.ok, true, `${name}/${file}: ${checked.problem}`);
      const scene = previews.PREVIEW_SCENES[index];
      assert.deepEqual(host(checked.size), { width: scene.viewport.width * scene.scale, height: scene.viewport.height * scene.scale }, `${name}/${file}`);
    }
    const svg = await readFile(new URL(`${name}/preview.svg`, THEMES_DIR), 'utf8');
    assert.ok((await stat(new URL(`${name}/preview.svg`, THEMES_DIR))).size <= 512 * 1024, name);
    assert.equal(sync.isSafeSvg(svg), true, `${name}/preview.svg`);
  }
});

test('every bundled theme meets WCAG AA for text and buttons and has its own layout', async (t) => {
  const names = await bundledThemes(t);
  if (!names) return;
  const schema = await load('lib/theme-schema.js');
  const contrast = await load('lib/color-contrast.js');
  const signatures = new Map();
  for (const name of names) {
    const meta = JSON.parse(await readFile(new URL(`${name}/theme.json`, THEMES_DIR), 'utf8'));
    const css = await readFile(new URL(`${name}/style.css`, THEMES_DIR), 'utf8').catch(() => null);
    const result = schema.validateTheme(css === null ? meta : { ...meta, customCss: css });
    assert.equal(result.ok, true, name);
    const colors = result.theme.tokens.colors;
    assert.deepEqual(host(contrast.contrastWarnings(colors)), [], name);
    const ratio = (fg, bg) => contrast.contrastRatio(colors[fg], colors[bg], colors.bg);
    assert.ok(ratio('fg', 'bg') >= 4.5, `${name} text on background`);
    assert.ok(ratio('fg', 'card') >= 4.5, `${name} text on cards`);
    assert.ok(ratio('muted', 'card') >= 4.5, `${name} muted text on cards`);
    assert.ok(ratio('accentFg', 'accent') >= 4.5, `${name} button text`);
    assert.ok(ratio('danger', 'card') >= 4.5, `${name} error text`);
    if (result.theme.components.button.variant === 'outline') assert.ok(ratio('accent2', 'card') >= 4.5, `${name} outline buttons`);
    const { layout, components } = result.theme;
    const signature = JSON.stringify([layout.header, layout.hero, layout.products, layout.navigation, layout.footer, components.button, components.productCard, components.input]);
    assert.ok(!signatures.has(signature), `${name} has the same layout as ${signatures.get(signature)}`);
    signatures.set(signature, name);
  }
});

test('bundled theme slugs are reserved for submissions', async (t) => {
  const names = await bundledThemes(t);
  if (!names) return;
  const submissions = await load('lib/theme-submissions.js');
  for (const name of names) assert.equal(submissions.reservedSlug(name), true, name);
  assert.equal(submissions.reservedSlug('my-own-theme'), false);
});
