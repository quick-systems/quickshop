import assert from 'node:assert/strict';
import { test } from 'node:test';

import { load } from './helpers/load.mjs';

async function auth({ linked = [], users = {}, adapter = {} } = {}) {
  const rows = Object.entries(users).map(([email, row]) => ({ email, credentials: [], sessions: [], ...row }));
  const prisma = {
    account: {
      findUnique: async ({ where }) => {
        const key = where.provider_providerAccountId;
        return linked.includes(`${key.provider}:${key.providerAccountId}`) ? { id: 'acc_1' } : null;
      },
    },
    $queryRaw: async (strings, email) => {
      assert.match(strings.join('?'), /lower\(btrim\("email"\)\) = \?/);
      assert.equal(typeof email, 'string');
      return rows.filter((row) => row.email.trim().toLowerCase() === email).slice(0, 2).map((row) => ({ id: row.id }));
    },
    user: {
      findUnique: async ({ where }) => {
        assert.equal(typeof where.id, 'string');
        const row = rows.find((r) => r.id === where.id);
        if (!row) return null;
        const live = row.sessions.filter((session) => session.expires > new Date());
        return {
          image: row.image ?? null,
          deletedAt: row.deletedAt ?? null,
          deletionRequestedAt: row.deletionRequestedAt ?? null,
          accounts: row.accounts.slice(0, 1),
          credentials: row.credentials.slice(0, 1),
          sessions: live.slice(0, 1),
        };
      },
    },
  };
  return load('lib/auth.js', {
    mocks: {
      'next-auth/providers/discord': { default: (options) => ({ id: 'discord', options }) },
      '@next-auth/prisma-adapter': { PrismaAdapter: () => adapter },
      '@/lib/prisma': { prisma },
      '@/lib/mail': { sendMail: async () => {}, isMailConfigured: () => false },
      '@/lib/email-templates': { renderWelcome: () => '' },
      '@/lib/stripe': { getBaseUrl: () => 'http://localhost' },
    },
  });
}

const discord = (id = '11111') => ({ provider: 'discord', providerAccountId: id });
const profile = (email, verified = true) => ({ email, verified });
const avatar = (id) => `https://cdn.discordapp.com/avatars/${id}/a1b2c3.png`;

test('an already linked Discord identity signs in', async () => {
  const mod = await auth({ linked: ['discord:11111'] });
  assert.equal(await mod.authOptions.callbacks.signIn({ account: discord(), profile: profile('a@example.test', false) }), true);
});

test('a new verified email creates an account, and a legacy row is adopted only by the Discord account it was made by', async () => {
  const mod = await auth({ users: { 'legacy@example.test': { id: 'user_legacy', accounts: [], image: avatar('11111') } } });
  assert.equal(await mod.authOptions.callbacks.signIn({ account: discord(), profile: profile('new@example.test') }), true);
  assert.equal(await mod.authOptions.callbacks.signIn({ account: discord(), profile: profile('legacy@example.test') }), true);
});

test('a verified email alone never claims an existing row: an unbound legacy row or another Discord id is refused', async () => {
  const mod = await auth({
    users: {
      'unbound@example.test': { id: 'user_unbound', accounts: [] },
      'default@example.test': { id: 'user_default', accounts: [], image: 'https://cdn.discordapp.com/embed/avatars/2.png' },
      'other@example.test': { id: 'user_other', accounts: [], image: avatar('99999') },
      'owner@example.test': { id: 'user_owner', accounts: [], image: avatar('11111') },
    },
  });
  for (const email of ['unbound@example.test', 'default@example.test', 'other@example.test']) {
    assert.equal(await mod.discordLinkAllowed(discord('11111'), profile(email)), false, email);
    assert.equal(await mod.authOptions.callbacks.signIn({ account: discord('11111'), profile: profile(email) }), '/auth?error=OAuthAccountNotLinked', email);
  }
  // The attacker's own Discord account, verified on the victim's address, does not get the victim's row.
  assert.equal(await mod.discordLinkAllowed(discord('22222'), profile('owner@example.test')), false);
  // Unverified, the same attempt is refused outright.
  assert.equal(await mod.authOptions.callbacks.signIn({ account: discord('11111'), profile: profile('owner@example.test', false) }), false);
  // A different, unused email is a new account, not a link.
  assert.equal(await mod.discordLinkAllowed(discord('22222'), profile('someone-else@example.test')), true);
});

