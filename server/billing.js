// Abbonamenti con Stripe Checkout (modalità test finché STRIPE_SECRET_KEY è una chiave sk_test_…).
// Niente SDK: chiamate REST con fetch e verifica della firma dei webhook fatta a mano.
import crypto from 'node:crypto';
import { HttpError } from './util.js';

export const PLANS = {
  starter: { name: 'Biboost Starter', cents: 9900 },
  professional: { name: 'Biboost Professional', cents: 19900 },
  allinone: { name: 'Biboost All-in-One', cents: 59900 },
};

export const stripeConfigured = () => Boolean(process.env.STRIPE_SECRET_KEY);
export const stripeTestMode = () => String(process.env.STRIPE_SECRET_KEY || '').startsWith('sk_test_');

/** Codifica un oggetto annidato come form Stripe: a[b][0][c]=... */
function form(obj, prefix = '', out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') form(v, key, out);
    else out.append(key, String(v));
  }
  return out;
}

async function stripe(method, path, body) {
  if (!stripeConfigured()) throw new HttpError(503, 'Pagamenti non ancora attivi su questa demo');
  const res = await fetch(`https://api.stripe.com/v1${path}`, {
    method,
    headers: { authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, 'content-type': 'application/x-www-form-urlencoded' },
    body: body ? form(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) {
    console.error('[stripe]', data.error?.message);
    throw new HttpError(502, 'Il servizio di pagamento non ha risposto, riprova');
  }
  return data;
}

export function createCheckout({ business, plan, baseUrl }) {
  const p = PLANS[plan];
  if (!p) throw new HttpError(400, 'Piano non valido');
  return stripe('POST', '/checkout/sessions', {
    mode: 'subscription',
    customer_email: business.stripe_customer_id ? undefined : business.email,
    customer: business.stripe_customer_id || undefined,
    client_reference_id: String(business.id),
    locale: 'it',
    allow_promotion_codes: 'true',
    line_items: [{ quantity: 1, price_data: { currency: 'eur', unit_amount: p.cents, recurring: { interval: 'month' }, product_data: { name: p.name } } }],
    metadata: { business_id: business.id, plan },
    subscription_data: { metadata: { business_id: business.id, plan } },
    success_url: `${baseUrl}/app/abbonamento?esito=ok&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${baseUrl}/app/abbonamento?esito=annullato`,
  });
}

export const getCheckout = (id) => stripe('GET', `/checkout/sessions/${encodeURIComponent(id)}`);
export const createPortal = ({ customer, baseUrl }) => stripe('POST', '/billing_portal/sessions', { customer, return_url: `${baseUrl}/app/abbonamento` });

/** Verifica l'header Stripe-Signature (t=…,v1=…) sul body grezzo */
export function verifyWebhook(rawBody, header, secret = process.env.STRIPE_WEBHOOK_SECRET, toleranceS = 300) {
  if (!secret) throw new HttpError(503, 'Webhook non configurato');
  const parts = Object.fromEntries(String(header || '').split(',').map((kv) => kv.split('=')).filter((x) => x.length === 2).map(([k, v]) => [k.trim(), v]));
  const sigs = String(header || '').split(',').filter((kv) => kv.trim().startsWith('v1=')).map((kv) => kv.trim().slice(3));
  const t = Number(parts.t);
  if (!t || !sigs.length) throw new HttpError(400, 'Firma mancante');
  if (Math.abs(Date.now() / 1000 - t) > toleranceS) throw new HttpError(400, 'Firma scaduta');
  const expected = crypto.createHmac('sha256', secret).update(`${t}.${rawBody}`).digest('hex');
  const ok = sigs.some((s) => s.length === expected.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(expected)));
  if (!ok) throw new HttpError(400, 'Firma non valida');
  return JSON.parse(rawBody);
}

/** Applica al DB lo stato di una sessione di checkout pagata */
export async function applyPaidCheckout(db, session) {
  const id = Number(session.metadata?.business_id || session.client_reference_id);
  const plan = session.metadata?.plan;
  if (!id || !PLANS[plan]) return null;
  if (session.payment_status !== 'paid' && session.status !== 'complete') return null;
  await db.prepare("UPDATE businesses SET plan = ?, subscription_status = 'active', stripe_customer_id = ?, stripe_subscription_id = ? WHERE id = ?")
    .run(plan, session.customer || null, session.subscription || null, id);
  return { id, plan };
}
