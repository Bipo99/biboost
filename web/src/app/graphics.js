// Motore delle grafiche social: disegna su canvas un post a partire dai testi generati.
// Formati: post Instagram 1080×1080, storia 1080×1920, Facebook 1200×630.
// Layout: bollino, tessere, fumetto, polaroid, coupon, recensione, chat, minimale. Generatore di illustrazioni: createArtwork().

export const FORMATS = {
  post: { w: 1080, h: 1080, label: 'Post', hint: '1080×1080' },
  story: { w: 1080, h: 1920, label: 'Storia', hint: '1080×1920' },
  facebook: { w: 1200, h: 630, label: 'Facebook', hint: '1200×630' },
};
export const LAYOUTS = { bollino: 'Bollino', tessere: 'Tessere', fumetto: 'Fumetto', polaroid: 'Polaroid', coupon: 'Coupon', recensione: 'Recensione', chat: 'Chat', minimale: 'Minimale' };
export const PALETTES = {
  caldo: { label: 'Pompelmo', bg: '#f25c4f', ink: '#13254a', soft: '#ff8f80', accent: '#f5f7fb', accentInk: '#13254a', tile: 'rgba(19,37,74,0.08)' },
  fresco: { label: 'Neve', bg: '#f5f7fb', ink: '#13254a', soft: '#dfe5f0', accent: '#f25c4f', accentInk: '#13254a', tile: 'rgba(19,37,74,0.06)' },
  elegante: { label: 'Navy', bg: '#13254a', ink: '#f5f7fb', soft: '#1d3260', accent: '#f25c4f', accentInk: '#13254a', tile: 'rgba(245,247,251,0.06)' },
  energico: { label: 'Contrasto', bg: '#13254a', ink: '#f5f7fb', soft: '#f25c4f', accent: '#f5f7fb', accentInk: '#13254a', tile: 'rgba(245,247,251,0.08)' },
};

const ROUND = '"Outfit", "Segoe UI", sans-serif';
const HAND = '"Caveat", cursive';

