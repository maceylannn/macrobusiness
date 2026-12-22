// Ürünlü afiş (vitrin): üstte siyah kampanya bandı, altta ürün kartları (1, 2, 3, 6, 9, 12, 15).
// Kampanya türüne göre büyük yazı, etiket, açıklama ve yasal metin kendiliğinden değişir; hepsi elle de yazılabilir.
// Ürün görselleri data: URL olarak gelir (yer imi aracı), böylece tuval "kirlenmez" ve PDF/JPG alınabilir.

import { fotoResim } from './foto.js';

const SIYAH = '#0F0F0F', GRI = '#505050', KIRMIZI = '#B5121B', ZEMIN = '#F4F4F5', CIZGI = '#E4E4E7';
const HN = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const RC = '"MB Condensed", "HelveticaNeue-CondensedBold", "Helvetica Neue", Arial, sans-serif';
export const SAYILAR = [1, 2, 3, 6, 9, 12, 15];
const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const buyuk = s => String(s || '').toLocaleUpperCase('tr-TR');
/** Marka: yabancı adlar İngilizce büyür (PRESIDENT), Türkçe harfli kelimeler Türkçe (ÇİFTLİĞİ) */
export const markaBuyuk = s => String(s || '').split(' ').map(k => k.toLocaleUpperCase(/[çğıöşüÇĞİÖŞÜ]/.test(k) ? 'tr-TR' : 'en-US')).join(' ');

/* ---------- yazı tipi (her cihazda aynı görünüm) ---------- */
let fontSoz = null;
export function fontYukle() {
  if (fontSoz) return fontSoz;
  const LAT = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
  const EXT = 'U+0100-0130,U+0132-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1E00-1E9F,U+20A0-20AB,U+20AD-20C0';
  const f = (w, ad, r) => new FontFace('MB Condensed', `url(${new URL(`../fonts/${ad}`, import.meta.url)})`, { weight: String(w), unicodeRange: r });
  const l = [f(700, 'rc-700.woff2', LAT), f(900, 'rc-900.woff2', LAT), f(700, 'rc-700-ext.woff2', EXT), f(900, 'rc-900-ext.woff2', EXT)];
  fontSoz = Promise.all(l.map(x => x.load().then(y => document.fonts.add(y)).catch(() => {})));
  return fontSoz;
}
const resimler = new Map();
/** data:/http adresi ya da foto.js anahtarı (IndexedDB) */
export function resim(src) {
  if (!src) return Promise.resolve(null);
  if (!/^(data:|blob:|https?:|\.|\/)/.test(src)) return fotoResim(src);
  if (!resimler.has(src)) resimler.set(src, new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; }));
  return resimler.get(src);
}
const LOGO = new URL('../img/logo_beyaz.png', import.meta.url).href;

