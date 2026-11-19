// Interazioni della home: tessere che ruotano, distintivo che segue il mouse, nastri legati allo scroll,
// pulsanti magnetici, piani che si inclinano. Un solo ciclo rAF; tutto si spegne con prefers-reduced-motion.

const lerp = (a, b, t) => a + (b - a) * t;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = () => matchMedia('(pointer: fine)').matches;

/** Disegna il marchio su un canvas grande quanto le tessere, nel colore indicato */
function drawWord(word, w, h, cx, cy, fs, color) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const c = document.createElement('canvas');
  c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  g.font = `800 ${fs}px Outfit, sans-serif`;
  const ls = fs * 0.06;
  if ('letterSpacing' in g) g.letterSpacing = `${ls}px`;
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(word, cx + ls / 2, cy + fs * 0.04);
  return new Promise((res) => c.toBlob((b) => res(URL.createObjectURL(b))));
}

export function initTiles(hero) {
  const box = hero.querySelector('.tiles');
  const word = hero.querySelector('.hero-word');
  const tiles = [...box.children];
  const state = tiles.map(() => ({ on: false, t: 0 }));
  const urls = [];
  let cols = 8, rows = 6, alive = true, last = null, idle = 0;

  let introDone = false;
  function flip(i, dx = 1, dy = 0, hold = 1100) {
    const el = tiles[i], s = state[i];
    if (!el || !introDone) return;
    if (s.on) { clearTimeout(s.t); s.t = setTimeout(() => unflip(i), hold); return; }
    const axis = Math.abs(dx) >= Math.abs(dy) ? 'y' : 'x';
    const sign = axis === 'y' ? (dx >= 0 ? 1 : -1) : (dy >= 0 ? -1 : 1);
    el.dataset.axis = axis;
    el.firstChild.style.transform = `rotate${axis.toUpperCase()}(${sign * 180}deg)`;
    s.on = true;
    s.t = setTimeout(() => unflip(i), hold);
  }
  function unflip(i) { state[i].on = false; tiles[i].firstChild.style.transform = ''; }

  // Fette del marchio: fronte neve su navy, retro navy su pompelmo
  async function slice() {
    cols = getComputedStyle(box).gridTemplateColumns.split(' ').length;
    rows = getComputedStyle(box).gridTemplateRows.split(' ').length;
    const br = box.getBoundingClientRect(), wr = word.getBoundingClientRect();
    const fs = parseFloat(getComputedStyle(word).fontSize);
    const cx = wr.left - br.left + wr.width / 2;
    let cy = wr.top - br.top + wr.height / 2;
    // Se il marchio sta dentro una riga (telefono), lo centro su quella riga: lo stacco tra le righe non lo taglia
    const rowH = tiles[0].offsetHeight, gapY = tiles[cols] ? tiles[cols].offsetTop - rowH : 0;
    if (fs * 0.8 < rowH * 0.9) {
      const r = Math.round((cy - rowH / 2) / (rowH + gapY));
      cy = tiles[r * cols].offsetTop + rowH / 2;
    }
    const [front, back] = await Promise.all([
      drawWord(word.textContent, br.width, br.height, cx, cy, fs, '#f5f7fb'),
      drawWord(word.textContent, br.width, br.height, cx, cy, fs, '#13254a'),
    ]);
    if (!alive) return;
    urls.splice(0).forEach(URL.revokeObjectURL);
    urls.push(front, back);
    box.style.setProperty('--front', `url(${front})`);
    box.style.setProperty('--back', `url(${back})`);
    box.style.setProperty('--bw', `${br.width}px`);
    box.style.setProperty('--bh', `${br.height}px`);
    for (const t of tiles) {
      const x = t.offsetLeft, y = t.offsetTop;
      t.style.setProperty('--bx', `${-x}px`);
      t.style.setProperty('--by', `${-y}px`);
      const hh = fs * 0.4;
      const hit = x < cx + wr.width / 2 && x + t.offsetWidth > cx - wr.width / 2 && y < cy + hh && y + t.offsetHeight > cy - hh;
      t.classList.toggle('has-word', hit);
    }
    box.classList.add('is-sliced');
  }

  const indexAt = (e) => {
    const r = box.getBoundingClientRect();
    const c = Math.floor(((e.clientX - r.left) / r.width) * cols), rr = Math.floor(((e.clientY - r.top) / r.height) * rows);
    return c < 0 || rr < 0 || c >= cols || rr >= rows ? -1 : rr * cols + c;
  };
  const onMove = (e) => {
    idle = performance.now();
    const i = indexAt(e);
    const dx = last ? e.clientX - last.x : 1, dy = last ? e.clientY - last.y : 0;
    last = { x: e.clientX, y: e.clientY, i };
    if (i >= 0 && (dx || dy)) flip(i, dx, dy);
  };
  const onDown = (e) => { const i = indexAt(e); if (i >= 0) flip(i, 1, 0, 1400); };
  const onLeave = () => { last = null; };
  box.addEventListener('pointermove', onMove);
  box.addEventListener('pointerdown', onDown);
  box.addEventListener('pointerleave', onLeave);

  // Apertura: le tessere partono girate e si voltano a onda dal centro, scoprendo il marchio
  let timers = [];
  const ready = (document.fonts?.load ? document.fonts.load('800 100px Outfit') : Promise.resolve()).then(slice);
  ready.then(() => {
    if (!alive) return;
    hero.classList.add('is-ready');
    if (!box.classList.contains('is-intro')) { introDone = true; return; }
    const mid = { c: (cols - 1) / 2, r: (rows - 1) / 2 };
    let maxD = 0;
    tiles.forEach((t, i) => {
      const c = i % cols, r = Math.floor(i / cols);
      const d = Math.hypot(c - mid.c, (r - mid.r) * 1.3) * 90 + 120;
      maxD = Math.max(maxD, d);
      timers.push(setTimeout(() => { t.firstChild.style.transform = 'rotateY(0deg)'; }, d));
    });
    // a onda finita le tessere tornano allo stato normale (retro pompelmo pronto per il passaggio del mouse)
    timers.push(setTimeout(() => {
      box.classList.remove('is-intro');
      tiles.forEach((t) => { t.firstChild.style.transform = ''; });
      introDone = true;
    }, maxD + 950));
  }).catch(() => {
    // se il disegno del marchio fallisce, mostro la scritta vera sopra le tessere
    box.classList.remove('is-intro');
    box.classList.add('no-slice');
    hero.classList.add('is-ready');
    introDone = true;
  });
  // Ogni tanto una tessera si volta da sola, se nessuno la tocca
  const idleTimer = setInterval(() => {
    if (reduced() || performance.now() - idle < 2500 || document.hidden) return;
    const r = hero.getBoundingClientRect();
    if (r.bottom < 0) return;
    flip(Math.floor(Math.random() * tiles.length), Math.random() - 0.5, Math.random() - 0.5, 900);
  }, 1300);

  let rz = 0;
  const onResize = () => { clearTimeout(rz); rz = setTimeout(slice, 200); };
  addEventListener('resize', onResize);

  return () => {
    alive = false;
    timers.forEach(clearTimeout); clearInterval(idleTimer); clearTimeout(rz);
    state.forEach((s) => clearTimeout(s.t));
    urls.forEach(URL.revokeObjectURL);
    box.removeEventListener('pointermove', onMove); box.removeEventListener('pointerdown', onDown); box.removeEventListener('pointerleave', onLeave);
    removeEventListener('resize', onResize);
  };
}

