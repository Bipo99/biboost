// Gamification dell'area clienti: tutto calcolato da clicks/leads (nessuna tabella in più).
import { HttpError } from './util.js';

export const POINTS = { click: 1, lead: 10, conversion: 50 };
// Tetto mensile ai punti da click (facili da gonfiare): la classifica premia prenotazioni e clienti veri
export const CLICK_CAP_MONTH = 50;
const TOP = 10;
const CHALLENGES = [
  { id: 'clicks', label: 'Fai aprire il tuo link 5 volte', goal: 5 },
  { id: 'leads', label: 'Porta 2 prenotazioni', goal: 2 },
  { id: 'conversions', label: 'Fai diventare cliente 1 amico', goal: 1 },
];

/** Primo istante del mese UTC di `now`, in ISO. */
export function monthStart(now = new Date()) {
  const d = new Date(now);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString();
}

/** "Maria Rossi" → "Maria R." — mai email o telefono in classifica. */
export const shortName = (name) => {
  const [first, ...rest] = String(name).trim().split(/\s+/);
  return rest.length ? `${first} ${rest.at(-1)[0].toUpperCase()}.` : first;
};

const score = (r, cap = Infinity) => Math.min(r.clicks * POINTS.click, cap) + r.leads * POINTS.lead + r.conversions * POINTS.conversion;

const COUNTS = `
  SELECT a.id, a.name,
    (SELECT COUNT(*) FROM clicks c WHERE c.ambassador_id = a.id AND c.created_at >= ?1) AS clicks,
    (SELECT COUNT(*) FROM leads l WHERE l.ambassador_id = a.id AND l.status != 'rejected' AND l.created_at >= ?1) AS leads,
    (SELECT COUNT(*) FROM leads l WHERE l.ambassador_id = a.id AND l.status = 'converted' AND l.converted_at >= ?1) AS conversions
  FROM ambassadors a`;

export async function gameFor(db, ambassadorId, now = new Date()) {
  const amb = await db.prepare('SELECT id, business_id FROM ambassadors WHERE id = ?').get(ambassadorId);
  if (!amb) throw new HttpError(404, 'Profilo non trovato');
  const campaign = (await db.prepare('SELECT leaderboard_on, monthly_prize FROM campaigns WHERE business_id = ? AND active = 1 ORDER BY id LIMIT 1').get(amb.business_id)) || {};
  const since = monthStart(now);
  const [total, month] = await Promise.all([
    db.prepare(`${COUNTS} WHERE a.id = ?2`).get('', amb.id),
    db.prepare(`${COUNTS} WHERE a.id = ?2`).get(since, amb.id),
  ]);

  let leaderboard = null;
  let rank = null;
  if (campaign.leaderboard_on !== 0) {
    const rows = (await db.prepare(`${COUNTS} WHERE a.business_id = ?2`).all(since, amb.business_id))
      .map((r) => ({ id: r.id, name: r.name, points: score(r, CLICK_CAP_MONTH) }))
      .filter((r) => r.points > 0)
      .sort((a, b) => b.points - a.points || a.id - b.id);
    const row = (r, i) => ({ rank: i + 1, name: shortName(r.name), points: r.points, me: r.id === amb.id });
    const mine = rows.findIndex((r) => r.id === amb.id);
    rank = mine >= 0 ? mine + 1 : null;
    leaderboard = rows.slice(0, TOP).map(row);
    if (mine >= TOP) leaderboard.push(row(rows[mine], mine));
  }

  return {
    points_total: score(total),
    points_month: score(month, CLICK_CAP_MONTH),
    rank,
    leaderboard,
    prize: campaign.monthly_prize ?? null,
    challenges: CHALLENGES.map((c) => ({ ...c, value: month[c.id], done: month[c.id] >= c.goal })),
  };
}
