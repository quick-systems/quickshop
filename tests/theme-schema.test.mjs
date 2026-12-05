import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { load } from './helpers/load.mjs';

const schema = await load('lib/theme-schema.js');
const css = await load('lib/theme-css.js');
const host = (value) => JSON.parse(JSON.stringify(value));
const paths = (result) => result.errors.map((error) => error.path);

const FULL = {
  schemaVersion: 2,
  meta: { name: 'Neon', author: 'someone', version: '1.4.0-beta.1', description: 'Bright.', tags: ['dark', 'neon'] },
  tokens: {
    colors: { bg: '#000', fg: 'white', muted: 'hsl(240 5% 60%)', card: 'rgba(10, 10, 10, .9)', border: 'rgb(255 255 255 / 10%)', accent: '#ff00aa', accent2: '#00ffee', accentFg: '#000000ff', success: '#0f0', warning: 'hsla(40,90%,50%,1)', danger: 'transparent' },
    typography: { family: 'mono', baseSize: 15, headingWeight: 700, letterSpacing: 0.02 },
    radius: { card: 0, button: 40, input: 6 },
    shadow: { card: 'lg', button: 'md' },
    spacing: { scale: 'compact' },
    motion: { entrance: false },
  },
  layout: {
    header: { style: 'classic', sticky: true },
    hero: { style: 'split' },
    products: { columns: 2, gap: 8, cardStyle: 'outline' },
    navigation: { style: 'sidebar' },
    footer: { style: 'columns' },
    sections: ['motd', 'products', 'info', 'topBuyers'],
    banners: { style: 'full' },
  },
  components: {
    button: { variant: 'ghost', shape: 'pill' },
    input: { style: 'underline' },
    productCard: { variant: 'compact', showPriceBadge: true },
    badge: { style: 'outline' },
    notice: { variant: 'solid' },
  },
  responsive: { breakpoint: 768, mobile: { columns: 1, headerStyle: 'minimal' } },
  customCss: '.qs-store .qs-card:hover{border-color:var(--qs-accent)}',
};

test('a complete v2 theme validates and keeps every value', () => {
  const result = schema.validateTheme(FULL);
  assert.deepEqual(host(result.errors), []);
  assert.equal(result.ok, true);
  const theme = host(result.theme);
  assert.equal(theme.meta.version, '1.4.0-beta.1');
  assert.equal(theme.tokens.colors.border, 'rgb(255 255 255 / 10%)');
  assert.equal(theme.tokens.typography.letterSpacing, 0.02);
  assert.deepEqual(theme.layout.sections, ['motd', 'products', 'info', 'topBuyers']);
  assert.equal(theme.responsive.mobile.columns, 1);
  assert.equal(theme.customCss, '.qs-store .qs-card:hover{border-color:var(--qs-accent)}');
});

test('a minimal v2 theme is filled from the defaults', () => {
  const result = schema.validateTheme({ schemaVersion: 2, meta: { name: 'Tiny' } });
  assert.equal(result.ok, true);
  const theme = host(result.theme);
  const defaults = host(schema.defaults);
  assert.equal(theme.meta.name, 'Tiny');
  assert.deepEqual(theme.tokens, defaults.tokens);
  assert.deepEqual(theme.layout, defaults.layout);
  assert.deepEqual(theme.components, defaults.components);
  assert.equal(theme.customCss, '');
  assert.equal(schema.validateTheme({ schemaVersion: 2, meta: { name: 'T' }, tokens: { colors: { bg: '#123' } } }).theme.tokens.colors.fg, '#fff');
});

test('unknown keys are rejected with their path', () => {
  const result = schema.validateTheme({
    schemaVersion: 2,
    meta: { name: 'X', homepage: 'https://evil.example' },
    tokens: { colors: { bg: '#000', link: '#fff' }, fonts: {} },
    layout: { header: { style: 'classic', html: '<b>' } },
    script: 'alert(1)',
    css: '.a{}',
  });
  assert.equal(result.ok, false);
  assert.equal(result.theme, null);
  for (const path of ['meta.homepage', 'tokens.colors.link', 'tokens.fonts', 'layout.header.html', 'script', 'css']) {
    assert.ok(paths(result).includes(path), path);
  }
  assert.ok(result.errors.every((error) => error.message === 'is not a known key'));
});

