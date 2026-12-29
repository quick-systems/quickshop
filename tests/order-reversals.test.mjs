import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import Stripe from 'stripe';

import { bridge, closePrisma, dbSkip, dropUsers, makeKey, makeOrder, makeShop, makeUser, testPrisma, uid } from './helpers/db.mjs';
import { jsonRequest, load, nextServer } from './helpers/load.mjs';
import { SIGNING_ENV, platformFees, quickshopCheckout } from './helpers/checkout-proof.mjs';

const connectSecret = 'whsec_connect_fixture';
const signer = new Stripe('sk_test_fixture');
const users = [];
const mails = [];
let prisma;
let fx;
let routes;
let fakeStripe;

function stripeFixture() {
  const calls = { sessionsList: [], chargesRetrieve: [], refunds: [], creditNotes: [] };
  const invoices = new Map();
  const refundsOf = new Map();
  const notes = [];
  // Payments of checkouts quickshop opened, with the platform fee Stripe shows for them.
  const proof = platformFees();
  return {
    proof,
    calls,
    invoices,
    refundsOf,
    notes,
    sessionsFor: new Map(),
    chargeIntents: new Map(),
    refundError: null,
    chargeFee: null,
    paymentIntents: {
      retrieve: async (id) => proof.intents.has(id) ? proof.paymentIntents.retrieve(id) : ({ id, latest_charge: { id: `ch_${id}`, receipt_url: `https://pay.stripe.com/receipts/${id}`, application_fee: fakeStripe.chargeFee ? "fee_1" : null, application_fee_amount: fakeStripe.chargeFee } }),
    },
    applicationFees: proof.applicationFees,
    invoicePayments: {
      list: async (params) => {
        const invoice = invoices.get(params.payment?.payment_intent);
        return { data: invoice ? [{ invoice }] : [] };
      },
    },
    creditNotes: {
      list: async (params) => ({ data: notes.filter((note) => note.invoice === params.invoice) }),
      create: async (params, options) => {
        calls.creditNotes.push({ params, options });
        const note = { id: uid('cn'), status: 'issued', pdf: 'https://pay.stripe.com/credit_notes/fixture.pdf', ...params };
        notes.push(note);
        return note;
      },
    },
    checkout: {
      sessions: {
        list: async (params, options) => {
          calls.sessionsList.push({ params, options });
          const shopId = fakeStripe.sessionsFor.get(params.payment_intent);
          return { data: shopId ? [{ id: uid('cs'), metadata: { shop_id: shopId } }] : [] };
        },
      },
    },
    charges: {
      retrieve: async (id, params, options) => {
        calls.chargesRetrieve.push({ id, options });
        return { id, payment_intent: fakeStripe.chargeIntents.get(id) ?? null };
      },
    },
    refunds: {
      create: async (params, options) => {
        calls.refunds.push({ params, options });
        if (fakeStripe.duringRefund) await fakeStripe.duringRefund(params);
        if (fakeStripe.refundError) throw fakeStripe.refundError;
        const refund = { id: uid('re'), status: 'succeeded', amount: 500, reason: params.reason ?? null };
        refundsOf.set(params.payment_intent, [...(refundsOf.get(params.payment_intent) ?? []), refund]);
        return refund;
      },
      list: async (params) => ({ data: refundsOf.get(params.payment_intent) ?? [] }),
    },
  };
}

before(async () => {
  if (dbSkip) return;
  prisma = await testPrisma();
  fakeStripe = stripeFixture();
  const owner = await makeUser(prisma, { stripeAccountId: uid('acct') });
  const rival = await makeUser(prisma, { stripeAccountId: uid('acct') });
  users.push(owner.id, rival.id);
  const shop = await makeShop(prisma, owner.id, { onboardingCompleted: true });
  const rivalShop = await makeShop(prisma, rival.id, { onboardingCompleted: true });
  const product = await prisma.product.create({ data: { id: uid('prod'), shopId: shop.id, name: 'Rank', price: 10, action: 'rank {player}' } });
  fx = { owner, rival, shop, rivalShop, product, key: await makeKey(prisma, owner.id) };
  const mocks = { 'next/server': nextServer(), '@/lib/prisma': { prisma: bridge(prisma) } };
  const stripeMock = {
    getStripe: () => fakeStripe,
    isStripeConfigured: () => true,
    isWebhookConfigured: () => true,
    constructWebhookEvent: (payload, signature) => signer.webhooks.constructEvent(payload, signature, connectSecret),
    getBaseUrl: () => 'http://localhost',
    PLATFORM_FEE_PERCENT: 5,
  };
  routes = {
    hook: await load('app/api/webhooks/stripe/route.js', {
      env: SIGNING_ENV,
      mocks: {
        ...mocks,
        '@/lib/stripe': stripeMock,
        '@/lib/mail': { isMailConfigured: () => true, sendMail: async (mail) => { mails.push(mail); } },
        '@/lib/currencies': { formatMoney: (value, currency) => `${value} ${currency}`, ZERO_DECIMAL: new Set(['JPY']) },
        '@/lib/email-templates': { renderReceipt: () => 'Receipt', renderOrderAlert: (alert) => JSON.stringify(alert), renderRefund: (refund) => JSON.stringify({ refund }) },
      },
    }),
    complete: await load('app/api/plugin/orders/complete/route.js', { mocks }),
    undelivered: await load('app/api/plugin/orders/undelivered/route.js', { mocks }),
    refund: await load('app/api/orders/[id]/refund/route.js', {
      mocks: {
        ...mocks,
        '@/lib/stripe': stripeMock,
        '@/lib/mail': { isMailConfigured: () => true, sendMail: async (mail) => { mails.push(mail); } },
        '@/lib/email-templates': { renderRefund: (refund) => JSON.stringify({ refund }) },
        '@/lib/api': {
          requireUser: async () => ({ user: fx.owner }),
          ok: (data, init) => Response.json({ error: false, ...data }, init),
          fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
        },
      },
    }),
  };
});

