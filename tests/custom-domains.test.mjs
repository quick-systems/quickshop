import assert from 'node:assert/strict';
import { test } from 'node:test';

import { jsonRequest, jsxRuntime, load } from './helpers/load.mjs';

const SECRET = '3f9c1b7e5a2d48c09e6f1a3b7c5d9e2f4a6b8c0d1e3f5a7b';
const PREVIOUS = '0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a';
const ENV = { CUSTOM_DOMAIN_PROXY_SECRET: SECRET, NEXTAUTH_URL: 'https://quickshop.kotelek.dev' };
const DOMAIN = 'shop.example.com';

const via = (domain = DOMAIN, secret = SECRET, ip = '203.0.113.50') => ({
  'x-qs-custom-domain': domain,
  'x-qs-proxy-secret': secret,
  'x-qs-client-ip': ip,
});

const plain = (value) => JSON.parse(JSON.stringify(value));

test('hostnames are normalised and anything that is not a public domain is refused', async () => {
  const { validateCustomDomain } = await load('lib/custom-domain-server.js', { env: ENV });
  const accepted = {
    'Shop.Example.COM': 'shop.example.com',
    'https://shop.example.com/': 'shop.example.com',
    'shop.example.com.': 'shop.example.com',
    'bücher.de': 'xn--bcher-kva.de',
    'sklep.example.pl': 'sklep.example.pl',
  };
  for (const [input, domain] of Object.entries(accepted)) assert.equal(validateCustomDomain(input, ENV).domain, domain, input);

  const refused = [
    '', '   ', '1.2.3.4', '[2001:db8::1]', '2001:db8::1', '0x7f.1', 'localhost', 'shop', 'shop.local', 'printer.internal',
    'shop.example.com:8443', 'shop.example.com/store', 'user@shop.example.com', 'shop%2eexample.com', 'exa_mple.com',
    '-shop.example.com', 'shop-.example.com', '*.example.com', 'shop..example.com',
    'quickshop.kotelek.dev', 'domains.quickshop.kotelek.dev', 'evil.quickshop.kotelek.dev', 'kotelek.dev', 'a.kotelek.dev',
    'quickshop-support.com', 'my-app.vercel.app',
    `${'a'.repeat(64)}.example.com`,
    `${Array.from({ length: 60 }, () => 'abcd').join('.')}.com`,
  ];
  for (const input of refused) assert.ok(validateCustomDomain(input, ENV).error, `${input} should be refused`);
  assert.equal(validateCustomDomain('1.2.3.4', ENV).error, 'Enter a domain name, not an IP address');

  const withProxy = { ...ENV, CUSTOM_DOMAIN_PROXY_HOST: 'edge.example.net' };
  assert.ok(validateCustomDomain('edge.example.net', withProxy).error);
  assert.ok(validateCustomDomain('x.edge.example.net', withProxy).error);
});

test('a store domain is the seller\'s own domain or one subdomain of it, never deeper', async () => {
  const { validateCustomDomain } = await load('lib/custom-domain-server.js', { env: ENV });
  const { DEEP_SUBDOMAIN_ERROR } = await load('lib/custom-domain.js');
  // The registrable domain comes from the public suffix list, so co.uk and eu.org style suffixes count as part of it.
  for (const input of ['example.com', 'shop.example.com', 'example.co.uk', 'shop.example.co.uk', 'shop.name.eu.org', 'sklep.serwer.pl']) {
    assert.equal(validateCustomDomain(input, ENV).domain, input, input);
  }
  for (const input of ['a.shop.example.com', 'www.shop.example.com', 'a.b.example.co.uk', 'x.shop.name.eu.org', 'a.b.c.example.com']) {
    assert.equal(validateCustomDomain(input, ENV).error, DEEP_SUBDOMAIN_ERROR, input);
  }
  assert.equal(validateCustomDomain('co.uk', ENV).error, 'Enter your own domain, like example.com or shop.example.com');
});

test('apex domains get A records, subdomains a CNAME, and both an ownership TXT', async () => {
  const { dnsRecords, isApexDomain } = await load('lib/custom-domain-zone.js');
  assert.equal(isApexDomain('example.com'), true);
  assert.equal(isApexDomain('example.co.uk'), true);
  assert.equal(isApexDomain('sklep.com.pl'), true);
  assert.equal(isApexDomain('shop.example.com'), false);
  assert.deepEqual(plain(dnsRecords('shop.example.com', { host: 'domains.quickshop.kotelek.dev', ips: ['198.51.100.10'], token: 'abc' })), [
    { type: 'CNAME', name: 'shop', host: 'shop.example.com', value: 'domains.quickshop.kotelek.dev', proxiable: true },
    { type: 'TXT', name: '_quickshop.shop', host: '_quickshop.shop.example.com', value: 'quickshop-verify=abc', proxiable: false },
  ]);
  assert.deepEqual(plain(dnsRecords('example.com', { host: 'domains.quickshop.kotelek.dev', ips: ['198.51.100.10', '2001:db8::10'], token: 'abc' })), [
    { type: 'A', name: '@', host: 'example.com', value: '198.51.100.10', proxiable: true },
    { type: 'AAAA', name: '@', host: 'example.com', value: '2001:db8::10', proxiable: true },
    { type: 'TXT', name: '_quickshop', host: '_quickshop.example.com', value: 'quickshop-verify=abc', proxiable: false },
  ]);
});

