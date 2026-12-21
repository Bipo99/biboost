// Demo per i compratori.
// · Demo pubblica (demo_kind 1): Beauty Star Center, slug "bsc", login demo@beautystar.it / demo1234.
//   È quella dei link mostrati sul sito (/r/bsc/mariarossi78, /a/demo-maria). Si rigenera ogni notte.
// · Sandbox personale (demo_kind 2): ogni visitatore che preme "Prova la demo" riceve una copia privata
//   con gli stessi dati, così nessuno vede le modifiche degli altri. Si cancella dopo SANDBOX_TTL_H ore.
import crypto from 'node:crypto';
import { hashPassword, randomToken } from './auth.js';
import { slugify } from './util.js';
import { deleteBusinessesStmts } from './db.js';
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
 * Tutti i dati sono calcolati in memoria e scritti con UN solo batch: con il DB online (Turso)
 * ~450 INSERT uno alla volta richiederebbero decine di secondi, in batch è una sola richiesta.
 * `pre` = istruzioni da eseguire prima nello stesso batch (es. cancellare la demo vecchia).
 */
export async function seedBeautyStar(db, { kind, slug, email, password, mariaToken = null, pre = [] }) {
  // PRNG deterministico: ogni copia ha gli stessi numeri del caso studio
  let s = 20261118;
  const rnd = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const iso = (d) => new Date(d).toISOString();

  const name = 'Beauty Star Center';
  const REWARD = 2000;
  const DISCOUNT = 15;
  const BIZ = '(SELECT id FROM businesses WHERE slug = ?)';
  const AMB = 'SELECT a.id, c.id FROM ambassadors a JOIN campaigns c ON c.business_id = a.business_id AND c.active = 1 WHERE a.token = ?';
  const st = [...pre];
  st.push(['INSERT INTO businesses (name, slug, email, password_hash, sector, plan, demo_kind) VALUES (?,?,?,?,?,?,?)',
    name, slug, email, hashPassword(password), 'Centro estetico', 'allinone', kind]);
  st.push([`INSERT INTO campaigns (business_id, name, reward_cents, discount_pct, headline, monthly_prize) VALUES (${BIZ},?,?,?,?,?)`,
    slug, 'Passaparola', REWARD, DISCOUNT, 'Un’amica ti ha regalato il 15% sul primo trattamento', 'Trattamento viso illuminante in omaggio']);

  const now = Date.now();
  const daysAgo = (d) => new Date(now - d * 86400e3 - rnd() * 86400e3 * 0.9);

  const codes = new Set();
  const addAmbassador = (n, mail, code = null) => {
    const base = (code || slugify(n).replace(/-/g, '')).slice(0, 20) || 'amico';
    let c = code || `${base}${Math.floor(10 + Math.random() * 90)}`;
    while (codes.has(c)) c = `${base}${Math.floor(100 + Math.random() * 900)}`;
    codes.add(c);
    const a = { name: n, code: c, token: code === 'mariarossi78' && mariaToken ? mariaToken : randomToken() };
    st.push([`INSERT INTO ambassadors (business_id, name, email, code, token) VALUES (${BIZ},?,?,?,?)`, slug, n, mail, c, a.token]);
    return a;
  };
  const ambassadors = [addAmbassador('Maria Rossi', 'maria.rossi@example.com', 'mariarossi78')];
  while (ambassadors.length < 100) {
    const n = `${pick(FIRST)} ${pick(LAST)}`;
    ambassadors.push(addAmbassador(n, `${n.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com`));
  }
  const active = ambassadors.slice(0, 40);
  const click = (a, ipHash, when) => st.push([`INSERT INTO clicks (ambassador_id, campaign_id, ip_hash, ua, created_at) SELECT a.id, c.id, ?, 'seed', ? FROM ambassadors a JOIN campaigns c ON c.business_id = a.business_id AND c.active = 1 WHERE a.token = ?`, ipHash, iso(when), a.token]);
  let clicks = 0;
  active.forEach((a, i) => {
    const n = i === 0 ? 34 : Math.max(2, Math.round(3 + rnd() * 9 - i * 0.05));
    for (let k = 0; k < n && clicks < 300; k++) {
      click(a, `seed-${i}-${k}`, daysAgo(Math.floor(rnd() * 30)));
      clicks++;
    }
  });
  while (clicks < 300) {
    click(pick(active), `seed-x-${clicks}`, daysAgo(Math.floor(rnd() * 30)));
    clicks++;
  }

  // Lead: stato finale scritto subito; per i convertiti il credito segue nella stessa sequenza (last_insert_rowid)
  const mkLead = (a, d) => ({
    a, name: `${pick(FIRST)} ${pick(LAST)}`, phone: `3${Math.floor(rnd() * 1e9).toString().padStart(9, '0')}`,
    service: pick(SERVICES), created: daysAgo(d),
  });
  const pushLead = (l, status, amount = null, convertedAt = null) => {
    // sconto come in convertLead: dal prezzo pagato (già scontato del 15%) al prezzo pieno
    const discount = amount ? Math.round((amount * DISCOUNT) / (100 - DISCOUNT)) : null;
    st.push([`INSERT INTO leads (ambassador_id, campaign_id, name, email, phone, service, status, amount_cents, discount_cents, created_at, converted_at) SELECT a.id, c.id, ?, NULL, ?, ?, ?, ?, ?, ?, ? FROM ambassadors a JOIN campaigns c ON c.business_id = a.business_id AND c.active = 1 WHERE a.token = ?`,
      l.name, l.phone, l.service, status, amount, discount, iso(l.created), convertedAt && iso(convertedAt), l.a.token]);
    if (status === 'converted') {
      st.push([`INSERT INTO wallet_tx (ambassador_id, business_id, lead_id, amount_cents, note, created_at) SELECT l.ambassador_id, a.business_id, l.id, ?, ?, ? FROM leads l JOIN ambassadors a ON a.id = l.ambassador_id WHERE l.id = last_insert_rowid()`,
        REWARD, `Amico acquisito: ${l.name}`, iso(convertedAt)]);
    }
  };
  const convertTo = [0, 0, 0, 0, ...Array.from({ length: 21 }, (_, i) => 1 + (i % 18))];
  for (const idx of convertTo) {
    const d = Math.floor(rnd() * 28) + 1;
    const l = mkLead(active[idx], d);
    const amount = 4500 + Math.floor(rnd() * 12) * 500;
    pushLead(l, 'converted', amount, daysAgo(Math.max(0, d - 1)));
  }
  for (let i = 0; i < 7; i++) pushLead(mkLead(active[Math.floor(rnd() * 40)], Math.floor(rnd() * 3)), 'pending');
  for (let i = 0; i < 3; i++) pushLead(mkLead(active[Math.floor(rnd() * 40)], 5 + Math.floor(rnd() * 20)), 'rejected');
  // Riscatti in negozio (active[1] e active[2] hanno almeno una conversione: saldo sufficiente)
  for (const [a, note] of [[active[1], 'Credito usato: manicure'], [active[2], 'Credito usato: pulizia viso']]) {
    st.push(['INSERT INTO wallet_tx (ambassador_id, business_id, amount_cents, note) SELECT id, business_id, ?, ? FROM ambassadors WHERE token = ?', -REWARD, note, a.token]);
  }

  await db.batch(st);
  return db.prepare('SELECT id, name, slug, email, plan, sector, created_at, demo_kind, subscription_status FROM businesses WHERE slug = ?').get(slug);
}

