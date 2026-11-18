// Rete social vettoriale leggera (pagine senza WebGL): la tua attività al centro, i clienti attorno,
// le connessioni che pulsano. Stesso linguaggio del mondo 3D della home.
const NODES = [
  [100, 28, '#f2a48c'], [158, 52, '#8cc9d3'], [176, 112, '#b7a6e0'], [144, 166, '#9fd7b4'],
  [84, 178, '#f3cf8a'], [32, 146, '#9ab8e8'], [24, 84, '#e8a7c3'], [58, 40, '#8cc9d3'],
];
const FAR = [[186, 24], [196, 176], [12, 190], [6, 20], [120, 196], [196, 72]];

function arc(x, y) {
  // arco leggermente incurvato verso l'esterno
  const mx = (100 + x) / 2, my = (100 + y) / 2;
  const nx = mx - 100, ny = my - 100;
  return `M100 100 Q${mx + nx * 0.25 - ny * 0.18} ${my + ny * 0.25 + nx * 0.18} ${x} ${y}`;
}

export function Gem({ className = 'gem' }) {
  return (
    <svg className={`${className} net-art`} viewBox="0 0 200 200" aria-hidden="true">
      <g className="net-spin">
        {FAR.map(([x, y], i) => {
          const [nx, ny] = NODES[(i * 3) % NODES.length];
          return <line key={`f${i}`} x1={nx} y1={ny} x2={x} y2={y} stroke="#237683" strokeOpacity="0.18" strokeWidth="0.6" />;
        })}
        {NODES.map(([x, y], i) => (
          <path key={`a${i}`} d={arc(x, y)} fill="none" stroke={i % 3 === 0 ? '#cf5d3b' : '#237683'} strokeOpacity={i % 3 === 0 ? 0.6 : 0.3} strokeWidth="0.8" className={i % 3 === 0 ? 'net-flow' : ''} />
        ))}
        {FAR.map(([x, y], i) => <circle key={`c${i}`} cx={x} cy={y} r="3" fill="#8cc9d3" opacity="0.55" />)}
        {NODES.map(([x, y, c], i) => (
          <g key={`n${i}`} transform={`translate(${x} ${y})`}>
            {i % 3 === 0 && <circle r="11" fill="none" stroke="#cf5d3b" strokeWidth="1.2" opacity="0.7" />}
            <circle r="8.5" fill={c} />
            <circle cy="-2.2" r="2.6" fill="#fff" />
            <path d="M-4.6 4.6a4.6 3.8 0 0 1 9.2 0" fill="#fff" />
          </g>
        ))}
      </g>
      <circle cx="100" cy="100" r="30" fill="#fff" fillOpacity="0.55" stroke="#237683" strokeOpacity="0.25" />
      <circle cx="100" cy="100" r="19" fill="#cf5d3b" />
      <path d="M90 93h20v4H90zM91.5 97.5h17v9h-17z" fill="#fff" />
      <rect x="98" y="100.5" width="4" height="6" fill="#cf5d3b" />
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
