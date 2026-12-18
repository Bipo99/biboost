import React, { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import './styles/base.css';
import { usePageMeta } from './ui/meta.js';
import PageFx from './ui/PageFx.jsx';

// Dopo un nuovo deploy una scheda già aperta può chiedere pezzi della versione precedente:
// invece dello schermo bianco ricarica una volta la pagina (al massimo ogni 30 secondi).
window.addEventListener('vite:preloadError', (e) => {
  try {
    const last = Number(sessionStorage.getItem('bb-reload') || 0);
    if (Date.now() - last < 30_000) return;
    sessionStorage.setItem('bb-reload', String(Date.now()));
  } catch { /* storage non disponibile: ricarica comunque */ }
  e.preventDefault();
  window.location.reload();
});

const Home = lazy(() => import('./pages/Home.jsx'));

// Le pagine si caricano solo quando servono (la home resta leggera)
const pages = import.meta.glob('./pages/{Auth,Referral,Ambassador,Demo,Admin}.jsx');
const cliente = () => import('./pages/Cliente.jsx');
const apps = import.meta.glob('./app/App.jsx');
const page = (loader) => (loader ? lazy(loader) : null);

const Auth = page(pages['./pages/Auth.jsx']);
const Referral = page(pages['./pages/Referral.jsx']);
const Ambassador = page(pages['./pages/Ambassador.jsx']);
const Demo = page(pages['./pages/Demo.jsx']);
const Admin = page(pages['./pages/Admin.jsx']);
const Dashboard = page(apps['./app/App.jsx']);
const ClienteAuth = lazy(() => cliente().then((m) => ({ default: m.ClienteAuth })));
const ClienteReset = lazy(() => cliente().then((m) => ({ default: m.ClienteReset })));
const ClienteHome = lazy(() => cliente().then((m) => ({ default: m.ClienteHome })));
const ClienteBoard = lazy(() => cliente().then((m) => ({ default: m.ClienteBoard })));

function NotFound() {
  usePageMeta({ title: 'Pagina non trovata', noindex: true });
  return (
    <main className="nf">
      <p className="nf-code" aria-hidden="true">404</p>
      <h1>Questa pagina non esiste.</h1>
      <p>Forse il link è vecchio o c’è un errore di battitura. Il passaparola, però, funziona ancora.</p>
      <div className="nf-actions">
        <Link to="/" className="btn btn--peach">Torna a Biboost</Link>
        <Link to="/demo" className="btn nf-ghost">Prova la demo</Link>
      </div>
    </main>
  );
}

// Caricamento: sulla home la stessa griglia navy del primo fotogramma, altrove un fondo neve neutro
function Boot() {
  const { pathname } = useLocation();
  if (pathname !== '/') return <div className="boot boot--light" role="status"><span className="sr-only">Caricamento…</span></div>;
  return (
    <div className="boot" role="status">
      <span className="sr-only">Caricamento…</span>
      <div className="shell-tiles" aria-hidden="true">{Array.from({ length: 48 }, (_, i) => <i key={i} />)}</div>
    </div>
  );
}

const el = (C, props) => (C ? <C {...props} /> : <NotFound />);

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <PageFx />
      <Suspense fallback={<Boot />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/accedi" element={el(Auth, { mode: 'login' })} />
          <Route path="/registrati" element={el(Auth, { mode: 'register' })} />
          <Route path="/app/*" element={el(Dashboard)} />
          <Route path="/demo" element={el(Demo)} />
          <Route path="/admin" element={el(Admin)} />
          <Route path="/r/:slug/:code" element={el(Referral)} />
          <Route path="/a/:token" element={el(Ambassador)} />
          <Route path="/cliente" element={<ClienteHome />} />
          <Route path="/cliente/accedi" element={<ClienteAuth mode="login" />} />
          <Route path="/cliente/registrati" element={<ClienteAuth mode="register" />} />
          <Route path="/cliente/reset" element={<ClienteReset />} />
          <Route path="/cliente/:slug" element={<ClienteBoard />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  </React.StrictMode>,
);
