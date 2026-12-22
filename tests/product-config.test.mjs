import assert from 'node:assert/strict';
import { test } from 'node:test';

import { load } from './helpers/load.mjs';

const plain = (value) => JSON.parse(JSON.stringify(value));
const config = await load('lib/product-config.js');
const form = await load('lib/product-form.js');
const commands = await load('lib/product-commands.js');
const orders = await load('lib/orders.js');

const PRICES = { min: 0.01, max: 100000 };
const parse = (input, options = {}) => plain(config.parseProductConfig(input, { prices: PRICES, price: 10, ...options }));

test('a config is checked and cleaned: options keep their ids, empty parts drop out, bad input is refused', () => {
  assert.deepEqual(parse(null), { value: null });
  assert.deepEqual(parse({}), { value: null });
  assert.equal(parse('nope').error, config.CONFIG_MESSAGES.shape);

  const ok = parse({
    variantLabel: ' Duration ',
    variants: [
      { id: 'v_abc123', name: ' 7 days ', price: '4,99' },
      { name: '30 days', price: 12, compareAtPrice: '15', commands: '/lp user {player} parent addtemp vip 30d\n\n' },
    ],
    minPerOrder: '1',
    badge: 'popular',
    badgeText: ' Hot ',
    featured: true,
    position: '0',
  }).value;
  assert.equal(ok.variantLabel, 'Duration');
  assert.deepEqual(ok.variants[0], { id: 'v_abc123', name: '7 days', price: 4.99 });
  assert.match(ok.variants[1].id, /^v_[a-z0-9]{4,16}$/);
  assert.equal(ok.variants[1].commands, 'lp user {player} parent addtemp vip 30d');
  assert.equal(ok.variants[1].compareAtPrice, 15);
  assert.ok(!('minPerOrder' in ok), 'a minimum of 1 is the default and is not stored');
  assert.ok(!('position' in ok));
  assert.equal(ok.badgeText, 'Hot');
  assert.equal(ok.featured, true);

  for (const [input, message] of [
    [{ variants: Array.from({ length: 13 }, (_, i) => ({ name: `o${i}`, price: 1 })) }, config.CONFIG_MESSAGES.variants],
    [{ variants: [{ name: 'A', price: 1 }, { name: 'a', price: 2 }] }, config.CONFIG_MESSAGES.variantDuplicate],
    [{ variants: [{ name: 'A', price: 0 }] }, config.CONFIG_MESSAGES.variantPrice],
    [{ variants: [{ name: 'A', price: 5, compareAtPrice: 5 }] }, config.CONFIG_MESSAGES.variantCompare],
    [{ variants: [{ name: '', price: 5 }] }, config.CONFIG_MESSAGES.variantName],
    [{ bundle: [{ productId: 'prod_self', quantity: 1 }] }, config.CONFIG_MESSAGES.bundleSelf],
    [{ bundle: [{ productId: 'prod_a' }, { productId: 'prod_a' }] }, config.CONFIG_MESSAGES.bundleDuplicate],
    [{ bundle: [{ productId: 'prod_a', quantity: 65 }] }, config.CONFIG_MESSAGES.bundleQuantity],
    [{ bundle: [{ productId: 'cat_a' }] }, config.CONFIG_MESSAGES.shape],
    [{ minPerOrder: 0 }, config.CONFIG_MESSAGES.minPerOrder],
    [{ minPerOrder: 5 }, config.CONFIG_MESSAGES.minAboveMax],
    [{ sale: { percent: 10, price: 5 } }, config.CONFIG_MESSAGES.sale],
    [{ sale: {} }, config.CONFIG_MESSAGES.sale],
    [{ sale: { percent: 96 } }, config.CONFIG_MESSAGES.salePercent],
    [{ sale: { percent: 12.5 } }, config.CONFIG_MESSAGES.salePercent],
    [{ sale: { price: 10 } }, config.CONFIG_MESSAGES.salePrice],
    [{ variants: [{ name: 'A', price: 5 }], sale: { price: 3 } }, config.CONFIG_MESSAGES.salePriceVariants],
    [{ sale: { percent: 10, startsAt: '2026-12-24T10:00:00Z', endsAt: '2026-12-24T10:00:00Z' } }, config.CONFIG_MESSAGES.saleDates],
    [{ sale: { percent: 10, endsAt: 'soon' } }, config.CONFIG_MESSAGES.date],
    [{ publishAt: '2026-12-25T00:00:00Z', unpublishAt: '2026-12-24T00:00:00Z' }, config.CONFIG_MESSAGES.publishDates],
    [{ badge: 'gold' }, config.CONFIG_MESSAGES.badge],
    [{ badge: 'new', badgeText: 'x'.repeat(21) }, config.CONFIG_MESSAGES.badgeText],
    [{ position: 1.5 }, config.CONFIG_MESSAGES.shape],
  ]) {
    assert.equal(parse(input, { productId: 'prod_self', maxPerOrder: 4 }).error, message, JSON.stringify(input));
  }
  assert.deepEqual(plain(config.parseStock('')), { value: null });
  assert.deepEqual(plain(config.parseStock('7')), { value: 7 });
  assert.equal(config.parseStock(-1).error, config.CONFIG_MESSAGES.stock);
  assert.equal(config.parseStock(1.5).error, config.CONFIG_MESSAGES.stock);
});

