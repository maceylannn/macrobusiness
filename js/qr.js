// Küçük QR kod üretici (bayt modu, hata düzeltme M, sürüm 1–10). Dış kütüphane yok.
// Algoritma QR standardını (ISO/IEC 18004) izler. qrMatris(metin) → boolean[][] (true = siyah)

const ECC_M = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];   // blok başına düzeltme kodu
const BLOK_M = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];            // blok sayısı

const hamModul = v => {
  let r = (16 * v + 128) * v + 64;
  if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; }
  return r;
};
const veriKodu = v => Math.floor(hamModul(v) / 8) - ECC_M[v] * BLOK_M[v];
const bit = (x, i) => ((x >>> i) & 1) !== 0;

function carp(x, y) { // GF(256), 0x11D
  let z = 0;
  for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; }
  return z;
}
function bolen(derece) {
  const r = new Array(derece).fill(0); r[derece - 1] = 1;
  let kok = 1;
  for (let i = 0; i < derece; i++) {
    for (let j = 0; j < r.length; j++) { r[j] = carp(r[j], kok); if (j + 1 < r.length) r[j] ^= r[j + 1]; }
    kok = carp(kok, 2);
  }
  return r;
}
function kalan(veri, b) {
  const r = new Array(b.length).fill(0);
  for (const x of veri) { const f = x ^ r.shift(); r.push(0); b.forEach((k, i) => (r[i] ^= carp(k, f))); }
  return r;
}
function hizalama(v) {
  if (v === 1) return [];
  const n = Math.floor(v / 7) + 2, adim = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2, r = [6];
  for (let p = v * 4 + 10; r.length < n; p -= adim) r.splice(1, 0, p);
  return r;
}

