import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { createWorld, CHAPTERS } from '../world/World.js';
import { createConductor } from '../world/conductor.js';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { Scramble, Reveal, CountUp } from '../ui/Scramble.jsx';
import { DemoForm } from '../ui/DemoForm.jsx';
import '../styles/homeVapor.css';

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
  { k: 'link', t: 'Passaparola strutturato', d: 'Link di referral tracciabili che trasformano i clienti fedeli in Ambassador remunerati. Il CAC scende da €100 a €20.' },
  { k: 'hub', t: 'Brand Hub integrato', d: 'Sito, blog e social in un’unica piattaforma coerente. Un solo fornitore, una sola identità.' },
  { k: 'spark', t: 'Contenuti AI-powered', d: 'Bozze modulari per web, blog e social, ottimizzate su ciò che gli Ambassador condividono davvero.' },
  { k: 'people', t: 'Community & gamification', d: 'Livelli, badge e micro-community che tengono vivo l’entusiasmo di chi ti consiglia.' },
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

// Icone dei moduli: tratto unico 1.6, stesso linguaggio del mondo 3D
const ICONS = {
  link: <path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1" />,
  hub: <><rect x="3.5" y="4.5" width="17" height="15" rx="2.5" /><path d="M3.5 9h17M8 13.5h5M8 16.5h8" /></>,
  spark: <path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9zM18.5 16l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" />,
  people: <><circle cx="9" cy="9" r="3" /><circle cx="16.5" cy="10" r="2.4" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0M14 19a4 4 0 0 1 7-2.6" /></>,
};
const Icon = ({ k }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[k]}</svg>
);

// Caso studio: il flusso reale del mese (dati del PDF) e i tassi tra un passaggio e l'altro
const FLOW = [
  { v: 100, label: 'clienti fedeli invitati', rate: '40% condivide' },
  { v: 40, label: 'Ambassador attivi', rate: '7,5 click a testa' },
  { v: 300, label: 'click sui link', rate: '8,3% prenota e paga' },
  { v: 25, label: 'nuovi clienti' },
];

const SHEET = [
  ['Equity proposta', '15–20%'],
  ['Valutazione pre-money', '€3–3,75M'],
  ['Break-even', '14 mesi · 110 clienti'],
  ['Rientro dell’investimento', '20 mesi · 290 clienti'],
  ['ARR anno 3', '€3,1M su 1.000 clienti'],
  ['Margine di contribuzione', '88%'],
];
const ALLOC = [
  { k: 'Sviluppo tecnologico', v: 38, c: 'var(--frost)' },
  { k: 'Team di lancio', v: 40, c: '#ffe36e' },
  { k: 'Infrastruttura', v: 12, c: '#a77bff' },
  { k: 'Marketing B2B', v: 10, c: 'var(--peach)' },
];

const AMB_NAMES = ['Maria', 'Giulia', 'Francesca', 'Sara', 'Chiara', 'Martina', 'Elena', 'Valentina', 'Alessia', 'Federica', 'Luca', 'Marco', 'Andrea', 'Davide'];
function hintFor(h, chapter) {
  if (!h) return chapter === 0 ? 'Trascina per ruotare · clicca per una notifica' : 'Trascina per ruotare · clicca per un like';
  if (h.kind === 'core') return 'La tua attività · al centro della rete';
  if (h.kind === 'sun') return 'Il sole · la direzione è una sola: crescere';
  if (h.kind === 'pedestal') return ['Starter · €99 al mese', 'Professional · €199 al mese', 'All-in-One · €599 al mese'][h.index];
  if (h.kind === 'card') return 'Clicca per mettere mi piace';
  if (h.kind === 'module') return ['Passaparola · condivisioni tracciate', 'Sito e blog · i tuoi post', 'Contenuti AI · conversazioni', 'Community · like e fedeltà'][h.index];
  if (h.kind === 'social') return ['Un like', 'Un commento', 'Un hashtag', 'Una condivisione', 'Un post'][h.index] + ' · ogni interazione può portare un cliente';
  const name = AMB_NAMES[h.index % AMB_NAMES.length];
  return h.active ? `Ambassador · ${name} · attiva il passaparola` : `Cliente fedele · ${name} · da attivare`;
}

