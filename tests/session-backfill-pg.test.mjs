import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';

import pg from 'pg';

import { dbSkip } from './helpers/db.mjs';
import { load } from './helpers/load.mjs';

const MIGRATION = new URL('../../quickpay/prisma/migrations/20261126030000_account_deletion/migration.sql', import.meta.url);
const skip = dbSkip;

let client;
let schema;
let sessionStatements = [];

before(async () => {
  if (skip) return;
  const sql = await readFile(MIGRATION, 'utf8').catch(() => '');
  sessionStatements = sql
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter((part) => /^(ALTER TABLE|UPDATE) "quicksystems"\."sessions"/.test(part));
  client = new pg.Client({ connectionString: process.env.QUICKSHOP_TEST_DATABASE_URL });
  await client.connect();
  schema = `qs_session_backfill_${randomBytes(4).toString('hex')}`;
  await client.query('BEGIN');
  await client.query(`CREATE SCHEMA "${schema}"`);
  await client.query(`CREATE TABLE "${schema}"."sessions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionToken" TEXT NOT NULL UNIQUE,
    "userId" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL
  )`);
});

after(async () => {
  if (skip) return;
  await client.query('ROLLBACK').catch(() => {});
  await client.end();
});

const scoped = (sql) => sql.replaceAll('"quicksystems"."sessions"', `"${schema}"."sessions"`);

async function recentLoginFor(token, userId) {
  const prisma = {
    $queryRaw: async (strings, ...values) => {
      const text = strings.reduce((acc, part, i) => acc + part + (i < values.length ? `$${i + 1}` : ''), '');
      return (await client.query(scoped(text), values)).rows;
    },
  };
  const mod = await load('lib/account-deletion.js', { mocks: { '@/lib/prisma': { prisma } } });
  const request = new Request('https://quickshop.example/api/account/deletion', {
    method: 'POST',
    headers: { cookie: `__Secure-next-auth.session-token=${token}` },
  });
  return mod.recentLogin(request, userId);
}

test('sessions that existed before createdAt was added never pass the recent-login gate', { skip }, async () => {
  assert.ok(sessionStatements.length >= 2, 'the migration must add and backfill sessions.createdAt');
  await client.query(`INSERT INTO "${schema}"."sessions" (id, "sessionToken", "userId", expires) VALUES ('ses_old', 'tok_old', 'user_old', now() + interval '1 day')`);
  for (const statement of sessionStatements) await client.query(scoped(statement));

  const [{ nullable, defaulted }] = (await client.query(
    `SELECT is_nullable AS nullable, column_default AS defaulted FROM information_schema.columns WHERE table_schema = $1 AND table_name = 'sessions' AND column_name = 'createdAt'`,
    [schema]
  )).rows;
  assert.equal(nullable, 'NO');
  assert.match(defaulted, /now\(\)/);

  const [{ backfilled }] = (await client.query(`SELECT "createdAt" < now() - interval '1 day' AS backfilled FROM "${schema}"."sessions" WHERE id = 'ses_old'`)).rows;
  assert.equal(backfilled, true);
  assert.equal(await recentLoginFor('tok_old', 'user_old'), false);

  await client.query(`INSERT INTO "${schema}"."sessions" (id, "sessionToken", "userId", expires) VALUES ('ses_new', 'tok_new', 'user_new', now() + interval '30 days')`);
  assert.equal(await recentLoginFor('tok_new', 'user_new'), true);
  assert.equal(await recentLoginFor('tok_new', 'user_old'), false);

  for (const statement of sessionStatements) await client.query(scoped(statement));
  assert.equal(await recentLoginFor('tok_old', 'user_old'), false);
  assert.equal(await recentLoginFor('tok_new', 'user_new'), true);
});

test('a null or old createdAt is never treated as a recent login', { skip }, async () => {
  await client.query(`CREATE TABLE "${schema}"."sessions_nullable" AS SELECT * FROM "${schema}"."sessions" WHERE false`);
  await client.query(`ALTER TABLE "${schema}"."sessions" RENAME TO "sessions_strict"`);
  await client.query(`ALTER TABLE "${schema}"."sessions_nullable" RENAME TO "sessions"`);
  await client.query(`INSERT INTO "${schema}"."sessions" (id, "sessionToken", "userId", expires, "createdAt") VALUES
    ('ses_null', 'tok_null', 'user_null', now() + interval '1 day', NULL),
    ('ses_stale', 'tok_stale', 'user_stale', now() + interval '1 day', now() - interval '11 minutes'),
    ('ses_future', 'tok_future', 'user_future', now() + interval '1 day', now() + interval '5 minutes')`);
  assert.equal(await recentLoginFor('tok_null', 'user_null'), false);
  assert.equal(await recentLoginFor('tok_stale', 'user_stale'), false);
  assert.equal(await recentLoginFor('tok_future', 'user_future'), false);
});
