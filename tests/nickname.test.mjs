import assert from 'node:assert/strict';
import { test } from 'node:test';

import { jsonRequest, load } from './helpers/load.mjs';

const BAD = ['@a', '@p', '@e[type=player]', 'a b', 'x\ny', 'Steve;op Steve', 'Steve && stop', 'ab', 'a'.repeat(17), 'Ste-ve', 'Steve\u0000', 'Stéve', '{player}', '$(id)', '.Steve', '', '   ', 42, null, ['Steve'], { toString: 'Steve' }];
const GOOD = ['Steve', 'Steve_1', 'abc', 'A_B_C_D_E_F_G_H_', '  Notch  '];

test('parseNickname accepts Minecraft usernames only and rejects any game without a rule', async () => {
  const { parseNickname } = await load('lib/nickname.js');
  for (const value of BAD) assert.equal(parseNickname(value, 'MINECRAFT'), null, JSON.stringify(value));
  for (const value of GOOD) assert.equal(parseNickname(value, 'MINECRAFT'), value.trim(), value);
  assert.equal(parseNickname('Steve', 'ROBLOX'), null);
  assert.equal(parseNickname('Steve', undefined), 'Steve');
});

function stubPrisma(calls) {
  return {
    $transaction: async function (fn) { return fn(this); },
    $queryRaw: async () => [{ count: 1, resetAt: new Date(Date.now() + 60000) }],
    voucher: {
      findFirst: async () => ({ id: 'vouch_1', redeemedAt: null, product: { id: 'prod_1', name: 'Rank', action: 'lp user {player} parent add vip', category: null }, shop: { currency: 'USD', game: 'MINECRAFT', onboardingCompleted: true, owner: { deletedAt: null, deletionRequestedAt: null } } }),
      updateMany: async (args) => { calls.push(['voucher.updateMany', args]); return { count: 1 }; },
    },
    shop: {
      findUnique: async () => ({ id: 'shop_1', currency: 'USD', game: 'MINECRAFT', onboardingCompleted: true, ownerId: 'user_1', owner: { accountType: 'BASIC' } }),
    },
    order: { create: async (args) => { calls.push(['order.create', args]); return { id: 'order_1' }; } },
  };
}

async function routes(calls) {
  const prisma = stubPrisma(calls);
  const mocks = { '@/lib/prisma': { prisma } };
  const redeem = await load('app/api/storefront/[id]/redeem/route.js', { mocks });
  const checkout = await load('app/api/storefront/[id]/checkout/route.js', {
    mocks: {
      ...mocks,
      '@/lib/stripe': { getStripe: () => { throw new Error('no Stripe in this test'); }, isStripeConfigured: () => true, getBaseUrl: () => 'http://localhost', PLATFORM_FEE_PERCENT: 5 },
      '@/lib/stripe-accounts': { findAccountForUser: async () => { calls.push(['seller']); return 'acct_1'; } },
    },
  });
  return { redeem, checkout };
}

const params = { params: Promise.resolve({ id: 'shop_1' }) };

test('voucher redeem refuses a nickname that could change the console command', async () => {
  for (const nickname of BAD) {
    const calls = [];
    const { redeem } = await routes(calls);
    const res = await redeem.POST(jsonRequest('http://localhost/api/storefront/shop_1/redeem', { body: { code: 'ABC', nickname } }), params);
    assert.equal(res.status, 400, JSON.stringify(nickname));
    assert.deepEqual(calls, [], JSON.stringify(nickname));
  }
  const calls = [];
  const { redeem } = await routes(calls);
  const res = await redeem.POST(jsonRequest('http://localhost/api/storefront/shop_1/redeem', { body: { code: 'ABC', nickname: ' Steve_1 ' } }), params);
  assert.equal(res.status, 200);
  assert.equal(calls.find(([name]) => name === 'order.create')[1].data.nickname, 'Steve_1');
});

test('storefront checkout refuses the same nicknames before any order or Stripe call', async () => {
  for (const nickname of BAD) {
    const calls = [];
    const { checkout } = await routes(calls);
    const res = await checkout.POST(jsonRequest('http://localhost/api/storefront/shop_1/checkout', { body: { nickname, items: [{ product_id: 'prod_1', quantity: 1 }] } }), params);
    assert.equal(res.status, 400, JSON.stringify(nickname));
    assert.deepEqual(calls, [], JSON.stringify(nickname));
  }
});
