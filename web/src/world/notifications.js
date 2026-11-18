// "Notifiche vive": un feed di notifiche social in 3D che fluttua davanti alla rete.
// Le card sono disegnate su un atlante canvas (testo vero, nitido a 2x) e vivono nello spazio
// della camera: compaiono con un piccolo rimbalzo, salgono piano, si allontanano e svaniscono.
// Il contenuto segue il capitolo: frustrazione nel "problema", inviti e crediti nel "ciclo", numeri nel "caso".
import * as THREE from 'three';

const W = 640, H = 128, COLS = 3, ROWS = 16, AW = W * COLS, AH = H * ROWS; // 48 card in 1920x2048
const PAD = 14;

// style: warm (persone), credit (soldi), system (Biboost), cold (il caos di prima)
// icon: chat · heart · check · coin · share · spark · alert · star · link
const M = (ch, name, text, meta, style = 'warm', icon = 'chat') => ({ ch, name, text, meta, style, icon });
export const MESSAGES = [
  M(0, 'Maria R.', 'Te lo consiglio davvero, vai da Beauty Star!', 'ora', 'warm', 'chat'),
  M(0, 'Giulia B.', 'Chi mi consigli per la laminazione ciglia?', '2 min', 'warm', 'chat'),
  M(0, 'Luca C.', 'Ha condiviso il tuo invito su WhatsApp', '5 min', 'warm', 'share'),
  M(0, 'Sara G.', 'Ha messo mi piace al tuo post', '8 min', 'warm', 'heart'),
  M(0, 'Biboost', 'Maria ha portato una nuova amica', 'ora', 'system', 'star'),
  M(1, 'Agenzia Social', 'Fattura di novembre: €800', 'ieri', 'cold', 'alert'),
  M(1, 'Web agency', 'Il sito sarà aggiornato tra 3 settimane', '2 gg', 'cold', 'alert'),
  M(1, 'Ads Manager', 'Budget esaurito. Risultati: non disponibili', '3 gg', 'cold', 'alert'),
  M(1, 'Copywriter', 'Il post per sabato slitta a lunedì', '4 gg', 'cold', 'alert'),
  M(1, 'Commercialista', 'Quanti clienti vi hanno portato le ads?', '1 sett', 'cold', 'alert'),
  M(2, 'Biboost', 'Post pubblicato su Instagram e sul blog', 'ora', 'system', 'check'),
  M(2, 'Biboost AI', 'Bozza pronta: newsletter di dicembre', '1 min', 'system', 'spark'),
  M(2, 'Biboost', 'Sito aggiornato con le nuove promo', '3 min', 'system', 'check'),
  M(2, 'Biboost', 'Un solo report: sito, social, passaparola', '6 min', 'system', 'star'),
  M(3, 'Biboost', 'Link inviato a 100 clienti fedeli', 'ora', 'system', 'link'),
  M(3, 'Giulia B.', 'Ha aperto l’invito di Maria', '1 min', 'warm', 'link'),
  M(3, 'Giulia B.', 'Prenotato! Grazie per lo sconto del 15%', '4 min', 'warm', 'check'),
  M(3, 'Biboost', '+€20 di credito per Maria', 'ora', 'credit', 'coin'),
  M(3, 'Maria R.', 'Sabato uso i miei €20, che bello', '9 min', 'warm', 'heart'),
  M(3, 'Biboost AI', 'Il post sulle ciglia converte di più: ne preparo un altro', '12 min', 'system', 'spark'),
  M(4, 'Beauty Star', '40 Ambassador attivi questo mese', 'oggi', 'system', 'star'),
  M(4, 'Beauty Star', '300 click sui link di passaparola', 'oggi', 'system', 'link'),
  M(4, 'Beauty Star', '25 nuovi clienti, tutti pagati', 'oggi', 'credit', 'check'),
  M(4, 'Biboost', 'CAC del mese: €20 invece di €100', 'oggi', 'credit', 'coin'),
  M(4, 'Davide C.', 'Livello Argento sbloccato', '20 min', 'warm', 'star'),
  M(5, 'Studio Ferri', 'Piano Starter attivato', 'ora', 'system', 'check'),
  M(5, 'Salone Aurora', 'Passato a Professional: gamification attiva', '3 min', 'system', 'star'),
  M(5, 'Gruppo Vela', 'All-in-One: contenuti gestiti dal team', '7 min', 'credit', 'spark'),
  M(6, 'Roadmap', 'Fase 1: 20 clienti beta, CAC validato', 'mese 9', 'system', 'check'),
  M(6, 'Roadmap', 'Fase 2: contenuti AI e community online', 'mese 12', 'system', 'spark'),
  M(6, 'Roadmap', 'Fase 3: marketplace e API per franchising', 'mese 24', 'system', 'link'),
  M(7, 'Biboost', 'Break-even previsto a 14 mesi', 'piano', 'credit', 'coin'),
  M(7, 'Biboost', 'ARR proiettato: €3,1M su 1.000 clienti', 'anno 3', 'credit', 'star'),
  M(7, 'Nuovo contatto', 'Richiesta demo da un investitore', 'ora', 'system', 'chat'),
  M(7, 'Biboost', 'Margine di contribuzione: 88%', 'piano', 'system', 'check'),
];
// Card generate dal click nel vuoto
const CLICK_MSGS = [
  M(-1, 'Tu', 'Hai messo mi piace a Beauty Star', 'ora', 'warm', 'heart'),
  M(-1, 'Tu', 'Hai condiviso il tuo link personale', 'ora', 'warm', 'share'),
  M(-1, 'Biboost', 'Un amico ha aperto il tuo invito', 'ora', 'system', 'link'),
  M(-1, 'Biboost', '+€20 di credito sul tuo profilo', 'ora', 'credit', 'coin'),
];
const ALL = [...MESSAGES, ...CLICK_MSGS];

