import assert from 'node:assert/strict';
import { createPublicKey, createVerify, generateKeyPairSync } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { jsonRequest, load } from './helpers/load.mjs';

const plain = (value) => JSON.parse(JSON.stringify(value));
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const PRIVATE_PEM = privateKey.export({ type: 'pkcs8', format: 'pem' });
const PUBLIC_PEM = publicKey.export({ type: 'spki', format: 'pem' });
const KEY_ENV = { DOMAIN_CONNECT_PRIVATE_KEY: Buffer.from(PRIVATE_PEM).toString('base64') };
const CLOUDFLARE_TXT = 'api.cloudflare.com/client/v4/dns/domainconnect';
const SETTINGS = {
  providerId: 'cloudflare.com',
  providerName: 'cloudflare',
  urlSyncUX: 'https://dash.cloudflare.com/domainconnect',
  urlAPI: 'https://api.cloudflare.com/client/v4/dns/domainconnect',
};

function verifies(signed, sig, key = publicKey) {
  return createVerify('RSA-SHA256').update(signed).verify(key, sig, 'base64');
}

function splitApply(url) {
  const query = url.slice(url.indexOf('?') + 1);
  const keyAt = query.indexOf('&key=');
  const tail = query.slice(keyAt + 1).split('&');
  return { query, signed: query.slice(0, keyAt), names: query.split('&').map((pair) => pair.split('=')[0]), tail };
}

test('the apply URL is signed over the sorted query, with key before sig and sig last', async () => {
  const dc = await load('lib/domain-connect.js', { env: KEY_ENV });
  const config = dc.domainConnectConfig(KEY_ENV);
  assert.equal(config.keyHost, '_dck1');
  const url = dc.applyUrl({
    urlSyncUX: SETTINGS.urlSyncUX,
    zone: 'kakobuy.md',
    host: 'shop',
    token: '88f5c685f6cb63ebe3554b4da4632191',
    ip: '198.51.100.10',
    redirectUri: 'https://quickshop.kotelek.dev/app/shop/shop_1/setup?domain_connect=1',
  }, config);

  assert.ok(url.startsWith('https://dash.cloudflare.com/domainconnect/v2/domainTemplates/providers/quickshop.kotelek.dev/services/storefront/apply?'));
  const { signed, names, tail } = splitApply(url);
  assert.deepEqual(names, ['domain', 'host', 'redirect_uri', 'token', 'key', 'sig']);
  assert.equal(tail[0], 'key=_dck1');
  assert.ok(tail[1].startsWith('sig='));
  assert.equal(tail.length, 2, 'sig is the last parameter');
  assert.equal(signed, 'domain=kakobuy.md&host=shop&redirect_uri=https%3A%2F%2Fquickshop.kotelek.dev%2Fapp%2Fshop%2Fshop_1%2Fsetup%3Fdomain_connect%3D1&token=88f5c685f6cb63ebe3554b4da4632191');
  const sig = decodeURIComponent(tail[1].slice(4));
  assert.doesNotMatch(tail[1].slice(4), /[+/=]/, 'the base64 signature is URL encoded');
  assert.ok(verifies(signed, sig), 'the public key verifies the signature');
  assert.equal(verifies(signed.replace('kakobuy.md', 'evil.md'), sig), false, 'a changed parameter breaks the signature');

  const apex = dc.applyUrl({ urlSyncUX: SETTINGS.urlSyncUX, zone: 'kakobuy.md', host: '', token: 'abc', ip: '198.51.100.10', redirectUri: 'https://quickshop.kotelek.dev/x' }, config);
  assert.match(apex, /\/services\/storefront-apex\/apply\?domain=kakobuy\.md&ip=198\.51\.100\.10&redirect_uri=/);
  assert.doesNotMatch(apex, /[?&]host=/);
  const parts = splitApply(apex);
  assert.ok(verifies(parts.signed, decodeURIComponent(parts.tail[1].slice(4))));
});

