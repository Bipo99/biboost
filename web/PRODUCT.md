# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **PMI italiane** (centri estetici, saloni, studi, negozi, palestre, ristoranti, società sportive): titolari che oggi pagano fornitori separati per sito, social, contenuti e pubblicità e non sanno misurare cosa porta clienti. Vogliono capire in pochi secondi cosa fa l'app, vederla funzionare e iniziare (registrazione, demo personale o contatto).
- **Investitori** (round seed): vogliono capire il meccanismo, il mercato, i numeri del piano e come contattare il team.
- Pubblico secondario, già servito da pagine dedicate: **Ambassador / clienti finali** (area clienti `/cliente`, portale `/a/:token`) e **amici invitati** (landing offerta `/r/:slug/:code`).

Aggiornato 2026-12-07 (decisione dell'utente): la home pubblica parla **solo alle PMI**; sezioni investitori e roadmap tolte dalla home. Prima apertura = intro a tessere BIBOOST come prima, poi "Il conto del mese".

## Product Purpose

Biboost è il programma Ambassador per le PMI: trasforma i clienti fedeli in Ambassador con un link personale tracciato; l'amico invitato riceve uno sconto, e quando paga il primo acquisto l'Ambassador riceve un credito spendibile solo presso quell'azienda. Intorno al motore del passaparola: Brand Hub, contenuti AI e grafiche, community e gamification. Successo = nuovi clienti a costo di acquisizione inferiore alla pubblicità, misurati dal click al pagamento.

## Positioning

Passaparola strutturato e misurabile: la ricompensa scatta solo a pagamento confermato ed è un credito che riporta l'Ambassador nello stesso negozio (il costo del premio torna in cassa). Un unico ecosistema al posto di quattro fornitori.

## Operating Context

- Ciclo: adesione → attivazione (link personale) → condivisione (WhatsApp, social, email) → conversione tracciata → ricompensa automatica → ottimizzazione.
- La PMI usa la dashboard (`/app`): campagne, Ambassador, lead, conferma pagamento, contenuti AI, grafiche, abbonamento.
- Demo pubblica (Beauty Star Center) e demo personale sandbox (`/demo`, 48h).

## Capabilities and Constraints

- Stack esistente: npm workspaces, Express + node:sqlite (server), Vite + React (web); deploy Railway (https://biboost-production.up.railway.app).
- Funziona oggi: registrazione/login PMI, campagne, link referral, click/lead/conversioni, wallet crediti, portale Ambassador, area clienti con gamification (branch `area-clienti`), contenuti AI (Claude o Pollinations gratuito), grafiche canvas, demo sandbox, admin, Stripe Checkout (chiavi mancanti), email via Resend (chiave mancante).
- Lingua: italiano.
- **Aperto:** non confermato se i numeri del caso Beauty Star (100→40→300→25, CAC €100→€20) siano misurati o simulati; finché non confermato vanno presentati in pubblico come **esempio/simulazione**. Prezzi €99/€199/€599 e dati del round (€600–750K) provengono dai PDF di progetto, non riconfermati per il lancio.

## Brand Commitments

- Nome BIBOOST, slogan "Chi ti ama ti fa crescere." e "Il passaparola, strutturato."
- Palette confermata dall'utente (2026-11-19): bianco neve #f5f7fb, blu navy #13254a, pompelmo #f25c4f.
- Per il lancio (2026-12-07) l'utente vuole **ristrutturare la home mantenendo lo stile attuale**, con la home che spiega come funziona l'app.

## Evidence on Hand

- 3 PDF di progetto sul Desktop (Ecosistema Digitale, Sistema di Crescita, Analisi del Progetto).
- Demo funzionante: `/r/bsc/mariarossi78`, `/a/demo-maria`, `/demo`.
- Nessuna testimonianza, logo cliente o recensione reale: non inventarne.

## Product Principles

1. Mostrare il motore che funziona, non solo raccontarlo.
2. Nessun premio senza pagamento: ogni numero deve essere tracciabile.
3. Una PMI deve capire cosa fa l'app e come iniziare in pochi secondi.
4. Onestà sui numeri: proiezioni etichettate come tali.
