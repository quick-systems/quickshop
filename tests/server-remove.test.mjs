// Removing a server from the Servers page: only one whose plugin has not polled for five minutes, matched by
// address like the list merges them, and only by someone who may handle deliveries.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { jsonRequest, load } from './helpers/load.mjs';

const MINUTE = 60 * 1000;

const api = (user) => ({
  requireUser: async () => ({ user }),
  ok: (data, init) => Response.json({ error: false, ...data }, init),
  fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
});

const TEAM = { support: 'support', viewer: 'viewer' };

function db(rows) {
  const deletes = [];
  return {
    deletes,
    rows,
    shop: {
      findFirst: async ({ where, select }) => {
        if (where.id !== 'shop_1') return null;
        const userId = select?.members?.where?.userId;
        return { ownerId: 'owner', members: userId in TEAM ? [{ role: TEAM[userId] }] : [] };
      },
      findUnique: async ({ where }) => (where.id === 'shop_1' ? { id: 'shop_1' } : null),
    },
    pluginServer: {
      findMany: async ({ where }) => rows.filter((row) => row.shopId === where.shopId).map((row) => ({ ...row })),
      deleteMany: async ({ where }) => {
        deletes.push(where);
        const gone = rows.filter((row) => row.shopId === where.shopId && where.server.in.includes(row.server) && row.lastSeenAt < where.lastSeenAt.lt);
        for (const row of gone) rows.splice(rows.indexOf(row), 1);
        return { count: gone.length };
      },
    },
  };
}

async function remove(prisma, address, userId = 'owner') {
  const route = await load('app/api/shops/[id]/servers/route.js', { mocks: { '@/lib/prisma': { prisma }, '@/lib/api': api({ id: userId }) } });
  const res = await route.DELETE(jsonRequest('http://localhost/api/shops/shop_1/servers', { method: 'DELETE', body: { address } }), { params: Promise.resolve({ id: 'shop_1' }) });
  return { status: res.status, body: await res.json() };
}

const ago = (minutes) => new Date(Date.now() - minutes * MINUTE);

test('a quiet server without an address is removed, and only its own rows go', async () => {
  const prisma = db([
    { shopId: 'shop_1', server: '', lastSeenAt: ago(30) },
    { shopId: 'shop_1', server: '10.0.0.5:25565', lastSeenAt: ago(30) },
    { shopId: 'shop_2', server: '', lastSeenAt: ago(30) },
  ]);
  const done = await remove(prisma, null);
  assert.equal(done.status, 200);
  assert.equal(done.body.removed, 1);
  assert.deepEqual(prisma.rows.map((row) => `${row.shopId}:${row.server}`), ['shop_1:10.0.0.5:25565', 'shop_2:']);
});

test('an address matches the list in any case and with spaces, like the list merges it', async () => {
  const prisma = db([{ shopId: 'shop_1', server: 'Lobby.Local:25566', lastSeenAt: ago(60 * 48) }]);
  assert.equal((await remove(prisma, ' lobby.local:25566 ')).status, 200);
  assert.equal(prisma.rows.length, 0);
});

test('a server that polled in the last five minutes stays, also when it polls between the read and the write', async () => {
  const online = db([{ shopId: 'shop_1', server: '', lastSeenAt: ago(1) }]);
  const refused = await remove(online, '');
  assert.equal(refused.status, 409);
  assert.equal(online.rows.length, 1);
  assert.equal(online.deletes.length, 0);

  const racing = db([{ shopId: 'shop_1', server: '', lastSeenAt: ago(30) }]);
  const read = racing.pluginServer.findMany;
  racing.pluginServer.findMany = async (args) => {
    const rows = await read(args);
    racing.rows[0].lastSeenAt = new Date();
    return rows;
  };
  assert.equal((await remove(racing, '')).status, 409);
  assert.equal(racing.rows.length, 1);
});

test('an unknown server is 404, a bad address 400, and only roles that handle deliveries may remove', async () => {
  const prisma = db([{ shopId: 'shop_1', server: '', lastSeenAt: ago(30) }]);
  assert.equal((await remove(prisma, '10.9.9.9:1')).status, 404);
  assert.equal((await remove(prisma, 42)).status, 400);
  assert.equal((await remove(prisma, '', 'viewer')).status, 403);
  assert.equal((await remove(prisma, '', 'stranger')).status, 404);
  assert.equal(prisma.rows.length, 1);
  assert.equal((await remove(prisma, '', 'support')).status, 200);
});