after(async () => {
  if (dbSkip) return;
  await dropUsers(prisma, users);
  await closePrisma();
});

async function send(event) {
  const payload = JSON.stringify({ id: uid('evt'), created: Math.floor(Date.now() / 1000), ...event });
  const signature = signer.webhooks.generateTestHeaderString({ payload, secret: connectSecret });
  return routes.hook.POST(new Request('http://localhost/api/webhooks/stripe', { method: 'POST', body: payload, headers: { 'stripe-signature': signature } }));
}

const complete = (orderId) =>
  routes.complete.POST(jsonRequest('http://localhost/api/plugin/orders/complete', { body: { shop_id: fx.shop.id, order_id: orderId }, headers: { 'x-api-key': fx.key.value } }));

async function queued() {
  const res = await routes.undelivered.GET(jsonRequest(`http://localhost/api/plugin/orders/undelivered?shop_id=${fx.shop.id}`, { method: 'GET', headers: { 'x-api-key': fx.key.value } }));
  assert.equal(res.status, 200);
  return (await res.json()).orders.map((o) => o.id);
}

const paidOrder = (data = {}) => makeOrder(prisma, fx.shop.id, { paymentIntentId: uid('pi'), ...data });
const row = (id) => prisma.order.findUnique({ where: { id } });
const refunded = (pi, account = fx.owner.stripeAccountId, extra = {}) => ({
  type: 'charge.refunded', account, data: { object: { id: uid('ch'), object: 'charge', refunded: true, payment_intent: pi, ...extra } },
});
const dispute = (type, id, pi, status, account = fx.owner.stripeAccountId, created = Math.floor(Date.now() / 1000)) => ({
  type, account, data: { object: { id, object: 'dispute', payment_intent: pi, status, reason: 'fraudulent', created } },
});

test('a refund made in the Stripe Dashboard takes the order out of the plugin queue', { skip: dbSkip }, async () => {
  const order = await paidOrder();
  assert.ok((await queued()).includes(order.id));
  assert.equal((await send(refunded(order.paymentIntentId))).status, 200);
  const after = await row(order.id);
  assert.ok(after.refundedAt);
  assert.equal(after.delivered, false);
  assert.ok(!(await queued()).includes(order.id));
  assert.equal((await complete(order.id)).status, 409);
  assert.equal((await row(order.id)).delivered, false);

  const stamp = after.refundedAt.getTime();
  assert.equal((await send(refunded(order.paymentIntentId))).status, 200);
  assert.equal((await row(order.id)).refundedAt.getTime(), stamp);
});

test('a partial refund, another account or an unknown payment changes nothing', { skip: dbSkip }, async () => {
  const order = await paidOrder();
  assert.equal((await send(refunded(order.paymentIntentId, fx.owner.stripeAccountId, { refunded: false }))).status, 200);
  assert.equal((await send(refunded(order.paymentIntentId, fx.rival.stripeAccountId))).status, 200);
  assert.equal((await send(refunded(uid('pi_unknown')))).status, 200);
  assert.equal((await row(order.id)).refundedAt, null);
  assert.ok((await queued()).includes(order.id));
});

test('a refund that arrives before its order is recorded is retried, foreign payments are not', { skip: dbSkip }, async () => {
  const early = uid('pi');
  fakeStripe.sessionsFor.set(early, fx.shop.id);
  assert.equal((await send(refunded(early))).status, 500);
  const foreign = uid('pi');
  fakeStripe.sessionsFor.set(foreign, fx.rivalShop.id);
  assert.equal((await send(refunded(foreign))).status, 200);
  const old = { ...refunded(early), created: Math.floor(Date.now() / 1000) - 4 * 24 * 60 * 60 };
  const payload = JSON.stringify(old);
  const signature = signer.webhooks.generateTestHeaderString({ payload, secret: connectSecret });
  const res = await routes.hook.POST(new Request('http://localhost/api/webhooks/stripe', { method: 'POST', body: payload, headers: { 'stripe-signature': signature } }));
  assert.equal(res.status, 200);
});

