// Notlar: hızlı not, sabitleme, arama, otomatik kayıt
import { db, kaydet } from './store.js';
import { $, $$, esc, id, tarihYazi, tarihStr, altSayfa, altKapat, bildir, kopyala, IKON, onay } from './util.js';

let arama = '';

export function goster(g) {
  const d = db();
  const q = arama.toLocaleLowerCase('tr-TR');
  const liste = d.notlar.filter(n => !q || (n.baslik + ' ' + n.metin).toLocaleLowerCase('tr-TR').includes(q))
    .sort((a, b) => (b.sabit - a.sabit) || (b.guncel - a.guncel));
  $('#ust-sag').innerHTML = `<button class="ikon-btn" id="n-yeni-ust" aria-label="Yeni not">${IKON.arti}</button>`;
  g.innerHTML = `
    <div class="sayfa-baslik"><div><div class="etiket">${d.notlar.length} not</div><h1>Notlar</h1></div></div>
    <div class="arama">${IKON.ara}<input id="n-ara" type="search" placeholder="Notlarda ara" value="${esc(arama)}"></div>
    <div class="not-izgara" id="n-izgara">${kartlar(liste)}</div>
    <button class="ekle-btn" id="n-yeni">${IKON.arti} Yeni not</button>`;
  $('#n-ara', g).oninput = e => { arama = e.target.value; const q2 = arama.toLocaleLowerCase('tr-TR');
    $('#n-izgara').innerHTML = kartlar(d.notlar.filter(n => (n.baslik + ' ' + n.metin).toLocaleLowerCase('tr-TR').includes(q2)).sort((a, b) => (b.sabit - a.sabit) || (b.guncel - a.guncel))); bagla(); };
  $('#n-yeni', g).onclick = $('#n-yeni-ust').onclick = () => duzenle(null);
  bagla();
}
function kartlar(l) {
  return l.map(n => `<button class="not-kart ${n.sabit ? 'sabit' : ''}" data-ac="${n.id}">
      <b>${esc(n.baslik || 'Başlıksız')}</b><p>${esc(n.metin)}</p><small>${n.sabit ? '● ' : ''}${tarihYazi(tarihStr(new Date(n.guncel)))}</small></button>`).join('')
    || `<div class="bos" style="grid-column:1/-1"><b>Not yok</b>Sipariş, teslimat, ekip notları…</div>`;
}
function bagla() { $$('[data-ac]', $('#n-izgara')).forEach(b => b.onclick = () => duzenle(db().notlar.find(n => n.id === b.dataset.ac))); }
function yenile() { window.MB.git('notlar'); }

function duzenle(n) {
  const yeni = !n;
  if (!n) n = { id: id(), baslik: '', metin: '', sabit: false, guncel: Date.now() };
  let eklendi = !yeni;
  altSayfa({
    baslik: yeni ? 'Yeni Not' : 'Not',
    sagUst: `<button class="ikon-btn" id="nf-pin" aria-label="Sabitle" style="${n.sabit ? 'background:var(--siyah);color:#fff' : ''}">${IKON.pin}</button>
      <button class="ikon-btn" id="nf-kopya" aria-label="Kopyala">${IKON.kopya}</button>`,
    govde: `<input id="nf-baslik" value="${esc(n.baslik)}" placeholder="Başlık" style="width:100%;border:0;outline:none;font-family:var(--baslik);font-stretch:condensed;font-weight:700;font-size:26px;text-transform:uppercase;padding:4px 0 10px">
      <textarea id="nf-metin" placeholder="Not yazın…" style="width:100%;min-height:42vh;border:0;outline:none;font-size:17px;line-height:1.5;resize:none">${esc(n.metin)}</textarea>`,
    alt: yeni ? '' : `<button class="btn tehlike" id="nf-sil">${IKON.sil} Sil</button>`,
    kapaninca: () => {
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
  $('#nf-pin').onclick = e => { n.sabit = !n.sabit; yaz(); e.currentTarget.style.cssText = n.sabit ? 'background:var(--siyah);color:#fff' : ''; bildir(n.sabit ? 'Sabitlendi' : 'Sabitleme kaldırıldı'); };
  $('#nf-kopya').onclick = () => kopyala((n.baslik ? n.baslik + '\n' : '') + n.metin);
  $('#nf-sil')?.addEventListener('click', () => {
    if (!onay('Not silinsin mi?')) return;
    const d = db(); d.notlar = d.notlar.filter(x => x.id !== n.id); kaydet(); n.baslik = n.metin = ''; altKapat(); bildir('Not silindi');
  });
  if (yeni) setTimeout(() => $('#nf-baslik')?.focus(), 450);
}
