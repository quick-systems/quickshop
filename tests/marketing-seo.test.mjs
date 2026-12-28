import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import { test } from 'node:test';

import { load } from './helpers/load.mjs';

const SRC = new URL('../src/', import.meta.url);
const read = (path) => readFile(new URL(path, SRC), 'utf8');
const plain = (value) => JSON.parse(JSON.stringify(value));

const { MARKETING_PAGE_LIST, LANDING_PAGES, BLOG_PAGES, breadcrumbsFor } = await load('content/marketing/pages.js');
const { POSTS } = await load('content/marketing/blog.js');
const seo = await load('lib/marketing-seo.js', { env: { NEXTAUTH_URL: 'https://quickshop.kotelek.dev' } });
const { MARKETING_PAGES } = await load('lib/marketing-pages.js');
const { planCatalog, PLAN_IDS, PLAN_CURRENCIES } = await load('lib/plans.js');
const { documentLang } = await load('lib/document-lang.js');

// The route folders this work added. Every page.js under them is a marketing page.
const MARKETING_ROOTS = ['minecraft-server-store', 'minecraft-donation-store', 'features', 'pricing', 'migrate', 'compare', 'blog', 'pl'];

async function pageFiles(dir, route) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const url = new URL(entry.name + (entry.isDirectory() ? '/' : ''), dir);
    if (entry.isDirectory()) out.push(...(await pageFiles(url, `${route}/${entry.name}`)));
    else if (entry.name === 'page.js') out.push({ url, route });
  }
  return out;
}

async function allPageFiles() {
  const files = [];
  for (const root of MARKETING_ROOTS) files.push(...(await pageFiles(new URL(`app/${root}/`, SRC), `/${root}`)));
  return files;
}

/** Every route the marketing page files serve, with [slug] expanded to the published posts. */
async function servedRoutes() {
  const routes = [];
  for (const { route } of await allPageFiles()) {
    if (route.endsWith('/[slug]')) routes.push(...POSTS.map((post) => route.replace('[slug]', post.slug)));
    else routes.push(route);
  }
  return routes.sort();
}

async function sourcesUnder(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const url = new URL(entry.name + (entry.isDirectory() ? '/' : ''), dir);
    if (entry.isDirectory()) out.push(...(await sourcesUnder(url)));
    else if (entry.name.endsWith('.js')) out.push(url);
  }
  return out;
}

async function newSources() {
  const files = (await allPageFiles()).map((file) => file.url);
  files.push(...(await sourcesUnder(new URL('components/marketing/', SRC))));
  files.push(...(await sourcesUnder(new URL('content/marketing/', SRC))));
  files.push(new URL('lib/marketing-seo.js', SRC), new URL('lib/marketing-pages.js', SRC));
  return files;
}

test('every marketing page has a unique title and description of a sensible length', () => {
  const titles = new Set();
  const descriptions = new Set();
  for (const page of MARKETING_PAGE_LIST) {
    const meta = seo.marketingMetadata(page);
    assert.ok(meta.title.absolute.length >= 20 && meta.title.absolute.length <= 110, `${page.path} title length ${meta.title.absolute.length}`);
    assert.ok(meta.description.length >= 70 && meta.description.length <= 200, `${page.path} description length ${meta.description.length}`);
    assert.ok(!titles.has(meta.title.absolute), `${page.path} title is unique`);
    assert.ok(!descriptions.has(meta.description), `${page.path} description is unique`);
    titles.add(meta.title.absolute);
    descriptions.add(meta.description);
    assert.equal(meta.alternates.canonical, page.path, `${page.path} is its own canonical`);
    assert.equal(meta.openGraph.url, page.path);
    assert.equal(meta.openGraph.title, meta.title.absolute);
    assert.equal(meta.twitter.title, meta.title.absolute);
    assert.ok(meta.openGraph.images.length > 0 && meta.twitter.images.length > 0);
  }
  assert.ok(MARKETING_PAGE_LIST.length >= 15, 'the full set of pages is registered');
});

test('the homepage and the marketing pages never share a title', async () => {
  const home = await read('app/page.js');
  const homeTitles = [...home.matchAll(/title: "([^"]+)"/g)].map((match) => match[1]);
  for (const page of MARKETING_PAGE_LIST) assert.ok(!homeTitles.includes(page.title), page.path);
});

