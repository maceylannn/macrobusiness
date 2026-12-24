// Ürünlü afiş: kampanya bandı + ürün kartları. Ürünler macrocenter.com.tr'den yer imi aracıyla (mc_cek.js) gelir.
// Kayıtlar cihazda: metin localStorage'da, ürün görselleri IndexedDB'de (foto.js). Depoya ürün/kişi verisi yazılmaz.
import { $, $$, esc, id, bildir, dosyaPaylas, kopyala, onay, IKON } from './util.js';
import { fotoKoy, fotoKaydet } from './foto.js';
import { canvasPdf } from './pdf.js';
import { cizVitrin, VTUR, VTASARIM, VBOYUT, SAYILAR, icerik, metinler, secili, ustTarih, resim, tasarim, koseVar, ciplerOku, markalar, markaDevam, dahaVar } from './vitrin_ciz.js';
import { HAZIR_ETIKET, anahtarH } from './afis.js';
import { KOSUL_ONERI, MARKA, qrAdres } from './afis_ciz.js';
import { afisPptx } from './pptx.js';
import { tarihleriBul } from './ayikla.js';
import { YER_IMI } from './mc_cek.js';
import { rol, yetkili } from './yetki.js';
import { db } from './store.js';

const ANAHTAR = 'macrobusiness.vitrin', SON_TASARIM = 'macrobusiness.vitrin.tasarim';
const oku = () => { try { return JSON.parse(localStorage.getItem(ANAHTAR)) || []; } catch { return []; } };
const yaz = l => localStorage.setItem(ANAHTAR, JSON.stringify(l));
const kucuk = s => String(s || '').toLocaleLowerCase('tr-TR');

