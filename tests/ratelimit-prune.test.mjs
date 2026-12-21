import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { load } from './helpers/load.mjs';

async function limiter() {
  const pruned = [];
  const counted = [];
  const prisma = {
    $executeRaw: async (strings) => { pruned.push(strings.join('?')); return 0; },
    $queryRaw: async (strings, ...values) => { counted.push(values[0]); return [{ count: 1, resetAt: new Date(Date.now() + 60_000) }]; },
  };
  const mod = await load('lib/ratelimit.js', { mocks: { '@/lib/prisma': { prisma } } });
  return { mod, pruned, counted };
}

test('a rate-limit call sometimes prunes rows whose window ended over an hour ago', async () => {
  const { mod, pruned, counted } = await limiter();
  await mod.rateLimit('checkout:shop_1:1.2.3.4', 15, 60, { random: () => 0.5 });
  assert.equal(pruned.length, 0);
  await mod.rateLimit('checkout:shop_1:1.2.3.4', 15, 60, { random: () => 0 });
  assert.equal(pruned.length, 1);
  assert.match(pruned[0], /DELETE FROM "quicksystems"\."rate_limits" WHERE "resetAt" < now\(\) - interval '1 hour'/);
  assert.equal(counted.length, 2, 'the limit is still counted on every call');
  assert.equal(mod.PRUNE_CHANCE, 0.01);
});

test('a failed prune never blocks or fails the request', async () => {
  const prisma = {
    $executeRaw: async () => { throw new Error('db down'); },
    $queryRaw: async () => [{ count: 1, resetAt: new Date(Date.now() + 60_000) }],
  };
  const mod = await load('lib/ratelimit.js', { mocks: { '@/lib/prisma': { prisma } } });
  const result = await mod.rateLimit('k', 5, 60, { random: () => 0 });
  assert.equal(result.ok, true);
});

test('storefront checkout and voucher redeem are capped per visitor before the per-shop key', async () => {
  for (const route of ['checkout', 'redeem']) {
    const source = await readFile(new URL(`../src/app/api/storefront/[id]/${route}/route.js`, import.meta.url), 'utf8');
    const visitor = source.indexOf('rateLimit(`storefront:${clientKey}`, 60, 60)');
    const perShop = source.indexOf(`rateLimit(\`${route}:\${shopId}:\${clientKey}\``);
    assert.ok(visitor > 0 && perShop > visitor, `${route}: visitor cap first`);
  }
});
