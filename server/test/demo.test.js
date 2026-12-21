import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createApp } from '../app.js';
import { openDb } from '../db.js';
import * as E from '../engine.js';
import { createSandbox, resetPublicDemo, ensurePublicDemo, purgeSandboxes } from '../demo.js';
import { verifyWebhook, applyPaidCheckout } from '../billing.js';

process.env.ADMIN_PASSWORD = 'admin-test-pw';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test';
delete process.env.RESEND_API_KEY;
delete process.env.STRIPE_SECRET_KEY;

async function boot() {
  const db = await openDb(':memory:');
  const app = createApp({ db, limits: false });
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const root = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, body, cookie, headers = {}) => {
    const res = await fetch(root + (path.startsWith('/api') ? path : `/api${path}`), {
      method,
      headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}), ...headers },
      body: body === undefined || body === null ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* csv */ }
    return { status: res.status, json, text, cookie: res.headers.get('set-cookie')?.split(';')[0] };
  };
  return { db, call, close: () => server.close() };
}

test('demo pubblica: seed del caso studio, idempotente, reset', async () => {
  const db = await openDb(':memory:');
  const biz = await ensurePublicDemo(db);
  assert.ok(biz);
  assert.equal(await ensurePublicDemo(db), null, 'non la ricrea se esiste');
  const st = await E.stats(db, biz.id);
  assert.equal(st.ambassadors, 100);
  assert.equal(st.clicks, 300);
  assert.equal(st.conversions, 25);
  assert.ok(await E.resolveLink(db, 'bsc', 'mariarossi78'));
  assert.ok(await E.ambassadorPortal(db, 'demo-maria'));
  const again = await resetPublicDemo(db);
  assert.notEqual(again.id, biz.id);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM businesses').get()).n, 1, 'la vecchia è cancellata a cascata');
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM ambassadors').get()).n, 100);
});

test('sandbox: copia privata, isolata, scade', async () => {
  const { db, call, close } = await boot();
  await ensurePublicDemo(db);
  const a = await call('POST', '/demo/start', {});
  const b = await call('POST', '/demo/start', {});
  assert.equal(a.status, 201);
  assert.ok(a.json.sandbox.expires_at);
  assert.notEqual(a.json.business.slug, b.json.business.slug);
  const me = await call('GET', '/auth/me', null, a.cookie);
  assert.equal(me.json.business.demo_kind, 2);
  assert.ok(me.json.sandbox);
  // le modifiche di A non toccano B né la demo pubblica
  const leadsA = (await call('GET', '/leads?status=pending', null, a.cookie)).json;
  assert.equal(leadsA.length, 7);
  await call('POST', `/leads/${leadsA[0].id}/convert`, { amount_cents: 5000 }, a.cookie);
  assert.equal((await call('GET', '/stats', null, a.cookie)).json.conversions, 26);
  assert.equal((await call('GET', '/stats', null, b.cookie)).json.conversions, 25);
  // non ci si può registrare col dominio delle sandbox
  assert.equal((await call('POST', '/auth/register', { name: 'X', email: 'x@sandbox.biboost.it', password: 'password123' })).status, 400);
  // scadenza
  await db.prepare("UPDATE businesses SET created_at = '2020-01-01T00:00:00.000Z' WHERE demo_kind = 2").run();
  assert.equal(await purgeSandboxes(db), 2);
  assert.equal((await call('GET', '/auth/me', null, a.cookie)).status, 401);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM businesses WHERE demo_kind = 1').get()).n, 1, 'la pubblica resta');
  close();
});

test('slug riservati alla demo', async () => {
  const db = await openDb(':memory:');
  assert.equal((await E.registerBusiness(db, { name: 'BSC', email: 'a@a.it', password: 'password123' })).slug, 'pmi-bsc');
  assert.equal((await E.registerBusiness(db, { name: 'Demo 123', email: 'b@b.it', password: 'password123' })).slug, 'pmi-demo-123');
  const s = await createSandbox(db);
  assert.match(s.slug, /^demo-[0-9a-f]{10}$/);
});

