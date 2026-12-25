// Afiş ekranı: kampanya & fiyat afişleri, canlı önizleme, PDF / JPG / WhatsApp-Outlook paylaşımı
import { db, kaydet } from './store.js';
import { $, $$, esc, id, sayi, girdi, fiyat as fiyatYaz, altSayfa, altKapat, bildir, dosyaPaylas, IKON, onay } from './util.js';
import { canvasPdf, sayfaJpeg, jpeglerPdf } from './pdf.js';
import { ciz, TURLER, MARKA, BOYUT, KONSEPT, QR_KONSEPT, DUYURU_KONSEPT, DUYURU_SABLON, duyuruMetni, kosulMetni, tarihAraligi, etiketler, qrAdres, qrPng, KOSUL_ONERI, kartIcerik, hesap } from './afis_ciz.js';
import { fotoKaydet, fotoSil, fotoResim } from './foto.js';
import { POSET_KONSEPT, POSET_VARS, POSET_SABLON, posetOlcu, posetYaprak, gectiMi } from './poset_ciz.js';
import { maddeOzet } from './ayikla.js';
import { kampanyaDurum } from './kampanya.js';
import { afisPptx } from './pptx.js';
const KONSEPT_SIRA = Object.keys(KONSEPT);
// QR afişlerinin kendi şablonları var (a.qrKonsept); kampanya konseptleri (a.konsept) etkilenmez
const sablonListe = a => a.tur === 'poset' ? POSET_KONSEPT : a.tur === 'qr' ? QR_KONSEPT : a.tur === 'duyuru' ? DUYURU_KONSEPT : KONSEPT;
const sablonAnahtar = a => a.tur === 'poset' ? 'posetKonsept' : a.tur === 'qr' ? 'qrKonsept' : a.tur === 'duyuru' ? 'duyuruKonsept' : 'konsept';
const sablonVars = a => a.tur === 'poset' ? 'duvar' : 'klasik'; // listede olmayan şablon (kaldırılmış doku) buna döner
const sonAyar = a => a.tur === 'poset' ? 'sonPosetKonsept' : a.tur === 'qr' ? 'sonQrKonsept' : a.tur === 'duyuru' ? 'sonDuyuruKonsept' : 'sonKonsept';

const TUR_SIRA = ['hediye', 'hediye_fiyat', 'al_ode', 'al_iade', 'money', 'ikinci', 'yuzde', 'carpili', 'fiyat', 'ozel', 'qr', 'duyuru', 'poset', 'urun'];
const TUR_AD = { ...Object.fromEntries(Object.entries(TURLER).map(([k, v]) => [k, v.ad])), urun: 'Ürün afişi', qr: 'QR · Tıkla Gel Al', duyuru: 'Duyuru', poset: 'Poşet kartı' };
const DUYURU_VARS = () => ({ duyuruSablon: 'envanter', urun: 'Sevgili misafirlerimiz,', tarih: '', saat1: '', saat2: '', tarih2: '', neden: '', saatler: '', metin: '', metinElle: false, enOzel: '', imza: '', magaza: db().sablon?.magaza || 'Bornova Macrocenter', duyuruKonsept: db().ayar?.sonDuyuruKonsept || 'klasik', ingilizce: true, boyut: 'A4' });
const DUYURU_IKON = '<svg viewBox="0 0 24 24" style="width:30px;height:30px;stroke-width:1.8"><path d="M4 10v4h3l6 4V6L7 10z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/></svg>';
const POSET_ADRES = { 'bornova macrocenter': 'Evka 3 Mah., 113 Sk., No: 56/A, Bornova/İzmir' };
const POSET_VARS_ = () => { const m = db().sablon?.magaza || 'Bornova Macrocenter'; return { ...POSET_VARS(m, POSET_ADRES[m.toLocaleLowerCase('tr-TR')] || ''), posetKonsept: POSET_KONSEPT[db().ayar?.sonPosetKonsept] ? db().ayar.sonPosetKonsept : 'duvar' }; };
const QR_VARS = () => ({ urun: 'Tıkla Gel Al', urunAlt: "Macro Online'dan sipariş verin, mağazadan teslim alın.", magaza: db().sablon?.magaza || 'Bornova Macrocenter', qrLink: '', enOzel: '' });
// Hazır etiketler (afişte üstte çip olarak görünür; birden fazlası seçilebilir)
export const HAZIR_ETIKET = {
  'Kampanya': ['Yeni', 'Haftanın fırsatı', 'Sınırlı sayıda', "Sadece Macrocenter'da", "Sadece Macro Online'da", 'Çok satan', 'Fiyatı düştü'],
  'Ürün': ['Yerli üretim', 'İthal', 'Organik', 'Glutensiz', 'Vegan', 'Katkısız', 'El yapımı', 'Butik üretim', 'Yöresel lezzet', 'Ödüllü', 'Şefin önerisi'],
  'Tazelik & sezon': ['Taze', 'Günlük taze', 'Fırından taze', 'Mevsiminde', 'Yeni sezon', 'Yılbaşına özel', 'Hediyelik'],
};
const TUM_HAZIR = Object.values(HAZIR_ETIKET).flat();