test('a sale window is one instant everywhere: a Warsaw evening and a New York afternoon start the same sale', () => {
  // 18:00 in Warsaw (UTC+1 in December) and 12:00 in New York (UTC-5) are both 17:00 UTC.
  const warsaw = parse({ sale: { percent: 20, startsAt: '2026-12-24T18:00:00+01:00', endsAt: '2026-12-26T00:00:00+01:00', countdown: true } }).value;
  const newYork = parse({ sale: { percent: 20, startsAt: '2026-12-24T12:00:00-05:00', endsAt: '2026-12-25T18:00:00-05:00', countdown: true } }).value;
  assert.equal(warsaw.sale.startsAt, '2026-12-24T17:00:00.000Z');
  assert.deepEqual(warsaw.sale, newYork.sale);
  const product = { price: 10, config: warsaw };
  assert.equal(config.activeSale(product, new Date('2026-12-24T16:59:59Z')), null);
  assert.deepEqual(plain(config.activeSale(product, new Date('2026-12-24T17:00:00Z'))), { percent: 20, endsAt: '2026-12-25T23:00:00.000Z', countdown: true });
  assert.equal(config.activeSale(product, new Date('2026-12-25T23:00:00Z')), null, 'the end is exclusive');
  assert.ok(!('countdown' in parse({ sale: { percent: 5, countdown: true } }).value.sale), 'a countdown needs an end');

  // The editor's datetime-local value is the browser's own time; it round-trips to the same field text.
  const typed = '2026-12-24T18:00';
  const stored = form.fromLocalInput(typed);
  assert.equal(new Date(stored).getTime(), new Date(typed).getTime());
  assert.equal(form.localInput(stored), typed);
  assert.equal(form.fromLocalInput(''), null);
  assert.equal(form.fromLocalInput('not a date'), null);
  assert.equal(form.badLocalInput('not a date'), true);
});

test('a product shows only when not hidden and inside its publish window', () => {
  const product = { hidden: false, config: { publishAt: '2026-12-24T10:00:00Z', unpublishAt: '2026-12-31T10:00:00Z' } };
  assert.equal(config.isPublished(product, new Date('2026-12-24T09:59:59Z')), false);
  assert.equal(config.isPublished(product, new Date('2026-12-24T10:00:00Z')), true);
  assert.equal(config.isPublished(product, new Date('2026-12-31T10:00:00Z')), false);
  assert.equal(config.isPublished({ ...product, hidden: true }, new Date('2026-12-25T00:00:00Z')), false);
  assert.equal(config.isPublished({ hidden: false, config: null }), true);
  assert.equal(config.isPublished({ hidden: false, config: 'garbage' }), true, 'a malformed config never hides a product');
});

test('a product with options needs one of them; a product without takes none', () => {
  const product = { config: { variants: [{ id: 'v_week', name: '7 days', price: 3 }, { id: 'v_month', name: '30 days', price: 9 }] } };
  assert.equal(config.pickVariant(product, 'v_month').name, '30 days');
  assert.equal(config.pickVariant(product, null), undefined);
  assert.equal(config.pickVariant(product, 'v_gone'), undefined);
  assert.equal(config.pickVariant({ config: null }, null), null);
  assert.equal(config.pickVariant({ config: null }, ''), null);
  assert.equal(config.pickVariant({ config: null }, 'v_month'), undefined);
  assert.equal(config.itemName({ name: 'VIP' }, { name: '30 days' }), 'VIP · 30 days');
  assert.equal(config.itemName({ name: 'VIP' }), 'VIP');
});

