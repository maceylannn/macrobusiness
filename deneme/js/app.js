// MacroBusiness — uygulama kabuğu: sekmeler, yönlendirme, geçişler
import { yukle } from './store.js';
import { temaKur } from './tema.js';
import { $, $$, eylemTasi, sayiBicimle, bugun } from './util.js';
import * as ciro from './ciro.js';
import * as kampanya from './kampanya.js';
import * as hatirlat from './hatirlat.js';
import * as notlar from './notlar.js';
import * as afis from './afis.js';
import * as ana from './ana.js';
import * as rehber from './rehber.js';
import * as vitrin from './vitrin.js';
import * as skt from './skt.js';
import * as tara from './tara.js';
import { aracKutusu } from './arac.js';
import { bilgiDugmesi } from './kilavuz.js';
import { baglantiCoz } from './kullanicilar.js';
import { logoKur, logoGiris, logoZipla, logoEv } from './logo.js';
import { camKur, camSekme, camGecis } from './cam.js';
import { yetkili, ilkSekme, kilitEkrani, oturumDugmesi, rol, girisEkrani } from './yetki.js';

yukle();
temaKur();

const GORUNUMLER = { ciro, kampanya, hatirlat, notlar, afis, ana, rehber, vitrin, skt, tara };
const USTU = { vitrin: 'afis', skt: 'hatirlat', tara: 'kampanya' }; // alt bölümler hangi sekmenin yetkisiyle açılır
const SIRA = ['ciro', 'kampanya', 'hatirlat', 'notlar', 'afis']; // alt sekmeler (ana sayfa logodan açılır)
let aktif = null;

// Her geçiş dokunulan yerden damlar: kaynak verilmezse gidilen sekmenin (ana sayfa için logonun) yeri
function kaynak(yol) {
  const el = yol === 'ana' ? $('#ust-logo') : $(`#sekmeler [data-yol="${yol}"]`);
  const r = el?.getBoundingClientRect(); if (!r) return { x: innerWidth / 2, y: innerHeight / 2 };
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}
export function git(yol, param, koken, { anlik = false } = {}) {
  if (!GORUNUMLER[yol]) yol = 'ciro';
  const ilk = aktif === null, onceki = aktif;
  aktif = yol;
  if (!ilk && yol !== onceki) logoZipla();
  const sekme = USTU[yol] || yol;   // alt bölümde bağlı olduğu sekme işaretli kalır
  camSekme(yol === 'ana' ? null : sekme, ilk);
  logoEv(yol === 'ana');
  if (location.hash.slice(1) !== yol) history.replaceState(null, '', '#' + yol);
  $$('#sekmeler button').forEach(b => b.classList.toggle('aktif', b.dataset.yol === sekme));
  $('#sekmeler').classList.toggle('ana-acik', yol === 'ana');
  if (yol !== 'ana') {
    // (cam katmanı yoksa) çizgi sıvı gibi: gidilen yöndeki kenar önden, öbürü biraz geriden gelir
    const is = $('#sekme-isaret'), i = SIRA.indexOf(sekme), j = SIRA.indexOf(USTU[onceki] || onceki), w = 100 / SIRA.length;
    is.style.setProperty('--gs', j >= 0 && i > j ? '.09s' : '0s');
    is.style.setProperty('--gg', j >= 0 && i < j ? '.09s' : '0s');
    is.style.setProperty('--sol', i * w + '%'); is.style.setProperty('--sag', (100 - (i + 1) * w) + '%');
  }
  const ayni = !ilk && yol === onceki;     // aynı sekmede yenileme (afiş kapanınca vb.): efekt yok, kaydırma yerinde
  const gecisli = !ilk && !anlik && !ayni;
  const ciz = () => {
    // Her çizim boş bir <main> ile başlar: önceki sekmenin dokunma dinleyicileri taşınmaz
    const g = document.createElement('main'), sy = scrollY;
    if (yol !== 'ana') ana.birak();
    g.id = 'gorunum'; g.className = ayni ? 'gorunum sessiz' : 'gorunum';
    $('#gorunum').replaceWith(g);
    $('#ust-sag').innerHTML = '';
    $$('body > .eylem-bar').forEach(e => e.remove());
    if (!rol()) { if (!$('#giris-ekran')) girisEkrani(); } // girişsiz açılmaz (bir kez giriş yeterli)
    else if (yol !== 'ana' && yol !== 'rehber' && !yetkili(USTU[yol] || yol)) kilitEkrani(g, USTU[yol] || yol); // kişi bazlı yetki (admin panelinden)
    else { GORUNUMLER[yol].goster(g, param); bilgiDugmesi(g, yol); }
    oturumDugmesi();
    eylemTasi(g);
    if (!ayni && (!gecisli || !document.startViewTransition)) { void g.offsetWidth; g.classList.add('giris'); }
    if (!ilk && !ayni) window.scrollTo({ top: 0 });
    if (ayni) window.scrollTo({ top: sy });   // 'sessiz' bir sonraki çizime kadar kalır (kaldırmak animasyonları yeniden başlatırdı)
    rozetGuncelle();
  };
  if (!gecisli) return ciz();
  const i = SIRA.indexOf(yol), j = SIRA.indexOf(onceki);
  const yon = i >= 0 && j >= 0 ? Math.sign(i - j) : 0;   // sekmeden sekmeye: yönlü kayma; ana sayfadan/ana sayfaya: noktadan büyüme
  const k = koken || kaynak(yol);
  camGecis(k.x, k.y, ciz, yon);
}

