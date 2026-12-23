// Okumadan önce görüntü temizliği: gri ton, ışık eşitleme, eğiklik düzeltme, tablo çizgilerini silme.
const tuval = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

/** Gri ton + ışık eşitleme (gölge, parlama); koyu zeminli ekran ters çevrilir. Dönen: { g: Uint8, w, h } */
function griAl(b, olcek) {
  const c = tuval((b.naturalWidth || b.width) * olcek, (b.naturalHeight || b.height) * olcek), w = c.width, h = c.height, x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, w, h);
  const p = x.getImageData(0, 0, w, h).data, g = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = p[j] * .299 + p[j + 1] * .587 + p[j + 2] * .114;
  // orta bölgenin ortancası koyuysa zemin koyudur
  const orn = []; for (let y = h * .2 | 0; y < h * .8; y += 7) for (let k = w * .2 | 0; k < w * .8; k += 7) orn.push(g[y * w + k]);
  orn.sort((a, z) => a - z); if ((orn[orn.length >> 1] ?? 255) < 95) for (let i = 0; i < g.length; i++) g[i] = 255 - g[i];
  // zemin parlaklığı kare kare ölçülür, aradaki noktalar yumuşak geçişle hesaplanır
  const T = 32, kw = Math.ceil(w / T), kh = Math.ceil(h / T), z = new Float32Array(kw * kh), s = new Uint32Array(256);
  for (let ky = 0; ky < kh; ky++) for (let kx = 0; kx < kw; kx++) {
    s.fill(0); let n = 0; const y1 = Math.min(h, (ky + 1) * T), x1 = Math.min(w, (kx + 1) * T);
    for (let y = ky * T; y < y1; y += 2) for (let k = kx * T; k < x1; k += 2) { s[g[y * w + k]]++; n++; }
    let t = 0, v = 255; while (v > 0 && (t += s[v]) < n * .2) v--; z[ky * kw + kx] = v;
  }
  const z2 = z.map((_, i) => { const kx = i % kw, ky = i / kw | 0, l = []; for (let a = -1; a < 2; a++) for (let b2 = -1; b2 < 2; b2++) { const X = kx + b2, Y = ky + a; if (X >= 0 && Y >= 0 && X < kw && Y < kh) l.push(z[Y * kw + X]); } l.sort((a, q) => a - q); return l[l.length >> 1]; });
  const tepe = [...z2].sort((a, q) => a - q)[Math.floor(z2.length * .9)] || 255;
  for (let y = 0; y < h; y++) {
    const fy = Math.min(kh - 1, Math.max(0, y / T - .5)), y0 = fy | 0, y1 = Math.min(kh - 1, y0 + 1), ay = fy - y0;
    for (let k = 0; k < w; k++) {
      const fx = Math.min(kw - 1, Math.max(0, k / T - .5)), x0 = fx | 0, x1 = Math.min(kw - 1, x0 + 1), ax = fx - x0;
      const zm = (z2[y0 * kw + x0] * (1 - ax) + z2[y0 * kw + x1] * ax) * (1 - ay) + (z2[y1 * kw + x0] * (1 - ax) + z2[y1 * kw + x1] * ax) * ay, i = y * w + k;
      g[i] = zm < tepe * .35 ? 255 : Math.max(0, Math.min(255, (g[i] / zm - .25) / .7 * 255));   // ekranın dışındaki karanlık alan beyaz sayılır
    }
  }
  return { g, w, h };
}
const boya = ({ g, w, h }) => { const c = tuval(w, h), x = c.getContext('2d', { willReadFrequently: true }), d = x.createImageData(w, h), p = d.data; for (let i = 0, j = 0; i < g.length; i++, j += 4) { p[j] = p[j + 1] = p[j + 2] = g[i]; p[j + 3] = 255; } x.putImageData(d, 0, 0); return c; };

/** Yazı satırlarının eğimi (derece, -7…7): satır izdüşümü en keskin olan açı */
function egiklik({ g, w, h }) {
  const o = Math.max(1, Math.round(Math.max(w, h) / 1000)), N = [];
  for (let y = 0; y < h; y += o) for (let k = 0; k < w; k += o) if (g[y * w + k] < 120) N.push(k / o, y / o);
  if (N.length < 400) return 0;
  const adim = Math.max(1, Math.floor(N.length / 2 / 60000)) * 2, puan = a => { const t = Math.tan(a * Math.PI / 180), s = new Float32Array(Math.ceil(h / o + w / o * .3) + 200); for (let i = 0; i < N.length; i += adim) { const y = N[i + 1] - N[i] * t + 130; if (y >= 0 && y < s.length) s[y | 0]++; } let p = 0; for (let i = 1; i < s.length; i++) p += (s[i] - s[i - 1]) ** 2; return p; };
  let en = 0, ep = -1; for (let a = -7; a <= 7; a += .5) { const p = puan(a); if (p > ep) { ep = p; en = a; } }
  for (let a = en - .4, s = en; a <= s + .4; a += .1) { const p = puan(a); if (p > ep) { ep = p; en = a; } }
  return Math.abs(en) < .15 ? 0 : en;
}
/** Uzun yatay/dikey çizgileri (tablo kenarları) siler; yazi: beklenen harf yüksekliği */
function cizgiSil({ g, w, h }, yazi) {
  const K = 205, sil = new Uint8Array(w * h), koyu = (x, y) => g[y * w + x] < K;
  const yatay = Math.max(90, yazi * 5), dikey = yazi * 1.9;
  for (let y = 1; y < h - 1; y++) for (let x = 0, b = -1; x <= w; x++) { const d = x < w && (koyu(x, y) || koyu(x, y - 1) || koyu(x, y + 1)); if (d) { if (b < 0) b = x; } else if (b >= 0) { if (x - b >= yatay) for (let k = b; k < x; k++) sil[y * w + k] = 1; b = -1; } }
  for (let x = 1; x < w - 1; x++) for (let y = 0, b = -1; y <= h; y++) { const d = y < h && (koyu(x, y) || koyu(x - 1, y) || koyu(x + 1, y)); if (d) { if (b < 0) b = y; } else if (b >= 0) { if (y - b >= dikey) for (let k = b; k < y; k++) sil[k * w + x] = 1; b = -1; } }
  for (let i = 0; i < g.length; i++) if (sil[i]) g[i] = 255;
}
/** Fotoğraf → okumaya hazır tuval. yazi: bu ölçekte beklenen harf yüksekliği (piksel) */
export function hazirla(b, olcek, yazi, aci = null) {
  let r = griAl(b, olcek);
  if (aci === null) aci = egiklik(r);
  if (aci) {
    const c = boya(r), t = aci * Math.PI / 180, W = Math.abs(r.w * Math.cos(t)) + Math.abs(r.h * Math.sin(t)), H = Math.abs(r.w * Math.sin(t)) + Math.abs(r.h * Math.cos(t)), d = tuval(W, H), x = d.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.fillRect(0, 0, d.width, d.height); x.imageSmoothingQuality = 'high'; x.translate(d.width / 2, d.height / 2); x.rotate(-t); x.drawImage(c, -r.w / 2, -r.h / 2);
    const p = x.getImageData(0, 0, d.width, d.height).data, g = new Uint8Array(d.width * d.height); for (let i = 0; i < g.length; i++) g[i] = p[i * 4];
    r = { g, w: d.width, h: d.height };
  }
  cizgiSil(r, yazi);
  return { c: boya(r), aci };
}
