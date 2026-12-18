# Biboost

Sito + MVP della piattaforma di **passaparola strutturato** per PMI.

- **Sito pubblico** (`/`): mondo 3D Three.js guidato dallo scroll, stile igloo.inc.
- **Area PMI** (`/app`): KPI, prenotazioni da confermare, Ambassador, campagna, contenuti AI.
- **Landing amico** (`/r/:azienda/:codice`): registra il click, mostra l'offerta, raccoglie la prenotazione.
- **Portale Ambassador** (`/a/:token`): link, credito, livelli, badge, movimenti.

## Avvio

```bash
npm install
npm run seed      # crea server/biboost.db con i dati demo Beauty Star Center
npm run dev       # API su :5181, sito su http://localhost:5180
npm test          # test del motore (accredito unico, isolamento PMI, dedup click…)
```

Demo: `demo@beautystar.it` / `demo1234` · link `/r/bsc/mariarossi78` · portale `/a/demo-maria`.

Produzione: `npm run build && NODE_ENV=production SESSION_SECRET=... npm start` (un solo processo Node serve API + sito).

## Architettura

| Parte | Tecnologia |
| --- | --- |
| API | Node 24, Express, `node:sqlite` (schema compatibile PostgreSQL), sessione con cookie firmato HMAC, password scrypt |
| Web | Vite, React 18, react-router, Three.js (bloom, materiali trasmissivi) |
| Contenuti AI | template offline; con `ANTHROPIC_API_KEY` usa Claude |

Regola chiave: la ricompensa all'Ambassador scatta **solo** alla conferma del pagamento, una sola volta per prenotazione.

## Backend (solo API)

Requisito: **Node 24** (usa `node:sqlite` integrato, nessun database da installare).

```bash
npm install
cp server/.env.example server/.env   # opzionale: in sviluppo va bene vuoto
npm run seed                         # crea server/biboost.db con i dati demo
npm run dev:api                      # API su http://localhost:5181 (riavvio automatico)
npm test                             # test del server
```

Codice del server in `server/`: `index.js` (avvio, carica `server/.env`), `app.js` (Express), `routes/` (endpoint `/api/...`), `db.js` (schema SQLite), `engine.js` (motore referral), `customers.js` + `game.js` (area clienti), `billing.js` (Stripe), `mailer.js` (Resend), `content.js` (contenuti AI), `demo.js` (demo sandbox).

Cliente demo area clienti: `maria@demo.it` / `demo1234`.

## Variabili d'ambiente

Tutte elencate e commentate in [`server/.env.example`](server/.env.example). In sviluppo sono tutte opzionali; in produzione serve almeno `SESSION_SECRET`.

## Prossimi passi

Pagamenti reali (Stripe), invio SMS/email dei link, PostgreSQL gestito, deploy, pannello admin per le richieste demo.