test('a row already owned by another Discord account is never taken over by email', async () => {
  const mod = await auth({ users: { 'victim@example.test': { id: 'user_victim', accounts: [{ id: 'acc_victim' }] } } });
  const result = await mod.authOptions.callbacks.signIn({ account: discord('22222'), profile: profile('victim@example.test') });
  assert.notEqual(result, true);
  assert.equal(result, '/auth?error=OAuthAccountNotLinked');
  assert.equal(await mod.discordLinkAllowed(discord('22222'), profile('victim@example.test')), false);
});

test('unverified or missing emails and other providers are refused', async () => {
  const mod = await auth({ users: { 'legacy@example.test': { id: 'user_legacy', accounts: [] } } });
  for (const p of [profile('legacy@example.test', false), { email: 'legacy@example.test' }, profile('legacy@example.test', 'true'), { verified: true }, null]) {
    assert.equal(await mod.authOptions.callbacks.signIn({ account: discord(), profile: p }), false, JSON.stringify(p));
  }
  assert.equal(await mod.discordLinkAllowed({ provider: 'github', providerAccountId: '1' }, profile('legacy@example.test')), false);
  assert.equal(await mod.discordLinkAllowed({ provider: 'discord' }, profile('legacy@example.test')), false);
  assert.equal(await mod.discordLinkAllowed(discord(), { email: { not: 'x' }, verified: true }), false);
});

test('a legacy row is matched case-insensitively and only while nothing else proves an owner', async () => {
  const future = new Date(Date.now() + 86400000);
  const past = new Date(Date.now() - 86400000);
  const mod = await auth({
    users: {
      ' Legacy@Example.TEST ': { id: 'user_legacy', accounts: [], image: avatar('11111') },
      'keyed@example.test': { id: 'user_keyed', accounts: [], credentials: [{ id: 'cred_1' }] },
      'live@example.test': { id: 'user_live', accounts: [], sessions: [{ id: 'ses_1', expires: future }] },
      'stale@example.test': { id: 'user_stale', accounts: [], image: avatar('11111'), sessions: [{ id: 'ses_2', expires: past }] },
      'closed@example.test': { id: 'user_closed', accounts: [], deletionRequestedAt: new Date() },
      'gone@example.test': { id: 'user_gone', accounts: [], deletedAt: new Date() },
      'twin@example.test': { id: 'user_twin_a', accounts: [] },
      'TWIN@example.test': { id: 'user_twin_b', accounts: [] },
    },
  });
  assert.equal(await mod.discordLinkAllowed(discord(), profile('legacy@example.test')), true);
  assert.equal(await mod.discordLinkAllowed(discord(), profile('LEGACY@EXAMPLE.TEST')), true);
  assert.equal(await mod.discordLinkAllowed(discord(), profile('stale@example.test')), true);
  for (const email of ['keyed@example.test', 'live@example.test', 'closed@example.test', 'gone@example.test', 'twin@example.test']) {
    assert.equal(await mod.discordLinkAllowed(discord(), profile(email)), false, email);
    assert.equal(await mod.authOptions.callbacks.signIn({ account: discord(), profile: profile(email) }), '/auth?error=OAuthAccountNotLinked', email);
  }
  assert.equal(await mod.discordLinkAllowed(discord(), profile('Keyed@Example.test')), false);
  assert.equal(await mod.discordLinkAllowed(discord(), profile('legacy@example.test', false)), false);
});

