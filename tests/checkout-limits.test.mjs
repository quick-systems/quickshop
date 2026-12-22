import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { jsonRequest, load, nextServer } from './helpers/load.mjs';

const plain = (value) => JSON.parse(JSON.stringify(value));
const source = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const currencies = await load('lib/currencies.js');
const input = await load('lib/product-input.js');
const i18n = await load('lib/storefront-i18n.js');
const locales = await load('lib/locales.js');

test('the smallest paid order follows Stripe\'s minimum for each currency', () => {
  const expected = { USD: 0.5, EUR: 0.5, GBP: 0.3, CAD: 0.5, AUD: 0.5, CHF: 0.5, SEK: 3, NOK: 3, DKK: 2.5, CZK: 15, BRL: 0.5, JPY: 50, PLN: 2 };
  for (const { code } of currencies.CURRENCIES) assert.equal(currencies.minimumOrder(code), expected[code], code);
  assert.equal(currencies.minimumOrder('eur'), 0.5);
});

test('product prices follow the currency: whole yen, and a maximum of about 100,000 dollars', () => {
  assert.equal(input.checkProductPrice('1500.4', 'JPY').value, 1500);
  assert.equal(input.checkProductPrice('0.4', 'JPY').error, 'Enter a price between 1 and 10000000');
  assert.equal(input.checkProductPrice('9999999', 'JPY').value, 9999999);
  assert.equal(input.checkProductPrice('150000', 'EUR').error, 'Enter a price between 0.01 and 100000');
  assert.equal(input.checkProductPrice('350000', 'PLN').value, 350000);
  assert.equal(input.checkProductPrice('999999', 'CZK').value, 999999);
  assert.equal(input.checkProductPrice('1000000', 'CZK').error, 'Enter a price between 0.01 and 999999');
  for (const { code } of currencies.CURRENCIES) {
    const { max, min } = input.productPriceLimits(code);
    assert.ok(max >= 100000, `${code} keeps every price that was valid before`);
    assert.ok(Math.round(max / min) <= 99999999, `${code} fits Stripe's 8 digit limit`);
  }
  assert.equal(input.checkProductPrice('0.004').error, input.PRODUCT_MESSAGES.price, 'without a currency the old range applies');
  assert.equal(input.checkCompareAtPrice('2000', 1500, 'JPY').value, 2000);
  assert.equal(input.checkCompareAtPrice('20000000', 1500, 'JPY').error, 'Enter an original price up to 10000000, or leave it empty');
});

function checkoutPrisma({ currency, price, locale = 'en' }) {
  return {
    $queryRaw: async () => [{ count: 1, resetAt: new Date(Date.now() + 60000) }],
    shop: {
      findUnique: async () => ({
        id: 'shop_1', name: 'Craft', currency, locale, game: 'MINECRAFT', onboardingCompleted: true, ownerId: 'user_1',
        owner: { accountType: 'BASIC', deletedAt: null, deletionRequestedAt: null },
      }),
    },
    product: { findMany: async () => [{ id: 'prod_1', name: 'Key', price, action: 'key {player}', hidden: false, maxPerOrder: null, category: null }] },
  };
}

async function checkout({ currency, price, quantity = 1, locale, stripeError = null, invoices = undefined, shown = undefined }) {
  const sessions = [];
  const route = await load('app/api/storefront/[id]/checkout/route.js', { mocks: {
    '@/lib/prisma': { prisma: checkoutPrisma({ currency, price, locale }) },
    '@/lib/stripe': {
      isStripeConfigured: () => true,
      getBaseUrl: () => 'http://localhost',
      getStripe: () => ({
        checkout: { sessions: { create: async (params) => {
          if (stripeError) throw stripeError;
          sessions.push(params);
          return { id: 'cs_1', url: 'https://checkout.stripe.test/cs_1' };
        } } },
        ...(invoices === undefined ? {} : { accounts: { retrieve: async (id) => ({ id, metadata: invoices ? { quicksystems_buyer_invoices: 'on' } : {} }) } }),
      }),
    },
    '@/lib/stripe-accounts': { findAccountForUser: async () => 'acct_1' },
  } });
  const res = await route.POST(jsonRequest('http://localhost/api/storefront/shop_1/checkout', { body: { nickname: 'Steve', items: [{ product_id: 'prod_1', quantity }], ...(shown === undefined ? {} : { currency: shown }) } }), { params: Promise.resolve({ id: 'shop_1' }) });
  return { status: res.status, body: await res.json(), sessions };
}

