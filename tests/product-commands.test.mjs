import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { jsonRequest, load } from './helpers/load.mjs';

const commands = await load('lib/product-commands.js');
const orders = await load('lib/orders.js');

const plain = (value) => JSON.parse(JSON.stringify(value));

test('a stored action splits into one command per line, trimmed, without blank lines or a leading slash', () => {
  assert.deepEqual(plain(commands.splitCommands('lp user {player} parent add vip')), ['lp user {player} parent add vip']);
  assert.deepEqual(plain(commands.splitCommands(' /give {player} diamond \r\n\n say hi \r eco give {player} 5\n')), ['give {player} diamond', 'say hi', 'eco give {player} 5']);
  assert.deepEqual(plain(commands.splitCommands('//set stone')), ['/set stone']);
  for (const empty of [null, undefined, '', '  \n ', 42]) assert.deepEqual(plain(commands.splitCommands(empty)), []);
  assert.equal(commands.joinCommands(['  /a ', '', 'b']), 'a\nb');
  assert.deepEqual(plain(commands.commandRows(null)), ['']);
  assert.deepEqual(plain(commands.commandRows('/a\n\nb')), ['/a', 'b']);
});

test('server variables are filled in, {player} is left for the plugin and unknown tokens stay as written', () => {
  const values = { product: 'VIP\nrank', price: '9.99', currency: 'USD', shop: 'Sky', order_id: 'order_0123456789abcdef' };
  assert.equal(
    commands.renderCommand('say {player} {{player}} %player% bought {product} for {price} {currency} at {shop} #{order_id} {uuid} {"text":"x"}', values),
    'say {player} {{player}} %player% bought VIP rank for 9.99 USD at Sky #order_0123456789abcdef {uuid} {"text":"x"}',
  );
  assert.equal(commands.renderCommand('say {shop}', {}), 'say {shop}');
  assert.equal(commands.commandPrice(5, 'EUR'), '5.00');
  assert.equal(commands.commandPrice('1200', 'jpy'), '1200');
  assert.equal(commands.commandPrice('abc', 'USD'), '0');
});

test('order actions repeat every command of a product once per unit, in order, and skip products without commands', () => {
  const actions = commands.orderActions(
    [
      { product: { name: 'Kit', price: 2, action: 'give {player} bread\n/say {product} {price}' }, qty: 2 },
      { product: { name: 'Tag', price: 1, action: null }, qty: 3 },
      { product: { name: 'Rank', price: 10, action: 'lp user {player} parent add vip' }, qty: 1 },
    ],
    { shop: 'Sky', currency: 'usd', orderId: 'order_1' },
  );
  assert.deepEqual(plain(actions), [
    { type: 'command', command: 'give {player} bread' },
    { type: 'command', command: 'say Kit 2.00' },
    { type: 'command', command: 'give {player} bread' },
    { type: 'command', command: 'say Kit 2.00' },
    { type: 'command', command: 'lp user {player} parent add vip' },
  ]);
  assert.deepEqual(plain(commands.orderActions([], {})), []);
  assert.deepEqual(plain(commands.orderActions(null, {})), []);
});

test('an existing single command product makes the same order actions as before', () => {
  const action = 'lp user {player} parent add vip';
  const actions = commands.orderActions([{ product: { name: 'VIP', price: 5, action }, qty: 3 }], { shop: 'Sky', currency: 'PLN', orderId: 'order_1' });
  assert.deepEqual(plain(actions), Array.from({ length: 3 }, () => ({ type: 'command', command: action })));
});

test('the picker offers exactly the variables that are filled in end to end', () => {
  const names = commands.COMMAND_VARIABLES.map((variable) => variable.name);
  assert.deepEqual(plain(names), ['player', 'product', 'price', 'currency', 'shop', 'order_id']);
  const values = Object.fromEntries(names.map((name) => [name, `<${name}>`]));
  for (const name of names) {
    const rendered = commands.renderCommand(`x {${name}}`, values);
    if (name === 'player') assert.equal(rendered, 'x {player}', 'the plugin fills in {player}');
    else assert.equal(rendered, `x <${name}>`, name);
  }
  for (const variable of commands.COMMAND_VARIABLES) {
    assert.ok(variable.description && variable.example && variable.label, variable.name);
  }
});

