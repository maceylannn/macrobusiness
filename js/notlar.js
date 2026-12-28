// Notlar: hızlı not, sabitleme, klasörler, arama (tüm klasörlerde), otomatik kayıt
import { db, kaydet } from './store.js';
import { dikteBaslat, dikteHataMetni, MIK_IKON } from './dikte.js';
import { $, $$, esc, id, tarihYazi, tarihStr, altSayfa, altKapat, bildir, kopyala, IKON, onay } from './util.js';
import { fotoKaydet, fotoAl, fotoSil } from './foto.js';
import { tutanakAc, TUTANAK_IKON } from './tutanak.js';

const LISTE_IKON = '<svg viewBox="0 0 24 24"><path d="M4 6.5l1.5 1.5L8 5.5M4 12.5l1.5 1.5L8 11.5M4 18.5l1.5 1.5L8 17.5M11 7h9M11 13h9M11 19h9"/></svg>';
const FOTO_IKON = '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
const SABLON_IKON = '<svg viewBox="0 0 24 24"><path d="M5 4h10l4 4v12H5z"/><path d="M9 12h6M9 16h4M12 4v4"/></svg>';
const sablonlar = () => (db().notSablonlari ??= []);
/** Liste notunun aranabilir / kopyalanabilir düz metni */
const listeMetin = n => (n.maddeler || []).map(m => (m.ok ? '✓ ' : '• ') + m.t).join('\n');

const KLASOR_IKON = '<svg viewBox="0 0 24 24"><path d="M3 6h7l2 2h9v11H3z"/></svg>';
let arama = '';
let klasor = '';          // '' = tümü, '-' = klasörsüz, yoksa klasör id
let secim = null;         // seçim modunda: Set(not id)

const kl = () => (db().klasorler ??= []);
const klasorAdi = kid => kl().find(k => k.id === kid)?.ad;
const kucuk = s => (s || '').toLocaleLowerCase('tr-TR');

function liste() {
  const d = db(), q = kucuk(arama.trim());
  return d.notlar.filter(n => {
    // Arama yazılıyken tüm klasörlerde aranır (klasör adı da eşleşir)
    if (q) return kucuk(n.baslik + ' ' + n.metin + ' ' + (klasorAdi(n.klasor) || '')).includes(q);
    if (klasor === '-') return !klasorAdi(n.klasor);
    return !klasor || n.klasor === klasor;
  }).sort((a, b) => (b.sabit - a.sabit) || (b.guncel - a.guncel));
}

export function goster(g) {
  const d = db();
  if (klasor && klasor !== '-' && !klasorAdi(klasor)) klasor = '';
  secim = null;
  $('#ust-sag').innerHTML = `<button class="ikon-btn" id="n-sec" aria-label="Notları seç ve klasöre taşı">${KLASOR_IKON}</button>
    <button class="ikon-btn" id="n-yeni-ust" aria-label="Yeni not">${IKON.arti}</button>`;
  g.innerHTML = `
    <div class="sayfa-baslik"><div><div class="etiket" id="n-sayac"></div><h1>Notlar</h1></div></div>
    <div class="arama">${IKON.ara}<input id="n-ara" type="search" placeholder="Notlarda ara" value="${esc(arama)}"></div>
    <div class="klasor-serit" id="n-klasor"></div>
    <div class="not-izgara" id="n-izgara"></div>
    <div class="yatay not-ekle"><button class="ekle-btn" id="n-yeni">${IKON.arti} Yeni not</button><button class="ekle-btn" id="n-sesli">${MIK_IKON} Sesli not</button></div>
    <div class="not-ekle2"><button id="n-liste">${LISTE_IKON}<span>Liste</span></button><button id="n-sablon">${SABLON_IKON}<span>Şablondan</span></button></div>
    <div class="eylem-bar secim-bar" id="n-secim-bar"><span id="n-secim-say"></span>
      <button class="btn ikincil" id="n-secim-vazgec">Vazgeç</button><button class="btn" id="n-tasi">${KLASOR_IKON} Taşı</button></div>`;
  $('#n-ara', g).oninput = e => { arama = e.target.value; ciz(); };
  $('#n-yeni', g).onclick = $('#n-yeni-ust').onclick = () => duzenle(null);
  $('#n-sesli', g).onclick = () => duzenle(null, true);
  $('#n-liste', g).onclick = () => duzenle(null, false, { tur: 'liste', maddeler: [{ id: id(), t: '', ok: false }] });
  $('#n-sablon', g).onclick = sablonSec;
  $('#n-sec').onclick = () => { secim = secim ? null : new Set(); ciz(); if (secim) bildir('Taşınacak notlara dokunun'); };
  $('#n-secim-vazgec').onclick = () => { secim = null; ciz(); };
  $('#n-tasi').onclick = () => secim?.size ? klasorSec([...secim]) : bildir('Önce taşınacak notlara dokunun');
  $('#n-klasor', g).onclick = e => {
    const b = e.target.closest('[data-klasor]');
    if (b) { klasor = b.dataset.klasor; if (arama) { arama = ''; $('#n-ara').value = ''; } ciz(); return; }
    if (e.target.closest('#n-klasor-yeni')) { const k = yeniKlasor(); if (k) { klasor = k.id; ciz(); } return; }
    if (e.target.closest('#n-klasor-duzen')) klasorDuzenle(klasor);
  };
  $('#n-izgara', g).onclick = e => {
    const b = e.target.closest('[data-ac]'); if (!b) return;
    if (secim) { secim.has(b.dataset.ac) ? secim.delete(b.dataset.ac) : secim.add(b.dataset.ac); ciz(); return; }
    const n = d.notlar.find(x => x.id === b.dataset.ac);
    if (n?.tur === 'tutanak') tutanakAc(n, yenile); else duzenle(n);
  };
  ciz();
}

