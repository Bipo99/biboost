import { useEffect, useRef, useState } from 'react';

const GLYPHS = '!<>-_\\/[]{}—=+*^?#01ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Testo che si "decifra" quando entra in vista (stile terminale). Accessibile: il testo vero è sempre nel DOM. */
export function Scramble({ text, as: Tag = 'span', className, duration = 900, delay = 0, trigger }) {
  const ref = useRef(null);
  const [out, setOut] = useState(reduce ? text : text.replace(/\S/g, ' '));

  useEffect(() => {
    if (reduce) { setOut(text); return; }
    const el = ref.current;
    let raf = 0, t0 = 0, started = false;
    const run = () => {
      started = true;
      const step = (now) => {
        if (!t0) t0 = now + delay;
        const p = Math.max(0, (now - t0) / duration);
        let s = '';
        for (let i = 0; i < text.length; i++) {
          const ch = text[i];
          const reveal = i / text.length;
          if (ch === ' ' || p >= reveal + 0.25) s += ch;
          else if (p >= reveal) s += GLYPHS[(Math.random() * GLYPHS.length) | 0];
          else s += ' ';
        }
        setOut(s);
        if (p < 1.3) raf = requestAnimationFrame(step);
        else setOut(text);
      };
      raf = requestAnimationFrame(step);
    };
    if (trigger === 'mount') { run(); return () => cancelAnimationFrame(raf); }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !started) { run(); io.disconnect(); }
    }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [text, duration, delay, trigger]);

  return (
    <Tag ref={ref} className={className} aria-label={text}>
      <span aria-hidden="true">{out}</span>
    </Tag>
  );
}

/** Rivela i figli quando entrano in vista (classe .is-in). */
export function Reveal({ as: Tag = 'div', className = '', children, ...rest }) {
  const ref = useRef(null);
  const [inView, setIn] = useState(reduce);
  useEffect(() => {
    if (reduce) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setIn(true); io.disconnect(); } }, { threshold: 0.25 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return <Tag ref={ref} className={`reveal ${inView ? 'is-in' : ''} ${className}`} {...rest}>{children}</Tag>;
}

/** Numero che conta fino al valore quando entra in vista. */
export function CountUp({ value, prefix = '', suffix = '', duration = 1400, format = (n) => n.toLocaleString('it-IT') }) {
  const ref = useRef(null);
  const [n, setN] = useState(reduce ? value : 0);
  useEffect(() => {
    if (reduce) { setN(value); return; }
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const step = (now) => {
        const p = Math.min(1, (now - t0) / duration);
        setN(Math.round(value * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, { threshold: 0.5 });
    io.observe(ref.current);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [value, duration]);
  return <span ref={ref} aria-label={`${prefix}${format(value)}${suffix}`}><span aria-hidden="true">{prefix}{format(n)}{suffix}</span></span>;
}
