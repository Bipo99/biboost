# Biboost — sito + MVP piattaforma (design)

Data: 2026-11-18 · Fonte: 3 PDF sul Desktop (Ecosistema Digitale, Sistema di Crescita, Analisi del Progetto).

## Intento
Sito di Biboost con frontend e backend reali. Serve sia a raccontare il progetto (PMI e investitori)
sia a **dimostrare il motore del passaparola funzionante**. Stile ispirato a igloo.inc: mondo 3D WebGL
guidato dallo scroll, scuro e "ghiacciato", etichette monospace, testo che si rivela/scrambla.

## Obiettivi
- Sito pubblico 3D scroll-driven con i contenuti dei PDF (problema, ecosistema, ciclo, caso Beauty Star,
  prezzi, roadmap, investitori) + form "richiedi demo" salvato nel DB.
- Area PMI: registrazione/login, campagna (ricompensa ambassador €, sconto nuovo cliente %), ambassador
  con link univoco `/r/:slug/:code`, statistiche click/lead/conversioni, conferma pagamento → accredito
  automatico nel wallet, generatore contenuti (template, AI opzionale).
- Landing offerta (pagina che vede l'amico): registra il click, mostra l'offerta, raccoglie la prenotazione (lead).
- Portale Ambassador (accesso con token personale): link, crediti, livelli/badge, storico.
- Account demo "Beauty Star Center" con dati seed.

## Non-obiettivi (ora)
Pagamenti reali (Stripe), invio SMS/email reali, marketplace creator, API enterprise, deploy.

## Anti-obiettivi
Sito "template SaaS" generico; 3D che rende illeggibili i contenuti o blocca su mobile; crediti
accreditati senza conferma pagamento (la regola del PDF: la ricompensa scatta solo al pagamento).

## Approcci considerati
1. **Vite+React + Express + SQLite (node:sqlite) — scelto (mia scelta, utente ha delegato).** Stack dei PDF, parte subito, nessun account esterno; schema SQL compatibile Postgres.
2. Next.js + Supabase — un deploy unico, ma richiede account ora.
3. Django + React — due linguaggi, più lento adesso.

## Architettura
- `server/` Express (ESM), `node:sqlite`, auth con cookie httpOnly firmato (HMAC) e password scrypt (no dipendenze native). Validazione input, rate limit semplice sui form pubblici.
- `web/` Vite + React + react-router; Three.js puro per il mondo 3D; GSAP/Lenis per scroll.
- Dev: Vite (5180) proxy `/api` → Express (5181). Prod: Express serve `web/dist`.

## Modello dati
businesses(id, name, slug, email, password_hash, plan, created_at)
campaigns(id, business_id, name, reward_cents, discount_pct, active)
ambassadors(id, business_id, name, email, phone, code, token, created_at)
clicks(id, ambassador_id, campaign_id, ip_hash, ua, created_at)
leads(id, ambassador_id, campaign_id, name, email, phone, service, status[pending|converted|rejected], amount_cents, created_at, converted_at)
wallet_tx(id, ambassador_id, business_id, lead_id, amount_cents (+credito/-riscatto), note, created_at)
demo_requests(id, name, company, email, phone, plan, message, created_at)

Livelli ambassador da conversioni: Bronzo 0, Argento 3, Oro 10, Diamante 25. Badge: primo click, prima conversione, 5 conversioni, 100 click.

## Regole chiave
- Click: un record per visita alla landing (dedup stesso ip_hash+ambassador entro 30 min).
- Lead → "converted" solo da azione PMI "pagamento confermato"; crea wallet_tx +reward_cents una sola volta (idempotente).
- Riscatto credito: PMI scala il saldo (non negativo).

## Lasciato al builder
Grafica precisa del mondo 3D, testi di raccordo, palette finale (base petrolio scuro + bianco ghiaccio + pesca).
