import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';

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

// Every literal the dashboard passes to t(), t.n() or msg(), with the file it is in.
async function keys() {
  const all = await files('');
  const single = new Map();
  const plural = new Map();
  for (const file of all) {
    const source = await readFile(new URL(file, SRC), 'utf8');
    if (!/\buseT\b|\bgetT\b|\bmsg\(/.test(source)) continue;
    for (const match of source.matchAll(new RegExp(String.raw`(?<![\w.$])(?:t|msg)\(\s*${STRING}`, 'g'))) single.set(literal(match[1]), file);
    for (const match of source.matchAll(new RegExp(String.raw`(?<![\w.$])t\.n\(\s*[^,()]+(?:\([^()]*\))?[^,()]*,\s*${STRING}\s*,\s*${STRING}`, 'g'))) plural.set(literal(match[1]), file);
  }
  return { single, plural };
}

const placeholders = (text) => [...String(text).matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
const DASHES = /[–—]/;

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
  assert.equal(createT('de', messages)('Sold out'), 'Sold out');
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

test('the dashboard menu switches the language in place: it saves qs_lang for a year and re-renders without signing out', async () => {
  const header = await readFile(new URL('../src/components/HeaderDash.js', import.meta.url), 'utf8');
  assert.match(header, /<LanguageToggle value=\{t\.lang\} label=\{t\("Dashboard language"\)\}/);

  const refreshed = [];
  const picked = [];
  const globals = { document: { cookie: '' }, window: { location: { protocol: 'https:' } } };
  const { default: LanguageToggle } = await load('components/home/LanguageToggle.js', {
    jsx: true,
    globals,
    mocks: {
      'react/jsx-runtime': jsxRuntime(),
      react: { useState: (initial) => [initial, (value) => picked.push(value)], useTransition: () => [false, (fn) => fn()] },
      'next/navigation': { useRouter: () => ({ refresh: () => refreshed.push(true) }) },
      '@/components/dash/ui': { focusRing: '' },
    },
  });
  const tree = LanguageToggle({ value: 'en', label: 'Dashboard language' });
  const buttons = [];
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== 'object') return;
    if (node.type === 'button') buttons.push(node);
    walk(node.props?.children);
  };
  walk(tree);
  const pl = buttons.find((button) => button.props['aria-checked'] === false);
  pl.props.onClick();
  assert.match(globals.document.cookie, /^qs_lang=pl; Path=\/; Max-Age=31536000; SameSite=Lax; Secure$/);
  assert.deepEqual(picked, ['pl']);
  assert.equal(refreshed.length, 1, 'a refresh re-renders the server components in the new language, the session stays');
});
