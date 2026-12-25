// Taranan / yapıştırılan kampanya metnini maddelere ayırır (iPhone "Metni Tara" çıktısı ya da WhatsApp listesi).
// Her satırdan ürün adı, fiyat, eski fiyat, indirim ve "X al Y öde" gibi mekanikleri çıkarır; tarihleri kampanya aralığı yapar.
// Sonuç her zaman düzenlenebilir bir öneridir; kullanıcı kaydetmeden önce kontrol eder.

const AYLAR = ['ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran', 'temmuz', 'ağustos', 'eylül', 'ekim', 'kasım', 'aralık'];
const kucuk = s => s.toLocaleLowerCase('tr-TR');
const p2 = n => String(n).padStart(2, '0');

// 1.299,95 · 1299,95 · 1299.95 · 129,95₺ · 129 TL  (tek başına tam sayıları fiyat saymayız; ₺/TL varsa sayarız)
const FIYAT = /(?<![\d%])(\d{1,3}(?:[.\s]\d{3})*(?:,\d{1,2})|\d+(?:[.,]\d{2}))(?!\d)\s*(?:₺|tl|TL)?|(?<![\d%])(\d{1,3}(?:[.\s]\d{3})*|\d+)\s*(?:₺|TL|tl)(?![a-zçğıöşü])/g;
const YUZDE = /%\s?(\d{1,2})|(\d{1,2})\s?%/;

