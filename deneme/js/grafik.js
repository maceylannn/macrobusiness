// Ciro grafikleri: iki halka (pasta) grafik tek bir paylaşılabilir görselde.
// 1) Net ciro dağılımı: kategoriler + öne çıkan + "Diğer" (net − kategoriler − öne çıkan)
// 2) Ek kalemler: kampanyalar, Milli Piyango, ek ciro, ürün takibi grupları, delist (kendi toplamı içinde)
// Macrocenter paleti: siyah → açık gri tonları; öne çıkan ürün tek vurgu (çam yeşili).
import { sayi, para, tarihYazi } from './util.js';
import { kampanyaHesap, ekToplamKalem, ekDeger } from './rapor.js';

const n = v => sayi(v) ?? 0;
const SIYAH = '#0F0F0F', GRI = '#505050', ACIK = '#C7C8CB', CIZGI = '#E4E4E7', YESIL = '#164230', KIRMIZI = '#B5121B';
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
/**
 * Dilimleri ayırt etmek için: komşu dilimlere birbirinden uzak tonlar (koyu-açık sırayla)
 * ve dönüşümlü doku (düz · çapraz çizgi · nokta) verilir. Renk paleti siyah-gri kalır.
 */
function stilVer(l, son = [175, 176, 180]) {
  const t = tonlar(l.length, [15, 15, 15], son), yari = Math.ceil(l.length / 2);
  l.forEach((x, i) => {
    x.renk = t[i % 2 ? yari + (i >> 1) : i >> 1];
    x.desen = ['duz', 'cizgi', 'nokta'][i % 3];
  });
}

