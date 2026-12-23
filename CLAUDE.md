# MacroBusiness — Macrocenter mağaza asistanı (web uygulaması)

Uygulamanın kurucusu ve geliştiricisi **Muhammet Ali Ceylan**; Ciro ekranının altında ve Ayarlar'da İngilizce "MacroBusiness / A web application / Founder · Muhammet Ali Ceylan" olarak yazar — bu imza kaldırılmaz.
Kullanıcı bir Macrocenter mağazasında çalışıyor. Türkçe konuş, kısa ve net ol. Uygulamayı iPhone'da Safari → Paylaş → **Ana Ekrana Ekle** ile kullanıyor.

## Yayın
- Herkese açık depo: `maceylannn/macrobusiness`. GitHub Pages **main** dalının kökünden yayınlanır: https://maceylannn.github.io/macrobusiness/
- `main`'e push edilen her değişiklik 1–2 dakikada telefona gelir.
- Her yayında `sw.js` içindeki `ONBELLEK` sürümünü artır (`macrobusiness-v2`, `-v3` …). Yeni dosya eklersen `DOSYALAR` listesine de ekle.
- **Gizlilik:** depo herkese açık. Koda gerçek ciro, kişi veya müşteri verisi YAZMA. Kullanıcının verileri yalnızca telefonunda (localStorage) durur.

## Yapı (derleme yok, saf HTML/CSS/JS modülleri)
- `index.html` kabuk · `css/app.css` tüm stil · `js/app.js` sekmeler ve yönlendirme
- `js/store.js` veri modeli + varsayılan ciro şablonu (`varsayilan()`), `BOLUMLER`
- `js/rapor.js` **WhatsApp ciro mesajı üretici** (`mesajUret`). Biçim kullanıcının mevcut mesajıyla birebir aynı olmalı: `*kalın*`, satır başı boşluklu kategori satırları, `Satış: … | Ciro: … | Stok: …`, yüzdeler noktalı (`≈%95.24`), tutarlar `309.680₺`.
- `js/ciro.js` ciro ekranı · `js/kampanya.js` kampanyalar · `js/hatirlat.js` hatırlatıcılar · `js/notlar.js` notlar (klasörler: `db.klasorler`, not.`klasor`; arama yazılıyken tüm klasörlerde arar; sağ üstteki klasör simgesi seçim/taşıma modu)
- `js/qr.js` dış kütüphanesiz QR üretici (bayt modu, düzeltme M, sürüm 1–10; macOS CIDetector ile doğrulandı). QR afişi `tur: 'qr'` (`cizQr`): kendi şablonları `QR_KONSEPT` (Klasik, Siyah Bant, Kasa Kartı) `a.qrKonsept` / `ayar.sonQrKonsept` içinde; kampanya `konsept`/`sonKonsept` ile karışmaz. Ortak parçalar `qrKutu` (çerçeve, sessiz alan ≥4 modül), `qrAdimlar`, `magazaCip`, `qrAlt`, `rozetler` (kendi çizdiğimiz siyah-beyaz App Store / Google Play rozetleri; Apple/Google logoları taklit edilmez). `qrLink` doluysa Migros adımları ve rozetler gizlenir (serbest QR). Editörde "Yalnızca QR kod · PNG" (`qrPng`, beyaz zemin, ~1600 px) önceden hazırlanır. Kampanya afişleri bu değişikliklerden etkilenmemeli (piksel karşılaştırmasıyla doğrulanır).
- Tüm kampanya konseptlerinde ve ürün afişinde isteğe bağlı QR: `a.qrGoster` (editörde "QR kod ekle"), bağlantı `qrAdres(a)` (boşsa karşılama sayfası). `qrBlok` sağ altta QR + "MACRO ONLINE / Okutun, sipariş verin, mağazadan teslim alın."; yasal metin sol sütuna geçer (`altQr`). Fotoğraflıda fotoğrafın sağ altında beyaz kartta. Kapalıyken çizim eskisiyle piksel piksel aynı olmalı.
- Karşılama sayfası başlığı "Seçin. Hazırlayalım. Teslim alın."; mağaza çipinin altında küçük gri adres (`ADRES` eşlemesi, ya da `?a=`). Uygulamadaki seçeneğin adı "Tıkla Gel Al" olduğu için adımlarda bu ad kalır. Büyük harfe çevrilen yerlerde "Online" ONLINE yazılır (ONLİNE değil). QR `al/?m=<mağaza>` karşılama sayfasını açar (`al/index.html`): "Evet, uygulamayı aç" → https://www.macrocenter.com.tr/ (Migros uygulaması bu alan adını iOS ve Android'de açar), "Hayır, indir" → App Store id397585390 / Google Play com.inomera.sm, ardından Teslimat Yöntemi › Tıkla Gel Al › mağaza tarifi. Mağazanın önceden seçili geldiği resmi bağlantı yok; Migros dijital ekibinden alınırsa yalnızca `qrLink` değişir.
- Mağaza adı: `sablon.magaza` (varsayılan "Bornova Macrocenter"), Ayarlar › Genel. Grafik başlığında ve QR afişinde kullanılır. Grafikte başlıklar ölçülü (38–40px). Grafiğin sonu siyah kapanış bandı: solda ▲ MACROBUSINESS (büyük, beyaz) + "A WEB APPLICATION", sağda "FOUNDER" ve MUHAMMET ALİ CEYLAN, hepsi büyük harf ve WhatsApp sıkıştırmasında okunur boyutta (kullanıcının isteği).
- `js/grafik.js` ciro grafikleri (Ayarlar › Genel › Ciro grafikleri, `sablon.grafik`): tek PNG'de iki halka grafik (dikey düzen; küçük dilimler <%7 dışarı çizgiyle ad+yüzde; komşu dilimler koyu/açık sırayla ve düz/çizgi/nokta dokulu; öne çıkan ürün kendi adıyla yeşil; üstte mağaza adı, altta kurucu imzası). 1) net ciro: kategoriler + öne çıkan (yeşil vurgu) + Diğer (= net − kategoriler − öne çıkan). 2) kampanyalar, Milli Piyango, ek ciro, ürün takibi grupları, delist — kendi toplamı içinde. Önizlemede metnin altında; WhatsApp'a metinle birlikte DEĞİL, ayrı "Grafiği paylaş" düğmesiyle (dosya önceden hazırlanır).
- `js/afis.js` afiş ekranı (önizleme, konsept şeridi, PDF/JPG/PPT, paylaşım) · `js/pptx.js` PowerPoint çıktısı (arka plan resim + düzenlenebilir metin kutuları; `lib/pptxgen.bundle.js` ilk kullanımda yüklenir) · `js/foto.js` afiş fotoğrafları (IndexedDB, yedeğe dahil değil) · `js/afis_ciz.js` çizim: `TURLER` (1+1 hediye, X al Y öde, X al Y iade, 2. üründe %X, %X indirim, çarpılı fiyat, fiyat, serbest metin) + eski ürün afişi (`cizUrun`) · `js/pdf.js` canvas → PDF
- `js/kestirme.js` **hatırlatıcı**: iPhone Kestirmeler'deki "MacroBusiness Hatırlat" kestirmesini (eski "MacroBusiness" kopyalarıyla karışmasın diye yeni ad; ayarlar `kestirme2`, `kestirmeKuruldu2`) `shortcuts://run-shortcut` ile çalıştırır (JSON: baslik, zaman `YYYY-MM-DD HH:MM`, saat, not). Kestirme elle kurulmaz: hazır ve imzalı dosya `kestirme/MacroBusiness.shortcut`, `araclar/kestirme_uret.py` ile üretilir ve Mac'te `shortcuts sign --mode anyone` ile imzalanır. Telefona kurulum iCloud bağlantısıyla: https://www.icloud.com/shortcuts/6674e152fca444a4b33aa7155e451201 (Mac'te Kestirmeler › Paylaş › iCloud URL'sini Kopyala; kestirme değişirse yeni bağlantı alınıp `ICLOUD` güncellenir). Safari'den .shortcut dosyası iPhone'da kurulmuyor. Kestirme veri olmadan (▶) çalıştırılırsa açıklayıcı hata verir (NoInputBehavior ShowError). Anımsatıcılar'a zamanında uyaran öğe ekler. Saat alarmı (Alarm Oluştur) henüz yok: yeni eylem kimliği `com.apple.mobiletimer-framework.MobileTimerIntents.MTCreateAlarmIntent`, eski `is.workflow.actions.alarm.create` yalnızca eski sürüm kestirmelerde dönüştürülüyor; telefonda denenmeden eklenmemeli. Takvim (.ics) yöntemi çalışmadığı için kaldırıldı.
- `araclar/pptx_afis_uret.js` aynı tasarımın düzenlenebilir PowerPoint (A4) sürümünü üretir (pptxgenjs).
- `js/ayarlar.js` ciro şablonu ayarları + yedekleme

