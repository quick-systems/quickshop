import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';

import { bridge, closePrisma, dbSkip, dropUsers, makeShop, makeUser, testPrisma, uid } from './helpers/db.mjs';
import { jsonRequest, jsxRuntime, load, nextServer } from './helpers/load.mjs';

const schema = await load('lib/theme-schema.js');
const css = await load('lib/theme-css.js');
const protect = await load('lib/storefront-protect.js');
const look = await load('lib/storefront-theme.js');
const plain = (value) => JSON.parse(JSON.stringify(value));
const sha = (text) => createHash('sha256').update(text).digest('hex');

const LIGHT = { id: 'daybreak', name: 'Daybreak', scheme: 'light', colors: { bg: '#f7f7fa', fg: '#14141a', muted: '#55555f', card: '#ffffff', border: 'rgba(20,20,26,.12)' } };
const EMBER = { id: 'ember', name: 'Ember', scheme: 'dark', colors: { accent: '#e8590c', accent2: '#ff922b' } };
const PALETTE_THEME = {
  schemaVersion: 2,
  meta: { name: 'Palette test', author: 'me', version: '1.0.0' },
  tokens: { colors: { bg: '#0a0e1a', fg: '#eaf0ff', accent: '#3b5bdb', accent2: '#748ffc' }, palette: { name: 'Midnight', scheme: 'dark' } },
  layout: { header: { style: 'classic' }, products: { layout: 'feature' } },
  palettes: [LIGHT, EMBER],
};

const valid = (input) => {
  const result = schema.validateTheme(input);
  assert.ok(result.ok, JSON.stringify(result.errors));
  return result.theme;
};

const errorsOf = (input) => schema.validateTheme(input).errors.map((error) => `${error.path}: ${error.message}`);

test('palettes are optional, validated strictly and keep the default palette in tokens.colors', () => {
  const theme = valid(PALETTE_THEME);
  assert.deepEqual(plain(theme.palettes), [LIGHT, EMBER]);
  assert.deepEqual(plain(theme.tokens.palette), { name: 'Midnight', scheme: 'dark' });
  assert.equal(valid({ schemaVersion: 2, meta: { name: 'Plain' } }).palettes, undefined);

  const base = { schemaVersion: 2, meta: { name: 'x' } };
  const cases = [
    [{ palettes: [] }, /palettes: must have 1 to 6 entries/],
    [{ palettes: Array.from({ length: 7 }, (_, i) => ({ ...LIGHT, id: `p${i}` })) }, /palettes: must have 1 to 6 entries/],
    [{ palettes: [{ ...LIGHT, id: 'default' }] }, /palettes\[0\]\.id: "default" is reserved/],
    [{ palettes: [LIGHT, { ...EMBER, id: 'daybreak' }] }, /palettes\[1\]\.id: is listed twice/],
    [{ palettes: [{ ...LIGHT, id: 'Bad_Id' }] }, /palettes\[0\]\.id: must be lowercase/],
    [{ palettes: [{ ...LIGHT, scheme: 'dim' }] }, /palettes\[0\]\.scheme: must be one of/],
    [{ palettes: [{ id: 'x', name: 'X', colors: {} }] }, /palettes\[0\]\.scheme: is required/],
    [{ palettes: [{ ...LIGHT, colors: { bg: 'url(https://evil.example)' } }] }, /palettes\[0\]\.colors\.bg: must be a hex/],
    [{ palettes: [{ ...LIGHT, colors: { glow: '#fff' } }] }, /palettes\[0\]\.colors\.glow: is not a known key/],
    [{ palettes: [{ ...LIGHT, extra: 1 }] }, /palettes\[0\]\.extra: is not a known key/],
    [{ palettes: [{ ...LIGHT, name: '<b>' }] }, /palettes\[0\]\.name: contains characters/],
    [{ tokens: { palette: { scheme: 'sepia' } } }, /tokens\.palette\.scheme/],
    [{ tokens: { typography: { headingFamily: 'comic' } } }, /tokens\.typography\.headingFamily/],
    [{ tokens: { motion: { level: 'wild' } } }, /tokens\.motion\.level/],
    [{ layout: { products: { layout: 'masonry' } } }, /layout\.products\.layout/],
    [{ layout: { hero: { style: 'video' } } }, /layout\.hero\.style/],
    [{ activePalette: { id: 'x' } }, /activePalette: is not a known key/],
  ];
  for (const [extra, pattern] of cases) assert.ok(errorsOf({ ...base, ...extra }).some((line) => pattern.test(line)), `${JSON.stringify(extra).slice(0, 80)} => ${errorsOf({ ...base, ...extra }).join(' | ')}`);

  const rich = valid({
    ...base,
    tokens: { colors: { elevated: '#1c1c24', focus: '#ffd43b' }, typography: { family: 'grotesk', headingFamily: 'editorial' }, motion: { level: 'lively' } },
    layout: { header: { style: 'bar' }, hero: { style: 'poster' }, products: { layout: 'list' } },
    responsive: { mobile: { headerStyle: 'bar' } },
  });
  assert.equal(rich.tokens.colors.elevated, '#1c1c24');
  assert.equal(valid({ ...base, layout: { hero: { style: 'none' } } }).layout.hero.style, 'none');
});

