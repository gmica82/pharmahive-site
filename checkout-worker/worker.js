// Pharmahive checkout service (Cloudflare Worker).
// Prices every order itself from the catalogue, then opens a Stripe Checkout page.
// Card details go straight to Stripe and never pass through here.
import catalogue from '../order/catalogue.js';
import { priceOrder } from '../order/pricing.js';

const FIELDS = ['business', 'regno', 'contact', 'phone', 'email', 'address', 'town', 'postcode'];
class BadOrder extends Error {}

export default {
  async fetch(request, env) {
    const cors = {
      'Access-Control-Allow-Origin': new URL(env.SITE_URL).origin,
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'GET, POST',
      'Cache-Control': 'no-store',
    };
    const reply = (status, body) => Response.json(body, { status, headers: cors });
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    try {
      if (request.method === 'POST' && url.pathname === '/checkout') return reply(200, await checkout(request, env));
      if (request.method === 'GET' && url.pathname === '/order') return reply(200, await lookup(url, env));
      return reply(404, { error: 'Not found' });
    } catch (err) {
      if (err instanceof BadOrder) return reply(400, { error: err.message });
      console.error(err);
      return reply(502, { error: "We couldn't open the payment page. You have not been charged. Please try again, or call us." });
    }
  },
};

async function checkout(request, env) {
  if (catalogue.sample && !/^(sk|rk)_test_/.test(env.STRIPE_SECRET_KEY || '')) {
    throw new BadOrder('Online ordering is not open yet.');
  }
  let body;
  try { body = JSON.parse(await request.text()); } catch { throw new BadOrder('Please check your order.'); }

  const details = {};
  for (const id of FIELDS) {
    const value = body?.details?.[id];
    if (typeof value !== 'string' || !value.trim() || value.length > 120) throw new BadOrder('Please check your delivery details.');
    details[id] = value.trim();
  }
  let order;
  try { order = priceOrder(catalogue, body.items, body.delivery); } catch (err) { throw new BadOrder(err.message); }
  // The customer must pay exactly what they were shown.
  if (body.total !== order.total) throw new BadOrder('Our prices have changed since you opened this page. Please refresh and check your order.');

  const ref = 'PH-' + Date.now().toString(36).toUpperCase() + '-' + crypto.randomUUID().slice(0, 4).toUpperCase();
  const line = (name, amount, quantity = 1, description) => ({
    quantity,
    price_data: { currency: 'gbp', unit_amount: amount, product_data: { name, description } },
  });
  const session = await stripe(env, 'POST', 'checkout/sessions', {
    mode: 'payment',
    payment_method_types: ['card'],
    client_reference_id: ref,
    customer_email: details.email,
    success_url: `${env.SITE_URL}/order.html?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.SITE_URL}/order.html#confirm`,
    line_items: [
      ...order.lines.map((l) => line(l.product.name, l.product.price, l.qty, `${l.product.pack} · ${l.product.code}`)),
      ...(order.delivery.price ? [line(`Delivery: ${order.delivery.name}`, order.delivery.price)] : []),
      ...(order.vat ? [line('VAT', order.vat)] : []),
    ],
    payment_intent_data: {
      // 'manual' reserves the money; staff press Capture in Stripe after checking the customer.
      capture_method: env.CAPTURE_METHOD === 'automatic' ? 'automatic' : 'manual',
      description: `Pharmahive order ${ref} for ${details.business}`,
      metadata: {
        order_ref: ref,
        business: details.business,
        registration: details.regno,
        contact: details.contact,
        phone: details.phone,
        email: details.email,
        delivery: order.delivery.name,
        cold_chain: order.lines.some((l) => l.product.cold) ? 'YES 2-8C' : 'no',
      },
      shipping: {
        name: details.business,
        phone: details.phone,
        address: { line1: details.address, city: details.town, postal_code: details.postcode, country: 'GB' },
      },
    },
  });
  return { url: session.url };
}

async function lookup(url, env) {
  const id = url.searchParams.get('session_id') || '';
  if (!/^cs_[A-Za-z0-9_]+$/.test(id)) throw new BadOrder('Order not found.');
  const s = await stripe(env, 'GET', 'checkout/sessions/' + id);
  const status = s.status !== 'complete' ? 'open' : s.payment_status === 'paid' ? 'paid' : 'reserved';
  return { ref: s.client_reference_id, total: s.amount_total, status };
}

async function stripe(env, method, path, params) {
  const res = await fetch('https://api.stripe.com/v1/' + path, {
    method,
    headers: { Authorization: 'Bearer ' + env.STRIPE_SECRET_KEY, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params && new URLSearchParams(flatten(params)),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`Stripe ${res.status}: ${body.error?.message}`);
  return body;
}

// Stripe takes nested values as a[b][0][c]=value.
export function flatten(value, prefix = '') {
  if (value === undefined) return [];
  if (typeof value !== 'object') return [[prefix, String(value)]];
  return Object.entries(value).flatMap(([k, v]) => flatten(v, prefix ? `${prefix}[${k}]` : k));
}
