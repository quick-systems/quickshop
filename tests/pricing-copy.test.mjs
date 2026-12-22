import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { jsxRuntime, load } from './helpers/load.mjs';

const SRC = new URL('../src/', import.meta.url);
const read = (path) => readFile(new URL(path, SRC), 'utf8');
const copy = await import('../src/content/home/copy.js');

async function filesUnder(dir) {
  const out = [];
  for (const entry of await readdir(new URL(dir, SRC), { withFileTypes: true })) {
    const path = `${dir}${entry.name}`;
    if (entry.isDirectory()) out.push(...(await filesUnder(`${path}/`)));
    else if (entry.name.endsWith('.js')) out.push(path);
  }
  return out;
}

// The public pages a visitor reads about plans and prices.
const MARKETING = [
  'components/home/',
  'components/marketing/',
  'content/home/',
  'content/marketing/',
  'app/pricing/',
  'app/pl/',
  'app/compare/',
  'app/features/',
  'app/minecraft-server-store/',
  'app/minecraft-donation-store/',
];

test('the pricing section has no sales calculator: no slider, no cost formula, no break-even claims', async () => {
  const pricing = await read('components/home/Pricing.js');
  assert.doesNotMatch(pricing, /type="range"|qs-range|monthlyCost|useId\(\)[^;]*slider/);
  assert.doesNotMatch(await read('components/home/home.css'), /qs-range/);
  assert.doesNotMatch(await read('components/marketing/HomeSections.js'), /PricingCalculator/);

  const files = (await Promise.all(MARKETING.map(filesUnder))).flat();
  assert.ok(files.length > 20, `${files.length} marketing files`);
  for (const file of files) {
    const source = await read(file);
    assert.doesNotMatch(source, /type="range"|type: "range"/, file);
    assert.doesNotMatch(source, /pays? (for )?itself|pay off|break-?even|calculator|monthlyCost|opłaca|kalkulator|suwak/i, file);
  }
  for (const name of (await readdir(new URL('content/home/', SRC))).filter((file) => /^copy(-[a-z]{2})?\.js$/.test(file))) {
    const source = await read(`content/home/${name}`);
    assert.doesNotMatch(source, /If you sell|Jeśli sprzedajesz|youPay|breakdown|perMonthShort/, name);
  }
});

