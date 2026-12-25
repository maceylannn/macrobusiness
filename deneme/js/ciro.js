// Ciro ekranı: günlük değerleri girme, canlı hesaplar, WhatsApp çıktısı
import { db, kaydet, yedekGun, yedekPaylas } from './store.js';
import { eylemTasi } from './util.js';
import { $, $$, esc, sayi, para, miktar, yuzde, girdi, bugun, tarihYazi, waHtml, altSayfa, altKapat, bildir, kopyala, IKON, onay } from './util.js';
import { mesajUret, kampanyaHesap, sepetHesap, kampanyaUrunleri, ekToplamKalem, ekDeger } from './rapor.js';
import { kampanyaDuzenle, kampanyaDurum } from './kampanya.js';
import { sablonAyarlari } from './ayarlar.js';
import { sablonYetkisi, ciroYetkisi } from './yetki.js';
import { grafikVerisi, grafikCiz, grafikBlob } from './grafik.js';
import { gunlukButce, butceEkrani, butceYetkisi, BUTCE_IKON } from './butce.js';

let tarih = bugun();
let tarihSecildi = false; // elle tarih seçilmediyse uygulama her açılışta bugünün raporunu gösterir
let rapor;

function yeniRapor(t) {
  const d = db();
  const r = { tarih: t, kat: {}, one: {}, kamp: [], piy: {}, ek: {}, urun: {}, delist: {} };
  r.kamp = d.kampanyalar.filter(c => kampanyaDurum(c, t) === 'aktif').map(c => ({ id: c.id }));
  if (d.sablon.stokTasi) {
    const once = Object.keys(d.raporlar).filter(x => x < t).sort().pop();
    const o = once && d.raporlar[once];
    if (o) {
      for (const a of ['one', 'urun']) for (const [k, v] of Object.entries(o[a] || {})) if (v?.stok !== undefined && v.stok !== '') r[a][k] = { stok: v.stok };
      for (const [k, v] of Object.entries(o.piy || {})) if (v?.stok !== undefined && v.stok !== '') r.piy[k] = { stok: v.stok };
      if (o.delist) r.delist = { kalanAdet: o.delist.kalanAdet, kalanTutar: o.delist.kalanTutar };
      for (const g of r.kamp) {
        const og = (o.kamp || []).find(x => x.id === g.id); if (!og) continue;
        if (og.stok !== undefined && og.stok !== '') g.stok = og.stok;
        for (const [uid, v] of Object.entries(og.urun || {})) if (v?.stok !== undefined && v.stok !== '') (g.urun ??= {})[uid] = { stok: v.stok };
      }
    }
  }
  return r;
}

function raporAl(t) {
  const d = db();
  const r = d.raporlar[t];
  if (!r) return yeniRapor(t);
  // sonradan tanımlanan aktif kampanyaları da ekle (elle çıkarılanlar hariç)
  for (const c of d.kampanyalar)
    if (kampanyaDurum(c, t) === 'aktif' && !r.kamp.find(x => x.id === c.id) && !(r.cikarilan || []).includes(c.id)) r.kamp.push({ id: c.id });
  return r;
}
function degisti() {
  db().raporlar[tarih] = rapor;
  kaydet();
  hesaplariGuncelle();
}

// ---- yol ile değer ata: "kat.ID", "one.ID.satis", "kamp.ID.ciro" ----
function ata(yol, deger) {
  const p = yol.split('.');
  if (p[0] === 'kamp') {
    let o = rapor.kamp.find(x => x.id === p[1]); if (!o) return;
    for (let j = 2; j < p.length - 1; j++) { o[p[j]] ??= {}; o = o[p[j]]; }
    o[p.at(-1)] = deger; return;
  }
  let o = rapor;
  for (let j = 0; j < p.length - 1; j++) { o[p[j]] ??= {}; o = o[p[j]]; }
  o[p.at(-1)] = deger;
}
function oku(yol) {
  const p = yol.split('.');
  if (p[0] === 'kamp') return p.slice(2).reduce((o, k) => o?.[k], rapor.kamp.find(x => x.id === p[1]));
  return p.reduce((o, k) => o?.[k], rapor);
}

const alan = (yol, etiket, birim = '', ek = '') =>
  `<label class="alan ${ek}"><span>${esc(etiket)}</span><input data-k="${yol}" inputmode="decimal" enterkeyhint="next" autocomplete="off" value="${esc(girdi(oku(yol)))}" placeholder="0">${birim ? `<i class="birim">${birim}</i>` : ''}</label>`;

