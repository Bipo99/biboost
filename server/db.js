import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createClient } from '@libsql/client';

// Schema scritto in SQL portabile verso PostgreSQL (INTEGER PK -> BIGSERIAL, TEXT date ISO).
const SCHEMA = `
CREATE TABLE IF NOT EXISTS businesses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  plan TEXT NOT NULL DEFAULT 'professional',
  sector TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  reward_cents INTEGER NOT NULL DEFAULT 2000,
  discount_pct INTEGER NOT NULL DEFAULT 15,
  headline TEXT,
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS ambassadors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  code TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (business_id, code)
);
CREATE TABLE IF NOT EXISTS clicks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ambassador_id INTEGER NOT NULL REFERENCES ambassadors(id) ON DELETE CASCADE,
  campaign_id INTEGER REFERENCES campaigns(id),
  ip_hash TEXT,
  ua TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ambassador_id INTEGER NOT NULL REFERENCES ambassadors(id) ON DELETE CASCADE,
  campaign_id INTEGER REFERENCES campaigns(id),
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  service TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  amount_cents INTEGER,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  converted_at TEXT
);
CREATE TABLE IF NOT EXISTS wallet_tx (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ambassador_id INTEGER NOT NULL REFERENCES ambassadors(id) ON DELETE CASCADE,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  lead_id INTEGER UNIQUE REFERENCES leads(id),
  amount_cents INTEGER NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS demo_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  company TEXT,
  email TEXT NOT NULL,
  phone TEXT,
  plan TEXT,
  message TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  reset_hash TEXT,
  reset_exp TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_clicks_amb ON clicks(ambassador_id, created_at);
CREATE INDEX IF NOT EXISTS idx_leads_amb ON leads(ambassador_id, status);
CREATE INDEX IF NOT EXISTS idx_tx_amb ON wallet_tx(ambassador_id);
`;

// Colonne aggiunte dopo la prima versione: migrate in modo idempotente sui DB esistenti.
const MIGRATIONS = {
  businesses: {
    // 0 = cliente reale · 1 = demo pubblica (Beauty Star Center) · 2 = sandbox personale di un visitatore
    demo_kind: 'INTEGER NOT NULL DEFAULT 0',
    subscription_status: 'TEXT',          // null | active | canceled
    stripe_customer_id: 'TEXT',
    stripe_subscription_id: 'TEXT',
  },
  demo_requests: {
    handled: 'INTEGER NOT NULL DEFAULT 0',
  },
  leads: {
    discount_cents: 'INTEGER', // sconto concesso all'amico, fissato alla conferma del pagamento (entra nel CAC)
  },
  ambassadors: {
    customer_id: 'INTEGER REFERENCES customers(id) ON DELETE SET NULL', // account cliente (area /cliente)
  },
  campaigns: {
    leaderboard_on: 'INTEGER NOT NULL DEFAULT 1',
    monthly_prize: 'TEXT',
  },
};

// ── Accesso al DB: libSQL (Turso in produzione, file SQLite in locale e nei test) ──
// Stessa forma di prima, ma asincrona: `await db.prepare(sql).get(...args)`.

const plain = (rs, row) => Object.fromEntries(rs.columns.map((c, i) => [c, row[i]]));
const norm = (args) => args.map((v) => (v === undefined ? null : v));

function wrap(exec) {
  const run = async (sql, args) => exec({ sql, args: norm(args) });
  return {
    prepare: (sql) => ({
      get: async (...args) => { const rs = await run(sql, args); return rs.rows[0] ? plain(rs, rs.rows[0]) : undefined; },
      all: async (...args) => { const rs = await run(sql, args); return rs.rows.map((r) => plain(rs, r)); },
      run: async (...args) => { const rs = await run(sql, args); return { lastInsertRowid: Number(rs.lastInsertRowid ?? 0), changes: rs.rowsAffected }; },
    }),
  };
}