function ciz() {
  const d = db(), l = liste(), q = arama.trim();
  if (!$('#n-izgara')) return;
  const say = kid => d.notlar.filter(n => kid === '-' ? !klasorAdi(n.klasor) : n.klasor === kid).length;
  const klasorsuz = say('-');
  $('#n-klasor').innerHTML = `<button data-klasor="" class="${!klasor && !q ? 'secili' : ''}">Tümü <i>${d.notlar.length}</i></button>
    ${kl().map(k => `<button data-klasor="${k.id}" class="${klasor === k.id && !q ? 'secili' : ''}">${KLASOR_IKON}${esc(k.ad)} <i>${say(k.id)}</i></button>`).join('')}
    ${kl().length && klasorsuz ? `<button data-klasor="-" class="${klasor === '-' && !q ? 'secili' : ''}">Klasörsüz <i>${klasorsuz}</i></button>` : ''}
    ${klasor && klasor !== '-' && !q ? `<button id="n-klasor-duzen" class="duz" aria-label="Klasörü düzenle">•••</button>` : ''}
    <button id="n-klasor-yeni" class="yeni">${IKON.arti} Klasör</button>`;
  $('#n-klasor .secili')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  $('#n-sayac').textContent = q ? `${l.length} sonuç · tüm klasörler` : `${l.length} not${klasor && klasor !== '-' ? ' · ' + klasorAdi(klasor) : ''}`;
  $('#n-izgara').innerHTML = l.map(n => {
    const ka = klasorAdi(n.klasor), etiket = ka && (q || !klasor);
    return `<button class="not-kart ${n.sabit ? 'sabit' : ''} ${secim ? 'secimde' : ''} ${secim?.has(n.id) ? 'isaretli' : ''}" data-ac="${n.id}">
      ${secim ? `<span class="not-tik">${secim.has(n.id) ? '✓' : ''}</span>` : ''}
      ${n.tur === 'tutanak' ? `<span class="not-tur">${TUTANAK_IKON}Tutanak</span>` : ''}
      <b>${esc(n.baslik || 'Başlıksız')}</b>${kartIcerik(n)}
      <small>${etiket ? `<span class="not-klasor">${KLASOR_IKON}${esc(ka)}</span>` : ''}${n.fotolar?.length ? `<span class="not-foto">${FOTO_IKON}${n.fotolar.length}</span>` : ''}${n.sabit ? '● ' : ''}${tarihYazi(tarihStr(new Date(n.guncel)))}</small></button>`;
  }).join('') || `<div class="bos" style="grid-column:1/-1">${q ? `<b>Sonuç yok</b>"${esc(q)}" hiçbir klasördeki notlarda geçmiyor.`
    : klasor ? `<b>Klasör boş</b>Yeni not ekleyin ya da sağ üstteki klasör simgesiyle notları buraya taşıyın.` : `<b>Not yok</b>Sipariş, teslimat, ekip notları…`}</div>`;
  $('#n-secim-bar')?.classList.toggle('acik', !!secim);
  if (secim) $('#n-secim-say').textContent = `${secim.size} not seçili`;
  $('#n-sec').classList.toggle('aktif', !!secim);
}

