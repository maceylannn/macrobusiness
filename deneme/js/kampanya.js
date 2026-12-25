// Kampanyalar: önceden tanımla, tarih aralığına göre ciro raporuna otomatik girsin, takvime hatırlatıcı ekle
import { db, kaydet } from './store.js';
import { $, $$, esc, id, sayi, girdi, bugun, tarihYazi, altSayfa, altKapat, bildir, IKON, onay } from './util.js';
import { kestirmeCalistir } from './kestirme.js';
import { karneAc } from './karne.js';
import { ciroBaslikta } from './rapor.js';
import { ciroYetkisi } from './yetki.js';
import { metindenKampanya, TARA_IKON } from './kampanya_metin.js';
import { listeMetni } from './ayikla.js';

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
    <div class="yatay not-ekle"><button class="ekle-btn" id="k-yeni">${IKON.arti} Yeni kampanya</button><button class="ekle-btn" id="k-metin">${TARA_IKON} Metinden kur</button></div>
    <button class="vt-giris" id="k-foto"><span><b>Fotoğraftan oku</b><small>Ürün no ve adları yazıya döner, afiş sayfalarına bölünür</small></span><i>YENİ</i></button>
    <p class="ipucu" style="margin-top:2px">Metinden kur: ekrandaki ya da kâğıttaki kampanya listesini iPhone'un "Metni Tara" özelliğiyle okutun; maddeler kendiliğinden ayrılır, düzenleyip afişe gönderebilirsiniz.</p>`;
  $$('[data-f]', g).forEach(b => b.onclick = () => { filtre = b.dataset.f; yenile(); });
  $$('[data-ac]', g).forEach(b => b.onclick = () => kampanyaDuzenle(d.kampanyalar.find(c => c.id === b.dataset.ac), yenile));
  $('#k-yeni', g).onclick = () => kampanyaDuzenle(null, yenile);
  $('#k-foto', g).onclick = () => window.MB.git('tara');
  $('#k-metin', g).onclick = () => metindenKampanya(yenile);
}
function yenile() { window.MB.yenile('kampanya'); }