test('partial palettes fall back to the default palette, then to the platform defaults, and derived colors follow their base', () => {
  const theme = valid({ ...PALETTE_THEME, tokens: { ...PALETTE_THEME.tokens, colors: { ...PALETTE_THEME.tokens.colors, elevated: '#111a33' } } });
  const [first, light, ember] = schema.themePalettes(theme);
  assert.equal(first.id, 'default');
  assert.equal(first.name, 'Midnight');
  assert.equal(first.colors.elevated, '#111a33');
  assert.equal(first.colors.focus, '#748ffc');
  assert.equal(light.colors.bg, '#f7f7fa');
  assert.equal(light.colors.accent, '#3b5bdb');
  assert.equal(light.colors.success, '#22c55e');
  assert.equal(light.colors.elevated, '#ffffff');
  assert.equal(ember.colors.bg, '#0a0e1a');
  assert.equal(ember.colors.elevated, '#111a33');
  assert.equal(ember.colors.focus, '#ff922b');
  assert.deepEqual(plain(schema.paletteSummary(theme).map((item) => item.id)), ['default', 'daybreak', 'ember']);
  assert.equal(schema.resolvePalette(theme, 'nope').id, 'default');
  assert.equal(schema.hasPalette(theme, 'ember'), true);
  assert.equal(schema.hasPalette(theme, 'default'), false);
  assert.equal(schema.hasPalette(theme, 'nope'), false);
});

