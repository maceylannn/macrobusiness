// Cam damlalar: ekranın arkasında tek bir WebGL2 sahnesi. Damlalar süzülür, birbirine karışır,
// parmağı izler, kaydırınca geride kalıp uzar; altındaki yazıyı ve noktaları büker.
// Kendi motorumuz (kütüphane yok). WebGL2 yoksa null döner, sayfa sade hâliyle kalır.

import { koyuMu, ekranRengi } from './tema.js';

const VS = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

const FS = `#version 300 es
precision highp float;
uniform sampler2D uHero, uSerit;
uniform vec2 uRes; uniform float uDpr, uScroll, uHeroH, uT, uSoluk, uKoyu;
uniform vec4 uD[7]; uniform vec4 uV[7]; uniform int uN;
out vec4 o;
float alan(vec2 p){
  float f = 0.;
  for (int i = 0; i < 7; i++) { if (i >= uN) break;
    vec2 d = p - uD[i].xy, v = uV[i].xy; float h = length(v);
    if (h > 1.) { vec2 n = v / h; float s = min(h / 1500., .5); float a = dot(d, n); d -= n * a * s; d += vec2(-n.y, n.x) * dot(d, vec2(-n.y, n.x)) * s * .25; }
    float r = uD[i].z; f += r * r / (dot(d, d) + 1.);
  }
  return f;
}
vec3 zemin(vec2 p){
  float W = uRes.x / uDpr, y = p.y + uScroll;
  vec3 c = mix(vec3(1.), vec3(.0706, .0706, .0784), uKoyu);
  vec2 q = mod(vec2(p.x, y), 22.) - 11.;
  c = mix(c, vec3(mix(.78, .26, uKoyu)), (1. - smoothstep(.6, 1.3, length(q))) * .85);
  if (y < uHeroH) { vec4 h = texture(uHero, vec2(p.x / W, y / uHeroH)); c = mix(c, h.rgb, h.a); }
  else {
    float rh = W * .34, yy = y - uHeroH, row = floor(yy / rh), fy = fract(yy / rh);
    float yon = mod(row, 2.) < 1. ? 1. : -1.;
    float u = (p.x + yon * (uT * 18. + uScroll * .45) + row * 137.) / (rh * 8.);
    vec4 s = texture(uSerit, vec2(u, (mod(row, 4.) + .04 + fy * .92) / 4.));
    c = mix(c, s.rgb, s.a * uSoluk * smoothstep(0., rh * .5, yy));
  }
  return c;
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
  float f = alan(p), e = 1.;
  vec2 g = vec2(alan(p + vec2(e, 0.)) - f, alan(p + vec2(0., e)) - f) / e;
  float gl = length(g) + 1e-5, sd = (f - 1.) / gl;           // yaklaşık işaretli uzaklık (px, içeride +)
  vec2 n = -g / gl;                                           // dışa bakan normal
  float ic = clamp(sd / 1.2 + .5, 0., 1.);
  vec3 c = zemin(p);
  float golge = smoothstep(.35, .98, f) * (1. - ic) * mix(.09, .45, uKoyu);
  c *= 1. - golge;
  if (ic > 0.) {
    float kal = clamp(sd / 30., 0., 1.), buk = (1. - kal) * (1. - kal);
    // mercek: yükseklik h = 1 - 1/f; örnek noktası h'nin eğimi kadar merkeze kayar (içerik büyür, kenarda bükülür)
    vec2 off = g / (f * f) * 560.;
    float ol = length(off); if (ol > 46.) off *= 46. / ol;
    float sac = mix(.07, .02, uKoyu);                            // renk saçağı koyuda parlak görünür, kısılır
    vec3 m = vec3(zemin(p + off * (1. + sac)).r, zemin(p + off).g, zemin(p + off * (1. - sac)).b);
    m = m * .985 + .015;
    float kf = mix(1., 1. - smoothstep(1.5, 3.2, f), uKoyu);    // koyuda ışık yalnız kenarda: beyazda görünmeyen orta nokta orada çukur gibi duruyordu
    m -= (1. - smoothstep(0., 1.6, sd)) * mix(.22, -.2, uKoyu) * kf;                  // ince kontur
    vec2 L = normalize(vec2(-.55, -.85));
    float kenar = smoothstep(0., 2.5, sd) * (1. - smoothstep(2.5, 11., sd));
    m += pow(max(dot(n, L), 0.), 2.) * kenar * mix(.85, .4, uKoyu) * kf;
    m -= pow(max(dot(n, -L), 0.), 2.) * kenar * .10 * kf;
    m += (1. - smoothstep(0., 18., sd)) * .05 * kf + uKoyu * .03;
    c = mix(c, m, ic);
  }
  o = vec4(c, 1.);
}`;

function derle(gl, tur, kaynak) {
  const s = gl.createShader(tur); gl.shaderSource(s, kaynak); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}
function doku(gl, birim) {
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + birim); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, birim ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