function yenile() { window.MB.yenile('notlar'); }

function kartIcerik(n) {
  if (n.tur !== 'liste') return `<p>${esc(n.metin)}</p>`;
  const l = (n.maddeler || []).filter(m => m.t.trim()), ok = l.filter(m => m.ok).length;
  return `<span class="not-ilerleme"><i style="width:${l.length ? ok / l.length * 100 : 0}%"></i></span><span class="not-ilerleme-say">${ok}/${l.length} tamam</span>
    <ul class="not-mini">${l.filter(m => !m.ok).slice(0, 4).map(m => `<li>${esc(m.t)}</li>`).join('')}</ul>`;
}

/* ---------- Şablonlar ---------- */
function sablonSec() {
  const l = sablonlar();
  altSayfa({
    baslik: 'Şablondan not',
    govde: `<p class="ipucu" style="margin-top:0">Sık kullandığınız notları (teslimat kontrolü, kapanış listesi, sipariş formu…) şablon yapın: bir notu açın › <b>Şablon yap</b>.</p>
      <div class="liste">${l.map(t => `<div class="kart"><button class="govde" data-sab="${t.id}" style="text-align:left"><div class="bas">${t.tur === 'liste' ? LISTE_IKON : ''}${esc(t.ad)}</div>
        <div class="alt">${t.tur === 'liste' ? `${(t.maddeler || []).length} maddelik liste` : esc((t.metin || '').slice(0, 60))}</div></button>
        <button class="ikon-btn" data-sab-sil="${t.id}" aria-label="Şablonu sil">${IKON.sil}</button></div>`).join('')
        || `<div class="bos"><b>Henüz şablon yok</b>Bir notu açıp alttaki "Şablon yap"a dokunun.</div>`}</div>`,    kapaninca: () => { $('#sayfa-alt').onclick = null; },
  });
  $('#sayfa-alt').onclick = e => {
    const a = e.target.closest('[data-sab]'), s2 = e.target.closest('[data-sab-sil]');
    if (s2) {
      const t = l.find(x => x.id === s2.dataset.sabSil);
      if (!onay(`"${t.ad}" şablonu silinsin mi? Bu şablondan oluşturulan notlar silinmez.`)) return;
      db().notSablonlari = l.filter(x => x.id !== t.id); kaydet(); s2.closest('.kart').remove(); bildir('Şablon silindi'); return;
    }
    if (!a) return;
    const t = l.find(x => x.id === a.dataset.sab);
    altKapat();
    setTimeout(() => duzenle(null, false, { baslik: t.baslik || t.ad, metin: t.metin || '', tur: t.tur, ...(t.tur === 'liste' ? { maddeler: t.maddeler.map(m => ({ id: id(), t: m.t, ok: false })) } : {}) }), 320);
  };
}
function sablonYap(n) {
  const ad = (prompt('Şablon adı', n.baslik || '') || '').trim();
  if (!ad) return;
  const l = sablonlar(), varolan = l.find(t => t.ad.toLocaleLowerCase('tr-TR') === ad.toLocaleLowerCase('tr-TR'));
  if (varolan && !onay(`"${ad}" adlı şablon var. Üzerine yazılsın mı?`)) return;
  const t = { id: varolan?.id || id(), ad, baslik: n.baslik, tur: n.tur === 'liste' ? 'liste' : '', metin: n.tur === 'liste' ? '' : n.metin, maddeler: n.tur === 'liste' ? n.maddeler.filter(m => m.t.trim()).map(m => ({ t: m.t })) : undefined };
  if (varolan) Object.assign(varolan, t); else l.push(t);
  kaydet(); bildir('Şablon kaydedildi · Notlar › Şablondan');
}

