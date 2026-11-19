// Libreria immagini dell'utente, salvata nel browser (IndexedDB): non viene caricata su nessun server.
const DB = 'biboost-media', STORE = 'images', MAX_SIDE = 2000;

function open() {
  return new Promise((res, rej) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      const s = req.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
      s.createIndex('owner', 'owner');
    };
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}

async function tx(mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => res(out?.result ?? out);
    t.onerror = () => rej(t.error);
  });
}

export async function listImages(owner) {
  try {
    const rows = await tx('readonly', (s) => s.index('owner').getAll(owner));
    return (rows || []).sort((a, b) => b.id - a.id);
  } catch { return []; }
}

export const saveImage = (owner, blob, name = 'immagine') => tx('readwrite', (s) => s.add({ owner, blob, name, created: Date.now() }));
export const deleteImage = (id) => tx('readwrite', (s) => s.delete(id));

/** Riduce le foto molto grandi (rispettando l'orientamento) e le ricomprime in JPEG */
export async function downscale(file) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  return new Promise((res) => c.toBlob((b) => res(b), 'image/jpeg', 0.88));
}

export function blobToImage(blob) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = URL.createObjectURL(blob);
  });
}

export const canvasToBlob = (canvas) => new Promise((res) => canvas.toBlob((b) => res(b), 'image/jpeg', 0.9));
