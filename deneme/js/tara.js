// Fotoğraftan oku: fotoğraf/ekran görüntüsü → yazı → ürün no + ad listesi → afiş sayfaları.
// Okuma cihazda yapılır; fotoğraf saklanmaz, yalnız okunan yazı taslak olarak bu cihazda durur.
import { db, kaydet } from './store.js';
import { $, $$, esc, id, bildir, kopyala, onay, IKON } from './util.js';
import { tarayiCoz, sayfalaraBol } from './tara_metin.js';
import { fotoOku, okuyucuKapat } from './tara_oku.js';
import { sayfalardan, kampanyaCoz } from './vitrin.js';
import { VTUR, SAYILAR } from './vitrin_ciz.js';
import { yetkili } from './yetki.js';

const ANAHTAR = 'macrobusiness.tara', ENCOK = SAYILAR.at(-1);
const bos = () => ({ metin: '', ad: '', bas: '', bit: '', tur: { kTur: '' }, adet: 9, urunler: [], atlanan: [], basliklar: [], kampanya: true });
let d = null, guven = new Map(), foto = [], mesgul = false, secili = new Set(), kap = null, hata = '';
const sakla = () => { try { localStorage.setItem(ANAHTAR, JSON.stringify(d)); } catch (e) { console.error(e); } };
const ac = () => { try { d = { ...bos(), ...JSON.parse(localStorage.getItem(ANAHTAR) || '{}') }; } catch { d = bos(); } };
const sayfaSay = () => d.urunler.length ? Math.max(...d.urunler.map(u => u.s || 0)) + 1 : 0;

/** Yazıdan listeyi kurar */
function coz() {
  const r = tarayiCoz(d.metin, guven), c = kampanyaCoz(`${r.ad}\n${d.metin.split('\n').slice(0, 6).join(' ')}`, 0);
  Object.assign(d, { ad: r.ad, bas: r.bas, bit: r.bit, tarihSay: r.tarihSay, atlanan: r.atlanan, basliklar: [], urunler: r.urunler.map(u => ({ id: id(), ...u })) });
  if (c.kTur !== 'ozel') d.tur = { ...d.tur, kTur: c.kTur, ...(c.x ? { x: c.x, y: c.y } : {}), ...(c.p ? { p: c.p } : {}) };
  sayfalaraBol(d.urunler, d.adet); secili.clear(); sakla();
}
async function al(dosyalar) {
  const l = [...dosyalar].filter(f => f.type.startsWith('image/') || /\.(heic|heif|jpe?g|png|webp)$/i.test(f.name || ''));
  if (!l.length) return bildir('Fotoğraf seçin');
  if (mesgul) return bildir('Önceki fotoğraf okunuyor');
  if (d.urunler.length && !onay('Yeni fotoğraf listenin altına eklensin mi? Elle yaptığınız düzeltmeler ve sayfa dağılımı yeniden kurulur.')) return;
  mesgul = true; hata = ''; ciz();
  let n = 0;
  for (const [i, f] of l.entries()) {
    const bas = l.length > 1 ? `${i + 1}/${l.length} · ` : '';
    try {
      const r = await fotoOku(f, (t, o) => { const e = $('#tr-durum'); if (e) { e.firstElementChild.textContent = `${bas}${t}…`; e.querySelector('i').style.width = `${Math.round(o * 100)}%`; } });
      if (!r.metin.trim()) { hata = 'Fotoğrafta yazı bulunamadı. Daha yakından, düz ve net çekip yeniden deneyin.'; continue; }
      // iki fotoğrafta da görünen satır bir kez alınır
      const var_ = new Set(d.metin.split('\n').map(s => s.trim())), yeni = r.metin.split('\n').filter(s => !var_.has(s.trim()));
      d.metin = [d.metin.trim(), yeni.join('\n')].filter(Boolean).join('\n'); r.guven.forEach((v, k) => guven.set(k, v));
      foto.push(URL.createObjectURL(f)); n++;
    } catch (e) { console.error(e); hata = esc(e?.message || 'Fotoğraf okunamadı.'); }
  }
  mesgul = false;
  if (n) coz();
  if (kap?.isConnected && $('#tr-kok', kap)) { ciz(); if (n) $('#tr-liste', kap)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } else okuyucuKapat();
}
document.addEventListener('paste', e => {
  if (!kap?.isConnected || !$('#tr-kok', kap)) return;
  const f = [...(e.clipboardData?.files || [])].filter(x => x.type.startsWith('image/'));
  if (f.length) { e.preventDefault(); al(f); }
});