test('admin: login, panoramica, richieste gestite, csv', async () => {
  const { call, close } = await boot();
  assert.equal((await call('GET', '/admin/overview')).status, 401);
  assert.equal((await call('POST', '/admin/login', { password: 'sbagliata' })).status, 401);
  await call('POST', '/demo-requests', { name: 'Paolo Verdi', email: 'paolo@pmi.it', company: 'Studio Verdi', plan: 'investitore', message: 'Ciao; "test"' });
  await signup(call);
  await call('POST', '/demo/start', {});
  const login = await call('POST', '/admin/login', { password: 'admin-test-pw' });
  assert.equal(login.status, 200);
  const ov = (await call('GET', '/admin/overview', null, login.cookie)).json;
  assert.equal(ov.counts.demo_requests, 1);
  assert.equal(ov.counts.customers, 1, 'le sandbox non sono clienti');
  assert.equal(ov.counts.sandboxes_live, 1);
  assert.equal(ov.config.email, false);
  const id = ov.demo_requests[0].id;
  await call('POST', `/admin/demo-requests/${id}/handled`, {}, login.cookie);
  assert.equal((await call('GET', '/admin/overview', null, login.cookie)).json.counts.demo_requests_open, 0);
  const csv = await call('GET', '/admin/demo-requests.csv', null, login.cookie);
  assert.match(csv.text, /Paolo Verdi/);
  assert.match(csv.text, /"Ciao; ""test"""/);
  close();
});

test('billing: senza Stripe risponde 503, webhook firmato attiva il piano', async () => {
  const { db, call, close } = await boot();
  const { cookie, json } = await signup(call);
  const info = (await call('GET', '/billing', null, cookie)).json;
  assert.equal(info.configured, false);
  assert.equal(info.plans.length, 3);
  assert.equal((await call('POST', '/billing/checkout', { plan: 'starter' }, cookie)).status, 503);

  const event = { type: 'checkout.session.completed', data: { object: { metadata: { business_id: String(json.business.id), plan: 'starter' }, payment_status: 'paid', status: 'complete', customer: 'cus_1', subscription: 'sub_1' } } };
  const body = JSON.stringify(event);
  const t = Math.floor(Date.now() / 1000);
  const sig = crypto.createHmac('sha256', 'whsec_test').update(`${t}.${body}`).digest('hex');
  assert.equal((await call('POST', '/api/stripe/webhook', body, null, { 'stripe-signature': `t=${t},v1=deadbeef` })).status, 400);
  assert.equal((await call('POST', '/api/stripe/webhook', body, null, { 'stripe-signature': `t=${t},v1=${sig}` })).status, 200);
  const row = await db.prepare('SELECT plan, subscription_status, stripe_customer_id FROM businesses WHERE id = ?').get(json.business.id);
  assert.deepEqual({ ...row }, { plan: 'starter', subscription_status: 'active', stripe_customer_id: 'cus_1' });
  // cancellazione
  const del = JSON.stringify({ type: 'customer.subscription.deleted', data: { object: { id: 'sub_1' } } });
  const sig2 = crypto.createHmac('sha256', 'whsec_test').update(`${t}.${del}`).digest('hex');
  await call('POST', '/api/stripe/webhook', del, null, { 'stripe-signature': `t=${t},v1=${sig2}` });
  assert.equal((await db.prepare('SELECT subscription_status s FROM businesses WHERE id = ?').get(json.business.id)).s, 'canceled');
  close();
});

test('billing: firma scaduta e sessione non pagata', async () => {
  const db = await openDb(':memory:');
  const old = Math.floor(Date.now() / 1000) - 3600;
  const sig = crypto.createHmac('sha256', 'whsec_test').update(`${old}.{}`).digest('hex');
  await assert.rejects(async () => verifyWebhook('{}', `t=${old},v1=${sig}`), /scaduta/);
  const biz = await E.registerBusiness(db, { name: 'T', email: 't@t.it', password: 'password123' });
  assert.equal(await applyPaidCheckout(db, { metadata: { business_id: biz.id, plan: 'starter' }, payment_status: 'unpaid', status: 'open' }), null);
});

async function signup(call) {
  const r = await call('POST', '/auth/register', { name: 'Salone Reale', email: 'real@pmi.it', password: 'password123' });
  assert.equal(r.status, 201);
  return r;
}

test('demo pubblica: cliente demo Maria con classifica viva, reset ripetibile', async () => {
  const { db, call, close } = await boot();
  await resetPublicDemo(db);
  await resetPublicDemo(db);
  const login = await call('POST', '/cliente/login', { email: 'maria@demo.it', password: 'demo1234' });
  assert.equal(login.status, 200);
  const me = await call('GET', '/cliente/me', null, login.cookie);
  assert.deepEqual(me.json.businesses.map((b) => b.slug), ['bsc']);
  const board = await call('GET', '/cliente/board/bsc', null, login.cookie);
  assert.equal(board.status, 200);
  assert.equal(board.json.game.leaderboard.length, 10);
  assert.ok(board.json.game.prize);
  close();
});