test('proxy headers are trusted only with the shared secret, and not at all until it is set', async () => {
  const lib = await load('lib/custom-domain-server.js', { env: ENV });
  const headers = (values) => new Headers(values);

  assert.equal(lib.readProxyHeaders(headers(via()), {}), null, 'no secret configured: the headers are ignored');
  assert.equal(lib.readProxyHeaders(headers(via()), { CUSTOM_DOMAIN_PROXY_SECRET: 'short' }), null, 'a short secret keeps the feature off');
  assert.equal(lib.readProxyHeaders(headers({}), ENV), null, 'a direct request is not a proxied one');

  assert.deepEqual(plain(lib.readProxyHeaders(headers(via()), ENV)), { trusted: true, domain: DOMAIN, clientIp: '203.0.113.50' });
  assert.deepEqual(plain(lib.readProxyHeaders(headers(via('Shop.Example.com.:443')), ENV)), { trusted: true, domain: DOMAIN, clientIp: '203.0.113.50' });

  for (const secret of ['', 'wrong', SECRET.slice(0, -1), `${SECRET}x`, SECRET.toUpperCase()]) {
    assert.deepEqual(plain(lib.readProxyHeaders(headers(via(DOMAIN, secret)), ENV)), { trusted: false }, secret);
  }
  assert.deepEqual(plain(lib.readProxyHeaders(headers({ 'x-qs-custom-domain': DOMAIN }), ENV)), { trusted: false });
  assert.deepEqual(plain(lib.readProxyHeaders(headers(via('bad host!')), ENV)), { trusted: false });

  const rotating = { ...ENV, CUSTOM_DOMAIN_PROXY_SECRET_PREVIOUS: PREVIOUS };
  assert.equal(lib.trustedCustomDomain(headers(via(DOMAIN, PREVIOUS)), rotating), DOMAIN);
  assert.equal(lib.trustedCustomDomain(headers(via(DOMAIN, PREVIOUS)), ENV), null);

  assert.equal(lib.trustedClientIp(headers(via(DOMAIN, SECRET, 'not-an-ip')), ENV), null);
  assert.equal(lib.trustedClientIp(headers(via(DOMAIN, 'wrong')), ENV), null);
});

test('the secret comparison hashes both sides so it never short-circuits on length or content', async () => {
  const source = await (await import('node:fs/promises')).readFile(new URL('../src/lib/custom-domain-server.js', import.meta.url), 'utf8');
  assert.match(source, /timingSafeEqual\(given, digest\(secret\)\)/);
  assert.doesNotMatch(source, /secret\s*===|===\s*secret/);
});

test('custom domains come with Pro and Network, and with Free only when the flag is on', async () => {
  const lib = await load('lib/custom-domain-server.js', { env: ENV });
  assert.equal(lib.planAllowsCustomDomain('PRO', ENV), true);
  assert.equal(lib.planAllowsCustomDomain('NETWORK', ENV), true);
  assert.equal((await ask(DOMAIN, { rows: [servedShop({ owner: { accountType: 'NETWORK', deletedAt: null, deletionRequestedAt: null } })] })).status, 200);
  assert.equal(lib.planAllowsCustomDomain('BASIC', ENV), false);
  assert.equal(lib.planAllowsCustomDomain(undefined, ENV), false);
  assert.equal(lib.planAllowsCustomDomain('BASIC', { ...ENV, CUSTOM_DOMAINS_BASIC: '1' }), true);
  assert.equal(lib.planAllowsCustomDomain('BASIC', { ...ENV, CUSTOM_DOMAINS_BASIC: 'no' }), false);
  assert.equal(lib.planAllowsCustomDomain({ accountType: 'BASIC', grantedPlan: 'PRO', grantedPlanUntil: null }, ENV), true);
  assert.equal(lib.planAllowsCustomDomain({ accountType: 'BASIC', grantedPlan: 'PRO', grantedPlanUntil: new Date(Date.now() - 1000) }, ENV), false);
});

const ownerPlanMatches = (where, owner) =>
  where.OR.some((branch) =>
    branch.accountType
      ? branch.accountType.in.includes(owner.accountType)
      : branch.grantedPlan.in.includes(owner.grantedPlan) &&
        branch.OR.some((until) => (until.grantedPlanUntil === null ? owner.grantedPlanUntil == null : owner.grantedPlanUntil > until.grantedPlanUntil.gt))
  );

const limitKeys = [];

function servingPrisma(rows, { count = 1 } = {}) {
  const lookups = [];
  return {
    lookups,
    shop: {
      findFirst: async ({ where }) => {
        lookups.push(where);
        return rows.find((row) =>
          row.customDomain === where.customDomain &&
          row.customDomainVerifiedAt &&
          row.onboardingCompleted &&
          !row.owner.deletedAt &&
          !row.owner.deletionRequestedAt &&
          ownerPlanMatches(where.owner, row.owner)
        ) ?? null;
      },
    },
    $queryRaw: async (strings, ...values) => (limitKeys.push(values[0]), [{ count, resetAt: new Date(Date.now() + 60000) }]),
  };
}

const servedShop = (patch = {}) => ({
  id: 'shop_live', customDomain: DOMAIN, customDomainVerifiedAt: new Date(), onboardingCompleted: true,
  owner: { accountType: 'PRO', deletedAt: null, deletionRequestedAt: null },
  ...patch,
});

