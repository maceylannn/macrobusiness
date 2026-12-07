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
const kamp = [{ id: 'k', ad: 'Çikolata', etki: true, metrik: 'ikisi', adetKaynak: 'fiyat', birimFiyat: 100, not: '2. ürün %50', notGoster: true }];
const r = {
  hedef: '200.000', net: '190000', musteri: '400', kat: { a: '12345', b: '50000' }, one: { f: { satis: '1,5', ciro: '1500', stok: '8,625' } },
  kamp: [{ id: 'k', ciro: '4000' }], piy: { p1: { adet: '4', stok: '20' }, p2: { adet: '1', stok: '5' } }, ek: { m: '1900' },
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
*Ciroya Etki %:* ≈%2.11
*Satış:* 40 Adet
*Sepet Başına Ürün:* 0,1 Adet
*Adet / Müşteri Oranı:* ≈%10.00
_2. ürün %50_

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
console.log('✓ Ciro mesajı biçimi doğru');