test('a delivered order that is refunded stays delivered and is flagged', { skip: dbSkip }, async () => {
  const order = await paidOrder({ delivered: true, deliveredAt: new Date() });
  assert.equal((await send(refunded(order.paymentIntentId))).status, 200);
  const after = await row(order.id);
  assert.equal(after.delivered, true);
  assert.ok(after.refundedAt);
});

test('an open dispute holds an undelivered order and a won dispute releases it', { skip: dbSkip }, async () => {
  const order = await paidOrder();
  const id = uid('dp');
  assert.equal((await send(dispute('charge.dispute.created', id, order.paymentIntentId, 'needs_response'))).status, 200);
  let after = await row(order.id);
  assert.equal(after.disputeId, id);
  assert.equal(after.disputeClosedAt, null);
  assert.ok(!(await queued()).includes(order.id));
  const held = await complete(order.id);
  assert.equal(held.status, 409);
  assert.equal((await held.json()).disputed, true);
  assert.equal((await row(order.id)).delivered, false);

  assert.equal((await send(dispute('charge.dispute.updated', id, order.paymentIntentId, 'under_review'))).status, 200);
  assert.equal((await row(order.id)).disputeStatus, 'under_review');

  assert.equal((await send(dispute('charge.dispute.closed', id, order.paymentIntentId, 'won'))).status, 200);
  after = await row(order.id);
  assert.equal(after.disputeOutcome, 'won');
  assert.ok(after.disputeClosedAt);
  assert.equal(after.refundedAt, null);
  assert.ok((await queued()).includes(order.id));

  assert.equal((await send(dispute('charge.dispute.created', id, order.paymentIntentId, 'needs_response'))).status, 200);
  assert.equal((await send(dispute('charge.dispute.updated', id, order.paymentIntentId, 'needs_response'))).status, 200);
  assert.ok((await row(order.id)).disputeClosedAt);
  assert.equal((await complete(order.id)).status, 200);
});

test('a lost dispute marks the order refunded, even when the closing event comes first', { skip: dbSkip }, async () => {
  const order = await paidOrder();
  const id = uid('dp');
  assert.equal((await send(dispute('charge.dispute.closed', id, order.paymentIntentId, 'lost'))).status, 200);
  let after = await row(order.id);
  assert.equal(after.disputeId, id);
  assert.equal(after.disputeOutcome, 'lost');
  assert.ok(after.refundedAt);
  assert.equal((await send(dispute('charge.dispute.created', id, order.paymentIntentId, 'needs_response'))).status, 200);
  after = await row(order.id);
  assert.ok(after.disputeClosedAt);
  assert.ok(!(await queued()).includes(order.id));
  assert.equal((await complete(order.id)).status, 409);
});

test('a delivered order whose dispute is lost stays delivered and is flagged refunded', { skip: dbSkip }, async () => {
  const order = await paidOrder({ delivered: true, deliveredAt: new Date() });
  const id = uid('dp');
  await send(dispute('charge.dispute.created', id, order.paymentIntentId, 'needs_response'));
  await send(dispute('charge.dispute.closed', id, order.paymentIntentId, 'lost'));
  const after = await row(order.id);
  assert.equal(after.delivered, true);
  assert.ok(after.refundedAt);
  assert.equal(after.disputeOutcome, 'lost');
});

test('disputes from another account are ignored and the charge is resolved on the event account', { skip: dbSkip }, async () => {
  const order = await paidOrder();
  const id = uid('dp');
  assert.equal((await send(dispute('charge.dispute.created', id, order.paymentIntentId, 'needs_response', fx.rival.stripeAccountId))).status, 200);
  assert.equal((await row(order.id)).disputeId, null);

  const charge = uid('ch');
  fakeStripe.chargeIntents.set(charge, order.paymentIntentId);
  const viaCharge = { type: 'charge.dispute.created', account: fx.owner.stripeAccountId, data: { object: { id: uid('dp'), object: 'dispute', charge, status: 'needs_response', created: Math.floor(Date.now() / 1000) } } };
  assert.equal((await send(viaCharge)).status, 200);
  assert.equal((await row(order.id)).disputeId, viaCharge.data.object.id);
  assert.equal(fakeStripe.calls.chargesRetrieve.at(-1).options.stripeAccount, fx.owner.stripeAccountId);
});

