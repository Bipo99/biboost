// Demo per i compratori.
// · Demo pubblica (demo_kind 1): Beauty Star Center, slug "bsc", login demo@beautystar.it / demo1234.
//   È quella dei link mostrati sul sito (/r/bsc/mariarossi78, /a/demo-maria). Si rigenera ogni notte.
// · Sandbox personale (demo_kind 2): ogni visitatore che preme "Prova la demo" riceve una copia privata
//   con gli stessi dati, così nessuno vede le modifiche degli altri. Si cancella dopo SANDBOX_TTL_H ore.
import crypto from 'node:crypto';
import * as E from './engine.js';
import { hashPassword } from './auth.js';
import { DEMO_CUSTOMER_EMAIL } from './customers.js';

export const DEMO_LOGIN = { email: 'demo@beautystar.it', password: 'demo1234' };
export const DEMO_CUSTOMER = { name: 'Maria Rossi', email: DEMO_CUSTOMER_EMAIL, password: 'demo1234' };
export const SANDBOX_DOMAIN = 'sandbox.biboost.it';
const TTL_H = Number(process.env.SANDBOX_TTL_H || 48);

const FIRST = ['Maria', 'Giulia', 'Francesca', 'Sara', 'Chiara', 'Martina', 'Elena', 'Valentina', 'Alessia', 'Federica', 'Laura', 'Silvia', 'Paola', 'Roberta', 'Anna', 'Sofia', 'Aurora', 'Beatrice', 'Camilla', 'Noemi', 'Luca', 'Marco', 'Andrea', 'Davide', 'Matteo'];
const LAST = ['Rossi', 'Russo', 'Ferrari', 'Esposito', 'Bianchi', 'Romano', 'Colombo', 'Ricci', 'Marino', 'Greco', 'Bruno', 'Gallo', 'Conti', 'De Luca', 'Mancini', 'Costa', 'Giordano', 'Rizzo', 'Lombardi', 'Moretti'];
const SERVICES = ['Trattamento viso illuminante', 'Laminazione ciglia', 'Pulizia viso profonda', 'Manicure semipermanente', 'Massaggio decontratturante', 'Trattamento corpo rimodellante', 'Epilazione laser', 'Piega e colore'];

/**
 * Crea un Beauty Star Center completo: il caso studio dei PDF
 * (100 ambassador, 40 attivi, 300 click, 25 conversioni, 7 in attesa, 3 rifiutate).
 */
export function seedBeautyStar(db, { kind, slug, email, password, mariaToken = null }) {
  // PRNG deterministico: ogni copia ha gli stessi numeri del caso studio
  let s = 20261118;
  const rnd = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const pick = (a) => a[Math.floor(rnd() * a.length)];

  const biz = E.registerBusiness(db, { name: 'Beauty Star Center', email, password, sector: 'Centro estetico', plan: 'allinone' });
  db.prepare('UPDATE businesses SET slug = ?, demo_kind = ? WHERE id = ?').run(slug, kind, biz.id);
  E.updateCampaign(db, biz.id, { reward_cents: 2000, discount_pct: 15, headline: 'Un’amica ti ha regalato il 15% sul primo trattamento', monthly_prize: 'Trattamento viso illuminante in omaggio' });

  const now = Date.now();
  const daysAgo = (d) => new Date(now - d * 86400e3 - rnd() * 86400e3 * 0.9);

  db.exec('BEGIN');
  const ambassadors = [E.createAmbassador(db, biz.id, { name: 'Maria Rossi', email: 'maria.rossi@example.com', code: 'mariarossi78' })];
  if (mariaToken) db.prepare('UPDATE ambassadors SET token = ? WHERE id = ?').run(mariaToken, ambassadors[0].id);
  while (ambassadors.length < 100) {
    const name = `${pick(FIRST)} ${pick(LAST)}`;
    ambassadors.push(E.createAmbassador(db, biz.id, { name, email: `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com` }));
  }
  const active = ambassadors.slice(0, 40);
  const link = (a) => E.resolveLink(db, slug, a.code);
  let clicks = 0;
  active.forEach((a, i) => {
    const n = i === 0 ? 34 : Math.max(2, Math.round(3 + rnd() * 9 - i * 0.05));
    for (let k = 0; k < n && clicks < 300; k++) {
      E.recordClick(db, link(a), { ipHash: `seed-${i}-${k}`, ua: 'seed', now: daysAgo(Math.floor(rnd() * 30)) });
      clicks++;
    }
  });
  while (clicks < 300) {
    E.recordClick(db, link(pick(active)), { ipHash: `seed-x-${clicks}`, ua: 'seed', now: daysAgo(Math.floor(rnd() * 30)) });
    clicks++;
  }
  db.exec('COMMIT');

  const mkLead = (a, d) => E.createLead(db, link(a), {
    name: `${pick(FIRST)} ${pick(LAST)}`, email: null, phone: `3${Math.floor(rnd() * 1e9).toString().padStart(9, '0')}`,
    service: pick(SERVICES), now: daysAgo(d),
  });
  const convertTo = [0, 0, 0, 0, ...Array.from({ length: 21 }, (_, i) => 1 + (i % 18))];
  for (const idx of convertTo) {
    const d = Math.floor(rnd() * 28) + 1;
    const l = mkLead(active[idx], d);
    E.convertLead(db, biz.id, l.id, { amount_cents: 4500 + Math.floor(rnd() * 12) * 500, now: daysAgo(Math.max(0, d - 1)) });
  }
  for (let i = 0; i < 7; i++) mkLead(active[Math.floor(rnd() * 40)], Math.floor(rnd() * 3));
  for (let i = 0; i < 3; i++) E.rejectLead(db, biz.id, mkLead(active[Math.floor(rnd() * 40)], 5 + Math.floor(rnd() * 20)).id);
  E.redeem(db, biz.id, active[1].id, 2000, 'Credito usato: manicure');
  E.redeem(db, biz.id, active[2].id, 2000, 'Credito usato: pulizia viso');
  return db.prepare('SELECT id, name, slug, email, plan, sector, created_at, demo_kind, subscription_status FROM businesses WHERE id = ?').get(biz.id);
}

