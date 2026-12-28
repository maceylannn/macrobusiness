// Cam katmanı: uygulamanın en üstünde, dokunulmaz, tek bir WebGL2 tuvali.
//  · Alt sekmelerde seçili sekmenin üstünde duran cam mercek: sekme değişince sıvı gibi akar, uzar,
//    geçtiği ikonları büyütür; parmakla çubuk boyunca sürüklenebilir.
//  · Sayfa geçişi: yalnız opaklık + kaydırma (GPU'da, ucuz). Sekmeler arası yöne göre kayar, ana sayfadan dokunulan noktadan açılır.
// Dururken çizim yapılmaz. WebGL2 ya da View Transitions yoksa sade davranışa düşer.

import { koyuMu } from './tema.js';

const VS = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;
const FS = `#version 300 es
precision highp float;
uniform sampler2D uGri, uSiyah;
uniform vec2 uRes; uniform float uDpr, uBar, uBarH, uBarA;
uniform vec4 uL; uniform float uLv, uLa, uKoyu;
uniform vec4 uH;
out vec4 o;
float kapsul(vec2 p, vec2 c, vec2 b){ vec2 q = abs(p - c) - vec2(b.x - b.y, 0.); return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - b.y; }
vec4 ust(vec4 alt, vec4 c){ return alt * (1. - c.a) + c; }               // önceden çarpılmış alfa
void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
  float W = uRes.x / uDpr;
  vec4 c = vec4(0.);
  if (uBarA > 0. && p.y >= uBar - 16.) {
    vec2 uv = vec2(p.x / W, (p.y - uBar) / uBarH);
    vec4 g = p.y >= uBar ? texture(uGri, uv) : vec4(0.); c = vec4(g.rgb * g.a, g.a) * uBarA;
    if (uLa > .001) {
      float s = min(abs(uLv) / 1700., .4);
      vec2 b = vec2(uL.z * .5 * (1. + s), uL.w * .5 * (1. - s * .28)) * uLa;
      float sd = kapsul(p, uL.xy, b);
      float e = .75;
      vec2 n = normalize(vec2(kapsul(p + vec2(e, 0.), uL.xy, b) - kapsul(p - vec2(e, 0.), uL.xy, b), kapsul(p + vec2(0., e), uL.xy, b) - kapsul(p - vec2(0., e), uL.xy, b)) + 1e-5);
      float golge = (1. - smoothstep(0., 12., kapsul(p - vec2(0., 3.), uL.xy, b))) * step(0., sd) * .13;
      c = ust(c, vec4(0., 0., 0., golge * uBarA));
      float ic = clamp(.5 - sd, 0., 1.);
      if (ic > 0.) {
        float t = clamp(-sd / max(b.y, 1.), 0., 1.), buk = (1. - t) * (1. - t);
        vec2 q = uL.xy + (p - uL.xy) / vec2(1.1, 1.04) - n * buk * 6.;           // büyüt + kenarda bük
        vec2 qa = vec2(q.x / W, (q.y - uBar) / uBarH);
        vec2 kr = n * buk * mix(1.4, .4, uKoyu) / vec2(W, uBarH);
        vec4 k = vec4(texture(uSiyah, qa + kr).r, texture(uSiyah, qa).g, texture(uSiyah, qa - kr).b, texture(uSiyah, qa).a);
        vec3 m = mix(mix(vec3(.962, .962, .968), vec3(.205, .205, .22), uKoyu), k.rgb, k.a);
        vec2 L = normalize(vec2(-.5, -.86));
        float kenar = 1. - smoothstep(0., 3.2, -sd);
        m += max(dot(n, L), 0.) * kenar * mix(.9, .32, uKoyu) + (1. - smoothstep(0., 9., -sd)) * .035;
        m -= max(dot(n, -L), 0.) * kenar * .16;
        m -= (1. - smoothstep(0., 1.2, -sd)) * mix(.1, -.1, uKoyu);
        c = ust(c, vec4(m, 1.) * ic * uBarA);
      }
    }
  }
  if (uH.w > .001) {                                                     // geçiş halkası: camın dudağı
    float d = length(p - uH.xy) - uH.z;
    float isik = exp(-pow(d + 7., 2.) / 26.) * .8, dudak = exp(-d * d / 2.2) * .38;
    float dis = step(0., d) * (1. - smoothstep(0., 18., d)) * .14;
    float kz = exp(-pow(d + 2.2, 2.) / 1.4) * .5, mv = exp(-pow(d - 1.6, 2.) / 1.4) * .5;
    vec4 h = vec4(0., 0., 0., dis);
    h = ust(h, vec4(vec3(isik), isik));
    h = ust(h, vec4(.71 * kz, .07 * kz, .11 * kz, kz * .55));
    h = ust(h, vec4(.15 * mv, .3 * mv, .9 * mv, mv * .35));
    h = ust(h, vec4(0., 0., 0., dudak));
    c = ust(c, h * uH.w);
  }
  o = c;
}`;

