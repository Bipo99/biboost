import { CountUp } from '../ui/Scramble.jsx';
import { usePageMeta } from '../ui/meta.js';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import '../styles/pages.css';

const PLAN = { starter: 'Starter', professional: 'Professional', allinone: 'All-in-One', investitore: 'Investitore' };
const when = (iso) => new Date(iso).toLocaleString('it-IT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

async function call(method, path, body) {
  const res = await fetch(`/api/admin${path}`, { method, credentials: 'same-origin', headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(data.error || `Errore ${res.status}`); e.status = res.status; throw e; }
  return data;
}

export default function Admin() {
  usePageMeta({ title: 'Admin', noindex: true });
  const [data, setData] = useState(null);
  const [state, setState] = useState('loading'); // loading | login | ready
  const [pw, setPw] = useState('');
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('open');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    try {
      const s = await call('GET', '/session');
      if (!s.authed) { setState('login'); if (!s.configured) setError('Pannello non configurato: imposta ADMIN_PASSWORD sul server'); return; }
      setData(await call('GET', '/overview')); setState('ready');
    } catch (e) { setState('login'); if (e.status !== 401) setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function login(e) {
    e.preventDefault();
    setError('');
    try { await call('POST', '/login', { password: pw }); setPw(''); await load(); }
    catch (err) { setError(err.message); }
  }
  async function toggle(r) {
    await call('POST', `/demo-requests/${r.id}/handled`, { handled: !r.handled });
    load();
  }
  async function resetDemo() {
    await call('POST', '/reset-demo');
    setMsg('Demo pubblica rigenerata');
    setTimeout(() => setMsg(''), 2500);
  }
  async function logout() { await call('POST', '/logout'); setData(null); setState('login'); }

  if (state === 'loading') return <div className="adm-boot">Caricamento…</div>;

  if (state === 'login') {
    return (
      <div className="adm-login">
        <form onSubmit={login}>
          <p className="adm-brand">BIBOOST · Admin</p>
          <h1>Pannello riservato</h1>
          <div className="field"><label htmlFor="adm-pw">Password</label><input id="adm-pw" type="password" className="input" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" required autoFocus /></div>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn btn--solid">Entra</button>
          <Link to="/" className="adm-back">Torna al sito</Link>
        </form>
      </div>
    );
  }

  const c = data.counts;
  const reqs = data.demo_requests.filter((r) => (filter === 'open' ? !r.handled : true));
  return (
    <div className="adm">
      <header className="adm-top">
        <p className="adm-brand">BIBOOST · Admin</p>
        <div className="adm-top-act">
          {msg && <span className="adm-msg" role="status">{msg}</span>}
          <button className="btn btn--sm" onClick={resetDemo}>Rigenera demo pubblica</button>
          <button className="btn btn--sm" onClick={logout}>Esci</button>
        </div>
      </header>

      <section className="adm-kpis" aria-label="Numeri">
        <div><b><CountUp value={c.demo_requests_open} duration={900} /></b><span>richieste da gestire <small>su {c.demo_requests}</small></span></div>
        <div><b><CountUp value={c.sandboxes_week} duration={900} /></b><span>demo aperte in 7 giorni <small>{c.sandboxes_live} attive ora</small></span></div>
        <div><b><CountUp value={c.customers} duration={900} /></b><span>account PMI registrati</span></div>
        <div><b><CountUp value={c.subscribed} duration={900} /></b><span>abbonamenti attivi</span></div>
      </section>

      <section className="adm-config" aria-label="Configurazione">
        <span className={data.config.email ? 'on' : 'off'}>Email {data.config.email ? 'attive' : 'non configurate'}</span>
        <span className={data.config.notify_email ? 'on' : 'off'}>Notifiche a te {data.config.notify_email ? 'attive' : 'senza indirizzo'}</span>
        <span className={data.config.stripe ? 'on' : 'off'}>Stripe {data.config.stripe ? (data.config.stripe_test ? 'in modalità test' : 'LIVE') : 'non configurato'}</span>
      </section>

      <section className="adm-sec">
        <header>
          <h2>Richieste demo</h2>
          <div className="adm-filter" role="group" aria-label="Filtro">
            <button className={filter === 'open' ? 'is-on' : ''} onClick={() => setFilter('open')}>Da gestire</button>
            <button className={filter === 'all' ? 'is-on' : ''} onClick={() => setFilter('all')}>Tutte</button>
            <a className="btn btn--sm" href="/api/admin/demo-requests.csv">Scarica CSV</a>
          </div>
        </header>
        {reqs.length === 0 ? (
          <p className="adm-empty">{filter === 'open' ? 'Nessuna richiesta in attesa. Quando qualcuno compila il form “Vediamoci” la trovi qui.' : 'Ancora nessuna richiesta.'}</p>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th>Quando</th><th>Contatto</th><th>Azienda</th><th>Interesse</th><th>Messaggio</th><th><span className="sr-only">Stato</span></th></tr></thead>
              <tbody>
                {reqs.map((r) => (
                  <tr key={r.id} className={r.handled ? 'is-done' : ''}>
                    <td className="nowrap">{when(r.created_at)}</td>
                    <td><b>{r.name}</b><br /><a href={`mailto:${r.email}`}>{r.email}</a>{r.phone && <><br /><a href={`tel:${r.phone}`}>{r.phone}</a></>}</td>
                    <td>{r.company || '—'}</td>
                    <td><span className={`adm-tag ${r.plan === 'investitore' ? 'is-inv' : ''}`}>{PLAN[r.plan] || '—'}</span></td>
                    <td className="adm-msgcell">{r.message || '—'}</td>
                    <td><button className="btn btn--sm" onClick={() => toggle(r)}>{r.handled ? 'Riapri' : 'Gestita'}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="adm-sec">
        <header><h2>Account PMI</h2></header>
        {data.customers.length === 0 ? (
          <p className="adm-empty">Nessun account registrato. Le demo personali dei visitatori non compaiono qui.</p>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th>Registrata</th><th>Attività</th><th>Piano</th><th>Abbonamento</th><th className="num">Ambassador</th><th className="num">Prenotazioni</th></tr></thead>
              <tbody>
                {data.customers.map((b) => (
                  <tr key={b.id}>
                    <td className="nowrap">{when(b.created_at)}</td>
                    <td><b>{b.name}</b><br /><a href={`mailto:${b.email}`}>{b.email}</a>{b.sector && <><br /><small>{b.sector}</small></>}</td>
                    <td>{PLAN[b.plan] || b.plan}</td>
                    <td><span className={`adm-tag ${b.subscription_status === 'active' ? 'is-ok' : ''}`}>{b.subscription_status === 'active' ? 'Attivo' : b.subscription_status === 'canceled' ? 'Disdetto' : 'Non attivo'}</span></td>
                    <td className="num">{b.ambassadors}</td>
                    <td className="num">{b.leads}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