/** Demo pubblica: la cancella e la ricrea da zero (in un'unica transazione) */
export async function resetPublicDemo(db) {
  const biz = await seedBeautyStar(db, {
    kind: 1, slug: 'bsc', ...DEMO_LOGIN, mariaToken: 'demo-maria',
    pre: deleteBusinessesStmts('demo_kind = 1 OR email = ? OR slug = ?', DEMO_LOGIN.email, 'bsc'),
  });
  await ensureDemoCustomer(db);
  return biz;
}

/** Account cliente demo collegato a Maria Rossi della demo pubblica (idempotente). */
export async function ensureDemoCustomer(db) {
  // Account cliente demo (area /cliente): sopravvive ai reset, viene ricollegato a Maria e la password ripristinata
  await db.batch([
    [`INSERT INTO customers (name, email, password_hash) VALUES (?,?,?)
      ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash, reset_hash = NULL, reset_exp = NULL`,
    DEMO_CUSTOMER.name, DEMO_CUSTOMER.email, hashPassword(DEMO_CUSTOMER.password)],
    ["UPDATE ambassadors SET customer_id = (SELECT id FROM customers WHERE email = ?) WHERE token = 'demo-maria'", DEMO_CUSTOMER.email],
    ["UPDATE campaigns SET monthly_prize = COALESCE(monthly_prize, ?) WHERE business_id = (SELECT id FROM businesses WHERE slug = 'bsc' AND demo_kind = 1)",
      'Trattamento viso illuminante in omaggio'],
  ]);
}

export async function ensurePublicDemo(db) {
  const row = await db.prepare("SELECT id FROM businesses WHERE demo_kind = 1 AND slug = 'bsc'").get();
  if (!row) return resetPublicDemo(db);
  await ensureDemoCustomer(db); // DB creati prima dell'area clienti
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

export async function purgeSandboxes(db, hours = TTL_H) {
  const cutoff = new Date(Date.now() - hours * 3600e3).toISOString();
  const rs = await db.batch(deleteBusinessesStmts('demo_kind = 2 AND created_at < ?', cutoff));
  return Number(rs.at(-1).rowsAffected);
}

export function sandboxExpiry(createdAt) {
  return new Date(new Date(createdAt).getTime() + TTL_H * 3600e3).toISOString();
}

/** Solo server Node classico (locale/Docker). Su Vercel lo fa il cron giornaliero /api/cron/daily.
 * Ogni 10 minuti: pulisce le sandbox scadute; alle 3 di notte (ora italiana) rigenera la demo pubblica */
export function startDemoScheduler(db, { log = console.log } = {}) {
  const romeDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(new Date());
  const romeHour = () => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
  let lastReset = romeDay();
  const tick = async () => {
    try {
      const n = await purgeSandboxes(db);
      if (n) log(`[demo] cancellate ${n} sandbox scadute`);
      if (romeDay() !== lastReset && romeHour() >= 3) {
        await resetPublicDemo(db);
        lastReset = romeDay();
        log('[demo] demo pubblica rigenerata');
      }
    } catch (e) { console.error('[demo] errore scheduler', e); }
  };
  const t = setInterval(tick, 10 * 60_000);
  t.unref?.();
  return () => clearInterval(t);
}
