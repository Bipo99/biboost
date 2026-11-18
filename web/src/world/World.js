// Mondo 3D di Biboost in stile VAPORWAVE: un viaggio lungo una griglia al neon verso un sole retro.
// Forme realistiche (cromo che riflette il tramonto, marmo venato, palme in controluce), un solo renderer,
// lo scroll nativo guida la camera lungo la strada (CHAPTERS), il puntatore deforma la griglia,
// il click manda onde d'urto, il trascinamento ruota la costellazione dei clienti.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createNotifications } from './notifications.js';
import { heartShape, roundRectShape, bubbleShape, heartGeo, bubbleGeo, postGeo, hashtagGeo, shareGeo, outlineTube, badgeTexture } from './socialShapes.js';

const C = {
  night: new THREE.Color('#0c031c'),
  indigo: new THREE.Color('#1c0740'),
  purple: new THREE.Color('#41106b'),
  magenta: new THREE.Color('#ff2fa8'),
  pink: new THREE.Color('#ff7ad9'),
  orange: new THREE.Color('#ff9a52'),
  yellow: new THREE.Color('#ffe36e'),
  cyan: new THREE.Color('#3ff4ff'),
  haze: new THREE.Color('#4a1260'),
};
const TAU = Math.PI * 2;
const PHASE_Z = [-72, -86, -100]; // portali delle tre fasi nel tunnel
const ORBIT = new THREE.Vector3(0, 3, -4); // centro della rete (la tua attività)

// ── Ledger dei capitoli ─────────────────────────────────────────────────────
// frac: moduli dispersi · mods: moduli · amb: clienti · act: attivi · links · friends · pulses: crediti
// tiers: piedistalli · road: tunnel · glow: energia della sfera · tunnel: camera dentro il tunnel
const W0 = { frac: 0, mods: 0, amb: 0, act: 0, links: 0, friends: 0, pulses: 0, tiers: 0, road: 0, glow: 0.8 };
const w = (o) => ({ ...W0, ...o });
export const CHAPTERS = [
  { id: 'hero', shift: -0.16, cam: [0, 2.3, 7.5], look: [0, 3.1, -30], fov: 44, w: w({ amb: 0.35, act: 0.25, links: 0.12 }) },
  { id: 'problema', shift: 0.2, cam: [5.5, 2.8, 5.5], look: [0, 2.8, -6], fov: 46, w: w({ frac: 1, mods: 1, glow: 0.25 }) },
  { id: 'ecosistema', shift: -0.3, cam: [-6.4, 3.6, 6.4], look: [0, 3, -4], fov: 44, w: w({ mods: 1, amb: 0.2, glow: 1 }) },
  { id: 'ciclo', shift: 0.2, cam: [0, 10, 9], look: [0, 2.5, -8], fov: 48, w: w({ mods: 0.4, amb: 1, act: 0.5, links: 0.5, friends: 0.4 }) },
  { id: 'caso', shift: -0.2, cam: [11, 5.5, 5], look: [0, 3, -9], fov: 48, w: w({ mods: 0.3, amb: 1, act: 1, links: 1, friends: 1, pulses: 1, glow: 1.2 }) },
  { id: 'prezzi', shift: 0, cam: [0, 3.4, -30], look: [0, 4.6, -42], fov: 44, w: w({ mods: 0.3, amb: 1, act: 1, links: 1, friends: 1, pulses: 0.4, tiers: 1 }) },
  { id: 'roadmap', shift: -0.18, cam: [4.5, 3.2, -52], look: [0, 2.6, -72], fov: 46, w: w({ amb: 1, act: 1, links: 1, friends: 1, tiers: 0.4, road: 1 }) },
  { id: 'fase1', tunnel: 1, shift: 0, cam: [0.3, 2.7, -66.8], look: [0, 2.68, -80], fov: 46, w: w({ amb: 1, act: 1, links: 1, friends: 1, road: 1 }) },
  { id: 'fase2', tunnel: 1, shift: 0, cam: [-0.3, 2.7, -80.8], look: [0, 2.68, -94], fov: 46, w: w({ amb: 1, act: 1, links: 1, friends: 1, road: 1 }) },
  { id: 'fase3', tunnel: 1, shift: 0, cam: [0.3, 2.7, -94.8], look: [0, 2.68, -108], fov: 46, w: w({ amb: 1, act: 1, links: 1, friends: 1, road: 1 }) },
  { id: 'investitori', shift: 0, cam: [0, 15, 30], look: [0, 3, -60], fov: 44, w: w({ mods: 0.3, amb: 1, act: 1, links: 1, friends: 1, pulses: 1, tiers: 1, road: 1, glow: 1.3 }) },
];

const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const sstep = (a, b, x) => smooth(clamp01((x - a) / (b - a)));
function rng(seed = 7) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}
function hash2(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < 5; i++) { s += a * vnoise(x * f, y * f); f *= 2; a *= 0.5; } return s; }

const OUT = '\n  #include <colorspace_fragment>\n';
const SKY_VERT = `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`;

