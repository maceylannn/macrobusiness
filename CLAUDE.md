# MacroBusiness — Macrocenter mağaza asistanı (web uygulaması)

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
- `js/ciro.js` ciro ekranı · `js/kampanya.js` kampanyalar · `js/hatirlat.js` hatırlatıcılar · `js/notlar.js` notlar
- `js/afis.js` fiyat afişi (canvas çizimi) · `js/pdf.js` canvas → PDF · `js/ics.js` iPhone Takvimi alarmı
- `js/ayarlar.js` ciro şablonu ayarları + yedekleme

## Hesaplar
- Gerçekleşen = net ÷ hedef. Ortalama sepet = net ÷ müşteri (otomatik; elle değiştirilebilir).
- Kampanya ciroya etki = kampanya cirosu ÷ net ciro.
- Satış adedi = kampanya cirosu ÷ birim fiyat (ya da elle girilir). Sepet başına ürün = adet ÷ müşteri (oran olarak %).
- Kampanyalar mesajda öne çıkan üründen (Balık) sonra gelir; sıra Ayarlar'dan değişir.

## Tasarım
- Macrocenter formatı: siyah #0F0F0F & beyaz, gri #505050, açık gri #C7C8CB. Kahverengi/altın yok.
- Başlıklar Helvetica Neue Condensed Bold büyük harf; etiketler küçük, aralıklı. Sezon aksanı yalnızca küçük dokunuş (çam yeşili #164230, kırmızı yıldız #B5121B).
- Alt marka adları Türkçe büyütülmez (MACROPICKS, İ değil). Logolar `img/` içinde; yeniden çizme.
- Geçişler yumuşak (`--egri`), alt sayfalar (sheet) aşağıdan açılır.

## Test
`python3 -m http.server` ile aç, 375×812 mobil görünümde kontrol et. Mesaj biçimini değiştirirsen örnek mesajla karşılaştır (`node test/rapor_test.mjs`; testteki sayılar uydurmadır).

## Sıradaki işler
- Kullanıcının PowerPoint afiş taslakları → `js/afis.js` içinde yeni şablonlar (`SABLON`).
- İstenirse geçmiş raporlardan CSV/Excel dışa aktarma, haftalık özet.
