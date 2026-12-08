// Ciro grafikleri: iki halka (pasta) grafik tek bir paylaşılabilir görselde.
// 1) Net ciro dağılımı: kategoriler + öne çıkan + "Diğer" (net − kategoriler − öne çıkan)
// 2) Ek kalemler: kampanyalar, Milli Piyango, ek ciro, ürün takibi grupları, delist (kendi toplamı içinde)
// Macrocenter paleti: siyah → açık gri tonları; öne çıkan ürün tek vurgu (çam yeşili).
import { sayi, para, tarihYazi } from './util.js';
import { kampanyaHesap } from './rapor.js';

const n = v => sayi(v) ?? 0;
const SIYAH = '#0F0F0F', GRI = '#505050', ACIK = '#C7C8CB', CIZGI = '#E4E4E7', YESIL = '#164230';
const HN = '"Helvetica Neue", Helvetica, Arial, sans-serif';

let yogun = null;
function yogunVar() {
  if (yogun !== null) return yogun;
  const c = document.createElement('canvas').getContext('2d');
  c.font = '100px monospace'; const a = c.measureText('MACROCENTER').width;
  c.font = '100px "HelveticaNeue-CondensedBold", monospace'; const b = c.measureText('MACROCENTER').width;
  return (yogun = Math.abs(a - b) > 1);
}
/** Başlık yazısı (Helvetica Neue Condensed; yoksa kalın yazı yatayda sıkıştırılır) */
function baslik(c, t, x, y, px, hiza = 'left', renk = SIYAH) {
  const sx = yogunVar() ? 1 : 0.8;
  c.font = yogunVar() ? `700 ${px}px "HelveticaNeue-CondensedBold", ${HN}` : `700 ${px}px ${HN}`;
  c.fillStyle = renk; c.textAlign = 'left';
  const w = c.measureText(t).width * sx;
  const sol = hiza === 'center' ? x - w / 2 : hiza === 'right' ? x - w : x;
  c.save(); c.translate(sol, y); c.scale(sx, 1); c.fillText(t, 0, 0); c.restore();
  return w;
}
function aralikli(c, t, x, y, px, harf, renk = GRI, agirlik = 500, hiza = 'left') {
  c.font = `${agirlik} ${px}px ${HN}`; c.fillStyle = renk; c.textAlign = 'left';
  const w = [...t].reduce((s, h) => s + c.measureText(h).width + harf, -harf);
  let x0 = hiza === 'right' ? x - w : hiza === 'center' ? x - w / 2 : x;
  for (const h of t) { c.fillText(h, x0, y); x0 += c.measureText(h).width + harf; }
  return w;
}
function sar(c, metin, genislik) {
  const satir = []; let s = '';
  for (const k of metin.split(/\s+/).filter(Boolean)) {
    const d = s ? s + ' ' + k : k;
    if (c.measureText(d).width > genislik && s) { satir.push(s); s = k; } else s = d;
  }
  if (s) satir.push(s);
  return satir;
}
function kisalt(c, t, w) {
  if (c.measureText(t).width <= w) return t;
  while (t.length > 1 && c.measureText(t + '…').width > w) t = t.slice(0, -1);
  return t.trimEnd() + '…';
}
const tr = s => (s || '').toLocaleUpperCase('tr-TR');
/** "Balık (Leroy Somon Dilim KG/ Fileto KG)" → "Balık" */
const kisaAd = ad => (ad || '').split('(')[0].trim() || ad;

/** Siyahtan açık griye ton dizisi */
function tonlar(adet, bas = [15, 15, 15], son = [196, 197, 201]) {
  if (adet <= 1) return [SIYAH];
  return Array.from({ length: adet }, (_, i) => {
    const t = i / (adet - 1), k = j => Math.round(bas[j] + (son[j] - bas[j]) * t);
    return `rgb(${k(0)},${k(1)},${k(2)})`;
  });
}
/** 0 (koyu) – 1 (açık) */
function parlak(renk) {
  const m = renk.startsWith('#') ? [1, 3, 5].map(i => parseInt(renk.slice(i, i + 2), 16)) : renk.match(/\d+/g).map(Number);
  return (0.3 * m[0] + 0.59 * m[1] + 0.11 * m[2]) / 255;
}

