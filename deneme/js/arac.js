// Araç kutusu: ekranın sağ kenarındaki çıkıntıdan açılan çekmece.
// İlk araç: hesap makinesi (yüzde, geçmiş, kopyala / yapıştır, ciro alanından al / alana yaz).
import { $, $$, esc, sayi, bildir, kopyala } from './util.js';

const GECMIS = 'macrobusiness.hesap', KONUM = 'macrobusiness.aracKonum';
const oku = (k, v) => { try { return JSON.parse(localStorage.getItem(k)) ?? v; } catch { return v; } };
const yaz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const OP = { '+': '+', '−': '−', '×': '×', '÷': '÷' };
const bicim = (n, ondalik = 4) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: ondalik }).format(n);

/* ---------- Hesaplama (eval yok): + − × ÷, parantez, yüzde ---------- */
// "1.250 + %18" gibi ifadede yüzde soldaki sayıya göre: 1.250 + 1.250×18/100
function coz(ifade) {
  const t = [];
  const s = ifade.replace(/\s+/g, '');
  for (let i = 0; i < s.length;) {
    const c = s[i];
    if (/[\d,]/.test(c)) { let j = i; while (j < s.length && /[\d.,]/.test(s[j])) j++; t.push({ n: Number(s.slice(i, j).replace(/\./g, '').replace(',', '.')) }); i = j; continue; }
    if ('+-−×*x÷/%()'.includes(c)) { t.push({ o: { '-': '−', '*': '×', 'x': '×', '/': '÷' }[c] || c }); i++; continue; }
    throw 0;
  }
  let p = 0;
  const bak = () => t[p], al = () => t[p++];
  const faktor = () => {
    const k = al(); if (!k) throw 0;
    if (k.o === '−') { const f = faktor(); return { v: -f.v, y: f.y }; }
    if (k.o === '+') return faktor();
    let v;
    if (k.o === '(') { v = ifadeC().v; if (bak()?.o === ')') al(); }
    else if ('n' in k) v = k.n; else throw 0;
    if (bak()?.o === '%') { al(); return { v: v / 100, y: true }; }
    return { v, y: false };
  };
  const terim = () => {
    let a = faktor(), tek = true;
    while (bak() && (bak().o === '×' || bak().o === '÷')) {
      const o = al().o, b = faktor(); tek = false;
      a = { v: o === '×' ? a.v * b.v : a.v / b.v, y: false };
    }
    return tek ? a : { v: a.v, y: false };
  };
  const ifadeC = () => {
    let a = terim();
    while (bak() && (bak().o === '+' || bak().o === '−')) {
      const o = al().o, b = terim();
      const d = b.y ? a.v * b.v : b.v;
      a = { v: o === '+' ? a.v + d : a.v - d, y: false };
    }
    return a;
  };
  const r = ifadeC();
  if (p < t.length && !(t[p].o === ')')) throw 0;
  if (!isFinite(r.v)) throw 0;
  return Math.round(r.v * 1e6) / 1e6;
}
/** İfadeyi ekranda binlik ayraçlı gösterir */
const goster = ifade => esc(ifade.replace(/\d[\d]*(,\d*)?/g, m => { const [t, o] = m.split(','); return bicim(Number(t), 0) + (o !== undefined ? ',' + o : ''); }));

