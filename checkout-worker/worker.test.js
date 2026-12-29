// Run with: node --test checkout-worker/worker.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.js';
import catalogue from '../order/catalogue.js';
import { priceOrder } from '../order/pricing.js';

const env = { SITE_URL: 'https://thepharmahive.com', STRIPE_SECRET_KEY: 'sk_test_x', CAPTURE_METHOD: 'manual' };
const details = { business: 'Test Pharmacy', regno: '123', contact: 'A B', phone: '0161', email: 'a@example.com', address: '1 High St', town: 'Sale', postcode: 'M33 1AA' };
const [a, b] = catalogue.products;
const items = [{ code: a.code, qty: 3 }, { code: b.code, qty: 1 }];
const delivery = catalogue.delivery[0].id;
const total = priceOrder(catalogue, items, delivery).total;

let sent;
const stub = (body, status = 200) => { sent = null; globalThis.fetch = async (url, init) => { sent = { url, init }; return Response.json(body, { status }); }; };
const post = (body, e = env) => worker.fetch(new Request('https://w/checkout', { method: 'POST', body: JSON.stringify(body) }), e);

test('the amounts sent to Stripe add up to the total shown', async () => {
  stub({ url: 'https://checkout.stripe.com/x' });
  const res = await post({ items, delivery, details, total });
  assert.equal(res.status, 200);
  const p = sent.init.body;
  let sum = 0;
  for (let i = 0; p.has(`line_items[${i}][quantity]`); i++) sum += p.get(`line_items[${i}][quantity]`) * p.get(`line_items[${i}][price_data][unit_amount]`);
  assert.equal(sum, total);
  assert.equal(p.get('payment_intent_data[capture_method]'), 'manual');
  assert.equal(p.get('payment_method_types[0]'), 'card');
});

test('bad orders are refused before reaching Stripe', async () => {
  const good = { items, delivery, details, total };
  for (const bad of [
    { ...good, total: 1 }, { ...good, items: [] }, { ...good, items: [{ code: 'NOPE', qty: 1 }] },
    { ...good, items: [{ code: a.code, qty: -1 }] }, { ...good, items: [{ code: a.code, qty: 1.5 }] },
    { ...good, items: [null] }, { ...good, delivery: 'free' }, { ...good, details: { ...details, regno: ' ' } }, null,
  ]) {
    stub({});
    assert.equal((await post(bad)).status, 400, JSON.stringify(bad));
    assert.equal(sent, null);
  }
});

test('sample catalogue refuses a live key', { skip: !catalogue.sample }, async () => {
  stub({});
  assert.equal((await post({ items, delivery, details, total }, { ...env, STRIPE_SECRET_KEY: 'sk_live_x' })).status, 400);
  assert.equal(sent, null);
});

test('Stripe errors are not leaked', async () => {
  stub({ error: { message: 'secret detail' } }, 401);
  const res = await post({ items, delivery, details, total });
  assert.equal(res.status, 502);
  assert.ok(!(await res.text()).includes('secret detail'));
});

test('lookup reports the real payment state', async () => {
  for (const [s, p, want] of [['complete', 'unpaid', 'reserved'], ['complete', 'paid', 'paid'], ['open', 'unpaid', 'open']]) {
    stub({ status: s, payment_status: p, client_reference_id: 'PH-1', amount_total: 5 });
    const res = await worker.fetch(new Request('https://w/order?session_id=cs_test_1'), env);
    assert.deepEqual(await res.json(), { ref: 'PH-1', total: 5, status: want });
  }
});
