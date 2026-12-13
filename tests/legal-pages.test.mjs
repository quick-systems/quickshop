import assert from 'node:assert/strict';
import { test } from 'node:test';

import { jsxRuntime, load } from './helpers/load.mjs';

const NOT_FOUND = 'NEXT_NOT_FOUND';
const query = (value = {}) => Promise.resolve(value);
const host = (value) => JSON.parse(JSON.stringify(value));

async function render(node) {
  if (node === null || node === undefined || node === false || node === true) return [];
  if (typeof node === 'string' || typeof node === 'number') return [String(node)];
  if (typeof node?.then === 'function') return render(await node);
  if (Array.isArray(node)) return (await Promise.all(node.map(render))).flat();
  if (typeof node.type === 'function') return render(await node.type(node.props ?? {}));
  return [{ type: node.type, props: node.props ?? {} }, ...(await render(node.props?.children))];
}
const texts = (nodes) => nodes.filter((node) => typeof node === 'string').join(' ');
const hrefs = (nodes) => nodes.filter((node) => node?.type === 'a').map((node) => node.props.href);

async function pages(env, { userId = null } = {}) {
  const navigation = { notFound: () => { throw new Error(NOT_FOUND); } };
  const prisma = { account: { findMany: async ({ where }) => (where.userId === userId ? [{ providerAccountId: '123456789012345678' }] : []) } };
  const LegalDocument = await load('components/legal/LegalDocument.js', {
    env,
    jsx: true,
    mocks: {
      'react/jsx-runtime': jsxRuntime(),
      'next/link': { default: (props) => ({ type: 'a', props }) },
      '@/components/legal/CookieSettingsButton': { default: () => ({ type: 'button', props: { children: 'cookie-settings' } }) },
    },
  });
  const legalPages = await load('components/legal/legal-pages.js', {
    env,
    jsx: true,
    mocks: { 'react/jsx-runtime': jsxRuntime(), 'next/navigation': navigation, '@/components/legal/LegalDocument': LegalDocument },
  });
  const common = { 'react/jsx-runtime': jsxRuntime(), 'next/navigation': navigation, '@/components/legal/legal-pages': legalPages };
  const LegalPage = { default: (props) => ({ type: 'v1', props: { children: props.title } }) };
  const page = (path, extra = {}) => load(path, { env, jsx: true, mocks: { ...common, ...extra } });
  return {
    privacy: await page('app/privacy/page.js', { '@/components/LegalPage': LegalPage }),
    terms: await page('app/terms/page.js', { '@/components/LegalPage': LegalPage }),
    sellerTerms: await page('app/seller-terms/page.js'),
    cookies: await page('app/cookies/page.js'),
    dpa: await page('app/dpa/page.js'),
    preview: await page('app/legal/preview/[doc]/page.js', {
      'next-auth': { getServerSession: async () => (userId ? { user: { id: userId } } : null) },
      '@/lib/auth': { authOptions: {} },
      '@/lib/prisma': { prisma },
      '@/components/legal/LegalDocument': LegalDocument,
    }),
  };
}

test('flag off: /privacy and /terms stay v1, the new routes are 404 and the preview is hidden from the public', async () => {
  const p = await pages({ LEGAL_PREVIEW_USER_IDS: '123456789012345678' });
  assert.equal((await render(p.privacy.default({ searchParams: query() })))[0].type, 'v1');
  assert.equal((await render(p.terms.default({ searchParams: query() })))[0].type, 'v1');
  assert.deepEqual(host(await p.privacy.generateMetadata({ searchParams: query() })), { title: { absolute: 'Privacy policy • quickshop' } });
  for (const route of [p.sellerTerms, p.cookies, p.dpa]) {
    await assert.rejects(() => render(route.default({ searchParams: query() })), { message: NOT_FOUND });
  }
  await assert.rejects(() => p.preview.default({ params: query({ doc: 'terms' }), searchParams: query() }), { message: NOT_FOUND });
});

test('flag off: a listed Discord id can open every preview with the DRAFT banner and preview links', async () => {
  const p = await pages({ LEGAL_PREVIEW_USER_IDS: '123456789012345678' }, { userId: 'user_a' });
  for (const slug of ['privacy', 'terms', 'seller-terms', 'cookies', 'dpa']) {
    const tree = await render(p.preview.default({ params: query({ doc: slug }), searchParams: query() }));
    assert.match(texts(tree), /PROJEKT: dokument nie jest jeszcze obowiązujący/, slug);
    assert.ok(hrefs(tree).includes(`/legal/preview/${slug}?lang=en`), slug);
  }
  await assert.rejects(() => p.preview.default({ params: query({ doc: 'imprint' }), searchParams: query() }), { message: NOT_FOUND });
  const other = await pages({ LEGAL_PREVIEW_USER_IDS: '999999999999999999' }, { userId: 'user_a' });
  await assert.rejects(() => other.preview.default({ params: query({ doc: 'terms' }), searchParams: query() }), { message: NOT_FOUND });
  assert.deepEqual(host(p.preview.metadata.robots), { index: false, follow: false });
});

