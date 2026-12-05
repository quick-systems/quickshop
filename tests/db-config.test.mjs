import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { databaseConfig, isLocalDatabase } from '../src/lib/db-config.js';

const noFile = () => {
  throw new Error('no CA file expected');
};

test('remote databases always verify the certificate and hostname, whatever sslmode the URL names', () => {
  for (const url of [
    'postgresql://u:p@db.example.com:5432/app',
    'postgresql://u:p@db.example.com:5432/app?sslmode=disable',
    'postgresql://u:p@db.example.com:5432/app?sslmode=no-verify',
    'postgresql://u:p@db.example.com:5432/app?sslmode=require&uselibpqcompat=true',
    'postgresql://u:p@db.example.com:5432/app?SSLMODE=prefer&sslrootcert=/tmp/x.pem&ssl=0',
    'postgres://u:p@10.0.0.5/app?sslmode=allow',
    'postgresql://postgres.ref:secret@aws-0-eu-central-1.pooler.supabase.com:6543/postgres?pgbouncer=true&sslmode=require',
  ]) {
    const config = databaseConfig(url, {}, noFile);
    assert.deepEqual(config.ssl, { rejectUnauthorized: true }, url);
    assert.doesNotMatch(config.connectionString, /ssl|uselibpqcompat/i, url);
  }
});

test('other connection parameters and credentials survive the rewrite', () => {
  const config = databaseConfig('postgresql://user:p%40ss@db.example.com:6543/app?sslmode=require&pgbouncer=true&schema=quicksystems', {}, noFile);
  const url = new URL(config.connectionString);
  assert.equal(url.username, 'user');
  assert.equal(decodeURIComponent(url.password), 'p@ss');
  assert.equal(url.port, '6543');
  assert.equal(url.searchParams.get('pgbouncer'), 'true');
  assert.equal(url.searchParams.get('schema'), 'quicksystems');
});

test('a private CA from DATABASE_SSL_CA is used and the certificate is still verified', () => {
  const read = [];
  const fromFile = databaseConfig('postgresql://u:p@db.internal/app', { DATABASE_SSL_CA: '/etc/ca.pem' }, (path, encoding) => {
    read.push([path, encoding]);
    return '-----BEGIN CERTIFICATE-----';
  });
  assert.deepEqual(read, [['/etc/ca.pem', 'utf8']]);
  assert.equal(fromFile.ssl.rejectUnauthorized, true);
  assert.equal(fromFile.ssl.ca, '-----BEGIN CERTIFICATE-----');

  const inline = databaseConfig('postgresql://u:p@db.internal/app', { DATABASE_SSL_CA: '-----BEGIN CERTIFICATE-----\\nabc\\n-----END CERTIFICATE-----' }, noFile);
  assert.equal(inline.ssl.rejectUnauthorized, true);
  assert.equal(inline.ssl.ca, '-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----');
});

test('local databases and the explicit opt-out connect without forced TLS', () => {
  for (const url of [
    'postgresql://postgres@localhost:5432/app',
    'postgresql://postgres@127.0.0.1:55432/app',
    'postgresql://postgres@[::1]:5432/app',
    'postgresql://postgres@/app?host=/var/run/postgresql',
  ]) {
    assert.equal(databaseConfig(url, {}, noFile).ssl, undefined, url);
    assert.equal(databaseConfig(url, {}, noFile).connectionString, url, url);
  }
  const remote = 'postgresql://u:p@db.example.com/app?sslmode=require';
  assert.deepEqual(databaseConfig(remote, { DATABASE_SSL: 'disable' }, noFile), { connectionString: remote });
  for (const value of ['false', '0', 'off', 'no-verify', 'require']) {
    assert.equal(databaseConfig(remote, { DATABASE_SSL: value }, noFile).ssl.rejectUnauthorized, true, value);
  }
});

test('a host query parameter or PGHOST cannot pretend a remote server is local', () => {
  assert.equal(isLocalDatabase(new URL('postgresql://u@localhost/app?host=db.example.com')), false);
  assert.equal(databaseConfig('postgresql://u@localhost/app?host=db.example.com', {}, noFile).ssl.rejectUnauthorized, true);
  assert.equal(isLocalDatabase(new URL('postgresql://u@db.example.com/app?host=127.0.0.1')), true);
  const viaEnv = databaseConfig('postgresql://u@/app?sslmode=disable', { PGHOST: 'db.example.com' }, noFile);
  assert.equal(viaEnv.ssl.rejectUnauthorized, true);
  assert.equal(viaEnv.connectionString, 'postgresql://u@/app');
  assert.equal(databaseConfig('postgresql://u@/app', {}, noFile).ssl, undefined);
});

test('a malformed URL fails loudly instead of connecting without TLS', () => {
  assert.throws(() => databaseConfig('postgresql://u:p@db.example.com:notaport/app', {}, noFile), /not a valid/);
});

test('the Prisma client builds its connection from databaseConfig and never disables verification', async () => {
  const prismaSource = await readFile(new URL('../src/lib/prisma.js', import.meta.url), 'utf8');
  const configSource = await readFile(new URL('../src/lib/db-config.js', import.meta.url), 'utf8');
  assert.match(prismaSource, /new PrismaPg\(databaseConfig\(process\.env\.DATABASE_URL\)\)/);
  for (const source of [prismaSource, configSource]) {
    assert.doesNotMatch(source, /rejectUnauthorized:\s*false/);
  }
});

test('node-postgres ends up with verified TLS even when the URL asked for no-verify', async () => {
  const { default: pg } = await import('pg');
  const client = new pg.Client(databaseConfig('postgresql://u:p@db.example.com:5432/app?sslmode=no-verify', {}, noFile));
  assert.equal(client.connectionParameters.host, 'db.example.com');
  assert.equal(client.connectionParameters.ssl.rejectUnauthorized, true);
  const unsafe = new pg.Client({ connectionString: 'postgresql://u:p@db.example.com:5432/app?sslmode=no-verify', ssl: { rejectUnauthorized: true } });
  assert.equal(unsafe.connectionParameters.ssl.rejectUnauthorized, false);
});