/* ---------- Veri ---------- */
export function grafikVerisi(r, s, kampanyalar) {
  const gizli = b => s.gizli?.includes(b);
  const net = n(r.net);

  // 1) Net ciro dağılımı
  const kat = gizli('kategoriler') ? [] : s.kategoriler.map(c => ({ ad: c.ad, deger: n(r.kat?.[c.id]) })).filter(x => x.deger > 0).sort((a, b) => b.deger - a.deger);
  const one = gizli('oneCikan') ? [] : s.oneCikan.map(u => ({ ad: 'Öne Çıkan · ' + kisaAd(u.ad), deger: n(r.one?.[u.id]?.ciro), vurgu: true })).filter(x => x.deger > 0);
  const toplanan = [...kat, ...one].reduce((t, x) => t + x.deger, 0);
  const diger = net - toplanan;
  const katRenk = tonlar(kat.length, [15, 15, 15], [150, 151, 155]);
  kat.forEach((x, i) => x.renk = katRenk[i]);
  one.forEach((x, i) => x.renk = i ? '#3C6B55' : YESIL);
  const d1 = [...kat, ...one];
  if (diger > 0) d1.push({ ad: 'Diğer', deger: diger, renk: CIZGI });
  const katSay = kat.length;
  const n1 = net > 0
    ? `Net ciro (${para(net)}) içindeki paylar: ${katSay} kategori cirosu${one.length ? ', öne çıkan ürün cirosu' : ''} ve "Diğer". Diğer = net ciro − kategoriler${one.length ? ' − öne çıkan' : ''}.` +
      (diger < 0 ? ` Girilen kalemler net ciroyu ${para(-diger)} aşıyor; Diğer 0 alındı.` : '')
    : 'Net ciro girilmediği için dağılım hesaplanamadı.';

  // 2) Ek kalemler
  const d2 = [];
  if (!gizli('kampanyalar')) {
    const k = (r.kamp || []).reduce((t, g) => { const c = kampanyalar.find(x => x.id === g.id); return c ? t + kampanyaHesap(c, g, r).ciro : t; }, 0);
    if (k > 0) d2.push({ ad: 'Kampanyalar', deger: k });
  }
  if (!gizli('piyango')) {
    const p = (s.piyango?.biletler || []).reduce((t, b) => t + n(r.piy?.[b.id]?.adet) * n(b.fiyat), 0);
    if (p > 0) d2.push({ ad: 'Milli Piyango', deger: p });
  }
  if (!gizli('ekCiro')) for (const e of s.ekCiro) { const v = n(r.ek?.[e.id]); if (v > 0) d2.push({ ad: e.ad, deger: v }); }
  if (!gizli('urunTakip')) for (const g of s.urunGruplari) {
    const v = g.urunler.reduce((t, u) => t + n(r.urun?.[u.id]?.ciro), 0);
    if (v > 0) d2.push({ ad: g.ad, deger: v });
  }
  if (!gizli('delist')) { const v = n(r.delist?.satisTutar); if (v > 0) d2.push({ ad: 'Delist', deger: v }); }
  d2.sort((a, b) => b.deger - a.deger);
  const r2 = tonlar(d2.length, [15, 15, 15], [199, 200, 203]);
  d2.forEach((x, i) => x.renk = r2[i]);
  const t2 = d2.reduce((t, x) => t + x.deger, 0);
  const n2 = t2 > 0
    ? `Kampanya, Milli Piyango, ek ciro, ürün takibi grupları ve delist satış cirolarının kendi toplamı (${para(t2)}) içindeki payları. Net ciroya oranı değildir.`
    : 'Kampanya, Milli Piyango, ek ciro, ürün takibi ve delist için ciro girilmedi.';

  return {
    tarih: r.tarih,
    bir: { ust: 'Net ciro dağılımı', baslik: 'Kategoriler & Öne Çıkan', merkezEt: 'NET CİRO', toplam: net, dilimler: d1, not: n1 },
    iki: { ust: 'Ek kalemler', baslik: 'Kampanya & Takip', merkezEt: 'TOPLAM', toplam: t2, dilimler: d2, not: n2 },
    bos: !(net > 0) && !(t2 > 0),
  };
}

/* ---------- Çizim ---------- */
const G = 1080, P = 72, R = 196, IC = 118, SATIR = 50;

function blokYuksekligi(c, b) {
  c.font = `400 25px ${HN}`;
  const notSatir = sar(c, b.not, G - 2 * P).length;
  return 110 + Math.max(2 * R, b.dilimler.length * SATIR) + 40 + notSatir * 36;
}