const sec = (ad, deger, secenekler) => `<select name="${ad}">${secenekler.map(([v, t]) => `<option value="${v}" ${v === deger ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
const anahtar = (ad, baslik, acik, aciklama = '') => `<label class="anahtar"><span>${baslik}${aciklama ? `<small>${aciklama}</small>` : ''}</span><input type="checkbox" name="${ad}" ${acik ? 'checked' : ''}></label>`;

/** Kampanya oluştur / düzenle. bitince(kampanya|null) çağrılır. */
export function kampanyaDuzenle(c, bitince) {
  const yeni = !c;
  c = c ? { ...c, urunler: (c.urunler || []).map(u => ({ ...u })) } : { id: id(), ad: '', bas: bugun(), bit: '', birimFiyat: '', etki: true, metrik: 'yok', adetKaynak: 'satis', birim: 'AD', stokTakip: true, urunler: [], not: '', notGoster: false, saat: '09:00' };
  if (c.adetKaynak === 'elle') c.adetKaynak = 'satis';
  altSayfa({
    baslik: yeni ? 'Yeni Kampanya' : 'Kampanya', koru: true,
    govde: `<form id="kf" autocomplete="off">
      ${!yeni && ciroYetkisi() ? `<button type="button" class="btn ${kampanyaDurum(c) === 'bitti' ? '' : 'ikincil'} blok karne-btn" id="kf-karne">${IKON.grafik || IKON.pdf} Kampanya karnesi${kampanyaDurum(c) === 'bitti' ? '' : ' · şimdiye kadar'}</button>` : ''}
      <label class="alan"><span>Kampanya adı</span><input name="ad" value="${esc(c.ad)}" placeholder="ör. Caffarel Çikolata %20" required></label>
      <div class="izgara" style="margin-top:10px">
        <label class="alan"><span>Başlangıç</span><input type="date" name="bas" value="${c.bas || ''}"></label>
        <label class="alan"><span>Bitiş</span><input type="date" name="bit" value="${c.bit || ''}"></label>
      </div>
      <div class="bolum"><div class="bolum-baslik"><h2>Ciro mesajı</h2><span class="etiket">balıktan sonra</span></div>
        ${anahtar('ciroBaslik', 'Ciroyu başlıkta yaz', ciroBaslikta(c), 'Aynı ciro iki kez yazılmaz: kapalıysa ciro satış satırında kalır')}
        ${anahtar('etki', 'Ciroya etki %', c.etki !== false, 'Kampanya cirosu ÷ net ciro')}
      </div>
      <div class="bolum"><div class="bolum-baslik"><h2>Takip edilen ürünler</h2><span class="etiket">satış · ciro · stok</span></div>
        <div id="kf-urunler"></div>
        <button type="button" class="ekle-btn" id="kf-urun-ekle">${IKON.arti} Ürün ekle</button>
        <div id="kf-tek" class="izgara" style="margin-top:10px">
          <label class="alan"><span>Birim</span>${sec('birim', c.birim || 'AD', [['AD', 'Adet (AD)'], ['KG', 'Kilogram (KG)']])}</label>
          <label class="anahtar" style="border:0;padding:0 4px"><span>Stok</span><input type="checkbox" name="stokTakip" ${c.stokTakip ? 'checked' : ''}></label>
        </div>
        <p class="ipucu" id="kf-tek-ipucu">Ürün eklemezseniz kampanya tek satır olarak yazılır: <i>Satış: 6 AD | Stok: 9 AD</i>. Ürün eklerseniz her ürün ayrı satır olur, kampanya cirosu toplanır.</p>
      </div>
      <div class="bolum"><div class="bolum-baslik"><h2>Sepet hesabı</h2><span class="etiket">isteğe bağlı</span></div>
        <label class="alan"><span>Mesajda göster</span>${sec('metrik', c.metrik, [['yok', 'Gösterme'], ['ortalama', 'Sepet başına ürün (adet)'], ['oran', 'Adet / müşteri oranı (%)'], ['ikisi', 'İkisi de']])}</label>
        <div id="metrik-ayar" style="${c.metrik === 'yok' ? 'display:none' : ''}">
          <div class="izgara" style="margin-top:10px">
            <label class="alan"><span>Satış adedi</span>${sec('adetKaynak', c.adetKaynak, [['satis', 'Girilen satış (AD)'], ['fiyat', 'Ciro ÷ birim fiyat']])}</label>
            <label class="alan"><span>Birim fiyat</span><input name="birimFiyat" inputmode="decimal" value="${esc(girdi(c.birimFiyat))}" placeholder="0,00"><i class="birim">₺</i></label>
          </div>
          <p class="ipucu">Satış adedi ÷ müşteri sayısı = sepet başına ortalama ürün. Örn. 40 adet ÷ 364 müşteri = 0,11 adet (≈%10.99).</p>
        </div>
        <label class="alan" style="margin-top:12px"><span>Not</span><input name="not" value="${esc(c.not)}" placeholder="ör. 2. ürün %50"></label>
        ${anahtar('notGoster', 'Notu mesaja italik ekle', c.notGoster, 'WhatsApp\'ta _italik_ görünür')}
      </div>
      ${c.maddeler?.length ? `<div class="bolum"><div class="bolum-baslik"><h2>Kampanya listesi</h2><span class="etiket">${c.maddeler.length} madde</span></div>
        <div class="km-liste">${esc(listeMetni(c)).replace(/\*(.+?)\*/g, '<b>$1</b>').replace(/\n/g, '<br>')}</div>
        <div class="yatay" style="margin-top:10px"><button type="button" class="btn ikincil" id="kf-liste-kopya">${IKON.kopya} Kopyala</button><button type="button" class="btn ikincil" id="kf-liste-afis">${IKON.pdf} Tüm afişler</button></div></div>` : ''}
      <div class="bolum"><div class="bolum-baslik"><h2>Hatırlat & afiş</h2><span class="etiket">iPhone · PDF</span></div>
        <div class="yatay"><label class="alan"><span>Hatırlatma saati</span><input type="time" name="saat" value="${c.saat || '09:00'}"></label></div>
        <div class="yatay" style="margin-top:10px">
          <button type="button" class="btn ikincil" id="kf-hat-bas">${IKON.takvim} Başlangıç</button>
          <button type="button" class="btn ikincil" id="kf-hat-bit">${IKON.takvim} Son gün</button>
        </div>
        <button type="button" class="btn blok" id="kf-vitrin" style="margin-top:10px">${IKON.pdf} Ürünlü afiş hazırla</button>
        <button type="button" class="btn hafif blok" id="kf-afis" style="margin-top:10px">Klasik afiş hazırla</button>
        <p class="ipucu">İkisi de kampanyayı kaydeder. Ürünlü afişe ad, tarih ve ürünler birlikte geçer.</p>
      </div>
      ${yeni ? '' : `<button type="button" class="btn tehlike blok" id="kf-sil" style="margin-top:22px">${IKON.sil} Kampanyayı sil</button>`}
    </form>`,
    alt: `<button class="btn blok" id="kf-kaydet">Kaydet</button>`,
  });
  const f = $('#kf');
  const urunCiz = () => {
    $('#kf-urunler').innerHTML = c.urunler.map((u, i) => `<div class="duz-satir">
      <input data-u="${i}" data-a="ad" value="${esc(u.ad)}" placeholder="Ürün adı">
      <select class="kisa" data-u="${i}" data-a="birim"><option ${u.birim !== 'KG' ? 'selected' : ''}>AD</option><option ${u.birim === 'KG' ? 'selected' : ''}>KG</option></select>
      <label style="display:flex;align-items:center;gap:4px;font-size:11px;color:var(--gri);flex:none"><input type="checkbox" data-u="${i}" data-a="stok" ${u.stok ? 'checked' : ''}>Stok</label>
      <button type="button" class="ikon-btn" data-usil="${i}">${IKON.sil}</button></div>`).join('');
    const tek = !c.urunler.length;
    $('#kf-tek').style.display = tek ? '' : 'none';
    f.ciroBaslik.checked = ciroBaslikta(c);   // elle seçilmediyse ürün sayısına göre
  };
  urunCiz();
  $('#kf-urunler').addEventListener('input', e => { const t = e.target, i = t.dataset.u; if (i === undefined) return; c.urunler[i][t.dataset.a] = t.type === 'checkbox' ? t.checked : t.value; });
  $('#kf-urunler').addEventListener('change', e => { const t = e.target, i = t.dataset.u; if (i !== undefined) c.urunler[i][t.dataset.a] = t.type === 'checkbox' ? t.checked : t.value; });
  $('#kf-urunler').addEventListener('click', e => { const b = e.target.closest('[data-usil]'); if (b) { c.urunler.splice(+b.dataset.usil, 1); urunCiz(); } });
  $('#kf-urun-ekle').onclick = () => { c.urunler.push({ id: id(), ad: '', birim: 'AD', stok: true }); urunCiz(); $(`[data-u="${c.urunler.length - 1}"][data-a="ad"]`).focus(); };
  f.ciroBaslik.onchange = () => { c.ciroBaslik = f.ciroBaslik.checked; };
  f.metrik.onchange = () => { $('#metrik-ayar').style.display = f.metrik.value === 'yok' ? 'none' : ''; };
  const oku = () => ({
    ...c, ad: f.ad.value.trim(), bas: f.bas.value, bit: f.bit.value, etki: f.etki.checked, metrik: f.metrik.value,
    adetKaynak: f.adetKaynak.value, birimFiyat: sayi(f.birimFiyat.value) ?? '', stokTakip: f.stokTakip.checked, birim: f.birim.value,
    urunler: c.urunler.filter(u => (u.ad || '').trim()).map(u => ({ ...u, ad: u.ad.trim() })),
    not: f.not.value.trim(), notGoster: f.notGoster.checked, saat: f.saat.value || '09:00',
  });
  /** Formu doğrular ve kaydeder; eksik varsa null */
  const formKaydet = () => {
    const k = oku();
    if (!k.ad) { f.ad.focus(); bildir('Kampanya adı gerekli'); return null; }
    if (k.bas && k.bit && k.bit < k.bas) { bildir('Bitiş, başlangıçtan önce olamaz'); return null; }
    const d = db(), i = d.kampanyalar.findIndex(x => x.id === k.id);
    if (i >= 0) d.kampanyalar[i] = k; else d.kampanyalar.push(k);
    kaydet(true); return k;
  };
  $('#kf-kaydet').onclick = () => {
    const k = formKaydet(); if (!k) return;
    altKapat(); bildir(yeni ? 'Kampanya eklendi' : 'Kaydedildi');
    setTimeout(() => bitince?.(k), 320);
  };
  const hatirlat = (t, onEk) => {
    const k = oku();
    if (!k.ad) { bildir('Önce kampanya adını yazın'); return; }
    if (!k[t]) { bildir('Tarih girin'); return; }
    kestirmeCalistir({ baslik: `${onEk}: ${k.ad}`, zaman: `${k[t]}T${k.saat}`, not: k.not });
  };
  $('#kf-karne')?.addEventListener('click', () => { altKapat(); setTimeout(() => karneAc(c), 360); });
  $('#kf-hat-bas').onclick = () => hatirlat('bas', 'Kampanya başlıyor');
  $('#kf-hat-bit').onclick = () => hatirlat('bit', 'Kampanya son gün');
  $('#kf-afis').onclick = () => {
    const k = formKaydet(); if (!k) return; altKapat();
    setTimeout(() => window.MB.git('afis', { yeniAfis: { urun: k.ad, kampanyaBas: k.bas, kampanyaBit: k.bit } }), 350);
  };
  $('#kf-vitrin').onclick = () => { const k = formKaydet(); if (!k) return; altKapat(); setTimeout(() => window.MB.git('vitrin', { kampanya: k }), 350); };
  $('#kf-liste-kopya')?.addEventListener('click', async () => { const { kopyala } = await import('./util.js'); kopyala(listeMetni(c)); });
  $('#kf-liste-afis')?.addEventListener('click', async () => {
    const { kampanyaAfisleri } = await import('./afis.js');
    const idler = kampanyaAfisleri(c, c.maddeler); altKapat(); bildir(`${idler.length} taslak afiş hazırlandı`);
    setTimeout(() => window.MB.git('afis', { toplu: idler, kampanya: c.ad }), 340);
  });
  $('#kf-sil')?.addEventListener('click', () => {
    if (!onay(`"${c.ad}" silinsin mi? Geçmiş raporlarda da görünmez.`)) return;
    const d = db(); d.kampanyalar = d.kampanyalar.filter(x => x.id !== c.id); kaydet();
    altKapat(); bildir('Kampanya silindi'); setTimeout(() => bitince?.(null), 320);
  });
}
