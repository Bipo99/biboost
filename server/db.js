import { DatabaseSync } from 'node:sqlite';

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

export function openDb(path = ':memory:') {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 3000;');
  db.exec(SCHEMA);
  for (const [table, cols] of Object.entries(MIGRATIONS)) {
    const have = new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name));
    for (const [col, def] of Object.entries(cols)) if (!have.has(col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_biz_demo ON businesses(demo_kind, created_at)');
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_amb_customer ON ambassadors(business_id, customer_id) WHERE customer_id IS NOT NULL');
  return db;
}

/** Esegue fn dentro una transazione (rollback su errore). */
export function tx(db, fn) {
  db.exec('BEGIN');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
