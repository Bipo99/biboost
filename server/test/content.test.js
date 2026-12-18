import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aiConfigured, aiProvider, generateContent, generateImage, sanitizeSvg } from '../content.js';

const business = { name: 'Beauty Star Center', slug: 'bsc', sector: 'Centro estetico' };
const campaign = { discount_pct: 15, reward_cents: 2000 };

// Niente credenziali e motore gratuito spento: i test non escono mai in rete
function withoutCredentials(fn) {
  return async () => {
    const keys = ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'AI_FREE'];
    const saved = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_AUTH_TOKEN;
    process.env.AI_FREE = 'off';
    try { await fn(); } finally {
      for (const k of keys) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
    }
  };
}

test('aiConfigured riconosce sia la chiave sia il token', withoutCredentials(() => {
  assert.equal(aiConfigured(), false);
  process.env.ANTHROPIC_AUTH_TOKEN = 'tok';
  assert.equal(aiConfigured(), true);
  delete process.env.ANTHROPIC_AUTH_TOKEN;
  process.env.ANTHROPIC_API_KEY = 'sk-test';
  assert.equal(aiConfigured(), true);
}));

test('senza chiave il motore è quello gratuito, salvo AI_FREE=off', withoutCredentials(() => {
  assert.equal(aiProvider(), null);
  delete process.env.AI_FREE;
  assert.equal(aiProvider(), 'free');
  assert.equal(aiConfigured(), true);
  process.env.ANTHROPIC_API_KEY = 'sk-test';
  assert.equal(aiProvider(), 'claude');
}));

test('senza credenziali il testo ripiega sul modello e dice perché', withoutCredentials(async () => {
  const r = await generateContent({ topic: 'manicure', channel: 'instagram', tone: 'caldo', business, campaign });
  assert.equal(r.source, 'template');
  assert.equal(r.reason, 'not_configured');
  assert.ok(r.text.length > 20);
}));

test('senza credenziali l’immagine AI non parte e dice perché', withoutCredentials(async () => {
  const r = await generateImage({ prompt: 'mani curate', palette: 'caldo', business });
  assert.equal(r.source, 'none');
  assert.equal(r.reason, 'not_configured');
}));

test('sanitizeSvg toglie script, eventi, foreignObject e link esterni', () => {
  const dirty = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" onload="alert(1)">
    <script>alert(1)</script><foreignObject><div>x</div></foreignObject>
    <image href="https://evil.example/x.png"/><a xlink:href="javascript:alert(1)"><rect width="5" height="5" fill="#f25c4f" onclick="x()"/></a>
    <circle cx="5" cy="5" r="3" fill="url(#g)"/></svg>`;
  const clean = sanitizeSvg(dirty);
  assert.match(clean, /^<svg[\s>]/);
  assert.doesNotMatch(clean, /script|foreignObject|onload|onclick|javascript:|evil\.example/i);
  assert.match(clean, /<circle/);
  assert.match(clean, /url\(#g\)/);
});

test('sanitizeSvg rifiuta ciò che non è un SVG', () => {
  assert.equal(sanitizeSvg('<html><body>ciao</body></html>'), null);
  assert.equal(sanitizeSvg(''), null);
});
