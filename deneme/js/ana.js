// Ana sayfa / karşılama (açılışta ve logoya dokununca): arkada sürekli akan cam damla sahnesi;
// üstünde selam, günün özeti, bölüm menüsü ve kılavuz cam paneller olarak kayar.
import { temaSecici } from './tema.js';
import { db } from './store.js';
import { $, $$, esc, sayi, para, bugun } from './util.js';
import { yetkili, rol, ROL_AD, oturum, adminMi } from './yetki.js';
import { bekleyenSayi } from './hatirlat.js';
import { profil } from './kullanicilar.js';
import { KILAVUZ, KILAVUZ_SIRA, cizim, kilavuzAc } from './kilavuz.js';
import { damlaSahne } from './damla.js';

const IKON = {
  ciro: '<path d="M4 19V10M10 19V5M16 19v-7M22 19H2"/>',
  kampanya: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6-4.5-4.2 6.1-.7z"/>',
  hatirlat: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M5 3 2 6M19 3l3 3"/>',
  notlar: '<path d="M5 3h10l4 4v14H5zM15 3v4h4M8 12h8M8 16h6"/>',
  afis: '<rect x="4" y="3" width="16" height="18"/><path d="M8 7h8M8 10h5"/>',
  arac: '<rect x="5" y="3" width="14" height="18"/><path d="M8 7h8M8 11h1.5M11.3 11h1.5M14.5 11H16M8 14.5h1.5M11.3 14.5h1.5M14.5 14.5V18"/>',
  kilavuz: '<path d="M4 5h6a3 3 0 0 1 2 1 3 3 0 0 1 2-1h6v14h-6a2 2 0 0 0-2 2 2 2 0 0 0-2-2H4z"/><path d="M12 6v15"/>',
  skt: '<rect x="4" y="5" width="16" height="16"/><path d="M4 10h16M8 3v4M16 3v4M9 15.5l2 2 4-4"/>',
  rehber: '<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="M12 7.5V12M5 16.5V12h14v4.5"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.5-5.5 6.5-5.5s5.5 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c2 .6 3.3 2.6 3.8 5.5"/>',
  kilit: '<rect x="5" y="11" width="14" height="10"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
};
const ik = k => `<svg viewBox="0 0 24 24">${IKON[k]}</svg>`;

const SELAM = () => { const s = new Date().getHours(); return s < 5 ? 'İyi geceler' : s < 12 ? 'Günaydın' : s < 18 ? 'İyi günler' : 'İyi akşamlar'; };
const gunAdi = () => new Date().toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' }).toLocaleUpperCase('tr-TR');

