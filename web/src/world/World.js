// Mondo 3D persistente di Biboost (tema chiaro, "ghiaccio al mattino"): un cristallo (la PMI)
// che si frantuma, si ricompone e accende la sua rete di Ambassador e amici.
// Un solo renderer, una sola scena; lo scroll nativo guida lo stato tramite CHAPTERS,
// il puntatore aggiunge interazione locale: luce, campo repulsivo, trascinamento, onde.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const SKY_TOP = new THREE.Color('#f8fcfd');
const SKY_LOW = new THREE.Color('#d6eaee');
const HAZE = new THREE.Color('#e4eff1');
const INK = new THREE.Color('#12302f');
const TEAL = new THREE.Color('#2f7f8b');
const FROST = new THREE.Color('#7cc4d0');
const ICE = new THREE.Color('#eaf7f9');
const PEACH = new THREE.Color('#ee8a6b');

// ── Ledger dei capitoli: camera + stato del mondo ───────────────────────────
// frac: frattura · amb: ambassador · act: attivi accesi · links: fili · friends: amici
// pulses: conversioni · tiers: piani · road: roadmap · glow: nucleo · fog: foschia
export const CHAPTERS = [
  { id: 'hero', shift: -0.16, cam: [0, 0.25, 6.4], look: [0, 0.05, 0], fov: 38, w: { frac: 0, amb: 0, act: 0, links: 0, friends: 0, pulses: 0, tiers: 0, road: 0, glow: 0.7, fog: 0.022 } },
  { id: 'problema', shift: 0.2, cam: [4.2, 1.4, 7.6], look: [0, 0, 0], fov: 46, w: { frac: 1, amb: 0, act: 0, links: 0, friends: 0, pulses: 0, tiers: 0, road: 0, glow: 0.3, fog: 0.026 } },
  { id: 'ecosistema', shift: -0.22, cam: [-4.6, 1.6, 6.2], look: [0.4, 0.1, 0], fov: 42, w: { frac: 0, amb: 0.25, act: 0, links: 0, friends: 0, pulses: 0, tiers: 0, road: 0, glow: 1.0, fog: 0.022 } },
  { id: 'ciclo', shift: 0.2, cam: [0.5, 6.2, 9.6], look: [0, 0, 0], fov: 48, w: { frac: 0, amb: 1, act: 0.4, links: 0.45, friends: 0.35, pulses: 0, tiers: 0, road: 0, glow: 1.0, fog: 0.02 } },
  { id: 'caso', shift: -0.2, cam: [7.4, 2.6, 12.5], look: [0, 0.3, 0], fov: 48, w: { frac: 0, amb: 1, act: 1, links: 1, friends: 1, pulses: 1, tiers: 0, road: 0, glow: 1.2, fog: 0.016 } },
  { id: 'prezzi', shift: 0, cam: [0, -5.1, 7.4], look: [0, -6.1, 0], fov: 42, w: { frac: 0, amb: 1, act: 1, links: 1, friends: 1, pulses: 0.4, tiers: 1, road: 0, glow: 0.9, fog: 0.02 } },
  { id: 'roadmap', shift: -0.18, cam: [3.4, -4.7, 0.5], look: [0, -6.2, -16], fov: 46, w: { frac: 0, amb: 1, act: 1, links: 1, friends: 1, pulses: 0.4, tiers: 0.3, road: 1, glow: 0.9, fog: 0.018 } },
  { id: 'investitori', shift: 0, cam: [0, 7.5, 25], look: [0, -0.6, 0], fov: 44, w: { frac: 0, amb: 1, act: 1, links: 1, friends: 1, pulses: 1, tiers: 1, road: 1, glow: 1.3, fog: 0.011 } },
];

const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (v) => Math.min(1, Math.max(0, v));

// PRNG deterministico: il mondo è identico a ogni caricamento
function rng(seed = 7) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ reducedMotion?: boolean, onHover?: (info: null | { kind: 'core' } | { kind: 'ambassador', index: number, active: boolean }) => void,
 *           canDrag?: (target: EventTarget) => boolean }} opts
 */
