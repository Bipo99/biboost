// Account dei clienti delle PMI (area /cliente): un account può essere ambassador di più attività.
// Regola di sicurezza: un account si collega a un ambassador esistente SOLO con il token segreto, mai per email.
import crypto from 'node:crypto';
import { tx } from './db.js';
import { hashPassword, verifyPassword, randomToken } from './auth.js';
import { HttpError } from './util.js';
import { createAmbassador } from './engine.js';
import { levelFor } from './levels.js';

const RESET_MS = 2 * 60 * 60 * 1000;
// Account cliente della demo pubblica: password pubblicata, quindi confinato alle attività demo
export const DEMO_CUSTOMER_EMAIL = 'maria@demo.it';
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const pub = (c) => ({ id: c.id, name: c.name, email: c.email });

async function guardDemo(db, customerId, businessId) {
  if (!customerId) return;
  const c = await db.prepare('SELECT email FROM customers WHERE id = ?').get(customerId);
  const b = await db.prepare('SELECT demo_kind FROM businesses WHERE id = ?').get(businessId);
  if (c?.email === DEMO_CUSTOMER_EMAIL && !b?.demo_kind) throw new HttpError(403, 'L’account demo funziona solo con l’attività demo');
}

const hasActivity = async (db, ambassadorId) => Boolean(await db.prepare(`
  SELECT 1 WHERE EXISTS (SELECT 1 FROM clicks WHERE ambassador_id = ?1)
    OR EXISTS (SELECT 1 FROM leads WHERE ambassador_id = ?1)
    OR EXISTS (SELECT 1 FROM wallet_tx WHERE ambassador_id = ?1)`).get(ambassadorId));

async function claimable(db, token, customerId) {
  const amb = await db.prepare('SELECT id, business_id, customer_id FROM ambassadors WHERE token = ?').get(String(token));
  if (!amb) throw new HttpError(404, 'Link personale non valido');
  if (amb.customer_id && amb.customer_id !== customerId) throw new HttpError(409, 'Questo profilo è già collegato a un altro account');
  return amb;
}

async function linkAmbassador(db, customerId, amb) {
  if (amb.customer_id === customerId) return;
  await guardDemo(db, customerId, amb.business_id);
  const other = await db.prepare('SELECT id FROM ambassadors WHERE business_id = ? AND customer_id = ?').get(amb.business_id, customerId);
  if (other) {
    // Profilo creato con l'iscrizione e mai usato: lascia il posto a quello vero (con credito e storico)
    if (await hasActivity(db, other.id)) throw new HttpError(409, 'Sei già ambassador di questa attività con un altro profilo: chiedi all’attività di unirli');
    await db.prepare('DELETE FROM ambassadors WHERE id = ?').run(other.id);
  }
  await db.prepare('UPDATE ambassadors SET customer_id = ? WHERE id = ?').run(customerId, amb.id);
}

export async function registerCustomer(db, { name, email, password, token = null, join = null }) {
  return tx(db, async (db) => {
    const mail = String(email).toLowerCase();
    if (await db.prepare('SELECT 1 FROM customers WHERE email = ?').get(mail)) throw new HttpError(409, 'Email già registrata: accedi');
    if (token) await claimable(db, token, null); // verifica prima di creare l'account
    const { lastInsertRowid } = await db.prepare('INSERT INTO customers (name, email, password_hash) VALUES (?,?,?)')
      .run(name, mail, hashPassword(password));
    const id = Number(lastInsertRowid);
    if (token) await linkAmbassador(db, id, await claimable(db, token, id));
    if (join) await joinBusiness(db, id, join);
    return pub(await db.prepare('SELECT * FROM customers WHERE id = ?').get(id));
  });
}

export async function loginCustomer(db, { email, password }) {
  const row = await db.prepare('SELECT * FROM customers WHERE email = ?').get(String(email).toLowerCase());
  if (!row || !verifyPassword(password, row.password_hash)) throw new HttpError(401, 'Email o password errati');
  return pub(row);
}

export async function claimToken(db, customerId, token) {
  return tx(db, async (db) => {
    const amb = await claimable(db, token, customerId);
    await linkAmbassador(db, customerId, amb);
    return { ok: true, slug: (await db.prepare('SELECT slug FROM businesses WHERE id = ?').get(amb.business_id)).slug };
  });
}

