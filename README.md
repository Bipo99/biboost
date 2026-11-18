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

## Variabili d'ambiente

- `SESSION_SECRET` — obbligatoria in produzione
- `DB_PATH` — percorso del database (default `server/biboost.db`)
- `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` — opzionali, per i contenuti AI

## Prossimi passi

Pagamenti reali (Stripe), invio SMS/email dei link, PostgreSQL gestito, deploy, pannello admin per le richieste demo.