function blokCiz(c, b, y) {
  aralikli(c, tr(b.ust), P, y + 26, 21, 4);
  baslik(c, tr(b.baslik), P, y + 84, 52);
  const ust = y + 110, cy = ust + Math.max(R, (b.dilimler.length * SATIR) / 2), cx = P + R;
  const toplam = b.dilimler.reduce((t, x) => t + x.deger, 0);

  // halka
  if (toplam > 0) {
    let a = -Math.PI / 2;
    for (const d of b.dilimler) {
      const aci = (d.deger / toplam) * Math.PI * 2;
      c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R, a, a + aci); c.closePath();
      c.fillStyle = d.renk; c.fill();
      if (b.dilimler.length > 1) { c.strokeStyle = '#fff'; c.lineWidth = 5; c.stroke(); }
      d.orta = a + aci / 2; a += aci;
    }
    // yüzde etiketleri (büyük dilimlerde)
    for (const d of b.dilimler) {
      const p = d.deger / toplam; if (p < 0.07) continue;
      const rr = (R + IC) / 2, x = cx + Math.cos(d.orta) * rr, yy = cy + Math.sin(d.orta) * rr;
      c.font = `700 24px ${HN}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = parlak(d.renk) < 0.55 ? '#fff' : SIYAH;
      c.fillText('%' + Math.round(p * 100), x, yy);
      c.textBaseline = 'alphabetic';
    }
  } else {
    c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.fillStyle = '#F4F4F5'; c.fill();
  }
  c.beginPath(); c.arc(cx, cy, IC, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill();
  aralikli(c, b.merkezEt, cx, cy - 22, 17, 3.5, GRI, 500, 'center');
  baslik(c, b.toplam > 0 ? para(b.toplam) : '—', cx, cy + 30, b.toplam >= 1e6 ? 44 : 52, 'center');

  // açıklama listesi
  const lx = P + 2 * R + 52, lw = G - P - lx;
  if (!b.dilimler.length) {
    c.font = `400 26px ${HN}`; c.fillStyle = GRI; c.textAlign = 'left';
    c.fillText('Bu gün için veri yok', lx, cy + 8);
  }
  let ly = cy - (b.dilimler.length * SATIR) / 2;
  for (const d of b.dilimler) {
    const p = toplam > 0 ? d.deger / toplam : 0;
    c.fillStyle = d.renk; c.fillRect(lx, ly + 13, 22, 22);
    if (d.renk === CIZGI) { c.strokeStyle = ACIK; c.lineWidth = 1.5; c.strokeRect(lx + .75, ly + 13.75, 20.5, 20.5); }
    c.font = `700 25px ${HN}`; c.textAlign = 'right'; c.fillStyle = SIYAH;
    const yz = '%' + (p * 100).toLocaleString('tr-TR', { maximumFractionDigits: p < 0.1 ? 1 : 0 });
    c.fillText(yz, G - P, ly + 33);
    const yw = 92;
    c.font = `${d.vurgu ? 700 : 500} 25px ${HN}`; c.textAlign = 'left'; c.fillStyle = d.vurgu ? YESIL : SIYAH;
    const ad = kisalt(c, d.ad, lw - 36 - yw - 150);
    c.fillText(ad, lx + 36, ly + 33);
    c.font = `400 22px ${HN}`; c.fillStyle = GRI; c.textAlign = 'right';
    c.fillText(para(d.deger), G - P - yw, ly + 33);
    c.fillStyle = CIZGI; c.fillRect(lx + 36, ly + SATIR - 1, lw - 36, 1);
    ly += SATIR;
  }

  // açıklama metni
  let ny = ust + Math.max(2 * R, b.dilimler.length * SATIR) + 52;
  c.font = `400 25px ${HN}`; c.fillStyle = GRI; c.textAlign = 'left';
  for (const s of sar(c, b.not, G - 2 * P)) { c.fillText(s, P, ny); ny += 36; }
  return y + blokYuksekligi(c, b);
}

let logo;
function logoAl() {
  return logo ??= new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = 'img/logo_siyah.png'; });
}

/** Görseli çizer; canvas döner */
export async function grafikCiz(v, canvas = document.createElement('canvas')) {
  const olc = canvas.getContext('2d');
  const ustY = 210;
  const h = ustY + blokYuksekligi(olc, v.bir) + 90 + blokYuksekligi(olc, v.iki) + 130;
  canvas.width = G; canvas.height = Math.ceil(h);
  const c = canvas.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0, 0, G, canvas.height);

  const l = await logoAl();
  if (l) { const lh = 40, lw2 = l.width * lh / l.height; c.drawImage(l, P, 64, lw2, lh); }
  aralikli(c, tr(tarihYazi(v.tarih, true)), G - P, 96, 21, 4, SIYAH, 600, 'right');
  c.fillStyle = SIYAH; c.fillRect(P, 132, G - 2 * P, 3);
  aralikli(c, 'GÜNLÜK CİRO GRAFİĞİ', P, 180, 20, 5, GRI);

  let y = ustY;
  y = blokCiz(c, v.bir, y);
  y += 38; c.fillStyle = CIZGI; c.fillRect(P, y, G - 2 * P, 2); y += 52;
  y = blokCiz(c, v.iki, y);
  c.fillStyle = SIYAH; c.fillRect(P, canvas.height - 72, G - 2 * P, 1.5);
  aralikli(c, 'MACROBUSINESS', P, canvas.height - 34, 17, 4, GRI);
  return canvas;
}

export const grafikBlob = canvas => new Promise(ok => canvas.toBlob(ok, 'image/png'));
