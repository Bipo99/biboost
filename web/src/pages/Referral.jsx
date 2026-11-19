import { usePageMeta } from '../ui/meta.js';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { Brand } from '../ui/Gem.jsx';
import '../styles/pages.css';

// Landing che vede l'amico quando apre il link dell'ambassador (es. /r/bsc/mariarossi78)
export default function Referral() {
  usePageMeta({ title: 'Un regalo per te', noindex: true });
  const { slug, code } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(null); // dati inviati: precompilano l'iscrizione all'area clienti
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const loaded = useRef(false);

  useEffect(() => {
    if (loaded.current) return; // StrictMode: un solo click registrato
    loaded.current = true;
    api.get(`/r/${encodeURIComponent(slug)}/${encodeURIComponent(code)}`).then(setData).catch((e) => setError(e.message));
  }, [slug, code]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setFormError('');
    try {
      const fields = Object.fromEntries(new FormData(e.currentTarget));
      await api.post(`/r/${encodeURIComponent(slug)}/${encodeURIComponent(code)}/lead`, fields);
      setSent(fields);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <header className="page-top">
        <span className="brand-sm"><Brand /></span>
        <span className="mono" style={{ color: 'var(--ice-mute)' }}>Invito personale</span>
      </header>
      <main className="offer">
        {error && (
          <div className="offer-card offer-done" role="alert">
            
            <h2>Questo invito non esiste più.</h2>
            <p style={{ color: 'var(--ice-dim)' }}>Chiedi a chi te l’ha mandato un link aggiornato.</p>
            <Link to="/" className="btn" style={{ marginTop: 12 }}>Scopri Biboost</Link>
          </div>
        )}
        {!error && !data && <p className="mono" aria-live="polite">Apertura invito…</p>}
        {data && !sent && (
          <article className="offer-card">
            <div className="offer-head">
              <div className="offer-badge" aria-label={`Sconto ${data.offer.discount_pct} per cento`}>
                <div>−{data.offer.discount_pct}%<small>primo servizio</small></div>
              </div>
              <p className="mono">{data.business.name}{data.business.sector ? ` · ${data.business.sector}` : ''}</p>
              <h1><em>{data.ambassador.first_name}</em> ti ha fatto un regalo.</h1>
              <p style={{ color: 'var(--ice-dim)', margin: 0, maxWidth: '30em' }}>{data.offer.headline}. Prenota il tuo primo appuntamento: lo sconto è già applicato.</p>
            </div>
            <form className="offer-body" onSubmit={submit}>
              <ol className="offer-steps">
                <li><b>01</b>Lasci il contatto</li>
                <li><b>02</b>Ti richiamiamo per fissare</li>
                <li><b>03</b>Paghi con lo sconto</li>
              </ol>
              <div className="field"><label htmlFor="r-name">Nome e cognome</label><input id="r-name" name="name" className="input" required maxLength={80} autoComplete="name" /></div>
              <div className="field"><label htmlFor="r-phone">Telefono</label><input id="r-phone" name="phone" type="tel" className="input" maxLength={30} autoComplete="tel" /></div>
              <div className="field"><label htmlFor="r-email">Email</label><input id="r-email" name="email" type="email" className="input" maxLength={120} autoComplete="email" /></div>
              <div className="field"><label htmlFor="r-service">Cosa ti interessa?</label><input id="r-service" name="service" className="input" maxLength={120} placeholder="Es. trattamento viso" /></div>
              {formError && <p className="error" role="alert">{formError}</p>}
              <button className="btn btn--peach" disabled={busy}>{busy ? 'Invio…' : `Prenota con il ${data.offer.discount_pct}% di sconto`}</button>
              <p className="mono" style={{ color: 'var(--ice-mute)', margin: 0, lineHeight: 1.7 }}>I tuoi dati vanno solo a {data.business.name} per ricontattarti.</p>
            </form>
          </article>
        )}
        {sent && (
          <div className="offer-card offer-done" role="status">
            
            <h2>A presto!</h2>
            <p style={{ color: 'var(--ice-dim)' }}>{data.business.name} ti contatterà per fissare l’appuntamento. {data.ambassador.first_name} riceverà un grazie quando verrai.</p>
            <div className="join-cta">
              <p><b>Ti è piaciuto il regalo?</b> Diventa ambassador anche tu: guadagni credito da {data.business.name} per ogni amico che porti, sali di livello e scali la classifica.</p>
              <Link className="btn btn--peach" to={`/cliente/registrati?${new URLSearchParams({ join: data.business.slug, name: sent.name || '', email: sent.email || '' })}`}>Diventa ambassador</Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
