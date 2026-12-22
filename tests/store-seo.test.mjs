import assert from 'node:assert/strict';
import { after, test } from 'node:test';

import { jsxRuntime, load } from './helpers/load.mjs';
import { bridge, closePrisma, dbSkip, dropUsers, makeShop, makeUser, testPrisma, uid } from './helpers/db.mjs';

// Multi-tenant SEO for customer stores: metadata, canonical domains, product pages, structured data,
// sitemaps and robots. The fake database below answers the queries the pages make and honours their
// select and visibility filters, so a field the code does not ask for never reaches the page.

const SECRET = '3f9c1b7e5a2d48c09e6f1a3b7c5d9e2f4a6b8c0d1e3f5a7b';
const ENV = { CUSTOM_DOMAIN_PROXY_SECRET: SECRET, NEXTAUTH_URL: 'https://quickshop.kotelek.dev' };
const SITE = 'https://quickshop.kotelek.dev';

const via = (domain, secret = SECRET) => ({ 'x-qs-custom-domain': domain, 'x-qs-proxy-secret': secret });

after(async () => {
  if (!dbSkip) await closePrisma();
});

function project(value, select) {
  if (Array.isArray(value)) return value.map((item) => project(item, select));
  if (!select || value === null || typeof value !== 'object' || value instanceof Date) return value;
  const out = {};
  for (const [key, rule] of Object.entries(select)) {
    if (!rule) continue;
    if (key === '_count') {
      out._count = Object.fromEntries(Object.entries(rule.select).map(([name, spec]) => [name, filterRows(value[name] ?? [], spec?.where).length]));
      continue;
    }
    const field = value[key];
    if (rule === true) out[key] = field;
    else {
      const rows = Array.isArray(field) ? filterRows(field, rule.where).slice(0, rule.take ?? Infinity) : field;
      out[key] = rows == null ? rows : project(rows, rule.select);
    }
  }
  return out;
}

function filterRows(rows, where) {
  if (!where) return rows;
  return rows.filter((row) => {
    if (where.hidden === false && row.hidden) return false;
    if (where.products?.some?.hidden === false && !(row.products ?? []).some((product) => !product.hidden)) return false;
    return true;
  });
}

const OWNER = { accountType: 'PRO', grantedPlan: null, grantedPlanUntil: null, deletedAt: null, deletionRequestedAt: null, stripeAccountId: 'acct_owner' };

function makeStore(patch = {}) {
  const categories = patch.categories ?? [{ id: 'cat_ranks', name: 'Ranks', icon: null, internalIp: '10.0.0.5:25565', position: 0, createdAt: new Date(0) }];
  const products = patch.products ?? [
    { id: 'prod_0123456789abcdef', name: 'VIP Rank', icon: 'https://cdn.example.com/vip.png', price: 9.99, compareAtPrice: null, categoryId: 'cat_ranks', description: 'Fly and a gold name.', hidden: false, maxPerOrder: null, action: 'lp user {player} parent add vip', updatedAt: new Date('2026-12-10T10:00:00Z'), createdAt: new Date(1) },
    { id: 'prod_fedcba9876543210', name: 'MVP Rank', icon: null, price: 19.99, compareAtPrice: null, categoryId: 'cat_ranks', description: null, hidden: false, maxPerOrder: null, action: 'secret', updatedAt: new Date('2026-12-11T10:00:00Z'), createdAt: new Date(2) },
    { id: 'prod_00000000hidden00', name: 'Secret Kit', icon: null, price: 1, compareAtPrice: null, categoryId: 'cat_ranks', description: null, hidden: true, maxPerOrder: null, action: 'x', updatedAt: new Date('2026-12-12T10:00:00Z'), createdAt: new Date(3) },
  ];
  for (const category of categories) category.products = products.filter((product) => product.categoryId === category.id);
  return {
    id: 'shop_alpha', name: 'Alpha Craft', logo: 'https://cdn.example.com/alpha.png', currency: 'USD', locale: 'en', theme: null, themePalette: null,
    appearance: null, networkIp: 'play.alpha.example', motd: null, ownerId: 'user_a', onboardingCompleted: true,
    customDomain: null, customDomainVerifiedAt: null, seoIndexing: null, seoTitle: null, seoDescription: null, preferredDomain: null,
    serverInfo: null, showServerDetails: null, updatedAt: new Date('2026-12-01T00:00:00Z'),
    ...patch,
    owner: { ...OWNER, ...(patch.owner ?? {}) },
    categories,
    products,
  };
}

function fakePrisma(shops) {
  const byId = new Map(shops.map((shop) => [shop.id, shop]));
  return {
    shop: {
      findUnique: async ({ where, select }) => (byId.has(where.id) ? project(byId.get(where.id), select) : null),
    },
    product: {
      findFirst: async ({ where, select }) => {
        const shop = byId.get(where.shopId);
        const product = shop?.products.find((row) => where.id.in.includes(row.id) && (where.hidden !== false || !row.hidden));
        if (!product) return null;
        return project({ ...product, category: shop.categories.find((category) => category.id === product.categoryId) ?? null }, select);
      },
    },
    theme: { findUnique: async () => null },
    $queryRaw: async () => [],
  };
}

function StorefrontProducts() {}
function StorefrontNetwork() {}
function StorefrontMotd() {}
function StructuredData() {}
function PagesStyle() {}

