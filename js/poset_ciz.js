// Poşet kartı: kasada müşteri poşetine zımbalanan kartvizit boyutunda kart (85 mm genişlik).
// Kampanya sayısı arttıkça kart uzar; A4 yaprağına sığan kart sayısı buna göre değişir, doku kartla birlikte uzar.
import { fotoResim } from './foto.js';
const SIYAH = '#0F0F0F', GRI = '#505050', SOLUK = '#8C8D90', CIZGI = '#C7C8CB', KIRMIZI = '#B5121B';
const HN = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const DPI = 300;
export const POSET_GEN = 85;          // mm
const SATIR = 4.7;                    // mm, bir kampanya satırı
const PT = 25.4 / 72;                 // 1 pt = mm
const FOTO_H = 23;                    // mm, isteğe bağlı fotoğraf bandı
export const POSET_TEL = { 'bornova macrocenter': '+90 538 231 4548' };

/** Dokular: son karar verilen en başta */
export const POSET_KONSEPT = {
  duvar: { ad: 'Köşe motifi', alt: 'Duvardaki çimento karodan esinlenen rozet; merkezi köşede, çeyreği görünür' },
  yayin: { ad: 'Yayın', alt: 'Zımbadaki ▲\'dan yayılan yaylar (Macro Online işareti)' },
  ucgen: { ad: 'Büyük ▲', alt: 'Logonun işareti köşeden taşar' },
  sade: { ad: 'Sade', alt: 'Dokusuz, en temiz baskı' },
};

export const POSET_VARS = (magaza = 'Bornova Macrocenter', adres = '') => ({
  posetKonsept: 'duvar',
  urun: 'Güzel keşifler,\nkutlamaya değer.',
  ustNot: 'Yaklaşan kampanyalarımızı takviminize not edin.',
  altNot: 'Sizin için özenle seçtik, yine bekleriz.',
  satirlar: [
    { ad: 'Olgun kaşar', tarih: '15 – 21 Ara', metin: '%20 indirim', money: false },
    { ad: 'Bulaşık deterjanı', tarih: '18 – 24 Ara', metin: '3 al 2 öde', money: false },
    { ad: 'Sızma zeytinyağı', tarih: '22 – 28 Ara', metin: "Money'e özel %25", money: true },
  ],
  magaza, adres, telefon: POSET_TEL[String(magaza).toLocaleLowerCase('tr-TR')] || '', foto: '', fotoY: 50, boyut: 'POSET',
});
/** Hazır şablonlar: dokununca alanlar dolar (fotoğrafı kullanıcı seçer) */
export const POSET_SABLON = {
  kampanya: { ad: 'Yaklaşan kampanyalar', alan: { urun: 'Güzel keşifler,\nkutlamaya değer.', ustNot: 'Yaklaşan kampanyalarımızı takviminize not edin.', altNot: 'Sizin için özenle seçtik, yine bekleriz.' } },
  hindi: { ad: 'Yılbaşı hindisi', alan: { urun: 'Yılbaşına özel hindi\nsiparişleriniz alınır.', ustNot: '', altNot: '', satirlar: [
    { ad: 'Bolca Poşetli Bütün Hindi', tarih: '· kg', metin: 'Ortalama gramaj 5 – 7 kg', money: false },
    { ad: 'Bolca Poşetli Yarım Hindi', tarih: '· kg', metin: 'Ortalama gramaj 2,5 – 3,5 kg', money: false },
  ] } },
};

const resimler = {};
const resim = src => resimler[src] ??= new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });

/* ---------- Köşe motifi: duvardaki çimento karodan esinlenen rozet (aynısı değil) ----------
   Merkez kartın köşesinde, çeyreği görünür: içbükey dört köşeli yıldız, halka, 8 yaprak, aralarda küçük dörtgenler,
   ince dış halka. Düz açık gri dolgu, kontur yok. Ölçü mm, dış yarıçap 22,2. (Poset_Kartlari/kose.js ile aynı) */