// cubic-bezier(.7,0,.2,1): CSS ile birebir aynı eğri (halka ile sayfa maskesi aynı anda ilerler)
const EGRI = 'cubic-bezier(.7,0,.2,1)';
function bezier(x1, y1, x2, y2) {
  const bx = t => 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3;
  const by = t => 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3;
  return x => { let a = 0, b = 1, t = x; for (let i = 0; i < 24; i++) { t = (a + b) / 2; if (bx(t) < x) a = t; else b = t; } return by(t); };
}
const egri = bezier(.7, 0, .2, 1);

const az = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let gl, tuval, u, dpr = 1, W = 0, H = 0, bar = { ust: 0, boy: 64 }, kare = 0, son = 0;
const mercek = { x: 0, v: 0, tx: 0, a: 0, va: 0, ta: 0, sis: 1, y: 0, w: 60, h: 52, surukle: false };
let halka = null;

function kur() {
  tuval = document.createElement('canvas');
  tuval.className = 'cam-katman'; tuval.setAttribute('aria-hidden', 'true');
  gl = tuval.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true });
  if (!gl) return false;
  if (!hazirla()) { gl = null; return false; }
  // iPhone arkadayken grafik belleğini boşaltabilir: sekmeler o sırada sade ikonlarla görünür, bellek dönünce cam yeniden kurulur
  tuval.addEventListener('webglcontextlost', e => { e.preventDefault(); sade(); });
  tuval.addEventListener('webglcontextrestored', () => { if (hazirla()) boyutla(); });
  document.body.append(tuval);
  return true;
}
/** Cam çizilemiyor: sekmelerin kendi ikon ve yazıları görünür */
function sade() { document.body.classList.remove('cam-aktif'); if (kare) cancelAnimationFrame(kare); kare = 0; }
const kayip = () => !gl || gl.isContextLost();
function hazirla() {
  const derle = (t, k) => { const s = gl.createShader(t); gl.shaderSource(s, k); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  try {
    const pr = gl.createProgram(); gl.attachShader(pr, derle(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, derle(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const la = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(la); gl.vertexAttribPointer(la, 2, gl.FLOAT, false, 0, 0);
    u = Object.fromEntries(['uGri', 'uSiyah', 'uRes', 'uDpr', 'uBar', 'uBarH', 'uBarA', 'uL', 'uLv', 'uLa', 'uKoyu', 'uH'].map(n => [n, gl.getUniformLocation(pr, n)]));
  } catch (e) { console.warn('cam', e); return false; }
  for (const [i, ad] of [[0, 'uGri'], [1, 'uSiyah']]) {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(u[ad], i);
  }
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  return true;
}

let cizSira = 0;
// Alt çubuğun ikon ve yazıları iki renkte tuvale çizilir (gri: çubuk, siyah: merceğin içi)
async function cubukCiz() {
  const nav = document.getElementById('sekmeler'); if (!nav || kayip()) return;
  const sira = ++cizSira, r = nav.getBoundingClientRect(), nust = r.top; bar = { ust: nav.offsetTop, boy: r.height }; // offsetTop: klavye kapanırken süren kaymadan etkilenmez
  const ciz = async renk => {
    const c = document.createElement('canvas'); c.width = Math.round(W * dpr); c.height = Math.round(bar.boy * dpr);
    const x = c.getContext('2d'); x.scale(dpr, dpr);
    for (const btn of nav.querySelectorAll('button')) {
      const svg = btn.querySelector('svg'), sp = btn.querySelector('span');
      if (svg) {
        const sr = svg.getBoundingClientRect(), kl = svg.cloneNode(true);
        kl.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); kl.setAttribute('width', sr.width); kl.setAttribute('height', sr.height);
        kl.setAttribute('style', `fill:none;stroke:${renk};stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round`);
        const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(kl.outerHTML);
        await img.decode().catch(() => {});
        // ikonların küçük "aktif" büyümesi DOM'da kapalı; burada doğal boyutunda çizilir
        x.drawImage(img, sr.left, sr.top - nust, sr.width, sr.height);
      }
      if (sp) {
        const st = getComputedStyle(sp), sr = sp.getBoundingClientRect();
        x.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`; if ('letterSpacing' in x) x.letterSpacing = st.letterSpacing;
        x.fillStyle = renk; x.textBaseline = 'middle'; x.textAlign = 'center';
        x.fillText(sp.textContent.toLocaleUpperCase('tr-TR'), sr.left + sr.width / 2, sr.top - nust + sr.height / 2 + .5);
      }
    }
    return c;
  };
  let gri, siyah;
  try { [gri, siyah] = await Promise.all([ciz('#9A9BA0'), ciz(koyuMu() ? '#F3F3F4' : '#0F0F0F')]); } catch { sade(); return; }
  if (sira !== cizSira) return; // bu arada yeniden çizim başladı
  if (kayip()) { sade(); return; }
  gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, gri);
  gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, siyah);
  document.body.classList.add('cam-aktif');
  hedefle(true); uyandir();
}

/** Tuval ekranla ya da çubukla aynı ölçüde değilse yeniden kurulur */
function denetle() {
  if (document.hidden || kayip()) return;
  const nav = document.getElementById('sekmeler'); if (!nav) return;
  if (W !== innerWidth || H !== innerHeight || Math.abs(bar.ust - nav.offsetTop) > .5 || Math.abs(bar.boy - nav.offsetHeight) > 1.5) boyutla();
}
function boyutla() {
  if (kayip()) { sade(); return; }
  dpr = Math.min(devicePixelRatio || 1, 2.5); W = innerWidth; H = innerHeight;
  tuval.style.width = W + 'px'; tuval.style.height = H + 'px'; // tarayıcı çubuğu 100vh'yi uzatınca kaymasın
  tuval.width = Math.round(W * dpr); tuval.height = Math.round(H * dpr);
  gl.viewport(0, 0, tuval.width, tuval.height);
  cubukCiz();
}

let aktifYol = null;
function hedefle(anlik) {
  const b = aktifYol && document.querySelector(`#sekmeler button[data-yol="${aktifYol}"]`);
  if (b) {
    const kay = b.parentElement.getBoundingClientRect().top - b.parentElement.offsetTop;
    const r = b.getBoundingClientRect();
    const ik = b.querySelector('svg')?.getBoundingClientRect(), ya = b.querySelector('span')?.getBoundingClientRect();
    mercek.tx = r.left + r.width / 2; mercek.y = ik && ya ? (ik.top + ya.bottom) / 2 - kay : r.top + r.height / 2 - kay;
    mercek.w = Math.min(r.width * 1.1, 108); mercek.h = Math.min(r.height - 6, 58);
    mercek.ta = 1;
  } else mercek.ta = 0;
  if (anlik) { mercek.x = mercek.tx; mercek.v = 0; }
}

function ciz() {
  const gizli = document.body.classList.contains('klavye') ? 0 : 1;
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(u.uRes, tuval.width, tuval.height); gl.uniform1f(u.uDpr, dpr);
  gl.uniform1f(u.uBar, bar.ust); gl.uniform1f(u.uBarH, bar.boy); gl.uniform1f(u.uBarA, gizli);
  gl.uniform4f(u.uL, mercek.x, mercek.y, mercek.w * mercek.sis, mercek.h * mercek.sis); gl.uniform1f(u.uLv, mercek.v); gl.uniform1f(u.uKoyu, koyuMu() ? 1 : 0); gl.uniform1f(u.uLa, Math.max(0, mercek.a));
  gl.uniform4f(u.uH, halka?.x || 0, halka?.y || 0, halka?.r || 0, halka?.a || 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

function adim(t) {
  if (kayip()) { sade(); return; }
  const dt = Math.min(.033, (t - son) / 1000 || .016); son = t;
  const k = mercek.surukle ? 420 : 190, sn = 2 * Math.sqrt(k) * .62;
  mercek.v += ((mercek.tx - mercek.x) * k - mercek.v * sn) * dt; mercek.x += mercek.v * dt;
  const ka = 150, sa = 2 * Math.sqrt(ka) * .42;                          // görünme: hafif taşarak
  mercek.va += ((mercek.ta - mercek.a) * ka - mercek.va * sa) * dt; mercek.a += mercek.va * dt;
  const hs = mercek.surukle ? 1.1 : 1; mercek.sis += (hs - mercek.sis) * Math.min(1, dt * 14);
  if (halka) {
    const p = Math.min(1, (t - halka.bas) / halka.sure), e = egri(p);
    halka.r = e * halka.son; halka.a = p < .82 ? 1 : 1 - (p - .82) / .18;
    if (p >= 1) halka = null;
  }
  if (!document.hidden) ciz();
  const durgun = !halka && Math.abs(mercek.v) < 2 && Math.abs(mercek.tx - mercek.x) < .3 && Math.abs(mercek.va) < .01 && Math.abs(mercek.ta - mercek.a) < .004 && Math.abs(mercek.sis - hs) < .002;
  if (durgun) { mercek.x = mercek.tx; mercek.a = mercek.ta; ciz(); kare = 0; return; }
  kare = requestAnimationFrame(adim);
}
function uyandir() { if (kayip() || kare) return; son = performance.now(); kare = requestAnimationFrame(adim); }

/** Cam katmanını kurar; git(yol) çağrısını alır (çubukta sürükleyip bırakınca) */
export function camKur(git) {
  try { if (!kur()) return; } catch { return; }
  boyutla();
  addEventListener('resize', () => { boyutla(); });
  // Telefon ekran boyunu bazen olay göndermeden ya da olaydan sonra değiştirir; simgeler ekran dışına çizilmesin diye ölçü denetlenir
  window.visualViewport?.addEventListener('resize', denetle);
  setInterval(denetle, 600);
  // arkadan dönünce ekran tazelenir (iPhone çizimi silmiş olabilir)
  const don = () => { if (!document.hidden) boyutla(); };
  document.addEventListener('visibilitychange', don); addEventListener('pageshow', e => { if (e.persisted) don(); });
  document.fonts?.ready.then(() => cubukCiz());
  document.addEventListener('mb-tema', () => cubukCiz());
  new MutationObserver(() => uyandir()).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  // Çubuk boyunca sürükle: mercek parmağı izler, bırakınca en yakın sekmeye gider
  const nav = document.getElementById('sekmeler'); let bas = null;
  nav.addEventListener('pointerdown', e => { bas = { x: e.clientX, kaydi: false }; mercek.surukle = true; if (mercek.ta) { mercek.tx = Math.max(30, Math.min(W - 30, e.clientX)); } uyandir(); });
  addEventListener('pointermove', e => {
    if (!bas) return;
    if (Math.abs(e.clientX - bas.x) > 8) bas.kaydi = true;
    if (bas.kaydi) { mercek.tx = Math.max(30, Math.min(W - 30, e.clientX)); if (!mercek.ta) mercek.ta = 1; uyandir(); }
  });
  const birak = e => {
    if (!bas) return; const kaydi = bas.kaydi; bas = null; mercek.surukle = false;
    if (kaydi) {
      const l = [...nav.querySelectorAll('button')], en = l.reduce((a, b) => { const r = b.getBoundingClientRect(); const d = Math.abs(r.left + r.width / 2 - e.clientX); return d < a.d ? { d, b } : a; }, { d: 1e9 }).b;
      if (en && en.dataset.yol !== aktifYol) git(en.dataset.yol, null, { x: en.getBoundingClientRect().left + en.getBoundingClientRect().width / 2, y: bar.ust + 28 });
      else hedefle();
    } else hedefle();
    uyandir();
  };
  addEventListener('pointerup', birak); addEventListener('pointercancel', birak);
}

/** Seçili sekme değişti (ana sayfada mercek kaybolur) */
export function camSekme(yol, anlik = false) { aktifYol = yol; if (!gl) return; denetle(); hedefle(anlik); uyandir(); }

/** Sayfa geçişi. yon: 1 sağdaki sekmeye, -1 soldakine, 0 dokunulan noktadan (x, y) büyüyerek.
 *  Yalnızca transform + opacity: telefonda ana iş parçacığını yormaz. */
let gecisSurer = false;
export function camGecis(x, y, degistir, yon = 0) {
  if (az() || !document.startViewTransition || document.hidden || gecisSurer) { degistir(); return; }
  gecisSurer = true;
  const t = document.startViewTransition(degistir);
  t.ready.then(() => {
    const kok = document.documentElement, cik = 'cubic-bezier(.4,0,1,1)', gir = 'cubic-bezier(.16,1,.3,1)';
    if (yon) {
      const d = 28 * yon;
      kok.animate({ opacity: [1, 0], transform: ['none', `translateX(${-d}px)`] }, { duration: 160, easing: cik, fill: 'both', pseudoElement: '::view-transition-old(root)' });
      kok.animate({ opacity: [0, 1], transform: [`translateX(${d}px)`, 'none'] }, { duration: 300, delay: 70, easing: gir, fill: 'both', pseudoElement: '::view-transition-new(root)' });
    } else {
      const o = `${x}px ${y + scrollY}px`;
      kok.animate({ opacity: [1, 0] }, { duration: 150, easing: cik, fill: 'both', pseudoElement: '::view-transition-old(root)' });
      kok.animate({ opacity: [0, 1], transform: ['scale(.94)', 'none'], transformOrigin: [o, o] }, { duration: 340, delay: 50, easing: gir, fill: 'both', pseudoElement: '::view-transition-new(root)' });
    }
  }).catch(() => {});
  t.finished.catch(() => {}).finally(() => { gecisSurer = false; });
  t.updateCallbackDone.catch(() => {});
}

export const camYenile = () => { if (gl) cubukCiz(); };
// hata ayıklama: yavaş ortamlarda yayları bitmiş hâliyle görmek için
export const camOturt = () => { if (!gl) return; mercek.x = mercek.tx; mercek.v = 0; mercek.a = mercek.ta; mercek.va = 0; halka = null; ciz(); };