export function qrMatris(metin) {
  const bayt = [...new TextEncoder().encode(metin)];
  let v = 1;
  for (; v <= 10; v++) if (4 + (v < 10 ? 8 : 16) + bayt.length * 8 <= veriKodu(v) * 8) break;
  if (v > 10) throw new Error('QR için metin çok uzun');
  // bit dizisi
  const bitler = [];
  const ekle = (deger, uz) => { for (let i = uz - 1; i >= 0; i--) bitler.push((deger >>> i) & 1); };
  ekle(4, 4); ekle(bayt.length, v < 10 ? 8 : 16); bayt.forEach(b => ekle(b, 8));
  const kapasite = veriKodu(v) * 8;
  ekle(0, Math.min(4, kapasite - bitler.length));
  ekle(0, (8 - bitler.length % 8) % 8);
  for (let p = 0xec; bitler.length < kapasite; p ^= 0xec ^ 0x11) ekle(p, 8);
  const veri = [];
  for (let i = 0; i < bitler.length; i += 8) veri.push(bitler.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));

  // bloklar + hata düzeltme, iç içe dizilim
  const nb = BLOK_M[v], ecl = ECC_M[v], ham = Math.floor(hamModul(v) / 8);
  const kisaSay = nb - ham % nb, kisaUz = Math.floor(ham / nb), bol = bolen(ecl), bloklar = [];
  for (let i = 0, k = 0; i < nb; i++) {
    const d = veri.slice(k, k + kisaUz - ecl + (i < kisaSay ? 0 : 1)); k += d.length;
    const e = kalan(d, bol); if (i < kisaSay) d.push(0);
    bloklar.push(d.concat(e));
  }
  const kod = [];
  for (let i = 0; i < bloklar[0].length; i++) bloklar.forEach((b, j) => { if (i !== kisaUz - ecl || j >= kisaSay) kod.push(b[i]); });

  // matris
  const N = v * 4 + 17;
  const m = Array.from({ length: N }, () => new Array(N).fill(false));
  const f = Array.from({ length: N }, () => new Array(N).fill(false));
  const koy = (x, y, d) => { m[y][x] = d; f[y][x] = true; };
  for (let i = 0; i < N; i++) { koy(6, i, i % 2 === 0); koy(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [N - 4, 3], [3, N - 4]])
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy));
      if (x >= 0 && x < N && y >= 0 && y < N) koy(x, y, d !== 2 && d !== 4);
    }
  const h = hizalama(v), hn = h.length;
  for (let i = 0; i < hn; i++) for (let j = 0; j < hn; j++) {
    if ((i === 0 && j === 0) || (i === 0 && j === hn - 1) || (i === hn - 1 && j === 0)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) koy(h[i] + dx, h[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  const bicim = maske => {
    const d = (0 << 3) | maske; // M = 00
    let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const b = ((d << 10) | r) ^ 0x5412;
    for (let i = 0; i <= 5; i++) koy(8, i, bit(b, i));
    koy(8, 7, bit(b, 6)); koy(8, 8, bit(b, 7)); koy(7, 8, bit(b, 8));
    for (let i = 9; i < 15; i++) koy(14 - i, 8, bit(b, i));
    for (let i = 0; i < 8; i++) koy(N - 1 - i, 8, bit(b, i));
    for (let i = 8; i < 15; i++) koy(8, N - 15 + i, bit(b, i));
    koy(8, N - 8, true);
  };
  bicim(0);
  if (v >= 7) {
    let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const b = (v << 12) | r;
    for (let i = 0; i < 18; i++) { const a = N - 11 + i % 3, c = Math.floor(i / 3); koy(a, c, bit(b, i)); koy(c, a, bit(b, i)); }
  }
  // veri modülleri (zikzak)
  let i = 0;
  for (let sag = N - 1; sag >= 1; sag -= 2) {
    if (sag === 6) sag = 5;
    for (let dik = 0; dik < N; dik++) for (let j = 0; j < 2; j++) {
      const x = sag - j, yukari = ((sag + 1) & 2) === 0, y = yukari ? N - 1 - dik : dik;
      if (!f[y][x] && i < kod.length * 8) { m[y][x] = bit(kod[i >>> 3], 7 - (i & 7)); i++; }
    }
  }
  const KOS = [
    (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, x => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => (x * y) % 2 + (x * y) % 3 === 0,
    (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0,
  ];
  const uygula = k => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!f[y][x] && KOS[k](x, y)) m[y][x] = !m[y][x]; };
  const ceza = () => { // sadeleştirilmiş ceza puanı: art arda aynı renk, 2×2 bloklar, siyah oranı
    let p = 0, siyah = 0;
    for (let y = 0; y < N; y++) for (const yatay of [true, false]) {
      let son = null, say = 0;
      for (let x = 0; x < N; x++) {
        const d = yatay ? m[y][x] : m[x][y];
        if (d === son) { say++; if (say === 5) p += 3; else if (say > 5) p++; } else { son = d; say = 1; }
      }
    }
    for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) {
      const d = m[y][x]; if (d === m[y][x + 1] && d === m[y + 1][x] && d === m[y + 1][x + 1]) p += 3;
    }
    for (const s of m) for (const d of s) if (d) siyah++;
    return p + Math.floor(Math.abs(siyah * 20 - N * N * 10) / (N * N)) * 10;
  };
  let enIyi = 0, enAz = Infinity;
  for (let k = 0; k < 8; k++) { uygula(k); bicim(k); const c = ceza(); if (c < enAz) { enAz = c; enIyi = k; } uygula(k); }
  uygula(enIyi); bicim(enIyi);
  return m;
}

/** QR'ı canvas'a çizer (x, y sol üst; boyut kenar uzunluğu, sessiz alan dahil değil) */
export function qrCiz(c, metin, x, y, boyut, renk = '#0F0F0F') {
  const m = qrMatris(metin), N = m.length, s = boyut / N;
  c.fillStyle = renk;
  for (let r = 0; r < N; r++) for (let k = 0; k < N; k++) if (m[r][k]) c.fillRect(x + k * s, y + r * s, s + 0.4, s + 0.4);
  return N;
}
