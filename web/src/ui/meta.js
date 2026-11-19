import { useEffect } from 'react';

const DEFAULT_TITLE = 'Biboost · Programma Ambassador e passaparola per PMI';

function setMeta(name, content) {
  let el = document.head.querySelector(`meta[name="${name}"]`);
  if (!content) { el?.remove(); return; }
  if (!el) { el = document.createElement('meta'); el.setAttribute('name', name); document.head.appendChild(el); }
  el.setAttribute('content', content);
}

/** Titolo e indicizzazione della pagina corrente (le pagine private sono noindex) */
export function usePageMeta({ title, description, noindex = false } = {}) {
  useEffect(() => {
    document.title = title ? `${title} · Biboost` : DEFAULT_TITLE;
    if (description) setMeta('description', description);
    setMeta('robots', noindex ? 'noindex, follow' : null);
  }, [title, description, noindex]);
}