export function fontsReady() {
  if (!document.fonts?.load) return Promise.resolve();
  return Promise.all(['800 100px Outfit', '600 100px Outfit', '400 100px Outfit', '600 100px Caveat'].map((f) => document.fonts.load(f))).catch(() => {});
}

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** Va a capo per parole; riduce il corpo finché il testo sta in maxLines righe */
function fit(g, text, { maxW, maxLines, size, minSize, weight = 800, family = ROUND, lh = 1.02 }) {
  for (let s = size; s >= minSize; s -= 2) {
    g.font = `${weight} ${s}px ${family}`;
    const words = String(text).split(/\s+/).filter(Boolean);
    const lines = [];
    let cur = '';
    for (const w of words) {
      const t = cur ? `${cur} ${w}` : w;
      if (g.measureText(t).width <= maxW) cur = t;
      else { if (cur) lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    const tooWide = lines.some((l) => g.measureText(l).width > maxW);
    if (lines.length <= maxLines && !tooWide) return { lines, size: s, lh: s * lh, font: g.font };
  }
  g.font = `${weight} ${minSize}px ${family}`;
  return { lines: [String(text)], size: minSize, lh: minSize * lh, font: g.font };
}

function drawLines(g, block, x, y, align = 'left') {
  if (block.font) g.font = block.font;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  block.lines.forEach((l, i) => g.fillText(l, x, y + block.size * 0.82 + i * block.lh));
  return block.lines.length * block.lh;
}

function photoCover(g, img, x, y, w, h, r) {
  const s = Math.max(w / img.width, h / img.height);
  const iw = img.width * s, ih = img.height * s;
  g.save();
  rr(g, x, y, w, h, r);
  g.clip();
  g.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  g.restore();
}

function badge(g, cx, cy, r, text, p) {
  g.save();
  g.translate(cx, cy);
  g.rotate(-0.16);
  g.fillStyle = p.accent;
  g.beginPath();
  // bollino a stella morbida: 16 punte
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const rad = i % 2 ? r * 0.9 : r;
    g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  g.closePath();
  g.fill();
  g.fillStyle = p.accentInk;
  const b = fit(g, text, { maxW: r * 1.45, maxLines: 2, size: r * 0.62, minSize: r * 0.22 });
  const h = b.lines.length * b.lh;
  drawLines(g, b, 0, -h / 2 - b.size * 0.06, 'center');
  g.restore();
}

function pill(g, x, y, text, p, size, align = 'left') {
  g.font = `600 ${size}px ${ROUND}`;
  const tw = g.measureText(text).width;
  const w = tw + size * 2.2, h = size * 2.3;
  const left = align === 'center' ? x - w / 2 : x;
  g.fillStyle = p.accent;
  rr(g, left, y, w, h, h / 2);
  g.fill();
  g.fillStyle = p.accentInk;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, left + w / 2, y + h / 2 + size * 0.04);
  return { w, h };
}

function footer(g, W, H, pad, business, link, p, size) {
  g.fillStyle = p.ink;
  g.globalAlpha = 0.9;
  g.font = `800 ${size}px ${ROUND}`;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  const name = business.toUpperCase();
  g.fillText(name, pad, H - pad);
  if (link) {
    // il link si adatta: rimpicciolisce, e se ancora non entra va sulla riga sopra il nome
    const free = W - pad * 2 - g.measureText(name).width - size;
    let s = size * 0.82;
    g.font = `400 ${s}px ${ROUND}`;
    while (g.measureText(link).width > free && s > size * 0.6) { s -= 1; g.font = `400 ${s}px ${ROUND}`; }
    if (g.measureText(link).width <= free) {
      g.textAlign = 'right';
      g.fillText(link, W - pad, H - pad);
    } else {
      g.font = `400 ${size * 0.72}px ${ROUND}`;
      g.textAlign = 'left';
      g.fillText(link, pad, H - pad - size * 1.35);
    }
  }
  g.globalAlpha = 1;
}

function heart(g, cx, cy, s, color) {
  g.save();
  g.translate(cx, cy);
  g.scale(s / 24, s / 24);
  g.fillStyle = color;
  g.fill(new Path2D('M0 9C-6-4-18 0-12 9L0 21 12 9C18 0 6-4 0 9Z'));
  g.restore();
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{format, layout, palette, graphic:{headline,subline,cta,badge}, business, link, photo?:HTMLImageElement, note?:string}} o
 */
export function renderGraphic(canvas, o) {
  const F = FORMATS[o.format] || FORMATS.post;
  const p = { ...(PALETTES[o.palette] || PALETTES.caldo), palette: o.palette };
  const { w: W, h: H } = F;
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  const wide = W / H > 1.4, tall = H / W > 1.4;
  const pad = Math.round(Math.min(W, H) * (wide ? 0.07 : 0.075));
  const u = Math.min(W, H) / 1080; // unità di scala
  const gr = o.graphic;

  // Fondo
  g.fillStyle = p.bg;
  g.fillRect(0, 0, W, H);
  if (o.palette === 'energico') {
    g.fillStyle = p.soft;
    g.beginPath();
    g.moveTo(W * 0.7, 0); g.lineTo(W, 0); g.lineTo(W, H); g.lineTo(W * 0.5, H);
    g.closePath();
    g.fill();
  }

  const footTop = H - pad - 60 * u; // sopra la riga con nome e link
  const blockH = (blk) => blk.lines.length * blk.lh;
  if (EXTRA[o.layout]) {
    EXTRA[o.layout]({ g, W, H, pad, u, wide, tall, p, gr, o, footTop, blockH });
    footer(g, W, H, pad, o.business, o.link, p, 30 * u);
    return;
  }

  if (o.layout === 'tessere') {
    // Griglia di tessere del marchio, alcune accese
    const cols = wide ? 8 : 5, rows = Math.max(2, Math.round(cols * (H / W)));
    const gap = 10 * u, cw = (W - gap * (cols + 1)) / cols, ch = (H - gap * (rows + 1)) / rows;
    const lit = new Set([3, 7, 11, 18, 22, 27, 31, 36].map((n) => n % (cols * rows)));
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      g.fillStyle = lit.has(i) ? p.soft : p.tile;
      rr(g, gap + c * (cw + gap), gap + r * (ch + gap), cw, ch, 18 * u);
      g.fill();
    }
    let top = pad;
    if (o.photo) {
      if (wide) photoCover(g, o.photo, W * 0.6, pad, W * 0.4 - pad, footTop - pad - 20 * u, 24 * u);
      else { const ph = tall ? H * 0.34 : H * 0.36; photoCover(g, o.photo, pad, pad, W - pad * 2, ph, 28 * u); top = pad + ph + 30 * u; }
    }
    const areaX = pad, areaW = wide && o.photo ? W * 0.55 - pad : W - pad * 2;
    const inner = (wide ? 64 : 58) * u;
    const ctaSize = (wide ? 44 : 34) * u;
    g.fillStyle = p.ink;
    const hb = fit(g, gr.headline, { maxW: areaW - inner * 2 - (wide ? 0 : 60 * u), maxLines: 3, size: (wide ? 170 : tall ? 132 : 120) * u, minSize: 48 * u });
    const sb = fit(g, gr.subline, { maxW: areaW - inner * 2, maxLines: 3, size: (wide ? 50 : 42) * u, minSize: 24 * u, weight: 400, lh: 1.3 });
    const contentH = blockH(hb) + 18 * u + blockH(sb) + 30 * u + ctaSize * 2.3;
    const panelH = contentH + inner * 2;
    const panelY = top + Math.max(0, (footTop - 20 * u - top - panelH) / 2);
    g.fillStyle = p.bg;
    rr(g, areaX, panelY, areaW, panelH, 34 * u);
    g.fill();
    g.fillStyle = p.ink;
    let y = panelY + inner;
    y += drawLines(g, hb, areaX + inner, y) + 18 * u;
    g.globalAlpha = 0.85;
    y += drawLines(g, sb, areaX + inner, y) + 30 * u;
    g.globalAlpha = 1;
    pill(g, areaX + inner, y, gr.cta, p, ctaSize);
    badge(g, areaX + areaW - 24 * u, panelY + 6 * u, (wide ? 120 : 96) * u, gr.badge, p);
    footer(g, W, H, pad, o.business, o.link, p, 30 * u);
    return;
  }

  if (o.layout === 'fumetto') {
    // Il fumetto: il messaggio che un'amica manda a un'amica
    const bx = pad, bw = wide ? (o.photo ? W * 0.56 : W * 0.66) : W - pad * 2;
    const inner = (wide ? 56 : 60) * u;
    const hb = fit(g, gr.headline, { maxW: bw - inner * 2, maxLines: 3, size: (wide ? 140 : 112) * u, minSize: 46 * u });
    const sb = fit(g, gr.subline, { maxW: bw - inner * 2 - 70 * u, maxLines: 2, size: (wide ? 44 : 40) * u, minSize: 22 * u, weight: 400, lh: 1.3 });
    const noteH = (wide ? 62 : 70) * u;
    const bh = inner * 2 + noteH + blockH(hb) + 16 * u + blockH(sb);
    const rowH = wide ? 0 : 200 * u;
    const groupH = bh + 70 * u + rowH;
    const photoArea = o.photo && !wide;
    const by = photoArea ? pad + 10 * u : pad + Math.max(0, (footTop - pad - groupH) / 2);
    if (o.photo) {
      if (wide) photoCover(g, o.photo, W * 0.62, pad, W * 0.38 - pad, footTop - pad - 20 * u, 28 * u);
      else photoCover(g, o.photo, pad, by + groupH, W - pad * 2, Math.max(120 * u, footTop - 30 * u - by - groupH), 28 * u);
    }
    g.fillStyle = p.accent;
    rr(g, bx, by, bw, bh, 48 * u);
    g.fill();
    g.beginPath();
    g.moveTo(bx + 90 * u, by + bh - 2);
    g.lineTo(bx + 70 * u, by + bh + 70 * u);
    g.lineTo(bx + 190 * u, by + bh - 2);
    g.closePath();
    g.fill();
    g.fillStyle = p.accentInk;
    g.font = `600 ${(wide ? 52 : 44) * u}px ${HAND}`;
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.fillText(o.note || 'Te lo consiglio!', bx + inner, by + inner + 36 * u);
    let y = by + inner + noteH;
    y += drawLines(g, hb, bx + inner, y) + 16 * u;
    g.globalAlpha = 0.8;
    drawLines(g, sb, bx + inner, y);
    g.globalAlpha = 1;
    heart(g, bx + bw - 66 * u, by + bh - 62 * u, 60 * u, p.palette === 'caldo' ? p.ink : p.bg === p.accent ? p.soft : p.bg);
    if (wide) {
      const rx = bx + bw + (W - bx - bw - (o.photo ? W * 0.38 : 0)) / 2;
      if (!o.photo) {
        g.fillStyle = p.ink;
        g.font = `800 ${170 * u}px ${ROUND}`;
        g.textAlign = 'center';
        g.fillText(gr.badge, rx, by + bh * 0.55);
        pill(g, rx, by + bh * 0.55 + 50 * u, gr.cta, { ...p, accent: p.ink, accentInk: p.bg }, 34 * u, 'center');
      } else badge(g, bx + bw - 10 * u, by + 10 * u, 80 * u, gr.badge, { ...p, accent: p.ink, accentInk: p.bg });
    } else {
      const ry = by + bh + 110 * u;
      pill(g, pad, ry, gr.cta, { ...p, accent: p.ink, accentInk: p.bg }, 34 * u);
      g.fillStyle = p.ink;
      g.font = `800 ${130 * u}px ${ROUND}`;
      g.textAlign = 'right';
      g.textBaseline = 'alphabetic';
      g.fillText(gr.badge, W - pad, ry + 82 * u);
    }
    footer(g, W, H, pad, o.business, o.link, p, 30 * u);
    return;
  }

  // Layout "bollino": titolo enorme, sconto nel bollino, foto opzionale
  const br = (wide ? 108 : 128) * u;
  const areaW = wide && o.photo ? W * 0.52 - pad : wide ? W * 0.7 : W - pad * 2;
  const tight = o.photo && !wide && !tall;
  const hb = fit(g, gr.headline, { maxW: areaW, maxLines: tight ? 2 : tall ? 4 : 3, size: (wide ? 150 : tall ? (o.photo ? 130 : 156) : o.photo ? 92 : 150) * u, minSize: 48 * u, lh: 0.98 });
  const sb = fit(g, gr.subline, { maxW: areaW, maxLines: tight ? 2 : 3, size: (wide ? 46 : tight ? 36 : 42) * u, minSize: 22 * u, weight: 400, lh: 1.3 });
  const ctaSize = (wide ? 40 : 34) * u;
  const contentH = 60 * u + blockH(hb) + 24 * u + blockH(sb) + 36 * u + ctaSize * 2.3;
  let top;
  let photoBottom = 0;
  if (o.photo) {
    if (wide) { photoCover(g, o.photo, W * 0.56, 0, W * 0.44, H, 0); top = pad + Math.max(0, (footTop - pad - contentH) / 2); }
    else { photoBottom = tall ? H * 0.42 : H * 0.34; photoCover(g, o.photo, 0, 0, W, photoBottom, 0); top = photoBottom + pad * 0.8; }
  } else top = pad + Math.max(0, (footTop - pad - contentH) / (tall ? 2.4 : 3));
  g.fillStyle = p.ink;
  g.font = `600 ${(wide ? 40 : 36) * u}px ${HAND}`;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.globalAlpha = 0.9;
  g.fillText(o.note || 'Da un’amica, per te', pad, top + 30 * u);
  g.globalAlpha = 1;
  let y = top + 60 * u;
  y += drawLines(g, hb, pad, y) + 24 * u;
  g.globalAlpha = 0.85;
  y += drawLines(g, sb, pad, y) + 36 * u;
  g.globalAlpha = 1;
  pill(g, pad, y, gr.cta, p, ctaSize);
  if (o.photo && !wide) badge(g, W - pad - br * 0.9, photoBottom - br * 0.25, br, gr.badge, p);
  else if (o.photo && wide) badge(g, W * 0.56, H * 0.26, br, gr.badge, p);
  else if (wide) badge(g, W - pad - br * 1.1, H * 0.42, br * 1.2, gr.badge, p);
  else badge(g, W - pad - br, footTop - br - 12 * u, br, gr.badge, p);
  footer(g, W, H, pad, o.business, o.link, p, 30 * u);
}