/** Ciclo unico: distintivo che segue il mouse, nastri, parallasse dell'apertura */
export function initMotion(root, { badge, until, hero }) {
  const marquees = [...root.querySelectorAll('.marquee-track')].map((el) => ({ el, x: 0 }));
  const tiles = hero.querySelector('.tiles'), hand = hero.querySelector('.hand');
  const fine = finePointer();
  const p = { x: innerWidth * 0.12, y: innerHeight * 0.82, has: false };
  const b = { x: p.x, y: p.y, s: 1, rot: 0, o: 0 };
  let lastY = scrollY, vel = 0, dir = 1, raf = 0, prev = performance.now(), overLink = false, theme = 'navy';

  const onMove = (e) => {
    p.x = e.clientX; p.y = e.clientY; p.has = true;
    const t = e.target instanceof Element ? e.target : null;
    overLink = !!t?.closest('a, button, input, select, textarea, label');
    const sec = t?.closest('[data-theme]');
    if (sec && sec.dataset.theme !== theme) { theme = sec.dataset.theme; badge.dataset.on = theme; }
  };
  if (fine) addEventListener('pointermove', onMove, { passive: true });
  badge.dataset.on = theme;

  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    const y = scrollY, dy = y - lastY; lastY = y;
    vel = lerp(vel, dy / Math.max(dt, 0.001), 0.15);
    if (Math.abs(dy) > 0.5) dir = dy > 0 ? 1 : -1;
    const still = reduced();

    // Distintivo: segue il cursore fino alla fine della seconda sezione dopo l'apertura
    const active = until.getBoundingClientRect().bottom > innerHeight * 0.35 && !root.classList.contains('menu-open');
    const tx = fine && p.has ? p.x : innerWidth < 640 ? innerWidth - 64 : 110, ty = fine && p.has ? p.y : innerHeight - (innerWidth < 640 ? 70 : 110);
    b.x = lerp(b.x, tx, still ? 1 : 0.14); b.y = lerp(b.y, ty, still ? 1 : 0.14);
    b.s = lerp(b.s, overLink ? 0.55 : 1, 0.15);
    b.o = lerp(b.o, active ? 1 : 0, 0.12);
    if (!still) b.rot = (b.rot + (12 + Math.min(Math.abs(vel), 3000) * 0.08) * dt * dir) % 360;
    badge.style.transform = `translate3d(${b.x}px, ${b.y}px, 0) translate(-50%, -50%) scale(${b.s})`;
    badge.style.opacity = b.o.toFixed(3);
    badge.firstChild.style.transform = `rotate(${b.rot}deg)`;
    badge.style.visibility = b.o < 0.01 ? 'hidden' : 'visible';

    if (still) return;
    // Nastri: velocità e verso seguono lo scroll
    const speed = (70 + Math.min(Math.abs(vel), 4000) * 0.35) * dir;
    for (const m of marquees) {
      const half = m.el.scrollWidth / 2;
      if (!half) continue;
      m.x = (((m.x - speed * dt) % half) - half) % half;
      m.el.style.transform = `translate3d(${m.x}px, 0, 0)`;
    }
    // Parallasse dell'apertura
    if (y < innerHeight * 1.2) {
      tiles.style.transform = `translate3d(0, ${y * 0.32}px, 0) scale(${1 - Math.min(y / innerHeight, 1) * 0.06})`;
      hand.style.translate = `0 ${y * 0.12}px`;
    }
  };
  raf = requestAnimationFrame(tick);
  return () => { cancelAnimationFrame(raf); removeEventListener('pointermove', onMove); };
}

