import catalogue from './catalogue.js';
import { priceOrder, money, MAX_QTY } from './pricing.js';
import { CHECKOUT_URL } from './config.js';

const EMAIL = 'gabriel@thepharmahive.com';
// With made-up prices and no checkout service, the last step is only simulated.
const PREVIEW = catalogue.sample && !CHECKOUT_URL;
const STEPS = ['start', 'products', 'details', 'confirm', 'done'];
const FIELDS = [
  ['business', 'Business name', 'text', 'organization'],
  ['regno', 'Registration number', 'text', 'off', 'GPhC, GMC, NMC, GDC, HCPC, CQC or WDA'],
  ['contact', 'Contact name', 'text', 'name'],
  ['phone', 'Phone', 'tel', 'tel'],
  ['email', 'Email', 'email', 'email'],
  ['address', 'Business delivery address', 'text', 'street-address'],
  ['town', 'Town or city', 'text', 'address-level2'],
  ['postcode', 'Postcode', 'text', 'postal-code'],
];

const root = document.getElementById('app');
const bar = document.getElementById('bar');
const progress = document.getElementById('progress');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Kept for this browser tab only, so the order survives the trip to the card page.
const blank = () => ({ ok: false, basket: {}, details: {}, delivery: catalogue.delivery[0].id, done: null });
let state = blank();
try { state = { ...state, ...JSON.parse(sessionStorage.getItem('ph-order') || '{}') }; } catch {}
for (const code of Object.keys(state.basket)) {
  if (!catalogue.products.some((p) => p.code === code)) delete state.basket[code];
}
const save = () => { try { sessionStorage.setItem('ph-order', JSON.stringify(state)); } catch {} };

let step = 'start';
let cat = 'all';
let query = '';

const items = () => Object.entries(state.basket).map(([code, qty]) => ({ code, qty }));
const price = () => priceOrder(catalogue, items(), state.delivery);
const detailsComplete = () => FIELDS.every(([id]) => state.details[id]);

function allowed(next) {
  if (next === 'done') return state.done ? next : 'start';
  if (next === 'start' || !state.ok) return 'start';
  if (next !== 'products' && !items().length) return 'products';
  if (next === 'confirm' && !detailsComplete()) return 'details';
  return next;
}
function show(next) {
  step = allowed(STEPS.includes(next) ? next : 'start');
  render();
  window.scrollTo(0, 0);
  root.querySelector('h1')?.focus({ preventScroll: true });
}
function go(next) {
  show(next);
  try { history.pushState({ step }, '', '#' + step); } catch {}
}
window.addEventListener('popstate', () => show(location.hash.slice(1)));

/* ---------- screens ---------- */

const tag = (p) =>
  `<span class="tag">${p.type}</span>${p.cold ? '<span class="tag tag-cold">2–8 °C</span>' : ''}`;

const stepper = (p) => {
  const qty = state.basket[p.code] || 0;
  const label = esc(`${p.name}, ${p.pack}`);
  if (!qty) return `<button class="add" data-add="${p.code}" aria-label="Add ${label}">Add</button>`;
  return `<div class="stepper"><button data-less="${p.code}" aria-label="One fewer ${label}">−</button>
    <input data-qty="${p.code}" inputmode="numeric" value="${qty}" maxlength="3" aria-label="Quantity of ${label}">
    <button data-add="${p.code}" aria-label="One more ${label}">+</button></div>`;
};

function productList() {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = catalogue.products.filter((p) => (cat === 'all' || p.cat === cat)
    && words.every((w) => `${p.name} ${p.pack} ${p.code} ${p.type}`.toLowerCase().includes(w)));
  if (!found.length) {
    return `<p class="empty">Nothing on the list matches. <a href="quote.html">Ask us for a quote</a> and we'll look for it.</p>`;
  }
  return catalogue.categories.map((c) => {
    const rows = found.filter((p) => p.cat === c.id);
    return rows.length ? `<h2 class="group">${esc(c.name)}</h2><ul class="rows">${rows.map((p) => `
      <li><div class="what"><strong>${esc(p.name)}</strong><span>${esc(p.pack)}</span><div>${tag(p)}</div></div>
      <div class="buy"><b>${money(p.price)}</b><div data-slot="${p.code}">${stepper(p)}</div></div></li>`).join('')}</ul>` : '';
  }).join('');
}

