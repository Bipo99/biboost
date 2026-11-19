import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../app.js';
import { openDb } from '../db.js';
import * as E from '../engine.js';
import { gameFor, POINTS, monthStart } from '../game.js';
import { badgesFor } from '../levels.js';

const NOW = new Date('2026-11-19T12:00:00Z');
const LAST_MONTH = new Date('2026-10-20T12:00:00Z');

function setup() {
  const db = openDb(':memory:');
  const biz = E.registerBusiness(db, { name: 'Beauty Star', email: 'o@test.it', password: 'password123' });
  const maria = E.createAmbassador(db, biz.id, { name: 'Maria Rossi' });
  const luca = E.createAmbassador(db, biz.id, { name: 'Luca Bianchi' });
  const anna = E.createAmbassador(db, biz.id, { name: 'Anna' });
  const link = (a) => E.resolveLink(db, biz.slug, a.code);
  const click = (a, n, now = NOW) => { for (let i = 0; i < n; i++) E.recordClick(db, link(a), { ipHash: `${a.id}-${i}-${now.getTime()}`, now }); };
  const lead = (a, now = NOW) => E.createLead(db, link(a), { name: 'Amico', email: 'x@x.it', phone: null, service: null, now });
  const convert = (a, now = NOW) => E.convertLead(db, biz.id, lead(a, now).id, { now });
  return { db, biz, maria, luca, anna, click, lead, convert };
}

test('punti: click 1, prenotazione 10, conversione 50', () => {
  assert.deepEqual(POINTS, { click: 1, lead: 10, conversion: 50 });
  const { db, maria, click, lead, convert } = setup();
  click(maria, 2);
  lead(maria);
  convert(maria); // una prenotazione convertita conta come lead + conversione
  const g = gameFor(db, maria.id, NOW);
  assert.equal(g.points_total, 2 + 10 + 10 + 50);
  assert.equal(g.points_month, 72);
});

test('mese: eventi del mese scorso contano nel totale ma non nel mese', () => {
  const { db, maria, click } = setup();
  click(maria, 3, LAST_MONTH);
  click(maria, 1);
  const g = gameFor(db, maria.id, NOW);
  assert.equal(g.points_total, 4);
  assert.equal(g.points_month, 1);
  assert.equal(monthStart(NOW), '2026-11-01T00:00:00.000Z');
});

test('classifica: ordinata per punti del mese, nomi abbreviati, me evidenziato, niente contatti', () => {
  const { db, maria, luca, anna, click, lead } = setup();
  click(maria, 3);
  lead(luca);
  click(anna, 1);
  const g = gameFor(db, maria.id, NOW);
  assert.deepEqual(g.leaderboard.map((r) => [r.rank, r.name, r.points, r.me]), [
    [1, 'Luca B.', 10, false],
    [2, 'Maria R.', 3, true],
    [3, 'Anna', 1, false],
  ]);
  assert.equal(g.rank, 2);
  assert.ok(!('email' in g.leaderboard[0]));
});

test('classifica: top 10 più la propria riga se fuori', () => {
  const { db, biz, maria, click } = setup();
  for (let i = 0; i < 12; i++) click(E.createAmbassador(db, biz.id, { name: `Persona ${i}` }), 5 + i);
  click(maria, 1);
  const g = gameFor(db, maria.id, NOW);
  assert.equal(g.leaderboard.length, 11);
  assert.deepEqual(g.leaderboard.at(-1), { rank: 13, name: 'Maria R.', points: 1, me: true });
});

test('classifica spenta dal titolare → null; premio del mese passato', () => {
  const { db, biz, maria } = setup();
  db.prepare('UPDATE campaigns SET leaderboard_on = 0, monthly_prize = ? WHERE business_id = ?').run('Piega in omaggio', biz.id);
  const g = gameFor(db, maria.id, NOW);
  assert.equal(g.leaderboard, null);
  assert.equal(g.rank, null);
  assert.equal(g.prize, 'Piega in omaggio');
});

test('sfide del mese: 5 click, 2 prenotazioni, 1 amico convertito', () => {
  const { db, maria, click, convert } = setup();
  click(maria, 2);
  convert(maria);
  const g = gameFor(db, maria.id, NOW);
  assert.deepEqual(g.challenges.map((c) => [c.id, c.value, c.goal, c.done]), [
    ['clicks', 2, 5, false],
    ['leads', 1, 2, false],
    ['conversions', 1, 1, true],
  ]);
});

test('badge nuovi: Calamita, livelli, Sul podio', () => {
  const ids = (o) => badgesFor(o).filter((b) => b.earned).map((b) => b.id);
  assert.ok(ids({ clicks: 0, leads: 10, conversions: 0 }).includes('ten-leads'));
  assert.ok(ids({ clicks: 0, leads: 0, conversions: 3 }).includes('lvl-argento'));
  assert.ok(!ids({ clicks: 0, leads: 0, conversions: 3 }).includes('lvl-oro'));
  assert.ok(ids({ clicks: 0, leads: 0, conversions: 10 }).includes('lvl-oro'));
  assert.ok(ids({ clicks: 0, leads: 0, conversions: 0, podium: true }).includes('podium'));
});

test('board: il portale con token include game; board cliente di PMI non sua → 404', async () => {
  const { db, biz, maria } = setup();
  const portal = E.ambassadorPortal(db, maria.token);
  assert.equal(typeof portal.game.points_total, 'number');
  assert.equal(portal.ambassador.id, maria.id);

  const app = createApp({ db, limits: false });
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const post = (p, b, cookie) => fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: JSON.stringify(b) });
  const r = await post('/cliente/register', { name: 'Maria Rossi', email: 'm@test.it', password: 'segreta123', token: maria.token });
  const cookie = r.headers.get('set-cookie').split(';')[0];
  const other = E.registerBusiness(db, { name: 'Altro Salone', email: 'x@test.it', password: 'password123' });
  const ok = await fetch(`${base}/cliente/board/${biz.slug}`, { headers: { cookie } });
  assert.equal(ok.status, 200);
  const body = await ok.json();
  assert.equal(body.business.slug, biz.slug);
  assert.ok(Array.isArray(body.game.challenges));
  assert.equal((await fetch(`${base}/cliente/board/${other.slug}`, { headers: { cookie } })).status, 404);

  // il titolare può spegnere la classifica e impostare il premio
  const lr = await post('/auth/login', { email: 'o@test.it', password: 'password123' });
  const oc = lr.headers.get('set-cookie').split(';')[0];
  const put = await fetch(`${base}/campaign`, { method: 'PUT', headers: { 'content-type': 'application/json', cookie: oc }, body: JSON.stringify({ reward_cents: 2000, discount_pct: 15, headline: 'x', leaderboard_on: false, monthly_prize: 'Manicure' }) });
  assert.equal(put.status, 200);
  const c = await put.json();
  assert.equal(c.leaderboard_on, 0);
  assert.equal(c.monthly_prize, 'Manicure');
  server.close();
});
