// Ürünlü afiş (vitrin): üstte siyah kampanya bandı, altta ürün kartları (1, 2, 3, 6, 9, 12, 15).
// Kampanya türüne göre büyük yazı, etiket, açıklama ve yasal metin kendiliğinden değişir; hepsi elle de yazılabilir.
// Ürün görselleri data: URL olarak gelir (yer imi aracı), böylece tuval "kirlenmez" ve PDF/JPG alınabilir.

import { fotoResim } from './foto.js';
import { qrCiz } from './qr.js';
import { qrAdres, MARKA } from './afis_ciz.js';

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
const LOGO = new URL('../img/logo_beyaz.png', import.meta.url).href, LOGO_SIYAH = new URL('../img/logo_siyah.png', import.meta.url).href;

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
  const ic = icerikKosul(a);
  // afişte yazandan fazlası dahilse "listedeki" denmez
  return dahaVar(a) ? { ...ic, ac: ic.ac.map(t => t.replace(/Listedeki ürün/g, 'Kampanyalı ürün')) } : ic;
}
/** Marka satırı afişte olandan fazlasının dahil olduğunu söylüyor mu? */
export const dahaVar = a => { const m = markaSatiri(a); return !!m && (m.devam || a.markaKapsam === 'tum'); };
function icerikKosul(a) {
  const ic = icerikHam(a); if (!a.karisik) return ic;
  // kampanya koşulu "farklı ürünler birlikte alınabilir" diyorsa "aynı üründen" yazılmaz
  const x = Math.max(1, +a.x || 1), y = Math.max(1, +a.y || 1), p = +a.p || 0, dusuk = 'İndirim düşük fiyatlı üründe uygulanır.';
  const ilk = { hediye: `${x} alana ${y} hediye.`, al_ode: `${x} al ${y} öde.`, ikinci: `2. üründe %${p} indirim.` }[a.kTur];
  if (a.kTur === 'al_iade') return { ...ic, cipler: [ic.cip, 'Karışık alınabilir'] };
  return ilk ? { ...ic, cip: 'Karışık alınabilir', ac: [`${ilk} Listedeki ürünleri karışık alabilirsiniz.`, `${ilk} ${dusuk}`], ek: `Farklı ürünler birlikte alınabilir. ${dusuk}` } : ic;
}
function icerikHam(a) {
  const x = Math.max(1, +a.x || 1), y = Math.max(1, +a.y || 1), p = Math.max(1, Math.min(99, +a.p || 0));
  switch (a.kTur) {
    case 'hediye': return { b: `${x}+${y}`, alt: 'HEDİYE', etiket: `${x}+${y} HEDİYE`, cip: 'Aynı üründen',
      ac: [`${x} alana ${y} hediye. Listedeki ürünlerden aynı üründen ${x + y} adet alın, ${y === 1 ? 'birini' : y + ' tanesini'} ödemeyin.`, `${x} alana ${y} hediye. Hediye ürün aynı üründür.`],
      en: `Buy ${x}, get ${y} free`, ek: 'Hediye ürün aynı üründür.' };
    case 'al_ode': return { b: `${x} AL`, alt: `${y} ÖDE`, etiket: `${x} AL ${y} ÖDE`, cip: 'Aynı üründen',
      ac: [`${x} al ${y} öde. Listedeki ürünlerden aynı üründen ${x} adet alın, ${y} adet ödeyin.`, `${x} al ${y} öde. ${x - y} ürün bizden.`],
      en: `Buy ${x}, pay for ${y}`, ek: 'Kampanya aynı üründe geçerlidir.' };
    case 'al_iade': return { b: `${x} AL`, alt: `${y} İADE`, etiket: `${x} AL ${y} İADE`, hucre: [`${x} AL ${y} İADE`, 'MONEY'], cip: "Money'e özel", money: true,
      ac: [`${x} al ${y} iade. ${x} adet alın, ${y} ürünün bedeli Money kartınıza yüklenir.`, `${x} al ${y} Money iade. Money kartınızı kasada okutmayı unutmayın.`],
      en: `Buy ${x}, get ${y} back as Money`, ek: 'İade tutarı Money kartınıza yüklenir.' };
    case 'yuzde': return { b: `%${p}`, alt: 'İNDİRİM', etiket: `%${p} İNDİRİM`, cip: 'Kasada',
      ac: [`%${p} indirim. Listedeki ürünlerde indirim kasada uygulanır.`, `%${p} indirim. Tüm çeşitlerde geçerlidir.`],
      en: `${p}% off`, ek: 'İndirim kasada uygulanır.' };
    case 'money': return { b: `%${p}`, alt: 'MONEY İADE', etiket: `%${p} MONEY İADE`, hucre: [`%${p}`, 'MONEY İADE'], cip: "Money'e özel", money: true,
      ac: [`%${p} Money iade. Ödediğiniz tutarın %${p} kadarı Money kartınıza yüklenir.`, `%${p} Money iade. Money kartınızı kasada okutmayı unutmayın.`],
      en: `${p}% back as Money`, ek: 'Money tutarı kartınıza yüklenir.' };
    case 'ikinci': return { b: `%${p}`, alt: '2. ÜRÜNDE', etiket: `2. ÜRÜNDE %${p}`, cip: 'Aynı üründen',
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
  return `Kampanya${z} ${a.marka === 'macroonline' ? "Macro Online'da" : 'Macrocenter mağazalarında'}${money}, ${dahaVar(a) ? 'kampanyaya dahil ürünlerde geçerlidir; afişte bir bölümü yer alır' : 'listede yer alan ürünlerde geçerlidir'}. ${ic.ek ? ic.ek + ' ' : ''}${(a.kosullar || []).map(k => k.replace(/\.?\s*$/, '. ')).join('')}Stoklarla sınırlıdır. Görseller temsilidir.`;
}
/** Kırmızı/sarı çipler: seçilmemişse kampanya türünden gelir; Money anahtarı kendi çipini ekler */
export function ciplerOku(a) {
  const ic = icerik(a), l = Array.isArray(a.cipler) ? a.cipler : a.cip !== undefined ? [a.cip] : ic.cipler || [ic.cip];
  return [...new Set([...l, ...(a.money && !l.some(x => /money/i.test(x)) ? ["Money'e özel"] : [])].filter(x => x && x.trim()))];
}
/** Afişte kullanılacak son metinler (elle yazılan varsa o) */
export function metinler(a) {
  const ic = icerik(a), oz = a.kTur === 'ozel';
  return {
    b: oz ? ic.b : (a.buyuk || '').trim() ? buyuk(a.buyuk) : ic.b,
    alt: oz ? ic.alt : (a.altYazi || '').trim() ? buyuk(a.altYazi) : ic.alt,
    etiket: (a.etiket || '').trim() ? buyuk(a.etiket) : ic.etiket,
    cipler: [...(MARKA[a.marka] && !/^macro(center|online)$/.test(a.marka) ? [MARKA[a.marka]] : []), ...ciplerOku(a), ...(a.sezon ? [SEZON] : [])],
    kose: (a.etiket || '').trim() ? [buyuk(a.etiket)] : ic.hucre || (ic.etiket ? [ic.etiket] : []),
    baslik: a.baslik || '',
    aciklama: (a.aciklama || '').trim() || ic.ac[Math.min(1, +a.acSecim || 0)] || '',
    en: a.ingilizce === false ? '' : (a.en || '').trim() || ic.en,
    tarih: ustTarih(a.bas, a.bit),
    yasal: yasalMetin(a),
  };
}
/** Afişe girecek ürünler: seçili olanlar, sırayla, en çok a.sayi kadar */
export const secili = a => (a.urunler || []).filter(u => u.sec !== false).slice(0, +a.sayi || 12);
const markaAyir = L => { const m = new Map(); for (const x of L) { const b = markaBuyuk(String(x || '').trim()); if (b && !m.has(b)) m.set(b, b); } return [...m.values()]; };
/** Afişteki ürünlerin markaları; elle yazılırsa (virgül ya da · ile) o liste */
export const markalar = a => markaAyir((a.serit || '').trim() ? a.serit.split(/[,·\n]/) : secili(a).map(u => u.marka));
/** "ve daha fazlası": seçilmemişse, alınan ürünlerde afişte yazmayan marka varsa açıktır */
export function markaDevam(a) {
  if (a.markaKapsam === 'sadece') return false;
  if (a.markaDevam !== undefined) return !!a.markaDevam;
  const l = markalar(a); return markaAyir((a.urunler || []).map(u => u.marka)).some(m => !l.includes(m));
}
/** Marka satırının içeriği; kapalıysa ya da marka yoksa null */
export function markaSatiri(a) {
  const l = a.markaSerit === false ? [] : markalar(a); if (!l.length) return null;
  const etiket = a.markaKapsam === 'sadece' ? (l.length > 1 ? 'Sadece bu markalarda' : 'Sadece bu markada') : a.markaKapsam === 'tum' ? 'Farklı markalar da dahil' : 'Kampanyaya dahil';
  return { l, etiket, devam: markaDevam(a) };
}
/** Marka adları bölünmeden satırlara dizilir; önce küçülür, 3 satıra da sığmazsa kalanı "+N marka" olur */
function markaOlc(c, Y, MS, w, mm) {
  const ay = ' · '; let r;
  for (const k of [1, .9, .8, .72]) {
    const px = 3.7 * mm * k, harf = .4 * mm * k, bos = 1.6 * mm * k;
    const dene = (l, son) => {
      c.font = `600 ${px}px ${HN}`; const sw = son ? Y.olc(son) + bos : 0; c.font = `700 ${px}px ${HN}`;
      const sat = ['']; l.forEach((t, i) => { const d = sat.at(-1) ? sat.at(-1) + ay + t : t; if (sat.at(-1) && Y.olc(d, harf) + (i === l.length - 1 ? sw : 0) > w) sat.push(t); else sat[sat.length - 1] = d; });
      return { px, harf, bos, ara: px * 1.55, son, sat };
    };
    r = dene(MS.l, MS.devam ? 've daha fazlası' : '');
    if (r.sat.length === 1 || (k === .72 && r.sat.length <= 3)) return r;
    if (k === .72) for (let n = MS.l.length - 1; n > 0; n--) { r = dene(MS.l.slice(0, n), MS.devam ? 've daha fazlası' : `+${MS.l.length - n} marka`); if (r.sat.length <= 3) return r; }
  }
  return r;
}
/** Ürün sayısına göre sütun × satır */
export function izgara(n) {
  if (n <= 3) return [Math.max(1, n), 1];
  if (n <= 6) return [3, 2];
  if (n <= 9) return [3, 3];
  if (n <= 12) return [4, 3];
  return [5, 3];
}

/* ---------- çizim yardımcıları ---------- */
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
/* ---------- tasarımlar ---------- */
export const VTASARIM = {
  duzen: { ad: 'Siyah bant', alt: 'Teklif solda, kırmızı çipler ve başlık sağda' },
  satir: { ad: 'Tek satır', alt: 'Beyaz zemin, teklif boydan boya' },
  sari: { ad: 'Sarı', alt: 'Siyah bant, reyon etiketi sarısı çip ve köşeler' },
};
export const tasarim = a => (VTASARIM[a.tasarim] ? a.tasarim : 'duzen');
/** Köşe etiketi kapatılabilir; "Tek satır"da baştan kapalıdır */
export const koseVar = a => (a.kose === undefined ? tasarim(a) !== 'satir' : !!a.kose);
export const VBOYUT = { A3: [297, 420], A4: [210, 297], A5: [148, 210], A6: [105, 148] };
const SARI = '#FFD60A', YESIL = '#1F5B3F';
const NOKTALI = /[ÖÜİĞ]/;

/** Yazı katmanı: normalde tuvale yazar; PowerPoint için yazıları listeye alır (düzenlenebilir kalsın diye) */
function yazici(c, kayit) {
  const olc = (t, harf = 0) => { let w = 0; if (!harf) return c.measureText(t).width; for (const ch of t) w += c.measureText(ch).width + harf; return w - harf; };
  return {
    olc,
    yaz(t, x, y, { harf = 0, hiza = 'left' } = {}) {
      t = String(t); const w = olc(t, harf), sol = hiza === 'right' ? x - w : hiza === 'center' ? x - w / 2 : x;
      if (kayit) { if (t.trim()) kayit.push({ t, font: c.font, renk: c.fillStyle, sol, y, w, harf, hiza, m: [1, 0, 0, 1, 0, 0] }); return w; }
      if (!harf) c.fillText(t, sol, y); else { let cx = sol; for (const ch of t) { c.fillText(ch, cx, y); cx += c.measureText(ch).width + harf; } }
      return w;
    },
  };
}
/** Teklifin parçaları: "3 AL" + "2 ÖDE" → sayı ve kelime ayrı; ötekiler satır satır */
function parcalar(a, M) {
  const s = [M.b, M.alt].map(t => t.trim()).filter(Boolean);
  if (a.kTur === 'ikinci' && !(a.buyuk || '').trim() && !(a.altYazi || '').trim()) s.reverse();
  const cift = s.length === 2 && s.every(t => /^\d+ \S+$/.test(t));
  return { cift, s: cift ? s.map(t => t.split(' ')) : s };
}
const KAP = .711;                       // büyük harf yüksekliği / punto
const F = px => `900 ${px}px ${RC}`;
/** İki satırlı blok: çiftlerde satırlar aynı punto, ötekilerde satırlar aynı genişlik */
function blokOlc(c, p, w, mak) {
  c.font = F(100); const g = t => c.measureText(t).width / 100;
  if (p.cift) {
    const k0 = Math.max(...p.s.map(x => g(x[0]))), k1 = Math.max(...p.s.map(x => g(x[1])));
    const px = Math.min(w / (k0 + .17 + k1), mak);
    return { w: px * (k0 + .17 + k1), h: px * (KAP * 2 + .3), satir: p.s.map((x, i) => ({ px, y: px * (KAP + i * (KAP + .3)), par: [[x[0], 0], [x[1], px * (k0 + .17)]] })) };
  }
  const satir = []; let y = 0;
  p.s.forEach((t, i) => { const px = Math.min(w / g(t), mak); if (i) y += px * (NOKTALI.test(t) || /[ŞÇ]/.test(p.s[i - 1]) ? .3 : .18); y += px * KAP; satir.push({ px, y, par: [[t, 0]] }); });
  return { w: Math.max(0, ...satir.map(s => c.measureText(s.par[0][0]).width / 100 * s.px)), h: y, satir };
}
/** Tek satır: bütün parçalar aynı punto */
function satirOlc(c, p, w, mak) {
  c.font = F(100); const g = t => c.measureText(t).width / 100, par = []; let x = 0;
  p.s.forEach((s, i) => { if (i) x += .3; (p.cift ? s : [s]).forEach((t, j) => { if (j) x += .17; par.push([t, x]); x += g(t); }); });
  const px = Math.min(w / (x || 1), mak);
  return { w: px * x, h: px * KAP, satir: [{ px, y: px * KAP, par: par.map(([t, q]) => [t, q * px]) }] };
}
/** Çipler: sığmayan alt satıra geçer */
function cipOlc(c, Y, L, w, mm) {
  let k = 1, sat;
  for (let d = 0; d < 6; d++, k *= .9) {
    const px = 3.5 * mm * k; c.font = `700 ${px}px ${HN}`; sat = [[]]; let x = 0;
    for (const t of L) { const b = buyuk(t), cw = Y.olc(b, .3 * mm * k) + 6 * mm * k; if (x && x + cw > w) { sat.push([]); x = 0; } sat.at(-1).push({ t: b, x, w: cw, sezon: t === SEZON }); x += cw + 2 * mm * k; }
    if (sat.length <= 2 && sat.flat().every(q => q.w <= w)) break;
  }
  if (!L.length) return { h: 0, w: 0, sat: [], k };
  const h = 7.4 * mm * k, ara = 2 * mm * k;
  return { h: sat.length * h + (sat.length - 1) * ara, w: Math.max(...sat.map(s => s.at(-1).x + s.at(-1).w)), sat, k, ch: h, ara };
}
export const SEZON = 'Yeni yıl';
function cipCiz(c, Y, K, x, y, mm, sari) {
  K.sat.forEach((s, i) => s.forEach(q => {
    const yy = y + i * (K.ch + K.ara);
    c.fillStyle = q.sezon ? YESIL : sari ? SARI : KIRMIZI; c.fillRect(x + q.x, yy, q.w, K.ch);
    c.font = `700 ${3.5 * mm * K.k}px ${HN}`; c.fillStyle = sari && !q.sezon ? SIYAH : '#fff';
    Y.yaz(q.t, x + q.x + 3 * mm * K.k, yy + K.ch * .67, { harf: .3 * mm * K.k });
  }));
}
/** Başlık: verilen genişliğe en çok `mak` satır */
function baslikOlc(c, t, w, px, mak) {
  if (!t.trim()) return { px, s: [], h: 0 };
  let s; for (let d = 0; d < 45; d++, px *= .96) { c.font = F(px); s = sar(c, buyuk(t), w); if (s.length <= mak && s.every(q => c.measureText(q).width <= w)) break; }
  return { px, s, h: (s.length - 1) * px * 1.1 + px * .8 };
}
/** Açıklama: ilk cümle kalın */
function aciklamaCiz(c, Y, t, sat, x, y, px, koyu, acik) {
  const n = t.search(/\D\. /) + 1; let kalan = n > 0 ? n + 1 : /\.$/.test(t) ? t.length : 0;
  for (const s of sat) {
    y += px * 1.4; let cx = x; const k = s.slice(0, Math.max(0, kalan)), r = s.slice(k.length).trim();
    if (k) { c.font = `700 ${px}px ${HN}`; c.fillStyle = koyu; Y.yaz(k, cx, y - px * .3); cx += c.measureText(k + ' ').width; }
    if (r) { c.font = `400 ${px}px ${HN}`; c.fillStyle = acik; Y.yaz(r, cx, y - px * .3); }
    kalan -= s.length + 1;
  }
}
async function logoCiz(c, a, x, y, h, beyaz) {
  const im = await resim(a.marka === 'macroonline' ? new URL('../img/macroonline_siyah.png', import.meta.url).href : beyaz ? LOGO : LOGO_SIYAH);
  if (!im) return;
  const w = h * im.width / im.height;
  if (a.marka !== 'macroonline' || !beyaz) { c.drawImage(im, x, y, w, h); return; }
  const t = document.createElement('canvas'); t.width = Math.ceil(w); t.height = Math.ceil(h); const k = t.getContext('2d');
  k.drawImage(im, 0, 0, w, h); k.globalCompositeOperation = 'source-in'; k.fillStyle = '#fff'; k.fillRect(0, 0, t.width, t.height); c.drawImage(t, x, y);
}
/** Köşe etiketi: tek hücre ya da Money kampanyalarında iki hücre (%25 | MONEY İADE) */
function koseOlc(c, H, px, enCok) {
  let g; for (let d = 0; d < 40; d++, px *= .95) { c.font = F(px); g = H.map((t, i) => { c.font = F(i ? px * .8 : px); return c.measureText(t).width + px * (i ? .75 : .9); }); if (g.reduce((x, y) => x + y, 0) <= enCok) break; }
  return { px, g, w: g.reduce((x, y) => x + y, 0), h: px * 1.55 };
}
function koseCiz(c, Y, H, K, sag, y, sari) {
  let x = sag - K.w;
  H.forEach((t, i) => {
    const px = i ? K.px * .8 : K.px;
    c.fillStyle = i ? (sari ? SIYAH : KIRMIZI) : sari ? SARI : SIYAH; c.fillRect(x, y, K.g[i] + (i < H.length - 1 ? .5 : 0), K.h);
    c.font = F(px); c.fillStyle = sari && !i ? SIYAH : '#fff'; Y.yaz(t, x + K.g[i] / 2, y + K.h / 2 + px * KAP / 2, { hiza: 'center' });
    x += K.g[i];
  });
}

/** Ana çizim (200 dpi × ölçek; a.boyut A3–A6). kayit verilirse yazılar çizilmez, listeye yazılır (PPT). */
export async function cizVitrin(a, canvas, olcek = 1, kayit = null) {
  await fontYukle();
  const [mmW, mmH] = VBOYUT[a.boyut] || VBOYUT.A4;
  const W = Math.round(mmW / 25.4 * 200 * olcek), H = Math.round(W * 297 / 210), mm = W / 210;
  // önce görünmeyen tuvale çizilir: üst üste gelen çizimler birbirine karışmasın
  const tv = document.createElement('canvas'); tv.width = W; tv.height = H;
  const c = tv.getContext('2d'), Y = yazici(c, kayit), M = metinler(a), T = tasarim(a), sari = T === 'sari', X0 = 12 * mm, X1 = W - 12 * mm, G = X1 - X0;
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.textBaseline = 'alphabetic';
  const P = parcalar(a, M);
  let ustSon;
  const enSat = M.en ? 5.6 * mm : 0;
  if (T !== 'satir') {
    const L = blokOlc(c, P, 76 * mm, 46 * mm / KAP), sx = X0 + Math.max(L.w, 40 * mm) + 11 * mm, sw = X1 - sx;
    const K = cipOlc(c, Y, M.cipler, sw, mm), B = baslikOlc(c, M.baslik, sw, 15 * mm, 3), ap = 4.1 * mm;
    c.font = `400 ${ap}px ${HN}`; const as = M.aciklama ? sar(c, M.aciklama, sw).slice(0, 4) : [];
    const sagH = K.h + (K.h && B.h ? 5 * mm : 0) + B.h + (as.length ? 3.5 * mm + as.length * ap * 1.4 : 0) + enSat;
    const y0 = 33.5 * mm, h = Math.max(L.h, sagH);
    ustSon = y0 + h + 11 * mm;
    c.fillStyle = SIYAH; c.fillRect(0, 0, W, ustSon);
    await logoCiz(c, a, X0, 11 * mm, 7 * mm, true);
    c.fillStyle = '#fff'; c.font = `700 ${5.6 * mm}px ${RC}`; if (M.tarih) Y.yaz(M.tarih, X1, 16.5 * mm, { harf: .35 * mm, hiza: 'right' });
    c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(X0, 23.5 * mm, G, .3 * mm);
    c.fillStyle = '#fff'; for (const s of L.satir) { c.font = F(s.px); for (const [t, x] of s.par) Y.yaz(t, X0 + x, y0 + (h - L.h) / 2 + s.y); }
    let y = y0 + (h - sagH) / 2;
    if (K.h) { cipCiz(c, Y, K, sx, y, mm, sari); y += K.h + (B.h ? 5 * mm : 0); }
    c.fillStyle = '#fff'; c.font = F(B.px); B.s.forEach((s, i) => Y.yaz(s, sx, y + B.px * .76 + i * B.px * 1.1)); y += B.h;
    if (as.length) { y += 3.5 * mm; aciklamaCiz(c, Y, M.aciklama, as, sx, y, ap, '#fff', '#D9D9DC'); y += as.length * ap * 1.4; }
    if (M.en) { c.font = `400 ${3.4 * mm}px ${HN}`; c.fillStyle = '#9A9AA0'; Y.yaz(M.en, sx, y + 4.6 * mm); }
  } else {
    await logoCiz(c, a, X0, 11 * mm, 7 * mm, false);
    c.fillStyle = SIYAH; c.font = `700 ${5.6 * mm}px ${RC}`; if (M.tarih) Y.yaz(M.tarih, X1, 16.5 * mm, { harf: .35 * mm, hiza: 'right' });
    c.fillRect(X0, 23 * mm, G, 1.2 * mm);
    const L = satirOlc(c, P, G, 36 * mm / KAP); let y = 37 * mm;
    for (const s of L.satir) { c.font = F(s.px); for (const [t, x] of s.par) Y.yaz(t, X0 + x, y + s.y); }
    y += L.h + 8.5 * mm;
    const sw = 90 * mm, sx = X1 - sw, K = cipOlc(c, Y, M.cipler, sw, mm), B = baslikOlc(c, M.baslik, G - sw - 7 * mm, 9.6 * mm, 3), ap = 3.7 * mm;
    c.font = `400 ${ap}px ${HN}`; const as = M.aciklama ? sar(c, M.aciklama, sw).slice(0, 4) : [];
    c.fillStyle = SIYAH; c.font = F(B.px); B.s.forEach((s, i) => Y.yaz(s, X0, y + B.px * .76 + i * B.px * 1.1));
    let sy = y; if (K.h) { cipCiz(c, Y, K, sx, sy, mm, false); sy += K.h + 2.5 * mm; }
    aciklamaCiz(c, Y, M.aciklama, as, sx, sy, ap, SIYAH, SIYAH); sy += as.length * ap * 1.4;
    if (M.en) { c.font = `400 ${3.2 * mm}px ${HN}`; c.fillStyle = GRI; Y.yaz(M.en, sx, sy + 4.2 * mm); sy += enSat; }
    ustSon = Math.max(y + B.h, sy) + 7 * mm;
    c.fillStyle = SIYAH; c.fillRect(X0, ustSon, G, .3 * mm);
  }
  // --- marka satırı: solda geçerlilik, sağda markalar (ve daha fazlası)
  const MS = markaSatiri(a);
  if (MS) {
    const eP = 2.7 * mm, eH = .35 * mm; c.font = `600 ${eP}px ${HN}`;
    const S = markaOlc(c, Y, MS, G - Y.olc(buyuk(MS.etiket), eH) - 9 * mm, mm), h = 11 * mm + (S.sat.length - 1) * S.ara;
    if (T !== 'satir') { c.fillStyle = ZEMIN; c.fillRect(0, ustSon, W, h); }
    const y0 = ustSon + 6.8 * mm;
    c.font = `600 ${eP}px ${HN}`; c.fillStyle = GRI; Y.yaz(buyuk(MS.etiket), X0, y0, { harf: eH });
    S.sat.forEach((t, k) => {
      const y = y0 + k * S.ara; let x = X1;
      if (k === S.sat.length - 1 && S.son) { c.font = `600 ${S.px}px ${HN}`; c.fillStyle = GRI; x -= Y.yaz(S.son, x, y, { hiza: 'right' }) + S.bos; }
      c.font = `700 ${S.px}px ${HN}`; c.fillStyle = SIYAH; Y.yaz(t, x, y, { harf: S.harf, hiza: 'right' });
    });
    ustSon += h; if (T === 'satir') { c.fillStyle = CIZGI; c.fillRect(X0, ustSon, G, .3 * mm); }
  }

  // --- alt bilgi
  const qr = a.qrGoster ? 19 * mm : 0, yPx = 2.55 * mm;
  c.font = `400 ${yPx}px ${HN}`; const ySat = sar(c, M.yasal, G - 64 * mm - (qr ? qr + 4 * mm : 0)).slice(0, 7);
  const fH = Math.max(ySat.length * yPx * 1.42, qr, 4 * mm), fUst = H - 9 * mm - fH - 3.5 * mm, fAlt = H - 9 * mm;
  c.fillStyle = SIYAH; c.fillRect(X0, fUst, G, .3 * mm);
  c.font = `400 ${yPx}px ${HN}`; c.fillStyle = GRI; ySat.forEach((s, i) => Y.yaz(s, X0, fAlt - (ySat.length - 1 - i) * yPx * 1.42 - yPx * .3));
  const iSag = qr ? X1 - qr - 4 * mm : X1;
  { const h = .75 * mm, t = ['KAMPANYA', '▲', 'MACROCENTER'], y = fAlt - yPx * .3; let x = iSag; c.font = F(3.5 * mm);
    c.fillStyle = SIYAH; x -= Y.yaz(t[2], x, y, { harf: h, hiza: 'right' }) + 2 * mm;
    c.fillStyle = sari ? SIYAH : KIRMIZI; c.beginPath(); c.moveTo(x - 1.7 * mm, y - 2.7 * mm); c.lineTo(x, y); c.lineTo(x - 3.4 * mm, y); c.closePath(); c.fill(); x -= 5.4 * mm;
    c.fillStyle = SIYAH; Y.yaz(t[0], x, y, { harf: h, hiza: 'right' }); }
  if (qr) {
    qrCiz(c, qrAdres(a), X1 - qr, fAlt - qr, qr);
    if (!(a.qrLink || '').trim()) { c.font = `600 ${2.6 * mm}px ${HN}`; c.fillStyle = GRI; Y.yaz('Online sipariş için okutun', iSag, fAlt - 6 * mm, { hiza: 'right' }); }
  }

  // --- ürünler
  const U = secili(a), n = U.length, hucreli = T === 'satir';
  const gY0 = ustSon + (hucreli ? .3 * mm : 7 * mm), gY1 = fUst - (hucreli ? 4 : 6) * mm;
  if (!n) { c.fillStyle = '#B6B7BB'; c.font = `500 ${5 * mm}px ${HN}`; Y.yaz('Ürün eklenmedi', W / 2, (gY0 + gY1) / 2, { hiza: 'center' }); }
  else {
    const [kol, sat] = izgara(n), gap = hucreli ? 0 : 4 * mm, cw = (G - gap * (kol - 1)) / kol;
    let ch = (gY1 - gY0 - gap * (sat - 1)) / sat; if (!hucreli) ch = Math.min(ch, cw * (n <= 3 ? 2 : 1.45));
    const oy = hucreli ? gY0 : gY0 + (gY1 - gY0 - ch * sat - gap * (sat - 1)) / 2;
    // yazı boyu karta göre; kart kısaysa görsele yer kalsın diye küçülür
    const f = Math.max(.8, Math.min(1.9, cw / (43.5 * mm), ch / (44 * mm))), p = 3 * mm * Math.min(f, 1.4);
    const mPx = 2.35 * mm * f, aPx = 3.35 * mm * f, gPx = 2.9 * mm * f;
    c.font = `700 ${aPx}px ${HN}`; const ad = U.map(u => sar(c, u.ad || '', cw - 2 * p)), iki = Math.max(...ad.map(x => Math.min(2, x.length))), gr = U.some(u => u.gr);
    const metinH = mPx * 1.5 + aPx * 1.22 * iki + (gr ? gPx * 1.35 : 0);
    const kose = koseVar(a) && M.kose.length ? koseOlc(c, M.kose, 4.1 * mm * Math.min(f, 1.5), cw * .94) : null;
    for (let i = 0; i < n; i++) {
      const u = U[i], s = Math.floor(i / kol), k = i % kol, satirda = Math.min(kol, n - s * kol);
      const x = X0 + k * (cw + gap) + (satirda < kol && !hucreli ? (kol - satirda) * (cw + gap) / 2 : 0), y = oy + s * (ch + gap);
      if (hucreli) {
        c.fillStyle = CIZGI; if (k < kol - 1 && k < satirda - 1) c.fillRect(x + cw - .15 * mm, y, .3 * mm, ch); if (s < sat - 1) c.fillRect(x, y + ch - .15 * mm, cw, .3 * mm);
      } else { c.strokeStyle = CIZGI; c.lineWidth = .3 * mm; c.strokeRect(x + .15 * mm, y + .15 * mm, cw - .3 * mm, ch - .3 * mm); }
      const tx = hucreli && k === 0 ? x : x + p, tw = x + cw - p - tx, metinY = y + ch - p * .9 - metinH;
      const im = await resim(u.g), gUst = y + (kose ? kose.h + 1.6 * mm : p * 1.2), gh = metinY - 2 * mm - gUst;
      if (im && gh > 0) { const o = Math.min(tw / im.width, gh / im.height), iw = im.width * o, ih = im.height * o; c.save(); c.globalCompositeOperation = 'multiply'; c.drawImage(im, tx + (tw - iw) / 2, gUst + (gh - ih) / 2, iw, ih); c.restore(); }
      let ty = metinY + mPx; c.fillStyle = GRI; c.font = `600 ${mPx}px ${HN}`; Y.yaz(kisalt(c, markaBuyuk(u.marka), tw * .86), tx, ty, { harf: mPx * .15 });
      ty += mPx * .5; c.fillStyle = SIYAH; c.font = `700 ${aPx}px ${HN}`;
      ad[i].slice(0, 2).forEach((t, j) => { ty += aPx * 1.22; Y.yaz(j === 1 && ad[i].length > 2 ? kisalt(c, t + ' …', tw) : t, tx, ty - aPx * .22); });
      if (u.gr) { ty += gPx * 1.35; c.fillStyle = GRI; c.font = `400 ${gPx}px ${HN}`; Y.yaz(u.gr, tx, ty - gPx * .25); }
      if (kose) koseCiz(c, Y, M.kose, kose, x + cw, y, sari);
    }
  }
  canvas.width = W; canvas.height = H; canvas.getContext('2d').drawImage(tv, 0, 0);
  return { W, H, mmW, mmH };
}