const yildizY = (R, k) => `M0 ${-R} Q${k} ${-k} ${R} 0 Q${k} ${k} 0 ${R} Q${-k} ${k} ${-R} 0 Q${-k} ${-k} 0 ${-R} Z`;
const yaprakY = (r1, r2, w) => `M${r1} 0 Q${(r1 + r2) / 2} ${w} ${r2} 0 Q${(r1 + r2) / 2} ${-w} ${r1} 0 Z`;
const dortgenY = (r, k) => `M${r - k} 0 L${r} ${-k * .8} L${r + k} 0 L${r} ${k * .8} Z`;
let koseYol = null;
function koseMotif(c, cx, cy, olcek, renk) { // olcek: piksel / mm
  koseYol ??= { yildiz: new Path2D(yildizY(7.5, 1.6)), yaprak: new Path2D(yaprakY(12.8, 19.4, 3.4)), dortgen: new Path2D(dortgenY(17.4, 1.25)) };
  c.save(); c.translate(cx, cy); c.scale(olcek, olcek); c.fillStyle = renk;
  c.save(); c.rotate(Math.PI / 4); c.fill(koseYol.yildiz); c.restore();
  for (const [r1, r2] of [[9.4, 11.4], [20.7, 22.2]]) { c.beginPath(); c.arc(0, 0, r2, 0, Math.PI * 2); c.arc(0, 0, r1, 0, Math.PI * 2, true); c.fill(); }
  for (let i = 0; i < 8; i++) {
    c.save(); c.rotate(i * Math.PI / 4); c.fill(koseYol.yaprak); c.rotate(Math.PI / 8); c.fill(koseYol.dortgen); c.restore();
  }
  c.restore();
}

function zimba(c, cx, y, mm) { // yazısız zımba kutucuğu: tel gibi kesik çizgi, ortada kırmızı ▲
  const w = 12 * mm, h = 2.9 * mm, x = cx - w / 2;
  c.save();
  c.fillStyle = '#fff'; c.strokeStyle = SIYAH; c.lineWidth = .18 * mm;
  c.beginPath(); c.roundRect(x, y, w, h, h / 2); c.fill(); c.stroke();
  c.globalAlpha = .5; c.setLineDash([.4 * mm, .32 * mm]); c.lineWidth = .18 * mm;
  c.beginPath(); c.moveTo(x + 1.75 * mm, y + h / 2); c.lineTo(cx - 1.05 * mm, y + h / 2); c.moveTo(cx + 1.05 * mm, y + h / 2); c.lineTo(x + w - 1.75 * mm, y + h / 2); c.stroke();
  c.globalAlpha = 1; c.setLineDash([]);
  c.fillStyle = KIRMIZI; c.beginPath(); c.moveTo(cx, y + .65 * mm); c.lineTo(cx + .65 * mm, y + 2.05 * mm); c.lineTo(cx - .65 * mm, y + 2.05 * mm); c.closePath(); c.fill();
  c.restore();
}

function font(c, pt, mm, agirlik = 400) { c.font = `${agirlik} ${pt * PT * mm}px ${HN}`; }
function sar(c, t, maxW) {
  const k = String(t || '').split(/\s+/).filter(Boolean), l = [];
  let s = '';
  for (const w of k) { const d = s ? s + ' ' + w : w; if (c.measureText(d).width > maxW && s) { l.push(s); s = w; } else s = d; }
  if (s) l.push(s);
  return l;
}
/** Desenli zeminde okunurluk: yazının çevresine beyaz hale */
function yaz(c, t, x, y, hale) {
  if (hale) { c.save(); c.strokeStyle = '#fff'; c.lineJoin = 'round'; c.lineWidth = hale; c.strokeText(t, x, y); c.restore(); }
  c.fillText(t, x, y);
}

