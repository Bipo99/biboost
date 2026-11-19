import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { ensurePublicDemo, purgeSandboxes, startDemoScheduler } from './demo.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DB_PATH || path.join(here, 'biboost.db');
const port = Number(process.env.PORT || 5181);

if (process.env.NODE_ENV === 'production' && !process.env.SESSION_SECRET) {
  console.error('SESSION_SECRET mancante: impostalo prima di andare online.');
  process.exit(1);
}

const app = createApp({ dbPath });
const db = app.locals.db;
// Al primo avvio (o dopo un DB vuoto) crea la demo pubblica Beauty Star Center
if (ensurePublicDemo(db)) console.log('[demo] demo pubblica creata');
purgeSandboxes(db);
startDemoScheduler(db);

app.listen(port, () => {
  console.log(`Biboost su http://localhost:${port}  (db: ${dbPath})`);
});
