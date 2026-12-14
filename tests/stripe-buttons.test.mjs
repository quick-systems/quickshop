import assert from 'node:assert/strict';
import { test } from 'node:test';

import { jsonRequest, load } from './helpers/load.mjs';

const REACT = { react: { useEffect() {}, useState: (value) => [typeof value === 'function' ? value() : value, () => {}] } };
const redirect = () => load('lib/stripe-redirect.js', { mocks: REACT });
const json = (body, status = 200) => Response.json(body, { status });

function pageShow(persisted) {
  const event = new Event('pageshow');
  Object.defineProperty(event, 'persisted', { value: persisted });
  return event;
}

function harness(lib, request) {
  const states = [];
  const errors = [];
  const visits = [];
  const buttons = lib.stripeButtons({ setBusy: (value) => states.push(value), request, go: (url) => visits.push(url) });
  const onError = (result, key) => errors.push({ ...result, key });
  return { buttons, states, errors, visits, onError };
}

test('a Stripe button that fails is never left waiting, and the error goes to the toast', async () => {
  const lib = await redirect();
  const answers = [
    () => json({ error: true, message: 'Could not open the billing portal' }, 502),
    () => new Response('<html>timeout</html>', { status: 504 }),
    () => Promise.reject(new TypeError('Failed to fetch')),
    () => json({ url: 'https://billing.stripe.test/session' }),
  ];
  const sent = [];
  const { buttons, states, errors, visits, onError } = harness(lib, async (input, init) => {
    sent.push([input, init.body ?? null]);
    return answers.shift()();
  });

  assert.equal(await buttons.open('portal', '/api/subscription/portal', { return_to: '/app/account' }, onError), false);
  assert.deepEqual(states, ['portal', null]);
  assert.deepEqual(errors.at(-1), { message: 'Could not open the billing portal', timedOut: false, key: 'portal' });
  assert.equal(lib.stripeFailure(errors.at(-1)), 'Could not open the billing portal');

  assert.equal(await buttons.open('portal', '/api/subscription/portal', undefined, onError), false);
  assert.equal(states.at(-1), null);
  assert.equal(lib.stripeFailure(errors.at(-1)), 'Please try again.');

  assert.equal(await buttons.open('portal', '/api/subscription/portal', undefined, onError), false);
  assert.equal(states.at(-1), null);
  assert.equal(errors.length, 3);

  assert.equal(await buttons.open('portal', '/api/subscription/portal', undefined, onError), true);
  assert.deepEqual(visits, ['https://billing.stripe.test/session']);
  assert.equal(states.at(-1), 'portal', 'the button keeps waiting while the browser leaves for Stripe');
  assert.deepEqual(sent[0], ['/api/subscription/portal', JSON.stringify({ return_to: '/app/account' })]);
  assert.deepEqual(sent[1], ['/api/subscription/portal', null]);
});

test('coming back from Stripe with the back button clears the waiting button', async () => {
  const lib = await redirect();
  let calls = 0;
  const { buttons, states, visits, onError } = harness(lib, async () => {
    calls += 1;
    return json({ url: `https://billing.stripe.test/${calls}` });
  });
  const page = new EventTarget();
  const stop = lib.resetOnPageShow(buttons.reset, page);

  await buttons.open('portal', '/api/subscription/portal', {}, onError);
  assert.equal(await buttons.open('change', '/api/subscription/change', {}, onError), false, 'a second click while waiting does nothing');
  assert.equal(calls, 1);

  page.dispatchEvent(pageShow(false));
  assert.equal(states.at(-1), 'portal', 'a normal page load is not a return from the cache');
  page.dispatchEvent(pageShow(true));
  assert.equal(states.at(-1), null);

  assert.equal(await buttons.open('portal', '/api/subscription/portal', {}, onError), true);
  assert.deepEqual(visits, ['https://billing.stripe.test/1', 'https://billing.stripe.test/2']);

  stop();
  page.dispatchEvent(pageShow(true));
  assert.equal(states.at(-1), 'portal', 'the listener goes away with the page');
});