/* ---------- Veri ---------- */
export function grafikVerisi(r, s, kampanyalar, magaza = '') {
  const gizli = b => s.gizli?.includes(b);
  const net = n(r.net);

  // 1) Net ciro dağılımı: kategoriler + öne çıkan ürün(ler) adıyla + Diğer
  const kat = gizli('kategoriler') ? [] : s.kategoriler.map(c => ({ ad: c.ad, deger: n(r.kat?.[c.id]) })).filter(x => x.deger > 0).sort((a, b) => b.deger - a.deger);
  const one = gizli('oneCikan') ? [] : s.oneCikan.map(u => ({ ad: u.ad, deger: n(r.one?.[u.id]?.ciro), vurgu: true })).filter(x => x.deger > 0);
  const toplanan = [...kat, ...one].reduce((t, x) => t + x.deger, 0);
  const diger = net - toplanan;
  stilVer(kat);
  one.forEach((x, i) => { x.renk = i ? '#3C6B55' : YESIL; x.desen = 'duz'; });
  const d1 = [...kat, ...one];
  if (diger > 0) d1.push({ ad: 'Diğer', deger: diger, renk: CIZGI, desen: 'duz' });
  const n1 = net > 0
    ? `Net ciro (${para(net)}) içindeki paylar: ${kat.length} kategori cirosu${one.length ? ', öne çıkan ürün cirosu (yeşil)' : ''} ve "Diğer". Diğer = net ciro − kategoriler${one.length ? ' − öne çıkan ürün' : ''}.` +
      (diger < 0 ? ` Girilen kalemler net ciroyu ${para(-diger)} aşıyor; Diğer 0 alındı.` : '')
    : 'Net ciro girilmediği için dağılım hesaplanamadı.';

  // 2) Ek kalemler (kendi toplamı içinde)
  const d2 = [];
  if (!gizli('kampanyalar')) {
    const k = (r.kamp || []).reduce((t, g) => { const c = kampanyalar.find(x => x.id === g.id); return c ? t + kampanyaHesap(c, g, r).ciro : t; }, 0);
    if (k > 0) d2.push({ ad: 'Kampanyalar', deger: k });
  }
  if (!gizli('piyango')) {
    const p = (s.piyango?.biletler || []).reduce((t, b) => t + n(r.piy?.[b.id]?.adet) * n(b.fiyat), 0);
    if (p > 0) d2.push({ ad: 'Milli Piyango', deger: p });
  }
  // MacroStars (toplam kalem) = ürün takibi cirolarının toplamı: ayrıca toplanmaz; ürün takibi grupları dilim olur,
  // grafikte kırmızı yayla MacroStars kapsamı olarak gösterilir
  let grup = null;
  const tk = gizli('ekCiro') ? null : ekToplamKalem(s);
  if (!gizli('ekCiro')) for (const e of s.ekCiro) {
    if (tk && e.id === tk.id) continue;
    const v = n(r.ek?.[e.id]); if (v > 0) d2.push({ ad: e.ad, deger: v });
  }
  const takip = gizli('urunTakip') ? [] : s.urunGruplari.map(g => ({ ad: g.ad, deger: g.urunler.reduce((t, u) => t + n(r.urun?.[u.id]?.ciro), 0), grup: !!tk })).filter(x => x.deger > 0);
  if (tk && gizli('urunTakip')) { const v = ekDeger(r, s, tk); if (v > 0) d2.push({ ad: tk.ad, deger: v }); }
  else if (tk) {
    const top = ekDeger(r, s, tk), altTop = takip.reduce((t, x) => t + x.deger, 0);
    if (top - altTop >= 1) takip.push({ ad: `${tk.ad} (diğer)`, deger: top - altTop, grup: true }); // elle yazılan toplam ürün takibinden fazlaysa
    if (takip.length) grup = { ad: tk.ad, toplam: Math.max(top, altTop), uyeler: takip.sort((a, b) => b.deger - a.deger) };
  } else d2.push(...takip);
  if (!gizli('delist')) { const v = n(r.delist?.satisTutar); if (v > 0) d2.push({ ad: 'Delist', deger: v }); }
  d2.sort((a, b) => b.deger - a.deger);
  if (grup) { // grup tek parça gibi sıralanır, üyeleri yan yana kalır
    const i = d2.findIndex(x => x.deger < grup.toplam);
    d2.splice(i < 0 ? d2.length : i, 0, ...grup.uyeler);
  }
  stilVer(d2, [190, 191, 195]);
  const t2 = d2.reduce((t, x) => t + x.deger, 0);
  const n2 = t2 > 0
    ? `Kampanya, Milli Piyango, ek ciro, ürün takibi grupları ve delist satış cirolarının kendi toplamı (${para(t2)}) içindeki payları. Net ciroya oranı değildir.` +
      (grup ? ` Kırmızı yay ${grup.ad}: ürün takibi cirolarının toplamı; ayrıca toplanmaz.` : '')
    : 'Kampanya, Milli Piyango, ek ciro, ürün takibi ve delist için ciro girilmedi.';

  return {
    tarih: r.tarih, magaza: (magaza || '').trim(),
    bir: { ust: 'Net ciro dağılımı', baslik: 'Kategoriler & Ürün', merkezEt: 'NET CİRO', toplam: net, dilimler: d1, not: n1 },
    iki: { ust: 'Ek kalemler', baslik: 'Kampanya & Takip', merkezEt: 'TOPLAM', toplam: t2, dilimler: d2, not: n2, grup: grup && { ad: grup.ad, toplam: grup.toplam } },
    bos: !(net > 0) && !(t2 > 0),
  };
}

/* ---------- Çizim ---------- */
const G = 1080, P = 72, R = 200, IC = 122, SATIR = 66, KUCUK = 0.07;
const CX = G / 2, HALKA_UST = 86, HALKA_ALT = 70;

