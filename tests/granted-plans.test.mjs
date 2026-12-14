import assert from 'node:assert/strict';
import { test } from 'node:test';

import { load } from './helpers/load.mjs';

const plain = (value) => JSON.parse(JSON.stringify(value));
const DAY = 86_400_000;
const granted = (extra = {}) => ({ accountType: 'BASIC', grantedPlan: 'NETWORK', grantedPlanUntil: null, ...extra });

test('a granted plan sets fees, shop limits, sales history and Pro themes, and an override still wins', async () => {
  const config = await load('lib/config.js');
  const plans = await load('lib/plans.js');
  const themePublic = await load('lib/theme-public.js');
  const expired = granted({ grantedPlanUntil: new Date(Date.now() - 1000) });

  assert.equal(config.feePercentForUser(granted()), 0);
  assert.equal(config.feePercentForUser(granted({ grantedPlan: 'PRO', grantedPlanUntil: new Date(Date.now() + DAY) })), 1.5);
  assert.equal(config.feePercentForUser(expired), 5);
  assert.equal(config.feePercentForUser(granted({ feePercentOverride: '3' })), 3);
  assert.equal(config.feePercentForUser({ accountType: 'PRO', grantedPlan: 'NETWORK', grantedPlanUntil: null }), 0);

  assert.deepEqual([plans.shopLimitFor(granted()), plans.shopLimitFor(expired)], [null, 10]);
  assert.deepEqual([config.analyticsDaysFor(plans.planOf(granted())), config.analyticsDaysFor(plans.planOf(expired))], [365, 30]);
  assert.equal(themePublic.canUseFullTheme({ proOnly: true }, granted({ grantedPlan: 'PRO' })), true);
  assert.equal(themePublic.canUseFullTheme({ proOnly: true }, expired), false);
  assert.equal(plans.planOf({ accountType: 'NETWORK', grantedPlan: 'PRO' }), 'NETWORK', 'the higher plan wins');
});

test('the shop owner plan reads the grant, so sales history and Pro theme checks follow it', async () => {
  let select = null;
  const owner = { accountType: 'BASIC', grantedPlan: 'PRO', grantedPlanUntil: null };
  const access = await load('lib/shop-access.js', {
    mocks: {
      '@/lib/prisma': {
        prisma: {
          shop: {
            findUnique: async (args) => {
              select = args.select;
              return { owner };
            },
          },
        },
      },
    },
  });
  assert.equal(await access.shopOwnerPlan('shop_1'), 'PRO');
  assert.deepEqual(Object.keys(select.owner.select).sort(), ['accountType', 'grantedPlan', 'grantedPlanUntil']);
  owner.grantedPlanUntil = new Date(Date.now() - 1000);
  assert.equal(await access.shopOwnerPlan('shop_1'), 'BASIC');
});

test('the plan status shows the granted plan and its last day, and asks Stripe only about a real subscription', async () => {
  const until = new Date('2027-01-31T23:59:59.999Z');
  let user = granted({ id: 'user_1', grantedPlanUntil: until, stripeSubscriptionId: null });
  const asked = [];
  const route = await load('app/api/subscription/status/route.js', {
    mocks: {
      '@/lib/api': { requireUser: async () => ({ user }), ok: (data) => Response.json({ error: false, ...data }) },
      '@/lib/stripe': { getStripe: () => ({}), isStripeConfigured: () => true },
      '@/lib/plan-billing': {
        subscriptionSummary: async (_stripe, row) => {
          asked.push(row.stripeSubscriptionId);
          return { cancelAt: null, currency: 'EUR' };
        },
      },
    },
  });

  const body = await (await route.GET()).json();
  assert.deepEqual(plain(body), {
    error: false,
    plan: 'NETWORK',
    pro: true,
    subscription_plan: 'BASIC',
    grant: { plan: 'NETWORK', until: '2027-01-31T23:59:59.999Z' },
    granted: true,
    cancelAt: null,
    currency: null,
  });
  assert.deepEqual(asked, []);

  user = granted({ id: 'user_1', accountType: 'PRO', stripeSubscriptionId: 'sub_1' });
  const paying = await (await route.GET()).json();
  assert.deepEqual([paying.plan, paying.subscription_plan, paying.currency], ['NETWORK', 'PRO', 'EUR']);
  assert.deepEqual(asked, ['sub_1']);
});

test('grant notices read the same in both apps', async () => {
  const plans = await load('lib/plans.js');
  const until = '2026-12-31T23:59:59.999Z';
  assert.equal(plans.planLabel({ plan: 'NETWORK', granted: true }), 'Network, granted');
  assert.equal(plans.planLabel({ plan: 'NETWORK', granted: true, grant: { plan: 'NETWORK', until: null } }), 'Network, granted, no end date');
  assert.equal(plans.planLabel({ plan: 'NETWORK', granted: true, grant: { plan: 'NETWORK', until } }), 'Network, granted until 31 December 2026');
  assert.equal(plans.planLabel({ plan: 'PRO', granted: false }), 'Pro');
  assert.equal(
    plans.grantNotice({ subscribed: 'BASIC', grant: { plan: 'NETWORK', until: null }, granted: true }),
    'Network is granted to your account with no end date.'
  );
  assert.equal(
    plans.grantNotice({ subscribed: 'PRO', grant: { plan: 'NETWORK', until }, granted: true }),
    'Network is granted to your account until 31 December 2026. You also pay for Pro, which applies again when the grant ends.'
  );
  assert.equal(
    plans.grantNotice({ subscribed: 'NETWORK', grant: { plan: 'PRO', until }, granted: false }),
    'Pro is also granted to your account until 31 December 2026, so you keep it if the subscription ends.'
  );
  assert.equal(plans.grantNotice({ subscribed: 'PRO', grant: null, granted: false }), null);
});

