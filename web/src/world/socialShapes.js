// Geometrie del linguaggio social: cuore, fumetto, icona d'app/post, hashtag, nodo "condividi".
// Tutte centrate sull'origine, larghe circa 2 unità, piatte su XY (estruse lungo Z).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export function heartShape(s = 1) {
  const sh = new THREE.Shape();
  sh.moveTo(0, -0.95 * s);
  sh.bezierCurveTo(-0.45 * s, -0.6 * s, -1.0 * s, -0.2 * s, -1.0 * s, 0.28 * s);
  sh.bezierCurveTo(-1.0 * s, 0.72 * s, -0.62 * s, 0.98 * s, -0.32 * s, 0.98 * s);
  sh.bezierCurveTo(-0.12 * s, 0.98 * s, 0, 0.84 * s, 0, 0.62 * s);
  sh.bezierCurveTo(0, 0.84 * s, 0.12 * s, 0.98 * s, 0.32 * s, 0.98 * s);
  sh.bezierCurveTo(0.62 * s, 0.98 * s, 1.0 * s, 0.72 * s, 1.0 * s, 0.28 * s);
  sh.bezierCurveTo(1.0 * s, -0.2 * s, 0.45 * s, -0.6 * s, 0, -0.95 * s);
  return sh;
}

function roundRectInto(p, cx, cy, w, h, r) {
  const x = cx - w / 2, y = cy - h / 2;
  p.moveTo(x + r, y);
  p.lineTo(x + w - r, y);
  p.quadraticCurveTo(x + w, y, x + w, y + r);
  p.lineTo(x + w, y + h - r);
  p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  p.lineTo(x + r, y + h);
  p.quadraticCurveTo(x, y + h, x, y + h - r);
  p.lineTo(x, y + r);
  p.quadraticCurveTo(x, y, x + r, y);
  return p;
}
export const roundRectShape = (w, h, r) => roundRectInto(new THREE.Shape(), 0, 0, w, h, r);

/** Fumetto: rettangolo arrotondato con la coda in basso a sinistra. */
export function bubbleShape(w, h, r) {
  const x = -w / 2, y = -h / 2 + h * 0.12;
  const hh = h * 0.88;
  const s = new THREE.Shape();
  s.moveTo(x + r, y);
  s.lineTo(x + w * 0.2, y);
  s.lineTo(x + w * 0.1, y - h * 0.24);
  s.lineTo(x + w * 0.4, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + hh - r);
  s.quadraticCurveTo(x + w, y + hh, x + w - r, y + hh);
  s.lineTo(x + r, y + hh);
  s.quadraticCurveTo(x, y + hh, x, y + hh - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

const EXT = { depth: 0.32, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 4, curveSegments: 28 };
function extrude(shape) {
  const g = new THREE.ExtrudeGeometry(shape, EXT);
  g.center();
  return g;
}

export const heartGeo = () => extrude(heartShape(1));

export function bubbleGeo() {
  const s = bubbleShape(2.1, 1.8, 0.5);
  // tre puntini "sta scrivendo"
  [-0.5, 0, 0.5].forEach((x) => { const h = new THREE.Path(); h.absarc(x, 0.12, 0.16, 0, Math.PI * 2, true); s.holes.push(h); });
  return extrude(s);
}

/** Post / icona d'app: quadrato arrotondato con riquadro immagine e riga di testo forati. */
export function postGeo() {
  const s = roundRectShape(1.9, 1.9, 0.48);
  s.holes.push(roundRectInto(new THREE.Path(), 0, 0.22, 1.25, 0.75, 0.14));
  s.holes.push(roundRectInto(new THREE.Path(), -0.14, -0.5, 0.97, 0.2, 0.1));
  return extrude(s);
}

export function hashtagGeo() {
  const d = 0.32;
  const parts = [];
  [-0.34, 0.3].forEach((x) => { const b = new THREE.BoxGeometry(0.22, 1.9, d); b.rotateZ(0.18); b.translate(x, 0, 0); parts.push(b.toNonIndexed()); });
  [-0.34, 0.34].forEach((y) => { const b = new THREE.BoxGeometry(1.8, 0.22, d); b.translate(0, y, 0); parts.push(b.toNonIndexed()); });
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}

/** Nodo "condividi": tre sfere collegate. */
export function shareGeo() {
  const P = [new THREE.Vector3(-0.62, 0, 0), new THREE.Vector3(0.58, 0.6, 0), new THREE.Vector3(0.58, -0.6, 0)];
  const parts = P.map((p) => new THREE.SphereGeometry(0.3, 24, 16).translate(p.x, p.y, p.z).toNonIndexed());
  const up = new THREE.Vector3(0, 1, 0);
  [[0, 1], [0, 2]].forEach(([a, b]) => {
    const dir = new THREE.Vector3().subVectors(P[b], P[a]);
    const len = dir.length();
    const c = new THREE.CylinderGeometry(0.08, 0.08, len, 12);
    c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir.normalize()));
    c.translate((P[a].x + P[b].x) / 2, (P[a].y + P[b].y) / 2, 0);
    parts.push(c.toNonIndexed());
  });
  return mergeGeometries(parts);
}

/** Tubo al neon che segue il contorno di una forma (centrato, scalato). */
export function outlineTube(shape, scale, radius = 0.035, seg = 220) {
  const pts = shape.getSpacedPoints(seg);
  const box = new THREE.Box2().setFromPoints(pts);
  const c = box.getCenter(new THREE.Vector2());
  const v = pts.map((p) => new THREE.Vector3((p.x - c.x) * scale, (p.y - c.y) * scale, 0));
  v.pop(); // l'ultimo punto coincide col primo
  const curve = new THREE.CatmullRomCurve3(v, true, 'centripetal');
  return new THREE.TubeGeometry(curve, seg, radius, 6, true);
}

/** Badge di notifica: disco rosa con il numero, come sulle icone delle app. */
export function badgeTexture(n) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#f25c4f';
  g.beginPath(); g.arc(128, 128, 118, 0, Math.PI * 2); g.fill();
  g.lineWidth = 12; g.strokeStyle = '#ffffff'; g.stroke();
  g.fillStyle = '#ffffff';
  g.font = '700 150px "Inter Tight", system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(n), 128, 140);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
