// Tabellone dell'ambassador: link da condividere, credito, punti, sfide del mese, classifica, livello, badge, movimenti.
// Usato dal link personale /a/:token e dall'area clienti /cliente/:slug.
import { useEffect, useState } from 'react';
import { euro, dateIt } from '../api.js';
import Celebrate from './Celebrate.jsx';
import { CountUp } from './Scramble.jsx';

const BadgeIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 20 7v10l-8 5-8-5V7z" fill="none" stroke="currentColor" strokeWidth="1.3" /><path d="M12 7 16 9.5v5L12 17l-4-2.5v-5z" fill="currentColor" opacity="0.5" /></svg>
);
const Check = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
const Trophy = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v4a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

// Le barre partono da zero e si riempiono dopo il primo frame
function useFilled() {
  const [on, setOn] = useState(false);
  useEffect(() => { const id = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(id); }, []);
  return on;
}

export default function Board({ data, top = null }) {
  const [copied, setCopied] = useState(false);
  const filled = useFilled();
  const { ambassador: a, business: b, campaign: c, game: g, level } = data;
  const link = `${location.origin}${data.link_path}`;
  const first = a.name.split(' ')[0];
  const msg = `Ciao! Ti consiglio ${b.name}: con il mio link hai il ${c.discount_pct}% di sconto sul primo appuntamento 👉 ${link}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard non disponibile */ }
  };
  const pct = (v) => `${filled ? Math.max(4, Math.min(100, v * 100)) : 0}%`;
  const doneCount = g.challenges.filter((x) => x.done).length;

  return (
    <main className="amb">
      <Celebrate ambassadorId={a.id} badges={data.badges} level={level} />
      {top}
      <section className="amb-hero">
        <div className="card">
          <div className="amb-hello-row">
            <h1 className="amb-hello">Ciao <em>{first}</em>.</h1>
            <span className="pts-pill" title="Punti totali"><b><CountUp value={g.points_total} /></b> punti</span>
          </div>
          <p className="muted-p">Ogni amico che prenota con il tuo link ti regala {euro(c.reward_cents)} da spendere da {b.name}. Loro hanno il {c.discount_pct}% di sconto.</p>
          <div className="linkbox">
            <code>{link.replace(/^https?:\/\//, '')}</code>
            <button className="btn btn--sm btn--solid" onClick={copy}>{copied ? 'Copiato ✓' : 'Copia'}</button>
          </div>
          <div className="share">
            <a className="btn btn--sm" href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer">WhatsApp</a>
            <a className="btn btn--sm" href={`mailto:?subject=${encodeURIComponent(`Un regalo da ${b.name}`)}&body=${encodeURIComponent(msg)}`}>Email</a>
            {typeof navigator.share === 'function' && <button className="btn btn--sm" onClick={() => navigator.share({ text: msg }).catch(() => {})}>Condividi…</button>}
          </div>
          <div className="mini-stats">
            <div><strong><CountUp value={a.clicks} duration={1100} /></strong><span>Click</span></div>
            <div><strong><CountUp value={a.leads} duration={1100} delay={120} /></strong><span>Prenotazioni</span></div>
            <div><strong><CountUp value={a.conversions} duration={1100} delay={240} /></strong><span>Amici clienti</span></div>
          </div>
        </div>
        <div className="card balance">
          <p className="mono" style={{ margin: 0 }}>Credito disponibile</p>
          <strong><CountUp value={a.balance_cents} format={euro} /></strong>
          <p className="muted-p" style={{ fontSize: 14 }}>Spendibile solo da {b.name}. Totale guadagnato: {euro(a.earned_cents)}.</p>
        </div>
      </section>

      <section className="game-grid">
        <div className="card month">
          <h2 className="card-t">Il tuo mese</h2>
          <div className="month-score">
            <div><strong><CountUp value={g.points_month} /></strong><span>punti questo mese</span></div>
            {g.rank && <div><strong>{g.rank}°</strong><span>in classifica</span></div>}
          </div>
          <p className="pts-rule">Click <b>+1</b> (fino a 50 al mese) · Prenotazione <b>+10</b> · Amico cliente <b>+50</b></p>
          <h3 className="card-st">Sfide del mese <span>{doneCount}/{g.challenges.length}</span></h3>
          <ul className="challenges">
            {g.challenges.map((ch) => (
              <li key={ch.id} className={ch.done ? 'is-done' : ''}>
                <span className="ch-check" aria-hidden="true">{ch.done && <Check />}</span>
                <div>
                  <p>{ch.label}</p>
                  <div className="meter" role="progressbar" aria-label={ch.label} aria-valuemin={0} aria-valuemax={ch.goal} aria-valuenow={Math.min(ch.value, ch.goal)}><span style={{ width: pct(ch.value / ch.goal) }} /></div>
                </div>
                <b className="ch-val">{Math.min(ch.value, ch.goal)}/{ch.goal}</b>
              </li>
            ))}
          </ul>
        </div>

        {g.leaderboard && (
          <div className="card board-card">
            <h2 className="card-t">Classifica di {new Date().toLocaleDateString('it-IT', { month: 'long' })}</h2>
            {g.prize && <p className="prize"><Trophy /><span>Al primo posto: <b>{g.prize}</b></span></p>}
            {g.leaderboard.length === 0 ? (
              <p className="muted-p">Nessun punto ancora questo mese. Il primo click ti mette in testa.</p>
            ) : (
              <ol className="lb">
                {g.leaderboard.map((r) => (
                  <li key={`${r.rank}-${r.name}`} className={`${r.me ? 'is-me' : ''} ${r.rank <= 3 ? `is-top is-top${r.rank}` : ''}`}>
                    <span className="lb-rank">{r.rank}</span>
                    <span className="lb-name">{r.me ? `${r.name} · tu` : r.name}</span>
                    <span className="lb-pts">{r.points.toLocaleString('it-IT')}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </section>

      <section className="card level">
        <div className="level-row">
          <div><p className="mono" style={{ color: 'var(--ice-dim)', margin: 0 }}>Livello</p><span className="level-name">{level.name}</span></div>
          <p className="mono" style={{ color: 'var(--peach)', margin: 0 }}>{level.next ? `${level.toNext} amici a ${level.next}` : 'Livello massimo'}</p>
        </div>
        <div className="meter" role="progressbar" aria-label="Avanzamento livello" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(level.progress * 100)}><span style={{ width: pct(level.progress) }} /></div>
        <div className="medals">
          {data.badges.map((x) => (
            <div key={x.id} className={`medal ${x.earned ? 'is-on' : ''}`}>
              <BadgeIcon />
              <b>{x.name}</b>
              <span>{x.desc}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2 className="card-t">Movimenti</h2>
        {data.transactions.length === 0 ? (
          <p className="muted-p">Ancora nessun movimento. Condividi il link per iniziare.</p>
        ) : (
          <ul className="txs">
            {data.transactions.map((t, i) => (
              <li key={i}>
                <span>{t.note}<br /><small className="mono" style={{ color: 'var(--ice-mute)' }}>{dateIt(t.created_at)}</small></span>
                <span className={t.amount_cents > 0 ? 'plus' : 'minus'}>{t.amount_cents > 0 ? '+' : '−'}{euro(Math.abs(t.amount_cents))}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
