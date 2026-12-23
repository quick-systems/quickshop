// A seller's Stripe account deleted or disconnected on Stripe's side: only a clear answer from Stripe about the
// account unlinks it, and then deleting a shop no longer waits on Stripe.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { jsonRequest, load } from './helpers/load.mjs';

const users = () => {
  const rows = [{ id: 'u1', stripeAccountId: 'acct_gone' }, { id: 'u2', stripeAccountId: 'acct_other' }];
  return {
    rows,
    user: {
      updateMany: async ({ where, data }) => {
        const hit = rows.filter((row) => (!where.id || row.id === where.id) && row.stripeAccountId === where.stripeAccountId);
        for (const row of hit) Object.assign(row, data);
        return { count: hit.length };
      },
    },
  };
};

const err = (type, code, message) => Object.assign(new Error(message), { type, code });
const GONE = err('StripePermissionError', 'account_invalid', "The provided key 'sk_test_x' does not have access to account 'acct_gone' (or that account does not exist). Application access may have been revoked.");

test('only an answer about the account itself counts as gone, never a key, network or server problem', async () => {
  const gone = await load('lib/stripe-gone.js', { mocks: { '@/lib/prisma': { prisma: users() } } });
  assert.equal(gone.accountGoneError(GONE), true);
  assert.equal(gone.accountGoneError(err('StripeInvalidRequestError', 'resource_missing', "No such account: 'acct_gone'")), true);
  assert.equal(gone.accountGoneError(err('StripeAuthenticationError', undefined, 'Invalid API Key provided: does not have access to account')), false);
  assert.equal(gone.accountGoneError(err('StripeConnectionError', undefined, 'socket hang up')), false);
  assert.equal(gone.accountGoneError(err('StripeAPIError', undefined, 'An unknown error occurred')), false);
  assert.equal(gone.accountGoneError(err('StripeInvalidRequestError', 'resource_missing', "No such checkout.session: 'cs_1'")), false);
  assert.equal(gone.accountGoneError(null), false);

  const stripe = (outcome) => ({ accounts: { retrieve: async () => { if (outcome instanceof Error) throw outcome; return outcome; } } });
  assert.equal(await gone.connectedAccountGone(stripe(GONE), 'acct_gone'), true);
  assert.equal(await gone.connectedAccountGone(stripe({ id: 'acct_gone', deleted: true }), 'acct_gone'), true);
  assert.equal(await gone.connectedAccountGone(stripe({ id: 'acct_gone', charges_enabled: false }), 'acct_gone'), false, 'a restricted account still exists');
  assert.equal(await gone.connectedAccountGone(stripe(err('StripeConnectionError', undefined, 'timeout')), 'acct_gone'), false);
});

test('unlinking clears only that account of that seller, and the deauthorized event clears it for whoever had it', async () => {
  const prisma = users();
  const gone = await load('lib/stripe-gone.js', { mocks: { '@/lib/prisma': { prisma } } });
  const stripe = { accounts: { retrieve: async () => { throw GONE; } } };
  assert.equal(await gone.unlinkIfGone(err('StripeConnectionError', undefined, 'timeout'), stripe, 'u1', 'acct_gone'), false);
  assert.equal(prisma.rows[0].stripeAccountId, 'acct_gone');
  assert.equal(await gone.forgetGoneAccount('u1', 'acct_new'), false, 'a seller who connected another account keeps it');
  assert.equal(await gone.unlinkIfGone(GONE, stripe, 'u1', 'acct_gone'), true);
  assert.deepEqual(prisma.rows.map((row) => row.stripeAccountId), [null, 'acct_other']);
  assert.equal(await gone.forgetDeauthorizedAccount('acct_other'), 1);
  assert.equal(prisma.rows[1].stripeAccountId, null);
});

function shopDb(account) {
  const user = { id: 'owner', stripeAccountId: account };
  const deleted = [];
  return {
    user,
    deleted,
    prisma: {
      user: { updateMany: async ({ where, data }) => (where.id === user.id && where.stripeAccountId === user.stripeAccountId ? (Object.assign(user, data), { count: 1 }) : { count: 0 }) },
      shop: { delete: async ({ where }) => { deleted.push(where.id); return {}; } },
      order: { count: async () => 0 },
      $queryRaw: async () => [],
      $transaction: async (fn) => fn({ $queryRaw: async () => [], order: { count: async () => 0 }, shop: { delete: async ({ where }) => { deleted.push(where.id); return {}; } } }),
    },
  };
}

async function deleteShop(db, stripe) {
  const route = await load('app/api/shops/[id]/route.js', {
    mocks: {
      '@/lib/prisma': { prisma: db.prisma },
      '@/lib/api': {
        requireUser: async () => ({ user: db.user }),
        requireShop: async () => null,
        requireOwnedShop: async (id) => (id === 'shop_1' ? { id, logo: null } : null),
        ok: (data, init) => Response.json({ error: false, ...data }, init),
        fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
      },
      '@/lib/r2': { deleteShopUpload: async () => {}, deleteShopUploads: async () => {} },
      '@/lib/uploads': { releaseShopUpload: async () => {} },
      '@/lib/fx': { convertRate: async () => 1 },
      '@/lib/stripe': { getStripe: () => stripe, isStripeConfigured: () => true },
      '@/lib/pending-checkouts': { pendingCheckouts: async () => { throw GONE; } },
      '@/lib/store-seo-server': { STORE_SEO_FIELDS: {}, forgetStoreSeo: () => {} },
    },
  });
  const res = await route.DELETE(jsonRequest('http://localhost/api/shops/shop_1', { method: 'DELETE', body: {} }), { params: Promise.resolve({ id: 'shop_1' }) });
  return { status: res.status, body: await res.json() };
}

test('a shop whose seller deleted the Stripe account is deleted, and the account is unlinked', async () => {
  const db = shopDb('acct_gone');
  const done = await deleteShop(db, { accounts: { retrieve: async () => { throw GONE; } } });
  assert.equal(done.status, 200, JSON.stringify(done.body));
  assert.deepEqual(db.deleted, ['shop_1']);
  assert.equal(db.user.stripeAccountId, null);

  // Stripe briefly unreachable: nothing is unlinked and the shop stays.
  const busy = shopDb('acct_live');
  const refused = await deleteShop(busy, { accounts: { retrieve: async () => { throw err('StripeConnectionError', undefined, 'timeout'); } } });
  assert.equal(refused.status, 503);
  assert.deepEqual(busy.deleted, []);
  assert.equal(busy.user.stripeAccountId, 'acct_live');
});
