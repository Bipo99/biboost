// Mondo 3D persistente di Biboost: un GRAFO SOCIALE vivo, in tema chiaro.
// Al centro la PMI (bolla iridescente), attorno Ambassador e amici come avatar collegati da archi;
// condivisioni e crediti viaggiano lungo le connessioni. Un solo renderer, una sola scena:
// lo scroll nativo guida lo stato (CHAPTERS), il puntatore aggiunge luce, campo, trascinamento, raffiche di like.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createNotifications } from './notifications.js';

const SKY_TOP = new THREE.Color('#fbfdfe');
const SKY_LOW = new THREE.Color('#dcecef');
const HAZE = new THREE.Color('#e8f2f4');
const INK = new THREE.Color('#12302f');
const TEAL = new THREE.Color('#2f7f8b');
const FROST = new THREE.Color('#8cc9d3');
const PEACH = new THREE.Color('#ee8a6b');
const GREY = new THREE.Color('#9fb2b5');
// Palette avatar: pastelli caldi e freddi, nessun colore di brand esterni
const PASTEL = ['#f2a48c', '#8cc9d3', '#b7a6e0', '#9fd7b4', '#f3cf8a', '#9ab8e8', '#e8a7c3'].map((c) => new THREE.Color(c));

// Icone nell'atlante 4x4 (R = riempimento colorato, G = glifo bianco)
const IC = { avatar: 0, store: 1, heart: 2, chat: 3, share: 4, at: 5, hash: 6, euro: 7, ring: 8, web: 9, mega: 10, pen: 11, chart: 12, one: 13, two: 14, three: 15 };

// ── Ledger dei capitoli ─────────────────────────────────────────────────────
// frac: fornitori scollegati · mods: fornitori visibili · amb: ambassador · act: attivi
// links: connessioni · friends: amici · flows: condivisioni · pulses: crediti · tiers · road · glow · fog
export const CHAPTERS = [
  { id: 'hero', shift: -0.16, cam: [0, 0.3, 7.6], look: [0, 0.05, 0], fov: 40, w: { frac: 0, mods: 0, amb: 0.42, act: 0.3, links: 0.14, friends: 0, flows: 0, pulses: 0, tiers: 0, road: 0, glow: 0.8, fog: 0.02 } },
  { id: 'problema', shift: 0.2, cam: [4.2, 1.4, 8.4], look: [0, 0, 0], fov: 46, w: { frac: 1, mods: 1, amb: 0, act: 0, links: 0, friends: 0, flows: 0, pulses: 0, tiers: 0, road: 0, glow: 0.2, fog: 0.022 } },
  { id: 'ecosistema', shift: -0.3, cam: [-5.0, 1.9, 8.0], look: [0.4, 0.1, 0], fov: 42, w: { frac: 0, mods: 1, amb: 0.25, act: 0, links: 0.12, friends: 0, flows: 0, pulses: 0, tiers: 0, road: 0, glow: 1.0, fog: 0.02 } },
  { id: 'ciclo', shift: 0.2, cam: [0.5, 6.4, 10.2], look: [0, 0, 0], fov: 48, w: { frac: 0, mods: 0.35, amb: 1, act: 0.5, links: 0.5, friends: 0.4, flows: 0.6, pulses: 0, tiers: 0, road: 0, glow: 1.0, fog: 0.018 } },
  { id: 'caso', shift: -0.2, cam: [7.6, 2.8, 13.2], look: [0, 0.3, 0], fov: 48, w: { frac: 0, mods: 0.25, amb: 1, act: 1, links: 1, friends: 1, flows: 1, pulses: 1, tiers: 0, road: 0, glow: 1.2, fog: 0.014 } },
  { id: 'prezzi', shift: 0, cam: [0, -5.0, 7.6], look: [0, -6.1, 0], fov: 42, w: { frac: 0, mods: 0.25, amb: 1, act: 1, links: 1, friends: 1, flows: 0.5, pulses: 0.4, tiers: 1, road: 0, glow: 0.9, fog: 0.018 } },
  { id: 'roadmap', shift: -0.18, cam: [2.8, -4.8, 7.0], look: [0, -6.2, -12], fov: 46, w: { frac: 0, mods: 0.25, amb: 1, act: 1, links: 1, friends: 1, flows: 0.5, pulses: 0.4, tiers: 0, road: 1, glow: 0.9, fog: 0.022 } },
  { id: 'fase1', tunnel: 1, shift: 0, cam: [0.35, -6.0, -2.8], look: [0, -6.05, -16], fov: 46, w: { frac: 0, mods: 0.25, amb: 1, act: 1, links: 1, friends: 1, flows: 0.5, pulses: 0.4, tiers: 0, road: 1, glow: 0.9, fog: 0.022 } },
  { id: 'fase2', tunnel: 1, shift: 0, cam: [-0.35, -6.0, -12.8], look: [0, -6.05, -26], fov: 46, w: { frac: 0, mods: 0.25, amb: 1, act: 1, links: 1, friends: 1, flows: 0.5, pulses: 0.4, tiers: 0, road: 1, glow: 0.9, fog: 0.022 } },
  { id: 'fase3', tunnel: 1, shift: 0, cam: [0.35, -6.0, -22.8], look: [0, -6.05, -36], fov: 46, w: { frac: 0, mods: 0.25, amb: 1, act: 1, links: 1, friends: 1, flows: 0.5, pulses: 0.4, tiers: 0, road: 1, glow: 0.9, fog: 0.022 } },
  { id: 'investitori', shift: 0, cam: [0, 7.5, 25], look: [0, -0.6, 0], fov: 44, w: { frac: 0, mods: 0.25, amb: 1, act: 1, links: 1, friends: 1, flows: 1, pulses: 1, tiers: 1, road: 1, glow: 1.3, fog: 0.01 } },
];

const TAU = Math.PI * 2;
const PHASE_Z = [-8, -18, -28]; // portali delle tre fasi nel tunnel
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (v) => Math.min(1, Math.max(0, v));

function rng(seed = 7) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ reducedMotion?: boolean,
 *   onHover?: (info: null | { kind: 'core' } | { kind: 'ambassador', index: number, active: boolean } | { kind: 'module', index: number }) => void,
 *   canDrag?: (target: EventTarget) => boolean }} opts
 */
