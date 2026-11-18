import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { NavLink, Routes, Route, useNavigate, Link } from 'react-router-dom';
import { api } from '../api.js';
import { Brand } from '../ui/Gem.jsx';
import { Overview, Ambassadors, Leads, Campaign, Content } from './Views.jsx';
import '../styles/app.css';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const NAV = [
  { to: '/app', end: true, label: 'Panoramica', icon: 'M3 13h8V3H3zm10 8h8V11h-8zM3 21h8v-6H3zm10-18v6h8V3z' },
  { to: '/app/prenotazioni', label: 'Prenotazioni', icon: 'M7 3v3M17 3v3M4 8h16M5 5h14v16H5z' },
  { to: '/app/ambassador', label: 'Ambassador', icon: 'M16 11a4 4 0 1 0-8 0M4 21a8 8 0 0 1 16 0' },
  { to: '/app/campagna', label: 'Campagna', icon: 'M4 12h4l10-6v12L8 12H4zM8 12v6' },
  { to: '/app/contenuti', label: 'Contenuti AI', icon: 'M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z' },
];

export default function App() {
  const nav = useNavigate();
  const [business, setBusiness] = useState(null);
  const [toast, setToast] = useState(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    api.get('/auth/me').then((r) => setBusiness(r.business)).catch(() => nav('/accedi', { replace: true }));
  }, [nav]);

  const notify = useCallback((text, kind = 'ok') => {
    setToast({ text, kind, id: Date.now() });
    setTimeout(() => setToast((t) => (t && Date.now() - t.id > 2500 ? null : t)), 2800);
  }, []);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  async function logout() {
    await api.post('/auth/logout');
    nav('/');
  }

  if (!business) return <div className="app-boot mono">Caricamento dashboard…</div>;

  return (
    <Ctx.Provider value={{ business, notify, refresh, version }}>
      <div className="app">
        <aside className="side">
          <Link to="/" className="side-brand"><Brand /></Link>
          <div className="side-biz">
            <span className="mono">PMI</span>
            <strong>{business.name}</strong>
            <span className="mono side-plan">{({ starter: 'Starter', professional: 'Professional', allinone: 'All-in-One' })[business.plan] || business.plan}</span>
          </div>
          <nav className="side-nav" aria-label="Dashboard">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end}>
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d={n.icon} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" /></svg>
                <span>{n.label}</span>
              </NavLink>
            ))}
          </nav>
          <button className="btn btn--sm side-out" onClick={logout}>Esci</button>
        </aside>
        <main className="main">
          <Routes>
            <Route index element={<Overview />} />
            <Route path="prenotazioni" element={<Leads />} />
            <Route path="ambassador" element={<Ambassadors />} />
            <Route path="campagna" element={<Campaign />} />
            <Route path="contenuti" element={<Content />} />
          </Routes>
        </main>
        {toast && <div key={toast.id} className={`toast toast--${toast.kind}`} role="status">{toast.text}</div>}
      </div>
    </Ctx.Provider>
  );
}
