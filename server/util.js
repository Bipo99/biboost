export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function slugify(s) {
  return String(s)
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'azienda';
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Valida e normalizza un body secondo regole semplici. Lancia HttpError 400. */
export function pick(body, rules) {
  const out = {};
  for (const [key, rule] of Object.entries(rules)) {
    let v = body?.[key];
    if (typeof v === 'string') v = v.trim();
    if (v === undefined || v === null || v === '') {
      if (rule.required) throw new HttpError(400, `Campo obbligatorio: ${rule.label || key}`);
      out[key] = rule.default ?? null;
      continue;
    }
    if (rule.type === 'int') {
      v = Number(v);
      if (!Number.isInteger(v)) throw new HttpError(400, `Valore non valido: ${rule.label || key}`);
      if (rule.min !== undefined && v < rule.min) throw new HttpError(400, `${rule.label || key} troppo basso`);
      if (rule.max !== undefined && v > rule.max) throw new HttpError(400, `${rule.label || key} troppo alto`);
    } else {
      v = String(v);
      if (rule.max && v.length > rule.max) throw new HttpError(400, `${rule.label || key} troppo lungo`);
      if (rule.min && v.length < rule.min) throw new HttpError(400, `${rule.label || key}: minimo ${rule.min} caratteri`);
      if (rule.email && !EMAIL.test(v)) throw new HttpError(400, 'Email non valida');
      if (rule.oneOf && !rule.oneOf.includes(v)) throw new HttpError(400, `Valore non valido: ${rule.label || key}`);
      if (rule.lower) v = v.toLowerCase();
    }
    out[key] = v;
  }
  return out;
}

/** Rate limiter in memoria per IP (finestra fissa). */
export function rateLimit({ windowMs = 60_000, max = 20 } = {}) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip;
    const e = hits.get(key);
    if (!e || now - e.t > windowMs) hits.set(key, { t: now, n: 1 });
    else if (++e.n > max) return res.status(429).json({ error: 'Troppe richieste, riprova tra poco' });
    if (hits.size > 5000) hits.clear();
    next();
  };
}

/** Base URL da mettere nei link inviati per email: in produzione SOLO PUBLIC_URL (l'header Host è falsificabile). */
export function trustedBaseUrl(req) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, '');
  if (process.env.NODE_ENV === 'production') return null;
  return `${req.protocol}://${req.get('host')}`;
}