export async function joinBusiness(db, customerId, slug) {
  const biz = await db.prepare('SELECT id FROM businesses WHERE slug = ?').get(String(slug).toLowerCase());
  if (!biz) throw new HttpError(404, 'Attività non trovata');
  await guardDemo(db, customerId, biz.id);
  const have = await db.prepare('SELECT * FROM ambassadors WHERE business_id = ? AND customer_id = ?').get(biz.id, customerId);
  if (have) return have;
  const c = await db.prepare('SELECT name, email FROM customers WHERE id = ?').get(customerId);
  const amb = await createAmbassador(db, biz.id, { name: c.name, email: c.email });
  await db.prepare('UPDATE ambassadors SET customer_id = ? WHERE id = ?').run(customerId, amb.id);
  return { ...amb, customer_id: customerId };
}

export async function ambassadorFor(db, customerId, slug) {
  const amb = await db.prepare(`
    SELECT a.* FROM ambassadors a JOIN businesses b ON b.id = a.business_id
    WHERE a.customer_id = ? AND b.slug = ?`).get(customerId, String(slug).toLowerCase());
  if (!amb) throw new HttpError(404, 'Non sei ambassador di questa attività');
  return amb;
}

export async function customerOverview(db, customerId) {
  const c = await db.prepare('SELECT * FROM customers WHERE id = ?').get(customerId);
  const businesses = (await db.prepare(`
    SELECT b.slug, b.name, b.sector,
      (SELECT COUNT(*) FROM leads l WHERE l.ambassador_id = a.id AND l.status = 'converted') AS conversions,
      (SELECT COALESCE(SUM(amount_cents),0) FROM wallet_tx w WHERE w.ambassador_id = a.id) AS balance_cents
    FROM ambassadors a JOIN businesses b ON b.id = a.business_id
    WHERE a.customer_id = ? ORDER BY a.created_at`).all(customerId))
    .map((b) => ({ ...b, level: levelFor(b.conversions).name }));
  return { customer: pub(c), businesses };
}

/** Avvia il recupero password. Ritorna null se l'email non esiste (la rotta risponde comunque uguale). */
export async function startReset(db, email) {
  const c = await db.prepare('SELECT * FROM customers WHERE email = ?').get(String(email).toLowerCase());
  if (!c) return null;
  const token = randomToken(24);
  await db.prepare('UPDATE customers SET reset_hash = ?, reset_exp = ? WHERE id = ?')
    .run(sha(token), new Date(Date.now() + RESET_MS).toISOString(), c.id);
  return { customer: pub(c), token };
}

export async function finishReset(db, token, password) {
  const c = await db.prepare('SELECT * FROM customers WHERE reset_hash = ?').get(sha(token));
  if (!c || !c.reset_exp || c.reset_exp < new Date().toISOString()) throw new HttpError(400, 'Link scaduto o già usato: richiedine uno nuovo');
  await db.prepare('UPDATE customers SET password_hash = ?, reset_hash = NULL, reset_exp = NULL WHERE id = ?').run(hashPassword(password), c.id);
  return pub(c);
}

/** Il titolare genera un link di reset per un suo ambassador che ha un account. */
// Limiti: mai dalle attività demo (credenziali pubbliche) e mai se l'account è usato anche con altre attività,
// perché il link darebbe al titolare l'accesso a dati non suoi.
export async function resetLinkFor(db, businessId, ambassadorId) {
  if ((await db.prepare('SELECT demo_kind FROM businesses WHERE id = ?').get(businessId))?.demo_kind) throw new HttpError(403, 'Non disponibile nella demo');
  const row = await db.prepare(`
    SELECT c.id, c.email FROM ambassadors a JOIN customers c ON c.id = a.customer_id
    WHERE a.id = ? AND a.business_id = ?`).get(ambassadorId, businessId);
  if (!row) throw new HttpError(404, 'Questo ambassador non ha ancora un account');
  const elsewhere = (await db.prepare('SELECT COUNT(*) n FROM ambassadors WHERE customer_id = ? AND business_id != ?').get(row.id, businessId)).n;
  if (elsewhere) throw new HttpError(409, 'Il cliente usa l’accesso anche con altre attività: deve usare “Password dimenticata”');
  return (await startReset(db, row.email)).token;
}
