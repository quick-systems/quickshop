import assert from 'node:assert/strict';
import { test } from 'node:test';

import { jsonRequest, load, nextServer } from './helpers/load.mjs';

const OWNER = 'user_owner';
const MEMBER = 'user_member';

const THEMES = {
  free: { id: 'free', name: 'Free', author: 'a', image: null, proOnly: false, data: { schemaVersion: 2, author: 'a', version: '1.0.0', description: 'Free one', tags: ['x'], definition: { customCss: '.qs-store .qs-card{color:red}' }, commit: 'c' } },
  neon: { id: 'neon', name: 'Neon', author: 'b', image: 'https://raw.githubusercontent.com/x/neon/preview.svg', proOnly: true, data: { schemaVersion: 2, author: 'b', version: '2.0.0', description: 'Pro one', tags: [], definition: { customCss: '.qs-store .qs-btn{color:gold}' } } },
  legacy: { id: 'legacy', name: 'Legacy', author: 'c', image: null, proOnly: true, data: { author: 'c', css: '.qs-store{--qs-bg:#000}', config: { columns: 2 } } },
  gone: { id: 'gone', name: 'Gone', author: 'd', image: null, proOnly: false, data: { author: 'd', retired: true, definition: {} } },
  oldie: { id: 'oldie', name: 'Oldie', author: 'e', image: null, proOnly: false, data: { retired: true } },
};

const api = (user, shops) => ({
  requireUser: async () => ({ user }),
  requireShop: async (id, userId) => {
    const shop = shops.find((item) => item.id === id && (item.ownerId === userId || item.members.includes(userId)));
    return shop ? { id: shop.id, logo: shop.logo, currency: shop.currency, theme: shop.theme, ownerId: shop.ownerId } : null;
  },
  requireOwnedShop: async () => null,
  ok: (data, init) => Response.json({ error: false, ...data }, init),
  fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
});

async function shopRoute(userId, { plan = 'BASIC', theme = null } = {}) {
  const shop = { id: 'shop_1', ownerId: OWNER, members: [MEMBER], logo: null, currency: 'USD', theme, onboardingCompleted: false };
  const updates = [];
  const prisma = {
    theme: { findUnique: async ({ where }) => THEMES[where.id] ?? null },
    shop: {
      findUnique: async () => ({ owner: { accountType: plan } }),
      update: async ({ data }) => { updates.push(data); Object.assign(shop, data); return shop; },
    },
  };
  const route = await load('app/api/shops/[id]/route.js', {
    mocks: {
      'next/server': nextServer(),
      '@/lib/prisma': { prisma },
      '@/lib/api': api({ id: userId }, [shop]),
      '@/lib/fx': { convertRate: async () => 1 },
      '@/lib/r2': { deleteShopUpload: async () => {}, deleteShopUploads: async () => {} },
      '@/lib/uploads': { releaseShopUpload: async () => {} },
      '@/lib/stripe': { isStripeConfigured: () => false, getStripe: () => null },
      '@/lib/pending-checkouts': { pendingCheckouts: async () => 0 },
    },
  });
  const patch = (body) => route.PATCH(jsonRequest('http://localhost/api/shops/shop_1', { method: 'PATCH', body }), { params: Promise.resolve({ id: 'shop_1' }) });
  return { shop, updates, patch };
}

test('a shop member cannot change the theme, the owner can', async () => {
  const member = await shopRoute(MEMBER);
  const res = await member.patch({ theme: 'free' });
  assert.equal(res.status, 403);
  assert.match((await res.json()).message, /owner/);
  assert.equal((await member.patch({ theme: null })).status, 403);
  assert.deepEqual(member.updates, []);
  assert.equal((await member.patch({ name: 'Renamed' })).status, 200);
  assert.equal(member.shop.theme, null);

  const owner = await shopRoute(OWNER);
  assert.equal((await owner.patch({ theme: 'free' })).status, 200);
  assert.equal(owner.shop.theme, 'free');
  assert.equal(owner.shop.onboardingCompleted, true);
});

test('Pro themes still need a Pro owner and retired themes stay only for shops already using them', async () => {
  const basic = await shopRoute(OWNER);
  assert.equal((await basic.patch({ theme: 'neon' })).status, 403);
  assert.equal((await basic.patch({ theme: 'gone' })).status, 404);
  assert.equal((await basic.patch({ theme: 'missing' })).status, 404);
  assert.deepEqual(basic.updates, []);

  const pro = await shopRoute(OWNER, { plan: 'PRO' });
  assert.equal((await pro.patch({ theme: 'neon' })).status, 200);

  const using = await shopRoute(OWNER, { theme: 'gone' });
  assert.equal((await using.patch({ theme: 'gone' })).status, 200);
  assert.equal(using.shop.theme, 'gone');
});

