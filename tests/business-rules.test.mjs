import assert from 'node:assert/strict';
import { test } from 'node:test';

import { jsonRequest, load } from './helpers/load.mjs';

const api = (user) => ({
  requireUser: async () => ({ user }),
  requireOwnedShop: async () => ({ id: 'shop_1' }),
  ok: (data, init) => Response.json({ error: false, ...data }, init),
  fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
});

const day = (offset) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - offset);
  return d.toISOString().slice(0, 10);
};

test('the account overview compares with the 30 days before only when the plan charts that far back', async () => {
  const intervals = [];
  const rows = [
    { day: day(0), currency: 'PLN', total: 100, count: 2 },
    { day: day(40), currency: 'PLN', total: 50, count: 1 },
    { day: day(45), currency: 'EUR', total: 20, count: 1 },
  ];
  const stats = async (user) => {
    const route = await load('app/api/account/stats/route.js', {
      mocks: {
        '@/lib/api': api(user),
        '@/lib/prisma': {
          prisma: {
            shop: { count: async () => 1 },
            shopMember: { count: async () => 0 },
            order: { aggregate: async () => ({ _count: 0, _sum: { price: null } }), groupBy: async () => [] },
            $queryRaw: async (strings, ...values) => { intervals.push(values[1]); return rows; },
          },
        },
      },
    });
    return (await (await route.GET()).json()).last30;
  };

  const free = await stats({ id: 'user_1', accountType: 'BASIC' });
  assert.equal(intervals.at(-1), '30 days', 'Free reads no sale older than its 30 days of charts');
  assert.equal(free.revenue, 100);
  assert.equal(free.previousRevenue, null);
  assert.equal(free.previousOrders, null);
  assert.equal(free.revenueChange, null);
  assert.equal(free.ordersChange, null);
  assert.deepEqual(JSON.parse(JSON.stringify(free.otherCurrencies)), [], 'a currency sold only before the window is not listed');

  const pro = await stats({ id: 'user_1', accountType: 'PRO' });
  assert.equal(intervals.at(-1), '60 days');
  assert.equal(pro.previousRevenue, 50);
  assert.equal(pro.revenueChange, 100);
  assert.equal(pro.ordersChange, 100);

  const granted = await stats({ id: 'user_1', accountType: 'BASIC', grantedPlan: 'NETWORK', grantedPlanUntil: null });
  assert.equal(intervals.at(-1), '60 days', 'a granted plan counts like a paid one');
  assert.equal(granted.previousRevenue, 50);
});

// One invitation row, shared by the accept route and the revoke route, so their order can be played out.
function inviteStore() {
  const store = {
    invite: {
      id: 'inv_1', shopId: 'shop_1', token: 'tok', email: 'bob@example.test', discordUsername: null, discordUserId: null,
      acceptedAt: null, expiresAt: new Date(Date.now() + 86400000), invitedById: 'user_owner',
    },
    members: [],
  };
  const matches = (where) => {
    const row = store.invite;
    if (!row || (where.id && where.id !== row.id) || (where.shopId && where.shopId !== row.shopId)) return false;
    if ('acceptedAt' in where && where.acceptedAt === null && row.acceptedAt !== null) return false;
    if (where.expiresAt?.gt && !(row.expiresAt > where.expiresAt.gt)) return false;
    return true;
  };
  const prisma = {
    $transaction: async (fn) => fn(prisma),
    // The seat lock and the owner's plan: a Pro owner with seats to spare, so these tests are about the invitation.
    $executeRaw: async () => 0,
    shop: { findUnique: async () => ({ ownerId: 'user_owner', owner: { accountType: 'PRO', grantedPlan: null, grantedPlanUntil: null } }) },
    shopInvite: {
      findUnique: async () => (store.invite ? {
        ...store.invite,
        shop: { id: 'shop_1', name: 'Shop', logo: null, ownerId: 'user_owner' },
        invitedBy: { name: 'Owner', email: null },
      } : null),
      findFirst: async ({ where }) => (matches(where) ? { id: store.invite.id } : null),
      updateMany: async ({ where, data }) => {
        if (!matches(where)) return { count: 0 };
        Object.assign(store.invite, data);
        return { count: 1 };
      },
      deleteMany: async ({ where }) => {
        if (where.OR) return { count: 0 };
        if (!matches(where)) return { count: 0 };
        store.invite = null;
        return { count: 1 };
      },
    },
    shopMember: {
      findUnique: async () => null,
      count: async () => store.members.length,
      upsert: async ({ create }) => { store.members.push(create.userId); return create; },
    },
  };
  return { store, prisma };
}