## Yetki (js/yetki.js)
- Uygulama girişsiz açılmaz; tam ekran giriş (Kullanıcı / Yönetici / Admin sekmeleri). Üstte mağaza adı çipi; altta mağaza künyesi (ad + adres, `yetki.js` › `ADRES`), kurucu imzası ve açılır "Yasal bilgi" (resmî ürün değildir, markalar sahiplerine aittir, veri yalnız cihazda). Bir cihazda bir kez giriş yeterli (oturum `macrobusiness.oturum`, kalıcı).
- Admin (kurucu, yerleşik): her şey + şablon ayarları, yedek, Admin Paneli'nde kişi ekleme/çıkarma. Yönetici: ciro girişi (şifreyle; şifresini admin belirler), şablon ayarı yok. Kullanıcı: yalnızca sicil; Kampanya, Hatırlat, Notlar, Afiş; Ciro kilit ekranı.
- `YERLESIK` hesaplar kodda yalnızca PBKDF2 özetiyle (tuz `macrobusiness|<sicil>`, 150000 tur, SHA-256). Düz şifre veya isim depoya yazılmaz. Kullanıcı özetlerin herkese açık depoda durmasını kabul etti (rapor aracı, gizli veri yok).
- Sunucu yok: admin'in eklediği kişiler o telefonda (`macrobusiness.kisiler`) durur; başka telefona "davet kodu" (`MB-…`, base64 JSON: sicil, rol, yönetici için kısaltılmış özet) ile taşınır — giriş ekranında "Davet kodum var". Çıkarma yalnız o telefonda geçerlidir. Bu gerçek güvenlik değil, kullanım yetkisidir.
- Kampanya karnesi (`js/karne.js`, yalnız ciro yetkilisi): kampanya düzenleme sayfasından; tarih aralığındaki raporlardan toplam ciro, etki, satış, en iyi gün, stok erimesi, günlük çubuklar, ürün bazında; PNG paylaşım. Çizim yardımcıları `grafik.js` › `cizim`, `kapanisBandi`.
- Notlarda sesle yazma (`js/dikte.js`, Web Speech API, tr-TR): "Sesle yaz" ve listede "Sesli not". Desteklenmezse klavye dikte tuşuna yönlendirir.

