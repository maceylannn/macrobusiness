// Aylık bütçe (günlük hedef ciro): ay başında gelen bütçe tablosu iPhone "Metni Tara" ile metne çevrilir,
// gün gün ayrılır, kontrol edilip kaydedilir. Ciro ekranındaki "Hedef Ciro" o günün bütçesini otomatik alır.
// Yıl yıl, ay ay arşiv: bütçe ve bu cihazda girilen net ciroya göre gerçekleşen.
// Yalnızca yönetici ve admin yükler/düzenler. Bütçe yalnızca bu cihazda durur; "Paylaş" ile metin olarak diğer yöneticilere iletilir.
import { db, kaydet } from './store.js';
import { $, $$, esc, sayi, para, altSayfa, altKapat, bildir, kopyala, IKON, onay } from './util.js';
import { rol } from './yetki.js';
import { TARA_IKON } from './kampanya_metin.js';

export const BUTCE_IKON = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/></svg>';
const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const GUN_KISA = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const p2 = n => String(n).padStart(2, '0');
const gunSayisi = (y, a) => new Date(y, a, 0).getDate(); // a: 1–12
const ayAnahtar = (y, a) => `${y}-${p2(a)}`;
const sayiYaz = n => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(Math.round(n));

export const butceYetkisi = () => ['admin', 'yonetici'].includes(rol());
export const butceler = () => (db().butceler ??= {});
/** O günün bütçesi (YYYY-MM-DD) ya da null */
export function gunlukButce(t) {
  const b = butceler()[t.slice(0, 7)]; if (!b) return null;
  const v = b.gun?.[+t.slice(8, 10) - 1];
  return typeof v === 'number' && v > 0 ? v : null;
}
const netCiro = t => sayi(db().raporlar[t]?.net) || 0;

/* ---------- Ayıklayıcı ---------- */
const AY_KUCUK = AY.map(a => a.toLocaleLowerCase('tr-TR'));
// 323.161,00 · 1.050.000,00 · 323.161 · 0,00 (yalnızca nokta binlik ayırıcı; tarih ve yıl sayılmaz)
// OCR kuruşu nokta ile de okuyabilir: 323.161.00
const PARA = /(?<![\d.,])(\d{1,3}(?:\.\d{3})+(?:[.,]\d{2})?|\d+,\d{2})(?![\d])/g;
const paraCoz = s => { const m = s.match(/^(.*?)[.,](\d{2})$/); return m ? parseFloat(m[1].replace(/\./g, '') + '.' + m[2]) : parseFloat(s.replace(/\./g, '')); };
const tutarlar = s => [...s.matchAll(PARA)].map(m => paraCoz(m[1])).filter(n => n >= 1000);

/** Metindeki ilk "Aralık 2026" → {y, a} */
export function ayBul(metin) {
  const k = metin.toLocaleLowerCase('tr-TR');
  const m = k.match(new RegExp(`(${AY_KUCUK.join('|')})\\s+(20\\d{2})`));
  return m ? { y: +m[2], a: AY_KUCUK.indexOf(m[1]) + 1 } : null;
}

/**
 * Bütçe tablosu metnini gün gün ayırır. y, a: hangi ay.
 * Satır satır okunmuşsa (tarih + tutar aynı satırda) tarihten eşler; sütun sütun okunmuşsa
 * sıradaki ilk N tutarı alır (toplamı tablodaki toplamla tutan pencere önceliklidir).
 * → { gun: [n|null × N], toplamTablo, yontem }
 */
export function butceAyikla(metin, y, a) {
  const N = gunSayisi(y, a), k = (metin || '').replace(/\r/g, '');
  const gun = Array(N).fill(null);
  const tarihRe = new RegExp(`(?<![\\d.,])(\\d{1,2})(?:\\s+(${AY_KUCUK.join('|')})|[./](\\d{1,2})(?![\\d,]|\\.\\d{3}))`, 'i');
  let satirdan = 0;
  for (const satir of k.split('\n')) {
    const s = satir.toLocaleLowerCase('tr-TR'), m = s.match(tarihRe); if (!m) continue;
    const g = +m[1], ay = m[2] ? AY_KUCUK.indexOf(m[2]) + 1 : +m[3];
    if (ay !== a || g < 1 || g > N || gun[g - 1] !== null) continue;
    const t = tutarlar(s.slice(m.index + m[0].length).replace(/\b20\d{2}\b/, ' '));
    if (t.length) { gun[g - 1] = t[0]; satirdan++; }
  }
  const hepsi = tutarlar(k);
  const toplamBul = l => { const t = l.reduce((x, v) => x + (v || 0), 0); return hepsi.find(v => Math.abs(v - t) < 1) ?? null; };
  if (satirdan >= N / 2) return { gun, toplamTablo: toplamBul(gun), yontem: 'satir' };
  // sütun sütun: toplamı metindeki bir tutara eşit olan N'li pencereyi ara
  for (let i = 0; i + N <= hepsi.length; i++) {
    const p = hepsi.slice(i, i + N), t = p.reduce((x, v) => x + v, 0);
    const j = hepsi.findIndex((v, jj) => jj >= i + N && Math.abs(v - t) < 1);
    if (j >= 0) return { gun: p, toplamTablo: hepsi[j], yontem: 'sutun' };
  }
  const p = hepsi.slice(0, N);
  return { gun: [...p, ...Array(N - p.length).fill(null)], toplamTablo: null, yontem: p.length ? 'sira' : 'yok' };
}