class NotFound extends Error {}
class Redirect extends Error {
  constructor(url) {
    super(`redirect ${url}`);
    this.url = url;
  }
}

async function pages(shops, { headers = {}, env = ENV } = {}) {
  const prisma = fakePrisma(shops);
  const mocks = {
    'react/jsx-runtime': jsxRuntime(),
    'next/link': { default: 'Link' },
    'next/navigation': {
      notFound: () => { throw new NotFound('NEXT_NOT_FOUND'); },
      permanentRedirect: (url) => { throw new Redirect(url); },
    },
    'next/headers': { headers: async () => new Headers(headers) },
    '@/lib/prisma': { prisma },
    '@/lib/mcstatus': { fetchPlayerCount: async () => null },
    '@/components/storefront/StorefrontProducts': { default: StorefrontProducts },
    '@/components/storefront/StorefrontNetwork': { default: StorefrontNetwork },
    '@/components/storefront/StorefrontMotd': { default: StorefrontMotd },
    '@/components/storefront/StorefrontExtras': { StructuredData, PagesStyle },
  };
  const home = await load('app/shop/[id]/page.js', { jsx: true, env, mocks });
  const product = await load('app/shop/[id]/products/[slug]/page.js', { jsx: true, env, mocks });
  const crawl = await load('lib/storefront-crawl.js', { env, mocks: { '@/lib/prisma': { prisma } } });
  const request = (path) => new Request(`${SITE}${path}`, { headers });
  return {
    home: async (id, searchParams = {}) => ({
      metadata: await home.generateMetadata({ params: Promise.resolve({ id }), searchParams: Promise.resolve(searchParams) }),
      tree: await home.default({ params: Promise.resolve({ id }), searchParams: Promise.resolve(searchParams) }),
    }),
    homeMetadata: (id, searchParams = {}) => home.generateMetadata({ params: Promise.resolve({ id }), searchParams: Promise.resolve(searchParams) }),
    product: async (id, slug) => ({
      metadata: await product.generateMetadata({ params: Promise.resolve({ id, slug }) }),
      tree: await product.default({ params: Promise.resolve({ id, slug }) }),
    }),
    productMetadata: (id, slug) => product.generateMetadata({ params: Promise.resolve({ id, slug }) }),
    productPage: (id, slug) => product.default({ params: Promise.resolve({ id, slug }) }),
    sitemap: async (id) => {
      const res = await crawl.sitemapResponse(request(`/shop/${id}/sitemap`), id);
      return { status: res.status, text: await res.text(), headers: res.headers };
    },
    robots: async (id) => {
      const res = await crawl.robotsResponse(request(`/shop/${id}/robots`), id);
      return { status: res.status, text: await res.text() };
    },
  };
}

function children(node) {
  const value = node?.props?.children;
  if (value === undefined || value === null || value === false) return [];
  return [value].flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false);
}

function findAll(tree, predicate, found = []) {
  if (!tree || typeof tree !== 'object') return found;
  if (predicate(tree)) found.push(tree);
  for (const child of children(tree)) findAll(child, predicate, found);
  return found;
}

function text(tree, out = []) {
  if (typeof tree === 'string' || typeof tree === 'number') out.push(String(tree));
  else if (tree && typeof tree === 'object') for (const child of children(tree)) text(child, out);
  return out.join(' ');
}

const plain = (value) => JSON.parse(JSON.stringify(value));
const structured = (tree) => JSON.parse(findAll(tree, (node) => node.type === StructuredData)[0].props.json);
const locs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);

test('a public hosted store gets its own title, description, canonical, Open Graph, robots and language', async () => {
  const app = await pages([makeStore()]);
  const { metadata, tree } = await app.home('shop_alpha');
  assert.deepEqual(plain(metadata.title), { absolute: 'Alpha Craft - Minecraft server store' });
  assert.equal(metadata.description, 'Buy ranks, keys and items on Alpha Craft - paid securely and delivered in-game instantly. Categories: Ranks.');
  assert.equal(metadata.alternates.canonical, `${SITE}/shop/shop_alpha`);
  assert.equal(metadata.robots.index, true);
  assert.equal(metadata.openGraph.url, `${SITE}/shop/shop_alpha`);
  assert.equal(metadata.openGraph.siteName, 'Alpha Craft');
  assert.equal(metadata.openGraph.locale, 'en');
  assert.equal(metadata.twitter.card, 'summary_large_image');
  assert.deepEqual({ ...metadata.icons }, { icon: 'https://cdn.example.com/alpha.png', apple: 'https://cdn.example.com/alpha.png' });
  assert.equal(metadata.authors, null, 'the platform author is not the store author');
  assert.equal(metadata.metadataBase, undefined);
  assert.equal(tree.props.lang, 'en');
  const h1 = findAll(tree, (node) => node.type === 'h1');
  assert.equal(h1.length, 1);
  assert.equal(text(h1[0]), 'Alpha Craft');

  // Owner overrides win, cleaned of control characters and cut to length.
  const own = await (await pages([makeStore({ seoTitle: 'Alpha\u0000 Craft\n| Best   ranks', seoDescription: 'Survival and SkyBlock '.repeat(20) })])).homeMetadata('shop_alpha');
  assert.equal(own.title.absolute, 'Alpha Craft | Best ranks');
  assert.ok(own.description.length <= 160 && own.description.endsWith('...'));

  // Back from checkout: the same page, never indexed.
  assert.equal((await app.homeMetadata('shop_alpha', { paid: '1' })).robots.index, false);
});

