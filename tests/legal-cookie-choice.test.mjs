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
  assert.doesNotMatch(consent, /qs-cookie-consent|Got it/);
});

// The banner on a page whose first lang tag is the given one, rendered once its effects have run.
async function bannerOn(tag) {
  const cells = [];
  let at = 0;
  const page = tag === null ? null : { getAttribute: () => tag };
  const { default: CookieConsent } = await load('components/CookieConsent.js', {
    jsx: true,
    mocks: {
      'react/jsx-runtime': jsxRuntime(),
      react: {
        useState(initial) {
          const i = at++;
          if (!(i in cells)) cells[i] = initial;
          return [cells[i], (value) => { cells[i] = value; }];
        },
        useEffect: (run) => run(),
      },
      'next/navigation': { useSelectedLayoutSegments: () => [] },
      '@/components/dash/ui': { focusRing: '', primaryButton: '' },
      '@/components/legal/useCookieChoice': { useCookieChoice: () => ({ ready: true, choice: null, choose() {} }) },
    },
    globals: { document: { body: { querySelector: () => page } }, MutationObserver: class { observe() {} disconnect() {} } },
  });
  const choice = CookieConsent({ version: VERSION });
  choice.type(choice.props);
  at = 0;
  const { props } = choice.type(choice.props);
  const [text, buttons] = props.children;
  const link = text.props.children.find((child) => child?.type === 'a');
  return { label: props['aria-label'], lang: props.lang, text: text.props.children[0], href: link.props.href, policy: link.props.children, buttons: Array.from(buttons.props.children, (button) => button.props.children) };
}

test('the cookie banner speaks the 19 languages of the page under it and links the policy in Polish or English', async () => {
  const { COOKIE_NOTICE } = await load('content/cookie-notice.js');
  const { LOCALE_CODES, htmlLang } = await load('lib/locales.js');
  assert.deepEqual(Object.keys(COOKIE_NOTICE), [...LOCALE_CODES]);
  const parts = ['label', 'text', 'policy', 'reject', 'accept', 'settings'];
  for (const code of LOCALE_CODES) {
    const words = COOKIE_NOTICE[code];
    assert.deepEqual(Object.keys(words), parts, code);
    for (const part of parts) {
      assert.ok(words[part].trim(), `${code} ${part}`);
      assert.doesNotMatch(words[part], /[\u2013\u2014]/, `${code} ${part}`);
      if (code !== 'en') assert.notEqual(words[part], COOKIE_NOTICE.en[part], `${code} ${part} is translated`);
    }
    assert.match(words.text, /Vercel Analytics/, code);
    const banner = await bannerOn(htmlLang(code));
    assert.deepEqual(banner, { label: words.label, lang: htmlLang(code), text: words.text, href: `/cookies?lang=${code === 'pl' ? 'pl' : 'en'}`, policy: words.policy, buttons: [words.reject, words.accept] }, code);
  }
  // A region the site has no words of its own for, a language it does not speak, and a page that names none.
  assert.equal((await bannerOn('de-AT')).lang, 'de');
  assert.equal((await bannerOn('pt')).lang, 'pt-BR');
  assert.equal((await bannerOn('no')).lang, 'nb');
  assert.equal((await bannerOn('ko')).lang, 'en');
  assert.equal((await bannerOn(null)).lang, 'en');
});

test('the banner reads the same as the one on quickpay', async (t) => {
  const { COOKIE_NOTICE } = await load('content/cookie-notice.js');
  const sources = (code) => (code === 'pl' ? 'i18n/pl/common.js' : `site/${code}.js`);
  const { label, text, policy, reject, accept } = COOKIE_NOTICE.en;
  for (const [code, words] of Object.entries(COOKIE_NOTICE)) {
    if (code === 'en') continue;
    const there = await import(`../../quickpay/src/content/${sources(code)}`).then((module) => module.default, () => null);
    if (!there) return t.skip('quickpay is not next to this repository');
    assert.deepEqual([words.label, words.text, words.policy, words.reject, words.accept], [label, text, policy, reject, accept].map((key) => there[key]), code);
  }
});

test('the button that opens the banner again takes its label from the same words, English for a language without any', async () => {
  const { COOKIE_NOTICE } = await load('content/cookie-notice.js');
  const { default: CookieSettingsButton } = await load('components/legal/CookieSettingsButton.js', { jsx: true, mocks: { 'react/jsx-runtime': jsxRuntime() } });
  for (const [code, words] of Object.entries(COOKIE_NOTICE)) assert.equal(CookieSettingsButton({ lang: code }).props.children, words.settings, code);
  assert.equal(CookieSettingsButton({ lang: 'ko' }).props.children, 'Cookie settings');
});

test('the banner and its button load no dashboard words, so storefronts stay light', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const file of ['components/CookieConsent.js', 'components/legal/CookieSettingsButton.js', 'content/cookie-notice.js']) {
    assert.doesNotMatch(await readFile(new URL(`../src/${file}`, import.meta.url), 'utf8'), /content\/i18n|I18nProvider/, file);
  }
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
  for (const [path, marks] of [['app/app/new/page.js', 1], ['components/dash/ProductForm.js', 1]]) {
    const source = await read(path);
    const tagged = source.match(/\slang=\{[^}]+\}/g) ?? [];
    assert.equal(tagged.length, marks, `${path}: every lang attribute is accounted for`);
    assert.equal((source.match(/data-lang-ignore/g) ?? []).length, marks, `${path}: each preview or language name is ignored`);
  }
  // The language picker marks its root, which covers every name inside it.
  assert.match(await read('components/i18n/LanguagePicker.js'), /<div ref=\{rootRef\} data-lang-ignore /);
});