test('an older dispute arriving late never replaces a newer open one', { skip: dbSkip }, async () => {
  const order = await paidOrder();
  const now = Math.floor(Date.now() / 1000);
  const newer = uid('dp');
  const older = uid('dp');
  await send(dispute('charge.dispute.created', newer, order.paymentIntentId, 'needs_response', fx.owner.stripeAccountId, now));
  await send(dispute('charge.dispute.created', older, order.paymentIntentId, 'needs_response', fx.owner.stripeAccountId, now - 3600));
  assert.equal((await row(order.id)).disputeId, newer);
  await send(dispute('charge.dispute.closed', older, order.paymentIntentId, 'won', fx.owner.stripeAccountId, now - 3600));
  const after = await row(order.id);
  assert.equal(after.disputeId, newer);
  assert.equal(after.disputeClosedAt, null);
  assert.ok(!(await queued()).includes(order.id));
});

test('concurrent dispute events for one order leave one consistent state', { skip: dbSkip }, async () => {
  const order = await paidOrder();
  const id = uid('dp');
  const events = [
    dispute('charge.dispute.created', id, order.paymentIntentId, 'needs_response'),
    dispute('charge.dispute.updated', id, order.paymentIntentId, 'under_review'),
    dispute('charge.dispute.closed', id, order.paymentIntentId, 'lost'),
    dispute('charge.dispute.created', id, order.paymentIntentId, 'needs_response'),
  ];
  const results = await Promise.all(events.map(send));
  assert.deepEqual(results.map((r) => r.status), [200, 200, 200, 200]);
  const after = await row(order.id);
  assert.equal(after.disputeId, id);
  assert.ok(after.disputeClosedAt);
  assert.equal(after.disputeOutcome, 'lost');
  assert.ok(after.refundedAt);
});

test('the in-app refund sends refund_application_fee only for payments that carried a platform fee', { skip: dbSkip }, async () => {
  const pro = await paidOrder({ price: 10 });
  fakeStripe.chargeFee = null;
  const proRes = await routes.refund.POST(jsonRequest(`http://localhost/api/orders/${pro.id}/refund`, { body: {} }), { params: Promise.resolve({ id: pro.id }) });
  assert.equal(proRes.status, 200);
  const proCall = fakeStripe.calls.refunds.at(-1);
  assert.deepEqual(JSON.parse(JSON.stringify(proCall.params)), { payment_intent: pro.paymentIntentId });
  assert.equal(proCall.options.idempotencyKey, `order-refund-${pro.id}`);
  assert.ok((await row(pro.id)).refundedAt);

  const free = await paidOrder({ price: 10 });
  fakeStripe.chargeFee = 50;
  try {
    const freeRes = await routes.refund.POST(jsonRequest(`http://localhost/api/orders/${free.id}/refund`, { body: {} }), { params: Promise.resolve({ id: free.id }) });
    assert.equal(freeRes.status, 200);
    assert.deepEqual(JSON.parse(JSON.stringify(fakeStripe.calls.refunds.at(-1).params)), { payment_intent: free.paymentIntentId, refund_application_fee: true });
  } finally {
    fakeStripe.chargeFee = null;
  }
});

test('the in-app refund records a charge Stripe already refunded instead of failing', { skip: dbSkip }, async () => {
  const order = await paidOrder({ price: 10 });
  fakeStripe.refundError = Object.assign(new Error('Charge has already been refunded.'), { code: 'charge_already_refunded' });
  try {
    const res = await routes.refund.POST(jsonRequest(`http://localhost/api/orders/${order.id}/refund`, { body: {} }), { params: Promise.resolve({ id: order.id }) });
    assert.equal(res.status, 200);
    assert.ok((await row(order.id)).refundedAt);
    const other = await paidOrder({ price: 10 });
    fakeStripe.refundError = Object.assign(new Error('Card declined'), { code: 'card_declined' });
    const failed = await routes.refund.POST(jsonRequest(`http://localhost/api/orders/${other.id}/refund`, { body: {} }), { params: Promise.resolve({ id: other.id }) });
    assert.equal(failed.status, 502);
    assert.equal((await row(other.id)).refundedAt, null);
  } finally {
    fakeStripe.refundError = null;
  }
});