// ── Stili aggiuntivi ────────────────────────────────────────────────────
function tilePattern(c, color) {
  const { g, W, H, u, wide } = c;
  const cols = wide ? 10 : 7, gap = 10 * u, cw = (W - gap * (cols + 1)) / cols, rows = Math.ceil(H / (cw + gap));
  g.fillStyle = color;
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) { rr(g, gap + k * (cw + gap), gap + r * (cw + gap), cw, cw, 16 * u); g.fill(); }
}

function star(g, cx, cy, r, color) {
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rad = i % 2 ? r * 0.45 : r;
    g.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
  }
  g.closePath();
  g.fill();
}

/** Segnaposto quando non c'è una foto: tessere e cuore nel colore del tema */
function placeholderArt(g, x, y, w, h, p, u) {
  g.save();
  rr(g, x, y, w, h, 4 * u);
  g.clip();
  const grd = g.createLinearGradient(x, y, x + w, y + h);
  grd.addColorStop(0, '#ff8f80'); grd.addColorStop(1, '#f25c4f');
  g.fillStyle = grd;
  g.fillRect(x, y, w, h);
  heart(g, x + w / 2, y + h / 2 - 10 * u, Math.min(w, h) * 0.32, '#13254a');
  g.restore();
}

const isLight = (hex) => ['#f5f7fb', '#ffffff', '#ff8f80', '#dfe5f0'].includes(hex);