// Kayan kelime şeridi (4 satır, yatayda kusursuz tekrar)
function seritCiz(kelimeler, font) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024;
  const x = c.getContext('2d');
  x.font = `700 196px ${font}`; x.textBaseline = 'middle';
  kelimeler.forEach((satir, i) => {
    const parca = satir.join('   ▲   ') + '   ▲   ', w = x.measureText(parca).width;
    const n = Math.max(1, Math.round(2048 / w)), sx = 2048 / (n * w);
    x.save(); x.setTransform(sx, 0, 0, 1, 0, 0);
    for (let k = 0; k < n; k++) {
      let px = k * w;
      for (const [j, kel] of satir.entries()) {
        x.fillStyle = ekranRengi('#0F0F0F'); x.fillText(kel, px, i * 256 + 132); px += x.measureText(kel + '   ').width;
        x.fillStyle = ekranRengi('#B5121B'); x.fillText('▲', px, i * 256 + 132); px += x.measureText('▲   ').width;
      }
    }
    x.restore();
  });
  return c;
}

// DOM'daki [data-ciz] yazılarını (yerleri CSS'te) tuvale aynen çizer: damlalar bu yazıyı büker
function heroCiz(kok, W, H, dpr, sy) {
  const c = document.createElement('canvas'); c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
  const x = c.getContext('2d'); x.scale(dpr, dpr);
  for (const el of kok.querySelectorAll('[data-ciz]')) {
    const r = el.getBoundingClientRect(), st = getComputedStyle(el);
    const top = r.top + sy;
    if (el.dataset.zemin) { x.fillStyle = ekranRengi(el.dataset.zemin); x.fillRect(r.left, top, r.width, r.height); }
    let t = el.textContent; if (st.textTransform === 'uppercase') t = t.toLocaleUpperCase('tr-TR');
    x.font = `${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
    if ('letterSpacing' in x) x.letterSpacing = st.letterSpacing === 'normal' ? '0px' : st.letterSpacing;
    x.fillStyle = ekranRengi(el.dataset.renk || '#0F0F0F');
    x.textBaseline = 'middle';
    const pl = parseFloat(st.paddingLeft) || 0;
    if (st.textOverflow === 'ellipsis') { const en = r.width - 2 * pl; if (x.measureText(t).width > en + 1) { while (t.length > 1 && x.measureText(t + '…').width > en) t = t.slice(0, -1).trimEnd(); t += '…'; } }
    x.fillText(t, r.left + pl, top + r.height / 2 + parseFloat(st.fontSize) * .04);
  }
  return c;
}

/**
 * @param {HTMLElement} hero  [data-ciz] yazılarını taşıyan bölüm (belgenin en üstünde)
 * @param {object} o {kelimeler, font, giris:boolean}
 */
export function damlaSahne(hero, { kelimeler, font, giris = false, kap = document.body, kaydirma = () => scrollY, kayip = null } = {}) {
  const tuval = document.createElement('canvas');
  tuval.className = 'damla-sahne'; tuval.setAttribute('aria-hidden', 'true');
  const gl = tuval.getContext('webgl2', { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  let pr;
  try {
    pr = gl.createProgram();
    gl.attachShader(pr, derle(gl, gl.VERTEX_SHADER, VS)); gl.attachShader(pr, derle(gl, gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
  } catch (e) { console.warn('damla', e); return null; }
  kap.prepend(tuval);
  gl.useProgram(pr);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const la = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(la); gl.vertexAttribPointer(la, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n);
  const u = { hero: U('uHero'), serit: U('uSerit'), res: U('uRes'), dpr: U('uDpr'), scroll: U('uScroll'), heroH: U('uHeroH'), t: U('uT'), soluk: U('uSoluk'), koyu: U('uKoyu'), d: U('uD'), v: U('uV'), n: U('uN') };
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  const tHero = doku(gl, 0), tSerit = doku(gl, 1);
  gl.uniform1i(u.hero, 0); gl.uniform1i(u.serit, 1);
  const serit = () => { gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, seritCiz(kelimeler, font)); };
  serit();

  let W = 0, H = 0, dpr = 1, heroH = 0;
  const boyutla = () => {
    dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
    tuval.width = Math.round(W * dpr); tuval.height = Math.round(H * dpr);
    gl.viewport(0, 0, tuval.width, tuval.height);
    const r = hero.getBoundingClientRect(); heroH = r.bottom + kaydirma();
    gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, heroCiz(hero, W, heroH, dpr, kaydirma()));
  };
  boyutla();
  addEventListener('resize', boyutla);
  const temaDegisti = () => { serit(); boyutla(); if (az) ciz(); };
  document.addEventListener('mb-tema', temaDegisti);

  // Damlalar (css px, ekran koordinatı)
  const az = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const R = Math.min(innerWidth, 520);
  const D = [[.30, .50, .15], [.72, .40, .12], [.55, .72, .095], [.18, .80, .07], [.84, .66, .06]].map(([hx, hy, r], i) => ({
    hx, hy, r: r * R, x: hx * innerWidth, y: giris && !az ? -80 - i * 70 : hy * innerHeight, vx: 0, vy: 0, faz: i * 1.7,
  }));
  const parmak = { aktif: false, x: 0, y: 0 };
  tuval._damlalar = D; // hata ayıklama için
  let patlama = null, sonKay = kaydirma(), t0 = performance.now(), son = t0, bitti = false, kare = 0;

  const ciz = () => {
    const d = new Float32Array(28), v = new Float32Array(28);
    const liste = patlama ? [...D, patlama] : D;
    liste.forEach((k, i) => { d.set([k.x, k.y, k.r, 0], i * 4); v.set([k.vx, k.vy, 0, 0], i * 4); });
    gl.uniform2f(u.res, tuval.width, tuval.height); gl.uniform1f(u.dpr, dpr);
    gl.uniform1f(u.scroll, kaydirma()); gl.uniform1f(u.heroH, heroH);
    gl.uniform1f(u.t, (son - t0) / 1000); gl.uniform1f(u.soluk, .12); gl.uniform1f(u.koyu, koyuMu() ? 1 : 0);
    gl.uniform4fv(u.d, d); gl.uniform4fv(u.v, v); gl.uniform1i(u.n, liste.length);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const adim = simdi => {
    if (bitti) return;
    if (!hero.isConnected) { yokEt(); return; }
    const dt = Math.min(.033, (simdi - son) / 1000); son = simdi;
    const ts = (simdi - t0) / 1000;
    const ky = kaydirma(), dy = ky - sonKay; sonKay = ky;
    D.forEach((k, i) => {
      let tx, ty, yay = 2.4;
      if (patlama) { tx = patlama.x; ty = patlama.y; yay = 14; }
      else if (parmak.aktif && i === 0) { tx = parmak.x; ty = parmak.y; yay = 26; }
      else {
        tx = innerWidth * (k.hx + .13 * Math.sin(ts * .31 + k.faz) + .05 * Math.sin(ts * .83 + k.faz * 2));
        ty = innerHeight * (k.hy + .09 * Math.cos(ts * .27 + k.faz * 1.3) + .04 * Math.sin(ts * .71 + k.faz));
      }
      const son = 2 * Math.sqrt(yay) * .62;
      k.vx += ((tx - k.x) * yay - k.vx * son) * dt;
      k.vy += ((ty - k.y) * yay - k.vy * son) * dt;
      if (!patlama) k.vy -= dy * (5 + i * 2.2);              // kaydırınca geride kalır, uzar
      k.x += k.vx * dt; k.y += k.vy * dt;
    });
    if (patlama) {
      const p = Math.min(1, (simdi - patlama.bas) / patlama.sure), e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      patlama.r = 8 + e * patlama.son;
      if (p >= 1 && patlama.coz) { const c = patlama.coz; patlama.coz = null; setTimeout(c, 30); }
    }
    if (!document.hidden) ciz();
    kare = requestAnimationFrame(adim);
  };
  const dur = () => { if (az) { ciz(); return; } kare = requestAnimationFrame(t => { son = t; adim(t); }); };

  const bas = e => { parmak.aktif = true; parmak.x = e.clientX; parmak.y = e.clientY; };
  const hareket = e => { if (parmak.aktif) { parmak.x = e.clientX; parmak.y = e.clientY; } };
  const birak = () => { parmak.aktif = false; };
  addEventListener('pointerdown', bas, { passive: true });
  addEventListener('pointermove', hareket, { passive: true });
  addEventListener('pointerup', birak); addEventListener('pointercancel', birak);
  const kaydir = () => { if (az) ciz(); };
  addEventListener('scroll', kaydir, { passive: true });

  function yokEt() {
    if (bitti) return; bitti = true; cancelAnimationFrame(kare);
    document.removeEventListener('mb-tema', temaDegisti);
    removeEventListener('resize', boyutla); removeEventListener('scroll', kaydir);
    removeEventListener('pointerdown', bas); removeEventListener('pointermove', hareket);
    removeEventListener('pointerup', birak); removeEventListener('pointercancel', birak);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    tuval.remove();
  }
  // Telefon grafik belleğini geri aldıysa sahne kapanır, yazıların kendisi görünür
  tuval.addEventListener('webglcontextlost', () => { if (bitti) return; yokEt(); kayip?.(); });
  dur();
  return {
    yokEt,
    yeniden: boyutla,
    /** Dokunulan noktadan ekranı kaplayan bir damla: bitince çözülür */
    patla(x, y) {
      if (az) return Promise.resolve();
      return new Promise(coz => {
        const son = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) * 1.25;
        patlama = { x, y, r: 8, vx: 0, vy: 0, bas: performance.now(), sure: 560, son, coz };
      });
    },
  };
}