export default function Home() {
  const canvasRef = useRef(null);
  const sectionsRef = useRef([]);
  const conductorRef = useRef(null);
  const [chapter, setChapter] = useState(0);
  const barRef = useRef(null);
  const lenisRef = useRef(null);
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
      damping: 3.6,
      onUpdate: ({ exact, smooth }) => {
        world?.setProgress(smooth);
        // la barra si aggiorna senza passare da React: nessun re-render durante lo scroll
        if (barRef.current) barRef.current.style.transform = `scaleX(${exact / (CHAPTERS.length - 1)})`;
      },
      onChapter: setChapter,
    });
    conductorRef.current = conductor;
    // Scroll morbido con inerzia (solo mouse/trackpad, mai con riduzione del movimento)
    const coarse = matchMedia('(pointer: coarse)').matches;
    const lenis = !reduced && !coarse ? new Lenis({ autoRaf: true, lerp: 0.085, wheelMultiplier: 0.95 }) : null;
    lenisRef.current = lenis;
    document.fonts?.ready.then(() => conductor.start()) ?? conductor.start();
    const t = setTimeout(() => setReady(true), 250);
    return () => { clearTimeout(t); lenis?.destroy(); conductor.stop(); world?.destroy(); };
  }, []);

  const sec = (i) => (el) => { sectionsRef.current[i] = el; };
  const go = (i) => (e) => {
    e.preventDefault();
    const c = conductorRef.current;
    if (lenisRef.current && c) lenisRef.current.scrollTo(c.anchor(i), { duration: 1.8, easing: (t) => 1 - Math.pow(1 - t, 4) });
    else c?.goTo(i);
  };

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
          <Scramble key={chapter} className="hud-label" text={LABELS[chapter]} trigger="mount" duration={520} />
        </div>
        <div className="hud-bar"><span ref={barRef} /></div>
        <div className={`mono hud-hint ${hover ? 'is-on' : ''}`}>{hintFor(hover, chapter)}</div>
      </aside>

      <main id="top">
        {/* 00 HERO */}
        <section ref={sec(0)} className="ch ch--hero" id="hero">
          <div className="ch-in">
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
            <h2 className="display h2">Un solo ecosistema.<br /><em>Tutto connesso.</em></h2>
            <p className="lead-sm">Quattro strumenti che oggi compri da quattro fornitori diversi, collegati allo stesso cuore: i tuoi clienti.</p>
            <ul className="mesh">
              {MODULES.map((m, i) => (
                <li key={m.k} className={`mesh-node ${i === 0 ? 'is-core' : ''}`}>
                  <span className="mesh-ic"><Icon k={m.k} /></span>
                  <div>
                    <h3>{m.t}</h3>
                    <p>{m.d}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Reveal>
        </section>

        {/* 03 CICLO */}
        <section ref={sec(3)} className="ch ch--right ch--tall" id="ciclo">
          <Reveal className="ch-in">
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
            <h2 className="display h2">Un mese.<br /><em>Cento clienti fedeli.</em></h2>
            <p className="lead-sm">Voucher da €20 a chi consiglia, 15% di sconto a chi arriva. La ricompensa scatta solo al pagamento del primo trattamento.</p>
            <ol className="flow" aria-label="Il mese di Beauty Star Center">
              {FLOW.map((f, i) => (
                <li key={f.label} className={i === FLOW.length - 1 ? 'is-warm' : ''}>
                  <strong className="tabular"><CountUp value={f.v} /></strong>
                  <span>{f.label}</span>
                  {f.rate && <em className="flow-rate">{f.rate}</em>}
                </li>
              ))}
            </ol>
            <div className="compare" role="img" aria-label="Costo per nuovo cliente: 100 euro con la pubblicità tradizionale, 20 euro con Biboost">
              <p className="compare-title">Quanto costa un nuovo cliente</p>
              <div className="bar-row"><span>Pubblicità tradizionale</span><div className="bar-track"><i style={{ width: '100%' }} /></div><b className="tabular">€100</b></div>
              <div className="bar-row is-warm"><span>Passaparola Biboost</span><div className="bar-track"><i style={{ width: '20%' }} /></div><b className="tabular">€20</b></div>
              <p className="compare-note">Nel mese: €500 in crediti, spendibili solo nel salone, invece di €2.500 in pubblicità.</p>
            </div>
            <a className="btn btn--sm" href="/r/bsc/mariarossi78" target="_blank" rel="noreferrer">Apri il link di Maria ↗</a>
          </Reveal>
        </section>

        {/* 05 PIANI */}
        <section ref={sec(5)} className="ch ch--center ch--tall" id="prezzi">
          <Reveal className="ch-in wide">
            <h2 className="display h2 center">Tre piani. <em>Scegli il tuo.</em></h2>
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
            <h2 className="display h2 center">Seed <em>€600–750K</em>.</h2>
            <p className="lead-sm center sheet-lead">Un SaaS ricorrente ad alto margine in un mercato di oltre 400.000 PMI italiane.</p>
            <div className="sheet">
              <dl className="sheet-rows">
                {SHEET.map(([k, v]) => (
                  <div key={k} className="sheet-row"><dt>{k}</dt><dd className="tabular">{v}</dd></div>
                ))}
              </dl>
              <div className="alloc">
                <p className="alloc-title">Come verranno usati i fondi</p>
                <div className="alloc-bar" role="img" aria-label={ALLOC.map((a) => `${a.k} ${a.v}%`).join(', ')}>
                  {ALLOC.map((a) => <i key={a.k} style={{ flexGrow: a.v, background: a.c }} />)}
                </div>
                <ul className="alloc-legend">
                  {ALLOC.map((a) => <li key={a.k}><i style={{ background: a.c }} /><span>{a.k}</span><b className="tabular">{a.v}%</b></li>)}
                </ul>
              </div>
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
          <footer className="foot">
            <div className="foot-brand">
              <span className="foot-logo"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5 22 8l-3.8 12.5H5.8L2 8z" fill="none" stroke="currentColor" strokeWidth="1.2" /><circle cx="12" cy="12" r="2.6" fill="var(--peach)" /></svg>Biboost</span>
              <p>Chi ti ama ti fa crescere. Il passaparola delle PMI, finalmente misurabile.</p>
            </div>
            <nav className="foot-cols" aria-label="Footer">
              <div><h4>Prodotto</h4><a href="#ecosistema" onClick={go(2)}>Ecosistema</a><a href="#ciclo" onClick={go(3)}>Come funziona</a><a href="#prezzi" onClick={go(5)}>Piani</a></div>
              <div><h4>Per le PMI</h4><Link to="/accedi">Accedi</Link><Link to="/registrati">Crea un account</Link><Link to="/accedi?demo=1">Prova la demo</Link></div>
              <div><h4>Per chi investe</h4><a href="#roadmap" onClick={go(6)}>Roadmap</a><a href="#investitori" onClick={go(DEMO_CHAPTER)}>Il round</a><a href="#demo" onClick={go(DEMO_CHAPTER)}>Contattaci</a></div>
            </nav>
            <p className="foot-legal">© {new Date().getFullYear()} Biboost · Il passaparola, strutturato.</p>
          </footer>
        </section>
      </main>
    </div>
  );
}