async function themesRoutes(user, shops = []) {
  const prisma = {
    theme: {
      findMany: async () => Object.values(THEMES).sort((a, b) => a.name.localeCompare(b.name)),
      findUnique: async ({ where }) => THEMES[where.id] ?? null,
    },
    shop: {
      findMany: async () => shops.map((theme) => ({ theme })),
      count: async ({ where }) => shops.filter((theme) => theme === where.theme).length,
    },
  };
  const mocks = { 'next/server': nextServer(), '@/lib/prisma': { prisma }, '@/lib/api': api(user, []) };
  const list = await load('app/api/themes/route.js', { mocks });
  const one = await load('app/api/themes/[id]/route.js', { mocks });
  return {
    list: async () => (await list.GET()).json(),
    get: async (id) => one.GET(jsonRequest(`http://localhost/api/themes/${id}`, { method: 'GET' }), { params: Promise.resolve({ id }) }),
  };
}

test('GET /api/themes returns only metadata of Pro themes to a non Pro user', async () => {
  const basic = await themesRoutes({ id: OWNER, accountType: 'BASIC' });
  const { themes } = await basic.list();
  const byId = Object.fromEntries(themes.map((theme) => [theme.id, theme]));
  assert.deepEqual(Object.keys(byId).sort(), ['free', 'legacy', 'neon']);
  assert.equal(byId.neon.locked, true);
  assert.deepEqual(byId.neon.data, { author: 'b', version: '2.0.0', description: 'Pro one', tags: [] });
  assert.equal(byId.neon.image, THEMES.neon.image);
  assert.equal(byId.legacy.data.css, undefined);
  assert.equal(byId.legacy.data.config, undefined);
  assert.ok(!JSON.stringify(byId.neon).includes('gold'));
  assert.ok(!JSON.stringify(byId.legacy).includes('--qs-bg'));
  assert.equal(byId.free.locked, false);
  assert.equal(byId.free.data.definition.customCss, '.qs-store .qs-card{color:red}');

  const single = await basic.get('neon');
  assert.equal(single.status, 200);
  const body = await single.json();
  assert.equal(body.theme.locked, true);
  assert.ok(!JSON.stringify(body).includes('gold'));

  const pro = await themesRoutes({ id: OWNER, accountType: 'PRO' });
  const proThemes = Object.fromEntries((await pro.list()).themes.map((theme) => [theme.id, theme]));
  assert.equal(proThemes.neon.locked, false);
  // Premium sources stay on the server on every plan, so they can't be copied into a free theme.
  assert.equal(proThemes.neon.data.definition, undefined);
  assert.ok(!JSON.stringify(proThemes.neon).includes('gold'));
  assert.equal(proThemes.legacy.data.css, undefined);
});

test('retired themes are listed only for users whose shops still use them', async () => {
  const stranger = await themesRoutes({ id: OWNER, accountType: 'BASIC' });
  assert.equal((await stranger.get('gone')).status, 404);
  assert.ok(!(await stranger.list()).themes.some((theme) => theme.retired));

  const user = await themesRoutes({ id: OWNER, accountType: 'BASIC' }, ['gone']);
  const listed = (await user.list()).themes.filter((theme) => theme.retired).map((theme) => theme.id);
  assert.deepEqual(listed, ['gone']);
  assert.equal((await user.get('gone')).status, 200);
  assert.equal((await user.get('oldie')).status, 404);
  assert.equal((await user.get('missing')).status, 404);
});

test('each premium theme follows the plan rules on Free, Pro and Network', async () => {
  const PREMIUM = ['forge', 'nebula', 'obsidian', 'prism', 'realm'];
  for (const id of PREMIUM) THEMES[id] = { id, name: id, author: 'a', image: null, proOnly: true, data: { schemaVersion: 2, author: 'a', version: '1.0.0', description: id, tags: ['premium'], definition: { customCss: `.qs-store .qs-card{color:#${id.length}a${id.length}}` } } };
  const look = await load('lib/storefront-theme.js');
  try {
    for (const [plan, allowed] of [['BASIC', false], ['PRO', true], ['NETWORK', true]]) {
      const routes = await themesRoutes({ id: OWNER, accountType: plan });
      const listed = Object.fromEntries((await routes.list()).themes.map((theme) => [theme.id, theme]));
      for (const id of PREMIUM) {
        const route = await shopRoute(OWNER, { plan });
        assert.equal((await route.patch({ theme: id })).status, allowed ? 200 : 403, `${plan} ${id} apply`);
        assert.equal(route.shop.theme, allowed ? id : null, `${plan} ${id} stored`);
        assert.equal(listed[id].locked, !allowed, `${plan} ${id} locked`);
        // The source never leaves the server, on any plan.
        assert.equal(listed[id].data.definition, undefined, `${plan} ${id} definition`);
        assert.ok(!JSON.stringify(await (await routes.get(id)).json()).includes('customCss'), `${plan} ${id} single`);
        const store = look.resolveStoreTheme(THEMES[id], plan);
        assert.equal(store.applied, allowed, `${plan} ${id} storefront`);
        assert.equal(store.reason, allowed ? null : 'pro');
      }
    }
  } finally {
    for (const id of PREMIUM) delete THEMES[id];
  }
});