function sayiCoz(s) {
  s = s.replace(/\s/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = parseFloat(s);
  return isFinite(n) ? n : null;
}

// 05.12.2026 · 5/12 (fiyat gibi 1.099,90 içindeki sayılar tarih sayılmaz)
const TARIH_NOKTALI = /(?<![\d,.])(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?(?![\d,])/g;
const TARIH_AYLI = /\b\d{1,2}\s*(?:(?:ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)\s*)?[-–]\s*\d{1,2}\s+(?:ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)\b|\b\d{1,2}\s+(?:ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)\b/gi;
/** Metindeki tarihleri bulur → [YYYY-MM-DD, ...] (yıl yoksa içinde bulunulan yıl) */
export function tarihleriBul(metin, yil = new Date().getFullYear()) {
  const t = [], k = kucuk(metin);
  for (const m of k.matchAll(TARIH_NOKTALI)) {
    const g = +m[1], a = +m[2]; let y = m[3] ? +m[3] : yil; if (y < 100) y += 2000;
    if (g >= 1 && g <= 31 && a >= 1 && a <= 12) t.push(`${y}-${p2(a)}-${p2(g)}`);
  }
  // "10-15 Aralık", "10 Aralık - 5 Ocak", "10 Aralık"
  for (const m of k.matchAll(/(\d{1,2})\s*(?:([a-zçğıöşü]+)\s*)?[-–]\s*(\d{1,2})\s+([a-zçğıöşü]+)|(\d{1,2})\s+([a-zçğıöşü]+)/g)) {
    if (m[3]) {
      const a2 = AYLAR.indexOf(m[4]); if (a2 < 0) continue;
      const a1 = m[2] && AYLAR.includes(m[2]) ? AYLAR.indexOf(m[2]) : a2;
      t.push(`${yil}-${p2(a1 + 1)}-${p2(+m[1])}`, `${a2 < a1 ? yil + 1 : yil}-${p2(a2 + 1)}-${p2(+m[3])}`);
    } else {
      const a = AYLAR.indexOf(m[6]); if (a >= 0) t.push(`${yil}-${p2(a + 1)}-${p2(+m[5])}`);
    }
  }
  return [...new Set(t)].sort();
}

/** Bir satırın mekaniği: hediye, al_ode, al_iade, ikinci, money (%X Money iade), yuzde */
function mekanik(s) {
  const k = kucuk(s);
  let m;
  if ((m = k.match(/(\d)\s*\+\s*(\d)/))) return { tur: 'hediye', x: +m[1], y: +m[2], ham: m[0] };
  if ((m = k.match(/(\d+)\s*al\s*(\d+)\s*öde/))) return { tur: 'al_ode', x: +m[1], y: +m[2], ham: m[0] };
  if ((m = k.match(/(\d+)\s*al\s*(\d+)\s*iade/))) return { tur: 'al_iade', x: +m[1], y: +m[2], ham: m[0] };
  if ((m = k.match(/2\.?\s*(?:üründe|ürün)\s*(?:%\s?(\d{1,2})|(\d{1,2})\s?%)/))) return { tur: 'ikinci', yuzde: +(m[1] || m[2]), ham: m[0] };
  if ((m = k.match(/(?:%\s?(\d{1,2})|(\d{1,2})\s?%)\s*(?:money\s*)?iade/))) return { tur: 'money', yuzde: +(m[1] || m[2]), ham: m[0] };
  if ((m = k.match(YUZDE))) return { tur: 'yuzde', yuzde: +(m[1] || m[2]), ham: m[0] };
  return null;
}

const GURULTU = /^(kampanya(lı)? ürünler|kampanya|ürün(ler)?|ürün adı|fiyat|indirim|açıklama|stoklarla sınırlıdır.*|geçerlilik.*|tarih.*)$/i;
const BIRIM = /\b(kg|gr|g|ml|lt|l|cl|adet|ad|paket)\b/i;

/** Ana ayıklayıcı → { ad, bas, bit, maddeler: [{ ad, fiyat, eskiFiyat, tur, x, y, yuzde, birim }] } */
export function ayikla(metin) {
  const satirlar = (metin || '').replace(/\r/g, '').split('\n')
    .map(s => s.replace(/^[\s•·\-–*▪●○◦►>]+|\s+$/g, '').replace(/^\d{1,2}[.)]\s+(?=\D)/, '').trim()).filter(Boolean);
  const tarihler = tarihleriBul(metin);
  const maddeler = [];
  let baslik = '';
  for (const ham of satirlar) {
    let s = ham;
    // yalnızca tarih satırı
    if (tarihleriBul(s).length && s.replace(/[\d./\-–\s]|ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık|tarih(ler)?(i)?|arası|geçerli(dir)?|:/gi, '').length < 3) continue;
    s = s.replace(TARIH_NOKTALI, ' ').replace(TARIH_AYLI, ' ');
    const fiyatlar = [...s.matchAll(FIYAT)].map(m => ({ n: sayiCoz(m[1] || m[2]), ham: m[0] })).filter(f => f.n !== null && f.n > 0);
    const mk = mekanik(s);
    let ad = s;
    for (const f of fiyatlar) ad = ad.replace(f.ham, ' ');
    if (mk) ad = ad.replace(new RegExp(mk.ham.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), ' ');
    ad = ad.replace(/\b(yerine|indirim(li)?|hediye|sadece|yalnızca|fiyat(ı)?|eski|yeni|₺|tl)\b/gi, ' ')
      .replace(/[|:;,]+/g, ' ').replace(/\s{2,}/g, ' ').replace(/^[-–\s]+|[-–\s]+$/g, '').trim();
    const sadeceFiyat = !ad.replace(/[^a-zçğıöşü]/gi, '').length;
    if (sadeceFiyat && (fiyatlar.length || mk) && maddeler.length) {
      // OCR fiyatı alt satıra koymuş: bir önceki maddeye ekle
      const o = maddeler.at(-1);
      if (fiyatlar.length && o.fiyat === '') { o.fiyat = Math.min(...fiyatlar.map(f => f.n)); if (fiyatlar.length > 1) o.eskiFiyat = Math.max(...fiyatlar.map(f => f.n)); }
      if (mk && !o.tur) Object.assign(o, mk);
      continue;
    }
    if (!fiyatlar.length && !mk) {
      if (GURULTU.test(ad)) continue;
      // ilk başlık benzeri satır kampanya adıdır; sonrakiler fiyatsız ürün maddesi
      if (!baslik && !maddeler.length && ad.length <= 60) { baslik = ad; continue; }
    }
    if (!ad) continue;
    const m = { ad, fiyat: '', eskiFiyat: '', tur: '', birim: (ad.match(BIRIM)?.[1] || '').toUpperCase().replace(/^GR?$/, 'G') };
    if (fiyatlar.length) {
      const l = fiyatlar.map(f => f.n);
      m.fiyat = Math.min(...l);
      if (l.length > 1 && Math.max(...l) > m.fiyat) m.eskiFiyat = Math.max(...l);
    }
    if (mk) { const { ham: _, ...r } = mk; Object.assign(m, r); }
    maddeler.push(m);
  }
  // fiyatın yanında mekanik yoksa tür fiyattan çıkar
  for (const m of maddeler) {
    if (m.tur === 'hediye' && m.fiyat !== '') m.tur = 'hediye_fiyat';
    if (!m.tur) m.tur = m.eskiFiyat ? 'carpili' : m.fiyat !== '' ? 'fiyat' : '';
    if (m.tur === 'carpili' && !m.yuzde && m.fiyat && m.eskiFiyat) m.indirim = Math.round((1 - m.fiyat / m.eskiFiyat) * 100);
  }
  return { ad: baslik, bas: tarihler[0] || '', bit: tarihler.length > 1 ? tarihler.at(-1) : '', maddeler };
}

const fy = n => new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
/** Maddenin kısa açıklaması: "129,95₺ (eski 159,95₺)", "%25 indirim", "2 al 1 öde" */
export function maddeOzet(m) {
  const p = [];
  if (m.tur === 'hediye' || m.tur === 'hediye_fiyat') p.push(`${m.x}+${m.y} hediye`);
  if (m.tur === 'al_ode') p.push(`${m.x} al ${m.y} öde`);
  if (m.tur === 'al_iade') p.push(`${m.x} al ${m.y} iade`);
  if (m.tur === 'ikinci') p.push(`2. üründe %${m.yuzde}`);
  if (m.tur === 'money') p.push(`%${m.yuzde} Money iade`);
  if (m.tur === 'yuzde') p.push(`%${m.yuzde} indirim`);
  if (m.fiyat !== '' && m.fiyat != null) p.push(`${fy(m.fiyat)}₺${m.eskiFiyat ? ` (eski ${fy(m.eskiFiyat)}₺)` : ''}`);
  return p.join(' · ');
}
/** WhatsApp'a alt alta paylaşılacak liste */
export function listeMetni(k) {
  const tarih = k.bas || k.bit ? ` (${[k.bas, k.bit].filter(Boolean).map(t => t.split('-').reverse().slice(0, 2).join('.')).join(' – ')})` : '';
  return [`*${k.ad || 'Kampanya'}*${tarih}`, ...k.maddeler.map(m => `• ${m.ad}${maddeOzet(m) ? ' — ' + maddeOzet(m) : ''}`)].join('\n');
}
