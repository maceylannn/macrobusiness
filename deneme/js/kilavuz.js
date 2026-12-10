// Kullanım kılavuzu: her bölüm için ayrı, çizimli anlatım. Ana sayfadan ve sayfa başlığındaki "?" düğmesinden açılır.
import { $, esc, altSayfa, altKapat } from './util.js';

// Çizgi çizimler (siyah çizgi, kırmızı yalnız vurgu). 160×100
const CIZIM = {
  ciro: `<path d="M14 86h132"/><path class="c" d="M28 86V58M50 86V44M72 86V62M94 86V34M116 86V48"/><path class="k" d="M22 52l24-14 22 10 26-24 26 10 14-8"/><circle class="k" cx="134" cy="26" r="3"/><rect x="112" y="60" width="34" height="22"/><path d="M118 67h22M118 73h14"/>`,
  kampanya: `<path d="M30 24h56l40 40-36 36-40-40z"/><circle cx="48" cy="42" r="6"/><path class="k" d="M74 58l14 14M88 58 74 72"/><path d="M118 20l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" class="k"/><path d="M14 92h132"/>`,
  hatirlat: `<circle cx="72" cy="54" r="30"/><path d="M72 36v18l12 10"/><path d="M48 20l-10 8M96 20l10 8"/><path class="k" d="M118 34c8 0 14 6 14 14v12l6 8h-40l6-8V48c0-8 6-14 14-14zM112 72a6 6 0 0 0 12 0"/><path d="M14 92h132"/>`,
  notlar: `<path d="M34 12h64l18 18v62H34z"/><path d="M98 12v18h18"/><rect x="46" y="38" width="7" height="7"/><path class="k" d="m47 41 2 2 4-4"/><path d="M60 42h36M46 56h7v7h-7zM60 60h28M46 74h50"/><path class="k" d="M128 40v30M122 64l6 10 6-10" /><circle class="k" cx="128" cy="34" r="5"/>`,
  afis: `<rect x="44" y="8" width="72" height="88"/><path class="k" d="M74 26l6-10 6 10z"/><path d="M54 34h52"/><rect x="54" y="42" width="52" height="22" class="dolu"/><path d="M60 72h40M64 80h32"/><path d="M20 30h16M20 50h16M20 70h16M124 40h18M124 60h18"/>`,
  arac: `<rect x="40" y="10" width="62" height="84"/><rect x="48" y="18" width="46" height="18"/><path d="M50 46h8M66 46h8M82 46h8M50 58h8M66 58h8M82 58v24M50 70h8M66 70h8M50 82h8M66 82h8"/><path class="k" d="M126 30h12v40h-12z"/><path class="k" d="M122 50l-6 4 6 4"/><path class="k" d="M86 28h4"/>`,
  hesap: `<rect x="26" y="22" width="76" height="56"/><circle cx="50" cy="46" r="9"/><path d="M36 70c3-8 8-11 14-11s11 3 14 11M72 40h20M72 50h14"/><circle class="k" cx="122" cy="62" r="9"/><path class="k" d="m128 56 14-14M136 48l5 5M132 52l3 3"/><path d="M14 92h132"/>`,
};