test('the public key TXT fragments rebuild the key that verifies the signature', async () => {
  const dc = await load('lib/domain-connect.js');
  const { publicKeyRecords } = await import('../deploy/domain-connect/public-key-records.mjs');
  const records = publicKeyRecords(PRIVATE_PEM);
  assert.deepEqual(publicKeyRecords(PUBLIC_PEM), records, 'the private and public PEM give the same records');
  assert.ok(records.length >= 2);
  records.forEach((record, index) => {
    assert.match(record, new RegExp(`^p=${index + 1},a=RS256,d=[A-Za-z0-9+/=]+$`));
    assert.ok(record.length <= 255, 'each value fits one TXT string');
  });
  assert.equal(records.join('').includes('PRIVATE'), false);
  const body = [...records].reverse().sort().map((record) => record.split(',d=')[1]).join('');
  const rebuilt = createPublicKey({ key: Buffer.from(body, 'base64'), format: 'der', type: 'spki' });
  const query = dc.signQuery('domain=example.com&token=abc', dc.domainConnectConfig(KEY_ENV));
  const sig = decodeURIComponent(query.split('&sig=')[1]);
  assert.ok(verifies('domain=example.com&token=abc', sig, rebuilt));
});

test('Domain Connect stays off without a usable key and accepts a raw or Base64 PEM', async () => {
  const dc = await load('lib/domain-connect.js');
  assert.equal(dc.domainConnectConfig({}), null);
  assert.equal(dc.domainConnectConfig({ DOMAIN_CONNECT_PRIVATE_KEY: 'not a key' }), null);
  assert.equal(dc.domainConnectConfig({ DOMAIN_CONNECT_PRIVATE_KEY: Buffer.from('-----BEGIN PRIVATE KEY-----\nAAAA\n-----END PRIVATE KEY-----\n').toString('base64') }), null);
  assert.equal(dc.domainConnectConfig({ ...KEY_ENV, DOMAIN_CONNECT_KEY_HOST: 'bad host!' }), null);
  assert.ok(dc.domainConnectConfig({ DOMAIN_CONNECT_PRIVATE_KEY: PRIVATE_PEM.replace(/\n/g, '\\n') }));
  assert.equal(dc.domainConnectConfig({ ...KEY_ENV, DOMAIN_CONNECT_KEY_HOST: '_dck2' }).keyHost, '_dck2');
});

test('zones come from the Public Suffix List, including multi-label suffixes', async () => {
  const { domainZone, isApexDomain, relativeName } = await load('lib/custom-domain-zone.js');
  const cases = {
    'shop.kakobuy.md': { zone: 'kakobuy.md', host: 'shop' },
    'example.com': { zone: 'example.com', host: '' },
    'shop.example.co.uk': { zone: 'example.co.uk', host: 'shop' },
    'a.b.example.com.pl': { zone: 'example.com.pl', host: 'a.b' },
    'sklep.example.waw.pl': { zone: 'example.waw.pl', host: 'sklep' },
    'store.example.com.au': { zone: 'example.com.au', host: 'store' },
    'shop.name.eu.org': { zone: 'name.eu.org', host: 'shop' },
    'Shop.Example.COM.': { zone: 'example.com', host: 'shop' },
  };
  for (const [domain, expected] of Object.entries(cases)) assert.deepEqual(plain(domainZone(domain)), expected, domain);
  assert.equal(isApexDomain('example.co.uk'), true);
  assert.equal(isApexDomain('shop.example.co.uk'), false);
  assert.equal(relativeName('_quickshop.shop.example.co.uk', 'example.co.uk'), '_quickshop.shop');
  assert.equal(relativeName('example.co.uk', 'example.co.uk'), '@');
});

test('the DNS host is recognised from the nameservers, Cloudflare first', async () => {
  const { detectDnsProvider } = await load('lib/dns-provider.js');
  const id = (...ns) => detectDnsProvider(ns).id;
  assert.equal(id('javon.ns.cloudflare.com.', 'teresa.ns.cloudflare.com.'), 'cloudflare');
  assert.equal(detectDnsProvider(['JAVON.NS.CLOUDFLARE.COM']).proxy, true);
  assert.equal(id('ns31.domaincontrol.com'), 'godaddy');
  assert.equal(id('dns1.registrar-servers.com'), 'namecheap');
  assert.equal(id('dns200.anycast.me', 'ns104.ovh.net'), 'ovh');
  assert.equal(id('ns-199.awsdns-24.com', 'ns-1982.awsdns-55.co.uk'), 'route53');
  assert.equal(id('ns-cloud-a1.googledomains.com'), 'google');
  assert.equal(id('ns1.dns-parking.com'), 'hostinger');
  assert.equal(id('ns-1and1.ui-dns.de'), 'ionos');
  assert.equal(id('curitiba.ns.porkbun.com'), 'porkbun');
  assert.equal(id('ns1.vercel-dns.com'), 'vercel');
  assert.equal(id('dns.home.pl'), 'homepl');
  assert.equal(id('ns1.nazwa.pl'), 'nazwapl');
  assert.equal(id('ns1.cyberfolks.pl'), 'cyberfolks');
  assert.equal(id('edns4.ultradns.net', 'ns1.cloudflare.com.evil.net', 'notcloudflare.com'), 'other');
  assert.equal(id('ns1.example.net', 'kate.ns.cloudflare.com'), 'cloudflare');
  assert.deepEqual(plain(detectDnsProvider([])), { id: 'other', name: null, proxy: false });
});

