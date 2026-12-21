import assert from 'node:assert/strict';
import { test } from 'node:test';

import { load } from './helpers/load.mjs';

async function health(queryRaw, { instantTimeout = false } = {}) {
  const logs = [];
  const sql = [];
  const prisma = {
    $queryRaw: (strings, ...values) => {
      sql.push(strings.join('?'));
      return queryRaw(values);
    },
  };
  const mod = await load('app/api/health/route.js', {
    mocks: { '@/lib/prisma': { prisma } },
    globals: {
      ...(instantTimeout ? { setTimeout: (run) => { queueMicrotask(run); return 1; } } : {}),
      console: { error: (...args) => logs.push(args.join(' ')), warn() {}, log() {}, info() {} },
    },
  });
  const response = await mod.GET();
  return { response, body: await response.json(), logs, sql, dynamic: mod.dynamic };
}

test('health answers ok when the database answers a trivial query', async () => {
  const { response, body, sql, dynamic } = await health(async () => [{ '?column?': 1 }]);
  assert.equal(response.status, 200);
  assert.deepEqual(body, { status: 'ok' });
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(sql, ['SELECT 1']);
  assert.equal(response.headers.get('access-control-allow-origin'), 'https://status.kotelek.dev', 'the status page may read it from the browser');
  assert.equal(dynamic, 'force-dynamic');
});

test('health answers degraded without details when the database fails or hangs', async () => {
  const secret = 'postgresql://postgres:hunter2@db.example.com:5432/postgres';
  const failed = await health(async () => { throw Object.assign(new Error(`Can't reach database server at ${secret}`), { code: 'P1001' }); });
  assert.equal(failed.response.status, 503);
  assert.deepEqual(failed.body, { status: 'degraded' });
  assert.equal(failed.response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(failed.logs, ['health check failed: P1001']);
  assert.equal(failed.response.headers.get('access-control-allow-origin'), 'https://status.kotelek.dev');

  const hung = await health(() => new Promise(() => {}), { instantTimeout: true });
  assert.equal(hung.response.status, 503);
  assert.deepEqual(hung.body, { status: 'degraded' });
});

test('the proxy lets an anonymous monitor reach the health check', async () => {
  const NEXT = Symbol('next');
  const mod = await load('proxy.js', {
    env: { NEXTAUTH_URL: 'https://quickshop.example' },
    mocks: { 'next/server': { NextResponse: { next: () => NEXT, json: (body, init) => Response.json(body, init) } } },
  });
  const url = new URL('/api/health', 'https://quickshop.example');
  const result = mod.proxy({
    method: 'GET',
    url: url.href,
    nextUrl: url,
    headers: new Headers({ host: url.host }),
    cookies: { getAll: () => [], has: () => false },
  });
  assert.equal(result, NEXT);
});
