// Mondo 3D persistente di Biboost: un cristallo (la PMI) che si frantuma, si ricompone
// e accende la sua rete di Ambassador e amici. Un solo renderer, una sola scena;
// lo scroll nativo guida lo stato tramite la ledger CHAPTERS.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const ICE = new THREE.Color('#e4f4f6');
const FROST = new THREE.Color('#8fd3de');
const PEACH = new THREE.Color('#f19c82');
const VOID = new THREE.Color('#04090b');

// ── Ledger dei capitoli: camera + stato del mondo ───────────────────────────
// frac: frattura del cristallo · amb: ambassador · act: ambassador attivi accesi
// links: fili della rete · friends: amici · pulses: conversioni · tiers: piani · road: roadmap
export const CHAPTERS = [
  { id: 'hero', shift: -0.16, cam: [0, 0.25, 6.4], look: [0, 0.05, 0], fov: 38, w: { frac: 0, amb: 0, act: 0, links: 0, friends: 0, pulses: 0, tiers: 0, road: 0, glow: 0.7, fog: 0.035 } },
  { id: 'problema', shift: 0.2, cam: [4.2, 1.4, 7.6], look: [0, 0, 0], fov: 46, w: { frac: 1, amb: 0, act: 0, links: 0, friends: 0, pulses: 0, tiers: 0, road: 0, glow: 0.25, fog: 0.04 } },
  { id: 'ecosistema', shift: -0.22, cam: [-4.6, 1.6, 6.2], look: [0.4, 0.1, 0], fov: 42, w: { frac: 0, amb: 0.25, act: 0, links: 0, friends: 0, pulses: 0, tiers: 0, road: 0, glow: 1.0, fog: 0.035 } },
  { id: 'ciclo', shift: 0.2, cam: [0.5, 6.2, 9.6], look: [0, 0, 0], fov: 48, w: { frac: 0, amb: 1, act: 0.4, links: 0.45, friends: 0.35, pulses: 0, tiers: 0, road: 0, glow: 1.0, fog: 0.03 } },
  { id: 'caso', shift: -0.2, cam: [7.4, 2.6, 12.5], look: [0, 0.3, 0], fov: 48, w: { frac: 0, amb: 1, act: 1, links: 1, friends: 1, pulses: 1, tiers: 0, road: 0, glow: 1.2, fog: 0.024 } },
  { id: 'prezzi', shift: 0, cam: [0, -5.1, 7.4], look: [0, -6.1, 0], fov: 42, w: { frac: 0, amb: 1, act: 1, links: 1, friends: 1, pulses: 0.4, tiers: 1, road: 0, glow: 0.9, fog: 0.03 } },
  { id: 'roadmap', shift: -0.18, cam: [3.4, -4.7, 0.5], look: [0, -6.2, -16], fov: 46, w: { frac: 0, amb: 1, act: 1, links: 1, friends: 1, pulses: 0.4, tiers: 0.3, road: 1, glow: 0.9, fog: 0.028 } },
  { id: 'investitori', shift: 0, cam: [0, 7.5, 25], look: [0, -0.6, 0], fov: 44, w: { frac: 0, amb: 1, act: 1, links: 1, friends: 1, pulses: 1, tiers: 1, road: 1, glow: 1.3, fog: 0.016 } },
];

const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (v) => Math.min(1, Math.max(0, v));

// PRNG deterministico: il mondo è identico a ogni caricamento
function rng(seed = 7) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