export function createWorld(canvas, { reducedMotion = false, onHover, canDrag = () => false, phases = [] } = {}) {
  const rand = rng(1118);
  const coarse = matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !coarse, powerPreference: 'high-performance', alpha: false });
  let dprCap = coarse ? 1.5 : 1.75;
  renderer.setPixelRatio(Math.min(devicePixelRatio, dprCap));
  renderer.toneMapping = THREE.LinearToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(HAZE, 0.02);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 220);
  const world = new THREE.Group(); // la rete: ruota col trascinamento
  scene.add(world);
  scene.add(camera); // le notifiche vivono nello spazio della camera
  const notes = createNotifications({ camera, coarse, reducedMotion });
  const atlas = makeAtlas();

  // ── Cielo: gradiente, griglia di punti, luce del cursore, onda del click ──
  const skyU = {
    uTop: { value: SKY_TOP }, uLow: { value: SKY_LOW }, uPeach: { value: PEACH }, uTeal: { value: TEAL },
    uMouse: { value: new THREE.Vector2(0.5, 0.5) }, uRes: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 }, uWave: { value: new THREE.Vector3(0.5, 0.5, -1) }, uGlow: { value: 0 },
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(150, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
      fragmentShader: `
        uniform vec3 uTop, uLow, uPeach, uTeal; uniform vec2 uMouse, uRes; uniform float uTime, uGlow; uniform vec3 uWave; varying vec3 vDir;
        void main(){
          float h = smoothstep(-0.6, 0.7, vDir.y);
          vec3 col = mix(uLow, uTop, h);
          vec2 uv = gl_FragCoord.xy / uRes;
          vec2 asp = vec2(uRes.x / uRes.y, 1.0);
          float d = length((uv - uMouse) * asp);
          // griglia di punti: si accende vicino al cursore (la rete è ovunque)
          vec2 g = fract(gl_FragCoord.xy / 28.0) - 0.5;
          float dotm = smoothstep(0.09, 0.0, length(g));
          col = mix(col, uTeal, dotm * (0.05 + 0.22 * exp(-d * d * 14.0) * uGlow));
          col += uPeach * exp(-d * d * 8.0) * 0.12 * uGlow;
          if (uWave.z >= 0.0) {
            float r = uWave.z * 1.3;
            float dw = length((uv - uWave.xy) * asp);
            col = mix(col, uPeach, exp(-pow((dw - r) * 24.0, 2.0)) * (1.0 - uWave.z) * 0.4);
          }
          gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    }),
  );
  sky.frustumCulled = false;
  scene.add(sky);

  const key = new THREE.DirectionalLight(0xffffff, 1.2);
  key.position.set(4, 8, 6);
  const rim = new THREE.DirectionalLight(PEACH, 0.7);
  rim.position.set(-6, -3, -4);
  scene.add(key, rim, new THREE.HemisphereLight(0xffffff, 0xcfe3e7, 0.9));

  // ── Centro: la PMI dentro una bolla iridescente con orbite ─────────────
  const bubble = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 64, 32),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false,
      iridescence: 1, iridescenceIOR: 1.4, iridescenceThicknessRange: [200, 700], clearcoat: 1, clearcoatRoughness: 0,
      envMapIntensity: 2.2, specularIntensity: 1,
    }),
  );
  bubble.renderOrder = 3;
  const orbits = [1.7, 2.25].map((r, i) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 6, 160), new THREE.MeshBasicMaterial({ color: i ? TEAL : PEACH, transparent: true, opacity: 0.35 }));
    m.rotation.x = Math.PI / 2 + (i ? 0.35 : -0.25);
    return m;
  });
  const coreGroup = new THREE.Group();
  coreGroup.add(bubble, ...orbits);
  world.add(coreGroup);

  // ── Insiemi di billboard (avatar, icone) ──────────────────────────────
  const net = createBillboards(atlas, 600, { near: 14, far: 42 }); // centro, moduli, ambassador, anelli, amici, flussi
  net.mesh.renderOrder = 4;
  world.add(net.mesh);
  const bg = createBillboards(atlas, 220, { near: 12, far: 46 }); // reazioni nello sfondo + raffiche
  bg.mesh.renderOrder = 2;
  scene.add(bg.mesh);

  let cursorSlot = 0;
  const slot = (n) => { const s = cursorSlot; cursorSlot += n; return s; };
  const S_CORE = slot(1);
  const S_MOD = slot(4);
  const AMB = 100, ACTIVE = 40, FR = 300, SHARES = 36, COINS = 25;
  const S_AMB = slot(AMB);
  const S_RING = slot(ACTIVE);
  const S_FR = slot(FR);
  const S_SHARE = slot(SHARES);
  const S_COIN = slot(COINS);
  net.count(cursorSlot);

  net.set(S_CORE, { icon: IC.store, color: PEACH, scale: 0.95, alpha: 1 });

  // Moduli / fornitori: web, social, contenuti, pubblicità
  const MODS = [IC.web, IC.mega, IC.pen, IC.chart];
  const modData = MODS.map((icon, i) => {
    const a = (i / 4) * TAU + 0.4;
    const scatter = new THREE.Vector3(Math.cos(a) * 3.7, (i % 2 ? 1 : -1) * 1.15, Math.sin(a) * 2.6);
    return { icon, a, scatter, pos: new THREE.Vector3(), push: new THREE.Vector3(), hover: 0 };
  });

  // Ambassador: avatar in orbita, 40 attivi con anello pesca
  const ambData = Array.from({ length: AMB }, (_, i) => ({
    r: 3.0 + rand() * 1.7, a: (i / AMB) * TAU + rand() * 0.2, y: (rand() - 0.5) * 1.5,
    speed: 0.035 + rand() * 0.04, tilt: (rand() - 0.5) * 0.5, active: i < ACTIVE,
    color: PASTEL[i % PASTEL.length], pos: new THREE.Vector3(), push: new THREE.Vector3(), hover: 0, show: 0,
  }));

  // Amici: guscio esterno; 25 diventano clienti (colore pesca)
  const frHome = [];
  const frData = [];
  const converted = new Set(Array.from({ length: COINS }, (_, i) => (i * 12 + 5) % FR));
  for (let i = 0; i < FR; i++) {
    frHome.push(new THREE.Vector3(rand() - 0.5, (rand() - 0.5) * 0.7, rand() - 0.5).normalize().multiplyScalar(5.2 + rand() * 2.6));
    frData.push({ pos: new THREE.Vector3(), push: new THREE.Vector3(), color: converted.has(i) ? PEACH : PASTEL[(i * 3) % PASTEL.length], conv: converted.has(i) });
  }
  const friendAmb = Array.from({ length: FR }, (_, i) => i % ACTIVE);

  // ── Connessioni: archi curvi con impulsi che scorrono ───────────────────
  const SEG = 8;
  const L_MOD = 0, L_AMB = 4, L_FR = 4 + AMB, LINKS = 4 + AMB + FR;
  const linkPos = new Float32Array(LINKS * SEG * 6);
  const aT = new Float32Array(LINKS * SEG * 2);
  const aOrder = new Float32Array(LINKS * SEG * 2);
  const aWarm = new Float32Array(LINKS * SEG * 2);
  const aKind = new Float32Array(LINKS * SEG * 2);
  for (let l = 0; l < LINKS; l++) {
    const order = l < L_AMB ? 0 : l < L_FR ? ((l - L_AMB) / AMB) * 0.45 : 0.45 + ((l - L_FR) / FR) * 0.55;
    const warm = l < L_AMB ? 1 : l < L_FR ? (l - L_AMB < ACTIVE ? 1 : 0.15) : 0.55;
    for (let s = 0; s < SEG; s++) {
      for (let e = 0; e < 2; e++) {
        const k = (l * SEG + s) * 2 + e;
        aT[k] = (s + e) / SEG;
        aOrder[k] = order;
        aWarm[k] = warm;
        aKind[k] = l < L_AMB ? 1 : 0;
      }
    }
  }
  const linkGeo = new THREE.BufferGeometry();
  linkGeo.setAttribute('position', new THREE.BufferAttribute(linkPos, 3).setUsage(THREE.DynamicDrawUsage));
  linkGeo.setAttribute('aT', new THREE.BufferAttribute(aT, 1));
  linkGeo.setAttribute('aOrder', new THREE.BufferAttribute(aOrder, 1));
  linkGeo.setAttribute('aWarm', new THREE.BufferAttribute(aWarm, 1));
  linkGeo.setAttribute('aKind', new THREE.BufferAttribute(aKind, 1));
  const linkMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      uReveal: { value: 0 }, uAct: { value: 0 }, uTime: { value: 0 }, uFrac: { value: 0 }, uMods: { value: 0 },
      uCold: { value: TEAL }, uWarm: { value: PEACH }, uGrey: { value: GREY },
    },
    vertexShader: `attribute float aT, aOrder, aWarm, aKind; varying float vT, vO, vW, vK;
      void main(){ vT = aT; vO = aOrder; vW = aWarm; vK = aKind; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float uReveal, uAct, uTime, uFrac, uMods; uniform vec3 uCold, uWarm, uGrey; varying float vT, vO, vW, vK;
      void main(){
        float a; vec3 c;
        if (vK > 0.5) {
          // fornitori: collegati e caldi, oppure spezzati e tratteggiati
          float dash = step(0.45, fract(vT * 9.0));
          float gap = smoothstep(0.2, 0.05, abs(vT - 0.55));
          a = uMods * mix(0.55, 0.35 * dash * (1.0 - gap), uFrac);
          c = mix(uWarm, uGrey, uFrac);
        } else {
          float rev = smoothstep(vO, vO + 0.08, uReveal);
          float pulse = exp(-pow(fract(vT * 0.999 - uTime * 0.35 + vO * 13.0) - 0.5, 2.0) * 70.0);
          c = mix(uCold, uWarm, vW * uAct);
          a = rev * (0.12 + 0.22 * vW * uAct + pulse * 0.55 * vW * uAct);
        }
        if (a < 0.003) discard;
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const links = new THREE.LineSegments(linkGeo, linkMat);
  links.frustumCulled = false;
  links.renderOrder = 1;
  world.add(links);
  const ctrl = Array.from({ length: LINKS }, () => new THREE.Vector3());
  const linkA = Array.from({ length: LINKS }, () => new THREE.Vector3());
  const linkB = Array.from({ length: LINKS }, () => new THREE.Vector3());

  // Flussi: condivisioni (fumetti/cuori/condividi) verso gli amici, crediti € che tornano al centro
  const SHARE_ICONS = [IC.chat, IC.heart, IC.share, IC.chat, IC.heart];
  const shareData = Array.from({ length: SHARES }, (_, i) => ({ link: L_FR + ((i * 17) % FR), phase: rand(), speed: 0.18 + rand() * 0.14, icon: SHARE_ICONS[i % SHARE_ICONS.length], color: PASTEL[i % PASTEL.length] }));
  const coinFriends = [...converted];
  const coinData = coinFriends.map((f, i) => ({ friend: f, phase: i / COINS + rand() * 0.05, speed: 0.13 + rand() * 0.08 }));

  // ── Piani: tre reti di dimensione crescente ───────────────────────────
  const tierGroup = new THREE.Group();
  tierGroup.position.set(0, -6.2, 0);
  scene.add(tierGroup);
  const TIER_SPEC = [{ x: -2.7, n: 3, r: 0.7, s: 0.42 }, { x: 0, n: 6, r: 0.95, s: 0.56 }, { x: 2.7, n: 11, r: 1.25, s: 0.72 }];
  const tierCount = TIER_SPEC.reduce((a, t) => a + 1 + t.n, 0);
  const tiers = createBillboards(atlas, tierCount, { near: 30, far: 60 });
  tiers.count(tierCount);
  tiers.mesh.renderOrder = 4;
  tierGroup.add(tiers.mesh);
  const tierLinePos = new Float32Array((tierCount - 3) * 6);
  const tierLineGeo = new THREE.BufferGeometry();
  tierLineGeo.setAttribute('position', new THREE.BufferAttribute(tierLinePos, 3).setUsage(THREE.DynamicDrawUsage));
  const tierLines = new THREE.LineSegments(tierLineGeo, new THREE.LineBasicMaterial({ color: TEAL, transparent: true, opacity: 0.35 }));
  tierLines.frustumCulled = false;
  tierGroup.add(tierLines);
  const tierFloor = new THREE.Mesh(new THREE.RingGeometry(3.9, 3.925, 128), new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0.3, side: THREE.DoubleSide }));
  tierFloor.rotation.x = -Math.PI / 2;
  tierFloor.position.y = -1.2;
  tierGroup.add(tierFloor);

  // ── Roadmap: un tunnel di anelli; le fasi scorrono sui portali mentre la camera ci vola dentro ──
  const road = new THREE.Group();
  road.position.set(0, -6.2, 0);
  scene.add(road);
  const roadLine = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 42, 6), new THREE.MeshBasicMaterial({ color: PEACH, transparent: true, opacity: 0 }));
  roadLine.rotation.x = Math.PI / 2;
  roadLine.position.set(0, -2.1, -17);
  road.add(roadLine);
  const ringGeo = new THREE.TorusGeometry(2.6, 0.009, 6, 120);
  const rings = [];
  for (let z = 2; z >= -38; z -= 2) {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0 }));
    m.position.z = z;
    road.add(m);
    rings.push(m);
  }
  const portals = PHASE_Z.map((z, i) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.95, 0.024, 8, 160), new THREE.MeshBasicMaterial({ color: i === 0 ? PEACH : TEAL, transparent: true, opacity: 0 }));
    ring.position.z = z;
    road.add(ring);
    return ring;
  });
  // Persone che si aggiungono lungo le pareti: più si avanza, più la rete è fitta
  const PEOPLE = coarse ? 40 : 70;
  const people = createBillboards(atlas, PEOPLE, { near: 18, far: 40 });
  people.count(PEOPLE);
  people.mesh.renderOrder = 4;
  road.add(people.mesh);
  const peopleData = Array.from({ length: PEOPLE }, (_, i) => {
    const t = Math.sqrt(rand());
    return { a: rand() * TAU, z: -1 - t * 35, r: 2.25 + rand() * 0.25, s: 0.18 + rand() * 0.12, color: PASTEL[i % PASTEL.length], sp: (rand() - 0.5) * 0.25 };
  });
  // Card delle fasi: testo vero disegnato su canvas, una per portale
  const phaseCards = PHASE_Z.map((z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false }));
    m.position.set(0, 0.1, z + 0.02);
    m.visible = false;
    m.renderOrder = 6;
    road.add(m);
    return m;
  });
  const phaseFonts = document.fonts?.load
    ? Promise.all(['400 84px "Instrument Serif"', '300 30px "Inter Tight"', '500 22px "JetBrains Mono"'].map((f) => document.fonts.load(f))).catch(() => {})
    : Promise.resolve();
  Promise.race([phaseFonts, new Promise((r) => setTimeout(r, 1800))]).then(() => {
    phases.slice(0, 3).forEach((ph, i) => {
      const wide = drawPhaseCard(ph, i, false);
      const tall = drawPhaseCard(ph, i, true);
      [wide, tall].forEach((t) => { t.anisotropy = renderer.capabilities.getMaxAnisotropy(); });
      phaseCards[i].userData = { wide, tall, layout: '' };
      phaseCards[i].visible = true;
    });
  });

  // ── Sfondo: reazioni social che fluttuano + raffiche di like al click ──
  const REACT = coarse ? 50 : 80;
  const BURST = 60;
  bg.count(BURST);
  const REACT_ICONS = [IC.heart, IC.chat, IC.at, IC.hash, IC.share, IC.heart, IC.avatar];
  // Strato di reazioni nello spazio della camera: profondità 16–34, dimensione a schermo costante,
  // salgono piano e rientrano dal basso senza scatti; si dissolvono vicino ai bordi e dal lato del testo.
  const reactLayer = new THREE.Group();
  camera.add(reactLayer);
  const reactSet = createBillboards(atlas, REACT, { near: 60, far: 90 });
  reactSet.count(REACT);
  reactSet.mesh.renderOrder = 1;
  reactLayer.add(reactSet.mesh);
  const reactData = Array.from({ length: REACT }, (_, i) => ({
    u: rand() * 2 - 1, v: rand() * 2 - 1, depth: 16 + rand() * 18,
    icon: REACT_ICONS[i % REACT_ICONS.length], color: PASTEL[(i * 5) % PASTEL.length],
    px: 26 + rand() * 12, sp: 0.018 + rand() * 0.025, ph: rand() * TAU, push: new THREE.Vector2(),
  }));
  const burstData = Array.from({ length: BURST }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, icon: IC.heart, color: PEACH }));
  let burstIdx = 0;

  // Onde d'urto del click
  const waves = Array.from({ length: 4 }, () => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 96), new THREE.MeshBasicMaterial({ color: PEACH, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    m.visible = false;
    scene.add(m);
    return { m, t: 1, origin: new THREE.Vector3() };
  });
  let waveIdx = 0;


  // ── Stato e input ─────────────────────────────────────────────────────
  const state = { progress: 0, pointer: new THREE.Vector2(), pointerS: new THREE.Vector2(), inside: false, hoverCore: 0, hoverAmb: -1, hoverMod: -1, spinY: 0, spinX: 0, velY: 0, velX: 0, flash: 0 };
  const drag = { on: false, moved: 0, x: 0, y: 0, id: -1 };
  const raycaster = new THREE.Raycaster();
  const plane = new THREE.Plane();
  const cursorW = new THREE.Vector3(999, 999, 999);
  const cursorL = new THREE.Vector3(999, 999, 999);
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();
  const tmp3 = new THREE.Vector3();
  const invWorld = new THREE.Matrix4();
  const UP = new THREE.Vector3(0, 1, 0);
  const tmpCol = new THREE.Color();
  const tmpV2 = new THREE.Vector2();
  const tmpOrigin = new THREE.Vector3();
  let shiftNow = 0;
  let w = 1, h = 1, aspect = 1;

  function resize() {
    w = canvas.clientWidth || innerWidth;
    h = canvas.clientHeight || innerHeight;
    aspect = w / h;
    renderer.setSize(w, h, false);
    const pr = renderer.getPixelRatio();
    skyU.uRes.value.set(w * pr, h * pr);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  const toNdc = (e) => state.pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  function onMove(e) {
    toNdc(e);
    state.inside = true;
    if (drag.on && e.pointerId === drag.id) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      state.velY = dx * 0.006;
      state.velX = dy * 0.003;
      state.spinY += state.velY;
      state.spinX = Math.max(-0.5, Math.min(0.5, state.spinX + state.velX));
    }
  }
  function onDown(e) {
    if (e.button !== 0 || !canDrag(e.target)) return;
    toNdc(e);
    Object.assign(drag, { on: true, moved: 0, x: e.clientX, y: e.clientY, id: e.pointerId });
    document.documentElement.classList.add('is-dragging');
  }
  function onUp(e) {
    if (!drag.on || e.pointerId !== drag.id) return;
    drag.on = false;
    document.documentElement.classList.remove('is-dragging');
    if (drag.moved < 6) {
      const card = notes.hit(state.pointer, w, h);
      if (card >= 0) burst(notes.like(card, tmpOrigin));
      else { burst(); if (Math.round(state.progress) === 0) notes.spawnAt(state.pointer, shiftNow, aspect < 0.85); }
    }
  }
  const onLeave = () => { state.inside = false; };
  addEventListener('pointermove', onMove, { passive: true });
  addEventListener('pointerdown', onDown, { passive: true });
  addEventListener('pointerup', onUp, { passive: true });
  addEventListener('pointercancel', onUp, { passive: true });
  document.addEventListener('pointerleave', onLeave);

  /** Click: onda + raffica di like/cuori dal punto cliccato + spinta radiale sulla rete. */
  function burst(at = null) {
    const origin = at || (cursorW.x < 900 ? cursorW : camLook);
    const wv = waves[waveIdx++ % waves.length];
    wv.t = 0; wv.origin.copy(origin); wv.m.visible = true;
    skyU.uWave.value.set((state.pointer.x + 1) / 2, (state.pointer.y + 1) / 2, 0);
    state.flash = 1;
    const icons = [IC.heart, IC.heart, IC.chat, IC.share, IC.heart, IC.euro];
    for (let k = 0; k < 14; k++) {
      const b = burstData[burstIdx++ % BURST];
      b.p.copy(origin);
      b.v.set(rand() - 0.5, rand() * 0.8 + 0.2, rand() - 0.5).normalize().multiplyScalar(2.2 + rand() * 2.4);
      b.life = 1;
      b.icon = icons[k % icons.length];
      b.color = k % 3 === 0 ? PEACH : PASTEL[(k * 2) % PASTEL.length];
    }
    const kick = (pos, push, strength) => {
      tmp.copy(pos).sub(cursorL);
      const d = tmp.length();
      if (d < 6 && d > 1e-4) push.addScaledVector(tmp.multiplyScalar(1 / d), strength * (1 - d / 6));
    };
    ambData.forEach((d) => kick(d.pos, d.push, 1.5));
    frData.forEach((d) => kick(d.pos, d.push, 1.3));
    modData.forEach((d) => kick(d.pos, d.push, 1.2));
  }

  function sample(p) {
    const i = Math.min(CHAPTERS.length - 1, Math.floor(p));
    const j = Math.min(CHAPTERS.length - 1, i + 1);
    const t = smooth(clamp01(p - i));
    const A = CHAPTERS[i], B = CHAPTERS[j];
    const wv = {};
    for (const k in A.w) wv[k] = lerp(A.w[k], B.w[k], t);
    const portrait = aspect < 0.85 ? (0.85 - aspect) / 0.4 : 0;
    const tun = lerp(A.tunnel || 0, B.tunnel || 0, t); // dentro il tunnel la camera non arretra
    const pull = 1 + clamp01(portrait) * 0.55 * (1 - tun);
    const look = A.look.map((v, k) => lerp(v, B.look[k], t));
    const cam = A.cam.map((v, k) => lerp(v, B.cam[k], t));
    tmp.set(cam[0] - look[0], cam[1] - look[1], cam[2] - look[2]).multiplyScalar(pull);
    camPos.set(look[0] + tmp.x, look[1] + tmp.y, look[2] + tmp.z);
    camLook.set(look[0], look[1], look[2]);
    camera.fov = lerp(A.fov, B.fov, t) + clamp01(portrait) * 8;
    const shift = aspect > 1.1 ? lerp(A.shift, B.shift, t) : 0;
    shiftNow = lerp(A.shift, B.shift, t);
    camera.setViewOffset(w, h, shift * w * 0.5, aspect < 0.85 ? h * 0.17 * (1 - tun) : 0, w, h);
    return wv;
  }

  const FIELD_R = 1.9;
  function repel(pos, push, center, strength, dt) {
    if (center.x < 900) {
      tmp2.copy(pos).sub(center);
      const d = tmp2.length();
      if (d < FIELD_R && d > 1e-4) push.addScaledVector(tmp2.multiplyScalar(1 / d), (1 - d / FIELD_R) ** 2 * strength * dt * 14);
    }
    push.multiplyScalar(Math.exp(-2.6 * dt));
    if (push.lengthSq() > 4) push.setLength(2);
  }

  /** Arco quadratico tra a e b: il controllo si gonfia verso l'esterno e verso l'alto. */
  function arcCtrl(a, b, out) {
    out.addVectors(a, b).multiplyScalar(0.5);
    const len = a.distanceTo(b);
    tmp3.copy(out);
    if (tmp3.lengthSq() < 1e-6) tmp3.set(0, 1, 0);
    out.addScaledVector(tmp3.normalize(), len * 0.16).addScaledVector(UP, len * 0.1);
    return out;
  }
  function arcAt(a, c, b, t, out) {
    const u = 1 - t;
    return out.set(
      u * u * a.x + 2 * u * t * c.x + t * t * b.x,
      u * u * a.y + 2 * u * t * c.y + t * t * b.y,
      u * u * a.z + 2 * u * t * c.z + t * t * b.z,
    );
  }

  // Proiezione schermo per l'hover su avatar (billboard: niente raycast su triangoli)
  function screenDist(local) {
    tmp.copy(local).applyMatrix4(world.matrixWorld).project(camera);
    if (tmp.z > 1) return Infinity;
    return Math.hypot((tmp.x - state.pointer.x) * w * 0.5, (tmp.y - state.pointer.y) * h * 0.5);
  }

  let raf = 0, last = 0, time = 0, running = true, frameMs = 16, slow = 0, lastHover = '';
  let frameNo = 0, lastPX = 9, lastPY = 9, lastHoverInfo = null, lastCardHover = -1;

  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
    last = now;
    if (!reducedMotion) time += dt;

    frameMs = lerp(frameMs, dt * 1000, 0.05);
    if (frameMs > 25 && ++slow > 90 && dprCap > 1) {
      dprCap = Math.max(1, dprCap - 0.25);
      renderer.setPixelRatio(Math.min(devicePixelRatio, dprCap));
      resize();
      slow = 0;
    }

    const wv = sample(state.progress);
    state.pointerS.lerp(state.pointer, 1 - Math.exp(-3 * dt));
    if (!drag.on) { camPos.x += state.pointerS.x * 0.35; camPos.y += state.pointerS.y * 0.22; }
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    scene.fog.density = wv.fog;
    notes.setChapter(Math.round(state.progress));

    if (!drag.on) {
      state.velY *= Math.exp(-1.8 * dt);
      state.velX *= Math.exp(-3 * dt);
      state.spinY += state.velY + (reducedMotion ? 0 : dt * 0.025);
      state.spinX *= Math.exp(-0.8 * dt);
    }
    world.rotation.set(state.spinX, state.spinY, 0);
    world.updateMatrixWorld();
    invWorld.copy(world.matrixWorld).invert();

    raycaster.setFromCamera(state.pointer, camera);
    const fieldOn = coarse ? drag.on || state.flash > 0 : state.inside;
    if (fieldOn) {
      camera.getWorldDirection(tmp);
      plane.setFromNormalAndCoplanarPoint(tmp, camLook);
      if (raycaster.ray.intersectPlane(plane, cursorW)) cursorL.copy(cursorW).applyMatrix4(invWorld);
      else { cursorW.set(999, 999, 999); cursorL.set(999, 999, 999); }
    } else { cursorW.set(999, 999, 999); cursorL.set(999, 999, 999); }

    skyU.uMouse.value.set((state.pointerS.x + 1) / 2, (state.pointerS.y + 1) / 2);
    skyU.uTime.value = time;
    skyU.uGlow.value = lerp(skyU.uGlow.value, state.inside && !coarse ? 1 : 0, 1 - Math.exp(-3 * dt));
    if (skyU.uWave.value.z >= 0) { skyU.uWave.value.z += dt * 0.9; if (skyU.uWave.value.z > 1) skyU.uWave.value.z = -1; }
    state.flash = Math.max(0, state.flash - dt * 1.6);

    // Hover: bolla, moduli, ambassador
    let hover = lastHoverInfo;
    let cardHover = lastCardHover;
    frameNo++;
    const moved = state.pointer.x !== lastPX || state.pointer.y !== lastPY;
    if (!coarse && state.inside && !drag.on && (moved || frameNo % 8 === 0)) {
      lastPX = state.pointer.x; lastPY = state.pointer.y;
      hover = null; cardHover = -1;
      cardHover = notes.hit(state.pointer, w, h);
      if (cardHover >= 0) hover = { kind: 'card', index: cardHover };
      if (!hover && raycaster.intersectObject(bubble, false).length) hover = { kind: 'core' };
      if (!hover && wv.mods > 0.3) modData.forEach((d, i) => { if (!hover && screenDist(d.pos) < 34) hover = { kind: 'module', index: i }; });
      if (!hover && wv.amb > 0.3) {
        let best = 22, bi = -1;
        for (let i = 0; i < AMB; i++) { if (ambData[i].show < 0.5) continue; const sd = screenDist(ambData[i].pos); if (sd < best) { best = sd; bi = i; } }
        if (bi >= 0) hover = { kind: 'ambassador', index: bi, active: ambData[bi].active };
      }
      lastHoverInfo = hover; lastCardHover = cardHover;
    } else if (coarse || !state.inside || drag.on) { hover = null; cardHover = -1; lastHoverInfo = null; lastCardHover = -1; }
    state.hoverCore = lerp(state.hoverCore, hover?.kind === 'core' ? 1 : 0, 1 - Math.exp(-6 * dt));
    state.hoverAmb = hover?.kind === 'ambassador' ? hover.index : -1;
    state.hoverMod = hover?.kind === 'module' ? hover.index : -1;
    const hk = hover ? `${hover.kind}:${hover.index ?? ''}` : '';
    if (hk !== lastHover) { lastHover = hk; onHover?.(hover); }

    notes.update(dt, time, { shift: shiftNow, mobile: aspect < 0.85, hovered: cardHover, pointerS: state.pointerS });

    // Centro
    const beat = 1 + Math.sin(time * 2.2) * 0.03;
    const coreS = (1 - wv.frac * 0.35) * (1 + state.hoverCore * 0.12 + state.flash * 0.15) * beat;
    bubble.scale.setScalar(coreS);
    orbits.forEach((o, i) => { o.rotation.z = time * (i ? -0.12 : 0.18); o.material.opacity = (0.18 + wv.glow * 0.2) * (1 - wv.frac * 0.6); o.scale.setScalar(coreS); });
    net.set(S_CORE, { x: 0, y: 0, z: 0, icon: IC.store, color: tmpCol.copy(PEACH).lerp(GREY, clamp01((wv.frac - 0.3) * 1.2)), scale: 0.95 * coreS * (0.8 + wv.glow * 0.2), alpha: 1 });

    // Moduli/fornitori
    modData.forEach((d, i) => {
      const a = d.a + time * 0.12;
      tmp.set(Math.cos(a) * 2.75, (i % 2 ? 0.7 : -0.7) + Math.sin(time * 0.7 + i) * 0.2, Math.sin(a) * 2.75);
      d.pos.lerpVectors(tmp, d.scatter, smooth(wv.frac));
      d.pos.y += Math.sin(time * 0.9 + i * 2) * 0.15 * wv.frac;
      repel(d.pos, d.push, cursorL, 1, dt);
      d.pos.add(d.push);
      d.hover = lerp(d.hover, state.hoverMod === i ? 1 : 0, 1 - Math.exp(-10 * dt));
      net.set(S_MOD + i, { x: d.pos.x, y: d.pos.y, z: d.pos.z, icon: d.icon, color: wv.frac > 0.5 ? GREY : TEAL, scale: 0.62 * smooth(clamp01(wv.mods)) * (1 + d.hover * 0.35), alpha: wv.mods });
      linkA[L_MOD + i].set(0, 0, 0);
      linkB[L_MOD + i].copy(d.pos);
    });

    // Ambassador + anelli degli attivi
    for (let i = 0; i < AMB; i++) {
      const d = ambData[i];
      d.show = smooth(clamp01(wv.amb * 1.4 - (i / AMB) * 0.4));
      const a = d.a + time * d.speed;
      const r = d.r * (0.45 + d.show * 0.55);
      d.pos.set(Math.cos(a) * r, d.y + Math.sin(a * 2) * 0.15 + Math.cos(a) * d.tilt * r * 0.3, Math.sin(a) * r);
      repel(d.pos, d.push, cursorL, 1, dt);
      d.pos.add(d.push);
      d.hover = lerp(d.hover, state.hoverAmb === i ? 1 : 0, 1 - Math.exp(-10 * dt));
      const lit = d.active ? wv.act : 0;
      const sc = d.show * (d.active ? 0.34 : 0.26) * (1 + d.hover * 0.6);
      net.set(S_AMB + i, { x: d.pos.x, y: d.pos.y, z: d.pos.z, icon: IC.avatar, color: d.color, scale: sc, alpha: d.show });
      if (i < ACTIVE) net.set(S_RING + i, { x: d.pos.x, y: d.pos.y, z: d.pos.z, icon: IC.ring, color: PEACH, scale: sc * 1.32, alpha: d.show * Math.max(lit, d.hover) });
      linkA[L_AMB + i].set(0, 0, 0);
      linkB[L_AMB + i].copy(d.pos);
    }

    // Amici
    const frRot = time * 0.015;
    const frVis = wv.friends;
    for (let i = 0; i < FR; i++) {
      const d = frData[i];
      d.pos.copy(frHome[i]).applyAxisAngle(UP, frRot);
      repel(d.pos, d.push, cursorL, 0.9, dt);
      d.pos.add(d.push);
      const showT = smooth(clamp01(frVis * 1.3 - (i / FR) * 0.3));
      net.set(S_FR + i, { x: d.pos.x, y: d.pos.y, z: d.pos.z, icon: IC.avatar, color: d.conv && wv.pulses > 0.3 ? PEACH : d.color, scale: 0.16 * showT * (d.conv ? 1.2 : 1), alpha: showT * 0.95 });
      linkA[L_FR + i].copy(ambData[friendAmb[i]].pos);
      linkB[L_FR + i].copy(d.pos);
    }

    // Archi
    linkMat.uniforms.uReveal.value = wv.links * 1.1;
    linkMat.uniforms.uAct.value = wv.act;
    linkMat.uniforms.uTime.value = time;
    linkMat.uniforms.uFrac.value = wv.frac;
    linkMat.uniforms.uMods.value = wv.mods;
    links.visible = wv.links > 0.01 || wv.mods > 0.01;
    if (links.visible) {
      for (let l = 0; l < LINKS; l++) {
        const A = linkA[l], B = linkB[l], C = arcCtrl(A, B, ctrl[l]);
        let o = l * SEG * 6;
        arcAt(A, C, B, 0, tmp);
        for (let s = 1; s <= SEG; s++) {
          linkPos[o] = tmp.x; linkPos[o + 1] = tmp.y; linkPos[o + 2] = tmp.z;
          arcAt(A, C, B, s / SEG, tmp);
          linkPos[o + 3] = tmp.x; linkPos[o + 4] = tmp.y; linkPos[o + 5] = tmp.z;
          o += 6;
        }
      }
      linkGeo.attributes.position.needsUpdate = true;
    }

    // Condivisioni: ambassador → amico
    const fl = wv.flows * wv.act;
    for (let i = 0; i < SHARES; i++) {
      const d = shareData[i];
      const t = (d.phase + time * d.speed) % 1;
      arcAt(linkA[d.link], ctrl[d.link], linkB[d.link], smooth(t), tmp);
      const fade = Math.sin(t * Math.PI);
      net.set(S_SHARE + i, { x: tmp.x, y: tmp.y, z: tmp.z, icon: d.icon, color: d.icon === IC.heart ? PEACH : d.color, scale: 0.2 * fl * (0.6 + fade * 0.4), alpha: fl * fade });
    }
    // Crediti: amico → ambassador → centro
    for (let i = 0; i < COINS; i++) {
      const d = coinData[i];
      const t = (d.phase + time * d.speed) % 1;
      const lf = L_FR + d.friend, la = L_AMB + friendAmb[d.friend];
      if (t < 0.5) arcAt(linkB[lf], ctrl[lf], linkA[lf], smooth(t * 2), tmp);
      else arcAt(linkB[la], ctrl[la], linkA[la], smooth((t - 0.5) * 2), tmp);
      net.set(S_COIN + i, { x: tmp.x, y: tmp.y, z: tmp.z, icon: IC.euro, color: PEACH, scale: 0.24 * wv.pulses, alpha: wv.pulses * Math.min(1, Math.sin(t * Math.PI) * 3) });
    }
    net.update();

    // Piani
    tierGroup.visible = wv.tiers > 0.01;
    if (tierGroup.visible) {
      let k = 0, li = 0;
      TIER_SPEC.forEach((t, ti) => {
        const grow = smooth(clamp01(wv.tiers * 1.5 - ti * 0.2));
        const cy = Math.sin(time * 0.8 + ti) * 0.08 + ti * 0.1;
        tiers.set(k++, { x: t.x, y: cy, z: 0, icon: IC.store, color: ti === 1 ? PEACH : TEAL, scale: t.s * grow, alpha: grow });
        for (let n = 0; n < t.n; n++) {
          const a = (n / t.n) * TAU + time * (0.3 - ti * 0.06) + state.pointerS.x * 0.5;
          const px = t.x + Math.cos(a) * t.r * grow, py = cy + Math.sin(a * 2 + ti) * 0.18, pz = Math.sin(a) * t.r * grow;
          tiers.set(k++, { x: px, y: py, z: pz, icon: IC.avatar, color: PASTEL[(n + ti * 2) % PASTEL.length], scale: 0.2 * grow, alpha: grow });
          tierLinePos.set([t.x, cy, 0, px, py, pz], li * 6);
          li++;
        }
      });
      tiers.update();
      tierLineGeo.attributes.position.needsUpdate = true;
      tierLines.material.opacity = 0.35 * wv.tiers;
      tierFloor.material.opacity = 0.3 * wv.tiers;
    }

    // Roadmap: tunnel
    road.visible = wv.road > 0.01;
    if (road.visible) {
      roadLine.material.opacity = wv.road * 0.7;
      rings.forEach((m, i) => {
        m.material.opacity = wv.road * 0.32 * smooth(clamp01(wv.road * 1.4 - i * 0.02));
        m.rotation.z = time * 0.05 + i * 0.3;
        m.scale.setScalar(1 + Math.sin(time * 1.2 - i * 0.45) * 0.015); // il tunnel "respira"
      });
      portals.forEach((p, i) => {
        p.material.opacity = wv.road * 0.75;
        p.rotation.z = time * (0.1 + i * 0.05);
      });
      // Le card arrivano dal lato mentre ti avvicini e si dissolvono quando le attraversi
      phaseCards.forEach((m, i) => {
        const dist = camPos.z - PHASE_Z[i];
        const approach = smooth(clamp01((16 - dist) / 9));
        const leave = smooth(clamp01((dist - 0.6) / 1.8));
        m.material.opacity = wv.road * approach * leave;
        const side = i % 2 ? -1 : 1;
        m.position.x = side * (1 - approach) * 2.4;
        m.rotation.y = -side * (1 - approach) * 0.5;
        m.position.y = 0.1 + Math.sin(time * 0.8 + i) * 0.04;
        // layout: orizzontale su schermi larghi, verticale sui telefoni
        const layout = aspect < 0.85 ? 'tall' : 'wide';
        const ud = m.userData;
        if (ud.wide && ud.layout !== layout) {
          ud.layout = layout;
          m.material.map = ud[layout];
          m.material.needsUpdate = true;
        }
        if (layout === 'tall') m.scale.set(2.05, 2.46, 1);
        else m.scale.set(3.6, 1.5, 1);
      });
      for (let i = 0; i < PEOPLE; i++) {
        const d = peopleData[i];
        const a = d.a + time * d.sp;
        const grow = smooth(clamp01(wv.road * 1.5 - (-d.z / 35) * 0.5));
        people.set(i, { x: Math.cos(a) * d.r, y: Math.sin(a) * d.r, z: d.z, icon: IC.avatar, color: d.color, scale: d.s * grow, alpha: grow * 0.9 });
      }
      people.update();
    }

    // Onde
    waves.forEach((wv2) => {
      if (wv2.t >= 1) { wv2.m.visible = false; return; }
      wv2.t = Math.min(1, wv2.t + dt * 1.1);
      const e = 1 - (1 - wv2.t) ** 3;
      wv2.m.position.copy(wv2.origin);
      wv2.m.quaternion.copy(camera.quaternion);
      wv2.m.scale.setScalar(0.2 + e * 5);
      wv2.m.material.opacity = (1 - wv2.t) * 0.6;
    });

    // Reazioni di sfondo + raffiche
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const inTunnel = clamp01(wv.road * 1.2) * (camPos.z < -2 ? 1 : 0);
    for (let i = 0; i < REACT; i++) {
      const d = reactData[i];
      if (!reducedMotion) {
        d.v += dt * d.sp;
        if (d.v > 1.15) { d.v = -1.15; d.u = rand() * 2 - 1; }
      }
      // spinta morbida del cursore in coordinate schermo
      const du = d.u - state.pointerS.x, dv = d.v - state.pointerS.y;
      const dd = Math.hypot(du * aspect, dv);
      if (state.inside && !coarse && dd < 0.35 && dd > 1e-4) d.push.addScaledVector(tmpV2.set(du, dv).normalize(), (1 - dd / 0.35) * dt * 0.6);
      d.push.multiplyScalar(Math.exp(-2 * dt));
      const u = d.u + d.push.x + Math.sin(time * 0.3 + d.ph) * 0.015 - state.pointerS.x * 0.02;
      const v = d.v + d.push.y;
      const z = -d.depth;
      // dissolvenza: bordi in alto/basso, lato del testo, dentro il tunnel
      const edge = clamp01((1.1 - Math.abs(v)) / 0.25);
      const textSide = shiftNow < -0.05 ? clamp01((u + 0.05) / 0.35) : shiftNow > 0.05 ? clamp01((0.05 - u) / 0.35) : 1;
      const alpha = 0.42 * edge * (aspect < 0.85 ? 0.7 : textSide) * (1 - inTunnel * 0.8) * (1 - (d.depth - 16) / 18 * 0.4);
      reactSet.set(i, { x: u * tanH * aspect * d.depth, y: v * tanH * d.depth, z, icon: d.icon, color: d.color, scale: d.px / h * 2 * tanH * d.depth, alpha });
    }
    reactSet.update();
    for (let i = 0; i < BURST; i++) {
      const b = burstData[i];
      if (b.life > 0) {
        b.life = Math.max(0, b.life - dt * 0.75);
        b.v.y -= dt * 1.2;
        b.v.multiplyScalar(Math.exp(-1.2 * dt));
        b.p.addScaledVector(b.v, dt);
      }
      const e = b.life;
      bg.set(i, { x: b.p.x, y: b.p.y, z: b.p.z, icon: b.icon, color: b.color, scale: 0.34 * (0.5 + Math.sin(Math.min(1, (1 - e) * 4) * Math.PI * 0.5) * 0.5), alpha: e > 0 ? Math.min(1, e * 2) : 0 });
    }
    bg.update();

    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);

  function onVisibility() {
    if (document.hidden) { running = false; cancelAnimationFrame(raf); }
    else if (!running) { running = true; last = 0; raf = requestAnimationFrame(frame); }
  }
  document.addEventListener('visibilitychange', onVisibility);

  return {
    setProgress(p) { state.progress = p; },
    burst,
    destroy() {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerdown', onDown);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onUp);
      document.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', onVisibility);
      document.documentElement.classList.remove('is-dragging');
      scene.traverse((o) => {
        o.geometry?.dispose();
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        mats.forEach((m) => m.dispose());
      });
      atlas.dispose();
      phaseCards.forEach((m) => { m.userData.wide?.dispose(); m.userData.tall?.dispose(); });
      notes.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}

// ── Billboard istanziati: un quad per avatar/icona, sempre rivolto alla camera ──
function createBillboards(atlas, max, { near = 14, far = 42 } = {}) {
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geo.index = quad.index;
  geo.setAttribute('position', quad.getAttribute('position'));
  geo.setAttribute('uv', quad.getAttribute('uv'));
  const aPos = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const aScale = new THREE.InstancedBufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage);
  const aIcon = new THREE.InstancedBufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage);
  const aColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const aAlpha = new THREE.InstancedBufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage);
  Object.entries({ aPos, aScale, aIcon, aColor, aAlpha }).forEach(([k, v]) => geo.setAttribute(k, v));
  geo.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uAtlas: { value: atlas }, uHaze: { value: HAZE }, uNear: { value: near }, uFar: { value: far } },
    vertexShader: `
      attribute vec3 aPos; attribute float aScale, aIcon, aAlpha; attribute vec3 aColor;
      uniform float uNear, uFar; varying vec2 vUv, vLocal; varying vec3 vColor; varying float vAlpha, vFog;
      void main(){
        vec4 mv = modelViewMatrix * vec4(aPos, 1.0);
        mv.xy += position.xy * aScale;
        gl_Position = projectionMatrix * mv;
        float col = mod(aIcon, 4.0), row = floor(aIcon / 4.0);
        vUv = vec2((col + uv.x) / 4.0, 1.0 - (row + 1.0 - uv.y) / 4.0);
        vLocal = uv; vColor = aColor; vAlpha = aAlpha;
        vFog = smoothstep(uNear, uFar, -mv.z);
      }`,
    fragmentShader: `
      uniform sampler2D uAtlas; uniform vec3 uHaze; varying vec2 vUv, vLocal; varying vec3 vColor; varying float vAlpha, vFog;
      void main(){
        vec4 t = texture2D(uAtlas, vUv);
        float fill = t.r, glyph = t.g;
        vec3 base = vColor * (0.92 + 0.12 * vLocal.y);       // leggero volume dall'alto
        vec3 c = mix(base, vec3(1.0), glyph);
        float a = max(fill, glyph) * vAlpha * (1.0 - vFog * 0.75);
        if (a < 0.02) discard;
        gl_FragColor = vec4(mix(c, uHaze, vFog * 0.7), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return {
    mesh,
    count(n) { geo.instanceCount = Math.min(max, n); },
    set(i, { x, y, z, icon, color, scale, alpha }) {
      if (x !== undefined) { aPos.array[i * 3] = x; aPos.array[i * 3 + 1] = y; aPos.array[i * 3 + 2] = z; }
      if (icon !== undefined) aIcon.array[i] = icon;
      if (color) { aColor.array[i * 3] = color.r; aColor.array[i * 3 + 1] = color.g; aColor.array[i * 3 + 2] = color.b; }
      if (scale !== undefined) aScale.array[i] = Math.max(0, scale);
      if (alpha !== undefined) aAlpha.array[i] = Math.max(0, alpha);
    },
    update() { aPos.needsUpdate = aScale.needsUpdate = aIcon.needsUpdate = aColor.needsUpdate = aAlpha.needsUpdate = true; },
  };
}

// ── Atlante di icone disegnate a mano (canale R = forma colorata, G = glifo bianco) ──
function makeAtlas() {
  const S = 128, N = 4, SIZE = S * N;
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = SIZE; return c; };
  const cR = mk(), cG = mk();
  const r = cR.getContext('2d'), g = cG.getContext('2d');
  for (const c of [r, g]) { c.fillStyle = '#fff'; c.strokeStyle = '#fff'; c.lineCap = 'round'; c.lineJoin = 'round'; }
  const disc = (c, rad = 54) => { c.beginPath(); c.arc(64, 64, rad, 0, TAU); c.fill(); };
  const text = (c, s, size, y = 66) => { c.font = `600 ${size}px "Inter Tight", system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, 64, y); };
  const cells = [
    // 0 avatar
    () => { disc(r); g.beginPath(); g.arc(64, 50, 17, 0, TAU); g.fill(); g.save(); g.beginPath(); g.arc(64, 64, 54, 0, TAU); g.clip(); g.beginPath(); g.arc(64, 112, 36, Math.PI, 0); g.fill(); g.restore(); },
    // 1 negozio
    () => { disc(r); g.fillRect(36, 40, 56, 14); g.fillRect(40, 56, 48, 32); g.clearRect(58, 68, 12, 20); for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(43 + k * 14, 54, 7, 0, Math.PI); g.fill(); } },
    // 2 cuore
    () => { r.beginPath(); r.moveTo(64, 104); r.bezierCurveTo(20, 76, 14, 44, 38, 32); r.bezierCurveTo(52, 25, 62, 34, 64, 44); r.bezierCurveTo(66, 34, 76, 25, 90, 32); r.bezierCurveTo(114, 44, 108, 76, 64, 104); r.fill(); },
    // 3 fumetto
    () => { r.beginPath(); r.roundRect(16, 26, 96, 64, 24); r.fill(); r.beginPath(); r.moveTo(36, 84); r.lineTo(30, 106); r.lineTo(58, 88); r.fill(); [44, 64, 84].forEach((x) => { g.beginPath(); g.arc(x, 58, 7, 0, TAU); g.fill(); }); },
    // 4 condividi (tre nodi)
    () => { disc(r); g.lineWidth = 7; g.beginPath(); g.moveTo(46, 64); g.lineTo(82, 44); g.moveTo(46, 64); g.lineTo(82, 84); g.stroke(); [[46, 64], [82, 44], [82, 84]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 10, 0, TAU); g.fill(); }); },
    // 5 @
    () => text(r, '@', 96, 62),
    // 6 #
    () => text(r, '#', 100, 68),
    // 7 moneta €
    () => { disc(r, 50); text(g, '€', 62); },
    // 8 anello
    () => { r.lineWidth = 7; r.beginPath(); r.arc(64, 64, 56, 0, TAU); r.stroke(); },
    // 9 web
    () => { disc(r); g.lineWidth = 5; g.beginPath(); g.arc(64, 64, 30, 0, TAU); g.stroke(); g.beginPath(); g.ellipse(64, 64, 13, 30, 0, 0, TAU); g.stroke(); g.beginPath(); g.moveTo(34, 64); g.lineTo(94, 64); g.stroke(); },
    // 10 megafono (social)
    () => { disc(r); g.beginPath(); g.moveTo(38, 56); g.lineTo(78, 38); g.lineTo(78, 90); g.lineTo(38, 72); g.closePath(); g.fill(); g.fillRect(44, 72, 10, 18); g.lineWidth = 5; g.beginPath(); g.arc(80, 64, 14, -0.9, 0.9); g.stroke(); },
    // 11 penna (contenuti)
    () => { disc(r); g.save(); g.translate(64, 64); g.rotate(-Math.PI / 4); g.fillRect(-8, -34, 16, 50); g.beginPath(); g.moveTo(-8, 18); g.lineTo(8, 18); g.lineTo(0, 34); g.fill(); g.restore(); },
    // 12 grafico (pubblicità)
    () => { disc(r); g.fillRect(38, 66, 12, 22); g.fillRect(58, 52, 12, 36); g.fillRect(78, 38, 12, 50); },
    // 13-15 tappe 1, 2, 3
    () => { disc(r); text(g, '1', 64); },
    () => { disc(r); text(g, '2', 64); },
    () => { disc(r); text(g, '3', 64); },
  ];
  cells.forEach((draw, i) => {
    const x = (i % N) * S, y = Math.floor(i / N) * S;
    for (const c of [r, g]) { c.save(); c.translate(x, y); c.beginPath(); c.rect(4, 4, S - 8, S - 8); c.clip(); }
    draw();
    for (const c of [r, g]) c.restore();
  });
  const out = mk();
  const o = out.getContext('2d');
  const dr = r.getImageData(0, 0, SIZE, SIZE).data, dg = g.getImageData(0, 0, SIZE, SIZE).data;
  const img = o.createImageData(SIZE, SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) {
    img.data[i * 4] = dr[i * 4 + 3];
    img.data[i * 4 + 1] = dg[i * 4 + 3];
    img.data[i * 4 + 2] = 0;
    img.data[i * 4 + 3] = 255;
  }
  o.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(out);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ── Card di una fase della roadmap (canvas 2x, testo vero). tall = versione verticale per telefoni ──
