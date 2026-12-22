// Ürünlü afiş (deneme): kampanya bandı + ürün kartları. Ürünler macrocenter.com.tr'den yer imi aracıyla (mc_cek.js) gelir.
// Kayıtlar cihazda: metin localStorage'da, ürün görselleri IndexedDB'de (foto.js). Depoya ürün/kişi verisi yazılmaz.
import { $, $$, esc, id, bildir, dosyaPaylas, kopyala, onay } from './util.js';
import { fotoKoy, fotoKaydet } from './foto.js';
import { canvasPdf } from './pdf.js';
import { cizVitrin, VTUR, SAYILAR, icerik, metinler, secili, ustTarih, resim } from './vitrin_ciz.js';
import { tarihleriBul } from './ayikla.js';
import { YER_IMI } from './mc_cek.js';

const ANAHTAR = 'macrobusiness.vitrin';
const oku = () => { try { return JSON.parse(localStorage.getItem(ANAHTAR)) || []; } catch { return []; } };
const yaz = l => localStorage.setItem(ANAHTAR, JSON.stringify(l));
const kucuk = s => String(s || '').toLocaleLowerCase('tr-TR');

/* ---------- hazır metinler ---------- */
const CIPLER = ['', 'Aynı üründen', "Money'e özel", 'Kasada', "Sadece Macrocenter'da", 'Yılbaşına özel', 'Listedeki ürünlerde'];
const BASLIK_HAZIR = ['İthal peynirlerde', 'Seçili ürünlerde', 'Listedeki ürünlerde', 'Tüm çeşitlerde', 'Seçili markalarda', 'Yılbaşı sofranız için'];
function aciklamaHazir(a) {
  const ic = icerik(a), x = +a.x || 1, y = +a.y || 1, p = +a.p || 0;
  const ek = { hediye: [`Aynı üründen ${x + y} adet alana ${y} tanesi hediye.`], al_ode: [`${x} al ${y} öde. Listedeki ürünlerde geçerlidir.`],
    al_iade: [`${x} al ${y} iade. İade tutarı Money kartınıza yüklenir.`], yuzde: [`%${p} indirim. Listedeki ürünlerde geçerlidir.`],
    money: [`%${p} Money iade. Listedeki ürünlerde geçerlidir.`], ikinci: [`2. üründe %${p} indirim. Listedeki ürünlerde geçerlidir.`] }[a.kTur] || [];
  return [...new Set([...ic.ac, ...ek].filter(Boolean))];
}
/** Kampanya adından: tür, sayılar, tarih, başlık önerisi */
export function kampanyaCoz(ad, bitMs) {
  const k = kucuk(ad); let m, r = { kTur: 'ozel' };
  if ((m = k.match(/(\d+)\s*alana\s*(\d+)\s*hediye/)) || (m = k.match(/(\d)\s*\+\s*(\d)/))) r = { kTur: 'hediye', x: +m[1], y: +m[2] };
  else if ((m = k.match(/(\d+)\s*al\s*(\d+)\s*öde/))) r = { kTur: 'al_ode', x: +m[1], y: +m[2] };
  else if ((m = k.match(/(\d+)\s*al\s*(\d+)\s*(?:money\s*)?iade/))) r = { kTur: 'al_iade', x: +m[1], y: +m[2] };
  else if ((m = k.match(/%\s?(\d{1,2})\s*money\s*iade/))) r = { kTur: 'money', p: +m[1] };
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
    .replace(/(aynı üründe(n)?\s*)?(\d+\s*alana\s*\d+\s*hediye|\d\s*\+\s*\d\s*hediye|\d+\s*al\s*\d+\s*(öde|money\s*[iİ]ade|[iİ]ade)|2\.?\s*üründe\s*%\s?\d+(\s*[iİ]ndirim)?|%\s?\d+\s*(money\s*[iİ]ade|[iİ]ndirim))[!.\s]*/i, ' ').replace(/\s{2,}/g, ' ').trim()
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
  const g = s.match(/\s(\d+(?:[.,]\d+)?)\s*(g|gr|kg|ml|l|lt|cl)\.?$/i) || s.match(/(\d+(?:[.,]\d+)?)\s*(g|gr|kg|ml|lt|cl)\.?$/i);
  if (g) { gr = `${g[1]} ${kucuk(g[2]).replace(/^gr$/, 'g').replace(/^lt$/, 'L').replace(/^l$/, 'L')}`; s = s.slice(0, g.index).trim(); }
  if (marka && kucuk(s).startsWith(kucuk(marka) + ' ')) s = s.slice(marka.length).trim();
  return { ad: s, gr };
}

