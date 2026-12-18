// Generatore di contenuti: testo del post + testi per la grafica.
// Con ANTHROPIC_API_KEY usa Claude (output JSON vincolato da schema). Senza chiave usa Pollinations,
// gratuito e senza registrazione (testo e immagini, con limiti di frequenza). Se anche quello non
// risponde produce bozze da template, così la demo funziona sempre. La grafica vera e propria è disegnata nel browser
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
// Senza argomenti l'SDK legge ANTHROPIC_API_KEY o ANTHROPIC_AUTH_TOKEN dall'ambiente (anche da server/.env)
const getClient = () => (client ??= new Anthropic());
const MODEL = () => process.env.ANTHROPIC_MODEL || 'claude-opus-5-5';

const hasClaude = () => Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
// AI_FREE=off spegne il motore gratuito (es. in produzione se non si vuole dipendere da un servizio terzo)
const freeOn = () => process.env.AI_FREE !== 'off';
/** Motore in uso: 'claude' (a pagamento), 'free' (Pollinations) o null */
export const aiProvider = () => (hasClaude() ? 'claude' : freeOn() ? 'free' : null);
export const aiConfigured = () => aiProvider() !== null;

// ── Motore gratuito: Pollinations (https://pollinations.ai) ───────────────────
// Anonimo: circa un testo ogni 45 s per IP e immagini con il loro marchio in basso.
// Con un token gratuito (POLLINATIONS_TOKEN, da enter.pollinations.ai) i limiti si alzano e il marchio sparisce.
const pollHeaders = () => (process.env.POLLINATIONS_TOKEN ? { authorization: `Bearer ${process.env.POLLINATIONS_TOKEN}` } : {});
class FreeError extends Error { constructor(reason, msg) { super(msg || reason); this.reason = reason; } }
// Il servizio gratuito ha due intoppi tipici: 402 "Retry after Ns" quando si supera la quota per IP
// (condivisa tra testo e immagini) e 502/503 quando è carico. In entrambi i casi aspetta e riprova una volta.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function fetchRetry(url, init) {
  const res = await fetch(url, init);
  if (res.status === 402 || res.status === 429) {
    const body = await res.clone().text().catch(() => '');
    const secs = Number(/retry after (\d+)\s*s/i.exec(body)?.[1] ?? res.headers.get('retry-after') ?? NaN);
    if (!Number.isFinite(secs) || secs > 50) return res;
    await sleep((secs + 1) * 1000);
    return fetch(url, init);
  }
  if (res.status < 502 || res.status > 504) return res;
  await sleep(4000);
  return fetch(url, init);
}
const freeReason = (status) => (status === 402 || status === 429 ? 'free_limit' : 'api_error');

async function freeContent({ topic, channel, tone, business, campaign }) {
  const res = await fetchRetry('https://text.pollinations.ai/', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...pollHeaders() },
    signal: AbortSignal.timeout(60_000),
    body: JSON.stringify({
      model: 'openai',
      jsonMode: true,
      seed: Math.floor(Math.random() * 1e9), // richieste uguali altrimenti tornano dalla cache identiche
      private: true, // non finisce nel feed pubblico di Pollinations
      messages: [
        { role: 'system', content: 'Sei il copywriter di Biboost, piattaforma di passaparola per PMI italiane. Scrivi in italiano corretto e naturale, concreto, mai da agenzia: niente superlativi vuoti, niente promesse sanitarie o di risultato, niente grassetto Markdown nei post social. Ogni contenuto chiude invitando a condividere il link personale del programma Ambassador. Rispondi SOLO con un oggetto JSON con le chiavi: "text" (stringa, il testo completo per il canale, senza hashtag dentro), "hashtags" (da 3 a 6 hashtag in italiano con #; array vuoto per blog, newsletter e WhatsApp), "graphic" (oggetto con "headline" max 5 parole, "subline" max 12 parole, "cta" max 4 parole, "badge" brevissimo tipo "-15%", "mood" uno tra caldo, fresco, elegante, energico).' },
        { role: 'user', content: `Attività: ${business.name} (${business.sector || 'PMI'}).\nCanale: ${CHANNEL_HINT[channel] || channel}.\nTono: ${tone}.\nArgomento: ${topic}.\nRegole del passaparola: l'amico riceve il ${campaign.discount_pct}% di sconto sul primo servizio, chi consiglia riceve ${euro(campaign.reward_cents)} di credito spendibile solo qui (chi consiglia NON riceve lo sconto).` },
      ],
    }),
  });
  const raw = await res.text();
  if (!res.ok) throw new FreeError(freeReason(res.status), `HTTP ${res.status} ${raw.slice(0, 120)}`);
  const out = JSON.parse(raw.trim().replace(/^```(?:json)?\s*/, '').replace(/\s*```$/, ''));
  if (typeof out.text !== 'string' || !out.text.trim() || !out.graphic || typeof out.graphic !== 'object') throw new FreeError('api_error', 'risposta incompleta');
  const g = out.graphic;
  const str = (v, fb, max) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : fb);
  return {
    channel, tone, source: 'ai', provider: 'free',
    text: out.text.trim(),
    hashtags: Array.isArray(out.hashtags) ? out.hashtags.filter((h) => typeof h === 'string').slice(0, 6) : [],
    graphic: {
      headline: str(g.headline, cap(topic), 60),
      subline: str(g.subline, `${cap(topic)} da ${business.name}`, 110),
      cta: str(g.cta, 'Prenota con il link', 40),
      badge: str(g.badge, `-${campaign.discount_pct}%`, 16),
      mood: MOODS.includes(g.mood) ? g.mood : 'caldo',
    },
  };
}

