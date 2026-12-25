// Belge ve süre takibi: sağlık raporu, hijyen sertifikası, yangın tüpü, terazi damgası…
// Süresi dolmadan önce "Bugün" kartında ve listede uyarır; istenirse iPhone'a hatırlatıcı kurar.
import { db, kaydet } from './store.js';
import { $, $$, esc, id, bugun, tarihStr, tarihYazi, altSayfa, altKapat, bildir, IKON, onay } from './util.js';
import { kestirmeCalistir } from './kestirme.js';

// Yenileme aralıkları yalnızca öneridir; kurum kurallarına göre değiştirilebilir.
export const BELGE_TUR = [
  ['Sağlık raporu', 12, 'Personel'], ['Hijyen eğitimi sertifikası', 12, 'Personel'], ['İş güvenliği eğitimi', 12, 'Personel'],
  ['Yangın tüpü dolumu', 12, 'Ekipman'], ['Terazi damga muayenesi', 24, 'Ekipman'], ['Jeneratör bakımı', 6, 'Ekipman'],
  ['Soğutma / klima bakımı', 6, 'Ekipman'], ['İlaçlama', 1, 'Mağaza'], ['Asansör muayenesi', 12, 'Mağaza'], ['Diğer', 0, ''],
];
export const belgeler = () => (db().belgeler ??= []);
const gunKaldi = b => b.bitis ? Math.round((new Date(b.bitis + 'T12:00') - new Date(bugun() + 'T12:00')) / 864e5) : null;
export function belgeDurum(b) {
  const g = gunKaldi(b), u = b.uyari ?? 30;
  if (g === null) return { k: 'yok', t: 'Tarih yok', uzun: 'Son geçerlilik tarihi girilmedi' };
  if (g < 0) return { k: 'gecti', t: `${-g} gün geçti`, uzun: `Süresi ${-g} gün önce doldu` };
  if (g === 0) return { k: 'gecti', t: 'Bugün', uzun: 'Süresi bugün doluyor' };
  if (g <= u) return { k: 'yakin', t: `${g} gün kaldı`, uzun: `Süresinin dolmasına ${g} gün kaldı` };
  return { k: 'gecerli', t: g > 60 ? `${Math.round(g / 30)} ay` : `${g} gün`, uzun: `Geçerli · ${g > 60 ? Math.round(g / 30) + ' ay' : g + ' gün'} var` };
}
export const uyarilanBelgeler = () => belgeler().filter(b => ['gecti', 'yakin'].includes(belgeDurum(b).k));
const ayEkle = (t, ay) => { const d = new Date((t || bugun()) + 'T12:00'), g = d.getDate(); d.setMonth(d.getMonth() + +ay); if (d.getDate() !== g) d.setDate(0); return tarihStr(d); }; // 31 Ağustos + 6 ay = 28 Şubat

export function belgeHtml() {
  const l = [...belgeler()].sort((a, b) => (a.bitis || '9').localeCompare(b.bitis || '9'));
  const say = k => l.filter(b => belgeDurum(b).k === k).length;
  return `<div class="belge-ozet"><div class="${say('gecti') ? 'kirmizi' : ''}"><b>${say('gecti')}</b><span>Süresi geçen</span></div><div><b>${say('yakin')}</b><span>Yaklaşan</span></div><div><b>${say('gecerli')}</b><span>Geçerli</span></div></div>
    <div class="liste">${l.map(b => { const d = belgeDurum(b); return `<button class="kart belge-kart" data-b-ac="${b.id}"><span class="belge-durum ${d.k}"></span><div class="govde" style="text-align:left">
      <div class="bas">${esc(b.tur)}${b.ad ? ` · <span style="font-weight:400">${esc(b.ad)}</span>` : ''}</div>
      <div class="alt">${b.bitis ? 'Son geçerlilik ' + tarihYazi(b.bitis) + ' ' + b.bitis.slice(0, 4) : 'Tarih girilmedi'}</div></div>
      <span class="durum ${d.k === 'gecti' ? 'gecikti' : d.k === 'yakin' ? 'aktif' : 'bitti'}">${d.t}</span></button>`; }).join('')
      || `<div class="bos"><b>Takip edilen belge yok</b>Sağlık raporu, hijyen sertifikası, yangın tüpü, terazi damgası gibi süreli belgeleri ekleyin; süresi dolmadan uyarılırsınız.</div>`}</div>
    <button class="ekle-btn" id="b-yeni">${IKON.arti} Belge ekle</button>`;
}
export function belgeBagla(g, yenile) {
  $('#b-yeni', g)?.addEventListener('click', () => belgeDuzenle(null, yenile));
  g.addEventListener('click', e => { const a = e.target.closest('[data-b-ac]'); if (a) belgeDuzenle(belgeler().find(x => x.id === a.dataset.bAc), yenile); });
}

