import assert from 'node:assert/strict';
import { test } from 'node:test';

import { load } from './helpers/load.mjs';

// Every translated docs language, checked against the English docs and the code. The languages come
// from DOCS_LANGS; DOCS_ONLY=de,fr narrows a run to some of them while a translation is being written.
const BLOCKS = new Set(['p', 'note', 'code', 'steps', 'list', 'heading', 'table']);
const DASHES = /[‒–—―]/;
const DOMAINS_ON = { CUSTOM_DOMAIN_PROXY_SECRET: 'x'.repeat(40) };
// The number format each translation uses, the same one its store messages use.
const DOCS_NUMBER_LOCALE = {
  pl: 'pl-PL', de: 'de-DE', fr: 'fr-FR', es: 'es-ES', it: 'it-IT', pt: 'pt-BR', nl: 'nl-NL', sv: 'sv-SE', nb: 'nb-NO',
  da: 'da-DK', fi: 'fi-FI', cs: 'cs-CZ', sk: 'sk-SK', hu: 'hu-HU', ro: 'ro-RO', tr: 'tr-TR', uk: 'uk-UA', ja: 'ja-JP',
};
// Text that has to be in the language's own script, not left in English.
const SCRIPT = { ja: /[぀-ヿ一-鿿]/, uk: /[Ѐ-ӿ]/ };

const strings = (block) => [block.text, ...(block.items ?? []), ...(block.columns ?? []), ...(block.rows ?? []).flat()].filter((value) => typeof value === 'string');
const articleStrings = (article) => [article.section, article.title, article.summary, ...article.blocks.flatMap(strings)];

async function languages() {
  const { DOCS_LANGS } = await load('lib/docs-lang.js');
  const only = (process.env.DOCS_ONLY ?? '').split(',').map((code) => code.trim()).filter(Boolean);
  return only.length ? only : DOCS_LANGS.filter((code) => code !== 'en');
}

async function translation(code, env = {}) {
  const mod = await load(`content/docs-${code}.js`, { env });
  const up = code.toUpperCase();
  return {
    docs: mod[`DOCS_${up}`],
    currencies: mod[`CURRENCY_NAMES_${up}`],
    languages: mod[`LANGUAGE_NAMES_${up}`],
    variables: mod[`VARIABLE_DESCRIPTIONS_${up}`],
  };
}

test('every docs language has the English articles, in the same order and with the same blocks', async () => {
  for (const code of await languages()) {
    for (const env of [{}, DOMAINS_ON]) {
      const { DOCS: en } = await load('content/docs.js', { env });
      const { docs } = await translation(code, env);
      assert.ok(Array.isArray(docs), `${code}: exports DOCS_${code.toUpperCase()}`);
      assert.deepEqual([...docs.map((article) => article.slug)], [...en.map((article) => article.slug)], `${code}: slugs`);
      const sections = new Map();
      en.forEach((article, i) => {
        const other = docs[i];
        if (!sections.has(article.section)) sections.set(article.section, other.section);
        assert.equal(other.section, sections.get(article.section), `${code} ${article.slug}: one name per section`);
        assert.equal(other.blocks.length, article.blocks.length, `${code} ${article.slug}: block count`);
        article.blocks.forEach((block, j) => {
          const twin = other.blocks[j];
          assert.equal(twin.type, block.type, `${code} ${article.slug} block ${j}`);
          assert.equal(twin.items?.length, block.items?.length, `${code} ${article.slug} block ${j} items`);
          assert.equal(twin.rows?.length, block.rows?.length, `${code} ${article.slug} block ${j} rows`);
          assert.equal(twin.columns?.length, block.columns?.length, `${code} ${article.slug} block ${j} columns`);
        });
      });
      assert.equal(new Set(sections.values()).size, sections.size, `${code}: section names are distinct`);
    }
  }
});

