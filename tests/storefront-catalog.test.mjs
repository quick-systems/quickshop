import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { jsxRuntime, load } from './helpers/load.mjs';

const config = await load('lib/product-config.js');
const products = await load('lib/storefront-products.js');
const cart = await load('lib/storefront-cart.js');
const locales = await load('lib/locales.js');
const i18n = await load('lib/storefront-i18n.js');

const plain = (value) => JSON.parse(JSON.stringify(value));
const NOW = new Date('2026-12-22T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;

const row = (extra = {}) => ({
  id: 'prod_a',
  name: 'VIP',
  icon: null,
  categoryId: null,
  price: '10.00',
  compareAtPrice: null,
  description: null,
  maxPerOrder: null,
  action: 'lp user {player} parent add vip',
  stock: null,
  createdAt: new Date(NOW.getTime() - 30 * DAY),
  config: null,
  ...extra,
});

test('the price a buyer sees is the price checkout charges, for plain products, sales and every option', () => {
  const sale = row({ config: { sale: { percent: 25, endsAt: '2026-12-31T00:00:00Z', countdown: true } } });
  const shown = products.storefrontProduct(sale, 'USD', { now: NOW });
  assert.equal(shown.price, config.unitPrice(sale, null, NOW).price);
  assert.equal(shown.price, 7.5);
  assert.equal(shown.priceLabel, '$7.50');
  assert.equal(shown.compareAtLabel, '$10.00');
  assert.equal(shown.percentOff, 25);
  assert.deepEqual(plain(shown.sale), { percent: 25, price: null, endsAt: '2026-12-31T00:00:00Z', countdown: true });

  const options = row({
    config: {
      variantLabel: 'Duration',
      variants: [
        { id: 'v_month', name: '30 days', price: 9.99, compareAtPrice: 12, commands: 'lp user {player} parent addtemp vip 30d' },
        { id: 'v_life', name: 'Lifetime', price: 24.99 },
      ],
      sale: { percent: 10 },
    },
  });
  const listed = products.storefrontProduct(options, 'EUR', { now: NOW });
  for (const variant of listed.variants) {
    const raw = config.pickVariant(options, variant.id);
    assert.equal(variant.price, config.unitPrice(options, raw, NOW).price, variant.name);
  }
  assert.equal(listed.variants[0].price, 8.99);
  assert.equal(listed.variants[0].compareAtLabel, '12.00 €');
  assert.equal(listed.price, 8.99);
  assert.equal(listed.fromPrice, true);
  assert.equal(listed.variantLabel, 'Duration');

  // Once the sale is over the shown price goes back, as checkout's does.
  const after = products.storefrontProduct(sale, 'USD', { now: new Date('2027-01-01T00:00:00Z') });
  assert.equal(after.price, 10);
  assert.equal(after.sale, null);
  assert.equal(after.compareAtLabel, null);
});

test('no command, stock figure beyond what is left, or bundle id reaches the browser', () => {
  const bundle = row({
    stock: 4,
    config: {
      variants: [{ id: 'v_one', name: 'One', price: 5, commands: 'give {player} diamond 64' }],
      bundle: [{ productId: 'prod_key', quantity: 3 }, { productId: 'prod_gone', quantity: 1 }],
    },
  });
  const shown = products.storefrontProduct(bundle, 'USD', { now: NOW, names: new Map([['prod_key', 'Crate key']]) });
  const text = JSON.stringify(shown);
  for (const secret of ['give {player}', 'lp user', 'commands', 'action', 'prod_key', 'prod_gone', 'config', 'position']) {
    assert.ok(!text.includes(secret), secret);
  }
  assert.deepEqual(plain(shown.includes), [{ name: 'Crate key', quantity: 3 }]);
  assert.equal(shown.stockLeft, 4);
  assert.deepEqual(Object.keys(shown.variants[0]).sort(), ['compareAtLabel', 'id', 'name', 'percentOff', 'price', 'priceLabel']);
  assert.equal(products.storefrontProduct(row(), 'USD', { now: NOW }).stockLeft, null);
  assert.equal(products.storefrontProduct(row({ stock: 0 }), 'USD', { now: NOW }).stockLeft, 0);
});

test('a product counts as new for 14 days, and carries its badge, featured flag and minimum', () => {
  const fresh = products.storefrontProduct(row({ createdAt: new Date(NOW.getTime() - 13 * DAY) }), 'USD', { now: NOW });
  const old = products.storefrontProduct(row({ createdAt: new Date(NOW.getTime() - 15 * DAY) }), 'USD', { now: NOW });
  assert.equal(fresh.isNew, true);
  assert.equal(old.isNew, false);
  const marked = products.storefrontProduct(row({ config: { badge: 'popular', badgeText: ' Hot ', featured: true, minPerOrder: 3 } }), 'USD', { now: NOW });
  assert.equal(marked.badge, 'popular');
  assert.equal(marked.badgeText, 'Hot');
  assert.equal(marked.featured, true);
  assert.equal(marked.minPerOrder, 3);
  const odd = products.storefrontProduct(row({ config: { badge: 'evil', badgeText: 'x', featured: 'yes' } }), 'USD', { now: NOW });
  assert.equal(odd.badge, null);
  assert.equal(odd.badgeText, null);
  assert.equal(odd.featured, false);
});

async function storefront(rows, extraRows = []) {
  const asked = [];
  const prisma = {
    shop: {
      findUnique: async () => ({
        id: 'shop_1', name: 'Sky', logo: null, currency: 'USD', locale: 'en', theme: null, themePalette: null, appearance: null,
        networkIp: null, motd: null, ownerId: 'user_1', onboardingCompleted: true, owner: { accountType: 'BASIC' }, categories: [], products: rows,
      }),
    },
    product: { findMany: async (args) => { asked.push(args); return extraRows.filter((item) => args.where.id.in.includes(item.id)); } },
    theme: { findUnique: async () => null },
    $queryRaw: async () => [],
  };
  const data = await load('lib/storefront-data.js', { mocks: { '@/lib/prisma': { prisma }, '@/lib/mcstatus': { fetchPlayerCount: async () => null } } });
  return { result: await data.loadStorefront('shop_1', { extras: false }), asked };
}

test('the storefront leaves out products outside their publish window and keeps the seller order', async () => {
  const now = Date.now();
  const at = (offset) => new Date(now + offset).toISOString();
  const { result, asked } = await storefront(
    [
      row({ id: 'prod_late', name: 'Later', createdAt: new Date(now - 5 * DAY), config: { publishAt: at(DAY) } }),
      row({ id: 'prod_over', name: 'Over', createdAt: new Date(now - 5 * DAY), config: { unpublishAt: at(-DAY) } }),
      row({ id: 'prod_b', name: 'B', createdAt: new Date(now - 4 * DAY) }),
      row({ id: 'prod_a', name: 'A', createdAt: new Date(now - 3 * DAY), config: { position: -1, bundle: [{ productId: 'prod_hidden', quantity: 2 }, { productId: 'prod_b' }] } }),
      row({ id: 'prod_c', name: 'C', createdAt: new Date(now - 2 * DAY), config: { publishAt: at(-DAY), unpublishAt: at(DAY) } }),
    ],
    [{ id: 'prod_hidden', name: 'Hidden key' }]
  );
  assert.deepEqual(result.products.map((item) => item.id), ['prod_a', 'prod_b', 'prod_c']);
  assert.deepEqual(plain(result.products[0].includes), [{ name: 'Hidden key', quantity: 2 }, { name: 'B', quantity: 1 }]);
  // Only the part that was not loaded is looked up, and only in this shop.
  assert.equal(asked.length, 1);
  assert.deepEqual(plain(asked[0].where), { shopId: 'shop_1', id: { in: ['prod_hidden'] } });
  const source = await readFile(new URL('../src/lib/storefront-data.js', import.meta.url), 'utf8');
  assert.match(source, /where: \{ hidden: false \}/);
});

const P = (extra = {}) => ({ id: 'prod_a', name: 'VIP', price: 5, priceLabel: '$5.00', maxPerOrder: null, minPerOrder: 1, stockLeft: null, variants: [], ...extra });

test('cart lines are keyed by product and option, and adding follows the minimum, the limit and the stock', () => {
  assert.equal(cart.cartKey('prod_a'), 'prod_a');
  assert.equal(cart.cartKey('prod_a', 'v_x1'), 'prod_a:v_x1');
  assert.deepEqual(plain(cart.splitCartKey('prod_a:v_x1')), { productId: 'prod_a', variantId: 'v_x1' });
  assert.deepEqual(plain(cart.splitCartKey('prod_a')), { productId: 'prod_a', variantId: null });

  const keys = P({ minPerOrder: 3, maxPerOrder: 5 });
  let c = cart.addToCart({}, keys);
  assert.deepEqual(plain(c), { prod_a: 3 });
  c = cart.addToCart(c, keys);
  c = cart.addToCart(c, keys);
  c = cart.addToCart(c, keys);
  assert.deepEqual(plain(c), { prod_a: 5 });
  // Taking one off never leaves fewer than the minimum: the line goes instead.
  c = cart.removeOne(c, keys, 'prod_a');
  assert.deepEqual(plain(c), { prod_a: 4 });
  c = cart.removeOne(c, keys, 'prod_a');
  assert.deepEqual(plain(cart.removeOne(c, keys, 'prod_a')), {});

  const ranks = P({ variants: [{ id: 'v_m', name: 'Month', price: 3 }, { id: 'v_y', name: 'Year', price: 20 }], stockLeft: 2 });
  assert.deepEqual(plain(cart.addToCart({}, ranks)), {}, 'a product with options needs one picked');
  assert.deepEqual(plain(cart.addToCart({}, ranks, 'v_nope')), {});
  c = cart.addToCart(cart.addToCart({}, ranks, 'v_m'), ranks, 'v_y');
  assert.deepEqual(plain(c), { 'prod_a:v_m': 1, 'prod_a:v_y': 1 });
  assert.deepEqual(plain(cart.addToCart(c, ranks, 'v_y')), plain(c), 'stock counts every option of the product');
  assert.deepEqual(plain(cart.cartItems(c)), [{ product_id: 'prod_a', variant_id: 'v_m', quantity: 1 }, { product_id: 'prod_a', variant_id: 'v_y', quantity: 1 }]);
  const { lines, subtotal, units } = cart.cartLines(c, { prod_a: ranks });
  assert.deepEqual(plain(lines.map((line) => [line.variant.name, line.unit, line.total])), [['Month', 3, 3], ['Year', 20, 20]]);
  assert.equal(subtotal, 23);
  assert.equal(units, 2);

  assert.equal(cart.canAddMore(P({ stockLeft: 0 }), 0), false);
  assert.equal(cart.isAddable(P({ minPerOrder: 3, stockLeft: 2 })), false, 'a minimum above the stock left cannot be bought');
  assert.equal(cart.canAddMore(P(), 63), true);
  assert.equal(cart.canAddMore(P(), 64), false);
  assert.equal(cart.cartLines({ prod_a: 3 }, { prod_a: P({ price: 0.1 }) }).subtotal, 0.3);
});

test('a stored cart is checked against the products on sale now', () => {
  const byId = {
    prod_a: P(),
    prod_v: P({ id: 'prod_v', variants: [{ id: 'v_m', name: 'Month', price: 3 }] }),
    prod_out: P({ id: 'prod_out', stockLeft: 0 }),
    prod_min: P({ id: 'prod_min', minPerOrder: 4 }),
    prod_cap: P({ id: 'prod_cap', maxPerOrder: 2 }),
    prod_tight: P({ id: 'prod_tight', minPerOrder: 3, stockLeft: 2 }),
  };
  const stored = cart.serializeCart({
    prod_a: 2, 'prod_v:v_m': 1, 'prod_v:v_old': 1, prod_v: 1, prod_out: 1, prod_gone: 1, prod_min: 1, prod_cap: 9, prod_tight: 1,
    'prod_a:v_x': 1, prod_bad: 'x',
  });
  assert.deepEqual(plain(cart.cleanCart(cart.parseStoredCart(stored), byId)), { prod_a: 2, 'prod_v:v_m': 1, prod_min: 4, prod_cap: 2 });
  assert.deepEqual(plain(cart.cleanCart({ prod_a: 1.5, ['prod_cap']: -1 }, byId)), {});
  for (const junk of [null, '', 'nope', '[]', '{"v":2,"lines":{"prod_a":1}}', '{"v":1,"lines":[1]}']) assert.deepEqual(plain(cart.parseStoredCart(junk)), {}, String(junk));
  assert.equal(cart.cartStorageKey('shop_1'), 'qs-cart:shop_1');
  assert.deepEqual(plain(cart.belowMinimum({ prod_min: 2 }, byId).map((item) => [item.product.id, item.units, item.min])), [['prod_min', 2, 4]]);
});

test('badges, search, sort and the countdown', () => {
  assert.deepEqual(plain(cart.productBadges(P({ percentOff: 20, badge: 'popular', isNew: true }))), [
    { kind: 'sale', percent: 20 }, { kind: 'popular', text: null }, { kind: 'new' },
  ]);
  assert.deepEqual(plain(cart.productBadges(P({ percentOff: 20, badge: 'sale' }))), [{ kind: 'sale', percent: 20 }], 'the same sale is said once');
  assert.deepEqual(plain(cart.productBadges(P({ badge: 'new', isNew: true }))), [{ kind: 'new', text: null }]);
  assert.deepEqual(plain(cart.productBadges(P({ badge: 'limited', badgeText: 'Only today', stockLeft: 0 }))), [{ kind: 'soldOut' }, { kind: 'limited', text: 'Only today' }]);
  assert.equal(cart.percentOff(10, 7.5), 25);
  assert.equal(cart.percentOff(10, 10), null);

  const list = [
    P({ id: 'a', name: 'Żółw', price: 9, createdAt: '2026-12-01T00:00:00Z' }),
    P({ id: 'b', name: 'Key', description: 'Opens the legendary crate', price: 2, featured: true, createdAt: '2026-12-20T00:00:00Z' }),
    P({ id: 'c', name: 'Rank', price: 5, variants: [{ id: 'v', name: 'Lifetime', price: 5 }], createdAt: '2026-11-01T00:00:00Z' }),
  ];
  assert.deepEqual(cart.searchProducts(list, 'zolw').map((p) => p.id), ['a']);
  assert.deepEqual(cart.searchProducts(list, 'LEGENDARY crate').map((p) => p.id), ['b']);
  assert.deepEqual(cart.searchProducts(list, 'lifetime').map((p) => p.id), ['c']);
  assert.equal(cart.searchProducts(list, '  ').length, 3);
  assert.deepEqual(cart.sortProducts(list, 'featured').map((p) => p.id), ['b', 'a', 'c']);
  assert.deepEqual(cart.sortProducts(list, 'newest').map((p) => p.id), ['b', 'a', 'c']);
  assert.deepEqual(cart.sortProducts(list, 'priceAsc').map((p) => p.id), ['b', 'c', 'a']);
  assert.deepEqual(cart.sortProducts(list, 'priceDesc').map((p) => p.id), ['a', 'c', 'b']);
  assert.equal(cart.sortProducts(list, 'whatever'), list);

  const end = '2026-12-24T15:30:05Z';
  const left = cart.timeLeft(end, Date.parse('2026-12-22T12:00:00Z'));
  assert.deepEqual({ days: left.days, hours: left.hours, minutes: left.minutes, seconds: left.seconds }, { days: 2, hours: 3, minutes: 30, seconds: 5 });
  assert.equal(cart.clockText(left), '03:30:05');
  assert.equal(cart.clockText(left, { seconds: false }), '03:30');
  assert.equal(cart.timeLeft(end, Date.parse(end)), null);
  assert.equal(cart.timeLeft('not a date', 0), null);
});

test('every new storefront text and discount message is translated, without long dashes', async () => {
  const keys = ['searchLabel', 'sortFeatured', 'featuredTitle', 'noResults', 'soldOut', 'onlyLeft', 'saleEndsIn', 'saleEnded', 'chooseOption', 'subtotal', 'discount', 'applyCode', 'codeAtPayment', 'belowMinimum', 'stockChanged'];
  for (const code of locales.LOCALE_CODES.filter((item) => item !== 'en')) {
    let same = 0;
    for (const key of keys) if (i18n.storefrontText(code, key, { count: 2, product: 'VIP' }) === i18n.storefrontText('en', key, { count: 2, product: 'VIP' })) same += 1;
    assert.ok(same <= 1, `${code}: ${same} texts left in English`);
    for (const message of ['That code is not active yet', 'This code needs a cart of at least {amount}', 'That code does not apply to the items in your cart', 'You have already used this code']) {
      const text = i18n.storefrontMessage(code, message, { amount: '5.00 zł' });
      assert.notEqual(text, message, `${code}: ${message}`);
      assert.ok(!text.includes('{amount}'), `${code}: ${message}`);
    }
  }
  assert.equal(i18n.storefrontText('pl', 'onlyLeft', { count: 3 }), 'Zostały tylko 3 sztuki');
  assert.equal(i18n.storefrontText('en', 'includes', { items: '3x Key' }), 'Includes: 3x Key');
  const source = await readFile(new URL('../src/lib/storefront-i18n.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /[\u2013\u2014]/);
});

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

const byClass = (name) => (node) => typeof node?.props?.className === 'string' && node.props.className.split(' ').includes(name);

test('the catalog renders search, sort, a featured row, option chips and a sold out state', async () => {
  const react = { useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}], useEffect: () => {}, useMemo: (fn) => fn(), useRef: (initial) => ({ current: initial }), useId: () => 'qs' };
  const mod = await load('components/storefront/StorefrontProducts.js', {
    jsx: true,
    mocks: { 'react/jsx-runtime': jsxRuntime(), react, 'react-dom': { createPortal: () => null } },
  });
  const facts = await load('components/storefront/ProductFacts.js', { jsx: true, mocks: { 'react/jsx-runtime': jsxRuntime() } });
  const list = [
    P({ id: 'p1', name: 'VIP', featured: true }),
    P({ id: 'p2', name: 'Rank', variantLabel: 'Duration', variants: [{ id: 'v_m', name: 'Month', price: 3, priceLabel: '$3.00', compareAtLabel: null }, { id: 'v_y', name: 'Year', price: 20, priceLabel: '$20.00', compareAtLabel: '$25.00' }], fromPrice: true, priceLabel: '$3.00' }),
    P({ id: 'p3', name: 'Cape', stockLeft: 0 }),
    P({ id: 'p4', name: 'Key', stockLeft: 3, includes: [{ name: 'Crate key', quantity: 3 }] }),
  ];
  const tree = mod.default({ shopId: 'shop_1', currency: 'USD', products: list });
  assert.equal(findAll(tree, byClass('qs-toolbar')).length, 1);
  assert.equal(findAll(tree, (node) => node.type === 'option').length, 4);
  const featured = findAll(tree, byClass('qs-featured'));
  assert.equal(featured.length, 1);
  assert.equal(findAll(featured[0], byClass('qs-card')).length, 1);

  const cards = findAll(tree, byClass('qs-card')).filter((node) => !findAll(featured[0], (inner) => inner === node).length);
  assert.equal(cards.length, 4);
  const rank = cards.find((node) => JSON.stringify(node).includes('Duration'));
  assert.equal(findAll(rank, (node) => node.type === 'input' && node.props.type === 'radio').length, 2);
  const rankButton = findAll(rank, byClass('qs-btn'))[0];
  assert.equal(rankButton.props.disabled, true, 'an option has to be picked first');
  assert.deepEqual(children(rankButton), ['Choose an option']);
  const cape = cards.find((node) => node.props.className.includes('qs-card-soldout'));
  const capeButton = findAll(cape, byClass('qs-btn'))[0];
  assert.equal(capeButton.props.disabled, true);
  assert.deepEqual(children(capeButton), ['Sold out']);

  // The facts render through their own components; called directly they say what the buyer reads.
  const t = i18n.storefrontStrings('en');
  assert.deepEqual(children(facts.StockNote({ product: list[3], t })), ['Only 3 left']);
  assert.equal(facts.StockNote({ product: P({ stockLeft: 11 }), t }), null);
  assert.deepEqual(children(facts.BundleIncludes({ product: list[3], t })), ['Includes: 3x Crate key']);
  const badges = facts.ProductBadges({ product: P({ stockLeft: 0, percentOff: 15, badge: 'bestValue' }), t });
  assert.deepEqual(findAll(badges, byClass('qs-badge')).map((node) => [node.props.className, children(node)[0]]), [
    ['qs-badge qs-badge-sold-out', 'Sold out'], ['qs-badge qs-badge-sale', '15% off'], ['qs-badge qs-badge-best-value', 'Best value'],
  ]);

  // A product page shows the buy panel of its one product: no catalog tools, no card, no voucher button.
  const page = mod.default({ shopId: 'shop_1', currency: 'USD', products: [list[0]], catalog: list, single: true });
  assert.equal(findAll(page, byClass('qs-toolbar')).length, 0);
  assert.equal(findAll(page, byClass('qs-featured')).length, 0);
  assert.equal(findAll(page, byClass('qs-card')).length, 0);
  assert.equal(findAll(page, byClass('qs-redeem')).length, 0);
  assert.equal(findAll(page, byClass('qs-detail-buy')).length, 1);
  const actions = findAll(page, byClass('qs-detail-actions'))[0];
  assert.deepEqual(findAll(actions, (node) => node.type === 'button').map((node) => children(node)), [['Buy now'], ['Add to cart']]);

  // An option has to be picked on the product page too, and a sold out product offers no add to cart.
  const options = mod.default({ shopId: 'shop_1', currency: 'USD', products: [list[1]], catalog: list, single: true });
  const optionButtons = findAll(findAll(options, byClass('qs-detail-actions'))[0], (node) => node.type === 'button');
  assert.equal(findAll(options, (node) => node.type === 'input' && node.props.type === 'radio').length, 2);
  assert.ok(optionButtons.every((node) => node.props.disabled === true));
  assert.deepEqual(children(optionButtons[0]), ['Choose an option']);
  const gone = mod.default({ shopId: 'shop_1', currency: 'USD', products: [list[2]], catalog: list, single: true });
  const goneButtons = findAll(findAll(gone, byClass('qs-detail-actions'))[0], (node) => node.type === 'button');
  assert.equal(goneButtons.length, 1);
  assert.deepEqual(children(goneButtons[0]), ['Sold out']);
});

test('every class the catalog renders is in the theme DOM contract', async () => {
  const contract = await load('lib/theme-contract.js');
  for (const file of ['components/storefront/StorefrontProducts.js', 'components/storefront/ProductFacts.js']) {
    const source = await readFile(new URL(`../src/${file}`, import.meta.url), 'utf8');
    for (const match of source.matchAll(/["` ](qs-[a-z0-9-]+)/g)) {
      if (match[1] === 'qs-badge-') continue;
      assert.ok(contract.STORE_CLASSES.includes(match[1]), `${file}: ${match[1]}`);
    }
  }
});