function belgeDuzenle(b, yenile) {
  const yeni = !b;
  b = b ? { ...b } : { id: id(), tur: 'Sağlık raporu', ad: '', bitis: '', uyari: 30, aralik: 12, not: '' };
  const turSec = BELGE_TUR.map(([t, ay, grup]) => `<option value="${esc(t)}" data-ay="${ay}" ${t === b.tur ? 'selected' : ''}>${esc(t)}${grup ? ' · ' + grup : ''}</option>`).join('')
    + (BELGE_TUR.some(([t]) => t === b.tur) ? '' : `<option selected>${esc(b.tur)}</option>`);
  altSayfa({
    baslik: yeni ? 'Belge ekle' : 'Belge', koru: true,
    govde: `<form id="bf" autocomplete="off">
      ${yeni ? '' : (() => { const d = belgeDurum(b); return `<div class="belge-bant ${d.k}"><b>${d.uzun}</b><span>${b.bitis ? tarihYazi(b.bitis, true) + ' ' + b.bitis.slice(0, 4) : ''}</span></div>`; })()}
      <label class="alan"><span>Belge türü</span><select name="tur">${turSec}</select></label>
      <label class="alan" style="margin-top:10px"><span>Kişi / ekipman (isteğe bağlı)</span><input name="ad" value="${esc(b.ad)}" placeholder="ör. Ahmet Y. · Kasa 3 terazisi · Depo tüpü"></label>
      <div class="izgara" style="margin-top:10px">
        <label class="alan"><span>Son geçerlilik tarihi</span><input type="date" name="bitis" value="${b.bitis || ''}"></label>
        <label class="alan"><span>Kaç gün önce uyar</span><select name="uyari">${[7, 15, 30, 45, 60].map(n => `<option value="${n}" ${n === +(b.uyari ?? 30) ? 'selected' : ''}>${n} gün</option>`).join('')}</select></label>
        <label class="alan"><span>Yenileme aralığı</span><select name="aralik">${[[0, 'Belirsiz'], [1, '1 ay'], [3, '3 ay'], [6, '6 ay'], [12, '1 yıl'], [24, '2 yıl'], [36, '3 yıl']].map(([n, t]) => `<option value="${n}" ${n === +(b.aralik ?? 12) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      </div>
      <label class="alan" style="margin-top:10px"><span>Not</span><input name="not" value="${esc(b.not)}" placeholder="ör. firma telefonu, belge no"></label>
      <p class="ipucu">Yenileme aralıkları öneridir; kurum ve mevzuat kurallarına göre ayarlayın.</p>
      ${yeni ? '' : `<div class="yatay" style="margin-top:12px"><button type="button" class="btn" id="bf-yenile">Yenilendi</button><button type="button" class="btn ikincil" id="bf-hat">${IKON.takvim} iPhone'a hatırlat</button></div>
        <button type="button" class="btn tehlike blok" id="bf-sil" style="margin-top:10px">${IKON.sil} Sil</button>`}</form>`,
    alt: `<button class="btn blok" id="bf-kaydet">Kaydet</button>`,
  });
  const f = $('#bf');
  f.tur.onchange = () => { const ay = +f.tur.selectedOptions[0].dataset.ay; if (ay) f.aralik.value = String(ay); };
  const oku = () => Object.assign(b, { tur: f.tur.value, ad: f.ad.value.trim(), bitis: f.bitis.value, uyari: +f.uyari.value, aralik: +f.aralik.value, not: f.not.value.trim() });
  const kaydetB = () => { oku(); const l = belgeler(), i = l.findIndex(x => x.id === b.id); if (i >= 0) l[i] = b; else l.push(b); kaydet(); };
  $('#bf-kaydet').onclick = () => {
    oku(); if (!b.bitis && !onay('Son geçerlilik tarihi girilmedi. Yine de kaydedilsin mi?')) return;
    kaydetB(); altKapat(); bildir(yeni ? 'Belge eklendi' : 'Kaydedildi'); setTimeout(yenile, 300);
  };
  $('#bf-yenile')?.addEventListener('click', () => {
    oku();
    const oneri = b.aralik ? ayEkle(b.bitis && b.bitis > bugun() ? b.bitis : bugun(), b.aralik) : '';
    const t = prompt('Yeni son geçerlilik tarihi (GG.AA.YYYY)', oneri ? oneri.split('-').reverse().join('.') : '');
    if (!t) return;
    const m = t.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{4})/); if (!m || +m[2] < 1 || +m[2] > 12 || +m[1] < 1 || +m[1] > new Date(+m[3], +m[2], 0).getDate()) { bildir('Tarih okunamadı'); return; }
    f.bitis.value = b.bitis = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; b.yenilenme = Date.now();
    kaydetB(); altKapat(); bildir('Belge yenilendi'); setTimeout(yenile, 300);
  });
  $('#bf-hat')?.addEventListener('click', () => {
    oku(); if (!b.bitis) { bildir('Önce tarih girin'); return; }
    const d = new Date(b.bitis + 'T09:00'); d.setDate(d.getDate() - (b.uyari ?? 30));
    const z = d < new Date() ? new Date(Date.now() + 3600000) : d; // uyarı günü geçtiyse bir saat sonra
    kaydetB();
    kestirmeCalistir({ baslik: `Belge yenile: ${b.tur}${b.ad ? ' · ' + b.ad : ''}`, zaman: `${tarihStr(z)}T${z.toTimeString().slice(0, 5)}`, not: `Son geçerlilik: ${tarihYazi(b.bitis)} ${b.bitis.slice(0, 4)}` });
  });
  $('#bf-sil')?.addEventListener('click', () => {
    if (!onay('Belge kaydı silinsin mi?')) return;
    db().belgeler = belgeler().filter(x => x.id !== b.id); kaydet(); altKapat(); bildir('Silindi'); setTimeout(yenile, 300);
  });
}
