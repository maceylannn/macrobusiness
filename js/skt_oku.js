// SKT: WhatsApp dışa aktarımını okur. Zip (kütüphanesiz) → mesajlar → fotoğraf + son kullanma tarihi. DOM kullanmaz (node ile test edilir).
export const AYLAR = ['ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran', 'temmuz', 'ağustos', 'eylül', 'ekim', 'kasım', 'aralık'];
const GUN = 864e5, p2 = n => String(n).padStart(2, '0');
const sade = s => s.toLocaleLowerCase('tr-TR').normalize('NFC').replace(/i̇/g, 'i').replace(/[ıİ]/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c');
const AD = AYLAR.map(sade), KISA = ['oca', 'sub', 'mar', 'nis', 'may', 'haz', 'tem', 'agu', 'eyl', 'eki', 'kas', 'ara'];
// İthal ürün ambalajı: 15 JAN 27, DEC 2026
const EN = { january: 1, february: 2, march: 3, april: 4, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12, sept: 9, jan: 1, feb: 2, apr: 4, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const KISALAR = [...Object.keys(EN), ...KISA].join('|');
const ayNo = s => { const i = AD.indexOf(s); return i >= 0 ? i + 1 : KISA.indexOf(s) + 1 || EN[s] || 0; };
// Sözle yazılan sayı: "onuncu ay", "on birinci ay", "on beş ocak"
const BIRLER = ['bir', 'iki', 'uc', 'dort', 'bes', 'alti', 'yedi', 'sekiz', 'dokuz'], SIRALI = ['birinci', 'ikinci', 'ucuncu', 'dorduncu', 'besinci', 'altinci', 'yedinci', 'sekizinci', 'dokuzuncu'];
const SKT = "(?:s\\.? ?[kt]\\.? ?t\\.?|son (?:kullanma|kullanim|tuketim)(?: tarihi)?|tett?|exp(?:iry)?|miad[iı]?)";
const EKLER = "(?:'?(?:tan|ten|ta|te|da|de|a|e|i|u|in|un|ayi|ayinda|sonu|lar|ler))?";
// Ay adına bir harf uzaklıktaki gerçek sözcükler
const YANLIS_DEGIL = new Set(['kasik', 'kasin', 'kasap', 'market', 'marka', 'ekip', 'ocagi', 'nisa', 'mayi', 'sart', 'kart', 'tart', 'ekin', 'acik', 'ocakbasi', 'insan', 'hazirlan', 'kasam', 'kasir', 'basim', 'kisim', 'mayin', 'asim']);
/** Tek harf eksik, fazla, yanlış ya da iki harf yer değiştirmiş mi */
function yakin(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  let j = 0; while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  const x = a.slice(i, a.length - j), y = b.slice(i, b.length - j);
  if (x.length === 2 && y.length === 2) return x[0] === y[1] && x[1] === y[0];
  return b.length > 4 && x.length <= 1 && y.length <= 1;
}
const gunSay = (y, a) => new Date(y, a, 0).getDate();

/** Yazıdaki son kullanma tarihleri: ['2026-12-02'] ya da gün yoksa ['2026-12']. ts = mesajın atıldığı an (yıl yazmıyorsa ona göre bulunur) */
export const tarihBul = (yazi, ts, secenek) => tarihOku(yazi, ts, secenek).l;
/**
 * → { l: tarihler, guc, ipucu }
 * guc 2: açık yazılmış. 1: yorumla bulundu (tek başına "10", "gelecek ay"); fotoğrafın kendi yazısındaysa geçerli, ayrı mesajdaysa yalnız ipucu.
 * ipucu: tarih sayılmayacak kadar belirsiz tahmin ("2 ay kaldı", yılı geçmişte kalan tarih). elle: kullanıcı kendisi yazıyor, tek sayı da aydır.
 */
export function tarihOku(yazi, ts, { elle = false } = {}) {
  const at = new Date(ts), yy = at.getFullYear(), ay0 = at.getMonth() + 1, K = yy % 100, l = [];
  let guc = 2, ipucu = null;
  const zayif = () => { guc = 1; };
  const ayKay = n => { const d = new Date(yy, ay0 - 1 + n, 1); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`; };
  const gunKay = n => { const d = new Date(yy, ay0 - 1, at.getDate() + n); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
  let s = ' ' + sade(yazi.normalize('NFKC').replace(/[\ufe0f\u20e3]/g, '')).replace(/[’‘`´]/g, "'") + ' ';
  // Yazım: O1 → 01, 1o → 10, 02..12 · 02_12 · 02|12 → 02.12
  s = s.replace(/(?<![a-z\d])o(?=[1-9](?![\da-z]))/g, '0').replace(/(?<=(?<![\da-z])1)o(?![a-z\d])/g, '0').replace(/(?<=\d)\s?[\\|_*•·]\s?(?=\d)/g, '.').replace(/(?<=\d)[./-]{2,}(?=\d)/g, '.');
  // Üretim tarihi SKT değildir
  s = s.replace(/(?<![a-z])(?:uretim|imalat|urt|u\.?r?\.?t\.?)(?: tarihi)?\s*[:.]?\s*\d{1,2}[./-]\d{1,2}(?:[./-]\d{2,4})?/g, ' ');
  // Telefon, barkod, saat
  s = s.replace(/\+?\d[\d ]{10,}\d/g, m => m.replace(/\D/g, '').length >= 11 ? ' ' : m).replace(/\d{9,}/g, ' ').replace(/(?<![a-z])saat[a-z]*\s*\d{1,2}(?:[.:]\d\d)?/g, ' ').replace(/(?<!\d)\d{1,2}:\d\d(?!\d)/g, ' ');
  // Yıl yok: mesaj tarihinden en çok 60 gün geride kalabilir, yoksa gelecek yıldır (aralıkta "01" → gelecek ocak)
  const sonu = (y, a, g) => +new Date(y, a - 1, g || gunSay(y, a), 12);
  const yil = (y, a, g) => {
    if (y != null) return y < 100 ? 2000 + y : y;
    const son = sonu(yy, a, g);
    if (+at - son > 60 * GUN) return yy + 1;
    if (son - +at > 305 * GUN) return yy - 1;    // ocakta "28 aralık" yazılmışsa geçen aralık
    return yy;
  };
  const yaz = (Y, a, g) => `${Y}-${p2(a)}${g != null ? '-' + p2(g) : ''}`;
  const ekle = (g, a, y) => {
    if (!(a >= 1 && a <= 12) || (g != null && !(g >= 1 && g <= 31))) return false;
    const Y = yil(y, a, g);
    if (Y < yy - 1 || Y > yy + 6) return false;
    if (g != null && g > gunSay(Y, a)) { ipucu ||= yaz(Y, a); return false; }          // 31.11: günü yanlış, ayı ipucu
    // Yılı yazılmış ama aylar önce geçmiş: aralıkta "05.01.26" büyük olasılıkla 2027'dir. Yazılanı değiştirmez, sorar
    if (!elle && y != null && +at - sonu(Y, a, g) > 60 * GUN) { const D = yil(null, a, g); if (g == null || g <= gunSay(D, a)) ipucu ||= yaz(D, a, g); return true; }
    const t = yaz(Y, a, g);
    if (!l.includes(t)) l.push(t);
    return true;
  };
  const yilMi = n => n != null && (+n >= 2000 || (String(n).length === 2 && +n >= K && +n <= K + 3));
  // Sözle yazılan sayılar rakama çevrilir. "bir ay" süredir, "birinci ay" ocaktır
  s = s.replace(new RegExp(`(?<![a-z\\d])(?:(on|yirmi|otuz)[ ]?)?(${SIRALI.join('|')}|${BIRLER.join('|')}|onuncu|onucu)?(?=\\s*(ay(?:i|a|da|in|inda|inin)?(?![a-z])|(?:${AD.join('|')})))`, 'g'), (m, on, b, son) => {
    if (!on && !b) return m;
    const sira = SIRALI.indexOf(b) + 1, n = ({ on: 10, yirmi: 20, otuz: 30 }[on] || 0) + (/^onun?cu$/.test(b || '') ? 10 : sira || BIRLER.indexOf(b) + 1);
    if (son.startsWith('ay') && !sira && n < 10) return m;
    return son.startsWith('ay') && (sira || /^onu/.test(b || '')) ? n + '.' : String(n);
  });
  // Süre: "3 ay var", "2 ay kaldı", "5 gün sonra" tarih değil ipucudur; "3 aylık" hiçbiri
  s = s.replace(/(?<![\d.,/-])(\d{1,2})\s*(ay|gun|hafta)[iu]?\s*(?:daha\s*)?(?:var|kaldi|kalmis|kaliyor|sonra)(?![a-z])/g, (m, n, b) => { ipucu ||= b === 'ay' ? ayKay(+n) : gunKay(+n * (b === 'hafta' ? 7 : 1)); return ' '; })
    .replace(/(?<![\d.,/-])\d{1,2}\s*(?:ay|gun|hafta)(?:lik|luk)[a-z]*/g, ' ').replace(/(?<![a-z])(?:son|en az|en fazla|yaklasik|daha)\s*\d{1,2}\s*ay(?![a-z])/g, ' ').replace(/(?<![\d.,/-])\d{1,2}\s*ay[iu]?\s*(?:omru|gecti|once|gecerli|icinde|boyunca|dayan[a-z]*)(?![a-z])/g, ' ');
  // Ay numarası: "10. ay" · "10.ay" · "10 ay" · "10ay" · "10'uncu ay" · "10. ayın 5'i" · "10. ay 2026" · "10-11. ay"
  s = s.replace(/(?<![\d.,/]|\d-)((?:\d{1,2}\s*\.?\s*(?:[-–,&+/]|ve|ile)\s*)*\d{1,2})(\s*[.,]?\s*'?(?:[iu]?nc[iu])?)\s*'?(ay(?:lar)?(?:i|a|da|in|inda|inin|indan|dan|e)?)(?![a-z])(?:\s*(?:sonu(?:na|nda)?|basi(?:nda)?|ortasi(?:nda)?|gibi))?(?:[\s.,/:-]*(\d{1,4})(?!\d|\s*[.,]?\s*'?(?:[iu]?nc[iu])?\s*ay|\s*(?:adet|ad|tane|koli|kutu|paket|pk|kasa|sise|x|kg|gr?|lt|ml|tl|₺)(?![a-z])))?/g, (m, g, ek, ay, n) => {
    const L = g.match(/\d+/g).map(Number); if (L.some(a => a < 1 || a > 12)) return m;
    const gunlu = /^ayi?nin?$|^ayin$/.test(ay) && n && +n >= 1 && +n <= 31, Y = !gunlu && yilMi(n) ? +n : null;
    const ok = L.map(a => ekle(gunlu ? +n : null, a, Y)).some(Boolean);
    if (ok && L.length === 1 && !/[^\s']/.test(ek) && !/^(0\d|\d\d)/.test(g)) zayif();     // "3 ay": süre de olabilir
    return ok ? ' ; ' + (gunlu || Y || !n ? '' : n) : m;
  });
  // Miktar ve fiyat: 1,5 lt · 500 gr · 3 adet · 12.90 tl · %20 · 1-2 gün. Tarihin parçası olan sayıya dokunulmaz ("02.12.26 adet 3")
  s = s.replace(/%\s*\d+/g, ' ').replace(/₺\s*\d+(?:[.,]\d+)?/g, ' ').replace(/(?<![\d.,/-])\d+(?:[.,]\d+)?\s*(?:kg|gr?|gram|lt|litre|l|ml|cl|tl|₺)(?![a-z])/g, ' ')
    .replace(/(?<![\d./]|\b0\d )(?:\d{1,2}\s*-\s*)?(?!0\d)\d{1,3}\s*(?:'?l[iu]|adet|ad|tane|koli|kutu|paket|pk|kasa|sise|x|gun|hafta)(?![a-z])/g, ' ').replace(/(^|\s)x\s?\d+/g, ' ');
  // Ay adındaki yazım hataları, sayının yanında ya da yazının tamamı o sözcükken: "2 aralk", "ocka"
  const duzelt = k => { if (YANLIS_DEGIL.has(k) || ayNo(k)) return null; return AD.find(x => (x.length > 4 || k.length === 4) && yakin(k, x)); };
  s = s.replace(/aralig/g, 'aralik').replace(/(\d[\s./-]*)([a-z]{4,8})(?![a-z])/g, (m, o, k) => { const a = duzelt(k); return a ? o + a : m; });
  s = s.replace(new RegExp(`^(\\W*(?:${SKT}\\W*)?)([a-z]{3,8})(\\W*)$`), (m, o, k, z) => { const a = duzelt(k) || (k !== 'ara' && ayNo(k) ? AD[ayNo(k) - 1] : null); return a ? o + a + z : m; });
  // "5-10 aralık", "2 aralık 2026", "2aralık", "2 ara". Kısaltmanın arkasından harf gelemez ("3 market" mart değildir)
  s = s.replace(new RegExp(`((?:\\d{1,2}[ ]*(?:[-–,&/+]|ve|ile)[ ]*)*\\d{1,2})[ .,/-]*(?:(${AD.join('|')})${EKLER}|(${KISALAR}))(?![a-z])(?:[ .,/-]*(20\\d\\d|\\d\\d(?=\\s|$)))?`, 'g'), (m, g, a, k, y) => {
    let Y = y == null ? null : +y;
    if (Y != null && Y < 100 && (Y < K || Y > K + 6)) Y = null;
    const ok = (g.match(/\d+/g) || []).map(x => ekle(+x, ayNo(a || k), Y)).some(Boolean);
    return ok ? ' ; ' : m;
  });
  // "ara 26", "dec 2026": günsüz kısaltma yalnız yılıyla
  s = s.replace(new RegExp(`(?<![a-z\\d])(${KISALAR})[ .,/'-]*(20\\d\\d|\\d\\d)(?!\\d)`, 'g'), (m, k, y) => yilMi(y) && ekle(null, ayNo(k), +y) ? ' ; ' : m);
  // "aralık", "aralık 2026", "aralık 2": kısaltma burada sayılmaz ("ara beni")
  s = s.replace(new RegExp(`(^|[^a-z])(${AD.join('|')})${EKLER}(?![a-z])(?:(?: ayi[a-z]*)?[ .,/-]*(20\\d\\d|\\d{1,2}(?!\\d)))?`, 'g'), (m, o, a, n) => {
    const N = n == null ? null : +n, y = N != null && (N > 31 || (N >= K && N <= K + 1 && n.length === 2));
    if (N == null || y) ekle(null, ayNo(a), N); else ekle(N, ayNo(a), null);
    return o + ' ; ';
  });
  const kisaYil = y => (+y < 100 ? 2000 + +y : +y);
  s = s.replace(/(^|\D)(20\d\d)[./-](\d{1,2})[./-](\d{1,2})(?!\d)/g, (m, o, y, a, g) => ekle(+g, +a, +y) ? o + ' ; ' : m);          // 2026-12-02
  s = s.replace(/(^|[^\d.,/])(\d{1,2})[ ]?[./,-][ ]?(\d{1,2})[ ]?[./,-][ ]?(20\d\d|\d{2})(?!\d)/g, (m, o, g, a, y) => ekle(+g, +a, +y) || (+a > 12 && ekle(+a, +g, +y)) ? o + ' ; ' : m); // 02.12.2026 · 02/12/26 · ABD: 12/25/26
  s = s.replace(/(^|\D)(20\d\d)[ ]?[./-]?[ ]?(\d\d)(?![\d]|[./-]\d)/g, (m, o, y, a) => ekle(null, +a, +y) ? o + ' ; ' : m);         // 2027/01
  s = s.replace(/(^|[^\d.,/-])(\d{1,2})(?:[ ]?[./-][ ]?|,)(\d{1,2})(?!\d|[.,/-]\d)/g, (m, o, g, a) => {
    if (+a > 12 && a.length === 2 && +a >= K && +a <= K + 6 && +g <= 12) {                                                          // 12/26 → Aralık 2026
      if (+a > K + 3 && !elle) { ipucu ||= yaz(2000 + +a, +g); return m; }                                                          // 10.30 saat de olabilir
      return ekle(null, +g, +a) ? o + ' ; ' : m;
    }
    return ekle(+g, +a, null) ? o + ' ; ' : m;                                                                                      // 02.12 · 2-12
  });
  s = s.replace(/(^|\D)(\d{1,2})[ ]?[./-][ ]?(20\d\d)(?!\d)/g, (m, o, a, y) => ekle(null, +a, +y) ? o + ' ; ' : m);                  // 12.2026
  s = s.replace(/(^|\D)(\d\d)[ ]?(\d\d)[ ]?(20\d\d|\d\d)(?!\d)/g, (m, o, g, a, y) => { const Y = kisaYil(y); return Y >= yy - 1 && Y <= yy + 6 && ekle(+g, +a, Y) ? o + ' ; ' : m; }); // 021226 · 02 12 26
  s = s.replace(/(^|\D)(\d{1,2}) (\d{1,2}) (20\d\d|\d\d)(?!\d)/g, (m, o, g, a, y) => yilMi(y) && ekle(+g, +a, +y) ? o + ' ; ' : m);  // 5 1 27
  s = s.replace(/(^|\D)(\d{1,2})[ ]?(20\d\d)(?!\d)/g, (m, o, a, y) => ekle(null, +a, +y) ? o + ' ; ' : m);                           // 01 2027 · 012027
  s = s.replace(/(^|\D)(\d\d)[ ]?(\d\d)(?!\d)/g, (m, o, g, a) => ekle(+g, +a, null) || (yilMi(a) && ekle(null, +g, +a)) ? o + ' ; ' : m); // 0212 · 02 12 · 0127
  if (!l.length) tekSayi();
  return { l: l.sort(), guc: l.length ? guc : 0, ipucu: l.length ? null : ipucu };

  /** Başka hiçbir tarih yoksa: tek başına ay ("01", "skt 10", "ayı: 10") ve sözle anlatılanlar ("gelecek ay") */
  function tekSayi() {
    const ara = (g => +new Date(yy, ay0 - 1, g) >= +new Date(yy, ay0 - 1, at.getDate()) ? yaz(yy, ay0, g) : `${ayKay(1)}-${p2(g)}`);
    const uzak = a => { const [y, m] = yaz(yil(null, a), a).split('-').map(Number); return (y - yy) * 12 + m - ay0; };
    let m;
    if ((m = new RegExp(`(?<![a-z])(?:${SKT}|ay[iı]?)\\s*[:=.-]?\\s*(\\d{1,2})(?![\\d.,/:-]*\\d)(?!\\s*[a-z%₺])`).exec(s))) {
      if (ekle(null, +m[1], null)) return; if (+m[1] <= 31 && +m[1] > 12) ipucu ||= ara(+m[1]); return;
    }
    if ((m = /^\W*(\d{1,2})\W*$/.exec(s))) {
      const n = +m[1], cift = m[1].length === 2;
      if (n > 12) { if (n <= 31) ipucu ||= ara(n); return; }
      if (n < 1) return;
      if (elle || m[1][0] === '0') { ekle(null, n, null); return; }                       // 01 → ocak
      if (cift && uzak(n) >= 0 && uzak(n) <= 6) { ekle(null, n, null); zayif(); return; }  // 10: adet de olabilir
      ipucu ||= yaz(yil(null, n), n); return;
    }
    if ((m = /([a-z]+)\W+(0[1-9])\W*$/.exec(s)) && !/\d/.test(s.slice(0, m.index)) && !/^(?:raf|reyon|kasa|no|nolu|numara|magaza|koridor|dolap|kat|depo|sira|bolum|lot|parti|kod)[a-z]*$/.test(m[1])) { ekle(null, +m[2], null); zayif(); return; } // "süt 01"
    const biter = /(?<![a-z])(?:skt|stt|bit[a-z]*|dol[au][a-z]*|gec[a-z]*|son gun[a-z]*|tarih[a-z]*)(?![a-z])/.test(s), tek = q => new RegExp(`^\\W*(?:${q})\\W*$`).test(s);
    for (const [q, t] of [['(?:bu|icinde bulundugumuz) ay(?:in)?(?: sonu(?:na|nda)?)?', ayKay(0)], ['ay sonu(?:na|nda)?', ayKay(0)], ['(?:gelecek|onumuzdeki|bir sonraki|oteki) ay(?:a|da|in)?(?: sonu(?:na|nda)?)?', ayKay(1)], ['(?:yil|sene) sonu(?:na|nda)?', `${yy}-12`], ['bugun', gunKay(0)], ['yarin', gunKay(1)]]) {
      if (tek(q) || (biter && new RegExp(`(?<![a-z])(?:${q})(?![a-z])`).test(s))) { l.push(t); zayif(); return; }
    }
    if ((m = /(?<![a-z])ayin\s*(\d{1,2})(?!\d)/.exec(s)) && +m[1] >= 1 && +m[1] <= 28) ipucu ||= ara(+m[1]);  // "ayın 15'i"
  }
}

/* ---------- Mesajlar ---------- */
const BAS = [
  /^\[(\d{1,2})[./-](\d{1,2})[./-](\d{2,4}),?\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s*([AaPpÖö][MmÖöSs]\.?)?\]\s?(.*)$/,
  /^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4}),?\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s*([AaPpÖö][MmÖöSs]\.?)?\s+[-–]\s(.*)$/,
];
const RESIM = /\.(jpe?g|png|heic|webp)$/i, VIDEO = /\.(mp4|mov|3gp|m4v)$/i;
const EK = 'jpe?g|png|heic|webp|gif|mp4|mov|3gp|m4v|opus|m4a|mp3|pdf|vcf|docx?|xlsx?|pptx?';
/** adlar: zip'teki dosya adları. Satır biçimi tanınmasa da adı geçen dosya bulunur */
export function mesajlar(metin, adlar = null) {
  const ham = [];
  for (const satir of metin.replace(/^\uFEFF/, '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/[\u202f\u00a0]/g, ' ').split(/\r?\n/)) {
    const m = BAS[0].exec(satir) || BAS[1].exec(satir);
    if (m) ham.push({ b: m.slice(1, 8), g: m[8] }); else if (ham.length) ham[ham.length - 1].g += '\n' + satir;
  }
  const ayOnce = ham.some(h => +h.b[1] > 12) && !ham.some(h => +h.b[0] > 12);       // ABD biçimi: 12/23/26
  return ham.map(({ b, g }) => {
    let [d, a, y, s, dk, sn, ek] = b; if (ayOnce) [d, a] = [a, d];
    let S = +s; const e = (ek || '').toLocaleLowerCase('tr-TR'); if (/^(p|ös)/.test(e) && S < 12) S += 12; if (/^(a|öö)/.test(e) && S === 12) S = 0;
    const ts = +new Date(+y < 100 ? 2000 + +y : +y, a - 1, +d, S, +dk, +(sn || 0));
    const k = /^([^:\n]{1,60}):\s?([\s\S]*)$/.exec(g);
    if (!k) return { ts, kim: null, metin: g, dosya: [] };
    let t = k[2]; const dosya = [];
    // <eklenen: ….jpg> · <….jpg eklendi> · <attached: ….jpg>
    t = t.replace(new RegExp(`<(?:[^<>:\\n]{1,30}:\\s*)?([^<>:\\n]+?\\.(?:${EK}))(?:\\s[^<>\\n]{1,30})?>`, 'gi'), (m, f) => { dosya.push(f.trim()); return ''; });
    t = t.replace(/^([^\n()]+\.\w{2,5}) \([^()\n]+\)[ ]*$/m, (m, f) => { dosya.push(f.trim()); return ''; });
    if (adlar && !dosya.length) t = t.replace(new RegExp(`[<(\\[]?([\\w-]+\\.(?:${EK}))[>)\\]]?`, 'gi'), (m, f) => { if (!adlar.has(f)) return m; dosya.push(f); return ''; });
    // Fotoğrafı dosyaya konmamış mesaj (medyasız aktarım ya da telefona hiç inmemiş)
    const eksik = !dosya.length && /^<?\s*(?:görüntü|resim|fotoğraf|görsel|medya|image|photo|media)\s+(?:dahil edilmedi|eklenmedi|atlandı|omitted)/im.test(t);
    t = t.replace(/<[^<>\n]*(?:düzenlendi|edited)[^<>\n]*>/gi, '').trim();
    return { ts, kim: k[1].trim(), metin: t, dosya: dosya.map(x => x.normalize('NFC')), eksik };
  });
}

const ARA = 10 * 60e3;   // foto ile yazısı arasında en çok 10 dakika
/** Mesajlar → [{dosya, ts, kim, metin, skt:[...], kaynak:'yazi'|'mesaj'|'yok', ipucu}] + sayılar */
export function eslestir(ms, adlar = []) {
  const kayit = [], say = { mesaj: ms.length, foto: 0, video: 0, eksik: 0, videolar: [] }, akis = new Map();
  for (const m of ms) {
    if (!m.kim) continue;
    if (m.eksik) { say.eksik++; continue; }
    if (m.dosya.some(f => VIDEO.test(f))) { say.video++; say.videolar.push({ ts: m.ts, kim: m.kim, metin: m.metin.slice(0, 80) }); }
    const fotolar = m.dosya.filter(f => RESIM.test(f) && !/sticker|^stk-/i.test(f));
    const o = tarihOku(m.metin, m.ts), skt = fotolar.length || o.guc === 2 ? o.l : [], ip = skt.length ? null : o.l[0] || o.ipucu, l = akis.get(m.kim) || akis.set(m.kim, []).get(m.kim);
    const rs = fotolar.map(dosya => { const r = { dosya, ts: m.ts, kim: m.kim, metin: m.metin, skt, kaynak: skt.length ? 'yazi' : 'yok', ipucu: ip, tahmin: o.guc === 1 }; kayit.push(r); say.foto++; return r; });
    if (rs.length) l.push({ t: skt.length ? 'C' : 'P', ts: m.ts, rs, skt }); else if (m.metin && !m.dosya.length) l.push({ t: skt.length ? 'D' : 'N', ts: m.ts, skt, ip, metin: m.metin });
  }
  // Yazısız foto: aynı kişinin 10 dakika içindeki tarihli mesajına bağlanır
  for (const l of akis.values()) {
    let grup = [];
    const bitir = () => {
      const g = grup; grup = [];
      const ilk = g.find(x => x.t === 'P' || x.t === 'D' || x.t === 'C');
      if (!ilk) return;
      const ver = (d, ps) => ps.forEach(p => p.rs.forEach(r => { r.skt = d.skt; r.kaynak = 'mesaj'; r.ipucu = null; r.coklu = ps.reduce((n, x) => n + x.rs.length, 0) > 1; r.metin = [r.metin, d.metin].filter(Boolean).join(' · '); }));
      if (ilk.t === 'D') { let d = null; const m = new Map(); for (const x of g) { if (x.t === 'D') d = x; else if (x.t === 'C') d = null; else if (x.t === 'P' && d) (m.get(d) || m.set(d, []).get(d)).push(x); } m.forEach((ps, k) => ver(k, ps)); }
      else { let ps = []; for (const x of g) { if (x.t === 'P') ps.push(x); else if (x.t === 'C') ps = []; else if (x.t === 'D' && ps.length) { ver(x, ps); ps = []; } } }
      // Hâlâ tarihsizse yanındaki fotoğrafın tarihi yalnız ipucu olur, tarih sayılmaz
      g.forEach((x, i) => { if (x.t !== 'P') return; x.rs.forEach(r => { if (r.kaynak !== 'yok' || r.ipucu) return; const n = g.filter(k => k.t === 'N' && k.ip && k.ts >= x.ts)[0]; if (n) { r.ipucu = n.ip; return; } const y = g.filter(k => k.t === 'C' && Math.abs(k.ts - x.ts) <= 120e3).sort((p, q) => Math.abs(p.ts - x.ts) - Math.abs(q.ts - x.ts))[0]; if (y) r.ipucu = y.skt[0]; }); });
    };
    for (const x of l) { if (grup.length && x.ts - grup[grup.length - 1].ts > ARA) bitir(); grup.push(x); }
    bitir();
  }
  // "SKT kaç?" → başkası "0212" yazmış: ondan önceki son tarihsiz fotoğrafa ipucu olur
  let sonFoto = null; const by = new Map(kayit.map(r => [r.dosya, r]));
  for (const m of ms) {
    const r = m.dosya.map(f => by.get(f)).filter(Boolean); if (r.length) { sonFoto = r[r.length - 1]; continue; }
    if (!sonFoto || sonFoto.kaynak !== 'yok' || sonFoto.ipucu || m.kim === sonFoto.kim || m.ts - sonFoto.ts > 6 * ARA) continue;
    const t = tarihBul(m.metin, m.ts); if (t.length === 1) sonFoto.ipucu = t[0];
  }
  // Sohbet metninde adı geçmeyen fotoğraf sessizce atılmaz: zamanı dosya adından, tarihi yok
  const gecen = new Set(kayit.map(r => r.dosya));
  for (const ad of adlar) {
    if (gecen.has(ad) || !RESIM.test(ad) || /sticker|^stk-/i.test(ad)) continue;
    const z = /(20\d\d)-?(\d\d)-?(\d\d)(?:-(\d\d)-(\d\d)-(\d\d))?/.exec(ad), ts = z ? +new Date(+z[1], z[2] - 1, +z[3], +(z[4] || 12), +(z[5] || 0), +(z[6] || 0)) : Date.now();
    kayit.push({ dosya: ad, ts, kim: 'Mesajı bulunamadı', metin: '', skt: [], kaynak: 'yok', ipucu: null }); say.foto++; say.sahipsiz = (say.sahipsiz || 0) + 1;
  }
  return { kayit, say };
}

/** JPEG/PNG başlığından ölçü (görseli açmadan) */
export function olcu(buf) {
  const v = new DataView(buf), n = v.byteLength;
  if (n > 24 && v.getUint32(0) === 0x89504e47) return [v.getUint32(16), v.getUint32(20)];
  if (n < 4 || v.getUint16(0) !== 0xffd8) return null;
  for (let i = 2; i + 9 < n;) { if (v.getUint8(i) !== 0xff) return null; const m = v.getUint8(i + 1); if (m === 0xff) { i++; continue; } if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [v.getUint16(i + 7), v.getUint16(i + 5)]; i += 2 + v.getUint16(i + 2); }
  return null;
}

/* ---------- Zip (dosyanın tamamı belleğe alınmaz) ---------- */
export async function zipAc(dosya) {
  const oku = async (a, b) => new DataView(await dosya.slice(a, b).arrayBuffer());
  const n = dosya.size, kb = Math.max(0, n - 65557), k = await oku(kb, n);
  let e = -1; for (let i = k.byteLength - 22; i >= 0; i--) if (k.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('Bu dosya bir zip değil ya da yarım inmiş');
  let adet = k.getUint16(e + 10, true), boy = k.getUint32(e + 12, true), yer = k.getUint32(e + 16, true);
  if (adet === 0xffff || yer === 0xffffffff) {
    const L = e - 20; if (L < 0 || k.getUint32(L, true) !== 0x07064b50) throw new Error('Zip okunamadı');
    const z = Number(k.getBigUint64(L + 8, true)), d = await oku(z, z + 56);
    adet = Number(d.getBigUint64(32, true)); boy = Number(d.getBigUint64(40, true)); yer = Number(d.getBigUint64(48, true));
  }
  const m = await oku(yer, yer + boy), l = new Map(); let i = 0;
  for (let j = 0; j < adet && i + 46 <= m.byteLength; j++) {
    const yontem = m.getUint16(i + 10, true), fn = m.getUint16(i + 28, true), xn = m.getUint16(i + 30, true), cn = m.getUint16(i + 32, true);
    let paket = m.getUint32(i + 20, true), acik = m.getUint32(i + 24, true), ofset = m.getUint32(i + 42, true);
    const ad = new TextDecoder().decode(new Uint8Array(m.buffer, i + 46, fn)).normalize('NFC');
    for (let x = i + 46 + fn, s = x + xn; x + 4 <= s;) {                    // zip64 ek alanı
      const t = m.getUint16(x, true), u = m.getUint16(x + 2, true); let q = x + 4;
      if (t === 1) { if (acik === 0xffffffff) { acik = Number(m.getBigUint64(q, true)); q += 8; } if (paket === 0xffffffff) { paket = Number(m.getBigUint64(q, true)); q += 8; } if (ofset === 0xffffffff) ofset = Number(m.getBigUint64(q, true)); }
      x += 4 + u;
    }
    if (!ad.endsWith('/') && !ad.startsWith('__MACOSX')) l.set(ad.split('/').pop(), {
      ad, async al() {
        const h = await oku(ofset, ofset + 30), b = ofset + 30 + h.getUint16(26, true) + h.getUint16(28, true), par = dosya.slice(b, b + paket);
        if (yontem === 0) return par.arrayBuffer();
        if (yontem !== 8) throw new Error('Desteklenmeyen sıkıştırma');
        return new Response(par.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
      },
    });
    i += 46 + fn + xn + cn;
  }
  return l;
}
/** Seçilen dosyalar (bir zip ya da açılmış klasörün içindekiler) → ad → {al()} */
export async function dosyalariAc(files) {
  const l = new Map();
  for (const f of files) {
    if (/\.zip$/i.test(f.name) || f.type === 'application/zip') for (const [k, v] of await zipAc(f)) l.set(k, v);
    else l.set(f.name.normalize('NFC'), { ad: f.name, al: () => f.arrayBuffer() });
  }
  return l;
}
export async function sohbetMetni(l) {
  const t = [...l.keys()].filter(k => /\.txt$/i.test(k)), ad = t.find(k => /^_?chat\.txt$|whatsapp/i.test(k)) || t[0];
  return ad ? new TextDecoder().decode(await l.get(ad).al()) : null;
}