/** Dokulu dolgu: düz, çapraz çizgi ya da nokta */
const desenler = new Map();
function dolgu(c, d) {
  if (!d.desen || d.desen === 'duz') return d.renk;
  const k = d.renk + d.desen;
  if (!desenler.has(k)) {
    const t = document.createElement('canvas'); t.width = t.height = 14;
    const x = t.getContext('2d');
    x.fillStyle = d.renk; x.fillRect(0, 0, 14, 14);
    const izRenk = parlak(d.renk) < 0.5 ? 'rgba(255,255,255,.42)' : 'rgba(15,15,15,.32)';
    if (d.desen === 'cizgi') {
      x.strokeStyle = izRenk; x.lineWidth = 2.6;
      x.beginPath(); for (const o of [-14, 0, 14]) { x.moveTo(o, 14); x.lineTo(o + 14, 0); } x.stroke();
    } else { x.fillStyle = izRenk; x.beginPath(); x.arc(3.5, 3.5, 2, 0, 7); x.arc(10.5, 10.5, 2, 0, 7); x.fill(); }
    desenler.set(k, c.createPattern(t, 'repeat'));
  }
  return desenler.get(k);
}

/** Açıklama listesindeki satırlar (uzun ad 2 satıra bölünür) */
const GIRINTI = 28, GRUP_BASLIK = 58;
function satirlar(c, b) {
  const l = [];
  let basladi = false;
  for (const d of b.dilimler) {
    if (d.grup && !basladi) { basladi = true; l.push({ baslik: true, h: GRUP_BASLIK }); }
    const adW = G - 2 * P - 40 - 250 - (d.grup ? GIRINTI : 0);
    c.font = `${d.vurgu ? 700 : 500} 25px ${HN}`;
    let s = sar(c, d.ad, adW);
    if (s.length > 2) s = [s[0], kisalt(c, s.slice(1).join(' '), adW)];
    l.push({ d, s, h: s.length > 1 ? SATIR + 30 : SATIR });
  }
  return l;
}

function blokYuksekligi(c, b) {
  c.font = `400 25px ${HN}`;
  const notSatir = sar(c, b.not, G - 2 * P).length;
  const liste = satirlar(c, b).reduce((t, x) => t + x.h, 0);
  return 110 + HALKA_UST + 2 * R + HALKA_ALT + liste + 34 + notSatir * 36;
}

const yuzdeYaz = p => '%' + (p * 100).toLocaleString('tr-TR', { maximumFractionDigits: p < 0.1 ? 1 : 0 });

/** Küçük dilimlerin etiketleri: dilimden dışarı çizgi, yatay uzatma, ad + yüzde */
function cizgiEtiketleri(c, l, cy) {
  const yanlar = { sag: [], sol: [] };
  for (const d of l) {
    const sag = Math.cos(d.orta) >= 0;
    yanlar[sag ? 'sag' : 'sol'].push({ d, sag, y0: cy + Math.sin(d.orta) * (R + 26) });
  }
  for (const [ad, e] of Object.entries(yanlar)) {
    e.sort((a, b) => a.y0 - b.y0);
    const ust = cy - R - 50, alt = cy + R + 50, ara = 34;
    e.forEach((x, i) => x.y = Math.max(x.y0, i ? e[i - 1].y + ara : ust));
    for (let i = e.length - 1; i >= 0; i--) { const sinir = i === e.length - 1 ? alt : e[i + 1].y - ara; if (e[i].y > sinir) e[i].y = sinir; }
    for (const x of e) {
      const yon = x.sag ? 1 : -1, d = x.d;
      const r0 = d.r0 || R + 4, r1 = Math.max(R + 26, r0 + 14);
      const ax = CX + Math.cos(d.orta) * r0, ay = cy + Math.sin(d.orta) * r0;
      const bx = CX + Math.cos(d.orta) * r1, by = cy + Math.sin(d.orta) * r1;
      const ux = CX + yon * (R + 66);
      c.strokeStyle = d.kirmizi ? KIRMIZI : GRI; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.lineTo(CX + yon * (R + 44), x.y); c.lineTo(ux, x.y); c.stroke();
      c.fillStyle = d.kirmizi ? KIRMIZI : SIYAH; c.beginPath(); c.arc(ax, ay, 3, 0, 7); c.fill();
      const tx = ux + yon * 10, yz = yuzdeYaz(d.p), maxW = (x.sag ? G - 18 - tx : tx - 18);
      c.font = `700 23px ${HN}`; const yw = c.measureText(yz).width;
      c.font = `${d.vurgu || d.kirmizi ? 700 : 500} 21px ${HN}`; const adK = kisalt(c, d.kirmizi ? tr(d.ad) : kisaAd(d.ad), maxW - yw - 10);
      const aw = c.measureText(adK).width;
      c.textAlign = 'left'; c.textBaseline = 'middle';
      const bas = x.sag ? tx : tx - aw - 10 - yw;
      c.fillStyle = d.kirmizi ? KIRMIZI : d.vurgu ? YESIL : GRI; c.fillText(adK, bas, x.y);
      c.font = `700 23px ${HN}`; c.fillStyle = d.kirmizi ? KIRMIZI : d.vurgu ? YESIL : SIYAH; c.fillText(yz, bas + aw + 10, x.y);
      c.textBaseline = 'alphabetic';
    }
  }
}