test('the store links every visible product to its own page on the address being served, never a hidden one', async () => {
  const hosted = await pages([makeStore()]);
  const products = findAll((await hosted.home('shop_alpha')).tree, (node) => node.type === StorefrontProducts)[0].props.products;
  assert.deepEqual(products.map((product) => product.href), ['/shop/shop_alpha/products/vip-rank-0123456789abcdef', '/shop/shop_alpha/products/mvp-rank-fedcba9876543210']);

  // The same links are in the page's own HTML, whatever the catalog shows before a click.
  const index = findAll((await hosted.home('shop_alpha')).tree, (node) => node.props?.className === 'qs-index')[0];
  assert.deepEqual(plain(findAll(index, (node) => node.type === 'a').map((node) => node.props.href)), ['/shop/shop_alpha/products/vip-rank-0123456789abcdef', '/shop/shop_alpha/products/mvp-rank-fedcba9876543210']);

  const custom = await pages([makeStore({ customDomain: 'alpha.example.com', customDomainVerifiedAt: new Date() })], { headers: via('alpha.example.com') });
  const onDomain = findAll((await custom.home('shop_alpha')).tree, (node) => node.type === StorefrontProducts)[0].props.products;
  assert.deepEqual(onDomain.map((product) => product.href), ['/products/vip-rank-0123456789abcdef', '/products/mvp-rank-fedcba9876543210']);
});

test('a verified custom domain is canonical for both addresses; the platform copy stays put and points to it', async () => {
  const store = makeStore({ customDomain: 'alpha.example.com', customDomainVerifiedAt: new Date('2026-11-01T00:00:00Z') });
  const onDomain = await (await pages([store], { headers: via('alpha.example.com') })).homeMetadata('shop_alpha');
  assert.equal(onDomain.alternates.canonical, 'https://alpha.example.com/');
  assert.equal(String(onDomain.metadataBase), 'https://alpha.example.com/');
  assert.equal(onDomain.robots.index, true);

  const hosted = await pages([store]);
  const copy = await hosted.home('shop_alpha');
  assert.equal(copy.metadata.alternates.canonical, 'https://alpha.example.com/');
  assert.equal(copy.metadata.openGraph.url, 'https://alpha.example.com/');
  assert.equal(copy.tree.props.lang, 'en', 'the platform copy renders, it does not redirect');
  assert.deepEqual(locs((await hosted.sitemap('shop_alpha')).text), [], 'the platform copy is not canonical, so its sitemap lists nothing');

  const product = await hosted.productMetadata('shop_alpha', 'vip-rank-0123456789abcdef');
  assert.equal(product.alternates.canonical, 'https://alpha.example.com/products/vip-rank-0123456789abcdef');

  // The owner may prefer the platform address: then that one is canonical everywhere.
  const preferHosted = makeStore({ customDomain: 'alpha.example.com', customDomainVerifiedAt: new Date(), preferredDomain: 'hosted' });
  assert.equal((await (await pages([preferHosted], { headers: via('alpha.example.com') })).homeMetadata('shop_alpha')).alternates.canonical, `${SITE}/shop/shop_alpha`);
  assert.deepEqual(locs((await (await pages([preferHosted], { headers: via('alpha.example.com') })).sitemap('shop_alpha')).text), []);
});

test('an unverified or lapsed domain never resolves, is never canonical, and cannot claim another store', async () => {
  const { servingShopWhere, servingShopId } = await load('lib/custom-domain-db.js', {
    env: ENV,
    mocks: { '@/lib/prisma': { prisma: { shop: { findFirst: async ({ where }) => (where.customDomainVerifiedAt?.not === null && where.customDomain === 'alpha.example.com' ? { id: 'shop_alpha' } : null) } } } },
  });
  const where = servingShopWhere('beta.example.com', ENV);
  assert.deepEqual(JSON.parse(JSON.stringify(where.customDomainVerifiedAt)), { not: null });
  assert.equal(where.onboardingCompleted, true);
  assert.equal(await servingShopId('beta.example.com', { env: ENV, fresh: true }), null);

  const { customDomainResponse } = await load('lib/custom-domain-proxy.js', { env: ENV, mocks: { 'next/server': { NextResponse: { next: () => new Response(null), rewrite: () => new Response(null), redirect: (url, status) => Response.redirect(url, status), json: (body, init) => Response.json(body, init) } } } });
  const request = { nextUrl: new URL('https://beta.example.com/') };
  assert.equal((await customDomainResponse(request, 'beta.example.com', async () => null)).status, 404);

  // An unverified domain on the store row is ignored: the platform address stays canonical.
  const unverified = makeStore({ customDomain: 'beta.example.com', customDomainVerifiedAt: null });
  const app = await pages([unverified], { headers: via('beta.example.com') });
  const metadata = await app.homeMetadata('shop_alpha');
  assert.equal(metadata.alternates.canonical, `${SITE}/shop/shop_alpha`);
  assert.equal(metadata.metadataBase, undefined);
  assert.ok(locs((await app.sitemap('shop_alpha')).text).every((url) => url.startsWith(`${SITE}/shop/shop_alpha`)));
  assert.match((await app.robots('shop_alpha')).text, /Sitemap: https:\/\/quickshop\.kotelek\.dev\/shop\/shop_alpha\/sitemap/);

  // A domain whose plan no longer includes custom domains is not live either.
  const lapsed = makeStore({ customDomain: 'alpha.example.com', customDomainVerifiedAt: new Date(), owner: { accountType: 'BASIC' } });
  assert.equal((await (await pages([lapsed])).homeMetadata('shop_alpha')).alternates.canonical, `${SITE}/shop/shop_alpha`);

  // A trusted domain header for store A never makes store B's page or sitemap canonical there.
  const beta = makeStore({ id: 'shop_beta', name: 'Beta', customDomain: 'beta.example.com', customDomainVerifiedAt: new Date() });
  const crossed = await pages([makeStore({ customDomain: 'alpha.example.com', customDomainVerifiedAt: new Date() }), beta], { headers: via('alpha.example.com') });
  const betaMeta = await crossed.homeMetadata('shop_beta');
  assert.equal(betaMeta.alternates.canonical, 'https://beta.example.com/');
  assert.equal(betaMeta.metadataBase, undefined);
});