const status = (accountType, grantedPlan, grantedPlanUntil = null) =>
  (async () => (await load('lib/plans.js')).planStatus({ accountType, grantedPlan, grantedPlanUntil }))();

test('a grant that covers the paid plan is what the page shows, and the subscription only gets a cancel notice', async () => {
  const plans = await load('lib/plans.js');
  const owner = await status('NETWORK', 'NETWORK');
  assert.deepEqual(plain(owner), { plan: 'NETWORK', subscribed: 'NETWORK', grant: { plan: 'NETWORK', until: null }, granted: true });
  assert.equal(plans.planLabel(owner), 'Network, granted, no end date');
  assert.equal(plans.redundantSubscription(owner), true);
  assert.equal(
    plans.grantNotice(owner),
    'Network is granted to your account with no end date. Your Network subscription is still billed every month, although the grant already covers it. Cancel it to stop paying.'
  );
  assert.equal(
    plans.grantNotice({ ...owner, cancelAt: Date.parse('2027-01-14T10:00:00Z') }),
    'Network is granted to your account with no end date. Your Network subscription ends on 14 January 2027 and is not billed again.'
  );

  const paidPro = await status('PRO', 'NETWORK');
  assert.equal(plans.planLabel(paidPro), 'Network, granted, no end date');
  assert.equal(plans.redundantSubscription(paidPro), true);
  assert.match(plans.grantNotice(paidPro), /Your Pro subscription is still billed every month/);

  assert.equal(plans.redundantSubscription(await status('NETWORK', 'PRO')), false, 'a lower grant leaves the subscription useful');
  assert.equal(plans.redundantSubscription(await status('BASIC', 'NETWORK')), false);
  assert.equal(plans.redundantSubscription(await status('PRO', 'NETWORK', new Date(Date.now() + 86_400_000))), false, 'a grant that ends keeps the subscription useful');
});

test('a grant with no end date hides every switch at or below it, and a grant that ends keeps the options that matter after it', async () => {
  const plans = await load('lib/plans.js');
  const offers = (value) => Object.fromEntries(['BASIC', 'PRO', 'NETWORK'].map((id) => [id, plans.planOffer(value, id)]));
  const later = new Date(Date.now() + 30 * 86_400_000);

  assert.deepEqual(offers(await status('NETWORK', 'NETWORK')), { BASIC: 'included', PRO: 'included', NETWORK: 'current' });
  assert.deepEqual(offers(await status('PRO', 'NETWORK')), { BASIC: 'included', PRO: 'included', NETWORK: 'current' });
  assert.deepEqual(offers(await status('BASIC', 'NETWORK')), { BASIC: 'included', PRO: 'included', NETWORK: 'current' });
  assert.deepEqual(offers(await status('BASIC', 'PRO')), { BASIC: 'included', PRO: 'current', NETWORK: 'checkout' });
  assert.deepEqual(offers(await status('NETWORK', 'PRO')), { BASIC: 'included', PRO: 'included', NETWORK: 'current' });
  assert.deepEqual(offers(await status('PRO', 'PRO')), { BASIC: 'included', PRO: 'current', NETWORK: 'change' });

  assert.deepEqual(offers(await status('PRO', 'NETWORK', later)), { BASIC: 'cancel', PRO: 'subscribed', NETWORK: 'change' }, 'a subscription can move to the granted plan to keep it after the grant');
  assert.deepEqual(offers(await status('BASIC', 'NETWORK', later)), { BASIC: 'subscribed', PRO: 'checkout', NETWORK: 'checkout' });
  assert.deepEqual(offers(await status('NETWORK', 'NETWORK', later)), { BASIC: 'cancel', PRO: 'change', NETWORK: 'current' });

  assert.deepEqual(offers(await status('BASIC', null)), { BASIC: 'current', PRO: 'checkout', NETWORK: 'checkout' });
  assert.deepEqual(offers(await status('PRO', null)), { BASIC: 'cancel', PRO: 'current', NETWORK: 'change' });
  assert.deepEqual(offers(await status('PRO', 'NETWORK', new Date(Date.now() - 1000))), { BASIC: 'cancel', PRO: 'current', NETWORK: 'change' }, 'an expired grant changes nothing');

  assert.equal(plans.grantCoversForGood({ plan: 'NETWORK', until: null }, 'PRO'), true);
  assert.equal(plans.grantCoversForGood({ plan: 'NETWORK', until: later }, 'PRO'), false);
  assert.equal(plans.grantCoversForGood({ plan: 'PRO', until: null }, 'NETWORK'), false);
});

test('the stats the account pages read say when a grant covers the plan', async () => {
  const user = { id: 'user_1', accountType: 'NETWORK', grantedPlan: 'NETWORK', grantedPlanUntil: null };
  const empty = { _count: 0, _sum: { price: null } };
  const route = await load('app/api/account/stats/route.js', {
    mocks: {
      '@/lib/api': { requireUser: async () => ({ user }), ok: (data) => Response.json({ error: false, ...data }) },
      '@/lib/orders': { keptOrdersForOwner: () => ({}) },
      '@/lib/prisma': {
        prisma: {
          shop: { count: async () => 0 },
          shopMember: { count: async () => 0 },
          order: { aggregate: async () => empty, groupBy: async () => [] },
          $queryRaw: async () => [],
        },
      },
    },
  });
  const body = await (await route.GET()).json();
  assert.deepEqual([body.plan, body.subscription_plan, body.granted, body.grant], ['NETWORK', 'NETWORK', true, { plan: 'NETWORK', until: null }]);
});
