import { useEffect, useRef, useState } from 'react';
import { motion, animate, useReducedMotion, useInView } from 'motion/react';
import { EASE } from './motion.jsx';

// "Il conto del mese": lo scontrino che spiega l'app.
// Numeri di esempio (simulazione su un centro estetico tipo), non risultati misurati.

const Svg = ({ children, className = 'ic' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const Check = () => <Svg><path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>;
const Copy = () => <Svg><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></Svg>;
const Send = () => <Svg><path d="M21 3 10 14M21 3l-7 18-4-7-7-4z" /></Svg>;
const ArrowOut = () => <Svg><path d="M7 17 17 7M8 7h9v9" /></Svg>;

const HERO_LINES = [
  { k: 'Clienti fedeli invitati', s: 'un link personale a testa', v: '100' },
  { k: 'Ambassador attivi', s: 'il 40% condivide', v: '40' },
  { k: 'Click sui link', s: 'WhatsApp, social, email', v: '300' },
  { k: 'Nuovi clienti paganti', s: "l'8,3% prenota e paga", v: '25' },
  { k: 'Crediti agli Ambassador', s: '€20 a testa, spendibili solo da te', v: '€500', us: true },
];

/** Numero che scorre da `from` a `to` quando `on` diventa vero */
function Roll({ from, to, on, prefix = '', delay = 0, duration = 1.4 }) {
  const reduce = useReducedMotion();
  const [n, setN] = useState(reduce ? to : from);
  useEffect(() => {
    if (!on || reduce) { if (reduce) setN(to); return; }
    const c = animate(from, to, { duration, delay, ease: EASE, onUpdate: (v) => setN(Math.round(v)) });
    return () => c.stop();
  }, [on, reduce, from, to, delay, duration]);
  return <>{prefix}{n.toLocaleString('it-IT')}</>;
}

/** Lo scontrino dell'apertura: si stampa riga per riga */
export function HeroReceipt() {
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const seen = useInView(ref, { once: true, margin: '0px 0px -25% 0px' });
  const [done, setDone] = useState(false);
  const step = 0.16;
  const t0 = 0.5;
  const hidden = { opacity: 0, y: -10, clipPath: 'inset(0 0 100% 0)' };
  const row = (i) => ({
    initial: reduce ? false : hidden,
    animate: seen || reduce ? { opacity: 1, y: 0, clipPath: 'inset(0 0 0% 0)' } : hidden,
    transition: { duration: 0.5, delay: t0 + i * step, ease: EASE },
  });
  const last = t0 + (HERO_LINES.length + 2) * step;
  const go = (on, off) => (seen || reduce ? on : off);

  return (
    <motion.figure
      ref={ref}
      className="receipt"
      aria-label="Esempio: il conto del mese di un centro estetico. 25 nuovi clienti con la pubblicità costano 2.500 euro; con il passaparola Biboost 500 euro di crediti, cioè 20 euro a cliente."
      initial={reduce ? false : { y: -40, rotate: 0, opacity: 0 }}
      animate={go({ y: 0, rotate: 2.2, opacity: 1 }, { y: -40, rotate: 0, opacity: 0 })}
      transition={{ duration: 0.9, delay: 0.15, ease: EASE }}
      onAnimationComplete={() => { if (seen) setDone(true); }}
    >
      <header className="rc-head">
        <span>Il conto del mese</span>
        <span className="rc-tag">Esempio</span>
      </header>
      <ul className="rc-lines" aria-hidden="true">
        <motion.li className="rc-line is-old" {...row(0)}>
          <span>Pubblicità tradizionale<small>25 clienti × €100</small></span>
          <b>€2.500</b>
          <motion.i className="rc-strike" initial={reduce ? false : { scaleX: 0 }} animate={go({ scaleX: 1 }, { scaleX: 0 })} transition={{ duration: 0.6, delay: last + 0.2, ease: EASE }} />
        </motion.li>
        {HERO_LINES.map((l, i) => (
          <motion.li key={l.k} className={`rc-line ${l.us ? 'is-us' : ''}`} {...row(i + 1)}>
            <span>{l.k}<small>{l.s}</small></span>
            <b>{l.v}</b>
          </motion.li>
        ))}
      </ul>
      <motion.div className="rc-total" aria-hidden="true" {...row(HERO_LINES.length + 1)}>
        <span>Costo per <br />nuovo cliente</span>
        <b><Roll from={100} to={20} prefix="€" on={done && seen} delay={Math.max(0, last - 1.1)} duration={1} /></b>
        <motion.i
          className="rc-stamp"
          initial={reduce ? false : { scale: 1.8, opacity: 0, rotate: -30 }}
          animate={go({ scale: 1, opacity: 1, rotate: -12 }, { scale: 1.8, opacity: 0, rotate: -30 })}
          transition={{ type: 'spring', stiffness: 380, damping: 18, delay: last + 0.5 }}
        >−80%<small>a cliente</small></motion.i>
      </motion.div>
      <p className="rc-foot" aria-hidden="true">Simulazione · premio solo a pagamento</p>
    </motion.figure>
  );
}

/* ── Schermi dell'app, uno per riga dello scontrino ───────────────────── */

function ScreenLink() {
  const [copied, setCopied] = useState(false);
  return (
    <div className="scr scr-link">
      <div className="scr-bar"><span className="dot" /><span>Portale Ambassador</span></div>
      <div className="amb">
        <span className="av">MR</span>
        <div><b>Maria Rossi</b><small>Ambassador · livello Argento</small></div>
      </div>
      <p className="scr-label">Il tuo link personale</p>
      <div className="linkbox">
        <code>biboost.it/bsc/mariarossi78</code>
        <button type="button" onClick={() => { setCopied(true); setTimeout(() => setCopied(false), 1600); }} aria-live="polite">
          {copied ? <><Check />Copiato</> : <><Copy />Copia</>}
        </button>
      </div>
      <div className="scr-row">
        <span className="chip is-wa"><Send />Invia su WhatsApp</span>
        <span className="chip">Instagram</span>
        <span className="chip">Email</span>
      </div>
    </div>
  );
}

function ScreenShare() {
  return (
    <div className="scr scr-chat">
      <div className="chat-head"><span className="av sm">G</span><b>Giulia</b><small>online</small></div>
      <div className="chat">
        <p className="msg">Dove ti fai le unghie? Sono bellissime</p>
        <div className="msg me">
          Da Beauty Star! Ti giro il mio link, hai il 15% sul primo trattamento
          <span className="preview"><b>−15% per te</b><small>biboost.it/bsc/mariarossi78</small></span>
        </div>
        <p className="msg">Grazie! Prenoto per sabato</p>
      </div>
    </div>
  );
}

function ScreenOffer() {
  return (
    <div className="scr scr-offer">
      <div className="offer-top"><small>Maria ti ha invitato da</small><b>Beauty Star Center</b></div>
      <p className="offer-big">−15%<small>sul primo trattamento</small></p>
      <div className="scr-field"><span>Nome</span><i>Giulia Bianchi</i></div>
      <div className="scr-field"><span>Telefono</span><i>333 •••• 218</i></div>
      <div className="scr-field"><span>Trattamento</span><i>Manicure semipermanente</i></div>
      <span className="cta">Prenota con lo sconto</span>
      <a className="scr-open" href="/r/bsc/mariarossi78" target="_blank" rel="noreferrer">Apri la pagina vera <ArrowOut /></a>
    </div>
  );
}

function ScreenPay() {
  const [paid, setPaid] = useState(false);
  return (
    <div className="scr scr-pay">
      <div className="scr-bar"><span className="dot" /><span>Dashboard · Prenotazioni dal passaparola</span></div>
      <table>
        <thead><tr><th>Cliente</th><th>Invitata da</th><th>Importo</th><th>Stato</th></tr></thead>
        <tbody>
          <tr className={paid ? 'is-paid' : ''}>
            <td>Giulia B.</td><td>Maria R.</td><td>€45</td>
            <td>{paid
              ? <span className="state is-ok"><Check />Pagato</span>
              : <button type="button" className="state is-btn" onClick={() => setPaid(true)}>Conferma pagamento</button>}</td>
          </tr>
          <tr><td>Luca M.</td><td>Sara T.</td><td>€60</td><td><span className="state is-ok"><Check />Pagato</span></td></tr>
          <tr><td>Anna P.</td><td>Maria R.</td><td>—</td><td><span className="state">In attesa</span></td></tr>
        </tbody>
      </table>
      <p className="scr-note" aria-live="polite">{paid ? 'Fatto: il credito di Maria è partito in automatico.' : 'Prova tu: conferma il pagamento di Giulia.'}</p>
    </div>
  );
}

function ScreenCredit() {
  return (
    <div className="scr scr-credit">
      <div className="push"><span className="av sm">B</span><div><b>Biboost</b><p>Giulia ha pagato. Hai guadagnato <strong>€20</strong> da Beauty Star Center!</p></div></div>
      <div className="wallet">
        <small>Il tuo credito</small>
        <p>€60</p>
        <span>spendibile solo da Beauty Star Center</span>
      </div>
      <ul className="tx">
        <li><span>Giulia B. · primo trattamento</span><b>+€20</b></li>
        <li><span>Elena V. · primo trattamento</span><b>+€20</b></li>
        <li><span>Chiara L. · primo trattamento</span><b>+€20</b></li>
      </ul>
    </div>
  );
}

function ScreenContent() {
  return (
    <div className="scr scr-ai">
      <div className="post">
        <span className="post-badge">Porta un'amica</span>
        <p className="post-h">Più belle insieme.</p>
        <p className="post-s">−15% per lei, €20 di credito per te.</p>
        <span className="post-cta">Chiedi il link in salone</span>
      </div>
      <div className="caption">
        <small>Testo suggerito dall'AI</small>
        <p>Hai un'amica che merita una coccola? Regalale il 15% sul primo trattamento: a te arrivano €20 da spendere qui.</p>
        <p className="tags">#passaparola #beautystar #portaunamica</p>
      </div>
    </div>
  );
}

const STEPS = [
  { line: 'Link personale', val: '100', unit: 'link', t: 'Ogni cliente fedele riceve il suo link.', d: "Lo crei in un minuto dalla dashboard: nome, telefono, fatto. Il cliente diventa Ambassador e trova il link nel suo portale, pronto da condividere.", Screen: ScreenLink },
  { line: 'Condivisione', val: '40', unit: 'Ambassador', t: 'Lo gira a chi vuole, dove vuole.', d: "WhatsApp, Instagram, email: il messaggio parte già scritto, con lo sconto in evidenza. Nessuna app da installare per nessuno.", Screen: ScreenShare },
  { line: 'Click e prenotazioni', val: '300', unit: 'click', t: "L'amico apre il link e prenota con lo sconto.", d: "Una pagina con il tuo marchio e la tua offerta. Ogni click e ogni prenotazione vengono registrati e attribuiti a chi ha consigliato.", Screen: ScreenOffer },
  { line: 'Pagamenti confermati', val: '25', unit: 'clienti', t: 'Il premio scatta solo quando paga.', d: "Confermi il pagamento con un tocco, o in automatico con Stripe. Niente pagamento, niente premio: paghi solo i clienti veri.", Screen: ScreenPay },
  { line: 'Crediti automatici', val: '€500', unit: 'in crediti', t: 'Chi consiglia riceve un credito da spendere da te.', d: "Il credito arriva da solo e si spende solo nella tua attività: il cliente torna, e il costo del premio rientra in cassa.", Screen: ScreenCredit },
  { line: 'Contenuti AI', val: 'Inclusi', unit: 'post e grafiche', t: "L'AI prepara post e grafiche per la campagna.", d: "Testi e immagini per social e vetrina, con la tua offerta già dentro. Li scarichi e li pubblichi, oppure li prepara il nostro team.", Screen: ScreenContent },
];

/** Come funziona: lo scontrino resta fermo e stampa la riga dello schermo che stai guardando */
export function HowItWorks() {
  const [cur, setCur] = useState(0);
  const refs = useRef([]);

  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) setCur(Number(e.target.dataset.i));
    }), { rootMargin: '-45% 0px -45% 0px' });
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  const done = cur === STEPS.length - 1;

  return (
    <div className="how">
      <aside className="how-rail" aria-hidden="true">
        <div className="receipt is-rail">
          <header className="rc-head"><span>Come funziona</span><span className="rc-tag">Esempio</span></header>
          <ol className="rc-lines">
            {STEPS.map((s, i) => (
              <li key={s.line} className={`rc-line ${i < cur ? 'is-in' : ''} ${i === cur ? 'is-cur' : ''}`}>
                <span>{s.line}<small>{s.unit}</small></span>
                <b>{i <= cur ? s.val : '···'}</b>
              </li>
            ))}
          </ol>
          <div className={`rc-total ${done ? 'is-on' : ''}`}>
            <span>Costo per <br />nuovo cliente</span>
            <b><Roll from={100} to={20} prefix="€" on={done} duration={1} /></b>
          </div>
        </div>
      </aside>

      <ol className="how-steps">
        {STEPS.map((s, i) => (
          <li key={s.line} ref={(el) => { refs.current[i] = el; }} data-i={i} className={`how-step ${i === cur ? 'is-cur' : ''}`}>
            <div className="how-copy">
              <h3>{s.t}</h3>
              <p>{s.d}</p>
            </div>
            <motion.div
              className="how-screen"
              initial={{ opacity: 0, y: 40, rotate: i % 2 ? 1.5 : -1.5 }}
              whileInView={{ opacity: 1, y: 0, rotate: i % 2 ? 0.8 : -0.8 }}
              viewport={{ once: true, margin: '0px 0px -15% 0px' }}
              transition={{ duration: 0.8, ease: EASE }}
            >
              <s.Screen />
            </motion.div>
          </li>
        ))}
      </ol>
    </div>
  );
}
