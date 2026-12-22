import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, test } from 'node:test';

import { bridge, closePrisma, dbSkip, testPrisma } from './helpers/db.mjs';
import { jsonRequest, load } from './helpers/load.mjs';

after(closePrisma);

// Vercel's edge sets x-vercel-forwarded-for and x-real-ip itself, so the tests run as on Vercel unless they say otherwise.
async function limiter(prisma, env = { VERCEL: '1' }) {
  return load('lib/ratelimit.js', { env, mocks: { '@/lib/prisma': { prisma } } });
}

const req = (headers) => new Request('http://localhost/', { headers });

test('the client address comes from the platform header, then x-real-ip, then the last proxy hop', async () => {
  const { getClientIp } = await limiter({});
  assert.equal(getClientIp(req({ 'x-vercel-forwarded-for': '198.51.100.7', 'x-real-ip': '203.0.113.1', 'x-forwarded-for': '1.1.1.1, 2.2.2.2' })), '198.51.100.7');
  assert.equal(getClientIp(req({ 'x-real-ip': '203.0.113.1', 'x-forwarded-for': '1.1.1.1, 2.2.2.2' })), '203.0.113.1');
  assert.equal(getClientIp(req({ 'x-forwarded-for': 'spoofed-by-client, 1.1.1.1, 192.0.2.44' })), '192.0.2.44');
  assert.equal(getClientIp(req({ 'x-forwarded-for': '2001:db8::1' })), '2001:db8::1');
});

test('off Vercel a client-sent x-vercel-forwarded-for or x-real-ip is ignored, so rotating it never earns a fresh bucket', async () => {
  const { getClientIp, getClientKey } = await limiter({}, {});
  assert.equal(getClientIp(req({ 'x-vercel-forwarded-for': '198.51.100.7', 'x-real-ip': '203.0.113.1', 'x-forwarded-for': '1.1.1.1, 192.0.2.44' })), '192.0.2.44');
  assert.equal(getClientIp(req({ 'x-vercel-forwarded-for': '198.51.100.7', 'x-real-ip': '203.0.113.1' })), '0.0.0.0');
  const keys = new Set(Array.from({ length: 20 }, (_, i) => getClientKey(req({ 'x-vercel-forwarded-for': `198.51.100.${i}`, 'x-real-ip': `203.0.113.${i}`, 'x-forwarded-for': '192.0.2.44' }))));
  assert.deepEqual([...keys], ['192.0.2.44']);
  // VERCEL set to anything but "1" is not Vercel.
  assert.equal((await limiter({}, { VERCEL: 'true' })).getClientIp(req({ 'x-real-ip': '203.0.113.1' })), '0.0.0.0');
});

test('non-IP or oversized header values never become the key', async () => {
  const { getClientIp } = await limiter({});
  assert.equal(getClientIp(req({ 'x-forwarded-for': 'not-an-ip' })), '0.0.0.0');
  assert.equal(getClientIp(req({ 'x-real-ip': randomBytes(2000).toString('hex') })), '0.0.0.0');
  assert.equal(getClientIp(req({ 'x-vercel-forwarded-for': '<script>', 'x-real-ip': '203.0.113.9' })), '203.0.113.9');
  assert.equal(getClientIp(req({})), '0.0.0.0');
});

test('rotating the leftmost forwarded entry does not reset the admin login throttle', async () => {
  const counts = new Map();
  const prisma = {
    $queryRaw: async (strings, key) => {
      counts.set(key, (counts.get(key) ?? 0) + 1);
      return [{ count: counts.get(key), resetAt: new Date(Date.now() + 60000) }];
    },
  };
  const route = await load('app/api/admin/login/route.js', {
    env: { ADMIN_PASSWORD: 'correct horse battery staple' },
    mocks: {
      '@/lib/prisma': { prisma },
      '@/lib/admin-auth': { adminIdentity: async () => ({ id: 'admin_1' }), isAdminConfigured: () => true, checkPassword: () => false, sessionCookie: () => ({}), COOKIE_NAME: 'qs_admin' },
    },
  });
  const statuses = [];
  for (let i = 0; i < 8; i++) {
    const res = await route.POST(jsonRequest('http://localhost/api/admin/login', { body: { password: 'guess' }, headers: { 'x-forwarded-for': `10.0.0.${i}, 192.0.2.10` } }));
    statuses.push(res.status);
  }
  assert.deepEqual(statuses.slice(5), [429, 429, 429]);
});

test('long keys are hashed to a bounded length and stay distinct', async () => {
  const { rateLimitKey } = await limiter({});
  const a = rateLimitKey(`x:${randomBytes(3000).toString('hex')}`);
  const b = rateLimitKey(`x:${randomBytes(3000).toString('hex')}`);
  assert.ok(a.length <= 200 && b.length <= 200);
  assert.notEqual(a, b);
  assert.equal(rateLimitKey('short:key'), 'short:key');
});

test('a database failure fails closed when asked and open otherwise', async () => {
  const { rateLimit } = await limiter({ $queryRaw: async () => { throw new Error('index row size exceeds maximum'); } });
  assert.equal((await rateLimit('k', 5, 60, { failClosed: true })).ok, false);
  assert.equal((await rateLimit('k', 5, 60)).ok, true);
});