test('every docs language uses only blocks the shell renders, plain hyphens and links to existing articles', async () => {
  const { DOCS_LINK } = await load('lib/docs-lang.js');
  for (const code of await languages()) {
    for (const env of [{}, DOMAINS_ON]) {
      const { docs } = await translation(code, env);
      const slugs = new Set(docs.map((article) => article.slug));
      for (const article of docs) {
        for (const key of ['section', 'title', 'summary']) assert.ok(typeof article[key] === 'string' && article[key].trim(), `${code} ${article.slug} ${key}`);
        for (const block of article.blocks) {
          assert.ok(BLOCKS.has(block.type), `${code} ${article.slug}: ${block.type}`);
          if (block.type === 'table') {
            for (const row of block.rows) assert.equal(row.length, block.columns.length, `${code} ${article.slug}: ${row[0]}`);
          } else if (block.type === 'steps' || block.type === 'list') {
            assert.ok(block.items.every((item) => typeof item === 'string' && item.trim()), `${code} ${article.slug}`);
          } else {
            assert.ok(typeof block.text === 'string' && block.text.trim(), `${code} ${article.slug}: ${block.type}`);
          }
        }
        for (const text of articleStrings(article)) {
          assert.doesNotMatch(text, DASHES, `${code} ${article.slug}: ${text}`);
          for (const [, label, slug] of text.matchAll(DOCS_LINK)) {
            assert.ok(label.trim(), `${code} ${article.slug}: empty link label`);
            assert.ok(slugs.has(slug), `${code} ${article.slug} links to #${slug}`);
          }
          for (const [, slug] of text.replace(DOCS_LINK, '').matchAll(/(?:\/docs#|\(#)([a-z0-9-]+)/g)) assert.ok(slugs.has(slug), `${code} ${article.slug} links to #${slug}`);
        }
      }
    }
  }
});

test('every docs language is written in that language', async () => {
  const { DOCS: en } = await load('content/docs.js', { env: DOMAINS_ON });
  for (const code of await languages()) {
    const { docs } = await translation(code, DOMAINS_ON);
    let sameTitles = 0;
    en.forEach((article, i) => {
      const other = docs[i];
      assert.notEqual(other.section, article.section, `${code} ${article.slug} section`);
      assert.notEqual(other.summary, article.summary, `${code} ${article.slug} summary`);
      if (other.title === article.title) sameTitles += 1;
      if (SCRIPT[code]) assert.match(other.summary, SCRIPT[code], `${code} ${article.slug} summary script`);
    });
    assert.ok(sameTitles <= Math.ceil(en.length * 0.15), `${code}: ${sameTitles} titles left in English`);
  }
});

test('every docs language names every currency, store language and command variable', async () => {
  const { CURRENCIES } = await load('lib/currencies.js');
  const { LOCALES } = await load('lib/locales.js');
  const { COMMAND_VARIABLES } = await load('lib/product-commands.js');
  for (const code of await languages()) {
    const names = await translation(code);
    for (const currency of CURRENCIES) assert.ok(names.currencies?.[currency.code], `${code} currency ${currency.code}`);
    for (const locale of LOCALES) assert.ok(names.languages?.[locale.code], `${code} language ${locale.code}`);
    for (const variable of COMMAND_VARIABLES) assert.ok(names.variables?.[variable.name], `${code} variable ${variable.name}`);
  }
});

test('every docs language states the limits, prices and fees the code has', async () => {
  const input = await load('lib/product-input.js');
  const promo = await load('lib/promo-code-form.js');
  const { planCatalog } = await load('lib/plans.js');
  const { COMMAND_VARIABLES } = await load('lib/product-commands.js');
  const { CURRENCIES, formatMoney, minimumOrder } = await load('lib/currencies.js');
  for (const code of await languages()) {
    const { docs, languages: names } = await translation(code);
    const text = JSON.stringify(docs);
    const has = (value, what) => assert.ok(text.includes(String(value)), `${code}: ${what} (${value})`);
    has(input.PRODUCT_LIMITS.commands, 'command limit');
    has(input.PRODUCT_LIMITS.action, 'command length limit');
    has(input.PRODUCT_LIMITS.name, 'product name limit');
    has(promo.MAX_USAGE_LIMIT.toLocaleString(DOCS_NUMBER_LOCALE[code]), 'promo use limit in the local number format');
    has(promo.MAX_CODE_LENGTH, 'promo code length');
    has(planCatalog().BASIC.maxShops, 'Free shop limit');
    for (const variable of COMMAND_VARIABLES) has(`{${variable.name}}`, 'command variable');
    for (const name of Object.values(names)) has(name, 'store language name');
    for (const currency of CURRENCIES) {
      has(currency.code, 'currency');
      has(formatMoney(minimumOrder(currency.code), currency.code), `minimum order in ${currency.code}`);
    }
    has('49 PLN / €12 / $12', 'Pro prices');
    has('119 PLN / €29 / $29', 'Network prices');
    has('5%', 'Free fee');
    has('1.5%', 'Pro fee');
    // The dashboard speaks this language too, so its labels are quoted as it shows them.
    const { default: messages } = await load(`content/i18n/${code}/index.js`);
    for (const label of ['Mark as delivered', 'Load older orders', 'Save changes', 'Connect Stripe']) has(messages[label], 'dashboard label');
    has('<order id>~<part>', 'order part');
    const themes = JSON.stringify(docs.find((article) => article.slug === 'themes'));
    for (const theme of ['Forge', 'Nebula', 'Obsidian', 'Prism', 'Realm']) assert.ok(themes.includes(theme), `${code}: theme ${theme}`);
    assert.doesNotMatch(text, /apiBaseUrl are|Basic plan|0% fees/, code);
  }
});

test('every docs language has its own docs chrome', async () => {
  const { DOCS_UI } = await load('lib/docs-lang.js');
  const keys = Object.keys(DOCS_UI.en).sort();
  for (const code of await languages()) {
    if (process.env.DOCS_ONLY) continue;
    assert.deepEqual([...Object.keys(DOCS_UI[code] ?? {})].sort(), [...keys], `${code}: chrome keys`);
    for (const [key, value] of Object.entries(DOCS_UI[code])) {
      assert.ok(value.trim(), `${code} ${key}`);
      assert.doesNotMatch(value, DASHES, `${code} ${key}`);
    }
    assert.match(DOCS_UI[code].noMatch, /\{query\}/, `${code}: noMatch keeps {query}`);
  }
});