export function goster(g) {
  const d = db(), s = d.sablon;
  if (!tarihSecildi) tarih = bugun();
  rapor = raporAl(tarih);
  // Hedef ciro: o günün bütçesi varsa otomatik (elle'ye geçilmediyse)
  const butce = gunlukButce(tarih), hedefOto = butce !== null && !rapor.hedefElle;
  if (hedefOto && sayi(rapor.hedef) !== butce) { rapor.hedef = String(butce); if (d.raporlar[tarih]) kaydet(); }
  $('#ust-sag').innerHTML = `
    ${butceYetkisi() ? `<button class="ikon-btn" id="c-butce" aria-label="Aylık bütçe">${BUTCE_IKON}</button>` : ''}
    <button class="ikon-btn" id="c-gecmis" aria-label="Geçmiş">${IKON.gecmis}</button>
    ${sablonYetkisi() ? `<button class="ikon-btn" id="c-ayar" aria-label="Şablon ayarları">${IKON.ayar}</button>` : ''}`;
  $('#c-gecmis').onclick = gecmis;
  $('#c-butce')?.addEventListener('click', () => butceEkrani(() => goster(temizle($('#gorunum')))));
  $('#c-ayar')?.addEventListener('click', () => sablonAyarlari(() => goster(temizle(g))));

  const bolumHtml = {
    ozet: () => `${temizleSatir('ozet')}
      <div class="izgara">${butce !== null ? `<label class="alan ${hedefOto ? 'oto' : ''}" id="hedef-alan"><span>Hedef Ciro · <u id="hedef-mod">${hedefOto ? 'bütçe' : 'elle'}</u></span>
          <input data-k="hedef" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(girdi(rapor.hedef))}" ${hedefOto ? 'readonly' : ''}><i class="birim">₺</i></label>` : alan('hedef', 'Hedef Ciro', '₺')}${alan('net', 'Net Ciro', '₺')}</div>
      ${butce !== null && !hedefOto ? `<p class="ipucu" style="margin:6px 2px 0">Elle yazılıyor · bu günün bütçesi ${para(butce)} · geri dönmek için "elle"ye dokunun</p>` : ''}
      ${butce === null && butceYetkisi() && !sayi(rapor.hedef) ? `<button type="button" class="link-btn bt-oneri" id="c-butce-yukle">${BUTCE_IKON} Bu ayın bütçesini yükleyin · hedef her gün otomatik gelsin</button>` : ''}`,
    musteri: () => `${temizleSatir('musteri')}
      <div class="izgara">${alan('musteri', 'Müşteri Sayısı')}
        <label class="alan ${s.sepetOtomatik && !rapor.sepetElle ? 'oto' : ''}" id="sepet-alan"><span>Ort. Sepet ${s.sepetOtomatik ? `· <u id="sepet-mod">${rapor.sepetElle ? 'elle' : 'otomatik'}</u>` : ''}</span>
          <input data-k="sepet" inputmode="decimal" autocomplete="off" placeholder="0" ${s.sepetOtomatik && !rapor.sepetElle ? 'readonly' : ''}><i class="birim">₺</i></label></div>`,
    kategoriler: () => bolumKutu('Kategoriler', '', `<div class="izgara">${s.kategoriler.map(c => alan('kat.' + c.id, c.ad, '₺')).join('')}</div>`, 'kategoriler'),
    oneCikan: () => s.oneCikan.length ? bolumKutu('Öne Çıkan', '', s.oneCikan.map(u => urunKutu('one', u)).join(''), 'oneCikan') : '',
    kampanyalar: () => bolumKutu('Kampanyalar', `<span class="yildiz">★</span> etki & sepet`, `<div id="kamp-liste">${rapor.kamp.map(kampKart).join('')}</div>
      <button class="ekle-btn" id="kamp-ekle">${IKON.arti} Kampanya ekle</button>`, 'kampanyalar'),
    piyango: () => s.piyango.biletler.length ? bolumKutu('Milli Piyango', `<span id="piy-toplam">${para(0)}</span>`, s.piyango.biletler.map(b => `
      <div class="satir-urun"><p class="ad">${esc(b.ad)} <small>${para(b.fiyat)} · <span data-piy="${b.id}">${para(0)}</span></small></p>
      <div class="izgara">${alan(`piy.${b.id}.adet`, 'Satış', 'Adet')}${alan(`piy.${b.id}.stok`, 'Stok', 'Adet')}</div></div>`).join(''), 'piyango') : '',
    ekCiro: () => {
      if (!s.ekCiro.length) return '';
      const etki = e => e.etki ? `<p class="ipucu" style="margin:6px 2px 0">Etki: <b data-ek="${e.id}">—</b></p>` : '';
      const kutu = e => `<div>${alan('ek.' + e.id, e.ad + ' Ciro', '₺')}${etki(e)}</div>`;
      const tk = ekToplamKalem(s);
      if (!tk) return bolumKutu('Ek Ciro', 'ciroya etki', `<div class="izgara">${s.ekCiro.map(kutu).join('')}</div>`, 'ekCiro');
      // Toplam kalem (ör. MacroStars): ürün takibi cirolarının toplamı, otomatik ya da elle
      const oto = !rapor.ekElle, digerleri = s.ekCiro.filter(e => e.id !== tk.id);
      return bolumKutu('Ek Ciro', 'ciroya etki', `
        <label class="alan ${oto ? 'oto' : ''}" id="ek-toplam-alan"><span>${esc(tk.ad)} Ciro · <u id="ek-mod">${oto ? 'otomatik' : 'elle'}</u></span>
          <input data-k="ek.${tk.id}" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(girdi(oku('ek.' + tk.id)))}" ${oto ? 'readonly' : ''}><i class="birim">₺</i></label>
        <p class="ipucu" style="margin:6px 2px 0">${oto ? 'Aşağıdaki ürün takibi cirolarının toplamı' : 'Elle yazılıyor · otomatiğe dönmek için "elle"ye dokunun'}${tk.etki ? ` · Etki: <b data-ek="${tk.id}">—</b>` : ''}</p>
        ${digerleri.length ? `<div class="izgara" style="margin-top:12px">${digerleri.map(kutu).join('')}</div>` : ''}`, 'ekCiro');
    },
    urunTakip: () => s.urunGruplari.filter(x => x.urunler.length).map(gr => bolumKutu(gr.ad, ekToplamKalem(s) ? `ürün takibi · <b class="ms-et">${esc(ekToplamKalem(s).ad)}</b>` : 'ürün takibi', gr.urunler.map(u => urunKutu('urun', u)).join(''), 'urun:' + gr.id)).join(''),
    delist: () => bolumKutu('Delist', '', `<div class="izgara">${alan('delist.satisAdet', 'Satış', 'Adet')}${alan('delist.satisTutar', 'Satış Tutarı', '₺')}${alan('delist.kalanAdet', 'Kalan Stok', 'Adet')}${alan('delist.kalanTutar', 'Kalan Tutar', '₺')}</div>`, 'delist'),
    kapanis: () => bolumKutu('Kapanış', '', `<label class="alan"><span>Mesaj sonu</span><textarea data-kapanis rows="2">${esc(rapor.kapanis ?? s.kapanis)}</textarea></label>`),
    gerceklesen: () => '',
  };

  g.innerHTML = `
    <div class="sayfa-baslik"><div><div class="etiket">Günlük rapor</div><h1>Ciro</h1></div>
      <label class="link-btn" style="position:relative">${IKON.takvim}<span id="tarih-yazi">${tarihYazi(tarih, true)}</span>
        <input type="date" id="tarih" value="${tarih}" style="position:absolute;inset:0;opacity:0"></label></div>
    ${yedekSerit()}
    <div class="olcer">
      <div class="ust-satir"><div><div class="etiket">Gerçekleşen</div><div class="yuzde" id="o-yuzde">—</div></div><div class="fark" id="o-fark"></div></div>
      <div class="cubuk"><i id="o-cubuk" style="width:0"></i></div>
      <div class="alt-satir"><span id="o-net">Net —</span><span id="o-hedef">Hedef —</span></div>
    </div>
    ${s.bolumler.filter(b => !s.gizli?.includes(b)).map(b => bolumHtml[b]?.() || '').join('')}
    <p class="kurucu" lang="en"><b>MacroBusiness</b>A web application<span>Founder · <span lang="tr">Muhammet Ali Ceylan</span></span></p>
    <div class="eylem-bar">
      <button class="btn ikincil" id="c-onizle">${IKON.goz} Önizle</button>
      <button class="btn wa" id="c-wa">${IKON.wa} WhatsApp</button>
    </div>`;

  // olaylar
  g.addEventListener('input', e => {
    const t = e.target;
    t.closest('.bos-uyari')?.classList.remove('bos-uyari');
    if (t.dataset.k) { ata(t.dataset.k, t.value.trim() === '' ? undefined : t.value.trim()); degisti(); }
    else if (t.hasAttribute('data-kapanis')) { rapor.kapanis = t.value; degisti(); }
  });
  // "ileri" tuşu bir sonraki alana geçsin
  g.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
    e.preventDefault();
    const hepsi = $$('input[data-k]:not([readonly])', g), i = hepsi.indexOf(e.target);
    if (hepsi[i + 1]) { hepsi[i + 1].focus(); hepsi[i + 1].scrollIntoView({ block: 'center', behavior: 'smooth' }); } else e.target.blur();
  });
  $('#tarih').onchange = e => { if (e.target.value) { tarih = e.target.value; tarihSecildi = tarih !== bugun(); goster(temizle(g)); } };
  // bölüm bölüm temizle (yalnızca bu günün girişleri; şablon ve diğer günler olduğu gibi kalır)
  g.addEventListener('click', e => {
    const b = e.target.closest('[data-temizle]'); if (!b) return;
    const anahtar = b.dataset.temizle, once = JSON.stringify(rapor);
    TEMIZLE[anahtar.split(':')[0]](rapor, s, anahtar.split(':')[1]);
    if (JSON.stringify(rapor) === once) { bildir('Bu bölümde temizlenecek giriş yok'); return; }
    degisti();
    const y = window.scrollY, yeni = temizle(g); goster(yeni); window.scrollTo({ top: y });
    $(`[data-temizle="${anahtar}"]`, yeni)?.closest('.bolum, .temizle-kap')?.classList.add('temizlendi');
    geriAl(b.dataset.ad || 'Bölüm', () => { rapor = JSON.parse(once); degisti(); const y2 = window.scrollY, g2 = temizle($('#gorunum')); goster(g2); window.scrollTo({ top: y2 }); });
  });
  const sm = $('#sepet-mod');
  if (sm) sm.parentElement.parentElement.onclick = ev => {
    if (ev.target.id !== 'sepet-mod') return;
    ev.preventDefault();
    rapor.sepetElle = !rapor.sepetElle;
    if (!rapor.sepetElle) delete rapor.sepet; else rapor.sepet = Math.round(sepetHesap({ ...rapor, sepetElle: false }, s)) || undefined;
    degisti(); goster(temizle(g));
  };
  const hm = $('#hedef-mod');
  if (hm) hm.parentElement.parentElement.onclick = ev => {
    if (ev.target.id !== 'hedef-mod') return;
    ev.preventDefault();
    if (rapor.hedefElle) { delete rapor.hedefElle; rapor.hedef = String(butce); } else rapor.hedefElle = true;
    degisti(); goster(temizle(g));
    if (rapor.hedefElle) setTimeout(() => $('#hedef-alan input')?.focus(), 50);
  };
  $('#c-butce-yukle', g)?.addEventListener('click', () => { const [y, a] = tarih.split('-'); import('./butce.js').then(m => m.ayEkrani(+y, +a, () => goster(temizle($('#gorunum'))))); });
  const em = $('#ek-mod');
  if (em) em.parentElement.parentElement.onclick = ev => {
    if (ev.target.id !== 'ek-mod') return;
    ev.preventDefault();
    const tk = ekToplamKalem(s);
    if (!rapor.ekElle) { const v = ekDeger(rapor, s, tk); (rapor.ek ??= {})[tk.id] = v ? String(v) : undefined; }
    rapor.ekElle = !rapor.ekElle;
    degisti(); goster(temizle(g));
  };
  $('#kamp-ekle') && ($('#kamp-ekle').onclick = kampanyaSec);
  $('#kamp-liste')?.addEventListener('click', e => {
    const b = e.target.closest('[data-kamp-cikar]');
    if (b) { rapor.kamp = rapor.kamp.filter(x => x.id !== b.dataset.kampCikar); (rapor.cikarilan ??= []).push(b.dataset.kampCikar); degisti(); b.closest('.kamp-kart').remove(); }
    const d2 = e.target.closest('[data-kamp-duzen]');
    if (d2) { const c = db().kampanyalar.find(x => x.id === d2.dataset.kampDuzen); kampanyaDuzenle(c, () => goster(temizle(g))); }
  });
  eylemTasi(g);
  $('#c-onizle').onclick = onizle;
  $('#c-wa').onclick = () => gonderKontrol(() => whatsapp(mesajUret(rapor, s, db().kampanyalar), true));
  $('#c-yedek', g)?.addEventListener('click', async e => {
    if (e.target.closest('[data-ertele]')) { (db().ayar ??= {}).yedekErtele = Date.now(); kaydet(); e.currentTarget.remove(); bildir('3 gün sonra tekrar hatırlatılır'); return; }
    if (await yedekPaylas()) $('#c-yedek')?.remove();
  });
  hesaplariGuncelle(); window.MB?.bilgi?.();
}

function temizle(g) { const y = g.cloneNode(false); g.replaceWith(y); return y; }

/* ---------- Haftalık yedek hatırlatması (yalnızca ciro yetkilisine, 7 günde bir; "sonra" 3 gün erteler) ---------- */
function yedekSerit() {
  const gun = yedekGun(), ert = db().ayar?.yedekErtele || 0;
  if (gun === null || gun < 7 || !ciroYetkisi() || Date.now() - ert < 3 * 864e5) return '';
  return `<button type="button" class="yedek-serit" id="c-yedek">${IKON.paylas}<span><b>Yedek alma zamanı</b>${db().ayar?.sonYedek ? `Son yedek ${gun} gün önce` : 'Henüz yedek alınmadı'} · dosyayı kendinize gönderin (≈1 MB)</span><i data-ertele aria-label="Sonra">Sonra</i></button>`;
}

/* ---------- Göndermeden önce boş alan kontrolü ---------- */
function eksikler() {
  const g = $('#gorunum'), grup = new Map();
  for (const i of $$('input[data-k]:not([readonly])', g)) {
    if (i.value.trim() !== '') continue;
    const bol = i.closest('.bolum')?.querySelector('h2')?.textContent || (/^(hedef|net)$/.test(i.dataset.k) ? 'Hedef & net' : 'Müşteri & sepet');
    const urun = i.closest('.satir-urun')?.querySelector('.ad')?.childNodes[0]?.textContent.trim() || i.closest('.kamp-kart')?.querySelector('.ust-k b')?.childNodes[0]?.textContent.trim();
    const et = i.closest('label')?.querySelector('span')?.textContent.split('·')[0].trim() || '';
    const anahtar = bol.toLocaleUpperCase('tr-TR');
    if (!grup.has(anahtar)) grup.set(anahtar, []);
    grup.get(anahtar).push({ i, t: urun ? `${urun} · ${et.toLocaleLowerCase('tr-TR')}` : et });
  }
  return grup;
}
function gonderKontrol(gonder) {
  const gr = eksikler();
  const toplam = [...gr.values()].reduce((a, l) => a + l.length, 0);
  if (!toplam) { gonder(); return; }
  altSayfa({
    baslik: 'Göndermeden önce',
    govde: `<div class="eksik-bas"><b>${toplam}</b><span>alan boş kaldı. Bilerek boş bıraktıysanız gönderebilirsiniz; değilse dokunun, o alana götüreyim.</span></div>
      ${[...gr].map(([b, l]) => `<div class="eksik-grup"><div class="etiket">${esc(b)}</div>${l.map((x, j) => `<button type="button" class="eksik-satir" data-eksik="${esc(b)}|${j}">${esc(x.t)}${IKON.ok}</button>`).join('')}</div>`).join('')}`,
    alt: `<button class="btn ikincil" id="ek-doldur">Doldur</button><button class="btn wa" id="ek-gonder">${IKON.wa} Gönder</button>`,
  });
  const git = el => {
    altKapat();
    setTimeout(() => {
      $$('.alan.bos-uyari').forEach(x => x.classList.remove('bos-uyari'));
      for (const l of gr.values()) for (const x of l) x.i.closest('.alan')?.classList.add('bos-uyari');
      el.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => el.focus({ preventScroll: true }), 350);
    }, 320);
  };
  $('#ek-doldur').onclick = () => git([...gr.values()][0][0].i);
  $$('[data-eksik]').forEach(b => b.onclick = () => { const [bol, j] = b.dataset.eksik.split('|'); git(gr.get(bol)[+j].i); });
  $('#ek-gonder').onclick = () => { altKapat(); gonder(); };
}

function bolumKutu(baslik, sag, icerik, temizleAnahtar = '') {
  const tb = temizleAnahtar ? `<button type="button" class="temizle-btn" data-temizle="${esc(temizleAnahtar)}" data-ad="${esc(baslik)}" aria-label="${esc(baslik)} girişlerini temizle">${SILGI} Temizle</button>` : '';
  return `<section class="bolum"><div class="bolum-baslik"><h2>${esc(baslik)}</h2><span class="bb-sag"><span class="etiket">${sag}</span>${tb}</span></div>${icerik}</section>`;
}
const SILGI = '<svg viewBox="0 0 24 24"><path d="M4 20h16M7.5 16.5 4 13l9-9 7 7-6 6H9.5Z"/><path d="m9.5 7.5 7 7"/></svg>';
const temizleSatir = a => `<div class="temizle-kap"><button type="button" class="temizle-btn" data-temizle="${a}" data-ad="${a === 'ozet' ? 'Hedef ve net ciro' : 'Müşteri ve sepet'}">${SILGI} Temizle</button></div>`;
const sil = (o, ...k) => k.forEach(x => delete o[x]);
// Her bölümün temizlediği alanlar (bu günün raporunda)
const TEMIZLE = {
  ozet: r => sil(r, 'hedef', 'net', 'hedefElle'),
  musteri: r => sil(r, 'musteri', 'sepet', 'sepetElle'),
  kategoriler: r => { r.kat = {}; },
  oneCikan: r => { r.one = {}; },
  kampanyalar: r => r.kamp.forEach(x => sil(x, 'satis', 'ciro', 'stok', 'urun')),
  piyango: r => { r.piy = {}; },
  ekCiro: r => { r.ek = {}; delete r.ekElle; },
  urun: (r, s, gid) => { const gr = s.urunGruplari.find(x => x.id === gid); for (const u of gr?.urunler || []) delete r.urun?.[u.id]; },
  delist: r => { r.delist = {}; },
};
let geriT;
function geriAl(ad, fn) {
  $('#geri-al')?.remove(); clearTimeout(geriT);
  const el = document.createElement('div');
  el.id = 'geri-al'; el.className = 'geri-al';
  el.innerHTML = `<span>${esc(ad)} temizlendi</span><button type="button">Geri al</button>`;
  const bar = $('body > .eylem-bar');
  if (bar) el.style.bottom = (innerHeight - bar.getBoundingClientRect().top + 10) + 'px'; // Önizle/WhatsApp çubuğunun üstünde
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add('goster'));
  const kapat = () => { el.classList.remove('goster'); setTimeout(() => el.remove(), 300); };
  $('button', el).onclick = () => { clearTimeout(geriT); kapat(); fn(); bildir('Geri alındı'); };
  geriT = setTimeout(kapat, 6000);
}
function urunKutu(a, u) {
  return `<div class="satir-urun"><p class="ad">${esc(u.ad)}</p>
    <div class="izgara ${u.stok ? 'uc' : ''}">${alan(`${a}.${u.id}.satis`, 'Satış', u.birim, 'kucuk-alan')}${alan(`${a}.${u.id}.ciro`, 'Ciro', '₺', 'kucuk-alan')}${u.stok ? alan(`${a}.${u.id}.stok`, 'Stok', u.birim, 'kucuk-alan') : ''}</div></div>`;
}
function kampKart(gk) {
  const c = db().kampanyalar.find(x => x.id === gk.id);
  if (!c) return '';
  const urunler = kampanyaUrunleri(c);
  const b = c.birim || 'AD';
  const icerik = urunler
    ? urunler.map(u => urunKutu(`kamp.${c.id}.urun`, { ...u, birim: u.birim || 'AD' })).join('')
    : `<div class="izgara ${c.stokTakip ? 'uc' : ''}">${alan(`kamp.${c.id}.satis`, 'Satış', b, 'kucuk-alan')}${alan(`kamp.${c.id}.ciro`, 'Ciro', '₺', 'kucuk-alan')}${c.stokTakip ? alan(`kamp.${c.id}.stok`, 'Stok', b, 'kucuk-alan') : ''}</div>`;
  return `<div class="kamp-kart" data-kamp="${c.id}">
    <div class="ust-k"><b>${esc(c.ad)}${urunler ? ` <small style="font-weight:400;color:var(--gri)">· ${urunler.length} ürün</small>` : ''}</b><span class="yatay" style="flex:none;gap:2px">
      <button class="ikon-btn" data-kamp-duzen="${c.id}" aria-label="Düzenle">${IKON.ayar}</button>
      <button class="ikon-btn" data-kamp-cikar="${c.id}" aria-label="Bu rapordan çıkar">${IKON.sil}</button></span></div>
    ${icerik}
    <div class="etki" data-etki="${c.id}"></div></div>`;
}

function hesaplariGuncelle() {
  const s = db().sablon, r = rapor;
  const hedef = sayi(r.hedef) || 0, net = sayi(r.net) || 0;
  const p = hedef > 0 ? (net / hedef) * 100 : null;
  $('#o-yuzde').textContent = p === null ? '—' : '%' + yuzde(p);
  $('#o-fark').textContent = p === null ? '' : `${p >= 100 ? '+' : '-'}%${yuzde(Math.abs(p - 100))}`;
  $('#o-cubuk').style.width = p === null ? '0' : Math.min(100, p) + '%';
  $('#o-net').textContent = 'Net ' + (net ? para(net) : '—');
  $('#o-hedef').textContent = 'Hedef ' + (hedef ? para(hedef) : '—');
  const si = $('#sepet-alan input');
  if (si && s.sepetOtomatik && !r.sepetElle) { const v = sepetHesap(r, s); si.value = v ? miktar(Math.round(v)) : ''; }
  else if (si && document.activeElement !== si) si.value = girdi(r.sepet);
  for (const gk of r.kamp) {
    const c = db().kampanyalar.find(x => x.id === gk.id), el = $(`[data-etki="${gk.id}"]`);
    if (!c || !el) continue;
    const h = kampanyaHesap(c, gk, r), parca = [];
    if (kampanyaUrunleri(c)) parca.push(`Toplam ciro <b>${para(h.ciro)}</b>`);
    if (c.etki !== false) parca.push(`Ciroya etki <b>${h.etki === null ? '—' : '≈%' + yuzde(h.etki)}</b>`);
    if (c.metrik !== 'yok' && h.adet !== null) {
      parca.push(`Satış <b>${miktar(Math.round(h.adet * 100) / 100)} ad.</b>`);
      if (h.sepetBasina !== null) parca.push(`Sepet başına <b>${miktar(Math.round(h.sepetBasina * 1000) / 1000)}</b>`, `Oran <b>≈%${yuzde(h.oran)}</b>`);
    } else if (c.metrik !== 'yok' && c.adetKaynak === 'fiyat' && !(sayi(c.birimFiyat) > 0)) parca.push('Sepet hesabı için kampanyaya birim fiyat girin');
    el.innerHTML = parca.map(x => `<span>${x}</span>`).join('');
  }
  let top = 0;
  for (const b of s.piyango.biletler) {
    const c = (sayi(r.piy?.[b.id]?.adet) || 0) * (sayi(b.fiyat) || 0); top += c;
    const el = $(`[data-piy="${b.id}"]`); if (el) el.textContent = para(c);
  }
  const pt = $('#piy-toplam'); if (pt) pt.textContent = para(top);
  const tk = ekToplamKalem(s), ti = $('#ek-toplam-alan input');
  if (tk && ti && !r.ekElle) { const v = ekDeger(r, s, tk); ti.value = v ? miktar(v) : ''; }
  for (const e of s.ekCiro) {
    const el = $(`[data-ek="${e.id}"]`), v = tk && e.id === tk.id ? ekDeger(r, s, e) : sayi(r.ek?.[e.id]);
    if (el) el.textContent = net > 0 && v ? '≈%' + yuzde(v / net * 100) : '—';
  }
}

/* ---------- Önizleme & gönderim ---------- */
function onizle() {
  const d = db(), t = mesajUret(rapor, d.sablon, d.kampanyalar);
  const grafikAcik = d.sablon.grafik !== false;
  altSayfa({
    baslik: 'Önizleme',
    govde: `<div class="wa-onizleme"><div class="wa-balon">${waHtml(t)}</div></div>
      <p class="ipucu">Kalın yazılar *yıldız* işaretleriyle gönderilir; WhatsApp bunları otomatik olarak kalın gösterir.</p>
      ${grafikAcik ? `<section class="grafik-kutu" id="o-grafik">
        <div class="bolum-baslik"><h2>Grafikler</h2><span class="etiket">metinden ayrı paylaşılır</span></div>
        <div class="grafik-resim"><div class="grafik-yukleniyor">Grafik hazırlanıyor…</div></div>
        <div class="yatay" style="margin-top:10px"><button class="btn ikincil" id="o-grafik-kaydet">${IKON.pdf} Kaydet</button><button class="btn wa" id="o-grafik-paylas">${IKON.wa} Grafiği paylaş</button></div>
        <p class="ipucu">Önce metni gönderin, ardından grafiği ayrıca paylaşın. Paylaş ekranında WhatsApp'ı seçin.</p></section>` : ''}`,
    alt: `<button class="btn ikincil" id="o-kopya">${IKON.kopya} Kopyala</button><button class="btn ikincil" id="o-paylas">${IKON.paylas}</button><button class="btn wa" id="o-wa">${IKON.wa} Gönder</button>`,
  });
  $('#o-kopya').onclick = () => kopyala(t);
  $('#o-paylas').onclick = async () => { try { await navigator.share({ text: t }); } catch {} };
  $('#o-wa').onclick = () => gonderKontrol(() => whatsapp(t, true));
  if (grafikAcik) grafikHazirla();
}

/* Grafik görseli önizleme açılırken hazırlanır; böylece paylaş düğmesi dokunuş anında dosyayı verebilir (iPhone kuralı). */
async function grafikHazirla() {
  const v = grafikVerisi(rapor, db().sablon, db().kampanyalar, db().sablon.magaza);
  const cv = await grafikCiz(v);
  const blob = await grafikBlob(cv);
  const kutu = $('#o-grafik'); if (!kutu) return;
  const url = URL.createObjectURL(blob);
  $('.grafik-resim', kutu).innerHTML = `<img src="${url}" alt="Ciro grafikleri">`;
  const ad = `Ciro_grafik_${rapor.tarih}.png`;
  const dosya = new File([blob], ad, { type: 'image/png' });
  if (v.bos) bildir('Grafik için önce net ciroyu girin');
  $('#o-grafik-paylas').onclick = async () => {
    if (navigator.canShare?.({ files: [dosya] })) { try { await navigator.share({ files: [dosya] }); } catch {} return; }
    indir(url, ad);
  };
  $('#o-grafik-kaydet').onclick = () => indir(url, ad);
}
function indir(url, ad) { const a = document.createElement('a'); a.href = url; a.download = ad; document.body.appendChild(a); a.click(); a.remove(); }

export function whatsapp(t, kontrolEdildi = false) {
  if (!kontrolEdildi && !(sayi(rapor?.net) > 0) && !onay('Net ciro boş görünüyor. Yine de gönderilsin mi?')) return;
  const u = encodeURIComponent(t);
  const once = Date.now();
  location.href = `whatsapp://send?text=${u}`;
  setTimeout(() => { if (!document.hidden && Date.now() - once < 2500) location.href = `https://wa.me/?text=${u}`; }, 1200);
}

