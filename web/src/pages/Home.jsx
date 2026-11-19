import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { CountUp } from '../ui/Scramble.jsx';
import { DemoForm } from '../ui/DemoForm.jsx';
import { initTiles, initMotion, initHover, burstHearts } from '../home/interactions.js';
import { usePageMeta } from '../ui/meta.js';
import '../styles/home.css';

// Home in stile "blocchi di colore": neve, navy e pompelmo, tipografia gigante, tessere interattive.

const MENU = [
  { id: 'manifesto', label: 'Chi siamo' },
  { id: 'ecosistema', label: 'Ecosistema' },
  { id: 'ciclo', label: 'Come funziona' },
  { id: 'caso', label: 'Caso studio' },
  { id: 'piani', label: 'Piani' },
  { id: 'investitori', label: 'Investitori' },
  { id: 'demo', label: 'Contatti' },
];

const MODULES = [
  { t: 'Passaparola strutturato', d: 'Link di referral tracciabili che trasformano i clienti fedeli in Ambassador remunerati. Il CAC scende da €100 a €20.' },
  { t: 'Brand Hub integrato', d: 'Sito, blog e social in un’unica piattaforma coerente. Un solo fornitore, una sola identità.' },
  { t: 'Contenuti AI-powered', d: 'Bozze modulari per web, blog e social, ottimizzate su ciò che gli Ambassador condividono davvero.' },
  { t: 'Community & gamification', d: 'Livelli, badge e micro-community che tengono vivo l’entusiasmo di chi ti consiglia.' },
];

const CYCLE = [
  { t: 'Adesione', d: 'La PMI si abbona e configura il suo Brand Hub.' },
  { t: 'Attivazione', d: 'Ogni cliente fedele riceve un link personale, es. biboost.it/bsc/mariarossi78.' },
  { t: 'Condivisione', d: 'L’Ambassador lo gira su WhatsApp, social, email.' },
  { t: 'Conversione', d: 'L’amico prenota con lo sconto. Il pagamento viene tracciato.' },
  { t: 'Ricompensa', d: 'Credito automatico, spendibile solo presso quell’azienda: torna, e spende ancora.' },
  { t: 'Ottimizzazione', d: 'L’AI legge cosa funziona e affina contenuti e campagne.' },
];

const FLOW = [
  { v: 100, label: 'clienti fedeli invitati', rate: '40% condivide' },
  { v: 40, label: 'Ambassador attivi', rate: '7,5 click a testa' },
  { v: 300, label: 'click sui link', rate: '8,3% prenota e paga' },
  { v: 25, label: 'nuovi clienti' },
];

const PLANS = [
  { id: 'starter', name: 'Starter', price: 99, target: 'Micro-PMI e professionisti', feats: ['Motore passaparola base', 'Dashboard di tracking', 'Tool AI per contenuti', 'Brand Hub essenziale'] },
  { id: 'professional', name: 'Professional', price: 199, target: 'Saloni, studi, negozi', feats: ['Tutto di Starter', 'Analytics avanzati', 'Gamification completa', 'Supporto prioritario'], featured: true },
  { id: 'allinone', name: 'All-in-One', price: 599, target: 'Franchising e PMI strutturate', feats: ['Contenuti gestiti dal team', 'Social media management', 'Graphic design dedicato', 'Account manager personale'] },
];

const PHASES = [
  { m: 'Mesi 1–9', t: 'MVP e validazione', d: 'Motore passaparola, dashboard, Brand Hub base, 10–20 clienti beta.', goal: 'Dati CAC vs LTV' },
  { m: 'Mesi 7–12', t: 'Integrazione e automazione', d: 'Contenuti modulari AI, community e gamification, servizi managed.', goal: 'Lancio All-in-One' },
  { m: 'Mesi 13–24', t: 'Scalabilità e marketplace', d: 'Marketplace creator, API enterprise, espansione a 4.000 clienti.', goal: 'ARR €7,2M' },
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
  { k: 'Team di lancio', v: 40, c: 'var(--fruit)' },
  { k: 'Sviluppo tecnologico', v: 38, c: 'var(--navy)' },
  { k: 'Infrastruttura', v: 12, c: '#8a9bc0' },
  { k: 'Marketing B2B', v: 10, c: '#ffb1a6' },
];