function fakeResolver(table) {
  const answer = (method) => async (name) => {
    const value = table[`${method} ${name}`];
    if (value instanceof Error) throw value;
    if (value === undefined) throw Object.assign(new Error('no data'), { code: 'ENODATA' });
    return value;
  };
  return { resolve4: answer('A'), resolve6: answer('AAAA'), resolveCname: answer('CNAME'), resolveTxt: answer('TXT'), resolveNs: answer('NS') };
}

const TARGET = { host: 'domains.quickshop.kotelek.dev', ips: ['198.51.100.10'], token: 'tok123' };
const TXT_OK = { 'TXT _quickshop.shop.kakobuy.md': [['quickshop-verify=tok123']] };

test('the DNS check names the exact problem: proxied, wrong target, extra or IPv6 records, missing TXT', async () => {
  const { checkDomainDns, isCloudflareIp } = await load('lib/custom-domain-dns.js');
  for (const ip of ['104.21.32.1', '172.67.1.1', '188.114.97.3', '2606:4700:3030::6815:2001', '2a06:98c1:3120::3']) assert.equal(isCloudflareIp(ip), true, ip);
  for (const ip of ['198.51.100.10', '31.182.125.197', '2001:db8::1', 'not-an-ip']) assert.equal(isCloudflareIp(ip), false, ip);

  const proxied = { ...TXT_OK, 'A shop.kakobuy.md': ['104.21.32.1', '172.67.1.1'], 'AAAA shop.kakobuy.md': ['2606:4700:3030::6815:2001'] };
  const onCloudflare = await checkDomainDns('shop.kakobuy.md', { ...TARGET, cloudflare: true }, fakeResolver(proxied));
  assert.equal(onCloudflare.routing.code, 'proxied');
  assert.match(onCloudflare.routing.message, /CNAME record named shop is proxied \(orange cloud\)/);
  assert.match(onCloudflare.routing.message, /DNS only/);
  assert.equal(onCloudflare.ownership.ok, true);
  const elsewhere = await checkDomainDns('shop.kakobuy.md', TARGET, fakeResolver(proxied));
  assert.equal(elsewhere.routing.code, 'proxied');
  assert.match(elsewhere.routing.message, /Cloudflare proxy addresses \(104\.21\.32\.1\)/);

  const apexProxied = await checkDomainDns('kakobuy.md', { ...TARGET, cloudflare: true }, fakeResolver({ 'A kakobuy.md': ['104.21.32.1'] }));
  assert.match(apexProxied.routing.message, /A record named @ is proxied/);

  const wrongCname = await checkDomainDns('shop.kakobuy.md', TARGET, fakeResolver({ ...TXT_OK, 'CNAME shop.kakobuy.md': ['shops.myshopify.com.'], 'A shop.kakobuy.md': ['23.227.38.65'] }));
  assert.equal(wrongCname.routing.code, 'wrong_target');
  assert.match(wrongCname.routing.message, /CNAME named shop points to shops\.myshopify\.com\. Change it to domains\.quickshop\.kotelek\.dev/);

  const wrongA = await checkDomainDns('kakobuy.md', TARGET, fakeResolver({ 'A kakobuy.md': ['192.0.2.1'] }));
  assert.equal(wrongA.routing.code, 'wrong_target');
  assert.match(wrongA.routing.message, /A record named @ points to 192\.0\.2\.1\. Change it to 198\.51\.100\.10/);

  const subdomainA = await checkDomainDns('shop.kakobuy.md', TARGET, fakeResolver({ ...TXT_OK, 'A shop.kakobuy.md': ['192.0.2.1'] }));
  assert.match(subdomainA.routing.message, /Replace it with a CNAME named shop/);

  const extra = await checkDomainDns('kakobuy.md', TARGET, fakeResolver({ 'A kakobuy.md': ['198.51.100.10', '192.0.2.1'] }));
  assert.equal(extra.routing.code, 'extra');
  assert.match(extra.routing.message, /extra A record named @ that points to 192\.0\.2\.1/);

  const aaaa = await checkDomainDns('shop.kakobuy.md', TARGET, fakeResolver({ ...TXT_OK, 'CNAME shop.kakobuy.md': [], 'A shop.kakobuy.md': ['198.51.100.10'], 'AAAA shop.kakobuy.md': ['2001:db8::99'] }));
  assert.equal(aaaa.routing.code, 'aaaa');
  assert.match(aaaa.routing.message, /Delete the AAAA record named shop/);

  const missing = await checkDomainDns('shop.kakobuy.md', TARGET, fakeResolver({ 'CNAME shop.kakobuy.md': ['domains.quickshop.kotelek.dev'] }));
  assert.equal(missing.routing.ok, true);
  assert.equal(missing.ownership.code, 'missing');
  assert.match(missing.ownership.message, /No TXT record named _quickshop\.shop yet/);

  const nothing = await checkDomainDns('shop.kakobuy.md', TARGET, fakeResolver({}));
  assert.equal(nothing.routing.code, 'missing');
  assert.match(nothing.routing.message, /No CNAME record for shop\.kakobuy\.md yet/);
});

