import assert from 'node:assert/strict';
import { test } from 'node:test';

import { jsxRuntime, load } from './helpers/load.mjs';

function StorefrontProducts() {}
function StorefrontNetwork() {}
function StorefrontMotd() {}

function children(node) {
  const value = node?.props?.children;
  if (value === undefined || value === null || value === false) return [];
  return Array.from((Array.isArray(value) ? value : [value]).flat(Infinity)).filter((child) => child !== null && child !== undefined && child !== false);
}

function walk(node, visit) {
  if (!node || typeof node !== 'object') return;
  visit(node);
  for (const child of children(node)) walk(child, visit);
}

function findAll(tree, predicate) {
  const found = [];
  walk(tree, (node) => {
    if (predicate(node)) found.push(node);
  });
  return found;
}

const byClass = (name) => (node) => typeof node.props?.className === 'string' && node.props.className.split(' ').includes(name);

async function render({ theme = null, plan = 'BASIC', themeRow, shop: shopPatch = {}, topBuyers = [] } = {}) {
  const lookups = [];
  const shop = {
    id: 'shop_1', name: 'Craft', logo: null, currency: 'USD', theme, networkIp: 'play.example.net', onboardingCompleted: true,
    owner: { accountType: plan },
    categories: [{ id: 'cat_1', name: 'Ranks', icon: null }],
    products: [{ id: 'p1', name: 'VIP', icon: null, price: 5, categoryId: 'cat_1' }],
    ...shopPatch,
  };
  const prisma = {
    shop: { findUnique: async () => shop },
    theme: { findUnique: async ({ where }) => { lookups.push(where.id); return themeRow ?? null; } },
    $queryRaw: async () => topBuyers,
  };
  const page = await load('app/shop/[id]/page.js', {
    jsx: true,
    mocks: {
      'react/jsx-runtime': jsxRuntime(),
      'next/link': { default: 'Link' },
      'next/navigation': { notFound: () => { throw new Error('NEXT_NOT_FOUND'); } },
      '@/lib/prisma': { prisma },
      '@/lib/mcstatus': { fetchPlayerCount: async () => ({ online: 3 }) },
      '@/components/storefront/StorefrontProducts': { default: StorefrontProducts },
      '@/components/storefront/StorefrontNetwork': { default: StorefrontNetwork },
      '@/components/storefront/StorefrontMotd': { default: StorefrontMotd },
    },
  });
  const tree = await page.default({ params: Promise.resolve({ id: 'shop_1' }), searchParams: Promise.resolve({}) });
  const css = findAll(tree, (node) => node.type === 'style')[0].props.dangerouslySetInnerHTML.__html;
  return { tree, css, lookups };
}

const V1_ROW = {
  proOnly: false,
  data: {
    author: 'xKotelek',
    config: { hero: 'minimal', columns: 4, cardStyle: 'glass', glow: false, animate: true },
    css: '.qs-store{--qs-bg:#120a0e}\n.qs-header::after{content:"";position:absolute}\nbody{display:none}',
  },
};

const V2_DEFINITION = {
  schemaVersion: 2,
  meta: { name: 'Neo' },
  tokens: { colors: { accent: '#ff00aa' }, shadow: { button: 'md' }, motion: { entrance: false } },
  layout: {
    header: { style: 'classic', sticky: true },
    hero: { style: 'split' },
    products: { columns: 2, gap: 24, cardStyle: 'outline' },
    navigation: { style: 'pills' },
    footer: { style: 'columns' },
    sections: ['motd', 'products', 'categories', 'topBuyers', 'info', 'network'],
    banners: { style: 'full' },
  },
  components: { button: { variant: 'outline', shape: 'pill' }, input: { style: 'underline' }, productCard: { variant: 'compact', showPriceBadge: true }, badge: { style: 'soft' }, notice: { variant: 'solid' } },
  responsive: { breakpoint: 768, mobile: { columns: 1, headerStyle: 'minimal' } },
  customCss: '.qs-store .qs-card:hover{border-color:var(--qs-accent)}',
};

const v2Row = (extra = {}) => ({ proOnly: false, data: { schemaVersion: 2, definition: V2_DEFINITION, author: null, version: null, description: null, tags: [] }, ...extra });