test('the in-app refund keys each attempt and tells the dashboard which key the next try needs', { skip: dbSkip }, async () => {
  const order = await paidOrder({ price: 10 });
  const post = (body) => routes.refund.POST(jsonRequest(`http://localhost/api/orders/${order.id}/refund`, { body }), { params: Promise.resolve({ id: order.id }) });
  try {
    fakeStripe.refundError = Object.assign(new Error('Insufficient funds'), { type: 'StripeInvalidRequestError', code: 'balance_insufficient', statusCode: 400 });
    const refused = await post({ attempt: 'attempt-aaaa-0001' });
    assert.equal(refused.status, 502);
    const refusedBody = await refused.json();
    assert.equal(refusedBody.retry, 'new');
    assert.match(refusedBody.message, /No money was returned/);
    assert.equal(fakeStripe.calls.refunds.at(-1).options.idempotencyKey, `order-refund-${order.id}:attempt-aaaa-0001`);

    fakeStripe.refundError = Object.assign(new Error('socket hang up'), { type: 'StripeConnectionError' });
    const lost = await post({ attempt: 'attempt-aaaa-0002' });
    assert.equal(lost.status, 502);
    const lostBody = await lost.json();
    assert.equal(lostBody.retry, 'same');
    assert.doesNotMatch(lostBody.message, /No money was returned/);
    assert.equal((await row(order.id)).refundedAt, null);

    fakeStripe.refundError = null;
    const done = await post({ attempt: 'attempt-aaaa-0002' });
    assert.equal(done.status, 200);
    assert.equal(fakeStripe.calls.refunds.at(-1).options.idempotencyKey, `order-refund-${order.id}:attempt-aaaa-0002`);
    assert.ok((await row(order.id)).refundedAt);
  } finally {
    fakeStripe.refundError = null;
  }
});

test('a refund whose answer is lost but went through keeps the order refunded, even when charge.refunded was handled during the hold', { skip: dbSkip }, async () => {
  const order = await paidOrder({ price: 10 });
  const post = () => routes.refund.POST(jsonRequest(`http://localhost/api/orders/${order.id}/refund`, { body: { attempt: 'attempt-lost-0001' } }), { params: Promise.resolve({ id: order.id }) });
  const retrieve = fakeStripe.paymentIntents.retrieve;
  let refunded = false;
  fakeStripe.paymentIntents.retrieve = async (id) => {
    const intent = await retrieve(id);
    return { ...intent, latest_charge: { ...intent.latest_charge, amount: 1000, amount_refunded: refunded ? 1000 : 0 } };
  };
  // Stripe refunds, the webhook sees the held order and records nothing, then the route's answer is lost.
  fakeStripe.duringRefund = async () => { refunded = true; };
  fakeStripe.refundError = Object.assign(new Error('socket hang up'), { type: 'StripeConnectionError' });
  try {
    const res = await post();
    assert.equal(res.status, 200);
    assert.ok((await row(order.id)).refundedAt, 'the refunded order stays out of the plugin queue');
    assert.ok(!(await queued()).includes(order.id));

    // Nothing went through: the hold is released as before.
    const other = await paidOrder({ price: 10 });
    refunded = false;
    fakeStripe.duringRefund = null;
    const lost = await routes.refund.POST(jsonRequest(`http://localhost/api/orders/${other.id}/refund`, { body: { attempt: 'attempt-lost-0002' } }), { params: Promise.resolve({ id: other.id }) });
    assert.equal(lost.status, 502);
    assert.equal((await row(other.id)).refundedAt, null);
  } finally {
    fakeStripe.paymentIntents.retrieve = retrieve;
    fakeStripe.duringRefund = null;
    fakeStripe.refundError = null;
  }
});

test('the in-app refund takes the order out of the plugin queue before Stripe is asked, and gives it back if Stripe refuses', { skip: dbSkip }, async () => {
  const order = await paidOrder({ price: 10 });
  const post = () => routes.refund.POST(jsonRequest(`http://localhost/api/orders/${order.id}/refund`, { body: {} }), { params: Promise.resolve({ id: order.id }) });
  const seen = [];
  fakeStripe.duringRefund = async () => {
    seen.push({ queue: await queued(), claim: (await complete(order.id)).status, row: await row(order.id) });
  };
  try {
    fakeStripe.refundError = Object.assign(new Error('Insufficient funds'), { type: 'StripeInvalidRequestError', code: 'balance_insufficient', statusCode: 400 });
    assert.equal((await post()).status, 502);
    assert.ok(!seen[0].queue.includes(order.id), 'held while Stripe works on it');
    assert.equal(seen[0].row.delivered, false);
    assert.equal((await row(order.id)).refundedAt, null, 'a refused refund releases the order');
    assert.ok((await queued()).includes(order.id));

    fakeStripe.refundError = null;
    assert.equal((await post()).status, 200);
    assert.ok(!seen[1].queue.includes(order.id));
    const done = await row(order.id);
    assert.ok(done.refundedAt);
    assert.equal(done.delivered, false, 'the plugin never delivered a refunded order');
  } finally {
    fakeStripe.duringRefund = null;
    fakeStripe.refundError = null;
  }
});

