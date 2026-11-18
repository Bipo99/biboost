// Cristallo vettoriale leggero (per pagine senza WebGL)
export function Gem({ className = 'gem' }) {
  return (
    <svg className={className} viewBox="0 0 200 200" aria-hidden="true">
      <defs>
        <radialGradient id="gcore" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#ffd9cc" />
          <stop offset="0.35" stopColor="#f19c82" />
          <stop offset="1" stopColor="#f19c82" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="gface" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e4f4f6" stopOpacity="0.22" />
          <stop offset="1" stopColor="#8fd3de" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <circle cx="100" cy="100" r="42" fill="url(#gcore)" />
      <g fill="url(#gface)" stroke="#e4f4f6" strokeOpacity="0.45" strokeWidth="0.6">
        <path d="M100 18 166 62 150 150 50 150 34 62Z" />
        <path d="M100 18 128 92 166 62M100 18 72 92 34 62M72 92h56l22 58M72 92 50 150M128 92 100 182 72 92M50 150l50 32 50-32" fill="none" />
      </g>
      <circle cx="100" cy="100" r="86" fill="none" stroke="#8fd3de" strokeOpacity="0.12" strokeDasharray="2 6" />
    </svg>
  );
}

export function Brand() {
  return (
    <>
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5 22 8l-3.8 12.5H5.8L2 8z" fill="none" stroke="currentColor" strokeWidth="1.2" /><circle cx="12" cy="12" r="2.6" fill="var(--peach)" /></svg>
      <span>BIBOOST</span>
    </>
  );
}