function bugunVeri() {
  const d = db(), t = bugun(), r = d.raporlar?.[t];
  const aktif = (d.kampanyalar || []).filter(c => (!c.bas || c.bas <= t) && (!c.bit || c.bit >= t));
  const biten = aktif.filter(c => c.bit === t);
  const afisBugun = (d.afisler || []).filter(a => a.guncel && new Date(a.guncel).toDateString() === new Date().toDateString()).length;
  const kartlar = [];
  if (yetkili('ciro')) {
    const net = sayi(r?.net), hedef = sayi(r?.hedef);
    kartlar.push({ yol: 'ciro', ad: 'Net ciro', sayi: net, bicim: 'para', alt: net === null ? 'Bugün henüz girilmedi' : hedef ? `Hedefin %${(net / hedef * 100).toFixed(1).replace('.', ',')}'i` : 'Hedef girilmedi', uyari: net === null && new Date().getHours() >= 18 });
  }
  if (yetkili('kampanya')) kartlar.push({ yol: 'kampanya', ad: 'Aktif kampanya', sayi: aktif.length, alt: biten.length ? `Bugün biten: ${biten.map(c => c.ad).slice(0, 2).join(', ')}` : aktif.length ? 'Bugün biten yok' : 'Tanımlı kampanya yok', uyari: biten.length > 0 });
  if (yetkili('hatirlat')) { const n = bekleyenSayi(); kartlar.push({ yol: 'hatirlat', ad: 'Bekleyen iş', sayi: n, alt: n ? 'Geciken ve bugünkü işler' : 'Her şey yolunda', uyari: n > 0 }); }
  if (yetkili('afis')) kartlar.push({ yol: 'afis', ad: 'Afiş · bugün', sayi: afisBugun, alt: `Arşivde ${(d.afisler || []).length} afiş`, uyari: false });
  if (yetkili('notlar')) kartlar.push({ yol: 'notlar', ad: 'Not', sayi: (d.notlar || []).length, alt: `${(d.notlar || []).filter(n => n.sabit).length} sabit not`, uyari: false });
  // Farkındalık cümlesi: günün en önemli durumu
  const cumle = [];
  const ck = kartlar.find(k => k.yol === 'ciro');
  if (ck) cumle.push(ck.sayi === null ? 'Bugünün <b>ciro raporu</b> henüz girilmedi' : `Net ciro <b>${para(ck.sayi)}</b>`);
  if (yetkili('kampanya')) cumle.push(aktif.length ? `<b>${aktif.length} aktif kampanya</b>${biten.length ? `, ${biten.length}'i bugün bitiyor` : ''}` : 'aktif kampanya yok');
  if (yetkili('hatirlat')) { const n = bekleyenSayi(); cumle.push(n ? `<b>${n} iş</b> bekliyor` : 'bekleyen iş yok'); }
  return { kartlar: kartlar.slice(0, 4), cumle: cumle.join(', ').replace(/^./, c => c.toLocaleUpperCase('tr-TR')) + '.' };
}

let sahne = null;
/** Ana sayfadan çıkınca sahne (ve grafik belleği) bırakılır */
export const birak = () => { sahne?.yokEt(); sahne = null; };
const yuvarla = s => (s || '').toLocaleUpperCase('tr-TR');

export function goster(g) {
  const o = oturum(), p = profil(), ad = p?.sicil === o?.sicil && p?.ad ? p.ad.split(' ')[0] : ROL_AD[rol()]?.split(' ·')[0] || '';
  const magaza = (db().sablon?.magaza || 'Bornova Macrocenter');
  const { kartlar, cumle } = bugunVeri();
  const MENU = [
    ['ciro', 'Ciro', 'Günlük rapor, WhatsApp mesajı, grafik'],
    ['kampanya', 'Kampanya', 'Planla, metinden kur, afişe gönder'],
    ['afis', 'Afiş', 'Kampanya ve fiyat afişi, toplu paylaşım'],
    ['hatirlat', 'Hatırlat', 'Bugün, müşteri, belgeler'],
    ['notlar', 'Notlar', 'Sesli not, tikli liste, klasör'],
    ['skt', 'SKT takibi', 'WhatsApp grubundan ay ay kontrol listesi'],
    ['rehber', 'Rehber', 'Mail için kime yazılır: To, CC, üst yönetim'],
    ['arac', 'Araç kutusu', 'Hesap makinesi · sağ kenarda'],
    ['kilavuz', 'Kullanım kılavuzu', 'Her bölüm adım adım'],
    ...(adminMi() ? [['users', 'Users', 'Kullanıcılar, mağaza klasörleri, kayıt bağlantısı']] : []),
  ];
  const ilk = !sessionStorage.getItem('mb.karsilandi'); sessionStorage.setItem('mb.karsilandi', '1');
  g.classList.add('ana-gorunum');
  g.innerHTML = `<div class="a2${ilk ? ' a2-ilk' : ''}">
    <section class="a2-hero" id="a2-hero">
      <div class="a2-ust"><span data-ciz data-renk="#505050">${esc(gunAdi())}</span><span class="a2-cip" data-ciz data-zemin="#0F0F0F" data-renk="#FFFFFF">▲ ${esc(yuvarla(magaza))}</span></div>
      <h1 class="a2-dev"><span data-ciz data-renk="#8E8F94">${SELAM()},</span><b data-ciz id="a2-ad">${esc(ad)}.</b></h1>
      <p class="a2-slogan"><span data-ciz data-renk="#8E8F94">Mağazanın günü</span><b data-ciz>tek ekranda.</b></p>
      <div class="a2-ipucu"><i></i>Dokunun, sürükleyin, kaydırın</div>
    </section>
    <section class="a2-bolum a2-bugun" id="a2-bugun">
      <div class="a2-cam a2-ozet">
        <div class="etiket">Farkındalık · Bugün</div>
        <p class="a2-cumle">${cumle}</p>
      </div>
      <div class="a2-kartlar">${kartlar.map((k, i) => `<button class="a2-cam a2-kart ${k.uyari ? 'uyari' : ''}" data-git="${k.yol}" style="--i:${i}">
        <span class="a2-kart-ust">${ik(k.yol)}<em>${esc(k.ad)}</em></span>
        <b data-say="${k.sayi ?? ''}" data-bicim="${k.bicim || ''}">${k.sayi === null ? '—' : '0'}</b><small>${esc(k.alt)}</small></button>`).join('')}</div>
    </section>
    <section class="a2-bolum a2-menu">
      <div class="a2-bas"><div class="etiket">Menü</div><h2>Nereye<br>gidiyoruz?</h2></div>
      <div class="a2-satirlar">${MENU.map(([k, ad, alt], i) => {
        const kilitli = ['ciro', 'kampanya', 'hatirlat', 'notlar', 'afis'].includes(k) && !yetkili(k);
        return `<button class="a2-cam a2-satir ${kilitli ? 'kilitli' : ''}" data-menu="${k}" style="--i:${i}"><span class="a2-satir-ikon">${ik(kilitli ? 'kilit' : k)}</span><span class="a2-satir-ad"><b>${ad}</b><small>${kilitli ? 'Yetkiniz yok' : alt}</small></span><i>${String(i + 1).padStart(2, '0')}</i></button>`; }).join('')}</div>
      ${temaSecici('a2-cam a2-tema')}
    </section>
    <section class="a2-bolum a2-kilavuz" id="an-kilavuz">
      <div class="a2-bas"><div class="etiket">Nasıl kullanılır</div><h2>Kullanım<br>kılavuzu</h2><p>Her bölüm ayrı anlatıldı. Kartı açın; sayfaların başlığındaki <span class="bilgi-btn ornek">?</span> da aynı anlatımı açar.</p></div>
      <div class="a2-kv-serit">${KILAVUZ_SIRA.map((k, i) => `<button class="a2-cam a2-kv" data-kv="${k}">${cizim(k)}<i>${String(i + 1).padStart(2, '0')}</i><b>${esc(KILAVUZ[k].ad)}</b><small>${esc(KILAVUZ[k].ozet)}</small><span>Oku →</span></button>`).join('')}</div>
    </section>
    <footer class="a2-imza" lang="en"><div><b>▲ MACROBUSINESS</b><span>A WEB APPLICATION</span></div><div class="sag"><span>FOUNDER</span><b lang="tr">MUHAMMET ALİ CEYLAN</b></div></footer>
  </div>`;

  // İsim tek satıra sığsın
  const adEl = $('#a2-ad', g);
  const sigdir = () => { adEl.style.fontSize = ''; const w = adEl.parentElement.clientWidth; if (adEl.scrollWidth > w) adEl.style.fontSize = Math.floor(parseFloat(getComputedStyle(adEl).fontSize) * w / adEl.scrollWidth) + 'px'; };
  sigdir();

  // Cam damla sahnesi (WebGL2). Yoksa sayfa sade hâliyle kalır.
  sahne?.yokEt(); sahne = null;
  const kur = () => {
    if (!g.contains(adEl)) return;
    sigdir();
    g.classList.add('gl-aktif');                       // giriş animasyonları kapanır: yazılar yerinde ölçülür
    sahne = damlaSahne($('#a2-hero', g), {
      font: getComputedStyle(adEl).fontFamily, giris: ilk,
      kelimeler: [['BUGÜN', 'CİRO', 'KAMPANYA'], ['AFİŞ', 'HATIRLAT', 'NOTLAR'], ['MACROBUSINESS', yuvarla(magaza)], ['FARKINDALIK', 'DÜZEN', 'HIZ']],
      kayip: () => { sahne = null; g.classList.remove('gl-aktif'); },
    });
    g.classList.toggle('gl-aktif', !!sahne);
  };
  (document.fonts?.ready || Promise.resolve()).then(kur);

  // Bölümler ekrana girdikçe gelir; Bugün kartları sayarak dolar
  const gozcu = new IntersectionObserver(l => l.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('gorundu'); gozcu.unobserve(e.target);
    if (e.target.id === 'a2-bugun') say(g);
  }), { threshold: .18 });
  $$('.a2-bolum, .a2-satir, .a2-kv', g).forEach(x => gozcu.observe(x));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) say(g);

  // Kategoriye geçiş: dokunulan yerden ekranı kaplayan bir damla, sonra sayfa
  const gec = (yol, e) => window.MB.git(yol, null, { x: e.clientX, y: e.clientY });
  g.onclick = async e => {
    const k = e.target.closest('[data-git]'); if (k) return gec(k.dataset.git, e);
    const kv = e.target.closest('[data-kv]'); if (kv) return kilavuzAc(kv.dataset.kv);
    const m = e.target.closest('[data-menu]'); if (!m) return;
    const yol = m.dataset.menu;
    if (m.classList.contains('kilitli')) return;
    if (yol === 'arac') return window.MB_arac?.ac();
    if (yol === 'kilavuz') return $('#an-kilavuz').scrollIntoView({ behavior: 'smooth' });
    if (yol === 'users') { const y = await import('./yetki.js'); const { kullanicilarPanel } = await import('./kullanicilar.js'); return kullanicilarPanel({ kisiler: y.kisiler, kisiEkle: y.kisiEkle, kisiCikar: y.kisiCikar, davetPaylas: y.davetPaylas, ROL_AD: y.ROL_AD }); }
    gec(yol, e);
  };
}

/** Kartlardaki sayılar sıfırdan yukarı sayar */
function say(g) {
  $$('[data-say]', g).forEach(b => {
    const hedef = Number(b.dataset.say); if (b.dataset.say === '' || !isFinite(hedef)) return;
    const para_ = b.dataset.bicim === 'para', t0 = performance.now(), sure = 900;
    const adim = t => {
      const k = Math.min(1, (t - t0) / sure), v = hedef * (1 - Math.pow(1 - k, 3));
      b.textContent = para_ ? para(v) : Math.round(v).toLocaleString('tr-TR');
      if (k < 1) requestAnimationFrame(adim);
    };
    requestAnimationFrame(adim);
  });
}
