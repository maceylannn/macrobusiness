// SKT sohbet okuma testi (mesajlar uydurmadır). Çalıştır: node test/skt_test.mjs
import { tarihBul, mesajlar, eslestir } from '../js/skt_oku.js';
import assert from 'node:assert/strict';
const kasim = +new Date(2026, 10, 20, 10), aralik = +new Date(2026, 11, 23, 10), ocak = +new Date(2027, 0, 4, 10);
const T = [
  ['2 aralık', kasim, '2026-12-02'], ['2 Aralık', kasim, '2026-12-02'], ['2 ARALIK', kasim, '2026-12-02'], ['2 ARALIK 2026', kasim, '2026-12-02'], ['2aralık', kasim, '2026-12-02'], ['2 aralik', kasim, '2026-12-02'], ['2 ara', kasim, '2026-12-02'],
  ['02.12', kasim, '2026-12-02'], ['02.12.26', kasim, '2026-12-02'], ['02.12.2026', kasim, '2026-12-02'], ['02/12', kasim, '2026-12-02'], ['2-12', kasim, '2026-12-02'], ['0212', kasim, '2026-12-02'], ['02 12', kasim, '2026-12-02'], ['021226', kasim, '2026-12-02'], ['02122026', kasim, '2026-12-02'], ['02,12', kasim, '2026-12-02'], ['02.12.', kasim, '2026-12-02'],
  ['aralık', kasim, '2026-12'], ['Aralık ayı', kasim, '2026-12'], ['ARALIK 2026', kasim, '2026-12'], ['aralık 26', kasim, '2026-12'], ['aralık 2', kasim, '2026-12-02'], ['12/2026', kasim, '2026-12'], ['12/26', kasim, '2026-12'], ['12.26', kasim, '2026-12'], ['Aralık sonu', kasim, '2026-12'],
  ['2 ocak', aralik, '2027-01-02'], ['15 mart', aralik, '2027-03-15'], ['0103', aralik, '2027-03-01'], ['ocak', aralik, '2027-01'], ['28 aralık', ocak, '2026-12-28'], ['15 şubat', ocak, '2027-02-15'], ['SUBAT', ocak, '2027-02'], ['29.02', ocak, ''],
  ['skt 2 aralık 3 adet', kasim, '2026-12-02'], ['3 adet 02.12', kasim, '2026-12-02'], ['Yoğurt 1.5 kg 02.12', kasim, '2026-12-02'], ['1,5 lt süt 05.12.26', kasim, '2026-12-05'], ['500 gr 6 adet', kasim, ''], ['12.90 tl', kasim, ''], ['%20 indirim', kasim, ''],
  ['ÜRT: 01.10.26 SKT: 02.12.26', kasim, '2026-12-02'], ['8690504012345', kasim, ''], ['0532 123 45 67', kasim, ''], ['ara beni', kasim, ''], ['günaydın', kasim, ''], ['tamam 👍', kasim, ''], ['bunları kontrol edelim', kasim, ''], ['saat 10:30 da', kasim, ''],
  ['5-10 aralık', kasim, '2026-12-05 2026-12-10'], ['2 aralık, 5 ocak', kasim, '2026-12-02 2027-01-05'], ['02.12 ve 15.01', kasim, '2026-12-02 2027-01-15'], ["2 aralık'ta bitiyor", kasim, '2026-12-02'], ['Skt:02.12.2026', kasim, '2026-12-02'], ['mart', aralik, '2027-03'], ['2 aralıklar', kasim, '2026-12-02'], ['20.12.2027', kasim, '2027-12-20'],
  ['02.12.26 adet 3', kasim, '2026-12-02'], ['02.12 adet 5', kasim, '2026-12-02'], ['2/12 adet 3', kasim, '2026-12-02'], ['0212 adet 3', kasim, '2026-12-02'], ['02.12 x3', kasim, '2026-12-02'], ['15.12 kutu süt', kasim, '2026-12-15'], ['3x 02.12', kasim, '2026-12-02'], ['02.12.2026 6 adet', kasim, '2026-12-02'], ['aralık 5 adet', kasim, '2026-12'], ['2.5 kg', kasim, ''], ['1-2 gün', kasim, ''], ['3-4 tane var', kasim, ''],
  ['3 market', kasim, ''], ['2 marka', kasim, ''], ['3 kasap', kasim, ''], ['2 araba', kasim, ''], ['4 temiz', kasim, ''], ['2 kaşık', kasim, ''], ['Süt 3, 02.12', kasim, '2026-12-02'], ['10\n12', kasim, ''], ['02.12\n05.01', kasim, '2026-12-02 2027-01-05'],
  ['2026-12-02', kasim, '2026-12-02'], ['2026/12/02', kasim, '2026-12-02'], ['02.12.26-05.01.27', kasim, '2026-12-02 2027-01-05'], ['2 aralk', kasim, '2026-12-02'], ['2 arlık', kasim, '2026-12-02'], ['15 şubt', aralik, '2027-02-15'], ['5 ocka', aralik, '2027-01-05'], ['2 aralığa', kasim, '2026-12-02'], ['SKT 02 12 26', kasim, '2026-12-02'], ['stt 05.01.2027', kasim, '2027-01-05'], ['2 aralikta', kasim, '2026-12-02'], ['ocak ayının 5i', aralik, '2027-01-05'], ['5.ocak', aralik, '2027-01-05'],
];
let bozuk = 0;
for (const [y, t, b] of T) { const s = tarihBul(y, t).join(' '); if (s !== b) { bozuk++; console.log(`✗ "${y}" → "${s}" (beklenen "${b}")`); } }
const ios = `[20.11.2026 09:00:00] SKT Grubu: \u200eMesajlar uçtan uca şifrelidir.
\u200e[20.11.2026 09:35:39] Ayşe: 2 aralık \u200e<eklenen: 00000002-PHOTO-2026-11-20-09-35-39.jpg>
\u200e[20.11.2026 09:36:00] Mehmet: \u200e<eklenen: 00000003-PHOTO-2026-11-20-09-36-00.jpg>
[20.11.2026 09:36:20] Ayşe: tamamdır
[20.11.2026 09:36:30] Mehmet: 15 ocak
\u200e[20.11.2026 11:00:00] Mehmet: \u200e<eklenen: 00000006-PHOTO-2026-11-20-11-00-00.jpg>
[20.11.2026 12:00:00] Mehmet: 3 şubat
[20.11.2026 13:00:00] Ali: 5 aralık
\u200e[20.11.2026 13:00:10] Ali: \u200e<eklenen: 00000009-PHOTO-2026-11-20-13-00-10.jpg>
[20.11.2026 13:00:20] Ali: 7 aralık
\u200e[20.11.2026 13:00:30] Ali: \u200e<eklenen: 00000011-PHOTO-2026-11-20-13-00-30.jpg>
\u200e[20.11.2026 14:00:00] Ali: \u200e<eklenen: 00000012-VIDEO-2026-11-20-14-00-00.mp4>`;
const r = eslestir(mesajlar(ios)), oz = r.kayit.map(k => k.skt.join('+') + ':' + k.kaynak);
assert.deepEqual(oz, ['2026-12-02:yazi', '2027-01-15:mesaj', ':yok', '2026-12-05:mesaj', '2026-12-07:mesaj']); assert.equal(r.say.video, 1);
const and = `20.11.2026 09:35 - Ayşe: IMG-20261120-WA0001.jpg (dosya ekli)
02.12
20.11.2026 09:36 - Mehmet: IMG-20261120-WA0002.jpg (dosya ekli)
20.11.2026 09:36 - Mehmet: IMG-20261120-WA0003.jpg (dosya ekli)
20.11.2026 09:37 - Mehmet: 0212
20.11.2026 09:40 - Ayşe gruba katıldı`;
const q = eslestir(mesajlar(and)).kayit;
assert.deepEqual(q.map(k => k.skt.join() + ':' + k.kaynak), ['2026-12-02:yazi', '2026-12-02:mesaj', '2026-12-02:mesaj']); assert.equal(q[1].coklu, true); assert.equal(q[0].dosya, 'IMG-20261120-WA0001.jpg');
// iPhone Türkçe (Aralık 2026): <….jpg eklendi>; tanınmayan biçimde dosya adından; metinde hiç geçmeyen foto kaybolmaz
const tr = `\u200e[7.12.2026 18:04:48] Ayşe: 5 ocak \u200e<00000001-PHOTO-2026-12-07-18-04-48.jpg eklendi>
\u200e[7.12.2026 18:05:48] Ali: \u200e<00000002-PHOTO-2026-12-07-18-05-48.jpg eklendi>
[7.12.2026 18:06:00] Ali: @\u2068Veli\u2069 0601
[7.12.2026 19:00:00] Ali: 9 ocak bilinmeyen biçim 00000003-PHOTO-2026-12-07-19-00-00.jpg !`;
const adlar = ['00000001-PHOTO-2026-12-07-18-04-48.jpg', '00000002-PHOTO-2026-12-07-18-05-48.jpg', '00000003-PHOTO-2026-12-07-19-00-00.jpg', '00000004-PHOTO-2026-12-08-10-00-00.jpg', '_chat.txt'];
const u = eslestir(mesajlar(tr, new Set(adlar)), adlar);
assert.deepEqual(u.kayit.map(k => k.skt.join() + ':' + k.kaynak), ['2027-01-05:yazi', '2027-01-06:mesaj', '2027-01-09:yazi', ':yok']); assert.equal(u.say.sahipsiz, 1); assert.equal(new Date(u.kayit[3].ts).getDate(), 8);
// Medyasız mesaj sayılır; başkasının yazdığı tarih yalnız ipucudur
const z = eslestir(mesajlar(`[7.12.2026 18:00:00] Ali: \u200egörüntü dahil edilmedi
[7.12.2026 18:05:00] Ali: \u200e<00000002-PHOTO-2026-12-07-18-05-00.jpg eklendi>
[7.12.2026 18:06:00] Veli: 0601 yazıyor`));
assert.equal(z.say.eksik, 1); assert.equal(z.kayit[0].kaynak, 'yok'); assert.equal(z.kayit[0].ipucu, '2027-01-06');
assert.equal(bozuk, 0); console.log(`✓ SKT okuma doğru (${T.length} yazım)`);