let arama = '', secim = null, klasorF = '';   // klasorF: '' tümü, '-' klasörsüz, yoksa klasör id
const akl = () => (db().afisKlasorler ??= []);
const aklAdi = k => akl().find(x => x.id === k)?.ad;
const KLASOR_IKON = '<svg viewBox="0 0 24 24"><path d="M3 6h7l2 2h9v11H3z"/></svg>';
const PAYLAS_IKON = '<svg viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5M5 13v7h14v-7"/></svg>';
const bugun = t => t && new Date(t).toDateString() === new Date().toDateString();
export function goster(g, param) {
  const d = db();
  secim = null;
  if (klasorF && klasorF !== '-' && !aklAdi(klasorF)) klasorF = '';
  const tum = [...d.afisler].sort((x, y) => (y.guncel || 0) - (x.guncel || 0));
  const q = arama.trim().toLocaleLowerCase('tr-TR');
  const liste = q ? tum.filter(a => `${a.urun} ${TUR_AD[a.tur || 'urun']} ${a.neden || ''} ${aklAdi(a.klasor) || ''}`.toLocaleLowerCase('tr-TR').includes(q))
    : tum.filter(a => !klasorF || (klasorF === '-' ? !aklAdi(a.klasor) : a.klasor === klasorF));
  const toplu = (param?.toplu || []).filter(i => d.afisler.some(a => a.id === i));
  const say = k => tum.filter(a => k === '-' ? !aklAdi(a.klasor) : a.klasor === k).length;
  const bugunSay = tum.filter(a => bugun(a.guncel)).length;
  $('#ust-sag').innerHTML = tum.length ? `<button class="ikon-btn" id="a-sec" aria-label="Seç: paylaş, taşı, bas">${TOPLU_IKON}</button>` : '';
  g.innerHTML = `
    <div class="sayfa-baslik"><div><div class="etiket">Kampanya & fiyat</div><h1>Afişler</h1></div></div>
    ${toplu.length ? `<div class="toplu-afis"><div><div class="etiket" style="color:#BDBEC2">Kampanyadan hazırlandı</div><b>${esc(param.kampanya || 'Kampanya')} · ${toplu.length} afiş</b><p>Taslaklar aşağıda en üstte. Kontrol edin; hepsini tek seferde paylaşın ya da basın.</p></div>
      <div class="toplu-afis-btn"><button class="btn" id="a-toplu-paylas">${PAYLAS_IKON} Hepsini paylaş</button><button class="btn" id="a-toplu-bas">${IKON.pdf} Hepsini bas</button><button class="btn" id="a-toplu-klasor">${KLASOR_IKON} Klasöre topla</button></div></div>` : ''}
    <div class="tur-izgara">${TUR_SIRA.filter(t => t !== 'urun').map(t => `<button class="tur-kart" data-yeni="${t}"><b>${ornekVurgu(t)}</b><span>${esc(TUR_AD[t])}</span></button>`).join('')}
      <button class="tur-kart" data-yeni="urun"><b>₺</b><span>Ürün afişi</span></button></div>
    <button class="vt-giris" id="a-vitrin"><span><b>Ürünlü afiş</b><small>Kampanya + ürün görselleri · macrocenter.com.tr'den</small></span><i>YENİ</i></button>
    <div class="bolum"><div class="bolum-baslik"><h2>Afiş arşivi</h2><span class="etiket">${tum.length} kayıtlı</span></div>
    ${tum.length ? `<div class="klasor-serit" id="a-klasor"><button data-klasor="" class="${!klasorF && !q ? 'secili' : ''}">Tümü <i>${tum.length}</i></button>
      ${akl().map(k => `<button data-klasor="${k.id}" class="${klasorF === k.id && !q ? 'secili' : ''}">${KLASOR_IKON}${esc(k.ad)} <i>${say(k.id)}</i></button>`).join('')}
      ${akl().length && say('-') ? `<button data-klasor="-" class="${klasorF === '-' && !q ? 'secili' : ''}">Klasörsüz <i>${say('-')}</i></button>` : ''}
      ${klasorF && klasorF !== '-' && !q ? `<button id="a-klasor-duzen" class="duz" aria-label="Klasörü düzenle">•••</button>` : ''}
      <button id="a-klasor-yeni" class="yeni">${IKON.arti} Klasör</button></div>` : ''}
    ${tum.length > 5 ? `<div class="arama" style="margin-bottom:10px">${IKON.ara}<input id="a-ara" type="search" placeholder="Afişlerde ara" value="${esc(arama)}"></div>` : ''}
    <div class="secim-hizli" id="a-hizli"><button data-h="hepsi">Görünenlerin hepsi</button>${bugunSay ? `<button data-h="bugun">Bugün hazırlananlar <i>${bugunSay}</i></button>` : ''}<button data-h="temizle">Seçimi temizle</button></div>
    <div class="liste" id="a-liste">${liste.map(a => `<div class="kart afis-kart ${toplu.includes(a.id) ? 'yeni-taslak' : ''}" data-kart="${a.id}"><button class="afis-kucuk" data-ac="${a.id}" aria-label="Aç"><canvas data-kucuk="${a.id}"></canvas></button>
      <button class="govde" data-ac="${a.id}" style="text-align:left"><div class="bas">${esc(afisAdi(a))}</div>
      <div class="alt">${esc(TUR_AD[a.tur || 'urun'] || '')}${a.tur && a.tur !== 'urun' ? ' · ' + (sablonListe(a)[a[sablonAnahtar(a)]] || sablonListe(a)[sablonVars(a)]).ad : ''} · ${BOYUT_AD[a.boyut] || a.boyut}${a.money ? ' · Money' : ''}${a.bas || a.bit ? ' · ' + tarihAraligi(a.bas, a.bit) : ''}</div>
      <div class="alt" style="color:var(--acik)">${aklAdi(a.klasor) && (q || !klasorF) ? `<span class="afis-klasor">${KLASOR_IKON}${esc(aklAdi(a.klasor))}</span>` : ''}${a.guncel ? new Date(a.guncel).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }) : ''}</div></button>
      <button class="ikon-btn" data-yinele="${a.id}" aria-label="Kopyasını oluştur">${IKON.kopya}</button><span class="secim-tik"></span></div>`).join('')
      || `<div class="bos"><b>${q ? 'Sonuç yok' : klasorF ? 'Klasör boş' : 'Henüz afiş yok'}</b>${q ? `"${esc(arama)}" hiçbir afişte geçmiyor.` : klasorF ? 'Sağ üstteki seçim simgesiyle afişleri buraya taşıyın ya da yukarıdan yeni afiş açın; yeni afiş bu klasöre kaydedilir.' : 'Yukarıdan bir tür seçin.'}</div>`}</div></div>
    <div class="eylem-bar secim-bar secim-bar-afis" id="a-secim-bar"><div class="sb-ust"><span id="a-secim-say"></span><button id="a-secim-vazgec">Vazgeç</button></div>
      <button class="btn ikincil" id="a-secim-tasi">${KLASOR_IKON} Taşı</button><button class="btn ikincil" id="a-secim-bas">${IKON.pdf} Bas</button><button class="btn" id="a-secim-paylas">${PAYLAS_IKON} Paylaş</button></div>`;
  $('#a-ara', g)?.addEventListener('input', e => { arama = e.target.value; clearTimeout(araT); araT = setTimeout(() => { goster(temizle(g), param); $('#a-ara')?.focus(); }, 250); });
  $('#a-klasor', g)?.addEventListener('click', e => {
    const b = e.target.closest('[data-klasor]');
    if (b) { klasorF = b.dataset.klasor; arama = ''; goster(temizle(g), param); return; }
    if (e.target.closest('#a-klasor-yeni')) { const k = yeniKlasor(); if (k) { klasorF = k.id; goster(temizle(g), param); } return; }
    if (e.target.closest('#a-klasor-duzen')) klasorDuzenle(klasorF);
  });
  $('#a-klasor .secili', g)?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  $('#a-liste', g).addEventListener('click', e => {
    const kart = e.target.closest('[data-kart]');
    if (secim && kart) { const i = kart.dataset.kart; secim.has(i) ? secim.delete(i) : secim.add(i); secimCiz(); return; }
    const y = e.target.closest('[data-yinele]');
    if (y) { const k = { ...d.afisler.find(a => a.id === y.dataset.yinele), id: id(), guncel: Date.now() }; k.urun = (k.urun || '') + ' (kopya)'; d.afisler.push(k); kaydet(); bildir('Kopyası oluşturuldu'); editor(k); return; }
    const b = e.target.closest('[data-ac]'); if (b) editor(d.afisler.find(a => a.id === b.dataset.ac));
  });
  const secimCiz = () => {
    $$('[data-kart]', g).forEach(k => k.classList.toggle('isaretli', !!secim?.has(k.dataset.kart)));
    g.classList.toggle('secimde', !!secim);
    $('#a-secim-bar').classList.toggle('acik', !!secim);
    $('#a-sec')?.classList.toggle('aktif', !!secim);
    if (secim) $('#a-secim-say').textContent = secim.size ? `${secim.size} afiş seçili` : 'Afişlere dokunarak seçin';
  };
  const secimAc = (ilk = []) => { secim = new Set(ilk); secimCiz(); };
  $('#a-sec')?.addEventListener('click', () => { if (secim) { secim = null; secimCiz(); } else { secimAc(toplu); bildir('Paylaşılacak, taşınacak ya da basılacak afişlere dokunun'); } });
  $('#a-hizli', g).onclick = e => {
    const h = e.target.closest('[data-h]')?.dataset.h; if (!h || !secim) return;
    if (h === 'hepsi') liste.forEach(a => secim.add(a.id));
    if (h === 'bugun') tum.filter(a => bugun(a.guncel)).forEach(a => secim.add(a.id));
    if (h === 'temizle') secim.clear();
    secimCiz();
  };
  const secili = () => liste.filter(a => secim?.has(a.id)).map(a => a.id).concat([...(secim || [])].filter(i => !liste.some(a => a.id === i)));
  $('#a-secim-vazgec', g).onclick = () => { secim = null; secimCiz(); };
  $('#a-secim-bas', g).onclick = () => secim?.size ? topluBaski(secili()) : bildir('Önce afiş seçin');
  $('#a-secim-paylas', g).onclick = () => secim?.size ? topluPaylas(secili()) : bildir('Önce afiş seçin');
  $('#a-secim-tasi', g).onclick = () => secim?.size ? klasoreTasi(secili()) : bildir('Önce afiş seçin');
  $('#a-toplu-bas', g)?.addEventListener('click', () => topluBaski(toplu));
  $('#a-toplu-paylas', g)?.addEventListener('click', () => topluPaylas(toplu));
  $('#a-toplu-klasor', g)?.addEventListener('click', () => {
    const ad = (prompt('Klasör adı', param.kampanya || 'Kampanya') || '').trim(); if (!ad) return;
    let k = akl().find(x => x.ad.toLocaleLowerCase('tr-TR') === ad.toLocaleLowerCase('tr-TR'));
    if (!k) { k = { id: id(), ad }; akl().push(k); }
    d.afisler.forEach(a => { if (toplu.includes(a.id)) a.klasor = k.id; });
    kaydet(true); bildir(`${toplu.length} afiş "${k.ad}" klasöründe`); klasorF = k.id; goster(temizle(g), param);
  });
  kucukResimler(g); window.MB?.bilgi?.();
  $('#a-vitrin', g).onclick = () => MB.git('vitrin');
  $$('[data-yeni]', g).forEach(b => b.onclick = () => editor(null, { tur: b.dataset.yeni, ...(klasorF && klasorF !== '-' ? { klasor: klasorF } : {}) }));
  if (param?.yeniAfis) setTimeout(() => editor(null, { tur: 'hediye', urun: param.yeniAfis.urun, bas: param.yeniAfis.kampanyaBas, bit: param.yeniAfis.kampanyaBit }), 200);
}

const arsivYenile = () => setTimeout(() => window.MB.yenile('afis'), 320);
function yeniKlasor() {
  const ad = (prompt('Yeni klasör adı (ör. Aralık kampanyaları, Duyurular)') || '').trim();
  if (!ad) return null;
  const k = { id: id(), ad };
  akl().push(k); kaydet(); bildir('Klasör oluşturuldu');
  return k;
}
function klasorDuzenle(kid) {
  const k = akl().find(x => x.id === kid); if (!k) return;
  const adet = db().afisler.filter(a => a.klasor === kid).length;
  altSayfa({
    baslik: 'Afiş klasörü',
    govde: `<label class="alan"><span>Klasör adı</span><input id="akd-ad" value="${esc(k.ad)}"></label>
      <p class="ipucu">Bu klasörde ${adet} afiş var. Klasör silinirse afişler silinmez, "Klasörsüz" olarak kalır.</p>`,
    alt: `<button class="btn tehlike" id="akd-sil">${IKON.sil} Sil</button><button class="btn" id="akd-kaydet">Kaydet</button>`,
  });
  $('#akd-kaydet').onclick = () => { k.ad = $('#akd-ad').value.trim() || k.ad; kaydet(); altKapat(); arsivYenile(); };
  $('#akd-sil').onclick = () => {
    if (!onay(`"${k.ad}" klasörü silinsin mi? İçindeki afişler silinmez.`)) return;
    const d = db(); d.afisKlasorler = akl().filter(x => x.id !== kid);
    d.afisler.forEach(a => { if (a.klasor === kid) delete a.klasor; });
    klasorF = ''; kaydet(); altKapat(); bildir('Klasör silindi'); arsivYenile();
  };
}
function klasoreTasi(idler) {
  const d = db();
  altSayfa({
    baslik: idler.length > 1 ? `${idler.length} afişi taşı` : 'Klasöre taşı',
    govde: `<div class="liste">
      ${akl().map(k => `<button class="kart" data-hedef="${k.id}"><span class="klasor-ikon">${KLASOR_IKON}</span><div class="govde"><div class="bas">${esc(k.ad)}</div>
        <div class="alt">${d.afisler.filter(a => a.klasor === k.id).length} afiş</div></div></button>`).join('')}
      <button class="kart" data-hedef="-"><span class="klasor-ikon">—</span><div class="govde"><div class="bas">Klasörsüz</div><div class="alt">Klasörden çıkar</div></div></button>
    </div>`,
    alt: `<button class="btn blok ikincil" id="aks-yeni">${IKON.arti} Yeni klasör</button>`,
  });
  const tasi = hedef => {
    d.afisler.forEach(a => { if (idler.includes(a.id)) { if (hedef === '-') delete a.klasor; else a.klasor = hedef; } });
    kaydet(true); altKapat();
    bildir(hedef === '-' ? 'Klasörden çıkarıldı' : `${idler.length > 1 ? idler.length + ' afiş' : 'Afiş'} "${aklAdi(hedef)}" klasörüne taşındı`);
    arsivYenile();
  };
  $$('[data-hedef]').forEach(b => b.onclick = () => tasi(b.dataset.hedef));
  $('#aks-yeni').onclick = () => { const k = yeniKlasor(); if (k) tasi(k.id); };
}

/** Toplu paylaşım: seçilen afişler tek dokunuşla Mail / Outlook / WhatsApp / AirDrop'a.
 *  Ayrı PDF'ler (her afiş bir ek), ayrı JPG'ler (WhatsApp görseli) ya da hepsi tek PDF. */
