// Okunan yazı → kampanya: tarih, ürün numarası, ürün adı. Saf işlev: DOM yok, node ile sınanır (test/tara_test.mjs).
import { tarihleriBul } from './ayikla.js';

const kucuk = s => String(s || '').toLocaleLowerCase('tr-TR');
const AY = 'ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık';
const BASLIK_SATIRI = /^(sıra|s\.?\s?no|no|kod|adet|fiyat|birim)?\W*(ürün|stok|malzeme|sku|barkod)\W*(no|numarası|numara|kodu?|adı|ad|tanımı|açıklaması)?(\W+(ürün|stok|malzeme)?\W*(no|numarası|kodu?|adı|ad|tanımı|açıklaması|adet|fiyat|birim))*\W*$/;
const HARF_RAKAM = { O: '0', o: '0', Q: '0', D: '0', I: '1', l: '1', i: '1', '|': '1', '!': '1', Z: '2', S: '5', s: '5', B: '8', b: '6', G: '6', A: '4', T: '7' };

/** Ürün numarası mı? Okuyucunun harf sandığı rakamlar düzeltilir. → { no, duzeltildi } | null */
export function numara(t) {
  const s = String(t).replace(/^[^\p{L}\d]+|[^\p{L}\d|!]+$/gu, '');
  if (s.length < 5 || s.length > 14) return null;
  if (/^\d+$/.test(s)) return { no: s, duzeltildi: false };
  const rakam = (s.match(/\d/g) || []).length;
  if (rakam < 4 || rakam / s.length < .6) return null;
  if (/^\d+[xX]\d|\d(kg|gr|g|ml|cl|lt|l)$/i.test(s)) return null;   // 12X250G gramajdır
  const y = [...s].map(c => HARF_RAKAM[c] ?? c).join('');
  return /^\d+$/.test(y) ? { no: y, duzeltildi: true } : null;
}
const BIRIM = 'kg|gr|g|ml|cl|lt|l|adet|ad|li|lı|lu|lü';
/** Sık okuma hataları: "%70" yerine "*470", "*.70", "»70"; bitişik gramaj "1L" */
const duzelt = s => s.replace(/(^|\s)[*»#°“"'.,]{1,3}\s?[%49]?(\d{2})(?=\s|$)/g, '$1%$2').replace(new RegExp(`(\\s)[iıIİl|](\\s?)(?=(${BIRIM})\\s*$)`, 'i'), '$11$2').replace(new RegExp(`(^|\\s)(\\d+(?:[.,]\\d+)?)(${BIRIM})(?=\\s|$)`, 'gi'), '$1$2 $3');
/** Yüzde işareti rakam sanılmış olabilir: "ÇİKOLATA 470 250 G" */
const suphe = ad => /[»*#°|]/.test(ad) ? 'okunamayan işaret var' : new RegExp(`\\s\\d{2,4}\\s(?:\\d+x)?\\d+(?:[.,]\\d+)?\\s?(${BIRIM})\\s*$`, 'i').test(ad) ? '% işareti eksik olabilir' : /:\d{2,}\s?(kg|gr|g|ml|cl|lt|l)\b/i.test(ad) ? 'gramaj bitişik olabilir' : '';
const temizAd = l => duzelt(l.filter(t => /[\p{L}\d]/u.test(t)).join(' ')).replace(/^[|[\]{}_~•·*.,;:\-–—\s]+|[|[\]{}_~•·*,;:\-–—\s]+$/g, '').replace(/\s{2,}/g, ' ');

/** Bir satır → { no, ad, fiyat, duzeltildi } | null (numarası yoksa) */
export function urunSatiri(satir) {
  const p = satir.trim().split(/\s+/);
  let i = -1, n = null;
  for (let k = 0; k < p.length && !n; k++) { n = numara(p[k]); if (n) i = k; }
  if (!n) return null;
  const once = p.slice(0, i), sonra = p.slice(i + 1);
  if (once.length && once.every(t => /^\W*\d{0,3}\W*$/.test(t))) once.length = 0;   // baştaki sıra numarası
  let ad = temizAd([...once, ...sonra]), fiyat = '';
  const f = ad.match(/\s(\d{1,3}(?:\.\d{3})*,\d{2}|\d+\.\d{2})\s*(?:₺|tl)?$/i);
  if (f) { fiyat = parseFloat(f[1].includes(',') ? f[1].replace(/\./g, '').replace(',', '.') : f[1]); ad = ad.slice(0, f.index).trim(); }
  return { no: n.no, ad, fiyat, duzeltildi: n.duzeltildi };
}

/** Tarihler: yıl yazmıyorsa en yakın gelecek seçilir (aralıkta "5 Ocak" → gelecek yıl) */
export function tarihler(metin, bugun = new Date()) {
  const y = metin.replace(new RegExp(`(\\d)(${AY})`, 'gi'), '$1 $2').replace(new RegExp(`(${AY})\\s*(20\\d\\d)`, 'gi'), '$1').replace(/(\d)\s*([./])\s*(?=\d)/g, '$1$2').replace(/(\d)[‒—]\s*(\d)/g, '$1-$2');
  const sinir = new Date(bugun - 200 * 864e5).toISOString().slice(0, 10), yilli = new Set((metin.replace(/\s/g, '').match(/\d{1,2}[./]\d{1,2}[./]\d{2,4}/g) || []).flatMap(t => tarihleriBul(t)));
  return [...new Set(tarihleriBul(y, bugun.getFullYear()).filter(t => !isNaN(new Date(t + 'T12:00')) && new Date(t + 'T12:00').getDate() === +t.slice(8))
    .map(t => t < sinir && !yilli.has(t) ? `${+t.slice(0, 4) + 1}${t.slice(4)}` : t))].sort();
}
/** Başlıkta artı ve yüzde rakam sanılır: "141 Hediye" → "1+1 Hediye", "420 indirim" → "%20 indirim" */
const baslikDuzelt = s => s.replace(/(^|\s)([1-9])\s?[4tT]\s?([1-9])(?=\s*(hed[iİ]ye|bedava))/gi, '$1$2+$3').replace(/(^|\s)(?:96|90|[49*»#])\s?(\d[05])(?=\s*([iİ]nd[iİ]r[iİ]m|money))/gi, '$1%$2');
const tarihsiz = s => s.replace(/\d{1,2}\s*[./]\s*\d{1,2}(\s*[./]\s*\d{2,4})?/g, ' ')
  .replace(new RegExp(`\\d{1,2}\\s*(${AY})?\\s*[-–—]\\s*\\d{1,2}\\s*(${AY})(\\s*20\\d\\d)?|\\d{1,2}\\s*(${AY})(\\s*20\\d\\d)?`, 'gi'), ' ')
  .replace(/(kampanya\s*)?(tarih(ler)?i?|dönemi|geçerlilik( süresi)?|başlangıç|bitiş|arası(nda)?|geçerli(dir)?)\s*:?/gi, ' ').replace(/^[\s\-–—:|.,]+|[\s\-–—:|.,]+$/g, '').replace(/\s{2,}/g, ' ');

/**
 * Yazının tamamı → { ad, bas, bit, tarihSay, urunler: [{ no, ad, fiyat, neden: [] }], atlanan: [] }
 * guven: satır metni → { no, ad, no2 } (okuyucunun 0-100 güveni ve numaranın ikinci okunuşu)
 */
export function tarayiCoz(metin, guven = new Map(), bugun = new Date()) {
  const satirlar = String(metin || '').replace(/\r/g, '').split('\n').map(s => s.trim()).filter(s => /[\p{L}\d]/u.test(s));
  const urunler = [], atlanan = [], ust = [], kalan = [];
  for (const s of satirlar) {
    const u = urunSatiri(s);
    // 24122026 gibi bitişik tarih ürün sayılmaz
    if (u && !u.ad && /^(0[1-9]|[12]\d|3[01])(0[1-9]|1[0-2])20[23]\d$/.test(u.no)) { ust.push(`${u.no.slice(0, 2)}.${u.no.slice(2, 4)}.${u.no.slice(4)}`); continue; }
    if (u) {
      const g = guven.get(s) || {}, neden = [];
      if (u.duzeltildi && g.no2) { u.no = g.no2; }
      if (!u.ad) neden.push('ad okunamadı');
      if (g.no2 && g.no2 !== u.no) neden.push(`numara ikinci okumada ${g.no2}`);
      else if (u.duzeltildi || g.no < 70) neden.push('numara net değil');
      if (u.ad && (g.ad < 60 || /^\p{Ll}/u.test(u.ad))) neden.push('ad net değil');
      if (suphe(u.ad)) neden.push(suphe(u.ad));
      if (g.birlesti) neden.push('iki satırdan birleşti');
      const ad2 = /% işareti/.test(suphe(u.ad)) ? u.ad.replace(/(\s)\d{0,2}(\d{2})(?=\s\S+(\s\S+)?$)/, '$1%$2') : '';
      urunler.push({ no: u.no, ad: u.ad, fiyat: u.fiyat, neden, ...(ad2 ? { ad2 } : {}), ...(g.no2 && g.no2 !== u.no ? { no2: g.no2 } : {}) });
    } else if (BASLIK_SATIRI.test(kucuk(s))) continue;
    else if (!urunler.length) ust.push(s);
    else urunler.push({ satir: s });
  }
  // ürünlerin arasında kalan numarasız satır listede işaretli durur (sessizce kaybolmasın); sondakiler dipnottur
  while (urunler.at(-1)?.satir) kalan.unshift(urunler.pop().satir);
  urunler.forEach((u, i) => { if (u.satir) urunler[i] = { no: '', ad: temizAd(u.satir.split(/\s+/)), fiyat: '', neden: ['numara okunamadı'] }; });
  const t = tarihler([...ust, ...kalan].join('\n'), bugun);
  let ad = '';
  const harf = a => (a.match(/\p{L}/gu) || []).length, U = ust.map(tarihsiz).map(baslikDuzelt).filter(a => harf(a) >= 3);
  ad = U.find(a => harf(a) >= 6) || U[0] || '';   // kısa kırıntı yerine ilk gerçek satır
  atlanan.push(...U.filter(a => a !== ad));
  for (const s of kalan) { const a = tarihsiz(s); if ((a.match(/\p{L}/gu) || []).length >= 3) atlanan.push(a); }
  // hiç numara yoksa: adı dışındaki satırlar ürün sayılır
  if (!urunler.length && atlanan.length) for (const a of atlanan.splice(0)) urunler.push({ no: '', ad: a, fiyat: '', neden: [] });
  // numaraların çoğu aynı uzunluktaysa aykırı olan eksik/fazla okunmuş olabilir; aynı numara iki kez geçmemeli
  const nolar = urunler.map(u => u.no).filter(Boolean), boy = {}, kez = {};
  nolar.forEach(n => { boy[n.length] = (boy[n.length] || 0) + 1; kez[n] = (kez[n] || 0) + 1; });
  const [enBoy, enSay] = Object.entries(boy).sort((a, b) => b[1] - a[1])[0] || [];
  for (const u of urunler) {
    if (u.no && nolar.length >= 3 && enSay / nolar.length >= .7 && u.no.length !== +enBoy) u.neden.push(`numara ${u.no.length} haneli, diğerleri ${enBoy}`);
    if (u.no && kez[u.no] > 1) u.neden.push('bu numara iki kez geçiyor');
  }
  return { ad, bas: t[0] || '', bit: t.length > 1 ? t.at(-1) : '', tarihSay: t.length, urunler, atlanan };
}

/**
 * Okuyucunun satırları (kutularıyla) → görsel satırlar. Tablo sütunları ayrı blok okunsa da aynı hizadakiler birleşir;
 * alta taşan ürün adı bir önceki satıra eklenir. satir: { kelimeler: [{ t, g, x0, y0, x1, y1 }], egim }
 */
export function satirKur(satirlar) {
  const orta = l => { const s = [...l].sort((a, b) => a - b); return s[s.length >> 1] || 0; };
  // satırın iki ucundaki güvensiz 1-2 harflik kırıntılar (tablo kenarı, ekran çerçevesi) atılır
  const kirp = l => { const k = l.filter(x => /[\p{L}\d]/u.test(x.t)), kir = x => x && x.t.length <= 2 && x.g < 55 && !/^\d/.test(x.t) && !new RegExp(`^(${BIRIM})$`, 'i').test(x.t); while (kir(k[0])) k.shift(); while (kir(k.at(-1))) k.pop(); return k; };
  const S = satirlar.map(s => ({ ...s, kelimeler: kirp(s.kelimeler) })).filter(s => s.kelimeler.length);
  if (!S.length) return [];
  const boy = orta(S.flatMap(s => s.kelimeler.map(k => k.y1 - k.y0))), egim = orta(S.filter(s => s.kelimeler.length > 1).map(s => s.egim || 0));
  const L = S.map(s => ({ k: s.kelimeler, y: orta(s.kelimeler.map(k => (k.y0 + k.y1) / 2 - egim * (k.x0 + k.x1) / 2)) })).sort((a, b) => a.y - b.y);
  const R = [];
  for (const s of L) { const o = R.at(-1); if (o && Math.abs(o.y - s.y) < boy * .55 && !s.k.some(a => o.k.some(b => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > boy * .5))) { o.k.push(...s.k); } else R.push({ y: s.y, k: [...s.k] }); }
  R.forEach(r => { r.k.sort((a, b) => a.x0 - b.x0); r.i = r.k.findIndex(k => numara(k.t)); r.ad = r.k[r.i + 1]?.x0; });
  const aralik = R.map((r, i) => r.i >= 0 && R[i - 1]?.i >= 0 ? r.y - R[i - 1].y : 0).filter(Boolean), adim = orta(aralik) || boy * 2.2;
  const C = [];
  for (const r of R) {
    if (r.i < 0 && r.k.reduce((t, k) => t + k.g, 0) / r.k.length < 45) continue;   // desen/gürültü
    const o = C.at(-1);
    if (o && o.i >= 0 && r.i < 0 && o.ad !== undefined && Math.abs(r.k[0].x0 - o.ad) < boy * 1.5 && r.y - o.son < Math.min(adim * .85, boy * 1.9)) { o.k.push(...r.k); o.son = r.y; o.birlesti = true; continue; }
    C.push({ ...r, son: r.y });
  }
  return C.map(r => { const n = r.k[r.i], digerleri = r.k.filter((_, j) => j !== r.i);
    return { metin: r.k.map(k => k.t).join(' '), no: n?.g, ad: digerleri.length ? Math.min(...digerleri.filter(k => k.t.length > 2).map(k => k.g), 100) : undefined, birlesti: !!r.birlesti, kutu: n && { x0: n.x0, y0: n.y0, x1: n.x1, y1: n.y1 } }; });
}

/** Ürünleri sırayla sayfalara böler */
export const sayfalaraBol = (urunler, adet) => urunler.forEach((u, i) => { u.s = Math.floor(i / adet); });
