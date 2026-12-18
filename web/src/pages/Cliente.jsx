// Area clienti: accesso degli ambassador con email e password, elenco attività, tabellone gamificato.
import { usePageMeta } from '../ui/meta.js';
import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, euro } from '../api.js';
import { Gem, Brand } from '../ui/Gem.jsx';
import Board from '../ui/Board.jsx';
import '../styles/pages.css';

const DEMO = { email: 'maria@demo.it', password: 'demo1234' };

function Top({ right }) {
  return (
    <header className="page-top">
      <Link to="/" className="brand-sm"><Brand /></Link>
      {right}
    </header>
  );
}

function useLogout() {
  const nav = useNavigate();
  return async () => { await api.post('/cliente/logout').catch(() => {}); nav('/cliente/accedi'); };
}

function Art() {
  return (
    <section className="auth-art" aria-hidden="true">
      <Gem />
      <blockquote>Consiglia chi ami.<br /><em>Sali in classifica.</em></blockquote>
    </section>
  );
}

/** /cliente/accedi e /cliente/registrati (legge ?t= token, ?join= slug, ?name=, ?email=) */
export function ClienteAuth({ mode }) {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const isLogin = mode === 'login';
  const token = params.get('t');
  const join = params.get('join');
  usePageMeta({ title: isLogin ? 'Area clienti · Accedi' : 'Area clienti · Iscriviti', noindex: true });
  const [form, setForm] = useState({ name: params.get('name') || '', email: params.get('email') || '', password: '' });
  const [invite, setInvite] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [sent, setSent] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const carry = params.toString() ? `?${params}` : '';

  useEffect(() => { if (join) api.get(`/join/${encodeURIComponent(join)}`).then(setInvite).catch(() => setInvite(null)); }, [join]);

  async function afterAuth() {
    // Errori di collegamento visibili: sei entrato, ma il profilo non si è unito all'account
    if (isLogin && token) await api.post('/cliente/claim', { token }).catch((e) => { throw new Error(`Sei entrato, ma il link personale non si è collegato: ${e.message}`); });
    if (isLogin && join) await api.post('/cliente/join', { slug: join }).catch((e) => { throw new Error(`Sei entrato, ma l’iscrizione non è riuscita: ${e.message}`); });
    nav(join ? `/cliente/${join}` : '/cliente');
  }

  async function submit(e, creds = null) {
    e?.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (forgot) {
        await api.post('/cliente/forgot', { email: form.email });
        setSent(true);
        return;
      }
      if (isLogin || creds) await api.post('/cliente/login', creds || { email: form.email, password: form.password });
      else await api.post('/cliente/register', { ...form, ...(token ? { token } : {}), ...(join ? { join } : {}) });
      await afterAuth();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const title = forgot ? 'Password dimenticata.' : isLogin ? 'Bentornato.' : 'Entra nel gioco.';
  const sub = forgot
    ? 'Scrivi la tua email: ti mandiamo un link per sceglierne una nuova.'
    : invite
      ? `Diventa ambassador di ${invite.business.name}: ${euro(invite.campaign.reward_cents)} di credito per ogni amico che porti.`
      : token
        ? 'Crea il tuo accesso: ritrovi punti, livello e credito da qualsiasi dispositivo.'
        : isLogin ? 'Punti, sfide e classifica del tuo passaparola.' : 'Un solo account per tutte le attività che consigli.';

  return (
    <div className="page">
      <Top right={<Link to={(isLogin ? '/cliente/registrati' : '/cliente/accedi') + carry} className="btn btn--sm">{isLogin ? 'Iscriviti' : 'Accedi'}</Link>} />
      <main className="auth">
        <Art />
        <section className="auth-form">
          {sent ? (
            <div className="auth-sent" role="status">
              <h1>Controlla la posta.</h1>
              <p className="sub">Se l’email è registrata, riceverai il link entro pochi minuti. Non arriva? Chiedi all’attività di generarti un link di accesso.</p>
              <button className="btn" onClick={() => { setSent(false); setForgot(false); }}>Torna all’accesso</button>
            </div>
          ) : (
            <form onSubmit={submit}>
              <h1>{title}</h1>
              <p className="sub">{sub}</p>
              {!isLogin && !forgot && (
                <div className="field"><label htmlFor="c-name">Nome e cognome</label><input id="c-name" className="input" value={form.name} onChange={set('name')} required maxLength={80} autoComplete="name" /></div>
              )}
              <div className="field"><label htmlFor="c-email">Email</label><input id="c-email" type="email" className="input" value={form.email} onChange={set('email')} required maxLength={120} autoComplete="email" /></div>
              {!forgot && (
                <div className="field">
                  <label htmlFor="c-pw">Password</label>
                  <input id="c-pw" type="password" className="input" value={form.password} onChange={set('password')} required minLength={isLogin ? 1 : 8} maxLength={128} autoComplete={isLogin ? 'current-password' : 'new-password'} />
                  {!isLogin && <small className="hint">Almeno 8 caratteri.</small>}
                </div>
              )}
              {error && <p className="error" role="alert">{error}</p>}
              <button className="btn btn--peach" disabled={busy}>{busy ? 'Attendi…' : forgot ? 'Mandami il link' : isLogin ? 'Entra' : 'Crea il mio accesso'}</button>
              {isLogin && (
                <button type="button" className="linklike" onClick={() => { setForgot(!forgot); setError(''); }}>{forgot ? 'Ho ricordato la password' : 'Password dimenticata?'}</button>
              )}
              {isLogin && !forgot && (
                <div className="demo-hint">
                  <span>Vuoi vedere com’è? Entra come Maria, ambassador di Beauty Star Center.</span>
                  <button type="button" className="btn btn--sm" onClick={() => submit(null, DEMO)} disabled={busy}>Entra nella demo</button>
                </div>
              )}
              <p className="alt">{isLogin ? 'Prima volta? ' : 'Hai già un accesso? '}<Link to={(isLogin ? '/cliente/registrati' : '/cliente/accedi') + carry}>{isLogin ? 'Iscriviti' : 'Accedi'}</Link></p>
              <p className="alt">Sei il titolare di un’attività? <Link to="/accedi">Vai alla dashboard</Link></p>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}

/** /cliente/reset?t=... */
export function ClienteReset() {
  usePageMeta({ title: 'Nuova password', noindex: true });
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [pw, setPw] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.post('/cliente/reset', { t: params.get('t') || '', password: pw });
      nav('/cliente');
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <div className="page">
      <Top right={<Link to="/cliente/accedi" className="btn btn--sm">Accedi</Link>} />
      <main className="auth">
        <Art />
        <section className="auth-form">
          <form onSubmit={submit}>
            <h1>Nuova password.</h1>
            <p className="sub">Sceglila e rientri subito nel tuo tabellone.</p>
            <div className="field"><label htmlFor="r-pw">Nuova password</label><input id="r-pw" type="password" className="input" value={pw} onChange={(e) => setPw(e.target.value)} required minLength={8} maxLength={128} autoComplete="new-password" /><small className="hint">Almeno 8 caratteri.</small></div>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="btn btn--peach" disabled={busy}>{busy ? 'Attendi…' : 'Salva ed entra'}</button>
          </form>
        </section>
      </main>
    </div>
  );
}

/** /cliente — elenco delle attività; con una sola apre direttamente il tabellone */
export function ClienteHome() {
  usePageMeta({ title: 'Area clienti', noindex: true });
  const logout = useLogout();
  const [me, setMe] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    // Prima la sessione (sempre 200), poi i dati: chi non è loggato va al login senza errori in console
    api.get('/cliente/session')
      .then((s) => (s.authed ? api.get('/cliente/me').then(setMe) : setError({ status: 401 })))
      .catch(setError);
  }, []);

  if (error?.status === 401) return <Navigate to="/cliente/accedi" replace />;
  if (error) return <div className="page"><main className="offer"><p className="error" role="alert">{error.message}</p></main></div>;
  if (!me) return <div className="page"><main className="offer"><p className="mono" aria-live="polite">Caricamento…</p></main></div>;
  if (me.businesses.length === 1) return <Navigate to={`/cliente/${me.businesses[0].slug}`} replace />;

  return (
    <div className="page">
      <Top right={<button className="btn btn--sm" onClick={logout}>Esci</button>} />
      <main className="amb">
        <section className="card">
          <h1 className="amb-hello">Ciao <em>{me.customer.name.split(' ')[0]}</em>.</h1>
          {me.businesses.length === 0 ? (
            <p className="muted-p">Non sei ancora ambassador di nessuna attività. Quando un’attività ti manda il suo link d’iscrizione, o prenoti con il link di un amico, la trovi qui.</p>
          ) : (
            <p className="muted-p">Le attività che consigli. Scegli dove giocare.</p>
          )}
        </section>
        {me.businesses.length > 0 && (
          <ul className="biz-list">
            {me.businesses.map((b) => (
              <li key={b.slug}>
                <Link to={`/cliente/${b.slug}`} className="card biz-item">
                  <span><b>{b.name}</b>{b.sector && <small>{b.sector}</small>}</span>
                  <span className="biz-meta"><em>{b.level}</em>{euro(b.balance_cents)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

/** /cliente/:slug — tabellone dell'attività */
export function ClienteBoard() {
  const { slug } = useParams();
  usePageMeta({ title: 'Il tuo passaparola', noindex: true });
  const logout = useLogout();
  const [d, setD] = useState(null);
  const [many, setMany] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setD(null);
    api.get(`/cliente/board/${encodeURIComponent(slug)}`).then(setD).catch(setError);
    api.get('/cliente/me').then((m) => setMany(m.businesses.length > 1)).catch(() => {});
  }, [slug]);

  if (error?.status === 401) return <Navigate to="/cliente/accedi" replace />;
  if (error) {
    return (
      <div className="page"><main className="offer"><div className="offer-card offer-done" role="alert">
        <h2>Qui non sei ancora ambassador.</h2>
        <Link to="/cliente" className="btn" style={{ marginTop: 12 }}>Le mie attività</Link>
      </div></main></div>
    );
  }
  if (!d) return <div className="page"><main className="offer"><p className="mono" aria-live="polite">Caricamento…</p></main></div>;

  return (
    <div className="page">
      <Top right={
        <span className="top-actions">
          {many && <Link to="/cliente" className="btn btn--sm">Le mie attività</Link>}
          <button className="btn btn--sm" onClick={logout}>Esci</button>
        </span>
      } />
      <Board data={d} />
    </div>
  );
}
