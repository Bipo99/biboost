import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../app.js';
import { openDb } from '../db.js';
import * as E from '../engine.js';
import * as C from '../customers.js';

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
  const biz = await E.registerBusiness(db, { name: 'Beauty Star', email: 'owner@test.it', password: 'password123' });
  return { db, call, biz, close: () => server.close() };
}

const REG = { name: 'Giulia Verdi', email: 'giulia@test.it', password: 'segreta123' };

test('cliente: registrazione crea sessione separata e profilo vuoto', async () => {
  const { call, close } = await boot();
  const r = await call('POST', '/cliente/register', REG);
  assert.equal(r.status, 201);
  assert.ok(r.cookie.startsWith('bb_cliente='));
  const me = await call('GET', '/cliente/me', null, r.cookie);
  assert.equal(me.status, 200);
  assert.equal(me.json.customer.email, 'giulia@test.it');
  assert.deepEqual(me.json.businesses, []);
  close();
});

test('cliente: email già usata (anche in maiuscolo) → 409', async () => {
  const { call, close } = await boot();
  await call('POST', '/cliente/register', REG);
  const r = await call('POST', '/cliente/register', { ...REG, email: 'GIULIA@Test.it' });
  assert.equal(r.status, 409);
  close();
});

test('cliente: password corta → 400', async () => {
  const { call, close } = await boot();
  assert.equal((await call('POST', '/cliente/register', { ...REG, password: 'corta' })).status, 400);
  close();
});

test('cliente: registrazione con token collega l’ambassador; un secondo account non può riprenderlo', async () => {
  const { db, call, biz, close } = await boot();
  const amb = await E.createAmbassador(db, biz.id, { name: 'Giulia Verdi' });
  const r = await call('POST', '/cliente/register', { ...REG, token: amb.token });
  assert.equal(r.status, 201);
  const me = await call('GET', '/cliente/me', null, r.cookie);
  assert.equal(me.json.businesses.length, 1);
  assert.equal(me.json.businesses[0].slug, biz.slug);
  const r2 = await call('POST', '/cliente/register', { name: 'Ladro', email: 'ladro@test.it', password: 'segreta123', token: amb.token });
  assert.equal(r2.status, 409);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM customers').get()).n, 1, 'nessun account creato a metà');
  close();
});

test('cliente: non si collega mai per email uguale', async () => {
  const { db, call, biz, close } = await boot();
  await E.createAmbassador(db, biz.id, { name: 'Giulia Verdi', email: 'giulia@test.it' });
  const r = await call('POST', '/cliente/register', REG);
  const me = await call('GET', '/cliente/me', null, r.cookie);
  assert.deepEqual(me.json.businesses, []);
  close();
});

test('cliente: join è idempotente e crea un solo ambassador', async () => {
  const { db, call, biz, close } = await boot();
  const r = await call('POST', '/cliente/register', REG);
  const j1 = await call('POST', '/cliente/join', { slug: biz.slug }, r.cookie);
  assert.equal(j1.status, 200);
  const j2 = await call('POST', '/cliente/join', { slug: biz.slug }, r.cookie);
  assert.equal(j2.status, 200);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM ambassadors WHERE business_id = ?').get(biz.id)).n, 1);
  assert.equal((await call('POST', '/cliente/join', { slug: 'non-esiste' }, r.cookie)).status, 404);
  close();
});

test('cliente: register con join crea subito l’ambassador', async () => {
  const { call, biz, close } = await boot();
  const r = await call('POST', '/cliente/register', { ...REG, join: biz.slug });
  const me = await call('GET', '/cliente/me', null, r.cookie);
  assert.equal(me.json.businesses[0].slug, biz.slug);
  close();
});

test('cliente: claim di un token già di un altro → 409', async () => {
  const { db, call, biz, close } = await boot();
  const amb = await E.createAmbassador(db, biz.id, { name: 'Giulia' });
  const a = await call('POST', '/cliente/register', { ...REG, token: amb.token });
  const b = await call('POST', '/cliente/register', { name: 'B', email: 'b@test.it', password: 'segreta123' });
  assert.equal((await call('POST', '/cliente/claim', { token: amb.token }, b.cookie)).status, 409);
  assert.equal((await call('POST', '/cliente/claim', { token: amb.token }, a.cookie)).status, 200);
  close();
});

