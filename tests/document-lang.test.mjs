import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { jsxRuntime, load } from './helpers/load.mjs';

const read = (path) => readFile(new URL(`../src/${path}`, import.meta.url), 'utf8');

const documentLang = await load('lib/document-lang.js');
const address = await load('lib/page-address.js');

function cookieJar(values = {}) {
  return { get: (name) => (Object.hasOwn(values, name) ? { name, value: values[name] } : undefined) };
}

async function serverLang({ page, cookies = {}, headers = {}, shop, failing = false } = {}) {
  const asked = [];
  const prisma = {
    shop: {
      findUnique: async (query) => {
        asked.push(query);
        if (failing) throw new Error('database down');
        return shop ?? null;
      },
    },
  };
  const list = new Headers(headers);
  if (page !== undefined) list.set(address.PAGE_HEADER, page);
  const mod = await load('lib/document-lang-server.js', {
    mocks: {
      'next/headers': { headers: async () => list, cookies: async () => cookieJar(cookies) },
      '@/lib/prisma': { prisma },
      '@/lib/mcstatus': { fetchPlayerCount: async () => null },
    },
  });
  return { lang: await mod.requestDocumentLang(), asked };
}

test('the homepage declares the language it renders in: the saved choice, then the country, then the browser', () => {
  const lang = (input) => documentLang.documentLang({ pathname: '/', ...input });
  assert.equal(lang({}), 'en');
  assert.equal(lang({ acceptLanguage: 'pl-PL,pl;q=0.9,en;q=0.8' }), 'pl');
  assert.equal(lang({ country: 'PL' }), 'pl');
  assert.equal(lang({ country: 'PL', cookie: 'en' }), 'en');
  assert.equal(lang({ acceptLanguage: 'en-US', cookie: 'pl' }), 'pl');
  // The homepage has no ?lang=: an address cannot override the saved choice.
  assert.equal(lang({ lang: 'pl' }), 'en');
});

test('the docs declare their language as an HTML tag: ?lang= first, then the saved choice, then the browser', () => {
  const lang = (input) => documentLang.documentLang({ pathname: '/docs', ...input });
  assert.equal(lang({}), 'en');
  assert.equal(lang({ lang: 'de' }), 'de');
  assert.equal(lang({ lang: 'pt' }), 'pt-BR');
  assert.equal(lang({ lang: 'xx', cookie: 'pl' }), 'pl');
  assert.equal(lang({ acceptLanguage: 'ja,en;q=0.5' }), 'ja');
  assert.equal(lang({ acceptLanguage: 'nn-NO' }), 'nb');
  assert.equal(lang({ lang: 'fr', cookie: 'pl', acceptLanguage: 'de' }), 'fr');
});

test('legal documents declare Polish by default and English only when the address asks for it', () => {
  for (const pathname of ['/terms', '/privacy', '/cookies', '/seller-terms', '/dpa']) {
    assert.equal(documentLang.documentLang({ pathname }), 'pl', pathname);
    assert.equal(documentLang.documentLang({ pathname, lang: 'en' }), 'en', pathname);
    assert.equal(documentLang.documentLang({ pathname, lang: 'de' }), 'pl', pathname);
    // The visitor's own choice does not change which document an address names.
    assert.equal(documentLang.documentLang({ pathname, cookie: 'en', acceptLanguage: 'en' }), 'pl', pathname);
  }
});

test('the dashboard and the sign-in page declare the homepage\'s language: the saved choice, then the country, then the browser', () => {
  for (const pathname of ['/auth', '/app', '/app/account', '/app/shop/shop_1/look']) {
    assert.equal(documentLang.documentLang({ pathname, cookie: 'pl' }), 'pl', pathname);
    assert.equal(documentLang.documentLang({ pathname, cookie: 'en', country: 'PL', acceptLanguage: 'pl' }), 'en', pathname);
    assert.equal(documentLang.documentLang({ pathname, country: 'PL' }), 'pl', pathname);
    assert.equal(documentLang.documentLang({ pathname, acceptLanguage: 'de-DE,de;q=0.9' }), 'de', pathname);
    // Any of the 19 languages, as an HTML tag.
    assert.equal(documentLang.documentLang({ pathname, cookie: 'de', acceptLanguage: 'pl' }), 'de', pathname);
    assert.equal(documentLang.documentLang({ pathname, cookie: 'pt' }), 'pt-BR', pathname);
  }
  // Only the dashboard itself: a path that merely starts with the letters does not count.
  assert.equal(documentLang.documentLang({ pathname: '/apps', cookie: 'pl' }), 'en');
});

