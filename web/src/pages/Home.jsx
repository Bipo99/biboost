import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { createWorld, CHAPTERS } from '../world/World.js';
import { createConductor } from '../world/conductor.js';
import { Scramble, Reveal, CountUp } from '../ui/Scramble.jsx';
import { DemoForm } from '../ui/DemoForm.jsx';
import '../styles/home.css';

const NAV = [
  { i: 1, label: 'Problema' },
  { i: 2, label: 'Ecosistema' },
  { i: 3, label: 'Ciclo' },
  { i: 4, label: 'Caso' },
  { i: 5, label: 'Piani' },
  { i: 10, label: 'Investitori' },
];
const LABELS = ['Intro', 'Il problema', 'Ecosistema', 'Il ciclo', 'Caso studio', 'Piani', 'Roadmap', 'Fase 1', 'Fase 2', 'Fase 3', 'Investitori'];
const DEMO_CHAPTER = 10;

const MODULES = [
  { k: '01', t: 'Passaparola strutturato', d: 'Link di referral tracciabili che trasformano i clienti fedeli in Ambassador remunerati. Il CAC scende da €100 a €20.' },
  { k: '02', t: 'Brand Hub integrato', d: 'Sito, blog e social in un’unica piattaforma coerente. Un solo fornitore, una sola identità.' },
  { k: '03', t: 'Contenuti AI-powered', d: 'Bozze modulari per web, blog e social, ottimizzate su ciò che gli Ambassador condividono davvero.' },
  { k: '04', t: 'Community & gamification', d: 'Livelli, badge e micro-community che tengono vivo l’entusiasmo di chi ti consiglia.' },
];

const CYCLE = [
  { t: 'Adesione', d: 'La PMI si abbona e configura il suo Brand Hub.' },
  { t: 'Attivazione', d: 'Ogni cliente fedele riceve un link personale, es. biboost.it/bsc/mariarossi78.' },
  { t: 'Condivisione', d: 'L’Ambassador lo gira su WhatsApp, social, email.' },
  { t: 'Conversione', d: 'L’amico prenota con lo sconto. Il pagamento viene tracciato.' },
  { t: 'Ricompensa', d: 'Credito automatico, spendibile solo presso quell’azienda: torna, e spende ancora.' },
  { t: 'Ottimizzazione', d: 'L’AI legge cosa funziona e affina contenuti e campagne.' },
];

const PLANS = [
  { id: 'starter', name: 'Starter', price: 99, target: 'Micro-PMI e professionisti', feats: ['Motore passaparola base', 'Dashboard di tracking', 'Tool AI per contenuti', 'Brand Hub essenziale'] },
  { id: 'professional', name: 'Professional', price: 199, target: 'Saloni, studi, negozi', feats: ['Tutto di Starter', 'Analytics avanzati', 'Gamification completa', 'Supporto prioritario'], featured: true },
  { id: 'allinone', name: 'All-in-One', price: 599, target: 'Franchising e PMI strutturate', feats: ['Contenuti gestiti dal team', 'Social media management', 'Graphic design dedicato', 'Account manager personale'] },
];

const PHASES = [
  { n: 'Fase 1', m: 'Mesi 1–9', t: 'MVP e validazione', d: 'Motore passaparola, dashboard, Brand Hub base, 10–20 clienti beta.', goal: 'Dati CAC vs LTV' },
  { n: 'Fase 2', m: 'Mesi 7–12', t: 'Integrazione e automazione', d: 'Contenuti modulari AI, community e gamification, servizi managed.', goal: 'Lancio All-in-One' },
  { n: 'Fase 3', m: 'Mesi 13–24', t: 'Scalabilità e marketplace', d: 'Marketplace creator, API enterprise, espansione a 4.000 clienti.', goal: 'ARR €7,2M' },
];