function fakeFetch(routes) {
  const calls = [];
  const fetcher = async (url, init) => {
    calls.push({ url: String(url), init });
    const route = routes[String(url)];
    if (!route) throw new Error(`unexpected fetch ${url}`);
    if (route instanceof Error) throw route;
    const body = typeof route.body === 'string' ? route.body : JSON.stringify(route.body ?? {});
    return new Response(body, { status: route.status ?? 200, headers: route.headers ?? { 'content-type': 'application/json' } });
  };
  return { fetcher, calls };
}

const settingsUrl = (zone) => `https://api.cloudflare.com/client/v4/dns/domainconnect/v2/${zone}/settings`;
const templateUrl = (service) => `https://api.cloudflare.com/client/v4/dns/domainconnect/v2/domainTemplates/providers/quickshop.kotelek.dev/services/${service}`;

test('discovery only follows allowlisted _domainconnect hosts and checks the template is onboarded', async () => {
  const dc = await load('lib/domain-connect.js');
  const now = 1_000_000;

  for (const [zone, value] of [
    ['evil1.example', 'attacker.example/dc'],
    ['evil2.example', '169.254.169.254'],
    ['evil3.example', 'http://localhost:3000'],
    ['evil4.example', 'api.cloudflare.com.attacker.example/client/v4/dns/domainconnect'],
  ]) {
    const { fetcher, calls } = fakeFetch({});
    const found = await dc.domainConnectOffer(zone, { apex: false, resolver: fakeResolver({ [`TXT _domainconnect.${zone}`]: [[value]] }), fetcher, now });
    assert.equal(found, null, value);
    assert.equal(calls.length, 0, `${value} must not be fetched`);
  }

  const resolver = fakeResolver({ 'TXT _domainconnect.kakobuy.md': [['api.cloudflare.com/client/v4/dns/', 'domainconnect']] });
  const { fetcher, calls } = fakeFetch({ [settingsUrl('kakobuy.md')]: { body: SETTINGS }, [templateUrl('storefront')]: { body: {} } });
  const offer = await dc.domainConnectOffer('kakobuy.md', { apex: false, resolver, fetcher, now });
  assert.deepEqual(plain(offer), { provider: { id: 'cloudflare', name: 'Cloudflare' }, urlSyncUX: SETTINGS.urlSyncUX, urlAPI: SETTINGS.urlAPI, serviceId: 'storefront' });
  assert.deepEqual(calls.map((call) => call.url), [settingsUrl('kakobuy.md'), templateUrl('storefront')]);
  for (const call of calls) {
    assert.equal(call.init.redirect, 'error');
    assert.ok(call.init.signal, 'every request has a timeout');
  }
  await dc.domainConnectOffer('kakobuy.md', { apex: false, resolver, fetcher, now: now + 1000 });
  assert.equal(calls.length, 2, 'settings and template support are cached');

  const notOnboarded = fakeFetch({ [settingsUrl('other.md')]: { body: SETTINGS }, [templateUrl('storefront-apex')]: { status: 404, body: { error: 'unknown template' } } });
  const apexOffer = await dc.domainConnectOffer('other.md', { apex: true, resolver: fakeResolver({ 'TXT _domainconnect.other.md': [[CLOUDFLARE_TXT]] }), fetcher: notOnboarded.fetcher, now });
  assert.equal(apexOffer, null);
});

