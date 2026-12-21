import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { load } from './helpers/load.mjs';

const SECRET = 'cron-secret-0123456789';
const TOKEN = 'github_pat_test_only';

async function dispatch({ env = { CRON_SECRET: SECRET, STATUS_DISPATCH_TOKEN: TOKEN }, auth = `Bearer ${SECRET}`, reply = () => new Response(null, { status: 204 }) } = {}) {
  const calls = [];
  const warnings = [];
  const mod = await load('app/api/status-dispatch/route.js', {
    env,
    globals: {
      fetch: async (url, init) => { calls.push({ url, init }); return reply(); },
      console: { warn: (...args) => warnings.push(args.join(' ')), error() {}, log() {}, info() {} },
    },
  });
  const headers = auth ? { authorization: auth } : {};
  const response = await mod.POST(new Request('https://quickshop.example/api/status-dispatch', { method: 'POST', headers }));
  return { response, calls, warnings, dynamic: mod.dynamic };
}

test('the schedule asks GitHub for one run of the status workflow with the scoped token', async () => {
  const { response, calls, dynamic } = await dispatch();
  assert.equal(response.status, 204);
  assert.equal(dynamic, 'force-dynamic');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.github.com/repos/xKotelek/status/actions/workflows/uptime.yml/dispatches');
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].init.headers.Authorization, `Bearer ${TOKEN}`);
  assert.deepEqual(JSON.parse(calls[0].init.body), { ref: 'master' });
});

test('anyone without the cron secret gets 401 and GitHub is never called', async () => {
  for (const auth of [null, 'Bearer wrong', `Bearer ${SECRET}x`, SECRET]) {
    const { response, calls } = await dispatch({ auth });
    assert.equal(response.status, 401, String(auth));
    assert.equal(calls.length, 0);
  }
  const unset = await dispatch({ env: { STATUS_DISPATCH_TOKEN: TOKEN }, auth: 'Bearer undefined' });
  assert.equal(unset.response.status, 401, 'no CRON_SECRET means nobody is authorized');
  assert.equal(unset.calls.length, 0);
});

test('without a token it does nothing, and a GitHub failure is reported without the token', async () => {
  const off = await dispatch({ env: { CRON_SECRET: SECRET } });
  assert.equal(off.response.status, 204);
  assert.equal(off.calls.length, 0);

  const refused = await dispatch({ reply: () => new Response('{"message":"Bad credentials"}', { status: 401 }) });
  assert.equal(refused.response.status, 502);
  assert.deepEqual(refused.warnings, ['status dispatch: GitHub answered 401']);

  const down = await dispatch({ reply: () => { throw new TypeError('fetch failed'); } });
  assert.equal(down.response.status, 502);
  assert.ok(down.warnings.every((line) => !line.includes(TOKEN)));
});

test('vercel.json runs it every 15 minutes, the most a Hobby plan allows', async () => {
  const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
  assert.deepEqual(config.schedules['status-dispatch'], { schedule: '*/15 * * * *', path: '/api/status-dispatch', requestMethod: 'POST' });
  assert.equal(config.crons, undefined, 'no legacy cron job runs it a second time');
});