export function createWorld(canvas, { reducedMotion = false, onHover, canDrag = () => false, phases = [] } = {}) {
  const rand = rng(2026);
  const coarse = matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !coarse, powerPreference: 'high-performance' });
  let dprCap = coarse ? 1.5 : 1.75;
  renderer.setPixelRatio(Math.min(devicePixelRatio, dprCap));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(C.haze, 0.012);
  const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 900);
  scene.add(camera);
  const notes = createNotifications({ camera, coarse, reducedMotion });

  // ── Ambiente riflesso dal cromo: tramonto + griglia + sole ─────────────
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 64, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uNight: { value: C.night }, uPurple: { value: C.purple }, uMag: { value: C.magenta }, uOrange: { value: C.orange }, uYellow: { value: C.yellow }, uCyan: { value: C.cyan } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uNight, uPurple, uMag, uOrange, uYellow, uCyan; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir); float h = d.y; vec3 col;
        if (h > 0.0) {
          col = mix(uMag, uPurple, smoothstep(0.0, 0.25, h));
          col = mix(col, uNight, smoothstep(0.25, 0.8, h));
          col += uOrange * exp(-h * 14.0) * 0.7;
          float s = dot(d, normalize(vec3(0.0, 0.1, -1.0)));
          col = mix(col, mix(uMag, uYellow, smoothstep(0.02, 0.2, h)) * 1.6, smoothstep(0.975, 0.985, s));
        } else {
          vec2 p = d.xz / max(-h, 0.03) * 1.5;
          vec2 g = abs(fract(p) - 0.5);
          float l = smoothstep(0.07, 0.0, min(g.x, g.y)) * smoothstep(-0.02, -0.25, h);
          col = uNight * 0.7 + uMag * l * 1.2 + uCyan * 0.04;
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  })));
  const envTex = pmrem.fromScene(envScene, 0.02).texture;
  scene.environment = envTex;

  // ── Cielo con stelle ──────────────────────────────────────────────────
  const skyU = { uNight: { value: C.night }, uIndigo: { value: C.indigo }, uPurple: { value: C.purple }, uMag: { value: C.magenta }, uOrange: { value: C.orange }, uTime: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU, vertexShader: SKY_VERT,
    fragmentShader: `uniform vec3 uNight, uIndigo, uPurple, uMag, uOrange; uniform float uTime; varying vec3 vDir;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        vec3 d = normalize(vDir); float h = d.y;
        vec3 col = mix(uMag * 0.8, uPurple, smoothstep(0.0, 0.14, h));
        col = mix(col, uIndigo, smoothstep(0.12, 0.4, h));
        col = mix(col, uNight, smoothstep(0.38, 0.9, h));
        col += uOrange * exp(-max(h, 0.0) * 24.0) * 0.5;
        if (h < 0.0) col = mix(uMag * 0.3, uNight, smoothstep(0.0, -0.06, h));
        vec2 sp = vec2(atan(d.x, -d.z) * 130.0, h * 130.0);
        vec2 id = floor(sp); float r = hash(id);
        float tw = 0.55 + 0.45 * sin(uTime * 1.7 + r * 50.0);
        float star = step(0.986, r) * smoothstep(0.42, 0.0, length(fract(sp) - 0.5)) * smoothstep(0.1, 0.35, h) * tw;
        col += vec3(1.0, 0.88, 1.0) * star * 0.9;
        gl_FragColor = vec4(col, 1.0);${OUT}
      }`,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -2;
  scene.add(sky);

  // ── Il sole retro: bande che scorrono, tagliato dall'orizzonte ─────────
  const sunU = { uTop: { value: C.yellow }, uBot: { value: C.magenta }, uTime: { value: 0 }, uHover: { value: 0 }, uPulse: { value: 0 } };
  const sun = new THREE.Mesh(new THREE.CircleGeometry(1, 128), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, uniforms: sunU,
    vertexShader: `varying vec2 vUv; varying float vY; void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position,1.0); vY = wp.y; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform vec3 uTop, uBot; uniform float uTime, uHover, uPulse; varying vec2 vUv; varying float vY;
      void main(){
        if (vY < 0.0) discard;
        float y = vUv.y;
        if (y < 0.56) {
          float gap = mix(0.5, 0.06, y / 0.56);
          if (fract(y * 13.0 + uTime * (0.035 + uHover * 0.22)) < gap) discard;
        }
        vec3 col = mix(uBot, uTop, smoothstep(0.1, 0.92, y)) * (1.05 + uHover * 0.35 + uPulse * 0.5);
        gl_FragColor = vec4(col, 1.0);${OUT}
      }`,
  }));
  sun.renderOrder = -1;
  scene.add(sun);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    uniforms: { uCol: { value: C.magenta }, uHover: sunU.uHover },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uHover; varying vec2 vUv;
      void main(){ float r = length(vUv - 0.5) * 2.0; float a = exp(-r * r * 4.0) * (0.32 + uHover * 0.25); gl_FragColor = vec4(uCol * a, a);${OUT} }`,
  }));
  halo.renderOrder = -1;
  scene.add(halo);

  // ── Griglia al neon: si solleva sotto il cursore, onde d'urto al click ─
  const RIP = 4;
  const gridU = {
    uTime: { value: 0 }, uShift: { value: 0 }, uMouse: { value: new THREE.Vector3(0, 0, 0) },
    uRip: { value: Array.from({ length: RIP }, () => new THREE.Vector4(0, 0, -99, 0)) },
    uMag: { value: C.magenta }, uCyan: { value: C.cyan }, uNight: { value: C.night }, uHaze: { value: C.haze }, uOrange: { value: C.orange },
    uCam: { value: new THREE.Vector3() },
  };
  const floorGeo = new THREE.PlaneGeometry(220, 340, coarse ? 96 : 140, coarse ? 150 : 220);
  floorGeo.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(floorGeo, new THREE.ShaderMaterial({
    fog: false, uniforms: gridU,
    vertexShader: `uniform float uTime; uniform vec3 uMouse; uniform vec4 uRip[${RIP}]; varying vec3 vW; varying float vH;
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float h = 0.0;
        float dm = distance(wp.xz, uMouse.xy);
        h += uMouse.z * 0.85 * exp(-dm * dm * 0.1);
        for (int i = 0; i < ${RIP}; i++) {
          vec4 r = uRip[i]; float age = uTime - r.z;
          if (age > 0.0 && age < 3.5) { float e = distance(wp.xz, r.xy) - age * 9.0; h += r.w * sin(e * 1.2) * exp(-e * e * 0.05) * (1.0 - age / 3.5); }
        }
        wp.y += h; vW = wp.xyz; vH = h;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `uniform vec3 uMag, uCyan, uNight, uHaze, uOrange, uCam, uMouse; uniform float uShift; varying vec3 vW; varying float vH;
      void main(){
        vec2 g = vec2(vW.x, vW.z + uShift) / 2.0;
        vec2 fw = fwidth(g);
        vec2 gr = abs(fract(g - 0.5) - 0.5);
        vec2 l2 = 1.0 - smoothstep(vec2(0.0), fw * 1.6, gr);
        float line = max(l2.x, l2.y);
        float soft = exp(-min(gr.x, gr.y) * 15.0) * 0.32;
        float dist = distance(vW.xz, uCam.xz);
        float fade = 1.0 - smoothstep(50.0, 220.0, dist);
        float nearM = exp(-pow(distance(vW.xz, uMouse.xy), 2.0) * 0.03) * uMouse.z;
        vec3 lc = mix(uMag, uCyan, clamp(nearM + abs(vH) * 0.9, 0.0, 1.0));
        vec3 col = uNight * 0.85;
        col += uOrange * 0.16 * exp(-abs(vW.x - uCam.x) * 0.07) * smoothstep(8.0, 180.0, dist);
        col += lc * (line * 0.95 + soft * 0.75) * fade;
        col = mix(col, uHaze * 0.7, smoothstep(90.0, 270.0, dist));
        gl_FragColor = vec4(col, 1.0);${OUT}
      }`,
  }));
  floor.frustumCulled = false;
  scene.add(floor);

  // ── Montagne wireframe all'orizzonte ──────────────────────────────────
  const mGeo = new THREE.PlaneGeometry(560, 90, 112, 18);
  mGeo.rotateX(-Math.PI / 2);
  {
    const p = mGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const mask = sstep(24, 95, Math.abs(x));
      const hgt = (fbm(x * 0.028 + 3, z * 0.05) * 1.5 - 0.3) * 38 * mask + mask * 6 * (0.5 + 0.5 * Math.sin(z * 0.08));
      p.setY(i, Math.max(0, hgt));
    }
    mGeo.computeVertexNormals();
  }
  const mountains = new THREE.Group();
  mountains.add(new THREE.Mesh(mGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color('#14042b'), fog: false })));
  mountains.add(new THREE.Mesh(mGeo, new THREE.MeshBasicMaterial({ color: C.cyan, wireframe: true, transparent: true, opacity: 0.38, fog: false, toneMapped: false })));
  scene.add(mountains);

  // ── Luci: rosa dal sole, ciano dal lato camera, magenta nella sfera ────
  scene.add(new THREE.HemisphereLight(new THREE.Color('#ff8ad8'), new THREE.Color('#2a0a4a'), 0.9));
  const sunLight = new THREE.DirectionalLight(C.orange, 1.6);
  sunLight.position.set(0, 12, -60);
  const fill = new THREE.DirectionalLight(C.cyan, 0.9);
  fill.position.set(8, 6, 12);
  scene.add(sunLight, fill);

  // ── Materiali realistici ──────────────────────────────────────────────
  const marbleTex = makeMarble(rand);
  marbleTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const marble = new THREE.MeshStandardMaterial({ map: marbleTex, color: new THREE.Color('#f4eaf6'), roughness: 0.32, metalness: 0, envMapIntensity: 0.65 });
  const chrome = (tint = '#ffffff', rough = 0.05) => new THREE.MeshStandardMaterial({ color: new THREE.Color(tint), metalness: 1, roughness: rough, envMapIntensity: 1.15 });

  // ── Colonnato in marmo (alcune colonne spezzate) ──────────────────────
  const colFull = columnGeo(6.2, false, rand);
  const colBroken = columnGeo(6.2, true, rand);
  const COLS = [];
  for (let z = 6; z >= -118; z -= 12) for (const side of [-1, 1]) if (z > -58 || z < -112) COLS.push({ x: side * 7.6, z, broken: (Math.abs(z) / 12 + (side > 0 ? 1 : 0)) % 3 === 2 });
  const placeCols = (geo, list) => {
    const im = new THREE.InstancedMesh(geo, marble, Math.max(1, list.length));
    const mm = new THREE.Matrix4();
    list.forEach((c, i) => { mm.makeRotationY(rand() * TAU).setPosition(c.x, 0, c.z); im.setMatrixAt(i, mm); });
    im.count = list.length;
    scene.add(im);
  };
  placeCols(colFull, COLS.filter((c) => !c.broken));
  placeCols(colBroken, COLS.filter((c) => c.broken));

  // ── Palme in controluce ───────────────────────────────────────────────
  const palmGeo = makePalm(rand);
  const PALMS = coarse ? 10 : 16;
  const palms = new THREE.InstancedMesh(palmGeo, new THREE.MeshStandardMaterial({ color: new THREE.Color('#2b0c44'), roughness: 0.65, metalness: 0.1, side: THREE.DoubleSide, envMapIntensity: 0.5 }), PALMS);
  {
    const mm = new THREE.Matrix4(), qq = new THREE.Quaternion(), ss = new THREE.Vector3(), pp = new THREE.Vector3();
    for (let i = 0; i < PALMS; i++) {
      const side = i % 2 ? 1 : -1;
      pp.set(side * (12.5 + rand() * 5), 0, 8 - Math.floor(i / 2) * 15 - rand() * 5);
      qq.setFromEuler(new THREE.Euler(0, rand() * TAU, 0));
      ss.setScalar(0.9 + rand() * 0.45);
      mm.compose(pp, qq, ss);
      palms.setMatrixAt(i, mm);
    }
  }
  scene.add(palms);

  // ── La rete: sfera cromata (la tua attività), anelli al neon, moduli ──
  const orbit = new THREE.Group();
  orbit.position.copy(ORBIT);
  scene.add(orbit);
  const spinG = new THREE.Group(); // ruota col trascinamento
  orbit.add(spinG);
  const coreMat = chrome('#ffffff', 0.04);
  const core = new THREE.Mesh(new THREE.SphereGeometry(1.25, 64, 48), coreMat);
  orbit.add(core);
  const neon = (c, op = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, toneMapped: false, depthWrite: false });
  const ringP = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.022, 8, 180), neon(C.magenta));
  ringP.rotation.x = Math.PI / 2 - 0.3;
  const ringC = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.016, 8, 180), neon(C.cyan, 0.85));
  ringC.rotation.x = Math.PI / 2 + 0.45;
  orbit.add(ringP, ringC);
  const coreLight = new THREE.PointLight(C.magenta, 10, 14, 2);
  orbit.add(coreLight);

  // Forme social: condividi (passaparola), post (sito e blog), fumetto (contenuti), cuore (community)
  const SG = { heart: heartGeo(), bubble: bubbleGeo(), post: postGeo(), hash: hashtagGeo(), share: shareGeo() };
  const MOD_GEOS = [SG.share, SG.post, SG.bubble, SG.heart];
  const MOD_TINT = ['#ffb3e6', '#a8f6ff', '#ffe9a8', '#d2bcff'];
  const modData = MOD_GEOS.map((g, i) => {
    const mat = chrome(MOD_TINT[i], 0.06);
    const mesh = new THREE.Mesh(g, mat);
    mesh.geometry.computeBoundingSphere();
    mesh.userData.base = 0.52 / mesh.geometry.boundingSphere.radius;
    spinG.add(mesh);
    const a = (i / 4) * TAU + 0.4;
    return { mesh, mat, a, scatter: new THREE.Vector3(Math.cos(a) * 6.5, (i % 2 ? 1.6 : -1.2), Math.sin(a) * 5), pos: new THREE.Vector3(), push: new THREE.Vector3(), hover: 0 };
  });
  const modLinkPos = new Float32Array(4 * 6);
  const modLinkGeo = new THREE.BufferGeometry();
  modLinkGeo.setAttribute('position', new THREE.BufferAttribute(modLinkPos, 3).setUsage(THREE.DynamicDrawUsage));
  const modLinks = new THREE.LineSegments(modLinkGeo, new THREE.LineBasicMaterial({ color: C.pink, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  modLinks.frustumCulled = false;
  spinG.add(modLinks);

  // Costellazione dei clienti: sfere cromate, 24 attive con alone, amici come stelle ciano
  const AMB = 60, ACTIVE = 24, FR = coarse ? 120 : 180, COINS = 20;
  const ambMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 20, 14), chrome('#ffffff', 0.08), AMB);
  ambMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  spinG.add(ambMesh);
  const ambData = Array.from({ length: AMB }, (_, i) => ({
    r: 3.4 + rand() * 2.4, a: (i / AMB) * TAU + rand() * 0.2, y: (rand() - 0.5) * 2.4, sp: 0.03 + rand() * 0.04,
    active: i < ACTIVE, pos: new THREE.Vector3(), push: new THREE.Vector3(), show: 0, hover: 0,
  }));
  const dotTex = makeDot();
  const glowPos = new Float32Array(ACTIVE * 3);
  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute('position', new THREE.BufferAttribute(glowPos, 3).setUsage(THREE.DynamicDrawUsage));
  const glowMat = new THREE.PointsMaterial({ color: C.magenta, size: 0.9, map: dotTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const glows = new THREE.Points(glowGeo, glowMat);
  glows.frustumCulled = false;
  spinG.add(glows);
  const frHome = [], frPos = new Float32Array(FR * 3), frPush = [];
  for (let i = 0; i < FR; i++) {
    frHome.push(new THREE.Vector3(rand() - 0.5, (rand() - 0.5) * 0.6, rand() - 0.5).normalize().multiplyScalar(7 + rand() * 3.5));
    frPush.push(new THREE.Vector3());
  }
  const frGeo = new THREE.BufferGeometry();
  frGeo.setAttribute('position', new THREE.BufferAttribute(frPos, 3).setUsage(THREE.DynamicDrawUsage));
  const frMat = new THREE.PointsMaterial({ color: C.cyan, size: 0.22, map: dotTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const friends = new THREE.Points(frGeo, frMat);
  friends.frustumCulled = false;
  spinG.add(friends);
  const frW = Array.from({ length: FR }, () => new THREE.Vector3());
  const friendAmb = Array.from({ length: FR }, (_, i) => i % ACTIVE);

  // Fili al neon con impulsi che scorrono
  const SEG = 6, L_FR = AMB, LINKS = AMB + FR;
  const linkPos = new Float32Array(LINKS * SEG * 6);
  const aT = new Float32Array(LINKS * SEG * 2), aO = new Float32Array(LINKS * SEG * 2), aWm = new Float32Array(LINKS * SEG * 2);
  for (let l = 0; l < LINKS; l++) {
    const order = l < AMB ? (l / AMB) * 0.45 : 0.45 + ((l - AMB) / FR) * 0.55;
    const warm = l < AMB ? (l < ACTIVE ? 1 : 0.15) : 0.5;
    for (let s = 0; s < SEG; s++) for (let e = 0; e < 2; e++) {
      const k = (l * SEG + s) * 2 + e;
      aT[k] = (s + e) / SEG; aO[k] = order; aWm[k] = warm;
    }
  }
  const linkGeo = new THREE.BufferGeometry();
  linkGeo.setAttribute('position', new THREE.BufferAttribute(linkPos, 3).setUsage(THREE.DynamicDrawUsage));
  linkGeo.setAttribute('aT', new THREE.BufferAttribute(aT, 1));
  linkGeo.setAttribute('aOrder', new THREE.BufferAttribute(aO, 1));
  linkGeo.setAttribute('aWarm', new THREE.BufferAttribute(aWm, 1));
  const linkMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uReveal: { value: 0 }, uAct: { value: 0 }, uTime: { value: 0 }, uCold: { value: C.cyan }, uWarm: { value: C.magenta } },
    vertexShader: `attribute float aT, aOrder, aWarm; varying float vT, vO, vW;
      void main(){ vT = aT; vO = aOrder; vW = aWarm; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float uReveal, uAct, uTime; uniform vec3 uCold, uWarm; varying float vT, vO, vW;
      void main(){
        float rev = smoothstep(vO, vO + 0.08, uReveal);
        float pulse = exp(-pow(fract(vT - uTime * 0.35 + vO * 13.0) - 0.5, 2.0) * 70.0);
        vec3 c = mix(uCold, uWarm, vW * uAct);
        float a = rev * (0.1 + 0.25 * vW * uAct + pulse * 0.7 * vW * uAct);
        if (a < 0.003) discard;
        gl_FragColor = vec4(c * a, a);${OUT}
      }`,
  });
  const links = new THREE.LineSegments(linkGeo, linkMat);
  links.frustumCulled = false;
  spinG.add(links);
  const linkA = Array.from({ length: LINKS }, () => new THREE.Vector3());
  const linkB = Array.from({ length: LINKS }, () => new THREE.Vector3());
  const ctrl = Array.from({ length: LINKS }, () => new THREE.Vector3());

  // Crediti: monete dorate che tornano alla sfera
  const coinPos = new Float32Array(COINS * 3);
  const coinGeo = new THREE.BufferGeometry();
  coinGeo.setAttribute('position', new THREE.BufferAttribute(coinPos, 3).setUsage(THREE.DynamicDrawUsage));
  const coinMat = new THREE.PointsMaterial({ color: C.yellow, size: 0.42, map: dotTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const coins = new THREE.Points(coinGeo, coinMat);
  coins.frustumCulled = false;
  spinG.add(coins);
  const coinData = Array.from({ length: COINS }, (_, i) => ({ f: (i * 9 + 4) % FR, ph: i / COINS, sp: 0.13 + rand() * 0.08 }));

  // ── Piedistalli dei piani (Starter, Professional, All-in-One) ──────────
  const pedGeo = new THREE.LatheGeometry([[0, 0], [0.95, 0], [0.95, 0.16], [0.74, 0.26], [0.64, 0.32], [0.6, 1.0], [0.72, 1.06], [0.88, 1.16], [0.88, 1.3], [0, 1.3]].map(([x, y]) => new THREE.Vector2(x, y)), 48);
  const PED = [{ x: -4.2, g: SG.heart, t: '#ffb3e6', s: 0.42 }, { x: 0, g: SG.bubble, t: '#ffffff', s: 0.5 }, { x: 4.2, g: SG.share, t: '#a8f6ff', s: 0.62 }];
  const pedObjs = PED.map((p, i) => {
    const base = new THREE.Mesh(pedGeo, marble);
    base.position.set(p.x, 0, -42);
    scene.add(base);
    const obj = new THREE.Mesh(p.g, chrome(p.t, 0.05));
    obj.position.set(p.x, 2.2, -42);
    obj.userData.index = i;
    obj.userData.s = p.s;
    scene.add(obj);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.02, 8, 96), neon(i === 1 ? C.magenta : C.cyan, 0.9));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(p.x, 1.42, -42);
    scene.add(ring);
    return { obj, ring, hover: 0 };
  });

  // ── Tunnel della roadmap: cornici al neon a forma di icone social, portali-app con badge, ──
  // oggetti cromati sulle pareti, un flusso di cuori e fumetti che viaggia verso il sole.
  const tunnel = new THREE.Group();
  scene.add(tunnel);
  const TY = 2.68;
  const FRAME_GEOS = [
    outlineTube(roundRectShape(6.4, 6.4, 1.6), 1, 0.034),
    outlineTube(bubbleShape(6.8, 6.0, 1.5), 1, 0.034),
    outlineTube(heartShape(1), 3.5, 0.034),
    new THREE.TorusGeometry(3.3, 0.034, 6, 160),
  ];
  const FRAME_COL = [C.magenta, C.cyan, C.pink, new THREE.Color('#a77bff')];
  const tRings = [];
  for (let z = -58; z >= -114; z -= 3.5) {
    if (PHASE_Z.some((pz) => Math.abs(z - pz) < 1.6)) continue;
    const type = tRings.length % 4;
    const m = new THREE.Mesh(FRAME_GEOS[type], neon(FRAME_COL[(tRings.length + type) % 4], 0));
    m.position.set(0, TY, z);
    m.userData = { type, base: (rand() - 0.5) * 0.3 };
    tunnel.add(m);
    tRings.push(m);
  }
  const portalOuter = outlineTube(roundRectShape(7.6, 7.6, 1.9), 1, 0.075);
  const portalInner = outlineTube(roundRectShape(7.6, 7.6, 1.9), 0.93, 0.025);
  const portals = PHASE_Z.map((z, i) => {
    const g = new THREE.Group();
    g.position.set(0, TY, z);
    const outer = new THREE.Mesh(portalOuter, neon(i === 0 ? C.yellow : C.pink, 0));
    const inner = new THREE.Mesh(portalInner, neon(C.cyan, 0));
    const badgeTex = badgeTexture(i + 1);
    const badge = new THREE.Mesh(new THREE.CircleGeometry(0.58, 48), new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true, opacity: 0, toneMapped: false, depthWrite: false }));
    badge.position.set(3.24, 3.24, 0.08);
    badge.renderOrder = 7;
    g.add(outer, inner, badge);
    tunnel.add(g);
    return { g, outer, inner, badge, badgeTex, pop: 0, seen: false };
  });
  // Oggetti social cromati lungo le pareti
  const SOC_TYPES = ['heart', 'bubble', 'hash', 'share', 'post'];
  const SOC_TINT = ['#ffb3e6', '#a8f6ff', '#d2bcff', '#ffe9a8', '#ffffff'];
  const socMats = SOC_TINT.map((t) => chrome(t, 0.06));
  const socObjs = [];
  for (let k = 0; socObjs.length < (coarse ? 18 : 30) && k < 400; k++) {
    const z = -60 - rand() * 52;
    if (PHASE_Z.some((pz) => Math.abs(z - pz) < 2.4)) continue;
    const type = socObjs.length % SOC_TYPES.length;
    const m = new THREE.Mesh(SG[SOC_TYPES[type]], socMats[type]);
    const a = rand() * TAU, r = 2.15 + rand() * 0.5;
    m.geometry.computeBoundingSphere();
    m.userData = { type, a, r, z, s: (0.34 + rand() * 0.2) / m.geometry.boundingSphere.radius, ph: rand() * TAU, hover: 0 };
    m.position.set(Math.cos(a) * r, TY + Math.sin(a) * r, z);
    tunnel.add(m);
    socObjs.push(m);
  }
  // Flusso di notifiche al neon: cuori e fumetti che volano verso il sole
  const STREAM = coarse ? 24 : 44;
  const streamSets = [
    new THREE.InstancedMesh(new THREE.ShapeGeometry(heartShape(0.13), 12), neon(C.magenta, 0.95), STREAM),
    new THREE.InstancedMesh(new THREE.ShapeGeometry(bubbleShape(0.3, 0.26, 0.07), 8), neon(C.cyan, 0.95), STREAM),
  ];
  streamSets.forEach((im) => { im.material.side = THREE.DoubleSide; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; tunnel.add(im); });
  const streamData = streamSets.map(() => Array.from({ length: STREAM }, () => ({ a: rand() * TAU, r: 2.1 + rand() * 0.9, ph: rand(), sp: 0.05 + rand() * 0.05, sw: rand() * TAU })));
  const phaseCards = PHASE_Z.map((z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false }));
    m.position.set(0, TY, z + 0.02);
    m.visible = false;
    m.renderOrder = 6;
    tunnel.add(m);
    return m;
  });
  const phaseFonts = document.fonts?.load
    ? Promise.all(['400 84px "Instrument Serif"', '300 30px "Inter Tight"', '500 22px "JetBrains Mono"'].map((f) => document.fonts.load(f))).catch(() => {})
    : Promise.resolve();
  Promise.race([phaseFonts, new Promise((r) => setTimeout(r, 1800))]).then(() => {
    phases.slice(0, 3).forEach((ph, i) => {
      const wide = drawPhaseCard(ph, i, false), tall = drawPhaseCard(ph, i, true);
      [wide, tall].forEach((t) => { t.anisotropy = renderer.capabilities.getMaxAnisotropy(); });
      phaseCards[i].userData = { wide, tall, layout: '' };
      phaseCards[i].visible = true;
    });
  });

  // ── Scintille del click ───────────────────────────────────────────────
  const SPK = 70;
  const spkPos = new Float32Array(SPK * 3), spkCol = new Float32Array(SPK * 3);
  const spkGeo = new THREE.BufferGeometry();
  spkGeo.setAttribute('position', new THREE.BufferAttribute(spkPos, 3).setUsage(THREE.DynamicDrawUsage));
  spkGeo.setAttribute('color', new THREE.BufferAttribute(spkCol, 3).setUsage(THREE.DynamicDrawUsage));
  const spkMat = new THREE.PointsMaterial({ size: 0.35, map: dotTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const sparks = new THREE.Points(spkGeo, spkMat);
  sparks.frustumCulled = false;
  scene.add(sparks);
  const spkData = Array.from({ length: SPK }, () => ({ p: new THREE.Vector3(0, -99, 0), v: new THREE.Vector3(), life: 0, c: C.pink }));
  let spkIdx = 0, ripIdx = 0;

  // ── Stato e input ─────────────────────────────────────────────────────
  const state = { progress: 0, pointer: new THREE.Vector2(), pointerS: new THREE.Vector2(), inside: false, hoverCore: 0, hoverSun: 0, hoverAmb: -1, hoverMod: -1, hoverPed: -1, spinY: 0, spinX: 0, velY: 0, velX: 0, flash: 0, mouseZ: 0 };
  const drag = { on: false, moved: 0, x: 0, y: 0, id: -1 };
  const raycaster = new THREE.Raycaster();
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const orbitPlane = new THREE.Plane();
  const floorHit = new THREE.Vector3();
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), tmp3 = new THREE.Vector3();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), eul = new THREE.Euler();
  const ORIGIN = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const tmpOrigin = new THREE.Vector3();
  const invSpin = new THREE.Matrix4();
  const cursorL = new THREE.Vector3(999, 999, 999);
  let vw = 1, vh = 1, aspect = 1, shiftNow = 0;

  function resize() {
    vw = canvas.clientWidth || innerWidth;
    vh = canvas.clientHeight || innerHeight;
    aspect = vw / vh;
    renderer.setSize(vw, vh, false);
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
      state.spinX = Math.max(-0.45, Math.min(0.45, state.spinX + state.velX));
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
      const card = notes.hit(state.pointer, vw, vh);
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

  /** Click: onda d'urto nella griglia, scintille, sole che pulsa, spinta sulla rete. */
  function burst(at = null) {
    raycaster.setFromCamera(state.pointer, camera);
    const hitP = new THREE.Vector3();
    const hit = !!raycaster.ray.intersectPlane(floorPlane, hitP) && hitP.distanceTo(camera.position) < 140;
    const ripAt = hit ? hitP : new THREE.Vector3(camLook.x, 0, camLook.z);
    gridU.uRip.value[ripIdx++ % RIP].set(ripAt.x, ripAt.z, gridU.uTime.value, 0.9);
    const origin = at ? at.clone() : hit ? ripAt.clone().setY(0.4) : raycaster.ray.at(10, new THREE.Vector3());
    state.flash = 1;
    for (let k = 0; k < 18; k++) {
      const s = spkData[spkIdx++ % SPK];
      s.p.copy(origin);
      s.v.set(rand() - 0.5, 0.6 + rand() * 0.9, rand() - 0.5).normalize().multiplyScalar(3 + rand() * 4);
      s.life = 1;
      s.c = [C.magenta, C.cyan, C.yellow, C.pink][k % 4];
    }
    tmp.copy(origin).applyMatrix4(invSpin);
    const kick = (pos, push, str) => { tmp2.copy(pos).sub(tmp); const d = tmp2.length(); if (d < 7 && d > 1e-4) push.addScaledVector(tmp2.multiplyScalar(1 / d), str * (1 - d / 7)); };
    ambData.forEach((d) => kick(d.pos, d.push, 1.4));
    modData.forEach((d) => kick(d.pos, d.push, 1.1));
    frW.forEach((p, i) => kick(p, frPush[i], 1.2));
  }

  function sample(p) {
    const i = Math.min(CHAPTERS.length - 1, Math.floor(p));
    const j = Math.min(CHAPTERS.length - 1, i + 1);
    const t = smooth(clamp01(p - i));
    const A = CHAPTERS[i], B = CHAPTERS[j];
    const wv = {};
    for (const k in A.w) wv[k] = lerp(A.w[k], B.w[k], t);
    const portrait = aspect < 0.85 ? (0.85 - aspect) / 0.4 : 0;
    const tun = lerp(A.tunnel || 0, B.tunnel || 0, t);
    const pull = 1 + clamp01(portrait) * 0.5 * (1 - tun);
    const look = A.look.map((v, k) => lerp(v, B.look[k], t));
    const cam = A.cam.map((v, k) => lerp(v, B.cam[k], t));
    tmp.set(cam[0] - look[0], cam[1] - look[1], cam[2] - look[2]).multiplyScalar(pull);
    camPos.set(look[0] + tmp.x, look[1] + tmp.y, look[2] + tmp.z);
    camLook.set(look[0], look[1], look[2]);
    camera.fov = lerp(A.fov, B.fov, t) + clamp01(portrait) * 8;
    shiftNow = lerp(A.shift, B.shift, t);
    const shift = aspect > 1.1 ? shiftNow : 0;
    camera.setViewOffset(vw, vh, shift * vw * 0.5, aspect < 0.85 ? vh * 0.15 * (1 - tun) : 0, vw, vh);
    wv.tun = tun;
    return wv;
  }

  function repel(pos, push, center, str, dt) {
    if (center.x < 900) {
      tmp2.copy(pos).sub(center);
      const d = tmp2.length();
      if (d < 2.2 && d > 1e-4) push.addScaledVector(tmp2.multiplyScalar(1 / d), (1 - d / 2.2) ** 2 * str * dt * 12);
    }
    push.multiplyScalar(Math.exp(-2.6 * dt));
    if (push.lengthSq() > 4) push.setLength(2);
  }
  function arcCtrl(a, b, out) {
    out.addVectors(a, b).multiplyScalar(0.5);
    const len = a.distanceTo(b);
    tmp3.copy(out);
    if (tmp3.lengthSq() < 1e-6) tmp3.set(0, 1, 0);
    return out.addScaledVector(tmp3.normalize(), len * 0.15).addScaledVector(UP, len * 0.08);
  }
  function arcAt(a, c, b, t, out) {
    const u = 1 - t;
    return out.set(u * u * a.x + 2 * u * t * c.x + t * t * b.x, u * u * a.y + 2 * u * t * c.y + t * t * b.y, u * u * a.z + 2 * u * t * c.z + t * t * b.z);
  }
  function screenDist(local, mat) {
    tmp.copy(local).applyMatrix4(mat).project(camera);
    if (tmp.z > 1) return Infinity;
    return Math.hypot((tmp.x - state.pointer.x) * vw * 0.5, (tmp.y - state.pointer.y) * vh * 0.5);
  }

  let raf = 0, last = 0, time = 0, running = true, frameMs = 16, slow = 0, lastHover = '';
  let frameNo = 0, lastPX = 9, lastPY = 9, lastHoverInfo = null, lastCardHover = -1, hoverSocObj = null;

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
    if (!drag.on) { camPos.x += state.pointerS.x * 0.4 * (1 - wv.tun * 0.6); camPos.y += state.pointerS.y * 0.25 * (1 - wv.tun * 0.6); }
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    notes.setChapter(Math.round(state.progress));

    // Elementi che seguono la camera: cielo, sole, montagne, griglia (pattern ancorato al mondo)
    sky.position.copy(camera.position);
    sun.position.set(camera.position.x * 0.95, 26, camera.position.z - 430);
    sun.scale.setScalar(82);
    halo.position.set(sun.position.x, 26, sun.position.z + 1);
    halo.scale.setScalar(205);
    mountains.position.set(camera.position.x * 0.9, 0, camera.position.z - 255);
    floor.position.set(0, 0, Math.round((camera.position.z - 120) / 2) * 2);
    gridU.uCam.value.copy(camera.position);
    gridU.uTime.value = time;
    gridU.uShift.value = reducedMotion ? 0 : time * 0.5;
    skyU.uTime.value = time;
    sunU.uTime.value = time;

    // Rotazione della costellazione con inerzia
    if (!drag.on) {
      state.velY *= Math.exp(-1.8 * dt);
      state.velX *= Math.exp(-3 * dt);
      state.spinY += state.velY + (reducedMotion ? 0 : dt * 0.04);
      state.spinX *= Math.exp(-0.8 * dt);
    }
    spinG.rotation.set(state.spinX, state.spinY, 0);
    orbit.updateMatrixWorld();
    invSpin.copy(spinG.matrixWorld).invert();

    // Cursore sulla griglia + nello spazio della rete
    raycaster.setFromCamera(state.pointer, camera);
    const fieldOn = coarse ? drag.on || state.flash > 0 : state.inside;
    const floorOk = fieldOn && !!raycaster.ray.intersectPlane(floorPlane, floorHit) && floorHit.distanceTo(camera.position) < 160;
    state.mouseZ = lerp(state.mouseZ, floorOk ? 1 : 0, 1 - Math.exp(-4 * dt));
    if (floorOk) gridU.uMouse.value.set(floorHit.x, floorHit.z, state.mouseZ);
    else gridU.uMouse.value.z = state.mouseZ;
    if (fieldOn) {
      camera.getWorldDirection(tmp);
      orbitPlane.setFromNormalAndCoplanarPoint(tmp, ORBIT);
      if (raycaster.ray.intersectPlane(orbitPlane, tmp2)) cursorL.copy(tmp2).applyMatrix4(invSpin); else cursorL.set(999, 999, 999);
    } else cursorL.set(999, 999, 999);
    state.flash = Math.max(0, state.flash - dt * 1.5);

    // Hover (ricalcolato solo quando il puntatore si muove, o ogni 8 frame)
    let hover = lastHoverInfo, cardHover = lastCardHover;
    frameNo++;
    const moved = state.pointer.x !== lastPX || state.pointer.y !== lastPY;
    if (!coarse && state.inside && !drag.on && (moved || frameNo % 8 === 0)) {
      lastPX = state.pointer.x; lastPY = state.pointer.y;
      hover = null; hoverSocObj = null; cardHover = notes.hit(state.pointer, vw, vh);
      if (cardHover >= 0) hover = { kind: 'card', index: cardHover };
      if (!hover && raycaster.intersectObject(core, false).length) hover = { kind: 'core' };
      if (!hover && wv.tiers > 0.3) { const h = raycaster.intersectObjects(pedObjs.map((p) => p.obj), false)[0]; if (h) hover = { kind: 'pedestal', index: h.object.userData.index }; }
      if (!hover && wv.mods > 0.3) modData.forEach((d, i) => { if (!hover && screenDist(d.pos, spinG.matrixWorld) < 34) hover = { kind: 'module', index: i }; });
      if (!hover && wv.amb > 0.3) {
        let best = 20, bi = -1;
        for (let i = 0; i < AMB; i++) { if (ambData[i].show < 0.5) continue; const sd = screenDist(ambData[i].pos, spinG.matrixWorld); if (sd < best) { best = sd; bi = i; } }
        if (bi >= 0) hover = { kind: 'ambassador', index: bi, active: ambData[bi].active };
      }
      if (!hover && wv.road > 0.5) { const h = raycaster.intersectObjects(socObjs, false)[0]; if (h && h.distance < 30) { hover = { kind: 'social', index: h.object.userData.type }; hoverSocObj = h.object; } }
      if (!hover && raycaster.intersectObject(sun, false).some((h) => h.point.y > 0)) hover = { kind: 'sun' };
      lastHoverInfo = hover; lastCardHover = cardHover;
    } else if (coarse || !state.inside || drag.on) { hover = null; cardHover = -1; lastHoverInfo = null; lastCardHover = -1; }
    const ease = 1 - Math.exp(-6 * dt);
    state.hoverCore = lerp(state.hoverCore, hover?.kind === 'core' ? 1 : 0, ease);
    state.hoverSun = lerp(state.hoverSun, hover?.kind === 'sun' ? 1 : 0, ease);
    state.hoverAmb = hover?.kind === 'ambassador' ? hover.index : -1;
    state.hoverMod = hover?.kind === 'module' ? hover.index : -1;
    state.hoverPed = hover?.kind === 'pedestal' ? hover.index : -1;
    state.hoverSoc = hover?.kind === 'social' ? hoverSocObj : null;
    const hk = hover ? `${hover.kind}:${hover.index ?? ''}` : '';
    if (hk !== lastHover) { lastHover = hk; onHover?.(hover); }
    sunU.uHover.value = state.hoverSun;
    sunU.uPulse.value = state.flash;

    notes.update(dt, time, { shift: shiftNow, mobile: aspect < 0.85, hovered: cardHover, pointerS: state.pointerS });

    // Sfera centrale
    const beat = 1 + Math.sin(time * 2) * 0.02;
    const coreS = (1 - wv.frac * 0.3) * (1 + state.hoverCore * 0.1 + state.flash * 0.12) * beat;
    core.scale.setScalar(coreS);
    core.position.y = Math.sin(time * 0.8) * 0.12;
    coreMat.roughness = 0.04 + wv.frac * 0.3;
    ringP.rotation.z = time * 0.25; ringC.rotation.z = -time * 0.18;
    ringP.material.opacity = (0.35 + wv.glow * 0.5) * (1 - wv.frac * 0.8);
    ringC.material.opacity = (0.3 + wv.glow * 0.45) * (1 - wv.frac * 0.8);
    ringP.scale.setScalar(coreS); ringC.scale.setScalar(coreS);
    coreLight.intensity = (4 + wv.glow * 8 + state.hoverCore * 8 + state.flash * 14) * (1 - wv.frac * 0.7);

    // Moduli: in orbita o dispersi e opachi
    modData.forEach((d, i) => {
      const a = d.a + time * 0.15;
      tmp.set(Math.cos(a) * 2.9, (i % 2 ? 0.7 : -0.7) + Math.sin(time * 0.7 + i) * 0.2, Math.sin(a) * 2.9);
      d.pos.lerpVectors(tmp, d.scatter, smooth(wv.frac));
      d.pos.y += Math.sin(time * 0.9 + i * 2) * 0.15 * wv.frac;
      repel(d.pos, d.push, cursorL, 1, dt);
      d.pos.add(d.push);
      d.hover = lerp(d.hover, state.hoverMod === i ? 1 : 0, 1 - Math.exp(-10 * dt));
      d.mesh.position.copy(d.pos);
      d.mesh.rotation.set(Math.sin(time * 0.6 + i) * 0.35, time * (0.6 + d.hover * 2.5) + i, Math.sin(time * 0.4 + i) * 0.15);
      d.mesh.scale.setScalar(Math.max(0.0001, d.mesh.userData.base * smooth(clamp01(wv.mods)) * (1 + d.hover * 0.35)));
      d.mesh.visible = wv.mods > 0.01;
      d.mat.roughness = 0.06 + wv.frac * 0.45;
      modLinkPos.set([0, core.position.y, 0, d.pos.x, d.pos.y, d.pos.z], i * 6);
    });
    modLinkGeo.attributes.position.needsUpdate = true;
    modLinks.material.opacity = wv.mods * (1 - wv.frac) * 0.6;

    // Costellazione
    let g = 0;
    for (let i = 0; i < AMB; i++) {
      const d = ambData[i];
      d.show = smooth(clamp01(wv.amb * 1.4 - (i / AMB) * 0.4));
      const a = d.a + time * d.sp;
      const r = d.r * (0.5 + d.show * 0.5);
      d.pos.set(Math.cos(a) * r, d.y + Math.sin(a * 2) * 0.2, Math.sin(a) * r);
      repel(d.pos, d.push, cursorL, 1, dt);
      d.pos.add(d.push);
      d.hover = lerp(d.hover, state.hoverAmb === i ? 1 : 0, 1 - Math.exp(-10 * dt));
      sv.setScalar(Math.max(0.0001, d.show * (d.active ? 1.25 : 0.9) * (1 + d.hover * 1.1)));
      q.setFromEuler(eul.set(0, time * 0.4 + i, 0));
      m4.compose(d.pos, q, sv);
      ambMesh.setMatrixAt(i, m4);
      if (d.active) { glowPos[g * 3] = d.pos.x; glowPos[g * 3 + 1] = d.pos.y; glowPos[g * 3 + 2] = d.pos.z; g++; }
      linkA[i].set(0, core.position.y, 0);
      linkB[i].copy(d.pos);
    }
    ambMesh.instanceMatrix.needsUpdate = true;
    ambMesh.visible = wv.amb > 0.01;
    glowGeo.attributes.position.needsUpdate = true;
    glowMat.opacity = wv.act * 0.75;
    glows.visible = wv.act > 0.01;

    const frRot = time * 0.012;
    frMat.opacity = wv.friends * 0.9;
    friends.visible = wv.friends > 0.01;
    for (let i = 0; i < FR; i++) {
      const p = frW[i].copy(frHome[i]).applyAxisAngle(UP, frRot);
      repel(p, frPush[i], cursorL, 0.9, dt);
      p.add(frPush[i]);
      frPos[i * 3] = p.x; frPos[i * 3 + 1] = p.y; frPos[i * 3 + 2] = p.z;
      linkA[L_FR + i].copy(ambData[friendAmb[i]].pos);
      linkB[L_FR + i].copy(p);
    }
    frGeo.attributes.position.needsUpdate = true;

    linkMat.uniforms.uReveal.value = wv.links * 1.1;
    linkMat.uniforms.uAct.value = wv.act;
    linkMat.uniforms.uTime.value = time;
    links.visible = wv.links > 0.01;
    if (links.visible) {
      for (let l = 0; l < LINKS; l++) {
        const A = linkA[l], B = linkB[l], Cc = arcCtrl(A, B, ctrl[l]);
        let o = l * SEG * 6;
        arcAt(A, Cc, B, 0, tmp);
        for (let s = 1; s <= SEG; s++) {
          linkPos[o] = tmp.x; linkPos[o + 1] = tmp.y; linkPos[o + 2] = tmp.z;
          arcAt(A, Cc, B, s / SEG, tmp);
          linkPos[o + 3] = tmp.x; linkPos[o + 4] = tmp.y; linkPos[o + 5] = tmp.z;
          o += 6;
        }
      }
      linkGeo.attributes.position.needsUpdate = true;
    }

    coinMat.opacity = wv.pulses;
    coins.visible = wv.pulses > 0.01;
    if (coins.visible) {
      for (let i = 0; i < COINS; i++) {
        const d = coinData[i];
        const t = (d.ph + time * d.sp) % 1;
        const lf = L_FR + d.f, la = friendAmb[d.f];
        if (t < 0.5) arcAt(linkB[lf], ctrl[lf], linkA[lf], smooth(t * 2), tmp);
        else arcAt(linkB[la], ctrl[la], linkA[la], smooth((t - 0.5) * 2), tmp);
        coinPos[i * 3] = tmp.x; coinPos[i * 3 + 1] = tmp.y; coinPos[i * 3 + 2] = tmp.z;
      }
      coinGeo.attributes.position.needsUpdate = true;
    }

    // Piedistalli
    pedObjs.forEach((p, i) => {
      p.hover = lerp(p.hover, state.hoverPed === i ? 1 : 0, 1 - Math.exp(-8 * dt));
      p.obj.position.y = 2.25 + Math.sin(time * 1.1 + i) * 0.1 + wv.tiers * 0.15;
      p.obj.rotation.set(Math.sin(time * 0.5 + i) * 0.25, time * (0.5 + p.hover * 2) + i * 2, 0);
      p.obj.scale.setScalar(p.obj.userData.s * (1 + p.hover * 0.18));
      p.ring.material.opacity = 0.35 + wv.tiers * 0.4 + p.hover * 0.3;
      p.ring.scale.setScalar(1 + Math.sin(time * 2 + i) * 0.04 + p.hover * 0.12);
    });

    // Tunnel
    tunnel.visible = wv.road > 0.01;
    if (tunnel.visible) {
      tRings.forEach((m, i) => {
        const wave = 0.5 + 0.5 * Math.sin(time * 2.2 - i * 0.6);
        m.material.opacity = wv.road * (0.4 + 0.45 * wave);
        const ud = m.userData;
        if (ud.type === 0) m.rotation.z = ud.base + Math.sin(time * 0.3 + i) * 0.12;      // icona d'app: oscilla
        else if (ud.type === 2) m.scale.setScalar(1 + Math.pow(Math.max(0, Math.sin(time * 3 - i * 0.7)), 8) * 0.06); // cuore: battito
        else if (ud.type === 1) m.rotation.z = ud.base * 0.5;
        else m.rotation.z = time * 0.1;
      });
      portals.forEach((p, i) => {
        const dist = camPos.z - PHASE_Z[i];
        const near = smooth(clamp01((14 - dist) / 6));
        if (near > 0.6 && !p.seen) { p.seen = true; p.pop = 1; }
        if (near < 0.2) p.seen = false;
        p.pop = Math.max(0, p.pop - dt * 1.8);
        p.outer.material.opacity = wv.road * 0.95;
        p.inner.material.opacity = wv.road * (0.35 + 0.3 * Math.sin(time * 2 + i));
        p.badge.material.opacity = wv.road * (0.4 + near * 0.6);
        const bounce = 1 + Math.sin(p.pop * Math.PI * 3) * p.pop * 0.35;
        p.badge.scale.setScalar(bounce);
        p.g.rotation.z = Math.sin(time * 0.4 + i) * 0.03;
      });
      // oggetti social sulle pareti: hover = giro veloce
      socObjs.forEach((m) => {
        const ud = m.userData;
        ud.hover = lerp(ud.hover, state.hoverSoc === m ? 1 : 0, 1 - Math.exp(-10 * dt));
        m.position.set(Math.cos(ud.a) * ud.r, TY + Math.sin(ud.a) * ud.r + Math.sin(time * 1.2 + ud.ph) * 0.08, ud.z);
        m.rotation.set(Math.sin(time * 0.7 + ud.ph) * 0.3, time * (0.6 + ud.hover * 3) + ud.ph, 0);
        m.scale.setScalar(ud.s * wv.road * (1 + ud.hover * 0.3));
      });
      // flusso di notifiche
      streamSets.forEach((im, si) => {
        streamData[si].forEach((d, i) => {
          const t = (d.ph + (reducedMotion ? 0 : time) * d.sp) % 1;
          const z = -54 - t * 62;
          // spariscono vicino alla camera: niente forme giganti davanti alle card
          const fade = Math.min(1, t * 8, (1 - t) * 6, Math.max(0, (camPos.z - z - 3) / 5)) * wv.road;
          const a = d.a + Math.sin(time * 0.8 + d.sw) * 0.15;
          tmp.set(Math.cos(a) * d.r, TY + Math.sin(a) * d.r, z);
          q.setFromEuler(eul.set(0, 0, Math.sin(time + d.sw) * 0.3));
          sv.setScalar(Math.max(0.0001, fade));
          m4.compose(tmp, q, sv);
          im.setMatrixAt(i, m4);
        });
        im.instanceMatrix.needsUpdate = true;
      });
      phaseCards.forEach((m, i) => {
        const dist = camPos.z - PHASE_Z[i];
        const approach = smooth(clamp01((16 - dist) / 9));
        const leave = smooth(clamp01((dist - 0.6) / 1.8));
        m.material.opacity = wv.road * approach * leave;
        const side = i % 2 ? -1 : 1;
        m.position.x = side * (1 - approach) * 2.4;
        m.rotation.y = -side * (1 - approach) * 0.5;
        m.position.y = TY + Math.sin(time * 0.8 + i) * 0.04;
        const layout = aspect < 0.85 ? 'tall' : 'wide';
        const ud = m.userData;
        if (ud.wide && ud.layout !== layout) { ud.layout = layout; m.material.map = ud[layout]; m.material.needsUpdate = true; }
        if (layout === 'tall') m.scale.set(2.05, 2.46, 1); else m.scale.set(3.6, 1.5, 1);
      });
    }

    // Scintille
    for (let i = 0; i < SPK; i++) {
      const s = spkData[i];
      if (s.life > 0) {
        s.life = Math.max(0, s.life - dt * 0.8);
        s.v.y -= dt * 4;
        s.v.multiplyScalar(Math.exp(-1.1 * dt));
        s.p.addScaledVector(s.v, dt);
      }
      spkPos[i * 3] = s.p.x; spkPos[i * 3 + 1] = s.life > 0 ? s.p.y : -99; spkPos[i * 3 + 2] = s.p.z;
      const k = Math.min(1, s.life * 1.6);
      spkCol[i * 3] = s.c.r * k; spkCol[i * 3 + 1] = s.c.g * k; spkCol[i * 3 + 2] = s.c.b * k;
    }
    spkGeo.attributes.position.needsUpdate = true;
    spkGeo.attributes.color.needsUpdate = true;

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
      notes.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose();
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        mats.forEach((m) => m.dispose());
      });
      phaseCards.forEach((m) => { m.userData.wide?.dispose(); m.userData.tall?.dispose(); });
      portals.forEach((p) => p.badgeTex.dispose());
      marbleTex.dispose();
      dotTex.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}

