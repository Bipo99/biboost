import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Giant, Reveal, EASE } from './motion.jsx';
import { SECTORS, COMMON } from './esempi.js';

// Esempi per settore: schede (bellezza, sport, fitness, ristorazione), 4 meccaniche + regola beta.

const ICONS = {
  bellezza: <path d="M12 3c2 3 5 5 5 9a5 5 0 0 1-10 0c0-4 3-6 5-9zM9.5 13.5a2.5 2.5 0 0 0 2.5 2.5" />,
  sport: <><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.6 2.4 2.6 14.6 0 17M12 3.5c-2.6 2.4-2.6 14.6 0 17" /></>,
  palestra: <path d="M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12" />,
  ristorante: <path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M16 21V3c-2.5 1.5-3.5 4-3.5 8h3.5" />,
};
const Ic = ({ id }) => (
  <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[id]}</svg>
);

export function Esempi() {
  const [cur, setCur] = useState(0);
  const tabs = useRef([]);
  const s = SECTORS[cur];

  // Frecce sinistra/destra tra le schede (pattern ARIA tablist)
  const onKey = (e) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (cur + d + SECTORS.length) % SECTORS.length;
    setCur(n);
    tabs.current[n]?.focus();
  };

  return (
    <section className="blk navy" id="esempi" data-theme="navy">
      <Giant outline>ESEMPI</Giant>
      <div className="wrap">
        <Reveal as="p" className="ex-intro">Lo stesso motore, ricompense diverse. Quattro settori, quattro modi di premiare chi ti consiglia senza toccare i margini.</Reveal>

        <Reveal className="ex-tabs" role="tablist" aria-label="Settori" onKeyDown={onKey} delay={0.1}>
          {SECTORS.map((x, i) => (
            <button
              key={x.id}
              ref={(el) => { tabs.current[i] = el; }}
              type="button"
              role="tab"
              id={`ex-tab-${x.id}`}
              aria-selected={i === cur}
              aria-controls={`ex-panel-${x.id}`}
              tabIndex={i === cur ? 0 : -1}
              className={i === cur ? 'is-on' : ''}
              onClick={() => setCur(i)}
            >
              {i === cur && <motion.span layoutId="ex-pill" className="ex-pill" transition={{ duration: 0.5, ease: EASE }} />}
              <Ic id={x.id} /><span className="ex-full">{x.label}</span><span className="ex-short">{x.short}</span>
            </button>
          ))}
        </Reveal>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={s.id}
            role="tabpanel"
            id={`ex-panel-${s.id}`}
            aria-labelledby={`ex-tab-${s.id}`}
            className="ex-panel"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.45, ease: EASE }}
          >
            <div className="ex-side">
              <h3 className="ex-name">{s.label}</h3>
              <p className="ex-lead">{s.lead}</p>
              <div className="ex-beta">
                <p className="hand-sm">Per iniziare</p>
                <p className="ex-rule">“{s.beta.rule}”</p>
                <p className="ex-note">{s.beta.note}</p>
                <p className="ex-measure"><b>Cosa misurare</b>{s.beta.measure}</p>
              </div>
            </div>
            <ol className="ex-mech">
              {s.mechanics.map((m, i) => (
                <motion.li key={m.t} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6, delay: 0.08 + i * 0.07, ease: EASE }}>
                  <div>
                    <h4>{m.t}</h4>
                    <p>{m.how}</p>
                    <dl>
                      <div><dt>Perché funziona</dt><dd>{m.why}</dd></div>
                      <div><dt>Margini</dt><dd>{m.margin}</dd></div>
                    </dl>
                  </div>
                </motion.li>
              ))}
            </ol>
          </motion.div>
        </AnimatePresence>

        <Reveal as="p" className="ex-common">{COMMON}</Reveal>
      </div>
    </section>
  );
}
