import assert from 'node:assert/strict';
import { test } from 'node:test';

import { load } from './helpers/load.mjs';

const plain = (value) => JSON.parse(JSON.stringify(value));

test('each plan has the approved fee and limits, and a seller\'s own rate always wins', async () => {
  const config = await load('lib/config.js');
  assert.equal(config.PLATFORM_FEE_PERCENT, 5);
  assert.equal(config.feePercentForUser({ accountType: 'BASIC' }), 5);
  assert.equal(config.feePercentForUser({ accountType: 'PRO' }), 1.5);
  assert.equal(config.feePercentForUser({ accountType: 'NETWORK' }), 0);
  assert.equal(config.feePercentForUser('PRO'), 1.5);
  assert.equal(config.feePercentForUser({ accountType: 'NETWORK', feePercentOverride: '3' }), 3);
  assert.deepEqual(plain(config.ANALYTICS_DAYS), { BASIC: 30, PRO: 90, NETWORK: 365 });
  assert.deepEqual(plain(config.ANALYTICS_RANGES), [7, 30, 90, 365]);
  assert.equal(config.analyticsDaysFor('NETWORK'), 365);

  const plans = await load('lib/plans.js');
  assert.deepEqual([plans.shopLimitFor('BASIC'), plans.shopLimitFor('PRO'), plans.shopLimitFor('NETWORK')], [1, 5, null]);
  assert.equal(plans.formatPlanPrice('PRO', 'PLN'), '49 PLN');
  assert.equal(plans.formatPlanPrice('NETWORK', 'USD'), '$29');
});

test('the public plan variables reach the plan pages, and fall back to the approved defaults', async () => {
  const plans = await load('lib/plans.js', { env: { NEXT_PUBLIC_PLAN_FEE_PERCENT_PRO: '2', NEXT_PUBLIC_PLAN_PRICE_NETWORK_EUR: '25', NEXT_PUBLIC_PLAN_PRICE_PRO_USD: 'x' } });
  assert.equal(plans.feePercentForUser({ accountType: 'PRO' }), 2);
  assert.equal(plans.planPrice('NETWORK', 'EUR'), 25);
  assert.equal(plans.planPrice('PRO', 'USD'), 12);
  const source = await (await import('node:fs/promises')).readFile(new URL('../src/lib/plans.js', import.meta.url), 'utf8');
  for (const name of ['FEE_PERCENT_FREE', 'FEE_PERCENT_PRO', 'FEE_PERCENT_NETWORK', 'PRICE_PRO_PLN', 'PRICE_NETWORK_USD']) {
    assert.match(source, new RegExp(`process\\.env\\.NEXT_PUBLIC_PLAN_${name}\\b`), name);
  }
  const quickpay = await (await import('node:fs/promises')).readFile(new URL('../../quickpay/src/lib/plans.js', import.meta.url), 'utf8').catch(() => null);
  if (quickpay) {
    const body = (text) => text.slice(text.indexOf('export const PLAN_IDS'));
    assert.equal(body(source), body(quickpay), 'plans.js must match quickpay below the variables');
  }
});

test('the plan currency follows the browser language', async () => {
  const plans = await load('lib/plans.js');
  assert.equal(plans.currencyForLocale('pl-PL'), 'PLN');
  assert.equal(plans.currencyForLocale('de-DE'), 'EUR');
  assert.equal(plans.currencyForLocale('fr'), 'EUR');
  assert.equal(plans.currencyForLocale('en-US'), 'USD');
  assert.equal(plans.currencyForLocale('en-GB'), 'USD');
});

