// Poşet kartı: kasada müşteri poşetine zımbalanan kartvizit boyutunda kart (85 mm genişlik).
// Kampanya sayısı arttıkça kart uzar; A4 yaprağına sığan kart sayısı buna göre değişir, doku kartla birlikte uzar.
const SIYAH = '#0F0F0F', GRI = '#505050', SOLUK = '#8C8D90', CIZGI = '#C7C8CB', KIRMIZI = '#B5121B';
const HN = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const DPI = 300;
export const POSET_GEN = 85;          // mm
const SATIR = 4.7;                    // mm, bir kampanya satırı
const PT = 25.4 / 72;                 // 1 pt = mm

/** Dokular: son karar verilen en başta */
export const POSET_KONSEPT = {
  duvar: { ad: 'Duvar motifi', alt: 'Mağaza duvar kâğıdının motifi, sağ üstte tek ve bütün' },
  karo: { ad: 'Karo', alt: 'Mağazanın duvar kâğıdındaki çimento karo deseni' },
  yayin: { ad: 'Yayın', alt: 'Zımbadaki ▲\'dan yayılan yaylar (Macro Online işareti)' },
  izgara: { ad: 'Duvar kâğıdı ▲', alt: 'Logodaki ▲, şaşırtmalı ızgarada' },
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
  magaza, adres, boyut: 'POSET',
});

const resimler = {};
const resim = src => resimler[src] ??= new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });

/* ---------- Duvar motifi: mağaza duvar kâğıdı (Bira/Şarap reyonu fotoğrafından) ----------
   Dolu, düz açık gri şekiller (kontur yok): kalın çerçeveli eşkenar dörtgen + dolu iç dörtgen,
   iki yandan kucaklayan kancalı kalın C kolları, altta sivri kuyrukta birleşir. Kartın içinde bütün kalır. */
const cb = (R, k) => `M0 ${-R} Q${k} ${-k} ${R} 0 Q${k} ${k} 0 ${R} Q${-k} ${k} ${-R} 0 Q${-k} ${-k} 0 ${-R} Z`;
const KOL = 'M0 220 C-8 196 -28 178 -62 162 C-134 128 -192 72 -190 0 C-188 -70 -150 -124 -100 -126 '
  + 'C-64 -128 -42 -104 -44 -78 C-46 -58 -70 -54 -80 -68 C-86 -82 -94 -92 -106 -90 '
  + 'C-126 -86 -134 -48 -134 10 C-134 84 -116 150 -72 178 C-44 190 -18 204 0 220 Z';
let duvarYol = null;
function duvarMotif(c, cx, cy, olcek, renk) {
  duvarYol ??= { cerceve: new Path2D(cb(90, 36) + ' ' + cb(64, 27)), ic: new Path2D(cb(46, 20)), kol: new Path2D(KOL) };
  c.save(); c.translate(cx, cy); c.scale(olcek, olcek); c.fillStyle = renk;
  c.fill(duvarYol.cerceve, 'evenodd'); c.fill(duvarYol.ic);
  for (const sx of [1, -1]) { c.save(); c.scale(sx, 1); c.fill(duvarYol.kol); c.beginPath(); c.arc(-60, -72, 17, 0, Math.PI * 2); c.fill(); c.restore(); }
  c.restore();
}

/* ---------- Karo deseni: mağaza duvar kâğıdı (çimento karo) ----------
   Düğümlerde iç içe eşkenar dörtgen, dörtgenin uçlarından kenar boyunca açılıp merkeze kıvrılan kollar,
   kenar ortasında komşu karoyla birleşen yaprak, karo merkezinde halka + göbek. 4 kat dönel simetri. */