const AVATAR = ['#f2a48c', '#8cc9d3', '#b7a6e0', '#9fd7b4', '#f3cf8a', '#9ab8e8', '#e8a7c3'];
const INK = '#0f2a2c', DIM = '#4a6569', MUTE = '#7d9396', PEACH = '#e07a5a', TEAL = '#2f7f8b';

function drawAtlas() {
  const c = document.createElement('canvas');
  c.width = AW; c.height = AH;
  const g = c.getContext('2d');
  const font = (w, s) => `${w} ${s}px "Inter Tight", system-ui, sans-serif`;
  ALL.forEach((m, i) => {
    const x = (i % COLS) * W, y = Math.floor(i / COLS) * H;
    g.save();
    g.translate(x, y);
    const cold = m.style === 'cold';
    // card con ombra morbida e offset
    g.shadowColor = 'rgba(15, 42, 44, 0.16)';
    g.shadowBlur = 14;
    g.shadowOffsetY = 5;
    g.fillStyle = cold ? '#eef2f3' : '#ffffff';
    g.beginPath();
    g.roundRect(PAD, PAD - 4, W - PAD * 2, H - PAD * 2, 26);
    g.fill();
    g.shadowColor = 'transparent';
    g.strokeStyle = m.style === 'credit' ? 'rgba(224, 122, 90, 0.55)' : 'rgba(15, 42, 44, 0.08)';
    g.lineWidth = 2;
    g.stroke();
    // avatar
    const ax = PAD + 50, ay = H / 2 - 4, ar = 30;
    g.beginPath();
    g.arc(ax, ay, ar, 0, Math.PI * 2);
    if (cold) g.fillStyle = '#b9c6c8';
    else if (m.style === 'system' || m.style === 'credit') g.fillStyle = m.style === 'credit' ? PEACH : TEAL;
    else g.fillStyle = AVATAR[(m.name.charCodeAt(0) + m.name.length) % AVATAR.length];
    g.fill();
    g.fillStyle = '#fff';
    if (m.style === 'system' || m.style === 'credit') {
      // marchio Biboost: pentagono con punto
      g.strokeStyle = '#fff'; g.lineWidth = 3;
      g.beginPath();
      [[0, -15], [14, -5], [9, 13], [-9, 13], [-14, -5]].forEach(([px, py], k) => (k ? g.lineTo(ax + px, ay + py) : g.moveTo(ax + px, ay + py)));
      g.closePath(); g.stroke();
      g.beginPath(); g.arc(ax, ay + 1, 4.5, 0, Math.PI * 2); g.fill();
    } else {
      g.font = font(600, 26);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(m.name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase(), ax, ay + 1);
    }
    // badge icona
    const bx = ax + 22, by = ay + 20;
    g.beginPath(); g.arc(bx, by, 13, 0, Math.PI * 2);
    g.fillStyle = '#fff'; g.fill();
    g.beginPath(); g.arc(bx, by, 10.5, 0, Math.PI * 2);
    g.fillStyle = cold ? '#9aa9ab' : m.icon === 'heart' || m.icon === 'coin' ? PEACH : TEAL;
    g.fill();
    drawIcon(g, m.icon, bx, by);
    // testi
    const tx = ax + ar + 22, tw = W - PAD * 2 - (tx - PAD) - 74;
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.font = font(600, 24);
    g.fillStyle = cold ? DIM : m.style === 'credit' ? PEACH : INK;
    g.fillText(m.name, tx, ay - 6);
    g.font = font(400, 22);
    g.fillStyle = cold ? MUTE : DIM;
    g.fillText(fit(g, m.text, tw + 60), tx, ay + 24);
    g.font = font(400, 18);
    g.fillStyle = MUTE;
    g.textAlign = 'right';
    g.fillText(m.meta, W - PAD - 22, ay - 6);
    g.restore();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function fit(g, s, max) {
  if (g.measureText(s).width <= max) return s;
  while (s.length > 4 && g.measureText(s + '…').width > max) s = s.slice(0, -1);
  return s.trimEnd() + '…';
}

function drawIcon(g, icon, x, y) {
  g.save();
  g.translate(x, y);
  g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = 2.2; g.lineCap = 'round'; g.lineJoin = 'round';
  const path = (pts) => { g.beginPath(); pts.forEach(([a, b], k) => (k ? g.lineTo(a, b) : g.moveTo(a, b))); };
  switch (icon) {
    case 'heart': g.beginPath(); g.moveTo(0, 5); g.bezierCurveTo(-8, 0, -6, -6, -2.5, -5); g.bezierCurveTo(-1, -4.5, 0, -3, 0, -2); g.bezierCurveTo(0, -3, 1, -4.5, 2.5, -5); g.bezierCurveTo(6, -6, 8, 0, 0, 5); g.fill(); break;
    case 'check': path([[-4.5, 0], [-1.5, 3.5], [4.5, -3.5]]); g.stroke(); break;
    case 'coin': g.font = '700 13px "Inter Tight", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('€', 0, 1); break;
    case 'share': [[-4, 0], [4, -4], [4, 4]].forEach(([a, b]) => { g.beginPath(); g.arc(a, b, 2, 0, 7); g.fill(); }); path([[-4, 0], [4, -4]]); g.stroke(); path([[-4, 0], [4, 4]]); g.stroke(); break;
    case 'spark': path([[0, -6], [1.6, -1.6], [6, 0], [1.6, 1.6], [0, 6], [-1.6, 1.6], [-6, 0], [-1.6, -1.6]]); g.closePath(); g.fill(); break;
    case 'alert': path([[0, -4.5], [0, 1]]); g.stroke(); g.beginPath(); g.arc(0, 4, 1.3, 0, 7); g.fill(); break;
    case 'star': path(Array.from({ length: 10 }, (_, k) => { const r = k % 2 ? 2.6 : 6; const a = -Math.PI / 2 + (k * Math.PI) / 5; return [Math.cos(a) * r, Math.sin(a) * r]; })); g.closePath(); g.fill(); break;
    case 'link': g.lineWidth = 2; g.beginPath(); g.ellipse(-2.2, 0, 3.6, 2.4, -0.6, 0, 7); g.stroke(); g.beginPath(); g.ellipse(2.2, 0, 3.6, 2.4, -0.6, 0, 7); g.stroke(); break;
    default: g.beginPath(); g.roundRect(-5.5, -4.5, 11, 8, 3); g.fill(); path([[-2, 3], [-3.5, 6], [1, 3]]); g.fill(); // chat
  }
  g.restore();
}

/**
 * @param {{ camera: THREE.PerspectiveCamera, coarse: boolean, reducedMotion: boolean }} o
 */
export function createNotifications({ camera, coarse, reducedMotion }) {
  const SLOTS = coarse ? 2 : 4; // meno card, mai ripetute, mai accavallate
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geo.index = quad.index;
  geo.setAttribute('position', quad.getAttribute('position'));
  geo.setAttribute('uv', quad.getAttribute('uv'));
  const attr = (n) => new THREE.InstancedBufferAttribute(new Float32Array(SLOTS * n), n).setUsage(THREE.DynamicDrawUsage);
  const aPos = attr(3), aCell = attr(1), aAlpha = attr(1), aScale = attr(1), aTilt = attr(1), aHover = attr(1), aDepth = attr(1);
  Object.entries({ aPos, aCell, aAlpha, aScale, aTilt, aHover, aDepth }).forEach(([k, v]) => geo.setAttribute(k, v));
  geo.instanceCount = SLOTS;

  const fontsReady = document.fonts?.load ? Promise.all([document.fonts.load('600 24px "Inter Tight"'), document.fonts.load('400 22px "Inter Tight"')]).catch(() => {}) : Promise.resolve();
  const ready = Promise.race([fontsReady, new Promise((r) => setTimeout(r, 1500))]); // non aspettare all'infinito il font
  const uniforms = { uAtlas: { value: null }, uAspect: { value: W / H }, uHaze: { value: new THREE.Color('#e8f2f4') } };
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, uniforms,
    vertexShader: `
      attribute vec3 aPos; attribute float aCell, aAlpha, aScale, aTilt, aHover, aDepth;
      uniform float uAspect; varying vec2 vUv; varying float vAlpha, vHover, vDepth;
      void main(){
        vec2 p = position.xy * vec2(uAspect, 1.0) * aScale;
        float c = cos(aTilt), s = sin(aTilt);
        p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
        vec4 mv = modelViewMatrix * vec4(aPos, 1.0);
        mv.xy += p;
        gl_Position = projectionMatrix * mv;
        float col = mod(aCell, ${COLS}.0), row = floor(aCell / ${COLS}.0);
        vUv = vec2((col + uv.x) / ${COLS}.0, 1.0 - (row + 1.0 - uv.y) / ${ROWS}.0);
        vAlpha = aAlpha; vHover = aHover; vDepth = aDepth;
      }`,
    fragmentShader: `
      uniform sampler2D uAtlas; uniform vec3 uHaze; varying vec2 vUv; varying float vAlpha, vHover, vDepth;
      void main(){
        vec4 t = texture2D(uAtlas, vUv);
        vec3 c = mix(t.rgb, uHaze, vDepth * 0.45);          // le card lontane si perdono nella foschia
        float a = t.a * vAlpha * (1.0 - vDepth * 0.35);
        if (a < 0.01) discard;
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  mesh.visible = false;
  camera.add(mesh);
  ready.then(() => { uniforms.uAtlas.value = drawAtlas(); mesh.visible = true; });

  const rnd = Math.random;
  const ray = new THREE.Raycaster();
  const v = new THREE.Vector3();
  const v2 = new THREE.Vector2();
  const slots = Array.from({ length: SLOTS }, (_, i) => ({ ndc: [0, 0], alive: false, wait: 0.4 + i * 0.9, t: 0, life: 8, msg: 0, pos: new THREE.Vector3(), depth: 6, tilt: 0, hover: 0, pop: 0, liked: 0 }));
  const used = new Map(); // ultimo utilizzo per messaggio: evita ripetizioni ravvicinate
  let chapter = 0, clock = 0;

  // Zona libera dal testo del capitolo (in NDC); su mobile solo la fascia alta
  function zone(shift, mobile) {
    if (mobile) return [lerp(-0.25, 0.25, rnd()), lerp(0.38, 0.8, rnd())];
    if (shift < -0.05) return [lerp(0.3, 0.6, rnd()), lerp(-0.36, 0.74, rnd())];
    if (shift > 0.05) return [lerp(-0.6, -0.26, rnd()), lerp(-0.55, 0.7, rnd())];
    const side = rnd() < 0.5 ? -1 : 1;
    return [side * lerp(0.62, 0.7, rnd()), lerp(-0.6, 0.7, rnd())];
  }
  const lerp = (a, b, t) => a + (b - a) * t;
  let s_lastScore = 1;
  // Sceglie tra più candidati il punto più lontano dalle card già visibili: niente accavallamenti
  function pickSpot(shift, mobile, self) {
    const others = slots.filter((o) => o !== self && o.alive).map((o) => o.ndc);
    const asp = camera.aspect || 1.6;
    let best = null, bestScore = -1;
    for (let k = 0; k < 24; k++) {
      const c = zone(shift, mobile);
      const score = others.length ? Math.min(...others.map((o) => Math.hypot((c[0] - o[0]) * asp, (c[1] - o[1]) * 2.2))) : 1;
      if (score > bestScore) { bestScore = score; best = c; }
    }
    s_lastScore = bestScore;
    return best;
  }

  function chooseMsg(ch) {
    const pool = MESSAGES.map((m, i) => [m, i]).filter(([m]) => m.ch === ch);
    const busy = new Set(slots.filter((s) => s.alive).map((s) => s.msg));
    const free = pool.filter(([, i]) => !busy.has(i)).sort((a, b) => (used.get(a[1]) ?? -99) - (used.get(b[1]) ?? -99));
    const pick = free.length ? free[Math.floor(rnd() * Math.min(2, free.length))][1] : pool[0][1];
    used.set(pick, clock);
    return pick;
  }

  function place(s, ndc, shiftNow, mobile) {
    const [x, y] = ndc || pickSpot(shiftNow, mobile, s);
    s.ndc = [x, y];
    s.depth = mobile ? lerp(5, 7, rnd()) : lerp(5, 11, rnd());
    v2.set(x, y);
    ray.setFromCamera(v2, camera);
    v.copy(ray.ray.origin).addScaledVector(ray.ray.direction, s.depth);
    camera.worldToLocal(s.pos.copy(v));
    s.tilt = (rnd() - 0.5) * 0.08;
  }

  function spawn(s, { shift, mobile, msg = null, ndc = null }) {
    s.alive = true;
    s.t = 0;
    s.life = reducedMotion ? 9 : lerp(7, 10, rnd());
    s.msg = msg ?? chooseMsg(chapter);
    s.liked = 0;
    s.mobile = mobile;
    place(s, ndc, shift, mobile);
  }

  return {
    mesh,
    setChapter(ch) {
      if (ch === chapter) return;
      chapter = ch;
      // al cambio capitolo le card vecchie lasciano spazio alle nuove, scaglionate
      slots.forEach((s, i) => { if (s.alive) s.life = Math.min(s.life, s.t + 0.6 + i * 0.12); else s.wait = 0.3 + i * 0.35; });
    },
    /** @returns index della card sotto il puntatore, o -1 */
    hit(pointer, w, h) {
      if (!mesh.visible) return -1;
      let best = -1, bestDepth = Infinity;
      slots.forEach((s, i) => {
        if (!s.alive || s.t < 0.3) return;
        const scale = cardScale(s);
        v.copy(s.pos).applyMatrix4(camera.matrixWorld).project(camera);
        const cx = (v.x * 0.5 + 0.5) * w, cy = (-v.y * 0.5 + 0.5) * h;
        // mezza larghezza in pixel: proietta un punto spostato a destra di mezza card
        v.copy(s.pos).add(new THREE.Vector3((W / H) * scale * 0.5, scale * 0.5, 0)).applyMatrix4(camera.matrixWorld).project(camera);
        const hw = Math.abs((v.x * 0.5 + 0.5) * w - cx), hh = Math.abs((-v.y * 0.5 + 0.5) * h - cy) * 0.72;
        const px = (pointer.x * 0.5 + 0.5) * w, py = (-pointer.y * 0.5 + 0.5) * h;
        if (Math.abs(px - cx) < hw && Math.abs(py - cy) < hh && s.depth < bestDepth) { best = i; bestDepth = s.depth; }
      });
      return best;
    },
    /** Like su una card: rimbalzo + ritorna la posizione nel mondo per la raffica di cuori. */
    like(i, out) {
      const s = slots[i];
      s.pop = 1;
      s.liked = 1;
      s.life = Math.max(s.life, s.t + 3);
      return out.copy(s.pos).applyMatrix4(camera.matrixWorld);
    },
    /** Click nel vuoto: nasce una notifica nel punto cliccato. */
    spawnAt(ndc, shift, mobile) {
      const s = slots.reduce((a, b) => (!b.alive ? b : !a.alive ? a : b.t / b.life > a.t / a.life ? b : a));
      spawn(s, { shift, mobile, msg: MESSAGES.length + Math.floor(rnd() * CLICK_MSGS.length), ndc: [ndc.x, ndc.y + 0.08] });
      s.depth = Math.min(s.depth, 6.5);
      place(s, [ndc.x, ndc.y + 0.08], shift, mobile);
      s.pop = 1;
    },
    update(dt, time, { shift, mobile, hovered, pointerS }) {
      clock += dt;
      slots.forEach((s, i) => {
        if (!s.alive) {
          s.wait -= dt;
          // le notifiche vivono solo nella prima sezione
          if (s.wait <= 0 && mesh.visible && chapter === 0) {
            const busy = new Set(slots.filter((o) => o.alive).map((o) => o.msg));
            const freeMsg = MESSAGES.some((m, k) => m.ch === 0 && !busy.has(k));
            const spot = pickSpot(shift, mobile, s);
            if (freeMsg && s_lastScore > 0.62) spawn(s, { shift, mobile, ndc: spot }); else s.wait = 0.5;
          }
          aAlpha.array[i] = 0;
          return;
        }
        s.t += dt;
        const into = Math.min(1, s.t / 0.55);
        const out = Math.max(0, Math.min(1, (s.life - s.t) / 0.8));
        if (s.t >= s.life) { s.alive = false; s.wait = 0.6 + rnd() * 1.6; aAlpha.array[i] = 0; return; }
        s.hover = lerp(s.hover, hovered === i ? 1 : 0, 1 - Math.exp(-10 * dt));
        s.pop = Math.max(0, s.pop - dt * 2.2);
        // rimbalzo d'ingresso (molla smorzata) + pop del like
        const spring = 1 - Math.exp(-7 * s.t) * Math.cos(11 * s.t);
        const scale = cardScale(s) * (0.75 + 0.25 * spring) * (1 + s.hover * 0.1 + Math.sin(s.pop * Math.PI) * 0.12);
        const rise = reducedMotion ? 0 : s.t * 0.06;
        const par = (12 - s.depth) * 0.02;
        aPos.array[i * 3] = s.pos.x - pointerS.x * par;
        aPos.array[i * 3 + 1] = s.pos.y + rise - pointerS.y * par * 0.6;
        aPos.array[i * 3 + 2] = s.pos.z + s.hover * 0.8 - (1 - out) * 1.2; // in hover si avvicina, all'uscita si allontana
        aCell.array[i] = s.msg;
        aAlpha.array[i] = Math.min(into, out);
        aScale.array[i] = scale;
        aTilt.array[i] = s.tilt * (1 - s.hover) + (reducedMotion ? 0 : Math.sin(time * 0.6 + i) * 0.012);
        aHover.array[i] = s.hover;
        aDepth.array[i] = Math.max(0, Math.min(1, (s.depth - 5) / 6)) * (1 - s.hover);
      });
      aPos.needsUpdate = aCell.needsUpdate = aAlpha.needsUpdate = aScale.needsUpdate = aTilt.needsUpdate = aHover.needsUpdate = aDepth.needsUpdate = true;
    },
    dispose() {
      camera.remove(mesh);
      geo.dispose();
      mat.dispose();
      uniforms.uAtlas.value?.dispose();
    },
  };

  function cardScale(s) {
    // altezza della card in unità mondo: costante a schermo indipendentemente dalla profondità
    // le lontane restano un po' più piccole: la profondità si legge
    return s.depth * (s.mobile ? 0.05 : 0.092) * (1 - Math.max(0, s.depth - 5) / 6 * 0.28);
  }
}