test('Pro themes and custom domains come with Pro and Network, not with Free', async () => {
  const themePublic = await load('lib/theme-public.js');
  const look = await load('lib/storefront-theme.js');
  const row = { proOnly: true, data: {} };
  assert.equal(themePublic.canUseFullTheme(row, 'BASIC'), false);
  assert.equal(themePublic.canUseFullTheme(row, 'PRO'), true);
  assert.equal(themePublic.canUseFullTheme(row, 'NETWORK'), true);
  assert.equal(look.resolveStoreTheme(row, 'NETWORK').reason, null);
  assert.equal(look.resolveStoreTheme(row, 'BASIC').reason, 'pro');
  const domains = await load('lib/custom-domain-server.js');
  assert.deepEqual(plain(domains.customDomainPlans({})), ['PRO', 'NETWORK']);
});

function creditStripe({ invoice, refunds }) {
  const notes = [];
  const keys = new Map();
  return {
    notes,
    stripe: {
      invoicePayments: { list: async () => ({ data: invoice ? [{ invoice }] : [] }) },
      invoices: { retrieve: async () => invoice },
      paymentIntents: { retrieve: async (id) => ({ id, latest_charge: { receipt_url: null } }) },
      refunds: { list: async () => ({ data: refunds }) },
      creditNotes: {
        list: async () => ({ data: notes }),
        create: async (params, options) => {
          if (keys.has(options.idempotencyKey)) return keys.get(options.idempotencyKey);
          const note = { id: `cn_${notes.length + 1}`, status: 'issued', ...params, options };
          keys.set(options.idempotencyKey, note);
          notes.push(note);
          return note;
        },
      },
    },
  };
}

async function webhook(stripe, order) {
  let event;
  const prisma = {
    order: {
      findUnique: async ({ select }) => (order ? (select?.shop?.select?.owner ? order : { ...order }) : null),
      updateMany: async ({ where }) => {
        if (where.refundedAt === null && order.refundedAt) return { count: 0 };
        order.refundedAt = new Date();
        return { count: 1 };
      },
    },
  };
  const route = await load('app/api/webhooks/stripe/route.js', {
    mocks: {
      '@/lib/prisma': { prisma },
      '@/lib/stripe': {
        getStripe: () => stripe,
        getBaseUrl: () => 'https://quickshop.test',
        isStripeConfigured: () => true,
        isWebhookConfigured: () => true,
        constructWebhookEvent: () => event,
      },
      '@/lib/mail': { isMailConfigured: () => false, sendMail: async () => {} },
      '@/lib/email-templates': { renderReceipt: () => '', renderOrderAlert: () => '', renderRefund: () => '' },
      '@/lib/promo-codes': { consumePromoReservation: async () => true, releasePromoReservation: async () => true },
      '@/lib/stock-holds': { consumeStockHold: async () => false, releaseStockHold: async () => 0 },
      '@/lib/buyer-mail': { mailBuyerRefund: async () => {} },
    },
    globals: { console: { error() {}, warn() {}, log() {}, info() {} } },
  });
  return async (next) => {
    event = next;
    return route.POST(new Request('https://quickshop.test/api/webhooks/stripe', { method: 'POST', body: '{}', headers: { 'stripe-signature': 't=1,v1=x' } }));
  };
}

const charge = (account, refunded) => ({
  id: `evt_${refunded ? 'full' : 'part'}`,
  type: 'charge.refunded',
  account,
  created: Math.floor(Date.now() / 1000),
  data: { object: { id: 'ch_1', payment_intent: 'pi_1', refunded, amount: 2000, amount_refunded: refunded ? 2000 : 500 } },
});

