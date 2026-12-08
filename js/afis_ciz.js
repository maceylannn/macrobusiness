// Afiş çizimi (canvas). Macrocenter formatı: siyah & beyaz, Helvetica Neue Condensed, küçük sezon/Money dokunuşları.
import { sayi, fiyat as fiyatYaz } from './util.js';
import { fotoResim } from './foto.js';
import { qrCiz } from './qr.js';

export const BOYUT = { A3: [297, 420], A4: [210, 297], A5: [148, 210], A6: [105, 148], HIKAYE: [108, 192], EKRAN: [192, 108] };
// Ekran ölçüleri (Instagram hikâyesi 1080×1920, yatay ekran 1920×1080) için dpi
const EKRAN_DPI = 254;
export const MARKA = {
  macrocenter: 'Macrocenter', macroonline: 'Macro Online', butcher: 'The Butcher', homemade: 'Homemade', the_bakery: 'The Bakery',
  delicatessen: 'Delicatessen', macropicks: 'Macropicks', macrostyle: 'Macrostyle', macrocooks: 'Macrocooks', macrobalance: 'Macrobalance',
};
export const DPI = 200;
const resimler = {};
function resim(src) {
  return resimler[src] ??= new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
}

// Helvetica Neue Condensed (iPhone/Mac'te var) yoksa normal kalını yatayda sıkıştır
let yogun = null;
function yogunVarMi() {
  if (yogun !== null) return yogun;
  const c = document.createElement('canvas').getContext('2d');
  c.font = '100px monospace'; const a = c.measureText('MACROCENTER İŞ').width;
  c.font = '100px "HelveticaNeue-CondensedBold", monospace'; const b = c.measureText('MACROCENTER İŞ').width;
  return (yogun = Math.abs(a - b) > 1);
}
const HN = '"Helvetica Neue", Helvetica, Arial, sans-serif';
function baslikFont(ctx, px) {
  if (yogunVarMi()) { ctx.font = `700 ${px}px "HelveticaNeue-CondensedBold", ${HN}`; return 1; }
  ctx.font = `700 ${px}px ${HN}`; return 0.8; // sıkıştırma oranı
}
/* Kayıt modu (PowerPoint çıktısı): metinler çizilmez; konum, yazı tipi ve renkleriyle listelenir.
   Böylece arka plan resim olur, yazılar PowerPoint'te düzenlenebilir metin kutusu olur. */
function kayitEkle(ctx, t, x, y, ek = {}) {
  if (t == null || !String(t).trim()) return;
  const hiza = ek.hiza || ({ start: 'left', end: 'right' }[ctx.textAlign] || ctx.textAlign);
  const w = ek.w ?? ctx.measureText(t).width * (ek.sx || 1);
  const sol = hiza === 'center' ? x - w / 2 : hiza === 'right' ? x - w : x;
  const m = ctx.getTransform();
  ctx.__kayit.push({ t: String(t), sol, y, w, hiza, font: ctx.font, renk: ctx.fillStyle, harf: ek.harf || 0, m: [m.a, m.b, m.c, m.d, m.e, m.f] });
}
function yaz(ctx, t, x, y, sx = 1) {
  if (ctx.__kayit) return kayitEkle(ctx, t, x, y, { sx, hiza: 'left' });
  if (sx === 1) { ctx.fillText(t, x, y); return; }
  ctx.save(); ctx.translate(x, y); ctx.scale(sx, 1); ctx.fillText(t, 0, 0); ctx.restore();
}
function sar(ctx, metin, genislik, sx = 1) {
  const satirlar = []; let s = '';
  for (const k of metin.split(/\s+/).filter(Boolean)) {
    const d = s ? s + ' ' + k : k;
    if (ctx.measureText(d).width * sx > genislik && s) { satirlar.push(s); s = k; } else s = d;
  }
  if (s) satirlar.push(s);
  return satirlar;
}
// Türkçe büyük harf; marka/İngilizce kelimelerde noktalı İ olmasın (MACRO ONLINE, MACROPICKS)
const buyuk = t => (t || '').toLocaleUpperCase('tr-TR').replace(/ONLİNE/g, 'ONLINE').replace(/PİCKS/g, 'PICKS');
function aralikli(ctx, t, x, y, harf) { // harf aralıklı küçük başlık
  if (ctx.__kayit) { const w = aralikGenislik(ctx, t, harf); kayitEkle(ctx, t, x, y, { w, harf, hiza: 'left' }); return x + w + harf; }
  for (const c of t) { ctx.fillText(c, x, y); x += ctx.measureText(c).width + harf; }
  return x;
}
const aralikGenislik = (ctx, t, harf) => [...t].reduce((w, c) => w + ctx.measureText(c).width + harf, 0) - harf;

/** Afişi canvas'a çizer */
async function cizUrun(a, canvas, olcek = 1) {
  const [mmW, mmH] = BOYUT[a.boyut] || BOYUT.A4;
  const W = Math.round(mmW / 25.4 * DPI * olcek), H = Math.round(mmH / 25.4 * DPI * olcek);
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d');
  const u = W / 1000; // birim
  const m = 70 * u;
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#0F0F0F'; c.textBaseline = 'alphabetic';

  // Üst: logo / alt marka imzası
  const logo = await resim(a.marka === 'macroonline' ? 'img/macroonline_siyah.png' : 'img/logo_siyah.png');
  const lh = 34 * u;
  let ustY = m;
  if (a.marka === 'macrocenter' || a.marka === 'macroonline' || !a.marka) {
    if (logo) c.drawImage(logo, m, ustY, lh * logo.width / logo.height, lh);
  } else {
    const sx = baslikFont(c, 54 * u);
    const ad = MARKA[a.marka].toUpperCase();
    yaz(c, ad, m, ustY + 44 * u, sx);
    const aw = c.measureText(ad).width * sx;
    c.fillRect(m + aw + 18 * u, ustY + 2 * u, 2 * u, 46 * u);
    c.font = `300 ${22 * u}px ${HN}`; c.fillText('by', m + aw + 36 * u, ustY + 40 * u);
    const bx = m + aw + 36 * u + c.measureText('by ').width;
    if (logo) c.drawImage(logo, bx, ustY + 21 * u, 20 * u * logo.width / logo.height, 20 * u);
  }
  // sağ üst tarih
  c.font = `500 ${21 * u}px ${HN}`; c.textAlign = 'right';
  if (a.tarih) { const t = buyuk(a.tarih); c.fillText(t, W - m, ustY + 30 * u); }
  c.textAlign = 'left';
  let y = ustY + 80 * u;
  c.fillRect(m, y, W - 2 * m, 2 * u);
  y += 2 * u;

  // Fiyat kutusu yüksekliği (alttan)
  const altNotY = H - m + 8 * u;
  const kutuH = Math.min(H * 0.34, 470 * u);
  const qrPay = a.qrGoster ? QR_BLOK_H * u - 10 * u : 0;
  const kutuY = altNotY - 60 * u - kutuH - qrPay;

  // Etiket satırı
  y += 92 * u;
  if (etiketler(a).length) {
    c.font = `500 ${23 * u}px ${HN}`; c.fillStyle = '#505050';
    let x = m;
    if (a.sezon) { c.fillStyle = '#B5121B'; c.fillText('★', x, y); x += 36 * u; c.fillStyle = '#505050'; }
    aralikli(c, buyuk(etiketler(a).join('  ·  ')), x, y, 5 * u);
    c.fillStyle = '#0F0F0F';
    y += 26 * u;
  }

  // Ürün adı — kutuya sığana kadar küçült
  const urun = buyuk(a.urun || 'Ürün adı');
  const aciklamaH = a.aciklama ? 110 * u : 0, cipH = (a.mensei || a.gramaj) ? 90 * u : 0;
  const alan = kutuY - y - aciklamaH - cipH - 40 * u;
  const rozetR = 58 * u, baslikW = W - 2 * m - (a.sezon ? rozetR * 2 + 24 * u : 0);
  let px = 190 * u, satirlar, sx;
  for (; px > 50 * u; px -= 6 * u) {
    sx = baslikFont(c, px);
    satirlar = sar(c, urun, baslikW, sx);
    if (satirlar.length <= 4 && satirlar.length * px * 0.98 <= alan && satirlar.every(s => c.measureText(s).width * sx <= baslikW)) break;
  }
  const baslikUst = y;
  for (const s of satirlar) { y += px * 0.98; yaz(c, s, m, y, sx); }

  // Sezon rozeti
  if (a.sezon) {
    const r = rozetR, cx = W - m - r, cy = baslikUst + r + 10 * u;
    c.fillStyle = '#164230'; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.textAlign = 'center';
    c.font = `italic 400 ${25 * u}px "Snell Roundhand", "Great Vibes", "Brush Script MT", cursive`;
    c.fillText('Yeni Yıl', cx, cy + 9 * u); c.textAlign = 'left'; c.fillStyle = '#0F0F0F';
  }

  // Açıklama
  if (a.aciklama) {
    c.font = `300 ${34 * u}px ${HN}`; c.fillStyle = '#303030';
    y += px * 0.22 + 44 * u;
    for (const s of sar(c, a.aciklama, W - 2 * m).slice(0, 2)) { c.fillText(s, m, y); y += 42 * u; }
    y -= 42 * u; c.fillStyle = '#0F0F0F';
  }
  // Çipler
  if (a.mensei || a.gramaj) {
    y += 40 * u;
    let x = m;
    c.font = `500 ${21 * u}px ${HN}`;
    for (const t of [a.mensei, a.gramaj].filter(Boolean).map(buyuk)) {
      const w = aralikGenislik(c, t, 3 * u) + 36 * u;
      c.lineWidth = 2 * u; c.strokeStyle = '#0F0F0F'; c.strokeRect(x, y, w, 46 * u);
      aralikli(c, t, x + 18 * u, y + 31 * u, 3 * u);
      x += w + 12 * u;
    }
  }

  // Fiyat kutusu
  c.fillStyle = '#0F0F0F'; c.fillRect(m, kutuY, W - 2 * m, kutuH);
  c.fillStyle = '#fff';
  const ic = 40 * u;
  const f = sayi(a.fiyat), ef = sayi(a.eskiFiyat), ind = sayi(a.indirim);
  const fiyatSag = W - m - ic;
  let fiyatSol = m + ic;
  const vurgu = (a.vurgu || '').trim();
  const indirimli = vurgu || (a.sablon === 'indirim' && ind);
  if (indirimli) {
    const bolme = m + (W - 2 * m) * (f ? 0.44 : 1);
    const t = vurgu ? buyuk(vurgu) : '%' + Math.round(ind);
    let ipx = kutuH * 0.62, sx2;
    for (; ipx > 40 * u; ipx -= 4 * u) { sx2 = baslikFont(c, ipx); if (c.measureText(t).width * sx2 <= bolme - m - 2 * ic) break; }
    const taban = kutuY + kutuH * 0.66;
    yaz(c, t, m + ic, taban, sx2);
    c.font = `500 ${22 * u}px ${HN}`;
    aralikli(c, vurgu ? buyuk(a.vurguAlt || '') : 'İNDİRİM', m + ic + 4 * u, kutuY + kutuH - ic + 4 * u, 6 * u);
    c.fillStyle = 'rgba(255,255,255,.35)';
    if (f) c.fillRect(bolme, kutuY + ic, 2 * u, kutuH - 2 * ic);
    c.fillStyle = '#fff';
    fiyatSol = bolme + ic;
  }
  if (f) {
    const [tam, kur] = fiyatYaz(f).split(',');
    const genis = fiyatSag - fiyatSol;
    let bpx = kutuH * 0.6, tw, kw, s3, s4;
    for (; bpx > 30 * u; bpx -= 4 * u) {
      s3 = baslikFont(c, bpx); tw = c.measureText(tam).width * s3;
      s4 = baslikFont(c, bpx * 0.42); kw = c.measureText(',' + kur).width * s4;
      if (tw + kw + 12 * u <= genis) break;
    }
    const x0 = fiyatSag - tw - kw - 10 * u, taban = kutuY + kutuH * 0.66 + bpx * 0.08;
    yaz(c, tam, x0, taban, baslikFont(c, bpx));
    yaz(c, ',' + kur, x0 + tw + 8 * u, taban - bpx * 0.4, baslikFont(c, bpx * 0.42));
    c.font = `700 ${bpx * 0.34}px ${HN}`; c.fillText('₺', x0 + tw + 12 * u, taban);
    if (ef) {
      c.font = `400 ${30 * u}px ${HN}`; c.textAlign = 'right'; c.fillStyle = '#BDBEC2';
      const et = fiyatYaz(ef) + ' ₺';
      c.fillText(et, fiyatSag, kutuY + ic + 22 * u);
      const ew = c.measureText(et).width;
      c.fillRect(fiyatSag - ew - 4 * u, kutuY + ic + 12 * u, ew + 8 * u, 2.5 * u);
      c.textAlign = 'left'; c.fillStyle = '#fff';
    }
    if (a.fiyatAlt) {
      c.font = `500 ${21 * u}px ${HN}`;
      const t = buyuk(a.fiyatAlt);
      aralikli(c, t, fiyatSag - aralikGenislik(c, t, 4 * u), kutuY + kutuH - ic + 4 * u, 4 * u);
    }
  }

  // Alt satır: birim fiyat & yasal not
  c.fillStyle = '#505050'; c.font = `400 ${19 * u}px ${HN}`;
  if (a.qrGoster) { // QR sağ altta; birim fiyat ve yasal not solda alt alta
    const b = qrBlok(S0(a, c, W, H, u, m), W - m, altNotY - 10 * u);
    let ny = b.y + b.h / 2;
    for (const t of [a.birimFiyat, ...(a.not ? sar(c, a.not, b.x - 50 * u - m).slice(0, 3) : [])].filter(Boolean)) { c.fillStyle = '#505050'; c.font = `400 ${19 * u}px ${HN}`; c.fillText(t, m, ny); ny += 28 * u; }
  } else {
  if (a.birimFiyat) c.fillText(a.birimFiyat, m, altNotY - 22 * u);
  c.textAlign = 'right';
  if (a.not) c.fillText(a.not, W - m, altNotY - 22 * u);
  c.textAlign = 'left';
  }
  return { W, H, mmW, mmH };
}


