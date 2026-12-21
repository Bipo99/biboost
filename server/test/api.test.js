import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../app.js';
import { openDb } from '../db.js';
import * as E from '../engine.js';

async function boot() {
  const db = await openDb(':memory:');
  const app = createApp({ db, limits: false });
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const call = async (method, path, body, cookie) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => null);
    return { status: res.status, json, cookie: res.headers.get('set-cookie')?.split(';')[0] };
  };
  return { db, call, close: () => server.close() };
}

async function signup(call, name = 'Beauty Star Center', email = 'a@test.it') {
  const r = await call('POST', '/auth/register', { name, email, password: 'password123' });
  assert.equal(r.status, 201);
  return r;
}

test('auth: register, wrong password, me', async () => {
  const { call, close } = await boot();
  const r = await signup(call);
  assert.ok(r.cookie.startsWith('bb_session='));
  assert.equal(r.json.business.slug, 'beauty-star-center');
  assert.equal((await call('POST', '/auth/login', { email: 'a@test.it', password: 'nope' })).status, 401);
  assert.equal((await call('GET', '/auth/me')).status, 401);
  const me = await call('GET', '/auth/me', null, r.cookie);
  assert.equal(me.json.business.name, 'Beauty Star Center');
  assert.equal((await call('POST', '/auth/register', { name: 'X', email: 'a@test.it', password: 'password123' })).status, 409);
  close();
});

test('referral: click dedup, lead, convert once, redeem limits', async () => {
  const { call, close } = await boot();
  const { cookie, json } = await signup(call);
  const amb = (await call('POST', '/ambassadors', { name: 'Maria Rossi' }, cookie)).json;
  const path = `/r/${json.business.slug}/${amb.code}`;

  const c1 = await call('GET', path);
  assert.equal(c1.status, 200);
  assert.equal(c1.json.offer.discount_pct, 15);
  assert.equal(c1.json.counted, true);
  assert.equal((await call('GET', path)).json.counted, false, 'refresh entro 30 min non conta');

  assert.equal((await call('POST', `${path}/lead`, { name: 'Giulia' })).status, 400, 'serve email o telefono');
  const lead = await call('POST', `${path}/lead`, { name: 'Giulia Bianchi', phone: '3331112222', service: 'Trattamento viso' });
  assert.equal(lead.status, 201);

  const conv = await call('POST', `/leads/${lead.json.id}/convert`, { amount_cents: 8000 }, cookie);
  assert.equal(conv.status, 200);
  assert.equal(conv.json.credited_cents, 2000);
  assert.equal(conv.json.balance_cents, 2000);
  assert.equal((await call('POST', `/leads/${lead.json.id}/convert`, {}, cookie)).status, 409, 'secondo accredito vietato');

  const s = (await call('GET', '/stats', null, cookie)).json;
  assert.equal(s.clicks, 1);
  assert.equal(s.conversions, 1);
  assert.equal(s.discounts_cents, 1412, '80 € pagati con il 15% → prezzo pieno 94,12 €, sconto 14,12 €');
  assert.equal(s.cac_cents, 3412, 'CAC = premio 20 € + sconto 14,12 €');

  assert.equal((await call('POST', `/ambassadors/${amb.id}/redeem`, { amount_cents: 5000 }, cookie)).status, 400);
  const red = await call('POST', `/ambassadors/${amb.id}/redeem`, { amount_cents: 1500 }, cookie);
  assert.equal(red.json.balance_cents, 500);

  const portal = (await call('GET', `/ambassador/${amb.token}`)).json;
  assert.equal(portal.ambassador.balance_cents, 500);
  assert.equal(portal.level.name, 'Bronzo');
  assert.equal(portal.badges.find((b) => b.id === 'first-conv').earned, true);
  assert.equal(portal.ambassador.token, undefined, 'token non esposto');
  close();
});

