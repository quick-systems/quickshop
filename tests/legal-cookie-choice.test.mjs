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

test('quickshop never loads analytics without consent: only after the current cookie policy version is accepted', async () => {
  assert.equal(await analyticsLoaded(storage(), { version: VERSION }), false);
  const rejected = storage({ 'qs-cookie-choice': JSON.stringify({ version: VERSION, analytics: false }) });
  assert.equal(await analyticsLoaded(rejected, { version: VERSION }), false);
  const accepted = storage({ 'qs-cookie-choice': JSON.stringify({ version: VERSION, analytics: true }) });
  assert.equal(await analyticsLoaded(accepted, { version: VERSION }), true);
  const old = storage({ 'qs-cookie-choice': JSON.stringify({ version: '2025-01-01', analytics: true }) });
  assert.equal(await analyticsLoaded(old, { version: VERSION }), false);
});

test('the layout always asks for the cookie choice, loads analytics through the gate and mounts the acceptance dialog', async () => {
  const { readFile } = await import('node:fs/promises');
  const layout = await readFile(new URL('../src/app/layout.js', import.meta.url), 'utf8');
  assert.match(layout, /<AnalyticsGate version=\{cookieVersion\} \/>/);
  assert.match(layout, /<CookieConsent version=\{cookieVersion\} \/>/);
  assert.match(layout, /^\s+<LegalAcceptanceDialog \/>$/m);
  const consent = await readFile(new URL('../src/components/CookieConsent.js', import.meta.url), 'utf8');
  assert.match(consent, /Accept analytics/);
  assert.doesNotMatch(consent, /qs-cookie-consent|Got it/);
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

test('the cookie banner language skips store previews and language names in the dashboard', async () => {
  const { readFile } = await import('node:fs/promises');
  const read = (path) => readFile(new URL(`../src/${path}`, import.meta.url), 'utf8');
  const banner = await read('components/CookieConsent.js');
  assert.match(banner, /PAGE_LANG_SELECTOR = "\[lang\]:not\(\[data-cookie-banner\]\):not\(\[data-lang-ignore\]\):not\(\[data-lang-ignore\] \*\)"/);
  assert.match(banner, /querySelector\(PAGE_LANG_SELECTOR\)/);
  for (const [path, marks] of [['app/app/new/page.js', 3], ['components/dash/ProductForm.js', 1], ['components/LanguageSelect.js', 1]]) {
    const source = await read(path);
    const tagged = source.match(/\slang=\{[^}]+\}/g) ?? [];
    assert.equal(tagged.length, marks, `${path}: every lang attribute is accounted for`);
    assert.equal((source.match(/data-lang-ignore/g) ?? []).length, marks, `${path}: each preview or language name is ignored`);
  }
});