function topluPaylas(idler) {
  const d = db(), afisler = idler.map(i => d.afisler.find(a => a.id === i)).filter(Boolean);
  if (!afisler.length) return;
  let bicim = d.ayar?.topluPaylasBicim || 'pdf', dosyalar = null;
  const SEC = [['pdf', "Ayrı PDF'ler", 'Her afiş ayrı ek · mail ve baskı için'], ['jpg', "Ayrı JPG'ler", 'Görsel olarak · WhatsApp için'], ['tek', 'Tek PDF', 'Hepsi bir dosyada, sayfa sayfa']];
  altSayfa({
    baslik: `Toplu paylaşım · ${afisler.length} afiş`,
    govde: `<div class="toplu-duzen" id="tp-bicim">${SEC.map(([k, ad, alt]) => `<button type="button" data-b="${k}" class="${k === bicim ? 'secili' : ''}"><span class="tp-ikon">${k === 'jpg' ? '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14"/><path d="m3 16 5-5 4 4 3-3 6 6"/><circle cx="16" cy="9" r="1.5"/></svg>' : k === 'tek' ? '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="12" height="16"/><path d="M8 21h12V7"/></svg>' : '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="8" height="11"/><rect x="13" y="4" width="8" height="11"/><path d="M5 19h14"/></svg>'}</span><b>${ad}</b><small>${alt}</small></button>`).join('')}</div>
      <p class="ipucu" id="tp-ozet"></p>
      <div class="tb-liste">${afisler.map(a => `<span>${esc(afisAdi(a))}</span>`).join('')}</div>
      <div class="tb-ilerleme" id="tp-ilerleme" hidden><i></i></div>`,
    alt: `<button class="btn blok" id="tp-hazirla">${PAYLAS_IKON} Hazırla ve paylaş</button>`,
  });
  const ozet = () => { $('#tp-ozet').textContent = bicim === 'tek' ? `1 dosya · ${afisler.length} sayfa A4` : `${afisler.length} dosya · paylaşım ekranında Mail, Outlook, WhatsApp ya da AirDrop'u seçin`; };
  ozet();
  $('#tp-bicim').onclick = e => {
    const b = e.target.closest('[data-b]'); if (!b || b.dataset.b === bicim) return;
    bicim = b.dataset.b; (d.ayar ??= {}).topluPaylasBicim = bicim; kaydet();
    $$('#tp-bicim [data-b]').forEach(x => x.classList.toggle('secili', x === b)); ozet();
    dosyalar = null; $('#tp-hazirla').innerHTML = `${PAYLAS_IKON} Hazırla ve paylaş`;
  };
  const gonder = async () => {
    const baslik = afisler.length > 1 ? `${afisler.length} afiş` : afisAdi(afisler[0]);
    try {
      if (navigator.canShare?.({ files: dosyalar })) { await navigator.share({ files: dosyalar, title: baslik }); return; }
    } catch (e) {
      if (e.name === 'AbortError') return;
      if (e.name === 'NotAllowedError') { bildir('Dosyalar hazır · Paylaş’a dokunun'); return; }
    }
    // Paylaşım menüsü olmayan cihaz (masaüstü): dosyalar tek tek indirilir
    for (const f of dosyalar) { const u = URL.createObjectURL(f), l = document.createElement('a'); l.href = u; l.download = f.name; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); await new Promise(r => setTimeout(r, 350)); }
    bildir(`${dosyalar.length} dosya indirildi`);
  };
  $('#tp-hazirla').onclick = async () => {
    const btn = $('#tp-hazirla');
    if (dosyalar) return gonder();
    btn.disabled = true; const il = $('#tp-ilerleme'); il.hidden = false;
    try {
      const adlar = new Map(), benzersiz = ad => { const n = (adlar.get(ad) || 0) + 1; adlar.set(ad, n); return n > 1 ? `${ad}_${n}` : ad; };
      const sonuc = [], sayfalar = [];
      for (let i = 0; i < afisler.length; i++) {
        const a = afisler[i], cv = document.createElement('canvas');
        if (bicim === 'tek') { await ciz({ ...a, boyut: 'A4', baski: 'tek' }, cv, 0.75); sayfalar.push(await sayfaJpeg(cv)); }
        else {
          const o = await ciz({ ...a, baski: 'tek' }, cv, 1), ad = benzersiz(afisDosyaAdi(a));
          if (bicim === 'pdf') sonuc.push(new File([await canvasPdf(cv, o.mmW / 25.4 * 72, o.mmH / 25.4 * 72)], ad + '.pdf', { type: 'application/pdf' }));
          else sonuc.push(new File([await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.92))], ad + '.jpg', { type: 'image/jpeg' }));
        }
        $('#tp-ilerleme i').style.width = Math.round((i + 1) / afisler.length * 100) + '%';
      }
      if (bicim === 'tek') sonuc.push(new File([jpeglerPdf(sayfalar, 210 / 25.4 * 72, 297 / 25.4 * 72)], `Afisler_${afisler.length}.pdf`, { type: 'application/pdf' }));
      dosyalar = sonuc;
      btn.innerHTML = `${PAYLAS_IKON} Paylaş · ${dosyalar.length} dosya`; btn.disabled = false;
      // Hazırlık uzun sürdüyse iPhone dokunuşu "eskimiş" sayar; o zaman kullanıcı Paylaş'a bir kez daha dokunur
      if (navigator.userActivation?.isActive) gonder(); else bildir('Dosyalar hazır · Paylaş’a dokunun');
    } catch (e) { console.error(e); btn.disabled = false; bildir('Dosyalar hazırlanamadı'); }
  };
}
let araT;
function temizle(g) { const y = g.cloneNode(false); g.replaceWith(y); return y; }
const TOPLU_IKON = '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="11" height="14"/><path d="M8 21h12V7"/></svg>';
const BOYUT_AD = { HIKAYE: 'Hikâye', EKRAN: 'Ekran', POSET: 'Kartvizit' };
const afisDosyaAdi = a => `${(TUR_AD[a.tur] || 'Afis')}_${a.tur === 'duyuru' ? afisAdi(a) : a.urun || 'afis'}`.replace(/[^\wçğıöşüÇĞİÖŞÜ+%]+/g, '_').slice(0, 50) + '_' + a.boyut;
const afisAdi = a => a.tur === 'duyuru' ? (DUYURU_SABLON[a.duyuruSablon]?.ad || 'Duyuru') + (a.tarih ? ' · ' + new Date(a.tarih + 'T12:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }) : '') : (a.urun || 'Adsız afiş');

/** Arşivde küçük önizlemeler: görünür oldukça sırayla çizilir */
const kucukOnbellek = new Map();
function kucukResimler(g) {
  const kuyruk = [];
  let calisiyor = false;
  const isle = async () => {
    if (calisiyor) return; calisiyor = true;
    while (kuyruk.length) {
      const cv = kuyruk.shift(), a = db().afisler.find(x => x.id === cv.dataset.kucuk); if (!a || !cv.isConnected) continue;
      const anahtar = a.id + ':' + (a.guncel || 0), hazirR = kucukOnbellek.get(anahtar);
      if (hazirR) { cv.width = hazirR.width; cv.height = hazirR.height; cv.getContext('2d').drawImage(hazirR, 0, 0); continue; }
      try { await ciz(a, cv, 0.07); const k = document.createElement('canvas'); k.width = cv.width; k.height = cv.height; k.getContext('2d').drawImage(cv, 0, 0); kucukOnbellek.set(anahtar, k); } catch {}
    }
    calisiyor = false;
  };
  const gozcu = 'IntersectionObserver' in window ? new IntersectionObserver(l => { for (const e of l) if (e.isIntersecting) { gozcu.unobserve(e.target); kuyruk.push(e.target); } isle(); }, { rootMargin: '200px' }) : null;
  $$('[data-kucuk]', g).forEach(cv => gozcu ? gozcu.observe(cv) : kuyruk.push(cv));
  if (!gozcu) isle();
}

/** Kampanya maddelerinden taslak afişler (aynı kampanyanın aynı ürünü varsa günceller). id listesi döner. */
export function kampanyaAfisleri(c, maddeler) {
  const d = db(), idler = [], simdi = Date.now();
  maddeler.forEach((m, i) => {
    const tur = m.tur && TURLER[m.tur] ? m.tur : 'ozel';
    const alan = { tur, urun: m.ad, bas: c.bas || '', bit: c.bit || '', kampanyaId: c.id, guncel: simdi - i };
    if (['fiyat', 'carpili', 'hediye_fiyat'].includes(tur)) Object.assign(alan, { fiyat: m.fiyat ?? '', eskiFiyat: tur === 'carpili' ? m.eskiFiyat ?? '' : '', birim: m.birim === 'KG' ? 'KG' : '' });
    if (['yuzde', 'money', 'ikinci'].includes(tur)) alan.yuzde = m.yuzde || 25;
    if (['hediye', 'hediye_fiyat', 'al_ode', 'al_iade'].includes(tur)) Object.assign(alan, { x: m.x || 1, y: m.y || 1 });
    if (tur === 'ozel') Object.assign(alan, { vurgu: 'KAMPANYALI ÜRÜN', vurguAlt: '' });
    const var_ = d.afisler.find(a => a.kampanyaId === c.id && (a.urun || '').trim() === m.ad.trim());
    if (var_) { Object.assign(var_, alan); idler.push(var_.id); }
    else { const a = yeniAfis(alan); Object.assign(a, alan); d.afisler.push(a); idler.push(a.id); }
  });
  kaydet(true);
  return idler;
}

/** Toplu baskı: seçilen afişler tek PDF'te; A4'e 1, 2'li (A5) ya da 4'lü (A6) */
function topluBaski(idler) {
  const d = db(), afisler = idler.map(i => d.afisler.find(a => a.id === i)).filter(Boolean);
  if (!afisler.length) return;
  const ekranlar = afisler.filter(a => a.boyut === 'HIKAYE' || a.boyut === 'EKRAN').length;
  let duzen = afisler.length >= 4 ? 'a6' : afisler.length >= 2 ? 'a5' : 'a4';
  const sayfa = () => Math.ceil(afisler.length / { a4: 1, a5: 2, a6: 4 }[duzen]);
  altSayfa({
    baslik: `Toplu baskı · ${afisler.length} afiş`,
    govde: `<div class="toplu-duzen" id="tb-duzen">
        ${[['a4', 'A4 · tam sayfa', 'Her afiş ayrı A4 sayfa', 1], ['a5', "A4'e 2'li", 'A5 boyutunda, yatay A4', 2], ['a6', "A4'e 4'lü", 'A6 boyutunda, raf ve tezgâh için', 4]].map(([k, ad, alt, n]) => `<button type="button" data-d="${k}" class="${k === duzen ? 'secili' : ''}"><span class="tb-sema n${n}">${'<i></i>'.repeat(n)}</span><b>${ad}</b><small>${alt}</small></button>`).join('')}</div>
      <p class="ipucu" id="tb-ozet"></p>
      ${ekranlar ? `<p class="ipucu">${ekranlar} afiş ekran/hikâye boyutunda; baskıda seçilen kâğıt boyutuna uyarlanır.</p>` : ''}
      <div class="tb-liste">${afisler.map(a => `<span>${esc(afisAdi(a))}</span>`).join('')}</div>
      <div class="tb-ilerleme" id="tb-ilerleme" hidden><i></i></div>`,
    alt: `<button class="btn blok" id="tb-olustur">${IKON.pdf} PDF oluştur</button>`,
  });
  const ozet = () => { $('#tb-ozet').textContent = `${sayfa()} sayfa A4 · kesim çizgileri kesikli gri`; };
  ozet();
  $('#tb-duzen').onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; duzen = b.dataset.d; $$('#tb-duzen [data-d]').forEach(x => x.classList.toggle('secili', x === b)); ozet(); };
  let hazirPdf = null;
  $('#tb-olustur').onclick = async () => {
    const btn = $('#tb-olustur'), ad = `Afisler_${afisler.length}_${duzen.toUpperCase()}.pdf`;
    if (hazirPdf) return dosyaPaylas(hazirPdf, ad, 'Afişler');
    btn.disabled = true; const il = $('#tb-ilerleme'); il.hidden = false;
    try {
      const boy = { a4: 'A4', a5: 'A5', a6: 'A6' }[duzen], n = { a4: 1, a5: 2, a6: 4 }[duzen];
      const sayfalar = [], o = 0.75; // 150 dpi: baskı için yeterli, telefonda hafif
      let sayfaCv = null, c = null, tw = 0, th = 0;
      for (let i = 0; i < afisler.length; i++) {
        const tek = document.createElement('canvas');
        await ciz({ ...afisler[i], boyut: boy, baski: 'tek' }, tek, o);
        if (n === 1) { sayfalar.push(await sayfaJpeg(tek)); }
        else {
          if (i % n === 0) {
            tw = tek.width; th = tek.height;
            sayfaCv = document.createElement('canvas'); sayfaCv.width = tw * 2; sayfaCv.height = n === 2 ? th : th * 2;
            c = sayfaCv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, sayfaCv.width, sayfaCv.height);
          }
          const k = i % n; c.drawImage(tek, (k % 2) * tw, Math.floor(k / 2) * th, tw, th);
          if (k === n - 1 || i === afisler.length - 1) {
            c.strokeStyle = '#C7C8CB'; c.setLineDash([12, 12]); c.lineWidth = 2;
            c.beginPath(); c.moveTo(tw, 0); c.lineTo(tw, sayfaCv.height); if (n === 4) { c.moveTo(0, th); c.lineTo(sayfaCv.width, th); } c.stroke();
            sayfalar.push(await sayfaJpeg(sayfaCv));
          }
        }
        $('#tb-ilerleme i').style.width = Math.round((i + 1) / afisler.length * 100) + '%';
      }
      const [wPt, hPt] = duzen === 'a5' ? [297 / 25.4 * 72, 210 / 25.4 * 72] : [210 / 25.4 * 72, 297 / 25.4 * 72];
      hazirPdf = jpeglerPdf(sayfalar, wPt, hPt);
      btn.innerHTML = `${IKON.paylas} Paylaş / yazdır`; btn.disabled = false;
      if (navigator.userActivation?.isActive) dosyaPaylas(hazirPdf, ad, 'Afişler').catch(() => {}); else bildir('PDF hazır · Paylaş’a dokunun');
    } catch (e) { console.error(e); btn.disabled = false; bildir('PDF oluşturulamadı'); }
  };
}