// ── Geometrie realistiche ────────────────────────────────────────────────

/** Colonna dorica scanalata: base e capitello torniti, fusto con 20 scanalature; spezzata = fusto rotto. */
function columnGeo(height, broken, rand) {
  const parts = [];
  parts.push(new THREE.LatheGeometry([[0, 0], [0.8, 0], [0.8, 0.18], [0.68, 0.25], [0.63, 0.36], [0.56, 0.42], [0, 0.42]].map(([x, y]) => new THREE.Vector2(x, y)), 40));
  const shaftH = broken ? height * (0.42 + rand() * 0.2) : height;
  const shaft = new THREE.CylinderGeometry(0.46, 0.53, shaftH, 60, 16);
  const p = shaft.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = p.getY(i);
    const r = Math.hypot(x, z);
    if (r > 0.05) {
      const ang = Math.atan2(z, x);
      const k = 1 - 0.07 * Math.pow(0.5 + 0.5 * Math.cos(ang * 20), 2);
      p.setX(i, x * k); p.setZ(i, z * k);
    }
    if (broken && y > shaftH / 2 - 0.01) p.setY(i, y - (0.15 + 0.55 * hash2(Math.round(x * 30), Math.round(z * 30))));
  }
  shaft.computeVertexNormals();
  shaft.translate(0, 0.42 + shaftH / 2, 0);
  parts.push(shaft);
  if (!broken) {
    const cap = new THREE.LatheGeometry([[0, 0], [0.5, 0], [0.6, 0.08], [0.68, 0.18], [0.84, 0.28], [0.86, 0.3], [0.86, 0.48], [0, 0.48]].map(([x, y]) => new THREE.Vector2(x, y)), 40);
    cap.translate(0, 0.42 + shaftH, 0);
    parts.push(cap);
  }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