test('Host and forwarding headers never pick a store or a canonical; only the signed proxy header does', async () => {
  const spoofed = { host: 'evil.example', 'x-forwarded-host': 'evil.example', 'x-forwarded-proto': 'http' };
  const app = await pages([makeStore({ customDomain: 'alpha.example.com', customDomainVerifiedAt: new Date() })], { headers: spoofed });
  const metadata = await app.homeMetadata('shop_alpha');
  assert.equal(metadata.alternates.canonical, 'https://alpha.example.com/');
  assert.doesNotMatch(JSON.stringify(metadata), /evil\.example/);
  assert.doesNotMatch((await app.robots('shop_alpha')).text, /evil\.example/);

  const forged = await pages([makeStore({ customDomain: 'alpha.example.com', customDomainVerifiedAt: new Date() })], { headers: via('alpha.example.com', 'not-the-secret') });
  const forgedMeta = await forged.homeMetadata('shop_alpha');
  assert.equal(forgedMeta.metadataBase, undefined, 'a forged proxy header is not a custom domain request');
  assert.deepEqual(locs((await forged.sitemap('shop_alpha')).text), []);

  const { proxy } = await load('proxy.js', {
    env: ENV,
    mocks: {
      'next/server': { NextResponse: { next: () => new Response('next'), json: (body, init) => Response.json(body, init) } },
      '@/lib/same-origin': { sameOrigin: () => true },
      '@/lib/custom-domain-proxy': { customDomainResponse: async () => new Response('store'), notFoundResponse: () => new Response('Not found', { status: 404 }) },
    },
  });
  const nextRequest = (headers) => ({ headers: new Headers(headers), nextUrl: new URL(`${SITE}/`), method: 'GET', cookies: { getAll: () => [] } });
  assert.equal(proxy(nextRequest({ 'x-qs-custom-domain': 'alpha.example.com' })).status, 404);
  assert.equal(proxy(nextRequest(via('alpha.example.com', 'wrong'))).status, 404);
});

test('a private, closing, payment-less or empty store is noindex and out of the sitemaps; a closed one is not found', async () => {
  const cases = {
    owner: makeStore({ seoIndexing: false }),
    closing: makeStore({ owner: { deletionRequestedAt: new Date() } }),
    payments: makeStore({ owner: { stripeAccountId: null } }),
    empty: makeStore({ products: [], categories: [] }),
    hiddenOnly: makeStore({ products: [{ id: 'prod_aaaaaaaaaaaaaaaa', name: 'Hidden', icon: null, price: 1, categoryId: null, description: null, hidden: true, maxPerOrder: null, updatedAt: new Date(), createdAt: new Date() }], categories: [] }),
  };
  for (const [name, store] of Object.entries(cases)) {
    const app = await pages([store]);
    const { metadata, tree } = await app.home('shop_alpha');
    assert.equal(metadata.robots.index, false, name);
    assert.equal(metadata.robots.follow, true, name);
    assert.equal(tree.props.lang, 'en', `${name} still renders for players`);
    const sitemap = await app.sitemap('shop_alpha');
    assert.equal(sitemap.status, 200, name);
    assert.deepEqual(locs(sitemap.text), [], name);
  }

  for (const store of [makeStore({ onboardingCompleted: false }), makeStore({ owner: { deletedAt: new Date() } })]) {
    const app = await pages([store]);
    await assert.rejects(app.home('shop_alpha'), NotFound);
    assert.equal((await app.homeMetadata('shop_alpha')).robots.index, false);
    assert.equal((await app.sitemap('shop_alpha')).status, 404);
    assert.equal((await app.robots('shop_alpha')).status, 404);
    await assert.rejects(app.productPage('shop_alpha', 'vip-rank-0123456789abcdef'), NotFound);
  }
  await assert.rejects((await pages([])).home('shop_nope'), NotFound);
});