async function ask(domain, { rows = [servedShop()], env = ENV, count, from = '192.0.2.80' } = {}) {
  const prisma = servingPrisma(rows, { count });
  const route = await load('app/api/domains/check/route.js', { env: { VERCEL: '1', ...env }, mocks: { '@/lib/prisma': { prisma } } });
  const query = domain === undefined ? '' : `?domain=${encodeURIComponent(domain)}`;
  const res = await route.GET(new Request(`https://quickshop.kotelek.dev/api/domains/check${query}`, { headers: { 'x-vercel-forwarded-for': from } }));
  return { status: res.status, lookups: prisma.lookups };
}

test('the Caddy ask endpoint approves only a verified domain of an active shop whose plan allows it', async () => {
  assert.equal((await ask(DOMAIN)).status, 200);
  assert.equal((await ask('SHOP.example.com')).status, 200);
  assert.equal((await ask('other.example.com')).status, 404);
  assert.equal((await ask(DOMAIN, { rows: [servedShop({ customDomainVerifiedAt: null })] })).status, 404);
  assert.equal((await ask(DOMAIN, { rows: [servedShop({ onboardingCompleted: false })] })).status, 404);
  assert.equal((await ask(DOMAIN, { rows: [servedShop({ owner: { accountType: 'PRO', deletedAt: new Date() } })] })).status, 404);

  const downgraded = [servedShop({ owner: { accountType: 'BASIC', deletedAt: null, deletionRequestedAt: null } })];
  assert.equal((await ask(DOMAIN, { rows: downgraded })).status, 404, 'a downgraded shop keeps the domain but loses the certificate');
  assert.equal((await ask(DOMAIN, { rows: downgraded, env: { ...ENV, CUSTOM_DOMAINS_BASIC: 'true' } })).status, 200);

  const granted = (grantedPlanUntil) => [servedShop({ owner: { accountType: 'BASIC', grantedPlan: 'NETWORK', grantedPlanUntil, deletedAt: null, deletionRequestedAt: null } })];
  assert.equal((await ask(DOMAIN, { rows: granted(null) })).status, 200, 'a granted plan serves the domain');
  assert.equal((await ask(DOMAIN, { rows: granted(new Date(Date.now() + 86_400_000)) })).status, 200);
  assert.equal((await ask(DOMAIN, { rows: granted(new Date(Date.now() - 1000)) })).status, 404, 'an expired grant does not');
});

test('the ask endpoint refuses junk without a lookup, is closed until the secret is set, and caps approvals', async () => {
  for (const junk of [undefined, '', '198.51.100.7', 'localhost', 'quickshop.kotelek.dev', 'a b.com', 'https://shop.example.com']) {
    const result = await ask(junk);
    assert.equal(result.status, 404, String(junk));
    assert.equal(result.lookups.length, 0, String(junk));
  }
  const closed = await ask(DOMAIN, { env: { NEXTAUTH_URL: ENV.NEXTAUTH_URL } });
  assert.equal(closed.status, 404);
  assert.equal(closed.lookups.length, 0);
  assert.equal((await ask(DOMAIN, { count: 61 })).status, 429);
  // Each caller has its own approval budget, so anonymous asks cannot use up Caddy's.
  limitKeys.length = 0;
  await ask(DOMAIN, { from: '203.0.113.5' });
  await ask(DOMAIN, { from: '198.51.100.20' });
  assert.deepEqual(limitKeys.filter((key) => String(key).startsWith('custom-domains:approvals')), ['custom-domains:approvals:203.0.113.5', 'custom-domains:approvals:198.51.100.20']);
});

test('custom domain routing rewrites the storefront, passes assets and its own API, and never serves another shop', async () => {
  const { customDomainRoute } = await load('lib/custom-domain-server.js');
  const route = (path) => plain(customDomainRoute(path, 'shop_live'));
  assert.deepEqual(route('/'), { type: 'rewrite', pathname: '/shop/shop_live' });
  assert.deepEqual(route('/sitemap.xml'), { type: 'rewrite', pathname: '/shop/shop_live/sitemap' });
  assert.deepEqual(route('/robots.txt'), { type: 'rewrite', pathname: '/shop/shop_live/robots' });
  assert.deepEqual(route('/anything'), { type: 'rewrite', pathname: '/shop/shop_live/anything' });
  for (const path of ['/_next/static/chunks/app.js', '/_next/image', '/_vercel/insights/view', '/logo.png', '/fonts/inter.woff2', '/favicon.ico',
    '/api/storefront/shop_live/checkout', '/api/storefront/shop_live/status', '/api/avatar/Steve', '/shop/shop_live/opengraph-image']) {
    assert.deepEqual(route(path), { type: 'next' }, path);
  }
  for (const path of ['/shop/shop_other', '/shop/shop_other/opengraph-image', '/shop/theme-preview/live/x', '/api/storefront/shop_other/checkout',
    '/api/shops/shop_live', '/api/orders', '/api/themes', '/api/domains/check', '/api']) {
    assert.deepEqual(route(path), { type: 'notFound' }, path);
  }
  for (const path of ['/app', '/app/shop/shop_live/setup', '/auth', '/admin', '/admin/themes', '/api/auth/signin', '/api/auth/callback/discord',
    '/docs', '/terms', '/privacy', '/cookies', '/seller-terms', '/dpa', '/legal/preview/terms']) {
    assert.deepEqual(route(path), { type: 'main' }, path);
  }
  assert.deepEqual(route('/shop/shop_live'), { type: 'home' });
  assert.deepEqual(route('/api/auth/session'), { type: 'session' });
});