/* ======================= Kampanya afişi ======================= */

/** Kampanya türleri. vurgu: afişin vurucu kısmı; en: sade İngilizce satır */
export const TURLER = {
  hediye:  { ad: '1+1 Hediye', alan: ['x', 'y'], vars: { x: 1, y: 1 }, kur: a => ({ satirlar: [`${a.x}+${a.y}`], kelime: 'HEDİYE', en: a.x == 1 && a.y == 1 ? 'Buy 1, get 1 free' : `Buy ${a.x}, get ${a.y} free` }) },
  al_ode:  { ad: 'X Al Y Öde', alan: ['x', 'y'], vars: { x: 2, y: 1 }, kur: a => ({ satirlar: [`${a.x} AL`, `${a.y} ÖDE`], en: `Buy ${a.x}, pay for ${a.y}` }) },
  al_iade: { ad: 'X Al Y İade', alan: ['x', 'y'], vars: { x: 2, y: 1 }, kur: a => ({ satirlar: [`${a.x} AL`, `${a.y} İADE`], en: `Buy ${a.x}, get ${a.y} refunded` }) },
  ikinci:  { ad: '2. Üründe %X', alan: ['yuzde'], vars: { yuzde: 50 }, kur: a => ({ ust: '2. ÜRÜNDE', satirlar: [`%${a.yuzde}`], kelime: 'İNDİRİM', en: `${a.yuzde}% off the 2nd item` }) },
  yuzde:   { ad: '%X İndirim', alan: ['yuzde'], vars: { yuzde: 25 }, kur: a => ({ satirlar: [`%${a.yuzde}`], kelime: 'İNDİRİM', en: `${a.yuzde}% off` }) },
  carpili: { ad: 'Çarpılı fiyat', alan: ['eskiFiyat', 'fiyat', 'birim'], vars: {}, kur: a => ({ fiyat: true, en: 'Special price' }) },
  fiyat:   { ad: 'Fiyat', alan: ['fiyat', 'birim'], vars: {}, kur: a => ({ fiyat: true, en: '' }) },
  ozel:    { ad: 'Serbest metin', alan: ['vurgu', 'vurguAlt'], vars: { vurgu: 'SEÇİLİ ÜRÜNLERDE', vurguAlt: '' }, kur: a => ({ satirlar: [buyuk(a.vurgu || '')].filter(Boolean), kelime: buyuk(a.vurguAlt || ''), en: '' }) },
};

const AY = ['OCAK', 'ŞUBAT', 'MART', 'NİSAN', 'MAYIS', 'HAZİRAN', 'TEMMUZ', 'AĞUSTOS', 'EYLÜL', 'EKİM', 'KASIM', 'ARALIK'];
const AY_K = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
// Ay adına göre ek: ...'tan / 'dan / 'den ve 'a / 'e
const AY_DAN = ['tan', 'tan', 'tan', 'dan', 'tan', 'dan', 'dan', 'tan', 'den', 'den', 'dan', 'tan'];
const AY_A = ['a', 'a', 'a', 'a', 'a', 'a', 'a', 'a', 'e', 'e', 'a', 'a'];
const gun = d => String(d.getDate()).padStart(2, '0');
const tarihOku = x => new Date(x + 'T12:00');
/** Afiş başlığındaki tarih: "09-12 ARALIK", "09 ARALIK - 03 OCAK", "09 ARALIK'TAN İTİBAREN" */
export function tarihAraligi(b, s) {
  if (!b && !s) return '';
  if (b && !s) { const x = tarihOku(b); return `${gun(x)} ${AY[x.getMonth()]}'${AY_DAN[x.getMonth()].toLocaleUpperCase('tr-TR')} İTİBAREN`; }
  if (!b) { const y = tarihOku(s); return `${gun(y)} ${AY[y.getMonth()]}'${AY_A[y.getMonth()].toUpperCase()} KADAR`; }
  const x = tarihOku(b), y = tarihOku(s);
  if (b === s) return `${gun(x)} ${AY[x.getMonth()]}`;
  if (x.getMonth() === y.getMonth() && x.getFullYear() === y.getFullYear()) return `${gun(x)}-${gun(y)} ${AY[y.getMonth()]}`;
  return `${gun(x)} ${AY[x.getMonth()]} - ${gun(y)} ${AY[y.getMonth()]}`;
}
/** Afişin etiket listesi (eski kayıtlardaki tek "etiket" alanı da okunur) */
export const etiketler = a => (Array.isArray(a.etiketler) ? a.etiketler : a.etiket ? [a.etiket] : []).filter(e => e && e.trim());
const onlineMi = a => a.marka === 'macroonline' || etiketler(a).some(e => /online/i.test(e));
/**
 * Yasal metin (elle yazılmadıysa otomatik):
 * "Kampanya 09-12 Aralık tarihleri arasında Macrocenter mağazalarında yapacağınız alışverişlerinizde geçerlidir. Stoklarla sınırlıdır."
 */
export function kosulMetni(a) {
  if (a.kosul && a.kosul.trim()) return a.kosul.trim();
  const b = a.bas, s = a.bit;
  let zaman = '';
  if (b && s && b !== s) {
    const x = tarihOku(b), y = tarihOku(s);
    const ar = x.getMonth() === y.getMonth() && x.getFullYear() === y.getFullYear()
      ? `${gun(x)}-${gun(y)} ${AY_K[y.getMonth()]}`
      : `${gun(x)} ${AY_K[x.getMonth()]} - ${gun(y)} ${AY_K[y.getMonth()]}`;
    zaman = ` ${ar} tarihleri arasında`;
  } else if (b && s) zaman = ` ${gun(tarihOku(b))} ${AY_K[tarihOku(b).getMonth()]} tarihinde`;
  else if (b) zaman = ` ${gun(tarihOku(b))} ${AY_K[tarihOku(b).getMonth()]} tarihinden itibaren`;
  else if (s) zaman = ` ${gun(tarihOku(s))} ${AY_K[tarihOku(s).getMonth()]} tarihine kadar`;
  const money = a.money ? ' Money kart ile' : '';
  const yer = onlineMi(a)
    ? `Macro Online üzerinden${money} yapacağınız sanal market alışverişlerinizde`
    : `Macrocenter mağazalarında${money} yapacağınız alışverişlerinizde`;
  return `Kampanya${zaman} ${yer} geçerlidir. Stoklarla sınırlıdır.`;
}