test('a published product has its own indexable page with price, category, image alt, links and Product JSON-LD', async () => {
  const app = await pages([makeStore()]);
  const { metadata, tree } = await app.product('shop_alpha', 'vip-rank-0123456789abcdef');
  assert.equal(metadata.title.absolute, 'VIP Rank - Alpha Craft');
  assert.equal(metadata.description, 'Fly and a gold name.');
  assert.equal(metadata.alternates.canonical, `${SITE}/shop/shop_alpha/products/vip-rank-0123456789abcdef`);
  assert.equal(metadata.robots.index, true);
  assert.deepEqual(JSON.parse(JSON.stringify(metadata.openGraph.images)), [{ url: 'https://cdn.example.com/vip.png', alt: 'VIP Rank' }]);

  const h1 = findAll(tree, (node) => node.type === 'h1');
  assert.deepEqual(h1.map((node) => text(node)), ['VIP Rank']);
  const image = findAll(tree, (node) => node.type === 'img' && node.props.src === 'https://cdn.example.com/vip.png')[0];
  assert.equal(image.props.alt, 'VIP Rank');
  const page = text(tree);
  assert.match(page, /\$9\.99/);
  assert.match(page, /Ranks/);
  const links = findAll(tree, (node) => node.type === 'a').map((node) => node.props.href);
  assert.ok(links.includes('/shop/shop_alpha'), 'breadcrumb and title lead back to the store');
  assert.ok(links.includes('/shop/shop_alpha/products/mvp-rank-fedcba9876543210'), 'related products are linked');
  assert.ok(!links.some((href) => /hidden/.test(href)), 'a hidden product is never linked');
  assert.deepEqual(plain(findAll(tree, (node) => node.type === StorefrontProducts)[0].props.products.map((product) => product.id)), ['prod_0123456789abcdef'], 'the product can be bought from its page');

  const data = structured(tree);
  const product = data['@graph'].find((node) => node['@type'] === 'Product');
  assert.equal(product.name, 'VIP Rank');
  assert.equal(product.sku, 'prod_0123456789abcdef');
  assert.equal(product.category, 'Ranks');
  assert.deepEqual(product.image, ['https://cdn.example.com/vip.png']);
  assert.deepEqual(product.offers, { '@type': 'Offer', url: `${SITE}/shop/shop_alpha/products/vip-rank-0123456789abcdef`, price: '9.99', priceCurrency: 'USD', availability: 'https://schema.org/InStock' });
  assert.equal(product.aggregateRating, undefined);
  assert.equal(product.review, undefined);
  const crumbs = data['@graph'].find((node) => node['@type'] === 'BreadcrumbList');
  assert.deepEqual(crumbs.itemListElement.map((item) => item.item), [`${SITE}/shop/shop_alpha`, `${SITE}/shop/shop_alpha/products/vip-rank-0123456789abcdef`]);

  // No product command, internal address or other private field reaches the page.
  const serialized = JSON.stringify(tree, (key, value) => (typeof value === 'function' ? undefined : value));
  for (const secret of ['lp user', '10.0.0.5', 'acct_owner', 'internalIp', 'stripeAccountId']) assert.ok(!serialized.includes(secret), secret);

  // A store that cannot take payments lists no availability it cannot honour.
  const unpaid = await (await pages([makeStore({ owner: { stripeAccountId: null } })])).product('shop_alpha', 'vip-rank-0123456789abcdef');
  assert.equal(structured(unpaid.tree)['@graph'][0].offers.availability, undefined);
});

test('a hidden, unknown or other store\'s product is not found, and a renamed one redirects to its address', async () => {
  const alpha = makeStore();
  const beta = makeStore({ id: 'shop_beta', name: 'Beta', products: [{ id: 'prod_bbbbbbbbbbbbbbbb', name: 'Beta Key', icon: null, price: 2, categoryId: null, description: null, hidden: false, maxPerOrder: null, updatedAt: new Date(), createdAt: new Date() }], categories: [] });
  const app = await pages([alpha, beta]);
  for (const slug of ['secret-kit-00000000hidden00', 'nothing-0000000000000000', 'beta-key-bbbbbbbbbbbbbbbb', '', '%E0%A4%A', '../../etc']) {
    await assert.rejects(app.productPage('shop_alpha', slug), NotFound, slug);
    assert.equal((await app.productMetadata('shop_alpha', slug)).robots.index, false, slug);
  }
  await assert.rejects(app.productPage('shop_alpha', 'old-name-0123456789abcdef'), (error) => error instanceof Redirect && error.url === '/shop/shop_alpha/products/vip-rank-0123456789abcdef');
  const onDomain = await pages([makeStore({ customDomain: 'alpha.example.com', customDomainVerifiedAt: new Date() })], { headers: via('alpha.example.com') });
  await assert.rejects(onDomain.productPage('shop_alpha', 'vip-0123456789abcdef'), (error) => error instanceof Redirect && error.url === '/products/vip-rank-0123456789abcdef');

  const xml = (await app.sitemap('shop_alpha')).text;
  assert.ok(!xml.includes('00000000hidden00'), 'a hidden product is not in the sitemap');
});

