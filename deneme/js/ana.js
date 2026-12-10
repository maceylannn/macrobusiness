// Ana sayfa (sol üstteki macrocenter logosuna dokununca): kaydırdıkça sahne değişen anlatım,
// ortadan açılan "kapılar"ın arkasında günün özeti, bölüm menüsü ve kullanım kılavuzu.
import { db } from './store.js';
import { $, $$, esc, sayi, para, bugun } from './util.js';
import { yetkili, rol, ROL_AD, oturum, adminMi } from './yetki.js';
import { bekleyenSayi } from './hatirlat.js';
import { profil } from './kullanicilar.js';
import { KILAVUZ, KILAVUZ_SIRA, cizim, kilavuzAc } from './kilavuz.js';

const IKON = {
  ciro: '<path d="M4 19V10M10 19V5M16 19v-7M22 19H2"/>',
  kampanya: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6-4.5-4.2 6.1-.7z"/>',
  hatirlat: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M5 3 2 6M19 3l3 3"/>',
  notlar: '<path d="M5 3h10l4 4v14H5zM15 3v4h4M8 12h8M8 16h6"/>',
  afis: '<rect x="4" y="3" width="16" height="18"/><path d="M8 7h8M8 10h5"/>',
  arac: '<rect x="5" y="3" width="14" height="18"/><path d="M8 7h8M8 11h1.5M11.3 11h1.5M14.5 11H16M8 14.5h1.5M11.3 14.5h1.5M14.5 14.5V18"/>',
  kilavuz: '<path d="M4 5h6a3 3 0 0 1 2 1 3 3 0 0 1 2-1h6v14h-6a2 2 0 0 0-2 2 2 2 0 0 0-2-2H4z"/><path d="M12 6v15"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.5-5.5 6.5-5.5s5.5 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c2 .6 3.3 2.6 3.8 5.5"/>',
  kilit: '<rect x="5" y="11" width="14" height="10"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
};
const ik = k => `<svg viewBox="0 0 24 24">${IKON[k]}</svg>`;

// Mağaza cephesi: her parça sırayla kendini çizer (pathLength=1, --d gecikme)
const CEPHE = `<svg class="an-cephe" viewBox="0 0 360 230" aria-hidden="true">
  ${[
    ['M8 210H352', 0], ['M56 70h248v140H56z', .05], ['M56 70h248v30H56z', .12],
    ['M44 100h272l-10 20H54z', .2], ['M54 120a11 8 0 0 0 22 0a11 8 0 0 0 22 0a11 8 0 0 0 22 0a11 8 0 0 0 22 0a11 8 0 0 0 22 0a11 8 0 0 0 22 0a11 8 0 0 0 22 0a11 8 0 0 0 22 0a11 8 0 0 0 22 0a11 8 0 0 0 22 0a11 8 0 0 0 22 0a11 8 0 0 0 22 0', .28],
    ['M106 85h58M196 85h58', .32], ['M157 140h46v70h-46zM180 140v70', .4],
    ['M72 140h70v56H72zM72 159h70M72 178h70', .46], ['M218 140h70v56h-70zM218 159h70M218 178h70', .5],
    ['M80 152h8v7h-8zM94 150h6v9h-6zM106 153h10v6h-10zM124 151h7v8h-7zM80 171h12v7H80zM98 170h7v8h-7zM112 172h9v6h-9z', .58],
    ['M226 151h9v8h-9zM241 152h7v7h-7zM255 150h11v9h-11zM272 153h8v6h-8zM228 171h7v7h-7zM242 170h12v8h-12zM260 172h8v6h-8z', .62],
    ['M318 176h9l7 20h34', .7], ['M322 186h42l-4 10h-34', .74],
  ].map(([d, g]) => `<path pathLength="1" style="--d:${g}" d="${d}"/>`).join('')}
  <path class="k" pathLength="1" style="--d:.36" d="M172 92l8-14 8 14z"/>
  <path class="k" pathLength="1" style="--d:.66" d="M118 140v-8M114 132h8l3 6h-14z"/>
  <circle pathLength="1" style="--d:.8" cx="334" cy="201" r="4"/><circle pathLength="1" style="--d:.82" cx="356" cy="201" r="4"/>
</svg>`;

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