test('a palette only changes CSS variables: layout attributes and sections stay the same', () => {
  const theme = valid({ ...PALETTE_THEME, customCss: '.qs-store{--qs-bg:#0a0e1a;--qs-card:#141a2e}\n.qs-store .qs-card:hover{border-color:var(--qs-accent-2)}' });
  const dflt = schema.applyPalette(theme, null);
  const light = schema.applyPalette(theme, 'daybreak');
  const rootDefault = css.storeRootProps(dflt);
  const rootLight = css.storeRootProps(light);
  const strip = (attrs) => Object.fromEntries(Object.entries(attrs).filter(([name]) => !['data-palette', 'data-scheme'].includes(name)));
  assert.deepEqual(plain(strip(rootLight.attributes)), plain(strip(rootDefault.attributes)));
  assert.equal(rootLight.className, rootDefault.className);
  assert.equal(rootDefault.attributes['data-palette'], 'default');
  assert.equal(rootDefault.attributes['data-scheme'], 'dark');
  assert.equal(rootLight.attributes['data-palette'], 'daybreak');
  assert.equal(rootLight.attributes['data-scheme'], 'light');
  assert.equal(rootLight.attributes['data-products'], 'feature');
  assert.deepEqual(plain(look.storefrontSections(light)), plain(look.storefrontSections(dflt)));

  const lightCss = css.themeCss(light);
  const block = lightCss.split('\n').at(-1);
  assert.match(block, /^\.qs-store\[data-palette="daybreak"\]\{--qs-bg:#f7f7fa;--qs-fg:#14141a;/);
  assert.match(block, /color-scheme:light\}$/);
  assert.ok(lightCss.indexOf('--qs-bg:#0a0e1a;--qs-card:#141a2e') < lightCss.indexOf('[data-palette="daybreak"]'), 'palette block comes after the custom CSS');
  for (const property of ['display', 'grid-template', 'width', 'padding', 'margin', 'font-size']) assert.ok(!block.includes(property), property);
  assert.equal(css.paletteCss(dflt), '');
  assert.ok(!css.themeCss(dflt).includes('[data-palette'));

  const p = protect.storefrontPalette(light);
  assert.equal(p.bg, '#f7f7fa');
  assert.equal(p.card, '#ffffff');
  assert.ok(['#14141a', '#55555f', '#000000'].includes(p.footerText), p.footerText);
  assert.ok(protect.protectionCss(light).includes('background-color:#ffffff!important'));
  assert.ok(protect.protectionCss(dflt).includes('background-color:#141a2e!important'));
});

test('an unknown or removed palette falls back to the default silently, and themes without palettes are untouched', () => {
  const theme = valid(PALETTE_THEME);
  for (const id of ['removed', '', null, undefined, 'default', '../x', 42]) {
    const applied = schema.applyPalette(theme, id);
    assert.equal(applied.activePalette.id, 'default', String(id));
    assert.equal(applied.tokens.colors.bg, '#0a0e1a');
  }
  const plainTheme = valid({ schemaVersion: 2, meta: { name: 'No palettes' } });
  assert.equal(schema.applyPalette(plainTheme, 'daybreak'), plainTheme);
  assert.equal(look.resolveStoreTheme({ data: { schemaVersion: 2, definition: plainTheme }, proOnly: false }, 'BASIC', 'daybreak').theme.activePalette, undefined);
  const locked = look.resolveStoreTheme({ data: { schemaVersion: 2, definition: valid(PALETTE_THEME) }, proOnly: true }, 'BASIC', 'daybreak');
  assert.equal(locked.applied, false);
  assert.equal(locked.theme.activePalette, undefined);
});

test('old storefronts render exactly as before: token CSS, theme CSS, protection and root attributes match the pre-palette baseline', async () => {
  const fixture = JSON.parse(await readFile(new URL('./fixtures/theme-render-baseline.json', import.meta.url), 'utf8'));
  assert.ok(Object.keys(fixture.cases).length >= 15);
  for (const [name, entry] of Object.entries(fixture.cases)) {
    let theme;
    if (entry.kind === 'repo') {
      const checked = valid(entry.style === null ? entry.theme : { ...entry.theme, customCss: entry.style });
      theme = look.resolveStoreTheme({ data: plain(schema.storedThemeData(checked, {})), proOnly: false }, 'BASIC', null).theme;
    } else if (entry.kind === 'data') theme = look.resolveStoreTheme({ data: entry.data, proOnly: Boolean(entry.proOnly) }, 'BASIC').theme;
    else if (entry.kind === 'none') theme = look.resolveStoreTheme(null, 'BASIC').theme;
    else theme = valid(entry.theme);
    const root = css.storeRootProps(theme);
    // The two shadow attributes came later, so themes with their own shadows can follow the shadow settings.
    // They must carry the token values; every other attribute still has to match the baseline exactly.
    const { 'data-card-shadow': cardShadow, 'data-btn-shadow': buttonShadow, ...attributes } = root.attributes;
    assert.equal(cardShadow, theme.tokens?.shadow?.card, `${name} card shadow`);
    assert.equal(buttonShadow, theme.tokens?.shadow?.button, `${name} button shadow`);
    assert.deepEqual(
      {
        tokensCss: sha(css.tokensCss(theme)),
        responsiveCss: sha(css.responsiveCss(theme)),
        themeCss: sha(css.themeCss(theme)),
        protectionCss: sha(protect.protectionCss(theme)),
        root: sha(JSON.stringify([root.className, Object.entries(attributes).sort()])),
      },
      fixture.expected[name],
      name
    );
  }
});

test('the CSS checker accepts the new data attributes and palette ids, nothing else', () => {
  for (const rule of [
    '.qs-store[data-palette="daybreak"] .qs-card{box-shadow:none}',
    '.qs-store[data-scheme="light"] .qs-card{border-color:#ddd}',
    '.qs-store[data-products="list"] .qs-card-media{border-radius:8px}',
    '.qs-store[data-motion="lively"] .qs-card:hover{transform:translateY(-8px)}',
    '.qs-store[data-header="bar"] .qs-title{letter-spacing:.02em}',
    '.qs-store[data-hero="poster"] .qs-title{text-transform:uppercase}',
  ]) assert.equal(css.checkCustomCss(rule).ok, true, rule);
  for (const rule of ['.qs-store[data-palette="Bad_Id"] .qs-card{color:red}', '.qs-store[data-scheme="sepia"]{color:red}', '.qs-store[data-products="masonry"] .qs-card{color:red}']) {
    assert.equal(css.checkCustomCss(rule).ok, false, rule);
  }
});

test('the new layouts, fonts and motion levels are wired to root attributes and CSS variables', () => {
  const theme = valid({
    schemaVersion: 2,
    meta: { name: 'Layouts' },
    tokens: { typography: { family: 'grotesk', headingFamily: 'pixel' }, motion: { level: 'none' } },
    layout: { header: { style: 'bar' }, hero: { style: 'poster' }, products: { layout: 'list' } },
    responsive: { mobile: { headerStyle: 'bar' } },
  });
  const root = css.storeRootProps(theme);
  assert.equal(root.attributes['data-header'], 'bar');
  assert.equal(root.attributes['data-hero'], 'poster');
  assert.equal(root.attributes['data-products'], 'list');
  assert.equal(root.attributes['data-motion'], 'none');
  assert.equal(root.attributes['data-m-header'], 'bar');
  const tokens = css.tokensCss(theme);
  assert.match(tokens, /--qs-font:"QS Space Grotesk"/);
  assert.match(tokens, /--qs-heading-font:"QS Pixelify Sans"/);
  assert.match(css.responsiveCss(theme), /data-m-header="bar"/);
  for (const selector of ['[data-header="bar"]', '[data-hero="poster"]', '[data-hero="none"]', '[data-products="list"]', '[data-products="feature"]']) {
    assert.ok(css.VARIANT_CSS.includes(selector), selector);
  }
});

test('every self-hosted font family has a local @font-face with swap, a woff2 file and a license, and nothing loads from a third party', async () => {
  const { FONT_STACKS } = await load('lib/theme-contract.js');
  const globals = await readFile(new URL('../src/app/globals.css', import.meta.url), 'utf8');
  const lookLib = await load('lib/storefront-look.js');
  const families = Object.values(FONT_STACKS).map((stack) => /^"(QS [^"]+)"/.exec(stack)?.[1]).filter(Boolean);
  assert.equal(families.length, 6);
  for (const family of families) {
    const blocks = globals.split('@font-face').filter((block) => block.includes(`"${family}"`));
    assert.equal(blocks.length, 2, family);
    for (const block of blocks) {
      assert.match(block, /font-display: swap;/);
      const file = /url\("(\/fonts\/[a-z0-9-]+\.woff2)"\)/.exec(block)[1];
      const bytes = await readFile(new URL(`../public${file}`, import.meta.url));
      assert.equal(bytes.subarray(0, 4).toString('latin1'), 'wOF2', file);
    }
  }
  for (const license of ['Fraunces', 'SpaceGrotesk', 'Oswald', 'RobotoSlab', 'JetBrainsMono', 'PixelifySans']) {
    const text = await readFile(new URL(`../public/fonts/${license}-LICENSE.txt`, import.meta.url), 'utf8');
    assert.match(text, /SIL Open Font License|Apache License/, license);
  }
  assert.doesNotMatch(globals, /fonts\.(googleapis|gstatic)\.com/);
  assert.equal(lookLib.headingFontFile(valid({ schemaVersion: 2, meta: { name: 'x' }, tokens: { typography: { family: 'slab' } } })), '/fonts/roboto-slab-latin.woff2');
  assert.equal(lookLib.headingFontFile(valid({ schemaVersion: 2, meta: { name: 'x' }, tokens: { typography: { family: 'system', headingFamily: 'editorial' } } })), '/fonts/fraunces-latin.woff2');
  assert.equal(lookLib.headingFontFile(valid({ schemaVersion: 2, meta: { name: 'x' } })), null);
});