const NextResponse = {
  next: () => ({ kind: 'next' }),
  json: (body, init) => ({ kind: 'json', body, init }),
  redirect: (url, status) => ({ kind: 'redirect', url: String(url), status }),
  rewrite: (url) => ({ kind: 'rewrite', url: String(url) }),
};

function proxyRequest(path, headers = {}, method = 'GET') {
  const url = new URL(path, 'https://quickshop.kotelek.dev');
  const nextUrl = Object.assign(new URL(url), { clone: () => new URL(url) });
  return { method, url: url.href, nextUrl, headers: new Headers(headers), cookies: { getAll: () => [] } };
}

test('the proxy rewrites a known domain, redirects the dashboard to the main site and 404s unknown domains', async () => {
  const { customDomainResponse } = await load('lib/custom-domain-proxy.js', { env: ENV, mocks: { 'next/server': { NextResponse } } });
  const lookup = async (domain) => (domain === DOMAIN ? 'shop_live' : null);

  const home = await customDomainResponse(proxyRequest('/?paid=1', via()), DOMAIN, lookup);
  assert.deepEqual(home, { kind: 'rewrite', url: 'https://quickshop.kotelek.dev/shop/shop_live?paid=1' });

  const dash = await customDomainResponse(proxyRequest('/app/account?tab=1', via()), DOMAIN, lookup);
  assert.deepEqual(dash, { kind: 'redirect', url: 'https://quickshop.kotelek.dev/app/account?tab=1', status: 307 });

  const own = await customDomainResponse(proxyRequest('/shop/shop_live?paid=1', via()), DOMAIN, lookup);
  assert.deepEqual(own, { kind: 'redirect', url: 'https://shop.example.com/?paid=1', status: 308 });

  const session = await customDomainResponse(proxyRequest('/api/auth/session', via()), DOMAIN, lookup);
  assert.deepEqual(plain(session.body), {});

  for (const [path, domain] of [['/', 'unknown.example.com'], ['/shop/shop_other', DOMAIN], ['/api/shops/shop_live', DOMAIN]]) {
    const res = await customDomainResponse(proxyRequest(path, via(domain)), domain, lookup);
    assert.equal(res.status, 404, `${domain}${path}`);
  }

  const down = await customDomainResponse(proxyRequest('/', via()), DOMAIN, async () => { throw new Error('db down'); });
  assert.equal(down.status, 503);
});

test('proxy.js answers 404 to a bad secret before any lookup, and stays inert without a configured secret', async () => {
  const NEXT = { kind: 'next' };
  const mocks = { 'next/server': { NextResponse: { ...NextResponse, next: () => NEXT } } };
  const enabled = await load('proxy.js', { env: ENV, mocks });
  for (const headers of [via(DOMAIN, 'guess'), { 'x-qs-custom-domain': DOMAIN }, { 'x-qs-proxy-secret': 'guess' }]) {
    const res = enabled.proxy(proxyRequest('/', headers));
    assert.equal(res.status, 404);
  }
  assert.equal(enabled.proxy(proxyRequest('/api/shops', {})), NEXT);

  const inert = await load('proxy.js', { env: { NEXTAUTH_URL: ENV.NEXTAUTH_URL }, mocks });
  assert.equal(inert.proxy(proxyRequest('/', via())), NEXT);
  assert.equal(inert.proxy(proxyRequest('/api/storefront/shop_live/status', via(DOMAIN, 'guess'))), NEXT);
});

test('rate limiting keys on X-QS-Client-IP only when the proxy secret matches', async () => {
  const forEnv = (env) => load('lib/ratelimit.js', { env, mocks: { '@/lib/prisma': { prisma: {} } } });
  const req = (headers) => new Request('https://quickshop.kotelek.dev/api/storefront/shop_live/checkout', {
    headers: { 'x-vercel-forwarded-for': '198.51.100.9', ...headers },
  });
  // On Vercel, which sets x-vercel-forwarded-for itself; ratelimit.test.mjs covers the other hosts.
  const { getClientIp, getClientKey } = await forEnv({ ...ENV, VERCEL: '1' });
  assert.equal(getClientIp(req(via())), '203.0.113.50');
  assert.equal(getClientKey(req(via(DOMAIN, SECRET, '2001:db8:1:2::5'))), '2001:0db8:0001:0002::/64');
  assert.equal(getClientIp(req(via(DOMAIN, 'guess'))), '198.51.100.9');
  assert.equal(getClientIp(req(via(DOMAIN, SECRET, 'garbage'))), '198.51.100.9');
  assert.equal(getClientIp(req({ 'x-qs-client-ip': '203.0.113.50' })), '198.51.100.9');

  const off = await forEnv({ VERCEL: '1' });
  assert.equal(off.getClientIp(req(via())), '198.51.100.9');
});