/** Palma: tronco curvo rastremato ad anelli + 10 fronde che ricadono. */
function makePalm(rand) {
  const pts = [];
  for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push(new THREE.Vector3(Math.sin(t * 1.3) * 1.1 * t, t * 8, 0)); }
  const curve = new THREE.CatmullRomCurve3(pts);
  const TS = 32, RS = 10;
  const trunk = new THREE.TubeGeometry(curve, TS, 0.24, RS, false);
  const p = trunk.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i <= TS; i++) {
    const c = curve.getPointAt(i / TS);
    const sc = (1 - 0.45 * (i / TS)) * (i % 2 ? 1.1 : 0.96);
    for (let j = 0; j <= RS; j++) {
      const k = i * (RS + 1) + j;
      v.fromBufferAttribute(p, k).sub(c).multiplyScalar(sc).add(c);
      p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  trunk.computeVertexNormals();
  const parts = [trunk.toNonIndexed()];
  const top = curve.getPointAt(1);
  const F = 10;
  for (let f = 0; f < F; f++) {
    const L = 3.2 + rand() * 0.8;
    const leaf = new THREE.PlaneGeometry(L, 0.9, 16, 2);
    const lp = leaf.attributes.position;
    for (let i = 0; i < lp.count; i++) {
      const x = lp.getX(i) + L / 2, y = lp.getY(i);
      const t = x / L;
      const width = Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.04)) * (1 - t * 0.35);
      const serr = 1 + 0.18 * Math.sin(t * 60);
      lp.setXYZ(i, x, -0.11 * x * x + 0.35 * t - Math.abs(y) * 0.25, y * width * serr);
    }
    leaf.computeVertexNormals();
    leaf.rotateZ((rand() - 0.3) * 0.25);
    leaf.rotateY((f / F) * TAU + rand() * 0.3);
    leaf.translate(top.x, top.y, top.z);
    parts.push(leaf.toNonIndexed());
  }
  return mergeGeometries(parts);
}