test('the store loads a theme font through its @font-face only, without a preload that slows the first paint', async () => {
  const view = await readFile(new URL('../src/components/storefront/StorefrontView.js', import.meta.url), 'utf8');
  assert.doesNotMatch(view, /rel="preload"/);
  const lookLib = await load('lib/storefront-look.js');
  assert.equal('font' in lookLib.storefrontLook(valid({ schemaVersion: 2, meta: { name: 'x' }, tokens: { typography: { headingFamily: 'editorial' } } })), false);
  const globals = await readFile(new URL('../src/app/globals.css', import.meta.url), 'utf8');
  for (const file of ['fraunces-latin.woff2', 'fraunces-latin-ext.woff2']) assert.match(globals, new RegExp(`font-family: "QS Fraunces";[^}]*font-display: swap;[^}]*/fonts/${file.replace('.', '\\.')}`), file);
});

const SHA = 'c'.repeat(40);
const RAW = `https://raw.githubusercontent.com/quick-systems/quickshop-themes/${SHA}`;

function png(width = 1440, height = 900) {
  const bytes = new Uint8Array(64);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  new DataView(bytes.buffer).setUint32(16, width);
  new DataView(bytes.buffer).setUint32(20, height);
  return bytes;
}

async function syncWith({ dirs, files, tree = [], stored = [] }) {
  const writes = [];
  const shopTouches = [];
  const prisma = {
    theme: {
      findMany: async ({ where }) => (where.id?.in ? stored.filter((row) => where.id.in.includes(row.id)) : []),
      upsert: async (args) => writes.push(args),
      update: async () => {},
    },
    themeSlug: { findMany: async () => [] },
    shop: new Proxy({}, { get: (_, prop) => { shopTouches.push(String(prop)); throw new Error('sync must never touch shops'); } }),
  };
  const fetch = async (url) => {
    const href = String(url);
    if (href.includes('/contents/themes?ref=')) return Response.json(dirs.map((name) => ({ type: 'dir', name })));
    if (href.includes('/git/trees/')) return Response.json({ tree: tree.map((path) => ({ type: 'blob', path })), truncated: false });
    const body = files[href];
    return body === undefined ? new Response('missing', { status: 404 }) : new Response(body);
  };
  const mod = await load('lib/theme-sync.js', { env: { THEMES_COMMIT: SHA }, mocks: { '@/lib/prisma': { prisma } }, globals: { fetch } });
  return { result: await mod.syncThemes(), writes, shopTouches };
}

test('sync stores palettes and palette covers, reports them, and rejects a theme with a bad palette on its own', async () => {
  const good = { ...PALETTE_THEME, meta: { ...PALETTE_THEME.meta, name: 'Good' } };
  const bad = { ...PALETTE_THEME, meta: { ...PALETTE_THEME.meta, name: 'Bad' }, palettes: [{ ...LIGHT, colors: { bg: 'red;}</style>' } }] };
  const scenes = ['01.png', '02.png', '03.png'];
  const tree = [
    ...scenes.map((name) => `themes/good/previews/${name}`),
    'themes/good/previews/palettes/daybreak.png',
    'themes/good/previews/palettes/ghost.png',
    ...scenes.map((name) => `themes/other/previews/${name}`),
  ];
  const files = {
    [`${RAW}/themes/good/theme.json`]: JSON.stringify(good),
    [`${RAW}/themes/bad/theme.json`]: JSON.stringify(bad),
    [`${RAW}/themes/other/theme.json`]: JSON.stringify({ schemaVersion: 2, meta: { name: 'Other' } }),
    [`${RAW}/themes/good/previews/palettes/daybreak.png`]: png(),
    [`${RAW}/themes/good/previews/palettes/ghost.png`]: png(),
  };
  for (const slug of ['good', 'other']) for (const name of scenes) files[`${RAW}/themes/${slug}/previews/${name}`] = png();
  const { result, writes, shopTouches } = await syncWith({ dirs: ['good', 'bad', 'other'], files, tree });
  assert.deepEqual([...result.synced].sort(), ['good', 'other']);
  assert.deepEqual([...result.rejected], ['bad']);
  assert.ok(result.problems.bad.some((line) => line.startsWith('palettes[0].colors.bg')), result.problems.bad.join(' | '));
  assert.deepEqual(plain(result.palettes.good), { ids: ['default', 'daybreak', 'ember'], covers: ['daybreak'] });
  assert.deepEqual(plain(result.palettes.other), { ids: ['default'], covers: [] });
  assert.ok(result.problems.good.some((line) => /ghost\.png does not match a palette/.test(line)));
  const stored = writes.find((write) => write.where.id === 'good').update.data;
  assert.equal(stored.previews.length, 3);
  assert.deepEqual(plain(stored.paletteCovers), [{ palette: 'daybreak', file: 'daybreak.png', url: `${RAW}/themes/good/previews/palettes/daybreak.png`, width: 1440, height: 900 }]);
  assert.deepEqual(plain(stored.definition.palettes.map((palette) => palette.id)), ['daybreak', 'ember']);
  assert.deepEqual(shopTouches, []);

  const themePublic = await load('lib/theme-public.js');
  const row = { id: 'good', name: 'Good', author: 'me', image: null, data: stored, proOnly: true, status: 'published', visibility: 'public' };
  const listed = themePublic.publicTheme(plain(row), 'BASIC');
  assert.equal(listed.locked, true);
  assert.deepEqual(plain(listed.palettes.map((palette) => palette.id)), ['default', 'daybreak', 'ember']);
  assert.equal(listed.palettes[1].swatch.bg, '#f7f7fa');
  assert.equal(listed.paletteCovers.length, 1);
  assert.equal(listed.data.definition, undefined);
  const tampered = themePublic.publicTheme({ ...plain(row), data: { ...plain(stored), paletteCovers: [{ palette: 'daybreak', url: 'https://evil.example/x.png' }, { palette: 'nope', url: `${RAW}/x.png` }] } }, 'PRO');
  assert.deepEqual(plain(tampered.paletteCovers), []);
  assert.equal(themePublic.publicTheme({ ...row, data: { author: 'x', css: '.qs-store{}' } }, 'PRO').palettes.length, 1);
});

