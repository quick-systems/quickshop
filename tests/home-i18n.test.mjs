import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';

import { jsxRuntime, load } from './helpers/load.mjs';

const read = (path) => readFile(new URL(`../src/${path}`, import.meta.url), 'utf8');
const HOME_DIR = new URL('../src/content/home/', import.meta.url);

// copy.js has no imports, so it loads natively, dynamic import() of the copy-<code>.js files included.
const copy = await import('../src/content/home/copy.js');
const homeLang = await load('lib/home-lang.js');
const { LOCALES, LOCALE_CODES, htmlLang } = await load('lib/locales.js');
const documentLang = await load('lib/document-lang.js');

const DASHES = /[\u2013\u2014]/;
const placeholders = (text) => [...String(text).matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();

test('the homepage speaks the 19 store languages, in the store order, each named in itself', () => {
  assert.deepEqual([...homeLang.HOME_LANGS], [...LOCALE_CODES]);
  assert.equal(homeLang.HOME_LANGS.length, 19);
  for (const locale of LOCALES) assert.equal(homeLang.HOME_LANG_LABELS[locale.code], locale.label, locale.code);
  assert.equal(homeLang.HOME_LANG_LABELS.de, 'Deutsch');
  assert.equal(homeLang.HOME_LANG_LABELS.ja, '日本語');
  assert.equal(homeLang.HOME_LANG_COOKIE, 'qs_lang');
  assert.equal(homeLang.HOME_LANG_MAX_AGE, 31536000);
  // The 17 languages with their own copy file are exactly the store languages beyond English and Polish.
  assert.deepEqual([...copy.HOME_COPY_FILE_LANGS].sort(), [...LOCALE_CODES].filter((code) => code !== 'en' && code !== 'pl').sort());
});

test('a saved choice of any of the 19 languages wins over the country and the browser', () => {
  const pick = homeLang.pickHomeLang;
  for (const code of LOCALE_CODES) assert.equal(pick({ cookie: code, country: 'PL', acceptLanguage: 'pl' }), code, code);
  assert.equal(pick({ cookie: ' DE ' }), 'de');
  // An unknown saved value is ignored.
  assert.equal(pick({ cookie: 'xx', acceptLanguage: 'fr-FR' }), 'fr');
  assert.equal(pick({ cookie: '', country: 'JP' }), 'ja');
});

test('visitors from Poland get Polish; elsewhere the browser decides, then the country, then English', () => {
  const pick = homeLang.pickHomeLang;
  assert.equal(pick({}), 'en');
  assert.equal(pick({ country: 'PL' }), 'pl');
  assert.equal(pick({ country: 'PL', acceptLanguage: 'de-DE,de;q=0.9' }), 'pl');
  // The country, when the browser names no language the site speaks.
  for (const [country, lang] of [['DE', 'de'], ['AT', 'de'], ['FR', 'fr'], ['ES', 'es'], ['MX', 'es'], ['IT', 'it'], ['BR', 'pt'], ['PT', 'pt'], ['NL', 'nl'],
    ['SE', 'sv'], ['NO', 'nb'], ['DK', 'da'], ['FI', 'fi'], ['CZ', 'cs'], ['SK', 'sk'], ['HU', 'hu'], ['RO', 'ro'], ['MD', 'ro'], ['TR', 'tr'], ['UA', 'uk'], ['JP', 'ja']]) {
    assert.equal(pick({ country }), lang, country);
    assert.equal(pick({ country: country.toLowerCase(), acceptLanguage: 'ko-KR' }), lang, country);
  }
  // Countries with more than one language are left to the browser.
  for (const country of ['CH', 'BE', 'CA', 'LU', 'US', 'GB']) assert.equal(pick({ country }), 'en', country);
  assert.equal(pick({ country: 'CH', acceptLanguage: 'fr-CH,fr;q=0.9' }), 'fr');
  assert.equal(pick({ country: 'BE', acceptLanguage: 'nl-BE' }), 'nl');
  // The browser over the country (outside Poland).
  assert.equal(pick({ country: 'DE', acceptLanguage: 'en-US,en;q=0.9' }), 'en');
  assert.equal(pick({ country: 'US', acceptLanguage: 'ja-JP' }), 'ja');
});

test('the browser\'s best language the site speaks, by weight then order, with Norwegian aliases', () => {
  const browser = homeLang.browserHomeLang;
  assert.equal(browser('de-DE,de;q=0.9,en;q=0.8'), 'de');
  assert.equal(browser('pt-BR'), 'pt');
  assert.equal(browser('nn-NO'), 'nb');
  assert.equal(browser('no'), 'nb');
  assert.equal(browser('uk-UA,ru;q=0.8'), 'uk');
  assert.equal(browser('ko,cs;q=0.5,sk;q=0.6'), 'sk');
  assert.equal(browser('en;q=0.5,hu;q=0.5'), 'en');
  assert.equal(browser('fr;q=0,it'), 'it');
  assert.equal(browser('ko-KR,zh;q=0.9'), null);
  assert.equal(browser(undefined), null);
});

test('the homepage <html lang> is the chosen language, as an HTML tag, for all 19', () => {
  for (const code of LOCALE_CODES) {
    assert.equal(documentLang.documentLang({ pathname: '/', cookie: code }), htmlLang(code), code);
  }
  assert.equal(documentLang.documentLang({ pathname: '/', cookie: 'pt' }), 'pt-BR');
  assert.equal(documentLang.documentLang({ pathname: '/', country: 'JP' }), 'ja');
  assert.equal(documentLang.documentLang({ pathname: '/', acceptLanguage: 'nn-NO' }), 'nb');
});

test('the homepage wrapper declares the same tag the server puts on <html>', async () => {
  const home = await read('components/home/Home.js');
  assert.match(home, /<div lang=\{htmlLang\(lang\)\} className="qs-home/);
  assert.match(home, /const copy = await homeCopy\(lang\);/);
});

test('the dashboard reads any language but Polish in English, with <html lang="en">', async () => {
  const i18n = await load('lib/i18n.js', { mocks: { react: { createElement: () => null, Fragment: 'Fragment' } } });
  assert.deepEqual([...i18n.LANGS], ['en', 'pl']);
  assert.deepEqual({ ...i18n.LANG_LABELS }, { en: 'English', pl: 'Polski' });
  assert.equal(i18n.LANG_COOKIE, 'qs_lang');
  assert.equal(i18n.normaliseLang('de'), null);
  assert.equal(i18n.normaliseLang('pl'), 'pl');
  for (const code of LOCALE_CODES.filter((code) => code !== 'pl')) {
    assert.equal(i18n.pickLang({ cookie: code, country: 'PL', acceptLanguage: 'pl' }), 'en', code);
    for (const pathname of ['/app', '/app/shop/shop_1']) {
      assert.equal(documentLang.documentLang({ pathname, cookie: code }), 'en', `${pathname} ${code}`);
    }
  }
  assert.equal(i18n.pickLang({ cookie: 'pl' }), 'pl');
  assert.equal(i18n.pickLang({ country: 'DE' }), 'en');
  assert.equal(i18n.pickLang({ country: 'PL' }), 'pl');
  assert.equal(i18n.createT('de').lang, 'en');

  for (const [home, panel] of [['de', 'en'], ['ja', 'en'], ['pl', 'pl'], ['en', 'en']]) {
    const server = await load('lib/i18n-server.js', {
      mocks: {
        react: { cache: (fn) => fn, createElement: () => null, Fragment: 'Fragment' },
        '@/lib/home-lang-server': { getHomeLang: async () => home },
      },
    });
    assert.equal(await server.getPanelLang(), panel, home);
    assert.equal((await server.getT()).lang, panel, home);
  }
  // The dashboard layout declares the panel language, not the homepage's.
  assert.match(await read('app/app/layout.js'), /const lang = await getPanelLang\(\);[\s\S]*<div lang=\{lang\}/);
});

// The Polish rule plural() had before it learned other languages.
function oldPolish(count, [one, few, many]) {
  const n = Math.abs(Number(count)) || 0;
  if (n === 1) return one;
  const tens = n % 100;
  return n % 10 >= 2 && n % 10 <= 4 && (tens < 12 || tens > 14) ? few : many;
}

test('plural() picks [one, few, many] by each language\'s own rules, Polish exactly as before', () => {
  const forms = ['one', 'few', 'many'];
  // Every count the homepage passes is a whole number (themes, palettes).
  const counts = [...Array(1201).keys(), 10001, 10022, -1, -2, -5, -22, NaN, '3', '12', undefined, null];
  for (const count of counts) assert.equal(copy.plural(count, forms, 'pl'), oldPolish(count, forms), `pl ${count}`);
  // The default language is English.
  assert.equal(copy.plural(3, forms), 'many');

  const check = (lang, cases) => {
    for (const [count, expected] of cases) assert.equal(copy.plural(count, forms, lang), expected, `${lang} ${count}`);
  };
  check('en', [[0, 'many'], [1, 'one'], [2, 'many'], [5, 'many'], [21, 'many'], [1.5, 'many']]);
  check('cs', [[0, 'many'], [1, 'one'], [2, 'few'], [4, 'few'], [5, 'many'], [21, 'many'], [22, 'many'], [1.5, 'many']]);
  check('uk', [[0, 'many'], [1, 'one'], [2, 'few'], [4, 'few'], [5, 'many'], [11, 'many'], [12, 'many'], [21, 'one'], [22, 'few'], [25, 'many'], [111, 'many']]);
  check('ro', [[0, 'few'], [1, 'one'], [2, 'few'], [19, 'few'], [20, 'many'], [100, 'many'], [101, 'few'], [102, 'few'], [119, 'few'], [120, 'many']]);
  check('ja', [[0, 'many'], [1, 'many'], [2, 'many'], [5, 'many'], [100, 'many']]);
  check('fr', [[0, 'one'], [1, 'one'], [2, 'many']]);
  // No language reads as English; an invalid one too.
  check(undefined, [[1, 'one'], [3, 'many']]);
  check('not a language!', [[1, 'one'], [3, 'many']]);
});

test('homeCopy is English for any language whose file is missing, and English or Polish without loading anything', async () => {
  assert.equal(await copy.homeCopy('en'), copy.en);
  assert.equal(await copy.homeCopy('xx'), copy.en);
  assert.equal(await copy.homeCopy(undefined), copy.en);
  assert.equal(await copy.homeCopy('__proto__'), copy.en);
  const pl = await copy.homeCopy('pl');
  assert.equal(pl.nav.language, 'Język');
  assert.equal(pl.footer.mojang, copy.MOJANG);
  const present = new Set((await readdir(HOME_DIR)).map((name) => /^copy-([a-z]{2})\.js$/.exec(name)?.[1]).filter(Boolean));
  for (const code of copy.HOME_COPY_FILE_LANGS) {
    const text = await copy.homeCopy(code);
    assert.ok(text && typeof text === 'object', code);
    assert.equal(typeof text.hero.title[0], 'string', code);
    if (!present.has(code)) assert.equal(text, copy.en, `${code} has no file yet and reads in English`);
  }
});

test('a language whose file is missing (or fails to load) reads in English and is tried again next time', async () => {
  // copy.js on its own in an empty folder: none of the 17 files exists there.
  const dir = await mkdtemp(join(tmpdir(), 'qs-home-copy-'));
  try {
    await writeFile(join(dir, 'copy.mjs'), await read('content/home/copy.js'));
    const alone = await import(pathToFileURL(join(dir, 'copy.mjs')).href);
    for (const code of alone.HOME_COPY_FILE_LANGS) assert.equal(await alone.homeCopy(code), alone.en, code);
    // Once the file appears, the next page reads it.
    await writeFile(join(dir, 'copy-de.js'), 'export default { nav: { themes: "Designs" }, footer: { mojang: "anders" } };');
    const de = await alone.homeCopy('de');
    assert.equal(de.nav.themes, 'Designs');
    assert.equal(de.nav.pricing, alone.en.nav.pricing);
    assert.equal(de.footer.mojang, alone.MOJANG, 'Mojang\'s notice stays English');
    assert.equal(await alone.homeCopy('de'), de, 'a loaded language is kept');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('a translation is laid over English key by key: nothing missing, nothing extra, the wrong shape reads in English', () => {
  const base = { a: 'A', list: ['x', 'y', 'z'], nested: { b: 'B', c: 'C {count}' }, flag: true, items: [{ t: 'one' }, { t: 'two' }] };
  const over = {
    a: 'Ä',
    list: ['x2', 'y2'],
    nested: { b: '', extra: 'dropped' },
    flag: 'yes',
    items: [{ t: 'eins' }, {}],
    unknown: { deep: 'dropped' },
  };
  assert.deepEqual(copy.overEnglish(base, over), { a: 'Ä', list: ['x', 'y', 'z'], nested: { b: 'B', c: 'C {count}' }, flag: true, items: [{ t: 'eins' }, { t: 'two' }] });
  assert.deepEqual(copy.overEnglish(base, undefined), base);
  assert.deepEqual(copy.overEnglish(base, 'nonsense'), base);
  // The English source itself is never changed.
  assert.equal(base.a, 'A');

  // A partial translation of the real copy: every key the English copy has is still there.
  const partial = copy.overEnglish(copy.en, { hero: { title: ['Eins', 'Zwei'] }, nav: { themes: 'Designs' } });
  assert.deepEqual(partial.hero.title, ['Eins', 'Zwei']);
  assert.equal(partial.nav.themes, 'Designs');
  assert.equal(partial.nav.pricing, copy.en.nav.pricing);
  assert.deepEqual(structure(partial), structure(copy.en));
});

function structure(value) {
  if (Array.isArray(value)) return value.map(structure);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map((key) => [key, structure(value[key])]));
  return typeof value === 'string' ? { string: placeholders(value) } : typeof value;
}

function mismatches(expected, actual, path = '') {
  const out = [];
  if (Array.isArray(expected)) {
    if (!Array.isArray(actual)) return [`${path}: expected an array`];
    if (actual.length !== expected.length) return [`${path}: expected ${expected.length} items, got ${actual.length}`];
    expected.forEach((item, index) => out.push(...mismatches(item, actual[index], `${path}[${index}]`)));
    return out;
  }
  if (expected && typeof expected === 'object') {
    if (!actual || typeof actual !== 'object' || Array.isArray(actual)) return [`${path}: expected an object`];
    for (const key of Object.keys(expected)) {
      if (!Object.hasOwn(actual, key)) out.push(`${path}.${key}: missing`);
      else out.push(...mismatches(expected[key], actual[key], `${path}.${key}`));
    }
    for (const key of Object.keys(actual)) if (!Object.hasOwn(expected, key)) out.push(`${path}.${key}: not in the English copy`);
    return out;
  }
  if (typeof actual !== typeof expected) return [`${path}: expected a ${typeof expected}, got ${typeof actual}`];
  if (typeof expected === 'string') {
    if (!actual.trim()) out.push(`${path}: empty`);
    if (placeholders(actual).join() !== placeholders(expected).join()) out.push(`${path}: placeholders {${placeholders(actual).join('}, {')}} instead of {${placeholders(expected).join('}, {')}}`);
    if (DASHES.test(actual)) out.push(`${path}: contains an em or en dash`);
  }
  return out;
}

test('every translation file has exactly the English key structure, array lengths and placeholders, no dashes and the English Mojang notice', async (t) => {
  const files = (await readdir(HOME_DIR)).filter((name) => /^copy-.+\.js$/.test(name)).sort();
  t.diagnostic(`${files.length} translation file(s) present: ${files.join(', ') || 'none yet'}`);
  // Polish, kept in copy.js, follows the same contract.
  const raw = await read('content/home/copy.js');
  assert.doesNotMatch(raw, DASHES);
  assert.deepEqual(mismatches(copy.en, await copy.homeCopy('pl')), []);
  assert.deepEqual(mismatches(copy.en, copy.en), []);

  for (const name of files) {
    const code = /^copy-([a-z]{2})\.js$/.exec(name)?.[1];
    assert.ok(code && copy.HOME_COPY_FILE_LANGS.includes(code), `${name} is not one of the 17 translation languages`);
    const source = await readFile(new URL(name, HOME_DIR), 'utf8');
    assert.doesNotMatch(source, DASHES, `${name} contains an em or en dash`);
    const translation = (await import(new URL(name, HOME_DIR).href)).default;
    assert.ok(translation && typeof translation === 'object', `${name} has an export default object`);
    assert.deepEqual(mismatches(copy.en, translation), [], name);
    assert.equal(translation.footer.mojang, copy.MOJANG, `${name} quotes Mojang's notice in English`);
    // The loader serves the file itself, not English.
    const served = await copy.homeCopy(code);
    assert.deepEqual(served, translation, `${name} is what homeCopy("${code}") serves`);
  }
});

test('the homepage header offers all 19 languages in a select that saves qs_lang and re-renders', async () => {
  const header = await read('components/Header.js');
  assert.doesNotMatch(header, /LanguageToggle/);
  assert.equal(header.match(/<LanguageSelect value=\{lang\} label=\{copy\.language\} \/>/g)?.length, 2, 'desktop header and mobile menu');
  // The dashboard keeps its EN / PL toggle.
  assert.match(await read('components/HeaderDash.js'), /<LanguageToggle value=\{t\.lang\}/);

  const refreshed = [];
  const picked = [];
  const globals = { document: { cookie: '' }, window: { location: { protocol: 'https:' } } };
  const { default: LanguageSelect } = await load('components/home/LanguageSelect.js', {
    jsx: true,
    globals,
    mocks: {
      'react/jsx-runtime': jsxRuntime(),
      react: { useState: (initial) => [initial, (value) => picked.push(value)], useTransition: () => [false, (fn) => fn()] },
      'next/navigation': { useRouter: () => ({ refresh: () => refreshed.push(true) }) },
      '@/components/dash/ui': { focusRing: '' },
    },
  });
  const tree = LanguageSelect({ value: 'pl', label: 'Język' });
  const found = { select: [], option: [], span: [] };
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== 'object') return;
    if (found[node.type]) found[node.type].push(node);
    walk(node.props?.children);
  };
  walk(tree);
  assert.equal(tree.type, 'label', 'the select has a label');
  assert.equal(found.span[0].props.children, 'Język');
  assert.equal(found.select.length, 1);
  const select = found.select[0];
  assert.equal(select.props.value, 'pl');
  assert.match(select.props.className, /max-w-\[8\.5rem\]/, 'a long language name never widens a 320px phone');
  assert.match(select.props.className, /rounded-lg/);
  assert.match(select.props.className, /ring-1/);
  assert.deepEqual(found.option.map((option) => option.props.value), [...LOCALE_CODES]);
  assert.deepEqual(found.option.map((option) => option.props.children), [...LOCALES].map((locale) => locale.label));

  select.props.onChange({ target: { value: 'pl' } });
  select.props.onChange({ target: { value: 'xx' } });
  assert.equal(globals.document.cookie, '', 'the current or an unknown language saves nothing');
  select.props.onChange({ target: { value: 'de' } });
  assert.match(globals.document.cookie, /^qs_lang=de; Path=\/; Max-Age=31536000; SameSite=Lax; Secure$/);
  assert.deepEqual(picked, ['de']);
  assert.equal(refreshed.length, 1);
});

test('the dashboard toggle offers only English and Polish', async () => {
  const { default: LanguageToggle } = await load('components/home/LanguageToggle.js', {
    jsx: true,
    mocks: {
      'react/jsx-runtime': jsxRuntime(),
      react: { useState: (initial) => [initial, () => {}], useTransition: () => [false, (fn) => fn()] },
      'next/navigation': { useRouter: () => ({ refresh: () => {} }) },
      '@/components/dash/ui': { focusRing: '' },
    },
  });
  const tree = LanguageToggle({ value: 'en', label: 'Dashboard language' });
  const children = [tree.props.children].flat(Infinity).filter(Boolean);
  assert.deepEqual(children.map((button) => button.props.lang), ['en', 'pl']);
});

test('the themes section counts in the page\'s language', async () => {
  const themes = await read('components/home/Themes.js');
  const calls = themes.match(/plural\([^)]*\)/g) ?? [];
  assert.ok(calls.length >= 3);
  for (const call of calls) assert.match(call, /, lang\)$/, call);
  assert.match(await read('components/home/Home.js'), /<Themes [^>]*lang=\{lang\}/);
});
