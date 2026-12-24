import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { loadMessages, MESSAGE_LANGS } from '../src/content/i18n/index.js';
import { PL_AREAS, PL_MESSAGES } from '../src/content/i18n/pl/index.js';
import { jsxRuntime, load } from './helpers/load.mjs';

const SRC = new URL('../src/', import.meta.url);

async function files(dir) {
  const out = [];
  for (const entry of await readdir(new URL(dir, SRC), { withFileTypes: true })) {
    const path = `${dir}${entry.name}`;
    if (entry.isDirectory()) out.push(...(await files(`${path}/`)));
    else if (/\.(js|jsx|mjs)$/.test(entry.name)) out.push(path);
  }
  return out;
}

const STRING = String.raw`("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')`;
const literal = (raw) => (raw.startsWith('"') ? JSON.parse(raw) : JSON.parse(`"${raw.slice(1, -1).replace(/\\'/g, "'").replace(/"/g, '\\"')}"`));

// Every literal the dashboard and the 404 page pass to t(), t.n() or msg(), with the file it is in.
async function keys() {
  const all = await files('');
  const single = new Map();
  const plural = new Map();
  for (const file of all) {
    const source = await readFile(new URL(file, SRC), 'utf8');
    if (!/\buseT\b|\bgetT\b|\bcreateT\b|\bmsg\(/.test(source)) continue;
    for (const match of source.matchAll(new RegExp(String.raw`(?<![\w.$])(?:t|msg)\(\s*${STRING}`, 'g'))) single.set(literal(match[1]), file);
    for (const match of source.matchAll(new RegExp(String.raw`(?<![\w.$])t\.n\(\s*[^,()]+(?:\([^()]*\))?[^,()]*,\s*${STRING}\s*,\s*${STRING}`, 'g'))) plural.set(literal(match[1]), file);
  }
  return { single, plural };
}

const placeholders = (text) => [...String(text).matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
const DASHES = /[–—]/;
const { LOCALE_CODES, htmlLang } = await load('lib/locales.js');

test('every dashboard text has its Polish version, with the same placeholders', async () => {
  const { single, plural } = await keys();
  assert.ok(single.size > 0);
  const missing = [];
  for (const [key, file] of single) {
    if (plural.has(key)) continue;
    const value = PL_MESSAGES[key];
    if (typeof value !== 'string') missing.push(`${file}: ${JSON.stringify(key)}`);
    else assert.deepEqual(placeholders(value), placeholders(key.replace(/^[a-z][\w-]*::/, '')), `${file}: placeholders of ${JSON.stringify(key)}`);
  }
  for (const [key, file] of plural) {
    const value = PL_MESSAGES[key];
    if (!value || typeof value !== 'object') {
      missing.push(`${file}: plural ${JSON.stringify(key)}`);
      continue;
    }
    for (const form of ['one', 'few', 'many']) assert.equal(typeof value[form], 'string', `${file}: plural ${JSON.stringify(key)} needs "${form}"`);
    const allowed = new Set([...placeholders(key), 'count']);
    for (const form of Object.values(value)) for (const name of placeholders(form)) assert.ok(allowed.has(name), `${file}: {${name}} in ${JSON.stringify(key)}`);
  }
  assert.deepEqual(missing, []);
});

test('a text shared by two parts of the dashboard reads the same in both, and Polish uses no long dashes', () => {
  const seen = new Map();
  for (const [area, messages] of Object.entries(PL_AREAS)) {
    for (const [key, value] of Object.entries(messages)) {
      const text = JSON.stringify(value);
      assert.ok(!DASHES.test(text) && !DASHES.test(key), `${area}: ${key}`);
      if (seen.has(key)) assert.equal(text, seen.get(key).text, `${JSON.stringify(key)} differs between ${seen.get(key).area} and ${area}`);
      else seen.set(key, { area, text });
    }
  }
});

// What is wrong with a language's words, measured against the Polish ones: the same keys, every {placeholder} kept, a
// form for every plural category the language has, and no em dash.
function messageProblems(code, messages) {
  const problems = [];
  const categories = new Intl.PluralRules(htmlLang(code)).resolvedOptions().pluralCategories;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  for (const key of Object.keys(PL_MESSAGES)) if (!Object.hasOwn(messages, key)) problems.push(`missing ${JSON.stringify(key)}`);
  for (const [key, value] of Object.entries(messages)) {
    const name = JSON.stringify(key);
    const polish = PL_MESSAGES[key];
    if (polish === undefined) {
      problems.push(`unknown ${name}`);
      continue;
    }
    if (JSON.stringify(value).includes('\u2014')) problems.push(`em dash in ${name}`);
    const wanted = placeholders(key.replace(/^[a-z][\w-]*::/, ''));
    if (typeof polish === 'string') {
      if (typeof value !== 'string' || !value.trim()) problems.push(`${name} is not a text`);
      else if (!same(placeholders(value), wanted)) problems.push(`placeholders of ${name}`);
      continue;
    }
    if (!value || typeof value !== 'object') {
      problems.push(`${name} is not a set of plural forms`);
      continue;
    }
    for (const category of categories) if (typeof value[category] !== 'string' || !value[category].trim()) problems.push(`${name} needs "${category}"`);
    // {count} may be spelled out ("one shop"), or added to a form whose key does without it.
    const rest = (names) => [...new Set(names)].filter((entry) => entry !== 'count');
    for (const [category, form] of Object.entries(value)) if (!same(rest(placeholders(form)), rest(wanted))) problems.push(`placeholders of ${name}, "${category}"`);
  }
  return problems;
}

test('every language beyond English loads its own words, and each finished file matches the Polish one', async () => {
  assert.deepEqual([...MESSAGE_LANGS].sort(), [...LOCALE_CODES].filter((code) => code !== 'en').sort());
  assert.equal(loadMessages('en'), null);
  assert.equal(loadMessages('xx'), null);
  assert.equal(await loadMessages('pl'), PL_MESSAGES);
  for (const code of MESSAGE_LANGS) {
    const messages = await loadMessages(code);
    assert.ok(Object.isFrozen(messages), `${code} is frozen`);
    assert.equal(loadMessages(code), loadMessages(code), `${code} loads once`);
    // An empty file is a language whose words have not landed: its dashboard reads the English texts.
    if (Object.keys(messages).length) assert.deepEqual(messageProblems(code, messages), [], code);
  }
});

test('the check of a finished file finds what a translation can get wrong', () => {
  assert.deepEqual(messageProblems('pl', PL_MESSAGES), []);
  const text = Object.keys(PL_MESSAGES).find((key) => typeof PL_MESSAGES[key] === 'string' && key.includes('{'));
  const plural = Object.keys(PL_MESSAGES).find((key) => typeof PL_MESSAGES[key] === 'object');
  const broken = (changes) => messageProblems('pl', { ...PL_MESSAGES, ...changes });
  const { [text]: _, ...short } = PL_MESSAGES;
  assert.deepEqual(messageProblems('pl', short), [`missing ${JSON.stringify(text)}`]);
  assert.deepEqual(broken({ 'Not a dashboard text': 'x' }), ['unknown "Not a dashboard text"']);
  assert.deepEqual(broken({ [text]: 'x' }), [`placeholders of ${JSON.stringify(text)}`]);
  assert.deepEqual(broken({ [text]: `${PL_MESSAGES[text]} \u2014` }), [`em dash in ${JSON.stringify(text)}`]);
  assert.deepEqual(broken({ [plural]: 'x' }), [`${JSON.stringify(plural)} is not a set of plural forms`]);
  const { few, ...forms } = PL_MESSAGES[plural];
  assert.ok(few);
  assert.deepEqual(broken({ [plural]: forms }), [`${JSON.stringify(plural)} needs "few"`]);
});

test('the browser loads one language: the provider names no messages and waits for the active ones', async () => {
  const provider = await readFile(new URL('components/i18n/I18nProvider.js', SRC), 'utf8');
  assert.match(provider, /const loading = loadMessages\(lang\);\s*const messages = loading \? use\(loading\) : null;/);
  assert.doesNotMatch(provider, /content\/i18n\/\w/);
  const index = await readFile(new URL('content/i18n/index.js', SRC), 'utf8');
  assert.doesNotMatch(index, /^import /m, 'no language is imported statically');
  assert.equal(index.match(/\(\) => import\("\.\/[a-z]{2}\/index\.js"\)/g).length, 18);
  for (const file of await files('')) {
    if (file.startsWith('content/i18n/')) continue;
    assert.doesNotMatch(await readFile(new URL(file, SRC), 'utf8'), /from ["']@\/content\/i18n\/\w/, `${file} imports one language's words`);
  }
  // The layout hands the provider a language code, never the words.
  assert.match(await readFile(new URL('app/app/layout.js', SRC), 'utf8'), /<I18nProvider lang=\{lang\}>/);
});

test('t() is English text as written, Polish from the dictionary with an English fallback, and plural forms by count', async () => {
  const React = await import('react');
  const { createT } = await load('lib/i18n.js', { mocks: { react: { createElement: React.createElement, Fragment: React.Fragment, cache: (fn) => fn } } });
  const messages = { 'Delete {name}?': 'Usunąć {name}?', '{count} product': { one: '{count} produkt', few: '{count} produkty', many: '{count} produktów', other: '{count} produktu' }, 'Sold out': 'Wyprzedane', 'Order {id} not found': 'Nie znaleziono zamówienia {id}' };
  const en = createT('en', messages);
  const pl = createT('pl', messages);
  assert.equal(en('Delete {name}?', { name: 'VIP' }), 'Delete VIP?');
  assert.equal(pl('Delete {name}?', { name: 'VIP' }), 'Usunąć VIP?');
  assert.equal(pl('Not translated yet'), 'Not translated yet');
  assert.equal(en('status::Open'), 'Open');
  assert.deepEqual([1, 2, 5, 22, 1.5].map((n) => pl.n(n, '{count} product', '{count} products')), ['1 produkt', '2 produkty', '5 produktów', '22 produkty', '1.5 produktu']);
  assert.deepEqual([1, 2].map((n) => en.n(n, '{count} product', '{count} products')), ['1 product', '2 products']);
  // A message from the API: exact, then a pattern, else as sent.
  assert.equal(pl.api('Sold out'), 'Wyprzedane');
  assert.equal(pl.api('Order ord_1 not found'), 'Nie znaleziono zamówienia ord_1');
  assert.equal(pl.api('Something new'), 'Something new');
  assert.equal(pl.api('', 'Sold out'), 'Wyprzedane');
  assert.equal(en.api('Sold out'), 'Sold out');
  assert.equal(createT('de', { 'Sold out': 'Ausverkauft' })('Sold out'), 'Ausverkauft');
  // A language whose words have not landed, and a code the site does not speak, read the English text.
  assert.equal(createT('de', {})('Delete {name}?', { name: 'VIP' }), 'Delete VIP?');
  assert.equal(createT('de')('Sold out'), 'Sold out');
  assert.equal(createT('de', {}).n(2, '{count} product', '{count} products'), '2 products');
  assert.equal(createT('xx', messages)('Sold out'), 'Sold out');
  assert.equal(pl.percent(2.5), '2,5%');
  // A short pattern would half-translate an unrelated message, so only specific ones match.
  const short = createT('pl', { '{date} at {time}': '{date} o {time}', 'Delete {code}': 'Usuń {code}' });
  assert.equal(short.api('Payout failed at the bank'), 'Payout failed at the bank');
  assert.equal(short.api('Delete everything'), 'Delete everything');
  // Specific ones still translate what the API sends.
  const specific = createT('pl', { 'Up to {count} shops': 'Do {count} sklepów', 'must be one of {values}': 'musi być jednym z: {values}' });
  assert.equal(specific.api('Up to 3 shops'), 'Do 3 sklepów');
  assert.equal(specific.api('must be one of dark, light'), 'musi być jednym z: dark, light');
});

test('plural forms, money, numbers, percentages, dates and relative times follow each of the 19 languages', async () => {
  const React = await import('react');
  const warnings = [];
  const { createT, currencyName, intlLocale } = await load('lib/i18n.js', {
    mocks: { react: { createElement: React.createElement, Fragment: React.Fragment } },
    globals: { console: { warn: (text) => warnings.push(text) } },
  });
  const plain = (text) => text.replace(/[\u00a0\u202f]/g, ' ');
  const cases = { '{count} item': { one: 'one {count}', few: 'few {count}', many: 'many {count}', other: 'other {count}' } };
  const forms = (lang, counts) => counts.map((n) => createT(lang, cases).n(n, '{count} item', '{count} items'));
  assert.deepEqual(forms('ja', [1, 5]), ['other 1', 'other 5']);
  assert.deepEqual(forms('cs', [1, 3, 5]), ['one 1', 'few 3', 'other 5']);
  assert.deepEqual(forms('uk', [21, 22, 25]), ['one 21', 'few 22', 'many 25']);
  assert.deepEqual(forms('ro', [1, 2, 20]), ['one 1', 'few 2', 'other 20']);
  // A form the file does not have falls back to "other".
  assert.equal(createT('uk', { '{count} item': { other: 'other {count}' } }).n(3, '{count} item', '{count} items'), 'other 3');

  for (const code of LOCALE_CODES) {
    const t = createT(code, {});
    const locale = code === 'en' ? 'en-GB' : htmlLang(code);
    assert.equal(t.lang, code);
    assert.equal(intlLocale(code), locale);
    assert.equal(t.number(1234567.5), new Intl.NumberFormat(locale).format(1234567.5), code);
    assert.equal(t.date('2026-03-09T12:00:00Z', { dateStyle: 'long', timeZone: 'UTC' }), new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date('2026-03-09T12:00:00Z')), code);
    assert.equal(t.relative(1000, 1000 + 3 * 3600 * 1000), new Intl.RelativeTimeFormat(code === 'en' ? 'en' : locale, { numeric: 'auto' }).format(-3, 'hour'), code);
    if (code !== 'en') assert.equal(t.money(1234.5, 'EUR'), new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format(1234.5), code);
  }
  assert.equal(createT('en').money(1234.5, 'EUR'), '1234.50 €');
  assert.equal(plain(createT('de', {}).money(1234.5, 'EUR')), '1.234,50 €');
  assert.equal(createT('ja', {}).money(1500, 'JPY'), '￥1,500');
  assert.deepEqual(['en', 'pl', 'de', 'tr'].map((code) => plain(createT(code, {}).percent(2.5))), ['2.5%', '2,5%', '2,5 %', '%2,5']);
  assert.equal(currencyName('en', { code: 'PLN', label: 'Polish zloty' }), 'Polish zloty');
  assert.equal(currencyName('pl', { code: 'PLN', label: 'Polish zloty' }), 'Złoty polski');
  assert.equal(currencyName('de', { code: 'PLN', label: 'Polish zloty' }), 'Polnischer Złoty');

  // The development warning names the language, once per text.
  warnings.length = 0;
  createT('de', {})('Sold out');
  createT('de', {})('Sold out');
  createT('pl', {})('Sold out');
  assert.deepEqual(warnings, ['missing German text: "Sold out"', 'missing Polish text: "Sold out"']);
});

test('no dashboard code asks for Polish alone', async () => {
  for (const file of await files('')) {
    if (!/^(app\/app|components\/(dash|charts|theme-editor|i18n)|lib\/i18n)/.test(file) && !/^components\/[A-Z]/.test(file)) continue;
    assert.doesNotMatch(await readFile(new URL(file, SRC), 'utf8'), /lang\s*[!=]==\s*["']pl["']|["']pl-PL["']/, file);
  }
});

test('the re-acceptance banner opens the legal documents in Polish or English, never in the default by accident', async () => {
  const layout = await readFile(new URL('app/app/layout.js', SRC), 'utf8');
  assert.match(layout, /\?lang=\$\{legalLanguage\(lang\)\}/);
  const { legalLanguage } = await load('lib/locales.js');
  for (const code of LOCALE_CODES) assert.equal(legalLanguage(code), code === 'pl' ? 'pl' : 'en', code);
  // The dialog behind it offers both, whatever language the link it was given names.
  const dialog = await readFile(new URL('components/legal/LegalAcceptanceDialog.js', SRC), 'utf8');
  assert.match(dialog, /split\("\?"\)\[0\]/);
  for (const code of ['en', 'pl']) assert.ok(dialog.includes(`docHref(doc.url, "${code}")`), code);
});

test('the acceptance dialog, the error page and the browser tab speak the dashboard\'s language', async () => {
  const dialog = await readFile(new URL('components/legal/LegalAcceptanceDialog.js', SRC), 'utf8');
  assert.match(dialog, /const t = useT\(\);/);
  assert.match(dialog, /doc\.title\?\.\[t\.lang\] \?\? doc\.title\?\.en/);
  assert.match(dialog, /t\.api\(data\?\.message, "Could not save your acceptance\. Try again\."\)/);
  const { createT } = await load('lib/i18n.js', { mocks: { react: { createElement() {}, Fragment: 'Fragment' } } });
  const pl = createT('pl', PL_MESSAGES);

  const { default: DashboardError } = await load('app/app/error.js', {
    jsx: true,
    mocks: {
      'react/jsx-runtime': jsxRuntime(),
      react: { useEffect: (run) => run() },
      '@/components/dash/ui': { ErrorState: 'ErrorState', pageClass: '' },
      '@/components/i18n/I18nProvider': { useT: () => pl },
    },
  });
  let retried = 0;
  const { props } = DashboardError({ error: new Error('boom'), retry: () => retried++ }).props.children;
  assert.deepEqual([props.title, props.text], ['Nie udało się wczytać tej strony', 'Coś poszło nie tak. Spróbuj ponownie.']);
  props.onRetry();
  assert.equal(retried, 1);

  const layout = await readFile(new URL('app/app/layout.js', SRC), 'utf8');
  assert.match(layout, /title: \{ absolute: t\("quickshop dashboard"\) \}/);
});

test('the 404 page speaks the language its address declares: the dashboard\'s under /app, English elsewhere', async () => {
  const React = { createElement() {}, Fragment: 'Fragment' };
  const text = (node) => (typeof node === 'string' ? [node] : Array.isArray(node) ? node.flatMap(text) : node?.props ? text(node.props.children) : []);
  const page = async (tag) => {
    const { default: NotFound } = await load('app/not-found.js', {
      jsx: true,
      mocks: {
        'react/jsx-runtime': jsxRuntime(),
        react: React,
        'next/image': { default: 'img' },
        'next/link': { default: 'Link' },
        '@/components/dash/ui': { focusRing: '' },
        '@/content/i18n': { loadMessages },
        '@/lib/document-lang-server': { requestDocumentLang: async () => tag },
      },
    });
    const main = await NotFound();
    return [main.props.lang, ...text(main)];
  };
  assert.deepEqual(await page('en'), ['en', '404', 'This page does not exist', 'The link may be outdated, or the page moved somewhere else.', 'Back to homepage', 'Open dashboard']);
  assert.deepEqual(await page('pl'), ['pl', '404', 'Ta strona nie istnieje', 'Link może być nieaktualny albo strona została przeniesiona.', 'Wróć na stronę główną', 'Otwórz panel']);
  assert.equal((await page('pt-BR'))[0], 'pt-BR');
});

// Every text the CSS checker can answer with, its values left out: "class .{} is not part of the storefront DOM contract".
async function checkerTexts() {
  const source = await readFile(new URL('lib/theme-css.js', SRC), 'utf8');
  const text = String.raw`(\`[^\`]*\`|"(?:[^"\\\n]|\\.)*"|'[^'\n]*')`;
  const found = new Set();
  const add = (raw) => found.add((raw[0] === '`' ? raw.slice(1, -1).replace(/\$\{[^{}]*\}/g, '{}') : literal(raw)).replace(/ \(in "\{\}"\)$/, ''));
  for (const match of source.matchAll(new RegExp(String.raw`(?:\berror: |\brejectAt\([^,]+, )${text}`, 'g'))) add(match[1]);
  for (const match of source.matchAll(/ctx\.error\((.*)\);$/gm)) for (const part of match[1].matchAll(new RegExp(String.raw`(?:^|[?:] )${text}`, 'g'))) add(part[1]);
  for (const match of source.matchAll(/return (`(?:\$\{property\}|property |custom property )[^`]*`);/g)) add(match[1]);
  found.delete('{}');
  return [...found];
}

test('every answer of the CSS checker has a Polish text the dashboard finds, also inside a selector list', async () => {
  const { createT } = await load('lib/i18n.js', { mocks: { react: { createElement() {}, Fragment: 'Fragment' } } });
  const { cssMessage } = await load('lib/css-message.js');
  const pl = createT('pl', PL_MESSAGES);
  const en = createT('en');
  const values = {};
  const fill = (text) => text.replace(/\{(\w+)\}/g, (_, name) => (values[name] ??= `v${Object.keys(values).length}`));
  const texts = await checkerTexts();
  assert.ok(texts.length > 70, `only ${texts.length} texts found`);
  const known = new Map(Object.keys(PL_MESSAGES).map((key) => [key.replace(/\{\w+\}/g, '{}'), key]));
  for (const text of texts) {
    const key = known.get(text);
    assert.ok(key, `no Polish text for ${JSON.stringify(text)}`);
    assert.equal(cssMessage(pl, fill(key)), fill(PL_MESSAGES[key]), key);
    assert.equal(cssMessage(pl, `${fill(key)} (in ".a, .b")`), `${fill(PL_MESSAGES[key])} (w „.a, .b”)`, key);
    assert.equal(cssMessage(en, `${fill(key)} (in ".a, .b")`), `${fill(key)} (in ".a, .b")`, key);
  }
  // What the checker really answers, as the API sends it.
  const { checkCustomCss } = await load('lib/theme-css.js');
  const answers = (css) => checkCustomCss(css).errors.map((error) => cssMessage(pl, error)).join(' | ');
  assert.equal(answers('.qs-store .evil{color:red}'), 'klasy .evil nie ma w kontrakcie DOM sklepu (w „.qs-store .evil”)');
  assert.equal(answers('.qs-store{color:url(x)}'), 'color: funkcja url() jest niedozwolona');
  assert.equal(answers('.qs-store{color'), 'regule „.qs-store” brakuje zamykającego }');
  assert.equal(answers('.qs-store'), 'nieoczekiwane „.qs-store” poza regułą');
  assert.equal(answers('@import x;'), 'reguła @import jest niedozwolona');
  for (const file of ['components/theme-editor/CssEditor.js', 'components/theme-editor/SubmitDialog.js', 'components/dash/LookBranding.js']) {
    assert.match(await readFile(new URL(file, SRC), 'utf8'), /cssMessage\(t, /, file);
  }
  assert.doesNotMatch(await readFile(new URL('lib/theme-css.js', SRC), 'utf8'), /react|i18n/);
});

test('the sign-in page speaks the homepage\'s language, its header included, and loads no words in the browser', async () => {
  const { createT } = await load('lib/i18n.js', { mocks: { react: { createElement: (type, props, ...children) => ({ type, props: { ...props, children } }), Fragment: 'Fragment' } } });
  const page = await load('app/auth/page.js', {
    jsx: true,
    mocks: {
      'react/jsx-runtime': jsxRuntime(),
      '@/components/Header': { default: 'Header' },
      '@/content/home/copy': { homeCopy: async (lang) => ({ nav: `nav ${lang}` }) },
      '@/lib/i18n-server': { getT: async () => createT('pl', PL_MESSAGES) },
      './SignInClient': { default: 'SignInClient' },
    },
  });
  assert.equal((await page.generateMetadata()).title, 'Zaloguj się');
  const render = async (query) => {
    const root = await page.default({ searchParams: Promise.resolve(query) });
    const [header, client] = root.props.children;
    assert.deepEqual([root.props.lang, header.type, header.props.nav, header.props.lang, header.props.standalone], ['pl', 'Header', 'nav pl', 'pl', true]);
    return client.props;
  };
  const { copy, problem } = await render({});
  assert.equal(problem, undefined);
  assert.deepEqual([copy.title, copy.button, copy.back], ['Witaj w quickshop', 'Kontynuuj przez Discord', 'Wróć na stronę główną']);
  assert.match((await render({ error: 'OAuthAccountNotLinked' })).problem, /^Ten adres e-mail/);
  const failed = (await render({ error: ['Callback', 'x'] })).problem.props.children;
  assert.deepEqual([failed[0], failed[1].props.children], ['Logowanie nie powiodło się: ', 'Callback']);

  const client = await readFile(new URL('app/auth/SignInClient.js', SRC), 'utf8');
  assert.doesNotMatch(client, /content\/i18n|I18nProvider|useT\b/);
  assert.doesNotMatch(client, />\s*[A-Z][A-Za-z ]+[.\s]*<\//);
  // The root layout's English header stays away from the pages that bring their own.
  const header = await readFile(new URL('components/Header.js', SRC), 'utf8');
  assert.match(header, /const OWN_HEADER = new Set\(\["\/", "\/auth"\]\);/);
  assert.match(header, /if \(OWN_HEADER\.has\(pathname\) && !standalone\) return null;/);
});

test('the messages the legal and theme submission routes send have their Polish version', () => {
  for (const key of ['A newer version of these documents is available. Read it and accept again.', 'GitHub access is missing the public_repo permission. Connect GitHub again.']) assert.equal(typeof PL_MESSAGES[key], 'string', key);
});
