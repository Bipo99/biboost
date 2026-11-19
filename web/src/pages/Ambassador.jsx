import { usePageMeta } from '../ui/meta.js';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { Brand } from '../ui/Gem.jsx';
import Board from '../ui/Board.jsx';
import '../styles/pages.css';

// Link personale /a/:token (creato dal titolare). Resta valido; propone di creare un accesso all'area clienti.
export default function Ambassador() {
  usePageMeta({ title: 'Il tuo passaparola', noindex: true });
  const { token } = useParams();
  const [d, setD] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => { api.get(`/ambassador/${encodeURIComponent(token)}`).then(setD).catch((e) => setError(e.message)); }, [token]);

  if (error) return <div className="page"><main className="offer"><div className="offer-card offer-done" role="alert"><h2>Link personale non valido.</h2></div></main></div>;
  if (!d) return <div className="page"><main className="offer"><p className="mono">Caricamento…</p></main></div>;

  const banner = d.has_account ? (
    <div className="claim-bar">
      <p>Hai già un accesso all’area clienti: lì trovi tutte le attività che consigli.</p>
      <Link className="btn btn--sm" to={`/cliente/accedi?t=${encodeURIComponent(token)}`}>Accedi</Link>
    </div>
  ) : (
    <div className="claim-bar">
      <p><b>Non perdere i tuoi punti.</b> Crea un accesso con email e password: ritrovi tutto da qualsiasi telefono.</p>
      <Link className="btn btn--sm btn--peach" to={`/cliente/registrati?${new URLSearchParams({ t: token, name: d.ambassador.name })}`}>Crea il tuo accesso</Link>
    </div>
  );

  return (
    <div className="page">
      <header className="page-top">
        <span className="brand-sm"><Brand /></span>
        <span className="mono" style={{ color: 'var(--ice-mute)' }}>Ambassador · {d.business.name}</span>
      </header>
      <Board data={d} top={banner} />
    </div>
  );
}