test('server details show only what the owner chose, with safe links, and Organization data follows them', async () => {
  const info = {
    description: 'Friendly survival server.\n\nWeekly events.',
    gameModes: ['Survival', 'SkyBlock'],
    versions: '1.8 - 1.21',
    languages: ['English', 'Polski'],
    links: { discord: 'https://discord.gg/alpha', website: 'javascript:alert(1)', youtube: 'http://youtube.com/x' },
  };
  const app = await pages([makeStore({ serverInfo: info })]);
  const { metadata, tree } = await app.home('shop_alpha');
  assert.equal(metadata.description, 'Friendly survival server. Weekly events.');
  const about = findAll(tree, (node) => node.props?.['data-section'] === 'about')[0];
  const words = text(about);
  for (const fact of ['About the server', 'play.alpha.example', 'Survival, SkyBlock', '1.8 - 1.21', 'English, Polski']) assert.ok(words.includes(fact), fact);
  assert.deepEqual(findAll(about, (node) => node.type === 'a').map((node) => node.props.href), ['https://discord.gg/alpha']);
  const organization = structured(tree)['@graph'].find((node) => node['@type'] === 'Organization');
  assert.deepEqual(organization.sameAs, ['https://discord.gg/alpha']);
  assert.equal(organization.logo, 'https://cdn.example.com/alpha.png');

  const hidden = await (await pages([makeStore({ serverInfo: info, showServerDetails: false })])).home('shop_alpha');
  assert.equal(findAll(hidden.tree, (node) => node.props?.['data-section'] === 'about').length, 0);
  assert.equal(structured(hidden.tree)['@graph'].some((node) => node['@type'] === 'Organization'), false);
  assert.doesNotMatch(hidden.metadata.description, /Friendly/);
});

test('JSON-LD from a hostile name or description cannot close its script or inject markup', async () => {
  const evil = '</script><script>alert(1)</script><!-- \u2028 & "quoted"';
  const store = makeStore({ name: evil, serverInfo: { description: evil, links: { website: 'https://example.com/' } } });
  store.products[0].name = evil;
  store.products[0].description = evil;
  const app = await pages([store]);
  const { tree } = await app.home('shop_alpha');
  const product = await app.product('shop_alpha', (await load('lib/store-seo.js')).productSlug(store.products[0]));
  for (const page of [tree, product.tree]) {
    const json = findAll(page, (node) => node.type === StructuredData)[0].props.json;
    assert.ok(!/[<>\u2028]/.test(json), json);
    assert.ok(!json.toLowerCase().includes('</script'));
    const parsed = JSON.parse(json);
    assert.ok(JSON.stringify(parsed).includes('</script><script>alert(1)</script>'), 'the text survives, escaped');
  }
  const { jsonLd } = await load('lib/store-seo.js');
  assert.equal(jsonLd({ a: '</script>&\u2029' }), '{"a":"\\u003c/script\\u003e\\u0026\\u2029"}');
});

test('sitemaps list only canonical URLs of indexable stores, with real dates, and never another tenant\'s URL', async () => {
  const alpha = makeStore({ customDomain: 'alpha.example.com', customDomainVerifiedAt: new Date() });
  const beta = makeStore({ id: 'shop_beta', name: 'Beta', customDomain: 'beta.example.com', customDomainVerifiedAt: new Date(), products: [{ id: 'prod_bbbbbbbbbbbbbbbb', name: 'Beta Key', icon: null, price: 2, categoryId: null, description: null, hidden: false, maxPerOrder: null, updatedAt: new Date('2026-12-05T00:00:00Z'), createdAt: new Date() }], categories: [] });
  const onAlpha = await pages([alpha, beta], { headers: via('alpha.example.com') });
  const alphaMap = (await onAlpha.sitemap('shop_alpha')).text;
  assert.deepEqual(locs(alphaMap), ['https://alpha.example.com/', 'https://alpha.example.com/products/vip-rank-0123456789abcdef', 'https://alpha.example.com/products/mvp-rank-fedcba9876543210']);
  assert.match(alphaMap, /<loc>https:\/\/alpha\.example\.com\/<\/loc><lastmod>2026-12-11T10:00:00\.000Z<\/lastmod>/, 'the home lastmod is the newest real change');
  assert.match(alphaMap, /vip-rank-0123456789abcdef<\/loc><lastmod>2026-12-10T10:00:00\.000Z<\/lastmod>/);
  assert.ok(!/beta|bbbb/.test(alphaMap));
  // Store B's sitemap asked for through store A's domain lists nothing (the proxy would never route it there).
  assert.deepEqual(locs((await onAlpha.sitemap('shop_beta')).text), []);
  const onBeta = await pages([alpha, beta], { headers: via('beta.example.com') });
  const betaMap = (await onBeta.sitemap('shop_beta')).text;
  assert.deepEqual(locs(betaMap), ['https://beta.example.com/', 'https://beta.example.com/products/beta-key-bbbbbbbbbbbbbbbb']);
  assert.match((await onBeta.robots('shop_beta')).text, /Sitemap: https:\/\/beta\.example\.com\/sitemap\.xml/);
  assert.equal((await onBeta.sitemap('shop_beta')).headers.get('cache-control'), 'no-store');
});

