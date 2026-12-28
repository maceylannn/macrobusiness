// Görünüm: Açık / Koyu / Otomatik (telefonun ayarı). Seçim yalnız bu cihazda durur.
// Renkler css/app.css sonunda (html[data-tema=koyu]). index.html başındaki kısa kod ilk çizimden önce temayı koyar (beyaz parlama olmasın).
// Tema değişince belgeye 'mb-tema' olayı gider: tuvale çizilen ikonlar (cam.js) ve damla sahnesi (damla.js) yeniden boyanır.
const ANAHTAR = 'macrobusiness.tema', SECENEK = [['acik', 'Açık'], ['koyu', 'Koyu'], ['oto', 'Otomatik']];
const sistem = matchMedia('(prefers-color-scheme: dark)');
const secim = () => { try { const s = localStorage.getItem(ANAHTAR); return s === 'acik' || s === 'koyu' ? s : 'oto'; } catch { return gecici; } };
let gecici = 'oto';

export const koyuMu = () => document.documentElement.dataset.tema === 'koyu';
// Ekrandaki tuvallerin renkleri; afiş, grafik ve belgeler bunu kullanmaz (hep beyaz kâğıt)
const KOYU = { '#0F0F0F': '#F3F3F4', '#FFFFFF': '#121214', '#505050': '#A9AAB0', '#B5121B': '#E5333C' };
export const ekranRengi = r => (koyuMu() && KOYU[r]) || r;

// Üst çubukta, her sekmede: koyudayken güneş (açığa geçer), açıkken ay (koyuya geçer)
const GUNES = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M5.3 18.7l1.5-1.5M17.2 6.8l1.5-1.5"/></svg>';
const AY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.2A8.3 8.3 0 0 1 9.8 4a8.3 8.3 0 1 0 10.2 10.2z"/></svg>';
const yuz = (b, t) => {
  if (b.dataset.t === t) return;
  b.dataset.t = t; b.dataset.temaSec = t === 'koyu' ? 'acik' : 'koyu';
  b.setAttribute('aria-label', t === 'koyu' ? 'Açık görünüme geç' : 'Karanlık görünüme geç'); b.innerHTML = t === 'koyu' ? GUNES : AY;
};
/** Üst çubuğu örten ekranlar (giriş) kendi düğmesini koyar */
export function temaDugmesi(sinif = '') {
  const b = document.createElement('button'); b.type = 'button'; b.className = `ikon-btn tema-btn ${sinif}`; yuz(b, koyuMu() ? 'koyu' : 'acik'); return b;
}
function dugme(t) {
  const o = document.querySelector('#oturum-btn');
  if (o && !document.querySelector('.ust .tema-btn')) o.before(temaDugmesi());
  document.querySelectorAll('.tema-btn').forEach(b => yuz(b, t));
}

function uygula() {
  const s = secim(), t = s === 'oto' ? (sistem.matches ? 'koyu' : 'acik') : s, kok = document.documentElement;
  const degisti = kok.dataset.tema !== t;
  kok.dataset.tema = t;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'koyu' ? '#121214' : '#ffffff');
  document.querySelectorAll('.tema-sec [data-tema-sec]').forEach(b => { const e = b.dataset.temaSec === s; b.classList.toggle('secili', e); b.setAttribute('aria-pressed', e); });
  dugme(t);
  if (degisti) document.dispatchEvent(new Event('mb-tema'));
}
export const temaSecici = (sinif = '') => `<div class="tema-sec ${sinif}"><b>Görünüm</b><div class="segment" role="group" aria-label="Görünüm">${SECENEK.map(([k, ad]) =>
  `<button type="button" data-tema-sec="${k}" class="${secim() === k ? 'secili' : ''}" aria-pressed="${secim() === k}">${ad}</button>`).join('')}</div></div>`;

export function temaKur() {
  uygula();
  sistem.addEventListener('change', uygula);
  addEventListener('storage', e => { if (e.key === ANAHTAR) uygula(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) uygula(); });
  document.addEventListener('click', e => {
    const b = e.target.closest?.('[data-tema-sec]'); if (!b) return;
    gecici = b.dataset.temaSec; try { localStorage.setItem(ANAHTAR, gecici); } catch {}
    uygula();
  });
}
