// Notlar: hızlı not, sabitleme, klasörler, arama (tüm klasörlerde), otomatik kayıt
import { db, kaydet } from './store.js';
import { dikteBaslat, dikteHataMetni, MIK_IKON } from './dikte.js';
import { $, $$, esc, id, tarihYazi, tarihStr, altSayfa, altKapat, bildir, kopyala, IKON, onay } from './util.js';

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
    <div class="eylem-bar secim-bar" id="n-secim-bar"><span id="n-secim-say"></span>
      <button class="btn ikincil" id="n-secim-vazgec">Vazgeç</button><button class="btn" id="n-tasi">${KLASOR_IKON} Taşı</button></div>`;
  $('#n-ara', g).oninput = e => { arama = e.target.value; ciz(); };
  $('#n-yeni', g).onclick = $('#n-yeni-ust').onclick = () => duzenle(null);
  $('#n-sesli', g).onclick = () => duzenle(null, true);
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
    duzenle(d.notlar.find(n => n.id === b.dataset.ac));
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
      <b>${esc(n.baslik || 'Başlıksız')}</b><p>${esc(n.metin)}</p>
      <small>${etiket ? `<span class="not-klasor">${KLASOR_IKON}${esc(ka)}</span>` : ''}${n.sabit ? '● ' : ''}${tarihYazi(tarihStr(new Date(n.guncel)))}</small></button>`;
  }).join('') || `<div class="bos" style="grid-column:1/-1">${q ? `<b>Sonuç yok</b>"${esc(q)}" hiçbir klasördeki notlarda geçmiyor.`
    : klasor ? `<b>Klasör boş</b>Yeni not ekleyin ya da sağ üstteki klasör simgesiyle notları buraya taşıyın.` : `<b>Not yok</b>Sipariş, teslimat, ekip notları…`}</div>`;
  $('#n-secim-bar')?.classList.toggle('acik', !!secim);
  if (secim) $('#n-secim-say').textContent = `${secim.size} not seçili`;
  $('#n-sec').classList.toggle('aktif', !!secim);
}

function yenile() { window.MB.git('notlar'); }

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
function duzenle(n, sesli = false) {
  const yeni = !n;
  let durdur = null;
  if (!n) n = { id: id(), baslik: '', metin: '', sabit: false, guncel: Date.now(), ...(klasor && klasor !== '-' ? { klasor } : {}) };
  let eklendi = !yeni;
  const klasorEt = () => `${KLASOR_IKON}<span>${esc(klasorAdi(n.klasor) || 'Klasöre ekle')}</span>`;
  altSayfa({
    baslik: yeni ? 'Yeni Not' : 'Not',
    sagUst: `<button class="ikon-btn" id="nf-pin" aria-label="Sabitle" style="${n.sabit ? 'background:var(--siyah);color:#fff' : ''}">${IKON.pin}</button>
      <button class="ikon-btn" id="nf-kopya" aria-label="Kopyala">${IKON.kopya}</button>`,
    govde: `<button class="not-klasor-sec ${n.klasor ? 'dolu' : ''}" id="nf-klasor">${klasorEt()}</button>
      <input id="nf-baslik" value="${esc(n.baslik)}" placeholder="Başlık" style="width:100%;border:0;outline:none;font-family:var(--baslik);font-stretch:condensed;font-weight:700;font-size:26px;text-transform:uppercase;padding:4px 0 10px">
      <textarea id="nf-metin" placeholder="Not yazın… ya da aşağıdan sesle yazın" style="width:100%;min-height:42vh;border:0;outline:none;font-size:17px;line-height:1.5;resize:none">${esc(n.metin)}</textarea>
      <p class="dikte-ara" id="nf-ara" hidden></p>`,
    alt: `<button class="btn ikincil dikte-btn" id="nf-dikte">${MIK_IKON} <span>Sesle yaz</span></button>${yeni ? '' : `<button class="btn tehlike" id="nf-sil" style="flex:none">${IKON.sil} Sil</button>`}`,
    kapaninca: () => {
      durdur?.();
      if (!n.baslik.trim() && !n.metin.trim()) { const d = db(); d.notlar = d.notlar.filter(x => x.id !== n.id); kaydet(); }
      setTimeout(yenile, 300);
    },
  });
  const yaz = () => {
    n.baslik = $('#nf-baslik').value; n.metin = $('#nf-metin').value; n.guncel = Date.now();
    if (!eklendi) { db().notlar.push(n); eklendi = true; }
    kaydet();
  };
  $('#nf-baslik').oninput = yaz; $('#nf-metin').oninput = yaz;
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
    durdur = dikteBaslat($('#nf-metin'), { durum, yazildi: yaz, hata: h => bildir(dikteHataMetni(h)) });
  };
  db2.onclick = dikte;
  if (sesli) dikte();
  $('#nf-pin').onclick = e => { n.sabit = !n.sabit; yaz(); e.currentTarget.style.cssText = n.sabit ? 'background:var(--siyah);color:#fff' : ''; bildir(n.sabit ? 'Sabitlendi' : 'Sabitleme kaldırıldı'); };
  $('#nf-kopya').onclick = () => kopyala((n.baslik ? n.baslik + '\n' : '') + n.metin);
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
      if (eklendi || n.baslik.trim() || n.metin.trim()) yaz();
      const kb = $('#nf-klasor'); kb.innerHTML = klasorEt(); kb.classList.toggle('dolu', !!n.klasor);
      $('#nf-klasor-liste').remove();
      bildir(n.klasor ? `"${klasorAdi(n.klasor)}" klasörüne eklendi` : 'Klasörden çıkarıldı');
    };
  };
  $('#nf-sil')?.addEventListener('click', () => {
    if (!onay('Not silinsin mi?')) return;
    const d = db(); d.notlar = d.notlar.filter(x => x.id !== n.id); kaydet(); n.baslik = n.metin = ''; altKapat(); bildir('Not silindi');
  });
  if (yeni) setTimeout(() => $('#nf-baslik')?.focus(), 450);
}
