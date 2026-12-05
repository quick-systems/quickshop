import assert from 'node:assert/strict';
import { test } from 'node:test';

import { jsxRuntime, load } from './helpers/load.mjs';

const VERSION = '2026-12-01';

function storage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
}

const lib = await load('lib/cookie-choice.js');

test('the quickshop analytics choice is versioned and only an accepted current choice allows analytics', () => {
  const store = storage();
  assert.equal(lib.COOKIE_CHOICE_KEY, 'qs-cookie-choice');
  assert.equal(lib.analyticsAllowed(store, VERSION), false);
  lib.saveCookieChoice(store, VERSION, false);
  assert.equal(lib.analyticsAllowed(store, VERSION), false);
  lib.saveCookieChoice(store, VERSION, true);
  assert.equal(lib.analyticsAllowed(store, VERSION), true);
  assert.equal(lib.analyticsAllowed(store, '2027-01-01'), false);
  lib.clearCookieChoice(store);
  assert.equal(lib.analyticsAllowed(store, VERSION), false);
  const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
  assert.equal(lib.analyticsAllowed(broken, VERSION), false);
  assert.equal(lib.saveCookieChoice(broken, VERSION, true), false);
});

async function analyticsLoaded(store, props) {
  const globals = { window: { localStorage: store, addEventListener() {}, removeEventListener() {}, dispatchEvent() {} } };
  const react = { useSyncExternalStore: (_s, get) => get(), useState: (v) => [v, () => {}], useCallback: (fn) => fn };
  const hook = await load('components/legal/useCookieChoice.js', { globals, mocks: { react } });
  const gate = await load('components/legal/AnalyticsGate.js', {
    globals,
    jsx: true,
    mocks: {
      'react/jsx-runtime': jsxRuntime(),
      react: { useEffect: () => {} },
      '@vercel/analytics/next': { Analytics: () => ({ type: 'analytics' }) },
      '@/components/legal/useCookieChoice': hook,
    },
  });
  const first = gate.default(props);
  const node = typeof first?.type === 'function' ? first.type(first.props) : first;
  return node?.type === 'analytics' || (typeof node?.type === 'function' && node.type(node.props)?.type === 'analytics');
}

test('quickshop never loads analytics without consent: nothing with the flag off, only after acceptance with the flag on', async () => {
  assert.equal(await analyticsLoaded(storage(), { choice: false, version: VERSION }), false);
  const earlier = storage({ 'qs-cookie-choice': JSON.stringify({ version: VERSION, analytics: true }) });
  assert.equal(await analyticsLoaded(earlier, { choice: false, version: VERSION }), false);
  assert.equal(await analyticsLoaded(storage(), { choice: true, version: VERSION }), false);
  const rejected = storage({ 'qs-cookie-choice': JSON.stringify({ version: VERSION, analytics: false }) });
  assert.equal(await analyticsLoaded(rejected, { choice: true, version: VERSION }), false);
  const accepted = storage({ 'qs-cookie-choice': JSON.stringify({ version: VERSION, analytics: true }) });
  assert.equal(await analyticsLoaded(accepted, { choice: true, version: VERSION }), true);
  const old = storage({ 'qs-cookie-choice': JSON.stringify({ version: '2025-01-01', analytics: true }) });
  assert.equal(await analyticsLoaded(old, { choice: true, version: VERSION }), false);
});

test('the quickshop legal content has both languages with matching sections and no stray placeholders', async () => {
  const content = await load('content/legal-v2/index.js');
  for (const id of content.DOCUMENT_IDS) {
    const pl = content.legalDocument(id, 'pl');
    const en = content.legalDocument(id, 'en');
    assert.equal(pl.version, en.version);
    assert.equal(pl.status, 'FINAL');
    assert.deepEqual(Array.from(pl.sections, (s) => s.id), Array.from(en.sections, (s) => s.id));
  }
  const text = JSON.stringify([content.legalText('pl'), content.legalText('en')]);
  assert.doesNotMatch(text, /\[[A-Z _]+\]|DO USTALENIA|TODO|[\u2013\u2014]/);
  assert.doesNotMatch(text, /OWNER CONFIRMATION REQUIRED/);
});
