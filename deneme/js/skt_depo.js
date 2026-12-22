// SKT deposu: fotoğraflar ve tarihler yalnız bu cihazda (IndexedDB). Hiçbir yere gönderilmez.
const AD = 'macrobusiness-skt';
let vt;
const ac = () => vt ||= new Promise((ok, ret) => {
  const r = indexedDB.open(AD, 1);
  r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('kayit', { keyPath: 'id' }); d.createObjectStore('foto'); d.createObjectStore('aktarim', { keyPath: 'id' }); };
  r.onsuccess = () => ok(r.result); r.onerror = () => { vt = null; ret(r.error); };
});
const is = async (depo, mod, f) => { const d = await ac(); return new Promise((ok, ret) => { const t = d.transaction(depo, mod), s = f(t); t.oncomplete = () => ok(s?.result); t.onerror = t.onabort = () => ret(t.error || new Error('Depo yazılamadı')); }); };
export const kayitlar = () => is('kayit', 'readonly', t => t.objectStore('kayit').getAll());
export const aktarimlar = () => is('aktarim', 'readonly', t => t.objectStore('aktarim').getAll());
export const fotoAl = k => is('foto', 'readonly', t => t.objectStore('foto').get(k));
export const fotoVar = k => is('foto', 'readonly', t => t.objectStore('foto').count(k));
// Fotoğraf ArrayBuffer olarak durur (iPhone'da Blob kaybolabiliyor)
export const yaz = (kayitListe, fotolar = []) => is(['kayit', 'foto'], 'readwrite', t => { kayitListe.forEach(k => t.objectStore('kayit').put(k)); fotolar.forEach(([k, v]) => t.objectStore('foto').put(v, k)); });
export const kayitSil = ids => is('kayit', 'readwrite', t => { ids.forEach(i => t.objectStore('kayit').delete(i)); });
export const fotoSil = ks => is('foto', 'readwrite', t => { ks.forEach(k => t.objectStore('foto').delete(k)); });
export const aktarimYaz = a => is('aktarim', 'readwrite', t => { t.objectStore('aktarim').put(a); });
export const hepsiniSil = () => is(['kayit', 'foto', 'aktarim'], 'readwrite', t => { ['kayit', 'foto', 'aktarim'].forEach(x => t.objectStore(x).clear()); });
