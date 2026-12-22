import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, test } from 'node:test';

import { jsxRuntime, jsonRequest, load } from './helpers/load.mjs';
import { bridge, closePrisma, dbSkip, dropUsers, makeShop, makeUser, testPrisma, uid } from './helpers/db.mjs';

const locales = await load('lib/locales.js');
const i18n = await load('lib/storefront-i18n.js');
const placeholders = (text) => (String(text).match(/\{\w+\}/g) ?? []).sort();

after(async () => {
  if (!dbSkip) await closePrisma();
});

test('every storefront text exists in all eight languages with the same placeholders and plural forms', async () => {
  const source = await readFile(new URL('../src/lib/storefront-i18n.js', import.meta.url), 'utf8');
  const keys = [...source.slice(source.indexOf('  en: {'), source.indexOf('  pl: {')).matchAll(/^ {4}(\w+):/gm)].map((match) => match[1]);
  assert.ok(keys.length > 50);
  for (const code of locales.LOCALE_CODES) {
    const block = source.slice(source.indexOf(`  ${code}: {`));
    for (const key of keys) {
      assert.match(block, new RegExp(`^ {4}${key}:`, 'm'), `${code}.${key}`);
      for (const count of [0, 1, 2, 3, 5, 22, 25]) {
        const text = i18n.storefrontText(code, key, { count, price: '{price}', total: '{total}', product: '{product}', shop: '{shop}' });
        assert.ok(text && text !== key, `${code}.${key}`);
      }
      assert.deepEqual(placeholders(i18n.storefrontText(code, key)), placeholders(i18n.storefrontText('en', key)), `${code}.${key}`);
    }
  }
  assert.equal(i18n.storefrontText('pl', 'itemCount', { count: 1 }), '1 przedmiot');
  assert.equal(i18n.storefrontText('pl', 'itemCount', { count: 3 }), '3 przedmioty');
  assert.equal(i18n.storefrontText('pl', 'itemCount', { count: 12 }), '12 przedmiotów');
  assert.equal(i18n.storefrontText('cs', 'itemCount', { count: 7 }), '7 položek');
  assert.equal(i18n.storefrontText('en', 'itemCount', { count: 1 }), '1 item');
  assert.equal(i18n.storefrontText('xx', 'addToCart'), 'Add to cart');
});

