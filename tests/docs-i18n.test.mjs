import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { load } from './helpers/load.mjs';

const BLOCKS = new Set(['p', 'note', 'code', 'steps', 'list', 'heading', 'table']);
const DASHES = /[‒–—―]/;
const DOMAINS_ON = { CUSTOM_DOMAIN_PROXY_SECRET: 'x'.repeat(40) };

async function both(env = {}) {
  const { DOCS } = await load('content/docs.js', { env });
  const { DOCS_PL } = await load('content/docs-pl.js', { env });
  return { en: DOCS, pl: DOCS_PL };
}

const source = (path) => readFile(new URL(`../src/${path}`, import.meta.url), 'utf8');
const strings = (block) => [block.text, ...(block.items ?? []), ...(block.columns ?? []), ...(block.rows ?? []).flat()].filter((value) => typeof value === 'string');
const articleStrings = (article) => [article.section, article.title, article.summary, ...article.blocks.flatMap(strings)];

test('both languages have the same articles, in the same order and with the same blocks', async () => {
  for (const env of [{}, DOMAINS_ON]) {
    const { en, pl } = await both(env);
    assert.deepEqual([...pl.map((article) => article.slug)], [...en.map((article) => article.slug)]);
    const sections = new Map();
    en.forEach((article, i) => {
      const other = pl[i];
      if (!sections.has(article.section)) sections.set(article.section, other.section);
      assert.equal(other.section, sections.get(article.section), `${article.slug}: one Polish name per section`);
      assert.equal(other.blocks.length, article.blocks.length, `${article.slug}: block count`);
      article.blocks.forEach((block, j) => {
        const twin = other.blocks[j];
        assert.equal(twin.type, block.type, `${article.slug} block ${j}`);
        assert.equal(twin.items?.length, block.items?.length, `${article.slug} block ${j} items`);
        assert.equal(twin.rows?.length, block.rows?.length, `${article.slug} block ${j} rows`);
        assert.equal(twin.columns?.length, block.columns?.length, `${article.slug} block ${j} columns`);
      });
    });
    assert.equal(new Set(sections.values()).size, sections.size, 'Polish section names are distinct');
  }
});

test('every docs article in both languages uses only blocks the docs shell can render', async () => {
  for (const env of [{}, DOMAINS_ON]) {
    for (const docs of Object.values(await both(env))) {
      assert.equal(new Set(docs.map((article) => article.slug)).size, docs.length);
      for (const article of docs) {
        assert.match(article.slug, /^[a-z0-9-]+$/, article.slug);
        for (const key of ['section', 'title', 'summary']) assert.ok(typeof article[key] === 'string' && article[key], `${article.slug} ${key}`);
        for (const block of article.blocks) {
          assert.ok(BLOCKS.has(block.type), `${article.slug}: ${block.type}`);
          if (block.type === 'table') {
            assert.ok(block.columns.length > 1 && block.rows.length > 0, article.slug);
            for (const row of block.rows) assert.equal(row.length, block.columns.length, `${article.slug}: ${row[0]}`);
          } else if (block.type === 'steps' || block.type === 'list') {
            assert.ok(block.items.length > 0 && block.items.every((item) => typeof item === 'string' && item), article.slug);
          } else {
            assert.ok(typeof block.text === 'string' && block.text, `${article.slug}: ${block.type}`);
          }
        }
      }
    }
  }
  const shell = await source('components/docs/DocsShell.js');
  for (const type of BLOCKS) if (type !== 'p') assert.match(shell, new RegExp(`case "${type}":`), type);
});

test('the docs, their chrome and the docs page use plain hyphens only', async () => {
  const { DOCS_UI } = await load('lib/docs-lang.js');
  for (const env of [{}, DOMAINS_ON]) {
    for (const docs of Object.values(await both(env))) {
      for (const article of docs) for (const text of articleStrings(article)) assert.doesNotMatch(text, DASHES, `${article.slug}: ${text}`);
    }
  }
  for (const value of Object.values(DOCS_UI).flatMap(Object.values)) assert.doesNotMatch(value, DASHES, value);
  for (const path of ['content/docs.js', 'content/docs-pl.js', 'lib/docs-lang.js', 'app/docs/page.js', 'components/docs/DocsShell.js']) {
    assert.doesNotMatch(await source(path), DASHES, path);
  }
});

