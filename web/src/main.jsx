import React, { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import './styles/base.css';
const Home = lazy(() => import('./pages/Home.jsx'));

// Le pagine si caricano solo quando servono (la home resta leggera)
const pages = import.meta.glob('./pages/{Auth,Referral,Ambassador}.jsx');
const apps = import.meta.glob('./app/App.jsx');
const page = (loader) => (loader ? lazy(loader) : null);

const Auth = page(pages['./pages/Auth.jsx']);
const Referral = page(pages['./pages/Referral.jsx']);
const Ambassador = page(pages['./pages/Ambassador.jsx']);
const Dashboard = page(apps['./app/App.jsx']);

function NotFound() {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', textAlign: 'center', padding: 24 }}>
      <div>
        <p className="mono" style={{ color: 'var(--peach)' }}>[ 404 ]</p>
        <h1 style={{ fontFamily: 'var(--display)', fontWeight: 400, fontSize: 56, margin: '12px 0 24px' }}>Qui c’è solo ghiaccio.</h1>
        <Link to="/" className="btn">Torna a Biboost</Link>
      </div>
    </div>
  );
}

const el = (C, props) => (C ? <C {...props} /> : <NotFound />);

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Suspense fallback={<div className="mono" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>Biboost…</div>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/accedi" element={el(Auth, { mode: 'login' })} />
          <Route path="/registrati" element={el(Auth, { mode: 'register' })} />
          <Route path="/app/*" element={el(Dashboard)} />
          <Route path="/r/:slug/:code" element={el(Referral)} />
          <Route path="/a/:token" element={el(Ambassador)} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  </React.StrictMode>,
);
