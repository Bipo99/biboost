import { usePageMeta } from '../ui/meta.js';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import '../styles/pages.css';

// Il link da mandare ai compratori: crea una copia privata di Beauty Star Center ed entra nella dashboard.
export default function Demo() {
  const nav = useNavigate();
  usePageMeta({ title: 'Demo personale', noindex: true });
  const [error, setError] = useState('');
  const started = useRef(false);

  async function start() {
    setError('');
    try {
      await api.post('/demo/start');
      nav('/app', { replace: true });
    } catch (e) {
      setError(e.status === 429 ? 'Hai già aperto diverse demo da questa rete: riprova tra qualche minuto.' : e.message);
    }
  }

  useEffect(() => {
    if (started.current) return; // StrictMode monta due volte in sviluppo
    started.current = true;
    start();
  }, []);

  return (
    <div className="demo-boot">
      <div className="demo-boot-in" role="status" aria-live="polite">
        <p className="demo-boot-brand">BIBOOST</p>
        {!error ? (
          <>
            <div className="demo-boot-tiles" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <span key={i} style={{ '--i': i }} />)}</div>
            <h1>Prepariamo la tua demo</h1>
            <p>Un centro estetico vero, con 100 clienti fedeli, 300 click e 25 nuovi clienti in un mese. Tutto tuo, per 48 ore.</p>
          </>
        ) : (
          <>
            <h1>La demo non è partita</h1>
            <p className="error" role="alert">{error}</p>
            <div className="demo-boot-actions">
              <button className="btn btn--peach" onClick={start}>Riprova</button>
              <Link className="btn" to="/">Torna al sito</Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
