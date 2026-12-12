// Afiş fotoğrafları: telefonda IndexedDB'de saklanır (localStorage'ı doldurmasın diye).
const ac = () => new Promise((ok, no) => {
  const r = indexedDB.open('macrobusiness-foto', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('f');
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function islem(kip, fn) {
  const db = await ac();
  return new Promise((ok, no) => { const t = db.transaction('f', kip); const r = fn(t.objectStore('f')); t.oncomplete = () => ok(r?.result); t.onerror = () => no(t.error); });
}
// iPhone (ana ekran uygulaması) IndexedDB'deki Blob'ları zamanla okunamaz yapabiliyor (WebKit hatası);
// bu yüzden ham bayt (ArrayBuffer) olarak saklanır. Eski kayıtlar Blob olarak okunmaya çalışılır.
export const fotoKoy = async (k, blob) => { const d = await blob.arrayBuffer(); return islem('readwrite', s => s.put({ t: blob.type || 'image/jpeg', d }, k)); };
export const fotoAl = async k => {
  const v = await islem('readonly', s => s.get(k));
  if (!v) return null;
  if (v instanceof Blob) { try { return new Blob([await v.arrayBuffer()], { type: v.type }); } catch { return null; } }
  return v.d ? new Blob([v.d], { type: v.t || 'image/jpeg' }) : null;
};
export const fotoSil = k => islem('readwrite', s => s.delete(k));

const onbellek = new Map();
/** Çizim için resim (önbellekli). Bulunamazsa null. */
export function fotoResim(k) {
  if (!k) return Promise.resolve(null);
  if (!onbellek.has(k)) onbellek.set(k, fotoAl(k).then(b => (b ? createImageBitmap(b) : null)).catch(() => null).then(r => { if (!r) onbellek.delete(k); return r; }));
  return onbellek.get(k);
}

/** Seçilen dosyayı en fazla 1600 px'e küçültüp JPEG olarak saklar; anahtarı döndürür. */
export async function fotoKaydet(dosya, onEk) {
  const bmp = await createImageBitmap(dosya);
  const o = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const cv = document.createElement('canvas');
  cv.width = Math.round(bmp.width * o); cv.height = Math.round(bmp.height * o);
  cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
  const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.85));
  const k = `${onEk}-${Date.now()}`;
  await fotoKoy(k, blob);
  return k;
}