async function inviteRoutes(prisma) {
  const user = { id: 'user_bob', email: 'bob@example.test', name: 'Bob' };
  const mocks = {
    '@/lib/prisma': { prisma },
    '@/lib/api': api(user),
    '@/lib/mail': { isMailConfigured: () => false, sendMail: async () => {} },
    '@/lib/email-templates': { renderInviteAccepted: () => '' },
    '@/lib/stripe': { getBaseUrl: () => 'http://localhost' },
  };
  const accept = await load('app/api/invites/[token]/route.js', { mocks });
  const revoke = await load('app/api/shops/[id]/invites/[inviteId]/route.js', { mocks });
  return {
    accept: () => accept.POST(jsonRequest('http://localhost/api/invites/tok', { body: {} }), { params: Promise.resolve({ token: 'tok' }) }),
    revoke: () => revoke.DELETE(jsonRequest('http://localhost/api/shops/shop_1/invites/inv_1', { method: 'DELETE' }), { params: Promise.resolve({ id: 'shop_1', inviteId: 'inv_1' }) }),
  };
}

test('an invitation revoked between reading it and accepting it adds nobody', async () => {
  const { store, prisma } = inviteStore();
  const read = prisma.shopInvite.findUnique;
  prisma.shopInvite.findUnique = async (args) => {
    const row = await read(args);
    store.invite = null;
    return row;
  };
  const routes = await inviteRoutes(prisma);
  const res = await routes.accept();
  assert.equal(res.status, 404);
  assert.deepEqual(store.members, []);
});

test('an invitation that expires or is used between reading it and accepting it adds nobody', async () => {
  for (const change of [{ expiresAt: new Date(Date.now() - 1000) }, { acceptedAt: new Date() }]) {
    const { store, prisma } = inviteStore();
    const read = prisma.shopInvite.findUnique;
    prisma.shopInvite.findUnique = async (args) => {
      const row = await read(args);
      Object.assign(store.invite, change);
      return row;
    };
    const routes = await inviteRoutes(prisma);
    assert.equal((await routes.accept()).status, 404, JSON.stringify(change));
    assert.deepEqual(store.members, []);
  }
});

test('an accepted invitation is used once and can no longer be revoked as if it were pending', async () => {
  const { store, prisma } = inviteStore();
  const routes = await inviteRoutes(prisma);
  assert.equal((await routes.accept()).status, 200);
  assert.deepEqual(store.members, ['user_bob']);
  assert.ok(store.invite.acceptedAt);

  assert.equal((await routes.accept()).status, 404, 'the same link cannot be used twice');
  assert.deepEqual(store.members, ['user_bob']);

  // The owner opened the revoke dialog while the invitation was pending; it was accepted before the click landed.
  const findFirst = prisma.shopInvite.findFirst;
  prisma.shopInvite.findFirst = async () => ({ id: 'inv_1' });
  const late = await routes.revoke();
  assert.equal(late.status, 409);
  assert.match((await late.json()).message, /accepted/);
  assert.ok(store.invite, 'the accepted invitation is kept');
  prisma.shopInvite.findFirst = findFirst;
});

test('a pending invitation is revoked and its link stops working', async () => {
  const { store, prisma } = inviteStore();
  const routes = await inviteRoutes(prisma);
  assert.equal((await routes.revoke()).status, 200);
  assert.equal(store.invite, null);
  assert.equal((await routes.accept()).status, 404);
  assert.deepEqual(store.members, []);
  assert.equal((await routes.revoke()).status, 404);
});

