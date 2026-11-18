// Generatore di contenuti modulari. Se è presente ANTHROPIC_API_KEY usa Claude,
// altrimenti produce bozze da template (sempre funzionante offline).

const euro = (c) => `€${(c / 100).toLocaleString('it-IT', { maximumFractionDigits: 0 })}`;

const OPENERS = {
  caldo: ['Sai qual è la cosa più bella del nostro lavoro?', 'Ci sono clienti che diventano famiglia.', 'Il miglior complimento? Quando ci consigli a chi vuoi bene.'],
  professionale: ['Qualità certificata dai nostri clienti.', 'Risultati che parlano da soli.', 'La fiducia si costruisce un cliente alla volta.'],
  ironico: ['Spoiler: i tuoi amici ti ringrazieranno.', 'Avvertenza: crea dipendenza (da bellezza).', 'Condividere è gratis. Anzi, ti paghiamo noi.'],
};

function templateDraft({ topic, channel, tone, business, campaign }) {
  const pickOne = (a) => a[Math.floor(Math.random() * a.length)];
  const open = pickOne(OPENERS[tone] || OPENERS.caldo);
  const reward = euro(campaign?.reward_cents ?? 2000);
  const discount = campaign?.discount_pct ?? 15;
  const tags = ['#passaparola', `#${business.slug.replace(/-/g, '')}`, `#${topic.split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g, '')}`];
  const bodies = {
    instagram: `${open}\n\nQuesto mese da ${business.name} parliamo di ${topic}. ✨\n\nHai un'amica che se lo merita? Condividi il tuo link personale: lei riceve il ${discount}% di sconto sul primo appuntamento, tu ${reward} di credito da spendere qui.\n\n${tags.join(' ')}`,
    facebook: `${open}\n\n${topic}: ecco perché i nostri clienti ce lo chiedono sempre di più. Da ${business.name} lo facciamo con cura, senza fretta.\n\n👉 Porta un amico con il tuo link Biboost: ${discount}% di sconto per lui, ${reward} di credito per te.`,
    blog: `# ${topic.charAt(0).toUpperCase() + topic.slice(1)}: la guida di ${business.name}\n\n${open}\n\n## Perché se ne parla\nUn'introduzione chiara al tema, con i dubbi più frequenti dei nostri clienti.\n\n## Come lo facciamo noi\nIl nostro metodo in 3 passaggi, con tempi e risultati attesi.\n\n## Prova con un amico\nI clienti che ci consigliano ricevono ${reward} di credito; chi arriva con il loro link ha il ${discount}% di sconto.`,
    whatsapp: `Ciao! 😊 Da ${business.name} stiamo proponendo ${topic}. Se conosci qualcuno a cui potrebbe piacere, giragli il tuo link: avrà il ${discount}% di sconto e tu ${reward} di credito.`,
    newsletter: `Oggetto: ${topic} — e un regalo per chi porti con te\n\n${open}\n\nQuesto mese ${business.name} dedica spazio a ${topic}. In fondo trovi il tuo link personale: ogni amico che prenota ti fa guadagnare ${reward}.`,
  };
  return { channel, tone, text: bodies[channel] || bodies.instagram, hashtags: tags, source: 'template' };
}

export async function generateContent(input) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return templateDraft(input);
  try {
    const { topic, channel, tone, business, campaign } = input;
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
        max_tokens: 700,
        messages: [{
          role: 'user',
          content: `Scrivi in italiano un contenuto per ${channel} con tono ${tone} per l'attività "${business.name}" (${business.sector || 'PMI'}) sull'argomento: ${topic}. Chiudi invitando a condividere il link passaparola: l'amico riceve il ${campaign.discount_pct}% di sconto, chi consiglia ${euro(campaign.reward_cents)} di credito. Solo il testo finale.`,
        }],
      }),
    });
    if (!res.ok) throw new Error(`AI ${res.status}`);
    const data = await res.json();
    return { channel, tone, text: data.content?.[0]?.text?.trim() || '', hashtags: [], source: 'ai' };
  } catch {
    return templateDraft(input);
  }
}