test('invalid values are rejected with path and message', () => {
  const cases = [
    [{ meta: { name: '' } }, 'meta.name', /empty/],
    [{ meta: { name: 'x', version: 'v1' } }, 'meta.version', /semantic version/],
    [{ meta: { name: '<script>' } }, 'meta.name', /not allowed/],
    [{ meta: { name: 'x', tags: ['Dark'] } }, 'meta.tags[0]', /lowercase/],
    [{ meta: { name: 'x', tags: ['a', 'a'] } }, 'meta.tags[1]', /twice/],
    [{ tokens: { colors: { bg: 'url(https://evil.example/x)' } } }, 'tokens.colors.bg', /color/],
    [{ tokens: { colors: { bg: 'red;background:url(x)' } } }, 'tokens.colors.bg', /color/],
    [{ tokens: { colors: { bg: 'expression(alert(1))' } } }, 'tokens.colors.bg', /color/],
    [{ tokens: { colors: { bg: 'var(--x)' } } }, 'tokens.colors.bg', /color/],
    [{ tokens: { colors: { accent: 12 } } }, 'tokens.colors.accent', /color/],
    [{ tokens: { typography: { family: 'Comic Sans' } } }, 'tokens.typography.family', /one of/],
    [{ tokens: { typography: { family: 'https://fonts.example/x.woff' } } }, 'tokens.typography.family', /one of/],
    [{ tokens: { typography: { baseSize: 11 } } }, 'tokens.typography.baseSize', /12 to 20/],
    [{ tokens: { typography: { baseSize: 16.5 } } }, 'tokens.typography.baseSize', /whole number/],
    [{ tokens: { typography: { headingWeight: 950 } } }, 'tokens.typography.headingWeight', /one of/],
    [{ tokens: { typography: { letterSpacing: 1 } } }, 'tokens.typography.letterSpacing', /-0.05 to 0.1/],
    [{ tokens: { typography: { letterSpacing: Number.NaN } } }, 'tokens.typography.letterSpacing', /number/],
    [{ tokens: { radius: { card: 41 } } }, 'tokens.radius.card', /0 to 40/],
    [{ tokens: { shadow: { card: 'glow' } } }, 'tokens.shadow.card', /one of/],
    [{ tokens: { motion: { entrance: 'yes' } } }, 'tokens.motion.entrance', /true or false/],
    [{ layout: { header: { style: 'fixed' } } }, 'layout.header.style', /one of/],
    [{ layout: { header: { sticky: 1 } } }, 'layout.header.sticky', /true or false/],
    [{ layout: { hero: { style: 'video' } } }, 'layout.hero.style', /one of/],
    [{ layout: { products: { columns: 5 } } }, 'layout.products.columns', /one of/],
    [{ layout: { products: { columns: '3' } } }, 'layout.products.columns', /one of/],
    [{ layout: { products: { gap: 100 } } }, 'layout.products.gap', /8 to 32/],
    [{ layout: { products: { cardStyle: 'glass" onload="x' } } }, 'layout.products.cardStyle', /one of/],
    [{ layout: { navigation: { style: 'mega' } } }, 'layout.navigation.style', /one of/],
    [{ layout: { footer: { style: 'none' } } }, 'layout.footer.style', /one of/],
    [{ layout: { sections: ['info', 'ads'] } }, 'layout.sections[1]', /one of/],
    [{ layout: { sections: ['info', 'topBuyers'] } }, 'layout.sections', /must include "products"/],
    [{ layout: { sections: ['products', 'products'] } }, 'layout.sections[1]', /twice/],
    [{ layout: { sections: [] } }, 'layout.sections', /1 to 6/],
    [{ layout: { sections: 'products' } }, 'layout.sections', /list/],
    [{ components: { button: { variant: 'link' } } }, 'components.button.variant', /one of/],
    [{ components: { productCard: { showPriceBadge: 'true' } } }, 'components.productCard.showPriceBadge', /true or false/],
    [{ responsive: { breakpoint: 500 } }, 'responsive.breakpoint', /one of/],
    [{ responsive: { mobile: { columns: 3 } } }, 'responsive.mobile.columns', /one of/],
    [{ customCss: 'body{display:none}' }, 'customCss', /qs-store|body/],
    [{ customCss: '.qs-store{background:url(x)}' }, 'customCss', /url/],
    [{ customCss: 42 }, 'customCss', /string/],
    [{ tokens: [] }, 'tokens', /object/],
  ];
  for (const [patch, path, pattern] of cases) {
    const input = { schemaVersion: 2, meta: { name: 'x' }, ...patch };
    if (!patch.meta) input.meta = { name: 'x' };
    const result = schema.validateTheme(input);
    assert.equal(result.ok, false, JSON.stringify(patch));
    const error = result.errors.find((item) => item.path === path);
    assert.ok(error, `${JSON.stringify(patch)} => ${JSON.stringify(host(result.errors))}`);
    assert.match(error.message, pattern, JSON.stringify(patch));
  }
});

