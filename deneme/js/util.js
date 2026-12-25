// Ortak yardımcılar: sayı biçimleri, DOM, alt sayfa, bildirim, dosya paylaşımı

export const id = () => Math.random().toString(36).slice(2, 9);
export const $ = (s, k = document) => k.querySelector(s);
export const $$ = (s, k = document) => [...k.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** "1.234,56" · "1234,56" · "1234.5" · "325.164" → sayı (boşsa null) */
export function sayi(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return isFinite(v) ? v : null;
  let s = String(v).replace(/[₺%\s]/g, '').replace(/[^\d.,-]/g, '');
  if (!s || s === '-') return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = parseFloat(s);
  return isFinite(n) ? n : null;
}
const tr0 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 });
const tr3 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 3 });
const tr2 = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** 325164 → "325.164₺" */
export const para = n => tr0.format(Math.round(n || 0)) + '₺';
/** 8.625 → "8,625" */
export const miktar = n => tr3.format(n || 0);
/** 1499.95 → "1.499,95" */
export const fiyat = n => tr2.format(n || 0);
/** Ciro mesajındaki yüzde biçimi: 95.238 → "95.24" */
export const yuzde = n => (Math.round((n || 0) * 100) / 100).toFixed(2);
/** Input'ta göstermek için */
export const girdi = n => (n === null || n === undefined || n === '') ? '' : typeof n === 'number' ? String(n).replace('.', ',') : String(n);

export const bugun = () => tarihStr(new Date());
export function tarihStr(d) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export function tarihYazi(s, gun = false) {
  if (!s) return '';
  const d = new Date(s.length <= 10 ? s + 'T12:00' : s);
  return `${d.getDate()} ${AYLAR[d.getMonth()]}${gun ? ' ' + GUNLER[d.getDay()] : ''}`;
}
export const saatYazi = s => s ? s.slice(11, 16) : '';
export const AY_BUYUK = AYLAR.map(a => a.toLocaleUpperCase('tr-TR'));

/** WhatsApp biçimini HTML'e çevirir (önizleme için) */
export function waHtml(t) {
  return esc(t)
    .replace(/(^|[\s(])\*(\S(?:[^*\n]*?\S)?)\*(?=$|[\s.,:;!?)])/gm, '$1<b>$2</b>')
    .replace(/(^|[\s(])_(\S(?:[^_\n]*?\S)?)_(?=$|[\s.,:;!?)])/gm, '$1<i>$2</i>')
    .replace(/(^|[\s(])~(\S(?:[^~\n]*?\S)?)~(?=$|[\s.,:;!?)])/gm, '$1<s>$2</s>');
}

/* ---------- Bildirim ---------- */
let bt;
export function bildir(m) {
  const b = $('#bildirim');
  b.textContent = m; b.classList.add('goster');
  clearTimeout(bt); bt = setTimeout(() => b.classList.remove('goster'), 2200);
}