/* ---------- ekran ---------- */
const masaustu = () => matchMedia('(pointer:fine)').matches;
const TUS = /Mac/.test(navigator.platform) ? '⌘V' : 'Ctrl+V';
/** Bilgisayarda sayfanın herhangi bir yerine yapıştırmak yeter (pano izni gerekmez) */
let yapistirKap = null;
function yapistirBagla(g) {
  if (!yapistirKap) document.addEventListener('paste', async e => {
    const t = (e.clipboardData?.getData('text') || '').trim();
    if (!yapistirKap?.isConnected || !$('#vt-yeni, #vt-tuval', yapistirKap)) return;
    const yazilan = /^(INPUT|TEXTAREA)$/.test(e.target?.tagName || '') && e.target.id !== 'vt-yap' && e.target.id !== 'vt-link';
    if (!t.startsWith('MBV1') && (yazilan || !mcBaglanti(t))) return;
    e.preventDefault();
    if (!acik) acik = yeniAfis();
    await metinAl(t); goster(yapistirKap);
  });
  yapistirKap = g;
}
let uyari = '';      // "Ürünleri al" kutusunda kalıcı bilgi
let acik = null;     // düzenlenen afiş
let zamanlayici = 0, surukle = -1;

export function goster(g, param = {}) {
  if (param.yeni) { acik = yeniAfis(); }
  yapistirBagla(g);
  g.classList.toggle('vt-genis', !!acik);
  if (acik) return editor(g);
  const l = oku().sort((x, y) => (y.guncel || 0) - (x.guncel || 0));
  g.innerHTML = `
    <div class="sayfa-baslik"><div><div class="etiket">Deneme · kampanya + ürünler</div><h1>Ürünlü afiş</h1></div></div>
    <button class="btn blok" id="vt-yeni">+ Yeni ürünlü afiş</button>
    <div class="bolum"><div class="bolum-baslik"><h2>Kayıtlı</h2><span class="etiket">${l.length}</span></div>
      ${l.length ? l.map(a => `<div class="vt-kayit"><button class="vt-kayit-ac" data-ac="${a.id}"><b>${esc(a.ad || 'Ürünlü afiş')}</b><small>${esc([VTUR[a.kTur]?.ad, ustTarih(a.bas, a.bit), secili(a).length + ' ürün'].filter(Boolean).join(' · '))}</small></button>
        <button class="vt-mini" data-kopya="${a.id}" aria-label="Kopya">⧉</button><button class="vt-mini" data-sil="${a.id}" aria-label="Sil">✕</button></div>`).join('')
        : '<div class="bos"><b>Henüz afiş yok</b>Yeni afiş açın, ürünleri macrocenter.com.tr\'den yer imi aracıyla alın.</div>'}
    </div>
    ${yerImiKutu()}`;
  $('#vt-yeni', g).onclick = () => { uyari = ''; acik = yeniAfis(); goster(g); };
  $$('[data-ac]', g).forEach(b => b.onclick = () => { acik = structuredClone(oku().find(a => a.id === b.dataset.ac)); goster(g); });
  $$('[data-kopya]', g).forEach(b => b.onclick = () => { const l2 = oku(), a = structuredClone(l2.find(x => x.id === b.dataset.kopya)); a.id = id(); a.ad = (a.ad || '') + ' (kopya)'; a.guncel = Date.now(); l2.push(a); yaz(l2); goster(g); });
  $$('[data-sil]', g).forEach(b => b.onclick = () => { if (!onay('Afiş silinsin mi?')) return; yaz(oku().filter(x => x.id !== b.dataset.sil)); goster(g); });
  yerImiBagla(g);
}