test('the scene preview folder still works next to a palettes subfolder', async () => {
  const previews = await load('lib/theme-previews.js');
  const tree = ['01.png', '02.png', '03.png', 'palettes/daybreak.png', 'palettes/notes.txt'].map((name) => ({ type: 'blob', path: `themes/neo/previews/${name}` }));
  assert.deepEqual(plain(previews.previewFilesFromTree(tree, 'neo')), { files: ['01.png', '02.png', '03.png'], problem: null });
  const covers = previews.paletteFilesFromTree(tree, 'neo', ['daybreak']);
  assert.deepEqual(plain(covers.files), [{ palette: 'daybreak', file: 'daybreak.png' }]);
  assert.equal(covers.problems.length, 1);
  assert.throws(() => previews.paletteCoverFile('default'));
  assert.equal(previews.paletteCoverFile('dawn'), 'dawn.png');
});

test('the live preview only serves listed themes and known palettes, with demo data and noindex', async () => {
  const live = await load('lib/theme-live.js');
  const gallery = await load('lib/gallery.js');
  const data = { schemaVersion: 2, definition: valid(PALETTE_THEME) };
  const row = { id: 't', name: 'T', data, proOnly: false, status: 'published', visibility: 'public' };
  assert.equal(live.liveTheme(row, null).activePalette.id, 'default');
  assert.equal(live.liveTheme(row, 'ember').activePalette.id, 'ember');
  assert.equal(live.liveTheme(row, 'gone'), null);
  for (const change of [{ status: 'retired' }, { status: 'pending' }, { visibility: 'unlisted' }, { visibility: 'hidden' }, { data: { ...data, retired: true } }]) {
    assert.equal(live.liveTheme({ ...row, ...change }, null), null, JSON.stringify(change));
  }
  assert.equal(gallery.livePreviewPath('aurora', 'daybreak'), '/shop/theme-preview/live/aurora/daybreak');
  assert.equal(gallery.livePreviewPath('aurora', 'default'), '/shop/theme-preview/live/aurora');
  assert.equal(gallery.livePreviewPath('../x'), null);
  assert.equal(gallery.livePreviewPath('aurora', '../x'), '/shop/theme-preview/live/aurora');

  const read = (path) => readFile(new URL(`../src/app/shop/theme-preview/live/${path}`, import.meta.url), 'utf8');
  const page = await read('[id]/LivePreview.js');
  assert.match(page, /index: false/);
  assert.match(page, /previewSample\(\)/);
  assert.doesNotMatch(page, /shop\.findUnique|prisma\.shop/);
  for (const file of ['[id]/page.js', '[id]/[palette]/page.js']) assert.match(await read(file), /export const revalidate = 300;/);
  const gate = await load('components/legal/AnalyticsGate.js', { jsx: true, mocks: { 'react/jsx-runtime': jsxRuntime(), react: { useEffect: () => {} }, '@vercel/analytics/next': { Analytics: () => null }, '@/components/legal/useCookieChoice': { useCookieChoice: () => ({}) } } });
  gate.applyConsent({ analytics: true }, () => {});
  assert.equal(gate.consentedEvent({ url: 'https://quickshop.example/shop/theme-preview/live/aurora' }), null);
  assert.deepEqual(gate.consentedEvent({ url: 'https://quickshop.example/app' }), { url: 'https://quickshop.example/app' });
});

test('the capture script captures one cover per palette from the capture route and keeps scene captures', async () => {
  const script = await import('../scripts/theme-previews.mjs');
  assert.equal(script.captureUrl('http://127.0.0.1:3201', 'neon', 'daybreak'), 'http://127.0.0.1:3201/shop/theme-preview/capture/neon?still=1&palette=daybreak');
  assert.throws(() => script.captureUrl('http://127.0.0.1:3201', 'neon', 'default'));
  assert.throws(() => script.captureUrl('http://127.0.0.1:3201', 'neon', '../x'));
  assert.equal(script.paletteOutputFile('/x/themes', 'neon', 'daybreak'), '/x/themes/neon/previews/palettes/daybreak.png');
  assert.deepEqual(script.palettePlan(PALETTE_THEME), ['daybreak', 'ember']);
  assert.deepEqual(script.palettePlan({}), []);
  const both = script.parseArgs(['--base', 'http://127.0.0.1:1', '--themes', 't', '--palettes']);
  assert.equal(both.palettes, true);
  assert.deepEqual(both.scenes, [1, 2, 3, 4, 5]);
  const only = script.parseArgs(['--base', 'http://127.0.0.1:1', '--themes', 't', '--palettes', '--no-scenes']);
  assert.deepEqual(only.scenes, []);
  assert.throws(() => script.parseArgs(['--base', 'http://127.0.0.1:1', '--themes', 't', '--no-scenes']));
});

