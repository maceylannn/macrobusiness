// Çevrimdışı çalışma: önce ağ, olmazsa önbellek (güncellemeler hemen gelsin)
const ONBELLEK = 'macrobusiness-deneme-v58';
const DOSYALAR = ['./', 'index.html', 'css/app.css', 'manifest.webmanifest',
  'js/app.js', 'js/tema.js', 'js/util.js', 'js/store.js', 'js/rapor.js', 'js/ciro.js', 'js/kampanya.js', 'js/hatirlat.js',
  'js/notlar.js', 'js/afis.js', 'js/ayarlar.js', 'js/kestirme.js', 'js/afis_ciz.js', 'js/poset_ciz.js', 'js/rehber.js', 'js/skt.js', 'js/tara.js', 'js/tara_metin.js', 'js/tara_oku.js', 'js/tara_goruntu.js', 'js/skt_oku.js', 'js/skt_depo.js', 'js/skt_ciz.js', 'js/vitrin.js', 'js/vitrin_ciz.js', 'js/mc_cek.js', 'fonts/rc-700.woff2', 'fonts/rc-900.woff2', 'fonts/rc-700-ext.woff2', 'fonts/rc-900-ext.woff2', 'js/pdf.js', 'js/foto.js', 'js/pptx.js', 'js/grafik.js', 'js/qr.js', 'js/karne.js', 'js/dikte.js', 'js/yetki.js', 'js/ayikla.js', 'js/kampanya_metin.js', 'js/musteri.js', 'js/belge.js', 'js/tutanak.js', 'js/butce.js', 'js/ana.js', 'js/damla.js', 'js/logo.js', 'js/cam.js', 'js/arac.js', 'js/kilavuz.js', 'js/kullanicilar.js', 'lib/pptxgen.bundle.js',
  'img/logo_siyah.png', 'img/logo_beyaz.png', 'img/macroonline_siyah.png', 'img/icon-180.png', 'img/icon-192.png', 'img/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(ONBELLEK).then(c => c.addAll(DOSYALAR.map(d => new Request(d, { cache: 'no-cache' }))))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('macrobusiness-deneme') && x !== ONBELLEK).map(x => caches.delete(x))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // no-cache: GitHub Pages dosyaları 10 dk tarayıcı önbelleğinde kalıyor; her açılışta değişti mi diye sorulur (değişmediyse 304)
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const k = r.clone(); caches.open(ONBELLEK).then(c => c.put(e.request, k)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