test('every other page is English, whatever the visitor prefers', () => {
  for (const pathname of ['/auth/x', '/admin', '/apps', '/docs/x', '/terms/x', '/shop/theme-preview/live/aurora']) {
    assert.equal(documentLang.documentLang({ pathname, cookie: 'pl', country: 'PL', acceptLanguage: 'pl', lang: 'pl' }), 'en', pathname);
  }
});

test('only a storefront address names a shop, and theme previews never do', () => {
  assert.equal(documentLang.storefrontPageId('/shop/shop_1'), 'shop_1');
  assert.equal(documentLang.storefrontPageId('/shop/a%20b'), 'a b');
  assert.equal(documentLang.storefrontPageId('/shop/%E0%A4%A'), null);
  assert.equal(documentLang.storefrontPageId('/shop/theme-preview'), null);
  assert.equal(documentLang.storefrontPageId('/shop/shop_1/robots'), null);
  assert.equal(documentLang.storefrontPageId('/shop/'), null);
  assert.equal(documentLang.storefrontPageId('/app/shop_1'), null);
  assert.equal(documentLang.storefrontPageId(undefined), null);
});

test('the page address is read only as a path on this site', () => {
  assert.deepEqual({ ...address.pageAddress('/docs?lang=de#intro') }, { pathname: '/docs', lang: 'de' });
  assert.deepEqual({ ...address.pageAddress('/terms') }, { pathname: '/terms', lang: null });
  assert.deepEqual({ ...address.pageAddress('/docs?lang=fr&lang=de') }, { pathname: '/docs', lang: 'fr' });
  for (const value of [null, undefined, '', 'docs', 'https://evil.example/docs', '//evil.example/docs']) {
    assert.equal(address.pageAddress(value), null, String(value));
  }
});

test('the root layout renders <html lang> from the request: Polish homepage and dashboard, German docs, English legal', async () => {
  assert.equal((await serverLang({ page: '/', headers: { 'accept-language': 'pl-PL,pl;q=0.9' } })).lang, 'pl');
  assert.equal((await serverLang({ page: '/', headers: { 'x-vercel-ip-country': 'PL' }, cookies: { qs_lang: 'en' } })).lang, 'en');
  assert.equal((await serverLang({ page: '/', cookies: { qs_lang: 'pl' } })).lang, 'pl');
  assert.equal((await serverLang({ page: '/docs?lang=de', cookies: { qs_lang: 'pl' } })).lang, 'de');
  assert.equal((await serverLang({ page: '/docs', cookies: { qs_lang: 'pl' } })).lang, 'pl');
  assert.equal((await serverLang({ page: '/terms' })).lang, 'pl');
  assert.equal((await serverLang({ page: '/terms?lang=en' })).lang, 'en');
  assert.equal((await serverLang({ page: '/app', cookies: { qs_lang: 'pl' } })).lang, 'pl');
  assert.equal((await serverLang({ page: '/app/account', cookies: { qs_lang: 'en' }, headers: { 'x-vercel-ip-country': 'PL' } })).lang, 'en');
});

test('without the proxy\'s address (a prerendered theme preview, a page the proxy skips) the document is English', async () => {
  assert.equal((await serverLang({ headers: { 'accept-language': 'pl' }, cookies: { qs_lang: 'pl' } })).lang, 'en');
  assert.equal((await serverLang({ page: 'https://evil.example/', cookies: { qs_lang: 'pl' } })).lang, 'en');
});