function ornekVurgu(t) {
  if (t === 'duyuru') return DUYURU_IKON;
  if (t === 'poset') return '<svg viewBox="0 0 24 24" style="width:30px;height:30px;stroke-width:1.8"><rect x="3" y="6" width="18" height="14" rx="1"/><path d="M9 4v4M15 4v4M7 13h10M7 16h7"/></svg>';
  if (t === 'qr') return '<svg viewBox="0 0 24 24" style="width:30px;height:30px;stroke-width:1.8"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM18 18h3v3h-3zM14 20h2M20 14v2M6 6h1M17 6h1M6 17h1"/></svg>';
  const x = TURLER[t]; if (!x) return '';
  if (t === 'carpili') return '<s style="opacity:.45;font-size:.7em">99</s> 79';
  if (t === 'fiyat') return '79<small style="font-size:.55em">,95₺</small>';
  if (t === 'ozel') return 'Aa';
  if (t === 'hediye_fiyat') return '1+1<small style="font-size:.5em"> 79₺</small>';
  const v = x.kur({ ...x.vars });
  return esc((v.ust ? '2. ' : '') + v.satirlar.join(' '));
}

function yeniAfis(ek = {}) {
  const tur = ek.tur || 'hediye';
  return {
    id: id(), tur, konsept: db().ayar?.sonKonsept || 'klasik', boyut: 'A4', baski: 'tek', marka: 'macrocenter', etiketler: [], urun: '', urunAlt: '', money: false, ingilizce: true, enOzel: '',
    bas: '', bit: '', kosul: '', sezon: false, x: 1, y: 1, yuzde: 25, fiyat: '', eskiFiyat: '', birim: '', vurgu: '', vurguAlt: '', rafFiyat: '', kartMetin: '', kosullar: [],
    // ürün afişi alanları
    sablon: 'fiyat', aciklama: '', mensei: '', gramaj: '', indirim: '', fiyatAlt: '', birimFiyat: '', tarih: '', not: 'Kampanya stoklarla sınırlıdır.',
    ...(TURLER[tur]?.vars || {}), ...(tur === 'qr' ? { ...QR_VARS(), qrKonsept: db().ayar?.sonQrKonsept || 'klasik' } : {}), ...(tur === 'duyuru' ? DUYURU_VARS() : {}), ...(tur === 'poset' ? POSET_VARS_() : {}), ...ek,
  };
}

