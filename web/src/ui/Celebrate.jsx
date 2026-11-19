// Festa allo sblocco: confronta badge e livello con quelli già visti su questo browser.
// Alla prima visita memorizza in silenzio; poi festeggia solo le novità.
import { useEffect, useState } from 'react';

const COLORS = ['#f25c4f', '#13254a', '#ffb4a8', '#3d5a99', '#f5c26b'];

export default function Celebrate({ ambassadorId, badges, level }) {
  const [news, setNews] = useState(null);

  useEffect(() => {
    const key = `bb_seen_${ambassadorId}`;
    const earned = badges.filter((b) => b.earned).map((b) => b.id);
    let seen = null;
    try { seen = JSON.parse(localStorage.getItem(key) || 'null'); } catch { /* storage non disponibile */ }
    try { localStorage.setItem(key, JSON.stringify({ badges: earned, level: level.index })); } catch { /* idem */ }
    if (!seen) return;
    const fresh = badges.filter((b) => b.earned && !seen.badges?.includes(b.id));
    const levelUp = level.index > (seen.level ?? 0);
    if (fresh.length || levelUp) setNews({ fresh, levelUp });
  }, [ambassadorId, badges, level]);

  useEffect(() => {
    if (!news) return;
    const onKey = (e) => { if (e.key === 'Escape') setNews(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [news]);

  if (!news) return null;
  const title = news.levelUp ? `Sei salito a ${level.name}!` : news.fresh.length > 1 ? `${news.fresh.length} nuovi badge!` : 'Nuovo badge!';

  return (
    <div className="celebrate" role="dialog" aria-modal="true" aria-labelledby="cel-t" onClick={() => setNews(null)}>
      <div className="confetti" aria-hidden="true">
        {Array.from({ length: 36 }, (_, i) => (
          <i key={i} style={{ '--x': `${(i * 37) % 100}%`, '--d': `${(i % 9) * 70}ms`, '--r': `${(i * 53) % 360}deg`, background: COLORS[i % COLORS.length] }} />
        ))}
      </div>
      <div className="celebrate-card" onClick={(e) => e.stopPropagation()}>
        <h2 id="cel-t">{title}</h2>
        {news.fresh.length > 0 && (
          <ul>{news.fresh.map((b) => <li key={b.id}><b>{b.name}</b><span>{b.desc}</span></li>)}</ul>
        )}
        <button className="btn btn--peach" onClick={() => setNews(null)} autoFocus>Grande!</button>
      </div>
    </div>
  );
}