export function goster(g) { kap = g; if (!d) ac(); g.classList.add('vt-genis'); ciz(); }

const satir = (u, n) => `<div class="tr-urun ${u.neden.length ? 'bak' : ''}" data-id="${u.id}">
  <input type="checkbox" data-sec ${secili.has(u.id) ? 'checked' : ''} aria-label="Seç">
  <input data-a="no" inputmode="numeric" value="${esc(u.no)}" placeholder="Ürün no" aria-label="Ürün numarası">
  <input data-a="ad" value="${esc(u.ad)}" placeholder="Ürün adı" aria-label="Ürün adı">
  <select data-a="s" aria-label="Afiş sayfası">${Array.from({ length: n + 1 }, (_, i) => `<option value="${i}" ${i === u.s ? 'selected' : ''}>${i === n ? 'Yeni sayfa' : `Sayfa ${i + 1}`}</option>`).join('')}</select>
  <button type="button" class="ikon-btn" data-sil aria-label="Sil">${IKON.sil}</button>
  ${u.neden.length ? `<div class="tr-neden"><span>Kontrol edin: ${esc(u.neden.join(' · '))}</span>${u.no2 && u.no2 !== u.no ? `<button type="button" data-no2>${esc(u.no2)} yap</button>` : ''}${u.ad2 ? `<button type="button" data-ad2>${esc(u.ad2.match(/%\d{2}/)?.[0] || '')} yap</button>` : ''}<button type="button" data-tamam>Doğru</button></div>` : ''}</div>`;