let siyahVar = null;
function vurguFont(ctx, px) {
  if (siyahVar === null) {
    const c = document.createElement('canvas').getContext('2d');
    c.font = '100px monospace'; const a = c.measureText('1+1 İNDİRİM').width;
    c.font = '100px "HelveticaNeue-CondensedBlack", monospace'; siyahVar = Math.abs(a - c.measureText('1+1 İNDİRİM').width) > 1;
  }
  if (siyahVar) { ctx.font = `900 ${px}px "HelveticaNeue-CondensedBlack", ${HN}`; return 1; }
  return baslikFont(ctx, px);
}
function ortala(ctx, t, cx, y, sx = 1) {
  const w = ctx.measureText(t).width * sx;
  if (ctx.__kayit) { kayitEkle(ctx, t, cx, y, { sx, hiza: 'center' }); return w; }
  yaz(ctx, t, cx - w / 2, y, sx); return w;
}
function aralikliOrta(ctx, t, cx, y, harf) {
  const w = aralikGenislik(ctx, t, harf);
  if (ctx.__kayit) return kayitEkle(ctx, t, cx, y, { w, harf, hiza: 'center' });
  aralikli(ctx, t, cx - w / 2, y, harf);
}
function aralikliSag(ctx, t, sag, y, harf) {
  const w = aralikGenislik(ctx, t, harf);
  if (ctx.__kayit) return kayitEkle(ctx, t, sag, y, { w, harf, hiza: 'right' });
  aralikli(ctx, t, sag - w, y, harf);
}
function sigdir(ctx, t, maxW, maxPx, fontFn, min = 20) {
  let px = maxPx, sx;
  for (; px > min; px -= Math.max(1, px * 0.03)) { sx = fontFn(ctx, px); if (ctx.measureText(t).width * sx <= maxW) break; }
  return { px, sx: fontFn(ctx, px) };
}
function cip(ctx, t, x, y, h, u, tur) { // tur: 'dolu' | 'cizgi' | 'kirmizi'
  ctx.font = `600 ${h * 0.42}px ${HN}`;
  const harf = 3 * u, w = aralikGenislik(ctx, t, harf) + h * 0.9;
  if (tur === 'cizgi') { ctx.strokeStyle = '#0F0F0F'; ctx.lineWidth = 2 * u; ctx.strokeRect(x + u, y + u, w - 2 * u, h - 2 * u); ctx.fillStyle = '#0F0F0F'; }
  else { ctx.fillStyle = tur === 'kirmizi' ? '#B5121B' : '#0F0F0F'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#fff'; }
  aralikli(ctx, t, x + h * 0.45, y + h * 0.66, harf);
  ctx.fillStyle = '#0F0F0F';
  return w;
}
const cipGenislik = (ctx, t, h, u) => { ctx.font = `600 ${h * 0.42}px ${HN}`; return aralikGenislik(ctx, t, 3 * u) + h * 0.9; };

/* ======================= Konseptler ======================= */
/** Kampanya afişinin görünümü. Klasik = ilk tasarım (kayıtlı afişler böyle kalır). */
export const KONSEPT = {
  klasik:  { ad: 'Klasik', alt: 'Sade siyah panel, ortalanmış düzen' },
  cerceve: { ad: 'Çerçeve', alt: 'İnce çift çerçeve ve logodaki ▲ motifi' },
  aski:    { ad: 'Askılı Etiket', alt: 'Asılı fiyat etiketi, köşede Money şeridi' },
  foto:    { ad: 'Fotoğraflı', alt: 'Üstte ürün fotoğrafı, altta siyah bant' },
  yilbasi: { ad: 'Yılbaşı', alt: 'Çam yeşili panel, yıldızlar ve çam bandı' },
};
const SIYAH = '#0F0F0F', GRI = '#505050', ZEMIN = '#F4F4F5', YESIL = '#164230', KIRMIZI = '#B5121B';

function ucgen(c, x, y, s, renk) { // tepesi yukarıda, tabanı y'de
  c.fillStyle = renk; c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s * 0.58, y); c.lineTo(x - s * 0.58, y); c.closePath(); c.fill();
}
function yildiz(c, x, y, r, renk) {
  c.fillStyle = renk; c.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.42 : r; c.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)); }
  c.closePath(); c.fill();
}
function cipListesi(a, ek = []) {
  const l = [];
  if (a.marka && a.marka !== 'macrocenter' && a.marka !== 'macroonline') l.push([MARKA[a.marka].toUpperCase(), 'dolu']);
  for (const e of etiketler(a)) l.push([buyuk(e), 'cizgi']);
  l.push(...ek);
  if (a.money) l.push(["MONEY'E ÖZEL", 'kirmizi']);
  return l;
}
/** Çipleri ortalı ya da soldan dizer; sığmazsa 2. satıra geçer */
function cipSatirlari(S, liste, y, { ch = 52 * S.u, hiza = 'orta', x0 = S.m, maxW = S.W - 2 * S.m } = {}) {
  const { c, u, cx } = S;
  if (!liste.length) return y;
  const satir = [[]]; let gen = 0;
  for (const cp of liste) {
    const w = cipGenislik(c, cp[0], ch, u) + 14 * u;
    if (gen + w - 14 * u > maxW && satir.at(-1).length) { if (satir.length === 2) break; satir.push([]); gen = 0; }
    satir.at(-1).push(cp); gen += w;
  }
  satir.forEach((sr, i) => {
    const top = sr.reduce((t, [x]) => t + cipGenislik(c, x, ch, u), 0) + (sr.length - 1) * 14 * u;
    let x = hiza === 'orta' ? cx - top / 2 : x0;
    for (const [t, k] of sr) x += cip(c, t, x, y, ch, u, k) + 14 * u;
    y += ch + (i < satir.length - 1 ? 12 * u : 0);
  });
  return y;
}
async function logoYukle(a) { return resim(a.marka === 'macroonline' ? 'img/macroonline_siyah.png' : 'img/logo_siyah.png'); }
/** Logo + sağda tarih + çizgi. Çizginin y'sini döndürür. */
async function baslik(S, m = S.m, y0 = S.m) {
  const { c, a, W, u } = S;
  const logo = await logoYukle(a);
  if (logo) c.drawImage(logo, m, y0, 34 * u * logo.width / logo.height, 34 * u);
  const ar = tarihAraligi(a.bas, a.bit);
  c.fillStyle = SIYAH;
  if (ar) { c.font = `600 ${22 * u}px ${HN}`; aralikliSag(c, ar, W - m, y0 + 28 * u, 3 * u); }
  const y = y0 + 66 * u;
  c.fillRect(m, y, W - 2 * m, 2 * u);
  return y;
}
/** Ürün adı: verilen aralığa ortalanmış, sığana kadar küçülür; altında gramaj/menşei satırı */
function urunAdi(S, ust, alt, { maxW = S.W - 2 * S.m, cx = S.cx, renk = SIYAH, maxPx = 150 * S.u, maxSatir = 4 } = {}) {
  const { c, a, u } = S;
  const urun = buyuk(a.urun || 'Ürün / kategori adı');
  const altSatir = (a.urunAlt || '').trim();
  const altH = altSatir ? 54 * u : 0;
  let px = maxPx, satirlar, sx;
  for (; px > 30 * u; px -= 4 * u) {
    sx = baslikFont(c, px); satirlar = sar(c, urun, maxW, sx);
    if (satirlar.length <= maxSatir && satirlar.length * px * 0.98 + altH <= alt - ust && satirlar.every(s => c.measureText(s).width * sx <= maxW)) break;
  }
  const blokH = satirlar.length * px * 0.98 + altH;
  let ty = ust + (alt - ust - blokH) / 2;
  sx = baslikFont(c, px); c.fillStyle = renk;
  for (const s of satirlar) { ty += px * 0.98; ortala(c, s, cx, ty - px * 0.06, sx); }
  if (altSatir) { c.font = `300 ${32 * u}px ${HN}`; c.fillStyle = GRI; c.textAlign = 'center'; c.fillText(altSatir, cx, ty + 46 * u); c.textAlign = 'left'; }
  c.fillStyle = SIYAH;
}
function sezonRozet(S, rx, ry) {
  const { c, u } = S, r = 56 * u;
  c.fillStyle = '#fff'; c.beginPath(); c.arc(rx, ry, r + 5 * u, 0, Math.PI * 2); c.fill();
  c.fillStyle = YESIL; c.beginPath(); c.arc(rx, ry, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `italic 400 ${24 * u}px "Snell Roundhand", "Great Vibes", "Brush Script MT", cursive`;
  c.fillText('Yeni Yıl', rx, ry + 8 * u); c.textAlign = 'left';
}
/**
 * Kampanyanın vurucu kısmı (1+1 / 2 AL 1 ÖDE / %25 / fiyat), kelime ve İngilizce satır; kutuya ortalanır.
 * op: ana/en/eski renkleri, kelimeKutu (kelime siyah kutuda), kelimeYok, enYok, ustYok
 */
function panelIcerik(S, box, op = {}) {
  const { c, a, v, u } = S;
  const ana = op.ana || '#fff', enR = op.en || '#BDBEC2', eskiR = op.eski || '#9A9BA0';
  const bx = box.x + box.w / 2, pUst = box.y, pH = box.h, pAlt = box.y + box.h;
  const ic = 48 * u, icW = box.w - 2 * ic;
  c.fillStyle = ana;
  const ust = op.ustYok ? '' : (v.ust || '');
  const en = op.enYok || a.ingilizce === false ? '' : (a.enOzel || v.en || '');
  const kelime = op.kelimeYok ? '' : (v.kelime || '');
  const ustH = ust ? 60 * u : 0, kelimeH = kelime ? pH * 0.2 : 0, enH = en ? 54 * u : 0;
  const govdeH = pH - 2 * ic - ustH - kelimeH - enH;

  if (v.fiyat) {
    const f = sayi(a.fiyat), ef = sayi(a.eskiFiyat);
    const birim = (a.birim || '').trim();
    let eskiH = 0;
    if (a.tur === 'carpili' && ef) eskiH = govdeH * 0.24;
    const yeniH = govdeH - eskiH;
    const [tam, kur] = fiyatYaz(f || 0).split(',');
    // yeni fiyat: tam kısım büyük, kuruş + ₺/birim sağda üst üste
    let bpx = yeniH * 0.95, tw, kw, s3, s4;
    for (; bpx > 30 * u; bpx -= 4 * u) {
      s3 = vurguFont(c, bpx); tw = c.measureText(tam).width * s3;
      s4 = vurguFont(c, bpx * 0.36); kw = Math.max(c.measureText(',' + kur).width * s4, (c.font = `700 ${bpx * 0.16}px ${HN}`, c.measureText('₺' + (birim ? '/' + birim : '')).width));
      if (tw + kw + 14 * u <= icW) break;
    }
    const topW = tw + kw + 14 * u, x0 = bx - topW / 2;
    const toplamH = eskiH + bpx * 0.78;
    let yy = pUst + (pH - toplamH - enH) / 2;
    if (eskiH) {
      const ep = Math.min(eskiH * 0.8, 110 * u);
      const es4 = vurguFont(c, ep); const et = fiyatYaz(ef) + ' ₺';
      c.fillStyle = eskiR; const ew = ortala(c, et, bx, yy + ep * 0.8, es4);
      c.fillRect(bx - ew / 2 - 10 * u, yy + ep * 0.42, ew + 20 * u, Math.max(4 * u, ep * 0.07));
      c.fillStyle = ana; yy += eskiH;
    }
    const taban = yy + bpx * 0.76;
    yaz(c, tam, x0, taban, vurguFont(c, bpx));
    yaz(c, ',' + kur, x0 + tw + 10 * u, taban - bpx * 0.42, vurguFont(c, bpx * 0.36));
    c.font = `700 ${bpx * 0.16}px ${HN}`; c.fillText('₺' + (birim ? '/' + buyuk(birim) : ''), x0 + tw + 14 * u, taban);
    if (en) { c.font = `300 ${34 * u}px ${HN}`; c.fillStyle = enR; c.textAlign = 'center'; c.fillText(en, bx, pAlt - ic + 6 * u); c.textAlign = 'left'; }
  } else {
    const sat = v.satirlar.length ? v.satirlar : [' '];
    const pay = govdeH / sat.length;
    const olc = sat.map(t => sigdir(c, t, icW, pay * 1.12, vurguFont, 20 * u));
    const ortak = Math.min(...olc.map(x => x.px)); // satırlar aynı boyda
    const kelimeOlc = kelime ? sigdir(c, kelime, icW - (op.kelimeKutu ? 80 * u : 0), kelimeH * 0.92, baslikFont, 20 * u) : null;
    const kutuPay = op.kelimeKutu && kelimeOlc ? kelimeOlc.px * 0.22 : 0;
    const icerikH = ustH + sat.length * ortak * 0.8 + (sat.length - 1) * ortak * 0.12 + (kelimeOlc ? kelimeOlc.px * 0.78 + 34 * u + kutuPay * 2 : 0) + (en ? enH : 0);
    let yy = pUst + (pH - icerikH) / 2;
    if (ust) { c.font = `600 ${34 * u}px ${HN}`; aralikliOrta(c, ust, bx, yy + 36 * u, 8 * u); yy += ustH; }
    for (const t of sat) { yy += ortak * 0.8; ortala(c, t, bx, yy, vurguFont(c, ortak)); yy += ortak * 0.12; }
    yy -= ortak * 0.12;
    if (kelimeOlc) {
      yy += 34 * u + kelimeOlc.px * 0.78 + kutuPay;
      const s = baslikFont(c, kelimeOlc.px);
      if (op.kelimeKutu) {
        const w = c.measureText(kelime).width * s;
        c.fillStyle = SIYAH; c.fillRect(bx - w / 2 - kutuPay * 2, yy - kelimeOlc.px * 0.78 - kutuPay, w + kutuPay * 4, kelimeOlc.px * 0.78 + kutuPay * 2);
        c.fillStyle = '#fff'; baslikFont(c, kelimeOlc.px);
      }
      ortala(c, kelime, bx, yy, s);
      yy += kutuPay; c.fillStyle = ana;
    }
    if (en) { c.font = `300 ${34 * u}px ${HN}`; c.fillStyle = enR; c.textAlign = 'center'; c.fillText(en, bx, yy + enH * 0.9); c.textAlign = 'left'; }
  }
  c.fillStyle = SIYAH;
}
function yasal(S, y, { renk = GRI, maxW = S.W - 2 * S.m - 40 * S.u, x = null } = {}) {
  const { c, a, u, cx } = S;
  c.fillStyle = renk; c.font = `400 ${19 * u}px ${HN}`; c.textAlign = x === null ? 'center' : 'left';
  for (const s of sar(c, kosulMetni(a), maxW).slice(0, x === null ? 3 : 4)) { c.fillText(s, x === null ? cx : x, y); y += 26 * u; }
  c.textAlign = 'left'; c.fillStyle = SIYAH;
}

/* ---- Afişlerde isteğe bağlı QR (a.qrGoster). Kapalıyken hiçbir çizim değişmez. ---- */
const S0 = (a, c, W, H, u, m) => ({ a, c, W, H, u, m, cx: W / 2 });
const QRB = 176, QR_BLOK_H = QRB + 96; // u: QR kenarı, QR + alt yazı yüksekliği
/** Sağ alt köşeye QR + kısa Macro Online yönlendirmesi. (sag, alt) bloğun sağ alt köşesi. */
function qrBlok(S, sag, alt, { renk = SIYAH, gri = GRI, zemin = null } = {}) {
  const { c, a, u } = S;
  const q = QRB * u, x = sag - q, y = alt - QR_BLOK_H * u;
  if (zemin) { const p = 22 * u; c.fillStyle = zemin; c.fillRect(x - p, y - p, q + 2 * p, QR_BLOK_H * u + 2 * p - 8 * u); }
  qrCiz(c, qrAdres(a), x, y, q, renk);
  const ry = y + q + 16 * u;
  c.fillStyle = renk; c.fillRect(x, ry, q, 1.5 * u);
  const ozel = (a.qrLink || '').trim();
  c.fillStyle = renk; c.font = `700 ${18 * u}px ${HN}`; aralikli(c, ozel ? 'QR KODU OKUTUN' : 'MACRO ONLINE', x, ry + 30 * u, 3 * u);
  c.fillStyle = gri; c.font = `400 ${16 * u}px ${HN}`;
  if (!ozel) { yaz(c, 'Okutun, sipariş verin,', x, ry + 54 * u); yaz(c, 'mağazadan teslim alın.', x, ry + 75 * u); }
  else yaz(c, 'Ayrıntılar için', x, ry + 54 * u);
  c.fillStyle = SIYAH;
  return { x, y, w: q, h: QR_BLOK_H * u };
}
/** Alt bölge: solda yasal metin (dikey ortalı), sağda QR bloğu */
function altQr(S, sol, sag, alt, { renk = GRI, onCiz = null } = {}) {
  const { c, a, u } = S;
  const b = qrBlok(S, sag, alt);
  const maxW = b.x - 56 * u - sol;
  c.font = `400 ${19 * u}px ${HN}`;
  const n = Math.min(4, sar(c, kosulMetni(a), maxW).length);
  let ty = b.y + b.h / 2 - ((n - 1) * 26 * u) / 2 + 6 * u;
  if (onCiz) ty = onCiz(sol, b.x - 56 * u, ty) ?? ty;
  yasal(S, ty, { renk, maxW, x: sol });
  return b;
}

// --- Klasik (ve Yılbaşı: aynı düzen, yeşil panel + yıldız + çam bandı)
async function kKlasik(S, yb = false) {
  const { c, a, W, H, u, m } = S;
  let y = await baslik(S);
  y += 44 * u;
  const ek = yb && !etiketler(a).some(e => /yılbaşı/i.test(e)) ? [['YILBAŞINA ÖZEL', 'dolu']] : [];
  y = cipSatirlari(S, cipListesi(a, ek), y);
  const qr = !!a.qrGoster, qrAlt = H - m - (yb ? 116 * u : 0);
  const yasalH = qr ? QR_BLOK_H * u + 44 * u - (yb ? 54 * u : 0) : 120 * u;
  const panelAlt = H - m - yasalH - (yb ? 170 * u : 0);
  const panelUst = Math.max(H * 0.43, y + 260 * u);
  urunAdi(S, y + 40 * u, panelUst - 40 * u);
  c.fillStyle = yb ? YESIL : SIYAH; c.fillRect(m, panelUst, W - 2 * m, panelAlt - panelUst);
  if (yb) { yildiz(c, m + 44 * u, panelUst + 46 * u, 22 * u, KIRMIZI); yildiz(c, W - m - 44 * u, panelUst + 46 * u, 22 * u, KIRMIZI); }
  else if (a.sezon) sezonRozet(S, W - m - 76 * u, panelUst);
  panelIcerik(S, { x: m, y: panelUst, w: W - 2 * m, h: panelAlt - panelUst }, yb ? { en: '#A9C2B5' } : {});
  if (qr) altQr(S, m, W - m, qrAlt);
  else yasal(S, panelAlt + 46 * u);
  if (yb) camBandi(S, H - 60 * u);
}
function camBandi(S, by) {
  const { c, W, u } = S;
  for (let i = 0, x = 40 * u; x < W - 20 * u; i++, x += 46 * u) {
    const s = (i % 3 === 1 ? 54 : 40) * u;
    ucgen(c, x, by - s * 0.55, s * 0.7, YESIL); ucgen(c, x, by, s * 0.9, YESIL);
    if (i % 5 === 2) yildiz(c, x, by - s * 1.32, 9 * u, KIRMIZI);
  }
}

// --- Çerçeve: çift ince çerçeve, ▲ KAMPANYA başlığı, panelde üçgen çentik
async function kCerceve(S) {
  const { c, a, W, H, u, cx } = S;
  c.strokeStyle = SIYAH; c.lineWidth = 3 * u; c.strokeRect(24 * u, 24 * u, W - 48 * u, H - 48 * u);
  c.lineWidth = u; c.strokeRect(34 * u, 34 * u, W - 68 * u, H - 68 * u);
  const m = 70 * u, S2 = { ...S, m };
  let y = await baslik(S2, m, m);
  y = cipSatirlari(S2, cipListesi(a), y + 40 * u);
  y += 56 * u;
  c.font = `600 ${20 * u}px ${HN}`;
  const t = 'KAMPANYA', tw = aralikGenislik(c, t, 8 * u), x = cx - (tw + 30 * u) / 2;
  ucgen(c, x + 8 * u, y, 16 * u, SIYAH); c.fillStyle = GRI; c.font = `600 ${20 * u}px ${HN}`; aralikli(c, t, x + 30 * u, y, 8 * u);
  const qr = !!a.qrGoster;
  const panelAlt = qr ? H - m - 10 * u - QR_BLOK_H * u - 44 * u : H - m - 150 * u;
  const panelUst = Math.max(H * 0.45, y + 250 * u);
  urunAdi(S2, y + 16 * u, panelUst - 36 * u);
  c.fillStyle = SIYAH; c.fillRect(m, panelUst, W - 2 * m, panelAlt - panelUst);
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(cx - 34 * u, panelUst); c.lineTo(cx + 34 * u, panelUst); c.lineTo(cx, panelUst + 30 * u); c.closePath(); c.fill();
  if (a.sezon) sezonRozet(S, W - m - 76 * u, panelUst);
  panelIcerik(S, { x: m, y: panelUst, w: W - 2 * m, h: panelAlt - panelUst });
  if (qr) altQr(S2, m, W - m, H - m - 10 * u, { onCiz: (sol, sag, ty) => {
    for (let i = 0; i < 3; i++) ucgen(c, sol + 6 * u + i * 30 * u, ty - 34 * u, 10 * u, i === 1 ? KIRMIZI : SIYAH);
    return ty + 10 * u;
  } });
  else {
    for (let i = 0; i < 3; i++) ucgen(c, cx - 30 * u + i * 30 * u, panelAlt + 58 * u, 10 * u, i === 1 ? KIRMIZI : SIYAH);
    yasal(S2, panelAlt + 104 * u);
  }
}

// --- Askılı etiket: delikli kart, ip, köşede çapraz Money şeridi
async function kAski(S) {
  const { c, a, W, H, u, cx } = S;
  c.fillStyle = ZEMIN; c.fillRect(0, 0, W, H);
  const x0 = 90 * u, y0 = 110 * u, x1 = W - 90 * u, y1 = H - 70 * u, kes = 90 * u;
  const yol = () => { c.beginPath(); c.moveTo(x0 + kes, y0); c.lineTo(x1 - kes, y0); c.lineTo(x1, y0 + kes); c.lineTo(x1, y1); c.lineTo(x0, y1); c.lineTo(x0, y0 + kes); c.closePath(); };
  c.save(); c.shadowColor = 'rgba(0,0,0,.12)'; c.shadowBlur = 30 * u; c.shadowOffsetY = 10 * u; c.fillStyle = '#fff'; yol(); c.fill(); c.restore();
  c.fillStyle = ZEMIN; c.beginPath(); c.arc(cx, 165 * u, 18 * u, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#C7C8CB'; c.lineWidth = 2 * u; c.stroke();
  c.strokeStyle = '#9A9BA0'; c.lineWidth = 3 * u; c.beginPath(); c.moveTo(cx, 0); c.bezierCurveTo(cx - 40 * u, 60 * u, cx + 40 * u, 100 * u, cx, 160 * u); c.stroke();
  if (a.money) {
    c.save(); yol(); c.clip();
    c.translate(x1 - 120 * u, y0 + 120 * u); c.rotate(Math.PI / 4);
    c.fillStyle = KIRMIZI; c.fillRect(-220 * u, -26 * u, 440 * u, 52 * u);
    c.fillStyle = '#fff'; c.font = `700 ${22 * u}px ${HN}`; aralikliOrta(c, "MONEY'E ÖZEL", 0, 8 * u, 3 * u);
    c.restore();
  }
  const logo = await logoYukle(a);
  if (logo) { const lw = 34 * u * logo.width / logo.height; c.drawImage(logo, cx - lw / 2, 236 * u, lw, 34 * u); }
  c.fillStyle = SIYAH; c.fillRect(x0 + 60 * u, 306 * u, x1 - x0 - 120 * u, 2 * u);
  // tarih · alt marka · etiketler (tek ya da iki satır)
  const parca = [tarihAraligi(a.bas, a.bit), ...cipListesi({ ...a, money: false }).map(x => x[0])].filter(Boolean);
  let infoY = 356 * u;
  if (parca.length) {
    const maxW = x1 - x0 - 200 * u;
    c.fillStyle = GRI; let px = 22 * u;
    const tek = parca.join('  ·  ');
    for (; px > 15 * u; px -= u) { c.font = `600 ${px}px ${HN}`; if (aralikGenislik(c, tek, 3 * u) <= maxW) break; }
    if (aralikGenislik(c, tek, 3 * u) <= maxW) aralikliOrta(c, tek, cx, infoY, 3 * u);
    else {
      const yarim = Math.ceil(parca.length / 2);
      c.font = `600 ${16 * u}px ${HN}`;
      aralikliOrta(c, parca.slice(0, yarim).join('  ·  '), cx, infoY - 10 * u, 3 * u);
      aralikliOrta(c, parca.slice(yarim).join('  ·  '), cx, infoY + 16 * u, 3 * u); infoY += 16 * u;
    }
  }
  panelIcerik(S, { x: x0 + 20 * u, y: infoY + 24 * u, w: x1 - x0 - 40 * u, h: 950 * u - infoY - 24 * u }, { ana: SIYAH, en: GRI, eski: '#9A9BA0', kelimeKutu: true });
  if (a.qrGoster) { // QR sağda; ürün adı, kesik çizgi ve yasal metin sol sütunda
    const qs = x1 - 50 * u, solX = x0 + 50 * u, solSag = qs - QRB * u - 50 * u;
    urunAdi(S, 960 * u, 1150 * u, { maxW: solSag - solX, cx: (solX + solSag) / 2, maxPx: 88 * u, maxSatir: 2 });
    c.strokeStyle = '#C7C8CB'; c.lineWidth = 2 * u; c.setLineDash([8 * u, 8 * u]);
    c.beginPath(); c.moveTo(solX - 10 * u, 1172 * u); c.lineTo(solSag, 1172 * u); c.stroke(); c.setLineDash([]);
    qrBlok(S, qs, y1 - 36 * u);
    yasal(S, 1222 * u, { maxW: solSag - solX, x: solX });
  } else {
  urunAdi(S, 960 * u, 1150 * u, { maxW: x1 - x0 - 120 * u, maxPx: 96 * u, maxSatir: 2 });
  c.strokeStyle = '#C7C8CB'; c.lineWidth = 2 * u; c.setLineDash([8 * u, 8 * u]);
  c.beginPath(); c.moveTo(x0 + 40 * u, 1172 * u); c.lineTo(x1 - 40 * u, 1172 * u); c.stroke(); c.setLineDash([]);
  yasal(S, 1226 * u, { maxW: x1 - x0 - 100 * u });
  }
}

// --- Fotoğraflı: üstte fotoğraf (çipler üzerinde), altta siyah bant: solda vurgu, sağda kelime + ürün
async function kFoto(S) {
  const { c, a, v, W, H, u, m, cx } = S;
  const logo = await logoYukle(a);
  if (logo) c.drawImage(logo, m, m - 6 * u, 34 * u * logo.width / logo.height, 34 * u);
  const ar = tarihAraligi(a.bas, a.bit);
  c.fillStyle = SIYAH; if (ar) { c.font = `600 ${22 * u}px ${HN}`; aralikliSag(c, ar, W - m, m + 22 * u, 3 * u); }
  const fy = 120 * u, fh = 640 * u;
  const foto = await fotoResim(a.foto);
  if (foto) {
    const o = Math.max(W / foto.width, fh / foto.height), sw = W / o, sh = fh / o;
    const oy = (foto.height - sh) * ((+a.fotoY >= 0 ? +a.fotoY : 50) / 100);
    c.drawImage(foto, (foto.width - sw) / 2, oy, sw, sh, 0, fy, W, fh);
  } else {
    c.fillStyle = ZEMIN; c.fillRect(0, fy, W, fh);
    c.strokeStyle = '#C7C8CB'; c.lineWidth = 4 * u; c.strokeRect(cx - 60 * u, fy + fh / 2 - 60 * u, 120 * u, 86 * u);
    c.beginPath(); c.arc(cx, fy + fh / 2 - 17 * u, 24 * u, 0, Math.PI * 2); c.stroke();
    c.fillStyle = '#9A9BA0'; c.font = `600 ${20 * u}px ${HN}`; aralikliOrta(c, 'FOTOĞRAF EKLEYİN', cx, fy + fh / 2 + 80 * u, 4 * u);
  }
  cipSatirlari(S, cipListesi(a).map(([t, k]) => [t, k === 'cizgi' ? 'dolu' : k]), fy + 30 * u, { hiza: 'sol' });
  if (a.qrGoster) qrBlok(S, W - m, fy + fh - 34 * u, { zemin: '#fff' });
  const by = fy + fh, bh = 470 * u;
  c.fillStyle = SIYAH; c.fillRect(0, by, W, bh);
  const solW = (W - 2 * m) * 0.56;
  panelIcerik(S, { x: m - 30 * u, y: by, w: solW, h: bh }, { kelimeYok: true, enYok: true, ustYok: true });
  const ax = m + solW + 6 * u;
  c.fillStyle = '#fff'; c.fillRect(ax, by + 80 * u, 3 * u, bh - 160 * u);
  // sağ sütun
  const x = ax + 32 * u, colW = W - m - x;
  const ust = v.ust || '', kelime = v.kelime || '', en = a.ingilizce === false ? '' : (a.enOzel || v.en || '');
  const urun = buyuk(a.urun || 'Ürün / kategori adı'), altSatir = (a.urunAlt || '').trim();
  const kel = kelime ? sigdir(c, kelime, colW, 110 * u, baslikFont, 20 * u) : null;
  let upx = kelime ? 50 * u : 76 * u, usx, us;
  for (; upx > 24 * u; upx -= 2 * u) { usx = baslikFont(c, upx); us = sar(c, urun, colW, usx); if (us.length <= 3 && us.every(s => c.measureText(s).width * usx <= colW)) break; }
  const h = (ust ? 44 * u : 0) + (kel ? kel.px * 0.8 + 18 * u : 0) + (en ? 50 * u : 0) + 30 * u + us.length * upx * 0.98 + (altSatir ? 40 * u : 0);
  let y = by + (bh - h) / 2;
  c.fillStyle = '#fff';
  if (ust) { c.font = `600 ${24 * u}px ${HN}`; aralikli(c, ust, x, y + 26 * u, 5 * u); y += 44 * u; }
  if (kel) { y += kel.px * 0.8; yaz(c, kelime, x, y, baslikFont(c, kel.px)); y += 18 * u; }
  if (en) { c.fillStyle = '#BDBEC2'; c.font = `300 ${30 * u}px ${HN}`; c.fillText(en, x, y + 34 * u); y += 50 * u; }
  y += 30 * u; c.fillStyle = '#fff'; usx = baslikFont(c, upx);
  for (const s of us) { y += upx * 0.98; yaz(c, s, x, y - upx * 0.06, usx); }
  if (altSatir) { c.fillStyle = '#BDBEC2'; c.font = `500 ${22 * u}px ${HN}`; aralikli(c, buyuk(altSatir), x, y + 36 * u, 3 * u); }
  yasal(S, by + bh + 64 * u);
}

async function cizKampanya(a, canvas, olcek = 1) {
  const [mmW, mmH] = BOYUT[a.boyut] || BOYUT.A4;
  const dpi = a.boyut === 'A3' ? 150 : DPI;
  const W = Math.round(mmW / 25.4 * dpi * olcek), H = Math.round(mmH / 25.4 * dpi * olcek);
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d');
  const u = W / 1000, m = 60 * u, cx = W / 2;
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.fillStyle = SIYAH; c.textBaseline = 'alphabetic';
  const v = (TURLER[a.tur] || TURLER.yuzde).kur(a);
  const S = { c, a, v, W, H, u, m, cx };
  switch (KONSEPT[a.konsept] ? a.konsept : 'klasik') {
    case 'cerceve': await kCerceve(S); break;
    case 'aski': await kAski(S); break;
    case 'foto': await kFoto(S); break;
    case 'yilbasi': await kKlasik(S, true); break;
    default: await kKlasik(S);
  }
  return { W, H, mmW, mmH };
}


/* ======================= QR afişi: Tıkla Gel Al ======================= */
/** QR'ın açtığı karşılama sayfası (al/index.html): uygulamayı aç / indir + mağaza seçimi tarifi */
export const QR_SAYFA = 'https://maceylannn.github.io/macrobusiness/al/';
export const qrAdres = a => (a.qrLink || '').trim() || `${QR_SAYFA}?m=${encodeURIComponent((a.magaza || 'Bornova Macrocenter').trim())}`;

/** QR şablonları (a.qrKonsept). Kampanya konseptlerinden ayrıdır; onları etkilemez. */
export const QR_KONSEPT = {
  klasik: { ad: 'Klasik', alt: 'Büyük başlık, çerçeveli QR ve 3 adım' },
  bant:   { ad: 'Siyah Bant', alt: 'Üstte siyah bant, beyaz kartta QR' },
  kart:   { ad: 'Kasa Kartı', alt: 'Kasa ve raf için: büyük QR, kısa yazı' },
};
const tiklaGelAl = a => !(a.qrLink || '').trim(); // karşılama sayfası mı, serbest bağlantı mı

/** Uygulama mağazası simgeleri (marka logosu değil; siyah-beyaz, ince çizgi) */
function telefonIkon(c, x, y, h, renk, lw) { // akıllı telefon + aşağı ok
  const w = h * 0.58, r = h * 0.12;
  c.strokeStyle = renk; c.lineWidth = lw; c.lineJoin = 'round'; c.lineCap = 'round';
  c.beginPath(); c.roundRect(x, y, w, h, r); c.stroke();
  c.beginPath(); c.moveTo(x + w * 0.38, y + h * 0.1); c.lineTo(x + w * 0.62, y + h * 0.1); c.stroke();
  c.beginPath(); c.moveTo(x + w / 2, y + h * 0.3); c.lineTo(x + w / 2, y + h * 0.68);
  c.moveTo(x + w * 0.3, y + h * 0.52); c.lineTo(x + w / 2, y + h * 0.7); c.lineTo(x + w * 0.7, y + h * 0.52); c.stroke();
  return w;
}
function oynatIkon(c, x, y, h, renk, lw) { // yuvarlatılmış oynat üçgeni
  const w = h * 0.86;
  c.strokeStyle = renk; c.lineWidth = lw; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y + h / 2); c.lineTo(x, y + h); c.closePath(); c.stroke();
  c.beginPath(); c.moveTo(x + w * 0.02, y + h * 0.04); c.lineTo(x + w * 0.52, y + h * 0.5); c.lineTo(x + w * 0.02, y + h * 0.96); c.stroke();
  return w;
}
/** "App Store" + "Google Play" rozetleri. hiza: 'orta' | 'sol'. Genişliği döner. */
function rozetler(c, x, y, u, { hiza = 'orta', renk = SIYAH, zemin = '#fff', h = 58 } = {}) {
  const yuk = h * u, ikonH = yuk * 0.5, ara = 18 * u, ic = 20 * u;
  const l = [['App Store', telefonIkon, 'İNDİRİN'], ['Google Play', oynatIkon, 'İNDİRİN']];
  c.font = `700 ${yuk * 0.36}px ${HN}`;
  const gen = l.map(([t]) => ic + ikonH * 0.86 + 14 * u + Math.max(c.measureText(t).width, 0) + ic);
  const top = gen[0] + gen[1] + ara;
  let x0 = hiza === 'orta' ? x - top / 2 : x;
  l.forEach(([t, ikon, ust], i) => {
    c.fillStyle = renk; c.beginPath(); c.roundRect(x0, y, gen[i], yuk, yuk * 0.22); c.fill();
    const iw = ikon(c, x0 + ic, y + (yuk - ikonH) / 2, ikonH, zemin, 2.4 * u);
    const tx = x0 + ic + ikonH * 0.86 + 14 * u;
    c.fillStyle = zemin; c.font = `500 ${yuk * 0.2}px ${HN}`; aralikli(c, ust, tx, y + yuk * 0.42, 2 * u);
    c.font = `700 ${yuk * 0.36}px ${HN}`; yaz(c, t, tx, y + yuk * 0.8);
    x0 += gen[i] + ara;
  });
  return top;
}
/** Çerçeveli QR. Çerçeve, QR'ın sessiz alanının (≥4 modül) dışında kalır. Kutunun toplam yüksekliğini döner. */
function qrKutu(c, a, cx, ust, q, u, { renk = SIYAH, zemin = null, cift = true } = {}) {
  const bosluk = Math.max(58 * u, q * 0.13), qx = cx - q / 2, qy = ust + bosluk;
  const sol = qx - bosluk, sag = qx + q + bosluk, alt = ust + q + 2 * bosluk;
  if (zemin) { c.fillStyle = zemin; c.fillRect(sol, ust, sag - sol, alt - ust); }
  c.strokeStyle = renk;
  if (cift) { c.lineWidth = 2 * u; c.strokeRect(sol, ust, sag - sol, alt - ust); c.lineWidth = 1 * u; c.strokeRect(sol + 10 * u, ust + 10 * u, sag - sol - 20 * u, alt - ust - 20 * u); }
  const kk = 30 * u; c.lineWidth = 7 * u; c.lineCap = 'butt';
  for (const [x0, y0, dx, dy] of [[sol, ust, 1, 1], [sag, ust, -1, 1], [sol, alt, 1, -1], [sag, alt, -1, -1]]) {
    c.beginPath(); c.moveTo(x0, y0 + dy * kk); c.lineTo(x0, y0); c.lineTo(x0 + dx * kk, y0); c.stroke();
  }
  qrCiz(c, qrAdres(a), qx, qy, q);
  return alt - ust;
}
const qrBosluk = (q, u) => Math.max(58 * u, q * 0.13);
/** 3 adım (Tıkla Gel Al) ya da serbest bağlantıda tek satır */
function qrAdimlar(S, y, renk = SIYAH, gri = GRI) {
  const { c, a, W, u, m } = S;
  if (!tiklaGelAl(a)) { c.fillStyle = gri; c.font = `400 ${26 * u}px ${HN}`; ortala(c, 'Telefonunuzun kamerasını QR koda tutun', W / 2, y + 30 * u); return; }
  const ad = [['OKUTUN', 'Kamerayı QR koda tutun'], ['AÇIN', 'Migros uygulaması\nyoksa indirin'], ['TESLİM ALIN', 'Tıkla Gel Al ile\nmağazadan']];
  const sw = (W - 2 * m) / 3;
  ad.forEach(([t, alt], i) => {
    const x = m + sw * i + sw / 2;
    c.fillStyle = renk; c.beginPath(); c.arc(x, y, 30 * u, 0, Math.PI * 2); c.fill();
    c.fillStyle = renk === SIYAH ? '#fff' : SIYAH; const bs = baslikFont(c, 36 * u); ortala(c, String(i + 1), x, y + 13 * u, bs);
    c.fillStyle = renk; c.font = `700 ${23 * u}px ${HN}`; aralikliOrta(c, t, x, y + 74 * u, 3 * u);
    c.fillStyle = gri; c.font = `400 ${21 * u}px ${HN}`;
    alt.split('\n').forEach((s2, j) => ortala(c, s2, x, y + 106 * u + j * 27 * u));
    if (i) { c.fillStyle = '#C7C8CB'; c.fillRect(m + sw * i, y - 20 * u, 1.5 * u, 150 * u); }
  });
}
function magazaCip(c, mag, cx, y, u, { renk = SIYAH, yazi = '#fff' } = {}) {
  c.font = `600 ${24 * u}px ${HN}`;
  const mw = aralikGenislik(c, mag, 4 * u) + 96 * u, mh = 56 * u;
  c.fillStyle = renk; c.fillRect(cx - mw / 2, y, mw, mh);
  ucgen(c, cx - mw / 2 + 34 * u, y + mh / 2 + 9 * u, 20 * u, yazi);
  c.fillStyle = yazi; c.font = `600 ${24 * u}px ${HN}`; aralikli(c, mag, cx - mw / 2 + 58 * u, y + mh / 2 + 9 * u, 4 * u);
  return mh;
}
/** Alt şerit: İngilizce satır, çizgi, rozetler ve Macro Online logosu */
async function qrAlt(S, { renk = SIYAH, gri = GRI } = {}) {
  const { c, a, W, H, u, m, cx } = S;
  const altY = H - m;
  if (a.ingilizce !== false) { c.fillStyle = gri; c.font = `300 ${25 * u}px ${HN}`; ortala(c, a.enOzel || (tiklaGelAl(a) ? 'Scan to order online and pick up in store' : 'Scan with your phone camera'), cx, altY - 104 * u); }
  c.fillStyle = renk; c.fillRect(m, altY - 80 * u, W - 2 * m, 1.5 * u);
  if (tiklaGelAl(a)) {
    c.fillStyle = gri; c.font = `600 ${16 * u}px ${HN}`; aralikli(c, 'MIGROS UYGULAMASI', m, altY - 46 * u, 3 * u);
    rozetler(c, m, altY - 34 * u, u, { hiza: 'sol', h: 46 });
    const mo = await resim('img/macroonline_siyah.png');
    if (mo) c.drawImage(mo, W - m - 26 * u * mo.width / mo.height, altY - 26 * u, 26 * u * mo.width / mo.height, 26 * u);
  } else {
    const lg = await resim('img/logo_siyah.png');
    if (lg) c.drawImage(lg, cx - 13 * u * lg.width / lg.height, altY - 34 * u, 26 * u * lg.width / lg.height, 26 * u);
  }
}
const QR_ALT_YUK = 150; // qrAlt'ın kapladığı yükseklik (u)

async function cizQr(a, canvas, olcek = 1) {
  const [mmW, mmH] = BOYUT[a.boyut] || BOYUT.A4;
  const dpi = a.boyut === 'A3' ? 150 : DPI;
  const W = Math.round(mmW / 25.4 * dpi * olcek), H = Math.round(mmH / 25.4 * dpi * olcek);
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d');
  const u = W / 1000, m = 60 * u, cx = W / 2;
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.textBaseline = 'alphabetic';
  const S = { c, a, W, H, u, m, cx };
  const bas = buyuk(a.urun || 'Tıkla Gel Al');
  const altMetin = a.urunAlt || (tiklaGelAl(a) ? "Macro Online'dan sipariş verin, mağazadan teslim alın." : '');
  const mag = buyuk(a.magaza || 'Bornova Macrocenter');
  const ustEt = tiklaGelAl(a) ? 'MAĞAZADAN TESLİM' : 'QR KOD';
  const sablon = QR_KONSEPT[a.qrKonsept] ? a.qrKonsept : 'klasik';

  if (sablon === 'bant') {
    const bantH = 600 * u;
    c.fillStyle = SIYAH; c.fillRect(0, 0, W, bantH);
    const lb = await resim('img/logo_beyaz.png');
    if (lb) c.drawImage(lb, m, m, 34 * u * lb.width / lb.height, 34 * u);
    c.fillStyle = '#fff'; c.font = `600 ${21 * u}px ${HN}`; aralikliSag(c, ustEt, W - m, m + 27 * u, 4 * u);
    c.fillStyle = '#5A5B5F'; c.fillRect(m, m + 62 * u, W - 2 * m, 1.5 * u);
    const b = sigdir(c, bas, W - 2 * m, 150 * u, baslikFont, 40 * u);
    c.fillStyle = '#fff'; ortala(c, bas, cx, 300 * u, baslikFont(c, b.px));
    let y = 360 * u; c.fillStyle = '#BDBEC2'; c.font = `400 ${29 * u}px ${HN}`;
    for (const s2 of sar(c, altMetin, W - 2 * m - 80 * u).slice(0, 2)) { ortala(c, s2, cx, y); y += 38 * u; }
    magazaCip(c, mag, cx, 430 * u, u, { renk: '#fff', yazi: SIYAH });
    // QR kartı bandın kenarına biner
    const adimY = H - m - QR_ALT_YUK * u - 190 * u;
    const ust = bantH - 80 * u;
    const q = Math.min(430 * u, (adimY - 70 * u - ust) / 1.26);
    const kutuW = q + 2 * qrBosluk(q, u);
    c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(cx - kutuW / 2 + 8 * u, ust + 12 * u, kutuW, kutuW);
    qrKutu(c, a, cx, ust, q, u, { zemin: '#fff', cift: false });
    c.strokeStyle = SIYAH; c.lineWidth = 2 * u; c.strokeRect(cx - kutuW / 2, ust, kutuW, kutuW);
    qrAdimlar(S, adimY);
    await qrAlt(S);
    return { W, H, mmW, mmH };
  }

  if (sablon === 'kart') {
    const lg = await resim('img/logo_siyah.png');
    if (lg) c.drawImage(lg, cx - 19 * u * lg.width / lg.height, m, 38 * u * lg.width / lg.height, 38 * u);
    c.fillStyle = SIYAH; c.font = `600 ${20 * u}px ${HN}`; aralikliOrta(c, ustEt, cx, m + 92 * u, 5 * u);
    const altBlok = 330 * u;
    const ust = m + 140 * u, q = Math.min(W - 2 * m - 160 * u, H - ust - altBlok - m - QR_ALT_YUK * u + 40 * u - 2 * qrBosluk(W * 0.6, u));
    const kh = qrKutu(c, a, cx, ust, q, u, { cift: false });
    let y = ust + kh + 110 * u;
    const b = sigdir(c, bas, W - 2 * m, 120 * u, baslikFont, 36 * u);
    c.fillStyle = SIYAH; ortala(c, bas, cx, y, baslikFont(c, b.px));
    y += 52 * u;
    if (altMetin) { c.fillStyle = GRI; c.font = `400 ${27 * u}px ${HN}`; for (const s2 of sar(c, altMetin, W - 2 * m - 60 * u).slice(0, 2)) { ortala(c, s2, cx, y); y += 36 * u; } }
    c.fillStyle = SIYAH; c.font = `600 ${21 * u}px ${HN}`; aralikliOrta(c, '▲  ' + mag, cx, y + 26 * u, 4 * u);
    await qrAlt(S);
    return { W, H, mmW, mmH };
  }

  // Klasik
  const logo = await resim('img/logo_siyah.png');
  if (logo) c.drawImage(logo, m, m, 34 * u * logo.width / logo.height, 34 * u);
  c.fillStyle = SIYAH; c.font = `600 ${21 * u}px ${HN}`; aralikliSag(c, ustEt, W - m, m + 27 * u, 4 * u);
  c.fillRect(m, m + 62 * u, W - 2 * m, 3 * u);
  let y = m + 62 * u + 160 * u;
  const b = sigdir(c, bas, W - 2 * m, 160 * u, baslikFont, 40 * u);
  c.fillStyle = SIYAH; ortala(c, bas, cx, y, baslikFont(c, b.px));
  y += 60 * u;
  c.fillStyle = GRI; c.font = `400 ${30 * u}px ${HN}`;
  for (const s2 of sar(c, altMetin, W - 2 * m - 80 * u).slice(0, 2)) { ortala(c, s2, cx, y); y += 40 * u; }
  y += 10 * u;
  y += magazaCip(c, mag, cx, y, u) + 40 * u;
  c.fillStyle = SIYAH; c.font = `600 ${19 * u}px ${HN}`; aralikliOrta(c, 'TELEFONUNUZUN KAMERASIYLA OKUTUN', cx, y + 4 * u, 4 * u);
  const adimY = H - m - QR_ALT_YUK * u - 190 * u, ust = y + 34 * u;
  const q = Math.min(450 * u, (adimY - 60 * u - ust) / 1.26);
  qrKutu(c, a, cx, ust, q, u);
  qrAdimlar(S, adimY);
  await qrAlt(S);
  return { W, H, mmW, mmH };
}

/** Yalnızca QR kodu: beyaz zemin, 4 modül sessiz alan, yüksek çözünürlük PNG */
export async function qrPng(a, piksel = 1600) {
  const { qrMatris } = await import('./qr.js');
  const mtr = qrMatris(qrAdres(a)), N = mtr.length, mod = Math.floor(piksel / (N + 8)), W = mod * (N + 8);
  const cv = document.createElement('canvas'); cv.width = cv.height = W;
  const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, W, W); c.fillStyle = SIYAH;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (mtr[y][x]) c.fillRect((x + 4) * mod, (y + 4) * mod, mod, mod);
  return new Promise(ok => cv.toBlob(ok, 'image/png'));
}

