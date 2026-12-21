// Correzioni dalla revisione finale dell'area clienti
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../app.js';
import { openDb } from '../db.js';
import * as E from '../engine.js';
import * as C from '../customers.js';
import { gameFor } from '../game.js';
import { resetPublicDemo, ensurePublicDemo, seedBeautyStar, DEMO_CUSTOMER } from '../demo.js';
import { trustedBaseUrl } from '../util.js';

const REG = { name: 'Giulia Verdi', email: 'giulia@test.it', password: 'segreta123' };

async function boot(db) {
  db ||= await openDb(':memory:');
  const app = createApp({ db, limits: false });
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const call = async (method, path, body, cookie) => {
    const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, json: await res.json().catch(() => null), cookie: res.headers.get('set-cookie')?.split(';')[0] };
  };
  return { db, call, close: () => server.close() };
}

test('fix 1: il titolare non ottiene il link di reset se il cliente usa l’accesso anche con altre attività', async () => {
  const db = await openDb(':memory:');
  const a = await E.registerBusiness(db, { name: 'Salone A', email: 'a@t.it', password: 'password123' });
  const b = await E.registerBusiness(db, { name: 'Salone B', email: 'b@t.it', password: 'password123' });
  const amb = await E.createAmbassador(db, a.id, { name: 'Giulia' });
  const c = await C.registerCustomer(db, { ...REG, token: amb.token });
  await C.joinBusiness(db, c.id, b.slug);
  await assert.rejects(async () => await C.resetLinkFor(db, a.id, amb.id), (e) => e.status === 409);
});

test('fix 1: nessun link di reset dalle attività demo', async () => {
  const db = await openDb(':memory:');
  const biz = await seedBeautyStar(db, { kind: 1, slug: 'bsc', email: 'demo@x.it', password: 'demo1234' });
  const amb = await E.createAmbassador(db, biz.id, { name: 'Vero Cliente' });
  await C.registerCustomer(db, { ...REG, token: amb.token });
  await assert.rejects(async () => await C.resetLinkFor(db, biz.id, amb.id), (e) => e.status === 403);
});

test('fix 2: il cliente demo non può unirsi o rivendicare profili di attività reali', async () => {
  const db = await openDb(':memory:');
  await resetPublicDemo(db);
  const real = await E.registerBusiness(db, { name: 'Salone Vero', email: 'v@t.it', password: 'password123' });
  const maria = await db.prepare('SELECT id FROM customers WHERE email = ?').get(DEMO_CUSTOMER.email);
  await assert.rejects(async () => await C.joinBusiness(db, maria.id, real.slug), (e) => e.status === 403);
  const amb = await E.createAmbassador(db, real.id, { name: 'Qualcuno' });
  await assert.rejects(async () => await C.claimToken(db, maria.id, amb.token), (e) => e.status === 403);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM ambassadors WHERE business_id = ?').get(real.id)).n, 1);
});

test('fix 3: il token riporta il profilo con credito al posto di quello vuoto creato con l’iscrizione', async () => {
  const db = await openDb(':memory:');
  const biz = await E.registerBusiness(db, { name: 'Salone', email: 'o@t.it', password: 'password123' });
  const old = await E.createAmbassador(db, biz.id, { name: 'Anna' });
  await db.prepare('INSERT INTO wallet_tx (ambassador_id, business_id, amount_cents, note) VALUES (?,?,?,?)').run(old.id, biz.id, 4000, 'credito');
  const c = await C.registerCustomer(db, { ...REG, join: biz.slug });
  await C.claimToken(db, c.id, old.token);
  const mine = await db.prepare('SELECT id FROM ambassadors WHERE business_id = ? AND customer_id = ?').all(biz.id, c.id);
  assert.deepEqual(mine.map((r) => r.id), [old.id]);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM ambassadors WHERE business_id = ?').get(biz.id)).n, 1, 'il profilo vuoto è stato rimosso');
});

test('fix 3: se anche il profilo dell’iscrizione ha attività, il claim resta 409', async () => {
  const db = await openDb(':memory:');
  const biz = await E.registerBusiness(db, { name: 'Salone', email: 'o@t.it', password: 'password123' });
  const old = await E.createAmbassador(db, biz.id, { name: 'Anna' });
  const c = await C.registerCustomer(db, { ...REG, join: biz.slug });
  const joined = await C.ambassadorFor(db, c.id, biz.slug);
  await E.recordClick(db, await E.resolveLink(db, biz.slug, joined.code), { ipHash: 'x' });
  await assert.rejects(async () => await C.claimToken(db, c.id, old.token), (e) => e.status === 409);
});

test('fix 4: le prenotazioni rifiutate non danno punti né avanzano le sfide', async () => {
  const db = await openDb(':memory:');
  const biz = await E.registerBusiness(db, { name: 'Salone', email: 'o@t.it', password: 'password123' });
  const a = await E.createAmbassador(db, biz.id, { name: 'Furbo' });
  const link = await E.resolveLink(db, biz.slug, a.code);
  for (let i = 0; i < 3; i++) {
    const l = await E.createLead(db, link, { name: 'Finto', email: 'f@f.it', phone: null, service: null });
    await E.rejectLead(db, biz.id, l.id);
  }
  const g = await gameFor(db, a.id);
  assert.equal(g.points_month, 0);
  assert.equal(g.challenges.find((x) => x.id === 'leads').value, 0);
});

test('fix 4: i click valgono al massimo 50 punti al mese', async () => {
  const db = await openDb(':memory:');
  const biz = await E.registerBusiness(db, { name: 'Salone', email: 'o@t.it', password: 'password123' });
  const a = await E.createAmbassador(db, biz.id, { name: 'Spammer' });
  const link = await E.resolveLink(db, biz.slug, a.code);
  for (let i = 0; i < 80; i++) await E.recordClick(db, link, { ipHash: `ip${i}` });
  assert.equal((await gameFor(db, a.id)).points_month, 50);
});

test('fix 5: in produzione il link email usa solo PUBLIC_URL, mai l’host della richiesta', async () => {
  const req = { protocol: 'https', get: () => 'attacker.example' };
  const env = { ...process.env };
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.PUBLIC_URL;
    assert.equal(trustedBaseUrl(req), null);
    process.env.PUBLIC_URL = 'https://biboost.it/';
    assert.equal(trustedBaseUrl(req), 'https://biboost.it');
    process.env.NODE_ENV = 'development';
    delete process.env.PUBLIC_URL;
    assert.equal(trustedBaseUrl(req), 'https://attacker.example');
  } finally {
    process.env.NODE_ENV = env.NODE_ENV;
    if (env.PUBLIC_URL === undefined) delete process.env.PUBLIC_URL; else process.env.PUBLIC_URL = env.PUBLIC_URL;
  }
});

test('fix 8: su un DB con la demo già presente, ensurePublicDemo crea comunque Maria', async () => {
  const db = await openDb(':memory:');
  await seedBeautyStar(db, { kind: 1, slug: 'bsc', email: 'demo@beautystar.it', password: 'demo1234', mariaToken: 'demo-maria' });
  await ensurePublicDemo(db);
  const { call, close } = await boot(db);
  const r = await call('POST', '/cliente/login', { email: DEMO_CUSTOMER.email, password: DEMO_CUSTOMER.password });
  assert.equal(r.status, 200);
  const me = await call('GET', '/cliente/me', null, r.cookie);
  assert.deepEqual(me.json.businesses.map((b) => b.slug), ['bsc']);
  close();
});