test('checkout refuses a total under the currency\'s minimum and names the amount, in the store language', async () => {
  const sek = await checkout({ currency: 'SEK', price: 2.5 });
  assert.equal(sek.status, 422);
  assert.equal(sek.body.message, 'Minimum order value is 3.00 kr');
  assert.equal(sek.sessions.length, 0);
  assert.equal((await checkout({ currency: 'SEK', price: 2.5, quantity: 2 })).status, 200);

  const yen = await checkout({ currency: 'JPY', price: 40 });
  assert.equal(yen.status, 422);
  assert.equal(yen.body.message, 'Minimum order value is ¥50');
  const paid = await checkout({ currency: 'JPY', price: 40, quantity: 2 });
  assert.equal(paid.status, 200);
  assert.equal(paid.sessions[0].line_items[0].price_data.unit_amount, 40);

  assert.equal((await checkout({ currency: 'EUR', price: 0.5 })).status, 200, 'EUR 0.50 is enough for Stripe');
  const polish = await checkout({ currency: 'PLN', price: 1.99, locale: 'pl' });
  assert.equal(polish.body.message, 'Minimalna wartość zamówienia to 2.00 zł');
});

test('a page that showed another currency than the shop charges now is asked to reload, and nothing is converted or charged', async () => {
  const switched = await checkout({ currency: 'EUR', price: 5, shown: 'PLN' });
  assert.equal(switched.status, 409);
  assert.equal(switched.body.stale, true);
  assert.equal(switched.body.message, 'The prices on this page are out of date. Reload the page to see the current prices.');
  assert.equal(switched.sessions.length, 0);
  const polish = await checkout({ currency: 'EUR', price: 5, shown: 'PLN', locale: 'pl' });
  assert.equal(polish.status, 409);
  assert.equal(polish.body.message, 'Ceny na tej stronie są nieaktualne. Odśwież stronę, żeby zobaczyć aktualne ceny.');
  assert.equal(polish.sessions.length, 0);

  // The shop's one currency prices every line; a page from before the field existed still checks out.
  for (const shown of ['EUR', 'eur', ' EUR ', undefined, '']) {
    const same = await checkout({ currency: 'EUR', price: 5, quantity: 3, shown });
    assert.equal(same.status, 200, String(shown));
    assert.deepEqual(plain(same.sessions[0].line_items.map((line) => [line.price_data.currency, line.price_data.unit_amount, line.quantity])), [['eur', 500, 3]]);
  }

  const products = await source('src/components/storefront/StorefrontProducts.js');
  assert.match(products, /JSON\.stringify\(\{ items, nickname: nickname\.trim\(\), code: code\.trim\(\), locale, currency \}\)/);
});

test('a total Stripe refuses after converting to the payout currency gets its own message', async () => {
  const error = Object.assign(new Error('Amount must convert to at least 2.00 zł.'), { code: 'amount_too_small', type: 'StripeInvalidRequestError' });
  const res = await checkout({ currency: 'GBP', price: 0.3, stripeError: error });
  assert.equal(res.status, 422);
  assert.equal(res.body.message, 'This order is below the smallest payment this shop can accept. Add more items.');
});

test('every new storefront message is translated into every store language', () => {
  for (const code of locales.LOCALE_CODES.filter((item) => item !== 'en')) {
    for (const message of ['This shop is closed', 'This order is below the smallest payment this shop can accept. Add more items.']) {
      assert.notEqual(i18n.storefrontMessage(code, message), message, `${code}: ${message}`);
    }
    const minimum = i18n.storefrontMessage(code, 'Minimum order value is {amount}', { amount: '3.00 kr' });
    assert.ok(minimum.includes('3.00 kr') && !minimum.includes('{amount}') && !minimum.startsWith('Minimum order'), `${code}: ${minimum}`);
  }
  assert.equal(i18n.storefrontMessage('en', 'Minimum order value is {amount}', { amount: '$0.50' }), 'Minimum order value is $0.50');
});

test('the store checks a username with the server rule before checkout and voucher redeem, and shows the minimum', async () => {
  const products = await source('src/components/storefront/StorefrontProducts.js');
  assert.match(products, /import \{ NICKNAME_MESSAGE, parseNickname \} from "@\/lib\/nickname";/);
  assert.equal((products.match(/storefrontMessage\(locale, NICKNAME_MESSAGE\)/g) ?? []).length, 2);
  assert.match(products, /if \(!parseNickname\(nickname\)\)/);
  assert.match(products, /if \(!parseNickname\(vNick\)\)/);
  assert.match(products, /total > 0 && total < minimumOrder\(currency\)/);
  const { NICKNAME_MESSAGE } = await load('lib/nickname.js');
  for (const code of locales.LOCALE_CODES.filter((item) => item !== 'en')) assert.notEqual(i18n.storefrontMessage(code, NICKNAME_MESSAGE), NICKNAME_MESSAGE, code);
});

