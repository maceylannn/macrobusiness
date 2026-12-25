// Müşteriye geri dönüş listesi: "ürün gelince arayacağız / siparişiniz hazır" denen müşteriler.
// Bilgiler yalnızca bu telefonda durur; iş bitince silinmesi önerilir (KVKK: en az bilgi, en kısa süre).
import { db, kaydet } from './store.js';
import { $, $$, esc, id, bugun, tarihYazi, altSayfa, altKapat, bildir, IKON, onay } from './util.js';

const TEL_IKON = '<svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>';
const KONU = ['Ürün geldi', 'Sipariş hazır', 'Ön sipariş', 'İade / değişim', 'Bilgi verilecek'];
export const musteriler = () => (db().musteriler ??= []);
export const bekleyenMusteri = () => musteriler().filter(m => !m.tamam);

/** WhatsApp numarası: 0532… / 532… / +90532… → 90532… */
export function telNo(t) {
  let n = String(t || '').replace(/\D/g, '');
  if (n.startsWith('0')) n = n.slice(1);
  if (n.length === 10) n = '90' + n;
  return n;
}
const gunOnce = ts => { const g = Math.floor((Date.now() - ts) / 864e5); return g <= 0 ? 'bugün' : g === 1 ? 'dün' : `${g} gün önce`; };
const mesajSablon = (m, tur) => {
  const mag = db().sablon?.magaza || 'mağazamız';
  const ad = m.ad ? ` ${m.ad}` : '';
  const urun = m.urun ? `${m.urun} ` : '';
  return {
    geldi: `Merhaba${ad}, ${mag}'dan yazıyoruz. Sorduğunuz ${urun || 'ürün '}mağazamıza ulaştı; dilediğiniz zaman uğrayabilirsiniz. İyi günler dileriz.`,
    hazir: `Merhaba${ad}, ${mag}'dan yazıyoruz. ${urun ? urun + 'siparişiniz' : 'Siparişiniz'} hazır; dilediğiniz zaman mağazamızdan teslim alabilirsiniz. İyi günler dileriz.`,
    bilgi: `Merhaba${ad}, ${mag}'dan yazıyoruz. ${urun ? urun + 'hakkındaki' : ''} talebinizle ilgili bilgi vermek istedik: `,
  }[tur];
};

/** Hatırlat sekmesindeki "Müşteri" görünümü */
export function musteriHtml() {
  const l = musteriler(), bek = l.filter(m => !m.tamam).sort((a, b) => (a.hedef || '9') .localeCompare(b.hedef || '9') || a.eklenme - b.eklenme), biten = l.filter(m => m.tamam).sort((a, b) => b.tamamZaman - a.tamamZaman);
  const kart = m => `<div class="kart musteri-kart ${m.tamam ? 'bitti' : ''}" data-m="${m.id}">
    <button class="ikon-btn tik ${m.tamam ? 'dolu' : ''}" data-m-tamam="${m.id}" aria-label="${m.tamam ? 'Geri al' : 'Haber verildi'}">${m.tamam ? '<svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg>' : ''}</button>
    <button class="govde" data-m-ac="${m.id}" style="text-align:left"><div class="bas">${esc(m.ad || 'İsimsiz')}${m.konu ? ` <small class="konu-cip">${esc(m.konu)}</small>` : ''}</div>
      <div class="alt">${esc(m.urun || '')}${m.urun && m.tel ? ' · ' : ''}${esc(m.tel || '')}</div>
      <div class="alt" style="color:var(--acik)">${m.tamam ? 'Haber verildi ' + gunOnce(m.tamamZaman) : `Eklendi ${gunOnce(m.eklenme)}${m.hedef ? ' · beklenen ' + tarihYazi(m.hedef) : ''}`}</div></button>
    ${!m.tamam && m.tel ? `<span class="musteri-eylem"><a class="ikon-btn" href="tel:+${telNo(m.tel)}" aria-label="Ara">${TEL_IKON}</a><button class="ikon-btn" data-m-wa="${m.id}" aria-label="WhatsApp">${IKON.wa}</button></span>` : ''}</div>`;
  return `<p class="ipucu" style="margin-top:0">"Ürün gelince haber vereceğiz" dediğiniz müşteriler. Bilgiler yalnızca bu telefonda saklanır; haber verdikten sonra silmeniz önerilir.</p>
    <div class="liste">${bek.map(kart).join('') || `<div class="bos"><b>Bekleyen müşteri yok</b>Müşteri bir ürün ya da sipariş için haber beklediğinde buraya ekleyin.</div>`}</div>
    <button class="ekle-btn" id="m-yeni">${IKON.arti} Müşteri ekle</button>
    ${biten.length ? `<div class="bolum"><div class="bolum-baslik"><h2>Haber verilenler</h2><span class="bb-sag"><span class="etiket">${biten.length}</span><button type="button" class="temizle-btn" id="m-temizle">${IKON.sil} Temizle</button></span></div>
      <div class="liste">${biten.slice(0, 20).map(kart).join('')}</div></div>` : ''}`;
}
export function musteriBagla(g, yenile) {
  $('#m-yeni', g)?.addEventListener('click', () => musteriDuzenle(null, yenile));
  $('#m-temizle', g)?.addEventListener('click', () => {
    const n = musteriler().filter(m => m.tamam).length;
    if (!onay(`Haber verilen ${n} müşteri kaydı silinsin mi? Bu işlem geri alınamaz.`)) return;
    db().musteriler = musteriler().filter(m => !m.tamam); kaydet(); bildir('Temizlendi'); yenile();
  });
  g.addEventListener('click', e => {
    const t = e.target.closest('[data-m-tamam]'), a = e.target.closest('[data-m-ac]'), w = e.target.closest('[data-m-wa]');
    if (t) { const m = musteriler().find(x => x.id === t.dataset.mTamam); m.tamam = !m.tamam; m.tamamZaman = Date.now(); kaydet(); t.closest('.kart').style.opacity = '.35'; setTimeout(yenile, 250); }
    if (a) musteriDuzenle(musteriler().find(x => x.id === a.dataset.mAc), yenile);
    if (w) mesajGonder(musteriler().find(x => x.id === w.dataset.mWa), yenile);
  });
}

