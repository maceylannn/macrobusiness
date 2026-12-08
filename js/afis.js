// Afiş ekranı: kampanya & fiyat afişleri, canlı önizleme, PDF / JPG / WhatsApp-Outlook paylaşımı
import { db, kaydet } from './store.js';
import { $, $$, esc, id, sayi, girdi, fiyat as fiyatYaz, altSayfa, altKapat, bildir, dosyaPaylas, IKON, onay } from './util.js';
import { canvasPdf } from './pdf.js';
import { ciz, TURLER, MARKA, BOYUT, KONSEPT, QR_KONSEPT, kosulMetni, tarihAraligi, etiketler, qrAdres, qrPng } from './afis_ciz.js';
import { fotoKaydet, fotoSil } from './foto.js';
import { afisPptx } from './pptx.js';
const KONSEPT_SIRA = Object.keys(KONSEPT);
// QR afişlerinin kendi şablonları var (a.qrKonsept); kampanya konseptleri (a.konsept) etkilenmez
const sablonListe = a => a.tur === 'qr' ? QR_KONSEPT : KONSEPT;
const sablonAnahtar = a => a.tur === 'qr' ? 'qrKonsept' : 'konsept';

const TUR_SIRA = ['hediye', 'al_ode', 'al_iade', 'ikinci', 'yuzde', 'carpili', 'fiyat', 'ozel', 'qr', 'urun'];
const TUR_AD = { ...Object.fromEntries(Object.entries(TURLER).map(([k, v]) => [k, v.ad])), urun: 'Ürün afişi', qr: 'QR · Tıkla Gel Al' };
const QR_VARS = () => ({ urun: 'Tıkla Gel Al', urunAlt: "Macro Online'dan sipariş verin, mağazadan teslim alın.", magaza: db().sablon?.magaza || 'Bornova Macrocenter', qrLink: '', enOzel: '' });
// Hazır etiketler (afişte üstte çip olarak görünür; birden fazlası seçilebilir)
const HAZIR_ETIKET = {
  'Kampanya': ['Yeni', 'Haftanın fırsatı', 'Sınırlı sayıda', "Sadece Macrocenter'da", "Sadece Macro Online'da", 'Çok satan', 'Fiyatı düştü'],
  'Ürün': ['Yerli üretim', 'İthal', 'Organik', 'Glutensiz', 'Vegan', 'Katkısız', 'El yapımı', 'Butik üretim', 'Yöresel lezzet', 'Ödüllü', 'Şefin önerisi'],
  'Tazelik & sezon': ['Taze', 'Günlük taze', 'Fırından taze', 'Mevsiminde', 'Yeni sezon', 'Yılbaşına özel', 'Hediyelik'],
};
const TUM_HAZIR = Object.values(HAZIR_ETIKET).flat();

export function goster(g, param) {
  const d = db();
  const liste = [...d.afisler].sort((x, y) => (y.guncel || 0) - (x.guncel || 0));
  g.innerHTML = `
    <div class="sayfa-baslik"><div><div class="etiket">Kampanya & fiyat</div><h1>Afişler</h1></div></div>
    <div class="tur-izgara">${TUR_SIRA.filter(t => t !== 'urun').map(t => `<button class="tur-kart" data-yeni="${t}"><b>${ornekVurgu(t)}</b><span>${esc(TUR_AD[t])}</span></button>`).join('')}
      <button class="tur-kart" data-yeni="urun"><b>₺</b><span>Ürün afişi</span></button></div>
    <div class="bolum"><div class="bolum-baslik"><h2>Kayıtlı afişler</h2><span class="etiket">${liste.length}</span></div>
    <div class="liste">${liste.map(a => `<button class="kart" data-ac="${a.id}"><div class="govde"><div class="bas">${esc(a.urun || 'Adsız afiş')}</div>
      <div class="alt">${esc(TUR_AD[a.tur || 'urun'] || '')}${a.tur && a.tur !== 'urun' ? ' · ' + (sablonListe(a)[a[sablonAnahtar(a)]] || sablonListe(a).klasik).ad : ''} · ${a.boyut}${a.money ? ' · Money' : ''}${a.bas || a.bit ? ' · ' + tarihAraligi(a.bas, a.bit) : ''}</div></div>${IKON.ok.replace('<svg', '<svg class="ok"')}</button>`).join('')
      || `<div class="bos"><b>Henüz afiş yok</b>Yukarıdan bir kampanya türü seçin.</div>`}</div></div>`;
  $$('[data-ac]', g).forEach(b => b.onclick = () => editor(d.afisler.find(a => a.id === b.dataset.ac)));
  $$('[data-yeni]', g).forEach(b => b.onclick = () => editor(null, { tur: b.dataset.yeni }));
  if (param?.yeniAfis) setTimeout(() => editor(null, { tur: 'hediye', urun: param.yeniAfis.urun, bas: param.yeniAfis.kampanyaBas, bit: param.yeniAfis.kampanyaBit }), 200);
}
function ornekVurgu(t) {
  if (t === 'qr') return '<svg viewBox="0 0 24 24" style="width:30px;height:30px;stroke-width:1.8"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM18 18h3v3h-3zM14 20h2M20 14v2M6 6h1M17 6h1M6 17h1"/></svg>';
  const x = TURLER[t]; if (!x) return '';
  if (t === 'carpili') return '<s style="opacity:.45;font-size:.7em">99</s> 79';
  if (t === 'fiyat') return '79<small style="font-size:.55em">,95₺</small>';
  if (t === 'ozel') return 'Aa';
  const v = x.kur({ ...x.vars });
  return esc((v.ust ? '2. ' : '') + v.satirlar.join(' '));
}

