import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { load } from './helpers/load.mjs';

const { DOCS } = await load('content/docs.js', { env: { NEXT_PUBLIC_PLATFORM_FEE_PERCENT: '5', NEXT_PUBLIC_PRO_PRICE_MONTHLY: '4.99' } });
const { IMPORT_DOC, SELLER_GUIDE_DOCS } = await load('content/seller-guide.js');
const slugs = new Set(DOCS.map((article) => article.slug));

async function sources(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = new URL(entry.name + (entry.isDirectory() ? '/' : ''), dir);
    if (entry.isDirectory()) out.push(...(await sources(path)));
    else if (entry.name.endsWith('.js')) out.push(path);
  }
  return out;
}

test('every docs link in the dashboard opens an existing article', async () => {
  const files = [...(await sources(new URL('../src/app/', import.meta.url))), ...(await sources(new URL('../src/components/', import.meta.url)))];
  const linked = new Set();
  for (const file of files) {
    const text = await readFile(file, 'utf8');
    for (const [, slug] of text.matchAll(/\/docs#([a-z0-9-]+)/g)) linked.add(slug);
    if (file.pathname.endsWith('/SellerGuideLinks.js')) for (const [, slug] of text.matchAll(/slug: "([a-z0-9-]+)"/g)) linked.add(slug);
  }
  for (const slug of ['import', 'payment-methods', 'healthy-stripe-account', 'disputes', 'minors-and-refunds', 'fraud', 'minecraft-rules', 'taxes']) {
    assert.ok(linked.has(slug), `${slug} is linked from the dashboard`);
  }
  for (const slug of linked) assert.ok(slugs.has(slug), `/docs#${slug} exists`);
});

test('the seller guide sticks to what it can stand behind', () => {
  const text = JSON.stringify([IMPORT_DOC, ...SELLER_GUIDE_DOCS]);
  assert.ok(!text.includes('—'), 'no em dashes');
  assert.match(text, /NOT AN OFFICIAL MINECRAFT PRODUCT\. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT/);
  assert.match(text, /pay-to-win/);
  assert.match(text, /not legal or tax advice/);
  assert.match(text, /PayPal/);
  assert.match(text, /paysafecard/);
  assert.match(text, /does not guarantee/);
  assert.doesNotMatch(text, /guarantees? (the )?liability shift|you (will|always) win/i);
  const guide = JSON.parse(JSON.stringify(DOCS)).filter((article) => article.section === 'Seller guide').map((article) => article.slug);
  assert.deepEqual(guide, ['healthy-stripe-account', 'disputes', 'minors-and-refunds', 'fraud', 'minecraft-rules', 'taxes']);
  assert.equal(DOCS[DOCS.findIndex((article) => article.slug === 'add-products') + 1].slug, 'import');
});