test('discovery refuses settings that point elsewhere, oversized answers and failures', async () => {
  const dc = await load('lib/domain-connect.js');
  const now = 2_000_000;
  const cases = {
    'redirected.md': { body: { ...SETTINGS, urlSyncUX: 'https://dash.cloudflare.com.attacker.example/domainconnect' } },
    'plainhttp.md': { body: { ...SETTINGS, urlAPI: 'http://api.cloudflare.com/client/v4/dns/domainconnect' } },
    'internal.md': { body: { ...SETTINGS, urlAPI: 'https://169.254.169.254/latest' } },
    'huge.md': { body: { ...SETTINGS, pad: 'x'.repeat(20_000) } },
    'declared.md': { body: SETTINGS, headers: { 'content-length': '99999999' } },
    'broken.md': { body: 'not json' },
    'down.md': { status: 503, body: {} },
    'timeout.md': new Error('The operation was aborted due to timeout'),
  };
  const control = fakeFetch({ [settingsUrl('control.md')]: { body: { ...SETTINGS, pad: 'x'.repeat(1000) } }, [templateUrl('storefront')]: { body: {} } });
  assert.ok(await dc.domainConnectOffer('control.md', { apex: false, resolver: fakeResolver({ 'TXT _domainconnect.control.md': [[CLOUDFLARE_TXT]] }), fetcher: control.fetcher, now }));
  for (const [zone, route] of Object.entries(cases)) {
    const { fetcher, calls } = fakeFetch({ [settingsUrl(zone)]: route });
    const offer = await dc.domainConnectOffer(zone, { apex: false, resolver: fakeResolver({ [`TXT _domainconnect.${zone}`]: [[CLOUDFLARE_TXT]] }), fetcher, now });
    assert.equal(offer, null, zone);
    assert.deepEqual(calls.map((call) => call.url), [settingsUrl(zone)], `${zone} never reaches a second host`);
  }
});