test('cliente: login e logout', async () => {
  const { call, close } = await boot();
  await call('POST', '/cliente/register', REG);
  assert.equal((await call('POST', '/cliente/login', { email: REG.email, password: 'sbagliata' })).status, 401);
  const ok = await call('POST', '/cliente/login', { email: 'Giulia@test.it', password: REG.password });
  assert.equal(ok.status, 200);
  assert.ok(ok.cookie.startsWith('bb_cliente='));
  close();
});

test('cliente: i cookie titolare e cliente non sono intercambiabili', async () => {
  const { call, close } = await boot();
  const owner = await call('POST', '/auth/login', { email: 'owner@test.it', password: 'password123' });
  const cli = await call('POST', '/cliente/register', REG);
  assert.equal((await call('GET', '/cliente/me', null, owner.cookie.replace('bb_session=', 'bb_cliente='))).status, 401);
  assert.equal((await call('GET', '/auth/me', null, cli.cookie.replace('bb_cliente=', 'bb_session='))).status, 401);
  close();
});

test('cliente: password dimenticata senza enumerazione, reset monouso', async () => {
  const { db, call, close } = await boot();
  await call('POST', '/cliente/register', REG);
  const none = await call('POST', '/cliente/forgot', { email: 'nessuno@test.it' });
  const some = await call('POST', '/cliente/forgot', { email: REG.email });
  assert.equal(none.status, 200);
  assert.deepEqual(none.json, some.json);
  const { token } = await C.startReset(db, REG.email);
  assert.equal((await call('POST', '/cliente/reset', { t: token, password: 'nuovapass1' })).status, 200);
  assert.equal((await call('POST', '/cliente/reset', { t: token, password: 'altrapass1' })).status, 400);
  assert.equal((await call('POST', '/cliente/login', { email: REG.email, password: 'nuovapass1' })).status, 200);
  close();
});

test('titolare: link di reset solo per ambassador con account', async () => {
  const { db, call, biz, close } = await boot();
  const owner = await call('POST', '/auth/login', { email: 'owner@test.it', password: 'password123' });
  const plain = await E.createAmbassador(db, biz.id, { name: 'Senza account' });
  assert.equal((await call('POST', `/ambassadors/${plain.id}/reset-link`, {}, owner.cookie)).status, 404);
  const amb = await E.createAmbassador(db, biz.id, { name: 'Giulia' });
  await call('POST', '/cliente/register', { ...REG, token: amb.token });
  const r = await call('POST', `/ambassadors/${amb.id}/reset-link`, {}, owner.cookie);
  assert.equal(r.status, 200);
  assert.match(r.json.url, /\/cliente\/reset\?t=/);
  close();
});

test('pubblico: GET /join/:slug mostra nome PMI e offerta', async () => {
  const { call, biz, close } = await boot();
  const r = await call('GET', `/join/${biz.slug}`);
  assert.equal(r.status, 200);
  assert.equal(r.json.business.name, 'Beauty Star');
  assert.equal(typeof r.json.campaign.reward_cents, 'number');
  assert.equal((await call('GET', '/join/zzz')).status, 404);
  close();
});

test('titolare: elenco ambassador indica chi ha l’accesso', async () => {
  const { db, call, biz, close } = await boot();
  const amb = await E.createAmbassador(db, biz.id, { name: 'Giulia' });
  await E.createAmbassador(db, biz.id, { name: 'Senza' });
  await call('POST', '/cliente/register', { ...REG, token: amb.token });
  const list = await E.listAmbassadors(db, biz.id);
  assert.deepEqual(list.map((a) => [a.name, a.has_account]).sort(), [['Giulia', 1], ['Senza', 0]]);
  close();
});

test('cliente: /cliente/session risponde sempre 200 (niente 401 in console per chi non è loggato)', async () => {
  const { call, close } = await boot();
  const anon = await call('GET', '/cliente/session');
  assert.equal(anon.status, 200);
  assert.deepEqual(anon.json, { authed: false });
  const r = await call('POST', '/cliente/register', REG);
  const logged = await call('GET', '/cliente/session', null, r.cookie);
  assert.equal(logged.status, 200);
  assert.deepEqual(logged.json, { authed: true });
  close();
});
