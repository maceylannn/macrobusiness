// Kampanyalar: önceden tanımla, tarih aralığına göre ciro raporuna otomatik girsin, takvime hatırlatıcı ekle
import { db, kaydet } from './store.js';
import { $, $$, esc, id, sayi, girdi, bugun, tarihYazi, altSayfa, altKapat, bildir, IKON, onay } from './util.js';
import { takvimeEkle } from './ics.js';

export function kampanyaDurum(c, t = bugun()) {
  if (c.bas && t < c.bas) return 'gelecek';
  if (c.bit && t > c.bit) return 'bitti';
  return 'aktif';
}
const DURUM = { aktif: 'Aktif', gelecek: 'Yakında', bitti: 'Bitti' };

let filtre = 'aktif';

export function goster(g) {
  const d = db();
  const say = k => d.kampanyalar.filter(c => kampanyaDurum(c) === k).length;
  const liste = d.kampanyalar.filter(c => kampanyaDurum(c) === filtre)
    .sort((a, b) => (a.bit || '9999').localeCompare(b.bit || '9999'));
  g.innerHTML = `
    <div class="sayfa-baslik"><div><div class="etiket">Planla & takip et</div><h1>Kampanyalar</h1></div></div>
    <div class="segment">${['aktif', 'gelecek', 'bitti'].map(k => `<button data-f="${k}" class="${k === filtre ? 'secili' : ''}">${DURUM[k]} ${say(k) ? '· ' + say(k) : ''}</button>`).join('')}</div>
    <div class="liste">${liste.map(c => `
      <button class="kart" data-ac="${c.id}"><div class="govde"><div class="bas">${esc(c.ad)}</div>
        <div class="alt">${c.bas ? tarihYazi(c.bas) : 'Başlangıç yok'} – ${c.bit ? tarihYazi(c.bit) : 'süresiz'}${sayi(c.birimFiyat) ? ' · ' + girdi(c.birimFiyat) + ' ₺/ad.' : ''}</div></div>
        <span class="durum ${kampanyaDurum(c)}">${DURUM[kampanyaDurum(c)]}</span>${IKON.ok.replace('<svg', '<svg class="ok"')}</button>`).join('')
      || `<div class="bos"><b>${filtre === 'aktif' ? 'Aktif kampanya yok' : 'Liste boş'}</b>Kampanyayı önceden tanımlayın; tarih aralığında ciro raporuna kendiliğinden eklenir.</div>`}</div>
    <button class="ekle-btn" id="k-yeni">${IKON.arti} Yeni kampanya</button>`;
  $$('[data-f]', g).forEach(b => b.onclick = () => { filtre = b.dataset.f; yenile(); });
  $$('[data-ac]', g).forEach(b => b.onclick = () => kampanyaDuzenle(d.kampanyalar.find(c => c.id === b.dataset.ac), yenile));
  $('#k-yeni', g).onclick = () => kampanyaDuzenle(null, yenile);
}
function yenile() { window.MB.git('kampanya'); }