const SATIR_EK = 3.1;                  // mm, uzun adda eklenen her alt satır
const TARIH_ARA = 1.4;                 // mm, ad ile tarih arası
const SAG_MAX = 40;                     // mm, yan yana düzende kampanya metninin en fazla genişliği
const AYLAR = ['oca', 'şub', 'mar', 'nis', 'may', 'haz', 'tem', 'ağu', 'eyl', 'eki', 'kas', 'ara'];
/** Kampanya geçti mi? s.gecti elle verildiyse o; yoksa tarihteki son günden (ör. "12 – 13 Aralık", "15 – 21 Ara") */
export function gectiMi(s, bugun = new Date()) {
  if (s.gecti === true || s.gecti === false) return s.gecti;
  const t = String(s.tarih || '').toLocaleLowerCase('tr-TR');
  const m = [...t.matchAll(/(\d{1,2})\s*\.?\s*([a-zçğıöşü]{3,})/g)].at(-1);
  if (!m) return false;
  const ay = AYLAR.findIndex(x => m[2].startsWith(x)); if (ay < 0) return false;
  let yil = bugun.getFullYear();
  if (ay - bugun.getMonth() > 6) yil--; else if (bugun.getMonth() - ay > 6) yil++;
  return new Date(yil, ay, +m[1], 23, 59, 59) < bugun;
}
const parcala = t => String(t || '').split(/\n/).map(x => x.trim()).filter(Boolean);
/** Kampanya metninin satırları (parçalar: g = gri etiket). "Ortalama gramaj 5 – 7 kg" → gri etiket + koyu değer;
   sığmazsa etiket üstte, değer altta. Elle satır sonu (Enter) korunur. */
function sagDuzen(c, s, pt, mm, max) {
  if (!s.metin) return { l: [], w: 0 };
  const yazi = g => (g ? font(c, pt - .6, mm) : font(c, pt, mm, 600));
  const gen = (t, g) => { yazi(g); return c.measureText(t).width; };
  const sarG = (t, g) => { yazi(g); return sar(c, t, max); };
  const p = !s.money && !/\n/.test(s.metin) && /^([A-Za-zÇĞİÖŞÜçğıöşü][^\d%]*\s)(\d.*)$/.exec(s.metin);
  let l;
  if (p) l = gen(p[1], 1) + gen(p[2], 0) <= max ? [[{ t: p[1], g: 1 }, { t: p[2], g: 0 }]]
    : [...sarG(p[1].trim(), 1).map(t => [{ t, g: 1 }]), ...sarG(p[2], 0).map(t => [{ t, g: 0 }])];
  else l = parcala(s.metin).flatMap(x => (gen(x, 0) <= max ? [x] : sarG(x, 0))).map(t => [{ t, g: 0 }]);
  return { l, w: Math.max(0, ...l.map(x => x.reduce((t, q) => t + gen(q.t, q.g), 0))) };
}
/** Bir kampanya satırının düzeni.
   Yan yana (sığıyorsa, eskisiyle aynı): solda ad + gri tarih, sağda kampanya metni.
   Alt alta (sığmıyorsa): üstte ad tam genişlikte (gerekirse birkaç satır), altında solda tarih, sağda kampanya metni
   (gerekirse birkaç satır). Tarih hiçbir zaman kaybolmaz. */
function satirDuzen(c, s, f, mm, altAlta = false) {
  const pt = f ? 6.4 : 7.2, agir = f ? 500 : 400, tam = 73 * mm;
  font(c, 5.6, mm); const tw = s.tarih ? c.measureText(s.tarih).width : 0;
  const yan = sagDuzen(c, s, pt, mm, SAG_MAX * mm);
  font(c, pt, mm, agir);
  const ad = parcala(s.ad);
  if (!altAlta && ad.length <= 1 && yan.l.length <= 1) {
    const gen = tam - yan.w - (s.metin ? 3 * mm : 0);
    if (c.measureText(ad[0] || '').width + (s.tarih ? tw + TARIH_ARA * mm : 0) <= gen)
      return { yan: true, ad: [ad[0] || ''], sag: yan, n: 1, h: SATIR };
  }
  // alt alta
  font(c, pt, mm, agir);
  const adL = ad.flatMap(x => sar(c, x, tam)).map(t => { while (t.length > 1 && c.measureText(t).width > tam) t = t.slice(0, -2) + '…'; return t; });
  const sag = sagDuzen(c, s, pt, mm, tam - (s.tarih ? tw + 3 * mm : 0));
  const altN = Math.max(s.tarih ? 1 : 0, sag.l.length);
  const n = Math.max(1, adL.length + altN);
  return { yan: false, ad: adL, sag, altN, n, h: SATIR + (n - 1) * SATIR_EK };
}

