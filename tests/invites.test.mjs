import assert from 'node:assert/strict';
import { test } from 'node:test';

import { jsonRequest, load } from './helpers/load.mjs';

const known = { id: 'user_known', name: 'Known', email: 'known@example.test', image: null };

async function membersRoute() {
  const mails = [];
  const deferred = [];
  const created = [];
  let n = 0;
  const prisma = {
    account: { findFirst: async ({ where }) => (where.userId === known.id && where.provider === 'discord' ? { providerAccountId: '555' } : null) },
    user: {
      findFirst: async ({ where }) => (where.email.equals.toLowerCase() === known.email ? known : null),
      findMany: async ({ where }) => (where.discordUsername === 'knownhandle' ? [known] : []),
    },
    $transaction: async (fn) => fn(prisma),
    $executeRaw: async () => 0,
    shop: { findUnique: async () => ({ ownerId: 'user_owner', owner: { accountType: 'PRO', grantedPlan: null, grantedPlanUntil: null } }) },
    shopMember: { findUnique: async () => null, count: async () => 0 },
    shopInvite: {
      count: async () => 0,
      deleteMany: async () => ({ count: 0 }),
      create: async ({ data }) => {
        created.push(data);
        return { id: `inv_${++n}`, email: data.email, discordUsername: data.discordUsername, createdAt: new Date(), expiresAt: data.expiresAt };
      },
    },
  };
  const route = await load('app/api/shops/[id]/members/route.js', {
    mocks: {
      'next/server': { after: (fn) => deferred.push(fn) },
      '@/lib/prisma': { prisma },
      '@/lib/api': {
        requireUser: async () => ({ user: { id: 'user_owner', name: 'Owner', email: 'owner@example.test' } }),
        requireShop: async () => ({ id: 'shop_1' }),
        requireOwnedShop: async () => ({ id: 'shop_1', name: 'Shop' }),
        ok: (data, init) => Response.json({ error: false, ...data }, init),
        fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
      },
      '@/lib/ratelimit': { rateLimit: async () => ({ ok: true }), tooMany: () => new Response(null, { status: 429 }) },
      '@/lib/mail': { isMailConfigured: () => true, sendMail: async (mail) => { mails.push(mail.to); } },
      '@/lib/email-templates': { renderShopInvite: () => 'Invite' },
      '@/lib/stripe': { getBaseUrl: () => 'http://localhost' },
    },
  });
  const invite = async (identifier) => {
    const res = await route.POST(jsonRequest('http://localhost/api/shops/shop_1/members', { body: { identifier } }), { params: Promise.resolve({ id: 'shop_1' }) });
    const body = await res.json();
    return { status: res.status, body };
  };
  return { invite, mails, deferred, created };
}

function shape({ status, body }) {
  const { invite, ...rest } = body;
  const { id, createdAt, expiresAt, link, ...fields } = invite;
  assert.ok(id && createdAt && expiresAt && link);
  return { status, rest, keys: Object.keys(invite).sort(), fields: { ...fields, email: fields.email ? 'x' : fields.email, discordUsername: fields.discordUsername ? 'x' : fields.discordUsername, label: fields.label ? 'x' : fields.label } };
}

test('inviting a registered or unregistered email gives the same response', async () => {
  const app = await membersRoute();
  const a = await app.invite('known@example.test');
  const b = await app.invite('nobody@example.test');
  assert.deepEqual(shape(a), shape(b));
  assert.equal(a.body.knownUser, undefined);
  assert.deepEqual(app.mails, ['known@example.test', 'nobody@example.test']);
});

test('inviting a registered or unregistered Discord handle gives the same response', async () => {
  const app = await membersRoute();
  const a = await app.invite('@knownhandle');
  const b = await app.invite('@nobodyhandle');
  assert.deepEqual(shape(a), shape(b));
  assert.equal(a.body.emailed, null);
  assert.equal(a.body.knownUser, undefined);
  assert.deepEqual(app.mails, []);
  assert.equal(app.deferred.length, 1);
  await app.deferred[0]();
  assert.deepEqual(app.mails, ['known@example.test']);
});

test('a handle shared by two stale rows resolves to nobody', async () => {
  const shopInvites = await load('lib/shop-invites.js', {
    mocks: {
      '@/lib/prisma': { prisma: { user: { findMany: async () => [known, { ...known, id: 'user_other' }] } } },
      '@/lib/stripe': { getBaseUrl: () => 'http://localhost' },
    },
  });
  assert.equal(await shopInvites.findInvitedUser({ email: null, discordUsername: 'knownhandle' }), null);
});

