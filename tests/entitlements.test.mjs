import assert from 'node:assert/strict';
import { test } from 'node:test';

import { load } from './helpers/load.mjs';

const FREE = { accountType: 'BASIC' };
const PRO = { accountType: 'PRO' };
const NETWORK = { accountType: 'NETWORK' };

test('the shared plan contract: limits per plan and the fair-use caps behind unlimited', async () => {
  const plans = await load('lib/plans.js');
  const keys = ['shops', 'serversPerShop', 'activeProductsPerShop', 'teamMembers'];
  assert.deepEqual(keys.map((key) => plans.planLimit('BASIC', key)), [1, 1, 25, 0]);
  assert.deepEqual(keys.map((key) => plans.planLimit('PRO', key)), [5, 5, 250, 3]);
  assert.deepEqual(keys.map((key) => plans.planLimit('NETWORK', key)), [null, null, null, 15]);
  assert.deepEqual(keys.map((key) => plans.enforcedLimit('NETWORK', key)), [100, 100, 5000, 15]);
  assert.deepEqual([plans.shopLimitFor('BASIC'), plans.shopLimitFor('PRO'), plans.shopLimitFor('NETWORK')], [1, 5, null]);
  assert.throws(() => plans.planLimit('PRO', 'nonsense'));
});

test('features: Free has none, Pro the growth set, Network everything', async () => {
  const plans = await load('lib/plans.js');
  for (const feature of plans.PLAN_FEATURES) {
    assert.equal(plans.planAllows('BASIC', feature), false, feature);
    assert.equal(plans.planAllows('NETWORK', feature), true, feature);
  }
  const pro = [...plans.PLAN_FEATURES].filter((feature) => plans.planAllows('PRO', feature));
  assert.deepEqual(JSON.parse(JSON.stringify(pro.sort())), ['advancedAnalytics', 'advancedAppearance', 'advancedCoupons', 'advancedProducts', 'affiliates', 'automations', 'branding', 'customDomain', 'exports', 'premiumThemes', 'scheduledPromotions'].sort());
  assert.equal(plans.planAllows('NETWORK', 'madeUp'), false);
  assert.equal(plans.planForFeature('customCss'), 'NETWORK');
  assert.equal(plans.planForFeature('advancedProducts'), 'PRO');
});

test('a grant counts like a subscription, an expired grant does not', async () => {
  const plans = await load('lib/plans.js');
  const granted = { accountType: 'BASIC', grantedPlan: 'NETWORK', grantedPlanUntil: null };
  const expired = { accountType: 'BASIC', grantedPlan: 'PRO', grantedPlanUntil: new Date('2020-01-01') };
  assert.equal(plans.planAllows(granted, 'apiAccess'), true);
  assert.equal(plans.planAllows(expired, 'premiumThemes'), false);
  assert.equal(plans.enforcedLimit(expired, 'shops'), 1);
});

test('limit checks refuse only adding more, and name the plan that would allow it', async () => {
  const ent = await load('lib/entitlements.js', { mocks: { '@/lib/prisma': { prisma: {} } } });
  assert.equal(ent.limitCheck(FREE, 'activeProductsPerShop', 24), null);
  const full = ent.limitCheck(FREE, 'activeProductsPerShop', 25);
  assert.equal(full.code, 'plan_limit');
  assert.equal(full.upgrade, 'PRO');
  // A Free store already over the limit (kept from Pro) is refused more, and Pro would still not be enough here.
  const over = ent.limitCheck(FREE, 'activeProductsPerShop', 300);
  assert.equal(over.upgrade, 'NETWORK');
  assert.equal(ent.limitCheck(PRO, 'teamMembers', 2), null);
  assert.equal(ent.limitCheck(PRO, 'teamMembers', 3).upgrade, 'NETWORK');
  const capped = ent.limitCheck(NETWORK, 'teamMembers', 15);
  assert.equal(capped.upgrade, null);
  assert.equal(ent.limitCheck(NETWORK, 'serversPerShop', 99), null);
  assert.equal(ent.limitCheck(NETWORK, 'serversPerShop', 100).upgrade, null);
});

test('feature checks and the 403 a route sends', async () => {
  const ent = await load('lib/entitlements.js', { mocks: { '@/lib/prisma': { prisma: {} } } });
  assert.equal(ent.featureCheck(PRO, 'advancedProducts'), null);
  const denial = ent.featureCheck(FREE, 'advancedProducts');
  assert.deepEqual(JSON.parse(JSON.stringify(denial)), { code: 'plan_feature', feature: 'advancedProducts', plan: 'BASIC', upgrade: 'PRO' });
  const response = ent.planDenied(denial);
  assert.equal(response.status, 403);
  const body = await response.json();
  assert.equal(body.error, true);
  assert.equal(body.code, 'plan_feature');
  assert.match(body.message, /Variants and bundles comes with Pro/);
  assert.equal(ent.featureCheck(PRO, 'customCss').upgrade, 'NETWORK');
});

test('servers are counted by distinct routed address, ignoring case and spaces', async () => {
  const rows = [{ internalIp: 'Lobby:25565' }, { internalIp: 'lobby:25565 ' }, { internalIp: 'survival:25566' }];
  const db = { category: { findMany: async () => rows } };
  const ent = await load('lib/entitlements.js', { mocks: { '@/lib/prisma': { prisma: db } } });
  assert.equal(await ent.serverCount('shop_1', db), 2);
  assert.equal(await ent.routesTo('shop_1', 'LOBBY:25565', db), true);
  assert.equal(await ent.routesTo('shop_1', 'skyblock:25567', db), false);
});