test('hreflang alternates come in symmetric pairs with x-default on the English page', () => {
  const byPath = new Map(MARKETING_PAGE_LIST.map((page) => [page.path, page]));
  let pairs = 0;
  for (const page of MARKETING_PAGE_LIST) {
    const languages = seo.languageAlternates(page);
    if (!page.alternates) {
      assert.equal(languages, null, `${page.path} has no translation, so no hreflang`);
      continue;
    }
    assert.equal(languages[page.lang], page.path, `${page.path} lists itself`);
    for (const [lang, path] of Object.entries(page.alternates)) {
      const other = byPath.get(path);
      assert.ok(other, `${page.path} -> ${path} exists`);
      assert.equal(other.lang, lang, `${path} is in ${lang}`);
      assert.deepEqual(plain(seo.languageAlternates(other)), plain(languages), `${page.path} and ${path} list the same set`);
      pairs += 1;
    }
    assert.equal(languages['x-default'], languages.en, `${page.path} x-default is the English page`);
    const meta = seo.marketingMetadata(page);
    assert.deepEqual(plain(meta.alternates.languages), plain(languages));
  }
  assert.ok(pairs >= 4, 'the Polish pages and their English pairs');
});

test('JSON-LD parses, escapes markup and never carries a rating or review', () => {
  const nodes = [
    seo.organizationLd(),
    seo.websiteLd(),
    seo.softwareApplicationLd('en'),
    seo.softwareApplicationLd('pl'),
    ...MARKETING_PAGE_LIST.map((page) => seo.breadcrumbLd(breadcrumbsFor(page))),
    ...BLOG_PAGES.map((page) => seo.blogPostingLd(page)),
  ];
  const text = seo.jsonLdString(seo.ldGraph(...nodes));
  assert.ok(!/[<>]/.test(text), 'no raw angle brackets');
  const parsed = JSON.parse(text);
  assert.equal(parsed['@context'], 'https://schema.org');
  assert.equal(parsed['@graph'].length, nodes.length);
  for (const node of parsed['@graph'].slice(0, 2)) assert.deepEqual(node.alternateName, ['quickshop for Minecraft', 'quickshop Minecraft'], node['@type']);
  assert.doesNotMatch(text, /aggregateRating|ratingValue|"review"|reviewCount|ratingCount/i);
  assert.doesNotMatch(text, /customers|testimonial/i);

  const hostile = seo.jsonLdString({ name: '</script><script>alert(1)</script> &  ' });
  assert.ok(!hostile.includes('</script>'));
  assert.equal(JSON.parse(hostile).name, '</script><script>alert(1)</script> &  ');
});

test('the product offers are the real plan prices from plans.js', () => {
  const catalog = planCatalog();
  for (const lang of ['en', 'pl']) {
    const app = seo.softwareApplicationLd(lang);
    assert.equal(app['@type'], 'SoftwareApplication');
    assert.equal(app.offers.length, PLAN_IDS.length * PLAN_CURRENCIES.length);
    for (const offer of app.offers) {
      const plan = Object.values(catalog).find((entry) => entry.name === offer.name);
      assert.ok(plan, offer.name);
      assert.equal(Number(offer.price), plan.prices[offer.priceCurrency], `${offer.name} ${offer.priceCurrency}`);
      assert.match(offer.description, new RegExp(`${plan.feePercent}%`));
    }
  }
});

test('breadcrumbs lead from the home page to the page, through its parents', () => {
  const crumbs = breadcrumbsFor(MARKETING_PAGE_LIST.find((page) => page.path === '/features/custom-domains'));
  assert.deepEqual(plain(crumbs.map((crumb) => crumb.path)), ['/', '/features', '/features/custom-domains']);
  const post = breadcrumbsFor(BLOG_PAGES[0]);
  assert.deepEqual(plain(post.map((crumb) => crumb.path)), ['/', '/blog', BLOG_PAGES[0].path]);
  const ld = seo.breadcrumbLd(crumbs);
  assert.equal(ld.itemListElement[2].item, 'https://quickshop.kotelek.dev/features/custom-domains');
});

