import { Fragment, forwardRef, useRef } from 'react';
import { motion, useInView, useScroll, useTransform, useSpring } from 'motion/react';

// Animazioni delle sezioni dopo l'hero, tutte con Motion (motion.dev).
// Una sola curva per tutto il sito: uscita morbida, niente rimbalzi.
export const EASE = [0.16, 1, 0.3, 1];
export const VIEW = { once: true, margin: '0px 0px -12% 0px' };

const show = (delay = 0, duration = 0.9) => ({ duration, delay, ease: EASE });
// Per i figli di Stagger/Giant/Words: niente delay, così vale lo sfasamento del contenitore
const child = (duration = 0.9) => ({ duration, ease: EASE });

/** Blocco che sale e si mette a fuoco quando entra in vista */
export const Reveal = forwardRef(function Reveal({ as = 'div', delay = 0, y = 48, x = 0, blur = 8, className, children, ...rest }, ref) {
  const M = motion[as];
  return (
    <M
      ref={ref}
      className={className}
      initial={{ opacity: 0, y, x, filter: `blur(${blur}px)` }}
      whileInView={{ opacity: 1, y: 0, x: 0, filter: 'blur(0px)' }}
      viewport={VIEW}
      transition={show(delay)}
      {...rest}
    >{children}</M>
  );
});

/** Contenitore che fa entrare i figli <Item> uno dopo l'altro */
export function Stagger({ as = 'div', gap = 0.09, delay = 0, className, children, ...rest }) {
  const M = motion[as];
  return (
    <M
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={VIEW}
      variants={{ hidden: {}, show: { transition: { staggerChildren: gap, delayChildren: delay } } }}
      {...rest}
    >{children}</M>
  );
}

const ITEM = {
  up: { hidden: { opacity: 0, y: 56 }, show: { opacity: 1, y: 0, transition: child(1) } },
  left: { hidden: { opacity: 0, x: -64 }, show: { opacity: 1, x: 0, transition: child(1) } },
  card: { hidden: { opacity: 0, y: 90, rotateX: 14, scale: 0.94 }, show: { opacity: 1, y: 0, rotateX: 0, scale: 1, transition: child(1.1) } },
  pop: { hidden: { opacity: 0, y: 30, scale: 0.85 }, show: { opacity: 1, y: 0, scale: 1, transition: child(0.9) } },
};
export function Item({ as = 'div', kind = 'up', className, children, ...rest }) {
  const M = motion[as];
  return <M className={className} variants={ITEM[kind]} {...rest}>{children}</M>;
}

/** Parola gigante: lettere che emergono in sequenza + leggera deriva orizzontale con lo scroll */
export function Giant({ children, outline = false, as = 'h2', className = '', drift = 3 }) {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const x = useSpring(useTransform(scrollYProgress, [0, 1], [`${drift}%`, `${-drift}%`]), { stiffness: 120, damping: 30 });
  const M = motion[as];
  const text = String(children);
  return (
    <M
      ref={ref}
      className={`giant ${outline ? 'is-outline' : ''} ${className}`}
      style={{ '--n': text.length, x }}
      aria-label={text}
      initial="hidden"
      whileInView="show"
      viewport={VIEW}
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.055 } } }}
    >
      {[...text].map((ch, i) => (
        <motion.span
          key={i}
          className="gl"
          aria-hidden="true"
          variants={{ hidden: { y: '110%', rotate: 6 }, show: { y: '0%', rotate: 0, transition: child(1) } }}
        >{ch === ' ' ? ' ' : ch}</motion.span>
      ))}
    </M>
  );
}

/** Frase che compare parola per parola */
export function Words({ as = 'h2', text, className }) {
  const M = motion[as];
  return (
    <M className={className} aria-label={text} initial="hidden" whileInView="show" viewport={VIEW}
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.035 } } }}>
      {text.split(' ').map((w, i) => (
        <Fragment key={i}>
          <span className="wd" aria-hidden="true">
            <motion.span className="wd-in" variants={{ hidden: { y: '105%', opacity: 0 }, show: { y: '0%', opacity: 1, transition: child(0.8) } }}>{w}</motion.span>
          </span>{' '}
        </Fragment>
      ))}
    </M>
  );
}

/** Righe che si accendono una alla volta seguendo lo scroll */
export function LitLines({ lines }) {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.8', 'end 0.55'] });
  return (
    <p ref={ref} className="lit">
      {lines.map((l, i) => <LitLine key={l} p={scrollYProgress} i={i} n={lines.length}>{l}</LitLine>)}
    </p>
  );
}
function LitLine({ p, i, n, children }) {
  const opacity = useTransform(p, [i / n, (i + 1) / n], [0.55, 1]);
  const y = useTransform(p, [i / n, (i + 1) / n], [14, 0]);
  return <motion.span style={{ opacity, y }}>{children}</motion.span>;
}

/** La "X" del manifesto che si disegna */
export function CrossMark() {
  return (
    <svg viewBox="0 0 80 100" className="x">
      {['M6 4 74 96', 'M74 4 6 96'].map((d, i) => (
        <motion.path key={d} d={d} initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={VIEW} transition={show(0.3 + i * 0.25, 0.9)} />
      ))}
    </svg>
  );
}

/** Linea di avanzamento del ciclo, legata allo scroll */
export function StepsProgress({ target }) {
  const { scrollYProgress } = useScroll({ target, offset: ['start 0.62', 'end 0.62'] });
  const scaleY = useSpring(scrollYProgress, { stiffness: 140, damping: 28 });
  return <motion.span className="steps-line" style={{ scaleY }} aria-hidden="true" />;
}

/** Tappa del ciclo: si accende quando passa la linea di lettura */
export function Step({ children }) {
  const ref = useRef(null);
  const on = useInView(ref, { margin: '0px 0px -38% 0px' });
  return (
    <motion.li ref={ref} className={on ? 'is-on' : ''} animate={{ opacity: on ? 1 : 0.35, x: on ? 0 : -10 }} transition={show(0, 0.6)}>
      {children}
    </motion.li>
  );
}

/** Barra orizzontale che si riempie */
export function Bar({ w, on, delay = 0 }) {
  return (
    <i>
      <motion.span style={{ width: w }} initial={{ scaleX: 0 }} animate={{ scaleX: on ? 1 : 0 }} transition={show(delay, 1.6)} />
    </i>
  );
}

/** Riquadro che segnala quando è in vista (per animare i figli che da soli non si vedono) */
export function useSeen(margin = '0px 0px -10% 0px') {
  const ref = useRef(null);
  const seen = useInView(ref, { once: true, margin });
  return [ref, seen];
}