/* ---------- Kampanya seçimi ---------- */
function kampanyaSec() {
  const d = db();
  const secili = new Set(rapor.kamp.map(x => x.id));
  const sirali = d.kampanyalar.filter(c => !secili.has(c.id))
    .sort((a, b) => (kampanyaDurum(a, tarih) === 'aktif' ? -1 : 0) - (kampanyaDurum(b, tarih) === 'aktif' ? -1 : 0));
  altSayfa({
    baslik: 'Kampanya Ekle',
    govde: `<div class="liste">${sirali.map(c => {
      const du = kampanyaDurum(c, tarih);
      return `<button class="kart" data-sec="${c.id}"><div class="govde"><div class="bas">${esc(c.ad)}</div><div class="alt">${c.bas ? tarihYazi(c.bas) : ''}${c.bit ? ' – ' + tarihYazi(c.bit) : ''}</div></div><span class="durum ${du}">${{ aktif: 'Aktif', gelecek: 'Yakında', bitti: 'Bitti' }[du]}</span></button>`;
    }).join('') || '<div class="bos">Kayıtlı başka kampanya yok.</div>'}</div>`,
    alt: `<button class="btn blok" id="ks-yeni">${IKON.arti} Yeni kampanya</button>`,
  });
  $$('[data-sec]').forEach(b => b.onclick = () => {
    rapor.kamp.push({ id: b.dataset.sec }); rapor.cikarilan = (rapor.cikarilan || []).filter(x => x !== b.dataset.sec); degisti(); altKapat();
    setTimeout(() => goster(temizle($('#gorunum'))), 300);
  });
  $('#ks-yeni').onclick = () => {
    altKapat();
    setTimeout(() => kampanyaDuzenle(null, yeni => {
      if (yeni) { rapor.kamp.push({ id: yeni.id }); degisti(); }
      goster(temizle($('#gorunum')));
    }), 380);
  };
}

