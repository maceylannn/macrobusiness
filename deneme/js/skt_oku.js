// SKT: WhatsApp dışa aktarımını okur. Zip (kütüphanesiz) → mesajlar → fotoğraf + son kullanma tarihi. DOM kullanmaz (node ile test edilir).
export const AYLAR = ['ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran', 'temmuz', 'ağustos', 'eylül', 'ekim', 'kasım', 'aralık'];
const GUN = 864e5, p2 = n => String(n).padStart(2, '0');
const sade = s => s.toLocaleLowerCase('tr-TR').normalize('NFC').replace(/i̇/g, 'i').replace(/[ıİ]/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c');
const AD = AYLAR.map(sade), KISA = ['oca', 'sub', 'mar', 'nis', 'may', 'haz', 'tem', 'agu', 'eyl', 'eki', 'kas', 'ara'];
const ayNo = s => { const i = AD.indexOf(s); return i >= 0 ? i + 1 : KISA.indexOf(s) + 1; };
const EKLER = "(?:'?(?:tan|ten|ta|te|da|de|a|e|i|u|in|un|ayi|ayinda|sonu|lar|ler))?";
// Ay adına bir harf uzaklıktaki gerçek sözcükler
const YANLIS_DEGIL = new Set(['kasik', 'kasin', 'kasap', 'market', 'marka', 'ekip', 'ocagi', 'nisa', 'mayi', 'sart', 'kart', 'tart', 'ekin', 'acik', 'ocakbasi']);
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
export function tarihBul(yazi, ts) {
  const at = new Date(ts), yy = at.getFullYear(), l = [];
  let s = ' ' + sade(yazi) + ' ';
  // Üretim tarihi SKT değildir
  s = s.replace(/(?<![a-z])(?:uretim|imalat|urt|u\.?r?\.?t\.?)(?: tarihi)?\s*[:.]?\s*\d{1,2}[./-]\d{1,2}(?:[./-]\d{2,4})?/g, ' ');
  // Telefon ve barkod
  s = s.replace(/\+?\d[\d ]{10,}\d/g, m => m.replace(/\D/g, '').length >= 11 ? ' ' : m).replace(/\d{9,}/g, ' ');
  // Miktar ve fiyat: 1,5 lt · 500 gr · 3 adet · 12.90 tl · %20 · 1-2 gün. Tarihin parçası olan sayıya dokunulmaz ("02.12.26 adet 3")
  s = s.replace(/%\s*\d+/g, ' ').replace(/(?<![\d.,/-])\d+(?:[.,]\d+)?\s*(?:kg|gr?|gram|lt|litre|l|ml|cl|tl|₺)(?![a-z])/g, ' ')
    .replace(/(?<![\d./]|\b0\d )(?:\d{1,2}\s*-\s*)?(?!0\d)\d{1,3}\s*(?:'?l[iu]|adet|ad|tane|koli|kutu|paket|pk|kasa|sise|x|gun|hafta|ay)(?![a-z])/g, ' ').replace(/(^|\s)x\s?\d+/g, ' ');
  // Ay adındaki yazım hataları, yalnız sayının yanında: "2 aralk", "5 ocka"
  s = s.replace(/aralig/g, 'aralik').replace(/(\d[\s./-]*)([a-z]{4,8})(?![a-z])/g, (m, o, k) => { if (YANLIS_DEGIL.has(k) || ayNo(k)) return m; const a = AD.find(x => (x.length > 4 || k.length === 4) && yakin(k, x)); return a ? o + a : m; });
  const yil = (y, a, g) => {
    if (y != null) return y < 100 ? 2000 + y : y;
    // Yıl yok: mesaj tarihinden en çok 60 gün geride kalabilir, yoksa gelecek yıldır
    const son = new Date(yy, a - 1, g || gunSay(yy, a), 12);
    if (+at - son > 60 * GUN) return yy + 1;
    if (son - +at > 305 * GUN) return yy - 1;    // ocakta "28 aralık" yazılmışsa geçen aralık
    return yy;
  };
  const ekle = (g, a, y) => {
    if (!(a >= 1 && a <= 12)) return false;
    const Y = yil(y, a, g);
    if (g != null && !(g >= 1 && g <= gunSay(Y, a))) return false;
    if (Y < yy - 1 || Y > yy + 6) return false;
    const t = `${Y}-${p2(a)}${g != null ? '-' + p2(g) : ''}`;
    if (!l.includes(t)) l.push(t);
    return true;
  };
  // "5-10 aralık", "2 aralık 2026", "2aralık", "2 ara". Kısaltmanın arkasından harf gelemez ("3 market" mart değildir)
  s = s.replace(new RegExp(`((?:\\d{1,2}[ ]*(?:[-–,&/+]|ve|ile)[ ]*)*\\d{1,2})[ .,/-]*(?:(${AD.join('|')})${EKLER}|(${KISA.join('|')}))(?![a-z])(?:[ .,/-]*(20\\d\\d|\\d\\d(?=\\s|$)))?`, 'g'), (m, g, a, k, y) => {
    let Y = y == null ? null : +y;
    if (Y != null && Y < 100 && (Y < yy % 100 || Y > yy % 100 + 6)) Y = null;
    const ok = (g.match(/\d+/g) || []).map(x => ekle(+x, ayNo(a || k), Y)).some(Boolean);
    return ok ? ' ; ' : m;
  });
  // "aralık", "aralık 2026", "aralık 2": kısaltma burada sayılmaz ("ara beni")
  s = s.replace(new RegExp(`(^|[^a-z])(${AD.join('|')})${EKLER}(?![a-z])(?:(?: ayi[a-z]*)?[ .,/-]*(20\\d\\d|\\d{1,2}(?!\\d)))?`, 'g'), (m, o, a, n) => {
    const N = n == null ? null : +n, yilMi = N != null && (N > 31 || (N >= yy % 100 && N <= yy % 100 + 1 && n.length === 2));
    if (N == null || yilMi) ekle(null, ayNo(a), N); else ekle(N, ayNo(a), null);
    return o + ' ; ';
  });
  const kisaYil = y => (+y < 100 ? 2000 + +y : +y);
  s = s.replace(/(^|\D)(20\d\d)[./-](\d{1,2})[./-](\d{1,2})(?!\d)/g, (m, o, y, a, g) => ekle(+g, +a, +y) ? o + ' ; ' : m);          // 2026-12-02
  s = s.replace(/(^|[^\d.,/])(\d{1,2})[ ]?[./,-][ ]?(\d{1,2})[ ]?[./,-][ ]?(20\d\d|\d{2})(?!\d)/g, (m, o, g, a, y) => ekle(+g, +a, +y) ? o + ' ; ' : m); // 02.12.2026 · 02/12/26
  s = s.replace(/(^|[^\d.,/-])(\d{1,2})(?:[ ]?[./-][ ]?|,)(\d{1,2})(?!\d|[.,/-]\d)/g, (m, o, g, a) => {
    if (+a > 12 && a.length === 2 && +a >= yy % 100 && +a <= yy % 100 + 6 && +g <= 12) return ekle(null, +g, +a) ? o + ' ; ' : m;   // 12/26 → Aralık 2026
    return ekle(+g, +a, null) ? o + ' ; ' : m;                                                                                      // 02.12 · 2-12
  });
  s = s.replace(/(^|\D)(\d{1,2})[ ]?[./-][ ]?(20\d\d)(?!\d)/g, (m, o, a, y) => ekle(null, +a, +y) ? o + ' ; ' : m);                  // 12.2026
  s = s.replace(/(^|\D)(\d\d)[ ]?(\d\d)[ ]?(20\d\d|\d\d)(?!\d)/g, (m, o, g, a, y) => { const Y = kisaYil(y); return Y >= yy - 1 && Y <= yy + 6 && ekle(+g, +a, Y) ? o + ' ; ' : m; }); // 021226 · 02 12 26
  s = s.replace(/(^|\D)(\d\d)[ ]?(\d\d)(?!\d)/g, (m, o, g, a) => ekle(+g, +a, null) ? o + ' ; ' : m);                                // 0212 · 02 12
  return l.sort();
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
    const skt = tarihBul(m.metin, m.ts), l = akis.get(m.kim) || akis.set(m.kim, []).get(m.kim);
    const rs = fotolar.map(dosya => { const r = { dosya, ts: m.ts, kim: m.kim, metin: m.metin, skt, kaynak: skt.length ? 'yazi' : 'yok', ipucu: null }; kayit.push(r); say.foto++; return r; });
    if (rs.length) l.push({ t: skt.length ? 'C' : 'P', ts: m.ts, rs, skt }); else if (m.metin && !m.dosya.length) l.push({ t: skt.length ? 'D' : 'N', ts: m.ts, skt, metin: m.metin });
  }
  // Yazısız foto: aynı kişinin 10 dakika içindeki tarihli mesajına bağlanır
  for (const l of akis.values()) {
    let grup = [];
    const bitir = () => {
      const g = grup; grup = [];
      const ilk = g.find(x => x.t === 'P' || x.t === 'D' || x.t === 'C');
      if (!ilk) return;
      const ver = (d, ps) => ps.forEach(p => p.rs.forEach(r => { r.skt = d.skt; r.kaynak = 'mesaj'; r.coklu = ps.reduce((n, x) => n + x.rs.length, 0) > 1; r.metin = [r.metin, d.metin].filter(Boolean).join(' · '); }));
      if (ilk.t === 'D') { let d = null; const m = new Map(); for (const x of g) { if (x.t === 'D') d = x; else if (x.t === 'C') d = null; else if (x.t === 'P' && d) (m.get(d) || m.set(d, []).get(d)).push(x); } m.forEach((ps, k) => ver(k, ps)); }
      else { let ps = []; for (const x of g) { if (x.t === 'P') ps.push(x); else if (x.t === 'C') ps = []; else if (x.t === 'D' && ps.length) { ver(x, ps); ps = []; } } }
      // Hâlâ tarihsizse yanındaki fotoğrafın tarihi yalnız ipucu olur, tarih sayılmaz
      g.forEach((x, i) => { if (x.t !== 'P') return; x.rs.forEach(r => { if (r.kaynak !== 'yok') return; const y = g.filter(k => k.t === 'C' && Math.abs(k.ts - x.ts) <= 120e3).sort((p, q) => Math.abs(p.ts - x.ts) - Math.abs(q.ts - x.ts))[0]; if (y) r.ipucu = y.skt[0]; }); });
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
