// Generatore di contenuti: testo del post + testi per la grafica.
// Con ANTHROPIC_API_KEY usa Claude (output JSON vincolato da schema); senza chiave produce bozze da
// template, così la demo funziona sempre. La grafica vera e propria è disegnata nel browser
// (web/src/app/graphics.js) a partire dal campo `graphic`.
import Anthropic from '@anthropic-ai/sdk';

const euro = (c) => `€${(c / 100).toLocaleString('it-IT', { maximumFractionDigits: 0 })}`;
const MOODS = ['caldo', 'fresco', 'elegante', 'energico'];

const OPENERS = {
  caldo: ['Sai qual è la cosa più bella del nostro lavoro?', 'Ci sono clienti che diventano famiglia.', 'Il miglior complimento? Quando ci consigli a chi vuoi bene.'],
  professionale: ['Qualità certificata dai nostri clienti.', 'Risultati che parlano da soli.', 'La fiducia si costruisce un cliente alla volta.'],
  ironico: ['Spoiler: i tuoi amici ti ringrazieranno.', 'Avvertenza: crea dipendenza (da bellezza).', 'Condividere è gratis. Anzi, ti paghiamo noi.'],
};
const HEADLINES = {
  caldo: ['Porta chi ami', 'Un regalo da condividere', 'Più bello in due'],
  professionale: ['Consigliato da chi ci conosce', 'La qualità si passa parola', 'Scelto dai nostri clienti'],
  ironico: ['Gli amici veri condividono', 'Spoiler: ti ringrazieranno', 'Condividi. Guadagni. Ripeti.'],
};

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function templateDraft({ topic, channel, tone, business, campaign }) {
  const pickOne = (a) => a[Math.floor(Math.random() * a.length)];
  const open = pickOne(OPENERS[tone] || OPENERS.caldo);
  const reward = euro(campaign?.reward_cents ?? 2000);
  const discount = campaign?.discount_pct ?? 15;
  const tags = ['#passaparola', `#${business.slug.replace(/-/g, '')}`, `#${topic.split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g, '')}`];
  const bodies = {
    instagram: `${open}\n\nQuesto mese da ${business.name} parliamo di ${topic}. ✨\n\nHai un'amica che se lo merita? Condividi il tuo link personale: lei riceve il ${discount}% di sconto sul primo appuntamento, tu ${reward} di credito da spendere qui.\n\n${tags.join(' ')}`,
    facebook: `${open}\n\n${cap(topic)}: ecco perché i nostri clienti ce lo chiedono sempre di più. Da ${business.name} lo facciamo con cura, senza fretta.\n\n👉 Porta un amico con il tuo link Biboost: ${discount}% di sconto per lui, ${reward} di credito per te.`,
    blog: `# ${cap(topic)}: la guida di ${business.name}\n\n${open}\n\n## Perché se ne parla\nUn'introduzione chiara al tema, con i dubbi più frequenti dei nostri clienti.\n\n## Come lo facciamo noi\nIl nostro metodo in 3 passaggi, con tempi e risultati attesi.\n\n## Prova con un amico\nI clienti che ci consigliano ricevono ${reward} di credito; chi arriva con il loro link ha il ${discount}% di sconto.`,
    whatsapp: `Ciao! 😊 Da ${business.name} stiamo proponendo ${topic}. Se conosci qualcuno a cui potrebbe piacere, giragli il tuo link: avrà il ${discount}% di sconto e tu ${reward} di credito.`,
    newsletter: `Oggetto: ${topic} — e un regalo per chi porti con te\n\n${open}\n\nQuesto mese ${business.name} dedica spazio a ${topic}. In fondo trovi il tuo link personale: ogni amico che prenota ti fa guadagnare ${reward}.`,
  };
  return {
    channel, tone, source: 'template',
    text: bodies[channel] || bodies.instagram,
    hashtags: tags,
    graphic: {
      headline: pickOne(HEADLINES[tone] || HEADLINES.caldo),
      subline: `${cap(topic)} da ${business.name}`,
      cta: 'Prenota con il link',
      badge: `-${discount}%`,
      mood: tone === 'professionale' ? 'elegante' : tone === 'ironico' ? 'energico' : 'caldo',
    },
  };
}

