// Metinden kampanya: iPhone "Metni Tara" ile ekrandaki/kâğıttaki yazı kutuya alınır,
// maddelere ayrılır, kullanıcı düzenler; sonra kampanya olarak kaydedilir, alt alta liste olarak paylaşılır
// ya da her madde için taslak afiş hazırlanıp Afiş ekranına geçilir.
import { db, kaydet } from './store.js';
import { $, $$, esc, id, sayi, girdi, altSayfa, altKapat, bildir, kopyala, IKON } from './util.js';
import { ayikla, maddeOzet, listeMetni } from './ayikla.js';

export const TARA_IKON = '<svg viewBox="0 0 24 24"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M8 9h8M8 12h8M8 15h5"/></svg>';
const TUR = { fiyat: 'Fiyat', carpili: 'Çarpılı fiyat', yuzde: '% İndirim', money: '% Money iade', ikinci: '2. üründe %', al_ode: 'X al Y öde', al_iade: 'X al Y iade', hediye: '1+1 hediye', hediye_fiyat: '1+1 hediye + fiyat', '': 'Yalnızca ürün' };
const ALAN = { fiyat: ['fiyat'], carpili: ['eskiFiyat', 'fiyat'], yuzde: ['yuzde'], money: ['yuzde'], ikinci: ['yuzde'], al_ode: ['x', 'y'], al_iade: ['x', 'y'], hediye: ['x', 'y'], hediye_fiyat: ['x', 'y', 'fiyat'], '': [] };
const ALAN_AD = { fiyat: 'Fiyat ₺', eskiFiyat: 'Eski fiyat ₺', yuzde: '%', x: 'Al', y: '' };