test('missing or wrong schemaVersion and non objects are rejected', () => {
  assert.equal(schema.validateTheme({ meta: { name: 'x' } }).errors[0].path, 'schemaVersion');
  assert.equal(schema.validateTheme({ schemaVersion: 1, meta: { name: 'x' } }).ok, false);
  assert.ok(paths(schema.validateTheme({ schemaVersion: 3, meta: { name: 'x' } })).includes('schemaVersion'));
  assert.ok(paths(schema.validateTheme({ schemaVersion: 2 })).includes('meta'));
  for (const value of [null, 'x', 42, ['a']]) assert.equal(schema.validateTheme(value).ok, false);
});

test('string, list and size limits are enforced', () => {
  const base = { schemaVersion: 2 };
  assert.ok(paths(schema.validateTheme({ ...base, meta: { name: 'x'.repeat(101) } })).includes('meta.name'));
  assert.equal(schema.validateTheme({ ...base, meta: { name: 'x'.repeat(100) } }).ok, true);
  assert.ok(paths(schema.validateTheme({ ...base, meta: { name: 'x', author: 'a'.repeat(101) } })).includes('meta.author'));
  assert.ok(paths(schema.validateTheme({ ...base, meta: { name: 'x', description: 'd'.repeat(501) } })).includes('meta.description'));
  assert.ok(paths(schema.validateTheme({ ...base, meta: { name: 'x', version: `1.0.0-${'a'.repeat(30)}` } })).includes('meta.version'));
  assert.ok(paths(schema.validateTheme({ ...base, meta: { name: 'x', tags: Array.from({ length: 9 }, (_, i) => `t${i}`) } })).includes('meta.tags'));
  assert.ok(paths(schema.validateTheme({ ...base, meta: { name: 'x', tags: ['a'.repeat(25)] } })).includes('meta.tags[0]'));
  assert.ok(paths(schema.validateTheme({ ...base, meta: { name: 'x' }, tokens: { colors: { bg: `#${'f'.repeat(70)}` } } })).includes('tokens.colors.bg'));
  const big = `.qs-store{color:red}${' '.repeat(64 * 1024)}`;
  assert.ok(paths(schema.validateTheme({ ...base, meta: { name: 'x' }, customCss: big })).includes('customCss'));
});

test('a v1 theme maps to v2 and renders the same layout and CSS', () => {
  const v1 = {
    name: 'Aurora',
    author: 'xKotelek',
    version: '1.1.0',
    description: 'Teal.',
    config: { hero: 'gradient', columns: 4, cardStyle: 'glass', glow: true, animate: true },
    css: '.qs-store{--qs-bg:#070f0d}\n.qs-mode-card:hover{box-shadow:0 16px 50px rgba(13,148,136,.32)}',
  };
  const theme = host(schema.toV2(v1));
  assert.equal(theme.schemaVersion, 2);
  assert.deepEqual(theme.meta, { name: 'Aurora', author: 'xKotelek', version: '1.1.0', description: 'Teal.', tags: [] });
  assert.equal(theme.layout.hero.style, 'gradient');
  assert.equal(theme.layout.products.columns, 4);
  assert.equal(theme.layout.products.cardStyle, 'glass');
  assert.equal(theme.tokens.shadow.button, 'glow');
  assert.equal(theme.tokens.motion.entrance, true);
  assert.equal(theme.customCss, '.qs-store{--qs-bg:#070f0d}\n.qs-store .qs-mode-card:hover{box-shadow:0 16px 50px rgba(13,148,136,.32)}');
  assert.equal(schema.validateTheme(theme).ok, true);
  const root = host(css.storeRootProps(theme));
  assert.equal(root.className, 'qs-store qs-glow qs-anim');
  assert.equal(root.attributes['data-hero'], 'gradient');
  assert.equal(root.attributes['data-cols'], '4');
  assert.equal(root.attributes['data-cards'], 'glass');

  const plain = host(schema.toV2({ name: 'Sakura', config: { hero: 'plain', columns: 6, cardStyle: 'weird', glow: false, animate: false } }));
  assert.equal(plain.layout.hero.style, 'minimal');
  assert.equal(plain.layout.products.columns, 3);
  assert.equal(plain.layout.products.cardStyle, 'solid');
  assert.equal(plain.tokens.shadow.button, 'none');
  assert.equal(plain.tokens.motion.entrance, false);
  assert.equal(host(css.storeRootProps(plain)).className, 'qs-store');

  const legacyColors = host(schema.toV2({ colors: { root: { bg: '#111' }, product: { bg: '#222', 'btn:primary': 'red}</style>', 'btn:secondary': '#333' } } }, { name: 'old' }));
  assert.equal(legacyColors.meta.name, 'old');
  assert.deepEqual(
    { bg: legacyColors.tokens.colors.bg, card: legacyColors.tokens.colors.card, accent: legacyColors.tokens.colors.accent, accent2: legacyColors.tokens.colors.accent2 },
    { bg: '#111', card: '#222', accent: '#611aa8', accent2: '#333' }
  );

  const unsafe = schema.convertV1({ name: 'Evil', css: '.a{}</style><script>alert(1)</script>' });
  assert.equal(unsafe.theme.customCss, '');
  assert.equal(unsafe.cssDropped, true);
  assert.ok(unsafe.notes.length > 0);
  assert.equal(schema.toV2(FULL), FULL);
});