/* ---------- Geçmiş ---------- */
function gecmis() {
  const d = db();
  const t = Object.keys(d.raporlar).sort().reverse();
  altSayfa({
    baslik: 'Geçmiş Raporlar',
    govde: `<div class="liste">${t.map(x => {
      const r = d.raporlar[x], h = sayi(r.hedef), n = sayi(r.net);
      return `<div class="kart"><button class="govde" style="text-align:left" data-ac="${x}"><div class="bas">${tarihYazi(x, true)}</div>
        <div class="alt">Net ${n ? para(n) : '—'}${h ? ' · %' + yuzde(n / h * 100) : ''}</div></button>
        <button class="ikon-btn" data-kop="${x}" aria-label="Mesajı kopyala">${IKON.kopya}</button>
        <button class="ikon-btn" data-sil="${x}" aria-label="Sil">${IKON.sil}</button></div>`;
    }).join('') || '<div class="bos"><b>Henüz rapor yok</b>Kaydettiğiniz her günün raporu burada saklanır.</div>'}</div>`,
  });
  $$('[data-ac]').forEach(b => b.onclick = () => { tarih = b.dataset.ac; tarihSecildi = tarih !== bugun(); altKapat(); goster(temizle($('#gorunum'))); });
  $$('[data-kop]').forEach(b => b.onclick = () => kopyala(mesajUret(d.raporlar[b.dataset.kop], d.sablon, d.kampanyalar)));
  $$('[data-sil]').forEach(b => b.onclick = () => {
    if (!onay(tarihYazi(b.dataset.sil) + ' raporu silinsin mi?')) return;
    delete d.raporlar[b.dataset.sil]; kaydet(); b.closest('.kart').remove(); bildir('Rapor silindi');
    if (b.dataset.sil === tarih) goster(temizle($('#gorunum'))); // ekranda silinen günün rakamları kalmasın
  });
}

export function aktifRapor() { return rapor; }