function ciz() {
  const g = kap, n = sayfaSay(), bak = d.urunler.filter(u => u.neden.length).length, alan = VTUR[d.tur.kTur]?.alan || [];
  const sy = scrollY;
  g.innerHTML = `<div id="tr-kok">
    <div class="vt-ustcubuk"><button id="tr-geri">‹ Kampanyalar</button><span></span>${d.metin ? '<button id="tr-temizle">Temizle</button>' : ''}</div>
    <div class="sayfa-baslik"><div><div class="etiket">Fotoğraf → yazı → afiş</div><h1>Fotoğraftan oku</h1></div></div>
    <div class="vt-duzen"><div class="tr-sol">
      <button type="button" class="tr-birak" id="tr-birak" ${mesgul ? 'disabled' : ''}>${mesgul ? `<span id="tr-durum"><b>Okuyucu hazırlanıyor…</b><span class="tr-cubuk"><i></i></span></span>` : `<b>${foto.length ? 'Bir fotoğraf daha ekle' : 'Fotoğraf seç'}</b><small>Buraya sürükleyin ya da ekran görüntüsünü yapıştırın. Birden fazla seçebilirsiniz.</small>`}</button>
      <input type="file" id="tr-dosya" accept="image/*" multiple hidden>
      ${hata ? `<div class="vt-uyari" role="alert"><b>${hata}</b></div>` : ''}
      ${foto.map((u, i) => `<a class="tr-foto" href="${u}" target="_blank" rel="noopener"><img src="${u}" alt="Okunan fotoğraf ${i + 1}"></a>`).join('')}
      <p class="ipucu">Fotoğraf bu cihazda okunur, hiçbir yere gönderilmez ve saklanmaz. İlk kullanımda okuyucu iner (yaklaşık 4 MB).</p>
      ${d.metin || !mesgul ? `<label class="alan" style="margin-top:12px"><span>Okunan yazı</span><textarea id="tr-metin" rows="10" spellcheck="false" placeholder="Okunan yazı burada görünür. Listeyi elle de yapıştırabilirsiniz.">${esc(d.metin)}</textarea></label>
      <div class="vt-satir2"><button class="btn ikincil" id="tr-kopya" ${d.metin ? '' : 'disabled'}>${IKON.kopya} Kopyala</button><button class="btn ikincil" id="tr-coz">Yazıdan listele</button></div>` : ''}
    </div><div class="tr-sag" id="tr-liste">
    ${d.urunler.length || d.ad ? `
      <div class="bolum"><div class="bolum-baslik"><h2>Kampanya</h2>${d.tarihSay > 2 ? '<span class="etiket">birden çok tarih okundu, kontrol edin</span>' : !d.bas ? '<span class="etiket">tarih okunamadı</span>' : ''}</div>
        <label class="alan"><span>Kampanya adı</span><input data-k="ad" value="${esc(d.ad)}"></label>
        <div class="vt-satir2"><label class="alan"><span>Başlangıç</span><input type="date" data-k="bas" value="${esc(d.bas)}"></label><label class="alan"><span>Bitiş</span><input type="date" data-k="bit" value="${esc(d.bit)}"></label></div>
        <div class="vt-satir2"><label class="alan"><span>Kampanya türü</span><select id="tr-tur">${d.tur.kTur ? '' : '<option value="">Seçin</option>'}${Object.entries(VTUR).map(([k, v]) => `<option value="${k}" ${k === d.tur.kTur ? 'selected' : ''}>${esc(v.ad)}</option>`).join('')}</select></label>
          ${alan.map(k => `<label class="alan"><span>${{ x: 'Alınan', y: d.tur.kTur === 'al_ode' ? 'Ödenen' : d.tur.kTur === 'al_iade' ? 'İade' : 'Hediye', p: 'Yüzde (%)' }[k]}</span><input data-t="${k}" inputmode="numeric" value="${esc(d.tur[k] ?? '')}"></label>`).join('')}</div></div>
      <div class="bolum"><div class="bolum-baslik"><h2>Ürünler</h2><span class="etiket">${d.urunler.length} ürün · ${n} sayfa</span></div>
        ${bak ? `<div class="vt-uyari" role="status"><b>${bak} satıra bakın.</b> Okuyucunun emin olamadığı satırlar kırmızı çizgili. Diğerlerine de göz atın.</div>` : ''}
        <span class="etiket vt-et">Her afişe kaç ürün</span>
        <div class="cip-serit" id="tr-adet">${SAYILAR.map(a => `<button type="button" data-n="${a}" class="${a === d.adet ? 'secili' : ''}">${a}</button>`).join('')}</div>
        <p class="ipucu">Tek ürünü taşımak için satırındaki sayfayı değiştirin. Toplu taşımak için ürünleri işaretleyip sayfa başlığındaki <b>Buraya al</b>'a basın.</p>
        ${Array.from({ length: n }, (_, i) => { const l = d.urunler.filter(u => u.s === i); return `<section class="tr-sayfa"><header><b>Sayfa ${i + 1}</b><span class="${l.length > ENCOK ? 'fazla' : ''}">${l.length} ürün${l.length > ENCOK ? ` · en çok ${ENCOK} sığar` : ''}</span><button type="button" data-al="${i}" hidden>Buraya al</button></header>
          <input class="tr-sbas" data-sb="${i}" value="${esc(d.basliklar[i] || '')}" placeholder="Afiş başlığı (boşsa kampanya adı)">
          ${l.map(u => satir(u, n)).join('')}</section>`; }).join('')}
        <button type="button" class="ekle-btn" id="tr-ekle">${IKON.arti} Ürün ekle</button>
        ${d.atlanan.length ? `<details class="vt-ileri"><summary>Listeye alınmayan ${d.atlanan.length} satır</summary>${d.atlanan.map((s, i) => `<div class="tr-atlanan"><span>${esc(s)}</span><button type="button" data-at="${i}">Ürün yap</button></div>`).join('')}</details>` : ''}
      </div>
      <label class="anahtar"><span>Kampanyalara da kaydet<small>Ad, tarih ve ürün listesi Kampanya sekmesine eklenir</small></span><input type="checkbox" id="tr-kamp" ${d.kampanya ? 'checked' : ''}></label>
      <button class="btn blok" id="tr-kur" style="margin-top:14px">${n || 0} afiş hazırla</button>` : `<div class="bos"><b>Henüz liste yok</b>Fotoğraf okununca tarih, ürün numaraları ve adlar burada düzenlenebilir liste olur.</div>`}
    </div></div></div>`;
  bagla(g); window.scrollTo({ top: sy });
}

