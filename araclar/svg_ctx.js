// Canvas 2D çizimini vektör SVG'ye çeviren küçük bağlam: afiş çizim kodu (afis_ciz.js) değişmeden
// yakınlaştırınca bozulmayan çıktı üretir. Yalnız afiş çiziminde kullanılan komutları destekler.
const olc = document.createElement('canvas').getContext('2d');
const kac = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const sayi = n => +n.toFixed(3);
const resimURL = new WeakMap();
function veriURL(img) {
  if (resimURL.has(img)) return resimURL.get(img);
  let url;
  if (img instanceof HTMLCanvasElement) url = img.toDataURL('image/png');
  else { const k = document.createElement('canvas'); k.width = img.naturalWidth || img.width; k.height = img.naturalHeight || img.height; k.getContext('2d').drawImage(img, 0, 0); url = k.toDataURL('image/png'); }
  resimURL.set(img, url); return url;
}
let kimlik = 0;

export class SvgCtx {
  constructor(tuval) {
    this.canvas = tuval; this.parca = []; this.tanim = []; this.yol = ''; this.yigin = [];
    this.d = { fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '10px sans-serif', textAlign: 'start', textBaseline: 'alphabetic',
      lineCap: 'butt', lineJoin: 'miter', dash: [], m: [1, 0, 0, 1, 0, 0], shadowColor: 'rgba(0,0,0,0)', shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0, kirp: 0, globalAlpha: 1 };
  }
  // durum özellikleri
  get fillStyle() { return this.d.fillStyle; } set fillStyle(v) { this.d.fillStyle = v; }
  get strokeStyle() { return this.d.strokeStyle; } set strokeStyle(v) { this.d.strokeStyle = v; }
  get lineWidth() { return this.d.lineWidth; } set lineWidth(v) { this.d.lineWidth = v; }
  get font() { return this.d.font; } set font(v) { this.d.font = v; }
  get textAlign() { return this.d.textAlign; } set textAlign(v) { this.d.textAlign = v; }
  get textBaseline() { return this.d.textBaseline; } set textBaseline(v) { this.d.textBaseline = v; }
  get lineCap() { return this.d.lineCap; } set lineCap(v) { this.d.lineCap = v; }
  get lineJoin() { return this.d.lineJoin; } set lineJoin(v) { this.d.lineJoin = v; }
  get shadowColor() { return this.d.shadowColor; } set shadowColor(v) { this.d.shadowColor = v; }
  get shadowBlur() { return this.d.shadowBlur; } set shadowBlur(v) { this.d.shadowBlur = v; }
  get shadowOffsetX() { return this.d.shadowOffsetX; } set shadowOffsetX(v) { this.d.shadowOffsetX = v; }
  get shadowOffsetY() { return this.d.shadowOffsetY; } set shadowOffsetY(v) { this.d.shadowOffsetY = v; }
  get globalAlpha() { return this.d.globalAlpha; } set globalAlpha(v) { this.d.globalAlpha = v; }
  set globalCompositeOperation(v) { this.d.gco = v; } get globalCompositeOperation() { return this.d.gco || 'source-over'; }
  setLineDash(d) { this.d.dash = [...d]; } getLineDash() { return this.d.dash; }
  save() { this.yigin.push({ ...this.d, m: [...this.d.m], dash: [...this.d.dash] }); this.d.kirp = 0; }
  restore() {
    for (let i = 0; i < this.d.kirp; i++) this.parca.push('</g>');
    const o = this.yigin.pop(); if (o) this.d = o; else this.d.kirp = 0;
  }
  // dönüşüm
  carp(a, b, c, d, e, f) { const [A, B, C, D, E, F] = this.d.m; this.d.m = [A * a + C * b, B * a + D * b, A * c + C * d, B * c + D * d, A * e + C * f + E, B * e + D * f + F]; }
  translate(x, y) { this.carp(1, 0, 0, 1, x, y); } scale(x, y) { this.carp(x, 0, 0, y, 0, 0); }
  rotate(r) { const c = Math.cos(r), s = Math.sin(r); this.carp(c, s, -s, c, 0, 0); }
  setTransform(a, b, c, d, e, f) { this.d.m = [a, b, c, d, e, f]; } resetTransform() { this.d.m = [1, 0, 0, 1, 0, 0]; }
  getTransform() { const [a, b, c, d, e, f] = this.d.m; return { a, b, c, d, e, f }; }
  tr() { const m = this.d.m; return m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 1 && m[4] === 0 && m[5] === 0 ? '' : ` transform="matrix(${m.map(sayi).join(' ')})"`; }
  opak() { return this.d.globalAlpha < 1 ? ` opacity="${this.d.globalAlpha}"` : ''; }
  // yol
  beginPath() { this.yol = ''; }
  moveTo(x, y) { this.yol += `M${sayi(x)} ${sayi(y)}`; this.son = [x, y]; this.bas = [x, y]; }
  lineTo(x, y) { this.yol += this.yol ? `L${sayi(x)} ${sayi(y)}` : `M${sayi(x)} ${sayi(y)}`; this.son = [x, y]; if (!this.bas) this.bas = [x, y]; }
  bezierCurveTo(a, b, c, d, x, y) { this.yol += `C${[a, b, c, d, x, y].map(sayi).join(' ')}`; this.son = [x, y]; }
  quadraticCurveTo(a, b, x, y) { this.yol += `Q${[a, b, x, y].map(sayi).join(' ')}`; this.son = [x, y]; }
  closePath() { this.yol += 'Z'; if (this.bas) this.son = this.bas; }
  rect(x, y, w, h) { this.yol += `M${sayi(x)} ${sayi(y)}h${sayi(w)}v${sayi(h)}h${sayi(-w)}Z`; }
  roundRect(x, y, w, h, r = 0) {
    r = Math.min(Array.isArray(r) ? r[0] : r, w / 2, h / 2);
    this.yol += `M${sayi(x + r)} ${sayi(y)}H${sayi(x + w - r)}A${sayi(r)} ${sayi(r)} 0 0 1 ${sayi(x + w)} ${sayi(y + r)}V${sayi(y + h - r)}A${sayi(r)} ${sayi(r)} 0 0 1 ${sayi(x + w - r)} ${sayi(y + h)}H${sayi(x + r)}A${sayi(r)} ${sayi(r)} 0 0 1 ${sayi(x)} ${sayi(y + h - r)}V${sayi(y + r)}A${sayi(r)} ${sayi(r)} 0 0 1 ${sayi(x + r)} ${sayi(y)}Z`;
  }
  arc(x, y, r, a0, a1, ters = false) {
    const nok = a => [x + r * Math.cos(a), y + r * Math.sin(a)];
    let fark = ters ? a0 - a1 : a1 - a0;
    if (fark < 0 && Math.abs(fark) < 1e-9) fark = 0;
    const tam = Math.abs(fark) >= Math.PI * 2 - 1e-9;
    const [sx, sy] = nok(a0);
    this.yol += this.yol ? `L${sayi(sx)} ${sayi(sy)}` : `M${sayi(sx)} ${sayi(sy)}`;
    const yon = ters ? 0 : 1;
    if (tam) {
      const [mx, my] = nok(a0 + (ters ? -Math.PI : Math.PI));
      this.yol += `A${sayi(r)} ${sayi(r)} 0 1 ${yon} ${sayi(mx)} ${sayi(my)}A${sayi(r)} ${sayi(r)} 0 1 ${yon} ${sayi(sx)} ${sayi(sy)}`;
      this.son = [sx, sy]; return;
    }
    fark = ((fark % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const [ex, ey] = nok(ters ? a0 - fark : a0 + fark);
    this.yol += `A${sayi(r)} ${sayi(r)} 0 ${fark > Math.PI ? 1 : 0} ${yon} ${sayi(ex)} ${sayi(ey)}`;
    this.son = [ex, ey];
  }
  golge(oge) { // gölge ayrı, bulanık bir kopya; asıl şekil keskin vektör kalır
    const g = this.d; if (!g.shadowBlur && !g.shadowOffsetX && !g.shadowOffsetY) return;
    if (/rgba\([^)]*,\s*0\s*\)$/.test(g.shadowColor) || g.shadowColor === 'transparent') return;
    const id = 'g' + (++kimlik), m = g.m, s = Math.hypot(m[0], m[1]);
    this.tanim.push(`<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${sayi(g.shadowBlur / 2 / s)}"/></filter>`);
    this.parca.push(`<g filter="url(#${id})" transform="translate(${sayi(g.shadowOffsetX)} ${sayi(g.shadowOffsetY)})">${oge.replace(/fill="[^"]*"/, `fill="${g.shadowColor}"`)}</g>`);
  }
  fill() { if (!this.yol) return; const o = `<path d="${this.yol}" fill="${this.d.fillStyle}"${this.tr()}${this.opak()}/>`; this.golge(o); this.parca.push(o); }
  stroke() { if (!this.yol) return; this.parca.push(`<path d="${this.yol}" fill="none"${this.cizgi()}${this.tr()}${this.opak()}/>`); }
  cizgi() { const g = this.d; return ` stroke="${g.strokeStyle}" stroke-width="${sayi(g.lineWidth)}" stroke-linecap="${g.lineCap}" stroke-linejoin="${g.lineJoin}"${g.dash.length ? ` stroke-dasharray="${g.dash.map(sayi).join(' ')}"` : ''}`; }
  clip() {
    const id = 'k' + (++kimlik);
    this.tanim.push(`<clipPath id="${id}"><path d="${this.yol}"${this.tr()}/></clipPath>`);
    this.parca.push(`<g clip-path="url(#${id})">`); this.d.kirp++;
  }
  fillRect(x, y, w, h) { const o = `<rect x="${sayi(x)}" y="${sayi(y)}" width="${sayi(w)}" height="${sayi(h)}" fill="${this.d.fillStyle}"${this.tr()}${this.opak()}/>`; this.golge(o); this.parca.push(o); }
  strokeRect(x, y, w, h) { this.parca.push(`<rect x="${sayi(x)}" y="${sayi(y)}" width="${sayi(w)}" height="${sayi(h)}" fill="none"${this.cizgi()}${this.tr()}/>`); }
  clearRect(x, y, w, h) { this.parca.push(`<rect x="${sayi(x)}" y="${sayi(y)}" width="${sayi(w)}" height="${sayi(h)}" fill="#fff"${this.tr()}/>`); }
  // metin
  measureText(t) { olc.font = this.d.font; return olc.measureText(t); }
  fillText(t, x, y) {
    if (t == null || t === '') return;
    const hiza = { left: 'start', start: 'start', right: 'end', end: 'end', center: 'middle' }[this.d.textAlign] || 'start';
    const taban = { alphabetic: 'alphabetic', middle: 'central', top: 'text-before-edge', hanging: 'hanging', bottom: 'text-after-edge' }[this.d.textBaseline] || 'alphabetic';
    this.parca.push(`<text x="${sayi(x)}" y="${sayi(y)}" fill="${this.d.fillStyle}" style="font:${kac(this.d.font)};white-space:pre"${hiza !== 'start' ? ` text-anchor="${hiza}"` : ''}${taban !== 'alphabetic' ? ` dominant-baseline="${taban}"` : ''}${this.tr()}${this.opak()}>${kac(t)}</text>`);
  }
  strokeText() {}
  // resim
  drawImage(img, ...a) {
    if (!img) return;
    let sx = 0, sy = 0, sw = img.naturalWidth || img.width, sh = img.naturalHeight || img.height, dx, dy, dw, dh;
    if (a.length === 2) [dx, dy] = a, dw = sw, dh = sh; else if (a.length === 4) [dx, dy, dw, dh] = a; else [sx, sy, sw, sh, dx, dy, dw, dh] = a;
    const url = veriURL(img), W = img.naturalWidth || img.width, H = img.naturalHeight || img.height;
    if (sx || sy || sw !== W || sh !== H) {
      const id = 'k' + (++kimlik); this.tanim.push(`<clipPath id="${id}"><rect x="${sayi(dx)}" y="${sayi(dy)}" width="${sayi(dw)}" height="${sayi(dh)}"/></clipPath>`);
      const kx = dw / sw, ky = dh / sh;
      this.parca.push(`<g clip-path="url(#${id})"${this.tr()}><image href="${url}" x="${sayi(dx - sx * kx)}" y="${sayi(dy - sy * ky)}" width="${sayi(W * kx)}" height="${sayi(H * ky)}" preserveAspectRatio="none"/></g>`);
    } else this.parca.push(`<image href="${url}" x="${sayi(dx)}" y="${sayi(dy)}" width="${sayi(dw)}" height="${sayi(dh)}" preserveAspectRatio="none"${this.tr()}${this.opak()}/>`);
  }
  getImageData() { throw new Error('SvgCtx: getImageData desteklenmez'); }
  svg() {
    const { width: W, height: H } = this.canvas;
    let acik = this.d.kirp + this.yigin.reduce((t, o) => t + (o.kirp || 0), 0);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>${this.tanim.join('')}</defs>${this.parca.join('')}${'</g>'.repeat(acik)}</svg>`;
  }
}
/** afis_ciz.js'in beklediği tuval taklidi */
export function svgTuval() {
  const t = { width: 300, height: 150 }; let ctx = null;
  t.getContext = () => (ctx ??= new SvgCtx(t));
  t.svg = () => ctx.svg();
  return t;
}
