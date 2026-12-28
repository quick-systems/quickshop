import assert from 'node:assert/strict';
import { access, readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';

import { jsxRuntime, load } from './helpers/load.mjs';

const query = (value = {}) => Promise.resolve(value);
const content = await load('content/legal-v2/index.js');
const SLUGS = Object.values(content.DOCUMENTS).map((doc) => doc.slug);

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

async function pages(mocks = {}, { footers = [] } = {}) {
  const LegalDocument = await load('components/legal/LegalDocument.js', {
    jsx: true,
    mocks: {
      'react/jsx-runtime': jsxRuntime(),
      'next/link': { default: (props) => ({ type: 'a', props }) },
      '@/components/legal/CookieSettingsButton': { default: () => ({ type: 'button', props: { children: 'cookie-settings' } }) },
      '@/components/Footer': { default: (props) => { footers.push(props); return null; } },
    },
  });
  const legalPages = await load('components/legal/legal-pages.js', {
    jsx: true,
    mocks: { 'react/jsx-runtime': jsxRuntime(), '@/components/legal/LegalDocument': LegalDocument, ...mocks },
  });
  const page = (path) => load(path, { jsx: true, mocks: { 'react/jsx-runtime': jsxRuntime(), '@/components/legal/legal-pages': legalPages } });
  return {
    privacy: await page('app/privacy/page.js'),
    terms: await page('app/terms/page.js'),
    sellerTerms: await page('app/seller-terms/page.js'),
    cookies: await page('app/cookies/page.js'),
    dpa: await page('app/dpa/page.js'),
  };
}

test('every legal page renders v2 with no environment variable set, in Polish by default and in English on ?lang=en', async () => {
  const p = await pages();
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
    assert.doesNotMatch(texts(polish), /PROJEKT|DRAFT/);
    assert.ok(hrefs(polish).includes(`/${slug}?lang=en`), slug);
    for (const other of SLUGS) assert.ok(hrefs(polish).includes(`/${other}?lang=pl`), `${slug} -> ${other}`);
    assert.ok(!hrefs(polish).some((href) => href.startsWith('/legal')), slug);
    const english = await render(route.default({ searchParams: query({ lang: 'en' }) }));
    assert.ok(texts(english).includes(en), slug);
    assert.match(texts(english), /Version\s*:\s*2026-12-13/);
    assert.ok(hrefs(english).includes(`/${slug}?lang=pl`), slug);
    assert.ok(texts(await render(route.default({ searchParams: query({ lang: 'de' }) }))).includes(pl), slug);
    const metadata = await route.generateMetadata({ searchParams: query({ lang: 'en' }) });
    assert.equal(metadata.title.absolute, `${en} • quickshop`);
    // Each language is its own page: English is canonical at ?lang=en, Polish at the bare address.
    assert.equal(metadata.alternates.canonical, `/${slug}?lang=en`);
    assert.equal((await route.generateMetadata({ searchParams: query() })).alternates.canonical, `/${slug}`);
    assert.equal(metadata.robots, undefined);
  }
  assert.ok(texts(await render(p.cookies.default({ searchParams: query() }))).includes('cookie-settings'));
});

test('the footer under a legal document speaks the language of the document', async () => {
  const footers = [];
  const p = await pages({}, { footers });
  await render(p.terms.default({ searchParams: query() }));
  await render(p.terms.default({ searchParams: query({ lang: 'en' }) }));
  assert.deepEqual(footers.map((props) => props.lang), ['pl', 'en']);
  assert.equal(footers[0].copy.product, 'Produkt');
  assert.equal(footers[1].copy.product, 'Product');
});

