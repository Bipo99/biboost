import { waitUntil } from '@vercel/functions';
// Email transazionali via Resend (https://resend.com). Senza RESEND_API_KEY le email vengono solo
// scritte nel log: il sito funziona lo stesso. L'invio non blocca mai la risposta HTTP.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function mailConfigured() { return Boolean(process.env.RESEND_API_KEY); }

export async function sendMail({ to, subject, html, replyTo }) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM || 'Biboost <onboarding@resend.dev>';
  if (!to) return { skipped: 'no-recipient' };
  if (!key) {
    console.log(`[mail] (non inviata, manca RESEND_API_KEY) a ${to}: ${subject}`);
    return { skipped: 'no-key' };
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from, to: [to], subject, html, ...(replyTo ? { reply_to: replyTo } : {}) }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text().catch(() => '')}`);
  return res.json();
}

/** Invio "spara e dimentica": logga l'errore ma non interrompe la richiesta */
export function sendLater(msg) {
  // Su Vercel la funzione può essere congelata appena parte la risposta: waitUntil la tiene viva finché l'email è partita
  waitUntil(sendMail(msg).catch((e) => console.error('[mail] invio fallito', e.message)));
}

// ── Layout comune: neve, navy, pompelmo ─────────────────────────────
function layout(title, body, cta) {
  return `<!doctype html><html lang="it"><body style="margin:0;background:#f5f7fb;font-family:Helvetica,Arial,sans-serif;color:#13254a">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
  <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:18px;overflow:hidden">
    <tr><td style="background:#13254a;padding:22px 28px;color:#f5f7fb;font-weight:800;letter-spacing:2px;font-size:16px">BIBOOST</td></tr>
    <tr><td style="padding:30px 28px 8px"><h1 style="margin:0 0 14px;font-size:26px;line-height:1.15">${title}</h1>${body}</td></tr>
    ${cta ? `<tr><td style="padding:10px 28px 30px"><a href="${esc(cta.href)}" style="display:inline-block;background:#f25c4f;color:#13254a;text-decoration:none;font-weight:700;padding:14px 24px;border-radius:999px">${esc(cta.label)}</a></td></tr>` : ''}
    <tr><td style="padding:18px 28px;background:#f5f7fb;font-size:12px;color:#5c6a86">Biboost · Chi ti ama ti fa crescere.</td></tr>
  </table></td></tr></table></body></html>`;
}
const p = (t) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#3b4b6b">${t}</p>`;
const row = (k, v) => (v ? `<tr><td style="padding:6px 0;color:#5c6a86;font-size:14px;width:120px">${esc(k)}</td><td style="padding:6px 0;font-size:14px;font-weight:600">${esc(v)}</td></tr>` : '');
const PLAN = { starter: 'Starter · €99', professional: 'Professional · €199', allinone: 'All-in-One · €599', investitore: 'Investitore' };

export const mails = {
  demoRequestToOwner: (d, base) => ({
    to: process.env.NOTIFY_EMAIL,
    replyTo: d.email,
    subject: `Nuova richiesta demo: ${d.name}${d.company ? ` · ${d.company}` : ''}`,
    html: layout('Nuova richiesta demo', `<table role="presentation" cellpadding="0" cellspacing="0">${row('Nome', d.name)}${row('Azienda', d.company)}${row('Email', d.email)}${row('Telefono', d.phone)}${row('Interesse', PLAN[d.plan] || d.plan)}</table>${d.message ? p(`<br>${esc(d.message)}`) : ''}`, { href: `${base}/admin`, label: 'Apri il pannello' }),
  }),
  demoRequestToClient: (d, base) => ({
    to: d.email,
    subject: 'Abbiamo ricevuto la tua richiesta · Biboost',
    html: layout(`Grazie, ${esc(d.name.split(' ')[0])}!`, p('Ti ricontattiamo entro 24 ore lavorative per mostrarti Biboost dal vivo.') + p('Nel frattempo puoi già provare la piattaforma con una demo personale, piena di dati reali di un centro estetico.'), { href: `${base}/demo`, label: 'Prova la demo' }),
  }),
  newLeadToBusiness: (biz, lead, ambassadorName, base) => ({
    to: biz.email,
    subject: `Nuova prenotazione dal passaparola: ${lead.name}`,
    html: layout('Un nuovo cliente ti ha trovato', p(`<b>${esc(lead.name)}</b> ha prenotato grazie al consiglio di <b>${esc(ambassadorName)}</b>.`) + `<table role="presentation" cellpadding="0" cellspacing="0">${row('Servizio', lead.service)}${row('Telefono', lead.phone)}${row('Email', lead.email)}</table>`, { href: `${base}/app/prenotazioni`, label: 'Gestisci la prenotazione' }),
  }),
  welcome: (biz, base) => ({
    to: biz.email,
    subject: 'Benvenuto in Biboost',
    html: layout(`Benvenuto, ${esc(biz.name)}`, p('Il tuo account è pronto. Aggiungi i primi clienti fedeli come Ambassador: ognuno riceve il suo link personale da condividere.'), { href: `${base}/app/ambassador`, label: 'Aggiungi i primi Ambassador' }),
  }),
  customerReset: (c, url) => ({
    to: c.email,
    subject: 'Reimposta la tua password · Biboost',
    html: layout(`Ciao ${esc(c.name.split(' ')[0])}`, p('Hai chiesto di reimpostare la password della tua area clienti. Il link vale 2 ore.') + p('Se non sei stato tu, ignora questa email.'), { href: url, label: 'Scegli una nuova password' }),
  }),
  subscriptionActive: (biz, plan, base) => ({
    to: biz.email,
    subject: `Abbonamento ${PLAN[plan] || plan} attivo`,
    html: layout('Abbonamento attivo', p(`Il piano <b>${esc(PLAN[plan] || plan)}</b> è attivo. Grazie per aver scelto Biboost.`), { href: `${base}/app`, label: 'Vai alla dashboard' }),
  }),
};
