import { tarayiCoz, urunSatiri, tarihler, satirKur, sayfalaraBol } from '../deneme/js/tara_metin.js';
import assert from 'node:assert/strict';
const B = new Date('2026-12-23T12:00');
const c = m => tarayiCoz(m, new Map(), B);
let r = c('İthal Peynirlerde 1+1\n24.12.2026 - 31.12.2026\nÜrün No Ürün Adı\n10012345 PRESIDENT CHEDDAR 220 G\n1OO12346 Parmesan 200 G\n3 10012347 | Gouda 150 G |');
assert.deepEqual([r.ad, r.bas, r.bit], ['İthal Peynirlerde 1+1', '2026-12-24', '2026-12-31']);
assert.deepEqual(r.urunler.map(u => [u.no, u.ad]), [['10012345', 'PRESIDENT CHEDDAR 220 G'], ['10012346', 'Parmesan 200 G'], ['10012347', 'Gouda 150 G']]);
assert.deepEqual(r.urunler.map(u => u.neden.length), [0, 1, 0]);
// tarih yazımları
for (const [t, y] of [['24-31 Aralık', ['2026-12-24', '2026-12-31']], ['28 Aralık - 3 Ocak', ['2026-12-28', '2027-01-03']], ['5-12 Ocak', ['2027-01-05', '2027-01-12']], ['24 Aralık 2026 – 5 Ocak 2027', ['2026-12-24', '2027-01-05']],
  ['24.12.2026-31.12.2026', ['2026-12-24', '2026-12-31']], ['24.12 - 31.12', ['2026-12-24', '2026-12-31']], ['24/12/26 – 31/12/26', ['2026-12-24', '2026-12-31']], ['24 . 12 . 2026 - 31 . 12 . 2026', ['2026-12-24', '2026-12-31']], ['24Aralık', ['2026-12-24']], ['31.02.2027', []]]) assert.deepEqual(tarihler(t, B), y, t);
// ad önce numara sonra, fiyat, barkod, gramaj numara sanılmaz
assert.deepEqual(urunSatiri('Lindt Excellence %70 100 G 10012345'), { no: '10012345', ad: 'Lindt Excellence %70 100 G', fiyat: '', duzeltildi: false });
assert.deepEqual(urunSatiri('8690504012345 Zeytinyağı 1 L 1.299,95 ₺'), { no: '8690504012345', ad: 'Zeytinyağı 1 L', fiyat: 1299.95, duzeltildi: false });
assert.equal(urunSatiri('Kahve 1000 G'), null); assert.equal(urunSatiri('BOSSO SOLO Sos 12x250 G'), null);
// aykırı uzunluk, tekrar, eksik numara
r = c('A\n10000001 Bir\n10000002 İki\n10000003 Üç\n1000004 Dört\n10000001 Beş');
assert.match(r.urunler[3].neden.join(), /7 haneli/); assert.match(r.urunler[0].neden.join(), /iki kez/);
// numarasız liste ve numarasız satır
r = c('Çikolatalar\n24-31 Aralık\nMilka 100 G\nLindt 100 G'); assert.deepEqual(r.urunler.map(u => u.ad), ['Milka 100 G', 'Lindt 100 G']); assert.equal(r.urunler[0].neden.length, 0);
r = c('X Kampanyası\n10000001 Bir\nStoklarla sınırlıdır'); assert.deepEqual(r.atlanan, ['Stoklarla sınırlıdır']); assert.equal(r.urunler.length, 1);
assert.deepEqual(c('').urunler, []);
// ikinci okuma tutmazsa işaretlenir
assert.match(tarayiCoz('10000001 Bir', new Map([['10000001 Bir', { no: 95, ad: 95, no2: '10000007' }]]), B).urunler[0].neden.join(), /10000007/);
// ayrı sütun blokları aynı satırda birleşir; alta taşan ad eklenir
const k = (t, x, y, w = 80) => ({ t, g: 95, x0: x, y0: y, x1: x + w, y1: y + 20 });
let s = satirKur([[k('10000001', 0, 0)], [k('10000002', 0, 60)], [k('Birinci', 200, 1)], [k('İkinci', 200, 61), k('uzun', 290, 61)], [k('devamı', 200, 88)], [k('10000003', 0, 120), k('Üçüncü', 200, 120)]].map(x => ({ kelimeler: x, egim: 0 })));
assert.deepEqual(s.map(x => x.metin), ['10000001 Birinci', '10000002 İkinci uzun devamı', '10000003 Üçüncü']); assert.equal(s[1].birlesti, true);
const u = Array.from({ length: 20 }, () => ({})); sayfalaraBol(u, 9); assert.deepEqual([u[8].s, u[9].s, u[19].s], [0, 1, 2]);
// numarası bozuk satır listeden düşmez; arada kalan numarasız satır işaretli durur; % önerisi
r = c('A Kampanya\n27685595 Bir\n2768bb95 Pınar Taze Kaşar 220 G\nNumarasız Ürün 100 G\n27685597 ÇİKOLATA 470 250 G\nStoklarla sınırlıdır');
assert.deepEqual(r.urunler.map(u => [u.no, u.neden.length > 0]), [['27685595', false], ['27686695', true], ['', true], ['27685597', true]]); assert.equal(r.urunler[3].ad2, 'ÇİKOLATA %70 250 G'); assert.deepEqual(r.atlanan, ['Stoklarla sınırlıdır']);
assert.equal(urunSatiri('Milka 12X250G'), null); assert.equal(urunSatiri('Gofret 24X1000G'), null);
// başlıkta 1+1 ve % okuma hatası
for (const [a, b] of [['Peynirlerde 141 Hediye', 'Peynirlerde 1+1 Hediye'], ['Peynirlerde 1+1 Hediye', 'Peynirlerde 1+1 Hediye'], ['Kahvelerde 420 indirim', 'Kahvelerde %20 indirim'], ['Kahvelerde 9625 İndirim', 'Kahvelerde %25 İndirim'], ['PEYNİRLERDE 141 HEDİYE', 'PEYNİRLERDE 1+1 HEDİYE'], ['KAHVELERDE 420 İNDİRİM', 'KAHVELERDE %20 İNDİRİM'], ['Kahvelerde %50 indirim', 'Kahvelerde %50 indirim'], ['3 al 2 öde Çaylar', '3 al 2 öde Çaylar']]) assert.equal(c(a + '\n10000001 Bir').ad, b);
console.log('✓ Fotoğraf yazısı ayıklama doğru');
