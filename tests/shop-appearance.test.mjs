import assert from 'node:assert/strict';
import { test } from 'node:test';

import { jsxRuntime, load } from './helpers/load.mjs';

const lib = () => load('lib/shop-appearance.js');
// Values from the loaded modules live in another realm, so compare them as plain JSON.
const plain = (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));

test('look settings accept only known keys and supported values', async () => {
  const { sanitizeAppearance } = await lib();
  const good = sanitizeAppearance({ accent: '#FF8800', header: 'bar', columns: 4, stickyHeader: true, sections: ['products', 'motd'], hero: null });
  assert.equal(good.ok, true);
  assert.deepEqual(plain(good.appearance), { accent: '#ff8800', header: 'bar', columns: 4, stickyHeader: true, sections: ['products', 'motd'] });

  for (const bad of [
    { customCss: 'body{display:none}' },
    { accent: 'red' },
    { accent: '#ff880080' },
    { columns: 5 },
    { header: 'giant' },
    { stickyHeader: 'yes' },
    { sections: ['motd'] },
    { sections: ['products', 'products'] },
    { sections: ['products', 'nope'] },
    [],
    'bar',
  ]) {
    assert.equal(sanitizeAppearance(bad).ok, false, JSON.stringify(bad));
  }
  assert.deepEqual(plain(sanitizeAppearance(null)), { ok: true, appearance: null, errors: [] });
  assert.equal(sanitizeAppearance({}).appearance, null);
});

test('stored look settings drop retired values instead of failing the store', async () => {
  const { storedAppearance } = await lib();
  assert.deepEqual(plain(storedAppearance({ header: 'bar', hero: 'retired', theme: 'x', accent: '#123456' })), { header: 'bar', accent: '#123456' });
  assert.equal(storedAppearance('nope'), null);
  assert.equal(storedAppearance({ hero: 'retired' }), null);
});

test('look settings layer on the theme without touching it, and keep button text readable', async () => {
  const { applyAppearance, appearanceDefaults } = await lib();
  const { defaultTheme, applyPalette } = await load('lib/theme-schema.js');
  const theme = defaultTheme();
  theme.palettes = [{ id: 'day', name: 'Day', scheme: 'light', colors: { ...theme.tokens.colors, accent: '#0000ff' } }];
  const before = JSON.stringify(theme);

  const out = applyAppearance(applyPalette(theme, 'day'), { accent: '#ffee00', header: 'bar', columns: 2, sections: ['products'], entrance: false });
  assert.equal(JSON.stringify(theme), before, 'the theme object is not mutated');
  assert.equal(out.tokens.colors.accent, '#ffee00', 'the shop accent wins over the palette');
  assert.equal(out.tokens.colors.accentFg, '#111111', 'dark text on a light accent');
  assert.equal(out.layout.header.style, 'bar');
  assert.equal(out.layout.products.columns, 2);
  assert.deepEqual(plain(out.layout.sections), ['products']);
  assert.equal(out.tokens.motion.entrance, false);
  assert.equal(out.activePalette.id, 'day');

  assert.equal(applyAppearance(theme, null), theme);
  assert.equal(applyAppearance(theme, { hero: 'retired' }), theme);

  const defaults = appearanceDefaults(theme);
  assert.equal(defaults.header, theme.layout.header.style);
  assert.equal(defaults.productLayout, 'grid');
  assert.equal(defaults.headingFont, null);
});

