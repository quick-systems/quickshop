import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { load } from './helpers/load.mjs';

const BLOCKS = new Set(['p', 'note', 'code', 'steps', 'list', 'heading', 'table']);

const { DOCS } = await load('content/docs.js');
const text = JSON.stringify(DOCS);

test('every docs article has a unique slug and only blocks the docs shell can render', () => {
  const slugs = DOCS.map((article) => article.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const article of DOCS) {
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
});

test('the docs state the limits the code enforces', async () => {
  const input = await load('lib/product-input.js');
  const promo = await load('lib/promo-code-form.js');
  const { planCatalog } = await load('lib/plans.js');
  const { COMMAND_VARIABLES } = await load('lib/product-commands.js');
  const { LOCALES } = await load('lib/locales.js');
  const { CURRENCIES } = await load('lib/currencies.js');

  assert.match(text, new RegExp(`Up to ${input.PRODUCT_LIMITS.commands} commands, ${input.PRODUCT_LIMITS.action} characters`));
  assert.match(text, new RegExp(`up to ${input.PRODUCT_LIMITS.name} characters`));
  assert.match(text, new RegExp(`1 to ${promo.MAX_USAGE_LIMIT.toLocaleString('en-US')}`));
  assert.match(text, new RegExp(`Up to ${promo.MAX_CODE_LENGTH} characters`));
  const plans = planCatalog();
  assert.match(text, new RegExp(`Free includes ${plans.BASIC.maxShops} shop you own, Pro up to ${plans.PRO.maxShops}`));
  for (const fact of [
    `${plans.PRO.limits.activeProductsPerShop} visible products per shop`,
    `${plans.PRO.limits.teamMembers} team members per shop`,
    `${plans.NETWORK.limits.teamMembers} team members per shop`,
    'Stripe processing fees',
    'Moving to a smaller plan deletes nothing',
  ]) assert.ok(text.includes(fact), fact);
  assert.doesNotMatch(text, /up to 1 shops|1 shops/);
  for (const variable of COMMAND_VARIABLES) assert.ok(text.includes(`{${variable.name}}`), variable.name);
  for (const locale of LOCALES) assert.ok(text.includes(locale.english), locale.english);
  for (const currency of CURRENCIES) assert.ok(text.includes(currency.code), currency.code);
  assert.match(text, /5% platform fee/);
  const { CURRENCIES: list, formatMoney, minimumOrder } = await load('lib/currencies.js');
  for (const currency of list) assert.ok(text.includes(formatMoney(minimumOrder(currency.code), currency.code)), `minimum ${currency.code}`);
  assert.match(text, /Mark as delivered/);
  assert.match(text, /Load older orders/);
  assert.match(text, /<order id>~<part>/);
  assert.match(text, /moves its waiting orders to the new address/);
  assert.ok(text.includes('49 PLN / €12 / $12'), 'Pro prices');
  assert.ok(text.includes('119 PLN / €29 / $29'), 'Network prices');
  assert.match(text, /1\.5%/);
  assert.match(text, /Priority support/);
});

test('the docs do not promise what the code does not do', () => {
  assert.doesNotMatch(text, /apiBaseUrl are|check are apiKey, shopId and apiBaseUrl/, 'the plugin has no apiBaseUrl setting');
  assert.doesNotMatch(text, /pays for itself|break[- ]even|from \$\d+ a month in sales/i, 'Pro is sold on its merits');
  assert.doesNotMatch(text, /redeems? it in game/, 'vouchers are redeemed on the store page');
  assert.doesNotMatch(text, /at least 2\.00 in the shop's currency|Changing a mode's address affects new orders only|100 most recent orders/, 'old limits are gone');
  assert.match(text, /Start free and upgrade when you grow\./);
  assert.doesNotMatch(text, /Basic plan|Pro is billed in US dollars|0% fees/, 'old plan copy is gone');
});

test('docs articles open from the URL hash so they can be linked', async () => {
  const shell = await readFile(new URL('../src/components/docs/DocsShell.js', import.meta.url), 'utf8');
  assert.match(shell, /useSyncExternalStore\(subscribeHash, readHash, serverHash\)/);
  assert.match(shell, /window\.history\.pushState\(null, "", `#\$\{encodeURIComponent\(slug\)\}`\)/);
  for (const type of ['heading', 'list', 'table']) assert.match(shell, new RegExp(`case "${type}":`));
});
