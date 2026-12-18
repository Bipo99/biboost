import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { DemoForm } from '../ui/DemoForm.jsx';
import { initTiles, initMotion, initHover, burstHearts } from '../home/interactions.js';
import { usePageMeta } from '../ui/meta.js';
import { MotionConfig } from 'motion/react';
import { Reveal, Stagger, Item, Giant, Words, LitLines, CrossMark } from '../home/motion.jsx';
import { Esempi } from '../home/Esempi.jsx';
import { HeroReceipt, HowItWorks } from '../home/Conto.jsx';
import '../styles/home.css';
import '../styles/conto.css';

// Home "Il conto del mese": blocchi neve, navy e pompelmo; lo scontrino spiega l'app.

const MENU = [
  { id: 'come-funziona', label: 'Come funziona' },
  { id: 'manifesto', label: 'Perché Biboost' },
  { id: 'ecosistema', label: 'Ecosistema' },
  { id: 'esempi', label: 'Esempi' },
  { id: 'piani', label: 'Piani' },
  { id: 'demo', label: 'Contatti' },
];
const NAV = [
  { id: 'come-funziona', label: 'Come funziona' },
  { id: 'esempi', label: 'Esempi' },
  { id: 'piani', label: 'Piani' },
];

const MODULES = [
  { t: 'Passaparola strutturato', d: 'Link di referral tracciabili che trasformano i clienti fedeli in Ambassador remunerati. Nel nostro esempio il costo per nuovo cliente scende da €100 a €20.' },
  { t: 'Brand Hub integrato', d: 'Sito, blog e social in un’unica piattaforma coerente. Un solo fornitore, una sola identità.' },
  { t: 'Contenuti AI-powered', d: 'Bozze modulari per web, blog e social, ottimizzate su ciò che gli Ambassador condividono davvero.' },
  { t: 'Community & gamification', d: 'Livelli, badge e micro-community che tengono vivo l’entusiasmo di chi ti consiglia.' },
];