const EXTRA = {
  polaroid(c) {
    const { g, W, H, pad, u, wide, tall, p, gr, o, footTop } = c;
    tilePattern(c, p.tile);
    const cardW = wide ? (footTop - pad) * 0.66 : tall ? W * 0.74 : W * 0.5;
    const m = 34 * u, photoS = cardW - m * 2, capH = 130 * u, cardH = photoS + m + capH;
    const cx = wide ? pad + cardW / 2 + 30 * u : W / 2;
    const cy = wide ? (pad * 0.6 + footTop - 20 * u) / 2 : tall ? H * 0.34 : pad + cardH / 2 + 10 * u;
    g.save();
    g.translate(cx, cy);
    g.rotate(-0.05);
    g.shadowColor = 'rgba(10, 18, 40, 0.35)'; g.shadowBlur = 48 * u; g.shadowOffsetY = 22 * u;
    g.fillStyle = '#ffffff';
    rr(g, -cardW / 2, -cardH / 2, cardW, cardH, 6 * u);
    g.fill();
    g.shadowColor = 'transparent';
    const px = -cardW / 2 + m, py = -cardH / 2 + m;
    if (o.photo) photoCover(g, o.photo, px, py, photoS, photoS, 4 * u); else placeholderArt(g, px, py, photoS, photoS, p, u);
    g.fillStyle = '#13254a';
    const cap = fit(g, gr.headline, { maxW: photoS, maxLines: 1, size: 76 * u, minSize: 30 * u, weight: 600, family: HAND });
    drawLines(g, cap, 0, py + photoS + (capH - cap.size) / 2 - 6 * u, 'center');
    g.fillStyle = 'rgba(242, 92, 79, 0.55)';
    g.rotate(0.08);
    g.fillRect(-70 * u, -cardH / 2 - 22 * u, 140 * u, 44 * u);
    g.restore();
    badge(g, cx + cardW / 2 - 10 * u, cy - cardH / 2 + 30 * u, (wide ? 70 : 84) * u, gr.badge, { ...p, accent: isLight(p.bg) ? '#13254a' : p.accent, accentInk: isLight(p.bg) ? '#f5f7fb' : p.accentInk });
    g.fillStyle = p.ink;
    if (wide) {
      const x0 = pad + cardW + 110 * u, mw = W - x0 - pad;
      const sb = fit(g, gr.subline, { maxW: mw, maxLines: 4, size: 50 * u, minSize: 26 * u, weight: 600, lh: 1.2 });
      const h = sb.lines.length * sb.lh + 30 * u + 100 * u;
      let y = (footTop - h) / 2;
      y += drawLines(g, sb, x0, y) + 30 * u;
      pill(g, x0, y, gr.cta, p, 40 * u);
    } else {
      let y = cy + cardH / 2 + (tall ? 110 * u : 56 * u);
      const sb = fit(g, gr.subline, { maxW: W - pad * 2, maxLines: tall ? 3 : 1, size: (tall ? 50 : 34) * u, minSize: 24 * u, weight: 600, lh: 1.25 });
      y += drawLines(g, sb, W / 2, y, 'center') + 24 * u;
      pill(g, W / 2, y, gr.cta, p, 34 * u, 'center');
    }
  },

  coupon(c) {
    const { g, W, H, pad, u, wide, tall, p, gr, o, footTop, blockH } = c;
    tilePattern(c, p.tile);
    const fill = isLight(p.bg) ? '#13254a' : '#ffffff';
    const ink = fill === '#ffffff' ? '#13254a' : '#f5f7fb';
    const vertical = tall;
    const tw = W - pad * 2;
    let th = wide ? H * 0.66 : tall ? H * 0.56 : H * 0.5;
    if (tall) {
      const hb0 = fit(g, gr.headline, { maxW: tw - 140 * u, maxLines: 2, size: 96 * u, minSize: 34 * u });
      const sb0 = fit(g, gr.subline, { maxW: tw - 140 * u, maxLines: 2, size: 36 * u, minSize: 20 * u, weight: 400, lh: 1.3 });
      th = 430 * u + 60 * u + blockH(hb0) + 14 * u + blockH(sb0) + 26 * u + 32 * u * 2.3 + 70 * u;
    }
    const noteH = wide ? 0 : 90 * u;
    const ty = pad + noteH + Math.max(0, (footTop - pad - noteH - th) / 2);
    const tx = pad;
    if (!wide) {
      g.fillStyle = p.ink;
      g.font = `600 ${56 * u}px ${HAND}`;
      g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.fillText(o.note || 'Un regalo, da parte di un’amica', W / 2, ty - 34 * u);
    }
    g.save();
    g.shadowColor = 'rgba(10, 18, 40, 0.28)'; g.shadowBlur = 40 * u; g.shadowOffsetY = 18 * u;
    g.fillStyle = fill;
    rr(g, tx, ty, tw, th, 30 * u);
    g.fill();
    g.restore();
    // tacche e linea di strappo
    const nr = 28 * u;
    const stub = vertical ? 430 * u : tw * 0.36;
    g.fillStyle = p.bg;
    g.beginPath();
    if (vertical) { g.arc(tx, ty + stub, nr, 0, Math.PI * 2); g.arc(tx + tw, ty + stub, nr, 0, Math.PI * 2); } else { g.arc(tx + stub, ty, nr, 0, Math.PI * 2); g.moveTo(tx + stub + nr, ty + th); g.arc(tx + stub, ty + th, nr, 0, Math.PI * 2); }
    g.fill();
    g.save();
    g.strokeStyle = ink; g.globalAlpha = 0.35; g.lineWidth = 4 * u; g.setLineDash([16 * u, 14 * u]);
    g.beginPath();
    if (vertical) { g.moveTo(tx + nr + 10 * u, ty + stub); g.lineTo(tx + tw - nr - 10 * u, ty + stub); } else { g.moveTo(tx + stub, ty + nr + 10 * u); g.lineTo(tx + stub, ty + th - nr - 10 * u); }
    g.stroke();
    g.restore();
    // matrice: lo sconto
    g.fillStyle = '#f25c4f';
    const bx = vertical ? tx + tw / 2 : tx + stub / 2;
    const by = vertical ? ty + stub / 2 : ty + th / 2;
    const bmax = vertical ? tw - 120 * u : stub - 80 * u;
    const bb = fit(g, gr.badge, { maxW: bmax, maxLines: 1, size: (vertical ? 230 : wide ? 150 : 170) * u, minSize: 50 * u });
    drawLines(g, bb, bx, by - bb.size * 0.62, 'center');
    g.fillStyle = ink;
    g.globalAlpha = 0.7;
    g.font = `600 ${(wide ? 24 : 28) * u}px ${ROUND}`;
    g.textAlign = 'center';
    g.fillText('SUL PRIMO SERVIZIO', bx, by + bb.size * 0.62);
    g.globalAlpha = 1;
    // parte principale
    const mx = vertical ? tx + 70 * u : tx + stub + 60 * u;
    const my = vertical ? ty + stub + 60 * u : ty + 60 * u;
    const mw = vertical ? tw - 140 * u : tw - stub - 120 * u;
    const hb = fit(g, gr.headline, { maxW: mw, maxLines: 2, size: (wide ? 72 : tall ? 96 : 74) * u, minSize: 34 * u });
    const sb = fit(g, gr.subline, { maxW: mw, maxLines: 2, size: (wide ? 32 : 36) * u, minSize: 20 * u, weight: 400, lh: 1.3 });
    let y = my;
    g.fillStyle = ink;
    y += drawLines(g, hb, mx, y) + 14 * u;
    g.globalAlpha = 0.8;
    y += drawLines(g, sb, mx, y) + 26 * u;
    g.globalAlpha = 1;
    pill(g, mx, y, gr.cta, { ...p, accent: '#f25c4f', accentInk: '#13254a' }, (wide ? 28 : 32) * u);
  },

  recensione(c) {
    const { g, W, H, pad, u, wide, tall, p, gr, o, footTop } = c;
    const markColor = isLight(p.bg) ? '#f25c4f' : p.palette === 'caldo' ? '#13254a' : '#f25c4f';
    g.fillStyle = markColor;
    g.globalAlpha = 0.9;
    g.font = `800 ${(wide ? 300 : 420) * u}px ${ROUND}`;
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillText('“', pad - 20 * u, pad + (wide ? 230 : 330) * u);
    g.globalAlpha = 1;
    const x0 = wide ? pad + 220 * u : pad;
    const mw = (wide && o.photo ? W * 0.62 : W - pad) - x0 - (wide ? 0 : pad - pad);
    const quote = fit(g, gr.subline, { maxW: Math.min(mw, W - x0 - pad), maxLines: tall ? 6 : 4, size: (wide ? 52 : tall ? 76 : 62) * u, minSize: 28 * u, weight: 700, lh: 1.18 });
    const head = fit(g, gr.headline, { maxW: Math.min(mw, W - x0 - pad), maxLines: 1, size: (wide ? 30 : 36) * u, minSize: 20 * u, weight: 600 });
    const starR = (wide ? 20 : 26) * u;
    const blockHgt = starR * 2 + 30 * u + quote.lines.length * quote.lh + 30 * u + head.lh + 40 * u + 80 * u;
    let y = Math.max(pad + (wide ? 60 : tall ? 300 : 200) * u, (footTop - blockHgt) / 2 + (wide ? 0 : 40 * u));
    for (let i = 0; i < 5; i++) star(g, x0 + starR + i * starR * 2.3, y + starR, starR, '#f25c4f');
    y += starR * 2 + 30 * u;
    g.fillStyle = p.ink;
    y += drawLines(g, quote, x0, y) + 30 * u;
    // firma: foto tonda o iniziale
    const ar = 34 * u;
    if (o.photo) {
      g.save(); g.beginPath(); g.arc(x0 + ar, y + ar, ar, 0, Math.PI * 2); g.clip();
      const s = Math.max((ar * 2) / o.photo.width, (ar * 2) / o.photo.height);
      g.drawImage(o.photo, x0 + ar - (o.photo.width * s) / 2, y + ar - (o.photo.height * s) / 2, o.photo.width * s, o.photo.height * s);
      g.restore();
    } else { heart(g, x0 + ar, y + ar - 4 * u, ar * 1.3, '#f25c4f'); }
    g.fillStyle = p.ink;
    g.globalAlpha = 0.85;
    drawLines(g, head, x0 + ar * 2 + 20 * u, y + ar - head.size * 0.6);
    g.globalAlpha = 1;
    y += ar * 2 + 40 * u;
    pill(g, x0, y, gr.cta, p, (wide ? 28 : 34) * u);
    if (wide && o.photo) photoCover(g, o.photo, W * 0.66, pad, W * 0.34 - pad, footTop - pad - 30 * u, 28 * u);
    badge(g, W - pad - (wide ? 70 : 100) * u, pad + (wide ? 70 : 100) * u, (wide ? 64 : 92) * u, gr.badge, isLight(p.bg) ? { ...p, accent: '#13254a', accentInk: '#f5f7fb' } : p);
  },

  chat(c) {
    const { g, W, H, pad, u, wide, tall, p, gr, o, footTop } = c;
    tilePattern(c, p.tile);
    const inFill = isLight(p.bg) ? '#ffffff' : '#ffffff', inInk = '#13254a';
    const outFill = p.palette === 'caldo' ? '#13254a' : '#f25c4f', outInk = p.palette === 'caldo' ? '#f5f7fb' : '#13254a';
    const colW = wide ? W * 0.62 : W - pad * 2;
    const x0 = wide ? pad : pad;
    const msgs = [
      { side: 'in', text: gr.headline, weight: 800, size: 64 },
      { side: 'in', text: gr.subline, weight: 400, size: 40 },
      { side: 'out', text: 'Davvero? Mandami il link!', weight: 600, size: 40 },
      { side: 'card' },
    ];
    const plan = (k) => {
      const out = [];
      for (const m of msgs) {
        if (m.side === 'card') { out.push({ ...m, h: 190 * u * k, w: colW * 0.78 }); continue; }
        const b = fit(g, m.text, { maxW: colW * 0.72 - 60 * u * k, maxLines: 3, size: m.size * u * k, minSize: 18 * u, weight: m.weight, lh: 1.2 });
        g.font = b.font;
        const tw = Math.max(...b.lines.map((l) => g.measureText(l).width));
        out.push({ ...m, b, w: tw + 60 * u * k, h: b.lines.length * b.lh + 44 * u * k });
      }
      return out;
    };
    let k = 1, items = plan(k);
    const gapY = 22 * u;
    const total = (its) => its.reduce((s, i) => s + i.h + gapY, 0) + 90 * u;
    while (total(items) > footTop - pad - 20 * u && k > 0.55) { k -= 0.05; items = plan(k); }
    let y = pad + Math.max(0, (footTop - pad - total(items)) / 2);
    // intestazione del contatto
    g.fillStyle = p.ink;
    g.beginPath(); g.arc(x0 + 30 * u, y + 30 * u, 30 * u, 0, Math.PI * 2); g.fillStyle = '#f25c4f'; g.fill();
    heart(g, x0 + 30 * u, y + 28 * u, 30 * u, '#13254a');
    g.fillStyle = p.ink;
    g.font = `700 ${34 * u}px ${ROUND}`; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(o.note || 'La tua amica', x0 + 80 * u, y + 22 * u);
    g.globalAlpha = 0.65; g.font = `400 ${24 * u}px ${ROUND}`; g.fillText('online', x0 + 80 * u, y + 52 * u); g.globalAlpha = 1;
    y += 90 * u;
    for (const it of items) {
      if (it.side === 'card') {
        g.fillStyle = inFill;
        rr(g, x0, y, it.w, it.h, 26 * u); g.fill();
        g.fillStyle = '#f25c4f';
        rr(g, x0 + 18 * u, y + 18 * u, it.h - 36 * u, it.h - 36 * u, 18 * u); g.fill();
        g.fillStyle = '#13254a';
        const bb = fit(g, gr.badge, { maxW: it.h - 60 * u, maxLines: 1, size: 60 * u * k, minSize: 20 * u });
        drawLines(g, bb, x0 + it.h / 2, y + it.h / 2 - bb.size * 0.6, 'center');
        const tx = x0 + it.h + 6 * u;
        const t1 = fit(g, `${gr.cta}`, { maxW: it.w - it.h - 30 * u, maxLines: 2, size: 36 * u * k, minSize: 18 * u, weight: 700, lh: 1.15 });
        g.fillStyle = inInk;
        const hh = drawLines(g, t1, tx, y + 34 * u * k);
        g.globalAlpha = 0.6;
        const t2 = fit(g, o.link || o.business, { maxW: it.w - it.h - 30 * u, maxLines: 1, size: 22 * u * k, minSize: 12 * u, weight: 400 });
        drawLines(g, t2, tx, y + 44 * u * k + hh);
        g.globalAlpha = 1;
        y += it.h + gapY;
        continue;
      }
      const left = it.side === 'in';
      const bx = left ? x0 : x0 + colW - it.w;
      g.fillStyle = left ? inFill : outFill;
      rr(g, bx, y, it.w, it.h, 30 * u * k); g.fill();
      g.fillStyle = left ? inInk : outInk;
      drawLines(g, it.b, bx + 30 * u * k, y + 22 * u * k);
      y += it.h + gapY;
    }
    if (wide) badge(g, W - pad - 140 * u, H / 2 - 30 * u, 120 * u, gr.badge, isLight(p.bg) ? { ...p, accent: '#13254a', accentInk: '#f5f7fb' } : p);
  },

  minimale(c) {
    const { g, W, H, pad, u, wide, tall, p, gr, o, footTop } = c;
    const big = isLight(p.bg) ? '#f25c4f' : p.palette === 'caldo' ? '#f5f7fb' : '#f25c4f';
    let top = pad;
    let areaW = W - pad * 2;
    if (o.photo) {
      if (wide) { photoCover(g, o.photo, W * 0.55, 0, W * 0.45, H, 0); areaW = W * 0.55 - pad * 2; } else { const ph = tall ? H * 0.38 : H * 0.36; photoCover(g, o.photo, 0, 0, W, ph, 0); top = ph + pad * 0.6; }
    }
    g.fillStyle = big;
    const bb = fit(g, gr.badge, { maxW: areaW, maxLines: 1, size: (wide ? 330 : tall ? 520 : o.photo ? 300 : 460) * u, minSize: 80 * u, lh: 0.9 });
    const hb = fit(g, gr.headline, { maxW: areaW, maxLines: 2, size: (wide ? 64 : tall ? 96 : 76) * u, minSize: 32 * u });
    const sb = fit(g, gr.subline, { maxW: areaW, maxLines: 2, size: (wide ? 28 : 34) * u, minSize: 20 * u, weight: 400, lh: 1.3 });
    const total = bb.lh + 30 * u + 4 * u + 34 * u + hb.lines.length * hb.lh + 12 * u + sb.lines.length * sb.lh + 30 * u + 50 * u;
    let y = top + Math.max(0, (footTop - top - total) / (o.photo ? 2 : 2.4));
    g.fillStyle = big;
    y += drawLines(g, bb, pad - bb.size * 0.03, y) + 30 * u;
    g.fillStyle = p.ink;
    g.globalAlpha = 0.3; g.fillRect(pad, y, areaW, 4 * u); g.globalAlpha = 1;
    y += 34 * u;
    y += drawLines(g, hb, pad, y) + 12 * u;
    g.globalAlpha = 0.8;
    y += drawLines(g, sb, pad, y) + 30 * u;
    g.globalAlpha = 1;
    g.font = `700 ${(wide ? 30 : 36) * u}px ${ROUND}`;
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillText(`${gr.cta}  →`, pad, y + 36 * u);
  },
};