test('the templates in deploy/domain-connect match what the code applies', async () => {
  const dc = await load('lib/domain-connect.js');
  const { DEFAULT_PROXY_HOST } = await load('lib/custom-domain-server.js');
  const dir = new URL('../deploy/domain-connect/', import.meta.url);
  const templates = {};
  for (const service of Object.values(dc.SERVICES)) {
    const file = `${dc.PROVIDER_ID}.${service}.json`;
    templates[service] = JSON.parse(await readFile(new URL(file, dir), 'utf8'));
    const template = templates[service];
    assert.equal(template.providerId, dc.PROVIDER_ID, file);
    assert.equal(template.serviceId, service, file);
    assert.equal(template.providerName, 'quickshop');
    assert.equal(template.syncBlock, false);
    assert.equal(template.syncPubKeyDomain, 'quickshop.kotelek.dev');
    assert.equal(template.syncRedirectDomain, 'quickshop.kotelek.dev');
    assert.equal(template.warnPhishing, undefined, 'signed templates never set warnPhishing');
    assert.match(template.logoUrl, /^https:\/\/quickshop\.kotelek\.dev\//);
    assert.ok(Number.isInteger(template.version) && template.version >= 1);
    assert.equal(JSON.stringify(template).includes('%host%'), false);
    const txt = template.records.filter((record) => record.type === 'TXT');
    assert.deepEqual(plain(txt), [{ type: 'TXT', host: '_quickshop', data: 'quickshop-verify=%token%', ttl: 3600, txtConflictMatchingMode: 'Prefix', txtConflictMatchingPrefix: 'quickshop-verify=' }]);
    assert.equal(template.records.some((record) => record.type === 'APEXCNAME'), false, 'Cloudflare refuses APEXCNAME');
  }

  const sub = templates[dc.SERVICES.subdomain];
  assert.equal(sub.hostRequired, true, 'a CNAME at the applied host needs hostRequired');
  assert.deepEqual(plain(sub.records[0]), { type: 'CNAME', host: '@', pointsTo: DEFAULT_PROXY_HOST, ttl: 3600 });
  const apex = templates[dc.SERVICES.apex];
  assert.equal(apex.hostRequired, undefined);
  assert.deepEqual(plain(apex.records[0]), { type: 'A', host: '@', pointsTo: '%ip%', ttl: 3600 });

  const variables = (template) => [...JSON.stringify(template.records).matchAll(/%([a-z]+)%/g)].map((match) => match[1]).sort();
  const config = dc.domainConnectConfig(KEY_ENV);
  for (const [service, template] of Object.entries(templates)) {
    const url = dc.applyUrl({ urlSyncUX: SETTINGS.urlSyncUX, zone: 'kakobuy.md', host: service === dc.SERVICES.apex ? '' : 'shop', token: 't', ip: '198.51.100.10', redirectUri: 'https://quickshop.kotelek.dev/' }, config);
    const sent = new URL(url).searchParams;
    for (const name of new Set(variables(template))) assert.ok(sent.get(name), `${service} sends %${name}%`);
  }
});

test('the connect endpoint hands the owner a signed URL that returns to the shop settings', async () => {
  const shop = { id: 'shop_mine', ownerId: 'user_1', customDomain: 'shop.kakobuy.md', customDomainVerifiedAt: null, owner: { accountType: 'PRO' } };
  const route = async ({ env = KEY_ENV, user = 'user_1', template = 200, domain = shop.customDomain } = {}) => {
    const { fetcher } = fakeFetch({ [settingsUrl('kakobuy.md')]: { body: SETTINGS }, [templateUrl('storefront')]: { status: template, body: {} } });
    const mod = await load('app/api/shops/[id]/domain/connect/route.js', {
      env: { CUSTOM_DOMAIN_PROXY_SECRET: 'x'.repeat(40), CUSTOM_DOMAIN_PROXY_IP: '198.51.100.10', NEXTAUTH_URL: 'https://quickshop.kotelek.dev', ...env },
      globals: { fetch: fetcher },
      mocks: {
        '@/lib/prisma': { prisma: { $queryRaw: async () => [{ count: 1, resetAt: new Date(Date.now() + 60000) }], shop: { findFirst: async () => ({ ...shop, customDomain: domain }) } } },
        '@/lib/api': {
          requireUser: async () => ({ user: { id: user } }),
          ok: (data) => Response.json({ error: false, ...data }),
          fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
        },
        '@/lib/custom-domain-dns': {
          proxyAddresses: async ({ ips }) => ips,
          publicResolver: () => fakeResolver({ 'TXT _domainconnect.kakobuy.md': [[CLOUDFLARE_TXT]] }),
          dnsHost: async () => ({ provider: { id: 'cloudflare', name: 'Cloudflare', proxy: true }, nameservers: ['javon.ns.cloudflare.com'], failed: false }),
        },
      },
    });
    const res = await mod.POST(jsonRequest('https://quickshop.kotelek.dev/api/shops/shop_mine/domain/connect'), { params: Promise.resolve({ id: 'shop_mine' }) });
    return { status: res.status, body: await res.json() };
  };

  const granted = await route();
  assert.equal(granted.status, 200);
  assert.equal(granted.body.provider, 'Cloudflare');
  const url = new URL(granted.body.url);
  assert.equal(url.origin, 'https://dash.cloudflare.com');
  assert.equal(url.searchParams.get('domain'), 'kakobuy.md');
  assert.equal(url.searchParams.get('host'), 'shop');
  assert.equal(url.searchParams.get('redirect_uri'), 'https://quickshop.kotelek.dev/app/shop/shop_mine/setup?domain_connect=1');
  assert.match(url.searchParams.get('token'), /^[0-9a-f]{32}$/);
  const { signed, tail } = splitApply(granted.body.url);
  assert.ok(verifies(signed, decodeURIComponent(tail[1].slice(4))));

  assert.equal((await route({ env: { DOMAIN_CONNECT_PRIVATE_KEY: '' } })).status, 404, 'off without a key');
  assert.equal((await route({ user: 'user_2' })).status, 403, 'members cannot connect');
  assert.equal((await route({ template: 404 })).status, 409, 'not offered until Cloudflare onboards the template');
  assert.equal((await route({ domain: null })).status, 400);
});

test('the docs explain the Connect with Cloudflare flow only once a signing key is configured', async () => {
  const base = { CUSTOM_DOMAIN_PROXY_SECRET: 'x'.repeat(40) };
  const without = JSON.stringify((await load('content/docs.js', { env: base })).DOCS.find((article) => article.slug === 'custom-domain'));
  assert.doesNotMatch(without, /Connect with Cloudflare/);
  assert.match(without, /DNS only \(grey cloud\)/);
  const withKey = JSON.stringify((await load('content/docs.js', { env: { ...base, ...KEY_ENV } })).DOCS.find((article) => article.slug === 'custom-domain'));
  assert.match(withKey, /Connect with Cloudflare/);
  assert.match(withKey, /Add records by hand/);
});
