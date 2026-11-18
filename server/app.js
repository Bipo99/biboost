import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import {
  verifyPassword, setSessionCookie, clearSessionCookie, requireBusiness, ipHash,
} from './auth.js';
import { HttpError, pick, rateLimit } from './util.js';
import * as E from './engine.js';
import { generateContent } from './content.js';

const wrap = (fn) => (req, res, next) => {
  try {
    const out = fn(req, res);
    if (out && typeof out.then === 'function') out.catch(next);
  } catch (e) { next(e); }
};

export function createApp({ dbPath = ':memory:', db = openDb(dbPath), limits = true } = {}) {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  const formLimit = limits ? rateLimit({ windowMs: 60_000, max: 15 }) : (q, s, n) => n();
  const authLimit = limits ? rateLimit({ windowMs: 15 * 60_000, max: 30 }) : (q, s, n) => n();
  const auth = requireBusiness(db);
  const api = express.Router();

  api.get('/health', (req, res) => res.json({ ok: true }));

  // ── Auth PMI ─────────────────────────────────────────────
  api.post('/auth/register', authLimit, wrap((req, res) => {
    const d = pick(req.body, {
      name: { required: true, max: 80, label: 'Nome attività' },
      email: { required: true, email: true, lower: true, max: 120 },
      password: { required: true, min: 8, max: 128, label: 'Password' },
      sector: { max: 60 },
      plan: { oneOf: ['starter', 'professional', 'allinone'], default: 'professional' },
    });
    const business = E.registerBusiness(db, d);
    setSessionCookie(res, business.id);
    res.status(201).json({ business });
  }));

  api.post('/auth/login', authLimit, wrap((req, res) => {
    const d = pick(req.body, { email: { required: true, lower: true }, password: { required: true } });
    const row = db.prepare('SELECT * FROM businesses WHERE email = ?').get(d.email);
    if (!row || !verifyPassword(d.password, row.password_hash)) throw new HttpError(401, 'Email o password errati');
    setSessionCookie(res, row.id);
    const { password_hash, ...business } = row;
    res.json({ business });
  }));

  api.post('/auth/logout', (req, res) => { clearSessionCookie(res); res.json({ ok: true }); });
  api.get('/auth/me', auth, (req, res) => res.json({ business: req.business }));

  // ── Area PMI ─────────────────────────────────────────────
  api.get('/stats', auth, (req, res) => res.json(E.stats(db, req.business.id)));
  api.get('/campaign', auth, (req, res) => res.json(E.activeCampaign(db, req.business.id)));
  api.put('/campaign', auth, wrap((req, res) => {
    const d = pick(req.body, {
      reward_cents: { type: 'int', required: true, min: 0, max: 100000, label: 'Ricompensa' },
      discount_pct: { type: 'int', required: true, min: 0, max: 90, label: 'Sconto' },
      headline: { max: 140 },
    });
    res.json(E.updateCampaign(db, req.business.id, d));
  }));

  api.get('/ambassadors', auth, (req, res) => res.json(E.listAmbassadors(db, req.business.id)));
  api.post('/ambassadors', auth, wrap((req, res) => {
    const d = pick(req.body, {
      name: { required: true, max: 80, label: 'Nome' },
      email: { email: true, lower: true, max: 120 },
      phone: { max: 30 },
    });
    res.status(201).json(E.createAmbassador(db, req.business.id, d));
  }));
  api.post('/ambassadors/:id/redeem', auth, wrap((req, res) => {
    const d = pick(req.body, { amount_cents: { type: 'int', required: true, min: 1, label: 'Importo' } });
    res.json(E.redeem(db, req.business.id, Number(req.params.id), d.amount_cents));
  }));

  api.get('/leads', auth, (req, res) => {
    const status = ['pending', 'converted', 'rejected'].includes(req.query.status) ? req.query.status : null;
    res.json(E.listLeads(db, req.business.id, status));
  });
  api.post('/leads/:id/convert', auth, wrap((req, res) => {
    const d = pick(req.body || {}, { amount_cents: { type: 'int', min: 0, max: 10_000_000, label: 'Importo' } });
    res.json(E.convertLead(db, req.business.id, Number(req.params.id), d));
  }));
  api.post('/leads/:id/reject', auth, wrap((req, res) => res.json(E.rejectLead(db, req.business.id, Number(req.params.id)))));

  api.post('/content/generate', auth, wrap(async (req, res) => {
    const d = pick(req.body, {
      topic: { required: true, max: 140, label: 'Argomento' },
      channel: { oneOf: ['instagram', 'facebook', 'blog', 'whatsapp', 'newsletter'], default: 'instagram' },
      tone: { oneOf: ['caldo', 'professionale', 'ironico'], default: 'caldo' },
    });
    res.json(await generateContent({ ...d, business: req.business, campaign: E.activeCampaign(db, req.business.id) }));
  }));

  // ── Link pubblico (landing dell'amico) ───────────────────
  api.get('/r/:slug/:code', wrap((req, res) => {
    const link = E.resolveLink(db, req.params.slug, req.params.code);
    const fresh = E.recordClick(db, link, { ipHash: ipHash(req.ip), ua: req.headers['user-agent'] });
    res.json({
      business: { name: link.business_name, slug: link.slug, sector: link.sector },
      ambassador: { first_name: link.ambassador_name.split(' ')[0] },
      offer: { discount_pct: link.campaign.discount_pct, headline: link.campaign.headline },
      counted: fresh,
    });
  }));
  api.post('/r/:slug/:code/lead', formLimit, wrap((req, res) => {
    const link = E.resolveLink(db, req.params.slug, req.params.code);
    const d = pick(req.body, {
      name: { required: true, max: 80, label: 'Nome' },
      email: { email: true, lower: true, max: 120 },
      phone: { max: 30 },
      service: { max: 120 },
    });
    if (!d.email && !d.phone) throw new HttpError(400, 'Inserisci email o telefono');
    res.status(201).json(E.createLead(db, link, d));
  }));

  // ── Portale ambassador ───────────────────────────────────
  api.get('/ambassador/:token', wrap((req, res) => res.json(E.ambassadorPortal(db, req.params.token))));

  // ── Richiesta demo dal sito ──────────────────────────────
  api.post('/demo-requests', formLimit, wrap((req, res) => {
    const d = pick(req.body, {
      name: { required: true, max: 80, label: 'Nome' },
      company: { max: 120 },
      email: { required: true, email: true, lower: true, max: 120 },
      phone: { max: 30 },
      plan: { oneOf: ['starter', 'professional', 'allinone', 'investitore'] },
      message: { max: 2000 },
    });
    const r = db.prepare('INSERT INTO demo_requests (name, company, email, phone, plan, message) VALUES (?,?,?,?,?,?)')
      .run(d.name, d.company, d.email, d.phone, d.plan, d.message);
    res.status(201).json({ id: Number(r.lastInsertRowid) });
  }));

  api.use((req, res) => res.status(404).json({ error: 'Endpoint non trovato' }));
  app.use('/api', api);

  // Produzione: serve la build del frontend
  const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '../web/dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist, { maxAge: '1h', index: false }));
    app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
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
