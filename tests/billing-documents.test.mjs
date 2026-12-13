import assert from 'node:assert/strict';
import { test } from 'node:test';

import { jsonRequest, load } from './helpers/load.mjs';

const plain = (value) => JSON.parse(JSON.stringify(value));
const docs = await load('lib/billing-documents.js');

test('plan checkouts collect the billing address with an optional company name and tax ID, and never turn on Stripe Tax', async () => {
  const billing = await load('lib/plan-billing.js');
  const params = plain(billing.planCheckoutParams({ plan: 'PRO', price: 'price_pro', customer: 'cus_1', userId: 'user_1', app: 'quickshop', successUrl: 'https://s.test/ok', cancelUrl: 'https://s.test/no' }));
  assert.equal(params.billing_address_collection, 'required');
  assert.deepEqual(params.tax_id_collection, { enabled: true, required: 'never' });
  assert.deepEqual(params.customer_update, { name: 'auto', address: 'auto' });
  assert.match(params.custom_text.submit.message, /Company name and tax ID are optional/);
  assert.equal(params.automatic_tax, undefined);
  assert.deepEqual(params.metadata, { userId: 'user_1', plan: 'pro', app: 'quickshop' });
  assert.equal(docs.proCheckoutBilling, undefined);
  assert.equal(docs.automaticTaxOn, undefined);
});

test('buyer invoices change nothing until the seller turns them on', () => {
  assert.deepEqual(plain(docs.buyerInvoiceParams(false, { shop_id: 'shop_1' })), {});
  assert.deepEqual(plain(docs.buyerInvoiceParams(true, { shop_id: 'shop_1' })), {
    invoice_creation: { enabled: true, invoice_data: { metadata: { shop_id: 'shop_1' } } },
    tax_id_collection: { enabled: true },
    billing_address_collection: 'required',
  });
  assert.equal(docs.buyerInvoicesOn({ metadata: { quicksystems_buyer_invoices: 'on' } }), true);
  assert.equal(docs.buyerInvoicesOn({ metadata: { quicksystems_buyer_invoices: '' } }), false);
  assert.equal(docs.buyerInvoicesOn(null), false);
});

test('the buyer invoice setting is read once a minute per account, saved on the account and never blocks a checkout', async () => {
  const fresh = await load('lib/billing-documents.js');
  const calls = [];
  const stripe = {
    accounts: {
      retrieve: async (id) => { calls.push(['retrieve', id]); if (id === 'acct_down') throw new Error('Stripe down'); return { id, metadata: { quicksystems_buyer_invoices: 'on' } }; },
      update: async (id, params) => { calls.push(['update', id, plain(params)]); return { id, metadata: { quicksystems_buyer_invoices: params.metadata.quicksystems_buyer_invoices || undefined } }; },
    },
  };
  assert.equal(await fresh.buyerInvoicesFor(stripe, 'acct_1'), true);
  assert.equal(await fresh.buyerInvoicesFor(stripe, 'acct_1'), true);
  assert.equal(calls.filter(([name]) => name === 'retrieve').length, 1);
  assert.equal(await fresh.buyerInvoicesFor(stripe, 'acct_down'), false);
  assert.equal(await fresh.buyerInvoicesFor(stripe, null), false);
  assert.equal(await fresh.setBuyerInvoices(stripe, 'acct_1', false), false);
  assert.deepEqual(calls.at(-1), ['update', 'acct_1', { metadata: { quicksystems_buyer_invoices: '' } }]);
  assert.equal(await fresh.buyerInvoicesFor(stripe, 'acct_1'), false);
  assert.equal(await fresh.setBuyerInvoices(stripe, 'acct_1', true), true);
  assert.deepEqual(calls.at(-1), ['update', 'acct_1', { metadata: { quicksystems_buyer_invoices: 'on' } }]);
});