function checkoutPrisma(shopPatch = {}) {
  const prisma = {
    $queryRaw: async () => [{ count: 1, resetAt: new Date(Date.now() + 60000) }],
    shop: {
      findUnique: async () => ({
        id: 'shop_live', name: 'Craft', currency: 'USD', locale: 'en', game: 'MINECRAFT', onboardingCompleted: true, ownerId: 'user_1',
        customDomain: DOMAIN, customDomainVerifiedAt: new Date(),
        owner: { accountType: 'PRO', deletedAt: null, deletionRequestedAt: null },
        ...shopPatch,
      }),
    },
    product: { findMany: async () => [{ id: 'prod_1', name: 'Key', price: 5, action: 'key {player}', hidden: false, maxPerOrder: null, category: null }] },
    order: { create: async () => ({}) },
    // The free order is written with its stock in one transaction.
    $transaction: async (fn) => fn(prisma),
  };
  return prisma;
}

async function checkout({ headers = {}, env = ENV, shop = {}, price } = {}) {
  const sessions = [];
  const prisma = checkoutPrisma(shop);
  if (price !== undefined) prisma.product.findMany = async () => [{ id: 'prod_1', name: 'Key', price, action: 'key', hidden: false, maxPerOrder: null, category: null }];
  const route = await load('app/api/storefront/[id]/checkout/route.js', {
    env,
    mocks: {
      '@/lib/prisma': { prisma },
      '@/lib/stripe': {
        isStripeConfigured: () => true,
        getBaseUrl: () => 'https://quickshop.kotelek.dev',
        getStripe: () => ({ checkout: { sessions: { create: async (params) => { sessions.push(params); return { id: 'cs_1', url: 'https://checkout.stripe.test/cs_1' }; } } } }),
      },
      '@/lib/stripe-accounts': { findAccountForUser: async () => 'acct_1' },
    },
  });
  const res = await route.POST(
    jsonRequest('https://quickshop.kotelek.dev/api/storefront/shop_live/checkout', { body: { nickname: 'Steve', items: [{ product_id: 'prod_1', quantity: 1 }] }, headers }),
    { params: Promise.resolve({ id: 'shop_live' }) }
  );
  return { body: await res.json(), session: sessions[0] };
}

test('Stripe returns the buyer to the custom domain they bought on, and to the quickshop link otherwise', async () => {
  const proxied = await checkout({ headers: via() });
  assert.equal(proxied.session.success_url, 'https://shop.example.com/?paid=1');
  assert.equal(proxied.session.cancel_url, 'https://shop.example.com/');

  const direct = await checkout();
  assert.equal(direct.session.success_url, 'https://quickshop.kotelek.dev/shop/shop_live?paid=1');
  assert.equal(direct.session.cancel_url, 'https://quickshop.kotelek.dev/shop/shop_live');

  for (const [label, options] of [
    ['bad secret', { headers: via(DOMAIN, 'guess') }],
    ['another domain', { headers: via('other.example.com') }],
    ['not verified', { headers: via(), shop: { customDomainVerifiedAt: null } }],
    ['downgraded', { headers: via(), shop: { owner: { accountType: 'BASIC', deletedAt: null, deletionRequestedAt: null } } }],
    ['feature off', { headers: via(), env: { NEXTAUTH_URL: ENV.NEXTAUTH_URL } }],
  ]) {
    const result = await checkout(options);
    assert.equal(result.session.success_url, 'https://quickshop.kotelek.dev/shop/shop_live?paid=1', label);
  }

  const free = await checkout({ headers: via(), price: 0 });
  assert.equal(free.body.url, 'https://shop.example.com/?paid=1');
});

function fakeResolver(table) {
  const answer = (method) => async (name) => {
    const value = table[`${method} ${name}`];
    if (value instanceof Error) throw value;
    if (value === undefined) throw Object.assign(new Error('no data'), { code: 'ENODATA' });
    return value;
  };
  return { resolve4: answer('A'), resolve6: answer('AAAA'), resolveCname: answer('CNAME'), resolveTxt: answer('TXT') };
}

test('DNS verification needs the domain pointed at the proxy and the shop\'s own TXT token', async () => {
  const { checkDomainDns } = await load('lib/custom-domain-dns.js');
  const target = { host: 'domains.quickshop.kotelek.dev', ips: ['198.51.100.10'], token: 'tok123' };
  const txt = { 'TXT _quickshop.shop.example.com': [['quickshop-verify=tok123']] };

  const cname = await checkDomainDns(DOMAIN, target, fakeResolver({ ...txt, 'CNAME shop.example.com': ['domains.quickshop.kotelek.dev.'], 'A shop.example.com': ['198.51.100.10'] }));
  assert.equal(cname.ok, true);

  const apex = await checkDomainDns('example.com', target, fakeResolver({ 'TXT _quickshop.example.com': [['quickshop-', 'verify=tok123']], 'A example.com': ['198.51.100.10'] }));
  assert.equal(apex.ok, true, 'split TXT strings are joined');

  const elsewhere = await checkDomainDns(DOMAIN, target, fakeResolver({ ...txt, 'A shop.example.com': ['104.16.1.1'] }));
  assert.equal(elsewhere.ok, false);
  assert.match(elsewhere.routing.message, /104\.16\.1\.1/);
  assert.match(elsewhere.routing.message, /Cloudflare/);

  const mixed = await checkDomainDns(DOMAIN, target, fakeResolver({ ...txt, 'A shop.example.com': ['198.51.100.10', '192.0.2.1'] }));
  assert.equal(mixed.routing.ok, false);

  const ipv6 = await checkDomainDns(DOMAIN, target, fakeResolver({ ...txt, 'A shop.example.com': ['198.51.100.10'], 'AAAA shop.example.com': ['2001:db8::99'] }));
  assert.equal(ipv6.routing.ok, false);
  assert.match(ipv6.routing.message, /AAAA/);

  const missing = await checkDomainDns(DOMAIN, target, fakeResolver({ 'CNAME shop.example.com': ['domains.quickshop.kotelek.dev'] }));
  assert.equal(missing.routing.ok, true);
  assert.equal(missing.ownership.ok, false);

  const otherToken = await checkDomainDns(DOMAIN, target, fakeResolver({ 'CNAME shop.example.com': ['domains.quickshop.kotelek.dev'], 'TXT _quickshop.shop.example.com': [['quickshop-verify=someoneelse']] }));
  assert.equal(otherToken.ok, false);
  assert.match(otherToken.ownership.message, /different value/);

  const resolvedTarget = await checkDomainDns(DOMAIN, { ...target, ips: [] }, fakeResolver({ ...txt, 'A domains.quickshop.kotelek.dev': ['198.51.100.20'], 'A shop.example.com': ['198.51.100.20'] }));
  assert.equal(resolvedTarget.ok, true, 'without a configured IP the proxy host is resolved');
});

