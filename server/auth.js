import crypto from 'node:crypto';

const SECRET = process.env.SESSION_SECRET || 'dev-only-secret-change-me';
const COOKIE = 'bb_session';
const MAX_AGE_S = 60 * 60 * 24 * 14;

export function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pw, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(pw, stored) {
  const [salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  const test = crypto.scryptSync(pw, salt, 64);
  const ref = Buffer.from(hash, 'hex');
  return ref.length === test.length && crypto.timingSafeEqual(ref, test);
}

function sign(value) {
  return crypto.createHmac('sha256', SECRET).update(value).digest('base64url');
}

// kind: 'b' = titolare PMI (id nudo, retrocompatibile) · 'c' = cliente (id con prefisso "c")
export function makeSession(id, kind = 'b', maxAge = MAX_AGE_S) {
  const exp = Math.floor(Date.now() / 1000) + maxAge;
  const payload = `${kind === 'b' ? '' : kind}${id}.${exp}`;
  return `${payload}.${sign(payload)}`;
}

export function readSession(token, kind = 'b') {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const payload = `${parts[0]}.${parts[1]}`;
  const expected = sign(payload);
  if (expected.length !== parts[2].length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parts[2]))) return null;
  if (Number(parts[1]) < Date.now() / 1000) return null;
  const m = /^([a-z]?)(\d+)$/.exec(parts[0]);
  if (!m || (m[1] || 'b') !== kind) return null;
  return Number(m[2]);
}

export function parseCookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export function setSessionCookie(res, businessId) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE}=${makeSession(businessId)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${MAX_AGE_S}${secure}`);
}

export function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
}

// ── Sessione cliente (area /cliente): cookie separato, 30 giorni ──
const CUSTOMER_COOKIE = 'bb_cliente';
const CUSTOMER_AGE_S = 60 * 60 * 24 * 30;

export function setCustomerCookie(res, customerId) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${CUSTOMER_COOKIE}=${makeSession(customerId, 'c', CUSTOMER_AGE_S)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${CUSTOMER_AGE_S}${secure}`);
}

export function clearCustomerCookie(res) {
  res.setHeader('Set-Cookie', `${CUSTOMER_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
}

export function requireCustomer(db) {
  const stmt = db.prepare('SELECT id, name, email, created_at FROM customers WHERE id = ?');
  return (req, res, next) => {
    const id = readSession(parseCookies(req.headers.cookie)[CUSTOMER_COOKIE], 'c');
    Promise.resolve(id ? stmt.get(id) : null).then((customer) => {
      if (!customer) return res.status(401).json({ error: 'Accesso richiesto' });
      req.customer = customer;
      next();
    }, next);
  };
}

export function requireBusiness(db) {
  const stmt = db.prepare('SELECT id, name, slug, email, plan, sector, created_at, demo_kind, subscription_status FROM businesses WHERE id = ?');
  return (req, res, next) => {
    const id = readSession(parseCookies(req.headers.cookie)[COOKIE]);
    Promise.resolve(id ? stmt.get(id) : null).then((business) => {
      if (!business) return res.status(401).json({ error: 'Accesso richiesto' });
      req.business = business;
      next();
    }, next);
  };
}

export function randomToken(bytes = 18) {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function ipHash(ip = '') {
  return crypto.createHmac('sha256', SECRET).update(String(ip)).digest('hex').slice(0, 32);
}

// ── Pannello admin: password unica da ADMIN_PASSWORD, cookie firmato separato (8 ore) ──
const ADMIN_COOKIE = 'bb_admin';
const ADMIN_AGE_S = 60 * 60 * 8;

export function checkAdminPassword(pw) {
  const ref = process.env.ADMIN_PASSWORD;
  if (!ref) return null; // pannello disattivato
  const a = crypto.createHash('sha256').update(String(pw)).digest();
  const b = crypto.createHash('sha256').update(ref).digest();
  return crypto.timingSafeEqual(a, b);
}

export function setAdminCookie(res) {
  const exp = Math.floor(Date.now() / 1000) + ADMIN_AGE_S;
  const payload = `admin.${exp}`;
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${ADMIN_COOKIE}=${payload}.${sign(payload)}; HttpOnly; SameSite=Strict; Path=/api/admin; Max-Age=${ADMIN_AGE_S}${secure}`);
}

export function clearAdminCookie(res) {
  res.setHeader('Set-Cookie', `${ADMIN_COOKIE}=; HttpOnly; SameSite=Strict; Path=/api/admin; Max-Age=0`);
}

export function requireAdmin(req, res, next) {
  if (!process.env.ADMIN_PASSWORD) return res.status(503).json({ error: 'Pannello admin non configurato' });
  const [who, exp, sig] = String(parseCookies(req.headers.cookie)[ADMIN_COOKIE] || '').split('.');
  const expected = who && exp ? sign(`${who}.${exp}`) : '';
  const ok = who === 'admin' && sig && sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected)) && Number(exp) > Date.now() / 1000;
  if (!ok) return res.status(401).json({ error: 'Accesso admin richiesto' });
  next();
}