/** Ölçü: satır sayısına ve başlığa göre kartın yüksekliği (mm) */
export function posetOlcu(a, c) {
  const mm = 10, cc = c || document.createElement('canvas').getContext('2d');
  const bol = () => String(a.urun || '').split(/\n/).flatMap(l => sar(cc, l, 73 * mm));
  const f = !!a.foto, ust0 = f ? FOTO_H + 3.4 : 9.4;
  let bPt = f ? 11 : 13.5;
  font(cc, bPt, mm, 500); let satirlarB = bol();
  if (satirlarB.length > 1 && !f) { bPt = 12.4; font(cc, bPt, mm, 500); satirlarB = bol(); }
  satirlarB = satirlarB.slice(0, 3);
  const bH = bPt * PT, n = Math.max(1, (a.satirlar || []).length);
  const baslikAlt = ust0 + satirlarB.length * bH * 1.04;
  const ust = a.ustNot ? baslikAlt + 1.8 : baslikAlt;
  const liste = ust + (a.ustNot ? 3.7 : 1.6);
  const liste0 = (a.satirlar || []).length ? a.satirlar : [{}];
  let duzen = liste0.map(x => satirDuzen(cc, x, f, mm));
  // bir satır bile sığmıyorsa hepsi alt alta: ad üstte, altında solda tarih, sağda kampanya; hizalar tek düze
  if (duzen.some(d => !d.yan)) duzen = liste0.map(x => satirDuzen(cc, x, f, mm, true));
  const listeH = duzen.reduce((t, d) => t + d.h, 0);
  const altNot = liste + listeH + 1.3;
  const h = (a.altNot ? altNot + 2.05 : altNot - 1) + 13.5 + (a.telefon ? 2.3 : 0);
  return { bPt, satirlarB, ust0, ust, liste, altNot, duzen, listeH, h: Math.max(48, +h.toFixed(2)), n, f };
}