const summary = (o, d) => `
  <ul class="lines">${o.lines.map((l) => `<li><span><b>${l.qty} ×</b> ${esc(l.product.name)}<small>${esc(l.product.pack)}${l.product.cold ? ' · 2–8 °C' : ''}</small></span><span>${money(l.net)}</span></li>`).join('')}</ul>
  <dl class="sums"><dt>Goods</dt><dd>${money(o.goods)}</dd><dt>${esc(o.delivery.name)}</dt><dd>${money(o.delivery.price)}</dd>
  <dt>VAT</dt><dd>${money(o.vat)}</dd><dt class="total">Total</dt><dd class="total">${money(o.total)}</dd></dl>
  <dl class="who"><dt>Business</dt><dd>${esc(d.business)}<br>Registration ${esc(d.regno)}</dd>
  <dt>Deliver to</dt><dd>${esc(d.address)}<br>${esc(d.town)}, ${esc(d.postcode)}</dd>
  <dt>Contact</dt><dd>${esc(d.contact)}<br>${esc(d.phone)}<br>${esc(d.email)}</dd></dl>`;

const screens = {
  start: () => `
    <h1 tabindex="-1">Order from Pharmahive</h1>
    <p class="lead">Medicines and medical devices for UK healthcare businesses.</p>
    <ol class="how"><li>Choose from our list</li><li>Tell us where to deliver</li><li>Confirm and pay by card</li></ol>
    <label class="check"><input type="checkbox" id="trade" ${state.ok ? 'checked' : ''}>
    <span>I am ordering for a registered healthcare business. Pharmahive will check our registration before supplying.</span></label>
    <p class="error" id="error" role="alert"></p>
    <button class="btn btn-gold wide" data-start>Start order</button>
    <p class="note">New customer? <a href="account.html">Open a trade account</a> first.</p>`,

  products: () => `
    <h1 tabindex="-1">Choose products</h1>
    <p class="note">Prices are per pack, excluding VAT.</p>
    <input type="search" id="search" placeholder="Search name or code" aria-label="Search products" value="${esc(query)}">
    <div class="chips" role="group" aria-label="Category">${[{ id: 'all', name: 'All' }, ...catalogue.categories]
      .map((c) => `<button data-cat="${c.id}" aria-pressed="${c.id === cat}">${esc(c.name)}</button>`).join('')}</div>
    <div id="list">${productList()}</div>`,

  details: () => `
    <h1 tabindex="-1">Delivery details</h1>
    <form id="details">
      ${FIELDS.map(([id, label, type, auto, hint]) => `<div><label for="${id}">${label}</label>
        <input id="${id}" name="${id}" type="${type}" autocomplete="${auto}" maxlength="120" required value="${esc(state.details[id])}"${hint ? ` aria-describedby="${id}-h"` : ''}>
        ${hint ? `<small id="${id}-h">${hint}</small>` : ''}</div>`).join('')}
      <fieldset><legend>Delivery</legend>${catalogue.delivery.map((d) => `
        <label class="option"><input type="radio" name="delivery" value="${d.id}" ${d.id === state.delivery ? 'checked' : ''}>
        <span><b>${esc(d.name)}</b><small>${esc(d.note)}</small></span><span>${money(d.price)}</span></label>`).join('')}</fieldset>
      <button class="btn btn-gold wide">Review order</button>
      <button type="button" class="btn btn-plain wide" data-go="products">Back to products</button>
    </form>`,

  confirm: () => {
    const o = price();
    const card = CHECKOUT_URL || PREVIEW;
    return `
    <h1 tabindex="-1">Please confirm your order</h1>
    <div class="card">${summary(o, state.details)}</div>
    <div class="edit"><button data-go="products">Change products</button><button data-go="details">Change details</button></div>
    <p class="error" id="error" role="alert"></p>
    ${card ? `<button class="btn btn-gold wide" data-pay>Pay ${money(o.total)} by card</button>
    <p class="note">You'll enter your card on Stripe's secure page. We reserve the amount now and only charge it once we have checked your registration and accepted the order.</p>` : ''}
    ${catalogue.sample && !PREVIEW ? '' : `<button class="btn ${card ? 'btn-plain' : 'btn-gold'} wide" data-invoice>${card ? 'Ask for an invoice instead' : 'Send order by email'}</button>`}`;
  },

  done: () => {
    const d = state.done;
    const text = {
      reserved: ['Order received', `${money(d.total)} is reserved on your card. We'll check your registration and stock, then charge the card and confirm delivery by email.`],
      paid: ['Paid. Order received', `We've taken ${money(d.total)}. We'll confirm delivery by email.`],
      emailed: ['One last step', `Your email app should have opened with the order filled in. Press send and we'll reply with an invoice. If nothing opened, email ${EMAIL}.`],
      preview: ['Preview complete', 'This is where customers see their confirmation. No order was sent and no payment was taken.'],
    }[d.status];
    return `
    <h1 tabindex="-1">${text[0]}</h1>
    <p class="lead">${text[1]}</p>
    <div class="card"><p class="ref">Order reference<b>${esc(d.ref)}</b></p>${d.html || ''}</div>
    ${d.status === 'preview' ? '' : '<button class="btn btn-dark wide noprint" data-print>Print or save as PDF</button>'}
    <button class="btn btn-plain wide noprint" data-new>Start a new order</button>
    <p class="note noprint">Questions? <a href="mailto:${EMAIL}">${EMAIL}</a> or <a href="tel:+447582796674">+44 7582 796674</a>, Monday to Friday, 8am–4pm.</p>`;
  },
};

