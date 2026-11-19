# Area clienti + gamification Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Account cliente email+password, multi-PMI, con tabellone gamificato (punti, livelli, badge, classifica, sfide).

**Architecture:** Nuova tabella `customers` collegata ad `ambassadors.customer_id`; logica in `server/customers.js` (account) e `server/game.js` (punti/classifica/sfide, calcolati da clicks/leads); rotte in `server/app.js`. Frontend: pagine `web/src/pages/Cliente*.jsx` + componente condiviso `web/src/ui/Board.jsx` usato anche da `/a/:token`.

**Tech Stack:** Express + node:sqlite, node:test; Vite + React + react-router.

**Spec:** `docs/superpowers/specs/2026-11-19-area-clienti-gamification-design.md`

## Global Constraints
- Punti: click 1 · prenotazione 10 · conversione 50. Mese = mese UTC corrente.
- Sfide: 5 click · 2 prenotazioni · 1 amico convertito (nel mese).
- Classifica: top 10, nomi "Nome I.", mai email/telefono; spenta se `campaigns.leaderboard_on = 0`.
- Cookie cliente `bb_cliente`, HttpOnly, SameSite=Lax, 30 giorni; password min 8 caratteri.
- Collegamento a un ambassador esistente SOLO con token; mai per email.
- `/a/:token` resta funzionante. Testi in italiano. Easing `cubic-bezier(0.16,1,0.3,1)`, niente bounce.
- Demo: `maria@demo.it` / `demo1234` legato a Maria Rossi (bsc).

## Review Focus
- Token già collegato a un altro account → 409, nessun furto (test in Task 1).
- Email già registrata in register (anche maiuscole diverse) → 409 (Task 1).
- `forgot` con email inesistente → 200 identico, nessuna enumerazione (Task 1).
- Join due volte alla stessa PMI → idempotente, nessun doppione (Task 1).
- `board/:slug` di una PMI dove il cliente non è ambassador → 404 (Task 2).

---

### Task 1: Account cliente (server)

**Files:**
- Modify: `server/db.js` (tabella `customers`, migrazioni `ambassadors.customer_id`, `campaigns.leaderboard_on`, `campaigns.monthly_prize`, indice unico `(business_id, customer_id)` dove non null)
- Modify: `server/auth.js` — `makeSession(id, kind='b')`/`readSession(token, kind='b')` con prefisso kind nel payload; `setCustomerCookie(res,id)`, `clearCustomerCookie(res)`, `requireCustomer(db)` → `req.customer`
- Create: `server/customers.js`
- Modify: `server/app.js` (rotte `/api/cliente/*`, `/api/join/:slug`, `/api/ambassadors/:id/reset-link`), `server/mailer.js` (`mails.customerReset(customer, url)`)
- Test: `server/test/customers.test.js`

**Interfaces — Produces (`server/customers.js`):**
- `registerCustomer(db, {name,email,password,token?,join?}) -> customer` (409 email usata; 409 token già collegato)
- `loginCustomer(db, {email,password}) -> customer` (401)
- `customerOverview(db, customerId) -> {customer:{id,name,email}, businesses:[{slug,name,sector,level,balance_cents,conversions}]}`
- `claimToken(db, customerId, token)`, `joinBusiness(db, customerId, slug) -> ambassador` (idempotente)
- `ambassadorFor(db, customerId, slug) -> ambassador row` (404)
- `startReset(db, email) -> {customer, token} | null`, `finishReset(db, token, password)` (400 scaduto; durata 2h; salva sha256 del token)
- `resetLinkFor(db, businessId, ambassadorId) -> token` (404 se nessun account)

- [ ] **Step 1: test** `customers.test.js` con `boot()` come in api.test.js:
  register → cookie `bb_cliente=`; `GET /cliente/me` → businesses `[]`; stesso email in maiuscolo → 409;
  register con `token` di un ambassador creato dal titolare → me.businesses[0].slug === slug; secondo account con stesso token → 409;
  `POST /cliente/join {slug}` due volte → una sola riga in ambassadors per quel customer;
  login sbagliato 401; `forgot` email inesistente → 200 `{ok:true}`; `startReset`+`POST /cliente/reset` → login con nuova password ok, token riusato → 400;
  cookie del titolare non vale su `/cliente/me` (401) e viceversa.
- [ ] **Step 2:** `npm test -w server` → FAIL
- [ ] **Step 3:** implementare (join crea ambassador con `E.createAmbassador(db, biz.id, {name, email})` e setta customer_id)
- [ ] **Step 4:** `npm test -w server` → tutti PASS
- [ ] **Step 5:** commit `feat(server): account clienti con email e password`