test('CAC reale: premio + sconto concesso, fissato alla conferma', async () => {
  const { call, close } = await boot();
  const { cookie, json } = await signup(call);
  const amb = (await call('POST', '/ambassadors', { name: 'Maria Rossi' }, cookie)).json;
  const path = `/r/${json.business.slug}/${amb.code}`;
  const book = async (name) => (await call('POST', `${path}/lead`, { name, phone: '3331112222' })).json.id;

  // Trattamento da 60 € con il 15% di sconto: l'amica paga 51 €, l'impresa rinuncia a 9 €.
  await call('POST', `/leads/${await book('Giulia')}/convert`, { amount_cents: 5100 }, cookie);
  let s = (await call('GET', '/stats', null, cookie)).json;
  assert.equal(s.discounts_cents, 900);
  assert.equal(s.cac_cents, 2900, '20 € di premio + 9 € di sconto');

  // Cambiare lo sconto dopo non riscrive il costo dei clienti già acquisiti.
  assert.equal((await call('PUT', '/campaign', { reward_cents: 2000, discount_pct: 30 }, cookie)).status, 200);
  s = (await call('GET', '/stats', null, cookie)).json;
  assert.equal(s.cac_cents, 2900);

  // Senza importo lo sconto non è noto: conta solo il premio. (2000 + 900 + 2000) / 2
  await call('POST', `/leads/${await book('Anna')}/convert`, {}, cookie);
  s = (await call('GET', '/stats', null, cookie)).json;
  assert.equal(s.conversions, 2);
  assert.equal(s.cac_cents, 2450);
  close();
});

test('CAC reale: le conferme salvate prima della colonna sconto si ricavano dalla campagna', async () => {
  const { db, call, close } = await boot();
  const { cookie, json } = await signup(call);
  const amb = (await call('POST', '/ambassadors', { name: 'Maria Rossi' }, cookie)).json;
  const lead = (await call('POST', `/r/${json.business.slug}/${amb.code}/lead`, { name: 'Giulia', phone: '3331112222' })).json;
  await call('POST', `/leads/${lead.id}/convert`, { amount_cents: 5100 }, cookie);
  await db.prepare('UPDATE leads SET discount_cents = NULL WHERE id = ?').run(lead.id); // come un dato salvato con la versione precedente
  const s = (await call('GET', '/stats', null, cookie)).json;
  assert.equal(s.cac_cents, 2900);
  close();
});

test('isolation and invalid links', async () => {
  const { call, close } = await boot();
  const a = await signup(call, 'Salone A', 'a@a.it');
  const b = await signup(call, 'Salone B', 'b@b.it');
  const amb = (await call('POST', '/ambassadors', { name: 'Luca' }, a.cookie)).json;
  const lead = (await call('POST', `/r/salone-a/${amb.code}/lead`, { name: 'X', email: 'x@x.it' })).json;
  assert.equal((await call('POST', `/leads/${lead.id}/convert`, {}, b.cookie)).status, 404);
  assert.equal((await call('GET', '/leads', null, b.cookie)).json.length, 0);
  assert.equal((await call('POST', `/ambassadors/${amb.id}/redeem`, { amount_cents: 1 }, b.cookie)).status, 404);
  assert.equal((await call('GET', '/r/nessuno/xyz')).status, 404);
  assert.equal((await call('GET', `/r/salone-a/nonesiste`)).status, 404);
  assert.equal((await call('GET', '/stats')).status, 401);
  close();
});

test('levels and dedup window expire', async () => {
  const db = await openDb(':memory:');
  const biz = await E.registerBusiness(db, { name: 'T', email: 't@t.it', password: 'password123' });
  const amb = await E.createAmbassador(db, biz.id, { name: 'Anna' });
  const link = await E.resolveLink(db, biz.slug, amb.code);
  const t0 = new Date('2026-01-01T10:00:00Z');
  assert.equal(await E.recordClick(db, link, { ipHash: 'h', now: t0 }), true);
  assert.equal(await E.recordClick(db, link, { ipHash: 'h', now: new Date(t0.getTime() + 29 * 60e3) }), false);
  assert.equal(await E.recordClick(db, link, { ipHash: 'h', now: new Date(t0.getTime() + 31 * 60e3) }), true);
});
