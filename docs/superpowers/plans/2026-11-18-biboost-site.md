# Biboost Site + MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sito pubblico 3D stile igloo.inc + MVP funzionante del passaparola strutturato (PMI, ambassador, link tracciati, conversioni, wallet).

**Architecture:** Monorepo npm workspaces. `server/` Express + node:sqlite, API REST JSON sotto `/api`, redirect pubblico gestito dal frontend `/r/:slug/:code`. `web/` Vite + React + react-router, Three.js puro per il mondo 3D.

**Tech Stack:** Node 24, Express 4, node:sqlite, node:test, Vite 5, React 18, react-router-dom 6, three 0.160, lenis.

**Spec:** docs/superpowers/specs/2026-11-18-biboost-site-design.md

## Global Constraints
- Porte: web 5180, api 5181 (Vite proxy `/api`).
- Nessuna dipendenza nativa (password: crypto.scrypt; sessione: cookie `bb_session` firmato HMAC-SHA256, httpOnly, SameSite=Lax).
- Importi in centesimi interi. Lingua UI: italiano.
- Demo login: `demo@beautystar.it` / `demo1234`, slug `bsc`, ambassador seed con codice `mariarossi78`.
- Ricompensa solo su conferma pagamento; accredito idempotente.

## Review Focus
- Doppia conferma dello stesso lead → un solo accredito (test in Task 2).
- Codice/slug inesistente sulla landing → 404 JSON pulito, pagina "link non valido" (Task 2 + Task 5).
- Riscatto superiore al saldo → 400, saldo invariato (Task 2).
- Refresh della pagina landing → click non duplicato entro 30 min (Task 2).
- Accesso API PMI senza sessione o a risorse di un'altra PMI → 401/404 (Task 2).

---

### Task 1: Scaffold + DB + auth
**Files:** `package.json` (workspaces), `server/{package.json,index.js,app.js,db.js,auth.js,seed.js}`, `server/test/auth.test.js`
**Produces:** `createApp({dbPath}) -> express app`; `openDb(path) -> DatabaseSync` (crea schema dalla spec); `hashPassword(pw)`, `verifyPassword(pw, hash)`; middleware `requireBusiness` (req.business); routes `POST /api/auth/register {name,email,password}`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`.
- [ ] Test: register → 201 + cookie; login password errata → 401; /me senza cookie → 401; con cookie → business.name.
- [ ] Implementa; register crea anche campagna default (2000 cents, 15%). slug da name (unico).
- [ ] `node --test server/test` PASS; commit.

### Task 2: Motore passaparola
**Files:** `server/routes/{business,public,ambassador}.js`, `server/levels.js`, `server/test/referral.test.js`
**Produces:**
- PMI: `GET/POST /api/ambassadors`, `GET /api/stats` ({clicks, leads, conversions, credits_cents, cac_cents, per-ambassador, last30 series}), `GET /api/leads`, `POST /api/leads/:id/convert {amount_cents}`, `POST /api/leads/:id/reject`, `POST /api/ambassadors/:id/redeem {amount_cents}`, `PUT /api/campaign`.
- Pubblico: `GET /api/r/:slug/:code` (registra click dedup 30 min su ip_hash+ambassador, ritorna business+campagna+nome ambassador), `POST /api/r/:slug/:code/lead {name,email,phone,service}`, `POST /api/demo-requests`.
- Ambassador: `GET /api/me/ambassador/:token` (saldo, tx, livello, badge, link, stats).
- `levelFor(conversions) -> {name,next,progress}` soglie 0/3/10/25 Bronzo/Argento/Oro/Diamante.
- [ ] Test: click dedup; lead → convert crea wallet_tx 2000; secondo convert → 409 e saldo invariato; redeem > saldo → 400; slug errato → 404; PMI B non vede lead di PMI A → 404.
- [ ] Implementa; commit.

### Task 3: Seed demo + script dev
**Files:** `server/seed.js`, root scripts `dev`, `seed`, `test`.
- [ ] Seed Beauty Star Center: 100 ambassador (40 attivi), ~300 click sugli ultimi 30 giorni, 25 conversioni, alcuni lead pending. Verifica `/api/stats` → conversions 25, cac 2000.

### Task 4: Frontend shell + mondo 3D pubblico
**Files:** `web/{index.html,vite.config.js,src/main.jsx,src/App.jsx,src/styles/*.css}`, `web/src/world/{World.js,scene parts}`, `web/src/pages/Home.jsx`, `web/src/ui/{Scramble.jsx,DemoForm.jsx}`
- [ ] Capitoli: Hero, Problema, Ecosistema (4 moduli), Ciclo (6 passi), Caso Beauty Star, Prezzi, Roadmap, Investitori, Demo form (POST /api/demo-requests).
- [ ] Mondo: cristalli (icosaedri, MeshPhysicalMaterial transmission) + rete di nodi/linee pesca che cresce con lo scroll; camera interpolata per capitolo; mouse parallax; fallback reduced-motion.
- [ ] Verifica in Chrome (desktop + 390px).

### Task 5: Landing offerta + area PMI + portale ambassador
**Files:** `web/src/pages/{Referral.jsx,Login.jsx,Register.jsx,Ambassador.jsx}`, `web/src/app/{Dashboard.jsx,Ambassadors.jsx,Leads.jsx,Campaign.jsx,Content.jsx}`, `web/src/api.js`
- [ ] Referral: offerta + form prenotazione; link invalido → messaggio.
- [ ] Dashboard: KPI, grafico 30gg (SVG), tabella ambassador, lead con "Conferma pagamento", riscatto crediti, campagna, generatore contenuti (template da servizio/tono/canale).
- [ ] Ambassador: link copiabile + share WhatsApp, saldo, livello, badge, storico.
- [ ] e2e manuale nel browser: link → lead → conferma → saldo ambassador +€20.
