import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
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

function findAll(tree, predicate, found = []) {
  if (!tree || typeof tree !== 'object') return found;
  if (predicate(tree)) found.push(tree);
  for (const child of children(tree)) findAll(child, predicate, found);
  return found;
}

const byClass = (name) => (node) => typeof node.props?.className === 'string' && node.props.className.split(' ').includes(name);

async function renderShop(env = {}) {
  const shop = {
    id: 'shop_1', name: 'Craft', logo: null, currency: 'USD', theme: null, networkIp: null, motd: null, onboardingCompleted: true,
    owner: { accountType: 'BASIC' },
    categories: [],
    products: [{ id: 'p1', name: 'VIP', icon: null, price: 5, categoryId: null }],
  };
  const page = await load('app/shop/[id]/page.js', {
    jsx: true,
    env,
    mocks: {
      'react/jsx-runtime': jsxRuntime(),
      'next/link': { default: 'Link' },
      'next/navigation': { notFound: () => { throw new Error('NEXT_NOT_FOUND'); } },
      '@/lib/prisma': { prisma: { shop: { findUnique: async () => shop }, theme: { findUnique: async () => null }, $queryRaw: async () => [] } },
      '@/lib/mcstatus': { fetchPlayerCount: async () => null },
      '@/components/storefront/StorefrontProducts': { default: StorefrontProducts },
      '@/components/storefront/StorefrontNetwork': { default: StorefrontNetwork },
      '@/components/storefront/StorefrontMotd': { default: StorefrontMotd },
    },
  });
  return page.default({ params: Promise.resolve({ id: 'shop_1' }), searchParams: Promise.resolve({}) });
}

test('the storefront footer keeps its current output while the legal flag is off', async () => {
  for (const env of [{}, { LEGAL_V2_PUBLISHED: 'false' }]) {
    const tree = await renderShop(env);
    const footer = findAll(tree, byClass('qs-footer'))[0];
    assert.deepEqual(children(footer).map((node) => node.props.className), ['qs-footer-brand', 'qs-footer-credit']);
    assert.equal(findAll(tree, byClass('qs-footer-legal')).length, 0);
    assert.equal(findAll(tree, (node) => node.type === StorefrontProducts)[0].props.legal, false);
  }
});

test('with the legal flag on the storefront footer links to the terms, privacy and cookie policies', async () => {
  const tree = await renderShop({ LEGAL_V2_PUBLISHED: 'true' });
  const footer = findAll(tree, byClass('qs-footer'))[0];
  assert.deepEqual(children(footer).map((node) => node.props.className), ['qs-footer-brand', 'qs-footer-credit', 'qs-footer-legal']);
  const links = findAll(footer, byClass('qs-footer-legal-link'));
  assert.deepEqual(links.map((link) => link.props.href), ['/terms?lang=en', '/privacy?lang=en', '/cookies?lang=en']);
  for (const link of links) {
    assert.equal(link.type, 'a');
    assert.equal(link.props.rel, 'noopener noreferrer');
  }
  assert.equal(findAll(tree, (node) => node.type === StorefrontProducts)[0].props.legal, true);
});

test('the legal footer and buyer notice classes are protected by the theme DOM contract', async () => {
  const contract = await load('lib/theme-contract.js');
  const css = await load('lib/theme-css.js');
  for (const name of ['qs-footer-legal', 'qs-footer-legal-link', 'qs-buyer-notice']) {
    assert.ok(contract.STORE_CLASSES.includes(name), name);
    assert.ok(contract.PROTECTED_CLASSES.includes(name), name);
  }
  const check = (source) => css.checkCustomCss(source);
  assert.equal(check('.qs-store .qs-footer-legal{display:none}').ok, false);
  assert.equal(check('.qs-store .qs-footer-legal-link{opacity:0}').ok, false);
  assert.equal(check('.qs-store .qs-buyer-notice{font-size:0}').ok, false);
  assert.equal(check('.qs-store .qs-footer-legal-link{color:#fff}').ok, true);
});

const LAYER = { portal: true };

async function loadProducts(legal) {
  const state = [];
  const react = {
    useState: (initial) => {
      const value = state.length === 3 ? true : state.length === 15 ? LAYER : typeof initial === 'function' ? initial() : initial;
      state.push(value);
      return [value, () => {}];
    },
    useEffect: () => {},
    useMemo: (fn) => fn(),
    useRef: (initial) => ({ current: initial }),
  };
  const mod = await load('components/storefront/StorefrontProducts.js', {
    jsx: true,
    mocks: { 'react/jsx-runtime': jsxRuntime(), react, 'react-dom': { createPortal: (node, target) => ({ type: 'Portal', props: { children: node, target } }) } },
  });
  const tree = mod.default({ shopId: 'shop_1', products: [{ id: 'p1', name: 'VIP', price: 5, priceLabel: '$5.00' }], currency: 'USD', legal });
  return { mod, tree };
}