/** Yapıştırılan metin: ifadeyse olduğu gibi, değilse içindeki sayılar toplanır (WhatsApp listesi vb.) */
function yapistirCoz(metin) {
  const m = String(metin || '').replace(/₺|TL|tl/g, '').trim();
  if (!m) return null;
  if (/^[\s\d.,+\-−×x*÷/%()]+$/.test(m) && /\d/.test(m)) {
    const ifade = m.replace(/\s+/g, '').replace(/\d[\d.,]*/g, x => { const n = sayi(x); return n === null ? x : String(n).replace('.', ','); })
      .replace(/-/g, '−').replace(/\*|x/g, '×').replace(/\//g, '÷');
    return { ifade, adet: 1 };
  }
  const sayilar = (m.match(/-?\d[\d.,]*\d|-?\d/g) || []).map(sayi).filter(n => n !== null);
  if (!sayilar.length) return null;
  return { ifade: sayilar.map((n, i) => (i && n >= 0 ? '+' : '') + String(n).replace('.', ',').replace('-', '−')).join(''), adet: sayilar.length };
}

/* ---------- Hedef alan: son dokunulan sayı alanı ---------- */
let hedef = null;
document.addEventListener('focusin', e => {
  const t = e.target;
  if (t.tagName === 'INPUT' && t.getAttribute('inputmode') === 'decimal' && !t.closest('.arac-cekmece')) { hedef = t; hedefCiz(); }
});
const hedefAd = () => hedef?.closest('label')?.querySelector('span')?.textContent?.trim() || 'Seçili alan';
const hedefGecerli = () => hedef && hedef.isConnected && !hedef.readOnly;

/* ---------- Arayüz ---------- */
let ifade = '', sonEsit = false;
const IKON_HESAP = '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18"/><path d="M8 7h8M8 11h1.5M11.3 11h1.5M14.5 11H16M8 14.5h1.5M11.3 14.5h1.5M14.5 14.5V18M8 18h1.5M11.3 18h1.5"/></svg>';
const SIL = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>';

export function aracKutusu() {
  if ($('#arac-cikinti')) return;
  const c = document.createElement('button');
  c.id = 'arac-cikinti'; c.className = 'arac-cikinti'; c.setAttribute('aria-label', 'Araç kutusunu aç');
  c.innerHTML = `${IKON_HESAP}<span>ARAÇLAR</span>`;
  c.style.top = (oku(KONUM, 46)) + '%';
  const p = document.createElement('div'); p.className = 'arac-perde'; p.id = 'arac-perde';
  const d = document.createElement('aside');
  d.id = 'arac-cekmece'; d.className = 'arac-cekmece'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Araç kutusu');
  d.innerHTML = `
    <div class="ac-bas"><div><div class="etiket">Araç kutusu</div><h3>Hesap makinesi</h3></div><button class="ikon-btn" id="ac-kapat" aria-label="Kapat">${SIL}</button></div>
    <div class="hm">
      <div class="hm-hedef" id="hm-hedef"></div>
      <div class="hm-ekran"><div class="hm-gecmis" id="hm-gecmis"></div><div class="hm-ifade" id="hm-ifade"></div><div class="hm-sonuc" id="hm-sonuc">0</div></div>
      <div class="hm-eylem"><button id="hm-yapistir"><svg viewBox="0 0 24 24"><rect x="6" y="4" width="12" height="17"/><path d="M9 4V2.5h6V4M9 10h6M9 14h4"/></svg>Yapıştır</button><button id="hm-kopyala"><svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="13"/><path d="M5 16V3h11"/></svg>Kopyala</button><button id="hm-yuzde-ac"><b>%</b>Oran</button></div>
      <div class="hm-oran" id="hm-oran"><div><label class="alan"><span>Pay (ör. kampanya cirosu)</span><input id="hm-pay" inputmode="decimal" autocomplete="off" placeholder="0"></label><label class="alan"><span>Payda (ör. net ciro)</span><input id="hm-payda" inputmode="decimal" autocomplete="off" placeholder="0"></label><p class="hm-oran-sonuc" id="hm-oran-sonuc">Pay ÷ payda · yüzde olarak</p></div></div>
      <div class="hm-tus" id="hm-tus">
        ${['C', '⌫', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '00', '0', ',', '='].map(k => `<button data-t="${k}" class="${'÷×−+'.includes(k) ? 'op' : k === '=' ? 'esit' : 'CC⌫%'.includes(k) ? 'fn' : ''}">${k}</button>`).join('')}
      </div>
    </div>`;
  document.body.append(c, p, d);
  const ac = () => { d.classList.add('acik'); p.classList.add('acik'); c.classList.add('gizli'); hedefCiz(); ciz(); };
  const kapat = () => { d.classList.remove('acik'); p.classList.remove('acik'); c.classList.remove('gizli'); };
  window.MB_arac = { ac, kapat };
  // çıkıntı: dokun → aç, dikey sürükle → yerini değiştir
  let bas = null;
  c.addEventListener('pointerdown', e => { bas = { y: e.clientY, top: c.offsetTop, hareket: false }; c.setPointerCapture(e.pointerId); });
  c.addEventListener('pointermove', e => {
    if (!bas) return; const dy = e.clientY - bas.y;
    if (Math.abs(dy) > 6) bas.hareket = true;
    if (bas.hareket) c.style.top = Math.min(80, Math.max(14, (bas.top + dy) / innerHeight * 100)) + '%';
  });
  c.addEventListener('pointerup', () => { if (!bas) return; if (bas.hareket) yaz(KONUM, parseFloat(c.style.top)); else ac(); bas = null; });
  c.addEventListener('pointercancel', () => { bas = null; });
  p.onclick = kapat; $('#ac-kapat', d).onclick = kapat;
  // sağa kaydırarak kapat
  let sx = null;
  d.addEventListener('touchstart', e => { sx = e.target.closest('.hm-tus, input') ? null : e.touches[0].clientX; }, { passive: true });
  d.addEventListener('touchend', e => { if (sx !== null && e.changedTouches[0].clientX - sx > 70) kapat(); sx = null; });

  $('#hm-tus', d).onclick = e => { const b = e.target.closest('[data-t]'); if (b) tus(b.dataset.t); };
  $('#hm-kopyala', d).onclick = async () => { const v = sonuc(); if (v === null) return bildir('Kopyalanacak sonuç yok'); await kopyala(bicim(v)); bildir(`${bicim(v)} kopyalandı`); };
  $('#hm-yapistir', d).onclick = async () => {
    let m = '';
    try { m = await navigator.clipboard.readText(); } catch { m = prompt('Metni buraya yapıştırın') || ''; }
    const r = yapistirCoz(m); if (!r) return bildir('Panoda sayı bulunamadı');
    ifade = sonEsit || !ifade ? r.ifade : ifade + (/[\d)%]$/.test(ifade) ? '+' : '') + r.ifade; sonEsit = false; ciz();
    bildir(r.adet > 1 ? `${r.adet} sayı toplama eklendi` : 'Yapıştırıldı');
  };
  $('#hm-yuzde-ac', d).onclick = e => { $('#hm-oran', d).classList.toggle('acik'); e.currentTarget.classList.toggle('secili'); };
  const oran = () => {
    const a = sayi($('#hm-pay', d).value), b = sayi($('#hm-payda', d).value), s = $('#hm-oran-sonuc', d);
    if (a === null || !b) { s.innerHTML = 'Pay ÷ payda · yüzde olarak'; return; }
    s.innerHTML = `<b>≈%${(a / b * 100).toFixed(2)}</b> <button type="button" data-oran="${(a / b * 100).toFixed(2)}">Hesaba al</button>`;
  };
  $('#hm-oran', d).addEventListener('input', oran);
  $('#hm-oran', d).addEventListener('click', e => { const b = e.target.closest('[data-oran]'); if (b) { ifade = b.dataset.oran.replace('.', ','); sonEsit = true; ciz(); } });
  $('#hm-hedef', d).onclick = e => {
    if (e.target.closest('#hm-al')) { const n = sayi(hedef.value); if (n === null) return bildir('Alan boş'); ifade = sonEsit || !ifade ? String(n).replace('.', ',') : ifade + (/[\d)%]$/.test(ifade) ? '+' : '') + String(n).replace('.', ','); sonEsit = false; ciz(); }
    if (e.target.closest('#hm-yaz')) {
      const v = sonuc(); if (v === null) return bildir('Önce hesaplayın');
      hedef.value = bicim(Math.round(v * 100) / 100, 2);
      hedef.dispatchEvent(new Event('input', { bubbles: true })); hedef.dispatchEvent(new Event('change', { bubbles: true }));
      hedef.closest('label')?.classList.add('hm-yazildi'); setTimeout(() => hedef?.closest('label')?.classList.remove('hm-yazildi'), 1200);
      bildir(`${hedefAd()} alanına yazıldı`); kapat();
    }
  };
  $('#hm-gecmis', d).onclick = e => { const b = e.target.closest('[data-g]'); if (!b) return; const v = b.dataset.g; ifade = sonEsit || !ifade ? v : ifade + (/[\d)%]$/.test(ifade) ? '+' : '') + v; sonEsit = false; ciz(); };
  document.addEventListener('keydown', e => {
    if (!d.classList.contains('acik') || e.target.closest('input, textarea')) return;
    const k = { '*': '×', '/': '÷', '-': '−', Enter: '=', Backspace: '⌫', Escape: 'esc', '.': ',', Delete: 'C' }[e.key] || e.key;
    if (k === 'esc') return kapat();
    if ('0123456789,+−×÷%=⌫C'.includes(k) && k.length === 1) { e.preventDefault(); tus(k); }
    if ((e.metaKey || e.ctrlKey) && e.key === 'v') $('#hm-yapistir', d).click();
    if ((e.metaKey || e.ctrlKey) && e.key === 'c') $('#hm-kopyala', d).click();
  });
}

