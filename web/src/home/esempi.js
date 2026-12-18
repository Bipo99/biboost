// Esempi di passaparola strutturato per settore (dal documento "Esempi").
// Ogni settore: 4 meccaniche di ricompensa + la regola consigliata per la fase beta.

export const SECTORS = [
  {
    id: 'bellezza',
    label: 'Centri di bellezza',
    short: 'Bellezza',
    lead: 'La fiducia tra cliente ed estetista è il motore naturale del passaparola. Le ricompense spingono la ricorrenza delle sedute e la vendita di pacchetti e prodotti domiciliari, senza sconti improvvisati che svuotano il listino o ingolfano le ore di punta.',
    mechanics: [
      {
        t: 'Credito trattamento a soglia',
        how: 'Il credito matura solo quando l’amica prenota ed effettua il primo trattamento a pagamento: 1 amica = €15–20 sul prossimo trattamento, 2 amiche = un trattamento mirato incluso (pressoterapia, piega, ritocco).',
        why: 'La cliente torna per riscattare il beneficio e prova un trattamento diverso dal solito.',
        margin: 'Il premio scatta solo su un incasso reale e sfrutta la capacità operativa del centro.',
      },
      {
        t: 'Doppia ricompensa dopo la prima seduta',
        how: 'La nuova cliente riceve un benefit d’ingresso (diagnosi pelle gratuita o un extra sul primo trattamento); chi invita riceve il suo vantaggio solo dopo la prima seduta completata o un pacchetto attivato.',
        why: 'Riduce i no-show e porta in cabina persone interessate a un percorso, non cacciatori di coupon.',
        margin: 'Nessun premio su semplici richieste di informazioni o appuntamenti disdetti.',
      },
      {
        t: 'Bonus su prodotti o add-on in cabina',
        how: 'Invece di scontare il trattamento principale, l’Ambassador riceve un bonus su creme, sieri e solari, o un add-on rapido (maschera, fiala, ritocco) in una seduta già prenotata.',
        why: 'Fa scoprire la rivendita e i trattamenti complementari, alzando lo scontrino medio.',
        margin: 'Protegge il prezzo pieno dei servizi core e valorizza extra a margine gestito.',
      },
      {
        t: 'Stato VIP sulle fasce meno piene',
        how: 'Le clienti più attive hanno priorità sugli orari, promozioni stagionali bloccate o omaggi (mini-taglia, trattamento espresso) nelle fasce con più posto in agenda.',
        why: 'Gratifica il senso di esclusività senza affollare sabato mattina e tardo pomeriggio.',
        margin: 'Bilancia l’agenda usando gli spazi liberi che ci sono già.',
      },
    ],
    beta: {
      rule: '1 amica che fa il primo trattamento = €15 di credito sul tuo prossimo trattamento.',
      note: 'La reception la spiega in 15 secondi a fine seduta.',
      measure: 'Quante nuove clienti entrano dal link, quante tornano per una seconda seduta, quanto pesano i premi sul fatturato generato.',
    },
  },
  {
    id: 'sport',
    label: 'Negozi sportivi',
    short: 'Sport',
    lead: 'Lo sportivo ha un’identità legata a una disciplina o a una squadra e compra in modo ricorrente o stagionale. Diventa Ambassador presso compagni di squadra e di allenamento, e protegge i margini in un settore dove il prezzo si confronta online e con le grandi catene.',
    mechanics: [
      {
        t: 'Buono legato all’acquisto reale',
        how: 'Il credito matura solo quando l’amico compra davvero sopra una soglia minima: 1 amico = €15 di buono sul prossimo acquisto, 2 amici = €35.',
        why: 'Chi fa sport ha sempre bisogno di ricambi (calze tecniche, grip, palline, integratori) e spende volentieri il buono lì.',
        margin: 'Matura solo su scontrini incassati e si può vincolare a soglie o a linee a margine adeguato.',
      },
      {
        t: 'Vantaggio tecnico all’amico, bonus all’Ambassador',
        how: 'Chi arriva dal link riceve uno sconto sul primo acquisto o un extra tecnico (calze, grip, controllo attrezzatura); l’Ambassador riceve il credito dopo l’acquisto.',
        why: 'Abbassa la barriera al primo acquisto: il consiglio del compagno pesa più di un annuncio.',
        margin: 'L’incentivo è coperto dal margine del nuovo ordine e costa meno delle inserzioni.',
      },
      {
        t: 'Pacchetto squadra a soglia',
        how: 'Un capitano, un istruttore o un gruppo porta più compagni: a 3 o 5 nuovi clienti in un trimestre si sblocca un premio cumulativo (buono più alto, capo tecnico, condizioni sui materiali di squadra).',
        why: 'Fa leva sull’effetto gruppo e sul senso di appartenenza di chi si allena insieme.',
        margin: 'Concentra i premi su volumi multipli invece di tante micro-operazioni.',
      },
      {
        t: 'Privilegi su novità e servizi tecnici',
        how: 'I più attivi hanno priorità su nuovi modelli e taglie richieste, incordatura o manutenzione agevolata, inviti a test prodotto e sessioni dedicate.',
        why: 'Premia passione e competenza senza svalutare il listino.',
        margin: 'Valorizza consulenza, assistenza e magazzino invece di tagliare i prezzi.',
      },
    ],
    beta: {
      rule: 'L’amico acquista per almeno X € = €15 di credito per te sul prossimo acquisto.',
      note: 'Chi sta al banco la spiega in poche parole al momento del pagamento.',
      measure: 'Quante persone entrano dal link, lo scontrino medio generato, l’incidenza dei premi sul margine lordo.',
    },
  },
  {
    id: 'palestra',
    label: 'Palestre e fitness',
    short: 'Fitness',
    lead: 'Rinnovi e permanenza nel tempo sono il cuore del valore di un iscritto. Legare il passaparola tracciato ai rinnovi trasforma gli iscritti più affezionati in promotori costanti: meno abbandoni e un costo di acquisizione più basso della pubblicità locale.',
    mechanics: [
      {
        t: 'Sconto a scalini sul rinnovo',
        how: 'Lo sconto scatta solo quando l’amico completa l’iscrizione: 1 iscritto = −15% sul rinnovo, 2 = −35%, 3 = un mese gratis o voucher equivalente.',
        why: 'Lega il beneficio alla scadenza: per goderne, l’iscritto rinnova.',
        margin: 'Nessuna uscita di cassa, e solo su nuovi abbonamenti effettivi.',
      },
      {
        t: 'Giorni extra al rinnovo',
        how: 'Al posto dello sconto, +10 o +15 giorni di abbonamento per ogni nuova iscrizione tracciata, oppure la quota precedente bloccata in caso di aumento.',
        why: 'Allunga la vita dell’iscritto e rafforza l’abitudine ad allenarsi.',
        margin: 'Costo marginale quasi nullo, soprattutto quando la sala non è piena.',
      },
      {
        t: 'Doppia ricompensa a step',
        how: 'L’amico riceve un vantaggio d’ingresso (iscrizione azzerata, valutazione iniziale, prima settimana agevolata); l’Ambassador ottiene il premio quando il nuovo iscritto rinnova il primo mese, non al click o alla prova.',
        why: 'Filtra i cacciatori di omaggi e premia chi resta davvero.',
        margin: 'Niente premi su contatti che abbandonano subito.',
      },
      {
        t: 'Pacchetto rinnovo con servizi interni',
        how: 'Raggiunta una soglia di segnalazioni convertite, il rinnovo sblocca una seduta di personal training o small group, una consulenza nutrizionale o posturale, ingressi ospite.',
        why: 'Aumenta il valore percepito del rinnovo senza abbassare il prezzo dell’abbonamento.',
        margin: 'Usa servizi e spazi che ci sono già e apre al cross-selling.',
      },
    ],
    beta: {
      rule: '1 nuovo abbonamento attivato = +15 giorni sul tuo prossimo rinnovo.',
      note: 'Una sola regola per i primi 60–90 giorni, per non confondere gli iscritti.',
      measure: 'Quanti rinnovi vengono anticipati o confermati grazie al beneficio, rispetto al costo del premio.',
    },
  },
  {
    id: 'ristorante',
    label: 'Ristoranti e pizzerie',
    short: 'Ristorazione',
    lead: 'Dal cliente abituale alla tavolata per le occasioni speciali: il passaparola strutturato trasforma i clienti soddisfatti in Ambassador che portano nuovi tavoli, soprattutto nelle serate più tranquille, senza svuotare i margini di food cost e servizio.',
    mechanics: [
      {
        t: 'Credito sul prossimo conto',
        how: 'Il credito matura solo quando il tavolo segnalato paga un conto effettivo sopra soglia: 1 nuovo tavolo = €10–15 sul prossimo conto, oppure pizza, dolce o calice omaggio.',
        why: 'L’Ambassador torna a cena per riscattarlo, spesso con altri ospiti.',
        margin: 'Scatta su scontrini incassati e si può vincolare a dolci, caffè e bevande invece che a piatti ad alto food cost.',
      },
      {
        t: 'Benvenuto all’ospite, bonus all’Ambassador',
        how: 'Chi arriva dal link riceve un antipasto, un dolce o un calice di benvenuto su una cena completa; l’Ambassador riceve il credito dopo che il nuovo ospite ha saldato.',
        why: 'Toglie l’esitazione davanti a un locale nuovo: il consiglio di un amico convince più di un’inserzione.',
        margin: 'Nessun costo su prenotazioni disdette o tavoli fantasma.',
      },
      {
        t: 'Riempi sala nei giorni feriali',
        how: 'Il credito si riscatta, o vale di più, in giorni e fasce scelte: dal martedì al giovedì, o a pranzo, quando ci sono tavoli liberi.',
        why: 'Il weekend è già pieno: spostare i riscatti in settimana alza il fatturato senza ingorghi in cucina.',
        margin: 'Valorizza la capacità inutilizzata senza togliere coperti a prezzo pieno.',
      },
      {
        t: 'Tavolata a soglia',
        how: 'Chi porta colleghi, squadre o comitive matura un bonus cumulativo: 3 nuovi tavoli in un mese = sconto dedicato o cena offerta entro una soglia.',
        why: 'Al ristorante si consuma in gruppo, e chi organizza le uscite è un promotore naturale.',
        margin: 'Premia solo volumi incrementali verificati, con una gestione semplice.',
      },
    ],
    beta: {
      rule: 'Porta un amico a cena: per lui un dolce di benvenuto, per te €10 di credito sul prossimo conto.',
      note: 'Con un QR code al tavolo o a fine conto, collegato al link personale.',
      measure: 'Quanti nuovi coperti arrivano dalle segnalazioni, in quali giorni si spendono i crediti, quanto pesano i premi sugli scontrini.',
    },
  },
];

// Il principio comune ai quattro settori
export const COMMON = 'In ogni settore il premio matura solo su un’azione completata: ordine pagato, seduta effettuata, abbonamento attivato o rinnovato.';