test('a storefront declares its store language, and an unknown, unfinished or unreadable shop stays English', async () => {
  const shop = { name: 'Kraina', onboardingCompleted: true, locale: 'pl', owner: { accountType: 'BASIC' } };
  const polish = await serverLang({ page: '/shop/shop_1', shop });
  assert.equal(polish.lang, 'pl');
  assert.equal(polish.asked[0].where.id, 'shop_1');
  assert.equal((await serverLang({ page: '/shop/shop_1', shop: { ...shop, locale: 'pt' } })).lang, 'pt-BR');
  assert.equal((await serverLang({ page: '/shop/shop_1', shop: { ...shop, onboardingCompleted: false } })).lang, 'en');
  assert.equal((await serverLang({ page: '/shop/missing' })).lang, 'en');
  assert.equal((await serverLang({ page: '/shop/shop_1', failing: true, shop })).lang, 'en');
  assert.equal((await serverLang({ page: '/shop/theme-preview', shop })).asked.length, 0);
});

const NEXT_SERVER = {
  NextResponse: {
    next: (init) => ({ kind: 'next', init }),
    json: (body, init) => Response.json(body, init),
    rewrite: (url, init) => ({ kind: 'rewrite', url: String(url), init }),
    redirect: (url, status) => ({ kind: 'redirect', url: String(url), status }),
  },
};

function pageRequest(path, headers = {}, method = 'GET') {
  const url = new URL(path, 'https://quickshop.example');
  return {
    method,
    url: url.href,
    nextUrl: Object.assign(new URL(url), { clone: () => new URL(url) }),
    headers: new Headers({ host: url.host, ...headers }),
    cookies: { getAll: () => [], has: () => false },
  };
}

test('the proxy hands every language page its own address, replacing whatever the browser sent', async () => {
  const mod = await load('proxy.js', { env: { NEXTAUTH_URL: 'https://quickshop.example' }, mocks: { 'next/server': NEXT_SERVER } });
  for (const path of ['/', '/docs?lang=de', '/terms?lang=en', '/shop/shop_1?paid=1']) {
    const result = mod.proxy(pageRequest(path, { 'x-qs-page': '/terms?lang=en', 'accept-language': 'pl' }));
    assert.equal(result.kind, 'next', path);
    assert.equal(result.init.request.headers.get('x-qs-page'), path, path);
    assert.equal(result.init.request.headers.get('accept-language'), 'pl', path);
  }
  // API requests keep their own handling and get no page address.
  assert.equal(mod.proxy(pageRequest('/api/health')).init, undefined);

  const matcher = mod.config.matcher.filter((entry) => typeof entry === 'string');
  for (const path of ['/', '/docs', '/terms', '/privacy', '/cookies', '/seller-terms', '/dpa', '/shop/:id', '/auth', '/api/:path*']) {
    assert.ok(matcher.includes(path), path);
  }
});

test('a storefront on its own domain carries the storefront address on to the root layout', async () => {
  const { customDomainResponse } = await load('lib/custom-domain-proxy.js', {
    env: { NEXTAUTH_URL: 'https://quickshop.kotelek.dev' },
    mocks: { 'next/server': NEXT_SERVER },
  });
  const result = await customDomainResponse(pageRequest('/?paid=1', { 'x-qs-page': '/docs?lang=de' }), 'shop.example.com', async () => 'shop_live');
  assert.equal(result.kind, 'rewrite');
  assert.equal(result.url, 'https://quickshop.example/shop/shop_live?paid=1');
  assert.equal(result.init.request.headers.get('x-qs-page'), '/shop/shop_live?paid=1');
});

