// Ciro şablonu ayarları: kategoriler, ürünler, bölüm sırası, yedekleme
import { db, kaydet, BOLUMLER, yedekPaylas, yedekYukle, sifirla } from './store.js';
import { $, esc, id, sayi, girdi, altSayfa, altKapat, bildir, dosyaPaylas, bugun, IKON, onay } from './util.js';

const al = (o, yol) => yol.split('.').reduce((x, k) => x?.[k], o);
function ata(o, yol, v) { const p = yol.split('.'); const son = p.pop(); al(o, p.join('.'))[son] = v; }

export function sablonAyarlari(bitince) {
  const w = structuredClone(db().sablon);
  w.gizli ??= [];
  altSayfa({
    baslik: 'Ciro Şablonu', koru: true,
    govde: `<div id="ay-govde"></div>`,
    alt: `<button class="btn blok" id="ay-kaydet">Kaydet</button>`,
  });
  const govde = $('#ay-govde');

  const kontrol = (yol, i, uz) => `
    <button type="button" class="ikon-btn" data-act="yukari" data-p="${yol}" data-i="${i}" ${i === 0 ? 'disabled style="opacity:.25"' : ''}>${IKON.yukari}</button>
    <button type="button" class="ikon-btn" data-act="asagi" data-p="${yol}" data-i="${i}" ${i === uz - 1 ? 'disabled style="opacity:.25"' : ''}>${IKON.asagi}</button>
    <button type="button" class="ikon-btn" data-act="sil" data-p="${yol}" data-i="${i}">${IKON.sil}</button>`;
  const metin = (yol, v, ph = '', sinif = '') => `<input class="${sinif}" data-p="${yol}" value="${esc(v)}" placeholder="${ph}">`;
  const sayiG = (yol, v, ph = '') => `<input class="kisa" data-p="${yol}" data-sayi inputmode="decimal" value="${esc(girdi(v))}" placeholder="${ph}">`;
  const kutu = (yol, v, et) => `<label style="display:flex;align-items:center;gap:4px;font-size:11px;color:var(--gri);flex:none"><input type="checkbox" data-p="${yol}" ${v ? 'checked' : ''}>${et}</label>`;
  const urunSatir = (yol, u, i, uz) => `<div class="duz-satir">${metin(`${yol}.${i}.ad`, u.ad, 'Ürün adı')}${metin(`${yol}.${i}.birim`, u.birim, 'KG', 'kisa')}${kutu(`${yol}.${i}.stok`, u.stok, 'Stok')}${kontrol(yol, i, uz)}</div>`;
  const bolum = (b, sag, ic) => `<div class="bolum"><div class="bolum-baslik"><h2>${b}</h2><span class="etiket">${sag}</span></div>${ic}</div>`;
  const ekle = (yol, et) => `<button type="button" class="ekle-btn" data-act="ekle" data-p="${yol}">${IKON.arti} ${et}</button>`;

  function ciz() {
    govde.innerHTML =
      bolum('Mesaj sırası', 'sırala & gizle', w.bolumler.map((b, i) => `<div class="duz-satir"><span style="flex:1;font-size:15px;${w.gizli.includes(b) ? 'color:var(--acik);text-decoration:line-through' : ''}">${BOLUMLER[b]}</span>
        <label style="display:flex;align-items:center;gap:4px;font-size:11px;color:var(--gri)"><input type="checkbox" data-gizle="${b}" ${w.gizli.includes(b) ? '' : 'checked'}>Göster</label>
        <button type="button" class="ikon-btn" data-act="yukari" data-p="bolumler" data-i="${i}" ${i === 0 ? 'disabled style="opacity:.25"' : ''}>${IKON.yukari}</button>
        <button type="button" class="ikon-btn" data-act="asagi" data-p="bolumler" data-i="${i}" ${i === w.bolumler.length - 1 ? 'disabled style="opacity:.25"' : ''}>${IKON.asagi}</button></div>`).join('')
        + `<p class="ipucu">Kampanyalar varsayılan olarak öne çıkan üründen (balık) sonra gelir.</p>`)
      + bolum('Kategoriler', w.kategoriler.length + ' kutu', w.kategoriler.map((c, i) => `<div class="duz-satir">${metin(`kategoriler.${i}.ad`, c.ad, 'Kategori adı')}${kontrol('kategoriler', i, w.kategoriler.length)}</div>`).join('') + ekle('kategoriler', 'Kategori ekle'))
      + bolum('Öne çıkan ürün', 'ad · birim · stok', w.oneCikan.map((u, i) => urunSatir('oneCikan', u, i, w.oneCikan.length)).join('') + ekle('oneCikan', 'Ürün ekle'))
      + bolum('Milli Piyango', 'bilet · fiyat', `<div class="duz-satir">${metin('piyango.baslik', w.piyango.baslik, 'Başlık')}</div>` + w.piyango.biletler.map((b, i) => `<div class="duz-satir">${metin(`piyango.biletler.${i}.ad`, b.ad, 'Bilet')}${sayiG(`piyango.biletler.${i}.fiyat`, b.fiyat, '₺')}${kontrol('piyango.biletler', i, w.piyango.biletler.length)}</div>`).join('') + ekle('piyango.biletler', 'Bilet türü ekle'))
      + bolum('Ek ciro kalemleri', 'ciroya etki', w.ekCiro.map((e, i) => `<div class="duz-satir">${metin(`ekCiro.${i}.ad`, e.ad, 'ör. MacroStars')}${kutu(`ekCiro.${i}.etki`, e.etki, 'Etki %')}${kutu(`ekCiro.${i}.toplam`, e.toplam, 'Toplam')}${kontrol('ekCiro', i, w.ekCiro.length)}</div>`).join('') + ekle('ekCiro', 'Kalem ekle')
        + `<p class="ipucu">"Toplam" işaretli kalem (ör. MacroStars) ürün takibine girilen cirolarının toplamıdır: Ciro ekranında otomatik hesaplanır, istenirse elle yazılır; grafikte ürün takibi kalemlerini kırmızı yayla çevreler, ayrıca toplanmaz.</p>`)
      + bolum('Ürün takibi', 'grup · ürünler', w.urunGruplari.map((g, gi) => `<div class="duz-grup"><div class="duz-satir">${metin(`urunGruplari.${gi}.ad`, g.ad, 'Grup adı (ör. Kasap)')}${kontrol('urunGruplari', gi, w.urunGruplari.length)}</div>
          ${g.urunler.map((u, i) => urunSatir(`urunGruplari.${gi}.urunler`, u, i, g.urunler.length)).join('')}${ekle(`urunGruplari.${gi}.urunler`, 'Ürün ekle')}</div>`).join('') + ekle('urunGruplari', 'Grup ekle'))
      + bolum('Genel', '', `
        <label class="anahtar"><span>Ortalama sepeti otomatik hesapla<small>Net ciro ÷ müşteri sayısı (ekranda elle değiştirilebilir)</small></span><input type="checkbox" data-p="sepetOtomatik" ${w.sepetOtomatik ? 'checked' : ''}></label>
        <label class="anahtar"><span>Stokları ertesi güne taşı<small>Yeni günün raporu bir önceki günün stoklarıyla açılır</small></span><input type="checkbox" data-p="stokTasi" ${w.stokTasi ? 'checked' : ''}></label>
        <label class="anahtar"><span>Ciro grafikleri<small>Önizlemede metnin altında iki pasta grafik; WhatsApp'a metinden ayrı görsel olarak paylaşılır</small></span><input type="checkbox" data-p="grafik" ${w.grafik ? 'checked' : ''}></label>
        <label class="alan" style="margin-top:12px"><span>Mağaza adı (grafik ve QR afişinde)</span><input data-p="magaza" value="${esc(w.magaza || '')}" placeholder="ör. Bornova Macrocenter"></label>
        <label class="alan" style="margin-top:12px"><span>Kapanış mesajı</span><textarea data-p="kapanis" rows="2">${esc(w.kapanis)}</textarea></label>`)
      + bolum('Yedek', 'yalnızca bu cihazda', `
        <p class="ipucu" style="margin-top:0">Tüm veriler bu telefonda saklanır. Haftada bir yedek alın: dosyayı kendinize WhatsApp'tan ya da e-postayla gönderin, telefonda yer kaplamaz (bir yıllık rapor ≈ 1 MB). Afiş ve not fotoğrafları yedeğe dahil değildir.</p>
        <div class="yatay" style="margin-top:10px"><button type="button" class="btn ikincil" id="ay-yedek">${IKON.paylas} Yedek al</button>
        <label class="btn ikincil" style="position:relative">Yedeği yükle<input type="file" id="ay-yukle" accept="application/json,.json" style="position:absolute;inset:0;opacity:0"></label></div>
        <button type="button" class="btn tehlike blok" id="ay-sifirla" style="margin-top:12px">Tüm verileri sıfırla</button>`)
      + `<p class="kurucu" lang="en"><b>MacroBusiness</b>A web application<span>Founder · <span lang="tr">Muhammet Ali Ceylan</span></span></p>`;
  }
  ciz();

  govde.addEventListener('input', e => {
    const t = e.target, p = t.dataset.p;
    if (t.dataset.gizle) { const b = t.dataset.gizle; w.gizli = t.checked ? w.gizli.filter(x => x !== b) : [...w.gizli, b]; ciz(); return; }
    if (!p) return;
    ata(w, p, t.type === 'checkbox' ? t.checked : t.hasAttribute('data-sayi') ? sayi(t.value) : t.value);
    const tm = p.match(/^ekCiro\.(\d+)\.toplam$/);
    if (tm) { if (t.checked) w.ekCiro.forEach((e, j) => (e.toplam = j === +tm[1])); ciz(); }
  });
  govde.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const dizi = al(w, b.dataset.p), i = +b.dataset.i;
    switch (b.dataset.act) {
      case 'yukari': [dizi[i - 1], dizi[i]] = [dizi[i], dizi[i - 1]]; break;
      case 'asagi': [dizi[i + 1], dizi[i]] = [dizi[i], dizi[i + 1]]; break;
      case 'sil': if (!onay('Silinsin mi?')) return; dizi.splice(i, 1); break;
      case 'ekle': {
        const p = b.dataset.p;
        dizi.push(p === 'kategoriler' ? { id: id(), ad: '' }
          : p === 'piyango.biletler' ? { id: id(), ad: '', fiyat: null }
          : p === 'ekCiro' ? { id: id(), ad: '', etki: true }
          : p === 'urunGruplari' ? { id: id(), ad: '', urunler: [] }
          : { id: id(), ad: '', birim: 'KG', stok: true });
        ciz();
        const g = govde.querySelectorAll(`[data-p^="${p}.${dizi.length - 1}."]`)[0]; g?.focus();
        return;
      }
    }
    ciz();
  });

  $('#ay-yedek').onclick = () => yedekPaylas();
  $('#ay-yukle').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    if (!onay('Yedek yüklenirse bu cihazdaki mevcut veriler değişir. Devam edilsin mi?')) return;
    try { yedekYukle(await f.text()); bildir('Yedek yüklendi'); altKapat(); setTimeout(() => location.reload(), 300); }
    catch (err) { bildir(err.message); }
  };
  $('#ay-sifirla').onclick = () => {
    if (!onay('Tüm raporlar, kampanyalar, notlar ve hatırlatıcılar silinecek. Emin misiniz?')) return;
    if (!onay('Bu işlem geri alınamaz. Önce yedek aldınız mı? Sıfırlansın mı?')) return;
    sifirla(); location.reload();
  };
  $('#ay-kaydet').onclick = () => {
    const temiz = l => l.filter(x => (x.ad || '').trim());
    w.kategoriler = temiz(w.kategoriler); w.oneCikan = temiz(w.oneCikan); w.ekCiro = temiz(w.ekCiro);
    w.piyango.biletler = temiz(w.piyango.biletler);
    w.urunGruplari = temiz(w.urunGruplari).map(g => ({ ...g, urunler: temiz(g.urunler) }));
    db().sablon = w; kaydet(true); altKapat(); bildir('Şablon kaydedildi');
    setTimeout(() => bitince?.(), 320);
  };
}