export function metindenKampanya(bitince) {
  let k = { ad: '', bas: '', bit: '', maddeler: [] };
  altSayfa({
    baslik: 'Metinden kampanya', koru: true,
    govde: `
      <div class="tara-rehber">
        <div class="tara-simge">${TARA_IKON}</div>
        <ol><li>Aşağıdaki kutuya <b>dokunup basılı tutun</b></li><li><b>Metni Tara</b>'ya dokunun</li><li>Kamerayı ekrana ya da kâğıda tutun, <b>Ekle</b>'ye basın</li></ol>
      </div>
      <p class="ipucu" style="margin:8px 2px 0">Fotoğrafı önceden çektiyseniz: Fotoğraflar'da yazıya basılı tutun › Tümünü Seç › Kopyala, sonra buraya yapıştırın. WhatsApp'tan gelen alt alta listeyi de olduğu gibi yapıştırabilirsiniz.</p>
      <label class="alan" style="margin-top:12px"><span>Kampanya metni</span><textarea id="km-metin" rows="6" placeholder="Basılı tutun › Metni Tara"></textarea></label>
      <div class="yatay" style="margin-top:10px"><button type="button" class="btn ikincil" id="km-yapistir" style="flex:none;padding:0 16px">${IKON.kopya} Yapıştır</button><button type="button" class="btn" id="km-ayir">Maddelere ayır</button></div>
      <div id="km-sonuc"></div>`,
    alt: `<button class="btn ikincil" id="km-paylas" disabled style="flex:none;padding:0 14px;order:3" aria-label="Listeyi paylaş">${IKON.paylas}</button><button class="btn ikincil" id="km-vitrin" disabled style="flex:1 1 40%;padding:0 8px;white-space:nowrap">Ürünlü afiş</button><button class="btn ikincil" id="km-afis" disabled style="flex:1 1 40%;padding:0 8px;white-space:nowrap">Tek tek afiş</button><button class="btn" id="km-kaydet" disabled style="flex:1;order:4">Kaydet</button>`,
  });
  $('#km-kaydet').parentElement.style.flexWrap = 'wrap';
  const alan = $('#km-metin');
  setTimeout(() => alan.focus(), 450);
  $('#km-yapistir').onclick = async () => {
    try { const t = await navigator.clipboard.readText(); if (!t) throw 0; alan.value = (alan.value ? alan.value + '\n' : '') + t; ayir(); }
    catch { alan.focus(); bildir('Kutuya basılı tutup "Yapıştır"a dokunun'); }
  };
  const ayir = () => {
    const r = ayikla(alan.value);
    if (!r.maddeler.length && !r.ad) { bildir('Metinde madde bulunamadı. Metni kontrol edin.'); return; }
    k = { ...r, ad: r.ad || k.ad, bas: r.bas || k.bas, bit: r.bit || k.bit };
    sonucCiz();
    $('#km-sonuc').scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  $('#km-ayir').onclick = ayir;

  const satir = (m, i) => `<div class="km-madde" data-i="${i}">
    <div class="km-ust"><span class="km-no">${i + 1}</span><input data-a="ad" value="${esc(m.ad)}" placeholder="Ürün adı">
      <span class="km-sira"><button type="button" class="ikon-btn" data-yukari="${i}" aria-label="Yukarı" ${i ? '' : 'disabled'}>${IKON.yukari}</button><button type="button" class="ikon-btn" data-sil="${i}" aria-label="Sil">${IKON.sil}</button></span></div>
    <div class="km-alt"><select data-a="tur">${Object.entries(TUR).map(([v, t]) => `<option value="${v}" ${v === (m.tur || '') ? 'selected' : ''}>${t}</option>`).join('')}</select>
      ${(ALAN[m.tur || ''] || []).map(a => `<label class="km-kucuk"><span>${a === 'y' ? ({ al_ode: 'Öde', al_iade: 'İade', hediye: 'Hediye', hediye_fiyat: 'Hediye' }[m.tur]) : ALAN_AD[a]}</span><input data-a="${a}" inputmode="decimal" value="${esc(girdi(m[a]))}"></label>`).join('')}</div></div>`;
  const ozetCiz = () => {
    $('#km-liste-metin').innerHTML = esc(listeMetni(k)).replace(/\*(.+?)\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
    $('#km-say').textContent = `${k.maddeler.length} madde`;
    ['#km-paylas', '#km-vitrin', '#km-afis', '#km-kaydet'].forEach(s => $(s).disabled = !k.maddeler.length && !k.ad);
  };
  const sonucCiz = () => {
    const az = k.maddeler.length <= 8;
    $('#km-sonuc').innerHTML = `
      <div class="bolum"><div class="bolum-baslik"><h2>Kampanya</h2><span class="etiket">kontrol edin</span></div>
        <label class="alan"><span>Kampanya adı</span><input id="km-ad" value="${esc(k.ad)}" placeholder="ör. Yılbaşı Şarküteri"></label>
        <div class="izgara" style="margin-top:10px"><label class="alan"><span>Başlangıç</span><input type="date" id="km-bas" value="${k.bas}"></label><label class="alan"><span>Bitiş</span><input type="date" id="km-bit" value="${k.bit}"></label></div></div>
      <div class="bolum"><div class="bolum-baslik"><h2>Maddeler</h2><span class="etiket" id="km-say"></span></div>
        <div id="km-maddeler">${k.maddeler.map(satir).join('')}</div>
        <button type="button" class="ekle-btn" id="km-ekle">${IKON.arti} Madde ekle</button>
        <label class="anahtar" style="margin-top:6px"><span>Ürünleri ciro takibine ekle<small>Ciro ekranında bu kampanyanın altında her ürün ayrı satır olur${az ? '' : ' (uzun listelerde kapalı önerilir)'}</small></span><input type="checkbox" id="km-takip" ${az ? 'checked' : ''}></label></div>
      <div class="bolum"><div class="bolum-baslik"><h2>Alt alta liste</h2><span class="etiket">WhatsApp</span></div>
        <div class="km-liste" id="km-liste-metin"></div>
        <button type="button" class="btn ikincil blok" id="km-kopya" style="margin-top:10px">${IKON.kopya} Listeyi kopyala</button></div>`;
    ozetCiz();
  };
  const sonuc = $('#km-sonuc');
  sonuc.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'km-ad') k.ad = t.value; else if (t.id === 'km-bas') k.bas = t.value; else if (t.id === 'km-bit') k.bit = t.value;
    const sat = t.closest('.km-madde');
    if (sat && t.dataset.a && t.dataset.a !== 'tur') { const m = k.maddeler[+sat.dataset.i], a = t.dataset.a; m[a] = a === 'ad' ? t.value : (sayi(t.value) ?? ''); }
    ozetCiz();
  });
  sonuc.addEventListener('change', e => {
    const t = e.target, sat = t.closest('.km-madde');
    if (sat && t.dataset.a === 'tur') {
      const m = k.maddeler[+sat.dataset.i]; m.tur = t.value;
      if (['al_ode', 'al_iade', 'hediye', 'hediye_fiyat'].includes(m.tur)) { m.x ||= m.tur.startsWith('hediye') ? 1 : 2; m.y ||= 1; }
      if (['yuzde', 'money', 'ikinci'].includes(m.tur)) m.yuzde ||= m.tur === 'ikinci' ? 50 : 25;
      sat.outerHTML = satir(m, +sat.dataset.i); ozetCiz();
    }
  });
  sonuc.addEventListener('click', e => {
    const y = e.target.closest('[data-yukari]'), s = e.target.closest('[data-sil]');
    if (y) { const i = +y.dataset.yukari; [k.maddeler[i - 1], k.maddeler[i]] = [k.maddeler[i], k.maddeler[i - 1]]; $('#km-maddeler').innerHTML = k.maddeler.map(satir).join(''); ozetCiz(); }
    if (s) { k.maddeler.splice(+s.dataset.sil, 1); $('#km-maddeler').innerHTML = k.maddeler.map(satir).join(''); ozetCiz(); }
    if (e.target.closest('#km-ekle')) { k.maddeler.push({ ad: '', fiyat: '', eskiFiyat: '', tur: 'fiyat' }); $('#km-maddeler').innerHTML = k.maddeler.map(satir).join(''); ozetCiz(); $$('#km-maddeler [data-a="ad"]').at(-1).focus(); }
    if (e.target.closest('#km-kopya')) kopyala(listeMetni(temiz()));
  });
  const temiz = () => ({ ...k, ad: (k.ad || '').trim(), maddeler: k.maddeler.filter(m => (m.ad || '').trim()).map(m => ({ ...m, ad: m.ad.trim() })) });

  let kayitli = null;
  const kampanyaKaydet = () => {
    const t = temiz();
    if (!t.ad) { $('#km-ad')?.focus(); bildir('Kampanya adını yazın'); return null; }
    if (t.bas && t.bit && t.bit < t.bas) { bildir('Bitiş, başlangıçtan önce olamaz'); return null; }
    const takip = $('#km-takip')?.checked;
    const c = kayitli || { id: id(), etki: true, metrik: 'yok', adetKaynak: 'satis', birim: 'AD', stokTakip: true, not: '', notGoster: false, saat: '09:00', birimFiyat: '' };
    Object.assign(c, { ad: t.ad, bas: t.bas || '', bit: t.bit || '', urunler: takip ? t.maddeler.map(m => ({ id: id(), ad: m.ad, birim: m.birim === 'KG' ? 'KG' : 'AD', stok: true })) : [], maddeler: t.maddeler });
    const d = db(), i = d.kampanyalar.findIndex(x => x.id === c.id);
    if (i >= 0) d.kampanyalar[i] = c; else d.kampanyalar.push(c);
    kaydet(true); kayitli = c;
    return c;
  };
  $('#km-kaydet').onclick = () => { const c = kampanyaKaydet(); if (!c) return; altKapat(); bildir('Kampanya kaydedildi'); setTimeout(() => bitince?.(c), 320); };
  $('#km-paylas').onclick = async () => {
    const metin = listeMetni(temiz());
    try { if (navigator.share) { await navigator.share({ text: metin }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    kopyala(metin);
  };
  $('#km-vitrin').onclick = () => { const c = kampanyaKaydet(); if (!c) return; altKapat(); setTimeout(() => window.MB.git('vitrin', { kampanya: c }), 340); };
  $('#km-afis').onclick = async () => {
    const c = kampanyaKaydet(); if (!c) return;
    const t = temiz();
    if (!t.maddeler.length) { bildir('Afiş için en az bir madde gerekli'); return; }
    const { kampanyaAfisleri } = await import('./afis.js');
    const idler = kampanyaAfisleri(c, t.maddeler);
    altKapat(); bildir(`${idler.length} taslak afiş hazırlandı`);
    setTimeout(() => window.MB.git('afis', { toplu: idler, kampanya: c.ad }), 340);
  };
}

export { maddeOzet };
