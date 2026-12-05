import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PRISMA = fileURLToPath(new URL('../node_modules/prisma/build/index.js', import.meta.url));
const UNREACHABLE = 'postgresql://postgres@127.0.0.1:1/quickshop_cli_probe';

const exec = (args, env) =>
  new Promise((resolve) => {
    execFile(process.execPath, args, { cwd: ROOT, env: { PATH: process.env.PATH, HOME: process.env.HOME, ...env }, maxBuffer: 8 << 20 }, (error, stdout, stderr) =>
      resolve({ code: error ? error.code ?? 1 : 0, stdout, stderr }),
    );
  });

const datasource = async (env) => {
  const result = await exec(['--input-type=module', '-e', "const c = (await import('./prisma.config.mjs')).default; console.log(JSON.stringify(c.datasource ?? null));"], env);
  assert.equal(result.code, 0, result.stderr);
  return JSON.parse(result.stdout.trim());
};

test('the Prisma CLI config ignores DATABASE_URL, DIRECT_URL and .env.local unless the CLI database is opted into', async () => {
  assert.equal(await datasource({}), null);
  assert.equal(await datasource({ DATABASE_URL: UNREACHABLE, DIRECT_URL: UNREACHABLE }), null);
  assert.deepEqual(await datasource({ DIRECT_URL: 'postgresql://elsewhere/db', QUICKSHOP_PRISMA_CLI_DATABASE_URL: UNREACHABLE }), { url: UNREACHABLE });
});

test('prisma validate works offline while commands that need a database refuse without the opt in', async () => {
  const env = { DATABASE_URL: UNREACHABLE, DIRECT_URL: UNREACHABLE };
  const valid = await exec([PRISMA, 'validate'], env);
  assert.equal(valid.code, 0, valid.stdout + valid.stderr);
  assert.match(valid.stdout + valid.stderr, /is valid/);
  const status = await exec([PRISMA, 'migrate', 'status'], env);
  assert.notEqual(status.code, 0);
  assert.match(status.stdout + status.stderr, /datasource\.url/);
});
