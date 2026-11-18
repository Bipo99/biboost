// Dati demo: Beauty Star Center, il caso studio dei PDF (100 ambassador, 40 attivi, ~300 click, 25 conversioni).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import * as E from './engine.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DB_PATH || path.join(here, 'biboost.db');
for (const f of [dbPath, `${dbPath}-wal`, `${dbPath}-shm`]) fs.rmSync(f, { force: true });
const db = openDb(dbPath);

// PRNG deterministico: il seed produce sempre gli stessi dati
let s = 20261118;
const rnd = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = (a) => a[Math.floor(rnd() * a.length)];

const FIRST = ['Maria', 'Giulia', 'Francesca', 'Sara', 'Chiara', 'Martina', 'Elena', 'Valentina', 'Alessia', 'Federica', 'Laura', 'Silvia', 'Paola', 'Roberta', 'Anna', 'Sofia', 'Aurora', 'Beatrice', 'Camilla', 'Noemi', 'Luca', 'Marco', 'Andrea', 'Davide', 'Matteo'];
const LAST = ['Rossi', 'Russo', 'Ferrari', 'Esposito', 'Bianchi', 'Romano', 'Colombo', 'Ricci', 'Marino', 'Greco', 'Bruno', 'Gallo', 'Conti', 'De Luca', 'Mancini', 'Costa', 'Giordano', 'Rizzo', 'Lombardi', 'Moretti'];
const SERVICES = ['Trattamento viso illuminante', 'Laminazione ciglia', 'Pulizia viso profonda', 'Manicure semipermanente', 'Massaggio decontratturante', 'Trattamento corpo rimodellante', 'Epilazione laser', 'Piega e colore'];

const biz = E.registerBusiness(db, {
  name: 'Beauty Star Center', email: 'demo@beautystar.it', password: 'demo1234', sector: 'Centro estetico', plan: 'allinone',
});
db.prepare("UPDATE businesses SET slug = 'bsc' WHERE id = ?").run(biz.id);
E.updateCampaign(db, biz.id, { reward_cents: 2000, discount_pct: 15, headline: 'Un’amica ti ha regalato il 15% sul primo trattamento' });

const now = Date.now();
const daysAgo = (d) => new Date(now - d * 86400e3 - rnd() * 86400e3 * 0.9);

const ambassadors = [E.createAmbassador(db, biz.id, { name: 'Maria Rossi', email: 'maria.rossi@example.com', code: 'mariarossi78' })];
db.prepare("UPDATE ambassadors SET token = 'demo-maria' WHERE id = ?").run(ambassadors[0].id);
while (ambassadors.length < 100) {
  const name = `${pick(FIRST)} ${pick(LAST)}`;
  ambassadors.push(E.createAmbassador(db, biz.id, { name, email: `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com` }));
}

db.exec('BEGIN');
const active = ambassadors.slice(0, 40);
const link = (a) => E.resolveLink(db, 'bsc', a.code);
let clicks = 0;
active.forEach((a, i) => {
  const n = i === 0 ? 34 : Math.max(2, Math.round(3 + rnd() * 9 - i * 0.05));
  for (let k = 0; k < n && clicks < 300; k++) {
    E.recordClick(db, link(a), { ipHash: `seed-${i}-${k}`, ua: 'seed', now: daysAgo(Math.floor(rnd() * 30)) });
    clicks++;
  }
});
while (clicks < 300) {
  const a = pick(active);
  E.recordClick(db, link(a), { ipHash: `seed-x-${clicks}`, ua: 'seed', now: daysAgo(Math.floor(rnd() * 30)) });
  clicks++;
}

// 25 conversioni (Maria ne porta 4), 7 lead in attesa, 3 rifiutati
const convertTo = [0, 0, 0, 0, ...Array.from({ length: 21 }, (_, i) => 1 + (i % 18))];
const mkLead = (a, d) => E.createLead(db, link(a), {
  name: `${pick(FIRST)} ${pick(LAST)}`, email: null, phone: `3${Math.floor(rnd() * 1e9).toString().padStart(9, '0')}`,
  service: pick(SERVICES), now: daysAgo(d),
});
db.exec('COMMIT');
for (const idx of convertTo) {
  const d = Math.floor(rnd() * 28) + 1;
  const l = mkLead(active[idx], d);
  E.convertLead(db, biz.id, l.id, { amount_cents: 4500 + Math.floor(rnd() * 12) * 500, now: daysAgo(Math.max(0, d - 1)) });
}
for (let i = 0; i < 7; i++) mkLead(active[Math.floor(rnd() * 40)], Math.floor(rnd() * 3));
for (let i = 0; i < 3; i++) E.rejectLead(db, biz.id, mkLead(active[Math.floor(rnd() * 40)], 5 + Math.floor(rnd() * 20)).id);

// Alcuni ambassador hanno già speso il credito in salone
E.redeem(db, biz.id, active[1].id, 2000, 'Credito usato: manicure');
E.redeem(db, biz.id, active[2].id, 2000, 'Credito usato: pulizia viso');

const st = E.stats(db, biz.id);
console.log(`Seed ok → ${st.ambassadors} ambassador, ${st.active_ambassadors} attivi, ${st.clicks} click, ${st.conversions} conversioni, CAC €${st.cac_cents / 100}`);
console.log('Login demo: demo@beautystar.it / demo1234 · Link: /r/bsc/mariarossi78 · Portale: /a/demo-maria');
