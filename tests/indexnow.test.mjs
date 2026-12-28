import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { platformUrls, readKey, SITE, SITEMAP, submission } from '../scripts/indexnow.mjs';
import { load } from './helpers/load.mjs';

test('the IndexNow key is a 32 character hex file in public/ that holds its own name', async () => {
  assert.match(await readKey(), /^[0-9a-f]{32}$/);
});

test('IndexNow gets every page of the platform sitemap and no customer store', async () => {
  const { platformSitemapEntries } = await load('lib/platform-sitemap-pages.js');
  const { urlsetXml } = await load('lib/sitemap-xml.js');
  const entries = platformSitemapEntries(SITE);
  const stores = [{ url: `${SITE}/shop/shop_alpha` }, { url: `${SITE}/shop/shop_alpha/products/vip-1` }, { url: 'https://store.example.com/' }];
  const urls = platformUrls(urlsetXml([...entries, ...stores]));
  assert.deepEqual(urls, Array.from(entries, (entry) => entry.url));
  assert.equal(SITEMAP, `${SITE}/sitemaps/platform.xml`);
  assert.deepEqual(submission('k', urls), { host: 'quickshop.kotelek.dev', key: 'k', keyLocation: `${SITE}/k.txt`, urlList: urls });
});

test('IndexNow only runs by hand, never during a build or an install', async () => {
  const { scripts } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(scripts.indexnow, 'node scripts/indexnow.mjs');
  for (const [name, command] of Object.entries(scripts)) if (name !== 'indexnow') assert.doesNotMatch(command, /indexnow/, name);
});