function renderBar() {
  const list = items();
  const visible = step === 'products' && list.length > 0;
  bar.hidden = !visible;
  if (!visible) return;
  const packs = list.reduce((n, i) => n + i.qty, 0);
  bar.innerHTML = `<div><span>${packs} ${packs === 1 ? 'pack' : 'packs'}<b>${money(price().goods)}</b></span>
    <button class="btn btn-gold" data-go="details">Continue</button></div>`;
}
function render() {
  root.innerHTML = screens[step]();
  const at = ['products', 'details', 'confirm'].indexOf(step);
  progress.hidden = at < 0;
  progress.innerHTML = ['Products', 'Details', 'Confirm and pay']
    .map((s, i) => `<li${i === at ? ' aria-current="step"' : ''}${i <= at ? ' class="on"' : ''}>${s}</li>`).join('');
  renderBar();
}

/* ---------- actions ---------- */

const fail = (message) => { document.getElementById('error').textContent = message; };

function setQty(code, qty, focus) {
  qty = Math.max(0, Math.min(MAX_QTY, Math.floor(Number(qty)) || 0));
  if (qty) state.basket[code] = qty; else delete state.basket[code];
  save();
  const slot = root.querySelector(`[data-slot="${code}"]`);
  slot.innerHTML = stepper(catalogue.products.find((p) => p.code === code));
  if (focus) (slot.querySelector(`[data-${focus}]`) || slot.querySelector('button')).focus();
  renderBar();
}

function finish(done) {
  state = { ...blank(), ok: true, details: state.details, done };
  save();
  try { history.replaceState({}, '', location.pathname + '#done'); } catch {}
  show('done');
}
const newRef = () => 'PH-' + Date.now().toString(36).toUpperCase();

async function pay(button) {
  const o = price();
  if (PREVIEW) return finish({ status: 'preview', ref: 'PH-EXAMPLE', total: o.total, html: summary(o, state.details) });
  button.disabled = true;
  button.textContent = 'Opening secure payment…';
  try {
    const res = await fetch(CHECKOUT_URL + '/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: items(), delivery: state.delivery, details: state.details, total: o.total }),
    });
    const body = await res.json();
    if (!res.ok) throw Object.assign(new Error(body.error), { known: true });
    location.assign(body.url);
  } catch (err) {
    render();
    fail(err.known ? err.message : "We couldn't open the payment page. You have not been charged. Please try again.");
  }
}

