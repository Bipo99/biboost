// Ingresso su Vercel: l'intera app Express gira come una funzione (vercel.json riscrive qui ogni richiesta
// che non corrisponde a un file statico di web/dist). Il DB è Turso (TURSO_DATABASE_URL + TURSO_AUTH_TOKEN).
import { createApp } from '../server/app.js';
import { openDb } from '../server/db.js';
import { ensurePublicDemo } from '../server/demo.js';

const url = process.env.TURSO_DATABASE_URL;
if (!url) console.error('TURSO_DATABASE_URL mancante: collega il database Turso al progetto Vercel.');
if (!process.env.SESSION_SECRET) console.error('SESSION_SECRET mancante: le sessioni usano una chiave di sviluppo.');

export default createApp({
  db: url ? openDb(url) : Promise.reject(new Error('Database non configurato')),
  // una volta per istanza: se il DB è vuoto crea la demo pubblica
  init: (db) => ensurePublicDemo(db),
});