function redeemPrisma(owner, calls) {
  return {
    $transaction: async function (fn) { return fn(this); },
    $queryRaw: async () => [{ count: 1, resetAt: new Date(Date.now() + 60000) }],
    voucher: {
      findFirst: async () => ({
        id: 'vouch_1', redeemedAt: null,
        product: { id: 'prod_1', name: 'Rank', price: 5, action: 'rank {player}', category: null },
        shop: { name: 'Craft', currency: 'USD', locale: 'de', game: 'MINECRAFT', onboardingCompleted: true, owner },
      }),
      updateMany: async () => { calls.push('claim'); return { count: 1 }; },
    },
    order: { create: async () => { calls.push('order'); return {}; } },
  };
}

test('a voucher of a shop whose owner deleted or is deleting the account is refused before anything is written', async () => {
  for (const [owner, status] of [[null, 409], [{ deletedAt: new Date(), deletionRequestedAt: null }, 409], [{ deletedAt: null, deletionRequestedAt: new Date() }, 409], [{ deletedAt: null, deletionRequestedAt: null }, 200]]) {
    const calls = [];
    const route = await load('app/api/storefront/[id]/redeem/route.js', { mocks: { '@/lib/prisma': { prisma: redeemPrisma(owner, calls) } } });
    const res = await route.POST(jsonRequest('http://localhost/api/storefront/shop_1/redeem', { body: { code: 'VCH-1', nickname: 'Steve' } }), { params: Promise.resolve({ id: 'shop_1' }) });
    assert.equal(res.status, status, JSON.stringify(owner));
    if (status === 409) {
      assert.equal((await res.json()).message, 'Dieser Shop ist geschlossen');
      assert.deepEqual(calls, []);
    } else {
      assert.deepEqual(calls, ['claim', 'order']);
    }
  }
});

test('the plugin test endpoint is rate limited, and only a request that passed both checks counts as last seen', async () => {
  const seen = [];
  let allowed = true;
  const route = await load('app/api/plugin/test/route.js', { mocks: {
    'next/server': nextServer(),
    '@/lib/plugin-auth': {
      authPluginShop: async (request) => (request.headers.get('x-api-key') === 'good' ? { shop: { id: 'shop_1', name: 'Craft' }, credentialId: 'cred_1' } : { error: { message: 'Invalid API key', status: 401 } }),
      markPluginSeen: (auth) => seen.push(auth.credentialId),
    },
    '@/lib/ratelimit': {
      rateLimit: async (key, limit, windowSec) => (allowed ? { ok: true } : { ok: false, retryAfter: 42, key, limit, windowSec }),
      tooMany: (retryAfter) => Response.json({ error: true }, { status: 429, headers: { 'Retry-After': String(retryAfter) } }),
    },
  } });
  const call = (key) => route.GET(jsonRequest('http://localhost/api/plugin/test?shop_id=shop_1', { method: 'GET', headers: { 'x-api-key': key } }));
  assert.equal((await call('bad')).status, 401);
  assert.equal((await call('good')).status, 200);
  allowed = false;
  const limited = await call('good');
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('Retry-After'), '42');
  assert.deepEqual(seen, ['cred_1']);

  for (const name of ['undelivered', 'complete']) {
    const code = await source(`src/app/api/plugin/orders/${name}/route.js`);
    assert.ok(code.indexOf('markPluginSeen(auth)') > code.indexOf('if (!rl.ok) return tooMany(rl.retryAfter);'), name);
  }
});

test('checking a key writes nothing; the routes stamp last seen afterwards', async () => {
  const writes = [];
  const { hashPluginKey } = await load('lib/plugin-keys.js');
  const key = 'a'.repeat(64);
  const prisma = {
    credential: { findUnique: async () => ({ id: 'cred_1', userId: 'user_1', shopId: null, keyHash: hashPluginKey(key) }), update: async (args) => { writes.push(['credential', args.data]); return {}; } },
    shop: { findFirst: async () => ({ id: 'shop_1', name: 'Craft' }), update: async (args) => { writes.push(['shop', args.data]); return {}; } },
  };
  const auth = await load('lib/plugin-auth.js', { mocks: { '@/lib/prisma': { prisma } } });
  const request = jsonRequest('http://localhost/api/plugin/test?shop_id=shop_1', { method: 'GET', headers: { 'x-api-key': key } });
  const result = await auth.authPluginShop(request, 'shop_1');
  assert.equal(result.credentialId, 'cred_1');
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(writes, []);
  auth.markPluginSeen(result);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(writes.map(([table, data]) => [table, Object.keys(data)]), [['credential', ['lastUsedAt']], ['shop', ['lastPluginAt']]]);
});