function invoice() {
  const o = price();
  const html = summary(o, state.details);
  if (PREVIEW) return finish({ status: 'preview', ref: 'PH-EXAMPLE', total: o.total, html });
  const ref = newRef();
  const body = [`Order ${ref}`, '', ...o.lines.map((l) => `${l.qty} x ${l.product.name}, ${l.product.pack} (${l.product.code}): ${money(l.net)}`), '',
    `Goods: ${money(o.goods)}`, `${o.delivery.name}: ${money(o.delivery.price)}`, `VAT: ${money(o.vat)}`, `Total: ${money(o.total)}`, '',
    ...FIELDS.map(([id, label]) => `${label}: ${state.details[id]}`), '', 'Please send an invoice for this order.'].join('\r\n');
  location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(`Order ${ref} — ${state.details.business}`)}&body=${encodeURIComponent(body)}`;
  finish({ status: 'emailed', ref, total: o.total, html });
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if ('start' in d) {
    if (!document.getElementById('trade').checked) return fail('Please tick the box to confirm you are ordering for a healthcare business.');
    state.ok = true; state.done = null; save(); go('products');
  } else if (d.go) go(d.go);
  else if (d.add) setQty(d.add, (state.basket[d.add] || 0) + 1, 'add');
  else if (d.less) setQty(d.less, state.basket[d.less] - 1, 'less');
  else if (d.cat) {
    cat = d.cat;
    root.querySelectorAll('[data-cat]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    document.getElementById('list').innerHTML = productList();
  } else if ('pay' in d) pay(b);
  else if ('invoice' in d) invoice();
  else if ('print' in d) window.print();
  else if ('new' in d) { state.done = null; save(); go('products'); }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'search') {
    query = e.target.value;
    document.getElementById('list').innerHTML = productList();
  }
});
document.addEventListener('change', (e) => {
  if (e.target.dataset.qty) setQty(e.target.dataset.qty, e.target.value);
  if (e.target.form?.id === 'details') readDetails(e.target.form);
});
function readDetails(form) {
  for (const [id] of FIELDS) state.details[id] = form.elements[id].value.trim();
  state.details.postcode = state.details.postcode.toUpperCase();
  state.delivery = form.elements.delivery.value;
  save();
}
document.addEventListener('submit', (e) => {
  if (e.target.id !== 'details') return;
  e.preventDefault();
  readDetails(e.target);
  const gap = FIELDS.find(([id]) => !state.details[id]);
  if (gap) { e.target.elements[gap[0]].value = ''; e.target.reportValidity(); return; }
  go('confirm');
});
// Coming back from the card page with the browser's back button.
window.addEventListener('pageshow', (e) => { if (e.persisted) render(); });

/* ---------- start-up ---------- */

document.getElementById('preview').hidden = !catalogue.sample;
const sessionId = new URLSearchParams(location.search).get('session_id');
if (sessionId && CHECKOUT_URL) {
  root.innerHTML = '<p class="lead">Checking your payment…</p>';
  // Ask the checkout service rather than trusting the address bar.
  fetch(`${CHECKOUT_URL}/order?session_id=${encodeURIComponent(sessionId)}`)
    .then((r) => (r.ok ? r.json() : Promise.reject()))
    .then((o) => {
      if (o.status === 'open') { history.replaceState({}, '', location.pathname + '#confirm'); return show('confirm'); }
      let html = '';
      try { const p = price(); if (p.total === o.total) html = summary(p, state.details); } catch {}
      finish({ status: o.status, ref: o.ref, total: o.total, html });
    })
    .catch(() => {
      root.innerHTML = `<h1 tabindex="-1">We couldn't check your payment</h1><p class="lead">Your payment may have gone through, so please don't pay again. Refresh this page, or contact <a href="mailto:${EMAIL}">${EMAIL}</a>.</p>`;
    });
} else {
  show(location.hash.slice(1));
}