test('a legacy code_id is only counted for a code of the order shop', { skip: dbSkip }, async () => {
  const own = await prisma.promoCode.create({ data: { id: uid('code'), shopId: fx.shop.id, code: uid('OWN').toUpperCase(), discountPercent: 10, usageLimit: 5 } });
  const foreign = await prisma.promoCode.create({ data: { id: uid('code'), shopId: fx.rivalShop.id, code: uid('RIV').toUpperCase(), discountPercent: 10, usageLimit: 5 } });
  const completed = (codeId) => {
    const paymentIntentId = uid('pi');
    fakeStripe.proof.charge(paymentIntentId, { fee: 50, account: fx.owner.stripeAccountId });
    return {
      type: 'checkout.session.completed', account: fx.owner.stripeAccountId,
      data: { object: {
        id: uid('cs'), mode: 'payment', payment_status: 'paid', payment_intent: paymentIntentId, amount_total: 1000, currency: 'usd',
        ...quickshopCheckout({ shop_id: fx.shop.id, nickname: 'Steve_1', code_id: codeId, items: JSON.stringify([{ id: fx.product.id, q: 1 }]) }, { fee: '50' }),
      } },
    };
  };
  const forged = completed(foreign.id);
  assert.equal((await send(forged)).status, 200);
  assert.equal((await prisma.promoCode.findUnique({ where: { id: foreign.id } })).usedCount, 0);
  assert.equal(await prisma.order.count({ where: { paymentIntentId: forged.data.object.payment_intent } }), 1);
  assert.equal((await send(completed(own.id))).status, 200);
  assert.equal((await prisma.promoCode.findUnique({ where: { id: own.id } })).usedCount, 1);
});

const alertsFor = (orderId) => mails.map((mail) => ({ to: mail.to, subject: mail.subject, alert: JSON.parse(mail.html) }))
  .filter((mail) => mail.alert?.details?.some(([label, value]) => label === 'Order' && value === orderId));

test('the seller is mailed once when Stripe refunds an order and when a dispute opens and closes', { skip: dbSkip }, async () => {
  const refundedOrder = await paidOrder();
  await send(refunded(refundedOrder.paymentIntentId));
  await send(refunded(refundedOrder.paymentIntentId));
  const refundAlerts = alertsFor(refundedOrder.id);
  assert.equal(refundAlerts.length, 1);
  assert.equal(refundAlerts[0].to, fx.owner.email);
  assert.match(refundAlerts[0].alert.lead, /will not deliver/);
  assert.match(refundAlerts[0].alert.link, new RegExp(`/app/shop/${fx.shop.id}/orders/${refundedOrder.id}$`));

  const order = await paidOrder();
  const id = uid('dp');
  await send(dispute('charge.dispute.created', id, order.paymentIntentId, 'needs_response'));
  await send(dispute('charge.dispute.updated', id, order.paymentIntentId, 'under_review'));
  let alerts = alertsFor(order.id);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].alert.title, 'A payment is disputed');
  assert.match(alerts[0].alert.lead, /held from delivery/);

  await send(dispute('charge.dispute.closed', id, order.paymentIntentId, 'won'));
  await send(dispute('charge.dispute.closed', id, order.paymentIntentId, 'won'));
  alerts = alertsFor(order.id);
  assert.equal(alerts.length, 2);
  assert.equal(alerts[1].alert.title, 'A dispute was closed');
  assert.match(alerts[1].alert.lead, /can deliver it/);
});

test('a deleted seller gets no dispute mail at its tombstone address', { skip: dbSkip }, async () => {
  const owner = await makeUser(prisma, { stripeAccountId: uid('acct') });
  users.push(owner.id);
  const shop = await makeShop(prisma, owner.id, { onboardingCompleted: true });
  const order = await makeOrder(prisma, shop.id, { paymentIntentId: uid('pi') });
  await prisma.user.update({ where: { id: owner.id }, data: { deletedAt: new Date(), email: `deleted+${owner.id}@deleted.invalid` } });
  assert.equal((await send(dispute('charge.dispute.created', uid('dp'), order.paymentIntentId, 'needs_response', owner.stripeAccountId))).status, 200);
  assert.ok((await row(order.id)).disputeId);
  assert.equal(alertsFor(order.id).length, 0);
});