test('the ownership token is per shop and per domain', async () => {
  const { domainToken } = await load('lib/custom-domain-server.js');
  assert.match(domainToken('shop_a', DOMAIN), /^[0-9a-f]{32}$/);
  assert.equal(domainToken('shop_a', DOMAIN), domainToken('shop_a', DOMAIN));
  assert.notEqual(domainToken('shop_a', DOMAIN), domainToken('shop_b', DOMAIN));
  assert.notEqual(domainToken('shop_a', DOMAIN), domainToken('shop_a', 'example.com'));
});

const CLOUDFLARE_HOST = { provider: { id: 'cloudflare', name: 'Cloudflare', proxy: true }, nameservers: ['javon.ns.cloudflare.com', 'teresa.ns.cloudflare.com'], failed: false };

function domainApi({ shops, user = 'user_1', ownership = [], check = { ok: true, routing: { ok: true }, ownership: { ok: true } }, env = ENV, host = CLOUDFLARE_HOST }) {
  const writes = [];
  const checks = [];
  const prisma = {
    $queryRaw: async () => [{ count: 1, resetAt: new Date(Date.now() + 60000) }],
    $transaction: async (fn) => fn(prisma),
    shop: {
      findFirst: async ({ where }) => {
        if (where.customDomain) return shops.find((s) => s.customDomain === where.customDomain && s.id !== where.id?.not) ?? null;
        return shops.find((s) => s.id === where.id) ?? null;
      },
      findUnique: async ({ where }) => shops.find((s) => s.id === where.id) ?? null,
      update: async ({ where, data }) => {
        writes.push({ id: where.id, ...data });
        const shop = shops.find((s) => s.id === where.id);
        Object.assign(shop, data);
        return shop;
      },
      updateMany: async ({ where, data }) => {
        const shop = shops.find((s) => s.id === where.id && s.customDomain === where.customDomain);
        if (!shop) return { count: 0 };
        writes.push({ id: where.id, ...data });
        Object.assign(shop, data);
        return { count: 1 };
      },
    },
  };
  return load('app/api/shops/[id]/domain/route.js', {
    env: { ...env, CUSTOM_DOMAIN_PROXY_IP: '198.51.100.10' },
    mocks: {
      '@/lib/prisma': { prisma },
      '@/lib/api': {
        requireUser: async () => ({ user: { id: user } }),
        ok: (data) => Response.json({ error: false, ...data }),
        fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
      },
      '@/lib/custom-domain-dns': {
        proxyAddresses: async ({ ips }) => ips,
        ownershipValues: async () => ({ failed: false, values: ownership }),
        checkDomainDns: async (domain, options) => {
          checks.push(options);
          return check;
        },
        dnsHost: async () => host,
        publicResolver: () => ({}),
      },
    },
  }).then((route) => ({ route, writes, checks }));
}

const ownedShop = (patch = {}) => ({ id: 'shop_mine', ownerId: 'user_1', customDomain: null, customDomainVerifiedAt: null, owner: { accountType: 'PRO' }, ...patch });
const call = async (route, method, body) => {
  const req = jsonRequest('https://quickshop.kotelek.dev/api/shops/shop_mine/domain', { method, body });
  const res = await route[method](req, { params: Promise.resolve({ id: 'shop_mine' }) });
  return { status: res.status, body: await res.json() };
};

