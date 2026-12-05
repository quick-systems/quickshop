import assert from 'node:assert/strict';
import { test } from 'node:test';

import { load } from './helpers/load.mjs';

const SHOP = 'shop_mine';
const ACCOUNT = 'acct_seller';
const NOW = Date.UTC(2026, 10, 30, 12, 0, 0);

function fakeStripe({ open = [], complete = [], intents = [], byIntent = new Map(), hasMore = {}, failSearch = null } = {}) {
  const calls = { list: [], search: [] };
  const page = (items, after, key) => {
    if (hasMore[key]) return { data: items, has_more: true };
    const start = after ? items.findIndex((item) => item.id === after) + 1 : 0;
    const data = items.slice(start, start + 2);
    return { data, has_more: start + 2 < items.length };
  };
  return {
    calls,
    checkout: {
      sessions: {
        list: async (params, options) => {
          calls.list.push({ params, options });
          if (params.payment_intent) return { data: byIntent.has(params.payment_intent) ? [byIntent.get(params.payment_intent)] : [] };
          if (params.status === 'open') return page(open, params.starting_after, 'open');
          if (params.status === 'complete') return page(complete.filter((session) => session.created >= params.created.gte), params.starting_after, 'complete');
          throw new Error(`unexpected list ${JSON.stringify(params)}`);
        },
      },
    },
    paymentIntents: {
      search: async (params, options) => {
        calls.search.push({ params, options });
        if (failSearch) throw failSearch;
        return { data: intents, has_more: false, next_page: null };
      },
    },
  };
}

const lib = () => load('lib/pending-checkouts.js');
const session = (id, data = {}) => ({ id, metadata: { shop_id: SHOP }, status: 'complete', payment_status: 'unpaid', created: Math.floor(NOW / 1000) - 60, ...data });

test('open checkouts and delayed payments of this shop count as pending, others do not', async () => {
  const stripe = fakeStripe({
    open: [
      session('cs_open_mine', { status: 'open', payment_status: 'unpaid' }),
      session('cs_open_other', { status: 'open', metadata: { shop_id: 'shop_other' } }),
      session('cs_open_quickpay', { status: 'open', metadata: {} }),
    ],
    complete: [
      session('cs_recent_unpaid'),
      session('cs_recent_paid', { payment_status: 'paid' }),
      session('cs_recent_other', { metadata: { shop_id: 'shop_other' } }),
      session('cs_too_old', { created: Math.floor(NOW / 1000) - 3 * 60 * 60 }),
    ],
    intents: [{ id: 'pi_sepa' }, { id: 'pi_voucher' }, { id: 'pi_other' }, { id: 'pi_recent' }],
    byIntent: new Map([
      ['pi_sepa', session('cs_sepa', { created: Math.floor(NOW / 1000) - 5 * 24 * 60 * 60 })],
      ['pi_voucher', session('cs_voucher', { created: Math.floor(NOW / 1000) - 2 * 24 * 60 * 60 })],
      ['pi_other', session('cs_other_shop', { metadata: { shop_id: 'shop_other' } })],
      ['pi_recent', session('cs_recent_unpaid')],
    ]),
  });
  const { pendingCheckouts } = await lib();
  assert.equal(await pendingCheckouts(stripe, ACCOUNT, SHOP, NOW), 4);
  assert.ok(stripe.calls.list.every((call) => call.options.stripeAccount === ACCOUNT));
  assert.ok(stripe.calls.search.every((call) => call.options.stripeAccount === ACCOUNT));
  assert.match(stripe.calls.search[0].params.query, /processing/);
  assert.match(stripe.calls.search[0].params.query, /requires_action/);
  assert.ok(stripe.calls.list.filter((call) => call.params.status === 'open').length >= 2);
});

test('a shop with only finished checkouts has nothing pending', async () => {
  const stripe = fakeStripe({
    complete: [session('cs_paid', { payment_status: 'paid' })],
    intents: [{ id: 'pi_failed' }],
    byIntent: new Map([['pi_failed', session('cs_failed', { payment_status: 'paid' })]]),
  });
  const { pendingCheckouts } = await lib();
  assert.equal(await pendingCheckouts(stripe, ACCOUNT, SHOP, NOW), 0);
});

test('a listing Stripe cannot finish is an error, never a silent zero', async () => {
  const endless = fakeStripe({ open: [session('cs_a', { status: 'open', metadata: { shop_id: 'shop_other' } })], hasMore: { open: true } });
  const { pendingCheckouts } = await lib();
  await assert.rejects(pendingCheckouts(endless, ACCOUNT, SHOP, NOW), /too many/);
  await assert.rejects(pendingCheckouts(fakeStripe({ failSearch: new Error('search down') }), ACCOUNT, SHOP, NOW), /search down/);
});