test('a shop without a theme renders the default look with the base classes and sections', async () => {
  const { tree, css, lookups } = await render();
  assert.deepEqual(lookups, []);
  assert.equal(tree.props.className, 'qs-store qs-glow qs-anim');
  assert.equal(tree.props['data-hero'], 'gradient');
  assert.equal(tree.props['data-cols'], '3');
  assert.equal(tree.props['data-cards'], 'solid');
  assert.equal(tree.props['data-header'], 'centered');
  assert.equal(tree.props['data-nav'], 'cards');
  assert.ok(css.includes('.qs-store{--qs-bg:#0b0b0f;'));
  assert.ok(css.includes('.qs-store[data-hero="gradient"] .qs-header::before'));

  const brand = findAll(tree, byClass('qs-brand'))[0];
  const inHeader = children(brand).map((node) => node.props?.className ?? node.type?.name ?? node.type);
  assert.deepEqual(inHeader, ['qs-title', 'qs-sub', 'StorefrontNetwork']);
  const sections = findAll(tree, (node) => node.type === 'section').map((node) => node.props['data-section']);
  assert.deepEqual(sections, ['products']);
  assert.equal(findAll(tree, byClass('qs-motd')).length, 0);
  assert.equal(findAll(tree, byClass('qs-hero-art')).length, 0);
  const products = findAll(tree, (node) => node.type === StorefrontProducts)[0];
  assert.equal(products.props.navigation, 'cards');
  assert.equal(products.props.showCategories, true);
  assert.equal(products.props.showPriceBadge, false);
  assert.equal(findAll(tree, byClass('qs-footer-credit')).length, 1);
});

test('a v1 theme keeps its layout attributes and its CSS is scoped through the checker', async () => {
  const { tree, css, lookups } = await render({ theme: 'sakura', themeRow: V1_ROW });
  assert.deepEqual(lookups, ['sakura']);
  assert.equal(tree.props.className, 'qs-store qs-anim');
  assert.equal(tree.props['data-hero'], 'minimal');
  assert.equal(tree.props['data-cols'], '4');
  assert.equal(tree.props['data-cards'], 'glass');
  assert.ok(!css.includes('#120a0e'));
  assert.ok(!css.includes('body{display:none}'));
});

test('a v1 theme with only safe CSS renders it scoped under .qs-store', async () => {
  const row = { ...V1_ROW, data: { ...V1_ROW.data, css: '.qs-store{--qs-bg:#120a0e}\n.qs-header::after{content:"";position:absolute}' } };
  const { css } = await render({ theme: 'sakura', themeRow: row });
  assert.ok(css.includes('.qs-store{--qs-bg:#120a0e}\n.qs-store .qs-header:where(:not(.qs-layer *))::after{content:"";position:absolute}'));
  assert.ok(!css.includes('body{display:none}'));
});

test('a v2 theme drives root attributes, variant classes, section order and generated CSS', async () => {
  const { tree, css } = await render({ theme: 'neo', themeRow: v2Row(), topBuyers: [{ nickname: 'Steve', total: 10 }] });
  assert.equal(tree.props.className, 'qs-store');
  const expected = {
    'data-header': 'classic', 'data-sticky': 'true', 'data-hero': 'split', 'data-cols': '2', 'data-cards': 'outline',
    'data-nav': 'pills', 'data-footer': 'columns', 'data-banners': 'full', 'data-button': 'outline', 'data-button-shape': 'pill',
    'data-input': 'underline', 'data-card-variant': 'compact', 'data-price-badge': 'true', 'data-badge': 'soft', 'data-notice': 'solid',
    'data-spacing': 'normal', 'data-m-cols': '1', 'data-m-header': 'minimal',
  };
  for (const [name, value] of Object.entries(expected)) assert.equal(tree.props[name], value, name);
  assert.equal(findAll(tree, byClass('qs-hero-art')).length, 1);
  const brand = findAll(tree, byClass('qs-brand'))[0];
  assert.deepEqual(children(brand).map((node) => node.props?.className), ['qs-title']);
  const sections = findAll(tree, (node) => node.type === 'section');
  assert.deepEqual(sections.map((node) => node.props['data-section']), ['products', 'topBuyers', 'info', 'network']);
  assert.deepEqual(sections.map((node) => node.props.className), ['qs-section qs-section-products', 'qs-section qs-section-topBuyers', 'qs-section qs-section-info', 'qs-section qs-section-network']);
  const products = findAll(tree, (node) => node.type === StorefrontProducts)[0];
  assert.equal(products.props.navigation, 'pills');
  assert.equal(products.props.showPriceBadge, true);
  assert.ok(css.includes('--qs-accent:#ff00aa'));
  assert.ok(css.includes('--qs-grid-gap:24px'));
  assert.ok(css.includes('@media (max-width:768px){.qs-store[data-m-cols="1"] .qs-grid'));
  assert.ok(css.includes('.qs-store[data-m-header="minimal"] .qs-header'));
  assert.ok(css.includes('.qs-store .qs-card:hover:where(:not(.qs-layer *)){border-color:var(--qs-accent)}.qs-store .qs-card:hover:where(.qs-layer *){border-color:var(--qs-accent)}'));
  for (const name of ['data-header="classic"', 'data-button="outline"', 'data-input="underline"', 'data-nav="pills"', 'data-footer="columns"', 'data-card-variant="compact"', 'data-price-badge="true"', 'data-notice="solid"', 'data-cards="outline"', 'data-hero="split"', 'data-banners="full"', 'data-badge="soft"', 'data-sticky="true"']) {
    assert.ok(css.includes(`.qs-store[${name}]`), name);
  }
});