test('the unit price is the option price, then the running sale; a sale price never applies to options', () => {
  const now = new Date('2026-12-24T12:00:00Z');
  const base = { price: 10, compareAtPrice: null };
  assert.deepEqual(plain(config.unitPrice(base, null, now)), { price: 10, listPrice: null, sale: null });
  const percent = { ...base, config: { sale: { percent: 25 } } };
  assert.equal(config.unitPrice(percent, null, now).price, 7.5);
  assert.equal(config.unitPrice(percent, null, now).listPrice, 10);
  const variant = { id: 'v_month', name: '30 days', price: 9.99, compareAtPrice: 14 };
  assert.equal(config.unitPrice(percent, variant, now).price, 7.49);
  assert.equal(config.unitPrice(percent, variant, now).listPrice, 14);
  const salePrice = { ...base, config: { sale: { price: 6 } } };
  assert.equal(config.unitPrice(salePrice, null, now).price, 6);
  assert.equal(config.unitPrice(salePrice, variant, now).price, 9.99);
  const later = { ...base, config: { sale: { percent: 50, startsAt: '2026-12-25T00:00:00Z' } } };
  assert.equal(config.unitPrice(later, null, now).price, 10, 'a sale that has not started changes nothing');
  assert.equal(config.unitCommands({ action: 'a' }, { commands: 'b' }), 'b');
  assert.equal(config.unitCommands({ action: 'a' }, { commands: '  ' }), 'a');
  assert.equal(config.minPerOrder({ config: { minPerOrder: 3 } }), 3);
  assert.equal(config.minPerOrder({ config: null }), 1);
});

test('only adding or changing a paid part counts as a paid change; keeping or removing one never does', () => {
  const variants = [{ id: 'v_a', name: 'A', price: 1 }];
  assert.deepEqual(plain(config.paidChanges(null, { badge: 'new', featured: true, minPerOrder: 2, position: 3 })), []);
  assert.deepEqual(plain(config.paidChanges(null, { variants })), ['advancedProducts']);
  assert.deepEqual(plain(config.paidChanges({ variants }, { variants })), []);
  assert.deepEqual(plain(config.paidChanges({ variants }, null)), []);
  assert.deepEqual(plain(config.paidChanges({ variants }, { variants: [{ ...variants[0], price: 2 }] })), ['advancedProducts']);
  assert.deepEqual(plain(config.paidChanges({ variants }, { variants, variantLabel: 'Time' })), ['advancedProducts']);
  assert.deepEqual(plain(config.paidChanges(null, { bundle: [{ productId: 'prod_a', quantity: 1 }] })), ['advancedProducts']);
  assert.deepEqual(plain(config.paidChanges(null, { sale: { percent: 10 } })), ['scheduledPromotions']);
  assert.deepEqual(plain(config.paidChanges({ sale: { percent: 10 } }, { sale: { percent: 10 } })), []);
  assert.deepEqual(plain(config.paidChanges({ sale: { percent: 10 } }, {})), []);
  assert.deepEqual(plain(config.paidChanges(null, { publishAt: '2026-12-24T00:00:00.000Z' })), ['scheduledPromotions']);
  assert.deepEqual(plain(config.paidChanges(null, null, null, 5)), ['advancedProducts'], 'setting stock is paid');
  assert.deepEqual(plain(config.paidChanges(null, null, 5, 5)), []);
  assert.deepEqual(plain(config.paidChanges(null, null, 5, 9)), ['advancedProducts'], 'restocking changes a paid part');
  assert.deepEqual(plain(config.paidChanges(null, null, 5, null)), [], 'removing the limit is always allowed');
});