export function rozetGuncelle() {
  const n = hatirlat.bekleyenSayi();
  const b = $('#sekmeler [data-yol="hatirlat"]');
  let r = $('.rozet-sayi', b);
  if (n > 0) { if (!r) { r = document.createElement('span'); r.className = 'rozet-sayi'; b.appendChild(r); } r.textContent = n; }
  else if (r) r.remove();
}

$$('#sekmeler button').forEach(b => b.addEventListener('click', e => { if (b.dataset.yol !== aktif) git(b.dataset.yol, null, e.clientX ? { x: e.clientX, y: e.clientY } : null); }));
// klavye açıkken alt barları gizle (iOS)
if (window.visualViewport) {
  const vv = window.visualViewport, kok = document.documentElement;
  const yaziyor = () => { const e = document.activeElement; return !!e && (e.isContentEditable || e.tagName === 'TEXTAREA' || (e.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|file|range|color|date|time|month|datetime-local)$/.test(e.type))); };
  // Yalnız yazı kutusundayken ve ekran küçülmüşken klavye açık sayılır; yakınlaştırma ya da kaçan bir olay sekmeleri gizli bırakmasın
  let nobet = 0;
  const bak = () => {
    clearTimeout(nobet);
    const acik = vv.scale < 1.05 && yaziyor() && vv.height < window.innerHeight * 0.75;
    document.body.classList.toggle('klavye', acik);
    if (acik) nobet = setTimeout(bak, 800); // kapanış olayı hiç gelmese bile sekmeler geri döner
    // alt sayfa klavyenin üstünde durur: başlığı ve düğmeleri hep görünür
    kok.style.setProperty('--kb', acik ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) + 'px' : '0px');
    kok.style.setProperty('--gorunen', acik ? Math.round(vv.height) + 'px' : '100%');
  };
  const sonraBak = () => { bak(); setTimeout(bak, 120); setTimeout(bak, 450); };
  vv.addEventListener('resize', bak); vv.addEventListener('scroll', bak);
  document.addEventListener('focusin', sonraBak); document.addEventListener('focusout', sonraBak);
  addEventListener('pageshow', sonraBak); addEventListener('orientationchange', sonraBak);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sonraBak(); });
}
document.addEventListener('focusout', sayiBicimle);
window.MB = {
  git, rozet: () => rozetGuncelle(),
  /** Gecikmeli yenileme: kullanıcı bu arada başka sekmeye geçtiyse geri çekilmez */
  yenile: yol => { if (aktif === yol) git(yol); },
  /** Sekme kendini yeniden çizdiğinde başlıktaki "?" düğmesi yerine gelir */
  bilgi: () => bilgiDugmesi($('#gorunum'), aktif),
};
// Uygulama ertesi güne açık kaldıysa (iPhone arkada tutar) dönünce ekran yeni günle açılır: dünkü rapora yazılmaz
let gun = bugun();
const gunBak = () => {
  if (document.hidden || gun === bugun() || !rol()) return;
  if ($('#sayfa-alt').classList.contains('acik')) return; // açık form bozulmaz; kapanınca yeniden bakılır
  gun = bugun(); if (['ana', 'ciro', 'kampanya', 'hatirlat'].includes(aktif)) git(aktif);
};
document.addEventListener('visibilitychange', gunBak); addEventListener('pageshow', gunBak);
document.addEventListener('mb-sayfa', () => setTimeout(gunBak, 600)); setInterval(gunBak, 60000);
logoKur();
camKur(git);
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

// Açık kalan uygulama yeni sürümü kendiliğinden almaz: arkadan dönünce ve 10 dakikada bir sw.js'teki sürüm sorulur.
// Kendiliğinden yenilenmez (yarım kalan iş gitmesin), üstte "Yenile" çıkar.
let surum = window.MB_SURUM || null, sonSoru = 0;
const surumBak = async () => {
  if (document.hidden || Date.now() - sonSoru < 15000 || $('#yeni-surum')) return;
  sonSoru = Date.now();
  try {
    const r = await fetch('sw.js', { cache: 'no-store' }); if (!r.ok) return;
    const s = (await r.text()).match(/macrobusiness-[\w-]*v\d+/)?.[0]; if (!s) return;
    if (!surum) { surum = s; return; }
    if (s === surum) return;
    const b = document.createElement('div'); b.id = 'yeni-surum'; b.className = 'yeni-surum'; b.setAttribute('role', 'status');
    b.innerHTML = '<span>Yeni sürüm hazır</span><button type="button">Yenile</button>';
    b.lastChild.onclick = () => location.reload(); document.body.append(b);
  } catch {}
};
surumBak(); document.addEventListener('visibilitychange', surumBak); addEventListener('pageshow', surumBak); setInterval(surumBak, 600000);

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