test('invoices and credit notes become plain rows with only Stripe hosted links', async () => {
  const stripe = {
    customers: { retrieve: async (id) => ({ id, metadata: {} }) },
    invoices: {
      list: async (params) => {
        assert.deepEqual(plain(params), { customer: 'cus_1', limit: 24 });
        return {
          data: [
            { id: 'in_1', number: 'QS-0001', status: 'paid', created: 1765584000, total: 499, currency: 'usd', lines: { data: [{ description: 'quickshop Pro' }] }, hosted_invoice_url: 'https://invoice.stripe.com/i/acct/in_1', invoice_pdf: 'https://pay.stripe.com/invoice/acct/in_1/pdf' },
            { id: 'in_4', number: 'QS-0003', status: 'paid', created: 1764633600, total: 1234, currency: 'pln', description: 'Platform fees, November 2026', metadata: { quicksystems_kind: 'platform_fees' }, lines: { data: [{ description: 'quickshop platform fees, 3 payments' }] }, invoice_pdf: 'https://pay.stripe.com/invoice/acct/in_4/pdf' },
            { id: 'in_2', number: null, status: 'draft', created: 1765584000, total: 499, currency: 'usd' },
            { id: 'in_3', number: 'QS-0002', status: 'open', created: 1765584000, total: 500, currency: 'jpy', hosted_invoice_url: 'https://evil.example/pay', invoice_pdf: 'http://pay.stripe.com/x' },
          ],
        };
      },
    },
    creditNotes: {
      list: async () => ({ data: [
        { id: 'cn_1', number: 'QS-0001-CN-01', status: 'issued', invoice: 'in_1', created: 1765670400, total: 499, currency: 'usd', pdf: 'https://pay.stripe.com/credit_notes/acct/cn_1/pdf' },
        { id: 'cn_2', status: 'void', invoice: 'in_1', created: 1765670400, total: 499, currency: 'usd' },
      ] }),
    },
  };
  const result = plain(await docs.billingDocuments(stripe, 'cus_1'));
  assert.deepEqual(result.invoices, [
    { id: 'in_1', kind: 'plan', number: 'QS-0001', created: 1765584000000, status: 'paid', statusLabel: 'Paid', total: 4.99, currency: 'USD', description: 'quickshop Pro', url: 'https://invoice.stripe.com/i/acct/in_1', pdf: 'https://pay.stripe.com/invoice/acct/in_1/pdf' },
    { id: 'in_3', kind: 'plan', number: 'QS-0002', created: 1765584000000, status: 'open', statusLabel: 'Due', total: 500, currency: 'JPY', description: null, url: null, pdf: null },
    { id: 'in_4', kind: 'platform_fees', number: 'QS-0003', created: 1764633600000, status: 'paid', statusLabel: 'Paid', total: 12.34, currency: 'PLN', description: 'Platform fees, November 2026', url: null, pdf: 'https://pay.stripe.com/invoice/acct/in_4/pdf' },
  ]);
  assert.deepEqual(result.creditNotes, [
    { id: 'cn_1', number: 'QS-0001-CN-01', created: 1765670400000, total: 4.99, currency: 'USD', invoice: 'QS-0001', pdf: 'https://pay.stripe.com/credit_notes/acct/cn_1/pdf' },
  ]);
  assert.deepEqual(plain(await docs.billingDocuments(stripe, null)), { invoices: [], creditNotes: [] });
});