test('the adapter only resolves a unique email and refuses to link onto a row that is not pristine', async () => {
  const linkedAccounts = [];
  const adapter = {
    getUser: async (id) => ({ id }),
    linkAccount: async (account) => {
      linkedAccounts.push(account.userId);
      return account;
    },
    getSessionAndUser: async () => null,
  };
  const mod = await auth({
    adapter,
    users: {
      'legacy@example.test': { id: 'user_legacy', accounts: [] },
      'owned@example.test': { id: 'user_owned', accounts: [{ id: 'acc_owned' }] },
      'twin@example.test': { id: 'user_twin_a', accounts: [] },
      'Twin@example.test': { id: 'user_twin_b', accounts: [] },
    },
  });
  const wrapped = mod.authOptions.adapter;
  assert.deepEqual({ ...(await wrapped.getUserByEmail('LEGACY@example.test')) }, { id: 'user_legacy' });
  assert.equal(await wrapped.getUserByEmail('twin@example.test'), null);
  assert.equal(await wrapped.getUserByEmail('nobody@example.test'), null);
  await wrapped.linkAccount({ userId: 'user_legacy', provider: 'discord', providerAccountId: '111' });
  await assert.rejects(wrapped.linkAccount({ userId: 'user_owned', provider: 'discord', providerAccountId: '222' }));
  await assert.rejects(wrapped.linkAccount({ userId: 'user_missing', provider: 'discord', providerAccountId: '333' }));
  assert.deepEqual([...linkedAccounts], ['user_legacy']);
});

async function signInEvents({ stored = [{ id: 'acc_1', scope: 'identify email', expires_at: 0 }] } = {}) {
  const writes = [];
  const tokens = [];
  const prisma = {
    account: {
      findMany: async () => stored,
      updateMany: async (args) => {
        tokens.push([...args.where.id.in]);
        return { count: 1 };
      },
    },
    user: {
      updateMany: async (args) => {
        writes.push(['clear', args.where.discordUsername, args.where.id.not]);
        return { count: 0 };
      },
      update: async (args) => {
        writes.push(['set', args.where.id, args.data.discordUsername]);
        return {};
      },
    },
  };
  const mod = await load('lib/auth.js', {
    mocks: {
      'next-auth/providers/discord': { default: (options) => ({ id: 'discord', options }) },
      '@next-auth/prisma-adapter': { PrismaAdapter: () => ({}) },
      '@/lib/prisma': { prisma },
      '@/lib/mail': { sendMail: async () => {}, isMailConfigured: () => false },
      '@/lib/email-templates': { renderWelcome: () => '' },
      '@/lib/stripe': { getBaseUrl: () => 'http://localhost' },
    },
  });
  return { mod, writes, tokens };
}

test('signing in keeps a valid quickpay token, which lists servers, and replaces any other', async () => {
  const later = Math.floor(Date.now() / 1000) + 3600;
  const signIn = async (stored) => {
    const world = await signInEvents({ stored: [{ id: 'acc_1', ...stored }] });
    await world.mod.authOptions.events.signIn({ user: { id: 'user_1' }, account: { provider: 'discord', access_token: 'new' }, profile: { id: '222', username: 'bob', discriminator: '0' } });
    return world.tokens;
  };
  assert.deepEqual(await signIn({ scope: 'identify email guilds guilds.members.read', expires_at: later }), []);
  assert.deepEqual(await signIn({ scope: 'identify email guilds guilds.members.read', expires_at: 1 }), [['acc_1']]);
  assert.deepEqual(await signIn({ scope: 'identify email', expires_at: later }), [['acc_1']]);
  assert.deepEqual(await signIn({ scope: null, expires_at: null }), [['acc_1']]);
});