/**
 * Afiş türüne göre çizer. tur yoksa eski ürün afişi (fiyat / indirim).
 * kayit verilirse metinler çizilmez, bu diziye yazılır (PowerPoint çıktısı için).
 */
/* ======================= Duyuru afişi ======================= */
export const DUYURU_KONSEPT = {
  klasik: { ad: 'Klasik', alt: 'Beyaz zemin, siyah bilgi kutusu' },
  siyah: { ad: 'Siyah', alt: 'Siyah zemin, ekran ve vitrin için' },
};
export const DUYURU_SABLON = {
  envanter: { ad: 'Envanter sayımı', alanlar: ['tarih', 'saat1', 'saat2', 'tarih2'] },
  erken: { ad: 'Erken kapanış', alanlar: ['tarih', 'saat1', 'neden'] },
  gec: { ad: 'Geç açılış', alanlar: ['tarih', 'saat1', 'neden'] },
  saatler: { ad: 'Özel gün çalışma saatleri', alanlar: ['neden', 'saatler'] },
  tadilat: { ad: 'Yenileme çalışması', alanlar: ['neden', 'tarih', 'tarih2'] },
  genel: { ad: 'Serbest duyuru', alanlar: ['tarih', 'saat1', 'saat2'] },
};
const GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const EN_AY = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const gunYazi = t => { if (!t) return '…'; const d = new Date(t + 'T12:00'); return `${d.getDate()} ${AY_K[d.getMonth()]} ${GUN[d.getDay()]}`; };
const enGun = t => { if (!t) return '…'; const d = new Date(t + 'T12:00'); return `${d.getDate()} ${EN_AY[d.getMonth()]}`; };
const saatYaz = s => (s || '…').replace(':', '.');
/** Duyuru metni (TR + EN) seçilen şablondan; kullanıcı düzenlediyse a.metin / a.enOzel esas alınır */
export function duyuruMetni(a) {
  const T = gunYazi(a.tarih), s1 = saatYaz(a.saat1), s2 = a.saat2 ? saatYaz(a.saat2) : '', neden = (a.neden || '').trim();
  const tesekkur = 'Anlayışınız için teşekkür eder, sizleri yeniden ağırlamaktan mutluluk duyarız.';
  switch (a.duyuruSablon) {
    case 'envanter': {
      const ayri = a.tarih2 && a.tarih2 !== a.tarih;
      return {
        tr: ayri ? `Mağazamız envanter sayımı nedeniyle ${T} günü saat ${s1} itibarıyla satışa kapanacak, ${gunYazi(a.tarih2)} günü saat ${s2 || '…'} itibarıyla yeniden hizmetinizde olacaktır. ${tesekkur}`
          : s2 ? `Mağazamız ${T} günü, envanter sayımı nedeniyle saat ${s1} ile ${s2} arasında satışa kapalı olacaktır. ${tesekkur}`
          : `Mağazamız ${T} günü, envanter sayımı nedeniyle saat ${s1} itibarıyla satışa kapanacaktır. ${tesekkur}`,
        en: `Dear guests, our store will be closed for an inventory count on ${enGun(a.tarih)}${s2 && !ayri ? ` between ${s1} and ${s2}` : ` from ${s1}`}. Thank you for your understanding.`,
        panel: { ust: gunYazi(a.tarih), alt: ayri ? `SAAT ${s1} İTİBARIYLA KAPALI` : s2 ? `${s1} – ${s2} · SATIŞA KAPALI` : `SAAT ${s1} İTİBARIYLA KAPALI`, ek: ayri ? `${gunYazi(a.tarih2)} · ${s2 || '…'} AÇIK` : '' },
      };
    }
    case 'erken': return {
      tr: `Mağazamız ${T} günü${neden ? `, ${neden} nedeniyle` : ''} saat ${s1} itibarıyla kapanacaktır. ${tesekkur}`,
      en: `Dear guests, our store will close early at ${s1} on ${enGun(a.tarih)}. Thank you for your understanding.`,
      panel: { ust: gunYazi(a.tarih), alt: `SAAT ${s1} İTİBARIYLA KAPALI` },
    };
    case 'gec': return {
      tr: `Mağazamız ${T} günü${neden ? `, ${neden} nedeniyle` : ''} saat ${s1} itibarıyla hizmet vermeye başlayacaktır. ${tesekkur}`,
      en: `Dear guests, our store will open at ${s1} on ${enGun(a.tarih)}. Thank you for your understanding.`,
      panel: { ust: gunYazi(a.tarih), alt: `SAAT ${s1} İTİBARIYLA AÇIK` },
    };
    case 'saatler': return {
      tr: `${neden || 'Özel günler'} süresince mağazamızın çalışma saatleri aşağıdaki gibidir. Keyifli alışverişler dileriz.`,
      en: `Our opening hours during ${neden ? 'the holiday' : 'special days'} are listed below.`,
      satirlar: (a.saatler || '').split('\n').map(x => x.trim()).filter(Boolean).map(x => { const m = x.match(/^(.*?)[\s·:|-]+(\d{1,2}[.:]\d{2}\s*[-–]\s*\d{1,2}[.:]\d{2}|kapalı)$/i); return m ? [m[1].trim(), m[2].replace(/:/g, '.').replace(/\s*[-–]\s*/, ' – ')] : [x, '']; }),
    };
    case 'tadilat': return {
      tr: `Sizlere daha iyi hizmet verebilmek için ${neden || 'mağazamızda'} yenileme çalışması yapılmaktadır. Çalışmalar süresince yaşanabilecek aksaklıklar için anlayışınıza teşekkür ederiz.`,
      en: 'We are renovating to serve you better. Thank you for your understanding.',
      panel: a.tarih ? { ust: a.tarih2 ? `${gunYazi(a.tarih)} – ${gunYazi(a.tarih2)}`.replace(/ (Pazartesi|Salı|Çarşamba|Perşembe|Cuma|Cumartesi|Pazar)/g, '') : gunYazi(a.tarih), alt: 'YENİLEME ÇALIŞMASI' } : null,
    };
    default: return {
      tr: '', en: '',
      panel: a.tarih ? { ust: gunYazi(a.tarih), alt: a.saat1 ? (a.saat2 ? `${saatYaz(a.saat1)} – ${saatYaz(a.saat2)}` : `SAAT ${saatYaz(a.saat1)}`) : '' } : null,
    };
  }
}
const ADRES_TABLO = { 'bornova macrocenter': 'Evka 3 Mah., 113 Sk., No: 56/A, Bornova/İzmir · Utopia Suit' };