function drawPhaseCard(ph, i, tall) {
  const Wc = tall ? 1000 : 1440, Hc = tall ? 1200 : 600;
  const c = document.createElement('canvas');
  c.width = Wc; c.height = Hc;
  const g = c.getContext('2d');
  const warm = i === 0;
  const accent = warm ? '#e07a5a' : '#2f7f8b';
  g.shadowColor = 'rgba(15, 42, 44, 0.18)';
  g.shadowBlur = 40;
  g.shadowOffsetY = 16;
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.roundRect(40, 30, Wc - 80, Hc - 90, 48);
  g.fill();
  g.shadowColor = 'transparent';
  g.lineWidth = 3;
  g.strokeStyle = warm ? 'rgba(224, 122, 90, 0.6)' : 'rgba(47, 127, 139, 0.35)';
  g.stroke();
  const num = (x, y, r) => {
    g.fillStyle = accent;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff';
    g.font = `400 ${Math.round(r * 1.3)}px "Instrument Serif", serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(i + 1), x, y + r * 0.08);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  };
  const meta = ph.n.toUpperCase() + '   ·   ' + ph.m.toUpperCase();
  if (tall) {
    num(170, 190, 84);
    g.font = '500 40px "JetBrains Mono", monospace';
    g.fillStyle = warm ? '#cf5d3b' : '#237683';
    g.fillText(meta, 110, 360);
    g.font = '400 110px "Instrument Serif", serif';
    g.fillStyle = '#0f2a2c';
    const tl = wrapText(g, ph.t, 110, 480, Wc - 220, 104, 2);
    g.font = '300 52px "Inter Tight", sans-serif';
    g.fillStyle = '#3c585c';
    wrapText(g, ph.d, 110, 480 + tl * 104 + 70, Wc - 220, 70, 4);
    g.font = '500 42px "JetBrains Mono", monospace';
    g.fillStyle = '#cf5d3b';
    g.fillText('→  ' + ph.goal.toUpperCase(), 110, Hc - 130);
  } else {
    num(170, 165, 74);
    g.font = '500 30px "JetBrains Mono", monospace';
    g.fillStyle = warm ? '#cf5d3b' : '#237683';
    g.fillText(meta, 290, 145);
    g.font = '400 92px "Instrument Serif", serif';
    g.fillStyle = '#0f2a2c';
    g.fillText(ph.t, 290, 235);
    g.font = '300 42px "Inter Tight", sans-serif';
    g.fillStyle = '#3c585c';
    wrapText(g, ph.d, 110, 360, Wc - 220, 56, 2);
    g.font = '500 32px "JetBrains Mono", monospace';
    g.fillStyle = '#cf5d3b';
    g.fillText('→  ' + ph.goal.toUpperCase(), 110, Hc - 110);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function wrapText(g, text, x, y, max, lh, maxLines) {
  const words = text.split(' ');
  let line = '', n = 0;
  for (const wd of words) {
    const test = line ? line + ' ' + wd : wd;
    if (g.measureText(test).width > max && line) {
      g.fillText(line, x, y + n * lh);
      line = wd;
      if (++n >= maxLines) return n;
    } else line = test;
  }
  if (line) { g.fillText(line, x, y + n * lh); n++; }
  return n;
}