test('the orders API pages with a cursor and still answers the old request shape', async () => {
  const rows = Array.from({ length: 5 }, (_, i) => ({
    id: `order_${i}`, shopId: 'shop_1', productName: 'Rank', nickname: 'Steve', price: 5, currency: 'USD', delivered: false, refundedAt: null,
    disputeId: null, disputeStatus: null, disputedAt: null, disputeClosedAt: null, disputeOutcome: null,
    createdAt: new Date(Date.UTC(2026, 11, 10) - i * 1000), shop: { name: 'Craft' },
  }));
  const asked = [];
  const route = await load('app/api/orders/route.js', { mocks: {
    '@/lib/prisma': { prisma: { order: { findMany: async (args) => {
      asked.push(args);
      const after = args.where.OR?.[0]?.createdAt?.lt;
      const list = after ? rows.filter((row) => row.createdAt < after) : rows;
      return list.slice(0, args.take);
    } }, shop: { findFirst: async () => ({ ownerId: 'user_1', members: [] }) } } },
    '@/lib/api': {
      requireUser: async () => ({ user: { id: 'user_1' } }),
      ok: (data, init) => Response.json({ error: false, ...data }, init),
      fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
    },
    '@/lib/shop-access': { shopScopedWhere: () => ({}) },
  } });
  const get = async (query) => {
    const res = await route.GET(jsonRequest(`http://localhost/api/orders${query}`, { method: 'GET' }));
    return { status: res.status, body: await res.json() };
  };
  const all = await get('?shop_id=shop_1');
  assert.equal(all.body.orders.length, 5);
  assert.equal(all.body.orders[0].shop, 'Craft', 'each order names its shop for the all-orders list');
  assert.equal(all.body.next_cursor, null);
  assert.equal(asked[0].take, 101, 'the default page is still 100');

  const first = await get('?shop_id=shop_1&limit=2');
  assert.deepEqual(plain(first.body.orders.map((order) => order.id)), ['order_0', 'order_1']);
  assert.ok(first.body.next_cursor);
  const second = await get(`?shop_id=shop_1&limit=2&cursor=${encodeURIComponent(first.body.next_cursor)}`);
  assert.deepEqual(plain(second.body.orders.map((order) => order.id)), ['order_2', 'order_3']);
  assert.equal((await get('?cursor=nonsense')).status, 400);
  assert.equal((await get('?limit=-5')).status, 200);
  assert.equal(asked.at(-1).take, 2, 'a nonsense limit is clamped to at least one order');

  for (const page of ['src/app/app/shop/[id]/orders/page.js', 'src/app/app/orders/page.js']) {
    assert.match(await source(page), /Load older orders/, page);
  }
});

test('legal pages are titled once, without the layout adding the brand again', async () => {
  const pages = await source('src/components/legal/legal-pages.js');
  assert.match(pages, /title: \{ absolute: `\$\{doc\.title\} • quickshop` \}/);
  for (const page of ['privacy', 'terms', 'cookies', 'seller-terms', 'dpa']) assert.match(await source(`src/app/${page}/page.js`), /return legalMetadata\("/, page);
});

test('SMTP_PORT has one default, 465, in the code and in .env.example', async () => {
  const mail = await source('src/lib/mail.js');
  const example = await source('.env.example');
  assert.match(mail, /Number\(process\.env\.SMTP_PORT \?\? 465\)/);
  assert.match(example, /^SMTP_PORT=465$/m);
});

test('a seller who turned on buyer invoices gets a Stripe invoice, billing address and VAT ID on every checkout, others keep the plain checkout', async () => {
  const on = await checkout({ currency: 'PLN', price: 20, invoices: true });
  assert.equal(on.status, 200);
  assert.deepEqual(JSON.parse(JSON.stringify(on.sessions[0].invoice_creation)), { enabled: true, invoice_data: { metadata: { shop_id: 'shop_1' } } });
  assert.deepEqual(JSON.parse(JSON.stringify(on.sessions[0].tax_id_collection)), { enabled: true });
  assert.equal(on.sessions[0].billing_address_collection, 'required');
  assert.equal(on.sessions[0].payment_intent_data.application_fee_amount, 100);

  for (const invoices of [false, undefined]) {
    const off = await checkout({ currency: 'PLN', price: 20, invoices });
    assert.equal(off.status, 200);
    for (const key of ['invoice_creation', 'tax_id_collection', 'billing_address_collection']) assert.equal(off.sessions[0][key], undefined, key);
  }
});