test('stored data of either version resolves to a valid v2 theme', () => {
  const v2 = schema.validateTheme(FULL).theme;
  const stored = schema.storedThemeData(v2, { commit: 'a'.repeat(40) });
  assert.equal(stored.description, 'Bright.');
  assert.equal(host(schema.themeFromData(stored)).layout.hero.style, 'split');
  assert.equal(host(schema.themeFromData({ css: '.qs-card{color:red}', config: { columns: 2 } })).layout.products.columns, 2);
  assert.deepEqual(host(schema.themeFromData(null)), host(schema.defaults));
  const broken = { ...stored, definition: { ...stored.definition, customCss: 'body{}' } };
  const recovered = host(schema.themeFromData(broken));
  assert.equal(recovered.customCss, '');
  assert.equal(recovered.layout.hero.style, 'split');
  assert.deepEqual(host(schema.themeFromData({ schemaVersion: 2, definition: { schemaVersion: 2 } })), host(schema.defaults));
});

test('the default theme generates exactly the base storefront values', () => {
  const tokens = css.tokensCss(schema.defaultTheme());
  for (const pair of ['--qs-bg:#0b0b0f', '--qs-fg:#fff', '--qs-muted:#9a9aa6', '--qs-card:#15151b', '--qs-border:rgba(255,255,255,.08)', '--qs-accent:#611aa8', '--qs-accent-2:#a855f7', '--qs-accent-fg:#fff', '--qs-radius:16px', '--qs-btn-radius:12px', '--qs-grid-gap:18px', '--qs-heading-weight:900', '--qs-heading-tracking:-0.03em']) {
    assert.ok(tokens.includes(pair), pair);
  }
  const root = host(css.storeRootProps(schema.defaultTheme()));
  assert.equal(root.className, 'qs-store qs-glow qs-anim');
  assert.equal(root.attributes['data-hero'], 'gradient');
  assert.equal(root.attributes['data-cols'], '3');
  assert.equal(root.attributes['data-cards'], 'solid');
  assert.equal(root.attributes['data-m-cols'], undefined);
  assert.equal(root.attributes['data-sticky'], undefined);
});

test('the bundled quickshop-themes themes are valid v2 themes with valid custom CSS', async (t) => {
  const dir = new URL('../../quickshop-themes/themes/', import.meta.url);
  let names;
  try {
    names = await readdir(dir);
  } catch {
    t.skip('quickshop-themes is not checked out next to quickshop');
    return;
  }
  const themes = names.filter((name) => /^[a-z0-9][a-z0-9_-]*$/.test(name));
  assert.ok(themes.length >= 10);
  for (const name of themes) {
    const meta = JSON.parse(await readFile(new URL(`${name}/theme.json`, dir), 'utf8'));
    const style = await readFile(new URL(`${name}/style.css`, dir), 'utf8').catch(() => null);
    const result = schema.validateTheme(style === null ? meta : { ...meta, customCss: style });
    assert.deepEqual(host(result.errors), [], name);
    assert.ok(css.safeThemeCss(style ?? '') !== null, `${name} style.css also passes the legacy loader`);
  }
});