test('the blog lists every post and unknown slugs are a 404', async () => {
  const slugs = POSTS.map((post) => post.slug);
  assert.equal(new Set(slugs).size, slugs.length, 'slugs are unique');
  assert.ok(POSTS.length >= 4 && POSTS.length <= 6);
  assert.deepEqual(plain(BLOG_PAGES.map((page) => page.path)), plain(slugs.map((slug) => `/blog/${slug}`)));
  for (const post of POSTS) {
    assert.match(post.published, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(post.blocks.length >= 8, `${post.slug} has real content`);
    assert.ok(JSON.stringify(post.blocks).length > 2500, `${post.slug} is more than a stub`);
  }
  const index = await read('app/blog/page.js');
  assert.match(index, /POSTS\.map\(/, 'the index renders the whole POSTS list');
  const article = await read('app/blog/[slug]/page.js');
  assert.match(article, /export const dynamicParams = false/);
  assert.match(article, /generateStaticParams\(\)\s*{\s*return POSTS\.map/);
  assert.match(article, /notFound\(\)/);
  for (const page of BLOG_PAGES) {
    const ld = seo.blogPostingLd(page);
    assert.equal(ld['@type'], 'BlogPosting');
    assert.equal(ld.datePublished, page.published);
    assert.equal(ld.url, `https://quickshop.kotelek.dev${page.path}`);
  }
});

test('marketing-pages.js covers every new route, and nothing else', async () => {
  const listed = MARKETING_PAGES.map((page) => page.path).sort();
  assert.deepEqual(plain(listed), await servedRoutes());
  for (const page of MARKETING_PAGES) {
    assert.ok(['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never'].includes(page.changeFrequency), page.path);
    assert.ok(page.priority > 0 && page.priority <= 1, page.path);
    assert.match(page.lastModified, /^\d{4}-\d{2}-\d{2}$/);
    if (page.alternates) assert.equal(page.alternates.languages['x-default'], page.alternates.languages.en);
  }
});

test('every marketing page file exports its own registry metadata', async () => {
  for (const { url, route } of await allPageFiles()) {
    const source = await readFile(url, 'utf8');
    if (route.endsWith('/[slug]')) {
      assert.match(source, /export async function generateMetadata/);
      assert.match(source, /marketingMetadata\(found\.page\)/);
      continue;
    }
    const match = source.match(/marketingPage\("([^"]+)"\)/);
    assert.ok(match, `${route} reads its registry entry`);
    const page = LANDING_PAGES.find((entry) => entry.id === match[1]);
    assert.equal(page?.path, route, `${route} uses the entry for its own address`);
    assert.match(source, /export const metadata = marketingMetadata\(PAGE\)/, route);
    assert.equal((source.match(/<h1|<Hero\b/g) ?? []).length, 1, `${route} has one h1`);
  }
});

test('internal links on the marketing pages lead somewhere real', async () => {
  const pages = new Set(MARKETING_PAGE_LIST.map((page) => page.path));
  // The custom domain article is in the docs whenever custom domains are switched on, as in production.
  const docs = await load('content/docs.js', { env: { CUSTOM_DOMAIN_PROXY_SECRET: 'x'.repeat(64) } });
  const docSlugs = new Set(docs.DOCS.map((article) => article.slug));
  const known = new Set(['/', '/docs', '/app/new']);
  for (const url of await newSources()) {
    const source = await readFile(url, 'utf8');
    const hrefs = [
      ...[...source.matchAll(/\]\((\/[^)\s]*)\)/g)].map((match) => match[1]),
      ...[...source.matchAll(/href: "(\/[^"]*)"/g)].map((match) => match[1]),
      ...[...source.matchAll(/"(\/(?:blog|features|pl|compare)\/[a-z0-9-]+)"/g)].map((match) => match[1]),
    ];
    for (const href of hrefs) {
      const [path, hash] = href.split('#');
      const bare = path.split('?')[0];
      if (bare === '/docs' && hash) assert.ok(docSlugs.has(hash), `${url.pathname}: /docs#${hash} exists`);
      assert.ok(pages.has(bare) || known.has(bare), `${url.pathname}: ${href} is a page`);
    }
  }
});

test('the new content uses no em or en dashes', async () => {
  for (const url of await newSources()) {
    const text = await readFile(url, 'utf8');
    assert.ok(!/[–—]/.test(text), `${url.pathname} has no em or en dash`);
  }
  for (const doc of ['keyword-map.md', 'backlinks.md', 'owner-setup.md']) {
    const url = new URL(`../docs/seo/${doc}`, import.meta.url);
    if (!(await stat(url).catch(() => null))) continue;
    assert.ok(!/[–—]/.test(await readFile(url, 'utf8')), `docs/seo/${doc} has no em or en dash`);
  }
});

test('the Polish marketing pages declare <html lang="pl">', () => {
  assert.equal(documentLang({ pathname: '/pl/cennik' }), 'pl');
  assert.equal(documentLang({ pathname: '/pl/itemshop-minecraft' }), 'pl');
  assert.equal(documentLang({ pathname: '/pricing' }), 'en');
  assert.equal(documentLang({ pathname: '/plugins' }), 'en');
});

test('the dashboard, sign-in and admin pages tell search engines not to index them', async () => {
  for (const file of ['app/app/layout.js', 'app/auth/page.js', 'app/admin/page.js', 'app/admin/themes/page.js']) {
    const source = await readFile(new URL(file, SRC), 'utf8');
    assert.match(source, /robots: \{ index: false, follow: false/, file);
  }
});

test('the old Polish landing address redirects permanently to /pl/itemshop-minecraft, which is a marketing page', async () => {
  const config = await import('../next.config.mjs');
  const rule = (await config.default.redirects()).find((entry) => entry.source === '/pl/sklep-serwera-minecraft');
  assert.deepEqual(rule, { source: '/pl/sklep-serwera-minecraft', destination: '/pl/itemshop-minecraft', permanent: true });
  const { MARKETING_PAGE_LIST } = await load('content/marketing/pages.js');
  assert.ok(MARKETING_PAGE_LIST.some((page) => page.path === '/pl/itemshop-minecraft'));
  assert.ok(!MARKETING_PAGE_LIST.some((page) => page.path === '/pl/sklep-serwera-minecraft'));
});