test('a request that never answers gives up, and the toast says Stripe did not answer', async () => {
  const lib = await redirect();
  let signal = null;
  const hanging = (input, init) =>
    new Promise((resolve, reject) => {
      signal = init.signal;
      init.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
    });
  const { buttons, states, errors, onError } = harness(lib, lib.timedFetch(15, hanging));
  assert.equal(await buttons.open('portal', '/api/subscription/portal', {}, onError), false);
  assert.equal(signal.aborted, true);
  assert.deepEqual(states, ['portal', null]);
  assert.equal(errors[0].timedOut, true);
  assert.equal(lib.stripeFailure(errors[0]), 'Stripe did not answer in time. Please try again.');
});

test('every dashboard button that opens Stripe uses the shared waiting state', async () => {
  const { readFile } = await import('node:fs/promises');
  const read = (path) => readFile(new URL(`../src/${path}`, import.meta.url), 'utf8');
  for (const path of ['components/dash/BillingPanel.js', 'components/dash/GrantNotice.js', 'app/app/account/change-plan/page.js', 'app/app/wallet/page.js']) {
    const source = await read(path);
    assert.match(source, /useStripeRedirect\(/, path);
    assert.doesNotMatch(source, /window\.location\.(assign|href\s*=)/, path);
  }
  assert.match(await read('components/storefront/StorefrontProducts.js'), /resetOnPageShow\(\(\) => setBusy\(false\)\)/);
  const quickpay = await readFile(new URL('../../quickpay/src/lib/stripe-redirect.js', import.meta.url), 'utf8').catch(() => null);
  if (quickpay) assert.equal(await read('lib/stripe-redirect.js'), quickpay, 'stripe-redirect.js must match quickpay');
});

function portalStripe({ pinned = null } = {}) {
  const log = [];
  const prices = [];
  const configs = [];
  const stripe = {
    products: { retrieve: async (id) => ({ id }), create: async (params) => params },
    prices: {
      list: async ({ lookup_keys }) => ({ data: prices.filter((price) => lookup_keys.includes(price.lookup_key)) }),
      create: async (params) => {
        const price = { id: `price_${prices.length + 1}`, ...params, recurring: { interval: 'month', interval_count: 1 } };
        prices.push(price);
        return price;
      },
    },
    subscriptions: {
      retrieve: async (id) => ({ id, status: 'active', cancel_at_period_end: false, cancel_at: null, items: { data: [{ id: 'si_1' }] } }),
    },
    billingPortal: {
      configurations: {
        retrieve: async (id) => {
          log.push(['config.retrieve', id]);
          if (!pinned || id !== pinned.id) throw Object.assign(new Error('No such configuration'), { code: 'resource_missing' });
          return pinned;
        },
        list: async () => {
          log.push(['config.list']);
          return { data: configs.filter((config) => config.active) };
        },
        create: async (params, options) => {
          log.push(['config.create', options.idempotencyKey]);
          await new Promise((resolve) => setTimeout(resolve, 5));
          const config = { id: `bpc_${configs.length + 1}`, active: true, ...params };
          configs.push(config);
          return config;
        },
      },
      sessions: {
        create: async (params) => {
          log.push(['session', params]);
          return { url: 'https://billing.stripe.test/session' };
        },
      },
    },
  };
  return { stripe, log };
}

test('without STRIPE_PORTAL_CONFIG_ID the portal setup is created once, shared by requests that arrive together, and reused', async () => {
  const billing = await load('lib/plan-billing.js');
  const { stripe, log } = portalStripe();
  const [a, b] = await Promise.all([billing.portalConfigId(stripe, { env: {} }), billing.portalConfigId(stripe, { env: {} })]);
  assert.equal(a, 'bpc_1');
  assert.equal(b, 'bpc_1');
  assert.equal(log.filter(([call]) => call === 'config.create').length, 1);

  const fresh = await load('lib/plan-billing.js');
  assert.equal(await fresh.portalConfigId(stripe, { env: {} }), 'bpc_1', 'a new server instance finds the same setup instead of making another');
  assert.equal(log.filter(([call]) => call === 'config.create').length, 1);

  const pinned = await load('lib/plan-billing.js');
  const gone = portalStripe();
  assert.equal(await pinned.portalConfigId(gone.stripe, { env: { STRIPE_PORTAL_CONFIG_ID: 'bpc_removed' } }), 'bpc_1', 'a pinned setup that no longer exists falls back');
  const owner = portalStripe({ pinned: { id: 'bpc_owner', active: true } });
  assert.equal(await (await load('lib/plan-billing.js')).portalConfigId(owner.stripe, { env: { STRIPE_PORTAL_CONFIG_ID: 'bpc_owner' } }), 'bpc_owner');
});

test('a failed portal setup is tried again on the next click instead of failing for the life of the server', async () => {
  const billing = await load('lib/plan-billing.js');
  const { stripe } = portalStripe();
  const list = stripe.billingPortal.configurations.list;
  stripe.billingPortal.configurations.list = async () => {
    throw new Error('Stripe is down');
  };
  await assert.rejects(() => billing.portalConfigId(stripe, { env: {} }), /Stripe is down/);
  stripe.billingPortal.configurations.list = list;
  assert.equal(await billing.portalConfigId(stripe, { env: {} }), 'bpc_1');
});

test('cancel opens Stripe\'s own cancel page for the stored subscription and never cancels by itself', async () => {
  let user = { id: 'user_1', accountType: 'NETWORK', grantedPlan: 'NETWORK', grantedPlanUntil: null, stripeCustomerId: 'cus_1', stripeSubscriptionId: 'sub_1' };
  const real = await load('lib/plan-billing.js');
  const { stripe, log } = portalStripe();
  let subscription = { id: 'sub_1', status: 'active', cancel_at_period_end: false, cancel_at: null };
  stripe.subscriptions.retrieve = async () => subscription;
  stripe.subscriptions.cancel = async () => assert.fail('the app must never cancel by itself');
  stripe.subscriptions.update = async () => assert.fail('the app must never change the subscription by itself');
  const route = await load('app/api/subscription/cancel/route.js', {
    env: { NEXTAUTH_URL: 'https://quickshop.test' },
    mocks: {
      '@/lib/api': {
        requireUser: async () => ({ user }),
        ok: (data) => Response.json({ error: false, ...data }),
        fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
      },
      '@/lib/stripe': { getStripe: () => stripe, isStripeConfigured: () => true, getBaseUrl: () => 'https://quickshop.test' },
      '@/lib/plan-billing': { ...real, portalConfigId: async () => 'bpc_managed' },
    },
  });
  const post = () => route.POST(jsonRequest('https://quickshop.test/api/subscription/cancel', { body: { return_to: '/app/account/change-plan' } }));

  const response = await post();
  assert.equal(response.status, 200);
  assert.equal((await response.json()).url, 'https://billing.stripe.test/session');
  const [, session] = log.find(([call]) => call === 'session');
  assert.equal(session.configuration, 'bpc_managed');
  assert.deepEqual(JSON.parse(JSON.stringify(session.flow_data)), {
    type: 'subscription_cancel',
    subscription_cancel: { subscription: 'sub_1' },
    after_completion: { type: 'redirect', redirect: { return_url: 'https://quickshop.test/app/account/change-plan?canceled=1' } },
  });

  subscription = { ...subscription, cancel_at_period_end: true };
  assert.equal((await post()).status, 409);
  user = { ...user, accountType: 'BASIC', stripeSubscriptionId: null };
  assert.equal((await post()).status, 409);
});