function bagla(g) {
  const bul = e => d.urunler.find(u => u.id === e.closest('.tr-urun').dataset.id);
  // boşalan sayfa kapanır, başlıklar birlikte kayar
  const sikistir = () => { const dolu = [...new Set(d.urunler.map(u => u.s))].sort((a, b) => a - b); d.basliklar = dolu.map(s => d.basliklar[s] || ''); d.urunler.forEach(u => { u.s = dolu.indexOf(u.s); }); };
  const yenile = () => { sikistir(); sakla(); ciz(); };
  const secimCiz = () => $$('[data-al]', g).forEach(b => { b.hidden = !secili.size; b.textContent = `${secili.size} ürünü buraya al`; });
  secimCiz();
  $('#tr-geri', g).onclick = () => window.MB.git('kampanya');
  $('#tr-temizle', g)?.addEventListener('click', () => { if (!onay('Okunan yazı ve liste silinsin mi?')) return; temizle(); ciz(); });
  const kutu = $('#tr-birak', g), dosya = $('#tr-dosya', g);
  kutu.onclick = () => dosya.click();
  dosya.onchange = () => { const l = [...dosya.files]; dosya.value = ''; if (l.length) al(l); };
  const kok = $('#tr-kok', g);
  kok.ondragover = e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); kutu.classList.add('ustte'); } };
  kok.ondragleave = e => { if (!kok.contains(e.relatedTarget)) kutu.classList.remove('ustte'); };
  kok.ondrop = e => { if (!e.dataTransfer.files.length) return; e.preventDefault(); kutu.classList.remove('ustte'); al(e.dataTransfer.files); };
  const metin = $('#tr-metin', g);
  if (metin) {
    metin.oninput = () => { d.metin = metin.value; sakla(); };
    $('#tr-kopya', g).onclick = () => kopyala(d.metin);
    $('#tr-coz', g).onclick = () => { if (!d.metin.trim()) return bildir('Önce fotoğraf seçin ya da yazı yapıştırın'); if (d.urunler.length && !onay('Liste yazıdan yeniden kurulsun mu? Listede elle yaptığınız değişiklikler gider.')) return; coz(); ciz(); };
  }
  $$('[data-k]', g).forEach(e => e.oninput = () => { d[e.dataset.k] = e.value; sakla(); });
  $$('[data-t]', g).forEach(e => e.oninput = () => { d.tur[e.dataset.t] = e.value.replace(/\D/g, ''); sakla(); });
  $$('[data-sb]', g).forEach(e => e.oninput = () => { d.basliklar[+e.dataset.sb] = e.value; sakla(); });
  $('#tr-tur', g)?.addEventListener('change', e => { d.tur.kTur = e.target.value; for (const [k, v] of Object.entries(VTUR[d.tur.kTur].vars)) d.tur[k] = v; sakla(); ciz(); });
  $$('#tr-adet button', g).forEach(b => b.onclick = () => { if (d.basliklar.some(Boolean) && !onay('Ürünler yeniden dağıtılsın mı? Sayfa başlıkları silinir.')) return; d.adet = +b.dataset.n; d.basliklar = []; sayfalaraBol(d.urunler, d.adet); sakla(); ciz(); });
  $$('.tr-urun', g).forEach(s => {
    const u = bul(s);
    $('[data-sec]', s).onchange = e => { e.target.checked ? secili.add(u.id) : secili.delete(u.id); secimCiz(); };
    $$('input[data-a]', s).forEach(e => e.oninput = () => { u[e.dataset.a] = e.dataset.a === 'no' ? e.value.replace(/\D/g, '') : e.value; sakla(); });
    $('select', s).onchange = e => { u.s = +e.target.value; yenile(); };
    $('[data-sil]', s).onclick = () => { d.urunler = d.urunler.filter(x => x !== u); secili.delete(u.id); yenile(); };
    $('[data-tamam]', s)?.addEventListener('click', () => { u.neden = []; delete u.no2; sakla(); ciz(); });
    $('[data-ad2]', s)?.addEventListener('click', () => { u.ad = u.ad2; delete u.ad2; u.neden = u.neden.filter(x => !/% işareti|ad net/.test(x)); sakla(); ciz(); });
    $('[data-no2]', s)?.addEventListener('click', () => { u.no = u.no2; delete u.no2; u.neden = u.neden.filter(x => !/numara/.test(x)); sakla(); ciz(); });
  });
  $$('[data-al]', g).forEach(b => b.onclick = () => { d.urunler.forEach(u => { if (secili.has(u.id)) u.s = +b.dataset.al; }); secili.clear(); yenile(); });
  $$('[data-at]', g).forEach(b => b.onclick = () => { const [ad] = d.atlanan.splice(+b.dataset.at, 1); d.urunler.push({ id: id(), no: '', ad, fiyat: '', neden: [], s: Math.max(0, sayfaSay() - 1) }); sakla(); ciz(); });
  $('#tr-ekle', g)?.addEventListener('click', () => { d.urunler.push({ id: id(), no: '', ad: '', fiyat: '', neden: [], s: Math.max(0, sayfaSay() - 1) }); sakla(); ciz(); $$('.tr-urun [data-a="no"]', g).at(-1).focus(); });
  $('#tr-kamp', g)?.addEventListener('change', e => { d.kampanya = e.target.checked; sakla(); });
  $('#tr-kur', g)?.addEventListener('click', kur);
}
const temizle = () => { foto.forEach(u => URL.revokeObjectURL(u)); foto = []; guven.clear(); secili.clear(); hata = ''; d = bos(); localStorage.removeItem(ANAHTAR); okuyucuKapat(); };