test('the checkout step shows a plain buyer notice without a checkbox only when the flag is on', async () => {
  const off = await loadProducts(false);
  assert.ok(findAll(off.tree, byClass('qs-modal')).length > 0);
  assert.equal(findAll(off.tree, (node) => node.type === off.mod.BuyerNotice).length, 0);

  const on = await loadProducts(true);
  const modal = findAll(on.tree, byClass('qs-modal'))[0];
  assert.equal(findAll(modal, (node) => node.type === on.mod.BuyerNotice).length, 1);

  const notice = on.mod.BuyerNotice();
  assert.equal(notice.props.className, 'qs-buyer-notice');
  const text = JSON.stringify(notice);
  assert.match(text, /buying from the shop owner, who is the seller/);
  assert.deepEqual(findAll(notice, (node) => node.type === 'a').map((link) => link.props.href), ['/terms?lang=en', '/privacy?lang=en']);
  assert.equal(findAll(notice, (node) => node.type === 'input').length, 0);
});

test('the theme preview frame follows the legal flag', async () => {
  const source = await readFile(new URL('../src/components/storefront/ThemePreviewFrame.js', import.meta.url), 'utf8');
  assert.match(source, /const legal = useLegalPublished\(\);/);
  assert.match(source, /preview: true,\s+legal,/);
});

async function sources(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) out.push(...(await sources(path)));
    else if (entry.name.endsWith('.js')) out.push(path);
  }
  return out;
}

test('every client call to a legally gated route goes through legalFetch', async () => {
  const root = new URL('../src', import.meta.url).pathname;
  const files = (await sources(root)).filter((file) => !file.includes('/src/app/api/') && !file.includes('/src/lib/'));
  const gated = [
    { name: 'POST /api/shops', route: /["`]\/api\/shops["`],\s*\{\s*method:\s*"POST"/ },
    { name: '/api/subscription/checkout', route: /["`]\/api\/subscription\/checkout["`]/ },
    { name: '/api/stripe/connect', route: /["`]\/api\/stripe\/connect["`]/ },
  ];
  const found = new Set();
  for (const file of files) {
    const source = await readFile(file, 'utf8');
    const callers = gated.filter(({ route }) => route.test(source));
    if (callers.length === 0) continue;
    for (const { name } of callers) found.add(name);
    assert.match(source, /import \{ legalFetch \} from "@\/lib\/legal-client";/, file);
    const plain = source.replace(/legalFetch\(/g, 'LEGAL(');
    assert.doesNotMatch(plain, /(?<![A-Za-z])fetch\(\s*(endpoint|["`]\/api\/(shops|subscription\/checkout|stripe\/connect)["`]\s*,\s*\{\s*method:\s*"POST")/, file);
  }
  assert.deepEqual([...found].sort(), ['/api/stripe/connect', '/api/subscription/checkout', 'POST /api/shops']);

  const install = await readFile(`${root}/app/app/themes/[id]/install/page.js`, 'utf8');
  assert.doesNotMatch(install, /method:\s*"POST"/);
  assert.match(install, /href="\/app\/new"/);
});

test('theme shadows and backgrounds cannot cover the buyer notice or the legal footer links', async () => {
  const protect = await load('lib/storefront-protect.js');
  const css = protect.protectionCss({ tokens: { colors: { bg: '#101010' } } });
  const rule = (selector) => css.split('\n').find((line) => line.startsWith(selector));
  const notice = rule('.qs-store>.qs-layer .qs-modal .qs-buyer-notice{');
  assert.match(notice, /z-index:3!important/);
  assert.match(notice, /box-shadow:none!important/);
  assert.match(notice, /background-image:none!important/);
  assert.match(rule('.qs-store>.qs-layer .qs-modal-actions{'), /box-shadow:none!important/);
  const legal = rule('.qs-store>.qs-layer>.qs-footer>.qs-footer-legal{');
  assert.match(legal, /z-index:3!important/);
  assert.match(legal, /background-color:#101010!important/);
  assert.match(legal, /box-shadow:none!important/);
  assert.match(rule('.qs-store>.qs-layer>.qs-footer>.qs-footer-legal>.qs-footer-legal-link{'), /box-shadow:none!important/);
  assert.match(rule('.qs-store>.qs-layer .qs-modal-actions>button,'), /box-shadow:none!important/);
});