test('leaving categories out of the sections hides category navigation', async () => {
  const row = v2Row();
  row.data.definition = { ...V2_DEFINITION, layout: { ...V2_DEFINITION.layout, sections: ['info', 'products'] } };
  const { tree } = await render({ theme: 'neo', themeRow: row });
  const products = findAll(tree, (node) => node.type === StorefrontProducts)[0];
  assert.equal(products.props.showCategories, false);
  assert.deepEqual(findAll(tree, (node) => node.type === 'section').map((node) => node.props['data-section']), ['products']);
});

test('a Pro theme renders as the default theme when the owner is not on Pro, never a 404', async () => {
  const basic = await render({ theme: 'neo', themeRow: v2Row({ proOnly: true }), plan: 'BASIC' });
  assert.equal(basic.tree.props['data-hero'], 'gradient');
  assert.equal(basic.tree.props['data-header'], 'centered');
  assert.ok(!basic.css.includes('#ff00aa'));
  assert.ok(!basic.css.includes('border-color:var(--qs-accent)}'));

  const pro = await render({ theme: 'neo', themeRow: v2Row({ proOnly: true }), plan: 'PRO' });
  assert.equal(pro.tree.props['data-hero'], 'split');
  assert.ok(pro.css.includes('#ff00aa'));
});

test('a retired or missing theme still renders, and an offline shop is still a 404', async () => {
  const retired = v2Row();
  retired.data = { ...retired.data, retired: true };
  assert.equal((await render({ theme: 'neo', themeRow: retired })).tree.props['data-hero'], 'split');
  assert.equal((await render({ theme: 'gone', themeRow: null })).tree.props['data-hero'], 'gradient');
  await assert.rejects(render({ shop: { onboardingCompleted: false } }), /NEXT_NOT_FOUND/);
});

test('the products component renders tab navigation and price badges from the theme', async () => {
  const state = [];
  const react = {
    useState: (initial) => { state.push(initial); return [initial, () => {}]; },
    useMemo: (fn) => fn(),
    useEffect: () => {},
    useRef: (initial) => ({ current: initial }),
    useId: () => 'qs',
  };
  const mod = await load('components/storefront/StorefrontProducts.js', {
    jsx: true,
    mocks: { 'react/jsx-runtime': jsxRuntime(), react, 'react-dom': { createPortal: () => null }, '@/lib/currencies': { formatMoney: (value) => `$${value}`, minimumOrder: () => 0.5 } },
  });
  const props = {
    shopId: 'shop_1',
    currency: 'USD',
    categories: [{ id: 'cat_1', name: 'Ranks', icon: null }, { id: 'cat_2', name: 'Empty', icon: null }],
    products: [{ id: 'p1', name: 'VIP', icon: null, price: 5, priceLabel: '$5', categoryId: 'cat_1' }],
  };
  const cards = mod.default({ ...props });
  assert.equal(findAll(cards, byClass('qs-modes')).length, 1);
  assert.equal(findAll(cards, byClass('qs-tabs')).length, 0);
  assert.equal(findAll(cards, byClass('qs-price-badge')).length, 0);

  for (const navigation of ['tabs', 'pills', 'sidebar']) {
    const tree = mod.default({ ...props, navigation, showPriceBadge: true });
    const tabs = findAll(tree, byClass('qs-tab'));
    assert.deepEqual(tabs.map((tab) => children(tab).filter((child) => typeof child === 'string').join('')), ['All items', 'Ranks']);
    assert.equal(tabs[0].props.className, 'qs-tab active');
    assert.equal(findAll(tree, byClass('qs-modes')).length, 0);
    assert.equal(findAll(tree, byClass('qs-sidebar')).length, navigation === 'sidebar' ? 1 : 0);
    assert.equal(findAll(tree, byClass('qs-catalog')).length, 1);
    const badge = findAll(tree, byClass('qs-price-badge'));
    assert.equal(badge.length, 1);
    assert.deepEqual(children(badge[0]), ['$5']);
  }

  const flat = mod.default({ ...props, navigation: 'tabs', showCategories: false });
  assert.equal(findAll(flat, byClass('qs-tabs')).length, 0);
  assert.equal(findAll(flat, byClass('qs-grid')).length, 1);
});

test('the storefront ships the motion library premium themes animate with, and entrance animations release hover transforms', async () => {
  const { STOREFRONT_CSS } = await load('lib/storefront-css.js');
  for (const name of ['qsSpin', 'qsSpinReverse', 'qsDrift', 'qsShimmer', 'qsFloat', 'qsEmber', 'qsTwinkle', 'qsSway', 'qsHue', 'qsBreathe', 'qsSweep', 'qsGlow']) {
    assert.match(STOREFRONT_CSS, new RegExp(`@keyframes ${name}\\{`), name);
  }
  assert.match(STOREFRONT_CSS, /qsFadeUp \.55s backwards/);
  assert.doesNotMatch(STOREFRONT_CSS, /qsFadeUp \.55s both/);
  assert.match(STOREFRONT_CSS, /@media \(prefers-reduced-motion:reduce\)\{\.qs-store \*,\.qs-store \*::before,\.qs-store \*::after\{animation:none!important\}/);
});