/** Demo pubblica: la cancella (a cascata) e la ricrea da zero */
export function resetPublicDemo(db) {
  db.prepare('DELETE FROM businesses WHERE demo_kind = 1 OR email = ?').run(DEMO_LOGIN.email);
  const biz = seedBeautyStar(db, { kind: 1, slug: 'bsc', ...DEMO_LOGIN, mariaToken: 'demo-maria' });
  ensureDemoCustomer(db);
  return biz;
}

/** Account cliente demo collegato a Maria Rossi della demo pubblica (idempotente). */
export function ensureDemoCustomer(db) {
  // Account cliente demo (area /cliente): sopravvive ai reset, viene ricollegato a Maria e la password ripristinata
  db.prepare(`INSERT INTO customers (name, email, password_hash) VALUES (?,?,?)
    ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash, reset_hash = NULL, reset_exp = NULL`)
    .run(DEMO_CUSTOMER.name, DEMO_CUSTOMER.email, hashPassword(DEMO_CUSTOMER.password));
  const cid = db.prepare('SELECT id FROM customers WHERE email = ?').get(DEMO_CUSTOMER.email).id;
  db.prepare("UPDATE ambassadors SET customer_id = ? WHERE token = 'demo-maria'").run(cid);
  db.prepare("UPDATE campaigns SET monthly_prize = COALESCE(monthly_prize, ?) WHERE business_id = (SELECT id FROM businesses WHERE slug = 'bsc' AND demo_kind = 1)")
    .run('Trattamento viso illuminante in omaggio');
}

export function ensurePublicDemo(db) {
  const row = db.prepare("SELECT id FROM businesses WHERE demo_kind = 1 AND slug = 'bsc'").get();
  if (!row) return resetPublicDemo(db);
  ensureDemoCustomer(db); // DB creati prima dell'area clienti
  return null;
}

/** Sandbox personale per un visitatore */
export function createSandbox(db) {
  const id = crypto.randomBytes(5).toString('hex');
  return seedBeautyStar(db, {
    kind: 2,
    slug: `demo-${id}`,
    email: `demo-${id}@${SANDBOX_DOMAIN}`,
    password: crypto.randomBytes(24).toString('base64url'), // nessuno la conosce: si entra solo dal pulsante
  });
}

export function purgeSandboxes(db, hours = TTL_H) {
  const cutoff = new Date(Date.now() - hours * 3600e3).toISOString();
  return Number(db.prepare('DELETE FROM businesses WHERE demo_kind = 2 AND created_at < ?').run(cutoff).changes);
}

export function sandboxExpiry(createdAt) {
  return new Date(new Date(createdAt).getTime() + TTL_H * 3600e3).toISOString();
}

/** Ogni 10 minuti: pulisce le sandbox scadute; alle 3 di notte (ora italiana) rigenera la demo pubblica */
export function startDemoScheduler(db, { log = console.log } = {}) {
  const romeDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(new Date());
  const romeHour = () => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
  let lastReset = romeDay();
  const tick = () => {
    try {
      const n = purgeSandboxes(db);
      if (n) log(`[demo] cancellate ${n} sandbox scadute`);
      if (romeDay() !== lastReset && romeHour() >= 3) {
        resetPublicDemo(db);
        lastReset = romeDay();
        log('[demo] demo pubblica rigenerata');
      }
    } catch (e) { console.error('[demo] errore scheduler', e); }
  };
  const t = setInterval(tick, 10 * 60_000);
  t.unref?.();
  return () => clearInterval(t);
}