const FREE_STYLE = {
  caldo: 'warm peach, coral and cream palette',
  fresco: 'fresh snow white, powder blue and navy palette',
  elegante: 'elegant navy, deep blue and soft gold palette',
  energico: 'vibrant coral, navy and sunny yellow palette',
};

async function freeImage({ prompt, palette, business }) {
  const text = `${prompt}, for ${business.sector || 'a small business'}, modern flat illustration, soft shapes, ${FREE_STYLE[palette] || FREE_STYLE.caldo}, clean composition, no text, no letters, no logos`;
  const q = new URLSearchParams({ width: '1024', height: '1024', seed: String(Math.floor(Math.random() * 1e9)), nologo: 'true', private: 'true', safe: 'true' });
  const res = await fetchRetry(`https://image.pollinations.ai/prompt/${encodeURIComponent(text)}?${q}`, { headers: pollHeaders(), signal: AbortSignal.timeout(150_000) });
  const type = res.headers.get('content-type') || '';
  if (!res.ok || !/^image\/(jpeg|png|webp)/.test(type)) throw new FreeError(freeReason(res.status), `HTTP ${res.status} ${type}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 2000 || buf.length > 8_000_000) throw new FreeError('api_error', `immagine di ${buf.length} byte`);
  return { source: 'ai', provider: 'free', image: `data:${type.split(';')[0]};base64,${buf.toString('base64')}`, alt: String(prompt).slice(0, 200) };
}

/** Traduce un errore dell'SDK in un motivo che la UI sa spiegare */
function reasonOf(e) {
  if (e instanceof Anthropic.AuthenticationError) return 'auth';
  if (e instanceof Anthropic.PermissionDeniedError) return 'permission';
  if (e instanceof Anthropic.RateLimitError) return 'rate_limit';
  if (e instanceof Anthropic.BadRequestError) return 'bad_request';
  if (e instanceof Anthropic.APIConnectionError) return 'network';
  if (e instanceof Anthropic.APIError) return 'api_error';
  if (e instanceof FreeError) return e.reason;
  if (e?.name === 'TimeoutError' || e?.name === 'AbortError') return 'timeout';
  if (e instanceof TypeError && /fetch/i.test(e.message)) return 'network';
  if (e instanceof SyntaxError) return 'api_error';
  return e?.message === 'refusal' ? 'refusal' : 'error';
}

export async function generateContent(input) {
  const provider = aiProvider();
  if (!provider) return { ...templateDraft(input), reason: 'not_configured' };
  if (provider === 'free') {
    try { return await freeContent(input); } catch (e) {
      const reason = reasonOf(e);
      console.error(`[content] AI gratuita non disponibile (${reason}), uso il template:`, e.message);
      return { ...templateDraft(input), reason };
    }
  }
  const { topic, channel, tone, business, campaign } = input;
  try {
    const response = await getClient().beta.messages.create({
      model: MODEL(),
      max_tokens: 16000,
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
    const reason = reasonOf(e);
    console.error(`[content] AI non disponibile (${reason}), uso il template:`, e.message);
    return { ...templateDraft(input), reason };
  }
}

// ── Immagine AI: Claude disegna un'illustrazione vettoriale (SVG) ─────────────
const PALETTE_HINT = {
  caldo: 'pompelmo #f25c4f, pesca #ffb1a6, crema #fff4ef, navy #13254a per i dettagli',
  fresco: 'neve #f5f7fb, azzurro polvere #8a9bc0, navy #13254a, tocchi di pompelmo #f25c4f',
  elegante: 'navy #13254a, blu #3d5a99, neve #f5f7fb, oro tenue #e9c46a',
  energico: 'pompelmo #f25c4f, navy #13254a, giallo #f5c26b, bianco',
};
const IMAGE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['svg', 'alt'],
  properties: {
    svg: { type: 'string', description: 'Un unico documento SVG completo, quadrato (viewBox="0 0 1000 1000"), solo forme vettoriali.' },
    alt: { type: 'string', description: 'Descrizione breve dell’immagine in italiano, per l’accessibilità.' },
  },
};

/** Lascia passare solo SVG statico: niente script, eventi, foreignObject, immagini o link esterni */
export function sanitizeSvg(raw) {
  if (typeof raw !== 'string' || raw.length > 400_000) return null;
  let s = raw.trim().replace(/^<\?xml[^>]*>\s*/i, '').replace(/^<!DOCTYPE[^>]*>\s*/i, '');
  if (!/^<svg[\s>]/i.test(s) || !/<\/svg>\s*$/i.test(s)) return null;
  s = s
    .replace(/<script[\s\S]*?<\/script\s*>/gi, '').replace(/<script[^>]*\/>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject\s*>/gi, '').replace(/<foreignObject[^>]*\/>/gi, '')
    .replace(/<image[\s\S]*?<\/image\s*>/gi, '').replace(/<image[^>]*\/?>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+(?:xlink:)?href\s*=\s*("(?!#)[^"]*"|'(?!#)[^']*')/gi, '')
    .replace(/@import[^;]*;?/gi, '')
    .replace(/url\(\s*(['"]?)(?!#)[^)]*\)/gi, 'none');
  if (!/xmlns=/.test(s.slice(0, 300))) s = s.replace(/^<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  return s;
}

export async function generateImage({ prompt, palette, business }) {
  const provider = aiProvider();
  if (!provider) return { source: 'none', reason: 'not_configured' };
  if (provider === 'free') {
    try { return await freeImage({ prompt, palette, business }); } catch (e) {
      const reason = reasonOf(e);
      console.error(`[content] immagine AI gratuita non riuscita (${reason}):`, e.message);
      return { source: 'none', reason };
    }
  }
  try {
    // L'SVG può essere lungo: streaming + messaggio finale, così non si va in timeout
    const response = await getClient().beta.messages.stream({
      model: MODEL(),
      max_tokens: 32000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: IMAGE_SCHEMA } },
      system: 'Sei un illustratore vettoriale. Disegni illustrazioni SVG piatte e moderne per i social di piccole attività italiane: forme morbide, composizione centrata con respiro ai bordi, poche tinte piene, qualche texture a pattern, niente testo né lettere nell’immagine, niente loghi di marchi reali, niente volti realistici (figure stilizzate sì).',
      messages: [{
        role: 'user',
        content: `Attività: ${business.name} (${business.sector || 'PMI'}).\nSoggetto dell'illustrazione: ${prompt}.\nPalette: ${PALETTE_HINT[palette] || PALETTE_HINT.caldo}.\nL'immagine finisce dentro una grafica social: tienila leggibile anche piccola. Restituisci l'SVG completo.`,
      }],
    }).finalMessage();
    if (response.stop_reason === 'refusal') throw new Error('refusal');
    const block = response.content.find((b) => b.type === 'text');
    const out = JSON.parse(block?.text || '{}');
    const svg = sanitizeSvg(out.svg);
    if (!svg) throw new Error('svg non valido');
    return { source: 'ai', svg, alt: String(out.alt || prompt).slice(0, 200) };
  } catch (e) {
    const reason = reasonOf(e);
    console.error(`[content] immagine AI non riuscita (${reason}):`, e.message);
    return { source: 'none', reason };
  }
}