const LIT = [
  'Oggi una PMI paga un fornitore per il sito,',
  'uno per i social, uno per i contenuti,',
  'uno per la pubblicità.',
  'Costi che si sommano, messaggi che non si parlano,',
  'risultati che nessuno sa misurare.',
  'Biboost mette tutto in un unico posto',
  'e lo fa crescere con chi ti ama già.',
];

const pad = (n) => String(n).padStart(2, '0');

/** Parola gigante che riempie la larghezza dello schermo */
const Giant = ({ children, outline = false, as: Tag = 'h2', className = '' }) => (
  <Tag className={`giant ${outline ? 'is-outline' : ''} ${className}`} style={{ '--n': String(children).length }} aria-label={children}>
    {[...String(children)].map((ch, i) => <span key={i} className="gl" style={{ '--i': i }} aria-hidden="true">{ch === ' ' ? ' ' : ch}</span>)}
  </Tag>
);

// Retro delle tessere senza marchio: piccole icone del passaparola
const TILE_ICONS = [
  <path key="h" d="M12 20s-7-4.4-7-9.6A4 4 0 0 1 12 8a4 4 0 0 1 7 2.4C19 15.6 12 20 12 20z" />,
  <path key="c" d="M5 6h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-7l-4 3v-3H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" />,
  <><circle key="a" cx="6" cy="12" r="2.5" /><circle cx="18" cy="6" r="2.5" /><circle cx="18" cy="18" r="2.5" /><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6" /></>,
  <path key="s" d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />,
];