function sonuc() { if (!ifade) return null; try { return coz(ifade.replace(/[+−×÷]$/, '')); } catch { return null; } }
function tus(k) {
  if (k === 'C') { ifade = ''; sonEsit = false; }
  else if (k === '⌫') { ifade = sonEsit ? '' : ifade.slice(0, -1); sonEsit = false; }
  else if (k === '=') {
    const v = sonuc(); if (v === null) { titret(); return; }
    if (/[+−×÷%]/.test(ifade.replace(/^−/, ''))) { const g = oku(GECMIS, []); g.unshift({ i: ifade, s: v }); yaz(GECMIS, g.slice(0, 20)); }
    ifade = String(v).replace('.', ',').replace('-', '−'); sonEsit = true;
  } else if (OP[k]) {
    if (!ifade) { if (k === '−') ifade = '−'; }
    else if (/[+−×÷]$/.test(ifade)) ifade = ifade.slice(0, -1) + k;
    else ifade += k;
    sonEsit = false;
  } else if (k === '%') { if (/[\d)]$/.test(ifade)) ifade += '%'; sonEsit = false; }
  else { // rakam, 00, virgül
    if (sonEsit) { ifade = ''; sonEsit = false; }
    const son = ifade.split(/[+−×÷%]/).pop();
    if (k === ',' && son.includes(',')) return;
    if (/%$/.test(ifade)) ifade += '×';
    ifade += k === ',' && !son ? '0,' : k;
  }
  ciz();
}
function titret() { const s = $('#hm-sonuc'); s.classList.remove('salla'); void s.offsetWidth; s.classList.add('salla'); }
function hedefCiz() {
  const h = $('#hm-hedef'); if (!h) return;
  h.innerHTML = hedefGecerli() ? `<span><i>Alan</i>${esc(hedefAd())}</span><button id="hm-al">Alandan al</button><button id="hm-yaz" class="koyu">Alana yaz</button>` : '<span class="bos">Bir sayı alanına dokunup buradan açarsanız sonucu o alana yazabilirsiniz.</span>';
}
function ciz() {
  const e = $('#hm-ifade'), s = $('#hm-sonuc'); if (!e) return;
  e.innerHTML = ifade ? goster(ifade) : '&nbsp;';
  const v = sonuc();
  s.textContent = v === null ? (ifade ? '…' : '0') : bicim(v);
  s.classList.toggle('kesin', sonEsit);
  s.style.fontSize = s.textContent.length > 13 ? '34px' : s.textContent.length > 10 ? '42px' : '';
  const g = oku(GECMIS, []);
  $('#hm-gecmis').innerHTML = g.slice(0, 6).reverse().map(x => `<button data-g="${String(x.s).replace('.', ',').replace('-', '−')}"><span>${goster(x.i)}</span><b>= ${bicim(x.s)}</b></button>`).join('');
  $('#hm-gecmis').scrollTop = 9999;
}
