// Micro-animazioni con anime.js (animejs.com, v4): contatori, entrate a cascata, cuori, coriandoli.
import { useEffect } from 'react';
import { animate, stagger, utils } from 'animejs';

export const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Porta un numero da 0 a `value`, chiamando `onUpdate(n)` a ogni frame. Ritorna lo stop. */
export function countTo(value, onUpdate, { duration = 1400, delay = 0 } = {}) {
  if (reduced()) { onUpdate(value); return () => {}; }
  const o = { n: 0 };
  const a = animate(o, {
    n: value,
    duration,
    delay,
    ease: 'outExpo',
    modifier: utils.round(0),
    onUpdate: () => onUpdate(o.n),
  });
  return () => a.pause();
}

/** Entrata a cascata degli elementi che corrispondono a `selector` dentro `root` */
export function enter(root, selector, { y = 22, delay = 0, gap = 70 } = {}) {
  if (!root || reduced()) return () => {};
  const els = root.querySelectorAll(selector);
  if (!els.length) return () => {};
  const a = animate(els, {
    opacity: { from: 0 },
    y: { from: y },
    scale: { from: 0.97 },
    duration: 900,
    delay: stagger(gap, { start: delay }),
    ease: 'outExpo',
  });
  return () => a.revert();
}

/** Hook: entrata a cascata al primo render (o quando cambia `dep`) */
export function useEnter(ref, selector, opts, dep) {
  useEffect(() => enter(ref.current, selector, opts), [dep]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Cuori che esplodono da un pulsante */
export function heartBurst(host, count = 10) {
  if (!host || reduced()) return;
  const hearts = Array.from({ length: count }, () => {
    const h = document.createElement('span');
    h.className = 'heart-fx';
    host.appendChild(h);
    return h;
  });
  animate(hearts, {
    x: () => utils.random(-140, 140),
    y: () => utils.random(-260, -90),
    rotate: () => utils.random(-40, 40),
    scale: [{ from: 0, to: () => utils.random(0.7, 1.4, 2), duration: 380, ease: 'outBack(2)' }, { to: 0.4, duration: 700, ease: 'inQuad' }],
    opacity: [{ to: 1, duration: 100 }, { to: 0, delay: 560, duration: 420 }],
    duration: 1100,
    delay: stagger(28),
    ease: 'outCubic',
    onComplete: () => hearts.forEach((h) => h.remove()),
  });
}

/** Coriandoli che cadono dentro `host` */
export function confetti(host) {
  if (!host || reduced()) return () => {};
  const bits = host.querySelectorAll('i');
  const a = animate(bits, {
    y: { from: () => utils.random(-120, -20), to: () => innerHeight * utils.random(0.7, 1.05, 2) },
    x: () => `+=${utils.random(-90, 90)}`,
    rotate: () => utils.random(-540, 540),
    opacity: [{ from: 0, to: 1, duration: 150 }, { to: 0, delay: 1700, duration: 500 }],
    duration: () => utils.random(1800, 2600),
    delay: stagger(22, { from: 'center' }),
    ease: 'outQuad',
  });
  return () => a.revert();
}