function yeniAfis() {
  return { id: id(), ad: '', kTur: 'hediye', x: 1, y: 1, p: 20, sayi: 12, acSecim: 0, baslik: '', aciklama: '', urunler: [], link: '', guncel: Date.now() };
}

function yerImiKutu() {
  const pc = masaustu();
  const kur = `<ol>
      <li>Yer imleri çubuğunu açın: Chrome ve Edge'de <b>Ctrl+Shift+B</b> (Mac'te <b>⌘⇧B</b>), Safari'de <b>⌘⇧B</b>.</li>
      <li>Şu siyah düğmeyi fareyle tutup çubuğa <b>sürükleyin</b>: <a class="vt-yerimi-btn" href="${esc(YER_IMI)}">MB Ürün Al</a></li>
      <li>macrocenter.com.tr'de kampanya sayfasını açıp çubuktaki <b>MB Ürün Al</b>'a tıklayın, sonra <b>Kopyala</b>'ya basın.</li>
      <li>Bu sayfaya dönüp <b>${TUS}</b> yapın. Ürünler kendiliğinden gelir.</li>
    </ol>
    <p class="ipucu">Sürüklenmiyorsa: <b>Kodu kopyala</b>'ya basın, yeni bir yer imi oluşturup adres kısmına yapıştırın.</p>`;
  const tel = `<ol>
      <li>Safari'de herhangi bir sayfayı yer imlerine ekleyin, adını <b>MB Ürün Al</b> yapın, adresini silip <b>Kodu kopyala</b> ile aldığınız metni yapıştırın.</li>
      <li>macrocenter.com.tr'de kampanya sayfasını açın, yer imlerinden <b>MB Ürün Al</b>'a dokunun, <b>Kopyala</b>'ya basın.</li>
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
    <div class="sayfa-baslik"><div><div class="etiket">Ürünlü afiş · deneme</div><h1>${esc(a.ad || 'Yeni afiş')}</h1></div></div>
    <div class="vt-duzen"><div class="vt-sol">
    <div class="vt-onizleme"><canvas id="vt-tuval"></canvas></div>
    <div class="vt-cikti"><button class="btn" id="vt-pdf">A4 PDF</button><button class="btn ikincil" id="vt-jpg">JPG</button><button class="btn hafif" id="vt-kaydet">Kaydet</button></div>
    </div><div class="vt-sag">

    <div class="bolum"><div class="bolum-baslik"><h2>Ürünleri al</h2><span class="etiket">macrocenter.com.tr</span></div>
      <label class="alan"><span>Kampanya bağlantısı</span><input id="vt-link" type="url" inputmode="url" placeholder="https://www.macrocenter.com.tr/…" value="${esc(a.link)}"></label>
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
      <span class="etiket vt-et">Kırmızı çip</span>
      <div class="cip-serit" id="vt-cip">${[...new Set([icerik(a).cip, ...CIPLER])].map(c => `<button data-cip="${esc(c)}" class="${(M.cip || '') === c ? 'secili' : ''}">${c ? esc(c) : 'Yok'}</button>`).join('')}</div>
      <label class="alan"><span>Çip · elle</span><input data-m="cip" value="${esc(M.cip || '')}"></label>
      <details class="vt-ileri"><summary>Diğer metinler</summary>
        ${a.kTur !== 'ozel' ? `<div class="vt-satir2"><label class="alan"><span>Büyük yazı</span><input data-m="buyuk" value="${esc(a.buyuk || '')}" placeholder="${esc(icerik(a).b)}"></label><label class="alan"><span>Alt yazı</span><input data-m="altYazi" value="${esc(a.altYazi || '')}" placeholder="${esc(icerik(a).alt)}"></label></div>` : ''}
        <label class="alan"><span>Kart köşe etiketi</span><input data-m="etiket" value="${esc(a.etiket || '')}" placeholder="${esc(icerik(a).etiket)}"></label>
        <label class="alan"><span>İngilizce satır (boş = yok)</span><input data-m="en" value="${esc(M.en)}"></label>
        <label class="alan"><span>Şerit (sağdaki yazı)</span><input data-m="serit" value="${esc(M.serit)}" placeholder="Gouda · Edam · Cheddar"></label>
        <label class="alan"><span>Yasal metin (boş = otomatik)</span><textarea data-m="yasal" placeholder="${esc(metinler({ ...a, yasal: '' }).yasal)}">${esc(a.yasal || '')}</textarea></label>
        <label class="alan"><span>Kayıt adı</span><input data-m="ad" value="${esc(a.ad)}" placeholder="İthal peynir 1+1"></label>
      </details>
    </div>

    <div class="bolum"><div class="bolum-baslik"><h2>Ürünler</h2><span class="etiket">${secili(a).length} / ${U.length} · ${ithalSay} ithal</span></div>
      <span class="etiket vt-et">Afişte kaç ürün</span>
      <div class="cip-serit" id="vt-sayi">${SAYILAR.map(n => `<button data-n="${n}" class="${+a.sayi === n ? 'secili' : ''}">${n}</button>`).join('')}</div>
      <div class="vt-satir2" style="margin-top:10px"><button class="btn hafif" id="vt-ithal">İthaller önce</button><button class="btn hafif" id="vt-ekle">+ Ürün ekle</button></div>
      <p class="ipucu">İşaretli ürünler sırayla afişe girer; ilk ${+a.sayi} tanesi basılır. ${masaustu() ? 'Görselinden tutup sürükleyerek ya da oklarla' : 'Oklarla'} sıralayın, İTHAL/YERLİ etiketine dokunup düzeltin.</p>
      <div id="vt-urunler">${U.map((u, i) => urunSatir(u, i, a)).join('') || '<div class="bos"><b>Ürün yok</b>Panodan alın ya da elle ekleyin.</div>'}</div>
      <input type="file" accept="image/*" id="vt-foto" hidden>
    </div>
    <div class="vt-alt"><button class="btn ikincil" id="vt-kapat">Kapat</button><button class="btn" id="vt-kaydet2">Kaydet ve kapat</button></div></div></div>`;
  yerImiBagla(g);
  const tuval = $('#vt-tuval', g);
  const yenile = (hemen) => { clearTimeout(zamanlayici); zamanlayici = setTimeout(() => cizVitrin(acik, tuval, .5).catch(e => console.error(e)), hemen ? 0 : 220); };
  yenile(true);
  const ciz = () => editor(g);

  $$('[data-m]', g).forEach(e => e.oninput = () => { a[e.dataset.m] = e.value; yenile(); });
  $$('[data-sayi]', g).forEach(e => e.oninput = () => { a[e.dataset.sayi] = e.value.replace(/\D/g, ''); yenile(); });
  $$('[data-sayi]', g).forEach(e => e.onchange = ciz);
  $('#vt-tur', g).onchange = e => { a.kTur = e.target.value; for (const [k, v] of Object.entries(VTUR[a.kTur].vars)) if (!+a[k]) a[k] = v; a.acSecim = 0; delete a.cip; ciz(); };
  $('#vt-bh', g).onchange = e => { if (e.target.value) { a.baslik = e.target.value; ciz(); } };
  $('#vt-ah', g).onchange = e => { if (e.target.value === 'elle') { a.aciklama = a.aciklama || ac[+a.acSecim || 0] || ''; } else { a.aciklama = ''; a.acSecim = +e.target.value; } ciz(); };
  $$('[data-cip]', g).forEach(b => b.onclick = () => { a.cip = b.dataset.cip; ciz(); });
  $$('[data-n]', g).forEach(b => b.onclick = () => { a.sayi = +b.dataset.n; ciz(); });
  $('#vt-link', g).oninput = e => { a.link = e.target.value.trim(); };
  $('#vt-link', g).onchange = async e => { if (mcBaglanti(e.target.value) && !a.urunler.length) { await metinAl(e.target.value); ciz(); } };
  $('#vt-siteac', g).onclick = () => { const u = /^https?:\/\/(www\.)?macrocenter\.com\.tr\//.test(a.link) ? a.link : 'https://www.macrocenter.com.tr/kampanyalar'; window.open(u, '_blank', 'noopener'); };
  $('#vt-pano', g).onclick = async () => {
    let t = '';
    try { t = await navigator.clipboard.readText(); } catch { }
    if (!t.trim()) { const d = $('.vt-yapistir', g); d.open = true; $('#vt-yap', g).focus(); bildir('Pano okunamadı: aşağıya yapıştırın'); return; }
    await metinAl(t); ciz();
  };
  $('#vt-yap-al', g).onclick = async () => { await metinAl($('#vt-yap', g).value); ciz(); };
  $('#vt-ithal', g).onclick = () => { a.urunler.sort((x, y) => (y.ithal - x.ithal)); ciz(); };
  $('#vt-ekle', g).onclick = () => { a.urunler.push({ id: id(), ad: '', marka: '', gr: '', g: '', sec: true, ithal: true }); ciz(); };
  urunBagla(g, a, ciz, yenile);
  $('#vt-kapat', g).onclick = () => { acik = null; uyari = ''; goster(g); };
  const kaydet = () => { a.guncel = Date.now(); if (!a.ad) a.ad = [a.baslik, M.b].filter(Boolean).join(' ') || 'Ürünlü afiş'; const l = oku().filter(x => x.id !== a.id); l.push(structuredClone(a)); yaz(l); bildir('Kaydedildi'); };
  $('#vt-kaydet', g).onclick = kaydet; $('#vt-kaydet2', g).onclick = () => { kaydet(); acik = null; uyari = ''; goster(g); };
  const dosyaAd = uz => `${([a.baslik, M.b].filter(Boolean).join(' ') || 'Urunlu afis').replace(/[çğıöşüÇĞİÖŞÜ]/g, h => 'cgiosuCGIOSU'['çğıöşüÇĞİÖŞÜ'.indexOf(h)]).replace(/%/g, 'yuzde ').replace(/[^\w+ -]/g, '').trim().replace(/\s+/g, '_')}_A4.${uz}`;
  const buyukCiz = async () => { const c = document.createElement('canvas'); await cizVitrin(a, c, 1); return c; };
  $('#vt-pdf', g).onclick = async e => { const b = e.currentTarget; b.disabled = true; try { const c = await buyukCiz(); await dosyaPaylas(await canvasPdf(c, 595.28, 841.89), dosyaAd('pdf'), undefined, masaustu()); } finally { b.disabled = false; } };
  $('#vt-jpg', g).onclick = async e => { const b = e.currentTarget; b.disabled = true; try { const c = await buyukCiz(); await dosyaPaylas(await new Promise(r => c.toBlob(r, 'image/jpeg', .92)), dosyaAd('jpg'), undefined, masaustu()); } finally { b.disabled = false; } };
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
      ${u.etiket ? `<small>${esc(u.etiket)}</small>` : ''}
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

/** Yapıştırılan her şey buradan geçer: araç metni, kampanya bağlantısı ya da yanlışlıkla aracın kodu */
async function metinAl(ham) {
  const t = String(ham || '').trim(), link = mcBaglanti(t);
  if (t.startsWith('MBV1')) { uyari = ''; return iceAl(t); }
  if (link) {
    acik.link = link; const ad = baglantiAdi(link);
    if (ad) kampanyaYaz(ad, 0);
    uyari = `<b>${ad ? 'Kampanya bilgisi bağlantıdan alındı, ürünler henüz alınmadı.' : 'Bağlantı kaydedildi, ürünler henüz alınmadı.'}</b> Site ürünleri yalnızca kendi sayfasında veriyor: <b>Siteyi aç</b>'a basın, açılan sayfada yer imlerinden <b>MB Ürün Al</b>'a, sonra <b>Kopyala</b>'ya basıp buraya yapıştırın. Araç kurulu değilse kurulumu hemen aşağıda.`;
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
  delete a.cip;
}

/** Yer imi aracından gelen metin → afiş (kampanya bilgisi + ürünler; görseller IndexedDB'ye) */
async function iceAl(t) {
  let v; try { v = JSON.parse(t.slice(4)); } catch { return bildir('Metin okunamadı'); }
  const a = acik, k = v.k || {}, eski = new Map(a.urunler.filter(u => u.sku).map(u => [u.sku, u]));
  if (k.ad) kampanyaYaz(k.ad, k.bit);
  if (k.link) a.link = k.link;
  let n = 0, tamam = 0;
  for (const p of v.u || []) {
    const var_ = p.sku && eski.get(p.sku);
    if (var_) { // ürün zaten afişte: yalnızca eksik görseli tamamlanır
      if (p.g && !(var_.g && await resim(var_.g))) { var_.g = `vt-${p.sku}`; await fotoKoy(var_.g, await (await fetch(p.g)).blob()); tamam++; }
      continue;
    }
    const { ad, gr } = adAyir(p.ad, p.marka);
    let g = '';
    if (p.g) { const b = await (await fetch(p.g)).blob(); g = `vt-${p.sku || id()}`; await fotoKoy(g, b); }
    const u = { id: id(), sku: p.sku, marka: p.marka, ad, gr, g, kat: p.kat, etiket: p.etiket, sec: true };
    u.ithal = ithalMi(u); a.urunler.push(u); n++;
  }
  a.urunler.sort((x, y) => (y.ithal - x.ithal));
  // "İthal" başlığı: ürünlerin çoğu ithalse ve başlıkta yoksa öner
  if (a.urunler.length && a.urunler.filter(u => u.ithal).length / a.urunler.length >= .6 && a.baslikOneri && !/ithal/i.test(a.baslikOneri)) {
    const son = a.baslikOneri.split(' ').pop(); a.baslikOneri2 = 'İthal ' + kucuk(son);
    // tahminle "İthal" yazılmaz: yalnızca site kategorisi ithal diyorsa kendiliğinden uygulanır, yoksa öneri listesinde durur
    if (a.baslik === a.baslikOneri && a.urunler.filter(u => u.ithal).every(u => /dünya|ithal|import/.test(kucuk(u.kat)))) a.baslik = a.baslikOneri2;
  }
  const bos = a.urunler.filter(u => u.sku && !u.g).length;
  if (bos) uyari = v.s >= 2 ? `<b>${bos} ürünün görseli siteden alınamadı.</b> Kampanya sayfasını yenileyip aracı bir kez daha çalıştırın, sonra yeniden yapıştırın; eksikler tamamlanır.`
    : `<b>${bos} ürünün görseli gelmedi, çünkü yer iminiz eski.</b> Eski <b>MB Ürün Al</b> yer imini silin, hemen aşağıdan yenisini kurun. Kampanya sayfasında yeniden çalıştırıp buraya yapıştırın; ürünler durur, yalnızca görseller eklenir.`;
  bildir(n || !tamam ? `${n} ürün alındı` : `${tamam} görsel eklendi`);
}
