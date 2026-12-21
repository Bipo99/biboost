// Server Node classico (sviluppo locale, Docker). Su Vercel l'ingresso è api/index.js.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { openDb, dbUrlFromEnv } from './db.js';
import { ensurePublicDemo, purgeSandboxes, startDemoScheduler } from './demo.js';

const here = path.dirname(fileURLToPath(import.meta.url));
// Segreti locali (es. ANTHROPIC_API_KEY, TURSO_*) in server/.env, ignorato da git; in produzione arrivano dall'ambiente
try { process.loadEnvFile(path.join(here, '.env')); } catch { /* nessun .env: va bene */ }
const dbUrl = dbUrlFromEnv(path.join(here, 'biboost.db'));
const port = Number(process.env.PORT || 5181);

if (process.env.NODE_ENV === 'production' && !process.env.SESSION_SECRET) {
  console.error('SESSION_SECRET mancante: impostalo prima di andare online.');
  process.exit(1);
}

const db = await openDb(dbUrl);
// Al primo avvio (o dopo un DB vuoto) crea la demo pubblica Beauty Star Center
if (await ensurePublicDemo(db)) console.log('[demo] demo pubblica creata');
await purgeSandboxes(db);
startDemoScheduler(db);

createApp({ db }).listen(port, () => {
  console.log(`Biboost su http://localhost:${port}  (db: ${db.url.replace(/\?.*/, '')})`);
});
