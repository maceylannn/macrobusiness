// Tutanak oluşturucu: hasarlı ürün, kırılan/bozulan ürün, müşteri şikâyeti, kayıp/buluntu, genel.
// Boşlukları doldurun → resmî metin kendiliğinden yazılır (düzenlenebilir) → imza alanlı A4 PDF / JPG.
// Tutanak, Notlar'da "Tutanak" etiketiyle saklanır; yeniden açılıp düzenlenebilir.
import { db, kaydet } from './store.js';
import { $, $$, esc, id, bugun, tarihYazi, altSayfa, altKapat, bildir, dosyaPaylas, IKON, onay } from './util.js';
import { canvasPdf } from './pdf.js';
import { fotoKaydet, fotoResim, fotoSil, fotoAl } from './foto.js';

export const TUTANAK_IKON = '<svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 15.5h7M9 19h4"/></svg>';
const TUR = {
  hasarli: { ad: 'Hasarlı ürün teslimatı', baslik: 'HASARLI ÜRÜN TESLİM TUTANAĞI', imza: ['Düzenleyen', 'Teslim eden (firma)', 'Tanık'] },
  kirilan: { ad: 'Kırılan / bozulan ürün', baslik: 'KIRILAN / BOZULAN ÜRÜN TUTANAĞI', imza: ['Düzenleyen', 'Tanık', 'Tanık'] },
  sikayet: { ad: 'Müşteri şikâyeti', baslik: 'MÜŞTERİ ŞİKÂYET TUTANAĞI', imza: ['Düzenleyen', 'Müşteri', 'Tanık'] },
  kayip: { ad: 'Kayıp / buluntu eşya', baslik: 'BULUNTU EŞYA TUTANAĞI', imza: ['Düzenleyen', 'Teslim alan', 'Tanık'] },
  genel: { ad: 'Genel tutanak', baslik: 'TUTANAK', imza: ['Düzenleyen', 'Tanık', 'Tanık'] },
};
// Türe özel alanlar: [ad, etiket, örnek, tip]
const ALAN = {
  hasarli: [['firma', 'Tedarikçi / firma', 'ör. ABC Gıda A.Ş.'], ['irsaliye', 'İrsaliye / fatura no', 'ör. A-123456'], ['teslimEden', 'Teslim eden kişi', 'ör. şoför adı soyadı'], ['plaka', 'Araç plakası', 'isteğe bağlı']],
  kirilan: [['bolum', 'Bölüm / reyon', 'ör. Şarküteri'], ['neden', 'Nasıl oldu', 'ör. raf düzenlemesi sırasında düştü']],
  sikayet: [['musteri', 'Müşteri adı soyadı', ''], ['musteriTel', 'Müşteri telefonu', 'isteğe bağlı', 'tel'], ['konu', 'Şikâyet konusu', 'ör. son kullanma tarihi geçmiş ürün'], ['fis', 'İlgili ürün / fiş no', 'isteğe bağlı'], ['islem', 'Yapılan işlem', 'ör. ürün değiştirildi, bedel iade edildi']],
  kayip: [['esya', 'Eşyanın tanımı', 'ör. siyah deri cüzdan'], ['bulunanYer', 'Bulunduğu yer', 'ör. 3 numaralı kasa önü'], ['bulan', 'Bulan kişi', ''], ['teslimAlan', 'Sahibine teslim edildiyse: teslim alan', 'isteğe bağlı'], ['teslimTarih', 'Teslim tarihi', '', 'date']],
  genel: [['konu', 'Konu', 'ör. soğutucu arızası']],
};
const urunlu = t => t === 'hasarli' || t === 'kirilan';
const saatSimdi = () => new Date().toTimeString().slice(0, 5);
const gun = t => t ? `${tarihYazi(t)} ${t.slice(0, 4)}` : '…';
const saat = s => (s || '…').replace(':', '.');

/** Ürün satırları: "Ürün · 2 adet · 120 ₺" ya da "Ürün | 2 | 120" */
const urunSatir = metin => (metin || '').split('\n').map(x => x.trim()).filter(Boolean).map(x => { const p = x.split(/\s*[·|;\t]\s*|\s+-\s+/); return [p[0] || '', p[1] || '', p[2] || '']; });