test('the dashboard API validates, gates on Pro and the owner, and lists the exact records', async () => {
  const shops = [ownedShop()];
  const { route, writes, checks } = await domainApi({ shops });
  const added = await call(route, 'PUT', { domain: 'Shop.Example.com' });
  assert.equal(added.status, 200);
  assert.equal(added.body.domain.name, DOMAIN);
  assert.equal(added.body.domain.verified, false);
  assert.deepEqual(added.body.domain.records.map((r) => r.type), ['CNAME', 'TXT']);
  assert.deepEqual(added.body.domain.dns, {
    zone: 'example.com',
    host: 'shop',
    provider: { id: 'cloudflare', name: 'Cloudflare', proxy: true },
    nameservers: ['javon.ns.cloudflare.com', 'teresa.ns.cloudflare.com'],
    connect: null,
  });
  assert.deepEqual(writes, [{ id: 'shop_mine', customDomain: DOMAIN, customDomainVerifiedAt: null }]);

  assert.equal((await call(route, 'PUT', { domain: '10.0.0.1' })).status, 400);
  assert.equal((await call(route, 'PUT', { domain: 'x.quickshop.kotelek.dev' })).status, 400);

  const checked = await call(route, 'POST');
  assert.equal(checked.body.domain.verified, true);
  assert.equal(checked.body.domain.live, true);
  assert.equal(checks[0].cloudflare, true, 'the check knows the zone is on Cloudflare');

  const basic = await domainApi({ shops: [ownedShop({ owner: { accountType: 'BASIC' } })] });
  assert.equal((await call(basic.route, 'PUT', { domain: DOMAIN })).status, 403);

  const member = await domainApi({ shops: [ownedShop()], user: 'user_2' });
  assert.equal((await call(member.route, 'PUT', { domain: DOMAIN })).status, 403);
  assert.equal((await call(member.route, 'DELETE')).status, 403);

  const off = await domainApi({ shops: [ownedShop()], env: { NEXTAUTH_URL: ENV.NEXTAUTH_URL } });
  assert.deepEqual((await call(off.route, 'GET')).body, { error: false, enabled: false });
  assert.equal((await call(off.route, 'PUT', { domain: DOMAIN })).status, 404);
});

test('a failed DNS check never verifies, and removing the domain clears it', async () => {
  const shops = [ownedShop({ customDomain: DOMAIN })];
  const failing = await domainApi({ shops, check: { ok: false, routing: { ok: false, message: 'x' }, ownership: { ok: true, message: 'y' } } });
  const checked = await call(failing.route, 'POST');
  assert.equal(checked.body.check.ok, false);
  assert.equal(checked.body.domain.verified, false);
  assert.equal(failing.writes.length, 0);

  const removed = await call(failing.route, 'DELETE');
  assert.equal(removed.body.domain, null);
  assert.deepEqual(failing.writes, [{ id: 'shop_mine', customDomain: null, customDomainVerifiedAt: null }]);
});

test('a domain held by another store moves only when DNS carries the new store\'s token and not the holder\'s', async () => {
  const { domainToken } = await load('lib/custom-domain-server.js');
  const mine = `quickshop-verify=${domainToken('shop_mine', DOMAIN)}`;
  const theirs = `quickshop-verify=${domainToken('shop_other', DOMAIN)}`;
  const holder = () => ({ id: 'shop_other', ownerId: 'user_9', customDomain: DOMAIN, customDomainVerifiedAt: new Date(), owner: { accountType: 'PRO' } });

  for (const ownership of [[], [theirs], [mine, theirs]]) {
    const { route, writes } = await domainApi({ shops: [ownedShop(), holder()], ownership });
    const res = await call(route, 'PUT', { domain: DOMAIN });
    assert.equal(res.status, 409, JSON.stringify(ownership));
    assert.equal(res.body.record.value, mine);
    assert.match(res.body.message, /delete any other quickshop-verify= TXT record with the same name/);
    assert.equal(writes.length, 0);
  }

  const shops = [ownedShop(), holder()];
  const { route, writes } = await domainApi({ shops, ownership: [mine] });
  assert.equal((await call(route, 'PUT', { domain: DOMAIN })).status, 200);
  assert.deepEqual(writes, [
    { id: 'shop_other', customDomain: null, customDomainVerifiedAt: null },
    { id: 'shop_mine', customDomain: DOMAIN, customDomainVerifiedAt: null },
  ]);
});

function StorefrontProducts() {}
function StorefrontNetwork() {}
function StorefrontMotd() {}

async function storefrontPage({ headers = {}, env = ENV, shop: patch = {} } = {}) {
  const shop = {
    id: 'shop_live', name: 'Craft', logo: null, currency: 'USD', locale: 'en', theme: null, networkIp: null, onboardingCompleted: true,
    customDomain: DOMAIN, customDomainVerifiedAt: new Date(), owner: { accountType: 'PRO', stripeAccountId: 'acct_live' }, categories: [],
    products: [{ id: 'prod_0123456789abcdef', name: 'VIP', icon: null, price: 5, categoryId: null, updatedAt: new Date('2026-12-02T00:00:00Z') }],
    _count: { products: 1 },
    updatedAt: new Date('2026-12-01T00:00:00Z'),
    ...patch,
  };
  const prisma = { shop: { findUnique: async () => shop }, theme: { findUnique: async () => null }, $queryRaw: async () => [] };
  const mocks = {
    'react/jsx-runtime': jsxRuntime(),
    'next/link': { default: 'Link' },
    'next/navigation': { notFound: () => { throw new Error('NEXT_NOT_FOUND'); } },
    'next/headers': { headers: async () => new Headers(headers) },
    '@/lib/prisma': { prisma },
    '@/lib/mcstatus': { fetchPlayerCount: async () => null },
    '@/components/storefront/StorefrontProducts': { default: StorefrontProducts },
    '@/components/storefront/StorefrontNetwork': { default: StorefrontNetwork },
    '@/components/storefront/StorefrontMotd': { default: StorefrontMotd },
  };
  const page = await load('app/shop/[id]/page.js', { jsx: true, env, mocks });
  const crawl = await load('lib/storefront-crawl.js', { env, mocks: { '@/lib/prisma': { prisma } } });
  const params = Promise.resolve({ id: 'shop_live' });
  const request = new Request('https://quickshop.kotelek.dev/shop/shop_live/sitemap', { headers });
  return {
    metadata: await page.generateMetadata({ params }),
    tree: await page.default({ params, searchParams: Promise.resolve({}) }),
    sitemap: await (await crawl.sitemapResponse(request, 'shop_live')).text(),
    robots: await (await crawl.robotsResponse(request, 'shop_live')).text(),
  };
}