export const KILAVUZ = {
  ciro: {
    git: "Ciro'ya git", ad: 'Ciro', etiket: 'Günlük rapor', yol: 'ciro',
    ozet: 'Günün cirosunu girer, WhatsApp raporunu tek dokunuşla hazırlarsınız.',
    adimlar: [
      ['Bugünün raporu açılır', 'Ekran her açılışta bugünün tarihine geçer. Hedef, net ciro, müşteri sayısı ve kategorileri yazın; ortalama sepet kendiliğinden hesaplanır.'],
      ['Kampanyalar kendiliğinden gelir', 'Tarih aralığındaki kampanyalar rapora eklenir. Satış, ciro ve stok yazmanız yeterli.'],
      ['Hesap makinesi', 'Bir alana dokunun, sağ kenardaki ARAÇLAR çıkıntısını açın, hesaplayın ve "Alana yaz"a basın.'],
      ['Gönder', 'Boş alan varsa uyarır. Mesaj WhatsApp biçiminde hazırlanır; grafik ayrı düğmeyle paylaşılır.'],
      ['Bütçe ve geçmiş', 'Yöneticiler hedef simgesinden aylık bütçeyi girer; hedef her güne kendiliğinden dağılır.'],
    ],
    ipucu: 'Bir bölümü yanlış girdiyseniz başlıktaki "Temizle" yalnızca o günün o bölümünü siler; 6 saniye içinde geri alabilirsiniz.',
  },
  kampanya: {
    git: "Kampanya'ya git", ad: 'Kampanya', etiket: 'Planla ve takip et', yol: 'kampanya',
    ozet: 'Kampanyaları tarihleriyle tanımlar, listeden tek seferde kurar, afişe gönderirsiniz.',
    adimlar: [
      ['Yeni kampanya', 'Ad, başlangıç ve bitiş tarihi, birim fiyat. Tarih aralığında ciro raporuna kendiliğinden eklenir.'],
      ['Metinden kur', 'Kampanya listesini iPhone\'un "Metni Tara" özelliğiyle okutun ya da yapıştırın; maddeler, fiyatlar ve indirimler kendiliğinden ayrılır.'],
      ['Afişe gönder', 'Her madde için taslak afiş hazırlanır; Afiş sekmesinde topluca paylaşır ya da basarsınız.'],
      ['Kampanya karnesi', 'Yöneticiler kampanyanın ciroya etkisini, en iyi gününü ve stok erimesini tek ekranda görür.'],
    ],
    ipucu: 'Aktif / Yakında / Bitti sekmeleri tarihe göre kendiliğinden dolar.',
  },
  hatirlat: {
    git: "Hatırlat'a git", ad: 'Hatırlat', etiket: 'Bugün ne var', yol: 'hatirlat',
    ozet: 'Günün işlerini, müşteri geri dönüşlerini ve belge sürelerini tek listede tutar.',
    adimlar: [
      ['Bugün kartı', 'Başlayan ve biten kampanya görevleri, geciken hatırlatıcılar, müşteri ve belge uyarıları en üstte.'],
      ['Hatırlatıcı', 'Saat seçin; iPhone Anımsatıcılar\'a "MacroBusiness Hatırlat" kestirmesiyle eklenir, zamanında bildirim gelir.'],
      ['Müşteri', 'Geri dönüş sözü verdiğiniz müşteriyi ve telefonunu yazın; iş bitince silin.'],
      ['Belgeler', 'Süresi dolan belge ve sözleşmeleri önceden uyarır.'],
    ],
    ipucu: 'Sekme simgesindeki sayı, bekleyen ve geciken işlerin toplamıdır.',
  },
  notlar: {
    git: "Notlar'a git", ad: 'Notlar', etiket: 'Yaz, söyle, listele', yol: 'notlar',
    ozet: 'Not, sesli not, tikli liste ve fotoğraflı notları klasörlerde tutar.',
    adimlar: [
      ['Yeni not ya da sesli not', 'Sesli notta konuşun, metne dönsün.'],
      ['Tikli liste', 'Sipariş ve kontrol listeleri için; maddeleri tikleyin.'],
      ['Şablon', 'Sık kullandığınız listeyi şablon yapın, tek dokunuşla yeniden açın.'],
      ['Klasörler', 'Sağ üstteki klasör simgesiyle notları seçip taşıyın. Arama tüm klasörlerde arar.'],
    ],
    ipucu: 'Fotoğraflar yalnızca bu telefonda durur ve yedeğe dahil değildir.',
  },
  afis: {
    git: "Afiş'e git", ad: 'Afiş', etiket: 'Kampanya ve fiyat afişi', yol: 'afis',
    ozet: 'Kampanya, fiyat, QR ve duyuru afişlerini hazırlar; PDF, JPG ya da PowerPoint olarak paylaşırsınız.',
    adimlar: [
      ['Tür seçin', '1+1, X al Y öde, %, çarpılı fiyat, QR, duyuru… Ürün adını ve kampanyayı yazın; önizleme canlı güncellenir.'],
      ['Konsept', 'Klasik, Etiket, Mühür, Galeri, Editoryal… Önizlemeyi sağa sola kaydırarak değiştirin.'],
      ['Arşiv ve klasörler', 'Kayıtlı afişleri klasörlere ayırın; klasör seçiliyken açılan yeni afiş o klasöre kaydedilir.'],
      ['Tek seferde gönder', 'Sağ üstteki seçim simgesi › afişleri işaretleyin (ya da "Bugün hazırlananlar") › Paylaş: ayrı PDF\'ler, JPG\'ler ya da tek PDF.'],
    ],
    ipucu: 'Toplu baskıda A4\'e 2\'li ya da 4\'lü dizilim seçebilirsiniz; kesim çizgileri kesikli gridir.',
  },
  arac: {
    ad: 'Araç kutusu', etiket: 'Sağ kenardaki çıkıntı', yol: null,
    ozet: 'Her ekranda sağ kenarda duran ARAÇLAR çıkıntısı. İlk araç: hesap makinesi.',
    adimlar: [
      ['Aç ve yerini değiştir', 'Çıkıntıya dokunun. Sürükleyerek yukarı aşağı taşıyabilirsiniz; yeri hatırlanır.'],
      ['Alandan al, alana yaz', 'Önce ciro alanına dokunun; hesap makinesi o alanı tanır. Değeri alır, sonucu geri yazar.'],
      ['Yapıştır', 'WhatsApp\'tan kopyaladığınız ifadeyi hesaplar; sayı listesi yapıştırırsanız hepsini toplar.'],
      ['Yüzde ve oran', '"1.250 + 18%" 1.250\'nin %18 fazlasıdır. "Oran" ile pay ÷ payda yüzdesini bulun.'],
    ],
    ipucu: 'Son hesaplar ekranın üstünde durur; birine dokunursanız sonucu işleme alır.',
  },
  hesap: {
    ad: 'Giriş ve yetki', etiket: 'Sicil, rol, davet', yol: null,
    ozet: 'Uygulamaya sicille girilir; rolünüz hangi bölümleri açacağınızı belirler.',
    adimlar: [
      ['Roller', 'Kullanıcı: Kampanya, Hatırlat, Notlar, Afiş. Yönetici: ciro dahil hepsi, şifreyle. Admin: kişi yönetimi.'],
      ['Erişiminiz yoksa', 'Giriş ekranında "Erişim iste": ad soyad, mağaza adı ve kodu yazın; talep WhatsApp\'tan gider.'],
      ['Davet kodu', 'Onaylanınca size "MB-…" kodu gelir; "Davet kodum var"a yapıştırıp sicilinizle girin.'],
      ['Kayıt bağlantısı', 'Admin\'in paylaştığı bağlantıyla açarsanız bilgilerinizi yazıp doğrudan kullanıcı olursunuz.'],
    ],
    ipucu: 'Verileriniz yalnızca bu telefonda durur; bir sunucuya gönderilmez.',
  },
};
export const KILAVUZ_SIRA = ['ciro', 'kampanya', 'afis', 'hatirlat', 'notlar', 'arac', 'hesap'];
export const cizim = (k, sinif = '') => `<svg class="kv-cizim ${sinif}" viewBox="0 0 160 100" aria-hidden="true">${CIZIM[k] || ''}</svg>`;

