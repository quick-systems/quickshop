import assert from 'node:assert/strict';
import { test } from 'node:test';

import { jsonRequest, load } from './helpers/load.mjs';

test('a filter object as a product categoryId is refused before any category lookup', async () => {
  const lookups = [];
  const updates = [];
  const prisma = {
    product: {
      findFirst: async () => ({ id: 'prod_1', shopId: 'shop_1', name: 'Rank', icon: null, action: null, price: 1, categoryId: null }),
      update: async (args) => { updates.push(args); return { id: 'prod_1' }; },
    },
    category: { findFirst: async (args) => { lookups.push(args); return { id: 'cat_other' }; } },
    shop: { findFirst: async () => ({ ownerId: 'user_1', members: [] }), findUnique: async () => ({ id: 'shop_1' }) },
  };
  const route = await load('app/api/products/[id]/route.js', {
    mocks: {
      aws4fetch: { AwsClient: class { async fetch() { throw new Error('Unexpected storage call'); } } },
      '@/lib/prisma': { prisma },
      '@prisma/client': { Prisma: { DbNull: 'DB_NULL' } },
      '@/lib/api': {
        requireUser: async () => ({ user: { id: 'user_1' } }),
        ok: (data, init) => Response.json({ error: false, ...data }, init),
        fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
      },
    },
  });
  for (const categoryId of [{ not: 'x' }, { in: ['a', 'b'] }, ['cat_1'], 7]) {
    const res = await route.PATCH(jsonRequest('http://localhost/api/products/prod_1', { method: 'PATCH', body: { categoryId } }), { params: Promise.resolve({ id: 'prod_1' }) });
    assert.equal(res.status, 404, JSON.stringify(categoryId));
  }
  assert.deepEqual(lookups, []);
  assert.deepEqual(updates, []);
});
