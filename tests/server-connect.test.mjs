import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { load } from './helpers/load.mjs';

const SRC = new URL('../src/', import.meta.url);
const read = (path) => readFile(new URL(path, SRC), 'utf8');
const plain = (value) => JSON.parse(JSON.stringify(value));

const connect = await load('lib/server-connect.js');

test('the config lines carry the shop ID and the key as YAML, with a placeholder until a key exists', () => {
  assert.equal(connect.pluginConfig({ shopId: 'shop_1', apiKey: 'qs_abc' }), "shopId: 'shop_1'\napiKey: 'qs_abc'");
  assert.equal(connect.pluginConfig({ shopId: 'shop_1' }), `shopId: 'shop_1'\napiKey: '${connect.PLUGIN_KEY_PLACEHOLDER}'`);
  assert.equal(connect.pluginConfig({ shopId: 'shop_1', apiKey: '   ' }), `shopId: 'shop_1'\napiKey: '${connect.PLUGIN_KEY_PLACEHOLDER}'`);
  // A quote inside a single-quoted YAML scalar is written twice, so the line still parses.
  assert.equal(connect.pluginConfig({ shopId: "it's", apiKey: 'k' }), "shopId: 'it''s'\napiKey: 'k'");
  assert.equal(connect.PLUGIN_CONFIG_PATH, 'plugins/quickshop/config.yml');
  assert.match(connect.PLUGIN_RELEASES_URL, /^https:\/\/github\.com\/quick-systems\/minecraft-plugin\/releases\/latest$/);
});

test('the guide walks download, key, config, test in order, and a polling server finishes every step', () => {
  assert.equal(connect.connectProgress({}).current, 'download');
  assert.equal(connect.connectProgress({ downloaded: true }).current, 'key');
  // A key made before (on the account page or earlier here) counts, so the seller is not sent back to make one.
  assert.equal(connect.connectProgress({ downloaded: true, hasKey: true }).current, 'config');
  assert.equal(connect.connectProgress({ downloaded: true, freshKey: true }).current, 'config');
  assert.equal(connect.connectProgress({ downloaded: true, hasKey: true, copied: true }).current, 'test');
  const done = connect.connectProgress({ connected: true });
  assert.equal(done.current, null);
  assert.equal(done.count, done.total);
  assert.deepEqual(plain(done.done), { download: true, key: true, config: true, test: true });
  assert.equal(connect.connectProgress({ downloaded: true, hasKey: true }).count, 2);
});

test('the guide listens for the first poll only while the tab is visible and for a limited time', () => {
  const start = 1_000_000;
  assert.equal(connect.shouldListen({ connected: false, startedAt: start, now: start + 1000 }), true);
  assert.equal(connect.shouldListen({ connected: true, startedAt: start, now: start + 1000 }), false);
  assert.equal(connect.shouldListen({ connected: false, startedAt: start, now: start + 1000, visible: false }), false);
  assert.equal(connect.shouldListen({ connected: false, startedAt: start, now: start + connect.LISTEN_FOR_MS + 1 }), false);
  assert.ok(connect.LISTEN_EVERY_MS >= 3000, 'polls no faster than every 3 seconds');
});

test('the shop checklist stays until the server is connected, not only until a theme and a product exist', () => {
  // The case a seller reported: shop, theme and product done, plugin never set up. The checklist must stay.
  const almost = connect.shopSetupSteps({ onboardingCompleted: true, productCount: 1, stripe: null, lastPluginAt: null });
  assert.deepEqual(plain(almost.map((step) => step.key)), ['created', 'theme', 'product', 'server']);
  assert.equal(connect.setupComplete(almost), false);
  assert.deepEqual(plain(almost.filter((step) => !step.done).map((step) => step.key)), ['server']);

  const ready = connect.shopSetupSteps({ onboardingCompleted: true, productCount: 3, stripe: null, lastPluginAt: new Date().toISOString() });
  assert.equal(connect.setupComplete(ready), true);
});