const sec = (ad, deger, secenekler) => `<select name="${ad}">${secenekler.map(([v, t]) => `<option value="${v}" ${v === deger ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
const anahtar = (ad, baslik, acik, aciklama = '') => `<label class="anahtar"><span>${baslik}${aciklama ? `<small>${aciklama}</small>` : ''}</span><input type="checkbox" name="${ad}" ${acik ? 'checked' : ''}></label>`;

/** Kampanya oluştur / düzenle. bitince(kampanya|null) çağrılır. */
export function kampanyaDuzenle(c, bitince) {
  const yeni = !c;
  c = c ? { ...c } : { id: id(), ad: '', bas: bugun(), bit: '', birimFiyat: '', etki: true, metrik: 'yok', adetKaynak: 'fiyat', stokTakip: false, not: '', notGoster: false, saat: '09:00' };
  altSayfa({
    baslik: yeni ? 'Yeni Kampanya' : 'Kampanya',
    govde: `<form id="kf" autocomplete="off">
      <label class="alan"><span>Kampanya adı (mesajda "… Ciro" olarak yazılır)</span><input name="ad" value="${esc(c.ad)}" placeholder="ör. Caffarel Çikolata %20" required></label>
      <div class="izgara" style="margin-top:10px">
        <label class="alan"><span>Başlangıç</span><input type="date" name="bas" value="${c.bas || ''}"></label>
        <label class="alan"><span>Bitiş</span><input type="date" name="bit" value="${c.bit || ''}"></label>
      </div>
      <div class="bolum"><div class="bolum-baslik"><h2>Ciro mesajı</h2><span class="etiket">balıktan sonra</span></div>
        ${anahtar('etki', 'Ciroya etki %', c.etki !== false, 'Kampanya cirosu ÷ net ciro')}
        <label class="alan" style="margin-top:12px"><span>Sepet hesabı</span>${sec('metrik', c.metrik, [['yok', 'Gösterme'], ['ortalama', 'Sepet başına ürün (adet)'], ['oran', 'Adet / müşteri oranı (%)'], ['ikisi', 'İkisi de']])}</label>
        <div id="metrik-ayar" style="${c.metrik === 'yok' ? 'display:none' : ''}">
          <div class="izgara" style="margin-top:10px">
            <label class="alan"><span>Satış adedi</span>${sec('adetKaynak', c.adetKaynak, [['fiyat', 'Ciro ÷ birim fiyat'], ['elle', 'Her gün elle gir']])}</label>
            <label class="alan"><span>Birim fiyat</span><input name="birimFiyat" inputmode="decimal" value="${esc(girdi(c.birimFiyat))}" placeholder="0,00"><i class="birim">₺</i></label>
          </div>
          <p class="ipucu">Satış adedi ÷ müşteri sayısı = sepet başına ortalama ürün. Örn. 40 adet ÷ 364 müşteri = 0,11 adet (≈%10,99).</p>
        </div>
        ${anahtar('stokTakip', 'Kalan stok satırı', c.stokTakip, 'Her gün kalan adet girilir, ertesi güne taşınır')}
        <label class="alan" style="margin-top:12px"><span>Not</span><input name="not" value="${esc(c.not)}" placeholder="ör. 2. ürün %50"></label>
        ${anahtar('notGoster', 'Notu mesaja italik ekle', c.notGoster, 'WhatsApp\'ta _italik_ görünür')}
      </div>
      <div class="bolum"><div class="bolum-baslik"><h2>Hatırlatıcı</h2><span class="etiket">iPhone Takvimi</span></div>
        <div class="yatay"><label class="alan"><span>Saat</span><input type="time" name="saat" value="${c.saat || '09:00'}"></label>
        <button type="button" class="btn ikincil" id="kf-takvim">${IKON.takvim} Takvime ekle</button></div>
        <p class="ipucu">Başlangıç ve bitiş günlerine alarmlı etkinlik ekler.</p>
      </div>
      ${yeni ? '' : `<button type="button" class="btn tehlike blok" id="kf-sil" style="margin-top:22px">${IKON.sil} Kampanyayı sil</button>`}
    </form>`,
    alt: `<button class="btn blok" id="kf-kaydet">Kaydet</button>`,
  });
  const f = $('#kf');
  f.metrik.onchange = () => { $('#metrik-ayar').style.display = f.metrik.value === 'yok' ? 'none' : ''; };
  const oku = () => ({
    ...c, ad: f.ad.value.trim(), bas: f.bas.value, bit: f.bit.value, etki: f.etki.checked, metrik: f.metrik.value,
    adetKaynak: f.adetKaynak.value, birimFiyat: sayi(f.birimFiyat.value) ?? '', stokTakip: f.stokTakip.checked,
    not: f.not.value.trim(), notGoster: f.notGoster.checked, saat: f.saat.value || '09:00',
  });
  $('#kf-kaydet').onclick = () => {
    const k = oku();
    if (!k.ad) { f.ad.focus(); bildir('Kampanya adı gerekli'); return; }
    if (k.bas && k.bit && k.bit < k.bas) { bildir('Bitiş, başlangıçtan önce olamaz'); return; }
    const d = db(), i = d.kampanyalar.findIndex(x => x.id === k.id);
    if (i >= 0) d.kampanyalar[i] = k; else d.kampanyalar.push(k);
    kaydet(); altKapat(); bildir(yeni ? 'Kampanya eklendi' : 'Kaydedildi');
    setTimeout(() => bitince?.(k), 320);
  };
  $('#kf-takvim').onclick = () => {
    const k = oku();
    if (!k.ad) { bildir('Önce kampanya adını yazın'); return; }
    const ev = [];
    const zaman = t => new Date(`${t}T${k.saat}`);
    if (k.bas) ev.push({ baslik: `Kampanya başlıyor: ${k.ad}`, bas: zaman(k.bas), not: k.not, alarmDk: [0] });
    if (k.bit) ev.push({ baslik: `Kampanya son gün: ${k.ad}`, bas: zaman(k.bit), not: k.not, alarmDk: [0] });
    if (!ev.length) { bildir('Tarih girin'); return; }
    takvimeEkle(ev, k.ad);
  };
  $('#kf-sil')?.addEventListener('click', () => {
    if (!onay(`"${c.ad}" silinsin mi? Geçmiş raporlarda da görünmez.`)) return;
    const d = db(); d.kampanyalar = d.kampanyalar.filter(x => x.id !== c.id); kaydet();
    altKapat(); bildir('Kampanya silindi'); setTimeout(() => bitince?.(null), 320);
  });
}
