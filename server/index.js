import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DB_PATH || path.join(here, 'biboost.db');
const port = Number(process.env.PORT || 5181);

createApp({ dbPath }).listen(port, () => {
  console.log(`Biboost API su http://localhost:${port}  (db: ${dbPath})`);
});
