export const LEVELS = [
  { name: 'Bronzo', min: 0 },
  { name: 'Argento', min: 3 },
  { name: 'Oro', min: 10 },
  { name: 'Diamante', min: 25 },
];

/** Livello ambassador dalle conversioni confermate. progress = 0..1 verso il prossimo livello. */
export function levelFor(conversions) {
  let i = 0;
  while (i + 1 < LEVELS.length && conversions >= LEVELS[i + 1].min) i++;
  const cur = LEVELS[i];
  const next = LEVELS[i + 1] || null;
  const progress = next ? (conversions - cur.min) / (next.min - cur.min) : 1;
  return { name: cur.name, index: i, next: next?.name ?? null, toNext: next ? next.min - conversions : 0, progress };
}

export function badgesFor({ clicks = 0, leads = 0, conversions = 0, podium = false }) {
  return [
    { id: 'first-click', name: 'Prima scintilla', desc: 'Il tuo link ha ricevuto il primo click', earned: clicks >= 1 },
    { id: 'first-conv', name: 'Primo amico', desc: 'Prima conversione confermata', earned: conversions >= 1 },
    { id: 'five-conv', name: 'Cerchia', desc: '5 amici diventati clienti', earned: conversions >= 5 },
    { id: 'hundred-clicks', name: 'Megafono', desc: '100 click sul tuo link', earned: clicks >= 100 },
    { id: 'ten-leads', name: 'Calamita', desc: '10 prenotazioni dal tuo link', earned: leads >= 10 },
    { id: 'lvl-argento', name: 'Argento', desc: 'Hai raggiunto il livello Argento', earned: conversions >= LEVELS[1].min },
    { id: 'lvl-oro', name: 'Oro', desc: 'Hai raggiunto il livello Oro', earned: conversions >= LEVELS[2].min },
    { id: 'podium', name: 'Sul podio', desc: 'Tra i primi 3 della classifica del mese', earned: podium },
  ];
}
