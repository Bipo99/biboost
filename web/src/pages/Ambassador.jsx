import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, euro, dateIt } from '../api.js';
import { Brand } from '../ui/Gem.jsx';
import '../styles/pages.css';

const BadgeIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 20 7v10l-8 5-8-5V7z" fill="none" stroke="currentColor" strokeWidth="1.3" /><path d="M12 7 16 9.5v5L12 17l-4-2.5v-5z" fill="currentColor" opacity="0.5" /></svg>
);

export default function Ambassador() {
  const { token } = useParams();
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => { api.get(`/ambassador/${encodeURIComponent(token)}`).then(setD).catch((e) => setError(e.message)); }, [token]);

  if (error) return <div className="page"><main className="offer"><div className="offer-card offer-done" role="alert"><p className="mono" style={{ color: 'var(--peach)' }}>[ Profilo non trovato ]</p><h2>Link personale non valido.</h2></div></main></div>;
  if (!d) return <div className="page"><main className="offer"><p className="mono">Caricamento…</p></main></div>;

  const link = `${location.origin}${d.link_path}`;
  const first = d.ambassador.name.split(' ')[0];
  const msg = `Ciao! Ti consiglio ${d.business.name}: con il mio link hai il ${d.campaign.discount_pct}% di sconto sul primo appuntamento 👉 ${link}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard non disponibile */ }
  };

  return (
    <div className="page">
      <header className="page-top">
        <span className="brand-sm"><Brand /></span>
        <span className="mono" style={{ color: 'var(--ice-mute)' }}>Ambassador · {d.business.name}</span>
      </header>
      <main className="amb">
        <section className="amb-hero">
          <div className="card">
            <p className="mono" style={{ color: 'var(--frost)' }}>[ Il tuo passaparola ]</p>
            <h1 className="amb-hello">Ciao <em>{first}</em>.</h1>
            <p style={{ color: 'var(--ice-dim)', margin: 0 }}>Ogni amico che prenota con il tuo link ti regala {euro(d.campaign.reward_cents)} da spendere da {d.business.name}. Loro hanno il {d.campaign.discount_pct}% di sconto.</p>
            <div className="linkbox">
              <code>{link.replace(/^https?:\/\//, '')}</code>
              <button className="btn btn--sm btn--solid" onClick={copy}>{copied ? 'Copiato ✓' : 'Copia'}</button>
            </div>
            <div className="share">
              <a className="btn btn--sm" href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer">WhatsApp</a>
              <a className="btn btn--sm" href={`mailto:?subject=${encodeURIComponent(`Un regalo da ${d.business.name}`)}&body=${encodeURIComponent(msg)}`}>Email</a>
              {typeof navigator.share === 'function' && <button className="btn btn--sm" onClick={() => navigator.share({ text: msg }).catch(() => {})}>Condividi…</button>}
            </div>
            <div className="mini-stats">
              <div><strong>{d.ambassador.clicks}</strong><span>Click</span></div>
              <div><strong>{d.ambassador.leads}</strong><span>Prenotazioni</span></div>
              <div><strong>{d.ambassador.conversions}</strong><span>Amici clienti</span></div>
            </div>
          </div>
          <div className="card balance">
            <p className="mono" style={{ margin: 0 }}>Credito disponibile</p>
            <strong>{euro(d.ambassador.balance_cents)}</strong>
            <p style={{ color: 'var(--ice-dim)', margin: 0, fontSize: 14 }}>Spendibile solo da {d.business.name}. Totale guadagnato: {euro(d.ambassador.earned_cents)}.</p>
          </div>
        </section>

        <section className="card level">
          <div className="level-row">
            <div><p className="mono" style={{ color: 'var(--ice-dim)', margin: 0 }}>Livello</p><span className="level-name">{d.level.name}</span></div>
            <p className="mono" style={{ color: 'var(--peach)', margin: 0 }}>{d.level.next ? `${d.level.toNext} amici a ${d.level.next}` : 'Livello massimo'}</p>
          </div>
          <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(d.level.progress * 100)}><span style={{ width: `${Math.max(4, d.level.progress * 100)}%` }} /></div>
          <div className="badges">
            {d.badges.map((b) => (
              <div key={b.id} className={`badge ${b.earned ? 'is-on' : ''}`}>
                <BadgeIcon />
                <b>{b.name}</b>
                <span>{b.desc}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="card">
          <h2 className="mono" style={{ fontWeight: 400 }}>Movimenti</h2>
          {d.transactions.length === 0 ? (
            <p style={{ color: 'var(--ice-dim)' }}>Ancora nessun movimento. Condividi il link per iniziare.</p>
          ) : (
            <ul className="txs">
              {d.transactions.map((t, i) => (
                <li key={i}>
                  <span>{t.note}<br /><small className="mono" style={{ color: 'var(--ice-mute)' }}>{dateIt(t.created_at)}</small></span>
                  <span className={t.amount_cents > 0 ? 'plus' : 'minus'}>{t.amount_cents > 0 ? '+' : '−'}{euro(Math.abs(t.amount_cents))}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