/* ---------- kampanya türleri ---------- */
export const VTUR = {
  hediye:  { ad: '1+1 Hediye', alan: ['x', 'y'], vars: { x: 1, y: 1 } },
  al_ode:  { ad: 'X Al Y Öde', alan: ['x', 'y'], vars: { x: 3, y: 2 } },
  al_iade: { ad: 'X Al Y İade (Money)', alan: ['x', 'y'], vars: { x: 2, y: 1 } },
  yuzde:   { ad: '%X İndirim', alan: ['p'], vars: { p: 20 } },
  money:   { ad: '%X Money İade', alan: ['p'], vars: { p: 25 } },
  ikinci:  { ad: '2. Üründe %X', alan: ['p'], vars: { p: 50 } },
  ozel:    { ad: 'Serbest', alan: [], vars: {} },
};
/** Türden gelen hazır içerik: büyük yazı, alt yazı, kart etiketi, çip, açıklama (2 seçenek), İngilizce, yasal ek */
export function icerik(a) {
  const x = Math.max(1, +a.x || 1), y = Math.max(1, +a.y || 1), p = Math.max(1, Math.min(99, +a.p || 0));
  switch (a.kTur) {
    case 'hediye': return { b: `${x}+${y}`, alt: 'HEDİYE', etiket: `${x}+${y}`, cip: 'Aynı üründen',
      ac: [`${x} alana ${y} hediye. Listedeki ürünlerden aynı üründen ${x + y} adet alın, ${y === 1 ? 'birini' : y + ' tanesini'} ödemeyin.`, `${x} alana ${y} hediye. Hediye ürün aynı üründür.`],
      en: `Buy ${x}, get ${y} free`, ek: 'Hediye ürün aynı üründür.' };
    case 'al_ode': return { b: `${x} AL`, alt: `${y} ÖDE`, etiket: `${x} AL ${y} ÖDE`, cip: 'Aynı üründen',
      ac: [`${x} al ${y} öde. Listedeki ürünlerden aynı üründen ${x} adet alın, ${y} adet ödeyin.`, `${x} al ${y} öde. ${x - y} ürün bizden.`],
      en: `Buy ${x}, pay for ${y}`, ek: 'Kampanya aynı üründe geçerlidir.' };
    case 'al_iade': return { b: `${x} AL`, alt: `${y} İADE`, etiket: `${x} AL ${y} İADE`, cip: "Money'e özel", money: true,
      ac: [`${x} al ${y} iade. ${x} adet alın, ${y} ürünün bedeli Money kartınıza yüklenir.`, `${x} al ${y} Money iade. Money kartınızı kasada okutmayı unutmayın.`],
      en: `Buy ${x}, get ${y} back as Money`, ek: 'İade tutarı Money kartınıza yüklenir.' };
    case 'yuzde': return { b: `%${p}`, alt: 'İNDİRİM', etiket: `%${p}`, cip: 'Kasada',
      ac: [`%${p} indirim. Listedeki ürünlerde indirim kasada uygulanır.`, `%${p} indirim. Tüm çeşitlerde geçerlidir.`],
      en: `${p}% off`, ek: 'İndirim kasada uygulanır.' };
    case 'money': return { b: `%${p}`, alt: 'MONEY İADE', etiket: `%${p} MONEY`, cip: "Money'e özel", money: true,
      ac: [`%${p} Money iade. Alışveriş tutarının %${p}'i Money kartınıza yüklenir.`, `%${p} Money iade. Money kartınızı kasada okutmayı unutmayın.`],
      en: `${p}% back as Money`, ek: 'Money tutarı kartınıza yüklenir.' };
    case 'ikinci': return { b: `%${p}`, alt: '2. ÜRÜNDE', etiket: `2.YE %${p}`, cip: 'Aynı üründen',
      ac: [`2. üründe %${p} indirim. Aynı üründen 2 adet alın, ikincisi %${p} indirimli.`, `2. üründe %${p} indirim. İndirim düşük fiyatlı ürüne uygulanır.`],
      en: `${p}% off the 2nd item`, ek: 'İndirim ikinci ürüne uygulanır.' };
    default: return { b: buyuk(a.buyuk || 'KAMPANYA'), alt: buyuk(a.altYazi || ''), etiket: buyuk(a.etiket || a.buyuk || ''), cip: '', ac: [a.aciklama || '', ''], en: '', ek: '' };
  }
}
const gun = s => new Date(s + 'T12:00');
const iki = n => String(n).padStart(2, '0');
/** Başlıktaki tarih: "22 ARALIK – 11 OCAK", "22–31 ARALIK", "11 OCAK'A KADAR" */
export function ustTarih(b, s) {
  if (!b && !s) return '';
  if (b && s && b !== s) { const x = gun(b), y = gun(s); return x.getMonth() === y.getMonth() ? `${iki(x.getDate())}–${iki(y.getDate())} ${buyuk(AY[y.getMonth()])}` : `${iki(x.getDate())} ${buyuk(AY[x.getMonth()])} – ${iki(y.getDate())} ${buyuk(AY[y.getMonth()])}`; }
  const t = gun(b || s); return `${iki(t.getDate())} ${buyuk(AY[t.getMonth()])}${b && s ? '' : b ? "'DEN İTİBAREN" : "'E KADAR"}`;
}
export function yasalMetin(a) {
  if ((a.yasal || '').trim()) return a.yasal.trim();
  const ic = icerik(a), b = a.bas, s = a.bit; let z = '';
  if (b && s && b !== s) { const x = gun(b), y = gun(s); z = x.getMonth() === y.getMonth() ? ` ${iki(x.getDate())}-${iki(y.getDate())} ${AY[y.getMonth()]} tarihleri arasında` : ` ${iki(x.getDate())} ${AY[x.getMonth()]} - ${iki(y.getDate())} ${AY[y.getMonth()]} tarihleri arasında`; }
  else if (b || s) { const t = gun(b || s); z = ` ${iki(t.getDate())} ${AY[t.getMonth()]} tarih${b && s ? 'inde' : b ? 'inden itibaren' : 'ine kadar'}`; }
  const money = ic.money || a.money ? ' Money kart ile' : '';
  return `Kampanya${z} Macrocenter mağazalarında${money}, listede yer alan ürünlerde geçerlidir. ${ic.ek ? ic.ek + ' ' : ''}Stoklarla sınırlıdır. Görseller temsilidir.`;
}
/** Afişte kullanılacak son metinler (elle yazılan varsa o) */
export function metinler(a) {
  const ic = icerik(a), oz = a.kTur === 'ozel';
  return {
    b: oz ? ic.b : (a.buyuk || '').trim() ? buyuk(a.buyuk) : ic.b,
    alt: oz ? ic.alt : (a.altYazi || '').trim() ? buyuk(a.altYazi) : ic.alt,
    etiket: (a.etiket || '').trim() ? buyuk(a.etiket) : ic.etiket,
    cip: a.cip === undefined ? ic.cip : a.cip,
    baslik: a.baslik || '',
    aciklama: (a.aciklama || '').trim() || ic.ac[Math.min(1, +a.acSecim || 0)] || '',
    en: a.en === undefined ? ic.en : a.en,
    serit: a.serit == null ? [...new Set(secili(a).map(u => markaBuyuk(u.marka)).filter(Boolean))].join(' · ') : a.serit,
    tarih: ustTarih(a.bas, a.bit),
    yasal: yasalMetin(a),
  };
}
/** Afişe girecek ürünler: seçili olanlar, sırayla, en çok a.sayi kadar */
export const secili = a => (a.urunler || []).filter(u => u.sec !== false).slice(0, +a.sayi || 12);
/** Ürün sayısına göre sütun × satır */
export function izgara(n) {
  if (n <= 3) return [Math.max(1, n), 1];
  if (n <= 6) return [3, 2];
  if (n <= 9) return [3, 3];
  if (n <= 12) return [4, 3];
  return [5, 3];
}