/* ---------- Klasör işlemleri ---------- */
function yeniKlasor() {
  const ad = (prompt('Yeni klasör adı') || '').trim();
  if (!ad) return null;
  const k = { id: id(), ad };
  kl().push(k); kaydet(); bildir('Klasör oluşturuldu');
  return k;
}

function klasorDuzenle(kid) {
  const k = kl().find(x => x.id === kid); if (!k) return;
  const adet = db().notlar.filter(n => n.klasor === kid).length;
  altSayfa({
    baslik: 'Klasör',
    govde: `<label class="alan"><span>Klasör adı</span><input id="kd-ad" value="${esc(k.ad)}"></label>
      <p class="ipucu">Bu klasörde ${adet} not var. Klasör silinirse notlar silinmez, "Klasörsüz" olarak kalır.</p>`,
    alt: `<button class="btn tehlike" id="kd-sil">${IKON.sil} Sil</button><button class="btn" id="kd-kaydet">Kaydet</button>`,
  });
  $('#kd-kaydet').onclick = () => { k.ad = $('#kd-ad').value.trim() || k.ad; kaydet(); altKapat(); setTimeout(ciz, 50); };
  $('#kd-sil').onclick = () => {
    if (!onay(`"${k.ad}" klasörü silinsin mi? İçindeki notlar silinmez.`)) return;
    const d = db();
    d.klasorler = kl().filter(x => x.id !== kid);
    d.notlar.forEach(n => { if (n.klasor === kid) delete n.klasor; });
    klasor = ''; kaydet(); altKapat(); bildir('Klasör silindi'); setTimeout(ciz, 50);
  };
}

/** Seçilen notları bir klasöre taşır */
function klasorSec(idler) {
  const d = db();
  altSayfa({
    baslik: idler.length > 1 ? `${idler.length} notu taşı` : 'Klasöre taşı',
    govde: `<div class="liste">
      ${kl().map(k => `<button class="kart" data-hedef="${k.id}"><span class="klasor-ikon">${KLASOR_IKON}</span><div class="govde"><div class="bas">${esc(k.ad)}</div>
        <div class="alt">${d.notlar.filter(n => n.klasor === k.id).length} not</div></div></button>`).join('')}
      <button class="kart" data-hedef="-"><span class="klasor-ikon">—</span><div class="govde"><div class="bas">Klasörsüz</div><div class="alt">Klasörden çıkar</div></div></button>
    </div>`,
    alt: `<button class="btn blok ikincil" id="ks-yeni-klasor">${IKON.arti} Yeni klasör</button>`,
  });
  const tasi = hedef => {
    d.notlar.forEach(n => { if (idler.includes(n.id)) { if (hedef === '-') delete n.klasor; else n.klasor = hedef; } });
    kaydet(true); altKapat();
    bildir(hedef === '-' ? 'Klasörden çıkarıldı' : `${idler.length > 1 ? idler.length + ' not' : 'Not'} "${klasorAdi(hedef)}" klasörüne taşındı`);
    secim = null; setTimeout(ciz, 50);
  };
  $$('[data-hedef]').forEach(b => b.onclick = () => tasi(b.dataset.hedef));
  $('#ks-yeni-klasor').onclick = () => { const k = yeniKlasor(); if (k) tasi(k.id); };
}