function musteriDuzenle(m, yenile) {
  const yeni = !m;
  m = m ? { ...m } : { id: id(), ad: '', tel: '', urun: '', konu: 'Ürün geldi', hedef: '', not: '', eklenme: Date.now(), tamam: false };
  altSayfa({
    baslik: yeni ? 'Müşteri ekle' : 'Müşteri', koru: true,
    govde: `<form id="mf" autocomplete="off">
      <div class="cip-serit sar" id="mf-konu">${KONU.map(k => `<button type="button" data-k="${k}" class="${k === m.konu ? 'secili' : ''}">${k}</button>`).join('')}</div>
      <label class="alan" style="margin-top:12px"><span>Ad soyad</span><input name="ad" value="${esc(m.ad)}" placeholder="ör. Ayşe Yılmaz" autocapitalize="words"></label>
      <label class="alan" style="margin-top:10px"><span>Telefon</span><input name="tel" type="tel" inputmode="tel" value="${esc(m.tel)}" placeholder="05xx xxx xx xx"></label>
      <label class="alan" style="margin-top:10px"><span>Ürün / sipariş</span><input name="urun" value="${esc(m.urun)}" placeholder="ör. Kuzu kapama 2 kg"></label>
      <label class="alan" style="margin-top:10px"><span>Beklenen tarih (isteğe bağlı)</span><input name="hedef" type="date" value="${m.hedef || ''}"></label>
      <label class="alan" style="margin-top:10px"><span>Not</span><input name="not" value="${esc(m.not)}" placeholder="ör. öğleden sonra aranmak istiyor"></label>
      <p class="ipucu">Müşteriye haber vereceğinizi ve numarasını yalnızca bunun için kaydettiğinizi söyleyin. Haber verdikten sonra kaydı silin.</p>
      ${yeni ? '' : `<button type="button" class="btn tehlike blok" id="mf-sil" style="margin-top:12px">${IKON.sil} Sil</button>`}</form>`,
    alt: `<button class="btn blok" id="mf-kaydet">Kaydet</button>`,
  });
  const f = $('#mf');
  $('#mf-konu').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; m.konu = b.dataset.k; $$('#mf-konu button').forEach(x => x.classList.toggle('secili', x === b)); };
  $('#mf-kaydet').onclick = () => {
    Object.assign(m, { ad: f.ad.value.trim(), tel: f.tel.value.trim(), urun: f.urun.value.trim(), hedef: f.hedef.value, not: f.not.value.trim() });
    if (!m.ad && !m.tel) { bildir('Ad ya da telefon girin'); return; }
    const l = musteriler(), i = l.findIndex(x => x.id === m.id);
    if (i >= 0) l[i] = m; else l.push(m);
    kaydet(); altKapat(); bildir(yeni ? 'Müşteri eklendi' : 'Kaydedildi'); setTimeout(yenile, 300);
  };
  $('#mf-sil')?.addEventListener('click', () => {
    if (!onay('Müşteri kaydı silinsin mi?')) return;
    db().musteriler = musteriler().filter(x => x.id !== m.id); kaydet(); altKapat(); bildir('Silindi'); setTimeout(yenile, 300);
  });
}

function mesajGonder(m, yenile) {
  let tur = m.konu === 'Sipariş hazır' || m.konu === 'Ön sipariş' ? 'hazir' : m.konu === 'Bilgi verilecek' || m.konu === 'İade / değişim' ? 'bilgi' : 'geldi';
  altSayfa({
    baslik: `WhatsApp · ${m.ad || m.tel}`,
    govde: `<div class="cip-serit sar" id="mg-tur">${[['geldi', 'Ürün geldi'], ['hazir', 'Sipariş hazır'], ['bilgi', 'Bilgi']].map(([k, t]) => `<button type="button" data-t="${k}" class="${k === tur ? 'secili' : ''}">${t}</button>`).join('')}</div>
      <label class="alan" style="margin-top:12px"><span>Mesaj (düzenleyebilirsiniz)</span><textarea id="mg-metin" rows="6">${esc(mesajSablon(m, tur))}</textarea></label>
      <label class="anahtar" style="margin-top:8px"><span>Gönderince "haber verildi" işaretle</span><input type="checkbox" id="mg-isaret" checked></label>`,
    alt: `<button class="btn wa blok" id="mg-gonder">${IKON.wa} WhatsApp'ta aç</button>`,
  });
  $('#mg-tur').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; tur = b.dataset.t; $$('#mg-tur button').forEach(x => x.classList.toggle('secili', x === b)); $('#mg-metin').value = mesajSablon(m, tur); };
  $('#mg-gonder').onclick = () => {
    const t = encodeURIComponent($('#mg-metin').value), no = telNo(m.tel);
    if ($('#mg-isaret').checked) { const x = musteriler().find(y => y.id === m.id); x.tamam = true; x.tamamZaman = Date.now(); kaydet(true); }
    altKapat(); setTimeout(yenile, 300);
    const once = Date.now();
    location.href = `whatsapp://send?phone=${no}&text=${t}`;
    setTimeout(() => { if (!document.hidden && Date.now() - once < 2500) location.href = `https://wa.me/${no}?text=${t}`; }, 1200);
  };
}