test('a voucher is only used up together with its order, so a failed order write leaves it redeemable', async () => {
  const store = { voucher: { id: 'vouch_1', redeemedAt: null, redeemedByNick: null }, orders: [] };
  let failOrder = true;
  const tx = {
    voucher: {
      updateMany: async ({ where, data }) => {
        if (where.id !== store.voucher.id || (where.redeemedAt === null && store.voucher.redeemedAt !== null)) return { count: 0 };
        Object.assign(store.voucher, data);
        return { count: 1 };
      },
    },
    order: {
      create: async ({ data }) => {
        if (failOrder) throw new Error('Temporary database failure');
        store.orders.push(data);
        return data;
      },
    },
  };
  const prisma = {
    ...tx,
    $queryRaw: async () => [{ count: 1, resetAt: new Date(Date.now() + 60000) }],
    // Rolls every write of the callback back when it throws, like a database transaction.
    $transaction: async (fn) => {
      const before = structuredClone(store);
      try {
        return await fn(tx);
      } catch (error) {
        Object.assign(store, before);
        throw error;
      }
    },
    voucher: {
      ...tx.voucher,
      findFirst: async () => ({
        id: store.voucher.id,
        redeemedAt: store.voucher.redeemedAt,
        product: { id: 'prod_1', name: 'Rank', price: 5, action: 'rank {player}', category: null },
        shop: { name: 'Craft', currency: 'USD', locale: 'en', game: 'MINECRAFT', onboardingCompleted: true, owner: { deletedAt: null, deletionRequestedAt: null } },
      }),
    },
  };
  const route = await load('app/api/storefront/[id]/redeem/route.js', { mocks: { '@/lib/prisma': { prisma } } });
  const redeem = () => route.POST(jsonRequest('http://localhost/api/storefront/shop_1/redeem', { body: { code: 'VCH-1', nickname: 'Steve' } }), { params: Promise.resolve({ id: 'shop_1' }) });

  await assert.rejects(redeem(), /Temporary database failure/);
  assert.equal(store.voucher.redeemedAt, null, 'the voucher is not burned by a failed order write');
  assert.equal(store.orders.length, 0);

  failOrder = false;
  assert.equal((await redeem()).status, 200);
  assert.ok(store.voucher.redeemedAt);
  assert.equal(store.voucher.redeemedByNick, 'Steve');
  assert.equal(store.orders.length, 1);
  assert.equal(store.orders[0].price, 0);

  assert.equal((await redeem()).status, 409);
  assert.equal(store.orders.length, 1);
});

test('a currency switch writes the currency and every converted price together, or nothing', async () => {
  const store = { shop: { id: 'shop_1', currency: 'PLN' }, products: { p1: { id: 'p1', price: 100, compareAtPrice: null }, p2: { id: 'p2', price: 40, compareAtPrice: null } } };
  let failProduct = 'p2';
  // Prisma queries run when awaited or when $transaction runs them, so the mock does the same.
  const query = (run) => ({ run, then: (resolve, reject) => Promise.resolve().then(run).then(resolve, reject) });
  const prisma = {
    $transaction: async (ops) => {
      const before = structuredClone(store);
      try {
        const results = [];
        for (const op of ops) results.push(await op.run());
        return results;
      } catch (error) {
        Object.assign(store, before);
        throw error;
      }
    },
    product: {
      findMany: async () => Object.values(store.products).map((product) => ({ ...product })),
      update: ({ where, data }) => query(() => {
        if (where.id === failProduct) throw new Error('Temporary database failure');
        Object.assign(store.products[where.id], data);
        return store.products[where.id];
      }),
    },
    promoCode: { findMany: async () => [] },
    shop: { update: ({ data }) => query(() => Object.assign(store.shop, data)) },
  };
  const route = await load('app/api/shops/[id]/route.js', {
    mocks: {
      '@/lib/prisma': { prisma },
      '@/lib/api': {
        ...api({ id: 'user_member' }),
        requireShop: async () => ({ id: 'shop_1', logo: null, currency: store.shop.currency, theme: null, themePalette: null, ownerId: 'user_owner' }),
      },
      '@/lib/fx': { convertRate: async () => 0.25 },
      '@/lib/r2': { deleteShopUpload: async () => {}, deleteShopUploads: async () => {} },
      '@/lib/uploads': { releaseShopUpload: async () => {} },
      '@/lib/stripe': { isStripeConfigured: () => false, getStripe: () => null },
      '@/lib/pending-checkouts': { pendingCheckouts: async () => 0 },
    },
  });
  const patch = () => route.PATCH(jsonRequest('http://localhost/api/shops/shop_1', { method: 'PATCH', body: { currency: 'EUR' } }), { params: Promise.resolve({ id: 'shop_1' }) });

  await assert.rejects(patch(), /Temporary database failure/);
  assert.equal(store.shop.currency, 'PLN', 'the currency is not switched when a price could not be converted');
  assert.deepEqual([store.products.p1.price, store.products.p2.price], [100, 40]);

  failProduct = null;
  const res = await patch();
  assert.equal(res.status, 200);
  assert.equal((await res.json()).converted, 2);
  assert.equal(store.shop.currency, 'EUR');
  assert.deepEqual([store.products.p1.price, store.products.p2.price], [25, 10]);
});