test('the order list and detail show why an order is held', { skip: dbSkip }, async () => {
  const order = await paidOrder({ disputeId: uid('dp'), disputeStatus: 'needs_response', disputedAt: new Date() });
  const api = {
    requireUser: async () => ({ user: fx.owner }),
    ok: (data, init) => Response.json({ error: false, ...data }, init),
    fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
  };
  const mocks = { '@/lib/prisma': { prisma: bridge(prisma) }, '@/lib/api': api };
  const list = await load('app/api/orders/route.js', { mocks });
  const detail = await load('app/api/orders/[id]/route.js', { mocks });
  const listed = (await (await list.GET(jsonRequest(`http://localhost/api/orders?shop_id=${fx.shop.id}`, { method: 'GET' }))).json()).orders.find((o) => o.id === order.id);
  assert.equal(listed.dispute, 'open');
  assert.equal(listed.held, true);
  let shown = (await (await detail.GET(jsonRequest(`http://localhost/api/orders/${order.id}`, { method: 'GET' }), { params: Promise.resolve({ id: order.id }) })).json()).order;
  assert.equal(shown.dispute, 'open');
  assert.equal(shown.dispute_status, 'needs_response');
  assert.equal(shown.held, true);
  assert.ok(shown.disputed_at);

  await prisma.order.update({ where: { id: order.id }, data: { disputeClosedAt: new Date(), disputeOutcome: 'won', disputeStatus: 'won' } });
  shown = (await (await detail.GET(jsonRequest(`http://localhost/api/orders/${order.id}`, { method: 'GET' }), { params: Promise.resolve({ id: order.id }) })).json()).order;
  assert.equal(shown.dispute, 'won');
  assert.equal(shown.held, false);
  assert.ok(shown.dispute_closed_at);
  const plain = await paidOrder();
  shown = (await (await detail.GET(jsonRequest(`http://localhost/api/orders/${plain.id}`, { method: 'GET' }), { params: Promise.resolve({ id: plain.id }) })).json()).order;
  assert.equal(shown.dispute, null);
  assert.equal(shown.held, false);
});

const goneAlerts = (shopId) => mails.map((mail) => ({ to: mail.to, subject: mail.subject, alert: JSON.parse(mail.html) }))
  .filter((mail) => mail.alert?.details?.some(([label, value]) => label === 'Deleted shop' && value === shopId));

test('a payment, refund or dispute for a deleted shop is acked and the seller is mailed', { skip: dbSkip }, async () => {
  const owner = await makeUser(prisma, { stripeAccountId: uid('acct') });
  users.push(owner.id);
  const shop = await makeShop(prisma, owner.id, { onboardingCompleted: true });
  await prisma.shop.delete({ where: { id: shop.id } });

  const late = uid('pi');
  const paid = {
    type: 'checkout.session.async_payment_succeeded',
    account: owner.stripeAccountId,
    data: { object: { id: uid('cs'), mode: 'payment', payment_status: 'paid', payment_intent: late, amount_total: 1000, currency: 'usd', ...quickshopCheckout({ shop_id: shop.id, nickname: 'Steve', items: '[]' }, { fee: '50' }) } },
  };
  assert.equal((await send(paid)).status, 200);
  assert.equal(await prisma.order.count({ where: { paymentIntentId: late } }), 0);
  let alerts = goneAlerts(shop.id);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].to, owner.email);
  assert.equal(alerts[0].alert.title, 'A payment for a deleted shop');
  assert.match(alerts[0].alert.lead, /Refund the payment/);
  assert.ok(alerts[0].alert.details.some(([label, value]) => label === 'Player' && value === 'Steve'));

  const delivered = uid('pi');
  fakeStripe.sessionsFor.set(delivered, shop.id);
  assert.equal((await send(refunded(delivered, owner.stripeAccountId))).status, 200);
  const disputeId = uid('dp');
  const monthAgo = Math.floor(Date.now() / 1000) - 30 * 24 * 60 * 60;
  const old = { ...dispute('charge.dispute.created', disputeId, delivered, 'needs_response', owner.stripeAccountId), created: monthAgo };
  const payload = JSON.stringify({ id: uid('evt'), ...old });
  const signature = signer.webhooks.generateTestHeaderString({ payload, secret: connectSecret });
  assert.equal((await routes.hook.POST(new Request('http://localhost/api/webhooks/stripe', { method: 'POST', body: payload, headers: { 'stripe-signature': signature } }))).status, 200);
  assert.equal((await send(dispute('charge.dispute.updated', disputeId, delivered, 'under_review', owner.stripeAccountId))).status, 200);
  assert.equal((await send(dispute('charge.dispute.closed', disputeId, delivered, 'lost', owner.stripeAccountId))).status, 200);
  alerts = goneAlerts(shop.id);
  assert.deepEqual(alerts.map((mail) => mail.alert.title), [
    'A payment for a deleted shop',
    'A payment of a deleted shop was refunded',
    'A payment of a deleted shop is disputed',
    'A dispute of a deleted shop was closed',
  ]);
  assert.ok(alerts.every((mail) => mail.to === owner.email));
});