test('a legacy Discord account never takes or keeps a unique handle on sign-in', async () => {
  const legacy = await signInEvents();
  await legacy.mod.authOptions.events.signIn({ user: { id: 'user_legacy' }, account: { provider: 'discord' }, profile: { id: '555', username: 'Bob', discriminator: '5678' } });
  assert.deepEqual(legacy.writes.map((w) => [...w]), [['set', 'user_legacy', null]]);

  const migrated = await signInEvents();
  await migrated.mod.authOptions.events.signIn({ user: { id: 'user_bob' }, account: { provider: 'discord' }, profile: { id: '222', username: 'Bob', discriminator: '0' } });
  assert.deepEqual(migrated.writes.map((w) => [...w]), [['clear', 'bob', 'user_bob'], ['set', 'user_bob', 'bob']]);
});

test('a legacy row whose stored Discord avatar names another Discord id is never adopted by email', async () => {
  const users = {
    'mine@example.test': { id: 'user_mine', accounts: [], image: avatar('111111') },
    'taken@example.test': { id: 'user_taken', accounts: [], image: avatar('999999') },
    'plain@example.test': { id: 'user_plain', accounts: [], image: 'https://cdn.discordapp.com/embed/avatars/3.png' },
  };
  const linked = [];
  const mod = await auth({ users, adapter: { linkAccount: async (account) => { linked.push(account.userId); return account; } } });
  assert.equal(await mod.discordLinkAllowed(discord('111111'), profile('mine@example.test')), true);
  assert.equal(await mod.discordLinkAllowed(discord('111111'), profile('taken@example.test')), false);
  assert.notEqual(await mod.authOptions.callbacks.signIn({ account: discord('111111'), profile: profile('taken@example.test') }), true);
  assert.equal(await mod.discordLinkAllowed(discord('111111'), profile('plain@example.test')), false, 'a default avatar names no Discord id');

  const adapter = mod.authOptions.adapter;
  await assert.rejects(adapter.linkAccount({ userId: 'user_taken', provider: 'discord', providerAccountId: '111111' }));
  await adapter.linkAccount({ userId: 'user_mine', provider: 'discord', providerAccountId: '111111' });
  assert.deepEqual(linked, ['user_mine']);
  assert.equal(mod.boundDiscordId(avatar('123456789012345678')), '123456789012345678');
  assert.equal(mod.boundDiscordId('https://cdn.discordapp.com.evil.test/avatars/1234567/x.png'), null);
});

test("each Discord sign-in keeps the account's current unique username, which NextAuth only passes on through the mapped profile", async () => {
  const { mod, writes } = await signInEvents();
  const mapProfile = mod.authOptions.providers[0].options.profile;
  assert.equal(typeof mapProfile, 'function', 'the provider maps Discord\'s profile itself');
  const raw = { id: '80351110224678912', username: 'NewName', global_name: 'Nelly', discriminator: '0', avatar: 'abc', email: 'n@example.com', verified: true };
  const mapped = mapProfile(raw);
  assert.deepEqual(JSON.parse(JSON.stringify(mapped)), {
    id: '80351110224678912',
    name: 'Nelly',
    email: 'n@example.com',
    image: 'https://cdn.discordapp.com/avatars/80351110224678912/abc.png',
    discordUsername: 'newname',
  });

  // What NextAuth 4 really calls events.signIn with: the mapped profile, without Discord's username fields.
  await mod.authOptions.events.signIn({ user: { id: 'user_1', name: 'Old' }, account: { provider: 'discord' }, profile: mapped });
  assert.deepEqual(writes.map((w) => [...w]), [['clear', 'newname', 'user_1'], ['set', 'user_1', 'newname']]);

  writes.length = 0;
  const legacy = mapProfile({ ...raw, username: 'Old', discriminator: '1234', global_name: null });
  assert.equal(legacy.discordUsername, null);
  assert.equal(legacy.name, 'Old');
  await mod.authOptions.events.signIn({ user: { id: 'user_1' }, account: { provider: 'discord' }, profile: legacy });
  assert.deepEqual(writes.map((w) => [...w]), [['set', 'user_1', null]], 'a legacy name#1234 account clears any username it had');
});