test('a partial refund made in the Stripe Dashboard gets a credit note and keeps the order, and the full refund later adds one, once', async () => {
  const refunds = [{ id: 're_1', status: 'succeeded', amount: 500 }];
  const { stripe, notes } = creditStripe({ invoice: { id: 'in_buyer', status: 'paid' }, refunds });
  const order = { id: 'order_1', shopId: 'shop_1', refundedAt: null, delivered: false, price: 20, currency: 'PLN', shop: { name: 'Shop', owner: { stripeAccountId: 'acct_seller', email: null, deletedAt: null } } };
  const send = await webhook(stripe, order);

  assert.equal((await send(charge('acct_seller', false))).status, 200);
  assert.equal((await send(charge('acct_seller', false))).status, 200);
  assert.equal(notes.length, 1);
  assert.equal(notes[0].amount, 500);
  assert.deepEqual(plain(notes[0].refunds), [{ refund: 're_1', amount_refunded: 500 }]);
  assert.deepEqual(plain(notes[0].options), { stripeAccount: 'acct_seller', idempotencyKey: 'credit-note:re_1' });
  assert.equal(notes[0].memo, undefined);
  assert.equal(order.refundedAt, null);

  refunds.push({ id: 're_2', status: 'succeeded', amount: 1500 });
  assert.equal((await send(charge('acct_seller', true))).status, 200);
  assert.equal((await send(charge('acct_seller', true))).status, 200);
  assert.deepEqual(notes.map((note) => note.amount), [500, 1500]);
  assert.ok(order.refundedAt);

  const other = creditStripe({ invoice: { id: 'in_buyer', status: 'paid' }, refunds: [{ id: 're_9', status: 'succeeded', amount: 100 }] });
  const foreign = await webhook(other.stripe, { ...order, refundedAt: null });
  assert.equal((await foreign(charge('acct_other', false))).status, 200);
  assert.equal(other.notes.length, 0);
});

test('each plan has the approved limits and features, and unlimited only means the fair-use cap', async () => {
  const plans = await load('lib/plans.js');
  const catalog = plans.planCatalog();
  const limits = (id) => {
    const { shops, serversPerShop, activeProductsPerShop, teamMembers } = catalog[id].limits;
    return { shops, serversPerShop, activeProductsPerShop, teamMembers };
  };
  assert.deepEqual(limits('BASIC'), { shops: 1, serversPerShop: 1, activeProductsPerShop: 25, teamMembers: 0 });
  assert.deepEqual(limits('PRO'), { shops: 5, serversPerShop: 5, activeProductsPerShop: 250, teamMembers: 3 });
  assert.deepEqual(limits('NETWORK'), { shops: null, serversPerShop: null, activeProductsPerShop: null, teamMembers: 15 });
  for (const id of plans.PLAN_IDS) assert.equal(catalog[id].maxShops, catalog[id].limits.shops, id);
  assert.deepEqual([catalog.BASIC.analyticsDays, catalog.PRO.analyticsDays, catalog.NETWORK.analyticsDays], [30, 90, 365]);
  assert.equal(plans.enforcedLimit('NETWORK', 'shops'), plans.FAIR_USE.shops);
  assert.equal(plans.enforcedLimit('NETWORK', 'activeProductsPerShop'), plans.FAIR_USE.activeProductsPerShop);
  assert.equal(plans.enforcedLimit('PRO', 'serversPerShop'), 5);

  const on = (id) => Object.entries(catalog[id].features).filter(([, value]) => value).map(([key]) => key).sort();
  assert.deepEqual(on('BASIC'), []);
  for (const feature of ['premiumThemes', 'customDomain', 'advancedAppearance', 'advancedProducts', 'scheduledPromotions', 'advancedCoupons', 'advancedAnalytics', 'exports', 'branding']) {
    assert.equal(plans.planAllows('PRO', feature), true, feature);
    assert.equal(plans.planAllows('BASIC', feature), false, feature);
  }
  for (const feature of ['customCss', 'apiAccess', 'advancedRoles', 'networkManagement', 'prioritySupport']) {
    assert.equal(plans.planAllows('PRO', feature), false, feature);
    assert.equal(plans.planAllows('NETWORK', feature), true, feature);
  }
  assert.deepEqual(on('NETWORK'), [...plans.PLAN_FEATURES].sort());
  assert.equal(plans.planForLimit('shops', 1), 'PRO');
  assert.equal(plans.planForLimit('shops', 5), 'NETWORK');
});
