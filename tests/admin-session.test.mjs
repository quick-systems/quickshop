import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { test } from 'node:test';

import { jsonRequest, load } from './helpers/load.mjs';

const ADMIN = { id: 'admin_user_1', name: 'Owner', discordUsername: 'owner', source: 'role' };

async function adminAuth(env, { session = null, cookie = undefined, roles = [] } = {}) {
  const warnings = [];
  const prisma = {
    user: { findUnique: async ({ where }) => (where.id === ADMIN.id || where.id === 'plain_user' ? { id: where.id, name: null, discordUsername: null, deletedAt: null } : null) },
    adminRole: { findUnique: async ({ where }) => (roles.includes(where.userId_role.userId) ? { userId: where.userId_role.userId } : null) },
    account: { findFirst: async () => null },
  };
  const mod = await load('lib/admin-auth.js', {
    env,
    globals: { console: { error() {}, log() {}, info() {}, warn: (...args) => warnings.push(args.join(' ')) } },
    mocks: {
      'next/headers': { cookies: async () => ({ get: () => (cookie === undefined ? undefined : { value: cookie }) }) },
      'next-auth': { getServerSession: async () => session },
      '@/lib/auth': { authOptions: {} },
      '@/lib/prisma': { prisma },
    },
  });
  return { mod, warnings };
}

const forge = (key, userId = ADMIN.id, expiresAt = String(Date.now() + 60_000)) =>
  `${expiresAt}.${userId}.${crypto.createHmac('sha256', key).update(`${expiresAt}.${userId}`).digest('hex')}`;

test('the admin cookie names its admin and is signed with ADMIN_SESSION_SECRET, never with the password', async () => {
  const { mod, warnings } = await adminAuth({ ADMIN_PASSWORD: 'owner-password', ADMIN_SESSION_SECRET: 'cookie-key' });
  const cookie = mod.sessionCookie(ADMIN.id).value;
  assert.equal(mod.verifyToken(cookie, ADMIN.id), true);
  assert.equal(mod.verifyToken(cookie, 'someone_else'), false, 'another account cannot use it');
  assert.equal(mod.verifyToken(forge('cookie-key'), ADMIN.id), true);
  assert.equal(mod.verifyToken(forge('owner-password'), ADMIN.id), false);
  assert.equal(mod.verifyToken(forge('cookie-key', ADMIN.id, String(Date.now() - 1)), ADMIN.id), false, 'expired');
  // The old cookie shape, with no account in it, opens nothing.
  const expiresAt = String(Date.now() + 60_000);
  assert.equal(mod.verifyToken(`${expiresAt}.${crypto.createHmac('sha256', 'cookie-key').update(expiresAt).digest('hex')}`, ADMIN.id), false);
  assert.equal(mod.checkPassword('owner-password'), true);
  assert.equal(mod.checkPassword('cookie-key'), false);
  assert.throws(() => mod.sessionCookie(undefined));
  assert.deepEqual(warnings, []);
});

test('without ADMIN_SESSION_SECRET the cookie keeps the password key and warns only once', async () => {
  const { mod, warnings } = await adminAuth({ ADMIN_PASSWORD: 'owner-password' });
  const cookie = mod.sessionCookie(ADMIN.id);
  assert.equal(mod.verifyToken(cookie.value, ADMIN.id), true);
  assert.equal(mod.verifyToken(forge('owner-password'), ADMIN.id), true);
  assert.equal(mod.verifyToken(forge('other'), ADMIN.id), false);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /ADMIN_SESSION_SECRET/);
  const rotated = await adminAuth({ ADMIN_PASSWORD: 'owner-password', ADMIN_SESSION_SECRET: 'new-key' });
  assert.equal(rotated.mod.verifyToken(cookie.value, ADMIN.id), false);
});

test('the admin panel stays closed without a password even when a session secret is set', async () => {
  const { mod } = await adminAuth({ ADMIN_SESSION_SECRET: 'cookie-key' });
  assert.equal(mod.isAdminConfigured(), false);
  assert.equal(mod.verifyToken(forge('cookie-key'), ADMIN.id), false);
  assert.equal(mod.checkPassword(''), false);
});