/* ---------- çizim yardımcıları ---------- */
function aralikli(c, t, x, y, harf, hiza = 'left') {
  let w = 0; for (const ch of t) w += c.measureText(ch).width + harf; w -= harf;
  let cx = hiza === 'right' ? x - w : hiza === 'center' ? x - w / 2 : x;
  for (const ch of t) { c.fillText(ch, cx, y); cx += c.measureText(ch).width + harf; }
  return w;
}
const genislik = (c, t, harf) => { let w = 0; for (const ch of t) w += c.measureText(ch).width + harf; return w - harf; };
function sar(c, t, maxW) {
  const out = [];
  for (const par of String(t).split('\n')) {
    let s = '';
    for (const k of par.split(/\s+/).filter(Boolean)) { const d = s ? s + ' ' + k : k; if (c.measureText(d).width > maxW && s) { out.push(s); s = k; } else s = d; }
    out.push(s);
  }
  return out;
}
function kisalt(c, t, maxW) { if (c.measureText(t).width <= maxW) return t; let s = t; while (s.length > 1 && c.measureText(s + '…').width > maxW) s = s.slice(0, -1); return s.trimEnd() + '…'; }
function sigdir(c, t, maxW, maxPx, agirlik = 900, min = 10) {
  let px = maxPx; for (; px > min; px *= .96) { c.font = `${agirlik} ${px}px ${RC}`; if (c.measureText(t).width <= maxW) break; }
  return px;
}