/** Tek kart çizimi */
export async function cizPoset(a, canvas, olcek = 1) {
  const mmW = POSET_GEN;
  const O = posetOlcu(a);
  const mmH = O.h;
  const mm = DPI / 25.4 * olcek;
  const W = Math.round(mmW * mm), H = Math.round(mmH * mm);
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  const k = POSET_KONSEPT[a.posetKonsept] ? a.posetKonsept : 'duvar';
  const foto = O.f ? await fotoResim(a.foto) : null;
  if (k === 'duvar') { // köşe rozeti: fotoğraf varsa onun altındaki köşede, küçültülmüş
    c.save(); if (O.f) { c.beginPath(); c.rect(0, FOTO_H * mm, W, H); c.clip(); }
    koseMotif(c, W, (O.f ? FOTO_H : 0) * mm, (O.f ? .68 : 1) * mm, '#E3E3E5'); c.restore();
  }
  if (foto) { // kapla: band doldurulur, yatayda ortalanır, dikeyde fotoY
    const bw = W, bh = FOTO_H * mm, o = Math.max(bw / foto.width, bh / foto.height), sw = bw / o, sh = bh / o;
    c.drawImage(foto, (foto.width - sw) / 2, (foto.height - sh) * ((a.fotoY ?? 50) / 100), sw, sh, 0, 0, bw, bh);
  }
  // doku: kart uzadıkça birlikte uzar
  if (k === 'yayin') { c.save(); c.lineWidth = .2 * mm; [6, 11, 17, 24, 32, 41, 51, 62, 74, 87].forEach((r, i) => { c.strokeStyle = `rgba(15,15,15,${Math.max(.03, .15 - i * .014)})`; c.beginPath(); c.arc(W / 2, 5.2 * mm, r * mm, 0, Math.PI * 2); c.stroke(); }); c.restore(); }
  if (k === 'ucgen') { c.save(); c.fillStyle = '#F1F1F2'; const w = 40 * mm, h = 35 * mm, x = W + 9 * mm - w, y = H + 4 * mm - h; c.beginPath(); c.moveTo(x + w / 2, y); c.lineTo(x + w, y + h); c.lineTo(x, y + h); c.fill(); c.restore(); }
  const hale = 0;

  zimba(c, W / 2, 3.6 * mm, mm);
  const L = 6 * mm, R = W - 6 * mm;
  c.textBaseline = 'alphabetic'; c.fillStyle = SIYAH;
  // başlık
  font(c, O.bPt, mm, 500);
  const bH = O.bPt * PT * mm;
  O.satirlarB.forEach((s, i) => yaz(c, s, L, O.ust0 * mm + bH * .8 + i * bH * 1.04, hale));
  // üst not
  if (a.ustNot) { font(c, 5.8, mm); c.fillStyle = SOLUK; yaz(c, sar(c, a.ustNot, R - L)[0] || '', L, O.ust * mm + 1.65 * mm, hale); }
  // kampanya satırları
  const satirlar = (a.satirlar || []).length ? a.satirlar : [{}];
  c.strokeStyle = CIZGI; c.lineWidth = .2 * mm;
  let yS = O.liste;
  satirlar.forEach((s, i) => {
    const D = O.duzen[i], y = yS * mm, by = y + 3.25 * mm; yS += D.h;
    c.beginPath(); c.moveTo(L, y); c.lineTo(R, y); c.stroke();
    const pt = O.f ? 6.4 : 7.2, EK = SATIR_EK * mm, g = gectiMi(s);
    // geçen kampanya: gri ve üstü çizili, müşteri kaçırdığını görsün
    const cizik = (t, x, yy, sag, yukseklik) => {
      if (!g || !t) return;
      const w = c.measureText(t).width, x0 = sag ? x - w : x;
      c.save(); c.strokeStyle = SOLUK; c.lineWidth = .2 * mm; c.beginPath();
      c.moveTo(x0, yy - yukseklik * PT * mm * .32); c.lineTo(x0 + w, yy - yukseklik * PT * mm * .32); c.stroke(); c.restore();
    };
    const sagCiz = (yy0) => {
      c.textAlign = 'right';
      D.sag.l.forEach((parca, j) => {
        let x = R; const yy = yy0 + j * EK;
        for (const q of [...parca].reverse()) {
          if (q.g) { font(c, pt - .6, mm); c.fillStyle = SOLUK; } else { font(c, pt, mm, 600); c.fillStyle = g ? SOLUK : s.money ? KIRMIZI : SIYAH; }
          yaz(c, q.t, x, yy, hale); cizik(q.t, x, yy, true, q.g ? pt - .6 : pt); x -= c.measureText(q.t).width;
        }
      });
      c.textAlign = 'left';
    };
    const adCiz = (t, yy) => { font(c, pt, mm, O.f ? 500 : 400); c.fillStyle = g ? SOLUK : SIYAH; yaz(c, t, L, yy, hale); cizik(t, L, yy, false, pt); };
    const tarihCiz = (x, yy) => { if (!s.tarih) return; font(c, 5.6, mm); c.fillStyle = SOLUK; yaz(c, s.tarih, x, yy, hale); cizik(s.tarih, x, yy, false, 5.6); };
    if (D.yan) {
      sagCiz(by);
      adCiz(D.ad[0], by);
      font(c, pt, mm, O.f ? 500 : 400);
      tarihCiz(L + c.measureText(D.ad[0]).width + TARIH_ARA * mm, by);
    } else {
      D.ad.forEach((t, j) => adCiz(t, by + j * EK));
      const alt = by + D.ad.length * EK;
      tarihCiz(L, alt);
      sagCiz(alt);
    }
  });
  const son = (O.liste + O.listeH) * mm;
  c.strokeStyle = CIZGI; c.beginPath(); c.moveTo(L, son); c.lineTo(R, son); c.stroke();
  // alt not
  if (a.altNot) { font(c, 5.8, mm); c.fillStyle = SOLUK; yaz(c, sar(c, a.altNot, R - L)[0] || '', L, O.altNot * mm + 1.65 * mm, hale); }
  // alt: solda logo, sağda mağaza bilgisi
  const logo = await resim('img/logo_siyah.png');
  const tab = H - 4 * mm;
  if (logo) {
    const lw = 25 * mm, lh = lw * logo.height / logo.width;
    if (hale) { c.save(); c.shadowColor = '#fff'; c.shadowBlur = 1.6 * mm; for (let i = 0; i < 3; i++) c.drawImage(logo, L, tab - lh, lw, lh); c.restore(); }
    c.drawImage(logo, L, tab - lh, lw, lh);
  }
  c.textAlign = 'right';
  const kunye = [(a.adres || '').split(' · ')[0], a.telefon || ''].filter(Boolean).reverse(); // alttan yukarı
  font(c, 5.2, mm); c.fillStyle = GRI;
  kunye.forEach((t, i) => yaz(c, t, R, tab - (.15 + i * 2.4) * mm, hale));
  font(c, 5.2, mm, 600); c.fillStyle = SIYAH; yaz(c, a.magaza || '', R, tab - (.15 + kunye.length * 2.4) * mm, hale);
  c.textAlign = 'left';
  return { W, H, mmW, mmH };
}

