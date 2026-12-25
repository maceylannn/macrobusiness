// Veri deposu: tüm veriler yalnızca bu cihazda (localStorage) tutulur.
import { id, bildir } from './util.js';

const ANAHTAR = 'macrobusiness.v1';

/** Ciro mesajının bölümleri. Sırası Ayarlar > Ciro Şablonu'ndan değiştirilebilir. */
export const BOLUMLER = {
  ozet: 'Hedef & Net Ciro',
  gerceklesen: 'Ciro Gerçekleşen',
  musteri: 'Müşteri & Sepet',
  kategoriler: 'Kategoriler',
  oneCikan: 'Öne Çıkan Ürün (Balık)',
  kampanyalar: 'Kampanyalar',
  piyango: 'Milli Piyango',
  ekCiro: 'Ek Ciro Kalemleri (MacroStars)',
  urunTakip: 'Ürün Takibi',
  delist: 'Delist',
  kapanis: 'Kapanış Mesajı',
};

function varsayilan() {
  const u = (ad, birim = 'KG', stok = true) => ({ id: id(), ad, birim, stok });
  return {
    surum: 1,
    sablon: {
      bolumler: Object.keys(BOLUMLER),
      kategoriler: ['Meyve/Sebze', 'Şarküteri', 'Meze', 'Beyaz Et', 'Kırmızı Et', 'M Fırın', 'Alkol'].map(ad => ({ id: id(), ad })),
      oneCikan: [u('Balık (Leroy Somon Dilim KG/ Fileto KG)')],
      piyango: {
        baslik: 'Milli Piyango Bileti Satış Ciro',
        biletler: [['Çeyrek Bilet', 250], ['Yarım Bilet', 500], ['Tam Bilet', 1000]].map(([ad, fiyat]) => ({ id: id(), ad, fiyat })),
      },
      ekCiro: [{ id: id(), ad: 'MacroStars', etki: true, toplam: true }],
      urunGruplari: [
        { id: id(), ad: 'Şarküteri', urunler: [u('Şente İsli Çerkez KG')] },
        { id: id(), ad: 'Meyve/Sebze', urunler: [u('Ananas Gold Ad.', 'AD')] },
        { id: id(), ad: 'Kasap', urunler: [u('Kuzu Gerdan Trakya Kıvırcık KG', 'KG', false), u('Dana Stragonofluk Et KG', 'KG', false)] },
        { id: id(), ad: 'Meze', urunler: [u('Homemade Yaban Mersinli Biscotti Ad.', 'AD')] },
      ],
      kapanis: 'Elinize sağlık, iyi akşamlar.',
      sepetOtomatik: true,
      stokTasi: true,
      grafik: true,
      magaza: 'Bornova Macrocenter',
    },
    kampanyalar: [],
    raporlar: {},
    hatirlaticilar: [],
    notlar: [],
    klasorler: [],
    afisler: [],
    musteriler: [],    // müşteriye geri dönüş listesi (yalnızca bu cihazda)
    belgeler: [],      // belge ve süre takibi
    notSablonlari: [], // tikli liste / not şablonları
    ayar: {},
  };
}

let veri;
export function yukle() {
  const ham = localStorage.getItem(ANAHTAR);
  try { veri = JSON.parse(ham); } catch { veri = null; try { localStorage.setItem(ANAHTAR + '.bozuk', ham); } catch {} } // okunamayan kayıt silinmez, ayrı saklanır
  if (!veri || !veri.sablon) veri = varsayilan();
  // eksik alanları tamamla (yeni sürümler için)
  const v = varsayilan();
  for (const k of Object.keys(v)) if (veri[k] === undefined) veri[k] = v[k];
  for (const k of Object.keys(v.sablon)) if (veri.sablon[k] === undefined) veri.sablon[k] = v.sablon[k];
  for (const b of Object.keys(BOLUMLER)) if (!veri.sablon.bolumler.includes(b)) veri.sablon.bolumler.push(b);
  if (!veri.sablon.ekToplamV) { // MacroStars, altındaki ek ciro kalemlerinin toplamıdır (bir kez işaretlenir; Ayarlar'dan değişir)
    const ek = veri.sablon.ekCiro || [];
    const m = ek.find(e => /macro\s*stars/i.test(e.ad || ''));
    if (m && !ek.some(e => e.toplam)) m.toplam = true;
    veri.sablon.ekToplamV = 1;
  }
  return veri;
}
export const db = () => veri;

let zaman;
export function kaydet(hemen = false) {
  clearTimeout(zaman);
  const yaz = () => { try { localStorage.setItem(ANAHTAR, JSON.stringify(veri)); } catch (e) { console.error(e); bildir('Telefonda yer kalmadı · son değişiklik kaydedilemedi'); } };
  if (hemen) yaz(); else zaman = setTimeout(yaz, 250);
}
window.addEventListener('pagehide', () => kaydet(true));
document.addEventListener('visibilitychange', () => document.hidden && kaydet(true));

/** Yedeği paylaşır ve zamanını kaydeder (haftalık hatırlatma için) */
export async function yedekPaylas() {
  const { dosyaPaylas, bugun } = await import('./util.js');
  const oldu = await dosyaPaylas(yedekAl(), `MacroBusiness_yedek_${bugun()}.json`);
  if (oldu) { (veri.ayar ??= {}).sonYedek = Date.now(); kaydet(true); } // vazgeçilirse yedek alınmış sayılmaz
  return oldu;
}
/** Son yedekten bu yana geçen gün (hiç alınmadıysa ilk kullanımdan beri); veri azsa null */
export function yedekGun() {
  const v = veri; if (!v) return null;
  const doluluk = Object.keys(v.raporlar || {}).length + v.notlar.length + v.kampanyalar.length + v.afisler.length;
  if (doluluk < 3) return null;
  const son = v.ayar?.sonYedek || ((v.ayar ??= {}).ilkKullanim ??= Date.now());
  return Math.floor((Date.now() - son) / 864e5);
}
// Ayrı saklanan ürünlü afişler de yedeğe girer (görselleri telefonda kalır). Rehber bilerek girmez: kişi bilgisi dosyayla dolaşmasın.
const EK_ANAHTAR = ['macrobusiness.vitrin', 'macrobusiness.vitrin.tasarim'];
export function yedekAl() {
  const ek = Object.fromEntries(EK_ANAHTAR.map(k => [k, localStorage.getItem(k)]).filter(([, v]) => v !== null));
  return new Blob([JSON.stringify({ ...veri, ek }, null, 2)], { type: 'application/json' });
}
export function yedekYukle(metin) {
  const d = JSON.parse(metin);
  if (!d || !d.sablon) throw new Error('Geçersiz yedek dosyası');
  const ek = d.ek || {}; delete d.ek;
  for (const k of EK_ANAHTAR) if (typeof ek[k] === 'string') localStorage.setItem(k, ek[k]);
  veri = d; kaydet(true); yukle();
}
export function sifirla() { localStorage.removeItem(ANAHTAR); yukle(); kaydet(true); }

if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