- Kişi bazlı yetkiler: `YETKI` (ciro, sablon, kampanya, hatirlat, notlar, afis); rol varsayılanı `VARSAYILAN`, admin panelinde kişi satırındaki anahtar simgesiyle kişiye özel liste (`kisiler.y`; kırmızı nokta = özel). Davet kodu yetkileri harflerle taşır (`y:"ckhna"`); güncellemeyi kişi Panel › "Güncelleme kodu"na yapıştırır. Sekme erişimi `yetkili(yol)`, şablon dişlisi `sablonYetkisi()`.
- Ciro: her bölüm başlığında "Temizle" (yalnızca o günün o bölümünü siler, 6 sn "Geri al"); şablon ve diğer günler etkilenmez. Hiçbir zaman otomatik silme yok. Tarih elle seçilmediyse ekran her açılışta bugünün raporuna geçer (dünkü rapor Geçmiş'te durur).

## Hesaplar
- Gerçekleşen = net ÷ hedef. Ortalama sepet = net ÷ müşteri (otomatik; elle değiştirilebilir).
- Kampanya ciroya etki = kampanya cirosu ÷ net ciro.
- Ek ciro "toplam" kalemi (`ekCiro[].toplam`, varsayılan MacroStars): **ürün takibi gruplarına girilen cirolarının toplamıdır** (`takipToplam`). Ciro ekranında Ort. Sepet gibi otomatik/elle (`rapor.ekElle`); değer her yerde `ekDeger()` ile okunur. Grafikte MacroStars ayrı dilim değildir: ürün takibi grupları dilimdir, dışlarında ince kırmızı (#B5121B) yay ve dışarıda "MACROSTARS %x" etiketi; açıklamada kırmızı ▲ MACROSTARS · ÜRÜN TAKİBİ TOPLAMI başlıklı girintili grup. Elle yazılan toplam fazlaysa fark "(diğer)" dilimi olur. Açıklamadaki her satırın altında yüzde çubuğu var.
- Kampanyaya ürün eklenebilir (`urunler`: ad, birim AD/KG, stok). Ürün yoksa kampanya tek satırdır: `Satış: 6 AD  |  Ciro: 640₺  |  Stok: 9 AD`. Ürün varsa kampanya cirosu ürün cirolarının toplamıdır ve her ürün ` *Ad*` + satır olarak yazılır.
- Satış adedi = girilen satış (AD ürünler) ya da kampanya cirosu ÷ birim fiyat. Sepet başına ürün = adet ÷ müşteri (oran olarak %).
- Kampanyalar mesajda öne çıkan üründen (Balık) sonra gelir; sıra Ayarlar'dan değişir.

## Tasarım
- Macrocenter formatı: siyah #0F0F0F & beyaz, gri #505050, açık gri #C7C8CB. Kahverengi/altın yok.
- Başlıklar Helvetica Neue Condensed Bold büyük harf; etiketler küçük, aralıklı. Sezon aksanı yalnızca küçük dokunuş (çam yeşili #164230, kırmızı yıldız #B5121B).
- Alt marka adları Türkçe büyütülmez (MACROPICKS, İ değil). Logolar `img/` içinde; yeniden çizme.
- Geçişler yumuşak (`--egri`), alt sayfalar (sheet) aşağıdan açılır.
- Kampanya afişi: üstte logo + tarih aralığı + çizgi, ortada etiket çipleri (alt marka siyah, seçilen etiketler — `a.etiketler` dizisi, birden fazla, sığmazsa 2 satır — çerçeveli, Money kırmızı), büyük ortalanmış ürün adı, siyah panelde vurucu kampanya metni (en büyük öğe), sade İngilizce satır, altta otomatik koşul metni. Money logosu taklit edilmez; yalnız "MONEY'E ÖZEL" yazılı kırmızı çip.
- iPhone paylaşımı: `navigator.share` dokunuş anında çağrılmalı; bu yüzden afiş dosyaları önceden (`hazirla`) üretilir.

## Test
`python3 -m http.server` ile aç, 375×812 mobil görünümde kontrol et. Mesaj biçimini değiştirirsen örnek mesajla karşılaştır (`node test/rapor_test.mjs`; testteki sayılar uydurmadır).

## Sıradaki işler
- Kullanıcının PowerPoint afiş taslakları → `js/afis.js` içinde yeni şablonlar (`SABLON`).
- İstenirse geçmiş raporlardan CSV/Excel dışa aktarma, haftalık özet.

## Yasal metin (afiş, otomatik)
- Aynı ay: "Kampanya 09-12 Aralık tarihleri arasında Macrocenter mağazalarında yapacağınız alışverişlerinizde geçerlidir. Stoklarla sınırlıdır."
- Farklı ay: "Kampanya 09 Aralık - 03 Ocak tarihleri arasında …". Günler iki haneli (09).
- Macro Online (alt marka veya "online" içeren etiket): "… Macro Online üzerinden yapacağınız sanal market alışverişlerinizde geçerlidir …"
- Money: yer ifadesinden sonra "Money kart ile" eklenir. Tek tarih: "tarihinden itibaren" / "tarihine kadar".
- Etiket yazımı: "Sadece Macrocenter'da" gibi ekli ve doğru yazılır.

## Afiş konseptleri (`KONSEPT`, `a.konsept`)
- Sıra: Klasik, Etiket, Mühür, Galeri, Editoryal (kod adı `dergi`), Çerçeve, Askılı Etiket, Fotoğraflı, Yılbaşı.
- **Etiket** (`kEtiket`, önerilen): raf etiketi mantığı. Üstte siyah kanca paneli; altında kırmızı kazanç etiketi (`kartIcerik`: 100 ₺ altı % / üstü ₺ — "100 kuralı"; 1+1 yüzdeye çevrilmez, "TANESİ BİZDEN"/"TANESİ x ₺"), X al Y iade'de kırmızı etiket yerine 3 adım (`iadeAdimlari`: ürünleri alın › Money kartınızı okutun › bedel Money kartınıza yüklenir; iade afişleri yeni konseptlerde kendiliğinden Money'e özel). Etiket kutusu: siyah bar (alt marka/çipler; kategori adlarında "KAMPANYA KAPSAMI"), ürün + gramaj + birim fiyat (`birimFiyat`, "6 x 200 ml" çarpanı dahil), fiyat sütunu (`fiyatBlok`, kuruş küçük, çizili eski fiyat), isteğe bağlı QR, alt bilgi bandı (`kosulBandi`, `a.kosullar` en fazla 3, hazır liste `KOSUL_ONERI`). Altta gün gün takvim ve kırmızı ▲ SON GÜN (`takvim`; tarih yoksa şerit kapanır). Kampanya matematiği `hesap(a)`; hediye/X al Y öde/iade/2. ürün/% türlerinde isteğe bağlı `a.rafFiyat` tane fiyatını ve ₺ kazancı açar. `a.kartMetin` kırmızı etiketin metnini elle değiştirir.
- **Mühür** (`kMuhur`): zeminde tabanı sayfaya oturan açık gri ▲, ortada siyah mühür dairesi. **Galeri** (`kGaleri`): bol beyaz alan, ince harf aralıklı ürün adı, alta kadar uzanan çift çizgili plaket. **Editoryal** (`kDergi`): üst %54 kenardan kenara siyah blok (beyaz logo, dikey "KAMPANYA ▲ MACROCENTER"), altta sola yaslı dergi düzeni. Dördü de yılbaşı rozetini (`a.sezon`) destekler; `panelIcerik`'e `eskiSigdir: true` verir (Klasik'te kapalı, piksel aynı kalır).
- Bölge sunumu kataloğu: `araclar/katalog.html` afişleri `araclar/svg_ctx.js` (canvas → SVG) ile vektör çizer; Chrome headless `--print-to-pdf` ile 10 sayfalık PDF basılır (komut dosyanın başında).
- Klasik (ilk tasarım; konsepti olmayan kayıtlı afişler böyle çizilir, piksel piksel aynı kalmalı), Çerçeve (çift ince çerçeve, ▲ KAMPANYA, panelde üçgen çentik), Askılı Etiket (gri zemin, asılı etiket, çapraz Money şeridi, kelime siyah kutuda), Fotoğraflı (üstte foto, altta siyah bant: solda vurgu, sağda kelime + ürün), Yılbaşı (Klasik düzen, çam yeşili panel, yıldızlar, çam bandı, otomatik "YILBAŞINA ÖZEL" çipi).
- Siyah zeminli "ters" konsept kullanıcı tarafından istenmedi; ekleme.
- Ortak parçalar: `baslik`, `cipSatirlari`, `urunAdi`, `panelIcerik`, `yasal`. Yeni konsept bunlarla kurulur.
- Seçilen konsept yeni afişlerde varsayılan olur (`ayar.sonKonsept`). Editörde canlı küçük önizlemeler, önizlemede sağa-sola kaydırma ve kayarak geçiş var.
- PowerPoint: `ciz(a, canvas, olcek, kayit)` kayıt modunda metinleri çizmez, `kayit` dizisine yazar. Metin çizen her yeni yardımcı `kayitEkle` desteklemeli (yaz/aralikli/ortala/aralikliOrta/aralikliSag zaten destekliyor).

## v16 özellikleri (13 bekleyen madde yapıldı; alt 5 sekme değişmedi)
- Kampanya › **Metinden kur** (`js/kampanya_metin.js`, `js/ayikla.js`): iPhone "Metni Tara" / yapıştır → `ayikla()` maddelere ayırır (fiyat, çarpılı, %, 2. üründe %, X al Y öde/iade, 1+1, tarih aralığı). Sonuç düzenlenebilir; `listeMetni()` WhatsApp için alt alta liste. "Afişe gönder": kampanyayı kaydeder, `kampanyaAfisleri()` ile madde başına taslak afiş açar, `MB.git('afis', {toplu, kampanya})`. Kampanya `maddeler` alanını tutar.
- Afiş: **Duyuru** türü (`cizDuyuru`, `DUYURU_SABLON` envanter/erken/geç/saatler/tadilat/genel, konsept klasik/siyah, boyut A4/A3/A5/HIKAYE/EKRAN). **Afiş arşivi**: küçük resim, arama (>5), kopya, seçim modu → `topluBaski` (A4 / 2'li A5 / 4'lü A6, çok sayfalı PDF, `jpeglerPdf`).
- Hatırlat: **Bugün** kartı (kampanya başlangıç/bitiş görevleri `ayar.kampGorev`, bugünkü/geciken hatırlatıcı, müşteri, belge, yedek). Segment: Yaklaşan / Müşteri (`js/musteri.js`) / Belgeler (`js/belge.js`) / Biten.
- Ciro: göndermeden önce **boş alan kontrolü** (`gonderKontrol`), haftalık **yedek şeridi** (`yedekGun`, `yedekPaylas`, `ayar.yedekErtele`).
- Notlar: **tikli liste** (`n.tur='liste'`, `n.maddeler`), **şablon** (`db().notSablonlari`), **fotoğraf** (`n.fotolar`, IndexedDB). **Tutanak** (`js/tutanak.js`) v19'da kullanıcı isteğiyle menüden kaldırıldı; eski tutanak notları hâlâ açılır. Kullanıcı isterse yeniden eklenir.
- Müşteri ad/telefonu yalnızca cihazda; yasal metin buna göre güncellendi. Yedek ~1 MB/yıl; fotoğraflar yedeğe dahil değil.

## Aylık bütçe (v17, `js/butce.js`)
- Yalnızca yönetici/admin (`butceYetkisi`). Ciro başlığındaki hedef simgesi → yıl/ay arşivi (`butceEkrani`) → ay (`ayEkrani`).
- Bütçe tablosu "Metni Tara" ile metne çevrilir; `butceAyikla(metin, y, a)` satır satır (tarih + tutar) ya da sütun sütun (toplamı tablodaki toplamla tutan N'li pencere) okur. Yalnızca Tarih ve Bütçe alınır.
- `db().butceler['YYYY-MM'] = { gun: [n|null…], toplamTablo, guncel }`. Ciro'da `gunlukButce(tarih)` varsa Hedef Ciro otomatik (`· bütçe`), `rapor.hedefElle` ile elle.
- Arşivde tutturma = ciro girilmiş günlerin neti / aynı günlerin bütçesi. Bugün kartı eksik ayı hatırlatır (`eksikButce`). "Paylaş" metni yeniden okunabilir biçimdedir.
- Gerçek bütçe rakamları repoya konmaz; yalnızca kullanıcının cihazında durur.

## v19
- Afiş arşivi **klasörleri**: `db().afisKlasorler` [{id, ad}], afiş `klasor`. Şerit: Tümü / klasörler / Klasörsüz / ••• (ad değiştir, sil) / + Klasör. Klasör seçiliyken açılan yeni afiş o klasöre kaydedilir. Kampanyadan gelen taslaklarda "Klasöre topla".
- Seçim modu (sağ üst): hızlı seçim (Görünenlerin hepsi, Bugün hazırlananlar, temizle) ve alt bar: Taşı · Bas · **Paylaş**. `topluPaylas`: ayrı PDF'ler / ayrı JPG'ler / tek PDF (`ayar.topluPaylasBicim`), tek `navigator.share` ile Mail/Outlook/WhatsApp. Hazırlık uzun sürerse iPhone dokunuşu eskir: `navigator.userActivation.isActive` değilse düğme "Paylaş · N dosya" olur, kullanıcı bir kez daha dokunur (toplu baskı da aynı).
- Giriş: hatalı sicilde form artık kaybolmaz (sallama animasyonu açılış animasyonunun dolgusunu siliyordu; `.hazir` sınıfı). Kayıtsız sicilde "Erişim iste" (paylaşım metni: sicil, mağaza, rol) ve "Kodu yapıştır". Başka rolde kayıtlı sicil doğru sekmeye yönlendirilir.

## v20 (önce /deneme/ adresinde denendi; v19 yedeği `v19-yedek` etiketi)
- **Ana sayfa** (`js/ana.js`, yol `ana`, alt sekme değil): sol üstteki logo (`#ust-logo`) açar. Kaydırmaya bağlı anlatım (`[data-ilerle]` bölümlerine `--p` 0…1): kendini çizen mağaza cephesi, ortadan açılan siyah "BUGÜN" kapıları (kırmızı ek yeri), arkasında farkındalık cümlesi ve kartlar (yetkiye göre ciro/kampanya/bekleyen iş/afiş/not, sayılar sayarak gelir), "Nereye gidiyoruz?" menüsü, kullanım kılavuzu şeridi, kurucu imzası. `prefers-reduced-motion`'da animasyonsuz.
- **Araç kutusu** (`js/arac.js`): sağ kenarda sürüklenebilir siyah "ARAÇLAR" çıkıntısı (yeri `macrobusiness.aracKonum`), sağdan açılan çekmece. Hesap makinesi: eval yok, kendi ayrıştırıcısı; `a ± b%` = a'nın %b'si eklenir/çıkar; son 20 hesap `macrobusiness.hesap`; Yapıştır (ifade ya da metindeki sayıları toplar), Kopyala, Oran (pay ÷ payda), son dokunulan `inputmode=decimal` alandan al / alana yaz (input+change olayı tetiklenir).
- **Kılavuz** (`js/kilavuz.js`): `KILAVUZ` bölüm bölüm (çizim, adımlar, ipucu); sayfa başlıklarına yuvarlak "?" (`bilgiDugmesi`, app.js'te her sayfaya otomatik).
- **Erişim / kayıt** (`js/kullanicilar.js`): kayıtsız sicilde "Erişim iste" formu (ad soyad, mağaza adı, kodu) → `https://wa.me/maceylannn?text=…` standart mesaj (+ panoya kopya). Mesajın sonunda `MBU-…` kayıt kodu. Admin Paneli › **Users**: mesajı yapıştır → mağaza adına göre klasörler, kişi düzenleme, rol (yönetici şifresiyle), "Onayla / Kodu gönder" (davet kodu). Kayıt bağlantısı `#kayit=<b64 {i,m,k,e,a}>` (süre 1/7/30 gün/süresiz): açan kişi formu doldurup doğrudan kullanıcı olur, sonra WhatsApp'tan bildirir. Sunucu yok: iptal başkalarının telefonunda anında geçmez; iptal edilen bağlantıdan gelen kayıtlar Users'ta onay bekler. Users/bağlantı/profil yalnız cihazda (`macrobusiness.users`, `.baglantilar`, `.profil`); gerçek kişi bilgisi repoya yazılmaz.

## v21 (deneme): cam damla karşılama
- Açılışta (giriş varsa) ve girişten sonra `ana` açılır. `js/damla.js`: kendi WebGL2 sahnemiz (kütüphane yok). Ekranın arkasında sabit tuval; 5 damla metaball olarak süzülür, birbirine karışır, parmağı izler, kaydırınca geride kalıp uzar. Arkadaki zemin: nokta ızgarası + üstte hero yazıları (DOM'daki `[data-ciz]` öğeleri tuvale aynı yerde çizilir; renk `data-renk`, zemin `data-zemin`; WebGL varken DOM yazısı şeffaf) + altta kayan kelime şeridi. Kategoriye dokununca `patla(x,y)` damlası ekranı kaplar, sonra sayfa (`data-gecis` ile yönlü view transition). WebGL2 yoksa sade DOM. Hareketi azalt açıksa durağan.
- `js/logo.js`: logo üç maskeli parça (macro · ▲ · center, `img/logo_siyah.png`); açılışta birleşir, her geçişte ▲ zıplar, ana sayfada ▲ kırmızı.
- Alt sekme çizgisi `--sol/--sag` ile sıvı gibi uzayıp toplanır (sekmeler aynı).

## v22 (deneme): tek cam dili
- `js/cam.js`: en üstte dokunulmaz WebGL2 katmanı (`.cam-katman`, z 22, `view-transition-name: cam`). Alt çubuğun ikon/yazıları bu katmanda iki renkte çizilir (DOM'dakiler şeffaf ama tıklanır); seçili sekmede cam mercek (yaylı, hızla uzar, içini büyütür), çubukta parmakla sürüklenir. Ana sayfada mercek kaybolur.
- Her geçiş `camGecis(x, y, ciz)`: View Transition, yeni sayfa dokunulan noktadan büyüyen daire (`clip-path`, `cubic-bezier(.7,0,.2,1)`), eski sayfa geri çekilir, katmanda aynı eğriyle camın dudağı (halka) çizilir. `git(yol, param, {x,y}, {anlik})`; kaynak yoksa gidilen sekme (ana için logo).
- Giriş ekranı: `damlaSahne` giriş ekranının içinde (`kap`, `kaydirma: el.scrollTop`), başlık tuvalde (`[data-ciz]` span'ler). Bu telefonda profil varsa "Tekrar hoş geldin, Ad." ve sicil dolu gelir; saat selamı ve tarih. Başarılı girişte ana sayfa altta hazırlanır, damla düğmeden büyüyüp ekranı kaplar, giriş ekranı erir.
- Mercek, `adim` içinde `dt` en çok 33 ms: yavaş cihazda zıplamaz, yavaşlar. `camOturt()` testte yayları bitirir.

## v23: geçiş düzeltmesi (kullanıcı şikâyeti: kasıyor, işkence gibi)
- Aynı sekmede yeniden çizim (afiş kapanınca, liste yenilenince `MB.git(aynı)`) efektsiz: view transition yok, `.giris` yok, `.gorunum.sessiz` çocuk animasyonlarını kapatır, kaydırma yerinde kalır.
- `camGecis(x, y, ciz, yon)`: yalnız opacity + transform. Sekmeden sekmeye yöne göre 28px kayma + solma (eski 160 ms, yeni 300 ms, gecikme 70 ms); ana sayfa ile arasında dokunulan noktadan .94→1 büyüme. Daire maskesi, filtre ve halka kaldırıldı. Geçiş sürerken yenisi gelirse anında değişir.

## v24: Poşet kartı (`js/poset_ciz.js`, afiş türü `poset`)
- Kasada müşteri poşetine zımbalanan 85 mm genişlikte kart. Metinler kullanıcının: "Güzel keşifler,⏎kutlamaya değer.", gri "Yaklaşan kampanyalarımızı takviminize not edin.", kampanya satırları (ad + gri tarih, sağda kampanya, Money kırmızı), gri "Sizin için özenle seçtik, yine bekleriz.", solda logo, sağda mağaza + adres. Hepsi editörde düzenlenir.
- Kampanya satırları dinamik (`a.satirlar`; Ekle/sil, "Kampanyalardan doldur" = bitmemiş kampanyaların maddeleri, `maddeOzet`). Kart boyu satır sayısıyla uzar (`posetOlcu`; 3 satır = 55 mm). PDF: `posetYaprak` A4'e en verimli dizilim + kesim izleri (3 → 10 kart, 6 → 8, 10 → 6). JPG tek kart; PPT yok.
- İsteğe bağlı fotoğraf bandı (`a.foto`, foto.js, 23 mm, `fotoY`); fotoğraflıda yazılar küçülür. Hazır şablonlar `POSET_SABLON`: Yaklaşan kampanyalar, Yılbaşı hindisi (Bolca Poşetli Bütün/Yarım Hindi · kg, "Ortalama gramaj …": sağ metinde etiket gri, değer koyu). Künyede telefon (`a.telefon`, `POSET_TEL`). Not alanı (`ustNot`) başlığın altında gri.
- Dokular (`POSET_KONSEPT`, `a.posetKonsept`, `ayar.sonPosetKonsept`), son karar en başta: **Köşe motifi** (anahtar `duvar`; duvar kâğıdının aynısı "Arapça harf gibi" bulundu, yerine esinlenen rozet: içbükey yıldız, halka, 8 yaprak, küçük dörtgenler; merkezi kartın sağ üst köşesinde, çeyreği görünür; fotoğraflıda fotoğrafın altındaki köşede, %68), Yayın, Büyük ▲, Sade. v25'te Karo ve Duvar kâğıdı ▲ kullanıcı isteğiyle kaldırıldı ("berbat duruyor"); eski kayıtlarda bu dokular Duvar motifine döner. Logo 25 mm.

## v27: fotoğraf saklama düzeltmesi
- iPhone ana ekran uygulamasında IndexedDB'deki Blob'lar zamanla okunamaz oluyordu (WebKit hatası); poşet kartı fotoğrafı çıktıya girmiyordu. `foto.js` artık `{t, d: ArrayBuffer}` saklar; eski Blob kayıtları okunmaya çalışılır. Açılamayan fotoğrafta editör "yeniden seçin" uyarısı verir.

## v28: poşet kartında uzun kampanya adı
- Ad sığmazsa artık kesilmez/tarih silinmez: `satirDuzen` adı alt satırlara kaydırır (ilk satır sağdaki kampanya metnine kadar, sonrakiler tam genişlik), tarih son satıra sığmazsa kendi satırına iner. Her ek satır `SATIR_EK` 3,1 mm; `posetOlcu` → `duzen`, `listeH`; kart ve A4 dizilimi buna göre. Sağdaki kampanya metni (`sagDuzen`) `SAG_MAX` 40 mm'yi aşarsa alt satıra iner ("Ortalama gramaj …" gibi etiket+değerde etiket üstte, değer altta); hücre en uzun taraf kadar uzar, kısa taraf (kampanya metni ya da ad+tarih) hücrenin dikey ortasına gelir. Ad satırları kampanya metninin soluna kadar. Kısa adlı kartlar eskisiyle piksel aynı.

## v29: poşet kartı alt alta düzen ve geçen kampanyalar
- Tüm satırlar sığarsa yan yana (eskisiyle piksel aynı); bir satır bile sığmazsa kartın TÜM satırları (`satirDuzen` → `yan: false`) alt alta: üstte ad tam genişlikte, altında solda gri tarih, sağda kampanya metni (gerekirse birkaç satır, sağa yaslı). Tarih hiç kaybolmaz. Ad ve kampanya metninde Enter ile elle satır sonu (editörde kendiliğinden büyüyen textarea).
- Geçen kampanya (`gectiMi`): `s.gecti` elle verildiyse o, yoksa tarihteki son gün + ay adından (yıl dönümü düzeltmeli). Gri ve üstü çizili basılır, müşteri kaçırdığını görür. Editörde her satırda "Geçti" düğmesi (otomatik işaretlenir, dokununca elle).

## v30: Rehber — mail için doğru kişi (`deneme/js/rehber.js`, yol `rehber`)
- Ana sayfa menüsünden açılır (alt 5 sekme değişmedi); giriş yapan herkes görür. Sekmeler: Kime yazayım? · Kurum şeması · Veri.
- Kişi: ad, unvan, birim, bölge, üst (yönetici), e-posta, ek anahtar kelimeler. Seviye unvandan (`seviye`): Genel Müdür, GM Yardımcısı, Direktör = üst yönetim (kırmızı ▲, doğrudan mail riskli, öneriye girmez); Grup Müdürü siyah ◆.
- Arama (`ara`): her kelime kişinin kendi kelimelerinde ya da (üst yönetim dışı) üstlerinin birim/bölge/etiketinde geçmeli; kelime eklendikçe daralır. To = eşleşen alt ağaçların tepesi (üst yönetimse bir alta iner), CC = To'nun zinciri grup müdürüne kadar, üst yönetim ayrı kutuda. Konu etiketi `[Pazarlama · Sebze · Kuzey]` kopyalanır.
- Veri YALNIZCA cihazda (`macrobusiness.rehber`), yedeğe girmez. İçe alma: satır başına `Ad | Unvan | Birim | Bölge | Yöneticisi | e-posta | ek kelimeler` (sekme de olur). Depoya gerçek kişi/kurum bilgisi YAZILMAZ; örnek veri uydurmadır ("Örnek" adlı).
- Mail gönderme yok; uygulama yalnız kopyalar.

## v31: Ürünlü afiş (`deneme/js/vitrin.js`, `vitrin_ciz.js`, `mc_cek.js`, yol `vitrin`)
- Afiş ekranındaki "Ürünlü afiş" kutusundan açılır (yetki: afiş). Üstte siyah kampanya bandı (logo, tarih, büyük kampanya yazısı, kırmızı çip, başlık, açıklama, İngilizce satır), gri şerit (markalar otomatik), ürün kartları, yasal metin. Yazı tipi Roboto Condensed (`deneme/fonts`, OFL).
- Türler `VTUR`: 1+1 hediye, X al Y öde, X al Y iade, %X indirim, %X Money iade, 2. üründe %X, serbest. Büyük yazı, kart etiketi, çip, açıklama ve yasal metin türden gelir (`icerik`); hepsi elle değiştirilebilir. Açıklama ve başlıkta hazır metin açılır kutusu + elle yazma.
- Ürün sayısı 1, 2, 3, 6, 9, 12, 15 (`izgara`); eksik son satır ortalanır. Ürünler sıralanır, seçilir, İTHAL/YERLİ işaretlenir (`ithalMi`: kategori + yerli marka listesi), "İthaller önce".
- Site uygulamaya doğrudan veri vermiyor (CORS). Ürünler yer imi aracıyla gelir (`mc_cek.js` › `YER_IMI`): macrocenter.com.tr kampanya (`-l-<hex>` = shoppinglist-id), kategori (`-c-<hex>`) ya da arama sayfasında çalışır, görselleri küçültüp kırpar, `MBV1{…}` metnini panoya kopyalar; uygulamada "Panodan al". Kampanya adından tür, sayılar, tarih ve başlık önerisi (`kampanyaCoz`).
- Kayıtlar cihazda (`macrobusiness.vitrin`), görseller IndexedDB (`vt-<sku>`). Depoya ürün verisi konmaz.
- v32 (bilgisayar): 900 px üstünde iki sütun (solda sabit önizleme + çıktı, sağda form; `.vt-genis`). `MBV1` metni sayfanın herhangi bir yerine yapıştırılınca alınır (`yapistirBagla`), ürünler görselden sürüklenerek sıralanır, fareli cihazda PDF/JPG paylaşım penceresi açmadan iner (`dosyaPaylas(..., dogrudan)`), yer imi kurulumu cihaza göre yazılır.
- v33: araç görselleri `cache: 'no-store'` ile okur (sayfada açılmış görselin CORS'suz önbellek kopyası yüzünden hepsi boş geliyordu; eski yer imi yeniden kurulmalı). Her yapıştırma `metinAl`'dan geçer: kampanya bağlantısı da kabul edilir (`baglantiAdi` → tür, tarih, başlık; ürün gelmez, `uyari` kutusu ne yapılacağını söyler). Yer imi kurulumu "Ürünleri al" bölümünün içinde, ürün yokken açık.
- v34: sw.js `cache: 'no-cache'` ile sorar; yeni sürüm 10 dakikalık HTTP önbelleğini beklemeden bir sonraki açılışta gelir.
- v35: araç metninde `s` (araç sürümü, şimdi 2); `s` yoksa ve görsel boşsa "yer iminiz eski" uyarısı çıkar. Yeniden yapıştırınca afişteki ürünlerin eksik görselleri tamamlanır.
- v36: MBV1 metni hangi sayfada yapıştırılırsa Ürünlü afiş açılır; başka kampanya yapıştırılınca eski afiş kaydedilip yenisi açılır (`urunNo`); hatalar `uyari` kutusunda yazar; koşulda "farklı ürünler birlikte" varsa `karisik` ("aynı üründen" yazılmaz); geniş köşe etiketi görsele binmez. Yer imi aracı değişmedi.
- v37: Ürünlü afiş: 3 tasarım (`tasarim`: duzen/satir/sari, `VTASARIM`), teklif satırları orantılı (`blokOlc`/`satirOlc`), çoklu çip (`cipler`, eski `cip` okunur), Money köşe etiketi iki hücre (`hucre`), otomatik kayıt (`sakla`), A3–A6, toplu PDF, PPT (`afisPptx(…, cizVitrin)`), QR, ek koşul, alt marka. Bağlantı yazılınca tarih kendiliğinden dolar, elle değiştirilebilir.
- v38: Ürünlü afişte marka satırı (`markaSatiri`): `markaSerit` (false = gizli), `markaDevam` ("ve daha fazlası"; boşsa alınan ürünlerde afişte yazmayan marka varsa açık), `markaKapsam` ('' / sadece / tum), `serit` elle marka listesi. Daha fazlası varsa açıklama ve yasal metin "listedeki" demez (`dahaVar`).
- v39: v30–v38 (Rehber, Ürünlü afiş, anında güncellenen sw) asıl uygulamaya taşındı; kök ile `deneme/` aynı koddur, yalnız `index.html` (rozet, başlık) ve `sw.js` (önbellek adı, activate süzgeci) farklıdır.
- v40: SKT takibi (`skt.js`, `skt_oku.js` zip + mesaj + tarih, `skt_depo.js` IndexedDB `macrobusiness-skt`, `skt_ciz.js` PDF 12/20/30). WhatsApp dışa aktarımı cihazda işlenir, fotoğraf ve mesaj asla depoya/internete konmaz. Kayıt kimliği = foto özeti + SKT (aynı foto farklı SKT ayrı kayıt); silinen kayıt işaretli kalır, yeniden aktarımda gelmez. Tarihi bulunmayan fotoğraf sessizce atılmaz, `yok` bölümünde durur. Test: `node test/skt_test.mjs`.
- v41: iPhone Türkçe biçimi `<….jpg eklendi>` tanınır, biçim tanınmazsa zip'teki dosya adı aranır, metinde geçmeyen fotoğraf tarihsizlere düşer. WhatsApp HD fotoğrafı iki kez koyduğu için küçük kopya elenir (`ikizBul`: aynı kişi, 2 dk, aynı oran, 16×16 iz farkı ≤ 3).
- v42: ciro mesajında kampanya başlığı kalın, boş satır, ayrıntılar (`_…_`) italik (kök + deneme). SKT: tarih okuma sağlamlaştı (miktar yanındaki tarih, ISO, yazım hatası, `EKLER`/`YANLIS_DEGIL`), her zip ayrı aktarılır, elle yazılan/silinen kayıt yeniden aktarımda korunur, medyasız mesaj ve video sayılıp söylenir, başkasının yazdığı tarih yalnız ipucudur, biten ay silinebilir. Kampanya cirosu bir kez yazılır (`ciroBaslikta`: tek üründe ürün satırında, yoksa başlıkta; formdaki `ciroBaslik` anahtarı elle değiştirir). SKT takibi v42 ile asıl uygulamada; kök ile `deneme/` yine aynı kod.
- v43: kampanya formundan ve metinden kurdan Ürünlü afişe geçiş (`vitrin.js` `kampanyadan`, kayıtta `kampanyaId`); afiş düğmeleri önce kampanyayı kaydeder; Ürünlü afiş listesinde afişi olmayan kampanyalar.
- v44 (yalnız deneme): Fotoğraftan oku (`tara.js` ekran, `tara_oku.js` Tesseract 7 `lib/ocr`, `tara_goruntu.js` temizlik, `tara_metin.js` saf ayıklama, `test/tara_test.mjs`). Okuma cihazda; numara iki kez okunur, tutmayan işaretlenir. Afiş sayfaları `vitrin.js` `sayfalardan` (`sayfa`, `sayfaSay`); bu afişlerde MB Ürün Al yalnız eşleşen ürünün görselini tamamlar. `lib/ocr` sw ön yüklemesine konmaz, ilk fotoğrafta iner.
- v45: Fotoğraftan oku köke alındı; kök ve deneme aynı kod. "Metinden kur" ayrıca duruyor.
