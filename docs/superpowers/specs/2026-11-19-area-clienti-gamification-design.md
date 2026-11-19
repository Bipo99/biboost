# Area clienti con gamification — design

Data: 2026-11-19 · Stato: approvato in chat (approccio B)

## Perché
I clienti delle PMI (gli ambassador) oggi entrano solo con un link segreto `/a/<token>` creato dal titolare.
Serve un accesso vero perché tornino a "giocare": vedere progressi, salire di livello, sbloccare badge,
confrontarsi con gli altri clienti della stessa attività. È anche un pezzo forte per la demo a PMI e investitori.

## Obiettivi
- Account cliente con **email + password** (scelta dell'utente: approccio B).
- Un account può essere ambassador di **più PMI**.
- Iscrizione autonoma: dopo una prenotazione dal link amico, o da un link d'iscrizione della PMI.
- Gamification: punti, livelli (esistenti), badge (estesi), classifica mensile, 3 sfide mensili, festa allo sblocco.
- Il titolare può spegnere la classifica e indicare un premio del mese.

## Non-obiettivi
- Nessun login social, nessuna app nativa, nessun riscatto del credito online (resta in negozio).
- Nessuna verifica email obbligatoria (le email partono solo con RESEND_API_KEY).

## Anti-obiettivi
- Mai collegare un account a un ambassador esistente solo perché l'email coincide (furto di credito):
  il collegamento richiede la prova del token `/a/<token>`.
- Il vecchio link `/a/<token>` deve continuare a funzionare.
- In classifica mai email/telefono degli altri: solo "Nome I.".

## Approcci considerati
- A. Codice via email (OTP) — semplice per il cliente ma dipende da Resend non ancora configurato.
- **B. Email + password (scelto)** — funziona subito senza servizio email; recupero password via link email
  (loggato senza Resend) più link di reset generabile dal titolare.
- C. Solo "recupera il mio link" — niente profilo vero, classifica e sfide deboli.

## Design
**Dati**
- Nuova tabella `customers(id, name, email UNIQUE, password_hash, reset_hash, reset_exp, created_at)`.
- `ambassadors.customer_id` (migrazione, nullable). Unico per (business, customer).
- `campaigns.leaderboard_on INTEGER DEFAULT 1`, `campaigns.monthly_prize TEXT`.

**Sessione**: cookie firmato separato `bb_cliente` (stessa HMAC, payload con prefisso `c`), 30 giorni.

**API** (`/api/cliente/...`)
- `POST register {name,email,password, token?, join?}` → crea account; con `token` collega quell'ambassador
  (se libero); con `join` (slug) crea un ambassador in quella PMI.
- `POST login`, `POST logout`, `GET me` → account + elenco PMI (nome, slug, livello, saldo).
- `POST join {slug}` (loggato) e `POST claim {token}` (loggato).
- `GET board/:slug` (loggato) → stesso contenuto del portale + punti, classifica, sfide, premio.
- `POST forgot {email}` → mail con link `/cliente/reset?t=…` (risposta sempre 200). `POST reset {t,password}`.
- `GET /api/join/:slug` pubblico → nome PMI e offerta per la pagina d'iscrizione.
- Titolare: `POST /api/ambassadors/:id/reset-link` → link di reset per il cliente collegato.

**Gamification** (calcolata, niente tabelle in più)
- Punti: click 1 · prenotazione 10 · amico convertito 50.
- Classifica: top 10 della PMI per punti del mese corrente (UTC), più la propria posizione.
- Sfide del mese: 5 click · 2 prenotazioni · 1 amico convertito, con barra.
- Badge: i 4 esistenti + "Calamita" (10 prenotazioni) + "Argento"/"Oro" di livello + "Sul podio" (top 3 del mese).
- Festa: il browser ricorda badge/livello visti per ambassador (localStorage); su novità mostra overlay animato.

**Frontend**
- `/cliente/accedi`, `/cliente/registrati` (legge `?t=` e `?join=`), `/cliente/reset`, `/cliente` (elenco PMI;
  se una sola apre direttamente), `/cliente/:slug` (tabellone).
- Componente condiviso `Board` usato anche da `/a/:token` (che mostra "Crea il tuo accesso").
- Referral: dopo l'invio, "Diventa ambassador anche tu" → `/cliente/registrati?join=<slug>` con nome/email precompilati.
- Dashboard Campagna: interruttore classifica, premio del mese, link d'iscrizione clienti copiabile.
- Ambassador (dashboard): pallino "ha l'accesso" + azione "link reset password".

**Demo**: cliente demo `maria@demo.it / demo1234` collegato a Maria Rossi della demo pubblica; mostrato in /demo.

## Lasciato al builder
Stile esatto (riusa token e classi di pages.css), testi, animazione della festa.