test('an incompressible 4000-character key is still throttled in Postgres', { skip: dbSkip }, async () => {
  const prisma = await testPrisma();
  const { rateLimit } = await limiter(bridge(prisma));
  const key = `admin-login:${randomBytes(2000).toString('hex')}`;
  const results = [];
  for (let i = 0; i < 7; i++) results.push((await rateLimit(key, 5, 60, { failClosed: true })).ok);
  assert.deepEqual(results, [true, true, true, true, true, false, false]);
});

test('the data export is throttled per user and fails closed', async () => {
  const counts = new Map();
  let broken = false;
  const sent = [];
  const prisma = {
    $queryRaw: async (strings, key) => {
      if (broken) throw new Error('db down');
      if (strings.join('?').includes('account_data_export')) return [{ data: { account: { id: key }, shops: [], credentials: [], withdrawals: [] } }];
      counts.set(key, (counts.get(key) ?? 0) + 1);
      return [{ count: counts.get(key), resetAt: new Date(Date.now() + 3600000) }];
    },
    shop: { findMany: async () => [] },
    credential: { findMany: async () => [] },
    withdrawal: { findMany: async () => [] },
  };
  const route = await load('app/api/account/export/route.js', {
    env: { SMTP_HOST: 'smtp.test', SMTP_USER: 'u', SMTP_PASSWORD: 'p' },
    mocks: {
      nodemailer: { default: { createTransport: () => ({ sendMail: async (mail) => { sent.push(mail.to); } }) } },
      '@/lib/prisma': { prisma },
      '@/lib/utils': { escapeHtml: (value) => String(value ?? '').replace(/[&<>"']/g, '') },
      '@/lib/api': {
        requireUser: async () => ({ user: { id: 'user_1', email: 'me@example.test', name: 'Me', accountType: 'BASIC', createdAt: new Date() } }),
        ok: (data, init) => Response.json({ error: false, ...data }, init),
        fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
      },
    },
  });
  const statuses = [];
  for (let i = 0; i < 4; i++) statuses.push((await route.POST()).status);
  assert.deepEqual(statuses, [200, 200, 429, 429]);
  assert.equal(sent.length, 2);
  broken = true;
  assert.equal((await route.POST()).status, 429);
  assert.equal(sent.length, 2);
});

test('IPv6 clients are keyed by their /64 and mapped IPv4 by the IPv4 address', async () => {
  const { getClientKey, ipKey } = await limiter({});
  assert.equal(ipKey('2001:db8:1:2::1'), '2001:0db8:0001:0002::/64');
  assert.equal(ipKey('2001:db8:1:2:ffff:ffff:ffff:ffff'), '2001:0db8:0001:0002::/64');
  assert.notEqual(ipKey('2001:db8:1:3::1'), ipKey('2001:db8:1:2::1'));
  assert.equal(ipKey('::ffff:192.0.2.5'), '192.0.2.5');
  assert.equal(ipKey('::'), '0000:0000:0000:0000::/64');
  assert.equal(ipKey('198.51.100.7'), '198.51.100.7');
  assert.equal(getClientKey(req({ 'x-real-ip': '2001:DB8:1:2::abcd' })), '2001:0db8:0001:0002::/64');
  assert.equal(getClientKey(req({ 'x-real-ip': 'fe80::1%eth0' })), '0.0.0.0');
});

test('addresses inside one IPv6 /64 share the admin login throttle', async () => {
  const counts = new Map();
  const prisma = {
    $queryRaw: async (strings, key) => {
      counts.set(key, (counts.get(key) ?? 0) + 1);
      return [{ count: counts.get(key), resetAt: new Date(Date.now() + 60000) }];
    },
  };
  const route = await load('app/api/admin/login/route.js', {
    env: { ADMIN_PASSWORD: 'correct horse battery staple', VERCEL: '1' },
    mocks: {
      '@/lib/prisma': { prisma },
      '@/lib/admin-auth': { adminIdentity: async () => ({ id: 'admin_1' }), isAdminConfigured: () => true, checkPassword: () => false, sessionCookie: () => ({}), COOKIE_NAME: 'qs_admin' },
    },
  });
  const statuses = [];
  for (let i = 1; i <= 8; i++) {
    const res = await route.POST(jsonRequest('http://localhost/api/admin/login', { body: { password: 'guess' }, headers: { 'x-real-ip': `2001:db8:1:2::${i}` } }));
    statuses.push(res.status);
  }
  assert.deepEqual(statuses.slice(5), [429, 429, 429]);
  // One address bucket for the whole /64 (the other key is the per-admin-account bucket).
  assert.deepEqual([...counts.keys()].filter((key) => !key.startsWith('admin-login:user:')), ['admin-login:2001:0db8:0001:0002::/64']);
});

test('the admin login throttle fails closed when the limiter store is down', async () => {
  const route = await load('app/api/admin/login/route.js', {
    env: { ADMIN_PASSWORD: 'correct horse battery staple' },
    mocks: {
      '@/lib/prisma': { prisma: { $queryRaw: async () => { throw new Error('db down'); } } },
      '@/lib/admin-auth': { adminIdentity: async () => ({ id: 'admin_1' }), isAdminConfigured: () => true, checkPassword: () => true, sessionCookie: () => ({}), COOKIE_NAME: 'qs_admin' },
    },
  });
  const res = await route.POST(jsonRequest('http://localhost/api/admin/login', { body: { password: 'x' }, headers: { 'x-real-ip': '192.0.2.1' } }));
  assert.equal(res.status, 429);
});