async function cizDuyuru(a, canvas, olcek = 1) {
  const [mmW, mmH] = BOYUT[a.boyut] || BOYUT.A4;
  const ekran = a.boyut === 'HIKAYE' || a.boyut === 'EKRAN';
  const dpi = ekran ? EKRAN_DPI : a.boyut === 'A3' ? 150 : DPI;
  const W = Math.round(mmW / 25.4 * dpi * olcek), H = Math.round(mmH / 25.4 * dpi * olcek);
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d');
  const yatay = W > H;
  const u = (yatay ? H * 1.25 : W) / 1000, m = 64 * u;
  const koyu = a.duyuruKonsept === 'siyah';
  const ON = koyu ? '#fff' : SIYAH, ARKA = koyu ? SIYAH : '#fff', SOLUK = koyu ? '#A9AAAE' : GRI;
  c.fillStyle = ARKA; c.fillRect(0, 0, W, H); c.textBaseline = 'alphabetic';
  const v = duyuruMetni(a);
  const metin = ((a.metinElle || a.duyuruSablon === 'genel') && (a.metin || '').trim()) ? a.metin.trim() : (v.tr || 'Duyuru metnini yazın.');
  const en = a.ingilizce !== false ? ((a.enOzel || '').trim() || v.en) : '';
  const mag = (a.magaza || 'Bornova Macrocenter').trim();
  const adres = (a.adres ?? ADRES_TABLO[mag.toLocaleLowerCase('tr-TR')] ?? '').trim();
  const hitap = (a.urun ?? 'Sevgili misafirlerimiz,').trim();

  // Üst: logo + DUYURU + çizgi
  const logo = await resim(koyu ? 'img/logo_beyaz.png' : 'img/logo_siyah.png');
  if (logo) c.drawImage(logo, m, m, 36 * u * logo.width / logo.height, 36 * u);
  c.fillStyle = ON; c.font = `600 ${22 * u}px ${HN}`; aralikliSag(c, (a.etiketUst || 'DUYURU').toLocaleUpperCase('tr-TR'), W - m, m + 28 * u, 5 * u);
  c.fillRect(m, m + 66 * u, W - 2 * m, 3 * u);

  // Alt: mağaza künyesi
  const altH = (adres ? 150 : 110) * u + (en ? 60 * u : 0);
  const altY = H - m - altH;
  // Sütunlar: yatayda metin solda, bilgi kutusu sağda
  const solW = yatay ? (W - 2 * m) * 0.56 : W - 2 * m;
  const panelX = yatay ? m + solW + 50 * u : m, panelW = yatay ? W - m - panelX : W - 2 * m;
  const icerikUst = m + 66 * u + 70 * u, icerikAlt = altY - 40 * u;

  // Bilgi kutusu yüksekliği
  const satirlar = v.satirlar || [];
  const panel = v.panel && (v.panel.ust || v.panel.alt) ? v.panel : null;
  const panelH = satirlar.length ? (70 + satirlar.length * 74) * u : panel ? (panel.ek ? 300 : 240) * u : 0;

  // Metin boyutu: sığana kadar küçült
  let f = 44 * u, bas, sat;
  for (let i = 0; i < 30; i++) {
    const hb = sigdir(c, buyuk(hitap), solW, Math.min(120 * u, f * 2.6), baslikFont, 30 * u);
    c.font = `400 ${f}px ${HN}`;
    sat = metin.split('\n').flatMap(p => p.trim() ? sar(c, p, solW) : ['']);
    bas = hb;
    const yuk = hb.px + 40 * u + sat.length * f * 1.38 + (yatay ? 0 : panelH + 60 * u);
    if (yuk <= icerikAlt - icerikUst || f < 22 * u) break;
    f *= 0.93;
  }
  const govdeH = bas.px + 40 * u + sat.length * f * 1.38;
  const toplam = govdeH + (yatay ? 0 : panelH + 60 * u);
  let y = icerikUst + Math.max(0, (icerikAlt - icerikUst - toplam) * (ekran ? 0.45 : 0.3));
  if (yatay) y = icerikUst + Math.max(0, (icerikAlt - icerikUst - govdeH) * 0.4);
  c.fillStyle = ON; const sx = baslikFont(c, bas.px); yaz(c, buyuk(hitap), m, y + bas.px * 0.8, sx);
  y += bas.px + 40 * u;
  c.font = `400 ${f}px ${HN}`; c.fillStyle = ON;
  for (const s2 of sat) { y += f * 1.1; if (s2) yaz(c, s2, m, y); y += f * 0.28; }

  // Bilgi kutusu
  if (panelH) {
    const py = yatay ? icerikUst + Math.max(0, (icerikAlt - icerikUst - panelH) * 0.4) : y + 60 * u;
    c.fillStyle = ON; c.fillRect(panelX, py, panelW, panelH);
    c.fillStyle = ARKA;
    if (satirlar.length) {
      c.font = `600 ${20 * u}px ${HN}`; aralikli(c, 'ÇALIŞMA SAATLERİ', panelX + 36 * u, py + 52 * u, 4 * u);
      satirlar.forEach(([g, s2], i) => {
        const sy = py + 70 * u + i * 74 * u;
        c.fillStyle = koyu ? '#D4D5D8' : '#3A3B3F'; c.fillRect(panelX + 36 * u, sy, panelW - 72 * u, 1.5 * u);
        c.fillStyle = ARKA; c.font = `400 ${30 * u}px ${HN}`; yaz(c, g, panelX + 36 * u, sy + 48 * u);
        const ksx = baslikFont(c, 40 * u); const w = c.measureText(s2.toLocaleUpperCase('tr-TR')).width * ksx;
        yaz(c, s2.toLocaleUpperCase('tr-TR'), panelX + panelW - 36 * u - w, sy + 50 * u, ksx);
      });
    } else {
      const ust = buyuk(panel.ust || ''), pcx = panelX + panelW / 2;
      const b2 = sigdir(c, ust, panelW - 80 * u, 96 * u, baslikFont, 30 * u);
      c.fillStyle = ARKA; ortala(c, ust, pcx, py + 64 * u + b2.px * 0.8, baslikFont(c, b2.px));
      c.font = `600 ${26 * u}px ${HN}`; c.fillStyle = ARKA;
      const alt = (panel.alt || '').toLocaleUpperCase('tr-TR');
      let ah = 26 * u; while (aralikGenislik(c, alt, 4 * u) > panelW - 60 * u && ah > 14 * u) { ah *= 0.94; c.font = `600 ${ah}px ${HN}`; }
      aralikliOrta(c, alt, pcx, py + 200 * u + b2.px * 0.25, 4 * u);
      if (panel.ek) { c.font = `400 ${24 * u}px ${HN}`; c.fillStyle = koyu ? '#3A3B3F' : '#C7C8CB'; ortala(c, panel.ek.toLocaleUpperCase('tr-TR'), pcx, py + 254 * u + b2.px * 0.25); }
    }
  }

  // Alt künye
  let ay = altY;
  if (en) { c.fillStyle = SOLUK; c.font = `300 ${24 * u}px ${HN}`; for (const s2 of sar(c, en, W - 2 * m).slice(0, 2)) { ay += 30 * u; yaz(c, s2, m, ay); } ay += 30 * u; }
  c.fillStyle = ON; c.fillRect(m, ay, W - 2 * m, 1.5 * u);
  ay += 30 * u;
  const imza = (a.imza ?? `${mag} ailesi`).trim();
  c.font = `600 ${24 * u}px ${HN}`;
  const mw = aralikGenislik(c, buyuk(mag), 4 * u) + 96 * u, mh = 56 * u;
  c.fillStyle = ON; c.fillRect(m, ay, mw, mh);
  ucgen(c, m + 34 * u, ay + mh / 2 + 9 * u, 20 * u, ARKA);
  c.fillStyle = ARKA; aralikli(c, buyuk(mag), m + 58 * u, ay + mh / 2 + 9 * u, 4 * u);
  if (imza) { c.fillStyle = SOLUK; c.font = `italic 300 ${26 * u}px ${HN}`; const iw = c.measureText(imza).width; if (m + mw + 30 * u + iw < W - m) yaz(c, imza, W - m - iw, ay + mh / 2 + 9 * u); }
  if (adres) { c.fillStyle = SOLUK; c.font = `400 ${22 * u}px ${HN}`; yaz(c, adres, m, ay + mh + 40 * u); }
  return { W, H, mmW, mmH };
}

export async function ciz(a, canvas, olcek = 1, kayit = null) {
  const c = canvas.getContext('2d');
  if (kayit) { c.__kayit = kayit; c.fillText = function (t, x, y) { kayitEkle(this, t, x, y); }; }
  if (a.tur === 'qr') return cizQr(a, canvas, olcek);
  if (a.tur === 'duyuru') return cizDuyuru(a, canvas, olcek);
  if (a.tur && a.tur !== 'urun') return cizKampanya(a, canvas, olcek);
  return cizUrun(a, canvas, olcek);
}
