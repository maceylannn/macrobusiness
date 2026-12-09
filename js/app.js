// MacroBusiness — uygulama kabuğu: sekmeler, yönlendirme, geçişler
import { yukle } from './store.js';
import { $, $$, eylemTasi, sayiBicimle } from './util.js';
import * as ciro from './ciro.js';
import * as kampanya from './kampanya.js';
import * as hatirlat from './hatirlat.js';
import * as notlar from './notlar.js';
import * as afis from './afis.js';
import { yetkili, ilkSekme, kilitEkrani, oturumDugmesi, rol, girisEkrani } from './yetki.js';

yukle();

const GORUNUMLER = { ciro, kampanya, hatirlat, notlar, afis };
const SIRA = Object.keys(GORUNUMLER);
let aktif = null;

export function git(yol, param) {
  if (!GORUNUMLER[yol]) yol = 'ciro';
  const ilk = aktif === null;
  aktif = yol;
  if (location.hash.slice(1) !== yol) history.replaceState(null, '', '#' + yol);
  $$('#sekmeler button').forEach(b => b.classList.toggle('aktif', b.dataset.yol === yol));
  $('#sekme-isaret').style.transform = `translateX(${SIRA.indexOf(yol) * 100}%)`;
  $('#sekme-isaret').style.width = `${100 / SIRA.length}%`;
  const ciz = () => {
    const g = $('#gorunum');
    g.className = 'gorunum';
    $('#ust-sag').innerHTML = '';
    g.innerHTML = '';
    $$('body > .eylem-bar').forEach(e => e.remove());
    if (!rol()) { if (!$('#giris-ekran')) girisEkrani(); } // girişsiz açılmaz (bir kez giriş yeterli)
    else if (!yetkili(yol)) kilitEkrani(g, yol); // kişi bazlı yetki (admin panelinden)
    else GORUNUMLER[yol].goster(g, param);
    oturumDugmesi();
    eylemTasi(g);
    void g.offsetWidth; g.classList.add('giris');
    if (!ilk) window.scrollTo({ top: 0 });
    rozetGuncelle();
  };
  // Uygulama arka plandayken geçiş iptal olur; sayfa yine çizilir, konsola hata düşmez
  if (document.startViewTransition && !ilk && !document.hidden) { const t = document.startViewTransition(ciz); t.ready.catch(() => {}); t.finished.catch(() => {}); t.updateCallbackDone.catch(() => {}); } else ciz();
}

export function rozetGuncelle() {
  const n = hatirlat.bekleyenSayi();
  const b = $('#sekmeler [data-yol="hatirlat"]');
  let r = $('.rozet-sayi', b);
  if (n > 0) { if (!r) { r = document.createElement('span'); r.className = 'rozet-sayi'; b.appendChild(r); } r.textContent = n; }
  else if (r) r.remove();
}

$$('#sekmeler button').forEach(b => b.addEventListener('click', () => { if (b.dataset.yol !== aktif) git(b.dataset.yol); }));
// klavye açıkken alt barları gizle (iOS)
if (window.visualViewport) {
  const vv = window.visualViewport;
  vv.addEventListener('resize', () => document.body.classList.toggle('klavye', vv.height < window.innerHeight * 0.75));
}
document.addEventListener('focusout', sayiBicimle);
window.MB = { git, rozet: () => rozetGuncelle() };
git(location.hash.slice(1) || ilkSekme());
setInterval(rozetGuncelle, 60000);

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
