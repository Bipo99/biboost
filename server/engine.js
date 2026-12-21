// Motore del Passaparola Strutturato: tutta la logica di dominio, indipendente da HTTP.
import { tx } from './db.js';
import { hashPassword, randomToken } from './auth.js';
import { HttpError, slugify } from './util.js';
import { levelFor, badgesFor } from './levels.js';
import { gameFor } from './game.js';

const DEDUP_MS = 30 * 60 * 1000;
const iso = (d = new Date()) => new Date(d).toISOString();

export async function registerBusiness(db, { name, email, password, sector = null, plan = 'professional' }) {
  if (await db.prepare('SELECT 1 FROM businesses WHERE email = ?').get(email)) {
    throw new HttpError(409, 'Esiste già un account con questa email');
  }
  // "bsc" e "demo-…" appartengono alla demo; admin/app/api sono percorsi del sito
  const raw = slugify(name);
  const base = ['bsc', 'admin', 'app', 'api', 'demo'].includes(raw) || raw.startsWith('demo-') ? `pmi-${raw}`.slice(0, 40) : raw;
  let slug = base;
  for (let i = 2; await db.prepare('SELECT 1 FROM businesses WHERE slug = ?').get(slug); i++) slug = `${base}-${i}`;
  return tx(db, async (db) => {
    const { lastInsertRowid: id } = await db
      .prepare('INSERT INTO businesses (name, slug, email, password_hash, sector, plan) VALUES (?,?,?,?,?,?)')
      .run(name, slug, email, hashPassword(password), sector, plan);
    await db.prepare('INSERT INTO campaigns (business_id, name, reward_cents, discount_pct, headline) VALUES (?,?,?,?,?)')
      .run(id, 'Passaparola', 2000, 15, `Un amico ti ha consigliato ${name}`);
    return db.prepare('SELECT id, name, slug, email, plan, sector, created_at, demo_kind, subscription_status FROM businesses WHERE id = ?').get(id);
  });
}

export async function activeCampaign(db, businessId) {
  return db.prepare('SELECT * FROM campaigns WHERE business_id = ? AND active = 1 ORDER BY id LIMIT 1').get(businessId);
}

export async function updateCampaign(db, businessId, { reward_cents, discount_pct, headline, leaderboard_on = null, monthly_prize }) {
  const c = await activeCampaign(db, businessId);
  await db.prepare('UPDATE campaigns SET reward_cents = ?, discount_pct = ?, headline = COALESCE(?, headline), leaderboard_on = COALESCE(?, leaderboard_on) WHERE id = ?')
    .run(reward_cents, discount_pct, headline, leaderboard_on === null ? null : (leaderboard_on ? 1 : 0), c.id);
  // undefined = campo non inviato (resta com'è) · null/'' = svuota
  if (monthly_prize !== undefined) await db.prepare('UPDATE campaigns SET monthly_prize = ? WHERE id = ?').run(monthly_prize || null, c.id);
  return activeCampaign(db, businessId);
}

export async function createAmbassador(db, businessId, { name, email = null, phone = null, code = null }) {
  const base = (code || slugify(name).replace(/-/g, '')).slice(0, 20) || 'amico';
  let candidate = code || `${base}${Math.floor(10 + Math.random() * 90)}`;
  const taken = db.prepare('SELECT 1 FROM ambassadors WHERE business_id = ? AND code = ?');
  while (await taken.get(businessId, candidate)) candidate = `${base}${Math.floor(100 + Math.random() * 900)}`;
  const { lastInsertRowid } = await db
    .prepare('INSERT INTO ambassadors (business_id, name, email, phone, code, token) VALUES (?,?,?,?,?,?)')
    .run(businessId, name, email, phone, candidate, randomToken());
  return db.prepare('SELECT * FROM ambassadors WHERE id = ?').get(lastInsertRowid);
}

export async function resolveLink(db, slug, code) {
  const row = await db.prepare(`
    SELECT a.id AS ambassador_id, a.name AS ambassador_name, b.id AS business_id, b.name AS business_name,
           b.slug, b.sector
    FROM ambassadors a JOIN businesses b ON b.id = a.business_id
    WHERE b.slug = ? AND a.code = ?`).get(String(slug).toLowerCase(), String(code).toLowerCase());
  if (!row) throw new HttpError(404, 'Link non valido o scaduto');
  const campaign = await activeCampaign(db, row.business_id);
  if (!campaign) throw new HttpError(404, 'Nessuna campagna attiva');
  return { ...row, campaign };
}

