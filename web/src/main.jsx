import React from 'react';
import { createRoot } from 'react-dom/client';

function Boot() {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#050b0d', color: '#dfeff2', fontFamily: 'JetBrains Mono, monospace', letterSpacing: '.2em', fontSize: 12 }}>
      BIBOOST // INIZIALIZZAZIONE…
    </div>
  );
}
createRoot(document.getElementById('root')).render(<Boot />);