test('the plugin still fills in {player}, {{player}} and %player%, the only placeholders it knows', async () => {
  const java = await readFile(new URL('../../minecraft-plugin/src/main/java/dev/xkotelek/quickshop/delivery/OrderCommands.java', import.meta.url), 'utf8').catch(() => null);
  if (!java) return;
  for (const token of ['{{player}}', '{player}', '%player%']) assert.ok(java.includes(`.replace("${token}", nickname)`), token);
});

test('presets use only known variables and select the part a seller changes', () => {
  assert.ok(commands.COMMAND_PRESETS.length >= 6);
  for (const preset of commands.COMMAND_PRESETS) {
    assert.ok(preset.label && preset.group && preset.plugin, preset.id);
    assert.equal(commands.commandIssues(preset.command).error, undefined, preset.id);
    assert.equal(commands.commandIssues(preset.command).warning, undefined, preset.id);
    if (preset.select) assert.ok(preset.command.includes(preset.select), preset.id);
    assert.ok(preset.command.includes('{player}'), preset.id);
  }
  assert.equal(new Set(commands.COMMAND_PRESETS.map((preset) => preset.id)).size, commands.COMMAND_PRESETS.length);
});

test('tokens mark known variables, unknown ones and plain text without touching JSON braces', () => {
  const parts = plain(commands.commandTokens('title {player} title {"text":"{product} {uuid}"} %player%'));
  assert.deepEqual(parts, [
    { text: 'title ' },
    { text: '{player}', variable: 'player', known: true },
    { text: ' title {"text":"' },
    { text: '{product}', variable: 'product', known: true },
    { text: ' ' },
    { text: '{uuid}', variable: 'uuid', known: false },
    { text: '"} ' },
    { text: '%player%', variable: 'player', known: true },
  ]);
  assert.equal(parts.map((part) => part.text).join(''), 'title {player} title {"text":"{product} {uuid}"} %player%');
});

test('the preview resolves variables with example values, as the console would run the command', () => {
  const examples = commands.exampleValues({ product: 'Diamond rank', price: '4.5', currency: 'eur', shop: 'Sky' });
  assert.equal(examples.player, 'Steve');
  assert.equal(commands.previewCommand('/lp user {player} parent add vip', examples), 'lp user Steve parent add vip');
  assert.equal(commands.previewCommand('say {{player}} {product} {price} {currency} {shop} {order_id} {nope}', examples), 'say Steve Diamond rank 4.50 EUR Sky order_3f9c2a1b7d4e6f80 {nope}');
  const fallback = commands.exampleValues({ product: '  ', price: '', currency: null, shop: '' });
  assert.equal(fallback.product, 'VIP rank');
  assert.equal(fallback.price, '9.99');
});