const CART = Array.from({ length: 20 }, (_, i) => ({
  id: `prod_${i.toString(16).padStart(16, '0')}`, name: `Item ${i}`, price: 1, action: `give {player} item${i}`, hidden: false, maxPerOrder: null, category: null,
}));

async function storefrontCheckout(owner, products = CART) {
  const sessions = [];
  const route = await load('app/api/storefront/[id]/checkout/route.js', {
    mocks: {
      '@/lib/prisma': {
        prisma: {
          $queryRaw: async () => [{ count: 1, resetAt: new Date(Date.now() + 60000) }],
          shop: {
            findUnique: async () => ({
              id: 'shop_1', name: 'Craft', currency: 'USD', locale: 'en', game: 'MINECRAFT', onboardingCompleted: true, ownerId: 'user_1',
              owner: { feePercentOverride: null, deletedAt: null, deletionRequestedAt: null, ...owner },
            }),
          },
          product: { findMany: async () => products },
        },
      },
      '@/lib/stripe': {
        isStripeConfigured: () => true,
        getBaseUrl: () => 'http://localhost',
        getStripe: () => ({
          checkout: { sessions: { create: async (params, options) => { sessions.push({ params, options }); return { id: 'cs_1', url: 'https://checkout.stripe.test/cs_1' }; } } },
          accounts: { retrieve: async (id) => ({ id, metadata: {} }) },
        }),
      },
      '@/lib/stripe-accounts': { findAccountForUser: async () => 'acct_1' },
    },
  });
  const items = products.map((product) => ({ product_id: product.id, quantity: 64 }));
  const res = await route.POST(jsonRequest('http://localhost/api/storefront/shop_1/checkout', { body: { nickname: 'Steve', items } }), { params: Promise.resolve({ id: 'shop_1' }) });
  return { status: res.status, session: sessions[0] };
}

test('checkout charges the plan fee, or the seller override, and hands the same amount to the order', async () => {
  // 20 products x 64 x 1.00 USD = 128000 cents.
  for (const [owner, fee] of [
    [{ accountType: 'BASIC' }, 6400],
    [{ accountType: 'PRO' }, 1920],
    [{ accountType: 'NETWORK' }, 0],
    [{ accountType: 'BASIC', grantedPlan: 'PRO', grantedPlanUntil: null }, 1920],
    [{ accountType: 'PRO', feePercentOverride: 2 }, 2560],
  ]) {
    const { status, session } = await storefrontCheckout(owner);
    assert.equal(status, 200, JSON.stringify(owner));
    assert.equal(session.options.stripeAccount, 'acct_1');
    assert.equal(session.params.payment_intent_data.application_fee_amount, fee, JSON.stringify(owner));
    assert.equal(session.params.metadata.fee_amount, String(fee));
  }
});

test('a cart of twenty different products fits Stripe metadata, which caps every value at 500 characters', async () => {
  const { status, session } = await storefrontCheckout({ accountType: 'BASIC' });
  assert.equal(status, 200);
  for (const [key, value] of Object.entries(session.params.metadata)) assert.ok(value.length <= 500, `${key} is ${value.length} characters`);
  const orders = await load('lib/orders.js');
  const lines = orders.cartFromMetadata(session.params.metadata);
  // Each line also carries what the buyer paid for it in minor units (t), so the order records the paid price.
  assert.deepEqual(JSON.parse(JSON.stringify(lines)), CART.map((product) => ({ id: product.id, q: 64, t: 6400 })));
  assert.deepEqual(JSON.parse(JSON.stringify(orders.cartFromMetadata({ items: '[{"id":"prod_1","q":2}]' }))), [{ id: 'prod_1', q: 2 }], 'sessions made before the split still read');
  assert.deepEqual(JSON.parse(JSON.stringify(orders.cartFromMetadata({ items: 'not json' }))), []);
});