/** Ana çizim. Tuval A4 (200 dpi × ölçek). */
export async function cizVitrin(a, canvas, olcek = 1) {
  await fontYukle();
  const W = Math.round(1654 * olcek), H = Math.round(2339 * olcek), mm = W / 210;
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d'), M = metinler(a);
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.textBaseline = 'alphabetic';
  const X0 = 12 * mm, X1 = W - 12 * mm;

  // --- sol blok ölçüsü (büyük yazı + alt yazı)
  const bigPx = sigdir(c, M.b, 82 * mm, 45 * mm), bigW = (c.font = `900 ${bigPx}px ${RC}`, c.measureText(M.b).width);
  const altPx = M.alt ? sigdir(c, M.alt, Math.max(bigW, 50 * mm), 14 * mm) : 0, altW = M.alt ? (c.font = `900 ${altPx}px ${RC}`, c.measureText(M.alt).width) : 0;
  const solW = Math.min(82 * mm, Math.max(bigW, altW)), solH = bigPx * .74 + (M.alt ? 4 * mm + altPx * .74 : 0);
  // --- sağ blok
  const sx = X0 + solW + 9 * mm, sW = X1 - sx;
  const cipH = M.cip ? 6.8 * mm : 0;
  let bPx = 16.2 * mm, bSat = [];
  for (; bPx > 7 * mm; bPx *= .95) { c.font = `900 ${bPx}px ${RC}`; bSat = sar(c, buyuk(M.baslik), sW); if (bSat.length <= 3 && bSat.every(s => c.measureText(s).width <= sW)) break; }
  if (!M.baslik.trim()) bSat = [];
  const acPx = 4.4 * mm; c.font = `400 ${acPx}px ${HN}`; const acSat = M.aciklama ? sar(c, M.aciklama, sW).slice(0, 4) : [];
  const sagH = (cipH ? cipH + 5 * mm : 0) + (bSat.length ? bSat.length * bPx * .92 + 3 * mm : 0) + acSat.length * acPx * 1.35 + (M.en ? 3 * mm + 3.6 * mm : 0);
  const heroY = 30.2 * mm, heroH = Math.max(solH, sagH), bandH = heroY + heroH + 9 * mm;

  // --- siyah bant
  c.fillStyle = SIYAH; c.fillRect(0, 0, W, bandH);
  const logo = await resim(LOGO);
  if (logo) { const lh = 7.2 * mm; c.drawImage(logo, X0, 11 * mm, lh * logo.width / logo.height, lh); }
  if (M.tarih) { c.fillStyle = '#fff'; c.font = `700 ${4.6 * mm}px ${RC}`; aralikli(c, M.tarih, X1, 11 * mm + 6.2 * mm, 1.45 * mm, 'right'); }
  c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(X0, 23.2 * mm, X1 - X0, .3 * mm);
  // sol
  let y = heroY + (heroH - solH) / 2 + bigPx * .74;
  c.fillStyle = '#fff'; c.font = `900 ${bigPx}px ${RC}`; c.fillText(M.b, X0, y);
  if (M.alt) { c.font = `900 ${altPx}px ${RC}`; c.fillText(M.alt, X0, y + 4 * mm + altPx * .74); }
  // sağ
  y = heroY + (heroH - sagH) / 2;
  if (cipH) {
    c.font = `700 ${3.2 * mm}px ${HN}`; const t = buyuk(M.cip), tw = genislik(c, t, .7 * mm);
    c.fillStyle = KIRMIZI; c.fillRect(sx, y, tw + 6.8 * mm, cipH); c.fillStyle = '#fff'; aralikli(c, t, sx + 3.4 * mm, y + cipH * .68, .7 * mm);
    y += cipH + 5 * mm;
  }
  c.fillStyle = '#fff'; c.font = `900 ${bPx}px ${RC}`;
  for (const s of bSat) { y += bPx * .92; c.fillText(s, sx, y - bPx * .12); }
  if (bSat.length) y += 3 * mm;
  // açıklama: ilk cümle kalın beyaz, gerisi açık gri
  const nokta = M.aciklama.indexOf('. '), kalin = nokta > 0 ? M.aciklama.slice(0, nokta + 1) : '';
  let kalan = kalin.length;
  for (const s of acSat) {
    y += acPx * 1.35; let x = sx;
    if (kalan > 0) { const k = s.slice(0, kalan); c.font = `700 ${acPx}px ${HN}`; c.fillStyle = '#fff'; c.fillText(k, x, y - acPx * .3); x += c.measureText(k + ' ').width; const r = s.slice(kalan).trim(); kalan -= s.length + 1; c.font = `400 ${acPx}px ${HN}`; c.fillStyle = '#D9D9DC'; if (r) c.fillText(r, x, y - acPx * .3); }
    else { c.font = `400 ${acPx}px ${HN}`; c.fillStyle = '#D9D9DC'; c.fillText(s, x, y - acPx * .3); }
  }
  if (M.en) { y += 3 * mm + 3.6 * mm; c.font = `400 ${3.6 * mm}px ${HN}`; c.fillStyle = '#9A9AA0'; c.fillText(M.en, sx, y - 1 * mm); }

  // --- şerit
  const sY = bandH, sH = 12 * mm;
  c.fillStyle = ZEMIN; c.fillRect(0, sY, W, sH);
  c.font = `600 ${3 * mm}px ${HN}`; c.fillStyle = GRI; aralikli(c, 'KAMPANYALI ÜRÜNLER', X0, sY + sH * .62, .6 * mm);
  if (M.serit) { c.font = `700 ${3 * mm}px ${HN}`; c.fillStyle = SIYAH; aralikli(c, kisalt(c, buyuk(M.serit), X1 - X0 - 70 * mm), X1, sY + sH * .62, .6 * mm, 'right'); }

  // --- alt bilgi (önce ölç, ızgara arada kalan alana)
  const yPx = 2.7 * mm; c.font = `400 ${yPx}px ${HN}`; const ySat = sar(c, M.yasal, X1 - X0 - 62 * mm).slice(0, 4);
  const fH = ySat.length * yPx * 1.45, fUst = H - 9 * mm - fH - 4 * mm;
  c.fillStyle = SIYAH; c.fillRect(X0, fUst, X1 - X0, .3 * mm);
  c.fillStyle = GRI; ySat.forEach((s, i) => c.fillText(s, X0, fUst + 4 * mm + (i + .8) * yPx * 1.45));
  c.font = `900 ${3.5 * mm}px ${RC}`; c.fillStyle = SIYAH;
  const sagT = 'MACROCENTER', sagW = genislik(c, sagT, .84 * mm), ucW = genislik(c, ' ▲ ', .84 * mm);
  const by = fUst + 4 * mm + fH - yPx * .4;
  aralikli(c, sagT, X1, by, .84 * mm, 'right');
  c.fillStyle = KIRMIZI; aralikli(c, ' ▲ ', X1 - sagW, by, .84 * mm, 'right'); c.fillStyle = SIYAH;
  aralikli(c, 'KAMPANYA', X1 - sagW - ucW, by, .84 * mm, 'right');

  // --- ürün ızgarası
  const U = secili(a), n = U.length;
  const gY0 = sY + sH + 5 * mm, gY1 = fUst - 5 * mm, gap = 4 * mm;
  if (!n) { c.fillStyle = '#B6B7BB'; c.font = `500 ${5 * mm}px ${HN}`; c.textAlign = 'center'; c.fillText('Ürün eklenmedi', W / 2, (gY0 + gY1) / 2); c.textAlign = 'left'; return { W, H, mmW: 210, mmH: 297 }; }
  const [kol, sat] = izgara(n);
  const cw = (X1 - X0 - gap * (kol - 1)) / kol;
  let ch = (gY1 - gY0 - gap * (sat - 1)) / sat;
  ch = Math.min(ch, cw * 1.45);
  const blokH = ch * sat + gap * (sat - 1), oy = gY0 + (gY1 - gY0 - blokH) / 2;
  const f = Math.max(.85, Math.min(1.9, cw / (44 * mm)));
  const etiket = M.etiket;
  const f0 = f, pA = 3.5 * mm * Math.min(f0, 1.4), aPx0 = 3.45 * mm * f0;
  c.font = `600 ${aPx0}px ${HN}`;
  const adTum = U.map(u => sar(c, u.ad || '', cw - 2 * pA)), adSat = adTum.map(x => x.slice(0, 2));
  const ikiSatir = adSat.some(x => x.length > 1);
  for (let i = 0; i < n; i++) {
    const u = U[i], cx = X0 + (i % kol) * (cw + gap), cy = oy + Math.floor(i / kol) * (ch + gap);
    // son satır eksikse ortala
    const sondaki = n - Math.floor(i / kol) * kol, satirda = Math.min(kol, sondaki);
    const kx = satirda < kol ? cx + (kol - satirda) * (cw + gap) / 2 : cx;
    c.strokeStyle = CIZGI; c.lineWidth = .3 * mm; c.strokeRect(kx + .15 * mm, cy + .15 * mm, cw - .3 * mm, ch - .3 * mm);
    const p = 3.5 * mm * Math.min(f, 1.4), mPx = 2.55 * mm * f, aPx = 3.45 * mm * f, gPx = 3.15 * mm * f;
    const adN = ikiSatir ? 2 : 1;
    const metinH = mPx * 1.5 + aPx * 1.3 * adN + gPx * 1.35 + p * .4;
    // görsel
    const im = await resim(u.g);
    if (im) {
      const bx = kx + p, bw = cw - 2 * p, byy = cy + p * .8, bh = ch - metinH - p * 1.2;
      const s = Math.min(bw / im.width, bh / im.height), iw = im.width * s, ih = im.height * s;
      c.save(); c.globalCompositeOperation = 'multiply'; c.drawImage(im, bx + (bw - iw) / 2, byy + (bh - ih) / 2, iw, ih); c.restore();
    }
    // yazılar
    const sat = adSat[i], son = adTum[i].length > 2;
    let ty = cy + ch - p - (u.gr ? gPx * 1.35 : 0) - aPx * 1.3 * sat.length - mPx * .5;
    c.fillStyle = GRI; c.font = `600 ${mPx}px ${HN}`; aralikli(c, kisalt(c, markaBuyuk(u.marka), cw - 2 * p), kx + p, ty, mPx * .2);
    c.fillStyle = SIYAH; c.font = `600 ${aPx}px ${HN}`;
    sat.forEach((x, j) => { ty += aPx * 1.3; c.fillText(j === sat.length - 1 && son ? kisalt(c, x + ' …', cw - 2 * p) : x, kx + p, ty); });
    if (u.gr) { ty += gPx * 1.35; c.fillStyle = GRI; c.font = `400 ${gPx}px ${HN}`; c.fillText(u.gr, kx + p, ty); }
    // köşe etiketi
    if (etiket) {
      const ePx = 4.6 * mm * Math.min(f, 1.5); c.font = `900 ${ePx}px ${RC}`; const ew = c.measureText(etiket).width + ePx * .9, eh = ePx * 1.35;
      c.fillStyle = SIYAH; c.fillRect(kx + cw - ew, cy, ew, eh); c.fillStyle = '#fff'; c.fillText(etiket, kx + cw - ew + ePx * .45, cy + eh * .76);
    }
  }
  return { W, H, mmW: 210, mmH: 297 };
}