const PLANS = [
  { id: 'starter', name: 'Starter', price: 99, target: 'Micro-PMI e professionisti', feats: ['Motore passaparola base', 'Dashboard di tracking', 'Tool AI per contenuti', 'Brand Hub essenziale'] },
  { id: 'professional', name: 'Professional', price: 199, target: 'Saloni, studi, negozi', feats: ['Tutto di Starter', 'Analytics avanzati', 'Gamification completa', 'Supporto prioritario'], featured: true },
  { id: 'allinone', name: 'All-in-One', price: 599, target: 'Franchising e PMI strutturate', feats: ['Contenuti gestiti dal team', 'Social media management', 'Graphic design dedicato', 'Account manager personale'] },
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
  const [atHero, setAtHero] = useState(true);
  const badgeRef = useRef(null);
  const menuBtnRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarse = matchMedia('(pointer: coarse)').matches;
    const lenis = !reduced && !coarse ? new Lenis({ autoRaf: true, lerp: 0.09 }) : null;
    lenisRef.current = lenis;

    // Il colore del menu segue il blocco che sta sotto la testata
    const themeIo = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) setTheme(e.target.dataset.theme);
    }), { rootMargin: '0px 0px -94% 0px' });
    root.querySelectorAll('[data-theme]').forEach((el) => themeIo.observe(el));

    const hero = root.querySelector('.hero');
    // Testata trasparente finché sotto c'è l'apertura a tessere
    const heroIo = new IntersectionObserver(([e]) => setAtHero(e.isIntersecting), { rootMargin: '0px 0px -92% 0px' });
    heroIo.observe(hero);
    const offTiles = initTiles(hero);
    const offMotion = initMotion(root, { badge: badgeRef.current, until: root.querySelector('#conto'), hero });
    const offHover = initHover(root);

    return () => { lenis?.destroy(); themeIo.disconnect(); heroIo.disconnect(); offTiles(); offMotion(); offHover(); };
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
    <MotionConfig reducedMotion="user">
    <div ref={rootRef} className={`home theme-${menu ? 'fruit' : theme} ${menu ? 'menu-open' : ''} ${atHero ? 'at-hero' : ''}`}>
      <div className="grain" aria-hidden="true" />

      {/* Testata fissa: logo, distintivo che ruota, menu tondo */}
      <header className="top">
        <a href="#top" className="brand" data-magnetic="0.25" onClick={go('top')} aria-label="Biboost, torna all'inizio">BIBOOST</a>
        <nav className="top-nav" aria-label="Sezioni">
          {NAV.map((n) => <a key={n.id} href={`#${n.id}`} onClick={go(n.id)}>{n.label}</a>)}
          <Link to="/accedi" className="top-login">Accedi</Link>
        </nav>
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
              <a href={`#${m.id}`} onClick={go(m.id)} tabIndex={menu ? 0 : -1}>{m.label}</a>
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

        {/* IL CONTO DEL MESE: la promessa a sinistra, lo scontrino a destra */}
        <section className="blk fruit conto-open" id="conto" data-theme="fruit">
          <div className="conto-word" aria-hidden="true">BIBOOST</div>
          <div className="hero-in">
            <div className="hero-copy">
              <h2 className="conto-h">Nuovi clienti dai clienti che <em>hai già.</em></h2>
              <p className="hero-lead">Biboost dà a ogni cliente fedele un link personale. Quando un amico prenota e paga, chi l’ha consigliato riceve un credito da spendere solo da te. Tutto tracciato, dal click alla cassa.</p>
              <div className="hero-ctas">
                <Link to="/registrati" className="hbtn is-fruit" data-magnetic="0.2">Crea il tuo programma <Arrow /></Link>
                <Link to="/demo" className="hbtn is-line" data-magnetic="0.2">Prova la demo</Link>
              </div>
            </div>
            <HeroReceipt />
          </div>
        </section>

        {/* COME FUNZIONA: lo scontrino stampa la riga dello schermo che guardi */}
        <section className="blk snow" id="come-funziona" data-theme="snow">
          <div className="wrap">
            <div className="how-head">
              <Words className="title" text="Sei righe, dal link alla cassa." />
              <Reveal as="p" className="how-intro" delay={0.15}>Ecco cosa succede dentro Biboost quando un cliente fedele consiglia la tua attività. Gli schermi sono quelli dell’app: due li puoi provare qui.</Reveal>
            </div>
            <HowItWorks />
          </div>
        </section>

        {/* PERCHÉ: il problema dei quattro fornitori */}
        <section className="blk fruit" id="manifesto" data-theme="fruit">
          <div className="cross" aria-hidden="true">
            <Reveal as="span" className="cond-outline" x={-80} y={0}>PASSAPAROLA</Reveal>
            <CrossMark />
            <Reveal as="span" className="cond-outline" x={80} y={0}>TECNOLOGIA</Reveal>
          </div>
          <Words className="statement" text="Il cliente che ti consiglia vale più di qualsiasi pubblicità. Biboost lo rende misurabile." />
          <Reveal className="mascot" y={30} blur={0} initial={{ opacity: 0, scale: 0.6, rotate: -12 }} whileInView={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.2 }}>
            <span className="hand-sm" aria-hidden="true">Ciao!</span>
            <button type="button" className="bubble" aria-label="Manda un cuore" onClick={(e) => burstHearts(e.currentTarget)}>
            <svg viewBox="0 0 120 100" width="120" height="100" aria-hidden="true">
              <path d="M18 14h84a12 12 0 0 1 12 12v38a12 12 0 0 1-12 12H58L36 94V76H18A12 12 0 0 1 6 64V26a12 12 0 0 1 12-12z" fill="var(--navy)" />
              <path d="M60 62s-18-10-18-22a9 9 0 0 1 18-3 9 9 0 0 1 18 3c0 12-18 22-18 22z" fill="var(--snow)" />
            </svg>
            </button>
          </Reveal>
          <LitLines lines={LIT} />
        </section>

        {/* ECOSISTEMA */}
        <section className="blk snow" id="ecosistema" data-theme="snow">
          <Giant>ECOSISTEMA</Giant>
          <Stagger as="ul" className="rows" gap={0.12}>
            {MODULES.map((m) => (
              <Item as="li" kind="left" key={m.t} className="row is-plain">
                <div><h3>{m.t}</h3><p>{m.d}</p></div>
              </Item>
            ))}
          </Stagger>
        </section>

        {/* ESEMPI PER SETTORE */}
        <Esempi />

        {/* PIANI */}
        <section className="blk snow" id="piani" data-theme="snow">
          <Giant>PIANI</Giant>
          <div className="wrap">
            <Stagger className="plans" gap={0.12}>
              {PLANS.map((p) => (
                <Item kind="card" key={p.id} className="plan-wrap">
                  <article className={`plan ${p.featured ? 'is-featured' : ''}`}>
                    <header><h3>{p.name}</h3>{p.featured && <span className="tag">Più scelto</span>}</header>
                    <p className="price">€{p.price}<small>/mese</small></p>
                    <p className="target">{p.target}</p>
                    <ul>{p.feats.map((f) => <li key={f}>{f}</li>)}</ul>
                    <Link to={`/registrati?piano=${p.id}`} className="pill" data-magnetic="0.25">Inizia con {p.name} <Arrow /></Link>
                  </article>
                </Item>
              ))}
            </Stagger>
          </div>
        </section>

        {/* DEMO */}
        <section className="blk fruit" id="demo" data-theme="fruit">
          <Marquee text="VEDIAMOCI" />
          <div className="wrap demo">
            <Reveal className="demo-copy" x={-60} y={0}>
              <h2 className="title">Vuoi portare il passaparola nella tua attività?</h2>
              <p>Lasciaci un contatto: ti mostriamo la piattaforma dal vivo. Oppure <Link to="/demo" className="inline-link">apri subito la tua demo personale</Link>: un centro estetico di prova, tutto da esplorare.</p>
            </Reveal>
            <Reveal className="demo-card" x={60} y={0} delay={0.15}><DemoForm /></Reveal>
          </div>
        </section>

        {/* FOOTER */}
        <footer className="blk navy foot" data-theme="navy">
          <Stagger as="nav" className="foot-cols" gap={0.08} aria-label="Footer">
            <Item><h4>Prodotto</h4><a href="#ecosistema" onClick={go('ecosistema')}>Ecosistema</a><a href="#come-funziona" onClick={go('come-funziona')}>Come funziona</a><a href="#piani" onClick={go('piani')}>Piani</a></Item>
            <Item><h4>Per le PMI</h4><Link to="/accedi">Accedi</Link><Link to="/registrati">Crea un account</Link><Link to="/demo">Prova la demo</Link></Item>
            <Item><h4>Per i clienti</h4><Link to="/cliente/accedi">Area clienti</Link><Link to="/cliente/registrati">Iscriviti</Link></Item>
          </Stagger>
          <Giant outline as="p" className="foot-word" drift={0}>BIBOOST</Giant>
          <p className="foot-legal">© {new Date().getFullYear()} Biboost · Chi ti ama ti fa crescere.</p>
        </footer>
      </main>
    </div>
    </MotionConfig>
  );
}