test('billing history merges the billing customer\'s and the fee customer\'s documents, newest first, within the limit', async () => {
  const invoice = (id, customer, created, extra = {}) => ({ id, customer, number: id.toUpperCase(), status: 'paid', created, total: 100, currency: 'pln', ...extra });
  const rows = {
    invoices: [
      invoice('in_plan3', 'cus_1', 1767225600),
      invoice('in_fee2', 'cus_fees', 1764662400, { description: 'Platform fees, November 2026', metadata: { quicksystems_kind: 'platform_fees' } }),
      invoice('in_plan2', 'cus_1', 1764547200),
      invoice('in_fee1', 'cus_fees', 1762070400, { description: 'Platform fees, October 2026', metadata: { quicksystems_kind: 'platform_fees' } }),
      invoice('in_plan1', 'cus_1', 1761955200),
    ],
    notes: [
      { id: 'cn_fee', customer: 'cus_fees', status: 'issued', invoice: 'in_fee1', created: 1765000000, total: 50, currency: 'pln' },
      { id: 'cn_plan', customer: 'cus_1', status: 'issued', invoice: 'in_plan2', created: 1764600000, total: 100, currency: 'pln' },
    ],
  };
  const calls = [];
  const newest = (list, params) => (calls.push([list, params.customer, params.limit]), { data: rows[list].filter((row) => row.customer === params.customer).slice(0, params.limit) });
  const stripe = (metadata) => ({
    customers: { retrieve: async (id) => ({ id, metadata }) },
    invoices: { list: async (params) => newest('invoices', params) },
    creditNotes: { list: async (params) => newest('notes', params) },
  });

  const merged = plain(await docs.billingDocuments(stripe({ quicksystems_fee_customer: 'cus_fees' }), 'cus_1', { limit: 3 }));
  assert.deepEqual(merged.invoices.map((row) => [row.id, row.kind]), [['in_plan3', 'plan'], ['in_fee2', 'platform_fees'], ['in_plan2', 'plan']]);
  assert.deepEqual(merged.creditNotes.map((row) => [row.id, row.invoice]), [['cn_fee', 'IN_FEE1'], ['cn_plan', 'IN_PLAN2']]);
  assert.deepEqual(calls.map(([list, customer, limit]) => `${list}:${customer}:${limit}`).sort(), ['invoices:cus_1:3', 'invoices:cus_fees:3', 'notes:cus_1:3', 'notes:cus_fees:3']);

  calls.length = 0;
  const plan = plain(await docs.billingDocuments(stripe({}), 'cus_1'));
  assert.deepEqual(plan.invoices.map((row) => row.id), ['in_plan3', 'in_plan2', 'in_plan1']);
  assert.deepEqual(calls.map(([, customer]) => customer), ['cus_1', 'cus_1']);
  assert.equal(docs.feeCustomerOf({ id: 'cus_1', deleted: true }), null);
  assert.equal(docs.feeCustomerOf({ id: 'cus_1', metadata: { quicksystems_fee_customer: 'cus_1' } }), null);
});

test('only succeeded or pending refunds without a credit note get one, on the account that owns the payment', async () => {
  const created = [];
  const stripe = {
    invoicePayments: { list: async (params, options) => {
      assert.deepEqual(plain(params), { payment: { type: 'payment_intent', payment_intent: 'pi_1' }, limit: 1, expand: ['data.invoice'] });
      assert.deepEqual(plain(options), { stripeAccount: 'acct_1' });
      return { data: [{ invoice: 'in_1' }] };
    } },
    invoices: { retrieve: async (id) => ({ id, status: 'paid' }) },
    refunds: { list: async () => ({ data: [
      { id: 're_done', status: 'succeeded', amount: 300 },
      { id: 're_new', status: 'succeeded', amount: 200, reason: 'fraudulent' },
      { id: 're_failed', status: 'failed', amount: 100 },
      { id: 're_void', status: 'pending', amount: 50 },
    ] }) },
    creditNotes: {
      list: async () => ({ data: [
        { status: 'issued', refunds: [{ refund: 're_done', amount_refunded: 300 }] },
        { status: 'void', refunds: [{ refund: { id: 're_void' }, amount_refunded: 50 }] },
      ] }),
      create: async (params, options) => { created.push(plain({ params, options })); return { id: `cn_${created.length}` }; },
    },
  };
  const notes = await docs.creditRefunds(stripe, { paymentIntentId: 'pi_1', stripeAccount: 'acct_1' });
  assert.equal(notes.length, 2);
  assert.deepEqual(created, [
    { params: { invoice: 'in_1', amount: 200, refunds: [{ refund: 're_new', amount_refunded: 200 }], reason: 'fraudulent', metadata: { refund: 're_new' } }, options: { stripeAccount: 'acct_1', idempotencyKey: 'credit-note:re_new' } },
    { params: { invoice: 'in_1', amount: 50, refunds: [{ refund: 're_void', amount_refunded: 50 }], metadata: { refund: 're_void' } }, options: { stripeAccount: 'acct_1', idempotencyKey: 'credit-note:re_void' } },
  ]);
  assert.equal((await docs.creditRefunds(stripe, { paymentIntentId: 'pi_1', stripeAccount: 'acct_1', owns: () => false })).length, 0);
  assert.equal((await docs.creditRefunds(stripe, { paymentIntentId: null })).length, 0);
});

