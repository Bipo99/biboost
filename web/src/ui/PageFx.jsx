// Animazioni di tutte le pagine tranne la home (che usa Motion), con anime.js.
// Un solo osservatore del DOM: ogni blocco noto viene nascosto appena nasce e rivelato a cascata
// quando entra in vista, anche se arriva dopo il caricamento dei dati. Più pochi tocchi su misura.
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { animate, stagger, splitText, createDrawable } from 'animejs';
import { reduced, heartBurst } from './anim.js';

// Blocchi che entrano a cascata (in ordine di apparizione nel DOM)
const BLOCKS = [
  '.page-top', '.auth-form > *', '.auth-art',
  '.offer-card', '.offer-steps > *', '.join-cta', '.claim-bar',
  '.card', '.biz-list > *', '.lb > li', '.challenges > li', '.txs > li', '.medals > *',
  '.view-head', '.kpi', '.panel-c', '.lrow', '.tabs', '.table tbody tr', '.side-nav a', '.sandbox-bar',
  '.adm-top', '.adm-kpis > *', '.adm-config', '.adm-sec', '.adm-table tbody tr', '.adm-login',
  '.nf > :not(.nf-code)', '.demo-boot-in > *',
].join(',');

function useReveal(active) {
  useEffect(() => {
    if (!active || reduced()) return undefined;
    const seen = new WeakSet();
    let queue = [];
    let raf = 0;
    const flush = () => {
      raf = 0;
      const batch = queue.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      queue = [];
      animate(batch, {
        opacity: { from: 0, to: 1 },
        y: { from: 22, to: 0 },
        scale: { from: 0.985, to: 1 },
        duration: 850,
        delay: stagger(55, { start: 30 }),
        ease: 'outExpo',
        // a fine corsa niente stili in linea: hover e transizioni CSS tornano a funzionare
        onComplete: () => batch.forEach((el) => { el.style.opacity = ''; el.style.transform = ''; }),
      });
      // barre di avanzamento: si riempiono quando il loro blocco appare
      batch.forEach((el) => el.querySelectorAll('.meter > span').forEach((bar, i) => {
        animate(bar, { width: { from: '0%' }, duration: 1300, delay: 300 + i * 120, ease: 'outExpo' });
      }));
    };
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        queue.push(e.target);
      }
      if (queue.length && !raf) raf = requestAnimationFrame(flush);
    }, { rootMargin: '0px 0px -6% 0px' });
    const take = (root) => {
      if (!(root instanceof Element)) return;
      const found = root.matches?.(BLOCKS) ? [root] : [];
      found.push(...root.querySelectorAll(BLOCKS));
      for (const el of found) {
        if (seen.has(el)) continue;
        seen.add(el);
        el.style.opacity = '0'; // prima del paint: nessun lampo
        io.observe(el);
      }
    };
    take(document.body);
    const mo = new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach(take)));
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      mo.disconnect(); io.disconnect(); cancelAnimationFrame(raf);
      // se si cambia pagina a metà, nulla resta invisibile
      document.querySelectorAll(BLOCKS).forEach((el) => { if (el.style.opacity === '0') el.style.opacity = ''; });
    };
  }, [active]);
}

/** Aspetta che un elemento compaia (le pagine si caricano a pezzi) */
function whenPresent(selector, fn) {
  const hit = document.querySelector(selector);
  if (hit) return fn(hit) || (() => {});
  let stop = () => {};
  const mo = new MutationObserver(() => {
    const el = document.querySelector(selector);
    if (!el) return;
    mo.disconnect();
    stop = fn(el) || (() => {});
  });
  mo.observe(document.body, { childList: true, subtree: true });
  return () => { mo.disconnect(); stop(); };
}

// La rete social delle pagine di accesso: archi che si disegnano, persone che spuntano
function drawNetwork(svg) {
  const lines = svg.querySelectorAll('.net-spin > line, .net-spin > path:not(.net-flow)');
  // i gruppi sono posizionati con l'attributo transform: niente scale CSS, si anima il raggio dei cerchi
  const people = svg.querySelectorAll('.net-spin > g, .net-spin > circle');
  const dots = svg.querySelectorAll('.net-spin circle');
  const draw = animate(createDrawable(lines), { draw: ['0 0', '0 1'], duration: 1400, delay: stagger(60, { start: 250 }), ease: 'inOutQuad' });
  const fade = animate(people, { opacity: { from: 0 }, duration: 500, delay: stagger(70, { start: 500, from: 'center' }) });
  const grow = animate(dots, { r: { from: 0 }, duration: 700, delay: stagger(40, { start: 500, from: 'center' }), ease: 'outBack(2)' });
  return () => { draw.revert(); fade.revert(); grow.revert(); };
}

// 404: le cifre cadono una alla volta e poi galleggiano
function bounce404(el) {
  const split = splitText(el, { chars: true });
  const fall = animate(split.chars, { y: [{ from: '-60%', to: '0%', duration: 900, ease: 'outBounce' }], opacity: { from: 0 }, delay: stagger(140) });
  const float = animate(split.chars, { y: ['0%', '-6%'], duration: 1800, delay: stagger(220, { start: 1300 }), loop: true, alternate: true, ease: 'inOutSine' });
  return () => { fall.revert(); float.revert(); split.revert(); };
}

// Pagina del regalo: il bollino sconto arriva ruotando e lascia una pioggia di cuori
function giftPop(badge) {
  const a = animate(badge, { scale: [{ from: 0, to: 1.12, duration: 520, ease: 'outBack(2.5)' }, { to: 1, duration: 300 }], rotate: { from: -40, to: 0, duration: 900, ease: 'outExpo' }, delay: 450, onComplete: () => heartBurst(badge, 12) });
  return () => a.revert();
}

/** Monta gli effetti per la pagina corrente */
export default function PageFx() {
  const { pathname } = useLocation();
  const isHome = pathname === '/';
  useReveal(!isHome);

  useEffect(() => {
    if (isHome || reduced()) return undefined;
    const stops = [
      whenPresent('svg.net-art', drawNetwork),
      whenPresent('.nf-code', bounce404),
      whenPresent('.offer-badge', giftPop),
    ];
    return () => stops.forEach((s) => s());
  }, [pathname, isHome]);

  return null;
}