test('the storefront renders the shop look on top of its theme', async () => {
  const prisma = {
    shop: {
      findUnique: async () => ({
        id: 'shop_1', name: 'Craft', logo: null, currency: 'USD', locale: 'en', theme: null, themePalette: null, networkIp: null, motd: null,
        ownerId: 'u1', onboardingCompleted: true, owner: { accountType: 'BASIC' },
        appearance: { header: 'bar', columns: 2, accent: '#22aa44', customCss: 'body{display:none}' },
        categories: [], products: [{ id: 'p1', name: 'VIP', icon: null, price: 5, categoryId: null }],
      }),
    },
    theme: { findUnique: async () => null },
    $queryRaw: async () => [],
  };
  const page = await load('app/shop/[id]/page.js', {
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
  const tree = await page.default({ params: Promise.resolve({ id: 'shop_1' }), searchParams: Promise.resolve({}) });
  assert.equal(tree.props['data-header'], 'bar');
  assert.equal(tree.props['data-cols'], '2');
  const css = JSON.stringify(tree);
  assert.match(css, /--qs-accent:#22aa44/);
  assert.doesNotMatch(css, /body\{display:none\}/, 'keys outside the look settings never reach the page');
});

test('only the owner saves look settings, and the API rejects what the store cannot render', async () => {
  const updates = [];
  const shop = { id: 'shop_1', ownerId: 'owner', theme: null, themePalette: null, appearance: null, owner: { accountType: 'BASIC' } };
  const prisma = {
    shop: {
      findFirst: async () => shop,
      update: async ({ data }) => {
        updates.push(data);
        return { themePalette: data.themePalette ?? null, appearance: data.appearance };
      },
    },
    theme: { findUnique: async () => null },
  };
  const route = (user) =>
    load('app/api/shops/[id]/appearance/route.js', {
      mocks: {
        '@prisma/client': { Prisma: { DbNull: 'DB_NULL' } },
        '@/lib/prisma': { prisma },
        '@/lib/api': {
          requireUser: async () => ({ user: { id: user } }),
          requireShop: async () => shop,
          ok: (data, init) => Response.json({ error: false, ...data }, init),
          fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
        },
        '@/lib/ratelimit': { rateLimit: async () => ({ ok: true }), tooMany: () => new Response(null, { status: 429 }) },
        '@/lib/same-origin': { sameOrigin: () => true },
      },
    });
  const put = (body) => new Request('https://quickshop.test/api/shops/shop_1/appearance', { method: 'PUT', body: JSON.stringify(body) });
  const params = Promise.resolve({ id: 'shop_1' });

  const member = await route('member');
  assert.equal((await member.PUT(put({ appearance: { header: 'bar' } }), { params })).status, 403);

  const owner = await route('owner');
  assert.equal((await owner.PUT(put({ appearance: { customCss: 'x' } }), { params })).status, 400);
  assert.equal((await owner.PUT(put({ appearance: { header: 'bar' }, palette: 'nope' }), { params })).status, 404);
  assert.equal(updates.length, 0);

  const saved = await owner.PUT(put({ appearance: { header: 'bar', accent: '#ABCDEF' } }), { params });
  assert.equal(saved.status, 200);
  assert.deepEqual(plain(updates.pop()), { appearance: { header: 'bar', accent: '#abcdef' } });

  await owner.PUT(put({ appearance: null }), { params });
  assert.deepEqual(plain(updates.pop()), { appearance: 'DB_NULL' });

  const read = await (await owner.GET(new Request('https://quickshop.test/x'), { params })).json();
  assert.equal(read.canEdit, true);
  assert.equal(read.theme, null);
  assert.ok(read.fields.includes('accent'));
});

test('theme CSS that repeats its own colors no longer hides editor and shop color changes', async () => {
  const { dropTokenEchoes } = await load('lib/theme-drafts.js');
  const colors = { bg: '#101010', accent: '#B8101F', accent2: '#a10e1c' };
  const css = '.qs-store{--qs-bg:#101010;--qs-accent:#b8101f;--qs-bk:1px;--qs-accent-2:#00ff00}.qs-store .qs-btn{color:red}@media (max-width:640px){.qs-store{--qs-bg:#101010}}';
  assert.equal(
    dropTokenEchoes(css, colors),
    '.qs-store{--qs-bk:1px;--qs-accent-2:#00ff00}.qs-store .qs-btn{color:red}@media (max-width:640px){.qs-store{--qs-bg:#101010}}',
    'only exact repeats on top-level .qs-store go; different values, other rules and nested rules stay'
  );
  assert.equal(dropTokenEchoes('.qs-store{--qs-bg:#101010}', colors), '');
  assert.equal(dropTokenEchoes('.qs-store .qs-card{--qs-bg:#101010}', colors), '.qs-store .qs-card{--qs-bg:#101010}');

  const { applyAppearance, appearanceCss } = await lib();
  const { defaultTheme } = await load('lib/theme-schema.js');
  const shop = applyAppearance(defaultTheme(), { accent: '#ffee00', accent2: '#123456' });
  assert.equal(appearanceCss(shop), '.qs-store.qs-store.qs-store{--qs-accent:#ffee00;--qs-accent-fg:#111111;--qs-accent-2:#123456}\n');
  assert.equal(appearanceCss(defaultTheme()), '');
  assert.equal(appearanceCss({ shopColors: { accent: 'red;}body{display:none' } }), '');
});

test('the section order accepts the widget sections, and look settings saved before them still parse', async () => {
  const { sanitizeAppearance, storedAppearance } = await lib();
  const withWidgets = sanitizeAppearance({ sections: ['info', 'network', 'motd', 'goal', 'products', 'recent', 'topBuyers'] });
  assert.equal(withWidgets.ok, true);
  assert.deepEqual(plain(withWidgets.appearance.sections), ['info', 'network', 'motd', 'goal', 'products', 'recent', 'topBuyers']);
  assert.equal(sanitizeAppearance({ sections: ['products', 'goal', 'goal'] }).ok, false);
  assert.equal(sanitizeAppearance({ sections: ['products', 'community'] }).ok, false);
  const old = { accent: '#ff8800', sections: ['info', 'network', 'motd', 'products', 'categories', 'topBuyers'] };
  assert.deepEqual(plain(storedAppearance(old)), old);
  assert.equal(sanitizeAppearance(old).ok, true);
  const schema = await load('lib/theme-schema.js');
  assert.equal(typeof schema.themeFromData, 'function');
});