export function createWorld(canvas, { reducedMotion = false, onHover, canDrag = () => false } = {}) {
  const rand = rng(1118);
  const coarse = matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !coarse, powerPreference: 'high-performance', alpha: false });
  let dprCap = coarse ? 1.4 : 1.75;
  renderer.setPixelRatio(Math.min(devicePixelRatio, dprCap));
  renderer.toneMapping = THREE.LinearToneMapping; // su fondo chiaro: bianchi puliti, niente grigio ACES
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(HAZE, 0.022);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 220);
  const world = new THREE.Group(); // ruota col trascinamento
  scene.add(world);

  // ── Cielo interattivo: gradiente + luce morbida che segue il cursore + onde ──
  const skyUniforms = {
    uTop: { value: SKY_TOP }, uLow: { value: SKY_LOW }, uPeach: { value: PEACH }, uFrost: { value: FROST },
    uMouse: { value: new THREE.Vector2(0.5, 0.5) }, uRes: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 }, uWave: { value: new THREE.Vector3(0.5, 0.5, -1) }, uGlow: { value: 1 },
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(150, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyUniforms,
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
      fragmentShader: `
        uniform vec3 uTop, uLow, uPeach, uFrost; uniform vec2 uMouse, uRes; uniform float uTime, uGlow; uniform vec3 uWave; varying vec3 vDir;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
        void main(){
          float h = smoothstep(-0.6, 0.7, vDir.y);
          vec3 col = mix(uLow, uTop, h);
          vec2 uv = gl_FragCoord.xy / uRes;
          vec2 asp = vec2(uRes.x / uRes.y, 1.0);
          // aurora lenta
          float band = sin(vDir.x * 3.0 + uTime * 0.07) * 0.5 + sin(vDir.z * 2.0 - uTime * 0.05) * 0.5;
          col = mix(col, uFrost, smoothstep(0.55, 1.0, band) * 0.10 * (1.0 - h * 0.5));
          // luce del cursore
          float d = length((uv - uMouse) * asp);
          col += uPeach * exp(-d * d * 9.0) * 0.16 * uGlow;
          col += vec3(1.0) * exp(-d * d * 40.0) * 0.10 * uGlow;
          // onda del click
          if (uWave.z >= 0.0) {
            float r = uWave.z * 1.4;
            float dw = length((uv - uWave.xy) * asp);
            float ring = exp(-pow((dw - r) * 26.0, 2.0)) * (1.0 - uWave.z);
            col = mix(col, uPeach, ring * 0.35);
          }
          col += (hash(gl_FragCoord.xy + uTime) - 0.5) * 0.012; // grana anti-banding
          gl_FragColor = vec4(col, 1.0);
        }`,
    }),
  );
  sky.frustumCulled = false;
  scene.add(sky);

  // Luci: key bianca dall'alto, rim pesca dal basso (il calore umano), core interno
  const key = new THREE.DirectionalLight(0xffffff, 1.2);
  key.position.set(4, 8, 6);
  const rim = new THREE.DirectionalLight(PEACH, 0.8);
  rim.position.set(-6, -3, -4);
  const coreLight = new THREE.PointLight(PEACH, 4, 9, 2);
  const cursorLight = new THREE.PointLight(0xffffff, 0, 6, 2);
  scene.add(key, rim, coreLight, cursorLight, new THREE.HemisphereLight(0xffffff, 0xbfd9de, 0.8));

  // ── Il cristallo: la PMI ──────────────────────────────────────────────
  const R = 1.55;
  const crystalGeo = new THREE.IcosahedronGeometry(R, 0);
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: ICE, metalness: 0, roughness: 0.05, transmission: 1, thickness: 1.1, ior: 1.31,
    attenuationColor: new THREE.Color('#b6e3ea'), attenuationDistance: 4.5, clearcoat: 1, clearcoatRoughness: 0.04,
    flatShading: true, transparent: true, envMapIntensity: 1.5, specularIntensity: 1,
  });
  const crystal = new THREE.Mesh(crystalGeo, crystalMat);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(crystalGeo), new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.4 }));
  crystal.add(edges);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), new THREE.MeshBasicMaterial({ color: PEACH.clone(), toneMapped: false }));
  const halo = new THREE.Mesh(new THREE.IcosahedronGeometry(R * 1.32, 1), new THREE.MeshBasicMaterial({ color: TEAL, wireframe: true, transparent: true, opacity: 0.08 }));
  const crystalGroup = new THREE.Group();
  crystalGroup.add(crystal, core, halo);
  world.add(crystalGroup);

  // Schegge: la frammentazione (4 fornitori: web, social, contenuti, ads)
  const SHARDS = 72;
  const shardMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d9f0f4'), roughness: 0.12, metalness: 0, clearcoat: 1, transmission: 0.45, thickness: 0.5,
    ior: 1.31, flatShading: true, transparent: true, envMapIntensity: 1.4,
  });
  const shards = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.26, 0), shardMat, SHARDS);
  shards.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const CLUSTERS = [new THREE.Vector3(1, 0.4, 0.2), new THREE.Vector3(-1, 0.5, -0.2), new THREE.Vector3(0.2, -0.8, 0.6), new THREE.Vector3(-0.3, -0.3, -1)].map((v) => v.normalize());
  const shardData = Array.from({ length: SHARDS }, (_, i) => {
    const dir = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize();
    return {
      home: dir.clone().multiplyScalar(R * 0.92),
      away: CLUSTERS[i % 4].clone().multiplyScalar(3.2 + rand() * 2.4).add(dir.clone().multiplyScalar(0.9 + rand() * 1.2)),
      rot: new THREE.Euler(rand() * 6, rand() * 6, rand() * 6), spin: 0.2 + rand() * 0.8, s: 0.6 + rand() * 0.9,
      push: new THREE.Vector3(), pos: new THREE.Vector3(),
    };
  });
  world.add(shards);

  // ── Ambassador: 100 cristalli in orbita, 40 attivi ───────────────────
  const AMB = 100;
  const ACTIVE = 40;
  const ambMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.25, clearcoat: 1, flatShading: true, envMapIntensity: 1.0 });
  const ambs = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.095, 0), ambMat, AMB);
  ambs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const ambData = Array.from({ length: AMB }, (_, i) => ({
    r: 3.1 + rand() * 1.6, a: (i / AMB) * Math.PI * 2 + rand() * 0.2, y: (rand() - 0.5) * 1.4,
    speed: 0.04 + rand() * 0.05, tilt: (rand() - 0.5) * 0.5, active: i < ACTIVE,
    pos: new THREE.Vector3(), push: new THREE.Vector3(), hover: 0,
  }));
  world.add(ambs);

  // ── Amici: 300 nodi nel guscio esterno ────────────────────────────────
  const FR = 300;
  const frPos = new Float32Array(FR * 3);
  const frHome = [];
  const frPush = [];
  for (let i = 0; i < FR; i++) {
    const v = new THREE.Vector3(rand() - 0.5, (rand() - 0.5) * 0.7, rand() - 0.5).normalize().multiplyScalar(4.8 + rand() * 2.6);
    frHome.push(v);
    frPush.push(new THREE.Vector3());
  }
  const frGeo = new THREE.BufferGeometry();
  frGeo.setAttribute('position', new THREE.BufferAttribute(frPos, 3).setUsage(THREE.DynamicDrawUsage));
  const dotTex = makeDotTexture();
  const frMat = new THREE.PointsMaterial({ color: TEAL, size: 0.11, map: dotTex, transparent: true, depthWrite: false, opacity: 0, alphaTest: 0.01 });
  const friends = new THREE.Points(frGeo, frMat);
  friends.frustumCulled = false;
  world.add(friends);
  const frWorld = Array.from({ length: FR }, () => new THREE.Vector3());

  // ── Fili della rete: core→ambassador (100) + ambassador→amico (300) ───
  const LINKS = AMB + FR;
  const linkPos = new Float32Array(LINKS * 6);
  const linkOrder = new Float32Array(LINKS * 2);
  const linkWarm = new Float32Array(LINKS * 2);
  for (let i = 0; i < LINKS; i++) {
    linkOrder[i * 2] = linkOrder[i * 2 + 1] = i < AMB ? (i / AMB) * 0.45 : 0.45 + ((i - AMB) / FR) * 0.55;
    linkWarm[i * 2] = linkWarm[i * 2 + 1] = i < AMB ? (i < ACTIVE ? 1 : 0.15) : 0.5;
  }
  const linkGeo = new THREE.BufferGeometry();
  linkGeo.setAttribute('position', new THREE.BufferAttribute(linkPos, 3).setUsage(THREE.DynamicDrawUsage));
  linkGeo.setAttribute('aOrder', new THREE.BufferAttribute(linkOrder, 1));
  linkGeo.setAttribute('aWarm', new THREE.BufferAttribute(linkWarm, 1));
  const linkMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uReveal: { value: 0 }, uCold: { value: TEAL }, uWarm: { value: PEACH }, uAct: { value: 0 } },
    vertexShader: `attribute float aOrder; attribute float aWarm; varying float vA; varying float vW; uniform float uReveal;
      void main(){ vA = smoothstep(aOrder, aOrder + 0.08, uReveal); vW = aWarm; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying float vA; varying float vW; uniform vec3 uCold; uniform vec3 uWarm; uniform float uAct;
      void main(){ vec3 c = mix(uCold, uWarm, vW * uAct); gl_FragColor = vec4(c, vA * (0.10 + 0.30 * vW * uAct)); }`,
  });
  const links = new THREE.LineSegments(linkGeo, linkMat);
  links.frustumCulled = false;
  world.add(links);
  const friendAmb = Array.from({ length: FR }, (_, i) => i % ACTIVE);

  // ── Impulsi: 25 conversioni che tornano al centro (il credito) ───────
  const PULSES = 25;
  const plPos = new Float32Array(PULSES * 3);
  const plGeo = new THREE.BufferGeometry();
  plGeo.setAttribute('position', new THREE.BufferAttribute(plPos, 3).setUsage(THREE.DynamicDrawUsage));
  const plMat = new THREE.PointsMaterial({ color: PEACH, size: 0.3, map: dotTex, transparent: true, depthWrite: false, opacity: 0 });
  const pulses = new THREE.Points(plGeo, plMat);
  pulses.frustumCulled = false;
  world.add(pulses);
  const pulseData = Array.from({ length: PULSES }, (_, i) => ({ friend: (i * 12 + 5) % FR, phase: rand(), speed: 0.16 + rand() * 0.12 }));

  // ── Piani: tre cristalli Starter / Professional / All-in-One ─────────
  const tiers = new THREE.Group();
  tiers.position.set(0, -6.2, 0);
  const tierCrystals = [0.45, 0.68, 0.98].map((s, i) => {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(s, 0), crystalMat.clone());
    m.position.set((i - 1) * 2.35, s * 0.25, 0);
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: i === 1 ? PEACH : INK, transparent: true, opacity: 0.5 })));
    tiers.add(m);
    return m;
  });
  const tierFloor = new THREE.Mesh(new THREE.RingGeometry(3.6, 3.625, 128), new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0.3, side: THREE.DoubleSide }));
  tierFloor.rotation.x = -Math.PI / 2;
  tierFloor.position.y = -1;
  tiers.add(tierFloor);
  scene.add(tiers);

  // ── Roadmap: una linea di luce con 3 portali (Fase 1, 2, 3) ──────────
  const road = new THREE.Group();
  road.position.set(0, -6.2, 0);
  const roadLine = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 34, 6), new THREE.MeshBasicMaterial({ color: PEACH, transparent: true, opacity: 0 }));
  roadLine.rotation.x = Math.PI / 2;
  roadLine.position.z = -15;
  road.add(roadLine);
  const portals = [-5, -12, -20].map((z, i) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1 + i * 0.35, 0.014, 8, 96), new THREE.MeshBasicMaterial({ color: i === 0 ? PEACH : INK, transparent: true, opacity: 0 }));
    ring.position.z = z;
    road.add(ring);
    return ring;
  });
  scene.add(road);

  // ── Atmosfera: iceberg lontani + pulviscolo luminoso ──────────────────
  const FIELD = coarse ? 120 : 220;
  const field = new THREE.InstancedMesh(
    new THREE.TetrahedronGeometry(0.35, 0),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0, flatShading: true, envMapIntensity: 0.9 }),
    FIELD,
  );
  const fieldData = [];
  for (let i = 0; i < FIELD; i++) {
    const v = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize().multiplyScalar(14 + rand() * 30);
    v.y *= 0.6;
    fieldData.push({ p: v, r: new THREE.Euler(rand() * 6, rand() * 6, rand() * 6), s: 0.4 + rand() * 2.2, sp: (rand() - 0.5) * 0.2 });
  }
  scene.add(field);

  const DUST = coarse ? 500 : 1200;
  const dustPos = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) dustPos.set([(rand() - 0.5) * 50, (rand() - 0.5) * 30, (rand() - 0.5) * 50], i * 3);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3).setUsage(THREE.DynamicDrawUsage));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: FROST, size: 0.06, map: dotTex, transparent: true, opacity: 0.7, depthWrite: false }));
  dust.frustumCulled = false;
  scene.add(dust);

  // ── Onde d'urto del click (anelli 3D rivolti alla camera) ─────────────
  const WAVES = 4;
  const waves = Array.from({ length: WAVES }, () => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 96), new THREE.MeshBasicMaterial({ color: PEACH, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    m.visible = false;
    scene.add(m);
    return { m, t: 1, origin: new THREE.Vector3() };
  });
  let waveIdx = 0;

  // ── Post-processing: bloom solo sul nucleo (soglia alta su sfondo chiaro) ─
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.25, 0.5, 0.96);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ── Stato, input, resize ─────────────────────────────────────────────
  const state = {
    progress: 0, pointer: new THREE.Vector2(0, 0), pointerS: new THREE.Vector2(), inside: false,
    hoverCore: 0, hoverAmb: -1, spinY: 0, spinX: 0, velY: 0.0, velX: 0, flash: 0,
  };
  const drag = { on: false, moved: 0, x: 0, y: 0, id: -1 };
  const raycaster = new THREE.Raycaster();
  const plane = new THREE.Plane();
  const cursorW = new THREE.Vector3(999, 999, 999); // punto 3D del cursore nello spazio del mondo
  const cursorLocal = new THREE.Vector3(999, 999, 999);
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const sv = new THREE.Vector3();
  const m4 = new THREE.Matrix4();
  const ORIGIN = new THREE.Vector3();
  const WHITE = new THREE.Color(1, 1, 1);
  const PEACH_HI = PEACH.clone().multiplyScalar(1.15);
  const tmpColor = new THREE.Color();
  const tmpEuler = new THREE.Euler();
  const invWorld = new THREE.Matrix4();
  let w = 1, h = 1, aspect = 1;

  function resize() {
    w = canvas.clientWidth || innerWidth;
    h = canvas.clientHeight || innerHeight;
    aspect = w / h;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.setSize(w, h);
    const pr = renderer.getPixelRatio();
    skyUniforms.uRes.value.set(w * pr, h * pr);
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
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag.x = e.clientX;
      drag.y = e.clientY;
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
    drag.on = true;
    drag.moved = 0;
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.id = e.pointerId;
    document.documentElement.classList.add('is-dragging');
  }
  function onUp(e) {
    if (!drag.on || e.pointerId !== drag.id) return;
    drag.on = false;
    document.documentElement.classList.remove('is-dragging');
    if (drag.moved < 6) shockwave(); // click senza trascinamento = onda
  }
  const onLeave = () => { state.inside = false; };
  addEventListener('pointermove', onMove, { passive: true });
  addEventListener('pointerdown', onDown, { passive: true });
  addEventListener('pointerup', onUp, { passive: true });
  addEventListener('pointercancel', onUp, { passive: true });
  document.addEventListener('pointerleave', onLeave);

  function shockwave() {
    const wv = waves[waveIdx++ % WAVES];
    wv.t = 0;
    wv.origin.copy(cursorW.x < 900 ? cursorW : camLook);
    wv.m.visible = true;
    skyUniforms.uWave.value.set((state.pointer.x + 1) / 2, (state.pointer.y + 1) / 2, 0);
    state.flash = 1;
    // Impulso radiale su schegge, ambassador, amici
    const c = cursorLocal;
    const kick = (pos, push, strength) => {
      tmp.copy(pos).sub(c);
      const d = tmp.length();
      if (d < 6) push.addScaledVector(tmp.normalize(), strength * (1 - d / 6));
    };
    shardData.forEach((d) => kick(d.pos, d.push, 2.2));
    ambData.forEach((d) => kick(d.pos, d.push, 1.6));
    frHome.forEach((p, i) => kick(frWorld[i], frPush[i], 1.4));
  }

  // Interpolazione della ledger
  function sample(p) {
    const i = Math.min(CHAPTERS.length - 1, Math.floor(p));
    const j = Math.min(CHAPTERS.length - 1, i + 1);
    const t = smooth(clamp01(p - i));
    const A = CHAPTERS[i], B = CHAPTERS[j];
    const wv = {};
    for (const k in A.w) wv[k] = lerp(A.w[k], B.w[k], t);
    const portrait = aspect < 0.85 ? (0.85 - aspect) / 0.4 : 0;
    const pull = 1 + clamp01(portrait) * 0.55;
    const look = A.look.map((v, k) => lerp(v, B.look[k], t));
    const cam = A.cam.map((v, k) => lerp(v, B.cam[k], t));
    tmp.set(cam[0] - look[0], cam[1] - look[1], cam[2] - look[2]).multiplyScalar(pull);
    camPos.set(look[0] + tmp.x, look[1] + tmp.y, look[2] + tmp.z);
    camLook.set(look[0], look[1], look[2]);
    camera.fov = lerp(A.fov, B.fov, t) + clamp01(portrait) * 8;
    const shift = aspect > 1.1 ? lerp(A.shift, B.shift, t) : 0;
    const lift = aspect < 0.85 ? h * 0.17 : 0;
    camera.setViewOffset(w, h, shift * w * 0.5, lift, w, h);
    return wv;
  }

  // Campo repulsivo del cursore + molla di ritorno per le spinte
  const FIELD_R = 1.9;
  function repel(pos, push, strength, dt) {
    if (cursorLocal.x < 900) {
      tmp2.copy(pos).sub(cursorLocal);
      const d = tmp2.length();
      if (d < FIELD_R && d > 1e-4) push.addScaledVector(tmp2.multiplyScalar(1 / d), (1 - d / FIELD_R) ** 2 * strength * dt * 14);
    }
    push.multiplyScalar(Math.exp(-2.6 * dt)); // ritorno elastico
    if (push.lengthSq() > 4) push.setLength(2);
  }

  let raf = 0, last = 0, time = 0, running = true, frameMs = 16, slow = 0;
  let lastHover = null;

  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
    last = now;
    if (!reducedMotion) time += dt;

    // Governatore qualità
    frameMs = lerp(frameMs, dt * 1000, 0.05);
    if (frameMs > 25 && ++slow > 90 && dprCap > 1) {
      dprCap = Math.max(1, dprCap - 0.25);
      renderer.setPixelRatio(Math.min(devicePixelRatio, dprCap));
      resize();
      slow = 0;
    }

    const wv = sample(state.progress);
    state.pointerS.lerp(state.pointer, 1 - Math.exp(-3 * dt));
    if (!drag.on) {
      camPos.x += state.pointerS.x * 0.35;
      camPos.y += state.pointerS.y * 0.22;
    }
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    camera.updateProjectionMatrix();
    scene.fog.density = wv.fog;

    // Rotazione con inerzia + deriva lenta
    if (!drag.on) {
      state.velY *= Math.exp(-1.8 * dt);
      state.velX *= Math.exp(-3 * dt);
      state.spinY += state.velY + (reducedMotion ? 0 : dt * 0.03);
      state.spinX *= Math.exp(-0.8 * dt);
    }
    world.rotation.set(state.spinX, state.spinY, 0);
    world.updateMatrixWorld();
    invWorld.copy(world.matrixWorld).invert();

    // Cursore nel mondo: piano rivolto alla camera passante per il punto guardato
    raycaster.setFromCamera(state.pointer, camera);
    if (state.inside || coarse) {
      camera.getWorldDirection(tmp);
      plane.setFromNormalAndCoplanarPoint(tmp, camLook);
      if (raycaster.ray.intersectPlane(plane, cursorW)) cursorLocal.copy(cursorW).applyMatrix4(invWorld);
      else cursorLocal.set(999, 999, 999);
    } else cursorLocal.set(999, 999, 999);
    if (coarse && !drag.on && state.flash <= 0) cursorLocal.set(999, 999, 999); // su touch il campo vive solo durante il tocco

    skyUniforms.uMouse.value.set((state.pointerS.x + 1) / 2, (state.pointerS.y + 1) / 2);
    skyUniforms.uTime.value = time;
    skyUniforms.uGlow.value = lerp(skyUniforms.uGlow.value, state.inside && !coarse ? 1 : 0, 1 - Math.exp(-3 * dt));
    if (skyUniforms.uWave.value.z >= 0) {
      skyUniforms.uWave.value.z += dt * 0.9;
      if (skyUniforms.uWave.value.z > 1) skyUniforms.uWave.value.z = -1;
    }
    cursorLight.position.copy(cursorW.x < 900 ? cursorW : camLook);
    cursorLight.intensity = lerp(cursorLight.intensity, state.inside && !coarse ? 3 : 0, 1 - Math.exp(-4 * dt));

    // Hover: nucleo e ambassador
    let hoverInfo = null;
    if (!coarse && state.inside && !drag.on) {
      if (raycaster.intersectObject(crystal, false).length) hoverInfo = { kind: 'core' };
      else if (ambs.visible) {
        const hit = raycaster.intersectObject(ambs, false)[0];
        if (hit && hit.instanceId !== undefined) hoverInfo = { kind: 'ambassador', index: hit.instanceId, active: ambData[hit.instanceId].active };
      }
    }
    state.hoverCore = lerp(state.hoverCore, hoverInfo?.kind === 'core' ? 1 : 0, 1 - Math.exp(-6 * dt));
    state.hoverAmb = hoverInfo?.kind === 'ambassador' ? hoverInfo.index : -1;
    const key = hoverInfo ? `${hoverInfo.kind}:${hoverInfo.index ?? ''}` : '';
    if (key !== lastHover) { lastHover = key; onHover?.(hoverInfo); }
    state.flash = Math.max(0, state.flash - dt * 1.6);

    // Cristallo
    const frac = wv.frac;
    crystalGroup.rotation.y = time * 0.12 + state.progress * 0.6;
    crystalGroup.rotation.x = Math.sin(time * 0.3) * 0.08;
    const cs = 1 - frac * 0.55;
    crystal.scale.setScalar(cs * (1 + state.flash * 0.06));
    crystalMat.opacity = 1 - frac * 0.55;
    edges.material.opacity = 0.4 - frac * 0.22 + state.hoverCore * 0.35;
    const beat = 1 + Math.sin(time * 2.2) * 0.06;
    core.scale.setScalar((0.8 + wv.glow * 0.35 + state.hoverCore * 0.3 + state.flash * 0.5) * beat * (1 - frac * 0.4));
    core.material.color.copy(PEACH).multiplyScalar(0.95 + wv.glow * 0.35 + state.hoverCore * 0.5 + state.flash * 0.8);
    coreLight.intensity = 1.5 + wv.glow * 2.5 + state.hoverCore * 3 + state.flash * 6;
    halo.rotation.y = -time * 0.05;
    halo.material.opacity = 0.05 + wv.glow * 0.04 + state.hoverCore * 0.08;

    // Schegge
    for (let i = 0; i < SHARDS; i++) {
      const d = shardData[i];
      const f = smooth(clamp01(frac * 1.15 - (i % 9) * 0.015));
      tmp.lerpVectors(d.home, d.away, f);
      tmp.y += Math.sin(time * 0.6 + i) * 0.12 * f;
      tmp.applyAxisAngle(THREE.Object3D.DEFAULT_UP, crystalGroup.rotation.y * (1 - f));
      d.pos.copy(tmp);
      repel(d.pos, d.push, 1.4 * f, dt);
      d.pos.add(d.push);
      d.rot.x += dt * d.spin * f * (1 + d.push.length() * 3);
      d.rot.y += dt * d.spin * 0.7 * f;
      q.setFromEuler(d.rot);
      sv.setScalar(d.s * (0.15 + f * 0.85) * (frac > 0.01 ? 1 : 0.0001));
      m4.compose(d.pos, q, sv);
      shards.setMatrixAt(i, m4);
    }
    shards.instanceMatrix.needsUpdate = true;
    shards.visible = frac > 0.01;

    // Ambassador
    const ambVis = wv.amb;
    for (let i = 0; i < AMB; i++) {
      const d = ambData[i];
      const showT = smooth(clamp01(ambVis * 1.4 - (i / AMB) * 0.4));
      const a = d.a + time * d.speed;
      const r = d.r * (0.4 + showT * 0.6);
      d.pos.set(Math.cos(a) * r, d.y + Math.sin(a * 2) * 0.15 + Math.cos(a) * d.tilt * r * 0.3, Math.sin(a) * r);
      repel(d.pos, d.push, 1.0, dt);
      d.pos.add(d.push);
      d.hover = lerp(d.hover, state.hoverAmb === i ? 1 : 0, 1 - Math.exp(-10 * dt));
      const lit = d.active ? wv.act : 0;
      sv.setScalar(showT * (d.active ? 1 + lit * 0.5 : 0.75) * (1 + d.hover * 1.2));
      q.setFromEuler(tmpEuler.set(time * 0.6 + i, time * 0.4, 0));
      m4.compose(d.pos, q, sv);
      ambs.setMatrixAt(i, m4);
      ambs.setColorAt(i, tmpColor.copy(WHITE).lerp(PEACH_HI, Math.max(lit, d.hover)));
    }
    ambs.instanceMatrix.needsUpdate = true;
    if (ambs.instanceColor) ambs.instanceColor.needsUpdate = true;
    ambs.visible = ambVis > 0.01;

    // Amici (con campo repulsivo)
    frMat.opacity = wv.friends * 0.8;
    friends.visible = wv.friends > 0.01;
    const frRot = time * 0.015;
    if (friends.visible) {
      for (let i = 0; i < FR; i++) {
        const p = frWorld[i].copy(frHome[i]).applyAxisAngle(THREE.Object3D.DEFAULT_UP, frRot);
        repel(p, frPush[i], 0.9, dt);
        p.add(frPush[i]);
        frPos[i * 3] = p.x; frPos[i * 3 + 1] = p.y; frPos[i * 3 + 2] = p.z;
      }
      frGeo.attributes.position.needsUpdate = true;
    }

    // Fili
    linkMat.uniforms.uReveal.value = wv.links * 1.1;
    linkMat.uniforms.uAct.value = wv.act;
    links.visible = wv.links > 0.01;
    if (links.visible) {
      for (let i = 0; i < AMB; i++) {
        const p = ambData[i].pos;
        linkPos[i * 6] = 0; linkPos[i * 6 + 1] = 0; linkPos[i * 6 + 2] = 0;
        linkPos[i * 6 + 3] = p.x; linkPos[i * 6 + 4] = p.y; linkPos[i * 6 + 5] = p.z;
      }
      for (let i = 0; i < FR; i++) {
        const p = ambData[friendAmb[i]].pos;
        const f = frWorld[i];
        const o = (AMB + i) * 6;
        linkPos[o] = p.x; linkPos[o + 1] = p.y; linkPos[o + 2] = p.z;
        linkPos[o + 3] = f.x; linkPos[o + 4] = f.y; linkPos[o + 5] = f.z;
      }
      linkGeo.attributes.position.needsUpdate = true;
    }

    // Impulsi: amico → ambassador → centro
    plMat.opacity = wv.pulses;
    pulses.visible = wv.pulses > 0.01;
    if (pulses.visible) {
      for (let i = 0; i < PULSES; i++) {
        const d = pulseData[i];
        const t = (d.phase + time * d.speed) % 1;
        const ap = ambData[friendAmb[d.friend]].pos;
        if (t < 0.5) tmp.lerpVectors(frWorld[d.friend], ap, smooth(t * 2));
        else tmp.lerpVectors(ap, ORIGIN, smooth((t - 0.5) * 2));
        plPos[i * 3] = tmp.x; plPos[i * 3 + 1] = tmp.y; plPos[i * 3 + 2] = tmp.z;
      }
      plGeo.attributes.position.needsUpdate = true;
    }

    // Piani
    tiers.visible = wv.tiers > 0.01;
    tierCrystals.forEach((m, i) => {
      const s = smooth(clamp01(wv.tiers * 1.5 - i * 0.2));
      m.scale.setScalar(Math.max(0.0001, s));
      m.rotation.y = time * (0.25 + i * 0.08) + state.pointerS.x * 0.6;
      m.position.y = Math.sin(time * 0.8 + i) * 0.08 + i * 0.12;
    });
    tierFloor.material.opacity = wv.tiers * 0.3;

    // Roadmap
    road.visible = wv.road > 0.01;
    roadLine.material.opacity = wv.road * 0.85;
    roadLine.scale.y = Math.max(0.0001, wv.road);
    portals.forEach((p, i) => {
      p.material.opacity = smooth(clamp01(wv.road * 1.6 - i * 0.25)) * 0.75;
      p.rotation.z = time * (0.1 + i * 0.05);
    });

    // Onde d'urto
    waves.forEach((wv2) => {
      if (wv2.t >= 1) { wv2.m.visible = false; return; }
      wv2.t = Math.min(1, wv2.t + dt * 1.1);
      const e = 1 - (1 - wv2.t) ** 3;
      wv2.m.position.copy(wv2.origin);
      wv2.m.quaternion.copy(camera.quaternion);
      wv2.m.scale.setScalar(0.2 + e * 5.5);
      wv2.m.material.opacity = (1 - wv2.t) * 0.7;
    });

    // Atmosfera
    for (let i = 0; i < FIELD; i++) {
      const d = fieldData[i];
      d.r.y += d.sp * dt;
      q.setFromEuler(d.r);
      sv.setScalar(d.s);
      m4.compose(d.p, q, sv);
      field.setMatrixAt(i, m4);
    }
    field.instanceMatrix.needsUpdate = true;
    if (!reducedMotion) {
      const arr = dustGeo.attributes.position.array;
      for (let i = 0; i < DUST; i++) {
        arr[i * 3 + 1] += dt * (0.08 + (i % 7) * 0.02); // il pulviscolo sale piano, come in controluce
        arr[i * 3] += Math.sin(time * 0.5 + i) * dt * 0.05;
        if (arr[i * 3 + 1] > 15) arr[i * 3 + 1] = -15;
      }
      dustGeo.attributes.position.needsUpdate = true;
    }

    bloom.strength = 0.18 + wv.glow * 0.1 + state.flash * 0.3;
    composer.render(dt);
  }
  raf = requestAnimationFrame(frame);

  function onVisibility() {
    if (document.hidden) { running = false; cancelAnimationFrame(raf); }
    else if (!running) { running = true; last = 0; raf = requestAnimationFrame(frame); }
  }
  document.addEventListener('visibilitychange', onVisibility);

  return {
    setProgress(p) { state.progress = p; },
    pulse: shockwave,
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
        mats.forEach((m) => { m.map?.dispose(); m.dispose(); });
      });
      envTex.dispose();
      pmrem.dispose();
      composer.dispose?.();
      renderer.dispose();
    },
  };
}

function makeDotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.3, 'rgba(255,255,255,0.85)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