test('a payment without an invoice, or an unpaid invoice, gets no credit note', async () => {
  let created = 0;
  const base = {
    refunds: { list: async () => ({ data: [{ id: 're_1', status: 'succeeded', amount: 100 }] }) },
    creditNotes: { list: async () => ({ data: [] }), create: async () => { created += 1; } },
  };
  await docs.creditRefunds({ ...base, invoicePayments: { list: async () => ({ data: [] }) } }, { paymentIntentId: 'pi_1' });
  await docs.creditRefunds({ ...base, invoicePayments: { list: async () => ({ data: [{ invoice: { id: 'in_1', status: 'open' } }] }) } }, { paymentIntentId: 'pi_1' });
  assert.equal(created, 0);
});

test('the invoices route lists the signed in seller\'s documents and nothing without a Stripe customer', async () => {
  const listed = [];
  const stripe = {
    customers: { retrieve: async (id) => ({ id, metadata: { quicksystems_fee_customer: 'cus_fees_2' } }) },
    invoices: { list: async (params) => { listed.push(params.customer); return { data: [] }; } },
    creditNotes: { list: async () => ({ data: [] }) },
  };
  const route = (user) => load('app/api/subscription/invoices/route.js', {
    mocks: {
      'next/server': { NextResponse: { json: (body, init) => Response.json(body, init) } },
      '@/lib/api': {
        requireUser: async () => ({ user }),
        ok: (data, init) => Response.json({ error: false, ...data }, init),
        fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
      },
      '@/lib/stripe': { getStripe: () => stripe, isStripeConfigured: () => true },
    },
  });
  const none = await (await route({ id: 'user_1', stripeCustomerId: null })).GET();
  assert.deepEqual(await none.json(), { error: false, customer: false, invoices: [], creditNotes: [] });
  const some = await (await route({ id: 'user_2', stripeCustomerId: 'cus_2' })).GET();
  assert.equal((await some.json()).customer, true);
  assert.deepEqual(listed, ['cus_2', 'cus_fees_2']);
});

test('the buyer invoice route saves a boolean on the seller\'s own connected account', async () => {
  const updates = [];
  const route = (accountId) => load('app/api/stripe/buyer-invoices/route.js', {
    mocks: {
      '@/lib/api': {
        requireUser: async () => ({ user: { id: 'user_1', deletionRequestedAt: null } }),
        ok: (data, init) => Response.json({ error: false, ...data }, init),
        fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
      },
      '@/lib/stripe': { getStripe: () => ({ accounts: { update: async (id, params) => { updates.push([id, plain(params)]); return { metadata: { quicksystems_buyer_invoices: params.metadata.quicksystems_buyer_invoices } }; } } }), isStripeConfigured: () => true },
      '@/lib/stripe-accounts': { findAccountForUser: async () => accountId },
    },
  });
  const post = (mod, body) => mod.POST(jsonRequest('http://localhost/api/stripe/buyer-invoices', { body }));
  const connected = await route('acct_1');
  assert.equal((await post(connected, { enabled: 'yes' })).status, 400);
  const on = await post(connected, { enabled: true });
  assert.deepEqual(await on.json(), { error: false, buyerInvoices: true });
  assert.deepEqual(updates, [['acct_1', { metadata: { quicksystems_buyer_invoices: 'on' } }]]);
  assert.equal((await post(await route(null), { enabled: true })).status, 409);
});