/** Etiket seçici: hazır etiketler (dokun → seç/kaldır) + özel etiket ekleme */
function etiketHtml(a) {
  const secili = a.etiketler || [];
  const cip = e => `<button type="button" data-etk="${esc(e)}" class="${secili.includes(e) ? 'secili' : ''}">${secili.includes(e) ? '✓ ' : ''}${esc(e)}</button>`;
  const ozel = secili.filter(e => !TUM_HAZIR.includes(e));
  return `<div class="etk-ozet">${secili.length ? `Seçili: <b>${secili.map(esc).join(' · ')}</b>` : 'Etiket seçilmedi. Birden fazla etiket seçebilirsiniz.'}</div>
    ${Object.entries(HAZIR_ETIKET).map(([g, l]) => `<div class="etk-grup">${g}</div><div class="cip-serit sar">${l.map(cip).join('')}</div>`).join('')}
    ${ozel.length ? `<div class="etk-grup">Özel</div><div class="cip-serit sar">${ozel.map(cip).join('')}</div>` : ''}
    <div class="yatay" style="margin-top:10px;gap:8px"><label class="alan" style="flex:1"><span>Özel etiket</span><input id="etk-yeni" placeholder="ör. Kuru yaşlandırılmış" autocomplete="off" enterkeyhint="done"></label>
    <button type="button" class="btn ikincil" id="etk-ekle" style="flex:none;align-self:stretch">Ekle</button></div>`;
}
/** Etiket konsepti: alt bilgi (koşul) çipleri — hazır liste + elle eklenenler, en fazla 3 */
function kosulHtml(a) {
  const secili = a.kosullar || [], hazirL = [...(KOSUL_ONERI[a.tur] || []), ...KOSUL_ONERI.ortak];
  const cip = e => `<button type="button" data-kosul="${esc(e)}" class="${secili.includes(e) ? 'secili' : ''}">${secili.includes(e) ? '✓ ' : ''}${esc(e)}</button>`;
  const ozel = secili.filter(e => !hazirL.includes(e));
  return `<div class="etk-ozet">${secili.length ? `Afişte: <b>${secili.length}/3</b>` : 'Etiketin altında ▲ ile yazılır. En fazla 3.'}</div>
    <div class="cip-serit sar">${[...hazirL, ...ozel].map(cip).join('')}</div>
    <div class="yatay" style="margin-top:10px;gap:8px"><label class="alan" style="flex:1"><span>Özel alt bilgi</span><input id="ksl-yeni" placeholder="ör. Kampanya aynı iki üründe geçerlidir." autocomplete="off" enterkeyhint="done"></label>
    <button type="button" class="btn ikincil" id="ksl-ekle" style="flex:none;align-self:stretch">Ekle</button></div>`;
}
const RAF_TURLERI = ['hediye', 'al_ode', 'al_iade', 'money', 'ikinci', 'yuzde'];
function etiketKonseptHtml(a) {
  const otomatik = kartIcerik({ ...a, kartMetin: '' }, hesap(a));
  return `<div class="tam bolum" style="margin-top:6px"><div class="bolum-baslik"><h2>Etiket</h2><span class="etiket">kırmızı etiket & alt bilgiler</span></div></div>
      ${RAF_TURLERI.includes(a.tur) ? `<div class="tam">${alanH(a, 'rafFiyat', 'Raf fiyatı ₺ (isteğe bağlı · tane fiyatını hesaplar)', 'ör. 89,90', 'sayi')}</div>` : ''}
      ${otomatik || (a.kartMetin || '').trim() ? `<div class="tam">${alanH(a, 'kartMetin', 'Kırmızı etiket (boşsa otomatik)', otomatik ? otomatik[1] : 'ör. 40+ ÇEŞİTTE GEÇERLİ')}</div>` : ''}
      ${a.tur === 'money' ? '<p class="ipucu tam" style="margin:0">Money iade afişinde kırmızı etiket yerine üç adım çizilir: ürünleri alın › Money kartınızı okutun › iade Money kartınıza yüklenir. Raf fiyatı yazarsanız iade ₺ olarak da gösterilir.</p>' : ''}
      ${a.tur === 'al_iade' ? '<p class="ipucu tam" style="margin:0">İade afişinde kırmızı etiket yerine üç adım çizilir: ürünleri alın › Money kartınızı okutun › bedel Money kartınıza yüklenir. Money\'e özel şeridi kendiliğinden eklenir.</p>' : ''}
      <div class="tam" id="ksl-alan">${kosulHtml(a)}</div>`;
}
const alanH = (a, ad, et, ph = '', tip = '', sinif = '') => `<label class="alan ${sinif}" data-alan="${ad}"><span>${et}</span><input name="${ad}" value="${esc(tip === 'sayi' ? girdi(a[ad]) : a[ad] ?? '')}" placeholder="${esc(ph)}" ${tip === 'sayi' ? 'inputmode="decimal"' : ''} ${tip === 'tarih' ? 'type="date"' : ''} autocomplete="off"></label>`;
const secH = (a, ad, et, s, sinif = '') => `<label class="alan ${sinif}"><span>${et}</span><select name="${ad}">${Object.entries(s).map(([k, v]) => `<option value="${k}" ${k === a[ad] ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`;
export const anahtarH = (ad, et, acik, alt = '') => `<label class="anahtar tam"><span>${et}${alt ? `<small>${alt}</small>` : ''}</span><input type="checkbox" name="${ad}" ${acik ? 'checked' : ''}></label>`;

/** Konsept şeridi: her konseptin canlı küçük önizlemesi + adı */
function konseptHtml(a) {
  const L = sablonListe(a), sec = L[a[sablonAnahtar(a)]] ? a[sablonAnahtar(a)] : sablonVars(a);
  return `<div class="konsept-serit ${a.tur === 'poset' ? 'yatay-kc' : ''}" id="konsept-serit">${Object.keys(L).map(k => `<button type="button" data-konsept="${k}" class="${k === sec ? 'secili' : ''}"><span class="kc"><canvas data-kc="${k}"></canvas></span><b>${esc(L[k].ad)}</b></button>`).join('')}<i class="konsept-isaret"></i></div>
    <div class="konsept-alt"><span id="konsept-aciklama">${esc(L[sec].alt)}</span><span>‹ kaydırarak değiştirin ›</span></div>`;
}
function qrFormHtml(a) {
  return `
    <div class="tur-serit">${TUR_SIRA.map(t => `<button type="button" data-tur="${t}" class="${t === a.tur ? 'secili' : ''}">${esc(TUR_AD[t])}</button>`).join('')}</div>
    <form id="af" class="izgara" autocomplete="off">
      <div class="tam">${alanH(a, 'urun', 'Başlık', 'Tıkla Gel Al')}</div>
      <div class="tam">${alanH(a, 'urunAlt', 'Alt satır', "Macro Online'dan sipariş verin, mağazadan teslim alın.")}</div>
      <div class="tam">${alanH(a, 'magaza', 'Mağaza adı (afişte ve açılan sayfada)', 'Bornova Macrocenter')}</div>
      <div class="tam bolum" style="margin-top:6px"><div class="bolum-baslik"><h2>QR bağlantısı</h2><span class="etiket">okutunca açılır</span></div></div>
      <div class="tam">${alanH(a, 'qrLink', 'Bağlantı (boşsa karşılama sayfası)', qrAdres({ ...a, qrLink: '' }))}</div>
      <p class="ipucu tam" style="margin:0">Okutan müşteriye büyük düğmelerle "Uygulamayı aç" ya da "App Store / Google Play'den indir" seçeneği ve Tıkla Gel Al'da mağazayı seçme tarifi gösterilir.
        <a href="${esc(qrAdres(a))}" target="_blank" rel="noopener" id="qr-sayfa" style="color:var(--siyah)">Sayfayı aç</a></p>
      <div class="tam"><button type="button" class="btn ikincil" id="qr-png" style="width:100%">Yalnızca QR kod · PNG</button>
        <p class="ipucu" style="margin:6px 0 0">Başka tasarımlara koymak ya da ayrı basmak için: beyaz zeminli, yüksek çözünürlüklü kare QR.</p></div>
      ${anahtarH('ingilizce', 'İngilizce satır', a.ingilizce !== false, 'Scan to order online and pick up in store')}
      <div class="tam bolum" style="margin-top:6px"><div class="bolum-baslik"><h2>Baskı</h2><span class="etiket">boyut & yerleşim</span></div></div>
      ${secH(a, 'boyut', 'Boyut', { A3: 'A3 (büyük)', A4: 'A4', A5: 'A5', A6: 'A6' })}
      ${secH(a, 'baski', 'Sayfa', { tek: 'Tek afiş', coklu: a.boyut === 'A6' ? "A4'e 4'lü" : a.boyut === 'A5' ? "A4'e 2'li" : 'Tek afiş' })}
    </form>`;
}
function duyuruFormHtml(a) {
  const ds = DUYURU_SABLON[a.duyuruSablon] ? a.duyuruSablon : 'envanter', al = DUYURU_SABLON[ds].alanlar;
  const v = duyuruMetni(a);
  const NEDEN = { erken: ['Neden (isteğe bağlı)', 'ör. yılbaşı'], gec: ['Neden (isteğe bağlı)', 'ör. sayım'], saatler: ['Özel gün', 'ör. Kurban Bayramı'], tadilat: ['Çalışmanın yeri', 'ör. şarküteri reyonumuzda'] }[ds] || ['Neden', ''];
  const zaman = { tarih: ['Tarih', 'date'], tarih2: [ds === 'envanter' ? 'Açılış tarihi (ertesi gün açılıyorsa)' : 'Bitiş tarihi', 'date'], saat1: [ds === 'envanter' ? 'Kapanış saati' : ds === 'gec' ? 'Açılış saati' : ds === 'erken' ? 'Kapanış saati' : 'Saat', 'time'], saat2: [ds === 'envanter' ? 'Açılış saati (isteğe bağlı)' : 'Bitiş saati', 'time'] };
  return `
    <div class="tur-serit">${TUR_SIRA.map(t => `<button type="button" data-tur="${t}" class="${t === a.tur ? 'secili' : ''}">${esc(TUR_AD[t])}</button>`).join('')}</div>
    <form id="af" class="izgara" autocomplete="off">
      <div class="tam duyuru-sablon">${Object.entries(DUYURU_SABLON).map(([k, x]) => `<label class="${k === ds ? 'secili' : ''}"><input type="radio" name="duyuruSablon" value="${k}" ${k === ds ? 'checked' : ''}>${esc(x.ad)}</label>`).join('')}</div>
      ${al.filter(x => zaman[x]).map(x => `<label class="alan"><span>${zaman[x][0]}</span><input type="${zaman[x][1]}" name="${x}" value="${esc(a[x] || '')}"></label>`).join('')}
      ${al.includes('neden') ? `<div class="tam">${alanH(a, 'neden', NEDEN[0], NEDEN[1])}</div>` : ''}
      ${al.includes('saatler') ? `<label class="alan tam"><span>Günler ve saatler (her satıra bir gün)</span><textarea name="saatler" rows="4" placeholder="Arife · 08.00 – 14.00&#10;1. gün · Kapalı&#10;2. gün · 10.00 – 22.00">${esc(a.saatler || '')}</textarea></label>` : ''}
      <div class="tam bolum" style="margin-top:6px"><div class="bolum-baslik"><h2>Metin</h2><span class="etiket">${a.metinElle || ds === 'genel' ? 'elle düzenlendi' : 'otomatik · dokunup düzenleyin'}</span></div></div>
      <div class="tam">${alanH(a, 'urun', 'Hitap', 'Sevgili misafirlerimiz,')}</div>
      <label class="alan tam"><span>Duyuru metni</span><textarea name="metin" rows="5" placeholder="${ds === 'genel' ? 'Duyurunuzu yazın' : ''}">${esc(a.metinElle || ds === 'genel' ? a.metin : v.tr)}</textarea></label>
      ${a.metinElle && ds !== 'genel' ? `<div class="tam"><button type="button" class="btn hafif" id="dy-yeniden" style="width:100%">Metni şablondan yeniden yaz</button></div>` : ''}
      ${anahtarH('ingilizce', 'İngilizce satır', a.ingilizce !== false, 'Yabancı misafirler için kısa çeviri')}
      ${a.ingilizce !== false ? `<div class="tam">${alanH(a, 'enOzel', 'İngilizce metin (boşsa otomatik)', v.en || 'Dear guests, …')}</div>` : ''}
      <div class="tam bolum" style="margin-top:6px"><div class="bolum-baslik"><h2>İmza & künye</h2><span class="etiket">otomatik</span></div></div>
      <div class="tam">${alanH(a, 'magaza', 'Mağaza adı', 'Bornova Macrocenter')}</div>
      ${alanH(a, 'imza', 'İmza (boşsa "… ailesi")', `${a.magaza || 'Bornova Macrocenter'} ailesi`)}${alanH(a, 'etiketUst', 'Üst etiket', 'DUYURU')}
      <div class="tam bolum" style="margin-top:6px"><div class="bolum-baslik"><h2>Boyut</h2><span class="etiket">baskı & ekran</span></div></div>
      ${secH(a, 'boyut', 'Boyut', { A4: 'A4 · kapı / pano', A3: 'A3 · büyük', A5: 'A5 · kasa', HIKAYE: 'Hikâye · 1080×1920', EKRAN: 'Yatay ekran · 1920×1080' }, 'tam')}
    </form>`;
}
function posetSatirHtml(s, i) {
  const g = gectiMi(s), elle = s.gecti === true || s.gecti === false ? ' data-elle="1"' : '';
  return `<div class="ps-satir ${g ? 'gecti' : ''}" data-i="${i}"><div class="ps-ust"><textarea data-s="ad" rows="1" placeholder="Ürün / kampanya adı · Enter ile alt satır" autocomplete="off">${esc(s.ad || '')}</textarea><button type="button" class="ikon-btn" data-ps-sil="${i}" aria-label="Satırı sil">${IKON.sil}</button></div>
    <div class="ps-alt"><input data-s="tarih" value="${esc(s.tarih || '')}" placeholder="15 – 21 Ara" autocomplete="off">
    <label class="ps-money ${s.money ? 'secili' : ''}"><input type="checkbox" data-s="money" ${s.money ? 'checked' : ''}>Money</label>
    <label class="ps-money ps-gecti ${g ? 'secili' : ''}" title="Tarihi geçen kampanya gri ve üstü çizili basılır"><input type="checkbox" data-s="gecti" ${g ? 'checked' : ''}${elle}>Geçti</label></div>
    <textarea data-s="metin" rows="1" placeholder="Kampanya (ör. 2 al 1 Money iade) · Enter ile alt satır" autocomplete="off">${esc(s.metin || '')}</textarea></div>`;
}
function posetBilgi(a) {
  const O = posetOlcu(a), sut = Math.floor(190 / 85), sat = Math.floor(277 / O.h);
  return `85 × ${O.h.toFixed(1).replace('.', ',')} mm · A4'e <b>${sut * sat} kart</b> (${sut} × ${sat})`;
}
function posetFormHtml(a) {
  return `
    <div class="tur-serit">${TUR_SIRA.map(t => `<button type="button" data-tur="${t}" class="${t === a.tur ? 'secili' : ''}">${esc(TUR_AD[t])}</button>`).join('')}</div>
    <form id="af" class="izgara" autocomplete="off">
      <div class="tam"><div class="etk-grup" style="margin-top:0">Hazır şablon</div><div class="cip-serit sar" id="ps-sablon">${Object.entries(POSET_SABLON).map(([k, x]) => `<button type="button" data-ps-sablon="${k}">${esc(x.ad)}</button>`).join('')}</div></div>
      <p class="ipucu tam" id="ps-bilgi" style="margin:0">${posetBilgi(a)}</p>
      <div class="tam bolum" style="margin-top:6px"><div class="bolum-baslik"><h2>Fotoğraf</h2><span class="etiket">isteğe bağlı · kartın üstünde bant</span></div></div>
      <div class="tam yatay" style="gap:8px"><label class="btn ikincil" style="position:relative;flex:1">${IKON.arti} ${a.foto ? 'Fotoğrafı değiştir' : 'Fotoğraf seç'}<input type="file" accept="image/*" id="af-foto" style="position:absolute;inset:0;opacity:0"></label>
        ${a.foto ? '<button type="button" class="btn ikincil" id="af-foto-sil" style="flex:none">Kaldır</button>' : ''}</div>
      ${a.foto ? `<label class="alan tam"><span>Fotoğraf konumu · yukarı ↔ aşağı</span><input type="range" name="fotoY" min="0" max="100" value="${a.fotoY ?? 50}"></label>` : ''}
      <label class="alan tam"><span>Başlık</span><textarea name="urun" rows="2">${esc(a.urun || '')}</textarea></label>
      <div class="tam">${alanH(a, 'ustNot', 'Not (gri, başlığın altında · boş bırakılabilir)', 'ör. Hindilerimiz soslanarak hazırlanır.')}</div>
      <div class="tam bolum" style="margin-top:6px"><div class="bolum-baslik"><h2>Kampanyalar</h2><span class="etiket" id="ps-say">${(a.satirlar || []).length} satır · kart uzar</span></div></div>
      <div class="tam ps-liste" id="ps-liste">${(a.satirlar || []).map(posetSatirHtml).join('')}</div>
      <div class="tam yatay" style="gap:8px"><button type="button" class="btn ikincil" id="ps-ekle" style="flex:1">${IKON.arti} Ekle</button><button type="button" class="btn ikincil" id="ps-doldur" style="flex:1">Kampanyalardan doldur</button></div>
      <div class="tam">${alanH(a, 'altNot', 'Alt not (gri)', 'Sizin için özenle seçtik, yine bekleriz.')}</div>
      <div class="tam bolum" style="margin-top:6px"><div class="bolum-baslik"><h2>Künye</h2><span class="etiket">kartın sağ altı</span></div></div>
      <div class="tam">${alanH(a, 'magaza', 'Mağaza adı', 'Bornova Macrocenter')}</div>
      <div class="tam">${alanH(a, 'adres', 'Adres', 'Evka 3 Mah., 113 Sk., No: 56/A, Bornova/İzmir')}</div>
      <div class="tam">${alanH(a, 'telefon', 'Telefon', '+90 538 231 4548')}</div>
      <p class="ipucu tam" style="margin:0">PDF kartları A4'e en verimli dizilimle ve kesim izleriyle basar; %100 ölçekle yazdırın. JPG tek karttır.</p>
    </form>`;
}
function formHtml(a) {
  if (a.tur === 'poset') return posetFormHtml(a);
  if (a.tur === 'qr') return qrFormHtml(a);
  if (a.tur === 'duyuru') return duyuruFormHtml(a);
  const k = a.tur === 'urun';
  const turAlan = {
    x: alanH(a, 'x', a.tur.startsWith('hediye') ? 'Al (ilk sayı)' : 'Al', '2', 'sayi'),
    y: alanH(a, 'y', a.tur.startsWith('hediye') ? 'Hediye' : a.tur === 'al_iade' ? 'İade' : 'Öde', '1', 'sayi'),
    yuzde: alanH(a, 'yuzde', a.tur === 'money' ? 'Money iade %' : 'İndirim %', '25', 'sayi'),
    eskiFiyat: alanH(a, 'eskiFiyat', 'Eski fiyat ₺ (çizili)', '2.899,95', 'sayi'),
    fiyat: alanH(a, 'fiyat', a.tur === 'hediye_fiyat' ? '1 adet fiyatı ₺' : 'Fiyat ₺', '2.599,95', 'sayi'),
    birim: alanH(a, 'birim', 'Birim', 'KG / AD (boş bırakılabilir)'),
    vurgu: alanH(a, 'vurgu', 'Vurgu metni', 'ör. SEÇİLİ ÜRÜNLERDE', '', 'tam'),
    vurguAlt: alanH(a, 'vurguAlt', 'Alt kelime', 'ör. %30 İNDİRİM', '', 'tam'),
  };
  return `
    <div class="tur-serit">${TUR_SIRA.map(t => `<button type="button" data-tur="${t}" class="${t === (a.tur || 'urun') ? 'secili' : ''}">${esc(TUR_AD[t])}</button>`).join('')}</div>
    <form id="af" class="izgara" autocomplete="off">
      ${!k && a.konsept === 'foto' ? `<div class="tam bolum" style="margin-top:0"><div class="bolum-baslik"><h2>Fotoğraf</h2><span class="etiket">yalnızca bu telefonda saklanır</span></div></div>
        <div class="tam yatay" style="gap:8px"><label class="btn ikincil" style="position:relative;flex:1">${IKON.arti} ${a.foto ? 'Fotoğrafı değiştir' : 'Fotoğraf seç'}<input type="file" accept="image/*" id="af-foto" style="position:absolute;inset:0;opacity:0"></label>
        ${a.foto ? '<button type="button" class="btn ikincil" id="af-foto-sil" style="flex:none">Kaldır</button>' : ''}</div>
        ${a.foto ? `<label class="alan tam"><span>Fotoğraf konumu · yukarı ↔ aşağı</span><input type="range" name="fotoY" min="0" max="100" value="${a.fotoY ?? 50}"></label>` : ''}` : ''}
      ${k ? '' : (TURLER[a.tur]?.alan || []).map(x => turAlan[x]).join('')}
      <div class="tam">${alanH(a, 'urun', k ? 'Ürün adı' : 'Ürün / kategori', 'ör. Evcil hayvan mama ve aksesuarlar')}</div>
      ${k ? '' : `<div class="tam">${alanH(a, 'urunAlt', 'Alt satır (gramaj, menşei…)', 'ör. 5×20 g · İtalya')}</div>`}
      ${!k && a.konsept === 'etiket' ? etiketKonseptHtml(a) : ''}
      ${k ? `${secH(a, 'sablon', 'Şablon', { fiyat: 'Fiyat', indirim: 'İndirim' })}${alanH(a, 'tarih', 'Tarih yazısı', 'ör. 10-15 Aralık')}
        <div class="tam">${alanH(a, 'aciklama', 'Açıklama', 'Kısa bir cümle')}</div>
        ${alanH(a, 'mensei', 'Menşei çipi', 'ör. Fransa')}${alanH(a, 'gramaj', 'Gramaj çipi', 'ör. 370 g')}
        ${alanH(a, 'fiyat', 'Fiyat ₺', '189,95', 'sayi')}${alanH(a, 'eskiFiyat', 'Eski fiyat ₺', 'isteğe bağlı', 'sayi')}
        ${alanH(a, 'indirim', 'İndirim %', 'ör. 25', 'sayi')}${alanH(a, 'fiyatAlt', 'Fiyat altı', 'ör. Adet / KG')}
        ${alanH(a, 'vurgu', 'Kampanya metni (kutuda)', 'ör. 1+1')}${alanH(a, 'vurguAlt', 'Altı', 'ör. HEDİYE')}
        <div class="tam">${alanH(a, 'birimFiyat', 'Birim fiyat', 'ör. Birim fiyat: 513,38 ₺/kg')}</div>
        <div class="tam">${alanH(a, 'not', 'Yasal not', '')}</div>` : ''}
      <div class="tam bolum" style="margin-top:14px"><div class="bolum-baslik"><h2>Etiketler</h2><span class="etiket">üstte görünür</span></div></div>
      <div class="tam">${secH(a, 'marka', 'Alt marka', MARKA)}</div>
      <div class="tam" id="etk-alan">${etiketHtml(a)}</div>
      ${k ? '' : `${a.tur === 'money' ? '' : anahtarH('money', "Money'e özel", a.money, 'Kırmızı Money etiketi ve Money kart koşulu')}
      <div class="tam bolum" style="margin-top:6px"><div class="bolum-baslik"><h2>Tarih & koşul</h2><span class="etiket">otomatik yazılır</span></div></div>
      ${alanH(a, 'bas', 'Başlangıç', '', 'tarih')}${alanH(a, 'bit', 'Bitiş', '', 'tarih')}
      <label class="alan tam"><span>Koşul metni (boş bırakılırsa otomatik yazılır)</span><textarea name="kosul" rows="3" placeholder="${esc(kosulMetni({ ...a, kosul: '' }))}">${esc(a.kosul)}</textarea></label>
      ${anahtarH('ingilizce', 'İngilizce satır', a.ingilizce !== false, 'Yabancı müşteriler için sade çeviri')}
      <div class="tam" data-alan="enOzel">${alanH(a, 'enOzel', 'İngilizce metin (boşsa otomatik)', TURLER[a.tur]?.kur({ ...TURLER[a.tur].vars, ...a }).en || 'ör. Special offer')}</div>`}
      <div class="tam bolum" style="margin-top:6px"><div class="bolum-baslik"><h2>QR kod</h2><span class="etiket">isteğe bağlı</span></div></div>
      ${anahtarH('qrGoster', 'QR kod ekle', a.qrGoster, "Sağ altta küçük QR: Macro Online'dan sipariş, mağazadan teslim")}
      ${a.qrGoster ? `<div class="tam">${alanH(a, 'qrLink', 'Bağlantı (boşsa Tıkla Gel Al sayfası)', qrAdres({ ...a, qrLink: '' }))}</div>` : ''}
      <div class="tam bolum" style="margin-top:6px"><div class="bolum-baslik"><h2>Baskı</h2><span class="etiket">boyut & yerleşim</span></div></div>
      ${secH(a, 'boyut', 'Boyut', { A3: 'A3 (büyük)', A4: 'A4', A5: 'A5', A6: 'A6' })}
      ${secH(a, 'baski', 'Sayfa', { tek: 'Tek afiş', coklu: a.boyut === 'A6' ? "A4'e 4'lü" : a.boyut === 'A5' ? "A4'e 2'li" : 'Tek afiş' })}
      ${k || ['klasik', 'cerceve', 'etiket', 'muhur', 'galeri', 'dergi'].includes(a.konsept || 'klasik') ? anahtarH('sezon', 'Yılbaşı dokunuşu', a.sezon, 'Çam yeşili "Yeni Yıl" rozeti') : ''}
    </form>`;
}