/** Marmo procedurale: fondo perlato, nuvole tenui, venature viola-grigie. */
function makeMarble(rand) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#f1e8f3';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 40; i++) {
    const x = rand() * S, y = rand() * S, r = 40 + rand() * 140;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, `rgba(${200 + rand() * 30}, ${185 + rand() * 25}, ${215 + rand() * 20}, 0.18)`);
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
  }
  g.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    let x = rand() * S, y = -20;
    g.beginPath();
    g.moveTo(x, y);
    while (y < S + 20) { x += (rand() - 0.5) * 70; y += 18 + rand() * 30; g.lineTo(x, y); }
    g.strokeStyle = `rgba(${110 + rand() * 40}, ${85 + rand() * 30}, ${135 + rand() * 30}, ${0.12 + rand() * 0.3})`;
    g.lineWidth = 0.5 + rand() * 2.4;
    g.filter = `blur(${(rand() * 1.2).toFixed(2)}px)`;
    g.stroke();
  }
  g.filter = 'none';
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  return tex;
}

function makeDot() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.7)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ── Card di una fase della roadmap: vetro viola, testo chiaro, neon ──
function drawPhaseCard(ph, i, tall) {
  const Wc = tall ? 1000 : 1440, Hc = tall ? 1200 : 600;
  const c = document.createElement('canvas');
  c.width = Wc; c.height = Hc;
  const g = c.getContext('2d');
  const accent = i === 0 ? '#ffe36e' : '#ff7ad9';
  g.shadowColor = 'rgba(255, 47, 168, 0.55)';
  g.shadowBlur = 50;
  g.fillStyle = 'rgba(28, 8, 56, 0.9)';
  g.beginPath();
  g.roundRect(40, 30, Wc - 80, Hc - 90, 48);
  g.fill();
  g.shadowColor = 'transparent';
  g.lineWidth = 4;
  g.strokeStyle = accent;
  g.stroke();
  const num = (x, y, r) => {
    g.fillStyle = accent;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1c0838';
    g.font = `400 ${Math.round(r * 1.3)}px "Instrument Serif", serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(i + 1), x, y + r * 0.08);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  };
  const meta = ph.n.toUpperCase() + '   ·   ' + ph.m.toUpperCase();
  if (tall) {
    num(170, 190, 84);
    g.font = '500 40px "JetBrains Mono", monospace'; g.fillStyle = '#3ff4ff'; g.fillText(meta, 110, 360);
    g.font = '400 110px "Instrument Serif", serif'; g.fillStyle = '#fff4fc';
    const tl = wrapText(g, ph.t, 110, 480, Wc - 220, 104, 2);
    g.font = '300 52px "Inter Tight", sans-serif'; g.fillStyle = '#e6d2f2';
    wrapText(g, ph.d, 110, 480 + tl * 104 + 70, Wc - 220, 70, 4);
    g.font = '500 42px "JetBrains Mono", monospace'; g.fillStyle = accent; g.fillText('→  ' + ph.goal.toUpperCase(), 110, Hc - 130);
  } else {
    num(170, 165, 74);
    g.font = '500 30px "JetBrains Mono", monospace'; g.fillStyle = '#3ff4ff'; g.fillText(meta, 290, 145);
    g.font = '400 92px "Instrument Serif", serif'; g.fillStyle = '#fff4fc'; g.fillText(ph.t, 290, 235);
    g.font = '300 42px "Inter Tight", sans-serif'; g.fillStyle = '#e6d2f2';
    wrapText(g, ph.d, 110, 360, Wc - 220, 56, 2);
    g.font = '500 32px "JetBrains Mono", monospace'; g.fillStyle = accent; g.fillText('→  ' + ph.goal.toUpperCase(), 110, Hc - 110);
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
