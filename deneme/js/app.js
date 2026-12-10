// MacroBusiness — uygulama kabuğu: sekmeler, yönlendirme, geçişler
import { yukle } from './store.js';
import { $, $$, eylemTasi, sayiBicimle } from './util.js';
import * as ciro from './ciro.js';
import * as kampanya from './kampanya.js';
import * as hatirlat from './hatirlat.js';
import * as notlar from './notlar.js';
import * as afis from './afis.js';
import * as ana from './ana.js';
import { aracKutusu } from './arac.js';
import { bilgiDugmesi } from './kilavuz.js';
import { baglantiCoz } from './kullanicilar.js';
import { logoKur, logoGiris, logoZipla, logoEv } from './logo.js';
import { yetkili, ilkSekme, kilitEkrani, oturumDugmesi, rol, girisEkrani } from './yetki.js';

yukle();

const GORUNUMLER = { ciro, kampanya, hatirlat, notlar, afis, ana };
const SIRA = ['ciro', 'kampanya', 'hatirlat', 'notlar', 'afis']; // alt sekmeler (ana sayfa logodan açılır)
let aktif = null;

export function git(yol, param) {
  if (!GORUNUMLER[yol]) yol = 'ciro';
  const ilk = aktif === null, onceki = aktif;
  aktif = yol;
  // Geçiş yönü: alt sekmelerde sağa/sola kayar; ana sayfaya küçülerek döner
  const kok = document.documentElement;
  if (yol === 'ana') kok.dataset.gecis = 'anaya';
  else if (onceki === 'ana') kok.dataset.gecis = 'anadan';
  else kok.dataset.gecis = SIRA.indexOf(yol) >= SIRA.indexOf(onceki) ? 'ileri' : 'geri';
  if (!ilk && yol !== onceki) logoZipla();
  logoEv(yol === 'ana');
  if (location.hash.slice(1) !== yol) history.replaceState(null, '', '#' + yol);
  $$('#sekmeler button').forEach(b => b.classList.toggle('aktif', b.dataset.yol === yol));
  $('#sekmeler').classList.toggle('ana-acik', yol === 'ana');
  if (yol !== 'ana') {
    // çizgi sıvı gibi: gidilen yöndeki kenar önden, öbürü biraz geriden gelir
    const is = $('#sekme-isaret'), i = SIRA.indexOf(yol), j = SIRA.indexOf(onceki), w = 100 / SIRA.length;
    is.style.setProperty('--gs', j >= 0 && i > j ? '.09s' : '0s');
    is.style.setProperty('--gg', j >= 0 && i < j ? '.09s' : '0s');
    is.style.setProperty('--sol', i * w + '%'); is.style.setProperty('--sag', (100 - (i + 1) * w) + '%');
  }
  const ciz = () => {
    const g = $('#gorunum');
    g.className = 'gorunum';
    $('#ust-sag').innerHTML = '';
    g.innerHTML = '';
    $$('body > .eylem-bar').forEach(e => e.remove());
    if (!rol()) { if (!$('#giris-ekran')) girisEkrani(); } // girişsiz açılmaz (bir kez giriş yeterli)
    else if (yol !== 'ana' && !yetkili(yol)) kilitEkrani(g, yol); // kişi bazlı yetki (admin panelinden)
    else { GORUNUMLER[yol].goster(g, param); bilgiDugmesi(g, yol); }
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
logoKur();
$('#ust-logo').addEventListener('click', () => { if (rol()) aktif === 'ana' ? window.scrollTo({ top: 0, behavior: 'smooth' }) : git('ana'); });
aracKutusu();
// Kayıt bağlantısı: …/#kayit=… → kayıt formu (adres çubuğundan temizlenir)
if (location.hash.startsWith('#kayit=')) {
  const k = baglantiCoz(location.hash.slice(7));
  history.replaceState(null, '', location.pathname);
  if (!rol()) girisEkrani({ kayit: k });
}
// Açılışta (giriş yapılmışsa) karşılama sayfası
git(rol() ? 'ana' : (location.hash.slice(1) || ilkSekme()));
logoGiris();
setInterval(rozetGuncelle, 60000);

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