/* ---------- Not düzenleme ---------- */
function duzenle(n, sesli = false, hazir = null) {
  const yeni = !n;
  let durdur = null;
  if (!n) n = { id: id(), baslik: '', metin: '', sabit: false, guncel: Date.now(), ...(klasor && klasor !== '-' ? { klasor } : {}), ...(hazir || {}) };
  const bosMu = () => !n.baslik.trim() && !n.metin.trim() && !(n.fotolar || []).length;
  let eklendi = !yeni;
  const klasorEt = () => `${KLASOR_IKON}<span>${esc(klasorAdi(n.klasor) || 'Klasöre ekle')}</span>`;
  altSayfa({
    baslik: yeni ? 'Yeni Not' : 'Not',
    sagUst: `<button class="ikon-btn" id="nf-pin" aria-label="Sabitle" style="${n.sabit ? 'background:var(--siyah);color:var(--beyaz)' : ''}">${IKON.pin}</button>
      <button class="ikon-btn" id="nf-kopya" aria-label="Kopyala">${IKON.kopya}</button>`,
    govde: `<button class="not-klasor-sec ${n.klasor ? 'dolu' : ''}" id="nf-klasor">${klasorEt()}</button>
      <input id="nf-baslik" value="${esc(n.baslik)}" placeholder="Başlık" style="width:100%;border:0;outline:none;font-family:var(--baslik);font-stretch:condensed;font-weight:700;font-size:26px;text-transform:uppercase;padding:4px 0 10px">
      <div id="nf-icerik"></div>
      <p class="dikte-ara" id="nf-ara" hidden></p>
      <div class="foto-serit" id="nf-fotolar"></div>
      <div class="not-araclar"><button type="button" id="nf-tur">${LISTE_IKON}<span></span></button>
        <label>${FOTO_IKON}<span>Fotoğraf</span><input type="file" accept="image/*" id="nf-foto"></label>
        <button type="button" id="nf-sablon">${SABLON_IKON}<span>Şablon yap</span></button></div>`,
    alt: `<button class="btn ikincil dikte-btn" id="nf-dikte">${MIK_IKON} <span>Sesle yaz</span></button>${yeni ? '' : `<button class="btn tehlike" id="nf-sil" style="flex:none">${IKON.sil} Sil</button>`}`,
    kapaninca: () => {
      durdur?.();
      if (bosMu()) { const d = db(); d.notlar = d.notlar.filter(x => x.id !== n.id); kaydet(); }
      setTimeout(yenile, 300);
    },
  });
  const yaz = () => {
    n.baslik = $('#nf-baslik').value;
    if (n.tur === 'liste') n.metin = listeMetin(n); else n.metin = $('#nf-metin')?.value ?? n.metin;
    n.guncel = Date.now();
    if (!eklendi) { if (bosMu()) return; db().notlar.push(n); eklendi = true; }
    kaydet();
  };
  // İçerik: düz metin ya da tikli liste
  const maddeSatir = m => `<div class="nl-madde ${m.ok ? 'ok' : ''}" data-id="${m.id}"><button type="button" class="nl-tik" aria-label="İşaretle">${m.ok ? '<svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg>' : ''}</button>
    <input value="${esc(m.t)}" placeholder="Madde" enterkeyhint="next"><button type="button" class="nl-sil" aria-label="Maddeyi sil">×</button></div>`;
  const icerikCiz = () => {
    const k = $('#nf-icerik');
    if (n.tur === 'liste') {
      n.maddeler ??= [];
      const ok = n.maddeler.filter(m => m.ok).length;
      k.innerHTML = `<div class="nl-ust"><span>${ok}/${n.maddeler.length} tamam</span>${ok ? '<button type="button" id="nl-temizle">İşaretlileri kaldır</button>' : ''}${ok ? '<button type="button" id="nl-sifirla">Tikleri sıfırla</button>' : ''}</div>
        <div id="nl-liste">${n.maddeler.map(maddeSatir).join('')}</div><button type="button" class="ekle-btn" id="nl-ekle">${IKON.arti} Madde ekle</button>`;
    } else {
      k.innerHTML = `<textarea id="nf-metin" placeholder="Not yazın… ya da aşağıdan sesle yazın" style="width:100%;min-height:36vh;border:0;outline:none;font-size:17px;line-height:1.5;resize:none">${esc(n.metin)}</textarea>`;
      $('#nf-metin').oninput = yaz;
    }
    $('#nf-tur span').textContent = n.tur === 'liste' ? 'Metne çevir' : 'Listeye çevir';
  };
  const ustSay = () => { const s2 = $('.nl-ust span'); if (s2) s2.textContent = `${n.maddeler.filter(m => m.ok).length}/${n.maddeler.length} tamam`; };
  const maddeEkle = (sonra, t = '') => {
    const m = { id: id(), t, ok: false }, i = sonra ? n.maddeler.findIndex(x => x.id === sonra) + 1 : n.maddeler.length;
    n.maddeler.splice(i, 0, m); icerikCiz(); $(`.nl-madde[data-id="${m.id}"] input`)?.focus(); return m;
  };
  icerikCiz();
  const ic = $('#nf-icerik');
  ic.addEventListener('input', e => { const s2 = e.target.closest('.nl-madde'); if (s2) { n.maddeler.find(m => m.id === s2.dataset.id).t = e.target.value; yaz(); } });
  ic.addEventListener('keydown', e => {
    const s2 = e.target.closest('.nl-madde'); if (!s2) return;
    if (e.key === 'Enter') { e.preventDefault(); maddeEkle(s2.dataset.id); }
    if (e.key === 'Backspace' && !e.target.value && n.maddeler.length > 1) {
      e.preventDefault(); const i = n.maddeler.findIndex(m => m.id === s2.dataset.id); n.maddeler.splice(i, 1); yaz(); icerikCiz();
      const onceki = $$('.nl-madde input')[Math.max(0, i - 1)]; onceki?.focus();
    }
  });
  ic.addEventListener('click', e => {
    const s2 = e.target.closest('.nl-madde');
    if (e.target.closest('.nl-tik')) { const m = n.maddeler.find(x => x.id === s2.dataset.id); m.ok = !m.ok; yaz(); icerikCiz(); return; }
    if (e.target.closest('.nl-sil')) { n.maddeler = n.maddeler.filter(x => x.id !== s2.dataset.id); yaz(); icerikCiz(); return; }
    if (e.target.closest('#nl-ekle')) maddeEkle();
    if (e.target.closest('#nl-temizle')) { n.maddeler = n.maddeler.filter(m => !m.ok); yaz(); icerikCiz(); }
    if (e.target.closest('#nl-sifirla')) { n.maddeler.forEach(m => { m.ok = false; }); yaz(); icerikCiz(); bildir('Tikler sıfırlandı · liste yeniden kullanılabilir'); }
  });
  $('#nf-tur').onclick = () => {
    durdur?.();
    if (n.tur === 'liste') { n.metin = n.maddeler.filter(m => m.t.trim()).map(m => m.t).join('\n'); n.tur = ''; delete n.maddeler; }
    else { n.maddeler = (($('#nf-metin')?.value) || '').split('\n').map(t => t.replace(/^[\s•·\-–*✓☐☑]+/, '').trim()).filter(Boolean).map(t => ({ id: id(), t, ok: false })); if (!n.maddeler.length) n.maddeler.push({ id: id(), t: '', ok: false }); n.tur = 'liste'; }
    icerikCiz(); yaz();
  };
  // Fotoğraflar (IndexedDB'de; yedeğe dahil değil)
  const fotoCiz = async () => {
    const k = $('#nf-fotolar'), l = n.fotolar || [];
    k.innerHTML = l.map((f, i) => `<span class="foto-kucuk"><img data-i="${i}" alt=""><button type="button" data-fsil="${i}" aria-label="Fotoğrafı kaldır">×</button></span>`).join('');
    for (const [i, key] of l.entries()) { const b = await fotoAl(key).catch(() => null); const img = $(`#nf-fotolar img[data-i="${i}"]`); if (b && img) { img.src = URL.createObjectURL(b); img.dataset.k = key; } }
  };
  fotoCiz();
  $('#nf-foto').onchange = async e => {
    const d = e.target.files[0]; if (!d) return;
    try { (n.fotolar ??= []).push(await fotoKaydet(d, 'not')); yaz(); fotoCiz(); } catch { bildir('Fotoğraf okunamadı'); }
    e.target.value = '';
  };
  $('#nf-fotolar').onclick = e => {
    const x = e.target.closest('[data-fsil]');
    if (x) { if (!onay('Fotoğraf nottan kaldırılsın mı?')) return; const k = n.fotolar.splice(+x.dataset.fsil, 1)[0]; fotoSil(k).catch(() => {}); yaz(); fotoCiz(); return; }
    const img = e.target.closest('img');
    if (img?.src) fotoBuyut(img.src);
  };
  $('#nf-sablon').onclick = () => { yaz(); sablonYap(n); };
  $('#nf-baslik').oninput = yaz;
  // sesle yazma: dokununca dinler, tekrar dokununca durur; yazılan metin imlecin olduğu yere eklenir
  const db2 = $('#nf-dikte'), ara = $('#nf-ara');
  const durum = (aktif, araMetin) => {
    db2.classList.toggle('dinliyor', aktif);
    $('span', db2).textContent = aktif ? 'Dinliyorum · durdur' : 'Sesle yaz';
    ara.hidden = !(aktif && araMetin); ara.textContent = araMetin || '';
    if (!aktif) durdur = null;
  };
  const dikte = () => {
    if (durdur) { durdur(); return; }
    const etkin = document.activeElement; etkin?.blur?.(); // klavye durdurma düğmesini örtmesin
    let hedef = $('#nf-metin');
    if (n.tur === 'liste') { const odak = etkin?.closest?.('.nl-madde') && etkin.tagName === 'INPUT' ? etkin : null; hedef = odak || (n.maddeler.at(-1)?.t ? $(`.nl-madde[data-id="${maddeEkle().id}"] input`) : $$('.nl-madde input').at(-1)); }
    const mid = n.tur === 'liste' ? hedef?.closest('.nl-madde')?.dataset.id : null;
    const kutu = () => mid ? $(`.nl-madde[data-id="${mid}"] input`) : $('#nf-metin');
    durdur = dikteBaslat(kutu, { durum, yazildi: hedef => { hedef.dispatchEvent(new Event('input', { bubbles: true })); if (n.tur !== 'liste') yaz(); }, hata: h => bildir(dikteHataMetni(h)) });
  };
  db2.onclick = dikte;
  if (sesli) dikte();
  $('#nf-pin').onclick = e => { n.sabit = !n.sabit; yaz(); e.currentTarget.style.cssText = n.sabit ? 'background:var(--siyah);color:var(--beyaz)' : ''; bildir(n.sabit ? 'Sabitlendi' : 'Sabitleme kaldırıldı'); };
  $('#nf-kopya').onclick = () => kopyala((n.baslik ? n.baslik + '\n' : '') + (n.tur === 'liste' ? listeMetin(n) : n.metin));
  // Klasör seçimi notun içinde: küçük bir şerit açılır, not ekranı kapanmaz
  $('#nf-klasor').onclick = () => {
    const ac = $('#nf-klasor-liste');
    if (ac) { ac.remove(); return; }
    $('#nf-klasor').insertAdjacentHTML('afterend', `<div class="klasor-serit not-ici" id="nf-klasor-liste">
      ${kl().map(k => `<button data-k="${k.id}" class="${n.klasor === k.id ? 'secili' : ''}">${KLASOR_IKON}${esc(k.ad)}</button>`).join('')}
      ${n.klasor ? `<button data-k="-">Klasörden çıkar</button>` : ''}<button data-k="+" class="yeni">${IKON.arti} Yeni klasör</button></div>`);
    $('#nf-klasor-liste').onclick = e => {
      const b = e.target.closest('[data-k]'); if (!b) return;
      let k = b.dataset.k;
      if (k === '+') { const y = yeniKlasor(); if (!y) return; k = y.id; }
      if (k === '-') delete n.klasor; else n.klasor = k;
      if (eklendi || !bosMu()) yaz();
      const kb = $('#nf-klasor'); kb.innerHTML = klasorEt(); kb.classList.toggle('dolu', !!n.klasor);
      $('#nf-klasor-liste').remove();
      bildir(n.klasor ? `"${klasorAdi(n.klasor)}" klasörüne eklendi` : 'Klasörden çıkarıldı');
    };
  };
  $('#nf-sil')?.addEventListener('click', () => {
    if (!onay('Not silinsin mi?')) return;
    const d = db(); d.notlar = d.notlar.filter(x => x.id !== n.id); (n.fotolar || []).forEach(k => fotoSil(k).catch(() => {})); n.fotolar = []; kaydet(); n.baslik = n.metin = ''; altKapat(); bildir('Not silindi');
  });
  if (yeni && !sesli) setTimeout(() => $('#nf-baslik')?.focus(), 450); // sesli notta klavye açılmaz
}

function fotoBuyut(src) {
  const d = document.createElement('div');
  d.className = 'foto-buyuk'; d.innerHTML = `<img src="${src}" alt=""><button class="ikon-btn" aria-label="Kapat"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>`;
  d.onclick = () => d.remove();
  document.body.appendChild(d);
}