export function createWorld(canvas, { reducedMotion = false, onHover } = {}) {
  const rand = rng(1118);
  const coarse = matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !coarse, powerPreference: 'high-performance', alpha: false });
  let dprCap = coarse ? 1.4 : 1.75;
  renderer.setPixelRatio(Math.min(devicePixelRatio, dprCap));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = VOID.clone();
  scene.fog = new THREE.FogExp2(VOID, 0.035);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  const world = new THREE.Group();
  scene.add(world);

  // Luci: key fredda dall'alto, rim pesca dal basso (il calore umano), core interno
  const key = new THREE.DirectionalLight(0xdff3ff, 1.4);
  key.position.set(4, 8, 6);
  const rim = new THREE.DirectionalLight(PEACH, 0.9);
  rim.position.set(-6, -3, -4);
  const coreLight = new THREE.PointLight(PEACH, 6, 9, 2);
  scene.add(key, rim, coreLight, new THREE.AmbientLight(0x1b3a40, 0.6));

  // ── Il cristallo: la PMI ──────────────────────────────────────────────
  const R = 1.55;
  const crystalGeo = new THREE.IcosahedronGeometry(R, 0);
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: ICE, metalness: 0, roughness: 0.06, transmission: 1, thickness: 1.6, ior: 1.31,
    attenuationColor: FROST, attenuationDistance: 2.2, clearcoat: 1, clearcoatRoughness: 0.05,
    flatShading: true, transparent: true, envMapIntensity: 1.4, specularIntensity: 1,
  });
  const crystal = new THREE.Mesh(crystalGeo, crystalMat);
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(crystalGeo),
    new THREE.LineBasicMaterial({ color: ICE, transparent: true, opacity: 0.35 }),
  );
  crystal.add(edges);
  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.42, 1),
    new THREE.MeshBasicMaterial({ color: PEACH.clone().multiplyScalar(1.5), toneMapped: false }),
  );
  const halo = new THREE.Mesh(
    new THREE.IcosahedronGeometry(R * 1.32, 1),
    new THREE.MeshBasicMaterial({ color: FROST, wireframe: true, transparent: true, opacity: 0.06 }),
  );
  const crystalGroup = new THREE.Group();
  crystalGroup.add(crystal, core, halo);
  world.add(crystalGroup);

  // Schegge: la frammentazione (4 fornitori: web, social, contenuti, ads)
  const SHARDS = 72;
  const shardGeo = new THREE.TetrahedronGeometry(0.26, 0);
  const shardMat = new THREE.MeshPhysicalMaterial({
    color: ICE, roughness: 0.12, metalness: 0, clearcoat: 1, transmission: 0.6, thickness: 0.4,
    ior: 1.31, flatShading: true, transparent: true, envMapIntensity: 1.6,
  });
  const shards = new THREE.InstancedMesh(shardGeo, shardMat, SHARDS);
  const shardData = Array.from({ length: SHARDS }, (_, i) => {
    const dir = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize();
    const cluster = i % 4;
    const clusterDir = [new THREE.Vector3(1, 0.4, 0.2), new THREE.Vector3(-1, 0.5, -0.2), new THREE.Vector3(0.2, -0.8, 0.6), new THREE.Vector3(-0.3, -0.3, -1)][cluster].normalize();
    return {
      home: dir.clone().multiplyScalar(R * 0.92),
      away: clusterDir.clone().multiplyScalar(3.2 + rand() * 2.4).add(dir.clone().multiplyScalar(0.9 + rand() * 1.2)),
      rot: new THREE.Euler(rand() * 6, rand() * 6, rand() * 6),
      spin: 0.2 + rand() * 0.8,
      s: 0.6 + rand() * 0.9,
    };
  });
  shards.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  world.add(shards);

  // ── Ambassador: 100 cristalli in orbita, 40 attivi ───────────────────
  const AMB = 100;
  const ACTIVE = 40;
  const ambGeo = new THREE.OctahedronGeometry(0.085, 0);
  const ambMat = new THREE.MeshPhysicalMaterial({ color: 0xcfe9ee, roughness: 0.35, clearcoat: 0.6, flatShading: true, envMapIntensity: 0.55, emissive: PEACH, emissiveIntensity: 0 });
  const ambs = new THREE.InstancedMesh(ambGeo, ambMat, AMB);
  ambs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const ambData = Array.from({ length: AMB }, (_, i) => {
    const r = 3.1 + rand() * 1.6;
    const a = (i / AMB) * Math.PI * 2 + rand() * 0.2;
    const y = (rand() - 0.5) * 1.4;
    return { r, a, y, speed: 0.04 + rand() * 0.05, tilt: (rand() - 0.5) * 0.5, active: i < ACTIVE, pos: new THREE.Vector3() };
  });
  world.add(ambs);

  // ── Amici: 300 nodi nel guscio esterno ────────────────────────────────
  const FR = 300;
  const frPos = new Float32Array(FR * 3);
  const frHome = [];
  for (let i = 0; i < FR; i++) {
    const v = new THREE.Vector3(rand() - 0.5, (rand() - 0.5) * 0.7, rand() - 0.5).normalize().multiplyScalar(4.8 + rand() * 2.6);
    frHome.push(v);
    frPos.set([v.x, v.y, v.z], i * 3);
  }
  const frGeo = new THREE.BufferGeometry();
  frGeo.setAttribute('position', new THREE.BufferAttribute(frPos, 3));
  const dotTex = makeDotTexture();
  const frMat = new THREE.PointsMaterial({ color: ICE, size: 0.12, map: dotTex, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  const friends = new THREE.Points(frGeo, frMat);
  world.add(friends);

  // ── Fili della rete: core→ambassador (100) + ambassador→amico (300) ───
  const LINKS = AMB + FR;
  const linkPos = new Float32Array(LINKS * 6);
  const linkOrder = new Float32Array(LINKS * 2);
  const linkWarm = new Float32Array(LINKS * 2);
  for (let i = 0; i < LINKS; i++) {
    const order = i < AMB ? (i / AMB) * 0.45 : 0.45 + ((i - AMB) / FR) * 0.55;
    linkOrder[i * 2] = linkOrder[i * 2 + 1] = order;
    const warm = i < AMB ? (i < ACTIVE ? 1 : 0.15) : 0.55;
    linkWarm[i * 2] = linkWarm[i * 2 + 1] = warm;
  }
  const linkGeo = new THREE.BufferGeometry();
  linkGeo.setAttribute('position', new THREE.BufferAttribute(linkPos, 3).setUsage(THREE.DynamicDrawUsage));
  linkGeo.setAttribute('aOrder', new THREE.BufferAttribute(linkOrder, 1));
  linkGeo.setAttribute('aWarm', new THREE.BufferAttribute(linkWarm, 1));
  const linkMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uReveal: { value: 0 }, uCold: { value: FROST }, uWarm: { value: PEACH }, uAct: { value: 0 } },
    vertexShader: `attribute float aOrder; attribute float aWarm; varying float vA; varying float vW; uniform float uReveal;
      void main(){ vA = smoothstep(aOrder, aOrder + 0.08, uReveal); vW = aWarm; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying float vA; varying float vW; uniform vec3 uCold; uniform vec3 uWarm; uniform float uAct;
      void main(){ vec3 c = mix(uCold, uWarm, vW * uAct); gl_FragColor = vec4(c, vA * (0.07 + 0.18 * vW * uAct)); }`,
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
  const plMat = new THREE.PointsMaterial({ color: PEACH, size: 0.32, map: dotTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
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
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: i === 1 ? PEACH : ICE, transparent: true, opacity: 0.5 }));
    m.add(e);
    tiers.add(m);
    return m;
  });
  const tierFloor = new THREE.Mesh(
    new THREE.RingGeometry(3.6, 3.62, 128),
    new THREE.MeshBasicMaterial({ color: FROST, transparent: true, opacity: 0.25, side: THREE.DoubleSide }),
  );
  tierFloor.rotation.x = -Math.PI / 2;
  tierFloor.position.y = -1;
  tiers.add(tierFloor);
  world.add(tiers);

  // ── Roadmap: una linea di luce con 3 portali (Fase 1, 2, 3) ──────────
  const road = new THREE.Group();
  road.position.set(0, -6.2, 0);
  const roadLine = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 34, 6),
    new THREE.MeshBasicMaterial({ color: PEACH, transparent: true, opacity: 0 }),
  );
  roadLine.rotation.x = Math.PI / 2;
  roadLine.position.z = -15;
  road.add(roadLine);
  const portals = [-5, -12, -20].map((z, i) => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.1 + i * 0.35, 0.012, 8, 96),
      new THREE.MeshBasicMaterial({ color: i === 0 ? PEACH : ICE, transparent: true, opacity: 0 }),
    );
    ring.position.z = z;
    road.add(ring);
    return ring;
  });
  world.add(road);

  // ── Atmosfera: campo di schegge lontane + neve ────────────────────────
  const FIELD = coarse ? 120 : 220;
  const field = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.35, 0), new THREE.MeshStandardMaterial({ color: 0x9fc6cc, roughness: 0.3, metalness: 0.2, flatShading: true, envMapIntensity: 0.7 }), FIELD);
  const fieldData = [];
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < FIELD; i++) {
    const v = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize().multiplyScalar(14 + rand() * 30);
    v.y *= 0.6;
    const d = { p: v, r: new THREE.Euler(rand() * 6, rand() * 6, rand() * 6), s: 0.4 + rand() * 2.2, sp: (rand() - 0.5) * 0.2 };
    fieldData.push(d);
  }
  world.add(field);

  const SNOW = coarse ? 600 : 1400;
  const snowPos = new Float32Array(SNOW * 3);
  for (let i = 0; i < SNOW; i++) snowPos.set([(rand() - 0.5) * 50, (rand() - 0.5) * 30, (rand() - 0.5) * 50], i * 3);
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3).setUsage(THREE.DynamicDrawUsage));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: ICE, size: 0.05, map: dotTex, transparent: true, opacity: 0.55, depthWrite: false }));
  scene.add(snow);

  // ── Post-processing ──────────────────────────────────────────────────
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.4, 0.65, 0.88);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ── Stato, input, resize ─────────────────────────────────────────────
  const state = { progress: 0, pointer: new THREE.Vector2(), pointerS: new THREE.Vector2(), hover: 0, hoverS: 0 };
  const raycaster = new THREE.Raycaster();
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const sv = new THREE.Vector3();
  const ORIGIN = new THREE.Vector3();
  const WHITE = new THREE.Color(1, 1, 1);
  const tmpColor = new THREE.Color();
  const tmpEuler = new THREE.Euler();
  let w = 1, h = 1, aspect = 1;

  function resize() {
    w = canvas.clientWidth || innerWidth;
    h = canvas.clientHeight || innerHeight;
    aspect = w / h;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.setSize(w, h);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  function onPointer(e) {
    state.pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  }
  if (!coarse) addEventListener('pointermove', onPointer, { passive: true });

  // Interpolazione della ledger
  function sample(p) {
    const i = Math.min(CHAPTERS.length - 1, Math.floor(p));
    const j = Math.min(CHAPTERS.length - 1, i + 1);
    const t = smooth(clamp01(p - i));
    const A = CHAPTERS[i], B = CHAPTERS[j];
    const wv = {};
    for (const k in A.w) wv[k] = lerp(A.w[k], B.w[k], t);
    // Ritratto: allontana la camera e allarga il campo
    const portrait = aspect < 0.85 ? (0.85 - aspect) / 0.4 : 0;
    const pull = 1 + clamp01(portrait) * 0.55;
    const cam = A.cam.map((v, k) => lerp(v, B.cam[k], t));
    const look = A.look.map((v, k) => lerp(v, B.look[k], t));
    const off = new THREE.Vector3(cam[0] - look[0], cam[1] - look[1], cam[2] - look[2]).multiplyScalar(pull);
    camPos.set(look[0] + off.x, look[1] + off.y, look[2] + off.z);
    camLook.set(look[0], look[1], look[2]);
    camera.fov = lerp(A.fov, B.fov, t) + clamp01(portrait) * 8;
    // Sposta il soggetto di lato rispetto al testo (solo su schermi larghi)
    const shift = aspect > 1.1 ? lerp(A.shift, B.shift, t) : 0;
    // In verticale il testo sta in basso: alza il soggetto nella parte alta dello schermo
    const lift = aspect < 0.85 ? h * 0.17 : 0;
    camera.setViewOffset(w, h, shift * w * 0.5, lift, w, h);
    return wv;
  }

  let raf = 0, last = 0, time = 0, running = true, frameMs = 16, slow = 0;

  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
    last = now;
    if (!reducedMotion) time += dt;

    // Governatore qualità: se scende sotto ~40fps riduce DPR e bloom
    frameMs = lerp(frameMs, dt * 1000, 0.05);
    if (frameMs > 25 && ++slow > 90 && dprCap > 1) {
      dprCap = Math.max(1, dprCap - 0.25);
      renderer.setPixelRatio(Math.min(devicePixelRatio, dprCap));
      resize();
      slow = 0;
    }

    const wv = sample(state.progress);
    state.pointerS.lerp(state.pointer, 1 - Math.exp(-3 * dt));
    camPos.x += state.pointerS.x * 0.35;
    camPos.y += state.pointerS.y * 0.22;
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    camera.updateProjectionMatrix();
    scene.fog.density = wv.fog;

    // Hover sul cristallo
    if (!coarse) {
      raycaster.setFromCamera(state.pointer, camera);
      state.hover = raycaster.intersectObject(crystal, false).length ? 1 : 0;
    }
    const prevHover = state.hoverS > 0.5;
    state.hoverS = lerp(state.hoverS, state.hover, 1 - Math.exp(-6 * dt));
    if ((state.hoverS > 0.5) !== prevHover && onHover) onHover(state.hoverS > 0.5);

    // Cristallo
    const frac = wv.frac;
    crystalGroup.rotation.y = time * 0.12 + state.progress * 0.6;
    crystalGroup.rotation.x = Math.sin(time * 0.3) * 0.08;
    const cs = 1 - frac * 0.55;
    crystal.scale.setScalar(cs);
    crystalMat.opacity = 1 - frac * 0.55;
    edges.material.opacity = 0.35 - frac * 0.2 + state.hoverS * 0.3;
    const pulse = 1 + Math.sin(time * 2.2) * 0.06;
    core.scale.setScalar((0.8 + wv.glow * 0.35 + state.hoverS * 0.25) * pulse * (1 - frac * 0.4));
    core.material.color.copy(PEACH).multiplyScalar(0.9 + wv.glow * 0.6 + state.hoverS * 0.6);
    coreLight.intensity = 1.5 + wv.glow * 2.5 + state.hoverS * 2.5;
    halo.rotation.y = -time * 0.05;
    halo.material.opacity = 0.04 + wv.glow * 0.04;

    // Schegge
    for (let i = 0; i < SHARDS; i++) {
      const d = shardData[i];
      const f = smooth(clamp01(frac * 1.15 - (i % 9) * 0.015));
      tmp.lerpVectors(d.home, d.away, f);
      tmp.y += Math.sin(time * 0.6 + i) * 0.12 * f;
      tmp.applyAxisAngle(THREE.Object3D.DEFAULT_UP, crystalGroup.rotation.y * (1 - f));
      d.rot.x += dt * d.spin * f;
      d.rot.y += dt * d.spin * 0.7 * f;
      q.setFromEuler(d.rot);
      sv.setScalar(d.s * (0.15 + f * 0.85) * (frac > 0.01 ? 1 : 0.0001));
      m4.compose(tmp, q, sv);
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
      const lit = d.active ? wv.act : 0;
      sv.setScalar(showT * (d.active ? 1 + lit * 0.5 : 0.75));
      q.setFromEuler(tmpEuler.set(time * 0.6 + i, time * 0.4, 0));
      m4.compose(d.pos, q, sv);
      ambs.setMatrixAt(i, m4);
      ambs.setColorAt(i, tmpColor.copy(WHITE).lerp(PEACH, lit));
    }
    ambs.instanceMatrix.needsUpdate = true;
    if (ambs.instanceColor) ambs.instanceColor.needsUpdate = true;
    ambMat.emissiveIntensity = wv.act * 0.35;
    ambs.visible = ambVis > 0.01;

    // Amici
    frMat.opacity = wv.friends * 0.85;
    friends.visible = wv.friends > 0.01;
    friends.rotation.y = time * 0.015;

    // Fili
    linkMat.uniforms.uReveal.value = wv.links * 1.1;
    linkMat.uniforms.uAct.value = wv.act;
    links.visible = wv.links > 0.01;
    if (links.visible) {
      const fp = new THREE.Vector3();
      for (let i = 0; i < AMB; i++) {
        const p = ambData[i].pos;
        linkPos.set([0, 0, 0, p.x, p.y, p.z], i * 6);
      }
      for (let i = 0; i < FR; i++) {
        const p = ambData[friendAmb[i]].pos;
        fp.copy(frHome[i]).applyAxisAngle(THREE.Object3D.DEFAULT_UP, friends.rotation.y);
        linkPos.set([p.x, p.y, p.z, fp.x, fp.y, fp.z], (AMB + i) * 6);
      }
      linkGeo.attributes.position.needsUpdate = true;
    }

    // Impulsi: amico → ambassador → centro
    plMat.opacity = wv.pulses;
    pulses.visible = wv.pulses > 0.01;
    if (pulses.visible) {
      const fp = new THREE.Vector3();
      for (let i = 0; i < PULSES; i++) {
        const d = pulseData[i];
        const t = (d.phase + time * d.speed) % 1;
        const ap = ambData[friendAmb[d.friend]].pos;
        fp.copy(frHome[d.friend]).applyAxisAngle(THREE.Object3D.DEFAULT_UP, friends.rotation.y);
        if (t < 0.5) tmp.lerpVectors(fp, ap, smooth(t * 2));
        else tmp.lerpVectors(ap, ORIGIN, smooth((t - 0.5) * 2));
        plPos.set([tmp.x, tmp.y, tmp.z], i * 3);
      }
      plGeo.attributes.position.needsUpdate = true;
    }

    // Piani
    tiers.visible = wv.tiers > 0.01;
    tierCrystals.forEach((m, i) => {
      const s = smooth(clamp01(wv.tiers * 1.5 - i * 0.2));
      m.scale.setScalar(Math.max(0.0001, s));
      m.rotation.y = time * (0.25 + i * 0.08);
      m.position.y = Math.sin(time * 0.8 + i) * 0.08 + i * 0.12;
    });
    tierFloor.material.opacity = wv.tiers * 0.25;

    // Roadmap
    road.visible = wv.road > 0.01;
    roadLine.material.opacity = wv.road * 0.8;
    roadLine.scale.y = Math.max(0.0001, wv.road);
    portals.forEach((p, i) => {
      p.material.opacity = smooth(clamp01(wv.road * 1.6 - i * 0.25)) * 0.8;
      p.rotation.z = time * (0.1 + i * 0.05);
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
      const arr = snowGeo.attributes.position.array;
      for (let i = 0; i < SNOW; i++) {
        arr[i * 3 + 1] -= dt * (0.25 + (i % 7) * 0.04);
        arr[i * 3] += Math.sin(time * 0.5 + i) * dt * 0.05;
        if (arr[i * 3 + 1] < -15) arr[i * 3 + 1] = 15;
      }
      snowGeo.attributes.position.needsUpdate = true;
    }

    bloom.strength = 0.3 + wv.glow * 0.18;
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
    destroy() {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      removeEventListener('pointermove', onPointer);
      document.removeEventListener('visibilitychange', onVisibility);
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
  grd.addColorStop(0.25, 'rgba(255,255,255,0.8)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
