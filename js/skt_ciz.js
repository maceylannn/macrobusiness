// SKT kontrol listesi: A4, sayfada 12 / 20 / 30 fotoğraf. Fotoğraf kırpılmaz (tarih kenarda kalabilir).
import { sayfaJpeg, jpeglerPdf } from './pdf.js';
import { AYLAR } from './skt_oku.js';
export const DUZEN = { 12: [3, 4], 20: [4, 5], 30: [5, 6] };
const W = 1654, H = 2339, mm = W / 210, F = '"Helvetica Neue",Helvetica,Arial,sans-serif';
const buyuk = s => s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1);
function kisa(c, t, w) { if (c.measureText(t).width <= w) return t; while (t && c.measureText(t + '…').width > w) t = t.slice(0, -1); return t.trimEnd() + '…'; }

export async function sktPdf(bolumler, adet, fotoAl, ilerle = () => {}) {
  const [sut, sat] = DUZEN[adet] || DUZEN[20], jpg = [], toplam = bolumler.reduce((n, b) => n + Math.ceil(b.l.length / (sut * sat)), 0), bas = new Date().toLocaleDateString('tr-TR');
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  const kx = 8 * mm, ky = 17 * mm, ara = 2 * mm, gw = (W - 2 * kx - (sut - 1) * ara) / sut, gh = (H - ky - 8 * mm - (sat - 1) * ara) / sat;
  const k = adet >= 30 ? .82 : adet <= 12 ? 1.2 : 1;
  for (const b of bolumler) for (let s = 0; s < b.l.length; s += sut * sat) {
    ilerle(jpg.length + 1, toplam);
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.textBaseline = 'alphabetic';
    c.fillStyle = '#0F0F0F'; c.textAlign = 'left'; c.font = `700 ${6.2 * mm}px ${F}`; c.fillText(b.baslik, kx, 12.5 * mm);
    const bw = c.measureText(b.baslik).width; c.fillStyle = '#505050'; c.font = `400 ${3.2 * mm}px ${F}`; c.fillText(`SKT kontrol · ${b.l.length} ürün`, kx + bw + 4 * mm, 12.5 * mm);
    c.textAlign = 'right'; c.fillText(`${bas} · sayfa ${jpg.length + 1}/${toplam}`, W - kx, 12.5 * mm);
    const p = b.l.slice(s, s + sut * sat);
    for (let i = 0; i < p.length; i++) {
      const r = p[i], x = kx + (i % sut) * (gw + ara), y = ky + Math.floor(i / sut) * (gh + ara), ic = 1.3 * mm, alt = 12.4 * mm * k, fw = gw - 2 * ic, fh = gh - alt - ic;
      c.strokeStyle = '#8E8F94'; c.lineWidth = 1.5; c.strokeRect(x, y, gw, gh);
      const buf = await fotoAl(r.foto);
      let im = null; try { im = buf && await createImageBitmap(new Blob([buf], { type: 'image/jpeg' })); } catch {}
      if (im) { const o = Math.min(fw / im.width, fh / im.height), w = im.width * o, h = im.height * o; c.imageSmoothingQuality = 'high'; c.drawImage(im, x + (gw - w) / 2, y + ic + (fh - h) / 2, w, h); im.close?.(); }
      else { c.fillStyle = '#B5121B'; c.textAlign = 'center'; c.font = `400 ${2.6 * mm}px ${F}`; c.fillText('Fotoğraf açılamadı', x + gw / 2, y + fh / 2); }
      const tx = x + ic, ty = y + gh - alt; c.textAlign = 'left';
      const gunler = (r.hepsi?.length ? r.hepsi : [r.skt]).filter(Boolean), g = gunler.map(t => +t.slice(8)).filter(Boolean), tar = r.skt ? `${g.length ? g.join(', ') + ' ' : ''}${buyuk(AYLAR[+r.skt.slice(5, 7) - 1])}` : 'SKT ____________';
      c.fillStyle = '#0F0F0F'; c.font = `700 ${4 * mm * k}px ${F}`; c.fillText(kisa(c, tar, fw), tx, ty + 4.3 * mm * k);
      c.fillStyle = '#505050'; c.font = `400 ${2.1 * mm * k}px ${F}`;
      const not = [!r.skt && r.ipucu ? `${r.ipucu.split('-').reverse().join('.')} olabilir, bakın` : '', r.skt && !g.length ? 'gün yazılmamış' : '', r.kaynak === 'mesaj' ? 'yandaki mesajdan, tarihi kontrol edin' : '', (r.metin || '').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, '').replace(/\s+/g, ' ').trim(), `${r.kim}, ${new Date(r.ts).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })}`].filter(Boolean).join(' · ');
      c.fillText(kisa(c, not, fw), tx, ty + 7.2 * mm * k);
      let qx = tx; c.font = `500 ${2.3 * mm * k}px ${F}`; c.fillStyle = '#0F0F0F'; c.strokeStyle = '#0F0F0F'; c.lineWidth = 2;
      for (const e of ['Etiket', 'Toplandı']) { const q = 2.7 * mm * k; c.strokeRect(qx, ty + 8.6 * mm * k, q, q); c.fillText(e, qx + q + .8 * mm, ty + 10.8 * mm * k); qx += q + .8 * mm + c.measureText(e).width + 2.4 * mm * k; }
    }
    jpg.push(await sayfaJpeg(cv, .85));
  }
  cv.width = cv.height = 0;
  return jpeglerPdf(jpg, 595.28, 841.89);
}