function yeniAfis(ek = {}) {
  const tur = ek.tur || 'hediye';
  return {
    id: id(), tur, konsept: db().ayar?.sonKonsept || 'klasik', boyut: 'A4', baski: 'tek', marka: 'macrocenter', etiketler: [], urun: '', urunAlt: '', money: false, ingilizce: true, enOzel: '',
    bas: '', bit: '', kosul: '', sezon: false, x: 1, y: 1, yuzde: 25, fiyat: '', eskiFiyat: '', birim: '', vurgu: '', vurguAlt: '',
    // ürün afişi alanları
    sablon: 'fiyat', aciklama: '', mensei: '', gramaj: '', indirim: '', fiyatAlt: '', birimFiyat: '', tarih: '', not: 'Kampanya stoklarla sınırlıdır.',
    ...(TURLER[tur]?.vars || {}), ...(tur === 'qr' ? { ...QR_VARS(), qrKonsept: db().ayar?.sonQrKonsept || 'klasik' } : {}), ...ek,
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
const alanH = (a, ad, et, ph = '', tip = '', sinif = '') => `<label class="alan ${sinif}" data-alan="${ad}"><span>${et}</span><input name="${ad}" value="${esc(tip === 'sayi' ? girdi(a[ad]) : a[ad] ?? '')}" placeholder="${esc(ph)}" ${tip === 'sayi' ? 'inputmode="decimal"' : ''} ${tip === 'tarih' ? 'type="date"' : ''} autocomplete="off"></label>`;
const secH = (a, ad, et, s, sinif = '') => `<label class="alan ${sinif}"><span>${et}</span><select name="${ad}">${Object.entries(s).map(([k, v]) => `<option value="${k}" ${k === a[ad] ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`;
const anahtarH = (ad, et, acik, alt = '') => `<label class="anahtar tam"><span>${et}${alt ? `<small>${alt}</small>` : ''}</span><input type="checkbox" name="${ad}" ${acik ? 'checked' : ''}></label>`;

/** Konsept şeridi: her konseptin canlı küçük önizlemesi + adı */
function konseptHtml(a) {
  const L = sablonListe(a), sec = L[a[sablonAnahtar(a)]] ? a[sablonAnahtar(a)] : 'klasik';
  return `<div class="konsept-serit" id="konsept-serit">${Object.keys(L).map(k => `<button type="button" data-konsept="${k}" class="${k === sec ? 'secili' : ''}"><span class="kc"><canvas data-kc="${k}"></canvas></span><b>${esc(L[k].ad)}</b></button>`).join('')}<i class="konsept-isaret"></i></div>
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
function formHtml(a) {
  if (a.tur === 'qr') return qrFormHtml(a);
  const k = a.tur === 'urun';
  const turAlan = {
    x: alanH(a, 'x', a.tur === 'hediye' ? 'Al (ilk sayı)' : 'Al', '2', 'sayi'),
    y: alanH(a, 'y', a.tur === 'hediye' ? 'Hediye' : a.tur === 'al_iade' ? 'İade' : 'Öde', '1', 'sayi'),
    yuzde: alanH(a, 'yuzde', 'İndirim %', '25', 'sayi'),
    eskiFiyat: alanH(a, 'eskiFiyat', 'Eski fiyat ₺ (çizili)', '2.899,95', 'sayi'),
    fiyat: alanH(a, 'fiyat', 'Fiyat ₺', '2.599,95', 'sayi'),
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
      ${k ? '' : `${anahtarH('money', "Money'e özel", a.money, 'Kırmızı Money etiketi ve Money kart koşulu')}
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
      ${k || ['klasik', 'cerceve'].includes(a.konsept || 'klasik') ? anahtarH('sezon', 'Yılbaşı dokunuşu', a.sezon, 'Çam yeşili "Yeni Yıl" rozeti') : ''}
    </form>`;
}

let hazir = null; // önceden üretilmiş dosyalar (iPhone paylaşımı için dokunuş anında hazır olmalı)

function editor(a, ek) {
  const yeni = !a;
  a = a ? { ...a } : yeniAfis(ek);
  a.etiketler = etiketler(a); delete a.etiket;
  if (!a.tur) a.tur = 'urun';
  hazir = null;
  altSayfa({
    baslik: yeni ? 'Yeni Afiş' : 'Afiş',
    sagUst: yeni ? '' : `<button class="ikon-btn" id="af-kopya" aria-label="Kopyasını oluştur">${IKON.kopya}</button><button class="ikon-btn" id="af-sil" aria-label="Sil">${IKON.sil}</button>`,
    govde: `<div class="afis-onizleme" id="af-onizleme"><canvas id="af-c"></canvas></div><div id="af-konsept"></div><div id="af-form"></div>`,
    alt: `<button class="btn ikincil" id="af-jpg">JPG</button><button class="btn ikincil" id="af-pdf">PDF</button><button class="btn ikincil" id="af-ppt">PPT</button><button class="btn" id="af-paylas">${IKON.paylas} Paylaş</button>`,
  });
  const cv = $('#af-c');
  let bekle, tamBekle, kucukBekle;

  // ---- Konsept seçimi: küçük önizlemeler, yumuşak geçiş, önizlemede kaydırma
  const seritVar = () => a.tur && a.tur !== 'urun'; // kampanya konseptleri ya da QR şablonları
  const L = () => sablonListe(a), SIRA = () => Object.keys(L()), ANH = () => sablonAnahtar(a);
  const secili = () => L()[a[ANH()]] ? a[ANH()] : 'klasik';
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
    a[ANH()] = k; (db().ayar ??= {})[a.tur === 'qr' ? 'sonQrKonsept' : 'sonKonsept'] = k;
    $$('#konsept-serit [data-konsept]').forEach(b => b.classList.toggle('secili', b.dataset.konsept === k));
    $('#konsept-aciklama').textContent = L()[k].alt;
    isaretKoy();
    const bitir = gecis(yon);
    await ciz(a, cv, 0.45); bitir();
    formCiz(); kaydetA(); hazir = null; clearTimeout(tamBekle); tamBekle = setTimeout(hazirla, 900);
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
      formCiz(); konseptCiz(); yenile();
      b.scrollIntoView({ inline: 'center', behavior: 'smooth', block: 'nearest' });
    });
    etiketBagla();
    $('#af-foto')?.addEventListener('change', async e => {
      const d = e.target.files[0]; if (!d) return;
      try { bildir('Fotoğraf hazırlanıyor…'); oku(); a.foto = await fotoKaydet(d, a.id); a.fotoY = 50; formCiz(); yenile(); }
      catch { bildir('Fotoğraf okunamadı. Başka bir fotoğraf deneyin.'); }
    });
    $('#af-foto-sil')?.addEventListener('click', () => { oku(); a.foto = ''; formCiz(); yenile(); });
    $('.tur-serit .secili')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  };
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
  const oku = () => {
    for (const el of $('#af').elements) if (el.name) {
      a[el.name] = el.type === 'checkbox' ? el.checked : ['fiyat', 'eskiFiyat', 'indirim', 'x', 'y', 'yuzde'].includes(el.name) ? (sayi(el.value) ?? '') : el.type === 'range' ? +el.value : el.value;
    }
    if (a.qrGoster && !a.magaza) a.magaza = db().sablon?.magaza || 'Bornova Macrocenter';
    if (a.tur === 'urun' && !sayi(a.indirim) && sayi(a.fiyat) && sayi(a.eskiFiyat) > sayi(a.fiyat)) a.indirim = Math.round((1 - sayi(a.fiyat) / sayi(a.eskiFiyat)) * 100);
  };
  const degis = e => {
    if (e?.target?.name) (a._dokunuldu ??= {})[e.target.name] = true;
    if (e?.target?.name === 'boyut' || e?.target?.name === 'qrGoster') { oku(); formCiz(); }
    yenile();
  };
  const yenile = () => {
    hazir = null;
    clearTimeout(bekle); clearTimeout(tamBekle);
    bekle = setTimeout(async () => { oku(); const qs = $('#qr-sayfa'); if (qs) { qs.href = qrAdres(a); $('#af [name=qrLink]').placeholder = qrAdres({ ...a, qrLink: '' }); } const k = $('#af [name=kosul]'); if (k) k.placeholder = kosulMetni({ ...a, kosul: '' }); await ciz(a, cv, 0.45); kaydetA(); if (seritVar()) kucukler(); }, 120);
    tamBekle = setTimeout(hazirla, 900);
  };
  const kaydetA = () => {
    if (!a.urun && !a.fiyat && !a.vurgu) return;
    a.guncel = Date.now();
    const d = db(), i = d.afisler.findIndex(x => x.id === a.id);
    const kayit = { ...a }; delete kayit._dokunuldu;
    if (i >= 0) d.afisler[i] = kayit; else d.afisler.push(kayit);
    kaydet();
  };
  const dosyaAdi = () => `${(TUR_AD[a.tur] || 'Afis')}_${a.urun || 'afis'}`.replace(/[^\wçğıöşüÇĞİÖŞÜ+%]+/g, '_').slice(0, 50) + '_' + a.boyut;

  async function hazirla() {
    oku();
    const tek = document.createElement('canvas');
    const o = await ciz(a, tek, 1);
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
    hazir = { pdf, jpg, ad: dosyaAdi() };
    if (a.tur === 'qr') hazir.qr = await qrPng(a);
  }
  async function al(tur) {
    if (!hazir) { bildir('Hazırlanıyor…'); await hazirla(); }
    if (tur === 'pdf') return dosyaPaylas(hazir.pdf, hazir.ad + '.pdf', a.urun);
    if (tur === 'jpg') return dosyaPaylas(hazir.jpg, hazir.ad + '.jpg', a.urun);
    if (tur === 'qr') return dosyaPaylas(hazir.qr || await qrPng(a), hazir.ad + '-qr.png', 'QR kod');
    if (tur === 'ppt') {
      // İlk dokunuşta hazırlanır; iPhone paylaşımı beklemeden sonra açılmazsa ikinci dokunuşta hemen paylaşılır
      if (!hazir.pptx) {
        bildir('PowerPoint hazırlanıyor…');
        try { hazir.pptx = await afisPptx(a, a.urun || 'Afiş'); } catch (e) { bildir(e.message); return; }
      }
      return dosyaPaylas(hazir.pptx, hazir.ad + '.pptx', a.urun);
    }
    // Paylaş: PDF + JPG birlikte (WhatsApp, Outlook, Mail, AirDrop…)
    const dosyalar = [new File([hazir.pdf], hazir.ad + '.pdf', { type: 'application/pdf' }), new File([hazir.jpg], hazir.ad + '.jpg', { type: 'image/jpeg' })];
    const tekPdf = [dosyalar[0]];
    try {
      if (navigator.canShare?.({ files: dosyalar })) return await navigator.share({ files: dosyalar, title: a.urun || 'Afiş' });
      if (navigator.canShare?.({ files: tekPdf })) return await navigator.share({ files: tekPdf, title: a.urun || 'Afiş' });
    } catch (e) { if (e.name === 'AbortError') return; }
    bildir('Bu cihaz paylaşımı desteklemiyor; PDF indiriliyor');
    dosyaPaylas(hazir.pdf, hazir.ad + '.pdf');
  }

  formCiz(); konseptCiz(); oku(); ciz(a, cv, 0.45); tamBekle = setTimeout(hazirla, 600);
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
    const d = db(); d.afisler = d.afisler.filter(x => x.id !== a.id); kaydet(); altKapat(); bildir('Afiş silindi');
    if (a.foto && !d.afisler.some(x => x.foto === a.foto)) fotoSil(a.foto).catch(() => {});
  });
  const sayfa = $('#sayfa-alt');
  const gozle = new MutationObserver(() => { if (!sayfa.classList.contains('acik')) { gozle.disconnect(); setTimeout(() => window.MB.git('afis'), 300); } });
  gozle.observe(sayfa, { attributes: true, attributeFilter: ['class'] });
}