test('every message the checkout and voucher routes show buyers is translated', async () => {
  const sources = await Promise.all(['checkout', 'redeem'].map((name) => readFile(new URL(`../src/app/api/storefront/[id]/${name}/route.js`, import.meta.url), 'utf8')));
  const nickname = await load('lib/nickname.js');
  const routing = await load('lib/order-routing.js');
  const messages = new Set([nickname.NICKNAME_MESSAGE, routing.MIXED_SERVERS_MESSAGE]);
  for (const source of sources) for (const match of source.matchAll(/say\("([^"]+)"\)/g)) messages.add(match[1]);
  assert.ok(messages.size >= 15, String(messages.size));
  for (const code of locales.LOCALE_CODES.filter((item) => item !== 'en')) {
    for (const message of messages) assert.notEqual(i18n.storefrontMessage(code, message), message, `${code}: ${message}`);
  }
  assert.equal(i18n.storefrontMessage('en', 'Your cart is empty'), 'Your cart is empty');
  assert.equal(i18n.storefrontMessage('de', 'Something new'), 'Something new');
});

function StorefrontProducts() {}
function StorefrontNetwork() {}
function StorefrontMotd() {}

function children(node) {
  const value = node?.props?.children;
  if (value === undefined || value === null || value === false) return [];
  return Array.from((Array.isArray(value) ? value : [value]).flat(Infinity)).filter((child) => child !== null && child !== undefined && child !== false);
}

function strings(tree, out = []) {
  if (typeof tree === 'string') out.push(tree);
  else if (tree && typeof tree === 'object') for (const child of children(tree)) strings(child, out);
  return out;
}

function findAll(tree, predicate, found = []) {
  if (!tree || typeof tree !== 'object') return found;
  if (predicate(tree)) found.push(tree);
  for (const child of children(tree)) findAll(child, predicate, found);
  return found;
}

test('a Polish shop renders its storefront, metadata and legal links in Polish while product names stay as written', async () => {
  const shop = {
    id: 'shop_1', name: 'Kraina', logo: null, currency: 'PLN', locale: 'pl', theme: null, networkIp: null, motd: null, onboardingCompleted: true,
    owner: { accountType: 'BASIC' }, categories: [], products: [{ id: 'p1', name: 'VIP Rank', icon: null, price: 5, categoryId: null }],
  };
  const page = await load('app/shop/[id]/page.js', {
    jsx: true,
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
  const tree = await page.default({ params: Promise.resolve({ id: 'shop_1' }), searchParams: Promise.resolve({}) });
  assert.equal(tree.props.lang, 'pl');
  const text = strings(tree).join(' ');
  assert.match(text, /Kupuj od ręki/);
  assert.match(text, /Działa na/);
  const products = findAll(tree, (node) => node.type === StorefrontProducts)[0];
  assert.equal(products.props.locale, 'pl');
  assert.equal(products.props.products[0].name, 'VIP Rank');
  const legal = findAll(tree, (node) => node.type === 'a' && /lang=/.test(node.props.href ?? '')).map((node) => node.props.href);
  assert.deepEqual(legal, ['/terms?lang=pl', '/privacy?lang=pl', '/cookies?lang=pl']);
  const meta = await page.generateMetadata({ params: Promise.resolve({ id: 'shop_1' }) });
  assert.match(meta.description, /^Kupuj rangi, klucze i przedmioty na Kraina/);

  const view = await load('components/storefront/StorefrontProducts.js', {
    jsx: true,
    mocks: { 'react/jsx-runtime': jsxRuntime(), react: { useEffect: () => {}, useId: () => 'qs', useMemo: (fn) => fn(), useRef: () => ({ current: null }), useState: (value) => [value, () => {}] }, 'react-dom': { createPortal: (node) => node } },
  });
  const notice = view.BuyerNotice({ locale: 'de' });
  assert.match(strings(notice).join(' '), /Du kaufst beim Shopbetreiber/);
  assert.deepEqual(findAll(notice, (node) => node.type === 'a').map((node) => node.props.href), ['/terms?lang=en', '/privacy?lang=en']);
});

test('new shops keep a valid language, settings change it, and checkout opens Stripe in it', { skip: dbSkip }, async () => {
  const prisma = await testPrisma();
  // Pro, because this test opens two stores and Free holds one.
  const seller = await makeUser(prisma, { stripeAccountId: uid('acct'), accountType: 'PRO' });
  try {
    const api = {
      requireUser: async () => ({ user: seller }),
      ok: (data, init) => Response.json({ error: false, ...data }, init),
      fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
    };
    // The seller has already accepted the current legal documents; the gate itself is covered in legal-acceptance.
    const legal = { legalGate: async () => null, SELLER_DOCUMENTS: ['terms', 'seller_terms', 'dpa'] };
    const shops = await load('app/api/shops/route.js', { mocks: { '@/lib/prisma': { prisma: bridge(prisma) }, '@/lib/api': api, '@/lib/legal': legal } });
    const create = (body) => shops.POST(jsonRequest('http://localhost/api/shops', { body: { name: 'Lingua', currency: 'CZK', ...body } }));
    assert.equal((await create({ locale: 'klingon' })).status, 400);
    const made = await (await create({ locale: 'cs' })).json();
    assert.equal(made.shop.locale, 'cs');
    const legacy = await (await create({})).json();
    assert.equal(legacy.shop.locale, 'en');
    await assert.rejects(prisma.shop.update({ where: { id: made.shop_id }, data: { locale: 'zz' } }));

    const shop = await makeShop(prisma, seller.id, { onboardingCompleted: true, locale: 'de', currency: 'EUR' });
    const product = await prisma.product.create({ data: { id: uid('prod'), shopId: shop.id, name: 'Rang', price: 10, action: 'say hi' } });
    const created = [];
    const stripe = { checkout: { sessions: { create: async (params, options) => (created.push({ params, options }), { id: uid('cs'), url: 'https://checkout.stripe.test/s' }) } } };
    const checkout = await load('app/api/storefront/[id]/checkout/route.js', {
      mocks: {
        '@/lib/prisma': { prisma: bridge(prisma) },
        '@/lib/stripe': { getStripe: () => stripe, isStripeConfigured: () => true, getBaseUrl: () => 'http://localhost', PLATFORM_FEE_PERCENT: 5 },
      },
    });
    const buy = (body) => checkout.POST(jsonRequest(`http://localhost/api/storefront/${shop.id}/checkout`, { body, headers: { 'x-real-ip': '198.51.100.77' } }), { params: Promise.resolve({ id: shop.id }) });
    const empty = await buy({ nickname: 'Steve_1', items: [], locale: 'fr' });
    assert.equal((await empty.json()).message, 'Votre panier est vide');
    const badCode = await buy({ nickname: 'Steve_1', code: 'NOPE', items: [{ product_id: product.id, quantity: 1 }], locale: 'fr' });
    assert.equal((await badCode.json()).message, 'Dieser Code ist ungültig');
    const ok = await buy({ nickname: 'Steve_1', items: [{ product_id: product.id, quantity: 1 }], locale: 'xx' });
    assert.equal(ok.status, 200);
    assert.equal(created.at(-1).params.locale, 'de');
    assert.equal(created.at(-1).params.line_items[0].price_data.product_data.name, 'Rang');
  } finally {
    await dropUsers(prisma, [seller.id]);
  }
});
