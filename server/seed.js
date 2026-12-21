// Ricrea la demo pubblica Beauty Star Center. In locale riparte da un file DB vuoto;
// con TURSO_DATABASE_URL impostato rigenera solo la demo sul DB online (gli altri dati restano).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb, dbUrlFromEnv } from './db.js';
import { resetPublicDemo } from './demo.js';
import * as E from './engine.js';

const here = path.dirname(fileURLToPath(import.meta.url));
try { process.loadEnvFile(path.join(here, '.env')); } catch { /* nessun .env */ }
const target = dbUrlFromEnv(path.join(here, 'biboost.db'));
const isFile = !/^(libsql|https?|wss?):/.test(target);
if (isFile) {
  const file = target.replace(/^file:/, '');
  for (const f of [file, `${file}-wal`, `${file}-shm`]) fs.rmSync(f, { force: true });
}
const db = await openDb(target);

const biz = await resetPublicDemo(db);
const st = await E.stats(db, biz.id);
console.log(`Seed ok (${isFile ? 'file locale' : 'DB online'}) → ${st.ambassadors} ambassador, ${st.active_ambassadors} attivi, ${st.clicks} click, ${st.conversions} conversioni, CAC €${st.cac_cents / 100}`);
console.log('Login demo: demo@beautystar.it / demo1234 · Link: /r/bsc/mariarossi78 · Portale: /a/demo-maria · Cliente: maria@demo.it / demo1234 (/cliente)');
db.close();