/* ---------- hazır metinler ---------- */
const CIPLER = { 'Koşul': ['Aynı üründen', 'Karışık alınabilir', 'Kasada', "Money'e özel", 'Listedeki ürünlerde', 'Tüm çeşitlerde'], ...HAZIR_ETIKET };
const CIP_ENCOK = 6;
const BASLIK_HAZIR = ['İthal peynirlerde', 'Seçili ürünlerde', 'Listedeki ürünlerde', 'Tüm çeşitlerde', 'Seçili markalarda', 'Yılbaşı sofranız için'];
function aciklamaHazir(a) {
  const ic = icerik(a), x = +a.x || 1, y = +a.y || 1, p = +a.p || 0;
  const ek = { hediye: a.karisik ? [] : [`Aynı üründen ${x + y} adet alana ${y} tanesi hediye.`], al_ode: [`${x} al ${y} öde. Listedeki ürünlerde geçerlidir.`],
    al_iade: [`${x} al ${y} iade. İade tutarı Money kartınıza yüklenir.`], yuzde: [`%${p} indirim. Listedeki ürünlerde geçerlidir.`],
    money: [`%${p} Money iade. Listedeki ürünlerde geçerlidir.`], ikinci: [`2. üründe %${p} indirim. Listedeki ürünlerde geçerlidir.`] }[a.kTur] || [];
  return [...new Set([...ic.ac, ...ek].filter(Boolean).map(t => dahaVar(a) ? t.replace(/Listedeki ürün/g, 'Kampanyalı ürün') : t))];
}
/** Kampanya adından: tür, sayılar, tarih, başlık önerisi */
export function kampanyaCoz(ad, bitMs) {
  const k = kucuk(ad); let m, r = { kTur: 'ozel' };
  if ((m = k.match(/(\d+)\s*alana\s*(\d+)\s*hediye/)) || (m = k.match(/(\d)\s*\+\s*(\d)/))) r = { kTur: 'hediye', x: +m[1], y: +m[2] };
  else if ((m = k.match(/(\d+)\s*al\s*(\d+)\s*öde/))) r = { kTur: 'al_ode', x: +m[1], y: +m[2] };
  else if ((m = k.match(/(\d+)\s*al\s*(\d+)\s*(?:money\s*)?iade/))) r = { kTur: 'al_iade', x: +m[1], y: +m[2] };
  else if ((m = k.match(/(?:%\s?(\d{1,2})|(\d{1,2})\s?%)\s*(?:money\s*)?iade/))) r = { kTur: 'money', p: +(m[1] || m[2]) };
  else if ((m = k.match(/2\.?\s*üründe\s*%\s?(\d{1,2})/))) r = { kTur: 'ikinci', p: +m[1] };
  else if ((m = k.match(/%\s?(\d{1,2})\s*indirim/))) r = { kTur: 'yuzde', p: +m[1] };
  // tarih (yıl dönümü: geçmişte kalan bitiş bir yıl ileri)
  let t = tarihleriBul(ad);
  const bugun = new Date(); bugun.setHours(0, 0, 0, 0);
  t = t.map(s => { const d = new Date(s + 'T12:00'); if (d < bugun - 200 * 864e5) d.setFullYear(d.getFullYear() + 1); return d.toISOString().slice(0, 10); }).sort();
  if (t.length) { r.bas = t[0]; r.bit = t[t.length - 1]; }
  if (bitMs) { const d = new Date(bitMs - 1); r.bit = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  // başlık: tarih ve kampanya kısmı atılır ("Listede Yer Alan Peynirlerde")
  let b = String(ad).replace(/^[\d\s.\-–]*(ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)?[\s\-–\d]*(ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)\s*/i, '')
    .replace(/(aynı üründe(n)?\s*)?(\d+\s*alana\s*\d+\s*hediye|\d\s*\+\s*\d\s*hediye|\d+\s*al\s*\d+\s*(öde|money\s*[iİ]ade|[iİ]ade)|2\.?\s*üründe\s*%\s?\d+(\s*[iİ]ndirim)?|(?:%\s?\d+|\d+\s?%)\s*((?:money\s*)?[iİ]ade|[iİ]ndirim))[!.\s]*/i, ' ').replace(/\s{2,}/g, ' ').trim()
    .replace(/^(aynı üründe\s*)/i, '').trim();
  r.baslikOneri = b;
  return r;
}

/** Kampanya bağlantısı → okunur kampanya adı. Adreste Türkçe harf ve % olmadığı için sık geçen sözcükler geri çevrilir. */
const SOZ = { subat: 'şubat', mayis: 'mayıs', agustos: 'ağustos', eylul: 'eylül', kasim: 'kasım', aralik: 'aralık', ode: 'öde', secili: 'seçili', sarkuteri: 'şarküteri', cay: 'çay', cikolata: 'çikolata', cikolatalarda: 'çikolatalarda', yilbasi: 'yılbaşı', sut: 'süt', yogurt: 'yoğurt', balik: 'balık', dondurulmus: 'dondurulmuş', kisisel: 'kişisel', bakim: 'bakım', kuruyemis: 'kuruyemiş', ayni: 'aynı', tum: 'tüm', ozel: 'özel', icecek: 'içecek', sarap: 'şarap', zeytinyagi: 'zeytinyağı', kahvalti: 'kahvaltı', atistirmalik: 'atıştırmalık', kagit: 'kağıt', pisirme: 'pişirme' };
export const mcBaglanti = t => (String(t || '').trim().match(/^(?:https?:\/\/)?(?:www\.)?macrocenter\.com\.tr\/\S*$/i) ? String(t).trim().replace(/^(?!https?:)/i, 'https://') : '');
export function baglantiAdi(link) {
  const m = link.match(/\.com\.tr\/([a-z0-9-]+?)-l-[0-9a-f]+\/?(?:[?#].*)?$/i); if (!m) return '';
  return m[1].toLowerCase().split('-').map(k => SOZ[k] || k.replace(/^cesit/, 'çeşit').replace(/^urun/, 'ürün').replace(/^icecek/, 'içecek').replace(/^peynircesit/, 'peynir çeşit')).join(' ')
    .replace(/^(\d{1,2}) (\d{1,2}) (ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)/, '$1-$2 $3')
    .replace(/(\d+) (indirim)/, '%$1 $2').replace(/(2 üründe) (\d+)(?! *%)/, '$1 %$2').replace(/(?<!al )\b(\d+) (money iade)/, '%$1 $2')
    .replace(/(^|\s)([a-zçğıöşü])/g, (_, b, h) => b + h.toLocaleUpperCase('tr-TR'));
}

/* ---------- ithal / yerli ---------- */
const YERLI_MARKA = ['mayi', 'gündoğdu', 'casari', 'trakya çiftliği', 'pınar', 'sütaş', 'tahsildaroğlu', 'torku', 'eker', 'ekici', 'muratbey', 'kaanlar', 'teksüt', 'bahçıvan', 'içim', 'tikveşli', 'mis', 'yörsan', 'sek', 'dost', 'altınkılıç', 'tat', 'tamek', 'tukaş', 'koska', 'doğadan', 'banvit', 'namet', 'polonez', 'apikoğlu', 'ülker', 'eti', 'torku', 'kaşkaval', 'macrocenter', 'macro', 'gazi', 'sırma', 'erikli', 'uludağ', 'beypazarı', 'çaykur', 'filiz', 'pastavilla', 'tariş', 'komili', 'yudum', 'kristal', 'bizim', 'fiskobirlik', 'peyman', 'tadım', 'kent', 'şölen', 'nestle türkiye'];
export function ithalMi(u) {
  const m = kucuk(u.marka), kat = kucuk(u.kat);
  if (YERLI_MARKA.some(y => m === y || m.startsWith(y + ' '))) return false;
  if (/yerli|yöresel|geleneksel/.test(kat)) return false;
  if (/dünya|ithal|import/.test(kat)) return true;
  return !/[çğışüöÇĞİŞÜÖ]/.test(u.marka || '');
}
/** "President Cheddar Peyniri 220 G" → { ad: 'Cheddar Peyniri', gr: '220 g' } */
export function adAyir(tam, marka) {
  let s = String(tam || '').trim(), gr = '';
  const g = s.match(/\s(\d+(?:[.,]\d+)?(?:x\d+(?:[.,]\d+)?)*)\s*(g|gr|kg|ml|l|lt|cl|cm|mm)\.?$/i) || s.match(/(\d+(?:[.,]\d+)?)\s*(g|gr|kg|ml|lt|cl)\.?$/i);
  if (g) { gr = `${g[1]} ${kucuk(g[2]).replace(/^gr$/, 'g').replace(/^lt$/, 'L').replace(/^l$/, 'L')}`; s = s.slice(0, g.index).trim(); }
  if (marka && kucuk(s).startsWith(kucuk(marka) + ' ')) s = s.slice(marka.length).trim();
  return { ad: s, gr };
}

/* ---------- kampanyadan afiş ---------- */
/** Kampanya sekmesindeki kampanya → ürünlü afiş. Aynı kampanyanın afişi varsa o açılır, yalnız eksik ürünler eklenir */
function kampanyadan(k) {
  if (acik) sakla(acik);                     // yarım kalan afiş kaybolmaz
  uyari = '';
  const var_ = oku().filter(a => a.kampanyaId === k.id).sort((x, y) => (x.sayfa || 0) - (y.sayfa || 0))[0];
  acik = var_ ? structuredClone(var_) : yeniAfis();
  const a = acik;
  if (!var_) {
    a.kampanyaId = k.id;
    kampanyaYaz(k.ad, 0);
    const m = kampanyaCoz(`${k.ad} ${k.not || ''}`, 0);
    if (a.kTur === 'ozel' && m.kTur !== 'ozel') Object.assign(a, { kTur: m.kTur, ...(m.x ? { x: m.x, y: m.y } : {}), ...(m.p ? { p: m.p } : {}) });
    a.baslik = a.baslikOneri = String(a.baslik || '').replace(/\s*\d\s*\+\s*\d\s*!*/g, ' ').replace(/\s{2,}/g, ' ').trim();
  }
  // tarih kampanyadan gelir; afişte elle değiştirilen tarih, kampanyanınki değişmedikçe korunur
  if (k.bas !== a.kampBas) { a.bas = k.bas || ''; a.kampBas = k.bas; }
  if (k.bit !== a.kampBit) { a.bit = k.bit || ''; a.kampBit = k.bit; }
  const L = [...(k.maddeler || []), ...(k.urunler || [])], anahtar = u => kucuk([u.ad, u.gr].filter(Boolean).join(' ')).trim();
  const eldeki = new Set([a, ...oku().filter(x => x.kampanyaId === k.id && x.id !== a.id)].flatMap(x => x.urunler).flatMap(u => [u.sku && 's' + u.sku, anahtar(u)]));
  for (const u of L) {
    const { ad, gr } = adAyir(u.ad || '', ''), y = { id: id(), marka: '', ad, gr, g: '', sec: true, ithal: /ithal/i.test(u.ad), ...(u.sku ? { sku: String(u.sku) } : {}) };
    if (!ad || eldeki.has(anahtar(y)) || (y.sku && eldeki.has('s' + y.sku))) continue;
    a.urunler.push(y); eldeki.add(anahtar(y));
  }
  if (!var_ && a.urunler.length) a.sayi = SAYILAR.find(n => n >= a.urunler.length) || SAYILAR[SAYILAR.length - 1];
  sakla(a);
}
/** Fotoğraftan okunan liste → her sayfa için bir ürünlü afiş. sayfalar: [{ baslik, urunler: [{ no, ad }] }]. Dönen: kurulan afiş sayısı */
export function sayfalardan(k, tur, sayfalar) {
  if (acik) sakla(acik);
  uyari = '';
  const simdi = Date.now(); let n = 0;
  for (const [i, s] of sayfalar.entries()) {
    const a = acik = yeniAfis();
    kampanyaYaz(k.ad, 0);
    Object.assign(a, tur, { kampanyaId: k.id, bas: k.bas || '', bit: k.bit || '', kampBas: k.bas, kampBit: k.bit, sayfa: i + 1, sayfaSay: sayfalar.length, ad: sayfalar.length > 1 ? `${k.ad} · ${i + 1}/${sayfalar.length}` : k.ad });
    if (s.baslik) a.baslik = s.baslik;
    a.urunler = s.urunler.map(u => { const { ad, gr } = adAyir(u.ad, ''); return { id: id(), sku: u.no || '', marka: '', ad, gr, g: '', sec: true, ithal: false }; });
    a.sayi = SAYILAR.find(x => x >= a.urunler.length) || SAYILAR[SAYILAR.length - 1];
    if (sakla(a) === false) break;
    n++;
  }
  // listede 1. sayfa en üstte dursun
  const l = oku(); l.forEach(a => { if (a.kampanyaId === k.id && a.sayfa) a.guncel = simdi - a.sayfa; }); yaz(l);
  acik = null; return n;
}
const sade = s => kucuk(s).replace(/[^\p{L}\d]+/gu, ' ').trim();
/** Fotoğraftan kurulan afişler: siteden gelen ürün listeye eklenmez, eşleşen ürünün görseli ve markası tamamlanır (bütün sayfalarda) */
async function eslesenleriTamamla(v) {
  const hepsi = [acik, ...oku().filter(a => a.kampanyaId === acik.kampanyaId && a.id !== acik.id)], L = hepsi.flatMap(a => a.urunler);
  const kume = s => new Set(sade(s).split(' ').filter(Boolean)), yakin = (a, b) => { let o = 0; a.forEach(x => b.has(x) && o++); return o / (a.size + b.size - o || 1); };
  let tamam = 0, yok = 0;
  for (const p of v.u || []) {
    let u = L.find(x => x.sku && String(x.sku) === String(p.sku));
    if (!u) { const k = kume(p.ad), s = L.map(x => ({ x, y: yakin(k, kume([x.marka, x.ad, x.gr].join(' '))) })).sort((a, b) => b.y - a.y); if (s[0]?.y >= .7 && !(s[1]?.y >= .7)) u = s[0].x; }
    if (!u) { yok++; continue; }
    if (p.g && !(u.g && await resim(u.g))) { u.g = await gorselKoy(p); tamam++; }
    u.kat ||= p.kat; if (!u.marka && p.marka && kucuk(u.ad).startsWith(kucuk(p.marka) + ' ')) { u.marka = p.marka; u.ad = u.ad.slice(p.marka.length).trim(); }
  }
  hepsi.forEach(sakla);
  const eksik = L.filter(u => !u.g).length;
  uyari = `<b>${tamam} ürünün görseli eklendi.</b>${eksik ? ` ${eksik} ürün hâlâ görselsiz: + foto ile ekleyin.` : ''}${yok ? ` Sitedeki ${yok} ürün listenizle eşleşmedi, afişe alınmadı.` : ''}`;
  bildir(`${tamam} görsel eklendi`);
}
/** Süresi geçmemiş, henüz ürünlü afişi olmayan kampanyalar */
function afissizKampanyalar() {
  const t = new Date(), s = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`, var_ = new Set(oku().map(a => a.kampanyaId).filter(Boolean));
  return (db().kampanyalar || []).filter(k => !var_.has(k.id) && (!k.bit || k.bit >= s));
}

/* ---------- ekran ---------- */
const masaustu = () => matchMedia('(pointer:fine)').matches;
const TUS = /Mac/.test(navigator.platform) ? '⌘V' : 'Ctrl+V';
/** Araç metni uygulamanın hangi sayfasında yapıştırılırsa yapıştırılsın Ürünlü afiş açılır (pano izni gerekmez) */
let yapistirKap = null;
document.addEventListener('paste', async e => {
  const t = (e.clipboardData?.getData('text') || '').trim(), arac = t.startsWith('MBV1');
  const burada = !!(yapistirKap?.isConnected && $('#vt-yeni, #vt-tuval', yapistirKap));
  if (!arac) {
    const yazilan = /^(INPUT|TEXTAREA)$/.test(e.target?.tagName || '') && e.target.id !== 'vt-yap' && e.target.id !== 'vt-link';
    if (!burada || yazilan || !mcBaglanti(t)) return;
  } else if (!burada && (!rol() || !yetkili('afis'))) return;
  e.preventDefault();
  if (!acik) acik = yeniAfis();
  await metinAl(t);
  if (burada) goster(yapistirKap); else window.MB.git('vitrin');
});
let uyari = '';      // "Ürünleri al" kutusunda kalıcı bilgi
let acik = null;     // düzenlenen afiş
let zamanlayici = 0, kayitZaman = 0, surukle = -1;

export function goster(g, param = {}) {
  if (param?.yeni) { acik = yeniAfis(); }
  if (param?.kampanya) { kampanyadan(param.kampanya); setTimeout(() => window.scrollTo({ top: 0 }), 0); }
  yapistirKap = g;
  g.classList.toggle('vt-genis', !!acik);
  if (acik) return editor(g);
  const l = oku().sort((x, y) => (y.guncel || 0) - (x.guncel || 0)), kampanyalar = yetkili('kampanya') ? afissizKampanyalar() : [];
  g.innerHTML = `
    <div class="sayfa-baslik"><div><div class="etiket">Kampanya + ürünler</div><h1>Ürünlü afiş</h1></div></div>
    <button class="btn blok" id="vt-yeni">+ Yeni ürünlü afiş</button>
    <button class="btn ikincil blok" id="vt-liste-pano" style="margin-top:10px">Kopyalanan ürünleri panodan al</button>
    ${kampanyalar.length ? `<div class="bolum"><div class="bolum-baslik"><h2>Afişi olmayan kampanyalar</h2><span class="etiket">${kampanyalar.length}</span></div><div class="liste">${kampanyalar.map(k => `<button class="kart" data-kampanya="${k.id}"><div class="govde"><div class="bas">${esc(k.ad)}</div><div class="alt">${esc([ustTarih(k.bas, k.bit), (k.maddeler?.length || k.urunler?.length) ? `${k.maddeler?.length || k.urunler.length} ürün` : ''].filter(Boolean).join(' · ') || 'Afiş hazırla')}</div></div></button>`).join('')}</div></div>` : ''}
    <div class="bolum"><div class="bolum-baslik"><h2>Kayıtlı</h2><span class="etiket">${l.length}</span></div>
      ${l.length ? l.map(a => `<div class="vt-kayit"><button class="vt-kucuk" data-ac="${a.id}" aria-label="Aç"><canvas data-vk="${a.id}"></canvas></button><button class="vt-kayit-ac" data-ac="${a.id}"><b>${esc(a.ad || 'Ürünlü afiş')}</b><small>${esc([VTUR[a.kTur]?.ad, VTASARIM[tasarim(a)].ad, ustTarih(a.bas, a.bit), secili(a).length + ' ürün'].filter(Boolean).join(' · '))}</small></button>
        <button class="vt-mini" data-kopya="${a.id}" aria-label="Kopya">⧉</button><button class="vt-mini" data-sil="${a.id}" aria-label="Sil">✕</button></div>`).join('')
        : '<div class="bos"><b>Henüz afiş yok</b>Yeni afiş açın, ürünleri macrocenter.com.tr\'den yer imi aracıyla alın.</div>'}
    </div>
    ${yerImiKutu()}`;
  $$('[data-kampanya]', g).forEach(b => b.onclick = () => goster(g, { kampanya: kampanyalar.find(k => k.id === b.dataset.kampanya) }));
  $('#vt-yeni', g).onclick = () => { uyari = ''; acik = yeniAfis(); goster(g); };
  $('#vt-liste-pano', g).onclick = async () => { uyari = ''; const t = await panoOku(); acik = yeniAfis(); if (t) await metinAl(t); goster(g); if (!t) panoYok(g); };
  $$('[data-ac]', g).forEach(b => b.onclick = () => { acik = structuredClone(oku().find(a => a.id === b.dataset.ac)); goster(g); });
  $$('[data-kopya]', g).forEach(b => b.onclick = () => { const l2 = oku(), a = structuredClone(l2.find(x => x.id === b.dataset.kopya)); a.id = id(); a.ad = (a.ad || '') + ' (kopya)'; a.guncel = Date.now(); l2.push(a); yaz(l2); goster(g); });
  $$('[data-sil]', g).forEach(b => b.onclick = () => { if (!onay('Afiş silinsin mi?')) return; yaz(oku().filter(x => x.id !== b.dataset.sil)); goster(g); });
  yerImiBagla(g);
  (async () => { for (const c of $$('[data-vk]', g)) { if (!c.isConnected) return; const a = l.find(x => x.id === c.dataset.vk); await cizVitrin({ ...a, boyut: 'A4' }, c, .11).catch(() => {}); } })();
}

const panoOku = async () => { try { return (await navigator.clipboard.readText()).trim(); } catch { return ''; } };
function panoYok(g) { $('.vt-yapistir', g).open = true; $('#vt-yap', g).focus(); bildir('Pano okunamadı: aşağıya yapıştırın'); }
function yeniAfis() {
  return { id: id(), ad: '', kTur: 'hediye', x: 1, y: 1, p: 20, sayi: 12, boyut: 'A4', baski: 'tek', tasarim: localStorage.getItem(SON_TASARIM) || 'duzen', acSecim: 0, baslik: '', aciklama: '', urunler: [], link: '', guncel: Date.now() };
}

function yerImiKutu() {
  const pc = masaustu();
  const kur = `<ol>
      <li>Yer imleri çubuğunu açın: Chrome ve Edge'de <b>Ctrl+Shift+B</b> (Mac'te <b>⌘⇧B</b>), Safari'de <b>⌘⇧B</b>.</li>
      <li>Şu siyah düğmeyi fareyle tutup çubuğa <b>sürükleyin</b>: <a class="vt-yerimi-btn" href="${esc(YER_IMI)}">MB Ürün Al 3</a></li>
      <li>macrocenter.com.tr'de kampanya sayfasını açıp çubuktaki <b>MB Ürün Al 3</b>'a tıklayın, sonra <b>Kopyala</b>'ya basın.</li>
      <li>Bu sayfaya dönüp <b>${TUS}</b> yapın. Ürünler kendiliğinden gelir.</li>
    </ol>
    <p class="ipucu">Sürüklenmiyorsa: <b>Kodu kopyala</b>'ya basın, yeni bir yer imi oluşturup adres kısmına yapıştırın.</p>`;
  const tel = `<ol>
      <li>Safari'de herhangi bir sayfayı yer imlerine ekleyin, adını <b>MB Ürün Al 3</b> yapın, adresini silip <b>Kodu kopyala</b> ile aldığınız metni yapıştırın.</li>
      <li>macrocenter.com.tr'de kampanya sayfasını açın, yer imlerinden <b>MB Ürün Al 3</b>'a dokunun, <b>Kopyala</b>'ya basın.</li>
      <li>Buraya dönün: afiş › <b>Panodan al</b>.</li>
    </ol>`;
  return `<details class="vt-yerimi" ${(pc && !acik?.urunler.length) || /yer iminiz eski/.test(uyari) ? 'open' : ''}><summary><b>Yer imi aracı</b> · ürünleri siteden almak için (bir kez kurulur)</summary>
    ${pc ? kur : tel}
    <button class="btn hafif blok" id="vt-kod">Kodu kopyala</button>
    <details class="vt-diger"><summary>${pc ? "iPhone'da kurulum" : 'Bilgisayarda kurulum'}</summary>${pc ? tel : kur}</details>
    <p class="ipucu">Araç yalnızca sitenin açık ürün bilgisini okur; giriş, şifre ya da sepet kullanmaz.</p></details>`;
}
function yerImiBagla(g) {
  const b = $('#vt-kod', g); if (b) b.onclick = () => kopyala(YER_IMI);
  $$('.vt-yerimi-btn', g).forEach(x => x.onclick = e => { e.preventDefault(); bildir('Tıklamayın, yer imleri çubuğuna sürükleyin'); });
}

function editor(g) {
  const a = acik, M = metinler(a), ac = aciklamaHazir(a), U = a.urunler;
  const acDeger = (a.aciklama || '').trim() ? 'elle' : String(Math.min(+a.acSecim || 0, ac.length - 1));
  const turAlan = VTUR[a.kTur]?.alan || [];
  const ithalSay = U.filter(u => u.ithal).length;
  g.innerHTML = `
    <div class="vt-ustcubuk"><button id="vt-geri">‹ Afişlerim</button><span id="vt-durum" role="status"></span><button id="vt-yenisi">+ Yeni</button></div>
    <div class="sayfa-baslik"><div><div class="etiket">Ürünlü afiş</div><h1>${esc(a.ad || 'Yeni afiş')}</h1></div></div>
    <div class="vt-duzen"><div class="vt-sol">
    <div class="vt-onizleme" id="vt-onizleme"><canvas id="vt-tuval"></canvas></div>
    <div class="konsept-serit vt-tasarim" id="vt-tasarim">${Object.entries(VTASARIM).map(([k, v]) => `<button type="button" data-tasarim="${k}" class="${k === tasarim(a) ? 'secili' : ''}" title="${esc(v.alt)}"><span class="kc"><canvas data-tk="${k}"></canvas></span><b>${esc(v.ad)}</b></button>`).join('')}</div>
    <div class="vt-cikti"><button class="btn ikincil" id="vt-jpg">JPG</button><button class="btn ikincil" id="vt-pdf">PDF</button><button class="btn ikincil" id="vt-ppt">PPT</button><button class="btn" id="vt-paylas">Paylaş</button></div>
    </div><div class="vt-sag">

    <div class="bolum"><div class="bolum-baslik"><h2>Ürünleri al</h2><span class="etiket">macrocenter.com.tr</span></div>
      <label class="alan"><span>Kampanya bağlantısı · tarih ve kampanya kendiliğinden dolar</span><input id="vt-link" type="url" inputmode="url" placeholder="https://www.macrocenter.com.tr/…" value="${esc(a.link)}"></label>
      <div class="vt-satir2"><button class="btn ikincil" id="vt-siteac">Siteyi aç</button><button class="btn" id="vt-pano">Panodan al</button></div>
      <details class="vt-yapistir"><summary>Pano okunmazsa: buraya yapıştırın</summary><textarea id="vt-yap" placeholder="MB Ürün Al'ın kopyaladığı metin ya da kampanya bağlantısı"></textarea><button class="btn hafif blok" id="vt-yap-al">Al</button></details>
      <p class="ipucu">${masaustu() ? `Sitede <b>MB Ürün Al</b>'a tıklayın, <b>Kopyala</b> deyin, burada <b>${TUS}</b> yapın.` : `Siteyi açın, yer imlerinden <b>MB Ürün Al</b>'a dokunun, <b>Kopyala</b> deyip buraya dönün.`} </p>
      ${uyari ? `<div class="vt-uyari" role="status">${uyari}</div>` : ''}
      ${yerImiKutu()}
    </div>

    <div class="bolum"><div class="bolum-baslik"><h2>Kampanya</h2></div>
      <label class="alan"><span>Kampanya türü</span><select id="vt-tur">${Object.entries(VTUR).map(([k, v]) => `<option value="${k}" ${k === a.kTur ? 'selected' : ''}>${esc(v.ad)}</option>`).join('')}</select></label>
      ${turAlan.length ? `<div class="vt-satir2">${turAlan.map(k => `<label class="alan"><span>${{ x: 'Alınan (X)', y: a.kTur === 'hediye' ? 'Hediye (Y)' : a.kTur === 'al_ode' ? 'Ödenen (Y)' : 'İade (Y)', p: 'Yüzde (%)' }[k]}</span><input data-sayi="${k}" inputmode="numeric" value="${esc(a[k] ?? '')}"></label>`).join('')}</div>` : ''}
      ${a.kTur === 'ozel' ? `<div class="vt-satir2"><label class="alan"><span>Büyük yazı</span><input data-m="buyuk" value="${esc(a.buyuk || '')}" placeholder="YILBAŞI"></label><label class="alan"><span>Alt yazı</span><input data-m="altYazi" value="${esc(a.altYazi || '')}" placeholder="FIRSATI"></label></div>` : ''}
      <div class="vt-satir2"><label class="alan"><span>Başlangıç</span><input type="date" data-m="bas" value="${esc(a.bas || '')}"></label><label class="alan"><span>Bitiş</span><input type="date" data-m="bit" value="${esc(a.bit || '')}"></label></div>
    </div>

    <div class="bolum"><div class="bolum-baslik"><h2>Metinler</h2><span class="etiket">hazır ya da elle</span></div>
      <label class="alan"><span>Başlık · hazır</span><select id="vt-bh"><option value="">— seçin —</option>${[...new Set([a.baslikOneri2, a.baslikOneri, ...BASLIK_HAZIR].filter(Boolean))].map(b => `<option ${kucuk(b) === kucuk(a.baslik) ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></label>
      <label class="alan"><span>Başlık · elle</span><input data-m="baslik" value="${esc(a.baslik)}" placeholder="İthal peynirlerde"></label>
      <label class="alan"><span>Açıklama · hazır</span><select id="vt-ah">${ac.map((t, i) => `<option value="${i}" ${acDeger === String(i) ? 'selected' : ''}>${esc(t)}</option>`).join('')}<option value="elle" ${acDeger === 'elle' ? 'selected' : ''}>Elle yazacağım</option></select></label>
      ${acDeger === 'elle' ? `<label class="alan"><span>Açıklama · elle</span><textarea data-m="aciklama" placeholder="İlk cümle kalın yazılır.">${esc(a.aciklama)}</textarea></label>` : ''}
      ${cipHtml(a)}
      <details class="vt-ileri"><summary>Diğer metinler</summary>
        ${a.kTur !== 'ozel' ? `<div class="vt-satir2"><label class="alan"><span>Büyük yazı</span><input data-m="buyuk" value="${esc(a.buyuk || '')}" placeholder="${esc(icerik(a).b)}"></label><label class="alan"><span>Alt yazı</span><input data-m="altYazi" value="${esc(a.altYazi || '')}" placeholder="${esc(icerik(a).alt)}"></label></div>` : ''}
        <label class="alan"><span>Ürün köşe etiketi (boşsa otomatik)</span><input data-m="etiket" value="${esc(a.etiket || '')}" placeholder="${esc(icerik(a).etiket)}"></label>
        <label class="alan"><span>İngilizce satır (boşsa otomatik)</span><input data-m="en" value="${esc(a.en || '')}" placeholder="${esc(icerik(a).en)}"></label>
        <label class="alan"><span>Yasal metin (boş = otomatik)</span><textarea data-m="yasal" placeholder="${esc(metinler({ ...a, yasal: '' }).yasal)}">${esc(a.yasal || '')}</textarea></label>
        <label class="alan"><span>Kayıt adı</span><input data-m="ad" value="${esc(a.ad)}" placeholder="İthal peynir 1+1"></label>
      </details>
    </div>

    <div class="bolum"><div class="bolum-baslik"><h2>Markalar</h2><span class="etiket">ürün üstü satır</span></div>
      <div class="vt-secenek">
      ${anahtarH('markaSerit', 'Markaları göster', a.markaSerit !== false, 'Kampanyaya dahil markalar ürünlerin üstünde yazar')}
      ${a.markaSerit === false ? '' : `${anahtarH('markaDevam', '"ve daha fazlası" yaz', markaDevam(a), 'Yazanlarla sınırlı olmadığı anlaşılır')}
      <label class="alan"><span>Geçerlilik</span><select data-s="markaKapsam">${secenek({ '': 'Kampanyaya dahil', sadece: markalar(a).length > 1 ? 'Sadece bu markalarda' : 'Sadece bu markada', tum: 'Farklı markalar da dahil' }, a.markaKapsam || '')}</select></label>
      <label class="alan"><span>Markalar · elle</span><input data-m="serit" value="${esc(a.serit || '')}" placeholder="${esc(markalar({ ...a, serit: '' }).join(', ') || 'Koopman, Frocx')}"></label>`}
      </div>
    </div>

    <div class="bolum"><div class="bolum-baslik"><h2>Seçenekler</h2></div>
      <div class="vt-secenek">
      ${anahtarH('money', "Money'e özel", a.money || icerik(a).money, 'Money çipi ve Money kart koşulu')}
      ${anahtarH('kose', 'Ürünlerde köşe etiketi', koseVar(a), 'Her ürünün üstünde kampanya yazar')}
      ${anahtarH('ingilizce', 'İngilizce satır', a.ingilizce !== false)}
      ${anahtarH('sezon', 'Yılbaşı dokunuşu', a.sezon, 'Çam yeşili "Yeni yıl" çipi')}
      ${anahtarH('qrGoster', 'QR kod ekle', a.qrGoster, "Sağ altta: Macro Online'dan sipariş")}
      ${a.qrGoster ? `<label class="alan"><span>QR bağlantısı (boşsa Tıkla Gel Al)</span><input data-m="qrLink" value="${esc(a.qrLink || '')}" placeholder="${esc(qrAdres({ ...a, qrLink: '' }))}"></label>` : ''}
      </div>
      <span class="etiket vt-et">Ek koşullar · yasal metne eklenir</span>
      <div class="cip-serit sar" id="vt-kosul">${[...new Set([...(KOSUL_ONERI[a.kTur] || []), ...KOSUL_ONERI.ortak, ...(a.kosullar || [])])].map(k => `<button type="button" data-kosul="${esc(k)}" class="${(a.kosullar || []).includes(k) ? 'secili' : ''}">${esc(k)}</button>`).join('')}</div>
      <div class="yatay" style="margin-top:8px;gap:8px"><label class="alan" style="flex:1"><span>Özel koşul</span><input id="vt-kosul-yeni" autocomplete="off" enterkeyhint="done"></label><button type="button" class="btn ikincil" id="vt-kosul-ekle" style="flex:none;align-self:stretch">Ekle</button></div>
      <div class="vt-satir2"><label class="alan"><span>Alt marka</span><select data-s="marka">${secenek(MARKA, a.marka || 'macrocenter')}</select></label>
        <label class="alan"><span>Boyut</span><select data-s="boyut">${secenek({ A3: 'A3 (büyük)', A4: 'A4', A5: 'A5', A6: 'A6' }, a.boyut || 'A4')}</select></label>
        ${/A5|A6/.test(a.boyut) ? `<label class="alan"><span>PDF sayfası</span><select data-s="baski">${secenek({ tek: 'Tek afiş', coklu: a.boyut === 'A6' ? "A4'e 4'lü" : "A4'e 2'li" }, a.baski || 'tek')}</select></label>` : ''}</div>
    </div>

    <div class="bolum"><div class="bolum-baslik"><h2>Ürünler</h2><span class="etiket">${secili(a).length} / ${U.length} · ${ithalSay} ithal</span></div>
      <span class="etiket vt-et">Afişte kaç ürün</span>
      <div class="cip-serit" id="vt-sayi">${SAYILAR.map(n => `<button data-n="${n}" class="${+a.sayi === n ? 'secili' : ''}">${n}</button>`).join('')}</div>
      <div class="vt-satir2" style="margin-top:10px"><button class="btn hafif" id="vt-ithal">İthaller önce</button><button class="btn hafif" id="vt-ekle">+ Ürün ekle</button></div>
      <p class="ipucu">İşaretli ürünler sırayla afişe girer; ilk ${+a.sayi} tanesi basılır. ${masaustu() ? 'Görselinden tutup sürükleyerek ya da oklarla' : 'Oklarla'} sıralayın, İTHAL/YERLİ etiketine dokunup düzeltin.</p>
      <div id="vt-urunler">${U.map((u, i) => urunSatir(u, i, a)).join('') || '<div class="bos"><b>Ürün yok</b>Panodan alın ya da elle ekleyin.</div>'}</div>
      <input type="file" accept="image/*" id="vt-foto" hidden>
    </div>
    <div class="vt-alt"><button class="btn" id="vt-kaydet2">Kaydet ve afişlerime dön</button></div></div></div>`;
  yerImiBagla(g);
  const tuval = $('#vt-tuval', g);
  const kucukler = async () => { for (const c of $$('[data-tk]', g)) { if (!c.isConnected) return; await cizVitrin({ ...a, tasarim: c.dataset.tk, boyut: 'A4' }, c, .1).catch(() => {}); } };
  const yenile = (hemen) => {
    clearTimeout(zamanlayici); zamanlayici = setTimeout(() => cizVitrin(a, tuval, a.boyut === 'A3' ? .35 : /A5|A6/.test(a.boyut) ? .8 : .5).then(kucukler).catch(e => console.error(e)), hemen ? 0 : 220);
    clearTimeout(kayitZaman); kayitZaman = setTimeout(otoKaydet, 600);
  };
  const otoKaydet = () => { clearTimeout(kayitZaman); const s = sakla(a), d = $('#vt-durum', g); if (d) d.textContent = s === null ? '' : s ? 'Kaydedildi ✓' : 'Kaydedilemedi: cihazda yer yok'; return s; };
  yenile(true);
  const ciz = () => editor(g);

  $$('[data-m]', g).forEach(e => e.oninput = () => { a[e.dataset.m] = e.value; yenile(); });
  $$('[data-sayi]', g).forEach(e => e.oninput = () => { a[e.dataset.sayi] = e.value.replace(/\D/g, ''); yenile(); });
  $$('[data-sayi]', g).forEach(e => e.onchange = ciz);
  $('#vt-tur', g).onchange = e => { a.kTur = e.target.value; for (const [k, v] of Object.entries(VTUR[a.kTur].vars)) if (!+a[k]) a[k] = v; a.acSecim = 0; delete a.cip; ciz(); };
  $('#vt-bh', g).onchange = e => { if (e.target.value) { a.baslik = e.target.value; ciz(); } };
  $('#vt-ah', g).onchange = e => { if (e.target.value === 'elle') { a.aciklama = a.aciklama || ac[+a.acSecim || 0] || ''; } else { a.aciklama = ''; a.acSecim = +e.target.value; } ciz(); };
  $$('[data-tasarim]', g).forEach(b => b.onclick = () => tasarimSec(b.dataset.tasarim));
  const tasarimSec = k => { a.tasarim = k; delete a.kose; localStorage.setItem(SON_TASARIM, k); const s = $('#vt-tasarim', g).scrollLeft; ciz(); $('#vt-tasarim', g).scrollLeft = s; };
  { // önizlemeyi sağa-sola kaydırınca tasarım değişir
    let x0 = null, y0 = 0; const kap = $('#vt-onizleme', g), S = Object.keys(VTASARIM);
    kap.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    kap.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return; const k = S[S.indexOf(tasarim(a)) + (dx < 0 ? 1 : -1)]; if (k) tasarimSec(k); });
  }
  const cipDegis = c => { const l = ciplerOku(a), var_ = l.includes(c); if (!var_ && l.length >= CIP_ENCOK) return bildir(`En fazla ${CIP_ENCOK} çip eklenebilir`); a.cipler = var_ ? l.filter(x => x !== c) : [...l, c]; delete a.cip; if (var_ && /money/i.test(c)) a.money = false; ciz(); };
  $$('[data-cip]', g).forEach(b => b.onclick = () => cipDegis(b.dataset.cip));
  const ekleKutusu = (gir, dug, fn) => { const e = $(gir, g), f = () => { const t = e.value.trim(); if (t) fn(t); }; $(dug, g).onclick = f; e.onkeydown = o => { if (o.key === 'Enter') { o.preventDefault(); f(); } }; };
  ekleKutusu('#vt-cip-yeni', '#vt-cip-ekle', t => { if (!ciplerOku(a).includes(t)) cipDegis(t); });
  const kosulDegis = k => { const l = a.kosullar || []; if (!l.includes(k) && l.length >= 3) return bildir('En fazla 3 koşul eklenebilir'); a.kosullar = l.includes(k) ? l.filter(x => x !== k) : [...l, k]; ciz(); };
  $$('[data-kosul]', g).forEach(b => b.onclick = () => kosulDegis(b.dataset.kosul));
  ekleKutusu('#vt-kosul-yeni', '#vt-kosul-ekle', t => { if (!(a.kosullar || []).includes(t)) kosulDegis(t); });
  $$('.vt-secenek input[type=checkbox]', g).forEach(e => e.onchange = () => { a[e.name] = e.checked; if (e.name === 'markaDevam' && e.checked && a.markaKapsam === 'sadece') a.markaKapsam = ''; if (e.name === 'money' && !e.checked) a.cipler = ciplerOku({ ...a, money: false }).filter(x => !/money/i.test(x)); ciz(); });
  $$('[data-s]', g).forEach(e => e.onchange = () => { a[e.dataset.s] = e.value; ciz(); });
  $$('[data-n]', g).forEach(b => b.onclick = () => { a.sayi = +b.dataset.n; ciz(); });
  // kampanya bağlantısı tamamlanınca (yapıştırma ya da yazma) tarih, tür ve başlık hemen dolar
  $('#vt-link', g).oninput = async e => { const t = e.target.value.trim(), yeni = kampanyaNo(t) && t !== a.link; if (yeni && mcBaglanti(t)) { await metinAl(t); ciz(); } else a.link = t; };
  $('#vt-siteac', g).onclick = () => { const u = /^https?:\/\/(www\.)?macrocenter\.com\.tr\//.test(a.link) ? a.link : 'https://www.macrocenter.com.tr/kampanyalar'; window.open(u, '_blank', 'noopener'); };
  $('#vt-pano', g).onclick = async () => {
    const t = await panoOku(); if (!t) return panoYok(g);
    await metinAl(t); ciz();
  };
  $('#vt-yap-al', g).onclick = async () => { await metinAl($('#vt-yap', g).value); ciz(); };
  $('#vt-ithal', g).onclick = () => { a.urunler.sort((x, y) => (y.ithal - x.ithal)); ciz(); };
  $('#vt-ekle', g).onclick = () => { a.urunler.push({ id: id(), ad: '', marka: '', gr: '', g: '', sec: true, ithal: true }); ciz(); };
  urunBagla(g, a, ciz, yenile);
  const don = yeni => { if (otoKaydet() === false) return bildir('Kaydedilemedi: cihazda yer yok'); acik = yeni ? yeniAfis() : null; uyari = ''; goster(g); window.scrollTo({ top: 0 }); };
  $('#vt-geri', g).onclick = $('#vt-kaydet2', g).onclick = () => don(false);
  $('#vt-yenisi', g).onclick = () => don(true);
  const dosyaAd = uz => `${([a.baslik, M.b].filter(Boolean).join(' ') || 'Urunlu afis').replace(/[çğıöşüÇĞİÖŞÜ]/g, h => 'cgiosuCGIOSU'['çğıöşüÇĞİÖŞÜ'.indexOf(h)]).replace(/%/g, 'yuzde ').replace(/[^\w+ -]/g, '').trim().replace(/\s+/g, '_')}_${a.boyut || 'A4'}.${uz}`;
  const buyukCiz = async () => { const c = document.createElement('canvas'); const o = await cizVitrin(a, c, a.boyut === 'A6' ? 1.5 : 1); return { c, o }; };
  const pdfYap = async ({ c, o }) => {
    const pt = m => m / 25.4 * 72;
    if (a.baski !== 'coklu' || !/A5|A6/.test(a.boyut)) return canvasPdf(c, pt(o.mmW), pt(o.mmH));
    const iki = a.boyut === 'A5', s = document.createElement('canvas'), k = s.getContext('2d'); s.width = c.width * 2; s.height = c.height * (iki ? 1 : 2);
    for (const [x, y] of iki ? [[0, 0], [1, 0]] : [[0, 0], [1, 0], [0, 1], [1, 1]]) k.drawImage(c, x * c.width, y * c.height);
    k.strokeStyle = '#C7C8CB'; k.setLineDash([12, 12]); k.lineWidth = 2; k.beginPath(); k.moveTo(c.width, 0); k.lineTo(c.width, s.height); if (!iki) { k.moveTo(0, c.height); k.lineTo(s.width, c.height); } k.stroke();
    return canvasPdf(s, pt(iki ? 297 : 210), pt(iki ? 210 : 297));
  };
  const jpgYap = ({ c }) => new Promise(r => c.toBlob(r, 'image/jpeg', .92));
  const cikti = (sec, fn) => { $(sec, g).onclick = async e => { const b = e.currentTarget; b.disabled = true; try { otoKaydet(); await fn(); } catch (h) { console.error(h); bildir(h?.message || 'Dosya hazırlanamadı'); } finally { b.disabled = false; } }; };
  cikti('#vt-pdf', async () => dosyaPaylas(await pdfYap(await buyukCiz()), dosyaAd('pdf'), undefined, masaustu()));
  cikti('#vt-jpg', async () => dosyaPaylas(await jpgYap(await buyukCiz()), dosyaAd('jpg'), undefined, masaustu()));
  cikti('#vt-ppt', async () => { bildir('PowerPoint hazırlanıyor…'); await dosyaPaylas(await afisPptx(a, a.ad || 'Ürünlü afiş', cizVitrin), dosyaAd('pptx'), undefined, masaustu()); });
  cikti('#vt-paylas', async () => {
    const r = await buyukCiz(), pdf = await pdfYap(r), jpg = await jpgYap(r), d = [new File([pdf], dosyaAd('pdf'), { type: 'application/pdf' }), new File([jpg], dosyaAd('jpg'), { type: 'image/jpeg' })];
    try { for (const files of [d, [d[0]]]) if (navigator.canShare?.({ files })) return await navigator.share({ files, title: a.ad || 'Ürünlü afiş' }); }
    catch (e) { if (e.name === 'AbortError') return; if (e.name === 'NotAllowedError') return bildir('Hazır · Paylaş’a bir kez daha dokunun'); }
    bildir('Bu cihaz paylaşımı desteklemiyor; PDF indiriliyor'); await dosyaPaylas(pdf, dosyaAd('pdf'), undefined, true);
  });
}
const secenek = (L, s) => Object.entries(L).map(([k, v]) => `<option value="${k}" ${k === s ? 'selected' : ''}>${esc(v)}</option>`).join('');
/** Çipler: birden fazla seçilir, elle de eklenir */
function cipHtml(a) {
  const sec = ciplerOku(a), hepsi = Object.values(CIPLER).flat(), cip = c => `<button type="button" data-cip="${esc(c)}" class="${sec.includes(c) ? 'secili' : ''}">${sec.includes(c) ? '✓ ' : ''}${esc(c)}</button>`;
  const ozel = sec.filter(c => !hepsi.includes(c));
  return `<span class="etiket vt-et">${tasarim(a) === 'sari' ? 'Sarı' : 'Kırmızı'} çipler · birden fazla seçin</span>
      <div class="etk-ozet">${sec.length ? `Afişte: <b>${sec.map(esc).join(' · ')}</b>` : 'Çip seçilmedi.'}</div>
      <div class="cip-serit sar">${[...ozel, ...CIPLER['Koşul']].map(cip).join('')}</div>
      <details class="vt-ileri" ${sec.some(c => !ozel.includes(c) && !CIPLER['Koşul'].includes(c)) ? 'open' : ''}><summary>Daha fazla çip</summary>${Object.entries(HAZIR_ETIKET).map(([b, l]) => `<div class="etk-grup">${b}</div><div class="cip-serit sar">${l.map(cip).join('')}</div>`).join('')}</details>
      <div class="yatay" style="margin-top:8px;gap:8px"><label class="alan" style="flex:1"><span>Çip · elle</span><input id="vt-cip-yeni" placeholder="ör. Yılbaşına özel" autocomplete="off" enterkeyhint="done"></label><button type="button" class="btn ikincil" id="vt-cip-ekle" style="flex:none;align-self:stretch">Ekle</button></div>`;
}

function urunSatir(u, i, a) {
  const sira = a.urunler.slice(0, i).filter(x => x.sec !== false).length;
  const basilir = u.sec !== false && sira < +a.sayi;
  return `<div class="vt-urun ${u.sec === false ? 'kapali' : ''} ${basilir ? 'basilir' : ''}" data-i="${i}">
    <label class="vt-sec"><input type="checkbox" data-sec ${u.sec !== false ? 'checked' : ''}><i>${basilir ? sira + 1 : ''}</i></label>
    <button class="vt-gorsel" draggable="true" title="Tıkla: görsel değiştir · Sürükle: sırala" data-foto aria-label="Görsel">${u.g ? `<img data-g="${esc(u.g)}" alt="" draggable="false">` : '<span>+ foto</span>'}</button>
    <div class="vt-bilgi">
      <input data-u="marka" value="${esc(u.marka)}" placeholder="Marka">
      <input data-u="ad" value="${esc(u.ad)}" placeholder="Ürün adı">
      <div class="vt-ust"><input data-u="gr" value="${esc(u.gr)}" placeholder="Gramaj"><button class="vt-ithal ${u.ithal ? 'evet' : ''}" data-ith>${u.ithal ? 'İTHAL' : 'YERLİ'}</button></div>
      ${u.etiket ? `<small>${esc(u.etiket)}</small>` : a.sayfaSay && u.sku ? `<small>No ${esc(u.sku)}</small>` : ''}
    </div>
    <div class="vt-ok"><button data-yuk aria-label="Yukarı">▲</button><button data-asg aria-label="Aşağı">▼</button><button data-usil aria-label="Sil">✕</button></div></div>`;
}

function urunBagla(g, a, ciz, yenile) {
  const L = a.urunler;
  $$('.vt-urun', g).forEach(s => {
    const i = +s.dataset.i, u = L[i];
    $$('[data-u]', s).forEach(e => e.oninput = () => { u[e.dataset.u] = e.value; yenile(); });
    $('[data-sec]', s).onchange = e => { u.sec = e.target.checked; ciz(); };
    $('[data-ith]', s).onclick = () => { u.ithal = !u.ithal; ciz(); };
    $('[data-yuk]', s).onclick = () => { if (i > 0) { [L[i - 1], L[i]] = [L[i], L[i - 1]]; ciz(); } };
    $('[data-asg]', s).onclick = () => { if (i < L.length - 1) { [L[i + 1], L[i]] = [L[i], L[i + 1]]; ciz(); } };
    const tut = $('[data-foto]', s);
    tut.ondragstart = e => { surukle = i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', u.ad || ''); e.dataTransfer.setDragImage(s, 40, 40); };
    tut.ondragend = () => { surukle = -1; $$('.vt-urun.hedef', g).forEach(x => x.classList.remove('hedef')); };
    s.ondragover = e => { if (surukle < 0) return; e.preventDefault(); $$('.vt-urun.hedef', g).forEach(x => x !== s && x.classList.remove('hedef')); s.classList.add('hedef'); };
    s.ondrop = e => { if (surukle < 0) return; e.preventDefault(); const [t] = L.splice(surukle, 1); L.splice(i, 0, t); surukle = -1; ciz(); };
    $('[data-usil]', s).onclick = () => { L.splice(i, 1); ciz(); };
    $('[data-foto]', s).onclick = () => { const f = $('#vt-foto', g); f.onchange = async () => { const d = f.files[0]; f.value = ''; if (!d) return; u.g = await fotoKaydet(d, 'vt'); ciz(); }; f.click(); };
  });
  // küçük görseller (IndexedDB'den)
  $$('img[data-g]', g).forEach(async im => { const r = await resim(im.dataset.g); if (!r) return; const c = document.createElement('canvas'); const o = 120 / Math.max(r.width, r.height); c.width = r.width * o; c.height = r.height * o; c.getContext('2d').drawImage(r, 0, 0, c.width, c.height); im.src = c.toDataURL('image/jpeg', .8); });
}

/** Afişi kaydeder. true: kayıtlı · null: kaydedilecek bir şey yok · false: cihazda yer yok */
function sakla(a) {
  if (!a.urunler.length && !(a.baslik || '').trim() && !(a.link || '').trim()) return null;
  const l = oku(), e = l.find(x => x.id === a.id), oz = x => JSON.stringify({ ...x, guncel: 0 });
  if (!a.ad) a.ad = [a.baslik, metinler(a).b].filter(Boolean).join(' ') || 'Ürünlü afiş';
  if (e && oz(e) === oz(a)) return true;
  a.guncel = Date.now();
  try { yaz([...l.filter(x => x.id !== a.id), structuredClone(a)]); return true; } catch (h) { console.error(h); return false; }
}

/** Yapıştırılan her şey buradan geçer: araç metni, kampanya bağlantısı ya da yanlışlıkla aracın kodu */
async function metinAl(ham) {
  const t = String(ham || '').trim(), link = mcBaglanti(t);
  if (t.startsWith('MBV1')) {
    uyari = '';
    try { return await iceAl(t); }
    catch (e) { console.error(e); uyari = `<b>Ürünler alınamadı.</b> Ekran görüntüsünü gönderin: ${esc(e?.name || 'Hata')} · ${esc(e?.message || e)}`; return; }
  }
  if (link) {
    acik.link = link; const ad = baglantiAdi(link), c = ad ? kampanyaCoz(ad, 0) : {};
    if (ad) kampanyaYaz(ad, 0);
    const bilgi = ad ? `<b>Kampanya bilgisi bağlantıdan alındı${c.bit ? `: ${esc(ustTarih(c.bas, c.bit))}` : ''}.</b>${c.bit ? '' : ' Bağlantıda tarih yok; başlangıç ve bitişi aşağıdan elle seçin.'}` : '<b>Bağlantı kaydedildi.</b>';
    uyari = acik.urunler.length ? `${bilgi} Afişteki ürünler değişmedi.`
      : `${bilgi} Ürünler henüz alınmadı: <b>Siteyi aç</b>'a basın, açılan sayfada yer imlerinden <b>MB Ürün Al</b>'a, sonra <b>Kopyala</b>'ya basıp buraya yapıştırın. Araç kurulu değilse kurulumu hemen aşağıda.`;
    return;
  }
  uyari = /^javascript:/i.test(t) ? '<b>Bu, aracın kodu.</b> Buraya değil, yeni bir yer iminin adres kısmına yapıştırılır. Kurulum hemen aşağıda.'
    : "<b>Bu metin MB Ürün Al'dan gelmiyor.</b> Kampanya sayfasında aracı çalıştırıp <b>Kopyala</b>'ya basın, sonra buraya yapıştırın.";
}
function kampanyaYaz(ad, bit) {
  const a = acik, c = kampanyaCoz(ad, bit);
  Object.assign(a, { kTur: c.kTur, ...(c.x ? { x: c.x, y: c.y } : {}), ...(c.p ? { p: c.p } : {}), ...(c.bas ? { bas: c.bas } : {}), ...(c.bit ? { bit: c.bit } : {}) });
  if (!a.ad || a.ad === a.linkAd) a.ad = ad;
  if (!a.baslik || a.baslik === a.baslikOneri) a.baslik = c.baslikOneri;
  a.baslikOneri = c.baslikOneri; a.linkAd = ad;
  delete a.cip; delete a.cipler;
}

const kampanyaNo = l => (String(l || '').match(/-l-([0-9a-f]+)\/?(?:[?#].*)?$/i) || [])[1] || '';
/** data: görseli → Blob */
function gorselBlob(d) { const [b, v] = d.split(','), h = atob(v), u = new Uint8Array(h.length); for (let i = 0; i < h.length; i++) u[i] = h.charCodeAt(i); return new Blob([u], { type: (b.match(/data:([^;]+)/) || [])[1] || 'image/jpeg' }); }
/** Görseli cihaza yazar; depo kapalı/doluysa görsel yine afişte kalsın diye data: adresi döner */
async function gorselKoy(p) { const k = `vt-${p.sku || id()}`; try { await fotoKoy(k, gorselBlob(p.g)); return k; } catch (e) { console.error(e); return p.g; } }

/** Yer imi aracından gelen metin → afiş (kampanya bilgisi + ürünler; görseller IndexedDB'ye) */
async function iceAl(t) {
  let v; try { v = JSON.parse(t.slice(4)); } catch { uyari = "<b>Metin yarım gelmiş.</b> Kampanya sayfasında <b>Kopyala</b>'ya yeniden basıp tekrar yapıştırın."; return; }
  if (acik.sayfaSay) { if (v.k?.link) acik.link = v.k.link; return eslesenleriTamamla(v); }
  const k = v.k || {}, yeniNo = kampanyaNo(k.link), eskiNo = acik.urunNo || kampanyaNo(acik.link);
  // başka kampanyanın ürünleri dolu afişe karışmasın: eski afiş kaydedilir, yenisi açılır
  if (acik.urunler.length && yeniNo && eskiNo && yeniNo !== eskiNo) { const ad = acik.ad; sakla(acik); acik = yeniAfis(); uyari = `<b>Yeni kampanya için yeni afiş açıldı.</b> Önceki afiş kaydedildi: ${esc(ad || 'Ürünlü afiş')}`; }
  const a = acik, eski = new Map(a.urunler.filter(u => u.sku).map(u => [u.sku, u]));
  // sitede sıralama/filtre değiştirilip yeniden yapıştırıldıysa afiş yeni listeye uyar; aynı listeyse elle verilen sıra korunur
  const duzen = v.s >= 3 ? k.duzen || '' : a.duzen || '', yeniDuzen = duzen !== (a.duzen || ''), siteSirasi = new URLSearchParams(duzen).has('sirala');
  a.duzen = duzen;
  // aynı kampanya yeniden yapıştırılınca (eksik görsel için) elle değiştirilen tarih, metin ve çipler korunur
  if (k.ad && !(a.urunler.length && a.urunNo && a.urunNo === yeniNo)) kampanyaYaz(k.ad, k.bit);
  if (k.link) a.link = k.link;
  if (yeniNo) a.urunNo = yeniNo;
  a.karisik = /farklı ürünler\s+(birlikte|bir arada)/.test(kucuk(k.aciklama));
  let n = 0, tamam = 0;
  for (const p of v.u || []) {
    const var_ = p.sku && eski.get(p.sku);
    if (var_) { // ürün zaten afişte: yalnızca eksik görseli tamamlanır
      if (p.g && !(var_.g && await resim(var_.g))) { var_.g = await gorselKoy(p); tamam++; }
      continue;
    }
    const { ad, gr } = adAyir(p.ad, p.marka);
    const g = p.g ? await gorselKoy(p) : '';
    const u = { id: id(), sku: p.sku, marka: p.marka, ad, gr, g, kat: p.kat, etiket: p.etiket, sec: true };
    u.ithal = ithalMi(u); a.urunler.push(u); n++;
  }
  if (yeniDuzen && eski.size && v.u?.length) {
    const sira = new Map(v.u.map((p, i) => [p.sku, i])), listede = u => sira.has(u.sku);
    // siteden gelmeyen (elle eklenen) ürün seçili kalır; yeni listede olmayan eski ürün silinmez, sona iner ve seçimi kalkar
    const cikan = a.urunler.filter(u => u.sku && !listede(u)); cikan.forEach(u => { u.sec = false; });
    a.urunler = [...a.urunler.filter(listede).sort((x, y) => sira.get(x.sku) - sira.get(y.sku)), ...a.urunler.filter(u => !u.sku), ...cikan];
    a.urunler.forEach(u => { if (listede(u)) u.sec = true; });
    uyari = `<b>Liste sitedeki sıralama ve filtreye göre yenilendi.</b>${cikan.length ? ` Yeni listede olmayan ${cikan.length} ürün sona alındı, seçimleri kaldırıldı.` : ''}`;
  }
  if (!siteSirasi && !(yeniDuzen && eski.size)) a.urunler.sort((x, y) => (y.ithal - x.ithal)); // sitede sıralama seçildiyse o sıra korunur
  // eski yer imi sıralama ve filtreyi okumaz
  const eskiArac = !(v.s >= 3) && [...new URLSearchParams((k.link || '').split('#')[0].split('?')[1] || '').keys()].some(x => !/^(q|page|sayfa|reid|gclid|fbclid|utm_.*)$/.test(x));
  // hepsi zaten afişteyse "0 ürün" denmez, nedeni yazılır
  const ayniListe = !eskiArac && !n && !tamam && !(yeniDuzen && eski.size) && !!v.u?.length;
  if (ayniListe) uyari = `<b>Aynı liste yeniden geldi: ${v.u.length} ürünün hepsi zaten bu afişte.</b> ` + (v.s >= 3 && !duzen
    ? "Sitede sıralama ya da filtre seçili görünmüyordu. Telefonda sıralamayı seçtikten sonra <b>Ürünleri Gör</b>'e basın, ürünlerin sırası değişince <b>MB Ürün Al</b>'ı çalıştırıp <b>Kopyala</b>'ya yeniden basın."
    : !(v.s >= 3) ? 'Sıralama ve filtre için yer iminizi yenileyin: eski <b>MB Ürün Al</b> yer imini silip hemen aşağıdan <b>MB Ürün Al 3</b> yer imini kurun (yer iminiz eski).'
    : "Sitede sıralamayı ya da filtreyi değiştirip <b>MB Ürün Al</b> › <b>Kopyala</b> adımlarını yineleyin; yeni liste gelince afiş yenilenir.");
  if (eskiArac)
    uyari = (uyari ? uyari + '<br>' : '') + '<b>Sitedeki sıralama ve filtre alınamadı, çünkü yer iminiz eski.</b> Eski <b>MB Ürün Al</b> yer imlerinin hepsini silin, hemen aşağıdan <b>MB Ürün Al 3</b> yer imini kurun. Doğru araçta siyah kutuda <b>Sıra: …</b> yazar.';
  // "İthal" başlığı: ürünlerin çoğu ithalse ve başlıkta yoksa öner
  if (a.urunler.length && a.urunler.filter(u => u.ithal).length / a.urunler.length >= .6 && a.baslikOneri && !/ithal/i.test(a.baslikOneri)) {
    const son = a.baslikOneri.split(' ').pop(); a.baslikOneri2 = 'İthal ' + kucuk(son);
    // tahminle "İthal" yazılmaz: yalnızca site kategorisi ithal diyorsa kendiliğinden uygulanır, yoksa öneri listesinde durur
    if (a.baslik === a.baslikOneri && a.urunler.filter(u => u.ithal).every(u => /dünya|ithal|import/.test(kucuk(u.kat)))) a.baslik = a.baslikOneri2;
  }
  const bos = a.urunler.filter(u => u.sku && !u.g).length;
  if (bos) uyari = (uyari ? uyari + '<br>' : '') + (v.s >= 2 ? `<b>${bos} ürünün görseli siteden alınamadı.</b> Kampanya sayfasını yenileyip aracı bir kez daha çalıştırın, sonra yeniden yapıştırın; eksikler tamamlanır.`
    : `<b>${bos} ürünün görseli gelmedi, çünkü yer iminiz eski.</b> Eski <b>MB Ürün Al</b> yer imini silin, hemen aşağıdan yenisini kurun. Kampanya sayfasında yeniden çalıştırıp buraya yapıştırın; ürünler durur, yalnızca görseller eklenir.`);
  bildir(eskiArac ? 'Yer iminiz eski: sıralama gelmedi' : ayniListe ? 'Bu liste zaten afişte' : !v.u?.length ? 'Kopyalanan metinde ürün yok' : yeniDuzen && eski.size ? 'Liste yenilendi' : n || !tamam ? `${n} ürün alındı` : `${tamam} görsel eklendi`);
}