let kaydirDinle = null;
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
    ['arac', 'Araç kutusu', 'Hesap makinesi · sağ kenarda'],
    ['kilavuz', 'Kullanım kılavuzu', 'Her bölüm adım adım'],
    ...(adminMi() ? [['users', 'Users', 'Kullanıcılar, mağaza klasörleri, kayıt bağlantısı']] : []),
  ];
  g.classList.add('ana-gorunum');
  g.innerHTML = `<div class="ana">
    <section class="an-hero" data-ilerle>
      <div class="an-sticky">
        <div class="an-ust"><span>${esc(gunAdi())}</span><span class="an-cip">▲ ${esc(magaza)}</span></div>
        <h1 class="an-dev"><span>${SELAM()},</span><b>${esc(ad)}.</b></h1>
        <div class="an-sahne">${CEPHE}</div>
        <p class="an-slogan">Mağazanın günü<br><b>tek ekranda.</b></p>
        <div class="an-kaydir"><i></i>Kaydırın</div>
      </div>
    </section>
    <section class="an-kapi" data-ilerle>
      <div class="an-sticky">
        <div class="an-bugun">
          <div class="an-bas"><div class="etiket">Farkındalık</div><h2>Bugün</h2></div>
          <p class="an-cumle">${cumle}</p>
          <div class="an-kartlar">${kartlar.map((k, i) => `<button class="an-kart ${k.uyari ? 'uyari' : ''}" data-git="${k.yol}" style="--i:${i}">
            <span class="an-kart-ust">${ik(k.yol)}<em>${esc(k.ad)}</em></span>
            <b data-say="${k.sayi ?? ''}" data-bicim="${k.bicim || ''}">${k.sayi === null ? '—' : '0'}</b><small>${esc(k.alt)}</small></button>`).join('')}</div>
        </div>
        <div class="an-kanat sol"><div><span>BUGÜN</span><small>${esc(gunAdi())}</small></div></div>
        <div class="an-kanat sag"><div><span>BUGÜN</span><small>${esc(gunAdi())}</small></div></div>
      </div>
    </section>
    <section class="an-menu">
      <div class="an-bas"><div class="etiket">Menü</div><h2>Nereye<br>gidiyoruz?</h2></div>
      <div class="an-satirlar">${MENU.map(([k, ad, alt], i) => {
        const kilitli = ['ciro', 'kampanya', 'hatirlat', 'notlar', 'afis'].includes(k) && !yetkili(k);
        return `<button class="an-satir ${kilitli ? 'kilitli' : ''}" data-menu="${k}" style="--i:${i}"><i>${String(i + 1).padStart(2, '0')}</i><span class="an-satir-ikon">${ik(kilitli ? 'kilit' : k)}</span><span class="an-satir-ad"><b>${ad}</b><small>${kilitli ? 'Yetkiniz yok' : alt}</small></span><span class="an-ok">→</span></button>`; }).join('')}</div>
    </section>
    <section class="an-kilavuz" id="an-kilavuz">
      <div class="an-bas"><div class="etiket">Nasıl kullanılır</div><h2>Kullanım<br>kılavuzu</h2><p>Her bölüm ayrı anlatıldı. Kartı açın; sayfaların başlığındaki <span class="bilgi-btn ornek">?</span> da aynı anlatımı açar.</p></div>
      <div class="an-kv-serit">${KILAVUZ_SIRA.map((k, i) => `<button class="an-kv" data-kv="${k}">${cizim(k)}<i>${String(i + 1).padStart(2, '0')}</i><b>${esc(KILAVUZ[k].ad)}</b><small>${esc(KILAVUZ[k].ozet)}</small><span>Oku →</span></button>`).join('')}</div>
    </section>
    <footer class="an-imza" lang="en"><div><b>▲ MACROBUSINESS</b><span>A WEB APPLICATION</span></div><div class="sag"><span>FOUNDER</span><b lang="tr">MUHAMMET ALİ CEYLAN</b></div></footer>
  </div>`;

  // Kaydırma: her [data-ilerle] bölümünün ilerlemesi --p (0…1)
  const bolumler = $$('[data-ilerle]', g);
  let sayildi = false, bekle = false;
  const guncelle = () => {
    bekle = false;
    if (!bolumler[0]?.isConnected) { removeEventListener('scroll', kaydirDinle); return; } // başka sekmeye geçildi
    for (const b of bolumler) {
      const r = b.getBoundingClientRect(), boy = b.offsetHeight - innerHeight;
      const p = Math.min(1, Math.max(0, -r.top / (boy || 1)));
      b.style.setProperty('--p', p.toFixed(4));
      if (b.classList.contains('an-kapi') && p > .55 && !sayildi) { sayildi = true; say(g); }
    }
  };
  if (kaydirDinle) removeEventListener('scroll', kaydirDinle);
  kaydirDinle = () => { if (!bekle) { bekle = true; requestAnimationFrame(guncelle); } };
  addEventListener('scroll', kaydirDinle, { passive: true });
  guncelle();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) say(g);
  // menü satırları ekrana girdikçe kayarak gelir
  const gozcu = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { e.target.classList.add('gorundu'); gozcu.unobserve(e.target); } }), { threshold: .2 });
  $$('.an-satir, .an-kv, .an-menu .an-bas, .an-kilavuz .an-bas', g).forEach(x => gozcu.observe(x));

  g.onclick = async e => {
    const k = e.target.closest('[data-git]'); if (k) return window.MB.git(k.dataset.git);
    const kv = e.target.closest('[data-kv]'); if (kv) return kilavuzAc(kv.dataset.kv);
    const m = e.target.closest('[data-menu]'); if (!m) return;
    const yol = m.dataset.menu;
    if (yol === 'arac') return window.MB_arac?.ac();
    if (yol === 'kilavuz') return $('#an-kilavuz').scrollIntoView({ behavior: 'smooth' });
    if (yol === 'users') { const y = await import('./yetki.js'); const { kullanicilarPanel } = await import('./kullanicilar.js'); return kullanicilarPanel({ kisiler: y.kisiler, kisiEkle: y.kisiEkle, kisiCikar: y.kisiCikar, davetPaylas: y.davetPaylas, ROL_AD: y.ROL_AD }); }
    window.MB.git(yol);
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