/** Diğer yöneticilere iletilecek metin (bu metin yapıştırılınca da aynen okunur) */
export function butceMetni(y, a, b) {
  return [`*${AY[a - 1]} ${y} bütçe*`, ...b.gun.map((v, i) => `${p2(i + 1)}.${p2(a)} ${GUN_KISA[new Date(y, a - 1, i + 1).getDay()]} · ${v ? sayiYaz(v) : '—'}`),
    `Toplam: ${sayiYaz(b.gun.reduce((x, v) => x + (v || 0), 0))}`].join('\n');
}

/* ---------- Arşiv: yıl yıl, ay ay ---------- */
export function butceEkrani(bitince) {
  if (!butceYetkisi()) { bildir('Bütçe yalnızca yönetici ve admin içindir'); return; }
  const bu = new Date();
  let yil = bu.getFullYear();
  const yillar = () => { const l = new Set([bu.getFullYear(), ...Object.keys(butceler()).map(k => +k.slice(0, 4))]); return [...l].sort(); };
  altSayfa({ baslik: 'Aylık bütçe', govde: '<div id="bt-ic"></div>', kapaninca: () => bitince?.() });
  const ciz = () => {
    const yl = yillar(), b = butceler();
    let yb = 0, yg = 0, ykarsi = 0;
    const kart = a => {
      const k = ayAnahtar(yil, a), x = b[k], N = gunSayisi(yil, a);
      const butce = x ? x.gun.reduce((t, v) => t + (v || 0), 0) : 0;
      // oran: ciro girilmiş günlerin neti / aynı günlerin bütçesi
      let ger = 0, karsi = 0;
      for (let g = 1; g <= N; g++) { const n = netCiro(`${k}-${p2(g)}`); if (n && x?.gun[g - 1]) { ger += n; karsi += x.gun[g - 1]; } }
      yb += butce; yg += ger; ykarsi += karsi;
      const oran = karsi ? ger / karsi * 100 : null, simdi = yil === bu.getFullYear() && a === bu.getMonth() + 1;
      return `<button type="button" class="bt-ay ${x ? 'dolu' : ''} ${simdi ? 'simdi' : ''}" data-ay="${a}"><b>${AY[a - 1]}</b>
        ${x ? `<span>${para(butce)}</span>${oran !== null ? `<i class="bt-cubuk"><i style="width:${Math.min(100, oran)}%"></i></i><small>%${oran.toFixed(1).replace('.', ',')} · ${para(ger)}</small>` : '<small>bütçe yüklü</small>'}` : `<small>${simdi ? 'Bu ay · yükleyin' : 'yüklenmedi'}</small>`}</button>`;
    };
    const kartlar = Array.from({ length: 12 }, (_, i) => kart(i + 1)).join('');
    $('#bt-ic').innerHTML = `
      <div class="bt-yil"><button type="button" class="ikon-btn" id="bt-geri" ${yl[0] >= yil ? 'disabled' : ''} aria-label="Önceki yıl"><svg viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg></button>
        <b>${yil}</b><button type="button" class="ikon-btn" id="bt-ileri" ${yil >= Math.max(...yl, bu.getFullYear() + 1) ? 'disabled' : ''} aria-label="Sonraki yıl"><svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></button></div>
      ${yb ? `<div class="bt-ozet"><div><span>${yil} bütçe</span><b>${para(yb)}</b></div><div><span>Gerçekleşen</span><b>${para(yg)}</b></div><div><span>Tutturma</span><b>${ykarsi ? '%' + (yg / ykarsi * 100).toFixed(1).replace('.', ',') : '—'}</b></div></div>` : ''}
      <div class="bt-izgara">${kartlar}</div>
      <p class="ipucu">Bir aya dokunun: bütçe tablosunu "Metni Tara" ile okutun ya da yapıştırın; günler ayrılır, kontrol edip kaydedin. Ciro ekranında Hedef Ciro o günün bütçesini otomatik alır. Gerçekleşen, bu telefonda girilen net cirolardan hesaplanır; tutturma oranı yalnızca ciro girilmiş günlerin bütçesiyle karşılaştırılır.</p>`;
  };
  ciz();
  $('#bt-ic').onclick = e => {
    if (e.target.closest('#bt-geri')) { yil--; ciz(); return; }
    if (e.target.closest('#bt-ileri')) { yil++; ciz(); return; }
    const k = e.target.closest('[data-ay]'); if (k) ayEkrani(yil, +k.dataset.ay, bitince);
  };
}