/** A4 baskı yaprağı: kart boyuna göre en verimli dizilim, kesim izleri */
export async function posetYaprak(a, olcek = 1) {
  const tek = document.createElement('canvas');
  const { mmW, mmH } = await cizPoset(a, tek, olcek);
  const kenar = 10, sut = Math.max(1, Math.floor((210 - 2 * kenar) / mmW)), sat = Math.max(1, Math.floor((297 - 2 * kenar) / mmH));
  const mm = DPI / 25.4 * olcek;
  const sayfa = document.createElement('canvas');
  sayfa.width = Math.round(210 * mm); sayfa.height = Math.round(297 * mm);
  const c = sayfa.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0, 0, sayfa.width, sayfa.height);
  const L = (210 - sut * mmW) / 2, T = (297 - sat * mmH) / 2;
  for (let j = 0; j < sat; j++) for (let i = 0; i < sut; i++) c.drawImage(tek, Math.round((L + i * mmW) * mm), Math.round((T + j * mmH) * mm), Math.round(mmW * mm), Math.round(mmH * mm));
  // kesim izleri (kart kenarlarının hizasında, kâğıt kenarında)
  c.fillStyle = '#000'; const iz = Math.min(5, L - 1.5, T - 1.5), k = .2 * mm;
  for (let i = 0; i <= sut; i++) { const x = (L + i * mmW) * mm; c.fillRect(x - k / 2, (T - 1.5 - iz) * mm, k, iz * mm); c.fillRect(x - k / 2, (T + sat * mmH + 1.5) * mm, k, iz * mm); }
  for (let j = 0; j <= sat; j++) { const y = (T + j * mmH) * mm; c.fillRect((L - 1.5 - iz) * mm, y - k / 2, iz * mm, k); c.fillRect((L + sut * mmW + 1.5) * mm, y - k / 2, iz * mm, k); }
  c.fillStyle = '#8A8A8A'; c.font = `${6 * PT * mm}px ${HN}`; c.textAlign = 'center';
  c.fillText(`A4, %100 ölçek · ${sut * sat} kart · ${mmW} × ${mmH.toFixed(1).replace('.', ',')} mm · kesim izlerinden kesin`, sayfa.width / 2, sayfa.height - 3 * mm);
  return { sayfa, adet: sut * sat, mmW, mmH };
}
