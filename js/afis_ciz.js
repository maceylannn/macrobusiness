// Afiş çizimi (canvas). Macrocenter formatı: siyah & beyaz, Helvetica Neue Condensed, küçük sezon/Money dokunuşları.
import { sayi, fiyat as fiyatYaz } from './util.js';

export const BOYUT = { A3: [297, 420], A4: [210, 297], A5: [148, 210], A6: [105, 148] };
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
function yaz(ctx, t, x, y, sx = 1) {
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
  const kutuY = altNotY - 60 * u - kutuH;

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
  if (a.birimFiyat) c.fillText(a.birimFiyat, m, altNotY - 22 * u);
  c.textAlign = 'right';
  if (a.not) c.fillText(a.not, W - m, altNotY - 22 * u);
  c.textAlign = 'left';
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
function ortala(ctx, t, cx, y, sx = 1) { const w = ctx.measureText(t).width * sx; yaz(ctx, t, cx - w / 2, y, sx); return w; }
function aralikliOrta(ctx, t, cx, y, harf) { aralikli(ctx, t, cx - aralikGenislik(ctx, t, harf) / 2, y, harf); }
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

async function cizKampanya(a, canvas, olcek = 1) {
  const [mmW, mmH] = BOYUT[a.boyut] || BOYUT.A4;
  const dpi = a.boyut === 'A3' ? 150 : DPI;
  const W = Math.round(mmW / 25.4 * dpi * olcek), H = Math.round(mmH / 25.4 * dpi * olcek);
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d');
  const u = W / 1000, m = 60 * u, cx = W / 2;
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.fillStyle = '#0F0F0F'; c.textBaseline = 'alphabetic';
  const tur = TURLER[a.tur] || TURLER.yuzde;
  const v = tur.kur(a);

  // Başlık: logo + tarih
  const logo = await resim(a.marka === 'macroonline' ? 'img/macroonline_siyah.png' : 'img/logo_siyah.png');
  if (logo) c.drawImage(logo, m, m, 34 * u * logo.width / logo.height, 34 * u);
  const ar = tarihAraligi(a.bas, a.bit);
  if (ar) { c.font = `600 ${22 * u}px ${HN}`; aralikli(c, ar, W - m - aralikGenislik(c, ar, 3 * u), m + 28 * u, 3 * u); }
  let y = m + 66 * u;
  c.fillRect(m, y, W - 2 * m, 2 * u);

  // Etiketler (alt marka, özel etiket, Money)
  const cipler = [];
  if (a.marka && a.marka !== 'macrocenter' && a.marka !== 'macroonline') cipler.push([MARKA[a.marka].toUpperCase(), 'dolu']);
  for (const e of etiketler(a)) cipler.push([buyuk(e), 'cizgi']);
  if (a.money) cipler.push(["MONEY'E ÖZEL", 'kirmizi']);
  y += 44 * u;
  const ch = 52 * u;
  if (cipler.length) {
    // Satırlara böl: genişlik taşarsa yeni satıra geç (en çok 2 satır)
    const satir = [[]]; let gen = 0;
    for (const cp of cipler) {
      const w = cipGenislik(c, cp[0], ch, u) + 14 * u;
      if (gen + w - 14 * u > W - 2 * m && satir.at(-1).length) { if (satir.length === 2) break; satir.push([]); gen = 0; }
      satir.at(-1).push(cp); gen += w;
    }
    satir.forEach((sr, i) => {
      const top = sr.reduce((t, [x]) => t + cipGenislik(c, x, ch, u), 0) + (sr.length - 1) * 14 * u;
      let x = cx - top / 2;
      for (const [t, k] of sr) x += cip(c, t, x, y, ch, u, k) + 14 * u;
      y += ch + (i < satir.length - 1 ? 12 * u : 0);
    });
  }

  // Panel konumu
  const yasalH = 120 * u;
  const panelAlt = H - m - yasalH;
  const panelUst = Math.max(H * 0.43, y + 260 * u);
  const panelH = panelAlt - panelUst;

  // Ürün adı (ortalanmış, alana sığdırılmış)
  const urun = buyuk(a.urun || 'Ürün / kategori adı');
  const alanUst = y + 40 * u, alanAlt = panelUst - 40 * u;
  const altSatir = (a.urunAlt || '').trim();
  const altH = altSatir ? 54 * u : 0;
  const maxW = W - 2 * m;
  let px = 150 * u, satirlar, sx;
  for (; px > 40 * u; px -= 4 * u) {
    sx = baslikFont(c, px); satirlar = sar(c, urun, maxW, sx);
    if (satirlar.length <= 4 && satirlar.length * px * 0.98 + altH <= alanAlt - alanUst && satirlar.every(s => c.measureText(s).width * sx <= maxW)) break;
  }
  const blokH = satirlar.length * px * 0.98 + altH;
  let ty = alanUst + (alanAlt - alanUst - blokH) / 2;
  sx = baslikFont(c, px);
  for (const s of satirlar) { ty += px * 0.98; ortala(c, s, cx, ty - px * 0.06, sx); }
  if (altSatir) { c.font = `300 ${32 * u}px ${HN}`; c.fillStyle = '#505050'; c.textAlign = 'center'; c.fillText(altSatir, cx, ty + 46 * u); c.textAlign = 'left'; c.fillStyle = '#0F0F0F'; }

  // Siyah panel
  c.fillStyle = '#0F0F0F'; c.fillRect(m, panelUst, W - 2 * m, panelH);
  const ic = 48 * u, icW = W - 2 * m - 2 * ic;
  // Sezon rozeti
  if (a.sezon) {
    const r = 56 * u, rx = W - m - r - 20 * u, ry = panelUst;
    c.fillStyle = '#fff'; c.beginPath(); c.arc(rx, ry, r + 5 * u, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#164230'; c.beginPath(); c.arc(rx, ry, r, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `italic 400 ${24 * u}px "Snell Roundhand", "Great Vibes", "Brush Script MT", cursive`;
    c.fillText('Yeni Yıl', rx, ry + 8 * u); c.textAlign = 'left';
  }
  c.fillStyle = '#fff';

  // Panel içeriği: [üst], vurgu satırları / fiyat, [kelime], [en]
  const ust = v.ust || '';
  const en = a.ingilizce === false ? '' : (a.enOzel || v.en || '');
  const ustH = ust ? 60 * u : 0, kelimeH = v.kelime ? panelH * 0.2 : 0, enH = en ? 54 * u : 0;
  const govdeH = panelH - 2 * ic - ustH - kelimeH - enH - 0;
  let py = panelUst + ic;
  const parca = [];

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
    const topW = tw + kw + 14 * u, x0 = cx - topW / 2;
    const toplamH = eskiH + bpx * 0.78;
    let yy = panelUst + (panelH - toplamH - enH) / 2;
    if (eskiH) {
      const ep = Math.min(eskiH * 0.8, 110 * u);
      const es4 = vurguFont(c, ep); const et = fiyatYaz(ef) + ' ₺';
      c.fillStyle = '#9A9BA0'; const ew = ortala(c, et, cx, yy + ep * 0.8, es4);
      c.fillRect(cx - ew / 2 - 10 * u, yy + ep * 0.42, ew + 20 * u, Math.max(4 * u, ep * 0.07));
      c.fillStyle = '#fff'; yy += eskiH;
    }
    const taban = yy + bpx * 0.76;
    yaz(c, tam, x0, taban, vurguFont(c, bpx));
    yaz(c, ',' + kur, x0 + tw + 10 * u, taban - bpx * 0.42, vurguFont(c, bpx * 0.36));
    c.font = `700 ${bpx * 0.16}px ${HN}`; c.fillText('₺' + (birim ? '/' + buyuk(birim) : ''), x0 + tw + 14 * u, taban);
    py = taban + 20 * u;
    if (en) { c.font = `300 ${34 * u}px ${HN}`; c.fillStyle = '#BDBEC2'; c.textAlign = 'center'; c.fillText(en, cx, panelAlt - ic + 6 * u); c.textAlign = 'left'; }
  } else {
    // satır boyutları
    const sat = v.satirlar.length ? v.satirlar : [' '];
    const pay = govdeH / sat.length;
    const olc = sat.map(t => sigdir(c, t, icW, pay * 1.12, vurguFont, 20 * u));
    const ortak = Math.min(...olc.map(o => o.px)); // satırlar aynı boyda
    const kelimeOlc = v.kelime ? sigdir(c, v.kelime, icW, kelimeH * 0.92, baslikFont, 20 * u) : null;
    const icerikH = ustH + sat.length * ortak * 0.8 + (sat.length - 1) * ortak * 0.12 + (kelimeOlc ? kelimeOlc.px * 0.78 + 34 * u : 0) + (en ? enH : 0);
    let yy = panelUst + (panelH - icerikH) / 2;
    if (ust) { c.font = `600 ${34 * u}px ${HN}`; aralikliOrta(c, ust, cx, yy + 36 * u, 8 * u); yy += ustH; }
    for (const t of sat) { yy += ortak * 0.8; ortala(c, t, cx, yy, vurguFont(c, ortak)); yy += ortak * 0.12; }
    yy -= ortak * 0.12;
    if (kelimeOlc) {
      yy += 34 * u + kelimeOlc.px * 0.78;
      // kelimeyi harf aralıklı yaz (vurgudan sonra ikinci katman)
      const s = baslikFont(c, kelimeOlc.px);
      ortala(c, v.kelime, cx, yy, s);
    }
    if (en) { c.font = `300 ${34 * u}px ${HN}`; c.fillStyle = '#BDBEC2'; c.textAlign = 'center'; c.fillText(en, cx, yy + enH * 0.9); c.textAlign = 'left'; }
  }

  // Yasal metin
  c.fillStyle = '#505050'; c.font = `400 ${19 * u}px ${HN}`; c.textAlign = 'center';
  const kosul = kosulMetni(a);
  const ks = sar(c, kosul, W - 2 * m - 40 * u).slice(0, 3);
  let ky = panelAlt + 46 * u;
  for (const s of ks) { c.fillText(s, cx, ky); ky += 26 * u; }
  c.textAlign = 'left';
  return { W, H, mmW, mmH };
}

/** Afiş türüne göre çizer. tur yoksa eski ürün afişi (fiyat / indirim). */
export async function ciz(a, canvas, olcek = 1) {
  if (a.tur && a.tur !== 'urun') return cizKampanya(a, canvas, olcek);
  return cizUrun(a, canvas, olcek);
}