const KARO_CEYREK = [
  ['M19 0 L0 19 L-19 0 L0 -19 Z', 0], ['M7.5 0 L0 7.5 L-7.5 0 L0 -7.5 Z', 1],
  ['M19 0 C33 0 45 7 44 19 C43.3 27 34 29.5 30.5 24 C28 20 31 16.5 34.5 18', 0],
  ['M0 19 C0 33 7 45 19 44 C27 43.3 29.5 34 24 30.5 C20 28 16.5 31 18 34.5', 0],
  ['M50 -9 C44 -3 44 3 50 9 C56 3 56 -3 50 -9 Z', 0],
];
let karoYollar = null;
function karo(c, x0, y0, w, h, kenar, renk, kalin = 5.2) {
  karoYollar ??= KARO_CEYREK.map(([d, dolu]) => [new Path2D(d), dolu]);
  c.save(); c.beginPath(); c.rect(x0, y0, w, h); c.clip();
  c.strokeStyle = c.fillStyle = renk; c.lineCap = c.lineJoin = 'round';
  const s = kenar / 100;
  // desen kartın üst ortasındaki zımbaya hizalanır: bir düğüm tam zımbanın üstünde
  const ox = x0 + w / 2 - Math.ceil(w / 2 / kenar + 1) * kenar, oy = y0 - kenar;
  for (let y = oy; y < y0 + h + kenar; y += kenar) for (let x = ox; x < x0 + w + kenar; x += kenar) {
    c.save(); c.translate(x, y); c.scale(s, s); c.lineWidth = kalin;
    for (const a of [0, 90, 180, 270]) {
      c.save(); c.translate(50, 50); c.rotate(a * Math.PI / 180); c.translate(-50, -50);
      for (const [p, dolu] of karoYollar) dolu ? c.fill(p) : c.stroke(p);
      c.restore();
    }
    c.beginPath(); c.arc(50, 50, 15, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(50, 50, 5, 0, Math.PI * 2); c.fill();
    c.restore();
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

/** Ölçü: satır sayısına ve başlığa göre kartın yüksekliği (mm) */
export function posetOlcu(a, c) {
  const mm = 10, cc = c || document.createElement('canvas').getContext('2d');
  const bol = () => String(a.urun || '').split(/\n/).flatMap(l => sar(cc, l, 73 * mm));
  font(cc, 13.5, mm, 500); let satirlarB = bol();
  let bPt = 13.5;
  if (satirlarB.length > 1) { bPt = 12.4; font(cc, bPt, mm, 500); satirlarB = bol().slice(0, 3); }
  const bH = bPt * PT, n = Math.max(1, (a.satirlar || []).length);
  const baslikAlt = 9.4 + satirlarB.length * bH * 1.04;
  const ust = a.ustNot ? baslikAlt + 1.8 : baslikAlt;
  const liste = ust + (a.ustNot ? 3.7 : 1.6);
  const altNot = liste + n * SATIR + 1.3;
  const h = (a.altNot ? altNot + 2.05 : altNot - 1) + 13.5;
  return { bPt, satirlarB, ust, liste, altNot, h: Math.max(48, +h.toFixed(2)), n };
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
  if (k === 'duvar') duvarMotif(c, 70 * mm, 9.4 * mm, .06 * mm, '#E3E3E5'); // kart uzasa da sağ üstte, satırlara değmez
  // doku: kart uzadıkça birlikte uzar
  if (k === 'karo') karo(c, 0, 0, W, H, 27 * mm, '#E1E1E3');
  if (k === 'yayin') { c.save(); c.lineWidth = .2 * mm; [6, 11, 17, 24, 32, 41, 51, 62, 74, 87].forEach((r, i) => { c.strokeStyle = `rgba(15,15,15,${Math.max(.03, .15 - i * .014)})`; c.beginPath(); c.arc(W / 2, 5.2 * mm, r * mm, 0, Math.PI * 2); c.stroke(); }); c.restore(); }
  if (k === 'izgara') { c.save(); c.fillStyle = 'rgba(15,15,15,.075)'; const sx = 4.4 * mm, sy = 3.8 * mm, t = .8 * mm; for (let j = 0, y = 0; y < H + sy; j++, y += sy) for (let x = (j % 2) * sx / 2; x < W + sx; x += sx) { c.beginPath(); c.moveTo(x, y - t * .7); c.lineTo(x + t * .5, y + t * .6); c.lineTo(x - t * .5, y + t * .6); c.fill(); } c.restore(); }
  if (k === 'ucgen') { c.save(); c.fillStyle = '#F1F1F2'; const w = 40 * mm, h = 35 * mm, x = W + 9 * mm - w, y = H + 4 * mm - h; c.beginPath(); c.moveTo(x + w / 2, y); c.lineTo(x + w, y + h); c.lineTo(x, y + h); c.fill(); c.restore(); }
  const hale = k === 'karo' ? 1.1 * mm : 0;

  zimba(c, W / 2, 3.6 * mm, mm);
  const L = 6 * mm, R = W - 6 * mm;
  c.textBaseline = 'alphabetic'; c.fillStyle = SIYAH;
  // başlık
  font(c, O.bPt, mm, 500);
  const bH = O.bPt * PT * mm;
  O.satirlarB.forEach((s, i) => yaz(c, s, L, 9.4 * mm + bH * .8 + i * bH * 1.04, hale));
  // üst not
  if (a.ustNot) { font(c, 5.8, mm); c.fillStyle = SOLUK; yaz(c, sar(c, a.ustNot, R - L)[0] || '', L, O.ust * mm + 1.65 * mm, hale); }
  // kampanya satırları
  const satirlar = (a.satirlar || []).length ? a.satirlar : [{}];
  c.strokeStyle = CIZGI; c.lineWidth = .2 * mm;
  satirlar.forEach((s, i) => {
    const y = (O.liste + i * SATIR) * mm, by = y + 3.25 * mm;
    c.beginPath(); c.moveTo(L, y); c.lineTo(R, y); c.stroke();
    font(c, 7.2, mm, 600); const mw = s.metin ? c.measureText(s.metin).width : 0;
    c.fillStyle = s.money ? KIRMIZI : SIYAH; c.textAlign = 'right'; if (s.metin) yaz(c, s.metin, R, by, hale); c.textAlign = 'left';
    font(c, 7.2, mm); c.fillStyle = SIYAH;
    let ad = s.ad || ''; const maxAd = R - L - mw - 3 * mm;
    while (ad && c.measureText(ad).width > maxAd) ad = ad.slice(0, -2) + '…';
    yaz(c, ad, L, by, hale);
    if (s.tarih) { const x = L + c.measureText(ad).width + 1.4 * mm; font(c, 5.6, mm); if (x + c.measureText(s.tarih).width < R - mw - 2 * mm) { c.fillStyle = SOLUK; yaz(c, s.tarih, x, by, hale); } }
  });
  const son = (O.liste + satirlar.length * SATIR) * mm;
  c.strokeStyle = CIZGI; c.beginPath(); c.moveTo(L, son); c.lineTo(R, son); c.stroke();
  // alt not
  if (a.altNot) { font(c, 5.8, mm); c.fillStyle = SOLUK; yaz(c, sar(c, a.altNot, R - L)[0] || '', L, O.altNot * mm + 1.65 * mm, hale); }
  // alt: solda logo, sağda mağaza bilgisi
  const logo = await resim('img/logo_siyah.png');
  const tab = H - 4 * mm;
  if (logo) {
    const lw = 17 * mm, lh = lw * logo.height / logo.width;
    if (hale) { c.save(); c.shadowColor = '#fff'; c.shadowBlur = 1.6 * mm; for (let i = 0; i < 3; i++) c.drawImage(logo, L, tab - lh, lw, lh); c.restore(); }
    c.drawImage(logo, L, tab - lh, lw, lh);
  }
  c.textAlign = 'right';
  font(c, 5.4, mm); const adres = (a.adres || '').split(' · ')[0];
  c.fillStyle = GRI; if (adres) yaz(c, adres, R, tab - .15 * mm, hale);
  font(c, 5.4, mm, 600); c.fillStyle = SIYAH; yaz(c, a.magaza || '', R, tab - (adres ? 2.55 : .15) * mm, hale);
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