test('the editor turns a stored config into fields and back without changing it', () => {
  const stored = parse({
    variantLabel: 'Duration',
    variants: [{ id: 'v_week', name: '7 days', price: 3 }, { id: 'v_month', name: '30 days', price: 9, compareAtPrice: 12, commands: 'lp user {player} parent addtemp vip 30d' }],
    bundle: [{ productId: 'prod_key', quantity: 2 }],
    minPerOrder: 2,
    sale: { percent: 15, startsAt: '2026-12-24T17:00:00.000Z', endsAt: '2026-12-26T17:00:00.000Z', countdown: true },
    publishAt: '2026-12-20T08:00:00.000Z',
    badge: 'limited',
    featured: true,
    position: -2,
  }, { maxPerOrder: 10 }).value;
  const fields = form.extrasFromProduct({ config: stored, stock: 40 });
  assert.equal(fields.stock, '40');
  assert.equal(fields.saleOn, true);
  const again = parse(plain(form.configFromForm(fields)), { maxPerOrder: 10 }).value;
  assert.deepEqual(again, stored);
  assert.deepEqual(plain(config.paidChanges(stored, again, 40, 40)), [], 'saving an unchanged product is never a paid change');
  assert.equal(form.configFromForm(form.EXTRA_DEFAULTS), null);
});

test('an order line runs its option\'s commands with the option name and price, and bundle parts run their own', () => {
  const lines = commands.orderActionLines([
    { product: { name: 'VIP', price: 5, action: 'lp user {player} parent add vip' }, qty: 2, commands: 'lp user {player} parent addtemp vip 30d\nsay {product} {price}', name: 'VIP · 30 days', price: 9 },
    { product: { name: 'Key', price: 1, action: 'crate key give {player} vote {price}' }, qty: 3 },
  ], { currency: 'USD' });
  assert.deepEqual(plain(lines.flatMap((line) => line.actions.map((action) => action.command))), [
    'lp user {player} parent addtemp vip 30d', 'say VIP · 30 days 9.00',
    'lp user {player} parent addtemp vip 30d', 'say VIP · 30 days 9.00',
    'crate key give {player} vote 1.00', 'crate key give {player} vote 1.00', 'crate key give {player} vote 1.00',
  ]);
});

test('cart metadata carries the option and the paid amount, and sessions from before options still read', () => {
  const meta = orders.cartMetadata([
    orders.cartMetadataLine({ productId: 'prod_a', quantity: 2, variantId: 'v_month', paidMinor: 1998 }),
    orders.cartMetadataLine({ productId: 'prod_a', quantity: 1, variantId: 'v_week', paidMinor: 300 }),
    orders.cartMetadataLine({ productId: 'prod_b', quantity: 1 }),
  ]);
  assert.deepEqual(plain(orders.cartLines(meta)), [
    { productId: 'prod_a', variantId: 'v_month', quantity: 2, paidMinor: 1998 },
    { productId: 'prod_a', variantId: 'v_week', quantity: 1, paidMinor: 300 },
    { productId: 'prod_b', variantId: null, quantity: 1, paidMinor: null },
  ]);
  assert.deepEqual(plain(orders.cartLines({ items: '[{"id":"prod_old","q":3}]' })), [{ productId: 'prod_old', variantId: null, quantity: 3, paidMinor: null }]);
  assert.deepEqual(plain(orders.cartLines({ items: '[{"id":"prod_x","q":1,"v":"not an id","t":-5}]' })), [{ productId: 'prod_x', variantId: null, quantity: 1, paidMinor: null }]);
  assert.deepEqual(plain(orders.cartLines({ items: 'garbage' })), []);
});

test('dropping some options or bundle parts after a downgrade is a removal, not a paid change', async () => {
  const before = { variants: [{ id: 'v_a', name: 'A', price: 1 }, { id: 'v_b', name: 'B', price: 2 }], bundle: [{ productId: 'p1', quantity: 1 }, { productId: 'p2', quantity: 2 }] };
  assert.deepEqual([...config.paidChanges(before, { ...before, variants: [before.variants[0]] })], []);
  assert.deepEqual([...config.paidChanges(before, { ...before, bundle: [] })], []);
  assert.deepEqual([...config.paidChanges(before, { ...before, variants: [{ ...before.variants[0], price: 5 }] })], ['advancedProducts']);
  assert.deepEqual([...config.paidChanges(before, { ...before, variants: [...before.variants, { id: 'v_c', name: 'C', price: 3 }] })], ['advancedProducts']);
});