let hazir = null; // önceden üretilmiş dosyalar (iPhone paylaşımı için dokunuş anında hazır olmalı)

function editor(a, ek) {
  const yeni = !a;
  a = a ? { ...a } : yeniAfis(ek);
  a.etiketler = etiketler(a); delete a.etiket;
  if (a.tur === 'poset' && !POSET_KONSEPT[a.posetKonsept]) a.posetKonsept = 'duvar';
  if (a.tur === 'poset' && a.telefon === undefined) a.telefon = POSET_VARS_().telefon;
  if (!a.tur) a.tur = 'urun';
  hazir = null;
  altSayfa({
    baslik: yeni ? 'Yeni Afiş' : 'Afiş',
    sagUst: yeni ? '' : `<button class="ikon-btn" id="af-kopya" aria-label="Kopyasını oluştur">${IKON.kopya}</button><button class="ikon-btn" id="af-sil" aria-label="Sil">${IKON.sil}</button>`,
    govde: `<div class="afis-onizleme" id="af-onizleme"><canvas id="af-c"></canvas></div><div id="af-konsept"></div><div id="af-form"></div>`,
    // Paylaşmadan kapatılan afiş de arşivde kalır
    kapaninca: () => { kapali = true; clearTimeout(bekle); clearTimeout(tamBekle); if (kirli && !silindi && (!yeni || Object.keys(a._dokunuldu || {}).length)) { oku(); kaydetA(); bildir('Afiş arşive kaydedildi'); } },
    alt: `<button class="btn ikincil" id="af-jpg">JPG</button><button class="btn ikincil" id="af-pdf">PDF</button><button class="btn ikincil" id="af-ppt">PPT</button><button class="btn" id="af-paylas">${IKON.paylas} Paylaş</button>`,
  });
  const cv = $('#af-c');
  let bekle, tamBekle, kucukBekle;

  // ---- Konsept seçimi: küçük önizlemeler, yumuşak geçiş, önizlemede kaydırma
  const seritVar = () => a.tur && a.tur !== 'urun'; // kampanya konseptleri ya da QR şablonları
  const L = () => sablonListe(a), SIRA = () => Object.keys(L()), ANH = () => sablonAnahtar(a);
  const secili = () => L()[a[ANH()]] ? a[ANH()] : sablonVars(a);
  const konseptCiz = () => {
    const alan = $('#af-konsept');
    alan.innerHTML = seritVar() ? konseptHtml(a) : '';
    if (!seritVar()) return;
    $$('[data-konsept]', alan).forEach(b => b.onclick = () => konseptSec(b.dataset.konsept));
    isaretKoy(false); kucukler();
  };
  const isaretKoy = (anim = true) => {
    const b = $('#konsept-serit .secili'), i = $('#konsept-serit .konsept-isaret');
    if (!b || !i) return;
    if (!anim) i.style.transition = 'none';
    i.style.width = b.offsetWidth - 16 + 'px'; i.style.transform = `translateX(${b.offsetLeft + 8}px)`;
    if (!anim) requestAnimationFrame(() => (i.style.transition = ''));
    b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: anim ? 'smooth' : 'auto' });
  };
  const kucukler = () => {
    clearTimeout(kucukBekle);
    kucukBekle = setTimeout(async () => {
      for (const k of SIRA()) { const c = $(`[data-kc="${k}"]`); if (c) await ciz({ ...a, [ANH()]: k, boyut: 'A4' }, c, 0.075); }
    }, 350);
  };
  const gecis = yon => { // eski görüntü kayarak solar, yenisi hafifçe belirir
    const kap = $('#af-onizleme'), es = document.createElement('canvas');
    es.width = cv.width; es.height = cv.height; es.getContext('2d').drawImage(cv, 0, 0);
    es.className = 'af-gecis';
    Object.assign(es.style, { left: cv.offsetLeft + 'px', top: cv.offsetTop + 'px', width: cv.offsetWidth + 'px', height: cv.offsetHeight + 'px' });
    kap.append(es);
    return () => {
      requestAnimationFrame(() => { es.style.transform = `translateX(${yon * -40}px) scale(.96)`; es.style.opacity = '0'; });
      cv.animate([{ opacity: 0, transform: `translateX(${yon * 40}px) scale(.98)` }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
      setTimeout(() => es.remove(), 450);
    };
  };
  async function konseptSec(k) {
    if (!L()[k] || k === secili()) return;
    oku();
    const yon = SIRA().indexOf(k) > SIRA().indexOf(secili()) ? 1 : -1;
    a[ANH()] = k; (db().ayar ??= {})[sonAyar(a)] = k;
    $$('#konsept-serit [data-konsept]').forEach(b => b.classList.toggle('secili', b.dataset.konsept === k));
    $('#konsept-aciklama').textContent = L()[k].alt;
    isaretKoy();
    const bitir = gecis(yon);
    await ciz(a, cv, 0.45); bitir();
    formCiz(); kaydetA(); hazir = null; surum++; clearTimeout(tamBekle); tamBekle = setTimeout(() => hazirla().catch(() => {}), 900);
  }
  { // önizlemeyi sağa-sola kaydırınca konsept değişir
    let x0 = null, y0 = 0;
    const kap = $('#af-onizleme');
    kap.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    kap.addEventListener('touchend', e => {
      if (x0 === null || !seritVar()) return;
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
      if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      const i = SIRA().indexOf(secili()) + (dx < 0 ? 1 : -1);
      if (i >= 0 && i < SIRA().length) konseptSec(SIRA()[i]);
    });
  }

  const formCiz = () => {
    $('#af-form').innerHTML = formHtml(a);
    const f = $('#af');
    f.addEventListener('input', degis); f.addEventListener('change', degis);
    $$('[data-tur]').forEach(b => b.onclick = () => {
      const t = b.dataset.tur; if (t === a.tur) return;
      oku(); a.tur = t;
      for (const [k, v] of Object.entries(TURLER[t]?.vars || {})) if (!a._dokunuldu?.[k]) a[k] = v;
      if (t === 'qr') Object.assign(a, QR_VARS(), a.qrKonsept ? {} : { qrKonsept: db().ayar?.sonQrKonsept || 'klasik' });
      if (t === 'duyuru' && !a.duyuruSablon) Object.assign(a, DUYURU_VARS());
      if (t === 'poset') { const v = POSET_VARS_(); for (const k of ['ustNot', 'altNot', 'adres', 'telefon', 'posetKonsept', 'satirlar']) if (a[k] === undefined) a[k] = v[k]; if (!a._dokunuldu?.urun || !a.urun) a.urun = v.urun; a.boyut = 'POSET'; }
      if (t !== 'poset' && a.boyut === 'POSET') a.boyut = 'A4';
      if (t !== 'duyuru' && ['HIKAYE', 'EKRAN'].includes(a.boyut)) a.boyut = 'A4';
      formCiz(); konseptCiz(); yenile();
      b.scrollIntoView({ inline: 'center', behavior: 'smooth', block: 'nearest' });
    });
    etiketBagla(); kosulBagla(); posetBagla();
    $('#af-foto')?.addEventListener('change', async e => {
      const d = e.target.files[0]; if (!d) return;
      try { bildir('Fotoğraf hazırlanıyor…'); oku(); a.foto = await fotoKaydet(d, a.id); a.fotoY = 50; formCiz(); yenile(); }
      catch { bildir('Fotoğraf okunamadı. Başka bir fotoğraf deneyin.'); }
    });
    $('#af-foto-sil')?.addEventListener('click', () => { oku(); a.foto = ''; formCiz(); yenile(); });
    $('#dy-yeniden')?.addEventListener('click', () => { oku(); a.metinElle = false; a.metin = ''; formCiz(); yenile(); });
    $('.tur-serit .secili')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  };
  function posetBagla() {
    const L = $('#ps-liste'); if (!L) return;
    $('#ps-sablon').onclick = e => {
      const b = e.target.closest('[data-ps-sablon]'); if (!b) return;
      oku(); const x = POSET_SABLON[b.dataset.psSablon].alan;
      Object.assign(a, JSON.parse(JSON.stringify(x)));
      formCiz(); yenile(); bildir(x.satirlar && !a.foto ? 'Şablon dolduruldu · üstteki fotoğrafı seçin' : 'Şablon dolduruldu');
    };
    const yeniden = () => { L.innerHTML = a.satirlar.map(posetSatirHtml).join(''); $('#ps-say').textContent = `${a.satirlar.length} satır · kart uzar`; requestAnimationFrame(() => $$('#ps-liste textarea').forEach(boy)); yenile(); };
    L.onclick = e => { const b = e.target.closest('[data-ps-sil]'); if (!b) return; oku(); a.satirlar.splice(+b.dataset.psSil, 1); yeniden(); };
    L.onchange = e => {
      const k = e.target.dataset.s;
      if (k === 'money' || k === 'gecti') e.target.closest('label').classList.toggle('secili', e.target.checked);
      if (k === 'gecti') { e.target.dataset.elle = '1'; e.target.closest('.ps-satir').classList.toggle('gecti', e.target.checked); }
    };
    const boy = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
    L.addEventListener('input', e => { if (e.target.tagName === 'TEXTAREA') boy(e.target); });
    requestAnimationFrame(() => $$('#ps-liste textarea').forEach(boy));
    $('#ps-ekle').onclick = () => { oku(); a.satirlar.push({ ad: '', tarih: '', metin: '', money: false }); yeniden(); $$('#ps-liste [data-s="ad"]').at(-1)?.focus(); };
    $('#ps-doldur').onclick = () => {
      const AYK = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
      const g = t => { if (!t) return ''; const d = new Date(t + 'T12:00'); return `${d.getDate()} ${AYK[d.getMonth()]}`; };
      const ar = c => c.bas && c.bit ? (c.bas.slice(0, 7) === c.bit.slice(0, 7) ? `${+c.bas.slice(8)} – ${g(c.bit)}` : `${g(c.bas)} – ${g(c.bit)}`) : g(c.bit || c.bas);
      const kl = db().kampanyalar.filter(c => kampanyaDurum(c) !== 'bitti').sort((x, y) => (x.bas || '').localeCompare(y.bas || ''));
      const yeni = kl.flatMap(c => (c.maddeler || []).length ? c.maddeler.map(m => ({ ad: m.ad, tarih: ar(c), metin: maddeOzet(m) || '', money: m.tur === 'money' || /money/i.test(`${c.ad} ${m.ad}`) })) : [{ ad: c.ad, tarih: ar(c), metin: '', money: /money/i.test(c.ad || '') }]).filter(x => x.ad);
      if (!yeni.length) { bildir('Aktif ya da yaklaşan kampanya yok'); return; }
      oku(); a.satirlar = yeni; yeniden(); bildir(`${yeni.length} kampanya eklendi · istemediğinizi silin`);
    };
  }
  function etiketBagla() {
    const alanE = $('#etk-alan');
    if (!alanE) return;
    const yeniden = () => { alanE.innerHTML = etiketHtml(a); etiketBagla(); yenile(); };
    $$('[data-etk]', alanE).forEach(b => b.onclick = () => {
      const e = b.dataset.etk, l = a.etiketler ||= [];
      a.etiketler = l.includes(e) ? l.filter(x => x !== e) : [...l, e];
      yeniden();
    });
    const ekle = () => {
      const t = $('#etk-yeni').value.trim(); if (!t) return;
      if (!(a.etiketler ||= []).includes(t)) a.etiketler.push(t);
      yeniden();
    };
    $('#etk-ekle').onclick = ekle;
    $('#etk-yeni').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); ekle(); } };
  }
  function kosulBagla() {
    const alanK = $('#ksl-alan');
    if (!alanK) return;
    const yeniden = () => { alanK.innerHTML = kosulHtml(a); kosulBagla(); yenile(); };
    $$('[data-kosul]', alanK).forEach(b => b.onclick = () => {
      const e = b.dataset.kosul, l = a.kosullar ||= [];
      if (l.includes(e)) a.kosullar = l.filter(x => x !== e);
      else if (l.length >= 3) { bildir('En fazla 3 alt bilgi eklenebilir.'); return; }
      else a.kosullar = [...l, e];
      yeniden();
    });
    const ekle = () => {
      const t = $('#ksl-yeni').value.trim(); if (!t) return;
      const l = a.kosullar ||= [];
      if (!l.includes(t)) { if (l.length >= 3) { bildir('En fazla 3 alt bilgi eklenebilir.'); return; } l.push(t); }
      yeniden();
    };
    $('#ksl-ekle').onclick = ekle;
    $('#ksl-yeni').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); ekle(); } };
  }
  const oku = () => {
    for (const el of $('#af').elements) if (el.name) {
      if (el.type === 'radio') { if (el.checked) a[el.name] = el.value; continue; }
      if (el.name === 'metin' && a.tur === 'duyuru' && !a.metinElle && a.duyuruSablon !== 'genel') continue; // otomatik metin saklanmaz
      a[el.name] = el.type === 'checkbox' ? el.checked : ['fiyat', 'eskiFiyat', 'indirim', 'x', 'y', 'yuzde', 'rafFiyat'].includes(el.name) ? (sayi(el.value) ?? '') : el.type === 'range' ? +el.value : el.value;
    }
    if (a.tur === 'poset' && $('#ps-liste')) {
      a.satirlar = $$('#ps-liste .ps-satir').map(x => ({ ad: $('[data-s=ad]', x).value, tarih: $('[data-s=tarih]', x).value, metin: $('[data-s=metin]', x).value, money: $('[data-s=money]', x).checked, gecti: (g => (g.dataset.elle ? g.checked : undefined))($('[data-s=gecti]', x)) }));
      const b = $('#ps-bilgi'); if (b) b.innerHTML = posetBilgi(a);
    }
    if (a.qrGoster && !a.magaza) a.magaza = db().sablon?.magaza || 'Bornova Macrocenter';
    if (a.tur === 'urun' && !sayi(a.indirim) && sayi(a.fiyat) && sayi(a.eskiFiyat) > sayi(a.fiyat)) a.indirim = Math.round((1 - sayi(a.fiyat) / sayi(a.eskiFiyat)) * 100);
  };
  const degis = e => {
    if (e?.target?.name) (a._dokunuldu ??= {})[e.target.name] = true;
    if (a.tur === 'duyuru') {
      const n = e?.target?.name;
      if (n === 'metin' && e.type === 'input') a.metinElle = true;
      if (n === 'duyuruSablon' || n === 'ingilizce') { oku(); if (n === 'duyuruSablon') { a.metinElle = false; a.enOzel = ''; } formCiz(); }
      else if (n && n !== 'metin' && !a.metinElle && a.duyuruSablon !== 'genel') { oku(); const t = $('#af [name=metin]'); if (t) t.value = duyuruMetni(a).tr; const en = $('#af [name=enOzel]'); if (en) en.placeholder = duyuruMetni(a).en; }
    }
    if (e?.target?.name === 'boyut' || e?.target?.name === 'qrGoster') { oku(); formCiz(); }
    yenile();
  };
  let kirli = false, silindi = false, kapali = false, surum = 0;
  const yenile = () => {
    hazir = null; kirli = true; surum++;
    clearTimeout(bekle); clearTimeout(tamBekle);
    bekle = setTimeout(async () => { oku(); const qs = $('#qr-sayfa'); if (qs) { qs.href = qrAdres(a); $('#af [name=qrLink]').placeholder = qrAdres({ ...a, qrLink: '' }); } const k = $('#af [name=kosul]'); if (k) k.placeholder = kosulMetni({ ...a, kosul: '' }); const km = $('#af [name=kartMetin]'); if (km) { const o = kartIcerik({ ...a, kartMetin: '' }, hesap(a)); km.placeholder = o ? o[1] : ''; } await ciz(a, cv, 0.45); kaydetA(); if (seritVar()) kucukler(); }, 120);
    tamBekle = setTimeout(() => hazirla().catch(() => {}), 900);
  };
  const kaydetA = () => {
    if (!a.urun && !a.fiyat && !a.vurgu && a.tur !== 'duyuru') return;
    a.guncel = Date.now();
    const d = db(), i = d.afisler.findIndex(x => x.id === a.id);
    const kayit = { ...a }; delete kayit._dokunuldu;
    if (i >= 0) d.afisler[i] = kayit; else d.afisler.push(kayit);
    kaydet();
  };
  const dosyaAdi = () => afisDosyaAdi(a);

  /** Dosyaları üretir. Bu sırada afiş değiştiyse eski hâli saklanmaz; değişen hâl yeniden hazırlanır. */
  async function hazirla() {
    const s = surum, h = await uret();
    if (kapali) return h; // başka afişin dosyalarına karışmasın
    if (s !== surum) return hazir || hazirla();
    return (hazir = h);
  }
  async function uret() {
    oku();
    const tek = document.createElement('canvas');
    const o = await ciz(a, tek, 1);
    if (a.tur === 'poset') {
      const y = await posetYaprak(a, .75);
      return { pdf: await canvasPdf(y.sayfa, 210 / 25.4 * 72, 297 / 25.4 * 72), jpg: await new Promise(r => tek.toBlob(r, 'image/jpeg', 0.92)), ad: dosyaAdi() + '_' + y.adet + 'li' };
    }
    let sayfa = tek, wPt = o.mmW / 25.4 * 72, hPt = o.mmH / 25.4 * 72;
    if (a.baski === 'coklu' && (a.boyut === 'A5' || a.boyut === 'A6')) {
      // A5 → A4 yatay 2'li, A6 → A4 dikey 4'lü
      const iki = a.boyut === 'A5';
      sayfa = document.createElement('canvas');
      sayfa.width = iki ? tek.width * 2 : tek.width * 2; sayfa.height = iki ? tek.height : tek.height * 2;
      const c = sayfa.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, sayfa.width, sayfa.height);
      const konum = iki ? [[0, 0], [1, 0]] : [[0, 0], [1, 0], [0, 1], [1, 1]];
      for (const [i, j] of konum) c.drawImage(tek, i * tek.width, j * tek.height);
      c.strokeStyle = '#C7C8CB'; c.setLineDash([12, 12]); c.lineWidth = 2;
      c.beginPath(); c.moveTo(tek.width, 0); c.lineTo(tek.width, sayfa.height); if (!iki) { c.moveTo(0, tek.height); c.lineTo(sayfa.width, tek.height); } c.stroke();
      [wPt, hPt] = iki ? [297 / 25.4 * 72, 210 / 25.4 * 72] : [210 / 25.4 * 72, 297 / 25.4 * 72];
    }
    const pdf = await canvasPdf(sayfa, wPt, hPt);
    const jpg = await new Promise(r => tek.toBlob(r, 'image/jpeg', 0.92));
    return { pdf, jpg, ad: dosyaAdi(), ...(a.tur === 'qr' ? { qr: await qrPng(a) } : {}) };
  }
  async function al(tur) {
    if (!hazir) bildir('Hazırlanıyor…');
    const h = hazir || await hazirla();
    if (tur === 'pdf') return dosyaPaylas(h.pdf, h.ad + '.pdf', a.urun);
    if (tur === 'jpg') return dosyaPaylas(h.jpg, h.ad + '.jpg', a.urun);
    if (tur === 'qr') return dosyaPaylas(h.qr || await qrPng(a), h.ad + '-qr.png', 'QR kod');
    if (tur === 'ppt' && a.tur === 'poset') { bildir('Poşet kartı PDF ya da JPG olarak alınır'); return; }
    if (tur === 'ppt') {
      // İlk dokunuşta hazırlanır; iPhone paylaşımı beklemeden sonra açılmazsa ikinci dokunuşta hemen paylaşılır
      if (!h.pptx) {
        bildir('PowerPoint hazırlanıyor…');
        try { h.pptx = await afisPptx(a, a.urun || 'Afiş'); } catch (e) { bildir(e.message); return; }
      }
      return dosyaPaylas(h.pptx, h.ad + '.pptx', a.urun);
    }
    // Paylaş: PDF + JPG birlikte (WhatsApp, Outlook, Mail, AirDrop…)
    const dosyalar = [new File([h.pdf], h.ad + '.pdf', { type: 'application/pdf' }), new File([h.jpg], h.ad + '.jpg', { type: 'image/jpeg' })];
    const tekPdf = [dosyalar[0]];
    try {
      if (navigator.canShare?.({ files: dosyalar })) return await navigator.share({ files: dosyalar, title: a.urun || 'Afiş' });
      if (navigator.canShare?.({ files: tekPdf })) return await navigator.share({ files: tekPdf, title: a.urun || 'Afiş' });
    } catch (e) { if (e.name === 'AbortError') return; }
    bildir('Bu cihaz paylaşımı desteklemiyor; PDF indiriliyor');
    dosyaPaylas(h.pdf, h.ad + '.pdf');
  }

  formCiz(); konseptCiz(); oku(); ciz(a, cv, 0.45); tamBekle = setTimeout(() => hazirla().catch(() => {}), 600);
  if (a.foto) fotoResim(a.foto).then(r => { if (!r) bildir('Fotoğraf bu telefonda açılamadı · "Fotoğrafı değiştir" ile yeniden seçin'); });
  const pptGoster = () => { $('#af-ppt').hidden = a.tur === 'poset'; }; pptGoster(); $('#af-form').addEventListener('click', () => setTimeout(pptGoster, 50));
  $('#af-ppt').onclick = () => { oku(); kaydetA(); al('ppt'); };
  $('#af-pdf').onclick = () => { oku(); kaydetA(); al('pdf'); };
  $('#af-jpg').onclick = () => { oku(); kaydetA(); al('jpg'); };
  $('#af-form').addEventListener('click', e => { if (e.target.closest('#qr-png')) { oku(); kaydetA(); al('qr'); } });
  $('#af-paylas').onclick = () => { oku(); kaydetA(); al('paylas'); };
  $('#af-kopya')?.addEventListener('click', () => {
    oku(); kaydetA(); altKapat();
    setTimeout(() => { const k = { ...a, id: id(), urun: (a.urun || '') + ' (kopya)' }; delete k._dokunuldu; db().afisler.push(k); kaydet(); editor(k); }, 380);
  });
  $('#af-sil')?.addEventListener('click', () => {
    if (!onay('Afiş silinsin mi?')) return;
    silindi = true;
    const d = db(); d.afisler = d.afisler.filter(x => x.id !== a.id); kaydet(); altKapat(); bildir('Afiş silindi');
    if (a.foto && !d.afisler.some(x => x.foto === a.foto)) fotoSil(a.foto).catch(() => {});
  });
  const sayfa = $('#sayfa-alt');
  const gozle = new MutationObserver(() => { if (!sayfa.classList.contains('acik')) { gozle.disconnect(); setTimeout(() => window.MB.yenile('afis'), 300); } });
  gozle.observe(sayfa, { attributes: true, attributeFilter: ['class'] });
}
