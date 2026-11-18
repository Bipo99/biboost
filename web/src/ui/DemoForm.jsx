import { useState } from 'react';
import { api } from '../api.js';

export function DemoForm() {
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setStatus('sending');
    setError('');
    try {
      await api.post('/demo-requests', data);
      setStatus('sent');
    } catch (err) {
      setError(err.message);
      setStatus('idle');
    }
  }

  if (status === 'sent') {
    return (
      <div className="demo-form demo-sent" role="status">
        <p className="mono">[ Richiesta ricevuta ]</p>
        <p>Grazie! Ti ricontattiamo entro 24 ore lavorative.</p>
      </div>
    );
  }

  return (
    <form className="demo-form" onSubmit={submit} noValidate={false}>
      <div className="grid2">
        <div className="field"><label htmlFor="d-name">Nome</label><input id="d-name" name="name" className="input" required maxLength={80} autoComplete="name" /></div>
        <div className="field"><label htmlFor="d-company">Azienda</label><input id="d-company" name="company" className="input" maxLength={120} autoComplete="organization" /></div>
      </div>
      <div className="grid2">
        <div className="field"><label htmlFor="d-email">Email</label><input id="d-email" name="email" type="email" className="input" required maxLength={120} autoComplete="email" /></div>
        <div className="field"><label htmlFor="d-plan">Interesse</label>
          <select id="d-plan" name="plan" className="input" defaultValue="professional">
            <option value="starter">Starter · €99</option>
            <option value="professional">Professional · €199</option>
            <option value="allinone">All-in-One · €599</option>
            <option value="investitore">Sono un investitore</option>
          </select>
        </div>
      </div>
      <div className="field"><label htmlFor="d-msg">Messaggio</label><textarea id="d-msg" name="message" className="input" maxLength={2000} placeholder="Raccontaci la tua attività" /></div>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn btn--peach" disabled={status === 'sending'}>{status === 'sending' ? 'Invio…' : 'Invia richiesta'}</button>
    </form>
  );
}
