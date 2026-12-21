import { useEffect, useMemo, useRef, useState } from 'react';
import { FORMATS, LAYOUTS, PALETTES, ART_THEMES, renderGraphic, fontsReady, downloadCanvas, createArtwork } from './graphics.js';
import { listImages, saveImage, deleteImage, downscale, blobToImage, canvasToBlob } from './imageStore.js';
import { Link } from 'react-router-dom';
import { api, euro, dateIt } from '../api.js';
import { useApp } from './App.jsx';
import { TrendChart, Funnel, HealthRings, KpiSpark } from './Charts.jsx';
import { CountUp } from '../ui/Scramble.jsx';

function useData(path) {
  const { version } = useApp();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    api.get(path).then((d) => alive && setData(d)).catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, [path, version]);
  return { data, error, setData };
}

function Head({ k, title, children }) {
  return (
    <header className="view-head">
      <div>
        <h1>{title}</h1>
        <p className="view-sub">{k.replace(/^\[\s*|\s*\]$/g, '')}</p>
      </div>
      <div className="view-actions">{children}</div>
    </header>
  );
}

const Loading = () => <p className="mono muted" aria-live="polite">Caricamento…</p>;

// ── Panoramica ─────────────────────────────────────────────────────────
export function Overview() {
  const { business } = useApp();
  const { data: s } = useData('/stats');
  if (!s) return <Loading />;
  return (
    <div className="overview">
      <Head k="Panoramica · ultimi 30 giorni" title={`Ciao, ${business.name}.`}>
        {s.pending > 0 && <Link to="/app/prenotazioni" className="btn btn--sm btn--peach">{s.pending} da confermare</Link>}
      </Head>
      <section className="kpi-row">
        <div className="kpi"><span className="mono">Nuovi clienti</span><strong><CountUp value={s.conversions} /></strong><small>{(s.conversion_rate * 100).toFixed(1)}% dei click</small><KpiSpark series={s.series} k="conversions" kind="bar" color="#f25c4f" /></div>
        <div className="kpi kpi--warm"><span className="mono">CAC reale</span><strong><CountUp value={s.cac_cents} format={euro} /></strong><small>premio + sconto · vs ~€100 pubblicità</small></div>
        <div className="kpi"><span className="mono">Click sui link</span><strong><CountUp value={s.clicks} /></strong><small>{s.leads} prenotazioni</small><KpiSpark series={s.series} k="clicks" /></div>
        <div className="kpi"><span className="mono">Incasso da passaparola</span><strong><CountUp value={s.revenue_cents} format={euro} /></strong><small>primi trattamenti pagati</small></div>
      </section>
      <section className="panel-c">
        <h2 className="mono">Andamento</h2>
        <TrendChart series={s.series} />
      </section>
      <section className="grid-2">
        <div className="panel-c">
          <h2 className="mono">Imbuto</h2>
          <Funnel clicks={s.clicks} leads={s.leads} conversions={s.conversions} />
        </div>
        <div className="panel-c">
          <h2 className="mono">Salute del programma</h2>
          <HealthRings active={s.active_ambassadors} total={s.ambassadors} credits={s.credits_cents} redeemed={s.redeemed_cents} />
          <p className="muted bk-note">{euro(s.credits_cents)} di crediti erogati, {euro(s.redeemed_cents)} già spesi in negozio.</p>
        </div>
      </section>
      <section className="panel-c">
        <div className="panel-h"><h2 className="mono">Top Ambassador</h2><Link to="/app/ambassador" className="link mono">Tutti →</Link></div>
        <table className="table">
          <thead><tr><th>Nome</th><th>Livello</th><th className="num">Click</th><th className="num">Clienti</th><th className="num">Credito</th></tr></thead>
          <tbody>
            {s.top.map((a) => (
              <tr key={a.id}><td>{a.name}</td><td><span className={`lvl lvl--${a.level.toLowerCase()}`}>{a.level}</span></td><td className="num">{a.clicks}</td><td className="num">{a.conversions}</td><td className="num">{euro(a.balance_cents)}</td></tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

// ── Prenotazioni (lead) ────────────────────────────────────────────────
export function Leads() {
  const { notify, refresh } = useApp();
  const [filter, setFilter] = useState('pending');
  const { data } = useData(`/leads${filter === 'all' ? '' : `?status=${filter}`}`);
  const [amounts, setAmounts] = useState({});
  const [busy, setBusy] = useState(null);

  async function act(lead, action) {
    setBusy(lead.id);
    try {
      if (action === 'convert') {
        const eur = parseFloat(String(amounts[lead.id] ?? '').replace(',', '.'));
        const r = await api.post(`/leads/${lead.id}/convert`, Number.isFinite(eur) ? { amount_cents: Math.round(eur * 100) } : {});
        notify(`Pagamento confermato · ${euro(r.credited_cents)} accreditati a ${lead.ambassador_name}`);
      } else {
        await api.post(`/leads/${lead.id}/reject`);
        notify('Prenotazione archiviata', 'info');
      }
      refresh();
    } catch (e) {
      notify(e.message, 'bad');
    } finally {
      setBusy(null);
    }
  }

  const tabs = [['pending', 'Da confermare'], ['converted', 'Clienti'], ['rejected', 'Archiviate'], ['all', 'Tutte']];
  return (
    <>
      <Head k="Prenotazioni arrivate dai link degli Ambassador" title="Chi è arrivato dal passaparola" />
      <div className="tabs" role="tablist">
        {tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={filter === k} className={filter === k ? 'is-on' : ''} onClick={() => setFilter(k)}>{l}</button>)}
      </div>
      <p className="muted hint">La ricompensa all’Ambassador scatta solo quando confermi il pagamento del primo servizio.</p>
      {!data ? <Loading /> : data.length === 0 ? (
        <div className="empty">Nessuna prenotazione qui. Condividi i link degli Ambassador per riceverne.</div>
      ) : (
        <div className="leads">
          {data.map((l) => (
            <article key={l.id} className={`lrow lrow--${l.status}`}>
              <div className="lrow-main">
                <strong>{l.name}</strong>
                <span className="muted">{l.service || 'Servizio da definire'}</span>
                <span className="mono lrow-meta">{dateIt(l.created_at)} · {l.phone || l.email} · da <b>{l.ambassador_name}</b></span>
              </div>
              {l.status === 'pending' ? (
                <div className="lrow-act">
                  <label className="sr-only" htmlFor={`amt-${l.id}`}>Importo pagato in euro</label>
                  <input id={`amt-${l.id}`} className="input input--sm" inputMode="decimal" placeholder="€ pagato" value={amounts[l.id] ?? ''} onChange={(e) => setAmounts((a) => ({ ...a, [l.id]: e.target.value }))} />
                  <button className="btn btn--sm btn--peach" disabled={busy === l.id} onClick={() => act(l, 'convert')}>Conferma pagamento</button>
                  <button className="btn btn--sm" disabled={busy === l.id} onClick={() => act(l, 'reject')}>Archivia</button>
                </div>
              ) : (
                <span className={`status status--${l.status}`}>{l.status === 'converted' ? `Cliente · ${l.amount_cents ? euro(l.amount_cents) : ''}` : 'Archiviata'}</span>
              )}
            </article>
          ))}
        </div>
      )}
    </>
  );
}

// ── Ambassador ─────────────────────────────────────────────────────────
export function Ambassadors() {
  const { business, notify, refresh } = useApp();
  const { data } = useData('/ambassadors');
  const [q, setQ] = useState('');
  const [form, setForm] = useState({ name: '', email: '', phone: '' });
  const [adding, setAdding] = useState(false);
  const [redeem, setRedeem] = useState(null);

  const [shown, setShown] = useState(25);
  const all = useMemo(() => (data || []).filter((a) => a.name.toLowerCase().includes(q.toLowerCase()) || a.code.includes(q.toLowerCase())), [data, q]);
  const list = all.slice(0, shown);
  useEffect(() => setShown(25), [q]);

  async function add(e) {
    e.preventDefault();
    try {
      const a = await api.post('/ambassadors', form);
      setForm({ name: '', email: '', phone: '' });
      setAdding(false);
      notify(`${a.name} attivato · link /r/${business.slug}/${a.code}`);
      refresh();
    } catch (err) { notify(err.message, 'bad'); }
  }

  async function doRedeem(e) {
    e.preventDefault();
    const eur = parseFloat(String(redeem.amount).replace(',', '.'));
    try {
      await api.post(`/ambassadors/${redeem.a.id}/redeem`, { amount_cents: Math.round(eur * 100) });
      notify(`${euro(eur * 100)} scalati dal credito di ${redeem.a.name}`);
      setRedeem(null);
      refresh();
    } catch (err) { notify(err.message, 'bad'); }
  }

  const copy = (a) => navigator.clipboard?.writeText(`${location.origin}/r/${business.slug}/${a.code}`).then(() => notify('Link copiato'));
  async function resetLink(a) {
    try {
      const { url } = await api.post(`/ambassadors/${a.id}/reset-link`);
      await navigator.clipboard?.writeText(url).catch(() => {});
      notify(`Link per la nuova password di ${a.name} copiato: mandalo al cliente (vale 2 ore)`);
    } catch (err) { notify(err.message, 'bad'); }
  }

  return (
    <>
      <Head k="I clienti fedeli che hanno un link personale" title={`${data ? data.length : '…'} clienti che ti consigliano`}>
        <button className="btn btn--sm btn--peach" onClick={() => setAdding((v) => !v)}>{adding ? 'Chiudi' : '+ Nuovo Ambassador'}</button>
      </Head>
      {adding && (
        <form className="panel-c add-form" onSubmit={add}>
          <div className="field"><label htmlFor="n-name">Nome e cognome</label><input id="n-name" className="input" required maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="field"><label htmlFor="n-email">Email</label><input id="n-email" type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div className="field"><label htmlFor="n-phone">Telefono</label><input id="n-phone" className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <button className="btn btn--solid">Crea link personale</button>
        </form>
      )}
      {redeem && (
        <form className="panel-c add-form" onSubmit={doRedeem}>
          <p style={{ margin: 0, alignSelf: 'center' }}>Usa credito di <b>{redeem.a.name}</b> (disponibile {euro(redeem.a.balance_cents)})</p>
          <div className="field"><label htmlFor="r-amt">Importo €</label><input id="r-amt" className="input" inputMode="decimal" required autoFocus value={redeem.amount} onChange={(e) => setRedeem({ ...redeem, amount: e.target.value })} /></div>
          <button className="btn btn--solid">Scala credito</button>
          <button type="button" className="btn" onClick={() => setRedeem(null)}>Annulla</button>
        </form>
      )}
      <div className="toolbar">
        <label className="sr-only" htmlFor="amb-q">Cerca</label>
        <input id="amb-q" className="input input--sm" placeholder="Cerca per nome o codice" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {!data ? <Loading /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Nome</th><th>Link</th><th>Livello</th><th className="num">Click</th><th className="num">Prenot.</th><th className="num">Clienti</th><th className="num">Credito</th><th /></tr></thead>
            <tbody>
              {list.map((a) => (
                <tr key={a.id}>
                  <td>{a.name}{a.has_account ? <span className="acc-dot" title="Ha l’accesso all’area clienti">accesso</span> : null}</td>
                  <td><button className="code" onClick={() => copy(a)} title="Copia link">/{a.code}</button></td>
                  <td><span className={`lvl lvl--${a.level.toLowerCase()}`}>{a.level}</span></td>
                  <td className="num">{a.clicks}</td>
                  <td className="num">{a.leads}</td>
                  <td className="num">{a.conversions}</td>
                  <td className="num">{euro(a.balance_cents)}</td>
                  <td className="row-act">
                    <a className="link mono" href={`/a/${a.token}`} target="_blank" rel="noreferrer">Portale</a>
                    {a.balance_cents > 0 && <button className="link mono" onClick={() => setRedeem({ a, amount: (a.balance_cents / 100).toString() })}>Usa credito</button>}
                    {a.has_account ? <button className="link mono" onClick={() => resetLink(a)}>Link password</button> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {all.length === 0 && <p className="muted table-empty">Nessun Ambassador trovato per “{q}”.</p>}
          {all.length > shown && (
            <div className="table-more">
              <span className="muted">{shown} di {all.length}</span>
              <button className="btn btn--sm" onClick={() => setShown((n) => n + 25)}>Mostra altri 25</button>
            </div>
          )}
        </div>
      )}
    </>
  );
}

// ── Campagna ───────────────────────────────────────────────────────────
export function Campaign() {
  const { business, notify } = useApp();
  const { data, setData } = useData('/campaign');
  const [saving, setSaving] = useState(false);
  if (!data) return <Loading />;

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    try {
      setData(await api.put('/campaign', { reward_cents: data.reward_cents, discount_pct: data.discount_pct, headline: data.headline, leaderboard_on: data.leaderboard_on ? 1 : 0, monthly_prize: data.monthly_prize || '' }));
      notify('Campagna aggiornata');
    } catch (err) { notify(err.message, 'bad'); } finally { setSaving(false); }
  }

  return (
    <>
      <Head k="Le regole del tuo passaparola" title="Chi consiglia guadagna. Chi arriva risparmia." />
      <form className="grid-2" onSubmit={save}>
        <div className="panel-c campaign">
          <div className="field">
            <label htmlFor="c-reward">Credito all’Ambassador per ogni nuovo cliente</label>
            <div className="range-row">
              <input id="c-reward" type="range" min="500" max="10000" step="500" value={data.reward_cents} onChange={(e) => setData({ ...data, reward_cents: +e.target.value })} />
              <output className="range-val">{euro(data.reward_cents)}</output>
            </div>
          </div>
          <div className="field">
            <label htmlFor="c-disc">Sconto per l’amico sul primo servizio</label>
            <div className="range-row">
              <input id="c-disc" type="range" min="0" max="50" step="5" value={data.discount_pct} onChange={(e) => setData({ ...data, discount_pct: +e.target.value })} />
              <output className="range-val">{data.discount_pct}%</output>
            </div>
          </div>
          <div className="field">
            <label htmlFor="c-head">Titolo della landing</label>
            <input id="c-head" className="input" maxLength={140} value={data.headline || ''} onChange={(e) => setData({ ...data, headline: e.target.value })} />
          </div>
          <fieldset className="game-set">
            <legend>Gioco per i clienti</legend>
            <label className="switch">
              <input type="checkbox" checked={Boolean(data.leaderboard_on)} onChange={(e) => setData({ ...data, leaderboard_on: e.target.checked ? 1 : 0 })} />
              <span>Classifica del mese visibile ai tuoi ambassador <small>Mostra solo nome e iniziale del cognome</small></span>
            </label>
            <div className="field">
              <label htmlFor="c-prize">Premio per il primo del mese</label>
              <input id="c-prize" className="input" maxLength={120} placeholder="Es. trattamento viso in omaggio" value={data.monthly_prize || ''} onChange={(e) => setData({ ...data, monthly_prize: e.target.value })} />
            </div>
            <div className="field">
              <span className="label-like">Link d’iscrizione per i tuoi clienti</span>
              <div className="linkbox linkbox--sm">
                <code>{`${location.host}/cliente/registrati?join=${business.slug}`}</code>
                <button type="button" className="btn btn--sm" onClick={() => navigator.clipboard?.writeText(`${location.origin}/cliente/registrati?join=${business.slug}`).then(() => notify('Link d’iscrizione copiato'))}>Copia</button>
              </div>
              <small className="hint">Mettilo in un QR alla cassa o mandalo su WhatsApp: chi si iscrive diventa ambassador e ha il suo tabellone.</small>
            </div>
          </fieldset>
          <div className="rule"><span className="mono">Regola</span> La ricompensa scatta solo al pagamento del primo servizio del cliente acquisito.</div>
          <button className="btn btn--peach" disabled={saving}>{saving ? 'Salvataggio…' : 'Salva campagna'}</button>
        </div>
        <div className="panel-c preview">
          <h2 className="mono">Anteprima e simulazione</h2>
          <div className="sim">
            <p>Con <b>25</b> nuovi clienti al mese spendi <b className="warm">{euro(data.reward_cents * 25)}</b> in crediti interni, spendibili solo da te.</p>
            <p className="muted">Con pubblicità tradizionale (CAC ~€100): <s>{euro(25 * 10000)}</s></p>
          </div>
          <div className="mini-landing">
            <span className="mono">{business.name}</span>
            <strong>Maria ti ha fatto un regalo.</strong>
            <span>{data.headline}</span>
            <em>−{data.discount_pct}% sul primo servizio</em>
          </div>
          {business.demo_kind
            ? <a className="link mono" href={`/r/${business.slug}/mariarossi78`} target="_blank" rel="noreferrer">Apri la landing reale ↗</a>
            : <Link className="link mono" to="/app/ambassador">Crea un Ambassador per avere il primo link →</Link>}
        </div>
      </form>
    </>
  );
}

// ── Contenuti AI: testo + grafica ─────────────────────────────────────
// Perché l'AI non ha risposto: messaggi per chi usa la dashboard
const AI_REASONS = {
  not_configured: 'AI non attiva sul server: imposta ANTHROPIC_API_KEY oppure togli AI_FREE=off per usare quella gratuita.',
  free_limit: 'AI gratuita: richieste troppo ravvicinate (circa una ogni 45 secondi), riprova tra poco.',
  timeout: 'L’AI gratuita ci sta mettendo troppo: riprova tra poco.',
  auth: 'La chiave Anthropic sul server non è valida o è scaduta.',
  permission: 'La chiave Anthropic non ha accesso a questo modello.',
  rate_limit: 'Troppe richieste all’AI in poco tempo: riprova tra un minuto.',
  network: 'Il server non riesce a raggiungere l’AI: controlla la connessione.',
  refusal: 'L’AI ha declinato questa richiesta: prova a riformularla.',
  bad_request: 'Richiesta non accettata dall’AI.',
  api_error: 'L’AI non è disponibile in questo momento: riprova tra poco.',
  error: 'Qualcosa è andato storto con l’AI: riprova.',
};

/** Porta l'immagine dell'AI (SVG di Claude o foto del motore gratuito) in un canvas quadrato */
function aiToCanvas(r) {
  return r.image ? srcToCanvas(r.image, 1024) : srcToCanvas(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(r.svg)}`, 1600);
}
function srcToCanvas(src, size) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = size; c.height = size;
      c.getContext('2d').drawImage(img, 0, 0, size, size);
      resolve(c);
    };
    img.onerror = () => reject(new Error('Immagine AI non leggibile'));
    img.src = src;
  });
}

export function Content() {
  const { notify, business } = useApp();
  const [form, setForm] = useState({ topic: 'trattamento viso illuminante per l’inverno', channel: 'instagram', tone: 'caldo' });
  const [out, setOut] = useState(null);
  const [busy, setBusy] = useState(false);
  const [gfx, setGfx] = useState({ format: 'post', layout: 'bollino', palette: 'caldo' });
  const [copy, setCopy] = useState(null);
  const [photo, setPhoto] = useState(null);
  const canvasRef = useRef(null);
  const [ready, setReady] = useState(false);
  // Immagine: nessuna, caricata dalla libreria o creata dal generatore
  const [imgMode, setImgMode] = useState('none');
  const [library, setLibrary] = useState([]);
  const [picked, setPicked] = useState(null);
  const [art, setArt] = useState({ theme: 'onde', seed: 1, palette: null });
  const [dragging, setDragging] = useState(false);
  // Immagine AI (illustrazione SVG disegnata da Claude)
  const [aiOn, setAiOn] = useState(null);
  const [aiProv, setAiProv] = useState(null);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiImg, setAiImg] = useState(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiErr, setAiErr] = useState('');
  useEffect(() => { api.get('/content/status').then((r) => { setAiOn(r.ai); setAiProv(r.provider); }).catch(() => setAiOn(false)); }, []);
  const owner = business.slug;

  useEffect(() => { fontsReady().then(() => setReady(true)); }, []);
  const refreshLibrary = async () => {
    const rows = await listImages(owner);
    setLibrary((old) => { old.forEach((r) => URL.revokeObjectURL(r.url)); return rows.map((r) => ({ ...r, url: URL.createObjectURL(r.blob) })); });
  };
  useEffect(() => { refreshLibrary(); }, [owner]);
  // Illustrazione generata: segue il tema, il seme e (se non scelto) i colori della grafica
  useEffect(() => {
    if (imgMode !== 'create') return;
    setPhoto(createArtwork(art.theme, art.palette || gfx.palette, art.seed));
  }, [imgMode, art, gfx.palette]);

  async function addFiles(files) {
    const list = [...files].filter((f) => f.type.startsWith('image/'));
    if (!list.length) { notify('Scegli un’immagine (JPG, PNG o WebP)', 'bad'); return; }
    let last = null;
    for (const file of list) {
      try {
        const blob = await downscale(file);
        last = { id: await saveImage(owner, blob, file.name), blob };
      } catch { notify(`Non riesco a leggere ${file.name}`, 'bad'); }
    }
    await refreshLibrary();
    if (last) { setImgMode('upload'); setPicked(last.id); setPhoto(await blobToImage(last.blob)); notify(list.length > 1 ? `${list.length} immagini aggiunte` : 'Immagine aggiunta'); }
  }
  async function useLibrary(item) { setPicked(item.id); setImgMode('upload'); setPhoto(await blobToImage(item.blob)); }
  async function removeLibrary(item) {
    await deleteImage(item.id);
    if (picked === item.id) { setPicked(null); setPhoto(null); }
    refreshLibrary();
  }
  async function saveArt() {
    await saveImage(owner, await canvasToBlob(photo), `illustrazione-${art.theme}`);
    await refreshLibrary();
    notify('Illustrazione salvata nelle tue immagini');
  }
  function setMode(m) {
    setImgMode(m);
    if (m === 'none') setPhoto(null);
    if (m === 'ai') { setPhoto(aiImg?.canvas || null); if (!aiPrompt) setAiPrompt(form.topic); }
    if (m === 'upload') { const it = library.find((r) => r.id === picked) || library[0]; if (it) useLibrary(it); else setPhoto(null); }
  }
  async function drawAi() {
    setAiBusy(true); setAiErr('');
    try {
      const r = await api.post('/content/image', { prompt: aiPrompt || form.topic, palette: gfx.palette });
      if (r.source !== 'ai') { setAiErr(AI_REASONS[r.reason] || AI_REASONS.error); return; }
      const canvas = await aiToCanvas(r);
      setAiImg({ canvas, alt: r.alt });
      setPhoto(canvas);
      notify('Illustrazione AI pronta');
    } catch (err) { setAiErr(err.message); } finally { setAiBusy(false); }
  }
  async function saveAi() {
    await saveImage(owner, await canvasToBlob(aiImg.canvas), `ai-${(aiPrompt || 'illustrazione').slice(0, 30)}`);
    await refreshLibrary();
    notify('Illustrazione AI salvata nelle tue immagini');
  }
  const onDrop = (e) => { e.preventDefault(); setDragging(false); if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files); };
  // Ridisegna la grafica a ogni modifica
  useEffect(() => {
    if (!ready || !copy || !canvasRef.current) return;
    renderGraphic(canvasRef.current, {
      ...gfx, graphic: copy, photo, business: business.name,
      link: `${window.location.host}/r/${business.slug}`,
    });
  }, [ready, copy, gfx, photo, business]);

  async function gen(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api.post('/content/generate', form);
      setOut(r);
      setCopy(r.graphic);
      setGfx((g) => ({ ...g, palette: r.graphic.mood || g.palette, format: form.channel === 'facebook' ? 'facebook' : g.format === 'facebook' ? 'post' : g.format }));
    } catch (err) { notify(err.message, 'bad'); } finally { setBusy(false); }
  }


  const full = out ? [out.text, out.hashtags?.length && !out.text.includes(out.hashtags[0]) ? out.hashtags.join(' ') : ''].filter(Boolean).join('\n\n') : '';
  const fileName = `${business.slug}-${gfx.format}-${gfx.layout}.png`;

  return (
    <>
      <Head k="Testo e grafica pronti da pubblicare, con le regole della tua campagna" title="Contenuti AI" />
      <div className="grid-2">
        <form className="panel-c campaign" onSubmit={gen}>
          <div className="field"><label htmlFor="g-topic">Argomento</label><input id="g-topic" className="input" required maxLength={140} value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} /></div>
          <div className="field"><span className="label mono">Canale</span>
            <div className="chips">{['instagram', 'facebook', 'whatsapp', 'blog', 'newsletter'].map((c) => <button type="button" key={c} className={form.channel === c ? 'is-on' : ''} onClick={() => setForm({ ...form, channel: c })}>{c}</button>)}</div>
          </div>
          <div className="field"><span className="label mono">Tono</span>
            <div className="chips">{['caldo', 'professionale', 'ironico'].map((c) => <button type="button" key={c} className={form.tone === c ? 'is-on' : ''} onClick={() => setForm({ ...form, tone: c })}>{c}</button>)}</div>
          </div>
          <button className="btn btn--peach" disabled={busy}>{busy ? 'Scrivo testo e grafica…' : out ? 'Genera di nuovo' : 'Genera post e grafica'}</button>
          <p className="muted hint">Ogni contenuto include l’invito al passaparola con lo sconto e il credito della tua campagna.</p>
        </form>
        <div className="panel-c draft">
          <div className="panel-h"><h2 className="mono">Testo {out ? `· ${out.channel}` : ''}</h2>{out && <span className="mono muted">{out.source === 'ai' ? 'Scritto con AI' : 'Bozza da modello'}</span>}</div>
          {out?.source === 'template' && out.reason && <p className="ai-note" role="status">{AI_REASONS[out.reason] || AI_REASONS.error} Intanto ecco una bozza da modello.</p>}
          {!out && aiOn === false && <p className="ai-note" role="status">{AI_REASONS.not_configured}</p>}
          {out ? (
            <>
              <pre className="draft-text">{full}</pre>
              <button className="btn btn--sm" onClick={() => navigator.clipboard?.writeText(full).then(() => notify('Testo copiato'))}>Copia testo</button>
            </>
          ) : <p className="muted">Scegli argomento, canale e tono, poi genera: ricevi il testo e la grafica coordinata.</p>}
        </div>
      </div>

      {copy && (
        <section className="panel-c gfx" aria-label="Grafica">
          <div className={`gfx-stage ${dragging ? 'is-drop' : ''}`} onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={onDrop}>
            {dragging && <p className="gfx-drop-hint">Rilascia qui le immagini</p>}
            <canvas ref={canvasRef} className={`gfx-canvas is-${gfx.format}`} role="img" aria-label={`Grafica: ${copy.headline}. ${copy.subline}`} />
          </div>
          <div className="gfx-side">
            <div className="field"><span className="label mono">Formato</span>
              <div className="chips">{Object.entries(FORMATS).map(([k, v]) => <button type="button" key={k} className={gfx.format === k ? 'is-on' : ''} onClick={() => setGfx({ ...gfx, format: k })}>{v.label} <small>{v.hint}</small></button>)}</div>
            </div>
            <div className="field"><span className="label mono">Stile</span>
              <div className="chips">{Object.entries(LAYOUTS).map(([k, v]) => <button type="button" key={k} className={gfx.layout === k ? 'is-on' : ''} onClick={() => setGfx({ ...gfx, layout: k })}>{v}</button>)}</div>
            </div>
            <div className="field"><span className="label mono">Colori</span>
              <div className="swatches">{Object.entries(PALETTES).map(([k, v]) => (
                <button type="button" key={k} className={gfx.palette === k ? 'is-on' : ''} onClick={() => setGfx({ ...gfx, palette: k })} aria-label={v.label} title={v.label}>
                  <i style={{ background: v.bg }} /><i style={{ background: k === 'energico' ? v.soft : v.accent }} />
                </button>
              ))}</div>
            </div>
            <div className="field"><label htmlFor="gx-h">Titolo</label><input id="gx-h" className="input" maxLength={60} value={copy.headline} onChange={(e) => setCopy({ ...copy, headline: e.target.value })} /></div>
            <div className="field"><label htmlFor="gx-s">Sottotitolo</label><input id="gx-s" className="input" maxLength={110} value={copy.subline} onChange={(e) => setCopy({ ...copy, subline: e.target.value })} /></div>
            <div className="grid2 gfx-row">
              <div className="field"><label htmlFor="gx-c">Pulsante</label><input id="gx-c" className="input" maxLength={32} value={copy.cta} onChange={(e) => setCopy({ ...copy, cta: e.target.value })} /></div>
              <div className="field"><label htmlFor="gx-b">Bollino</label><input id="gx-b" className="input" maxLength={12} value={copy.badge} onChange={(e) => setCopy({ ...copy, badge: e.target.value })} /></div>
            </div>
            <div className="field"><span className="label mono">Immagine</span>
              <div className="chips">
                {[['none', 'Nessuna'], ['upload', 'Le tue immagini'], ['ai', 'Immagine AI'], ['create', 'Motivi grafici']].map(([k, v]) => <button type="button" key={k} className={imgMode === k ? 'is-on' : ''} onClick={() => setMode(k)}>{v}</button>)}
              </div>
              {imgMode === 'ai' && (
                <div className="img-ai">
                  <div className="field"><label htmlFor="gx-ai">Cosa disegnare</label>
                    <input id="gx-ai" className="input" value={aiPrompt} maxLength={200} onChange={(e) => setAiPrompt(e.target.value)} placeholder="es. mani con smalto corallo e foglie" />
                  </div>
                  <div className="gfx-photo">
                    <button type="button" className="btn btn--sm btn--peach" onClick={drawAi} disabled={aiBusy || aiOn === false}>{aiBusy ? 'Disegno…' : aiImg ? 'Ridisegna con AI' : 'Disegna con AI'}</button>
                    {aiImg && <button type="button" className="btn btn--sm" onClick={saveAi}>Salva nelle tue immagini</button>}
                  </div>
                  {aiBusy && <p className="muted ai-wait" aria-live="polite">{aiProv === 'free' ? 'L’AI gratuita sta creando l’immagine nei colori della grafica: può volerci fino a un paio di minuti.' : 'Claude sta disegnando l’illustrazione nei colori della grafica: di solito ci vuole meno di un minuto.'}</p>}
                  {(aiErr || aiOn === false) && <p className="ai-note" role="status">{aiErr || AI_REASONS.not_configured}</p>}
                  {aiImg?.alt && !aiBusy && <p className="muted ai-alt">{aiImg.alt}</p>}
                </div>
              )}
              {imgMode === 'upload' && (
                <div className="img-lib">
                  <label className={`img-drop ${dragging ? 'is-drop' : ''}`} onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={onDrop}>
                    <input type="file" accept="image/*" multiple onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} hidden />
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></svg>
                    <span><b>Carica foto</b> o trascinale qui</span>
                  </label>
                  {library.length > 0 && (
                    <ul className="img-grid">
                      {library.map((it) => (
                        <li key={it.id} className={picked === it.id ? 'is-on' : ''}>
                          <button type="button" onClick={() => useLibrary(it)} aria-label={`Usa ${it.name}`}><img src={it.url} alt="" /></button>
                          <button type="button" className="img-del" onClick={() => removeLibrary(it)} aria-label={`Elimina ${it.name}`}>×</button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="muted hint">Le immagini restano nel tuo browser: non vengono caricate su nessun server.</p>
                </div>
              )}
              {imgMode === 'create' && (
                <div className="img-art">
                  <div className="chips">{Object.entries(ART_THEMES).map(([k, v]) => <button type="button" key={k} className={art.theme === k ? 'is-on' : ''} onClick={() => setArt({ ...art, theme: k })}>{v}</button>)}</div>
                  <div className="gfx-photo">
                    <button type="button" className="btn btn--sm" onClick={() => setArt({ ...art, seed: art.seed + 1 })}>Rigenera</button>
                    <button type="button" className="btn btn--sm" onClick={() => setArt({ ...art, palette: art.palette ? null : gfx.palette === 'caldo' ? 'elegante' : 'caldo' })}>{art.palette ? 'Colori della grafica' : 'Colori a contrasto'}</button>
                    <button type="button" className="btn btn--sm" onClick={saveArt} disabled={!photo}>Salva nelle tue immagini</button>
                  </div>
                </div>
              )}
            </div>
            <button className="btn btn--peach" onClick={() => { downloadCanvas(canvasRef.current, fileName); notify('Grafica scaricata'); }}>Scarica PNG</button>
          </div>
        </section>
      )}
    </>
  );
}

// ── Abbonamento (Stripe Checkout) ──────────────────────────────────────
const PLAN_FEATS = {
  starter: ['Motore passaparola base', 'Dashboard di tracking', 'Tool AI per contenuti', 'Brand Hub essenziale'],
  professional: ['Tutto di Starter', 'Analytics avanzati', 'Gamification completa', 'Supporto prioritario'],
  allinone: ['Contenuti gestiti dal team', 'Social media management', 'Graphic design dedicato', 'Account manager personale'],
};

export function Billing() {
  const { notify, refresh } = useApp();
  const { data, error } = useData('/billing');
  const [busy, setBusy] = useState('');
  const [params, setParams] = useState(() => new URLSearchParams(window.location.search));

  // Ritorno da Stripe: conferma il pagamento e pulisce l'indirizzo
  useEffect(() => {
    const esito = params.get('esito');
    if (!esito) return;
    const clean = () => { window.history.replaceState(null, '', '/app/abbonamento'); setParams(new URLSearchParams()); };
    if (esito === 'annullato') { notify('Pagamento annullato: nessun addebito', 'bad'); clean(); return; }
    api.get(`/billing/confirm?session_id=${encodeURIComponent(params.get('session_id') || '')}`)
      .then((r) => { notify(r.ok ? 'Abbonamento attivato. Grazie!' : 'Pagamento in verifica'); refresh(); })
      .catch((e) => notify(e.message, 'bad'))
      .finally(clean);
  }, [params, notify, refresh]);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <Loading />;

  async function checkout(plan) {
    setBusy(plan);
    try { window.location.assign((await api.post('/billing/checkout', { plan })).url); }
    catch (e) { notify(e.message, 'bad'); setBusy(''); }
  }
  async function portal() {
    setBusy('portal');
    try { window.location.assign((await api.post('/billing/portal')).url); }
    catch (e) { notify(e.message, 'bad'); setBusy(''); }
  }
  const active = data.status === 'active';

  return (
    <>
      <Head k={active ? 'Abbonamento attivo' : 'Scegli il piano e attivalo in un minuto'} title="Abbonamento">
        {data.has_portal && <button className="btn btn--sm" onClick={portal} disabled={busy === 'portal'}>Gestisci fatture e carta</button>}
      </Head>
      {!data.configured && <div className="notice">I pagamenti non sono ancora attivi su questa installazione. I piani restano consultabili.</div>}
      {data.configured && data.test_mode && (
        <div className="notice">Modalità di prova: paga con la carta <b className="mono">4242 4242 4242 4242</b>, una data futura e un CVC qualsiasi. Nessun addebito reale.</div>
      )}
      <div className="bill-plans">
        {data.plans.map((p) => {
          const current = data.plan === p.id && active;
          return (
            <article key={p.id} className={`panel-c bill-plan ${p.id === 'professional' ? 'is-featured' : ''} ${current ? 'is-current' : ''}`}>
              <h2>{p.name.replace('Biboost ', '')}</h2>
              <p className="bill-price">{euro(p.cents)}<small>/mese</small></p>
              <ul>{PLAN_FEATS[p.id].map((f) => <li key={f}>{f}</li>)}</ul>
              {current
                ? <span className="bill-current">Il tuo piano attuale</span>
                : <button className="btn btn--peach" disabled={!data.configured || Boolean(busy)} onClick={() => checkout(p.id)}>{busy === p.id ? 'Apertura pagamento…' : active ? `Passa a ${p.name.replace('Biboost ', '')}` : `Attiva ${p.name.replace('Biboost ', '')}`}</button>}
            </article>
          );
        })}
      </div>
      <p className="muted bill-note">Pagamento sicuro con Stripe. Disdici quando vuoi dal portale fatture.</p>
    </>
  );
}
