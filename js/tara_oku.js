// Fotoğraftan yazı okuma: Tesseract (lib/ocr, Apache-2.0). Bütünüyle cihazda çalışır; fotoğraf hiçbir yere gönderilmez.
// Dosyalar (~3,7 MB) yalnız ilk fotoğrafta iner.
import { satirKur } from './tara_metin.js';
import { hazirla } from './tara_goruntu.js';

const KOK = new URL('../lib/ocr/', import.meta.url).href;
let isci = null, dinle = null;
async function isciAl() {
  return isci ??= (async () => {
    if (!window.Tesseract) await new Promise((ok, hata) => { const s = document.createElement('script'); s.src = KOK + 'tesseract.min.js'; s.onload = ok; s.onerror = () => hata(new Error('Okuyucu indirilemedi. İnternet bağlantısını kontrol edin.')); document.head.append(s); });
    return window.Tesseract.createWorker('tur', 1, { workerPath: KOK + 'worker.min.js', corePath: KOK + 'tesseract-core-simd-lstm.wasm.js', langPath: KOK.replace(/\/$/, ''), workerBlobURL: false, cacheMethod: 'none', logger: m => dinle?.(m), errorHandler: e => console.error(e) });
  })().catch(e => { isci = null; throw e; });
}
/** Ekrandan çıkınca bellek boşalsın */
export async function okuyucuKapat() { const i = isci; isci = null; try { (await i)?.terminate(); } catch {} }

async function ac(dosya) {
  try { return await createImageBitmap(dosya, { imageOrientation: 'from-image' }); }
  catch { // createImageBitmap açamazsa (ör. Safari'de bazı biçimler) <img> dener
    const u = URL.createObjectURL(dosya);
    try { const im = new Image(); im.src = u; await im.decode(); return im; } catch { throw new Error('Bu dosya fotoğraf olarak açılamadı.'); } finally { setTimeout(() => URL.revokeObjectURL(u), 5000); }
  }
}
const satirlarAl = data => (data.blocks || []).flatMap(b => b.paragraphs.flatMap(p => p.lines)).map(l => ({
  egim: l.baseline && l.baseline.x1 !== l.baseline.x0 ? (l.baseline.y1 - l.baseline.y0) / (l.baseline.x1 - l.baseline.x0) : 0,
  kelimeler: l.words.map(w => ({ t: w.text, g: w.confidence, ...w.bbox })) }));
const HEDEF = 34;   // okuyucunun en iyi okuduğu kelime yüksekliği (piksel)

/** → { metin, guven: Map(satır → { no, ad, no2, birlesti }) } */
export async function fotoOku(dosya, ilerle = () => {}, ayar = {}) {
  dinle = m => { if (/loading|initializ/.test(m.status)) ilerle('Okuyucu hazırlanıyor', 0); };
  ilerle('Okuyucu hazırlanıyor', 0);
  const [w, b] = await Promise.all([isciAl(), ac(dosya)]);
  const en = b.naturalWidth || b.width, boy = b.naturalHeight || b.height, uzun = Math.max(en, boy), sinir = o => Math.min(o, 4200 / uzun, Math.sqrt(14e6 / (en * boy)));
  const temel = { preserve_interword_spaces: '0', tessedit_char_whitelist: '', user_defined_dpi: '200', ...ayar };
  const oku = async (o, bas, pay, yazi, aci) => {
    dinle = m => { if (m.status === 'recognizing text') ilerle('Yazı okunuyor', bas + m.progress * pay); };
    const { c, aci: donus } = hazirla(b, o, yazi, aci); await w.setParameters({ tessedit_pageseg_mode: '6', ...temel });
    const { data } = await w.recognize(c, {}, { text: true, blocks: true });
    return { c, aci: donus, S: satirlarAl(data) };
  };
  let o = sinir(Math.min(3, 2200 / uzun)), r = await oku(o, .05, .4, 50, null);
  // yazı çok küçük ya da çok büyük geldiyse uygun boya getirilip yeniden okunur
  const h = r.S.flatMap(s => s.kelimeler).filter(k => k.g > 40 && k.t.length > 2).map(k => k.y1 - k.y0).sort((a, z) => a - z), orta = h[h.length >> 1] || 0;
  const o2 = orta ? sinir(o * HEDEF / orta) : o;
  if (orta && (o2 / o > 1.2 || o2 / o < .7)) { const y = await oku(o2, .45, .35, HEDEF, r.aci); const puan = S => S.flatMap(s => s.kelimeler).reduce((t, k) => t + (k.g > 60 ? k.t.length : 0), 0); if (puan(y.S) >= puan(r.S) * .9) r = y; }
  const satirlar = satirKur(r.S), guven = new Map();
  // numaralar yalnız rakam izinli olarak ikinci kez okunur; tutmayan işaretlenir
  await w.setParameters({ ...temel, tessedit_pageseg_mode: '7', tessedit_char_whitelist: '0123456789' });
  dinle = null;
  for (let i = 0; i < satirlar.length; i++) {
    const s = satirlar[i]; let no2 = '';
    if (s.kutu) {
      const k = s.kutu, p = Math.round((k.y1 - k.y0) * .3), kes = document.createElement('canvas'), gw = k.x1 - k.x0 + 2 * p, gh = k.y1 - k.y0 + 2 * p;
      kes.width = gw + 40; kes.height = gh + 40; const x = kes.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, kes.width, kes.height); x.drawImage(r.c, k.x0 - p, k.y0 - p, gw, gh, 20, 20, gw, gh);
      const { data } = await w.recognize(kes); no2 = data.text.replace(/\D/g, '');
      if (no2.length < 5) no2 = '';
      ilerle('Numaralar ikinci kez okunuyor', .8 + .2 * (i + 1) / satirlar.length);
    }
    guven.set(s.metin.trim(), { no: s.no, ad: s.ad, no2, birlesti: s.birlesti });
  }
  return { metin: satirlar.map(s => s.metin).join('\n'), guven };
}