test('a checkout paid on the account the seller used before is mailed to the seller, and an unsigned one is not', { skip: dbSkip }, async () => {
  const owner = await makeUser(prisma, { stripeAccountId: uid('acct') });
  users.push(owner.id);
  const shop = await makeShop(prisma, owner.id, { onboardingCompleted: true });
  const previous = uid('acct');
  const pi = uid('pi');
  const paid = (metadata) => ({
    type: 'checkout.session.completed',
    account: previous,
    data: { object: { id: uid('cs'), mode: 'payment', payment_status: 'paid', payment_intent: pi, amount_total: 1000, currency: 'usd', ...metadata } },
  });
  const notices = () => mails.filter((mail) => mail.to === owner.email && mail.subject === 'A payment arrived on your previous Stripe account');

  assert.equal((await send(paid({ metadata: { shop_id: shop.id, nickname: 'Steve', items: '[]' } }))).status, 200);
  assert.equal(notices().length, 0, 'a session quickshop did not sign mails nobody');

  assert.equal((await send(paid(quickshopCheckout({ shop_id: shop.id, nickname: 'Steve', items: '[]' }, { fee: '50' })))).status, 200);
  assert.equal(await prisma.order.count({ where: { paymentIntentId: pi } }), 0);
  assert.equal(notices().length, 1);
  const alert = JSON.parse(notices()[0].html);
  assert.match(alert.lead, /No order was recorded/);
  assert.ok(alert.details.some(([label, value]) => label === 'Payment' && value === pi));
});

test('a deleted shop of a deleted seller is only logged', { skip: dbSkip }, async () => {
  const owner = await makeUser(prisma, { stripeAccountId: uid('acct') });
  users.push(owner.id);
  const shop = await makeShop(prisma, owner.id, { onboardingCompleted: true });
  await prisma.shop.delete({ where: { id: shop.id } });
  await prisma.user.update({ where: { id: owner.id }, data: { deletedAt: new Date(), email: `deleted+${owner.id}@deleted.invalid` } });
  const pi = uid('pi');
  fakeStripe.sessionsFor.set(pi, shop.id);
  assert.equal((await send(dispute('charge.dispute.created', uid('dp'), pi, 'needs_response', owner.stripeAccountId))).status, 200);
  assert.equal(goneAlerts(shop.id).length, 0);
});

const buyerMails = (to) => mails.filter((mail) => mail.to === to && /^Your refund from/.test(mail.subject)).map((mail) => JSON.parse(mail.html).refund);
const invoiced = (pi) => fakeStripe.invoices.set(pi, { id: uid('in'), status: 'paid', number: 'SHOP-0001', invoice_pdf: 'https://pay.stripe.com/invoice/fixture/pdf' });

test('a refund made in Stripe gives an invoiced order one credit note and mails the buyer once', { skip: dbSkip }, async () => {
  const email = `${uid('buyer')}@example.test`;
  const order = await paidOrder({ customerEmail: email });
  invoiced(order.paymentIntentId);
  const refund = { id: uid('re'), status: 'succeeded', amount: 500, reason: 'requested_by_customer' };
  fakeStripe.refundsOf.set(order.paymentIntentId, [refund]);
  const before = fakeStripe.calls.creditNotes.length;

  assert.equal((await send(refunded(order.paymentIntentId))).status, 200);
  assert.equal((await send(refunded(order.paymentIntentId))).status, 200);

  const created = fakeStripe.calls.creditNotes.slice(before);
  assert.equal(created.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(created[0].params.refunds)), [{ refund: refund.id, amount_refunded: 500 }]);
  assert.equal(created[0].params.amount, 500);
  assert.equal(created[0].params.reason, undefined);
  assert.equal(created[0].options.stripeAccount, fx.owner.stripeAccountId);
  assert.equal(created[0].options.idempotencyKey, `credit-note:${refund.id}`);

  const sent = buyerMails(email);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].orderId, order.id);
  assert.equal(sent[0].documents.creditNotePdf, 'https://pay.stripe.com/credit_notes/fixture.pdf');
  assert.equal(sent[0].documents.invoicePdf, 'https://pay.stripe.com/invoice/fixture/pdf');
  assert.equal(sent[0].documents.receiptUrl, `https://pay.stripe.com/receipts/${order.paymentIntentId}`);
});

test('the in-app refund credits an invoiced order and mails the buyer, a payment without an invoice gets no credit note', { skip: dbSkip }, async () => {
  const email = `${uid('buyer')}@example.test`;
  const order = await paidOrder({ customerEmail: email });
  invoiced(order.paymentIntentId);
  const plain = await paidOrder({ customerEmail: email });
  const before = fakeStripe.calls.creditNotes.length;

  for (const target of [order, plain]) {
    const res = await routes.refund.POST(jsonRequest(`http://localhost/api/orders/${target.id}/refund`, { body: {} }), { params: Promise.resolve({ id: target.id }) });
    assert.equal(res.status, 200);
  }
  assert.equal((await send(refunded(order.paymentIntentId))).status, 200);

  const created = fakeStripe.calls.creditNotes.slice(before);
  assert.equal(created.length, 1);
  assert.equal(created[0].options.stripeAccount, fx.owner.stripeAccountId);
  const sent = buyerMails(email);
  assert.deepEqual(sent.map((mail) => mail.orderId).sort(), [order.id, plain.id].sort());
  assert.equal(sent.find((mail) => mail.orderId === plain.id).documents.creditNotePdf, null);
});