function productHrefs(node, out = []) {
  if (!node || typeof node !== 'object') return out;
  if (node.type === StorefrontProducts) out.push(...node.props.products.map((product) => product.href));
  for (const child of [node.props?.children].flat(Infinity)) productHrefs(child, out);
  return out;
}

function hrefs(node, out = []) {
  if (!node || typeof node !== 'object') return out;
  if (typeof node.props?.href === 'string') out.push(node.props.href);
  const kids = node.props?.children;
  for (const child of [kids].flat(Infinity)) hrefs(child, out);
  return out;
}

test('metadata, canonical, sitemap and footer links use the custom domain only when the request came through the proxy', async () => {
  const proxied = await storefrontPage({ headers: via() });
  assert.equal(String(proxied.metadata.metadataBase), 'https://shop.example.com/');
  assert.equal(proxied.metadata.alternates.canonical, 'https://shop.example.com/');
  assert.equal(proxied.metadata.openGraph.url, 'https://shop.example.com/');
  assert.match(proxied.sitemap, /<loc>https:\/\/shop\.example\.com\/<\/loc>/);
  assert.match(proxied.robots, /Sitemap: https:\/\/shop\.example\.com\/sitemap\.xml/);
  const links = hrefs(proxied.tree);
  assert.ok(links.includes('https://quickshop.kotelek.dev/'), 'the quickshop credit leaves the custom domain');
  assert.ok(links.includes('https://quickshop.kotelek.dev/terms?lang=en'));
  assert.ok(links.includes('https://quickshop.kotelek.dev/cookies?lang=en'));

  assert.match(proxied.sitemap, /<loc>https:\/\/shop\.example\.com\/products\/vip-0123456789abcdef<\/loc>/);
  assert.deepEqual(productHrefs(proxied.tree), ['/products/vip-0123456789abcdef'], 'product links stay on the custom domain');

  // The platform copy of a store with a live custom domain names the custom domain as canonical, keeps
  // its visitors where they are (relative links, no redirect) and lists nothing in its own sitemap.
  for (const options of [{}, { headers: via(DOMAIN, 'guess') }]) {
    const direct = await storefrontPage(options);
    assert.equal(direct.metadata.metadataBase, undefined);
    assert.equal(direct.metadata.alternates.canonical, 'https://shop.example.com/');
    assert.doesNotMatch(direct.sitemap, /<loc>/);
    assert.ok(hrefs(direct.tree).includes('/terms?lang=en'));
    assert.deepEqual(productHrefs(direct.tree), ['/shop/shop_live/products/vip-0123456789abcdef']);
  }

  // A domain that is not live (here: the plan no longer includes custom domains) never becomes canonical.
  const lapsed = await storefrontPage({ headers: via(), shop: { owner: { accountType: 'BASIC', stripeAccountId: 'acct_live' } } });
  assert.equal(lapsed.metadata.metadataBase, undefined);
  assert.equal(lapsed.metadata.alternates.canonical, 'https://quickshop.kotelek.dev/shop/shop_live');
  assert.match(lapsed.sitemap, /<loc>https:\/\/quickshop\.kotelek\.dev\/shop\/shop_live<\/loc>/);
  assert.ok(hrefs(lapsed.tree).includes('/terms?lang=en'));
});

test('the site header and cookie banner decide from the route segment, which a custom domain rewrite keeps', async () => {
  const render = async (file, navigation) => load(file, { jsx: true, mocks: { 'react/jsx-runtime': jsxRuntime(), 'next/navigation': navigation } });
  const header = (segment) => render('components/ConditionalHeader.js', { useSelectedLayoutSegment: () => segment });
  assert.equal((await header('shop')).default({ children: 'HEADER' }).type, 'Fragment');
  assert.equal((await header(null)).default({ children: 'HEADER' }), 'HEADER');
  assert.equal((await header('terms')).default({ children: 'HEADER' }), 'HEADER');

  const consent = await (await import('node:fs/promises')).readFile(new URL('../src/components/CookieConsent.js', import.meta.url), 'utf8');
  assert.match(consent, /useSelectedLayoutSegments/);
  assert.doesNotMatch(consent, /usePathname|next\/link/);
});

test('the docs describe custom domains, with the DNS steps and fixes, only once the feature is switched on', async () => {
  const off = await load('content/docs.js');
  assert.equal(off.DOCS.some((article) => article.slug === 'custom-domain'), false);
  assert.doesNotMatch(JSON.stringify(off.DOCS), /Custom domain|_quickshop/);

  const on = await load('content/docs.js', { env: ENV });
  const article = on.DOCS.find((article) => article.slug === 'custom-domain');
  const text = JSON.stringify(article);
  for (const fact of ['CNAME named shop', 'domains.quickshop.kotelek.dev', 'A record named @', '_quickshop', '48 hours', 'DNS only (grey cloud)', 'come with the Pro and Network plans']) {
    assert.ok(text.includes(fact), fact);
  }
  assert.match(JSON.stringify(on.DOCS.find((a) => a.slug === 'plans')), /"Custom domain","No","Yes","Yes"/);
});