export function tutanakMetni(v) {
  const T = gun(v.tarih), S = saat(v.saat), son = 'İşbu tutanak, yukarıda bilgileri bulunan kişilerce okunarak imza altına alınmıştır.';
  const yer = v.yer || db().sablon?.magaza || 'mağazamız';
  switch (v.tur) {
    case 'hasarli': return `${T} günü saat ${S} sularında ${v.firma || '…'} firmasına ait${v.irsaliye ? ` ${v.irsaliye} numaralı irsaliye ile` : ''} ${yer} mağazasına teslim edilen ürünlerden aşağıda belirtilenlerin hasarlı olduğu, teslim sırasında${v.teslimEden ? ` ${v.teslimEden} ile birlikte` : ''} yapılan kontrolde tespit edilmiştir.${v.aciklama ? ' ' + v.aciklama : ''} Hasarlı ürünler teslim alınmamış / ayrı muhafaza edilmiştir. ${son}`;
    case 'kirilan': return `${T} günü saat ${S} sularında ${yer} mağazası${v.bolum ? ' ' + v.bolum + ' bölümünde' : 'nda'} aşağıda belirtilen ürünlerin ${v.neden ? v.neden.replace(/\.$/, '') + ' nedeniyle' : ''} kırıldığı / kullanılamaz hâle geldiği tespit edilmiş, ürünler fire kaydına alınmak üzere ayrılmıştır.${v.aciklama ? ' ' + v.aciklama : ''} ${son}`;
    case 'sikayet': return `${T} günü saat ${S} sularında ${yer} mağazasına başvuran ${v.musteri || '…'} isimli misafirimiz${v.konu ? `, ${v.konu.replace(/\.$/, '')} konusunda` : ''} şikâyetini iletmiştir.${v.fis ? ` İlgili ürün / fiş: ${v.fis}.` : ''}${v.aciklama ? ' ' + v.aciklama : ''}${v.islem ? ` Yapılan işlem: ${v.islem.replace(/\.$/, '')}.` : ''} ${son}`;
    case 'kayip': return `${T} günü saat ${S} sularında ${yer} mağazasının ${v.bulunanYer || '…'} bölümünde ${v.esya || '…'} bulunmuştur. Eşya${v.bulan ? ` ${v.bulan} tarafından bulunarak` : ''} kayıt altına alınmış ve muhafaza edilmiştir.${v.teslimAlan ? ` ${v.teslimTarih ? gun(v.teslimTarih) + ' günü' : 'Daha sonra'} eşyanın sahibi olduğunu beyan eden ${v.teslimAlan} isimli kişiye, kimlik kontrolü yapılarak teslim edilmiştir.` : ''}${v.aciklama ? ' ' + v.aciklama : ''} ${son}`;
    default: return `${T} günü saat ${S} sularında ${yer} mağazasında${v.konu ? ` ${v.konu.replace(/\.$/, '')} ile ilgili olarak` : ''} aşağıdaki durum tespit edilmiştir. ${v.aciklama || '…'} ${son}`;
  }
}

