import { usePageMeta } from '../ui/meta.js';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { Gem, Brand } from '../ui/Gem.jsx';
import '../styles/pages.css';

const DEMO = { email: 'demo@beautystar.it', password: 'demo1234' };

export default function Auth({ mode }) {
  const nav = useNavigate();
  usePageMeta({ title: mode === 'login' ? 'Accedi' : 'Crea il tuo account', noindex: true });
  const [params] = useSearchParams();
  const isLogin = mode === 'login';
  const [form, setForm] = useState(() => (isLogin && params.get('demo') ? { ...DEMO } : { email: '', password: '', name: '', sector: '' }));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (isLogin) await api.post('/auth/login', { email: form.email, password: form.password });
      else await api.post('/auth/register', { ...form, plan: params.get('piano') || 'professional' });
      nav('/app');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <header className="page-top">
        <Link to="/" className="brand-sm"><Brand /></Link>
        <Link to={isLogin ? '/registrati' : '/accedi'} className="btn btn--sm">{isLogin ? 'Crea account' : 'Accedi'}</Link>
      </header>
      <main className="auth">
        <section className="auth-art" aria-hidden="true">
          <Gem />
          <blockquote>Chi ti ama ti fa crescere.<br /><em>E viene ricompensato.</em></blockquote>
        </section>
        <section className="auth-form">
          <form onSubmit={submit}>
            <h1>{isLogin ? 'Bentornati.' : 'Attiva Biboost.'}</h1>
            <p className="sub">{isLogin ? 'Entra nella dashboard del tuo passaparola.' : `Piano ${({ starter: 'Starter', professional: 'Professional', allinone: 'All-in-One' })[params.get('piano')] || 'Professional'} · configura la tua prima campagna in 2 minuti.`}</p>
            {!isLogin && (
              <>
                <div className="field"><label htmlFor="a-name">Nome attività</label><input id="a-name" className="input" value={form.name} onChange={set('name')} required maxLength={80} autoComplete="organization" /></div>
                <div className="field"><label htmlFor="a-sector">Settore</label><input id="a-sector" className="input" value={form.sector} onChange={set('sector')} maxLength={60} placeholder="Es. centro estetico, palestra, assicurazioni" /></div>
              </>
            )}
            <div className="field"><label htmlFor="a-email">Email</label><input id="a-email" type="email" className="input" value={form.email} onChange={set('email')} required autoComplete="email" /></div>
            <div className="field"><label htmlFor="a-pw">Password</label><input id="a-pw" type="password" className="input" value={form.password} onChange={set('password')} required minLength={isLogin ? 1 : 8} autoComplete={isLogin ? 'current-password' : 'new-password'} /></div>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="btn btn--peach" disabled={busy}>{busy ? 'Attendi…' : isLogin ? 'Entra' : 'Crea account'}</button>
            {isLogin && (
              <div className="demo-hint">
                <span>Vuoi solo guardarti intorno? Demo personale di Beauty Star Center</span>
                <Link className="btn btn--sm" to="/demo">Apri la demo</Link>
              </div>
            )}
            <p className="alt">{isLogin ? 'Non hai un account? ' : 'Hai già un account? '}<Link to={isLogin ? '/registrati' : '/accedi'}>{isLogin ? 'Registrati' : 'Accedi'}</Link></p>
          </form>
        </section>
      </main>
    </div>
  );
}