test('Stripe is a checklist step only when it applies, and an unpaid account keeps the checklist open', () => {
  const noStripe = connect.shopSetupSteps({ onboardingCompleted: true, productCount: 1, stripe: false, lastPluginAt: '2026-12-01T00:00:00Z' });
  assert.deepEqual(plain(noStripe.map((step) => step.key)), ['created', 'theme', 'product', 'stripe', 'server']);
  assert.equal(connect.setupComplete(noStripe), false);
  const paid = connect.shopSetupSteps({ onboardingCompleted: true, productCount: 1, stripe: true, lastPluginAt: '2026-12-01T00:00:00Z' });
  assert.equal(connect.setupComplete(paid), true);
  // A shop shared with the viewer (or a deployment without Stripe) leaves the step out instead of nagging.
  assert.equal(connect.shopSetupSteps({ stripe: null }).some((step) => step.key === 'stripe'), false);
});

test('the shop home shows the checklist from the step list and sends the server step to the guide', async () => {
  const source = await read('app/app/shop/[id]/page.js');
  assert.doesNotMatch(source, /\(!onboardingCompleted \|\| productCount === 0\) &&/, 'the old condition hid the checklist before the server was connected');
  assert.match(source, /showSetup = shop && stripe !== undefined && !setupComplete\(setupSteps\)/);
  assert.match(source, /servers\/connect/);
  assert.match(source, /\/api\/stripe\/status/);
});

test('every way into server setup leads to the guide', async () => {
  const [servers, settings, products, nudge] = await Promise.all([
    read('app/app/shop/[id]/servers/page.js'),
    read('app/app/shop/[id]/setup/page.js'),
    read('app/app/shop/[id]/products/page.js'),
    read('components/dash/ConnectNudge.js'),
  ]);
  assert.match(servers, /\/servers\/connect`/);
  assert.match(settings, /\/servers\/connect`/);
  assert.match(settings, /PLUGIN_RELEASES_URL/, 'the settings steps start with downloading the plugin');
  assert.match(products, /<ConnectNudge shopId=\{id\}/);
  assert.match(nudge, /!data\.shop\.last_plugin_at/);
});

test('the guide page polls the servers endpoint, creates a shop key and fills it into the config', async () => {
  const source = await read('app/app/shop/[id]/servers/connect/page.js');
  assert.match(source, /\/api\/shops\/\$\{encodeURIComponent\(id\)\}\/servers/);
  assert.match(source, /shouldListen\(/);
  assert.match(source, /JSON\.stringify\(\{ shop_id: id \}\)/);
  assert.match(source, /pluginConfig\(\{ shopId: id, apiKey: freshKey\?\.value \}\)/);
  assert.match(source, /clearInterval\(timer\)/);
});

test('the shop list says which stores have no connected server, without exposing when it was last seen', async () => {
  const rows = [
    { id: 'a', name: 'A', ownerId: 'user_1', lastPluginAt: new Date('2026-12-20T10:00:00Z') },
    { id: 'b', name: 'B', ownerId: 'user_2', lastPluginAt: null },
  ];
  const route = await load('app/api/shops/route.js', {
    mocks: {
      '@/lib/prisma': { prisma: { shop: { findMany: async ({ select }) => { assert.equal(select.lastPluginAt, true); return rows; } } } },
      '@/lib/api': {
        requireUser: async () => ({ user: { id: 'user_1' } }),
        ok: (data, init) => Response.json({ error: false, ...data }, init),
        fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
      },
      '@/lib/shop-access': { shopAccessWhere: () => ({}) },
      '@/lib/legal': { legalGate: async () => null, SELLER_DOCUMENTS: [] },
    },
  });
  const body = await (await route.GET()).json();
  assert.deepEqual(body.shops.map((shop) => [shop.id, shop.owned, shop.server_connected]), [['a', true, true], ['b', false, false]]);
  for (const shop of body.shops) {
    assert.equal('lastPluginAt' in shop, false);
    assert.equal('ownerId' in shop, false);
  }
});
