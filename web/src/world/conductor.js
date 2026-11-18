// Scroll nativo → progresso frazionario per capitolo (es. 2.35). Esatto per DOM/accessibilità,
// smorzato per la camera. Lo scroll resta la sorgente di verità: niente scroll-jacking.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const damp = (c, t, l, dt) => c + (t - c) * (1 - Math.exp(-l * dt));

export function createConductor({ sections, damping = 4.2, reducedMotion = false, onUpdate, onChapter }) {
  let anchors = [];
  let exact = 0;
  let smooth = 0;
  let active = -1;
  let raf = 0;
  let last = 0;
  let width = 0;

  const maxScroll = () => Math.max(1, document.documentElement.scrollHeight - innerHeight);

  function measure() {
    const max = maxScroll();
    width = innerWidth;
    anchors = sections.map((el, i) => {
      if (i === 0) return 0;
      if (i === sections.length - 1) return max;
      const top = el.getBoundingClientRect().top + scrollY;
      return clamp(top + el.offsetHeight * 0.5 - innerHeight * 0.5, 0, max);
    });
    for (let i = 1; i < anchors.length; i++) anchors[i] = Math.max(anchors[i], anchors[i - 1] + 1);
  }

  function progressAt(y) {
    y = clamp(y, 0, maxScroll());
    for (let i = 0; i < anchors.length - 1; i++) {
      if (y <= anchors[i + 1]) return i + clamp((y - anchors[i]) / Math.max(1, anchors[i + 1] - anchors[i]), 0, 1);
    }
    return anchors.length - 1;
  }

  const read = () => { exact = progressAt(scrollY); };

  function tick(now) {
    raf = requestAnimationFrame(tick);
    const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
    last = now;
    smooth = reducedMotion ? exact : damp(smooth, exact, damping, dt);
    if (Math.abs(smooth - exact) < 1e-4) smooth = exact;
    const idx = Math.round(exact);
    if (idx !== active) { active = idx; onChapter?.(idx); }
    onUpdate?.({ exact, smooth });
  }

  const onResize = () => {
    if (matchMedia('(pointer: coarse)').matches && innerWidth === width) return;
    measure(); read();
  };
  const ro = new ResizeObserver(() => { measure(); read(); });

  return {
    start() {
      measure();
      read();
      smooth = exact;
      addEventListener('scroll', read, { passive: true });
      addEventListener('resize', onResize, { passive: true });
      ro.observe(document.body);
      raf = requestAnimationFrame(tick);
    },
    anchor(i) { return anchors[clamp(i, 0, anchors.length - 1)] ?? 0; },
    goTo(i) {
      const y = anchors[clamp(i, 0, anchors.length - 1)];
      scrollTo({ top: y, behavior: reducedMotion ? 'auto' : 'smooth' });
    },
    stop() {
      cancelAnimationFrame(raf);
      removeEventListener('scroll', read);
      removeEventListener('resize', onResize);
      ro.disconnect();
    },
  };
}