test('the platform sitemap index, its page list and robots.txt; platform sitemaps never answer on a store domain', async () => {
  const { platformSitemapEntries, PLATFORM_SITEMAP_PAGES } = await load('lib/platform-sitemap-pages.js');
  const entries = platformSitemapEntries(SITE);
  assert.equal(entries[0].url, `${SITE}/`);
  assert.ok(entries.some((entry) => entry.url === `${SITE}/docs?lang=pl`));
  assert.ok(PLATFORM_SITEMAP_PAGES.every((page) => page.path.startsWith('/') && typeof page.priority === 'number'));
  const { urlsetXml, sitemapIndexXml } = await load('lib/sitemap-xml.js');
  const xml = urlsetXml(entries);
  assert.match(xml, /xmlns:xhtml="http:\/\/www\.w3\.org\/1999\/xhtml"/);
  assert.match(xml, /<loc>https:\/\/quickshop\.kotelek\.dev\/docs\?lang=pl<\/loc><xhtml:link rel="alternate" hreflang="en" href="https:\/\/quickshop\.kotelek\.dev\/docs"\/><xhtml:link rel="alternate" hreflang="pl" href="https:\/\/quickshop\.kotelek\.dev\/docs\?lang=pl"\/>/);
  // No invented dates: the homepage, the docs and the legal pages carry none; a page with a date (the marketing
  // pages, from their content) carries a real one.
  assert.ok(entries.filter((entry) => !entry.url.includes('/docs') && entry.url !== `${SITE}/` && !/\/(terms|privacy|cookies|seller-terms|dpa)/.test(entry.url)).length > 0);
  assert.ok(entries.filter((entry) => entry.url === `${SITE}/` || entry.url.includes('/docs')).every((entry) => entry.lastModified == null), 'no invented dates');
  for (const [, date] of xml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)) assert.ok(!Number.isNaN(Date.parse(date)) && Date.parse(date) <= Date.now(), `real date: ${date}`);
  assert.match(urlsetXml([{ url: 'https://a.example/?a=1&b=<2>' }]), /<loc>https:\/\/a\.example\/\?a=1&amp;b=&lt;2&gt;<\/loc>/);
  assert.match(sitemapIndexXml([{ url: `${SITE}/sitemaps/platform.xml` }]), /<sitemapindex[^>]*>\n<sitemap><loc>https:\/\/quickshop\.kotelek\.dev\/sitemaps\/platform\.xml<\/loc><\/sitemap>/);

  const index = await load('app/sitemap.xml/route.js', {
    env: ENV,
    mocks: { 'next/headers': { headers: async () => new Headers() }, '@/lib/prisma': { prisma: { shop: { count: async () => 401 } } } },
  });
  const body = await (await index.GET()).text();
  assert.deepEqual(locs(body), [`${SITE}/sitemaps/platform.xml`, `${SITE}/sitemaps/stores/0.xml`, `${SITE}/sitemaps/stores/1.xml`, `${SITE}/sitemaps/stores/2.xml`]);
  const onStore = await load('app/sitemap.xml/route.js', { env: ENV, mocks: { 'next/headers': { headers: async () => new Headers(via('alpha.example.com')) }, '@/lib/prisma': { prisma: {} } } });
  assert.equal((await onStore.GET()).status, 404);

  const { customDomainRoute } = await load('lib/custom-domain-server.js', { env: ENV });
  assert.deepEqual(plain(customDomainRoute('/sitemaps/platform.xml', 'shop_alpha')), { type: 'notFound' });
  assert.deepEqual(plain(customDomainRoute('/sitemaps/stores/0.xml', 'shop_alpha')), { type: 'notFound' });
  assert.deepEqual(plain(customDomainRoute('/products/vip-rank-0123456789abcdef', 'shop_alpha')), { type: 'rewrite', pathname: '/shop/shop_alpha/products/vip-rank-0123456789abcdef' });

  const robots = (await load('app/robots.js', { env: ENV })).default();
  assert.equal(robots.sitemap, `${SITE}/sitemap.xml`);
  assert.deepEqual([...robots.rules[0].disallow], ['/app', '/api', '/auth', '/admin']);

  const { storefrontPageId } = await load('lib/document-lang.js');
  assert.equal(storefrontPageId('/shop/shop_alpha/products/vip-rank-0123456789abcdef'), 'shop_alpha');
});

test('the platform store sitemap pages hold only indexable stores whose canonical address is the platform one', async () => {
  const seen = [];
  const rows = [
    { ...makeStore({ id: 'shop_hosted' }) },
    { ...makeStore({ id: 'shop_custom', customDomain: 'c.example.com', customDomainVerifiedAt: new Date() }) },
  ];
  const lib = await load('lib/store-seo-server.js', {
    env: ENV,
    mocks: { '@/lib/prisma': { prisma: { shop: { findMany: async (args) => { seen.push(args); return rows.map((row) => project(row, args.select)); } } } } },
  });
  const entries = await lib.hostedStoreSitemapPage(0, ENV);
  assert.deepEqual(plain(entries.map((entry) => entry.url)), [`${SITE}/shop/shop_hosted`, `${SITE}/shop/shop_hosted/products/vip-rank-0123456789abcdef`, `${SITE}/shop/shop_hosted/products/mvp-rank-fedcba9876543210`]);
  assert.equal(seen[0].take, lib.STORES_PER_SITEMAP);
  assert.equal(seen[0].select.products.take, lib.PRODUCTS_PER_STORE_IN_INDEX);
  assert.equal(seen[0].skip, 0);
  // Without custom domains switched on, the query only asks for indexable stores.
  assert.deepEqual(JSON.parse(JSON.stringify(lib.hostedCanonicalWhere({}))), JSON.parse(JSON.stringify(lib.indexableStoreWhere())));
});