async function inviteHelpers({ account, me, status = 200 }) {
  const calls = [];
  return {
    calls,
    mod: await load('lib/shop-invites.js', {
      mocks: {
        '@/lib/prisma': { prisma: { account: { findFirst: async () => account } } },
        '@/lib/stripe': { getBaseUrl: () => 'http://localhost' },
      },
      globals: {
        fetch: async (url, init) => {
          calls.push([url, init.headers.Authorization]);
          return new Response(JSON.stringify(me), { status });
        },
      },
    }),
  };
}

test("a Discord invite is accepted only by the account that holds the handle on Discord right now", async () => {
  const invite = { email: null, discordUsername: 'bob' };
  const stale = { id: 'user_stale', email: 'stale@example.test', discordUsername: 'bob' };

  const renamed = await inviteHelpers({ account: { providerAccountId: '111', access_token: 'tok' }, me: { id: '111', username: 'robert' } });
  const identity = await renamed.mod.currentDiscordIdentity('user_stale');
  assert.deepEqual(renamed.calls, [['https://discord.com/api/v10/users/@me', 'Bearer tok']]);
  assert.equal(renamed.mod.inviteIsFor(invite, stale, identity), false);
  assert.equal(renamed.mod.inviteIsFor(invite, stale, null), false);

  const holder = await inviteHelpers({ account: { providerAccountId: '222', access_token: 'tok2' }, me: { id: '222', username: 'Bob' } });
  const current = await holder.mod.currentDiscordIdentity('user_new');
  assert.deepEqual({ ...current }, { id: '222', username: 'bob' });
  assert.equal(holder.mod.inviteIsFor(invite, { id: 'user_new', discordUsername: null }, current), true);

  const mismatch = await inviteHelpers({ account: { providerAccountId: '333', access_token: 'tok3' }, me: { id: '999', username: 'bob' } });
  assert.equal(await mismatch.mod.currentDiscordIdentity('user_x'), null);
  const expired = await inviteHelpers({ account: { providerAccountId: '333', access_token: 'tok3' }, me: {}, status: 401 });
  assert.equal(await expired.mod.currentDiscordIdentity('user_x'), null);
  const none = await inviteHelpers({ account: null, me: {} });
  assert.equal(await none.mod.currentDiscordIdentity('user_x'), null);
  assert.deepEqual(none.calls, []);
});

test('email invites still bind to the email address', async () => {
  const { mod } = await inviteHelpers({ account: null, me: {} });
  assert.equal(mod.inviteIsFor({ email: 'a@example.test' }, { email: 'A@example.test' }), true);
  assert.equal(mod.inviteIsFor({ email: 'a@example.test' }, { email: 'b@example.test' }), false);
});

test('a Discord invite records the Discord id of the one account that holds the handle', async () => {
  const app = await membersRoute();
  await app.invite('@knownhandle');
  await app.invite('@nobodyhandle');
  await app.invite('known@example.test');
  assert.deepEqual(app.created.map((data) => data.discordUserId), ['555', null, null]);
});

test('a legacy Discord account with a discriminator never counts as holding a unique handle', async () => {
  const legacy = await inviteHelpers({ account: { providerAccountId: '555', access_token: 'tok' }, me: { id: '555', username: 'Bob', discriminator: '5678' } });
  assert.equal(await legacy.mod.currentDiscordIdentity('user_legacy'), null);
  const migrated = await inviteHelpers({ account: { providerAccountId: '222', access_token: 'tok' }, me: { id: '222', username: 'bob', discriminator: '0' } });
  assert.deepEqual({ ...(await migrated.mod.currentDiscordIdentity('user_bob')) }, { id: '222', username: 'bob' });
  assert.equal(migrated.mod.uniqueDiscordUsername({ username: 'Bob', discriminator: '5678' }), null);
  assert.equal(migrated.mod.uniqueDiscordUsername({ username: 'Bob', discriminator: '0' }), 'bob');
  assert.equal(migrated.mod.uniqueDiscordUsername({ username: 'bob' }), 'bob');
  assert.equal(migrated.mod.uniqueDiscordUsername({ username: 42 }), null);
});

test('a Discord invite bound to a Discord id refuses a different account with the same live handle', async () => {
  const { mod } = await inviteHelpers({ account: null, me: {} });
  const invite = { email: null, discordUsername: 'bob', discordUserId: '222' };
  assert.equal(mod.inviteIsFor(invite, { id: 'user_bob' }, { id: '222', username: 'bob' }), true);
  assert.equal(mod.inviteIsFor(invite, { id: 'user_other' }, { id: '555', username: 'bob' }), false);
  assert.equal(mod.inviteIsFor({ ...invite, discordUserId: null }, { id: 'user_new' }, { id: '777', username: 'bob' }), true);
});