// Schema dell'output: Claude è vincolato a restituire esattamente questi campi
const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['text', 'hashtags', 'graphic'],
  properties: {
    text: { type: 'string', description: 'Il testo completo per il canale, pronto da pubblicare.' },
    hashtags: { type: 'array', items: { type: 'string' }, description: 'Da 3 a 6 hashtag pertinenti, con #. Vuoto per blog, newsletter e WhatsApp.' },
    graphic: {
      type: 'object',
      additionalProperties: false,
      required: ['headline', 'subline', 'cta', 'badge', 'mood'],
      properties: {
        headline: { type: 'string', description: 'Titolo della grafica: massimo 5 parole, d’impatto.' },
        subline: { type: 'string', description: 'Sottotitolo della grafica: massimo 12 parole.' },
        cta: { type: 'string', description: 'Invito all’azione: massimo 4 parole.' },
        badge: { type: 'string', description: 'Etichetta brevissima per il bollino, es. "-15%" o "Regalo".' },
        mood: { type: 'string', enum: MOODS, description: 'Atmosfera visiva della grafica.' },
      },
    },
  },
};

const CHANNEL_HINT = {
  instagram: 'post Instagram (max 120 parole, emoji con misura, hashtag a parte)',
  facebook: 'post Facebook (max 120 parole)',
  blog: 'articolo di blog in Markdown con titolo e 3 sezioni (300-450 parole)',
  whatsapp: 'messaggio WhatsApp breve e personale (max 60 parole)',
  newsletter: 'newsletter con riga "Oggetto:" iniziale (max 200 parole)',
};

let client = null;
const getClient = () => (client ??= new Anthropic()); // legge ANTHROPIC_API_KEY dall'ambiente

export const aiConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY);

export async function generateContent(input) {
  if (!aiConfigured()) return templateDraft(input);
  const { topic, channel, tone, business, campaign } = input;
  try {
    const response = await getClient().beta.messages.create({
      model: process.env.ANTHROPIC_MODEL || 'claude-opus-5-5',
      max_tokens: 4000,
      // se il modello declina, l'API ripete la richiesta sul modello di riserva adatto
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      system: 'Sei il copywriter di Biboost, piattaforma di passaparola per PMI italiane. Scrivi in italiano naturale, concreto, mai da agenzia: niente superlativi vuoti, niente promesse sanitarie o di risultato. Ogni contenuto chiude invitando a condividere il link personale del programma Ambassador.',
      messages: [{
        role: 'user',
        content: `Attività: ${business.name} (${business.sector || 'PMI'}).\nCanale: ${CHANNEL_HINT[channel] || channel}.\nTono: ${tone}.\nArgomento: ${topic}.\nRegole del passaparola: l'amico riceve il ${campaign.discount_pct}% di sconto sul primo servizio, chi consiglia riceve ${euro(campaign.reward_cents)} di credito spendibile solo qui.\nScrivi anche i testi per una grafica social coordinata.`,
      }],
    });
    if (response.stop_reason === 'refusal') throw new Error('refusal');
    const block = response.content.find((b) => b.type === 'text');
    const out = JSON.parse(block?.text || '{}');
    if (!out.text || !out.graphic) throw new Error('risposta incompleta');
    if (!MOODS.includes(out.graphic.mood)) out.graphic.mood = 'caldo';
    return { channel, tone, source: 'ai', text: out.text.trim(), hashtags: out.hashtags || [], graphic: out.graphic };
  } catch (e) {
    console.error('[content] AI non disponibile, uso il template:', e.message);
    return templateDraft(input);
  }
}