/** Registra un click; deduplica stesso visitatore + ambassador entro 30 minuti. Ritorna true se nuovo. */
export async function recordClick(db, link, { ipHash, ua = '', now = new Date() }) {
  const since = iso(new Date(now).getTime() - DEDUP_MS);
  const dup = await db.prepare('SELECT 1 FROM clicks WHERE ambassador_id = ? AND ip_hash = ? AND created_at > ?')
    .get(link.ambassador_id, ipHash, since);
  if (dup) return false;
  await db.prepare('INSERT INTO clicks (ambassador_id, campaign_id, ip_hash, ua, created_at) VALUES (?,?,?,?,?)')
    .run(link.ambassador_id, link.campaign.id, ipHash, String(ua).slice(0, 200), iso(now));
  return true;
}

export async function createLead(db, link, { name, email, phone, service, now = new Date() }) {
  const { lastInsertRowid } = await db
    .prepare('INSERT INTO leads (ambassador_id, campaign_id, name, email, phone, service, created_at) VALUES (?,?,?,?,?,?,?)')
    .run(link.ambassador_id, link.campaign.id, name, email, phone, service, iso(now));
  return db.prepare('SELECT id, name, service, status, created_at FROM leads WHERE id = ?').get(lastInsertRowid);
}

async function ownedLead(db, businessId, leadId) {
  const lead = await db.prepare(`
    SELECT l.*, a.business_id FROM leads l JOIN ambassadors a ON a.id = l.ambassador_id
    WHERE l.id = ? AND a.business_id = ?`).get(leadId, businessId);
  if (!lead) throw new HttpError(404, 'Lead non trovato');
  return lead;
}

/** Conferma il pagamento: il lead diventa cliente e l'ambassador riceve il credito (una sola volta). */
export async function convertLead(db, businessId, leadId, { amount_cents = null, now = new Date() } = {}) {
  return tx(db, async (db) => {
    const lead = await ownedLead(db, businessId, leadId);
    if (lead.status !== 'pending') throw new HttpError(409, 'Lead già gestito');
    const campaign = (await db.prepare('SELECT * FROM campaigns WHERE id = ?').get(lead.campaign_id)) || (await activeCampaign(db, businessId));
    // amount_cents è quanto ha pagato l'amico, già scontato: lo sconto si ricava dal prezzo pieno.
    // Es. 51 € pagati con il 15% → prezzo pieno 60 €, sconto 9 €. Senza importo lo sconto resta ignoto (0).
    const pct = campaign.discount_pct;
    const discount_cents = amount_cents ? Math.round((amount_cents * pct) / (100 - pct)) : 0;
    await db.prepare("UPDATE leads SET status = 'converted', amount_cents = ?, discount_cents = ?, converted_at = ? WHERE id = ?")
      .run(amount_cents, discount_cents, iso(now), lead.id);
    await db.prepare('INSERT INTO wallet_tx (ambassador_id, business_id, lead_id, amount_cents, note, created_at) VALUES (?,?,?,?,?,?)')
      .run(lead.ambassador_id, businessId, lead.id, campaign.reward_cents, `Amico acquisito: ${lead.name}`, iso(now));
    return { lead_id: lead.id, credited_cents: campaign.reward_cents, balance_cents: await balance(db, lead.ambassador_id) };
  });
}

export async function rejectLead(db, businessId, leadId) {
  const lead = await ownedLead(db, businessId, leadId);
  if (lead.status !== 'pending') throw new HttpError(409, 'Lead già gestito');
  await db.prepare("UPDATE leads SET status = 'rejected' WHERE id = ?").run(lead.id);
  return { lead_id: lead.id, status: 'rejected' };
}

export async function balance(db, ambassadorId) {
  return (await db.prepare('SELECT COALESCE(SUM(amount_cents),0) AS b FROM wallet_tx WHERE ambassador_id = ?').get(ambassadorId)).b;
}