async function acceptRoute({ invite, user, me, holders, claimed = 1 }) {
  const members = [];
  const claims = [];
  const prisma = {
    $transaction: async (fn) => fn(prisma),
    shopInvite: {
      findUnique: async () => ({
        id: 'inv_1', shopId: 'shop_1', email: null, acceptedAt: null, expiresAt: new Date(Date.now() + 86400000), invitedById: 'user_owner',
        shop: { id: 'shop_1', name: 'Shop', logo: null, ownerId: 'user_owner' }, invitedBy: { name: 'Owner', email: null },
        ...invite,
      }),
      updateMany: async ({ where, data }) => { claims.push({ where, data }); return { count: claimed }; },
      deleteMany: async () => ({ count: 0 }),
    },
    account: { findFirst: async () => ({ providerAccountId: me.id, access_token: 'tok' }) },
    user: { findMany: async ({ where, take }) => (holders[where.discordUsername] ?? []).filter((id) => id !== where.id?.not).slice(0, take).map((id) => ({ id })) },
    $executeRaw: async () => 0,
    shop: { findUnique: async () => ({ ownerId: 'user_owner', owner: { accountType: 'PRO', grantedPlan: null, grantedPlanUntil: null } }) },
    shopMember: {
      findUnique: async () => null,
      count: async () => 0,
      upsert: async ({ create }) => { members.push(create.userId); return create; },
    },
  };
  const route = await load('app/api/invites/[token]/route.js', {
    mocks: {
      '@/lib/prisma': { prisma },
      '@/lib/api': {
        requireUser: async () => ({ user }),
        ok: (data, init) => Response.json({ error: false, ...data }, init),
        fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
      },
      '@/lib/mail': { isMailConfigured: () => false, sendMail: async () => {} },
      '@/lib/email-templates': { renderInviteAccepted: () => '' },
      '@/lib/stripe': { getBaseUrl: () => 'http://localhost' },
    },
    globals: { fetch: async () => new Response(JSON.stringify(me), { status: 200 }) },
  });
  const res = await route.POST(jsonRequest('http://localhost/api/invites/tok', { body: {} }), { params: Promise.resolve({ token: 'tok' }) });
  return { status: res.status, members, claims };
}

test('accepting a Discord invite needs the bound id and a handle no other row holds', async () => {
  const user = { id: 'user_bob', email: 'bob@example.test', name: 'Bob' };
  const ok = await acceptRoute({ invite: { discordUsername: 'bob', discordUserId: '222' }, user, me: { id: '222', username: 'bob', discriminator: '0' }, holders: { bob: ['user_bob'] } });
  assert.equal(ok.status, 200);
  assert.deepEqual(ok.members, ['user_bob']);

  const wrongId = await acceptRoute({ invite: { discordUsername: 'bob', discordUserId: '222' }, user: { ...user, id: 'user_legacy' }, me: { id: '555', username: 'bob', discriminator: '0' }, holders: { bob: ['user_legacy'] } });
  assert.equal(wrongId.status, 403);
  assert.deepEqual(wrongId.members, []);

  const shared = await acceptRoute({ invite: { discordUsername: 'bob', discordUserId: null }, user, me: { id: '222', username: 'bob', discriminator: '0' }, holders: { bob: ['user_bob', 'user_twin'] } });
  assert.equal(shared.status, 409);
  assert.deepEqual(shared.members, []);

  const elsewhere = await acceptRoute({ invite: { discordUsername: 'bob', discordUserId: null }, user, me: { id: '222', username: 'bob', discriminator: '0' }, holders: { bob: ['user_other'] } });
  assert.equal(elsewhere.status, 409);

  const legacy = await acceptRoute({ invite: { discordUsername: 'bob', discordUserId: null }, user, me: { id: '222', username: 'Bob', discriminator: '5678' }, holders: { bob: ['user_bob'] } });
  assert.equal(legacy.status, 409);
  assert.deepEqual(legacy.members, []);
});

test('a Discord invite is accepted after a rename that the stored username has not caught up with', async () => {
  const user = { id: 'user_bob', email: 'bob@example.test', name: 'Bob' };
  const renamed = await acceptRoute({ invite: { discordUsername: 'bob', discordUserId: null }, user, me: { id: '222', username: 'bob', discriminator: '0' }, holders: { alice: ['user_bob'] } });
  assert.equal(renamed.status, 200);
  assert.deepEqual(renamed.members, ['user_bob']);

  const stale = await acceptRoute({ invite: { discordUsername: 'bob', discordUserId: null }, user, me: { id: '222', username: 'bob', discriminator: '0' }, holders: { alice: ['user_bob'], bob: ['user_stale'] } });
  assert.equal(stale.status, 409);
  assert.deepEqual(stale.members, []);
});