/* ---------- Alt sayfa ---------- */
let kapanisCb = null;
export function altSayfa({ baslik, govde, alt = '', kapaninca = null, sagUst = '', koru = false }) {
  const s = $('#sayfa-alt'), p = $('#perde');
  document.dispatchEvent(new Event('mb-sayfa')); // açık ses kaydı varsa kapansın
  s.innerHTML = `<div class="tutamac"></div>
    <div class="sa-bas"><h3>${esc(baslik)}</h3><div class="yatay" style="flex:none;gap:4px">${sagUst}<button class="ikon-btn" data-kapat aria-label="Kapat"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div></div>
    <div class="sa-govde">${govde}</div>${alt ? `<div class="sa-alt">${alt}</div>` : ''}`;
  kapanisCb = kapaninca;
  // koru: kaydedilmemiş yazı varken yanlışlıkla kapanmasın
  let kirli = false;
  if (koru) { const g = $('.sa-govde', s); g.addEventListener('input', () => { kirli = true; }); g.addEventListener('change', () => { kirli = true; }); }
  const elleKapat = () => { if (kirli && !onay('Kaydedilmemiş değişiklik var. Yine de kapatılsın mı?')) return false; altKapat(); return true; };
  // Kare beklenmez: telefon yavaşladığında (ör. mikrofon açılırken) kapatma dokunuşu boşa gidip pencere açık kalıyordu
  void s.offsetWidth; s.classList.add('acik'); p.classList.add('acik');
  $('[data-kapat]', s).onclick = elleKapat;
  p.onclick = elleKapat;
  surukleKapat(s, elleKapat);
  return s;
}
export function altKapat() {
  const s = $('#sayfa-alt');
  if (!s.classList.contains('acik')) return;
  s.classList.remove('acik'); $('#perde').classList.remove('acik');
  s.style.transform = '';
  if (s.contains(document.activeElement)) document.activeElement.blur(); // klavye açık kalmasın
  document.dispatchEvent(new Event('mb-sayfa'));
  const cb = kapanisCb; kapanisCb = null;
  if (cb) cb();
}
function surukleKapat(s, kapat) {
  const t = $('.tutamac', s), b = $('.sa-bas', s);
  let y0 = null, dy = 0;
  const bas = e => { y0 = e.touches[0].clientY; dy = 0; s.style.transition = 'none'; };
  const hareket = e => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); s.style.transform = `translateY(${dy}px)`; };
  const bit = () => { if (y0 === null) return; s.style.transition = ''; y0 = null; if (!(dy > 110 && kapat())) s.style.transform = ''; };
  [t, b].forEach(el => { el.addEventListener('touchstart', bas, { passive: true }); el.addEventListener('touchmove', hareket, { passive: true }); el.addEventListener('touchend', bit); el.addEventListener('touchcancel', () => { dy = 0; bit(); }); });
}

/** Sabit alt eylem barını animasyonlu görünümün dışına (body'ye) taşır */
export function eylemTasi(g) {
  const b = g.querySelector('.eylem-bar');
  if (!b) return;
  document.querySelectorAll('body > .eylem-bar').forEach(e => e.remove());
  document.body.appendChild(b);
}

/** Sayı alanından çıkınca binlik ayırıcı ile göster: 309680 → 309.680 */
export function sayiBicimle(e) {
  const t = e.target;
  if (t.tagName !== 'INPUT' || t.getAttribute('inputmode') !== 'decimal' || t.readOnly) return;
  const n = sayi(t.value);
  if (n !== null) t.value = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 3 }).format(n);
}

export function onay(mesaj) { return window.confirm(mesaj); }

/* ---------- Dosya paylaş / indir ---------- */
/** true: paylaşıldı ya da indirildi · false: kullanıcı vazgeçti */
export async function dosyaPaylas(blob, ad, baslik = ad, dogrudan = false) {
  const dosya = new File([blob], ad, { type: blob.type });
  if (!dogrudan && navigator.canShare && navigator.canShare({ files: [dosya] })) {
    try { await navigator.share({ files: [dosya], title: baslik }); return true; }
    catch (e) { if (e.name === 'AbortError') return false; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = ad; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return true;
}
export async function kopyala(t) {
  try { await navigator.clipboard.writeText(t); }
  catch {
    const x = document.createElement('textarea'); x.value = t; document.body.appendChild(x); x.select();
    document.execCommand('copy'); x.remove();
  }
  bildir('Panoya kopyalandı');
}

export const IKON = {
  arti: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  sil: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
  yukari: '<svg viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg>',
  asagi: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
  ok: '<svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>',
  ayar: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  takvim: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  gecmis: '<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2"/></svg>',
  kopya: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="12" height="12"/><path d="M5 15H3V3h12v2"/></svg>',
  paylas: '<svg viewBox="0 0 24 24"><path d="M12 3v13M7 8l5-5 5 5M5 13v8h14v-8"/></svg>',
  wa: '<svg viewBox="0 0 24 24"><path d="M3.5 20.5 5 16a8.5 8.5 0 1 1 3.2 3.2z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 .9c-1-.5-1.8-1.3-2.3-2.3l.9-1-1-2z"/></svg>',
  ara: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><path d="M9 3h6l-1 6 4 4H6l4-4zM12 13v8"/></svg>',
  pdf: '<svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6zM14 3v5h5M12 11v6M9 14l3 3 3-3"/></svg>',
  goz: '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
};