test('every homepage language states the plan facts: Stripe fees are separate, plans renew monthly and cancel any time', async () => {
  const en = copy.en.pricing;
  assert.match(en.stripe, /Stripe's processing fees are separate and paid to Stripe/);
  assert.match(en.renews, /Renews monthly/);
  assert.match(en.renews, /Cancel anytime from your dashboard/);
  for (const code of ['pl', ...copy.HOME_COPY_FILE_LANGS]) {
    const t = (await copy.homeCopy(code)).pricing;
    for (const key of ['stripe', 'renews']) {
      assert.ok(typeof t[key] === 'string' && t[key].trim(), `${code} ${key}`);
      assert.notEqual(t[key], en[key], `${code} ${key} is translated`);
    }
    assert.match(t.stripe, /Stripe/, `${code} names Stripe`);
    assert.ok(t.unlocks.PRO.length >= 3 && t.unlocks.NETWORK.length >= 3, code);
    for (const id of ['BASIC', 'PRO', 'NETWORK']) assert.ok(t.cta[id] && t.tagline[id], `${code} ${id}`);
  }
});

const SOLID = ['faArrowsRotate', 'faCheck', 'faChevronDown', 'faMinus', 'faStore', 'faServer', 'faBoxOpen', 'faUsers', 'faChartLine'];

async function pricingModule() {
  return load('components/home/Pricing.js', {
    jsx: true,
    mocks: {
      'react/jsx-runtime': jsxRuntime(),
      react: { Fragment: 'Fragment', useId: () => 'id', useState: (value) => [value, () => {}] },
      'next/link': { default: 'a' },
      '@fortawesome/react-fontawesome': { FontAwesomeIcon: 'i' },
      '@fortawesome/free-solid-svg-icons': Object.fromEntries(SOLID.map((name) => [name, name])),
      '@fortawesome/free-brands-svg-icons': { faStripeS: 'faStripeS' },
      '@/components/PlanCurrencySwitch': { usePlanCurrency: () => ['USD', () => {}] },
      '@/components/dash/ui': { focusRing: '' },
      '@/components/home/parts': { SectionHead: 'header' },
    },
  });
}

test('the comparison table reads every limit, feature, price and fee from the plan catalog', async () => {
  const { comparisonGroups } = await pricingModule();
  const plans = await load('lib/plans.js');
  const t = copy.en.pricing;
  const groups = JSON.parse(JSON.stringify(comparisonGroups(t, 'EUR')));
  assert.deepEqual(groups.map((group) => group.title), ['Selling', 'Store design', 'Growth tools', 'Team and network', 'Support', 'Fees']);
  const row = (key) => groups.flatMap((group) => group.rows).find((item) => item.key === key).values;
  assert.deepEqual(row('stores'), ['1', '5', 'Unlimited']);
  assert.deepEqual(row('servers'), ['1', '5', 'Unlimited']);
  assert.deepEqual(row('products'), ['25', '250', 'Unlimited']);
  assert.deepEqual(row('members'), ['Owner only', '3', '15']);
  assert.deepEqual(row('charts'), ['30 days', '90 days', '365 days']);
  assert.deepEqual(row('price'), ['€0', '€12', '€29']);
  assert.deepEqual(row('fee'), ['5%', '1.5%', '0%']);
  assert.deepEqual(row('stripe'), ['Paid to Stripe', 'Paid to Stripe', 'Paid to Stripe']);
  assert.deepEqual(row('variants'), [false, true, true]);
  assert.deepEqual(row('scheduled'), [false, true, true]);
  assert.deepEqual(row('advancedCodes'), [false, true, true]);
  assert.deepEqual(row('domain'), [false, true, true]);
  assert.deepEqual(row('branding'), [false, true, true]);
  assert.deepEqual(row('css'), [false, false, true]);
  assert.deepEqual(row('api'), [false, false, true]);
  assert.deepEqual(row('roles'), [false, false, true]);
  assert.deepEqual(row('network'), [false, false, true]);
  assert.deepEqual(row('priority'), [false, false, true]);
  assert.deepEqual(row('codes'), [true, true, true]);
  for (const group of groups) for (const item of group.rows) assert.ok(item.label, `${group.id} ${item.key} has a label`);

  // A configured fee or price reaches the table, nothing is hardcoded.
  const custom = plans.planCatalog({ PLAN_FEE_PERCENT_PRO: '2', PLAN_PRICE_NETWORK_USD: '25' });
  const values = (key) => JSON.parse(JSON.stringify(comparisonGroups(t, 'USD', custom))).flatMap((group) => group.rows).find((item) => item.key === key).values;
  assert.deepEqual(values('fee'), ['5%', '2%', '0%']);
  assert.deepEqual(values('price'), ['$0', '$12', '$25']);
});

test('the plan cards link Free to a new store and paid plans to the plan page, with Pro marked without urgency', async () => {
  const { default: Pricing } = await pricingModule();
  const tree = Pricing({ t: copy.en.pricing, lang: 'en' });
  const found = [];
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== 'object') return;
    found.push(node);
    walk(node.props?.children);
  };
  walk(tree);
  const links = found.filter((node) => node.type === 'a').map((node) => node.props.href);
  assert.deepEqual(links, ['/app/new', '/app/account/change-plan', '/app/account/change-plan']);
  const text = JSON.stringify(tree);
  for (const fact of [copy.en.pricing.stripe, copy.en.pricing.renews, copy.en.pricing.growing, '1.5%', '5%', '0%', '$12', '$29']) {
    assert.ok(text.includes(fact), fact);
  }
  assert.doesNotMatch(text, /only \d+ left|limited time|hurry|ends soon|was \$|% off/i);
  // The homepage keeps the full table behind a button; the pricing pages show it open.
  assert.ok(found.some((node) => node.type === 'button' && node.props['aria-expanded'] === false));
  const open = JSON.stringify(Pricing({ t: copy.en.pricing, lang: 'en', expanded: true }));
  assert.ok(open.includes(copy.en.pricing.compare.rows.advancedCodes));
});

test('the pricing pages show the comparison open and the downgrade facts, without a calculator FAQ', async () => {
  for (const [path, lang] of [['app/pricing/page.js', 'en'], ['app/pl/cennik/page.js', 'pl']]) {
    const source = await read(path);
    assert.match(source, new RegExp(`<PlanComparison lang="${lang}" expanded />`), path);
    assert.doesNotMatch(source, /PricingCalculator|slider|suwak/i, path);
  }
  assert.match(await read('app/pricing/page.js'), /Nothing is deleted/);
  assert.match(await read('app/pl/cennik/page.js'), /Nic nie jest usuwane/);
});