test('a legal document marked DRAFT or carrying the owner marker fails the release check, so the pages and the build fail', async () => {
  const real = await load('lib/legal-release.js');
  assert.deepEqual(Array.from(real.unfinishedLegalDocuments()), []);
  real.assertLegalDocumentsFinal();

  const draft = {
    ...content,
    DOCUMENTS: { ...content.DOCUMENTS, dpa: { ...content.DOCUMENTS.dpa, status: 'DRAFT' } },
  };
  const drafted = await load('lib/legal-release.js', { mocks: { '@/content/legal-v2': draft } });
  assert.deepEqual(Array.from(drafted.unfinishedLegalDocuments()), ['dpa is marked DRAFT']);
  assert.throws(() => drafted.assertLegalDocumentsFinal(), { message: /not final: dpa is marked DRAFT/ });

  const marked = { ...content, legalText: (lang) => (lang === 'en' ? { terms: { title: 'OWNER CONFIRMATION REQUIRED: address' } } : content.legalText(lang)) };
  const unconfirmed = await load('lib/legal-release.js', { mocks: { '@/content/legal-v2': marked } });
  assert.deepEqual(Array.from(unconfirmed.unfinishedLegalDocuments()), ['the en text still contains OWNER CONFIRMATION REQUIRED']);

  await assert.rejects(() => pages({ '@/lib/legal-release': drafted }), { message: /not final/ });
  await assert.rejects(() => pages({ '@/lib/legal-release': unconfirmed }), { message: /OWNER CONFIRMATION REQUIRED/ });
  const source = await readFile(new URL('../src/components/legal/legal-pages.js', import.meta.url), 'utf8');
  assert.match(source, /^assertLegalDocumentsFinal\(\);$/m);
});

test('the preview paths and /legal redirect to the published pages and the query string is kept', async () => {
  const config = await import('../next.config.mjs');
  assert.deepEqual([...config.LEGAL_SLUGS].sort(), [...SLUGS].sort());
  // The legal rules come first; the moved marketing pages follow them (marketing-seo.test.mjs checks those).
  const all = await config.default.redirects();
  assert.deepEqual(all, [...config.legalRedirects(), ...config.MARKETING_REDIRECTS]);
  const redirects = config.legalRedirects();
  const target = (path) => redirects.find((rule) => rule.source === path);
  for (const slug of SLUGS) {
    assert.deepEqual(target(`/legal/preview/${slug}`), { source: `/legal/preview/${slug}`, destination: `/${slug}`, permanent: true }, slug);
  }
  assert.equal(target('/legal/preview').destination, '/terms');
  assert.equal(target('/legal').destination, '/terms');
  for (const rule of redirects) {
    assert.ok(!rule.destination.includes('?'), 'Next passes ?lang= through on its own');
    assert.equal(SLUGS.includes(rule.destination.slice(1)), true, rule.destination);
  }
});

test('the old v1 documents, their page component, the preview route and the flag are gone', async () => {
  const gone = ['content/legal.js', 'components/LegalPage.js', 'components/legal/LegalFlag.js', 'lib/legal-flag.js', 'app/legal'];
  for (const path of gone) await assert.rejects(() => access(new URL(`../src/${path}`, import.meta.url)), path);
  const files = async (dir) => (await readdir(dir, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile() && /\.(m?js|md|example)$/.test(entry.name))
    .map((entry) => `${entry.parentPath}/${entry.name}`);
  const root = new URL('..', import.meta.url).pathname;
  for (const file of [...(await files(`${root}src`)), `${root}README.md`, `${root}.env.example`]) {
    const source = await readFile(file, 'utf8');
    assert.doesNotMatch(source, /LEGAL_V2_|LEGAL_PREVIEW_|legalPublished|useLegalPublished|legal-flag|legal\/preview\/</, file);
  }
});

test('the footer lists every legal page and the sitemap none of them', async () => {
  const mod = await load('components/Footer.js', {
    jsx: true,
    mocks: {
      'react/jsx-runtime': jsxRuntime(),
      'next/image': { default: () => null },
      'next/link': { default: (props) => ({ type: 'a', props }) },
    },
  });
  const footer = hrefs(await render(mod.default()));
  const polish = hrefs(await render(mod.default({ lang: 'pl' })));
  const sitemap = (await load('lib/platform-sitemap-pages.js')).platformSitemapEntries('https://quickshop.kotelek.dev').map((entry) => new URL(entry.url).pathname);
  for (const slug of SLUGS) {
    // Legal documents open in Polish without ?lang, so the footer links name the page language.
    assert.ok(footer.includes(`/${slug}?lang=en`), slug);
    assert.ok(polish.includes(`/${slug}?lang=pl`), slug);
    assert.ok(!sitemap.includes(`/${slug}`), slug);
  }
});

test('quickshop and quickpay ship the same legal documents and the same release check', async () => {
  for (const file of ['content/legal-v2/index.js', 'content/legal-v2/pl.js', 'content/legal-v2/en.js', 'content/legal-v2/owner.js', 'lib/legal-release.js']) {
    const here = await readFile(new URL(`../src/${file}`, import.meta.url), 'utf8');
    const there = await readFile(new URL(`../../quickpay/src/${file}`, import.meta.url), 'utf8');
    assert.equal(here, there, file);
  }
});