/** Bir bölümün kılavuzunu alt sayfada açar */
export function kilavuzAc(k) {
  const x = KILAVUZ[k]; if (!x) return;
  const i = KILAVUZ_SIRA.indexOf(k), sonraki = KILAVUZ_SIRA[(i + 1) % KILAVUZ_SIRA.length];
  altSayfa({
    baslik: 'Kullanım kılavuzu',
    govde: `<div class="kv">
      <div class="kv-kapak">${cizim(k, 'ciz')}<div class="kv-no">${String(i + 1).padStart(2, '0')} / ${String(KILAVUZ_SIRA.length).padStart(2, '0')}</div></div>
      <div class="etiket">${esc(x.etiket)}</div><h2 class="kv-baslik">${esc(x.ad)}</h2><p class="kv-ozet">${esc(x.ozet)}</p>
      <ol class="kv-adim">${x.adimlar.map(([b, t]) => `<li><b>${esc(b)}</b><span>${esc(t)}</span></li>`).join('')}</ol>
      <div class="kv-ipucu"><i>▲</i><span>${esc(x.ipucu)}</span></div></div>`,
    alt: `${x.yol ? `<button class="btn ikincil" id="kv-git">${esc(x.git)}</button>` : k === 'arac' ? '<button class="btn ikincil" id="kv-arac">Araç kutusunu aç</button>' : ''}<button class="btn" id="kv-sonraki">Sonraki · ${esc(KILAVUZ[sonraki].ad)}</button>`,
  });
  $('#kv-git')?.addEventListener('click', () => { altKapat(); setTimeout(() => window.MB.git(x.yol), 320); });
  $('#kv-arac')?.addEventListener('click', () => { altKapat(); setTimeout(() => window.MB_arac?.ac(), 320); });
  $('#kv-sonraki').onclick = () => kilavuzAc(sonraki);
}

/** Sayfa başlığına yuvarlak "?" bilgi düğmesi ekler */
export function bilgiDugmesi(g, yol) {
  const b = $('.sayfa-baslik', g); if (!b || !KILAVUZ[yol] || $('.bilgi-btn', b)) return;
  const h = $('h1', b); if (!h) return;
  const d = document.createElement('button');
  d.type = 'button'; d.className = 'bilgi-btn'; d.setAttribute('aria-label', `${KILAVUZ[yol].ad} kılavuzu`); d.textContent = '?';
  d.onclick = () => kilavuzAc(yol);
  h.append(d);
}
