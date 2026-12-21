// Dopo `vite build`: sposta la pagina HTML fuori da web/dist (in web/build-shell/).
// Su Vercel così nessun file statico risponde a "/": ogni pagina passa dalla funzione, che
// inserisce l'URL del sito nei meta, dà 404 veri alle pagine inesistenti e noindex a quelle private.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const web = path.join(path.dirname(fileURLToPath(import.meta.url)), '../web');
const from = path.join(web, 'dist/index.html');
const to = path.join(web, 'build-shell/index.html');
if (!fs.existsSync(from)) { console.error('web/dist/index.html non trovato: esegui prima vite build'); process.exit(1); }
fs.mkdirSync(path.dirname(to), { recursive: true });
fs.renameSync(from, to);
console.log('shell HTML → web/build-shell/index.html');