/** URL del DB: TURSO_DATABASE_URL (produzione) · DB_PATH / percorso file (locale) · ':memory:' = file temporaneo (test). */
function resolveUrl(target) {
  if (target === ':memory:') {
    // file temporaneo e non ':memory:': con libSQL ogni transazione apre una connessione nuova (e un DB in memoria vuoto)
    const file = path.join(os.tmpdir(), `biboost-test-${crypto.randomBytes(6).toString('hex')}.db`);
    process.once('exit', () => { for (const f of [file, `${file}-wal`, `${file}-shm`]) try { fs.rmSync(f, { force: true }); } catch {} });
    return `file:${file}`;
  }
  if (/^(libsql|https?|wss?|file):/.test(target)) return target;
  return `file:${path.resolve(target)}`;
}

export function dbUrlFromEnv(fallbackFile) {
  return process.env.TURSO_DATABASE_URL || process.env.DATABASE_URL || process.env.DB_PATH || fallbackFile;
}

/** Apre il DB e applica schema + migrazioni (idempotente). */
export async function openDb(target = ':memory:', { authToken = process.env.TURSO_AUTH_TOKEN } = {}) {
  const url = resolveUrl(target);
  const client = createClient({ url, authToken: url.startsWith('file:') ? undefined : authToken });
  const db = { ...wrap((stmt) => client.execute(stmt)), client, url, isTx: false };
  db.exec = (sql) => client.executeMultiple(sql);
  // Più istruzioni in un'unica richiesta e in un'unica transazione (fondamentale con il DB remoto)
  db.batch = async (stmts) => (await client.batch(stmts.map(([sql, ...args]) => ({ sql, args: norm(args) })), 'write'));
  db.close = () => client.close();

  if (url.startsWith('file:')) await client.execute('PRAGMA journal_mode = WAL').catch(() => {});
  await client.executeMultiple(SCHEMA);
  const tables = Object.keys(MIGRATIONS);
  const infos = await client.batch(tables.map((t) => `PRAGMA table_info(${t})`), 'read');
  const alters = [];
  tables.forEach((table, i) => {
    const have = new Set(infos[i].rows.map((r) => r.name));
    for (const [col, def] of Object.entries(MIGRATIONS[table])) if (!have.has(col)) alters.push(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
  });
  await client.batch([
    ...alters,
    'CREATE INDEX IF NOT EXISTS idx_biz_demo ON businesses(demo_kind, created_at)',
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_amb_customer ON ambassadors(business_id, customer_id) WHERE customer_id IS NOT NULL',
    'CREATE INDEX IF NOT EXISTS idx_amb_biz ON ambassadors(business_id)',
  ], 'write');
  return db;
}

/**
 * Esegue fn dentro una transazione (rollback su errore). fn riceve un db legato alla transazione:
 * chiamalo `db` nel callback, così ogni query interna passa dalla transazione. Le transazioni annidate riusano quella esterna.
 */
export async function tx(db, fn) {
  if (db.isTx) return fn(db);
  const t = await db.client.transaction('write');
  const tdb = { ...wrap((stmt) => t.execute(stmt)), client: db.client, url: db.url, isTx: true };
  tdb.batch = async (stmts) => t.batch(stmts.map(([sql, ...args]) => ({ sql, args: norm(args) })));
  try {
    const out = await fn(tdb);
    await t.commit();
    return out;
  } catch (e) {
    await t.rollback().catch(() => {});
    throw e;
  } finally {
    t.close();
  }
}

/**
 * Istruzioni per cancellare attività e tutti i loro dati, in ordine (niente affidamento su ON DELETE CASCADE,
 * che dipende dal PRAGMA foreign_keys della connessione). `where` filtra la tabella businesses.
 */
export function deleteBusinessesStmts(where, ...args) {
  const ids = `SELECT id FROM businesses WHERE ${where}`;
  const amb = `SELECT id FROM ambassadors WHERE business_id IN (${ids})`;
  return [
    [`DELETE FROM wallet_tx WHERE business_id IN (${ids}) OR ambassador_id IN (${amb})`, ...args, ...args],
    [`DELETE FROM clicks WHERE ambassador_id IN (${amb})`, ...args],
    [`DELETE FROM leads WHERE ambassador_id IN (${amb})`, ...args],
    [`DELETE FROM ambassadors WHERE business_id IN (${ids})`, ...args],
    [`DELETE FROM campaigns WHERE business_id IN (${ids})`, ...args],
    [`DELETE FROM businesses WHERE ${where}`, ...args],
  ];
}