function blokCiz(c, b, y) {
  aralikli(c, tr(b.ust), P, y + 26, 21, 4);
  baslik(c, tr(b.baslik), P, y + 78, 40);
  const cy = y + 110 + HALKA_UST + R;
  const toplam = b.dilimler.reduce((t, x) => t + x.deger, 0);

  if (toplam > 0) {
    let a = -Math.PI / 2;
    for (const d of b.dilimler) {
      d.p = d.deger / toplam;
      const aci = d.p * Math.PI * 2;
      c.beginPath(); c.moveTo(CX, cy); c.arc(CX, cy, R, a, a + aci); c.closePath();
      c.fillStyle = dolgu(c, d); c.fill();
      if (b.dilimler.length > 1) { c.strokeStyle = '#fff'; c.lineWidth = 5; c.stroke(); }
      d.orta = a + aci / 2; a += aci;
    }
    // büyük dilim: yüzde dilimin içinde (okunur kutucukta)
    for (const d of b.dilimler) {
      if (d.p < KUCUK) continue;
      const rr = (R + IC) / 2, x = CX + Math.cos(d.orta) * rr, yy = cy + Math.sin(d.orta) * rr;
      const t = '%' + Math.round(d.p * 100);
      c.font = `700 25px ${HN}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      const koyu = parlak(d.renk) < 0.55;
      c.fillStyle = koyu ? 'rgba(15,15,15,.55)' : 'rgba(255,255,255,.75)';
      const w = c.measureText(t).width + 14; c.fillRect(x - w / 2, yy - 16, w, 32);
      c.fillStyle = koyu ? '#fff' : SIYAH; c.fillText(t, x, yy + 1);
      c.textBaseline = 'alphabetic';
    }
    const gu = b.dilimler.filter(d => d.grup), etiketler = b.dilimler.filter(d => d.p < KUCUK);
    if (gu.length) { // MacroStars kapsamı: ürün takibi dilimlerinin dışında ince kırmızı yay + dışarıda yüzde
      const tam = gu.length === b.dilimler.length;
      const bas = tam ? -Math.PI / 2 : gu[0].orta - gu[0].p * Math.PI, son = tam ? Math.PI * 1.5 : gu.at(-1).orta + gu.at(-1).p * Math.PI;
      const pay = tam ? 0 : 0.014, RY = R + 12;
      c.strokeStyle = KIRMIZI; c.lineWidth = 4.5; c.lineCap = 'round';
      c.beginPath(); c.arc(CX, cy, RY, bas + pay, son - pay); c.stroke(); c.lineCap = 'butt';
      const gp = gu.reduce((t, d) => t + d.p, 0);
      etiketler.push({ ad: b.grup.ad, p: gp, orta: (bas + son) / 2, kirmizi: true, r0: RY + 3 });
    }
    cizgiEtiketleri(c, etiketler, cy);
  } else {
    c.beginPath(); c.arc(CX, cy, R, 0, Math.PI * 2); c.fillStyle = '#F4F4F5'; c.fill();
  }
  c.beginPath(); c.arc(CX, cy, IC, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill();
  aralikli(c, b.merkezEt, CX, cy - 24, 17, 3.5, GRI, 500, 'center');
  baslik(c, b.toplam > 0 ? para(b.toplam) : '—', CX, cy + 26, b.toplam >= 1e6 ? 38 : 44, 'center');

  // açıklama listesi (tam genişlik)
  let ly = cy + R + HALKA_ALT;
  if (!b.dilimler.length) {
    c.font = `400 26px ${HN}`; c.fillStyle = GRI; c.textAlign = 'center';
    c.fillText('Bu gün için veri yok', CX, ly - 20); c.textAlign = 'left';
  }
  c.fillStyle = SIYAH; c.fillRect(P, ly - 2, G - 2 * P, 2);
  const liste = satirlar(c, b);
  for (const { d, s, h, baslik: gb } of liste) {
    if (gb) { // grup başlığı (kırmızı): ▲ MACROSTARS · ÜRÜN TAKİBİ TOPLAMI; altındaki kalemler kırmızı çizgiyle çevrilir
      const g = b.grup, gp = toplam > 0 ? g.toplam / toplam : 0;
      c.fillStyle = KIRMIZI; c.beginPath(); c.moveTo(P, ly + 40); c.lineTo(P + 9, ly + 24); c.lineTo(P + 18, ly + 40); c.closePath(); c.fill();
      const aw = aralikli(c, tr(g.ad), P + 30, ly + 40, 23, 3, KIRMIZI, 700);
      aralikli(c, 'ÜRÜN TAKİBİ TOPLAMI', P + 30 + aw + 16, ly + 39, 14, 2.5, GRI, 600);
      c.font = `700 26px ${HN}`; c.textAlign = 'right'; c.fillStyle = KIRMIZI; c.fillText(yuzdeYaz(gp), G - P, ly + 40);
      c.font = `700 23px ${HN}`; c.fillText(para(g.toplam), G - P - 110, ly + 40); c.textAlign = 'left';
      const ilk = liste.findIndex(x => x.baslik), son = liste.reduce((t, x, i) => (x.d?.grup ? i : t), 0);
      const yuk = liste.slice(ilk + 1, son + 1).reduce((t, x) => t + x.h, 0);
      c.fillStyle = KIRMIZI; c.fillRect(P + 7, ly + GRUP_BASLIK - 4, 3, yuk - 6);
      ly += h;
      continue;
    }
    const p = toplam > 0 ? d.deger / toplam : 0, gx = d.grup ? GIRINTI : 0;
    c.fillStyle = dolgu(c, d); c.fillRect(P + gx, ly + 15, 26, 26);
    if (d.renk === CIZGI) { c.strokeStyle = ACIK; c.lineWidth = 1.5; c.strokeRect(P + gx + .75, ly + 15.75, 24.5, 24.5); }
    c.font = `${d.vurgu ? 700 : 500} 25px ${HN}`; c.textAlign = 'left'; c.fillStyle = d.vurgu ? YESIL : SIYAH;
    s.forEach((t, i) => c.fillText(t, P + gx + 42, ly + 37 + i * 30));
    { // yüzde çubuğu
      const bx = P + gx + 42, bw = G - P - 250 - bx, byy = ly + h - 17;
      c.fillStyle = '#EFEFF0'; c.fillRect(bx, byy, bw, 6);
      c.fillStyle = d.grup ? KIRMIZI : d.vurgu ? YESIL : d.renk === CIZGI ? ACIK : SIYAH; c.fillRect(bx, byy, Math.max(3, bw * p), 6);
    }
    c.font = `700 26px ${HN}`; c.textAlign = 'right'; c.fillStyle = d.vurgu ? YESIL : SIYAH;
    c.fillText(yuzdeYaz(p), G - P, ly + 37);
    c.font = `400 23px ${HN}`; c.fillStyle = GRI;
    c.fillText(para(d.deger), G - P - 110, ly + 37);
    c.textAlign = 'left';
    ly += h;
    c.fillStyle = CIZGI; c.fillRect(P + gx, ly - 1, G - 2 * P - gx, 1);
  }

  let ny = ly + 50;
  c.font = `400 25px ${HN}`; c.fillStyle = GRI; c.textAlign = 'left';
  for (const t of sar(c, b.not, G - 2 * P)) { c.fillText(t, P, ny); ny += 36; }
  return y + blokYuksekligi(c, b);
}

let logo;
function ucgenCiz(c, x, y, k, renk) { // Macrocenter ▲ işareti
  c.fillStyle = renk; c.beginPath(); c.moveTo(x, y + k); c.lineTo(x + k / 2, y); c.lineTo(x + k, y + k); c.closePath(); c.fill();
}
function logoAl() {
  return logo ??= new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = 'img/logo_siyah.png'; });
}

/** Kapanış bandı (170px): ▲ MACROBUSINESS · A WEB APPLICATION | FOUNDER · MUHAMMET ALİ CEYLAN */
export function kapanisBandi(c, by) {
  const BANT = 170;
  // kapanış bandı: MACROBUSINESS ve kurucu imzası (WhatsApp sıkıştırmasında da okunur boyutta)
  c.fillStyle = SIYAH; c.fillRect(0, by, G, BANT);
  const orta = by + BANT / 2;
  ucgenCiz(c, P, orta - 22, 18, '#fff');
  baslik(c, 'MACROBUSINESS', P + 28, orta + 4, 46, 'left', '#fff');
  aralikli(c, 'A WEB APPLICATION', P, orta + 42, 16, 4, '#8A8B90', 600);
  c.fillStyle = '#3A3B3F'; c.fillRect(G / 2 + 60, orta - 42, 1.5, 84);
  aralikli(c, 'FOUNDER', G - P, orta - 14, 16, 5, '#8A8B90', 600, 'right');
  baslik(c, 'MUHAMMET ALİ CEYLAN', G - P, orta + 30, 36, 'right', '#fff');
}
// karne gibi diğer görseller aynı dili kullansın
export const cizim = { baslik, aralikli, sar, kisalt, tr, logoAl, ucgenCiz, HN, G, P, renk: { SIYAH, GRI, ACIK, CIZGI, YESIL, KIRMIZI } };

/** Görseli çizer; canvas döner */
export async function grafikCiz(v, canvas = document.createElement('canvas')) {
  const olc = canvas.getContext('2d');
  const ustY = v.magaza ? 262 : 210;
  const h = ustY + blokYuksekligi(olc, v.bir) + 100 + blokYuksekligi(olc, v.iki) + 70 + 170;
  canvas.width = G; canvas.height = Math.ceil(h);
  const c = canvas.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0, 0, G, canvas.height);

  const l = await logoAl();
  if (l) { const lh = 40, lw2 = l.width * lh / l.height; c.drawImage(l, P, 64, lw2, lh); }
  aralikli(c, tr(tarihYazi(v.tarih, true)), G - P, 96, 21, 4, SIYAH, 600, 'right');
  c.fillStyle = SIYAH; c.fillRect(P, 132, G - 2 * P, 3);
  aralikli(c, 'GÜNLÜK CİRO GRAFİĞİ', P, 182, 20, 5, GRI);
  if (v.magaza) baslik(c, tr(v.magaza), P, 232, 38);

  let y = ustY;
  y = blokCiz(c, v.bir, y);
  y += 44; c.fillStyle = CIZGI; c.fillRect(P, y, G - 2 * P, 2); y += 56;
  y = blokCiz(c, v.iki, y);

  kapanisBandi(c, canvas.height - 170);
  return canvas;
}

export const grafikBlob = canvas => new Promise(ok => canvas.toBlob(ok, 'image/png'));