test('row checks block a leading slash and control characters, and warn about unknown variables', () => {
  assert.deepEqual(plain(commands.commandIssues('')), {});
  assert.deepEqual(plain(commands.commandIssues('lp user {player} parent add vip')), {});
  const slash = commands.commandIssues(' /give {player} diamond');
  assert.match(slash.error, /leading \//);
  assert.equal(slash.fix, 'give {player} diamond');
  assert.match(commands.commandIssues('give\t{player}').error, /special characters/);
  assert.match(commands.commandIssues('say {uuid} {nick} {uuid}').warning, /^\{uuid\}, \{nick\} are not variables/);
  assert.match(commands.commandIssues('say {Player}').warning, /is not a variable/);
});

test('new order ids look like the ones the database makes', () => {
  const ids = new Set(Array.from({ length: 50 }, () => orders.newOrderId()));
  assert.equal(ids.size, 50);
  for (const id of ids) assert.match(id, /^order_[0-9a-f]{16}$/);
});

function stubPrisma(calls, product) {
  return {
    $transaction: async function (fn) { return fn(this); },
    $queryRaw: async () => [{ count: 1, resetAt: new Date(Date.now() + 60000) }],
    voucher: {
      findFirst: async () => ({ id: 'vouch_1', redeemedAt: null, product, shop: { name: 'Sky Store', currency: 'USD', game: 'MINECRAFT', onboardingCompleted: true, owner: { deletedAt: null, deletionRequestedAt: null } } }),
      updateMany: async () => ({ count: 1 }),
    },
    shop: {
      findUnique: async () => ({ id: 'shop_1', name: 'Sky Store', currency: 'EUR', game: 'MINECRAFT', onboardingCompleted: true, ownerId: 'user_1', owner: { accountType: 'BASIC' } }),
    },
    product: { findMany: async () => [product] },
    promoCode: { findFirst: async () => null },
    order: { create: async (args) => { calls.push(args); return { id: args.data.id }; } },
  };
}

async function routes(calls, product) {
  const mocks = { '@/lib/prisma': { prisma: stubPrisma(calls, product) } };
  return {
    redeem: await load('app/api/storefront/[id]/redeem/route.js', { mocks }),
    checkout: await load('app/api/storefront/[id]/checkout/route.js', {
      mocks: {
        ...mocks,
        '@/lib/stripe': { getStripe: () => { throw new Error('no Stripe in this test'); }, isStripeConfigured: () => true, getBaseUrl: () => 'http://localhost', PLATFORM_FEE_PERCENT: 5 },
        '@/lib/stripe-accounts': { findAccountForUser: async () => 'acct_1' },
      },
    }),
  };
}

const params = { params: Promise.resolve({ id: 'shop_1' }) };

test('a redeemed voucher records every command of its product with the order variables filled in', async () => {
  const calls = [];
  const product = { id: 'prod_1', name: 'VIP', price: 9.5, action: 'lp user {player} parent add vip\nsay {player} redeemed {product} ({price} {currency}) at {shop}: {order_id}', category: null };
  const { redeem } = await routes(calls, product);
  const res = await redeem.POST(jsonRequest('http://localhost/api/storefront/shop_1/redeem', { body: { code: 'ABC', nickname: 'Steve' } }), params);
  assert.equal(res.status, 200);
  const { data } = calls[0];
  assert.match(data.id, /^order_[0-9a-f]{16}$/);
  assert.deepEqual(JSON.parse(data.actions), [
    { type: 'command', command: 'lp user {player} parent add vip' },
    { type: 'command', command: `say {player} redeemed VIP (9.50 USD) at Sky Store: ${data.id}` },
  ]);
});

test('a voucher for a product without commands records no actions', async () => {
  const calls = [];
  const { redeem } = await routes(calls, { id: 'prod_1', name: 'Tag', price: 1, action: null, category: null });
  const res = await redeem.POST(jsonRequest('http://localhost/api/storefront/shop_1/redeem', { body: { code: 'ABC', nickname: 'Steve' } }), params);
  assert.equal(res.status, 200);
  assert.equal(calls[0].data.actions, null);
});

test('a free checkout records the commands once per unit with the order variables filled in', async () => {
  const calls = [];
  const product = { id: 'prod_free', name: 'Free kit', price: 0, action: 'kit starter {player}\n/say {product} for {price} {currency} #{order_id}', category: null };
  const { checkout } = await routes(calls, product);
  const res = await checkout.POST(jsonRequest('http://localhost/api/storefront/shop_1/checkout', { body: { nickname: 'Alex', items: [{ product_id: 'prod_free', quantity: 2 }] } }), params);
  assert.equal(res.status, 200);
  const { data } = calls[0];
  const say = `say Free kit for 0.00 EUR #${data.id}`;
  assert.deepEqual(JSON.parse(data.actions), [
    { type: 'command', command: 'kit starter {player}' },
    { type: 'command', command: say },
    { type: 'command', command: 'kit starter {player}' },
    { type: 'command', command: say },
  ]);
});