function kur() {
  const L = d.urunler.filter(u => u.ad.trim() || u.no), ad = d.ad.trim();
  if (!ad) { $('[data-k="ad"]', kap).focus(); return bildir('Kampanya adını yazın'); }
  if (d.bas && d.bit && d.bit < d.bas) return bildir('Bitiş, başlangıçtan önce olamaz');
  if (!d.tur.kTur) { $('#tr-tur', kap).focus(); return bildir('Kampanya türünü seçin'); }
  if (!L.length) return bildir('Listede ürün yok');
  if (!yetkili('afis')) return bildir('Afiş yetkiniz yok');
  const sayfalar = Array.from({ length: sayfaSay() }, (_, i) => ({ baslik: (d.basliklar[i] || '').trim(), urunler: L.filter(u => u.s === i).map(u => ({ no: u.no, ad: u.ad.trim() || u.no })) })).filter(s => s.urunler.length);
  if (sayfalar.some(s => s.urunler.length > ENCOK)) return bildir(`Bir afişe en çok ${ENCOK} ürün sığar. Fazlasını başka sayfaya alın.`);
  const bak = L.filter(u => u.neden.length).length;
  if (bak && !onay(`${bak} satır hâlâ kontrol bekliyor. Yine de afişler hazırlansın mı?`)) return;
  const k = { id: id(), ad, bas: d.bas, bit: d.bit };
  const n = sayfalardan(k, { ...d.tur }, sayfalar);
  if (n < sayfalar.length) return bildir('Cihazda yer yok; afişlerin hepsi kaydedilemedi');
  if (d.kampanya) {
    const mek = { hediye: 'hediye', al_ode: 'al_ode', al_iade: 'al_iade', yuzde: 'yuzde', money: 'money', ikinci: 'ikinci' }[d.tur.kTur] || '';
    db().kampanyalar.push({ ...k, birimFiyat: '', etki: true, metrik: 'yok', adetKaynak: 'satis', birim: 'AD', stokTakip: true, urunler: [], not: '', notGoster: false, saat: '09:00',
      maddeler: L.map(u => ({ ad: u.ad.trim() || u.no, sku: u.no, fiyat: u.fiyat ?? '', eskiFiyat: '', tur: mek, ...(['yuzde', 'money', 'ikinci'].includes(mek) ? { yuzde: +d.tur.p || 0 } : mek ? { x: +d.tur.x || 1, y: +d.tur.y || 1 } : {}) })) });
    kaydet(true);
  }
  temizle(); bildir(`${n} afiş hazırlandı`); window.MB.git('vitrin');
}
