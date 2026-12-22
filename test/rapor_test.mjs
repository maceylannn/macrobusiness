// Ciro mesajı biçim testi (sayılar uydurmadır). Çalıştır: node test/rapor_test.mjs
import { mesajUret } from '../js/rapor.js';
import assert from 'node:assert/strict';

const s = {
  bolumler: ['ozet', 'gerceklesen', 'musteri', 'kategoriler', 'oneCikan', 'kampanyalar', 'piyango', 'ekCiro', 'urunTakip', 'delist', 'kapanis'], gizli: [],
  kategoriler: [{ id: 'a', ad: 'Meyve/Sebze' }, { id: 'b', ad: 'Alkol' }],
  oneCikan: [{ id: 'f', ad: 'Balık (Somon KG)', birim: 'KG', stok: true }],
  piyango: { baslik: 'Milli Piyango Bileti Satış Ciro', biletler: [{ id: 'p1', ad: 'Çeyrek Bilet', fiyat: 250 }, { id: 'p2', ad: 'Tam Bilet', fiyat: 1000 }] },
  ekCiro: [{ id: 'm', ad: 'MacroStars', etki: true }],
  urunGruplari: [{ id: 'g', ad: 'Kasap', urunler: [{ id: 'u', ad: 'Kuzu Gerdan KG', birim: 'KG', stok: false }] }],
  kapanis: 'Elinize sağlık, iyi akşamlar.', sepetOtomatik: true,
};
const kamp = [
  { id: 'k', ad: 'Çikolata', etki: true, metrik: 'ikisi', adetKaynak: 'fiyat', birimFiyat: 100, birim: 'AD', stokTakip: true, not: '2. ürün %50', notGoster: true },
  { id: 'k2', ad: 'Peynir', etki: true, metrik: 'ortalama', adetKaynak: 'satis', urunler: [{ id: 'a1', ad: 'Brie 200 g', birim: 'AD', stok: true }, { id: 'a2', ad: 'Parmesan KG', birim: 'KG', stok: false }] },
];
const r = {
  hedef: '200.000', net: '190000', musteri: '400', kat: { a: '12345', b: '50000' }, one: { f: { satis: '1,5', ciro: '1500', stok: '8,625' } },
  kamp: [{ id: 'k', ciro: '4000', satis: '38', stok: '9' }, { id: 'k2', urun: { a1: { satis: '6', ciro: '640', stok: '9' }, a2: { satis: '0,75', ciro: '900' } } }], piy: { p1: { adet: '4', stok: '20' }, p2: { adet: '1', stok: '5' } }, ek: { m: '1900' },
  urun: { u: { satis: '0,63', ciro: '554' } }, delist: { satisAdet: '2', satisTutar: '300', kalanAdet: '100', kalanTutar: '20000' },
};
const m = mesajUret(r, s, kamp);
const beklenen = `*Hedef Ciro:* 200.000₺
*Net Ciro:* 190.000₺

*Ciro Gerçekleşen:* ≈%95.00 (-%5.00)

*Müşteri Sayısı:* 400
*Ortalama Sepet Tutarı:* 475₺

 *Meyve/Sebze:* 12.345₺
 *Alkol:* 50.000₺
*Balık (Somon KG):*
Satış: 1,5 KG  |  Ciro: 1.500₺  |  Stok: 8,625 KG

*Çikolata Ciro:* 4.000₺

_Satış: 38 AD  |  Stok: 9 AD_
_Ciroya Etki %: ≈%2.11_
_Satış: 40 Adet_
_Sepet Başına Ürün: 0,1 Adet_
_Adet / Müşteri Oranı: ≈%10.00_
_2. ürün %50_

*Peynir Ciro:* 1.540₺

_Ciroya Etki %: ≈%0.81_
_Sepet Başına Ürün: 0,015 Adet_

 *Brie 200 g*
Satış: 6 AD  |  Ciro: 640₺  |  Stok: 9 AD

 *Parmesan KG*
Satış: 0,75 KG  |  Ciro: 900₺

*Milli Piyango Bileti Satış Ciro:* 2.000₺
 *Çeyrek Bilet:*
Satış: 4 Adet  |  Ciro: 1.000₺  |  Stok: 20 Adet

 *Tam Bilet:*
Satış: 1 Adet  |  Ciro: 1.000₺  |  Stok: 5 Adet

*MacroStars Ciro:* 1.900₺
*Ciroya Etki %:* ≈%1.00

*Kasap*
 *Kuzu Gerdan KG*
Satış: 0,63 KG  |  Ciro: 554₺

*Delist Ürün Satış:* 2 Adet, 300₺
*Kalan Delist Stok:* 100 Adet, 20.000₺

Elinize sağlık, iyi akşamlar.`;
assert.equal(m, beklenen);
// Aynı ciro iki kez yazılmaz
const tk = (ek, u = 1) => mesajUret({ net: 1000, musteri: 10, kamp: [{ id: 'k', ciro: 50, satis: 2, urun: { a: { satis: 2, ciro: 50 }, b: { satis: 1, ciro: 30 } } }] }, { bolumler: ['kampanyalar'], urunGruplari: [], ekCiro: [] }, [{ id: 'k', ad: 'Kampanya', etki: false, urunler: [{ id: 'a', ad: 'A' }, { id: 'b', ad: 'B' }].slice(0, u), ...ek }]);
assert.equal(tk({}), '*Kampanya*\n\n *A*\nSatış: 2 AD  |  Ciro: 50₺');
assert.equal(tk({ ciroBaslik: true }), '*Kampanya Ciro:* 50₺\n\n *A*\nSatış: 2 AD');
assert.equal(tk({}, 0), '*Kampanya Ciro:* 50₺\n\n_Satış: 2 AD_');
assert.equal(tk({ ciroBaslik: false }, 0), '*Kampanya*\n\n_Satış: 2 AD  |  Ciro: 50₺_');
assert.equal(tk({}, 2), '*Kampanya Ciro:* 80₺\n\n *A*\nSatış: 2 AD  |  Ciro: 50₺\n\n *B*\nSatış: 1 AD  |  Ciro: 30₺');
assert.ok(!tk({ ciroBaslik: false }, 2).includes('80₺'));
console.log('✓ Ciro mesajı biçimi doğru');