/** Tutanak formu. n: mevcut tutanak notu (yoksa yeni). */
export function tutanakAc(n, bitince) {
  const yeni = !n;
  const v = n?.tutanak ? { ...n.tutanak } : {
    tur: 'hasarli', tarih: bugun(), saat: saatSimdi(), yer: db().sablon?.magaza || 'Bornova Macrocenter',
    duzenleyen: '', unvan: '', tanik1: '', tanik2: '', urunler: '', aciklama: '', metin: '', metinElle: false, no: `TUT-${bugun().replace(/-/g, '')}-${saatSimdi().replace(':', '')}`,
  };
  const fotolar = [...(n?.fotolar || [])];
  const not = n || { id: id(), baslik: '', metin: '', sabit: false, guncel: Date.now(), tur: 'tutanak' };
  let eklendi = !yeni;
  altSayfa({
    baslik: yeni ? 'Yeni tutanak' : 'Tutanak',
    govde: `<form id="tf" autocomplete="off"><div id="tf-ic"></div></form>`,
    alt: `<button class="btn ikincil" id="tf-jpg">JPG</button><button class="btn" id="tf-pdf">${IKON.paylas} PDF paylaş</button>`,
    kapaninca: () => setTimeout(() => bitince?.(), 300),
  });
  const f = $('#tf');
  const alanH = (ad, et, ph = '', tip = '') => `<label class="alan"><span>${et}</span><input name="${ad}" ${tip ? `type="${tip}"` : ''} value="${esc(v[ad] || '')}" placeholder="${esc(ph)}"></label>`;
  const ciz = () => {
    $('#tf-ic').innerHTML = `
      <div class="cip-serit sar" id="tf-tur">${Object.entries(TUR).map(([k, x]) => `<button type="button" data-t="${k}" class="${k === v.tur ? 'secili' : ''}">${x.ad}</button>`).join('')}</div>
      <div class="izgara" style="margin-top:12px">${alanH('tarih', 'Tarih', '', 'date')}${alanH('saat', 'Saat', '', 'time')}</div>
      <div style="margin-top:10px">${alanH('yer', 'Yer', 'Mağaza')}</div>
      <div class="bolum"><div class="bolum-baslik"><h2>${TUR[v.tur].ad}</h2><span class="etiket">ayrıntılar</span></div>
        <div class="tf-alanlar">${ALAN[v.tur].map(([a, e, p, t]) => alanH(a, e, p, t)).join('')}</div>
        ${urunlu(v.tur) ? `<label class="alan" style="margin-top:10px"><span>Ürünler (her satıra bir ürün: ad · miktar · tutar)</span><textarea name="urunler" rows="3" placeholder="Pınar Süt 1 L · 6 adet · 210 ₺">${esc(v.urunler || '')}</textarea></label>` : ''}
        <label class="alan" style="margin-top:10px"><span>Ek açıklama (isteğe bağlı)</span><textarea name="aciklama" rows="2">${esc(v.aciklama || '')}</textarea></label></div>
      <div class="bolum"><div class="bolum-baslik"><h2>Kişiler</h2><span class="etiket">imza alanları</span></div>
        <div class="izgara">${alanH('duzenleyen', 'Düzenleyen ad soyad', '')}${alanH('unvan', 'Unvan / sicil', 'ör. Mağaza Müdür Yrd.')}${alanH('tanik1', 'Tanık 1', 'isteğe bağlı')}${alanH('tanik2', 'Tanık 2', 'isteğe bağlı')}</div></div>
      <div class="bolum"><div class="bolum-baslik"><h2>Tutanak metni</h2><span class="etiket" id="tf-metin-et">${v.metinElle ? 'elle düzenlendi' : 'otomatik · dokunup düzenleyin'}</span></div>
        <textarea name="metin" class="tf-metin" rows="7">${esc(v.metinElle ? v.metin : tutanakMetni(v))}</textarea>
        ${v.metinElle ? '<button type="button" class="btn hafif blok" id="tf-yeniden" style="margin-top:8px">Metni yeniden yaz</button>' : ''}</div>
      <div class="bolum"><div class="bolum-baslik"><h2>Fotoğraf</h2><span class="etiket">en fazla 4 · tutanağa eklenir</span></div>
        <div class="foto-serit" id="tf-fotolar"></div>
        ${fotolar.length < 4 ? `<label class="btn ikincil blok" style="position:relative;margin-top:8px">${IKON.arti} Fotoğraf ekle<input type="file" accept="image/*" id="tf-foto" style="position:absolute;inset:0;opacity:0"></label>` : ''}</div>
      <p class="ipucu">Tutanak no: ${esc(v.no)} · Notlar'da "Tutanak" olarak saklanır.</p>
      ${yeni ? '' : `<button type="button" class="btn tehlike blok" id="tf-sil" style="margin-top:12px">${IKON.sil} Tutanağı sil</button>`}`;
    fotoCiz();
  };
  const fotoCiz = async () => {
    const k = $('#tf-fotolar'); if (!k) return;
    k.innerHTML = fotolar.map((f2, i) => `<span class="foto-kucuk"><img data-i="${i}" alt=""><button type="button" data-fsil="${i}" aria-label="Kaldır">×</button></span>`).join('');
    for (const [i, key] of fotolar.entries()) { const b = await fotoAl(key).catch(() => null); const img = $(`#tf-fotolar img[data-i="${i}"]`); if (b && img) img.src = URL.createObjectURL(b); }
  };
  const oku = () => {
    for (const el of f.elements) if (el.name && el.name !== 'metin') v[el.name] = el.value.trim();
    if (v.metinElle) v.metin = f.metin.value;
  };
  const yaz = () => {
    oku();
    const tm = v.metinElle ? v.metin : tutanakMetni(v);
    Object.assign(not, { tur: 'tutanak', tutanak: { ...v }, fotolar: [...fotolar], baslik: `${TUR[v.tur].ad} tutanağı · ${tarihYazi(v.tarih)}`, metin: tm, guncel: Date.now() });
    if (!eklendi) { db().notlar.push(not); eklendi = true; }
    kaydet();
  };
  ciz();
  f.addEventListener('input', e => {
    if (e.target.name === 'metin') { v.metinElle = true; $('#tf-metin-et').textContent = 'elle düzenlendi'; }
    else if (!v.metinElle) { oku(); f.metin.value = tutanakMetni(v); }
    yaz();
  });
  f.addEventListener('click', async e => {
    const t = e.target.closest('[data-t]');
    if (t) { oku(); v.tur = t.dataset.t; if (!v.metinElle) v.metin = ''; ciz(); yaz(); }
    if (e.target.closest('#tf-yeniden')) { oku(); v.metinElle = false; v.metin = ''; ciz(); yaz(); }
    const fs = e.target.closest('[data-fsil]');
    if (fs) { const k = fotolar.splice(+fs.dataset.fsil, 1)[0]; fotoSil(k).catch(() => {}); ciz(); yaz(); }
    if (e.target.closest('#tf-sil')) {
      if (!onay('Tutanak silinsin mi?')) return;
      const d = db(); d.notlar = d.notlar.filter(x => x.id !== not.id); fotolar.forEach(k => fotoSil(k).catch(() => {})); kaydet(); eklendi = false; altKapat(); bildir('Tutanak silindi');
    }
  });
  f.addEventListener('change', async e => {
    if (e.target.id !== 'tf-foto') return;
    const d = e.target.files[0]; if (!d) return;
    try { oku(); fotolar.push(await fotoKaydet(d, 'tutanak')); ciz(); yaz(); } catch { bildir('Fotoğraf okunamadı'); }
  });
  const uret = async () => { yaz(); const cv = document.createElement('canvas'); await tutanakCiz(not, cv); return cv; };
  const ad = () => `${TUR[v.tur].ad.replace(/[^\wçğıöşüÇĞİÖŞÜ]+/g, '_')}_tutanagi_${v.tarih}`;
  $('#tf-pdf').onclick = async () => { bildir('Hazırlanıyor…'); const cv = await uret(); dosyaPaylas(await canvasPdf(cv, 595.28, 841.89), ad() + '.pdf', 'Tutanak'); };
  $('#tf-jpg').onclick = async () => { bildir('Hazırlanıyor…'); const cv = await uret(); dosyaPaylas(await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.92)), ad() + '.jpg', 'Tutanak'); };
}

