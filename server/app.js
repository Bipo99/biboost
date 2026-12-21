import express from 'express';
import compression from 'compression';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  verifyPassword, setSessionCookie, clearSessionCookie, requireBusiness, ipHash,
  checkAdminPassword, setAdminCookie, clearAdminCookie, requireAdmin,
  setCustomerCookie, clearCustomerCookie, requireCustomer,
} from './auth.js';
import * as C from './customers.js';
import { createSandbox, sandboxExpiry, resetPublicDemo, purgeSandboxes, SANDBOX_DOMAIN } from './demo.js';
import { sendLater, mails, mailConfigured } from './mailer.js';
import * as B from './billing.js';
import { HttpError, pick, rateLimit, trustedBaseUrl } from './util.js';
import * as E from './engine.js';
import { aiConfigured, aiProvider, generateContent, generateImage } from './content.js';

const wrap = (fn) => (req, res, next) => {
  try {
    const out = fn(req, res);
    if (out && typeof out.then === 'function') out.catch(next);
  } catch (e) { next(e); }
};

/**
 * db: il DB già aperto (openDb) oppure una Promise che lo restituisce (avvio a freddo su Vercel).
 * init: lavoro da fare una volta sola prima della prima richiesta (es. creare la demo pubblica).
 */
export function createApp({ db: dbOrPromise, init = null, limits = true } = {}) {
  if (!dbOrPromise) throw new Error('createApp: serve { db }');
  const app = express();
  let db = dbOrPromise.then ? null : dbOrPromise;
  let ready = null;
  const boot = () => (ready ||= (async () => {
    db = await dbOrPromise;
    if (init) await init(db);
  })().catch((e) => { ready = null; throw e; }));
  app.use((req, res, next) => { boot().then(() => next(), next); });
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(compression());
  const baseUrl = (req) => (process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');

  // Webhook Stripe: serve il body grezzo per verificare la firma, quindi va prima del parser JSON
  app.post('/api/stripe/webhook', express.raw({ type: '*/*', limit: '256kb' }), wrap(async (req, res) => {
    const event = B.verifyWebhook(req.body.toString('utf8'), req.headers['stripe-signature']);
    if (event.type === 'checkout.session.completed') {
      const done = await B.applyPaidCheckout(db, event.data.object);
      if (done) {
        const biz = await db.prepare('SELECT * FROM businesses WHERE id = ?').get(done.id);
        if (biz && !biz.demo_kind) sendLater(mails.subscriptionActive(biz, done.plan, baseUrl(req)));
      }
    } else if (event.type === 'customer.subscription.deleted') {
      await db.prepare("UPDATE businesses SET subscription_status = 'canceled' WHERE stripe_subscription_id = ?").run(event.data.object.id);
    }
    res.json({ received: true });
  }));

  app.use(express.json({ limit: '64kb' }));
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  const formLimit = limits ? rateLimit({ windowMs: 60_000, max: 15 }) : (q, s, n) => n();
  const demoLimit = limits ? rateLimit({ windowMs: 10 * 60_000, max: 8 }) : (q, s, n) => n();
  const authLimit = limits ? rateLimit({ windowMs: 15 * 60_000, max: 30 }) : (q, s, n) => n();
  const auth = (req, res, next) => requireBusiness(db)(req, res, next);
  const api = express.Router();

  api.get('/health', (req, res) => res.json({ ok: true }));

  // ── Auth PMI ─────────────────────────────────────────────
  api.post('/auth/register', authLimit, wrap(async (req, res) => {
    const d = pick(req.body, {
      name: { required: true, max: 80, label: 'Nome attività' },
      email: { required: true, email: true, lower: true, max: 120 },
      password: { required: true, min: 8, max: 128, label: 'Password' },
      sector: { max: 60 },
      plan: { oneOf: ['starter', 'professional', 'allinone'], default: 'professional' },
    });
    if (d.email.endsWith(`@${SANDBOX_DOMAIN}`)) throw new HttpError(400, 'Email non valida');
    const business = await E.registerBusiness(db, d);
    setSessionCookie(res, business.id);
    sendLater(mails.welcome(business, baseUrl(req)));
    res.status(201).json({ business });
  }));

  api.post('/auth/login', authLimit, wrap(async (req, res) => {
    const d = pick(req.body, { email: { required: true, lower: true }, password: { required: true } });
    const row = await db.prepare('SELECT * FROM businesses WHERE email = ?').get(d.email);
    if (!row || !verifyPassword(d.password, row.password_hash)) throw new HttpError(401, 'Email o password errati');
    setSessionCookie(res, row.id);
    const { password_hash, ...business } = row;
    res.json({ business });
  }));

  api.post('/auth/logout', (req, res) => { clearSessionCookie(res); res.json({ ok: true }); });
  api.get('/auth/me', auth, (req, res) => res.json({
    business: req.business,
    sandbox: req.business.demo_kind === 2 ? { expires_at: sandboxExpiry(req.business.created_at) } : null,
  }));

  // ── Demo personale: una copia privata di Beauty Star Center per ogni visitatore ──
  api.post('/demo/start', demoLimit, wrap(async (req, res) => {
    await purgeSandboxes(db); // pulizia delle sandbox scadute (su Vercel il cron è solo giornaliero)
    const business = await createSandbox(db);
    setSessionCookie(res, business.id);
    res.status(201).json({ business, sandbox: { expires_at: sandboxExpiry(business.created_at) } });
  }));

  // ── Abbonamento (Stripe Checkout) ────────────────────────
  const fullBiz = (id) => db.prepare('SELECT * FROM businesses WHERE id = ?').get(id);
  api.get('/billing', auth, wrap(async (req, res) => {
    const b = await fullBiz(req.business.id);
    res.json({
      plan: b.plan, status: b.subscription_status, has_portal: Boolean(b.stripe_customer_id),
      configured: B.stripeConfigured(), test_mode: B.stripeTestMode(),
      plans: Object.entries(B.PLANS).map(([id, p]) => ({ id, name: p.name, cents: p.cents })),
    });
  }));
  api.post('/billing/checkout', auth, wrap(async (req, res) => {
    const d = pick(req.body, { plan: { required: true, oneOf: Object.keys(B.PLANS), label: 'Piano' } });
    const session = await B.createCheckout({ business: await fullBiz(req.business.id), plan: d.plan, baseUrl: baseUrl(req) });
    res.json({ url: session.url });
  }));
  // Conferma al ritorno da Stripe: funziona anche senza webhook configurato
  api.get('/billing/confirm', auth, wrap(async (req, res) => {
    const id = String(req.query.session_id || '');
    if (!/^cs_[A-Za-z0-9_]+$/.test(id)) throw new HttpError(400, 'Sessione non valida');
    const session = await B.getCheckout(id);
    if (Number(session.metadata?.business_id) !== req.business.id) throw new HttpError(403, 'Sessione di un altro account');
    const done = await B.applyPaidCheckout(db, session);
    res.json({ ok: Boolean(done), plan: (await fullBiz(req.business.id)).plan });
  }));
  api.post('/billing/portal', auth, wrap(async (req, res) => {
    const b = await fullBiz(req.business.id);
    if (!b.stripe_customer_id) throw new HttpError(400, 'Nessun abbonamento da gestire');
    res.json({ url: (await B.createPortal({ customer: b.stripe_customer_id, baseUrl: baseUrl(req) })).url });
  }));

  // ── Area PMI ─────────────────────────────────────────────
  api.get('/stats', auth, wrap(async (req, res) => res.json(await E.stats(db, req.business.id))));
  api.get('/campaign', auth, wrap(async (req, res) => res.json(await E.activeCampaign(db, req.business.id))));
  api.put('/campaign', auth, wrap(async (req, res) => {
    const d = pick(req.body, {
      reward_cents: { type: 'int', required: true, min: 0, max: 100000, label: 'Ricompensa' },
      discount_pct: { type: 'int', required: true, min: 0, max: 90, label: 'Sconto' },
      headline: { max: 140 },
      leaderboard_on: { type: 'int', min: 0, max: 1 },
      monthly_prize: { max: 120 },
    });
    if (!('monthly_prize' in (req.body || {}))) delete d.monthly_prize;
    res.json(await E.updateCampaign(db, req.business.id, d));
  }));

  api.get('/ambassadors', auth, wrap(async (req, res) => res.json(await E.listAmbassadors(db, req.business.id))));
  api.post('/ambassadors', auth, wrap(async (req, res) => {
    const d = pick(req.body, {
      name: { required: true, max: 80, label: 'Nome' },
      email: { email: true, lower: true, max: 120 },
      phone: { max: 30 },
    });
    res.status(201).json(await E.createAmbassador(db, req.business.id, d));
  }));
  api.post('/ambassadors/:id/reset-link', auth, wrap(async (req, res) => {
    const t = await C.resetLinkFor(db, req.business.id, Number(req.params.id));
    res.json({ url: `${baseUrl(req)}/cliente/reset?t=${encodeURIComponent(t)}` });
  }));
  api.post('/ambassadors/:id/redeem', auth, wrap(async (req, res) => {
    const d = pick(req.body, { amount_cents: { type: 'int', required: true, min: 1, label: 'Importo' } });
    res.json(await E.redeem(db, req.business.id, Number(req.params.id), d.amount_cents));
  }));

  api.get('/leads', auth, wrap(async (req, res) => {
    const status = ['pending', 'converted', 'rejected'].includes(req.query.status) ? req.query.status : null;
    res.json(await E.listLeads(db, req.business.id, status));
  }));
  api.post('/leads/:id/convert', auth, wrap(async (req, res) => {
    const d = pick(req.body || {}, { amount_cents: { type: 'int', min: 0, max: 10_000_000, label: 'Importo' } });
    res.json(await E.convertLead(db, req.business.id, Number(req.params.id), d));
  }));
  api.post('/leads/:id/reject', auth, wrap(async (req, res) => res.json(await E.rejectLead(db, req.business.id, Number(req.params.id)))));

  api.post('/content/generate', auth, wrap(async (req, res) => {
    const d = pick(req.body, {
      topic: { required: true, max: 140, label: 'Argomento' },
      channel: { oneOf: ['instagram', 'facebook', 'blog', 'whatsapp', 'newsletter'], default: 'instagram' },
      tone: { oneOf: ['caldo', 'professionale', 'ironico'], default: 'caldo' },
    });
    res.json(await generateContent({ ...d, business: req.business, campaign: await E.activeCampaign(db, req.business.id) }));
  }));
  api.get('/content/status', auth, (req, res) => res.json({ ai: aiConfigured(), provider: aiProvider() }));
  // Illustrazione vettoriale disegnata da Claude; limite stretto perché ogni richiesta costa
  const imageLimit = limits ? rateLimit({ windowMs: 10 * 60_000, max: 12 }) : (q, s, n) => n();
  api.post('/content/image', auth, imageLimit, wrap(async (req, res) => {
    const d = pick(req.body, {
      prompt: { required: true, max: 200, label: 'Descrizione' },
      palette: { oneOf: ['caldo', 'fresco', 'elegante', 'energico'], default: 'caldo' },
    });
    res.json(await generateImage({ ...d, business: req.business }));
  }));

  // ── Link pubblico (landing dell'amico) ───────────────────
  api.get('/r/:slug/:code', wrap(async (req, res) => {
    const link = await E.resolveLink(db, req.params.slug, req.params.code);
    const fresh = await E.recordClick(db, link, { ipHash: ipHash(req.ip), ua: req.headers['user-agent'] });
    res.json({
      business: { name: link.business_name, slug: link.slug, sector: link.sector },
      ambassador: { first_name: link.ambassador_name.split(' ')[0] },
      offer: { discount_pct: link.campaign.discount_pct, headline: link.campaign.headline },
      counted: fresh,
    });
  }));
  api.post('/r/:slug/:code/lead', formLimit, wrap(async (req, res) => {
    const link = await E.resolveLink(db, req.params.slug, req.params.code);
    const d = pick(req.body, {
      name: { required: true, max: 80, label: 'Nome' },
      email: { email: true, lower: true, max: 120 },
      phone: { max: 30 },
      service: { max: 120 },
    });
    if (!d.email && !d.phone) throw new HttpError(400, 'Inserisci email o telefono');
    const lead = await E.createLead(db, link, d);
    const biz = await db.prepare('SELECT id, name, email, demo_kind FROM businesses WHERE slug = ?').get(link.slug);
    if (biz && !biz.demo_kind) sendLater(mails.newLeadToBusiness(biz, d, link.ambassador_name, baseUrl(req)));
    res.status(201).json(lead);
  }));

  // ── Portale ambassador ───────────────────────────────────
  api.get('/ambassador/:token', wrap(async (req, res) => res.json(await E.ambassadorPortal(db, req.params.token))));

  // ── Area clienti (ambassador con account) ──────────────
  const customer = (req, res, next) => requireCustomer(db)(req, res, next);
  const pw = { required: true, min: 8, max: 128, label: 'Password' };
  api.get('/join/:slug', wrap(async (req, res) => {
    const b = await db.prepare('SELECT id, name, slug, sector FROM businesses WHERE slug = ?').get(String(req.params.slug).toLowerCase());
    if (!b) throw new HttpError(404, 'Attività non trovata');
    const c = await E.activeCampaign(db, b.id);
    res.json({ business: { name: b.name, slug: b.slug, sector: b.sector }, campaign: { reward_cents: c?.reward_cents ?? 0, discount_pct: c?.discount_pct ?? 0, monthly_prize: c?.monthly_prize ?? null } });
  }));
  api.post('/cliente/register', authLimit, wrap(async (req, res) => {
    const d = pick(req.body, {
      name: { required: true, max: 80, label: 'Nome' },
      email: { required: true, email: true, lower: true, max: 120 },
      password: pw,
      token: { max: 64 },
      join: { max: 80 },
    });
    const c = await C.registerCustomer(db, d);
    setCustomerCookie(res, c.id);
    res.status(201).json({ customer: c });
  }));
  api.post('/cliente/login', authLimit, wrap(async (req, res) => {
    const d = pick(req.body, { email: { required: true, lower: true }, password: { required: true } });
    const c = await C.loginCustomer(db, d);
    setCustomerCookie(res, c.id);
    res.json({ customer: c });
  }));
  api.post('/cliente/logout', (req, res) => { clearCustomerCookie(res); res.json({ ok: true }); });
  api.get('/cliente/me', customer, wrap(async (req, res) => res.json(await C.customerOverview(db, req.customer.id))));
  // Stato della sessione cliente senza 401: le pagine pubbliche lo chiedono prima di caricare i dati
  api.get('/cliente/session', (req, res) => {
    let authed = false;
    customer(req, { status: () => ({ json: () => res.json({ authed }) }) }, (err) => {
      if (err) return res.json({ authed: false });
      authed = true;
      res.json({ authed });
    });
  });
  api.get('/cliente/board/:slug', customer, wrap(async (req, res) => res.json(await E.board(db, (await C.ambassadorFor(db, req.customer.id, req.params.slug)).id))));
  api.post('/cliente/join', customer, wrap(async (req, res) => {
    const d = pick(req.body, { slug: { required: true, max: 80 } });
    await C.joinBusiness(db, req.customer.id, d.slug);
    res.json({ ok: true, slug: d.slug.toLowerCase() });
  }));
  api.post('/cliente/claim', customer, wrap(async (req, res) => {
    const d = pick(req.body, { token: { required: true, max: 64 } });
    res.json(await C.claimToken(db, req.customer.id, d.token));
  }));
  api.post('/cliente/forgot', authLimit, wrap(async (req, res) => {
    const d = pick(req.body, { email: { required: true, lower: true, max: 120 } });
    const r = await C.startReset(db, d.email);
    const base = trustedBaseUrl(req);
    if (r && base) sendLater(mails.customerReset(r.customer, `${base}/cliente/reset?t=${encodeURIComponent(r.token)}`));
    else if (r) console.warn('[cliente] reset password non inviato: imposta PUBLIC_URL in produzione');
    res.json({ ok: true });
  }));
  api.post('/cliente/reset', authLimit, wrap(async (req, res) => {
    const d = pick(req.body, { t: { required: true, max: 80 }, password: pw });
    const c = await C.finishReset(db, d.t, d.password);
    setCustomerCookie(res, c.id);
    res.json({ customer: c });
  }));

  // ── Richiesta demo dal sito ──────────────────────────────
  api.post('/demo-requests', formLimit, wrap(async (req, res) => {
    const d = pick(req.body, {
      name: { required: true, max: 80, label: 'Nome' },
      company: { max: 120 },
      email: { required: true, email: true, lower: true, max: 120 },
      phone: { max: 30 },
      plan: { oneOf: ['starter', 'professional', 'allinone', 'investitore'] },
      message: { max: 2000 },
    });
    const r = await db.prepare('INSERT INTO demo_requests (name, company, email, phone, plan, message) VALUES (?,?,?,?,?,?)')
      .run(d.name, d.company, d.email, d.phone, d.plan, d.message);
    sendLater(mails.demoRequestToOwner(d, baseUrl(req)));
    sendLater(mails.demoRequestToClient(d, baseUrl(req)));
    res.status(201).json({ id: Number(r.lastInsertRowid) });
  }));

  // ── Pannello admin ───────────────────────────────────────
  api.post('/admin/login', authLimit, wrap((req, res) => {
    const ok = checkAdminPassword(req.body?.password || '');
    if (ok === null) throw new HttpError(503, 'Pannello admin non configurato: imposta ADMIN_PASSWORD');
    if (!ok) throw new HttpError(401, 'Password errata');
    setAdminCookie(res);
    res.json({ ok: true });
  }));
  api.post('/admin/logout', (req, res) => { clearAdminCookie(res); res.json({ ok: true }); });
  api.get('/admin/overview', requireAdmin, wrap(async (req, res) => {
    const one = async (sql, ...a) => (await db.prepare(sql).get(...a)).n;
    const weekAgo = new Date(Date.now() - 7 * 86400e3).toISOString();
    const [demoRequests, demoOpen, customers, subscribed, live, week, requests, list] = await Promise.all([
      one('SELECT COUNT(*) n FROM demo_requests'),
      one('SELECT COUNT(*) n FROM demo_requests WHERE handled = 0'),
      one('SELECT COUNT(*) n FROM businesses WHERE demo_kind = 0'),
      one("SELECT COUNT(*) n FROM businesses WHERE demo_kind = 0 AND subscription_status = 'active'"),
      one('SELECT COUNT(*) n FROM businesses WHERE demo_kind = 2'),
      one('SELECT COUNT(*) n FROM businesses WHERE demo_kind = 2 AND created_at > ?', weekAgo),
      db.prepare('SELECT * FROM demo_requests ORDER BY id DESC LIMIT 200').all(),
      db.prepare(`SELECT b.id, b.name, b.email, b.plan, b.sector, b.subscription_status, b.created_at,
        (SELECT COUNT(*) FROM ambassadors a WHERE a.business_id = b.id) AS ambassadors,
        (SELECT COUNT(*) FROM leads l JOIN ambassadors a ON a.id = l.ambassador_id WHERE a.business_id = b.id) AS leads
        FROM businesses b WHERE b.demo_kind = 0 ORDER BY b.id DESC LIMIT 200`).all(),
    ]);
    res.json({
      counts: {
        demo_requests: demoRequests, demo_requests_open: demoOpen, customers, subscribed,
        sandboxes_live: live, sandboxes_week: week,
      },
      demo_requests: requests,
      customers: list,
      config: { email: mailConfigured(), stripe: B.stripeConfigured(), stripe_test: B.stripeTestMode(), notify_email: Boolean(process.env.NOTIFY_EMAIL) },
    });
  }));
  api.post('/admin/demo-requests/:id/handled', requireAdmin, wrap(async (req, res) => {
    const handled = req.body?.handled === false ? 0 : 1;
    await db.prepare('UPDATE demo_requests SET handled = ? WHERE id = ?').run(handled, Number(req.params.id));
    res.json({ ok: true, handled: Boolean(handled) });
  }));
  api.get('/admin/demo-requests.csv', requireAdmin, wrap(async (req, res) => {
    const head = ['id', 'created_at', 'name', 'company', 'email', 'phone', 'plan', 'message', 'handled'];
    const rows = await db.prepare(`SELECT ${head.join(', ')} FROM demo_requests ORDER BY id`).all();
    const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [head.join(';'), ...rows.map((r) => head.map((k) => cell(r[k])).join(';'))].join('\r\n');
    res.setHeader('content-type', 'text/csv; charset=utf-8');
    res.setHeader('content-disposition', 'attachment; filename="richieste-demo.csv"');
    res.send(`﻿${csv}`);
  }));
  api.post('/admin/reset-demo', requireAdmin, wrap(async (req, res) => { await resetPublicDemo(db); res.json({ ok: true }); }));

  // Cron giornaliero di Vercel (vercel.json → crons): rigenera la demo pubblica e pulisce le sandbox scadute
  api.get('/cron/daily', wrap(async (req, res) => {
    const secret = process.env.CRON_SECRET;
    if (!secret || req.headers.authorization !== `Bearer ${secret}`) throw new HttpError(401, 'Non autorizzato');
    const purged = await purgeSandboxes(db);
    await resetPublicDemo(db);
    res.json({ ok: true, purged });
  }));
  // Stato della sessione admin senza errori in console: risponde sempre 200
  api.get('/admin/session', (req, res) => {
    let authed = false;
    requireAdmin(req, { status: () => ({ json: () => {} }) }, () => { authed = true; });
    res.json({ authed, configured: Boolean(process.env.ADMIN_PASSWORD) });
  });

  api.use((req, res) => res.status(404).json({ error: 'Endpoint non trovato' }));
  app.use('/api', api);

  // ── SEO: robots e sitemap ────────────────────────────────
  app.get('/robots.txt', (req, res) => {
    res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /app\nDisallow: /admin\nDisallow: /demo\nDisallow: /r/\nDisallow: /a/\nDisallow: /cliente\nDisallow: /api/\n\nSitemap: ${baseUrl(req)}/sitemap.xml\n`);
  });
  app.get('/sitemap.xml', (req, res) => {
    const day = new Date().toISOString().slice(0, 10);
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${baseUrl(req)}/</loc><lastmod>${day}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>\n</urlset>\n`);
  });

  // Produzione: serve la build del frontend.
  // La pagina HTML (shell) è in web/build-shell/index.html, FUORI da web/dist: così su Vercel nessun file
  // statico risponde a "/" e ogni pagina passa da qui (URL del sito nei meta, stato 404 vero, noindex).
  const webDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../web');
  const dist = path.join(webDir, 'dist');
  const shellPath = [path.join(webDir, 'build-shell/index.html'), path.join(dist, 'index.html')].find((f) => fs.existsSync(f));
  if (fs.existsSync(path.join(dist, 'assets'))) {
    // file con hash nel nome: cache lunga e immutabile; il resto: breve
    app.use('/assets', express.static(path.join(dist, 'assets'), { maxAge: '1y', immutable: true, index: false }));
    app.use(express.static(dist, { maxAge: '1d', index: false }));
  }
  // un file di una build precedente non deve mai ricevere la pagina HTML (errore MIME e schermo bianco)
  app.use('/assets', (req, res) => res.status(404).type('text/plain').send('Not found'));
  if (shellPath) {
    // index.html riletto quando cambia (nuova build), altrimenti punterebbe a file che non esistono più
    let shellCache = { mtime: 0, html: '' };
    const getShell = () => {
      const mtime = fs.statSync(shellPath).mtimeMs;
      if (mtime !== shellCache.mtime) shellCache = { mtime, html: fs.readFileSync(shellPath, 'utf8') };
      return shellCache.html;
    };
    // Pagine dell'app (SPA). Tutto il resto riceve la pagina 404 con stato 404, non un falso 200.
    const ROUTES = [/^\/$/, /^\/accedi$/, /^\/registrati$/, /^\/demo$/, /^\/admin$/, /^\/app(\/.*)?$/, /^\/r\/[^/]+\/[^/]+$/, /^\/a\/[^/]+$/, /^\/cliente(\/[^/]+)?$/];
    const PRIVATE = /^\/(app|admin|demo|r|a|accedi|registrati|cliente)(\/|$)/;
    app.get('*', (req, res) => {
      const known = ROUTES.some((r) => r.test(req.path));
      const html = getShell().replaceAll('__SITE_URL__', baseUrl(req));
      res.setHeader('Cache-Control', 'no-cache');
      if (!known || PRIVATE.test(req.path)) res.setHeader('X-Robots-Tag', 'noindex, follow');
      res.status(known ? 200 : 404).type('html').send(html);
    });
  }

  app.use((err, req, res, next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON non valido' });
    console.error(err);
    res.status(500).json({ error: 'Errore interno' });
  });

  app.locals.db = db;
  return app;
}