const OWNER = 'user_owner';
const MEMBER = 'user_member';
const THEME_ROWS = {
  paletted: { id: 'paletted', proOnly: false, status: 'published', visibility: 'public', data: { schemaVersion: 2, definition: null } },
  pro: { id: 'pro', proOnly: true, status: 'published', visibility: 'public', data: { schemaVersion: 2, definition: null } },
  twin: { id: 'twin', proOnly: false, status: 'published', visibility: 'public', data: { schemaVersion: 2, definition: null } },
  plain: { id: 'plain', proOnly: false, status: 'published', visibility: 'public', data: { schemaVersion: 2, definition: { schemaVersion: 2, meta: { name: 'Plain' } } } },
};
THEME_ROWS.paletted.data.definition = valid(PALETTE_THEME);
THEME_ROWS.pro.data.definition = valid(PALETTE_THEME);
THEME_ROWS.twin.data.definition = valid({ ...PALETTE_THEME, palettes: [{ ...EMBER }, { ...LIGHT, id: 'other' }] });

async function paletteRoute(userId, { plan = 'BASIC', theme = 'paletted', themePalette = null } = {}) {
  const shop = { id: 'shop_1', ownerId: OWNER, members: [MEMBER], logo: null, currency: 'USD', theme, themePalette, onboardingCompleted: true };
  const updates = [];
  const prisma = {
    theme: { findUnique: async ({ where }) => THEME_ROWS[where.id] ?? null },
    shop: {
      findUnique: async () => ({ owner: { accountType: plan } }),
      update: async ({ data }) => { updates.push(data); Object.assign(shop, data); return { ...shop }; },
    },
  };
  const route = await load('app/api/shops/[id]/route.js', {
    mocks: {
      'next/server': nextServer(),
      '@/lib/prisma': { prisma },
      '@/lib/api': {
        requireUser: async () => ({ user: { id: userId } }),
        requireShop: async (id, user) => (id === shop.id && (shop.ownerId === user || shop.members.includes(user)) ? { ...shop } : null),
        requireOwnedShop: async () => null,
        ok: (data, init) => Response.json({ error: false, ...data }, init),
        fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
      },
      '@/lib/fx': { convertRate: async () => 1 },
      '@/lib/r2': { deleteShopUpload: async () => {}, deleteShopUploads: async () => {} },
      '@/lib/uploads': { releaseShopUpload: async () => {} },
      '@/lib/stripe': { isStripeConfigured: () => false, getStripe: () => null },
      '@/lib/pending-checkouts': { pendingCheckouts: async () => 0 },
    },
  });
  const patch = (body) => route.PATCH(jsonRequest('http://localhost/api/shops/shop_1', { method: 'PATCH', body }), { params: Promise.resolve({ id: 'shop_1' }) });
  return { shop, updates, patch };
}

test('the shop settings API validates the palette against the theme with the same authorization as the theme', async () => {
  const member = await paletteRoute(MEMBER);
  assert.equal((await member.patch({ themePalette: 'daybreak' })).status, 403);
  assert.deepEqual(member.updates, []);

  const owner = await paletteRoute(OWNER);
  assert.equal((await owner.patch({ themePalette: 'daybreak' })).status, 200);
  assert.equal(owner.shop.themePalette, 'daybreak');
  assert.equal(owner.shop.theme, 'paletted');
  assert.equal((await owner.patch({ themePalette: 'missing' })).status, 404);
  assert.equal((await owner.patch({ themePalette: 42 })).status, 400);
  assert.equal(owner.shop.themePalette, 'daybreak');
  assert.equal((await owner.patch({ themePalette: 'default' })).status, 200);
  assert.equal(owner.shop.themePalette, null);
  assert.equal((await owner.patch({ theme: 'paletted', themePalette: 'ember' })).status, 200);
  assert.equal(owner.shop.themePalette, 'ember');

  assert.equal((await owner.patch({ theme: 'twin' })).status, 200);
  assert.equal(owner.shop.themePalette, 'ember', 'the new theme has the same palette id');
  assert.equal((await owner.patch({ themePalette: 'other' })).status, 200);
  assert.equal((await owner.patch({ theme: 'paletted' })).status, 200);
  assert.equal(owner.shop.themePalette, null, 'switching to a theme without that palette resets it');
  assert.equal((await owner.patch({ theme: 'plain', themePalette: 'daybreak' })).status, 404);
  assert.equal((await owner.patch({ theme: 'twin', themePalette: 'daybreak' })).status, 404);
  assert.equal(owner.shop.theme, 'paletted');

  const noTheme = await paletteRoute(OWNER, { theme: null });
  assert.equal((await noTheme.patch({ themePalette: 'daybreak' })).status, 404);
  assert.equal((await noTheme.patch({ themePalette: null })).status, 200);

  const basic = await paletteRoute(OWNER, { theme: 'pro' });
  assert.equal((await basic.patch({ themePalette: 'daybreak' })).status, 403);
  const pro = await paletteRoute(OWNER, { theme: 'pro', plan: 'PRO' });
  assert.equal((await pro.patch({ themePalette: 'daybreak' })).status, 200);
});

function walk(node, visit) {
  if (!node || typeof node !== 'object') return;
  visit(node);
  const value = node.props?.children;
  for (const child of [value].flat(Infinity)) if (child && typeof child === 'object') walk(child, visit);
}