### Task 2: Gamification (server)

**Files:**
- Create: `server/game.js`; Modify: `server/levels.js` (badge extra), `server/engine.js` (`ambassadorPortal` aggiunge `game`), `server/app.js` (`GET /cliente/board/:slug`, `PUT /campaign` accetta `leaderboard_on`, `monthly_prize`)
- Test: `server/test/game.test.js`

**Interfaces — Produces:**
- `POINTS = {click:1, lead:10, conversion:50}`
- `monthStart(now) -> ISO string`
- `gameFor(db, ambassadorId, now=new Date()) -> {points_total, points_month, rank, challenges:[{id,label,value,goal,done}], leaderboard: null | [{rank,name,points,me}], prize}`
- `badgesFor({clicks, leads, conversions, podium})` aggiunge `ten-leads` "Calamita", `lvl-argento`, `lvl-oro`, `podium` "Sul podio"
- `board(db, ambassadorId)` in engine = payload di `ambassadorPortal` + `game` (riusato da token e da cliente)

- [ ] **Step 1: test**: 3 ambassador, click/lead/conversioni note → punti attesi (es. 2 click+1 lead+1 conv = 62); classifica ordinata, nomi "Maria R.", `me` true sul proprio; con `leaderboard_on=0` → `leaderboard === null`; eventi del mese precedente non contano in `points_month`; sfida click `{value:2, goal:5, done:false}`; board di PMI non propria → 404.
- [ ] **Step 2:** FAIL · **Step 3:** implementare · **Step 4:** PASS (anche api.test/demo.test)
- [ ] **Step 5:** commit `feat(server): punti, classifica e sfide del mese`

### Task 3: Seed demo

**Files:** Modify `server/demo.js` (`seedBeautyStar` per kind 1 crea/aggiorna customer `maria@demo.it`/`demo1234` collegato a Maria; distribuisce click/lead anche nel mese corrente così la classifica è viva; `monthly_prize` "Trattamento viso in omaggio"), `server/seed.js` log.
- [ ] test in `demo.test.js`: dopo `resetPublicDemo`, login cliente demo ok e board bsc ha leaderboard con 10 righe. Run, commit `chore(demo): cliente demo Maria`.
  (Reset ripetuto non deve fallire: customer riusato, solo ricollegato.)

### Task 4: Frontend cliente

**Files:**
- Create: `web/src/ui/Board.jsx` (props `{data, onShare?}`: hero saluto+link+condivisione, saldo, punti, livello+barra, sfide, classifica con premio, badge, movimenti) e `web/src/ui/Celebrate.jsx` (overlay quando badge/livello nuovi; chiave localStorage `bb_seen_<ambassadorId>`, try/catch)
- Create: `web/src/pages/Cliente.jsx` (export `ClienteAuth({mode})` per accedi/registrati, `ClienteReset`, `ClienteHome` lista PMI, `ClienteBoard`)
- Modify: `web/src/pages/Ambassador.jsx` (usa Board + banner "Crea il tuo accesso" → `/cliente/registrati?t=<token>`), `web/src/pages/Referral.jsx` (dopo invio: CTA `/cliente/registrati?join=<slug>&name=&email=`), `web/src/main.jsx` (rotte `/cliente`, `/cliente/accedi`, `/cliente/registrati`, `/cliente/reset`, `/cliente/:slug`), `server/app.js` whitelist SPA + noindex per `/cliente`, `web/src/styles/pages.css`
- Modify: `web/src/app/Views.jsx` Campaign (toggle classifica, premio, link iscrizione `/cliente/registrati?join=<slug>` copiabile), Ambassadors (pallino accesso + "Link reset"), `web/src/pages/Demo.jsx` (credenziali cliente demo), home/nav: link "Area clienti".
- [ ] build `npm run build -w web` senza errori; prod server PORT=5199; script playwright in scratchpad: registrati con join → tabellone; login demo Maria → classifica e sfide visibili; `/a/demo-maria` ancora ok; telefono 390px senza overflow; console senza errori. Screenshot all'utente.
- [ ] commit `feat(web): area clienti con tabellone gamificato`

### Task 5: Deploy
- [ ] `npm test -w server` tutto verde; `railway up --detach`; verifica `https://biboost-production.up.railway.app/cliente/accedi` e login demo cliente. Aggiorna memoria.