/** Riscatto del credito in negozio: scala il saldo, mai sotto zero. */
export async function redeem(db, businessId, ambassadorId, amountCents, note = 'Credito utilizzato in negozio') {
  return tx(db, async (db) => {
    const amb = await db.prepare('SELECT id FROM ambassadors WHERE id = ? AND business_id = ?').get(ambassadorId, businessId);
    if (!amb) throw new HttpError(404, 'Ambassador non trovato');
    const b = await balance(db, amb.id);
    if (amountCents > b) throw new HttpError(400, 'Credito insufficiente');
    await db.prepare('INSERT INTO wallet_tx (ambassador_id, business_id, amount_cents, note) VALUES (?,?,?,?)')
      .run(amb.id, businessId, -amountCents, note);
    return { balance_cents: b - amountCents };
  });
}

const AMB_STATS = `
  SELECT a.id, a.name, a.email, a.phone, a.code, a.token, a.created_at,
    (a.customer_id IS NOT NULL) AS has_account,
    (SELECT COUNT(*) FROM clicks c WHERE c.ambassador_id = a.id) AS clicks,
    (SELECT COUNT(*) FROM leads l WHERE l.ambassador_id = a.id) AS leads,
    (SELECT COUNT(*) FROM leads l WHERE l.ambassador_id = a.id AND l.status = 'converted') AS conversions,
    (SELECT COALESCE(SUM(amount_cents),0) FROM wallet_tx w WHERE w.ambassador_id = a.id) AS balance_cents,
    (SELECT COALESCE(SUM(amount_cents),0) FROM wallet_tx w WHERE w.ambassador_id = a.id AND w.amount_cents > 0) AS earned_cents
  FROM ambassadors a`;

export async function listAmbassadors(db, businessId) {
  return (await db.prepare(`${AMB_STATS} WHERE a.business_id = ? ORDER BY conversions DESC, clicks DESC, a.id`).all(businessId))
    .map((a) => ({ ...a, level: levelFor(a.conversions).name }));
}

export async function listLeads(db, businessId, status = null) {
  const rows = db.prepare(`
    SELECT l.id, l.name, l.email, l.phone, l.service, l.status, l.amount_cents, l.created_at, l.converted_at,
           a.id AS ambassador_id, a.name AS ambassador_name
    FROM leads l JOIN ambassadors a ON a.id = l.ambassador_id
    WHERE a.business_id = ? ${status ? 'AND l.status = ?' : ''}
    ORDER BY CASE l.status WHEN 'pending' THEN 0 ELSE 1 END, l.created_at DESC LIMIT 200`);
  return status ? rows.all(businessId, status) : rows.all(businessId);
}