test('owner search settings and server details are validated and cleaned before they are stored', async () => {
  const seo = await load('lib/store-seo.js');
  assert.deepEqual(plain(seo.seoUpdate({ seoIndexing: false, seoTitle: '  My\u0007 store  ', seoDescription: '', preferredDomain: 'hosted' }).data), { seoIndexing: false, seoTitle: 'My store', seoDescription: null, preferredDomain: 'hosted' });
  assert.equal(seo.seoUpdate({ seoTitle: 'x'.repeat(71) }).error, 'Use up to 70 characters');
  assert.equal(seo.seoUpdate({ preferredDomain: 'evil.example' }).error, 'Unknown preferred address');
  assert.equal(seo.seoUpdate({ seoIndexing: 'yes' }).error, 'Search indexing must be on or off');
  assert.equal(seo.seoUpdate(undefined, { link_discord: 'http://discord.gg/x' }).error, 'Use a full https:// link');
  assert.equal(seo.seoUpdate(undefined, { gameModes: Array.from({ length: 13 }, (_, i) => `m${i}`).join(',') }).error, 'List up to 12 items');
  const server = seo.seoUpdate(undefined, { showServerDetails: true, serverDescription: 'a\r\n\r\n\r\n\r\nb', gameModes: 'Survival, survival, SkyBlock', versions: '', languages: '', link_website: 'https://example.com', link_x: '' }).data;
  assert.deepEqual(JSON.parse(JSON.stringify(server)), { showServerDetails: true, serverInfo: { description: 'a\n\nb', gameModes: ['Survival', 'SkyBlock'], links: { website: 'https://example.com/' } } });
  assert.deepEqual(plain(seo.seoUpdate(undefined, { serverDescription: '' }).data), { serverInfo: null });
  assert.deepEqual(plain(seo.changedSeo({ seoTitle: 'a' }, { seoTitle: 'a ' })), []);
  assert.deepEqual(plain(seo.changedSeo({}, { seoIndexing: false, gameModes: 'Survival' })), ['seo', 'server']);
  assert.equal(seo.productSlug({ id: 'prod_0123456789abcdef', name: 'Złoty Klucz ÄÖ!' }), 'zloty-klucz-ao-0123456789abcdef');
  assert.deepEqual([...seo.productIdsFromSlug('zloty-klucz-0123456789abcdef')], ['prod_0123456789abcdef', '0123456789abcdef']);
  assert.deepEqual([...seo.productIdsFromSlug('x-a;b')], []);
});

// A custom domain the shops table accepts (shops_custom_domain_check: lower case, letters, digits, dots and hyphens).
const storeDomain = (prefix) => `${uid(prefix)}.example.com`.toLowerCase().replace(/[^a-z0-9.-]/g, '-');

test('store indexing and canonical rules hold against a real database', { skip: dbSkip }, async () => {
  const prisma = await testPrisma();
  const users = [];
  try {
    const paid = await makeUser(prisma, { accountType: 'PRO', stripeAccountId: uid('acct') });
    const unpaid = await makeUser(prisma, {});
    users.push(paid.id, unpaid.id);
    const product = (shopId, hidden = false) => prisma.product.create({ data: { id: uid('prod'), shopId, name: 'Item', price: 1, hidden } });
    const hosted = await makeShop(prisma, paid.id, { onboardingCompleted: true });
    await product(hosted.id);
    const custom = await makeShop(prisma, paid.id, { onboardingCompleted: true, customDomain: storeDomain('d'), customDomainVerifiedAt: new Date() });
    await product(custom.id);
    const preferHosted = await makeShop(prisma, paid.id, { onboardingCompleted: true, customDomain: storeDomain('p'), customDomainVerifiedAt: new Date(), preferredDomain: 'hosted' });
    await product(preferHosted.id);
    const unverified = await makeShop(prisma, paid.id, { onboardingCompleted: true, customDomain: storeDomain('u') });
    await product(unverified.id);
    const optedOut = await makeShop(prisma, paid.id, { onboardingCompleted: true, seoIndexing: false });
    await product(optedOut.id);
    const offline = await makeShop(prisma, paid.id, { onboardingCompleted: false });
    await product(offline.id);
    const empty = await makeShop(prisma, paid.id, { onboardingCompleted: true });
    const hiddenOnly = await makeShop(prisma, paid.id, { onboardingCompleted: true });
    await product(hiddenOnly.id, true);
    const noStripe = await makeShop(prisma, unpaid.id, { onboardingCompleted: true });
    await product(noStripe.id);

    const lib = await load('lib/store-seo-server.js', { env: ENV, mocks: { '@/lib/prisma': { prisma: bridge(prisma) } } });
    const mine = { id: { in: [hosted, custom, preferHosted, unverified, optedOut, offline, empty, hiddenOnly, noStripe].map((shop) => shop.id) } };
    const ids = async (where) => (await prisma.shop.findMany({ where: { AND: [mine, where] }, select: { id: true } })).map((row) => row.id).sort();
    assert.deepEqual(await ids(lib.indexableStoreWhere()), [hosted.id, custom.id, preferHosted.id, unverified.id].sort());
    assert.deepEqual(await ids(lib.hostedCanonicalWhere(ENV)), [hosted.id, preferHosted.id, unverified.id].sort());

    const sitemap = await lib.storeSitemapData(custom.id);
    assert.equal(sitemap.products.length, 1);
    assert.equal(typeof sitemap.updatedAt, 'string');
    assert.equal(sitemap.owner.stripeAccountId, true, 'the cache keeps only whether a Stripe account exists');
  } finally {
    await dropUsers(prisma, users);
  }
});