/* ---------- Tek ay: yükle, kontrol et, düzenle ---------- */
export function ayEkrani(y, a, bitince) {
  const k = ayAnahtar(y, a), N = gunSayisi(y, a), kayitli = butceler()[k];
  let gun = kayitli ? [...kayitli.gun] : Array(N).fill(null), toplamTablo = kayitli?.toplamTablo ?? null;
  altSayfa({
    baslik: `${AY[a - 1]} ${y} bütçe`, koru: true,
    govde: `
      <details class="bt-yukle" ${kayitli ? '' : 'open'}><summary>${TARA_IKON}<span>${kayitli ? 'Yeniden yükle (metinden)' : 'Bütçe tablosunu okut'}</span></summary>
        <div class="tara-rehber" style="margin-top:10px"><div class="tara-simge">${TARA_IKON}</div>
          <ol><li>Kutuya <b>basılı tutun</b> › <b>Metni Tara</b></li><li>Kamerayı ekrandaki bütçe tablosuna tutun, <b>Ekle</b></li><li><b>Günlere ayır</b>'a basın, kontrol edin</li></ol></div>
        <p class="ipucu" style="margin:8px 2px 0">Fotoğraf çektiyseniz: Fotoğraflar'da yazıya basılı tutun › Tümünü Seç › Kopyala, sonra buraya yapıştırın. Yalnızca <b>Tarih</b> ve <b>Bütçe</b> sütunu alınır; satış ve oran dikkate alınmaz.</p>
        <label class="alan" style="margin-top:10px"><span>Bütçe tablosu metni</span><textarea id="bt-metin" rows="5" placeholder="Basılı tutun › Metni Tara"></textarea></label>
        <div class="yatay" style="margin-top:10px"><button type="button" class="btn ikincil" id="bt-yapistir" style="flex:none;padding:0 16px">${IKON.kopya} Yapıştır</button><button type="button" class="btn" id="bt-ayir">Günlere ayır</button></div>
      </details>
      <div id="bt-durum"></div>
      <div class="bt-tablo" id="bt-tablo"></div>
      ${kayitli ? `<button type="button" class="btn tehlike blok" id="bt-sil" style="margin-top:14px">${IKON.sil} Bu ayın bütçesini sil</button>` : ''}`,
    alt: `<button class="btn ikincil" id="bt-paylas" style="flex:none;padding:0 14px" aria-label="Metin olarak paylaş">${IKON.paylas}</button><button class="btn" id="bt-kaydet">Kaydet</button>`,
    kapaninca: () => setTimeout(() => bitince?.(), 300),
  });
  const toplam = () => gun.reduce((t, v) => t + (v || 0), 0);
  const durumCiz = () => {
    const bos = gun.filter(v => !v).length, t = toplam();
    const tutar = toplamTablo !== null && Math.abs(toplamTablo - t) < 1;
    $('#bt-durum').innerHTML = gun.some(Boolean) ? `<div class="bt-kontrol ${bos ? 'uyari' : tutar ? 'tamam' : ''}">
      <div><span>Günlerin toplamı</span><b>${para(t)}</b></div>
      <p>${bos ? `${bos} gün boş · lütfen doldurun` : toplamTablo === null ? `${N} gün dolu · tablodaki toplamla karşılaştırın` : tutar ? `✓ Tablodaki toplamla aynı (${para(toplamTablo)})` : `Tablodaki toplam ${para(toplamTablo)} · ${para(Math.abs(toplamTablo - t))} fark var, günleri kontrol edin`}</p></div>` : '';
    $('#bt-paylas').disabled = $('#bt-kaydet').disabled = !gun.some(Boolean);
  };
  const tabloCiz = () => {
    $('#bt-tablo').innerHTML = gun.some(Boolean) || kayitli ? `<div class="bt-satir bas"><span>Gün</span><span>Bütçe ₺</span><span>Gerçekleşen</span></div>` + gun.map((v, i) => {
      const t = `${k}-${p2(i + 1)}`, d = new Date(y, a - 1, i + 1).getDay(), n = netCiro(t);
      return `<div class="bt-satir ${d === 0 || d === 6 ? 'hs' : ''} ${v ? '' : 'bos'}"><span><b>${i + 1}</b> ${GUN_KISA[d]}</span>
        <input data-g="${i}" inputmode="decimal" value="${v ? sayiYaz(v) : ''}" placeholder="—" autocomplete="off">
        <span class="bt-ger">${n ? `${para(n)}${v ? `<small>%${(n / v * 100).toFixed(1).replace('.', ',')}</small>` : ''}` : ''}</span></div>`;
    }).join('') : '';
    durumCiz();
  };
  tabloCiz();
  const ayir = () => {
    const metin = $('#bt-metin').value; if (!metin.trim()) { bildir('Önce tabloyu okutun ya da yapıştırın'); return; }
    const bulunan = ayBul(metin);
    if (bulunan && (bulunan.y !== y || bulunan.a !== a) && !onay(`Metinde "${AY[bulunan.a - 1]} ${bulunan.y}" geçiyor, bu ekran ${AY[a - 1]} ${y}. Yine de bu aya yüklensin mi?`)) return;
    const r = butceAyikla(metin, y, a);
    if (!r.gun.some(Boolean)) { bildir('Tabloda bütçe tutarı bulunamadı'); return; }
    gun = r.gun; toplamTablo = r.toplamTablo; 
    $('.bt-yukle').open = false; tabloCiz();
    bildir(`${gun.filter(Boolean).length} gün ayrıldı · kontrol edin`);
    $('#bt-durum').scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  $('#bt-ayir').onclick = ayir;
  $('#bt-yapistir').onclick = async () => {
    try { const t = await navigator.clipboard.readText(); if (!t) throw 0; $('#bt-metin').value = t; ayir(); }
    catch { $('#bt-metin').focus(); bildir('Kutuya basılı tutup "Yapıştır"a dokunun'); }
  };
  $('#bt-tablo').addEventListener('input', e => {
    const i = e.target.dataset.g; if (i === undefined) return;
    gun[+i] = sayi(e.target.value) || null; 
    e.target.closest('.bt-satir').classList.toggle('bos', !gun[+i]); durumCiz();
  });
  $('#bt-tablo').addEventListener('focusout', e => { const i = e.target.dataset.g; if (i !== undefined && gun[+i]) e.target.value = sayiYaz(gun[+i]); });
  $('#bt-kaydet').onclick = () => {
    const bos = gun.filter(v => !v).length;
    if (bos && !onay(`${bos} gün boş. Boş günlerde Hedef Ciro elle girilir. Yine de kaydedilsin mi?`)) return;
    butceler()[k] = { gun: gun.map(v => v || null), toplamTablo, guncel: Date.now() };
    kaydet(true); altKapat(); bildir(`${AY[a - 1]} bütçesi kaydedildi · Hedef Ciro otomatik dolacak`);
  };
  $('#bt-paylas').onclick = async () => {
    const metin = butceMetni(y, a, { gun });
    try { if (navigator.share) { await navigator.share({ text: metin }); return; } } catch (e2) { if (e2.name === 'AbortError') return; }
    kopyala(metin);
  };
  $('#bt-sil')?.addEventListener('click', () => {
    if (!onay(`${AY[a - 1]} ${y} bütçesi silinsin mi? Girilmiş raporlardaki hedefler olduğu gibi kalır.`)) return;
    delete butceler()[k]; kaydet(true); altKapat(); bildir('Bütçe silindi');
  });
}

/** Hatırlat "Bugün" kartı için: bu ay ya da (ayın son 3 günü) gelecek ay bütçesi eksikse */
export function eksikButce() {
  if (!butceYetkisi()) return null;
  const d = new Date(), y = d.getFullYear(), a = d.getMonth() + 1;
  if (!butceler()[ayAnahtar(y, a)]) return { y, a, ad: `${AY[a - 1]} ${y}` };
  if (d.getDate() >= gunSayisi(y, a) - 2) { const ny = a === 12 ? y + 1 : y, na = a === 12 ? 1 : a + 1; if (!butceler()[ayAnahtar(ny, na)]) return { y: ny, a: na, ad: `${AY[na - 1]} ${ny}` }; }
  return null;
}