export async function stats(db, businessId, now = new Date()) {
  const one = (sql) => db.prepare(sql).get(businessId);
  const [clicksR, leadsR, pendingR, conversionsR, creditsR, redeemedR, ambassadorsR, activeR, revenueR, discountsR] = await Promise.all([
    one('SELECT COUNT(*) n FROM clicks c JOIN ambassadors a ON a.id = c.ambassador_id WHERE a.business_id = ?'),
    one('SELECT COUNT(*) n FROM leads l JOIN ambassadors a ON a.id = l.ambassador_id WHERE a.business_id = ?'),
    one("SELECT COUNT(*) n FROM leads l JOIN ambassadors a ON a.id = l.ambassador_id WHERE a.business_id = ? AND l.status='pending'"),
    one("SELECT COUNT(*) n FROM leads l JOIN ambassadors a ON a.id = l.ambassador_id WHERE a.business_id = ? AND l.status='converted'"),
    one('SELECT COALESCE(SUM(amount_cents),0) n FROM wallet_tx WHERE business_id = ? AND amount_cents > 0'),
    one('SELECT COALESCE(SUM(amount_cents),0) n FROM wallet_tx WHERE business_id = ? AND amount_cents < 0'),
    one('SELECT COUNT(*) n FROM ambassadors WHERE business_id = ?'),
    one('SELECT COUNT(DISTINCT c.ambassador_id) n FROM clicks c JOIN ambassadors a ON a.id = c.ambassador_id WHERE a.business_id = ?'),
    one("SELECT COALESCE(SUM(amount_cents),0) n FROM leads l JOIN ambassadors a ON a.id = l.ambassador_id WHERE a.business_id = ? AND l.status='converted'"),
    // Sconti concessi agli amici. Le conferme precedenti a questa colonna lo ricavano dalla loro campagna.
    one(`SELECT COALESCE(SUM(COALESCE(l.discount_cents,
        CASE WHEN l.amount_cents > 0 AND c.discount_pct < 100 THEN ROUND(l.amount_cents * c.discount_pct * 1.0 / (100 - c.discount_pct)) ELSE 0 END)), 0) n
      FROM leads l JOIN ambassadors a ON a.id = l.ambassador_id LEFT JOIN campaigns c ON c.id = l.campaign_id
      WHERE a.business_id = ? AND l.status='converted'`),
  ]);
  const clicks = clicksR.n;
  const leads = leadsR.n;
  const pending = pendingR.n;
  const conversions = conversionsR.n;
  const credits = creditsR.n;
  const redeemed = -redeemedR.n;
  const ambassadors = ambassadorsR.n;
  const active = activeR.n;
  const revenue = revenueR.n;
  const discounts = discountsR.n;

  // Serie ultimi 30 giorni
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - 29);
  const days = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(start);
    d.setUTCDate(d.getUTCDate() + i);
    return { day: d.toISOString().slice(0, 10), clicks: 0, leads: 0, conversions: 0 };
  });
  const idx = Object.fromEntries(days.map((d, i) => [d.day, i]));
  const fill = async (sql, key) => {
    for (const r of await db.prepare(sql).all(businessId, start.toISOString())) if (idx[r.day] !== undefined) days[idx[r.day]][key] = r.n;
  };
  await fill('SELECT substr(c.created_at,1,10) day, COUNT(*) n FROM clicks c JOIN ambassadors a ON a.id=c.ambassador_id WHERE a.business_id=? AND c.created_at >= ? GROUP BY day', 'clicks');
  await fill('SELECT substr(l.created_at,1,10) day, COUNT(*) n FROM leads l JOIN ambassadors a ON a.id=l.ambassador_id WHERE a.business_id=? AND l.created_at >= ? GROUP BY day', 'leads');
  await fill("SELECT substr(l.converted_at,1,10) day, COUNT(*) n FROM leads l JOIN ambassadors a ON a.id=l.ambassador_id WHERE a.business_id=? AND l.status='converted' AND l.converted_at >= ? GROUP BY day", 'conversions');

  return {
    clicks, leads, pending, conversions, ambassadors, active_ambassadors: active,
    credits_cents: credits, redeemed_cents: redeemed, revenue_cents: revenue, discounts_cents: discounts,
    // CAC reale = (premi agli ambassador + sconti agli amici) / clienti nuovi
    cac_cents: conversions ? Math.round((credits + discounts) / conversions) : 0,
    conversion_rate: clicks ? conversions / clicks : 0,
    series: days,
    top: (await listAmbassadors(db, businessId)).slice(0, 5),
  };
}

export async function ambassadorPortal(db, token) {
  const row = await db.prepare('SELECT id, customer_id FROM ambassadors WHERE token = ?').get(String(token));
  if (!row) throw new HttpError(404, 'Profilo non trovato');
  return { ...(await board(db, row.id)), has_account: Boolean(row.customer_id) };
}

/** Tabellone dell'ambassador: portale + gamification. Usato dal link con token e dall'area clienti. */
export async function board(db, ambassadorId, now = new Date()) {
  const a = await db.prepare(`${AMB_STATS} WHERE a.id = ?`).get(ambassadorId);
  if (!a) throw new HttpError(404, 'Profilo non trovato');
  const b = await db.prepare('SELECT id, name, slug, sector FROM businesses WHERE id = (SELECT business_id FROM ambassadors WHERE id = ?)').get(a.id);
  const campaign = await activeCampaign(db, b.id);
  const txs = await db.prepare('SELECT amount_cents, note, created_at FROM wallet_tx WHERE ambassador_id = ? ORDER BY created_at DESC, id DESC LIMIT 50').all(a.id);
  const game = await gameFor(db, a.id, now);
  const { token: _t, email: _e, phone: _p, ...pub } = a;
  return {
    ambassador: pub,
    business: { name: b.name, slug: b.slug, sector: b.sector },
    campaign: { reward_cents: campaign.reward_cents, discount_pct: campaign.discount_pct },
    link_path: `/r/${b.slug}/${a.code}`,
    level: levelFor(a.conversions),
    badges: badgesFor({ ...a, podium: game.rank !== null && game.rank <= 3 }),
    game,
    transactions: txs,
  };
}
