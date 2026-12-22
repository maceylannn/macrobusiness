// Afişi PowerPoint'e (.pptx) çevirir: şekiller/fotoğraf/logo arka plan resmi olur,
// tüm yazılar düzenlenebilir metin kutusu olarak üstüne konur (PC'de değiştirip yazdırılabilir).
import { ciz } from './afis_ciz.js';

let yukleme = null;
function kutuphane() {
  if (window.PptxGenJS) return Promise.resolve();
  return (yukleme ??= new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'lib/pptxgen.bundle.js';
    s.onload = ok;
    s.onerror = () => { yukleme = null; no(new Error('PowerPoint aracı yüklenemedi. İnternet bağlantısını kontrol edin.')); };
    document.head.append(s);
  }));
}
function renk(r) {
  r = String(r);
  if (r.startsWith('#')) return { c: r.slice(1, 7).toUpperCase() };
  const m = r.match(/rgba?\(([^)]+)\)/);
  if (!m) return { c: '0F0F0F' };
  const [R, G, B, A = 1] = m[1].split(',').map(Number);
  return { c: [R, G, B].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase(), t: Math.round((1 - A) * 100) };
}

export async function afisPptx(a, baslik = 'Afiş', cizim = ciz) {
  await kutuphane();
  const cv = document.createElement('canvas');
  const kayit = [];
  const o = await cizim(a, cv, 1, kayit);
  const wIn = o.mmW / 25.4, hIn = o.mmH / 25.4, k = wIn / cv.width; // inç / piksel
  const p = new window.PptxGenJS();
  p.defineLayout({ name: 'AFIS', width: wIn, height: hIn });
  p.layout = 'AFIS';
  p.author = 'MacroBusiness'; p.company = 'Macrocenter'; p.title = baslik;
  const s = p.addSlide();
  s.background = { data: cv.toDataURL('image/jpeg', 0.92).replace(/^data:/, '') };
  for (const r of kayit) {
    const px = parseFloat((r.font.match(/([\d.]+)px/) || [, 20])[1]);
    const kalin = /\b(bold|[6-9]00)\b/.test(r.font), dar = /Condensed/i.test(r.font), el = /cursive/i.test(r.font);
    const [ma, mb, mc, md, me, mf] = r.m;
    const aci = Math.atan2(mb, ma) * 180 / Math.PI, doner = Math.abs(aci) > 0.5;
    // metnin görsel ortası (büyük harflerde taban çizgisinin ~0,36 em üstü), dönüşüm uygulanmış
    const lx = r.sol + r.w / 2, ly = r.y - px * 0.36;
    const X = ma * lx + mc * ly + me, Y = mb * lx + md * ly + mf;
    const w = (r.w * 1.2 + px * 0.6) * k, h = px * 1.3 * k;
    const hiza = doner ? 'center' : r.hiza === 'center' || r.hiza === 'right' ? r.hiza : 'left';
    const x = hiza === 'center' ? X * k - w / 2 : hiza === 'right' ? (X + r.w / 2) * k - w : (X - r.w / 2) * k;
    const { c, t } = renk(r.renk);
    s.addText(r.t, {
      x, y: Y * k - h / 2, w, h, margin: 0, valign: 'middle', align: hiza, wrap: false, fit: 'none', isTextBox: true,
      fontFace: el ? 'Brush Script MT' : dar ? 'Arial Narrow' : 'Arial',
      fontSize: Math.max(1, Math.round(px * k * 72 * 10) / 10),
      bold: kalin || dar, italic: /italic/.test(r.font) && !el, color: c,
      ...(t ? { transparency: t } : {}),
      ...(r.harf ? { charSpacing: Math.round(r.harf * k * 72 * 10) / 10 } : {}),
      ...(doner ? { rotate: aci } : {}),
    });
  }
  // Klasör kayıtlarını çıkar (bulut paylaşımında/OneDrive'da açılma sorunlarını önler)
  const zip = await window.JSZip.loadAsync(await p.write({ outputType: 'arraybuffer' }));
  for (const k of Object.keys(zip.files)) if (zip.files[k].dir) delete zip.files[k];
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
}