/* ---------- A4 çizim ---------- */
const HN = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const resim = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
function sar(c, metin, w) {
  const out = [];
  for (const p of String(metin).split('\n')) { let s = ''; for (const k of p.split(/\s+/).filter(Boolean)) { const d = s ? s + ' ' + k : k; if (c.measureText(d).width > w && s) { out.push(s); s = k; } else s = d; } out.push(s); }
  return out;
}
async function tutanakCiz(n, cv) {
  const v = n.tutanak, T = TUR[v.tur];
  const W = 1654, H = 2339, u = W / 1000, m = 80 * u; // A4 · 200 dpi
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.fillStyle = '#0F0F0F'; c.textBaseline = 'alphabetic';
  const logo = await resim('img/logo_siyah.png');
  if (logo) c.drawImage(logo, m, m, 32 * u * logo.width / logo.height, 32 * u);
  c.font = `600 ${17 * u}px ${HN}`; c.textAlign = 'right'; c.fillText(`NO: ${v.no}`, W - m, m + 26 * u); c.textAlign = 'left';
  c.fillRect(m, m + 58 * u, W - 2 * m, 3 * u);
  let y = m + 150 * u;
  c.font = `700 ${46 * u}px "HelveticaNeue-CondensedBold", ${HN}`; c.fillText(T.baslik, m, y);
  y += 50 * u;
  // Bilgi kutuları
  const bilgi = [['Tarih', gun(v.tarih)], ['Saat', saat(v.saat)], ['Yer', v.yer || ''], ['Düzenleyen', [v.duzenleyen, v.unvan].filter(Boolean).join(' · ') || '']];
  for (const [k, x] of ALAN[v.tur]) if (v[k]) bilgi.push([x.split('(')[0].split(':').pop().trim(), k === 'teslimTarih' ? gun(v[k]) : v[k]]);
  const kw = (W - 2 * m - 20 * u) / 2, kh = 78 * u;
  bilgi.forEach(([k, x], i) => {
    const bx = m + (i % 2) * (kw + 20 * u), by = y + Math.floor(i / 2) * (kh + 14 * u);
    c.strokeStyle = '#C7C8CB'; c.lineWidth = 1.5 * u; c.strokeRect(bx, by, kw, kh);
    c.fillStyle = '#505050'; c.font = `600 ${13 * u}px ${HN}`; c.fillText(k.toLocaleUpperCase('tr-TR'), bx + 16 * u, by + 26 * u);
    c.fillStyle = '#0F0F0F'; c.font = `400 ${21 * u}px ${HN}`;
    let t = String(x); while (c.measureText(t).width > kw - 32 * u && t.length > 4) t = t.slice(0, -2); if (t !== String(x)) t = t.slice(0, -1) + '…';
    c.fillText(t, bx + 16 * u, by + 58 * u);
  });
  y += Math.ceil(bilgi.length / 2) * (kh + 14 * u) + 26 * u;
  // Ürün tablosu
  const ur = urunlu(v.tur) ? urunSatir(v.urunler) : [];
  if (ur.length) {
    const sut = [W - 2 * m - 360 * u, 160 * u, 200 * u];
    c.fillStyle = '#0F0F0F'; c.fillRect(m, y, W - 2 * m, 44 * u);
    c.fillStyle = '#fff'; c.font = `600 ${14 * u}px ${HN}`;
    ['ÜRÜN', 'MİKTAR', 'TUTAR'].forEach((t, i) => c.fillText(t, m + 16 * u + sut.slice(0, i).reduce((a, b) => a + b, 0), y + 29 * u));
    y += 44 * u; c.font = `400 ${19 * u}px ${HN}`;
    for (const r of ur.slice(0, 12)) {
      c.fillStyle = '#0F0F0F';
      r.forEach((t, i) => { let s = t; while (c.measureText(s).width > sut[i] - 24 * u && s.length > 3) s = s.slice(0, -1); c.fillText(s, m + 16 * u + sut.slice(0, i).reduce((a, b) => a + b, 0), y + 32 * u); });
      y += 48 * u; c.fillStyle = '#E4E4E7'; c.fillRect(m, y, W - 2 * m, 1.5 * u);
    }
    y += 26 * u;
  }
  // Metin
  c.fillStyle = '#505050'; c.font = `600 ${14 * u}px ${HN}`; c.fillText('AÇIKLAMA', m, y + 10 * u); y += 44 * u;
  c.fillStyle = '#0F0F0F'; c.font = `400 ${22 * u}px ${HN}`;
  const imzaY = H - m - 250 * u;
  const fotoVar = (n.fotolar || []).length;
  const metinSon = fotoVar ? imzaY - 330 * u : imzaY - 40 * u;
  for (const s of sar(c, n.metin || tutanakMetni(v), W - 2 * m)) { if (y > metinSon) break; c.fillText(s, m, y); y += 34 * u; }
  // Fotoğraflar
  if (fotoVar) {
    const fy = Math.max(y + 20 * u, imzaY - 310 * u), fh = 270 * u, adet = Math.min(4, n.fotolar.length), fw = (W - 2 * m - (adet - 1) * 16 * u) / adet;
    for (let i = 0; i < adet; i++) {
      const r = await fotoResim(n.fotolar[i]); if (!r) continue;
      const o = Math.max(fw / r.width, fh / r.height), sw = fw / o, sh = fh / o;
      c.drawImage(r, (r.width - sw) / 2, (r.height - sh) / 2, sw, sh, m + i * (fw + 16 * u), fy, fw, fh);
    }
  }
  // İmza alanları
  const ad = [v.duzenleyen, v.tur === 'sikayet' ? v.musteri : v.tur === 'kayip' ? v.teslimAlan : v.tur === 'hasarli' ? v.teslimEden : v.tanik1, v.tur === 'kirilan' || v.tur === 'genel' ? v.tanik2 : v.tanik1];
  const iw = (W - 2 * m - 40 * u) / 3;
  T.imza.forEach((et, i) => {
    const ix = m + i * (iw + 20 * u);
    c.fillStyle = '#505050'; c.font = `600 ${13 * u}px ${HN}`; c.fillText(et.toLocaleUpperCase('tr-TR'), ix, imzaY + 20 * u);
    c.fillStyle = '#0F0F0F'; c.font = `400 ${19 * u}px ${HN}`; c.fillText(ad[i] || '', ix, imzaY + 56 * u);
    c.fillStyle = '#0F0F0F'; c.fillRect(ix, imzaY + 170 * u, iw, 1.5 * u);
    c.fillStyle = '#8A8B90'; c.font = `400 ${13 * u}px ${HN}`; c.fillText('İmza', ix, imzaY + 196 * u);
  });
  c.fillStyle = '#C7C8CB'; c.fillRect(m, H - m - 30 * u, W - 2 * m, 1 * u);
  c.fillStyle = '#8A8B90'; c.font = `400 ${13 * u}px ${HN}`;
  c.fillText(`${db().sablon?.magaza || ''} · ${new Date().toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })} tarihinde hazırlanmıştır`, m, H - m);
  c.textAlign = 'right'; c.fillText('MacroBusiness', W - m, H - m); c.textAlign = 'left';
}