async function storefrontPage(prisma) {
  return load('app/shop/[id]/page.js', {
    jsx: true,
    mocks: {
      'react/jsx-runtime': jsxRuntime(),
      'next/link': { default: 'Link' },
      'next/navigation': { notFound: () => { throw new Error('NEXT_NOT_FOUND'); } },
      '@/lib/prisma': { prisma },
      '@/lib/mcstatus': { fetchPlayerCount: async () => null },
      '@/components/storefront/StorefrontProducts': { default: function StorefrontProducts() {} },
      '@/components/storefront/StorefrontNetwork': { default: function StorefrontNetwork() {} },
      '@/components/storefront/StorefrontMotd': { default: function StorefrontMotd() {} },
    },
  });
}

async function renderShop(page, id) {
  const tree = await page.default({ params: Promise.resolve({ id }), searchParams: Promise.resolve({}) });
  let html = '';
  let preload = null;
  walk(tree, (node) => {
    if (node.type === 'style') html = node.props.dangerouslySetInnerHTML.__html;
    if (node.type === 'link' && node.props.rel === 'preload') preload = node.props.href;
  });
  return { root: tree.props, css: html, preload };
}

let db = null;
const createdUsers = [];
const createdThemes = [];

before(async () => {
  if (!dbSkip) db = await testPrisma();
});

after(async () => {
  if (db) {
    await dropUsers(db, createdUsers);
    if (createdThemes.length) await db.theme.deleteMany({ where: { id: { in: createdThemes } } });
  }
  await closePrisma();
});

test('two shops on one theme keep their own palette through save, read and reload, and a missing or invalid palette renders the default', { skip: dbSkip }, async () => {
  const [column] = await db.$queryRaw`SELECT data_type, is_nullable, column_default FROM information_schema.columns WHERE table_schema = 'quicksystems' AND table_name = 'shops' AND column_name = 'themePalette'`;
  assert.deepEqual({ ...column }, { data_type: 'text', is_nullable: 'YES', column_default: null });

  const owner = await makeUser(db);
  const other = await makeUser(db);
  createdUsers.push(owner.id, other.id);
  const themeId = uid('pal').toLowerCase().replace(/_/g, '-');
  createdThemes.push(themeId);
  await db.theme.create({ data: { id: themeId, name: 'Palette test', source: 'github', proOnly: false, status: 'published', visibility: 'public', data: plain(schema.storedThemeData(valid(PALETTE_THEME), {})) } });
  const shopA = await makeShop(db, owner.id, { theme: themeId, onboardingCompleted: true });
  const shopB = await makeShop(db, owner.id, { theme: themeId, onboardingCompleted: true });
  const shopC = await makeShop(db, other.id, { theme: themeId, onboardingCompleted: true, themePalette: 'removed-palette' });
  const shopD = await makeShop(db, other.id, { theme: themeId, onboardingCompleted: true });

  const session = { user: null };
  const route = await load('app/api/shops/[id]/route.js', {
    mocks: {
      'next/server': nextServer(),
      'next-auth': { getServerSession: async () => (session.user ? { user: { id: session.user } } : null) },
      '@/lib/auth': { authOptions: {} },
      '@/lib/prisma': { prisma: bridge(db) },
      '@/lib/fx': { convertRate: async () => 1 },
      '@/lib/r2': { deleteShopUpload: async () => {}, deleteShopUploads: async () => {} },
      '@/lib/uploads': { releaseShopUpload: async () => {} },
      '@/lib/stripe': { isStripeConfigured: () => false, getStripe: () => null },
      '@/lib/pending-checkouts': { pendingCheckouts: async () => 0 },
    },
  });
  const call = async (method, user, id, body) => {
    session.user = user;
    const res = await route[method](jsonRequest(`http://localhost/api/shops/${id}`, { method, body, headers: { origin: 'http://localhost' } }), { params: Promise.resolve({ id }) });
    return { status: res.status, body: await res.json() };
  };

  assert.equal((await call('PATCH', owner.id, shopA.id, { themePalette: 'daybreak' })).status, 200);
  assert.equal((await call('PATCH', owner.id, shopB.id, { themePalette: 'ember' })).status, 200);
  assert.equal((await call('PATCH', other.id, shopA.id, { themePalette: 'ember' })).status, 404);
  assert.equal((await call('PATCH', owner.id, shopA.id, { themePalette: 'not-there' })).status, 404);

  assert.equal((await call('GET', owner.id, shopA.id)).body.shop.themePalette, 'daybreak');
  assert.equal((await call('GET', owner.id, shopB.id)).body.shop.themePalette, 'ember');

  await closePrisma();
  db = await testPrisma();
  const reloaded = await db.shop.findMany({ where: { id: { in: [shopA.id, shopB.id, shopC.id, shopD.id] } }, select: { id: true, theme: true, themePalette: true } });
  const byId = Object.fromEntries(reloaded.map((row) => [row.id, row]));
  assert.equal(byId[shopA.id].themePalette, 'daybreak');
  assert.equal(byId[shopB.id].themePalette, 'ember');
  assert.equal(byId[shopC.id].themePalette, 'removed-palette');
  assert.equal(byId[shopD.id].themePalette, null);
  for (const row of reloaded) assert.equal(row.theme, themeId);

  const page = await storefrontPage(bridge(db));
  const a = await renderShop(page, shopA.id);
  const b = await renderShop(page, shopB.id);
  const c = await renderShop(page, shopC.id);
  const d = await renderShop(page, shopD.id);
  assert.equal(a.root['data-palette'], 'daybreak');
  assert.equal(a.root['data-scheme'], 'light');
  assert.ok(a.css.includes('.qs-store[data-palette="daybreak"]{--qs-bg:#f7f7fa'));
  assert.ok(!a.css.includes('[data-palette="ember"]'));
  assert.equal(b.root['data-palette'], 'ember');
  assert.ok(b.css.includes('.qs-store[data-palette="ember"]{--qs-bg:#0a0e1a;'));
  for (const fallback of [c, d]) {
    assert.equal(fallback.root['data-palette'], 'default');
    assert.ok(!fallback.css.includes('.qs-store[data-palette='));
  }
  const strip = (props) => Object.fromEntries(Object.entries(props).filter(([name]) => name.startsWith('data-') && !['data-palette', 'data-scheme'].includes(name)));
  assert.deepEqual(strip(a.root), strip(d.root));
  assert.deepEqual(strip(b.root), strip(d.root));

  assert.equal((await call('PATCH', owner.id, shopA.id, { themePalette: null })).status, 200);
  const after = await db.shop.findMany({ where: { id: { in: [shopA.id, shopB.id] } }, select: { id: true, themePalette: true }, orderBy: { id: 'asc' } });
  assert.deepEqual(after.map((row) => row.themePalette).sort(), [null, 'ember'].sort());
});