test('every #slug link in the docs opens an existing article', async () => {
  const { DOCS_LINK } = await load('lib/docs-lang.js');
  let links = 0;
  for (const env of [{}, DOMAINS_ON]) {
    for (const [lang, docs] of Object.entries(await both(env))) {
      const slugs = new Set(docs.map((article) => article.slug));
      for (const article of docs) {
        for (const text of articleStrings(article)) {
          for (const [, label, slug] of text.matchAll(DOCS_LINK)) {
            links += 1;
            assert.ok(label.trim(), `${lang} ${article.slug}: empty link label`);
            assert.ok(slugs.has(slug), `${lang} ${article.slug} links to #${slug}`);
          }
          const bare = text.replace(DOCS_LINK, '');
          for (const [, slug] of bare.matchAll(/(?:\/docs#|\(#)([a-z0-9-]+)/g)) assert.ok(slugs.has(slug), `${lang} ${article.slug} links to #${slug}`);
        }
      }
    }
  }
  assert.ok(links > 0, 'the docs link between articles');
});

test('the docs language comes from ?lang=, then the saved cookie, then the browser, then English', async () => {
  const { pickDocsLang, docsLangFromHeader, DOCS_LANGS, DOCS_LANG_COOKIE } = await load('lib/docs-lang.js');
  const { HOME_LANG_COOKIE } = await load('lib/home-lang.js');
  const { LOCALE_CODES } = await load('lib/locales.js');
  assert.equal(DOCS_LANG_COOKIE, HOME_LANG_COOKIE);
  assert.deepEqual([...DOCS_LANGS], [...LOCALE_CODES], 'the docs speak every store language');
  assert.equal(pickDocsLang({ query: 'pl', cookie: 'en' }), 'pl');
  assert.equal(pickDocsLang({ query: 'en', cookie: 'pl' }), 'en');
  assert.equal(pickDocsLang({ query: ['PL', 'en'] }), 'pl');
  assert.equal(pickDocsLang({ query: 'de', cookie: 'pl' }), 'de');
  assert.equal(pickDocsLang({ query: 'xx', cookie: 'ja' }), 'ja', 'an unknown ?lang= falls back to the saved one');
  assert.equal(pickDocsLang({ cookie: 'pl' }), 'pl');
  assert.equal(pickDocsLang({ cookie: 'de' }), 'de');
  assert.equal(pickDocsLang({ cookie: 'xx', acceptLanguage: 'fr-CA,fr;q=0.9,en;q=0.8' }), 'fr');
  assert.equal(pickDocsLang({ cookie: 'it', acceptLanguage: 'fr' }), 'it', 'a saved choice beats the browser');
  assert.equal(pickDocsLang({ acceptLanguage: 'zh-CN,zh;q=0.9' }), 'en');
  assert.equal(pickDocsLang({}), 'en');
  assert.equal(pickDocsLang(), 'en');
  assert.equal(docsLangFromHeader('en;q=0.5, pt-BR'), 'pt');
  assert.equal(docsLangFromHeader('no, en;q=0.4'), 'nb');
  assert.equal(docsLangFromHeader('de;q=0, sv;q=0.2'), 'sv');
  assert.equal(docsLangFromHeader(null), null);

  const page = await source('app/docs/page.js');
  assert.match(page, /await Promise\.all\(\[searchParams, cookies\(\), headers\(\)\]\)/);
  assert.match(page, /generateMetadata/);
  for (const lang of LOCALE_CODES) {
    const name = lang === 'en' ? 'DOCS' : `DOCS_${lang.toUpperCase()}`;
    assert.match(page, new RegExp(`\\b${lang}: \\(\\) => import\\("@/content/docs${lang === 'en' ? '' : `-${lang}`}"\\)\\.then\\(\\(m\\) => m\\.${name}\\)`), `${lang} loads its own module`);
  }
});

test('the docs chrome is translated and the shell keeps the open article when the language changes', async () => {
  const { DOCS_UI } = await load('lib/docs-lang.js');
  assert.deepEqual([...Object.keys(DOCS_UI.pl)].sort(), [...Object.keys(DOCS_UI.en)].sort());
  for (const [key, value] of Object.entries(DOCS_UI.pl)) {
    assert.ok(value, key);
    if (key !== 'menu') assert.notEqual(value, DOCS_UI.en[key], `${key} is translated`);
  }
  const shell = await source('components/docs/DocsShell.js');
  assert.match(shell, /<div lang=\{htmlLang\(lang\)\}/);
  // The shared picker lists every language, saves the choice and keeps the open article.
  assert.match(shell, /<LanguagePicker value=\{lang\} label=\{ui\.language\}/);
  const picker = await source('components/i18n/LanguagePicker.js');
  assert.match(picker, /url\.searchParams\.delete\("lang"\)/);
  assert.match(picker, /\$\{url\.pathname\}\$\{url\.search\}\$\{url\.hash\}/);
  assert.match(picker, /saveLang\(lang\)/);
  for (const english of ['Back to site', 'Search docs', '>Previous<', '>Next<', '"Close"', 'No pages match', 'Copyright &copy;']) {
    assert.ok(!shell.includes(english), `${english} comes from DOCS_UI`);
  }
});

test('the Polish docs are written in Polish', async () => {
  const { en, pl } = await both(DOMAINS_ON);
  en.forEach((article, i) => {
    const other = pl[i];
    assert.notEqual(other.section, article.section, `${article.slug} section`);
    assert.notEqual(other.summary, article.summary, `${article.slug} summary`);
    if (article.slug !== 'look') assert.notEqual(other.title, article.title, `${article.slug} title`);
  });
  const { CURRENCIES } = await load('lib/currencies.js');
  const { LOCALES } = await load('lib/locales.js');
  const { COMMAND_VARIABLES } = await load('lib/product-commands.js');
  const names = await load('content/docs-pl.js');
  for (const currency of CURRENCIES) assert.ok(names.CURRENCY_NAMES_PL[currency.code], currency.code);
  for (const locale of LOCALES) assert.ok(names.LANGUAGE_NAMES_PL[locale.code], locale.code);
  for (const variable of COMMAND_VARIABLES) assert.ok(names.VARIABLE_DESCRIPTIONS_PL[variable.name], variable.name);
});

test('the Polish docs state the same limits and prices as the code', async () => {
  const { pl } = await both();
  const text = JSON.stringify(pl);
  const input = await load('lib/product-input.js');
  const promo = await load('lib/promo-code-form.js');
  const { planCatalog } = await load('lib/plans.js');
  const { COMMAND_VARIABLES } = await load('lib/product-commands.js');
  const { CURRENCIES, formatMoney, minimumOrder } = await load('lib/currencies.js');
  const { LANGUAGE_NAMES_PL } = await load('content/docs-pl.js');

  assert.ok(text.includes(`Do ${input.PRODUCT_LIMITS.commands} komend, łącznie ${input.PRODUCT_LIMITS.action} znaków`));
  assert.ok(text.includes(`do ${input.PRODUCT_LIMITS.name} znaków`));
  assert.ok(text.includes(`od 1 do ${promo.MAX_USAGE_LIMIT.toLocaleString('pl-PL')}`));
  assert.ok(text.includes(`Do ${promo.MAX_CODE_LENGTH} znaków`));
  const plans = planCatalog();
  assert.ok(text.includes(`Free obejmuje ${plans.BASIC.maxShops} twój sklep, Pro do ${plans.PRO.maxShops} twoich sklepów`));
  assert.ok(text.includes(`${plans.PRO.limits.activeProductsPerShop} widocznych produktów na sklep`));
  assert.ok(text.includes(`${plans.NETWORK.limits.teamMembers} członków zespołu na sklep`));
  assert.ok(text.includes('Przejście na mniejszy plan niczego nie usuwa'));
  assert.ok(text.includes('Co obejmuje każdy plan'));
  for (const variable of COMMAND_VARIABLES) assert.ok(text.includes(`{${variable.name}}`), variable.name);
  for (const name of Object.values(LANGUAGE_NAMES_PL)) assert.ok(text.includes(name), name);
  for (const currency of CURRENCIES) {
    assert.ok(text.includes(currency.code), currency.code);
    assert.ok(text.includes(formatMoney(minimumOrder(currency.code), currency.code)), `minimum ${currency.code}`);
  }
  assert.ok(text.includes('49 PLN / €12 / $12'), 'Pro prices');
  assert.ok(text.includes('119 PLN / €29 / $29'), 'Network prices');
  assert.match(text, /5%/);
  assert.match(text, /1\.5%/);
  assert.match(text, /Priorytetowe wsparcie/);
  const { PL_MESSAGES } = await load('content/i18n/pl/index.js');
  for (const label of ['Mark as delivered', 'Load older orders']) assert.ok(text.includes(PL_MESSAGES[label]), label);
  assert.match(text, /<order id>~<part>/);
  assert.match(text, /przenosi jego czekające zamówienia na nowy adres/);
  assert.doesNotMatch(text, /apiBaseUrl are|Basic plan|0% fees/);
});

test('both languages cover the topics sellers look for', async () => {
  const { en, pl } = await both(DOMAINS_ON);
  for (const docs of [en, pl]) {
    const slugs = new Set(docs.map((article) => article.slug));
    for (const slug of [
      'introduction',
      'create-a-shop',
      'themes',
      'look',
      'add-products',
      'storefront',
      'connect-stripe',
      'payment-methods',
      'fees-and-payouts',
      'platforms',
      'install-plugin',
      'server-modes',
      'delivery',
      'refunds-disputes',
      'orders',
      'plans',
      'custom-domain',
      'team',
      'analytics',
      'import',
      'troubleshooting',
    ]) {
      assert.ok(slugs.has(slug), slug);
    }
  }
  const article = (docs, slug) => JSON.stringify(docs.find((a) => a.slug === slug));
  assert.match(article(en, 'platforms'), /BungeeCord and Waterfall networks/);
  assert.match(article(pl, 'platforms'), /Sieci BungeeCord i Waterfall/);
  assert.match(article(en, 'delivery'), /When the buyer is offline/);
  assert.match(article(pl, 'delivery'), /Gdy kupujący jest offline/);
  for (const theme of ['Forge', 'Nebula', 'Obsidian', 'Prism', 'Realm']) {
    assert.ok(article(en, 'themes').includes(theme), theme);
    assert.ok(article(pl, 'themes').includes(theme), theme);
  }
  assert.doesNotMatch(article(en, 'delivery'), /Exactly once/);
  assert.match(article(en, 'plugin-config'), /never replaces the running jar/);
  assert.match(article(pl, 'plugin-config'), /Nigdy nie podmienia działającego pliku JAR/);
});
