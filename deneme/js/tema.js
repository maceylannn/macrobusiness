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

function uygula() {
  const s = secim(), t = s === 'oto' ? (sistem.matches ? 'koyu' : 'acik') : s, kok = document.documentElement;
  const degisti = kok.dataset.tema !== t;
  kok.dataset.tema = t;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'koyu' ? '#121214' : '#ffffff');
  document.querySelectorAll('[data-tema-sec]').forEach(b => { const e = b.dataset.temaSec === s; b.classList.toggle('secili', e); b.setAttribute('aria-pressed', e); });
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