/** Pulsanti magnetici e piani che si inclinano verso il cursore */
export function initHover(root) {
  if (!finePointer() || reduced()) return () => {};
  const offs = [];
  const on = (el, ev, fn) => { el.addEventListener(ev, fn); offs.push(() => el.removeEventListener(ev, fn)); };
  root.querySelectorAll('[data-magnetic]').forEach((el) => {
    const k = parseFloat(el.dataset.magnetic) || 0.3;
    on(el, 'pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.translate = `${(e.clientX - r.left - r.width / 2) * k}px ${(e.clientY - r.top - r.height / 2) * k}px`;
    });
    on(el, 'pointerleave', () => { el.style.translate = ''; });
  });
  root.querySelectorAll('.plan').forEach((el) => {
    on(el, 'pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      el.style.setProperty('--gx', `${x * 100}%`); el.style.setProperty('--gy', `${y * 100}%`);
      el.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 7}deg) rotateY(${(x - 0.5) * 9}deg) translateY(-6px)`;
    });
    on(el, 'pointerleave', () => { el.style.transform = ''; });
  });
  return () => offs.forEach((f) => f());
}

/** Il fumetto manda cuori */
export function burstHearts(btn) {
  if (reduced()) return;
  for (let i = 0; i < 9; i++) {
    const h = document.createElement('span');
    h.className = 'heart-fx';
    h.style.setProperty('--hx', `${(Math.random() - 0.5) * 260}px`);
    h.style.setProperty('--hy', `${-80 - Math.random() * 160}px`);
    h.style.setProperty('--hr', `${(Math.random() - 0.5) * 70}deg`);
    h.style.setProperty('--hs', `${0.6 + Math.random() * 0.8}`);
    h.style.animationDelay = `${i * 25}ms`;
    btn.appendChild(h);
    setTimeout(() => h.remove(), 1300);
  }
}