const AMB_NAMES = ['Maria', 'Giulia', 'Francesca', 'Sara', 'Chiara', 'Martina', 'Elena', 'Valentina', 'Alessia', 'Federica', 'Luca', 'Marco', 'Andrea', 'Davide'];
function hintFor(h, chapter) {
  if (!h) return chapter === 0 ? 'Trascina per ruotare · clicca per una notifica' : 'Trascina per ruotare · clicca per un like';
  if (h.kind === 'core') return 'La tua attività · al centro della rete';
  if (h.kind === 'card') return 'Clicca per mettere mi piace';
  if (h.kind === 'module') return ['Sito e blog', 'Social', 'Contenuti AI', 'Pubblicità e analytics'][h.index] + ' · un solo ecosistema';
  const name = AMB_NAMES[h.index % AMB_NAMES.length];
  return h.active ? `Ambassador · ${name} · attiva il passaparola` : `Cliente fedele · ${name} · da attivare`;
}

export default function Home() {
  const canvasRef = useRef(null);
  const sectionsRef = useRef([]);
  const conductorRef = useRef(null);
  const [chapter, setChapter] = useState(0);
  const [progress, setProgress] = useState(0);
  const [hover, setHover] = useState(null);
  const [webgl, setWebgl] = useState(true);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let world = null;
    try {
      world = createWorld(canvasRef.current, {
        phases: PHASES,
        reducedMotion: reduced,
        onHover: setHover,
        // si trascina/clicca solo sugli spazi vuoti: testi, link e moduli restano selezionabili
        canDrag: (t) => t instanceof Element && (t.classList.contains('ch') || t.classList.contains('ch-in') || t === canvasRef.current),
      });
    } catch (e) {
      console.warn('WebGL non disponibile', e);
      setWebgl(false);
    }
    const conductor = createConductor({
      sections: sectionsRef.current.filter(Boolean),
      reducedMotion: reduced,
      onUpdate: ({ exact, smooth }) => {
        world?.setProgress(smooth);
        setProgress(exact / (CHAPTERS.length - 1));
      },
      onChapter: setChapter,
    });
    conductorRef.current = conductor;
    document.fonts?.ready.then(() => conductor.start()) ?? conductor.start();
    const t = setTimeout(() => setReady(true), 250);
    return () => { clearTimeout(t); conductor.stop(); world?.destroy(); };
  }, []);

  const sec = (i) => (el) => { sectionsRef.current[i] = el; };
  const go = (i) => (e) => { e.preventDefault(); conductorRef.current?.goTo(i); };

  return (
    <div className={`home ${ready ? 'is-ready' : ''}`}>
      <canvas ref={canvasRef} className="world" aria-hidden="true" />
      {!webgl && <div className="world-fallback" aria-hidden="true" />}
      <div className="vignette" aria-hidden="true" />

      {/* HUD fisso */}
      <header className="hud">
        <a href="#top" className="brand" onClick={go(0)} aria-label="Biboost, torna all'inizio">
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5 22 8l-3.8 12.5H5.8L2 8z" fill="none" stroke="currentColor" strokeWidth="1.2" /><circle cx="12" cy="12" r="2.6" fill="var(--peach)" /></svg>
          <span>BIBOOST</span>
        </a>
        <nav className="hud-nav" aria-label="Sezioni">
          {NAV.map((n) => (
            <a key={n.i} href={`#${CHAPTERS[n.i].id}`} onClick={go(n.i)} className={chapter === n.i ? 'is-active' : ''}>{n.label}</a>
          ))}
        </nav>
        <div className="hud-cta">
          <Link to="/accedi" className="btn btn--sm">Accedi</Link>
          <a href="#demo" onClick={go(DEMO_CHAPTER)} className="btn btn--sm btn--solid">Richiedi demo</a>
        </div>
      </header>

      <aside className="hud-foot" aria-hidden="true">
        <div className="mono hud-chapter">
          <span className="hud-idx">{String(chapter).padStart(2, '0')}</span>
          <span className="hud-sep">/</span>
          <span>{String(CHAPTERS.length - 1).padStart(2, '0')}</span>
          <span className="hud-label">{LABELS[chapter]}</span>
        </div>
        <div className="hud-bar"><span style={{ transform: `scaleX(${progress})` }} /></div>
        <div className={`mono hud-hint ${hover ? 'is-on' : ''}`}>{hintFor(hover, chapter)}</div>
      </aside>

      <main id="top">
        {/* 00 HERO */}
        <section ref={sec(0)} className="ch ch--hero" id="hero">
          <div className="ch-in">
            <p className="mono eyebrow"><Scramble text="[ Ecosistema digitale per PMI ]" trigger="mount" delay={300} /></p>
            <h1 className="display">
              <span className="line"><span>Chi ti ama</span></span>
              <span className="line"><span>ti fa <em>crescere</em>.</span></span>
            </h1>
            <p className="lead">Biboost trasforma i tuoi clienti fedeli in Ambassador: passaparola tracciato, ricompense automatiche, sito e contenuti in un unico ecosistema.</p>
            <div className="actions">
              <a href="#demo" onClick={go(DEMO_CHAPTER)} className="btn btn--peach">Richiedi una demo</a>
              <Link to="/accedi?demo=1" className="btn">Prova la dashboard</Link>
            </div>
          </div>
          <div className="hero-meta mono" aria-hidden="true">
            <span>CAC €100 → €20</span><span>Margine 88%</span><span>400.000+ PMI</span>
          </div>
        </section>

        {/* 01 PROBLEMA */}
        <section ref={sec(1)} className="ch ch--right" id="problema">
          <Reveal className="ch-in panel">
            <p className="mono eyebrow"><Scramble text="[01] — Il problema" /></p>
            <h2 className="display h2">Il marketing delle PMI è <em>in frantumi</em>.</h2>
            <p>Un fornitore per il sito, uno per i social, uno per i contenuti, uno per la pubblicità. Costi che si sommano, messaggi che non si parlano, risultati impossibili da misurare.</p>
            <ul className="ticks">
              <li>Nessuna coerenza strategica</li>
              <li>Costo di acquisizione cliente insostenibile</li>
              <li>ROI che nessuno sa tracciare</li>
            </ul>
          </Reveal>
        </section>

        {/* 02 ECOSISTEMA */}
        <section ref={sec(2)} className="ch ch--left ch--tall" id="ecosistema">
          <Reveal className="ch-in">
            <p className="mono eyebrow"><Scramble text="[02] — La soluzione" /></p>
            <h2 className="display h2">Un solo ecosistema.<br /><em>Tutto connesso.</em></h2>
            <div className="modules">
              {MODULES.map((m) => (
                <article key={m.k} className="module">
                  <span className="mono module-k">{m.k}</span>
                  <h3>{m.t}</h3>
                  <p>{m.d}</p>
                </article>
              ))}
            </div>
          </Reveal>
        </section>

        {/* 03 CICLO */}
        <section ref={sec(3)} className="ch ch--right ch--tall" id="ciclo">
          <Reveal className="ch-in">
            <p className="mono eyebrow"><Scramble text="[03] — Il ciclo virtuoso" /></p>
            <h2 className="display h2">Il passaparola,<br /><em>finalmente misurabile</em>.</h2>
            <ol className="cycle">
              {CYCLE.map((c, i) => (
                <li key={c.t}>
                  <span className="mono">{String(i + 1).padStart(2, '0')}</span>
                  <div><h3>{c.t}</h3><p>{c.d}</p></div>
                </li>
              ))}
            </ol>
          </Reveal>
        </section>

        {/* 04 CASO STUDIO */}
        <section ref={sec(4)} className="ch ch--left ch--tall" id="caso">
          <Reveal className="ch-in">
            <p className="mono eyebrow"><Scramble text="[04] — Caso studio · Beauty Star Center" /></p>
            <h2 className="display h2">Un mese.<br /><em>Cento clienti fedeli.</em></h2>
            <p className="lead-sm">Voucher da €20 a chi consiglia, 15% di sconto a chi arriva. La ricompensa scatta solo al pagamento del primo trattamento.</p>
            <div className="stats">
              <div><strong><CountUp value={40} /></strong><span className="mono">Ambassador attivi</span></div>
              <div><strong><CountUp value={300} /></strong><span className="mono">Click generati</span></div>
              <div><strong><CountUp value={25} /></strong><span className="mono">Nuovi clienti</span></div>
              <div className="is-warm"><strong><CountUp value={20} prefix="€" /></strong><span className="mono">CAC finale · −80%</span></div>
            </div>
            <p className="note mono">€500 in crediti interni contro €2.500 di pubblicità tradizionale.</p>
            <a className="btn btn--sm" href="/r/bsc/mariarossi78" target="_blank" rel="noreferrer">Apri il link di Maria ↗</a>
          </Reveal>
        </section>

        {/* 05 PIANI */}
        <section ref={sec(5)} className="ch ch--center ch--tall" id="prezzi">
          <Reveal className="ch-in wide">
            <p className="mono eyebrow center"><Scramble text="[05] — Piani" /></p>
            <h2 className="display h2 center">Tre reti. <em>Scegli la tua.</em></h2>
            <div className="plans">
              {PLANS.map((p) => (
                <article key={p.id} className={`plan ${p.featured ? 'is-featured' : ''}`}>
                  {p.featured && <span className="mono plan-tag">Più scelto</span>}
                  <h3>{p.name}</h3>
                  <p className="plan-price"><span>€{p.price}</span><small>/mese</small></p>
                  <p className="mono plan-target">{p.target}</p>
                  <ul>{p.feats.map((f) => <li key={f}>{f}</li>)}</ul>
                  <Link to={`/registrati?piano=${p.id}`} className={`btn btn--sm ${p.featured ? 'btn--peach' : ''}`}>Inizia</Link>
                </article>
              ))}
            </div>
          </Reveal>
        </section>

        {/* 06 ROADMAP */}
        <section ref={sec(6)} className="ch ch--left ch--tall" id="roadmap">
          <Reveal className="ch-in">
            <p className="mono eyebrow"><Scramble text="[06] — Roadmap · 24 mesi" /></p>
            <h2 className="display h2">Tre tappe,<br /><em>una rete che cresce</em>.</h2>
            {webgl && <p className="lead-sm tunnel-hint">Continua a scorrere: entri nel tunnel e attraversi le tre fasi.</p>}
            <ol className={`phases ${webgl ? 'sr-only' : ''}`}>
              {PHASES.map((p) => (
                <li key={p.n}>
                  <div className="mono phase-h"><span>{p.n}</span><span>{p.m}</span></div>
                  <h3>{p.t}</h3>
                  <p>{p.d}</p>
                  <p className="mono phase-goal">→ {p.goal}</p>
                </li>
              ))}
            </ol>
          </Reveal>
        </section>

        {/* Tunnel: tre fermate di scroll, le fasi scorrono in 3D sui portali */}
        {PHASES.map((p, i) => (
          <section key={p.n} ref={sec(7 + i)} className={`ch ch--spacer ${webgl ? "" : "is-flat"}`} id={`fase${i + 1}`} aria-hidden="true" />
        ))}

        {/* 10 INVESTITORI + DEMO */}
        <section ref={sec(10)} className="ch ch--center ch--tall" id="investitori">
          <Reveal className="ch-in wide">
            <p className="mono eyebrow center"><Scramble text="[07] — Per chi investe" /></p>
            <h2 className="display h2 center">Seed <em>€600–750K</em>.</h2>
            <div className="kpis">
              <div><strong>€3,1M</strong><span className="mono">ARR anno 3</span></div>
              <div><strong>88%</strong><span className="mono">Margine di contribuzione</span></div>
              <div><strong>14</strong><span className="mono">Mesi al break-even</span></div>
              <div><strong>20</strong><span className="mono">Mesi al payback</span></div>
              <div><strong>15–20%</strong><span className="mono">Equity proposta</span></div>
            </div>
            <div className="demo" id="demo">
              <div className="demo-copy">
                <h3 className="display">Vediamoci.</h3>
                <p>PMI che vuole crescere o investitore che vuole capire i numeri: lasciaci un contatto, ti mostriamo la piattaforma dal vivo.</p>
                <p className="mono note">Oppure entra subito nella demo: demo@beautystar.it · demo1234</p>
              </div>
              <DemoForm />
            </div>
          </Reveal>
          <footer className="foot mono">
            <span>© {new Date().getFullYear()} Biboost</span>
            <span>Il passaparola, strutturato.</span>
            <Link to="/accedi">Area PMI</Link>
          </footer>
        </section>
      </main>
    </div>
  );
}
