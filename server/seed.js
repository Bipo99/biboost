// Ricrea il database locale da zero con la demo pubblica Beauty Star Center.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { resetPublicDemo } from './demo.js';
import * as E from './engine.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DB_PATH || path.join(here, 'biboost.db');
for (const f of [dbPath, `${dbPath}-wal`, `${dbPath}-shm`]) fs.rmSync(f, { force: true });
const db = openDb(dbPath);

const biz = resetPublicDemo(db);
const st = E.stats(db, biz.id);
console.log(`Seed ok → ${st.ambassadors} ambassador, ${st.active_ambassadors} attivi, ${st.clicks} click, ${st.conversions} conversioni, CAC €${st.cac_cents / 100}`);
console.log('Login demo: demo@beautystar.it / demo1234 · Link: /r/bsc/mariarossi78 · Portale: /a/demo-maria · Cliente: maria@demo.it / demo1234 (/cliente)');