test('flag on: every route renders v2 with the version, date and a PL/EN switch', async () => {
  const p = await pages({ LEGAL_V2_PUBLISHED: 'true' });
  for (const [route, slug, pl, en] of [
    [p.privacy, 'privacy', 'Polityka prywatności', 'Privacy policy'],
    [p.terms, 'terms', 'Regulamin', 'Terms of service'],
    [p.sellerTerms, 'seller-terms', 'Warunki dla sprzedawców', 'Seller terms'],
    [p.cookies, 'cookies', 'Polityka cookies', 'Cookie policy'],
    [p.dpa, 'dpa', 'Umowa powierzenia przetwarzania danych osobowych', 'Data processing agreement'],
  ]) {
    const polish = await render(route.default({ searchParams: query() }));
    assert.ok(texts(polish).includes(pl), slug);
    assert.match(texts(polish), /Wersja\s*:\s*2026-12-13/);
    assert.match(texts(polish), /Data\s*:\s*2026-12-13/);
    assert.doesNotMatch(texts(polish), /PROJEKT: dokument nie jest jeszcze obowiązujący/);
    assert.ok(hrefs(polish).includes(`/${slug}?lang=en`), slug);
    assert.ok(hrefs(polish).includes('/cookies?lang=pl'), slug);
    const english = await render(route.default({ searchParams: query({ lang: 'en' }) }));
    assert.ok(texts(english).includes(en), slug);
    assert.ok(hrefs(english).includes(`/${slug}?lang=pl`), slug);
    const metadata = await route.generateMetadata({ searchParams: query({ lang: 'en' }) });
    assert.equal(metadata.title.absolute, `${en} • quickshop`);
    assert.equal(metadata.robots, undefined);
  }
  assert.ok(texts(await render(p.cookies.default({ searchParams: query() }))).includes('cookie-settings'));
});

test('the footer adds the new legal links only when the flag is on', async () => {
  const footer = async (published) => {
    const mod = await load('components/Footer.js', {
      jsx: true,
      mocks: {
        'react/jsx-runtime': jsxRuntime(),
        'next/image': { default: () => null },
        'next/link': { default: (props) => ({ type: 'a', props }) },
        '@/components/legal/LegalFlag': { useLegalPublished: () => published },
      },
    });
    return hrefs(await render(mod.default()));
  };
  const off = await footer(false);
  assert.ok(off.includes('/terms') && off.includes('/privacy'));
  assert.ok(!off.includes('/seller-terms'));
  const on = await footer(true);
  for (const href of ['/terms', '/privacy', '/seller-terms', '/cookies', '/dpa']) assert.ok(on.includes(href), href);
});

test('quickshop ignores the legal flag in production while documents are DRAFT or carry the owner marker, unless overridden', async () => {
  const errors = [];
  const console = { error: (message) => errors.push(String(message)), log() {}, warn() {} };
  const real = await load('lib/legal-flag.js', { globals: { console } });
  assert.deepEqual(Array.from(real.legalDraftReasons()), []);
  assert.equal(real.legalPublished({ LEGAL_V2_PUBLISHED: 'true', NODE_ENV: 'production' }), true);
  assert.equal(real.legalPublished({ NODE_ENV: 'production' }), false);
  assert.equal(errors.length, 0);
  const content = await load('content/legal-v2/index.js');
  const draft = {
    ...content,
    DOCUMENTS: Object.fromEntries(Object.entries(content.DOCUMENTS).map(([id, doc]) => [id, { ...doc, status: 'DRAFT' }])),
    legalText: () => ({ privacy: { title: 'OWNER CONFIRMATION REQUIRED: address' } }),
  };
  const flag = await load('lib/legal-flag.js', { globals: { console }, mocks: { '@/content/legal-v2': draft } });
  assert.equal(flag.legalDraftReasons().length, 2);
  assert.equal(flag.legalPublished({ LEGAL_V2_PUBLISHED: 'true', NODE_ENV: 'production' }), false);
  assert.equal(flag.legalPublished({ LEGAL_V2_PUBLISHED: 'true', NODE_ENV: 'production', LEGAL_V2_ALLOW_DRAFT: 'true' }), true);
  assert.equal(flag.legalPublished({ LEGAL_V2_PUBLISHED: 'true' }), true);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /DRAFT/);
  const { readFile } = await import('node:fs/promises');
  assert.equal(await readFile(new URL('../src/lib/legal-flag.js', import.meta.url), 'utf8').then((s) => s.split('\nexport function legalPath')[0]),
    await readFile(new URL('../../quickpay/src/lib/legal-flag.js', import.meta.url), 'utf8').then((s) => s.split('\nexport function legalPath')[0]));
});