// Icone disegnate: un solo tratto (2px a 24), terminali tondi
const Svg = ({ children, className = 'ic' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const Arrow = () => <Svg><path d="M4 12h15M13 6l6 6-6 6" /></Svg>;
const ArrowOut = () => <Svg><path d="M7 17 17 7M8 7h9v9" /></Svg>;
const Asterisk = () => <Svg className="ast"><path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9" /></Svg>;

/** Nastro di testo che scorre all'infinito */
const Marquee = ({ text, outline = false }) => {
  const items = Array.from({ length: 6 }, (_, i) => <span key={i}>{text}<Asterisk /></span>);
  return (
    <div className={`marquee ${outline ? 'is-outline' : ''}`} aria-hidden="true">
      <div className="marquee-track">{items}{items}</div>
    </div>
  );
};

export default function Home() {
  const rootRef = useRef(null);
  const lenisRef = useRef(null);
  usePageMeta({});
  const [menu, setMenu] = useState(false);
  const [intro] = useState(() => typeof matchMedia === 'undefined' || !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [theme, setTheme] = useState('navy');
  const badgeRef = useRef(null);
  const menuBtnRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarse = matchMedia('(pointer: coarse)').matches;
    const lenis = !reduced && !coarse ? new Lenis({ autoRaf: true, lerp: 0.09 }) : null;
    lenisRef.current = lenis;

    // Comparsa dei blocchi quando entrano in vista
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -12% 0px' });
    root.querySelectorAll('.rv').forEach((el) => io.observe(el));

    // Il colore del menu segue il blocco che sta sotto la testata
    const themeIo = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) setTheme(e.target.dataset.theme);
    }), { rootMargin: '0px 0px -94% 0px' });
    root.querySelectorAll('[data-theme]').forEach((el) => themeIo.observe(el));

    // Righe e tappe che si "accendono" una alla volta durante lo scroll; la linea del ciclo si riempie
    const lines = [...root.querySelectorAll('.lit span, .steps li')];
    const steps = root.querySelector('.steps');
    let raf = 0;
    const lit = () => {
      raf = 0;
      const limit = innerHeight * 0.62;
      for (const l of lines) l.classList.toggle('is-on', l.getBoundingClientRect().top < limit);
      if (steps) {
        const r = steps.getBoundingClientRect();
        steps.style.setProperty('--p', Math.min(1, Math.max(0, (limit - r.top) / r.height)).toFixed(3));
      }
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(lit); };
    addEventListener('scroll', onScroll, { passive: true });
    lit();

    const hero = root.querySelector('.hero');
    const offTiles = initTiles(hero);
    const offMotion = initMotion(root, { badge: badgeRef.current, until: root.querySelector('#ecosistema'), hero });
    const offHover = initHover(root);

    return () => { lenis?.destroy(); io.disconnect(); themeIo.disconnect(); removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); offTiles(); offMotion(); offHover(); };
  }, []);

  useEffect(() => {
    if (!menu) return;
    lenisRef.current?.stop();
    const t = setTimeout(() => menuRef.current?.querySelector('a')?.focus(), 350);
    // Esc chiude; il Tab resta dentro il menu (pulsante + voci)
    const onKey = (e) => {
      if (e.key === 'Escape') setMenu(false);
      if (e.key !== 'Tab') return;
      const f = [menuBtnRef.current, ...menuRef.current.querySelectorAll('a')];
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    };
    addEventListener('keydown', onKey);
    return () => { clearTimeout(t); lenisRef.current?.start(); removeEventListener('keydown', onKey); menuBtnRef.current?.focus({ preventScroll: true }); };
  }, [menu]);

  const go = (id) => (e) => {
    e.preventDefault();
    setMenu(false);
    const el = document.getElementById(id);
    if (!el) return;
    if (lenisRef.current) lenisRef.current.scrollTo(el, { duration: 1.6, easing: (t) => 1 - Math.pow(1 - t, 4) });
    else el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div ref={rootRef} className={`home theme-${menu ? 'fruit' : theme} ${menu ? 'menu-open' : ''}`}>
      <div className="grain" aria-hidden="true" />

      {/* Testata fissa: logo, distintivo che ruota, menu tondo */}
      <header className="top">
        <a href="#top" className="brand" data-magnetic="0.25" onClick={go('top')} aria-label="Biboost, torna all'inizio">BIBOOST</a>
        <button ref={menuBtnRef} data-magnetic="0.3" className={`menu-btn ${menu ? 'is-open' : ''}`} onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-controls="menu">
          <span>{menu ? 'CHIUDI' : 'MENU'}</span>
          <i aria-hidden="true"><b /><b /><b /></i>
        </button>
      </header>
      <div ref={badgeRef} className="badge" aria-hidden="true">
        <svg className="badge-ring" viewBox="0 0 120 120">
          <defs><path id="badge-c" d="M60 60m-46 0a46 46 0 1 1 92 0a46 46 0 1 1 -92 0" /></defs>
          <text><textPath href="#badge-c">SCROLL DOWN · PASSAPAROLA · </textPath></text>
        </svg>
        <svg className="badge-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v15M6 13l6 6 6-6" /></svg>
      </div>
      <p className="side-copy" aria-hidden="true">© {new Date().getFullYear()} Biboost · Il passaparola, strutturato.</p>

      {/* Menu a tutto schermo */}
      <nav ref={menuRef} id="menu" className={`menu ${menu ? 'is-open' : ''}`} aria-label="Menu" aria-hidden={!menu}>
        <ol>
          {MENU.map((m, i) => (
            <li key={m.id} style={{ '--i': i }}>
              <a href={`#${m.id}`} onClick={go(m.id)} tabIndex={menu ? 0 : -1}><small>{pad(i + 1)}</small>{m.label}</a>
            </li>
          ))}
        </ol>
        <div className="menu-foot">
          <Link to="/accedi" tabIndex={menu ? 0 : -1}>Accedi</Link>
          <Link to="/registrati" tabIndex={menu ? 0 : -1}>Crea un account</Link>
          <Link to="/demo" tabIndex={menu ? 0 : -1}>Prova la demo</Link>
          <Link to="/cliente/accedi" tabIndex={menu ? 0 : -1}>Area clienti</Link>
        </div>
      </nav>

      <main id="top">
        {/* HERO: tessere che si accendono sotto il cursore, il marchio, la firma a mano */}
        <section className="blk navy hero" data-theme="navy">
          <h1 className="sr-only">Biboost: il programma Ambassador che trasforma i clienti fedeli in nuovi clienti per le PMI</h1>
          <div className="hero-word" aria-hidden="true">BIBOOST</div>
          <div className={`tiles ${intro ? 'is-intro' : ''}`} aria-hidden="true">
            {Array.from({ length: 48 }, (_, i) => (
              <span key={i} className="tile">
                <span className="tile-in">
                  <span className="tile-f" />
                  <span className="tile-b"><Svg className="tile-ic">{TILE_ICONS[(i * 7) % TILE_ICONS.length]}</Svg></span>
                </span>
              </span>
            ))}
          </div>
          <p className="hand">Chi ti ama ti fa crescere.</p>
          <p className="hero-sub">Il programma Ambassador per le PMI</p>
        </section>

        {/* MANIFESTO */}
        <section className="blk fruit" id="manifesto" data-theme="fruit">
          <div className="cross rv" aria-hidden="true">
            <span className="cond-outline">PASSAPAROLA</span>
            <svg viewBox="0 0 80 100" className="x"><path d="M6 4 74 96M74 4 6 96" /></svg>
            <span className="cond-outline">TECNOLOGIA</span>
          </div>
          <h2 className="statement rv">Trasformiamo i tuoi clienti fedeli in Ambassador: passaparola tracciato, ricompense automatiche, un unico ecosistema.</h2>
          <div className="mascot rv">
            <span className="hand-sm" aria-hidden="true">Ciao!</span>
            <button type="button" className="bubble" aria-label="Manda un cuore" onClick={(e) => burstHearts(e.currentTarget)}>
            <svg viewBox="0 0 120 100" width="120" height="100" aria-hidden="true">
              <path d="M18 14h84a12 12 0 0 1 12 12v38a12 12 0 0 1-12 12H58L36 94V76H18A12 12 0 0 1 6 64V26a12 12 0 0 1 12-12z" fill="var(--navy)" />
              <path d="M60 62s-18-10-18-22a9 9 0 0 1 18-3 9 9 0 0 1 18 3c0 12-18 22-18 22z" fill="var(--snow)" />
            </svg>
            </button>
          </div>
          <p className="lit">{LIT.map((l) => <span key={l}>{l}</span>)}</p>
          <a className="more" data-magnetic="0.2" href="#ciclo" onClick={go('ciclo')}>Come funziona <Arrow /></a>
        </section>

        {/* ECOSISTEMA */}
        <section className="blk snow" id="ecosistema" data-theme="snow">
          <Giant className="rv">ECOSISTEMA</Giant>
          <ol className="rows">
            {MODULES.map((m, i) => (
              <li key={m.t} className="row rv">
                <span className="num">{pad(i + 1)}</span>
                <div><h3>{m.t}</h3><p>{m.d}</p></div>
              </li>
            ))}
          </ol>
        </section>

        {/* CICLO */}
        <section className="blk navy" id="ciclo" data-theme="navy">
          <Marquee text="COME FUNZIONA" outline />
          <div className="wrap cycle">
            <div className="cycle-head">
              <h2 className="title rv">Il passaparola, <em>finalmente misurabile</em>.</h2>
              <p className="cycle-note rv">Sei passaggi, tutti tracciati. Dal link personale al credito che riporta il cliente in negozio.</p>
            </div>
            <ol className="steps">
              {CYCLE.map((c, i) => (
                <li key={c.t}>
                  <span className="num">{pad(i + 1)}</span>
                  <div><h3>{c.t}</h3><p>{c.d}</p></div>
                </li>
              ))}
              <li className="steps-loop" aria-hidden="true"><span className="hand-sm">…e il giro ricomincia.</span></li>
            </ol>
          </div>
        </section>

        {/* CASO STUDIO */}
        <section className="blk fruit" id="caso" data-theme="fruit">
          <div className="wrap">
            <Giant className="rv">UN MESE.</Giant>
            <p className="caso-lead rv">Il primo mese di Beauty Star Center: voucher da €20 a chi consiglia, 15% di sconto a chi arriva. La ricompensa scatta solo al pagamento del primo trattamento.</p>
            <ol className="flow" aria-label="Il mese di Beauty Star Center">
              {FLOW.map((f, i) => (
                <li key={f.label} className={`rv ${i === FLOW.length - 1 ? 'is-last' : ''}`} style={{ '--d': `${i * 90}ms` }}>
                  <strong className="flow-n"><CountUp value={f.v} /></strong>
                  <span className="flow-l">{f.label}</span>
                  {f.rate && <em className="flow-r"><Arrow />{f.rate}</em>}
                </li>
              ))}
            </ol>
            <div className="compare rv" role="img" aria-label="Costo per nuovo cliente: 100 euro con la pubblicità tradizionale, 20 euro con Biboost">
              <p>Quanto costa un nuovo cliente</p>
              <div className="bar"><span>Pubblicità tradizionale</span><i style={{ '--w': '100%' }} /><b>€100</b></div>
              <div className="bar is-us"><span>Passaparola Biboost</span><i style={{ '--w': '20%' }} /><b>€20</b></div>
              <small>Nel mese: €500 in crediti spendibili solo nel salone, invece di €2.500 in pubblicità.</small>
            </div>
            <a className="more" data-magnetic="0.2" href="/r/bsc/mariarossi78" target="_blank" rel="noreferrer">Apri il link di Maria <ArrowOut /></a>
          </div>
        </section>

        {/* PIANI */}
        <section className="blk snow" id="piani" data-theme="snow">
          <Giant className="rv">PIANI</Giant>
          <div className="wrap">
            <div className="plans">
              {PLANS.map((p, i) => (
                <article key={p.id} className={`plan rv ${p.featured ? 'is-featured' : ''}`} style={{ '--d': `${i * 90}ms` }}>
                  <header><h3>{p.name}</h3>{p.featured && <span className="tag">Più scelto</span>}</header>
                  <p className="price">€{p.price}<small>/mese</small></p>
                  <p className="target">{p.target}</p>
                  <ul>{p.feats.map((f) => <li key={f}>{f}</li>)}</ul>
                  <Link to={`/registrati?piano=${p.id}`} className="pill" data-magnetic="0.25">Inizia con {p.name} <Arrow /></Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ROADMAP */}
        <section className="blk navy" id="roadmap" data-theme="navy">
          <Giant outline className="rv">ROADMAP</Giant>
          <ol className="rows">
            {PHASES.map((p, i) => (
              <li key={p.t} className="row rv">
                <span className="num">{pad(i + 1)}</span>
                <div>
                  <p className="row-meta">{p.m}</p>
                  <h3>{p.t}</h3>
                  <p>{p.d}</p>
                  <p className="row-goal"><Arrow />{p.goal}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* INVESTITORI */}
        <section className="blk snow" id="investitori" data-theme="snow">
          <div className="wrap">
            <h2 className="seed rv"><span className="big-n">€600–750K</span><span className="seed-l">di round seed per portare il passaparola strutturato a 4.000 PMI.</span></h2>
            <p className="lead rv">Un SaaS ricorrente ad alto margine in un mercato di oltre 400.000 PMI italiane.</p>
            <dl className="sheet rv">
              {SHEET.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
            <div className="alloc rv">
              <p>Come verranno usati i fondi</p>
              <div className="alloc-bar" role="img" aria-label={ALLOC.map((a) => `${a.k} ${a.v}%`).join(', ')}>
                {ALLOC.map((a) => <i key={a.k} style={{ flexGrow: a.v, background: a.c }} />)}
              </div>
              <ul>{ALLOC.map((a) => <li key={a.k}><i style={{ background: a.c }} />{a.k}<b>{a.v}%</b></li>)}</ul>
            </div>
          </div>
        </section>

        {/* DEMO */}
        <section className="blk fruit" id="demo" data-theme="fruit">
          <Marquee text="VEDIAMOCI" />
          <div className="wrap demo">
            <div className="demo-copy rv">
              <p className="hand-sm">Parliamone!</p>
              <h2 className="title">PMI che vuole crescere o investitore che vuole capire i numeri?</h2>
              <p>Lasciaci un contatto: ti mostriamo la piattaforma dal vivo. Oppure <Link to="/demo" className="inline-link">apri subito la tua demo personale</Link>: un centro estetico vero, tutto da esplorare.</p>
            </div>
            <div className="demo-card rv"><DemoForm /></div>
          </div>
        </section>

        {/* FOOTER */}
        <footer className="blk navy foot" data-theme="navy">
          <nav className="foot-cols" aria-label="Footer">
            <div><h4>Prodotto</h4><a href="#ecosistema" onClick={go('ecosistema')}>Ecosistema</a><a href="#ciclo" onClick={go('ciclo')}>Come funziona</a><a href="#piani" onClick={go('piani')}>Piani</a></div>
            <div><h4>Per le PMI</h4><Link to="/accedi">Accedi</Link><Link to="/registrati">Crea un account</Link><Link to="/demo">Prova la demo</Link></div>
            <div><h4>Per i clienti</h4><Link to="/cliente/accedi">Area clienti</Link><Link to="/cliente/registrati">Iscriviti</Link></div>
            <div><h4>Per chi investe</h4><a href="#roadmap" onClick={go('roadmap')}>Roadmap</a><a href="#investitori" onClick={go('investitori')}>Il round</a><a href="#demo" onClick={go('demo')}>Contattaci</a></div>
          </nav>
          <Giant outline as="p" className="foot-word">BIBOOST</Giant>
          <p className="foot-legal">© {new Date().getFullYear()} Biboost · Chi ti ama ti fa crescere.</p>
        </footer>
      </main>
    </div>
  );
}