test('a sync never changes shops.theme or shops.themePalette', { skip: dbSkip }, async () => {
  const owner = await makeUser(db);
  createdUsers.push(owner.id);
  const shop = await makeShop(db, owner.id, { theme: 'good', themePalette: 'daybreak', onboardingCompleted: true });
  const snapshot = () => db.shop.findMany({ where: { ownerId: owner.id }, select: { id: true, theme: true, themePalette: true, updatedAt: true } });
  const original = plain(await snapshot());
  const files = { [`${RAW}/themes/good/theme.json`]: JSON.stringify({ ...PALETTE_THEME, palettes: [EMBER] }) };
  const { result, shopTouches } = await syncWith({ dirs: ['good'], files });
  assert.deepEqual([...result.synced], ['good']);
  assert.deepEqual(shopTouches, []);
  assert.deepEqual(plain(await snapshot()), original);
  assert.equal(original[0].id, shop.id);
  assert.equal(original[0].themePalette, 'daybreak');
});

test('the themes repo validator checks palette covers next to the scene previews', async () => {
  const { mkdtemp, mkdir, writeFile, cp, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { execFile } = await import('node:child_process');
  const repo = new URL('../../quickshop-themes/', import.meta.url);
  const dir = await mkdtemp(join(tmpdir(), 'qs-palette-validator-'));
  const realPng = (width, height) => Buffer.from(png(width, height));
  const run = () => new Promise((resolve) => execFile(process.execPath, [join(dir, '.github/scripts/validate-themes.mjs')], (error, stdout) => resolve({ code: error?.code ?? 0, stdout })));
  try {
    await cp(new URL('.github/scripts', repo), join(dir, '.github/scripts'), { recursive: true });
    const theme = join(dir, 'themes/paletted');
    await mkdir(join(theme, 'previews/palettes'), { recursive: true });
    await writeFile(join(theme, 'theme.json'), JSON.stringify(PALETTE_THEME));
    await writeFile(join(theme, 'style.css'), '.qs-store[data-palette="daybreak"] .qs-card{box-shadow:none}\n');
    for (const name of ['01.png', '02.png', '03.png']) await writeFile(join(theme, 'previews', name), realPng(1440, 900));
    await writeFile(join(theme, 'previews/palettes/daybreak.png'), realPng(1440, 900));
    const ok = await run();
    assert.equal(ok.code, 0, ok.stdout);
    assert.match(ok.stdout, /paletted: 3 previews, 1 palette covers/);
    await writeFile(join(theme, 'previews/palettes/ghost.png'), realPng(1440, 900));
    await writeFile(join(theme, 'previews/palettes/ember.png'), realPng(100, 100));
    const bad = await run();
    assert.equal(bad.code, 1);
    assert.match(bad.stdout, /ghost\.png does not match a palette id/);
    assert.match(bad.stdout, /ember\.png::image is 100x100/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('a repository theme tagged premium becomes Pro on sync, an admin choice wins, and untagged themes stay free', async () => {
  const tagged = { ...PALETTE_THEME, meta: { ...PALETTE_THEME.meta, name: 'Shiny', tags: ['dark', 'premium'] } };
  const plainTheme = { ...PALETTE_THEME, meta: { ...PALETTE_THEME.meta, name: 'Plain', tags: ['dark'] } };
  const files = {
    [`${RAW}/themes/shiny/theme.json`]: JSON.stringify(tagged),
    [`${RAW}/themes/plain/theme.json`]: JSON.stringify(plainTheme),
    [`${RAW}/themes/managed/theme.json`]: JSON.stringify({ ...tagged, meta: { ...tagged.meta, name: 'Managed' } }),
  };
  const stored = [{ id: 'managed', source: 'github', data: {}, premiumManaged: true, status: 'published', proOnly: false }];
  const { writes } = await syncWith({ dirs: ['shiny', 'plain', 'managed'], files, stored });
  const write = (id) => writes.find((item) => item.where.id === id);
  assert.equal(write('shiny').create.proOnly, true);
  assert.equal(write('shiny').update.proOnly, true);
  assert.equal(write('plain').create.proOnly, false);
  assert.equal(write('managed').update.proOnly, undefined);
});