test('only a signed-in account with the admin role and its own cookie is an admin', async () => {
  const env = { ADMIN_PASSWORD: 'owner-password', ADMIN_SESSION_SECRET: 'cookie-key' };
  const good = forge('cookie-key');
  const cases = [
    [{ session: null, cookie: good, roles: [ADMIN.id] }, false, 'signed out'],
    [{ session: { user: { id: 'plain_user' } }, cookie: forge('cookie-key', 'plain_user'), roles: [ADMIN.id] }, false, 'no role'],
    [{ session: { user: { id: ADMIN.id } }, cookie: undefined, roles: [ADMIN.id] }, false, 'no cookie'],
    [{ session: { user: { id: ADMIN.id } }, cookie: forge('cookie-key', 'plain_user'), roles: [ADMIN.id] }, false, 'cookie of another account'],
    [{ session: { user: { id: ADMIN.id } }, cookie: good, roles: [] }, false, 'role revoked'],
    [{ session: { user: { id: ADMIN.id } }, cookie: good, roles: [ADMIN.id] }, true, 'admin'],
  ];
  for (const [opts, expected, label] of cases) {
    const { mod } = await adminAuth(env, opts);
    assert.equal(await mod.isAdmin(), expected, label);
    assert.equal(Boolean(await mod.adminIdentity()), Boolean(opts.session?.user?.id === ADMIN.id && opts.roles.includes(ADMIN.id)), `${label}: identity`);
  }
});

test('the admin login needs the admin account before the password, and records every attempt', async () => {
  const audits = [];
  const limited = [];
  const login = async (identity, password, refuse = () => false) => {
    const route = await load('app/api/admin/login/route.js', {
      mocks: {
        '@/lib/admin-auth': {
          adminIdentity: async () => identity,
          isAdminConfigured: () => true,
          checkPassword: (value) => value === 'owner-password',
          sessionCookie: (userId) => ({ name: 'qs_admin', value: `cookie-for-${userId}`, options: { path: '/', maxAge: 60, secure: true } }),
          COOKIE_NAME: 'qs_admin',
        },
        '@/lib/prisma': { prisma: { adminAuditLog: { create: async ({ data }) => audits.push(data) } } },
        '@/lib/ratelimit': { rateLimit: async (key) => (limited.push(key), { ok: !refuse(key), retryAfter: 60 }), getClientKey: () => '192.0.2.1', tooMany: () => new Response(null, { status: 429 }) },
      },
    });
    return route.POST(jsonRequest('http://localhost/api/admin/login', { body: { password } }));
  };
  const stranger = await login(null, 'owner-password');
  assert.equal(stranger.status, 404, 'the right password from a non-admin account opens nothing');
  assert.equal(stranger.headers.get('set-cookie'), null);
  assert.equal(audits.length, 0);

  const wrong = await login(ADMIN, 'guess');
  assert.equal(wrong.status, 401);
  const right = await login(ADMIN, 'owner-password');
  assert.equal(right.status, 200);
  assert.match(right.headers.get('set-cookie'), /^qs_admin=cookie-for-admin_user_1; .*HttpOnly.*Secure/);
  assert.deepEqual(audits.map((row) => [row.actorId, row.app, row.action, row.targetType]), [
    [ADMIN.id, 'quickshop', 'admin_login_failed', 'admin_panel'],
    [ADMIN.id, 'quickshop', 'admin_login', 'admin_panel'],
  ]);
  // Guesses count per address and per admin account, so new addresses do not buy more.
  assert.ok(limited.includes('admin-login:192.0.2.1'));
  assert.ok(limited.includes(`admin-login:user:${ADMIN.id}`));
  const spread = await login(ADMIN, 'owner-password', (key) => key === `admin-login:user:${ADMIN.id}`);
  assert.equal(spread.status, 429);
  assert.equal(spread.headers.get('set-cookie'), null);
});
