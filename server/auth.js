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

export function makeSession(businessId) {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE_S;
  const payload = `${businessId}.${exp}`;
  return `${payload}.${sign(payload)}`;
}

export function readSession(token) {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const payload = `${parts[0]}.${parts[1]}`;
  const expected = sign(payload);
  if (expected.length !== parts[2].length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parts[2]))) return null;
  if (Number(parts[1]) < Date.now() / 1000) return null;
  return Number(parts[0]);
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

export function requireBusiness(db) {
  const stmt = db.prepare('SELECT id, name, slug, email, plan, sector, created_at FROM businesses WHERE id = ?');
  return (req, res, next) => {
    const id = readSession(parseCookies(req.headers.cookie)[COOKIE]);
    const business = id ? stmt.get(id) : null;
    if (!business) return res.status(401).json({ error: 'Accesso richiesto' });
    req.business = business;
    next();
  };
}

export function randomToken(bytes = 18) {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function ipHash(ip = '') {
  return crypto.createHmac('sha256', SECRET).update(String(ip)).digest('hex').slice(0, 32);
}