// ── Generatore di immagini (illustrazioni astratte nel colore del marchio) ──
export const ART_THEMES = { onde: 'Onde', bolle: 'Bolle', coriandoli: 'Coriandoli', fiori: 'Fiori', cuori: 'Cuori', geometrico: 'Geometrico' };

function rngFrom(seed) {
  let s = (seed >>> 0) || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export function createArtwork(theme = 'onde', paletteKey = 'caldo', seed = 1, size = 1600) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  const r = rngFrom(seed * 9301 + theme.length * 49297);
  const P = PALETTES[paletteKey] || PALETTES.caldo;
  const cols = [...new Set([P.bg, '#f25c4f', '#13254a', '#ff8f80', '#f5f7fb', '#1d3260', '#ffc2b8'])].filter((x) => x !== P.bg);
  const pick = () => cols[Math.floor(r() * cols.length)];
  const S = size;
  g.fillStyle = P.bg;
  g.fillRect(0, 0, S, S);

  if (theme === 'onde') {
    const bands = 7;
    for (let i = 0; i < bands; i++) {
      const base = S * (0.18 + i * 0.12), amp = S * (0.03 + r() * 0.05), f = (1.5 + r() * 2.5) * Math.PI * 2 / S, ph = r() * 6;
      g.fillStyle = cols[i % cols.length];
      g.beginPath(); g.moveTo(0, S);
      for (let x = 0; x <= S; x += 8) g.lineTo(x, base + Math.sin(x * f + ph) * amp + Math.sin(x * f * 2.3 + ph) * amp * 0.3);
      g.lineTo(S, S); g.closePath(); g.fill();
    }
  } else if (theme === 'bolle') {
    for (let i = 0; i < 26; i++) {
      const x = r() * S, y = r() * S, rad = S * (0.05 + r() * 0.22), col = pick();
      const grd = g.createRadialGradient(x - rad * 0.3, y - rad * 0.3, rad * 0.1, x, y, rad);
      grd.addColorStop(0, col); grd.addColorStop(1, `${col}00`);
      g.fillStyle = grd;
      g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 18; i++) { g.fillStyle = pick(); g.beginPath(); g.arc(r() * S, r() * S, S * (0.008 + r() * 0.02), 0, Math.PI * 2); g.fill(); }
  } else if (theme === 'coriandoli') {
    for (let i = 0; i < 190; i++) {
      const x = r() * S, y = r() * S, s = S * (0.012 + r() * 0.03);
      g.save(); g.translate(x, y); g.rotate(r() * Math.PI); g.fillStyle = pick(); g.strokeStyle = g.fillStyle;
      const t = r();
      if (t < 0.35) g.fillRect(-s, -s * 0.4, s * 2, s * 0.8);
      else if (t < 0.6) { g.beginPath(); g.arc(0, 0, s * 0.7, 0, Math.PI * 2); g.fill(); }
      else if (t < 0.8) { g.beginPath(); g.moveTo(0, -s); g.lineTo(s, s); g.lineTo(-s, s); g.closePath(); g.fill(); }
      else { g.lineWidth = s * 0.35; g.lineCap = 'round'; g.beginPath(); for (let k = 0; k <= 12; k++) g.lineTo(-s * 1.5 + k * s * 0.25, Math.sin(k * 1.2) * s * 0.4); g.stroke(); }
      g.restore();
    }
  } else if (theme === 'fiori') {
    for (let i = 0; i < 30; i++) {
      const x = r() * S, y = r() * S, s = S * (0.03 + r() * 0.07), petals = 5 + Math.floor(r() * 3), col = pick();
      g.save(); g.translate(x, y); g.rotate(r() * Math.PI);
      g.fillStyle = col;
      for (let k = 0; k < petals; k++) { g.rotate((Math.PI * 2) / petals); g.beginPath(); g.ellipse(0, -s * 0.62, s * 0.34, s * 0.62, 0, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = col === '#f5f7fb' ? '#f25c4f' : '#f5f7fb';
      g.beginPath(); g.arc(0, 0, s * 0.26, 0, Math.PI * 2); g.fill();
      g.restore();
    }
  } else if (theme === 'cuori') {
    const n = 6, cell = S / n;
    for (let yy = 0; yy < n; yy++) for (let xx = 0; xx < n; xx++) {
      const x = cell * (xx + 0.5) + (r() - 0.5) * cell * 0.3, y = cell * (yy + 0.5) + (r() - 0.5) * cell * 0.3;
      g.save(); g.translate(x, y); g.rotate((r() - 0.5) * 0.8);
      heart(g, 0, 0, cell * (0.35 + r() * 0.3), pick());
      g.restore();
    }
    for (let i = 0; i < 22; i++) {
      const x = r() * S, y = r() * S, s = S * (0.01 + r() * 0.02);
      g.fillStyle = pick(); g.beginPath();
      for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, rad = k % 2 ? s * 0.3 : s; g.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
      g.closePath(); g.fill();
    }
  } else if (theme === 'geometrico') {
    const n = 4, cell = S / n;
    for (let yy = 0; yy < n; yy++) for (let xx = 0; xx < n; xx++) {
      const x = xx * cell, y = yy * cell, a = pick(), b = pick();
      g.fillStyle = a; g.fillRect(x, y, cell, cell);
      g.fillStyle = b === a ? P.bg : b;
      const t = Math.floor(r() * 5), corner = Math.floor(r() * 4);
      g.beginPath();
      if (t === 0) { const cxs = [x, x + cell, x + cell, x], cys = [y, y, y + cell, y + cell]; g.moveTo(cxs[corner], cys[corner]); g.arc(cxs[corner], cys[corner], cell, (corner * Math.PI) / 2, (corner * Math.PI) / 2 + Math.PI / 2); }
      else if (t === 1) g.arc(x + cell / 2, y + cell / 2, cell * 0.38, 0, Math.PI * 2);
      else if (t === 2) { g.moveTo(x, y + cell); g.lineTo(x + cell, y); g.lineTo(x + cell, y + cell); }
      else if (t === 3) g.arc(x + cell / 2, y + cell, cell / 2, Math.PI, 0);
      else { g.rect(x + cell * 0.25, y + cell * 0.25, cell * 0.5, cell * 0.5); }
      g.closePath(); g.fill();
    }
  }
  // grana leggera, come carta stampata
  g.globalAlpha = 0.06;
  for (let i = 0; i < 9000; i++) { g.fillStyle = r() > 0.5 ? '#ffffff' : '#000000'; g.fillRect(r() * S, r() * S, 2, 2); }
  g.globalAlpha = 1;
  return c;
}

export function downloadCanvas(canvas, name) {
  canvas.toBlob((blob) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }, 'image/png');
}