test('the root layout puts the request language on <html> and keeps it in step after client navigation', async () => {
  const layout = await read('app/layout.js');
  assert.match(layout, /const lang = await requestDocumentLang\(\);/);
  assert.match(layout, /<html lang=\{lang\} /);
  assert.doesNotMatch(layout, /<html lang="/);
  assert.match(layout, /<DocumentLang \/>/);

  const sync = await read('components/DocumentLang.js');
  assert.match(sync, /^"use client";/);
  assert.match(sync, /querySelector\(PAGE_LANG_SELECTOR\)/);
  assert.match(sync, /document\.documentElement\.lang = lang/);
  assert.match(sync, /attributeFilter: \["lang"\]/);

  // The docs wrapper names the same HTML tag the server declares (pt-BR, not pt).
  assert.match(await read('components/docs/DocsShell.js'), /<div lang=\{htmlLang\(lang\)\} className="min-h-screen">/);
});

test('prerendered theme previews stay static while the root layout reads the request', async () => {
  for (const path of ['live/[id]', 'live/[id]/[palette]', 'showcase/[locale]/[id]', 'showcase/[locale]/[id]/[palette]']) {
    const source = await read(`app/shop/theme-preview/${path}/page.js`);
    assert.match(source, /^export const dynamic = "force-static";$/m, path);
    assert.match(source, /^export const revalidate = 300;$/m, path);
  }
});

async function homePage(lang) {
  return load('app/page.js', {
    jsx: true,
    mocks: {
      'react/jsx-runtime': jsxRuntime(),
      '@/components/home/Home': { default: () => null },
      '@/lib/home-lang-server': { getHomeLang: async () => lang },
      '@/lib/homepage-themes': { homepageThemes: async () => [] },
    },
  });
}

test('the homepage title, description and preview cards speak the language the page renders in', async () => {
  const english = await (await homePage('en')).generateMetadata();
  const polish = await (await homePage('pl')).generateMetadata();
  assert.equal(english.title.absolute, 'quickshop - the Minecraft webstore that pays you directly');
  assert.equal(english.openGraph.locale, 'en_US');
  assert.equal(polish.openGraph.locale, 'pl_PL');
  assert.match(polish.title.absolute, /^quickshop - itemshop Minecraft/);
  assert.match(polish.description, /quickshop Minecraft to darmowy itemshop/);
  assert.match(polish.twitter.description, /prowizja od 0%/);
  assert.equal(polish.openGraph.title, polish.title.absolute);
  assert.equal(polish.alternates.canonical, '/');
  for (const meta of [english, polish]) {
    for (const text of [meta.title.absolute, meta.description, meta.twitter.description]) assert.doesNotMatch(text, /[–—]/);
  }
});

test('each legal language has its own canonical address and names the other as its alternate', async () => {
  const LegalDocument = { default: () => null };
  const pages = await load('components/legal/legal-pages.js', {
    jsx: true,
    mocks: { 'react/jsx-runtime': jsxRuntime(), '@/components/legal/LegalDocument': LegalDocument },
  });
  const polish = await pages.legalMetadata('terms', Promise.resolve({}));
  const english = await pages.legalMetadata('terms', Promise.resolve({ lang: 'en' }));
  const languages = { pl: '/terms', en: '/terms?lang=en', 'x-default': '/terms' };
  assert.equal(polish.alternates.canonical, '/terms');
  assert.equal(english.alternates.canonical, '/terms?lang=en');
  assert.deepEqual({ ...polish.alternates.languages }, languages);
  assert.deepEqual({ ...english.alternates.languages }, languages);
  const sellerTerms = await pages.legalMetadata('seller_terms', Promise.resolve({ lang: 'en' }));
  assert.equal(sellerTerms.alternates.canonical, '/seller-terms?lang=en');

  const sitemap = (await load('lib/platform-sitemap-pages.js')).platformSitemapEntries('https://quickshop.kotelek.dev');
  const terms = sitemap.filter((entry) => new URL(entry.url).pathname === '/terms');
  assert.deepEqual([...terms.map((entry) => new URL(entry.url).search)].sort(), ['', '?lang=en']);
  for (const entry of terms) {
    assert.deepEqual([...Object.keys(entry.alternates.languages)].sort(), ['en', 'pl']);
    assert.ok(entry.alternates.languages.en.endsWith('/terms?lang=en'));
  }
});
