// Ciro mesajını WhatsApp biçiminde (*kalın*, _italik_) üretir. Saf fonksiyonlar.
import { para, miktar, yuzde, sayi } from './util.js';

const k = s => `*${String(s).trim()}*`;            // kalın
const i = s => `_${String(s).trim()}_`;            // italik
const n = v => sayi(v) ?? 0;

/** Kampanyanın ürün satırları (ürün eklenmemişse kampanyanın kendisi tek satırdır) */
/** "Toplam" ek ciro kalemi (ör. MacroStars): ürün takibindeki tüm cirolarının toplamıdır. Ürün takibi yoksa normal kalemdir. */
export function ekToplamKalem(s) {
  const t = (s.ekCiro || []).find(e => e.toplam);
  return t && (s.urunGruplari || []).some(g => g.urunler?.length) ? t : null;
}
/** Ürün takibi gruplarına girilen cirolarının toplamı */
export const takipToplam = (r, s) => (s.urunGruplari || []).reduce((a, g) => a + g.urunler.reduce((b, u) => b + n(r.urun?.[u.id]?.ciro), 0), 0);
/** Ek ciro kaleminin değeri: toplam kalem otomatikse ürün takibi cirolarının toplamı, elle ise girilen değer */
export function ekDeger(r, s, e) {
  const t = ekToplamKalem(s);
  if (t && e.id === t.id && !r.ekElle) return takipToplam(r, s);
  return n(r.ek?.[e.id]);
}

export function kampanyaUrunleri(kamp) {
  return kamp.urunler?.length ? kamp.urunler : null;
}

/** Kampanya hesapları: ciro, etki %, satış adedi, sepet başına ürün */
export function kampanyaHesap(kamp, giris, rapor) {
  const urunler = kampanyaUrunleri(kamp);
  let ciro, adet = null;
  if (urunler) {
    ciro = urunler.reduce((t, u) => t + n(giris?.urun?.[u.id]?.ciro), 0);
    const adetli = urunler.filter(u => (u.birim || 'AD') === 'AD');
    if (adetli.length) adet = adetli.reduce((t, u) => t + n(giris?.urun?.[u.id]?.satis), 0);
  } else {
    ciro = n(giris?.ciro);
    if ((kamp.birim || 'AD') === 'AD' && sayi(giris?.satis) !== null) adet = n(giris.satis);
  }
  if (kamp.adetKaynak === 'fiyat' && n(kamp.birimFiyat) > 0) adet = ciro / n(kamp.birimFiyat);
  const net = n(rapor.net), musteri = n(rapor.musteri);
  const etki = net > 0 ? (ciro / net) * 100 : null;
  const sepetBasina = adet !== null && musteri > 0 ? adet / musteri : null;
  return { ciro, adet, etki, sepetBasina, oran: sepetBasina !== null ? sepetBasina * 100 : null };
}

export function sepetHesap(rapor, sablon) {
  if (!sablon.sepetOtomatik || rapor.sepetElle) return n(rapor.sepet);
  return n(rapor.musteri) > 0 ? n(rapor.net) / n(rapor.musteri) : 0;
}

/** Kampanya cirosu başlıkta mı yazılsın? Elle seçilmediyse: tek ürün varsa ciro ürün satırındadır, başlığa yazılmaz */
export const ciroBaslikta = c => c.ciroBaslik ?? (c.urunler?.length !== 1);

export function urunSatiri(u, g, ciro = true) {
  const b = u.birim || 'AD';
  const p = [`Satış: ${miktar(n(g?.satis))} ${b}`]; if (ciro) p.push(`Ciro: ${para(n(g?.ciro))}`);
  if (u.stok) p.push(`Stok: ${miktar(n(g?.stok))} ${b}`);
  return p.join('  |  ');
}

export function mesajUret(rapor, sablon, kampanyalar) {
  const s = sablon, r = rapor;
  const bolum = {};

  bolum.ozet = () => `${k('Hedef Ciro:')} ${para(n(r.hedef))}\n${k('Net Ciro:')} ${para(n(r.net))}`;

  bolum.gerceklesen = () => {
    if (!(n(r.hedef) > 0)) return '';
    const p = (n(r.net) / n(r.hedef)) * 100, f = p - 100;
    return `${k('Ciro Gerçekleşen:')} ≈%${yuzde(p)} (${f >= 0 ? '+' : '-'}%${yuzde(Math.abs(f))})`;
  };

  bolum.musteri = () => `${k('Müşteri Sayısı:')} ${miktar(n(r.musteri))}\n${k('Ortalama Sepet Tutarı:')} ${para(sepetHesap(r, s))}`;

  bolum.kategoriler = () => s.kategoriler.map(c => ` ${k(c.ad + ':')} ${para(n(r.kat?.[c.id]))}`).join('\n');

  bolum.oneCikan = () => s.oneCikan.map(u => `${k(u.ad + ':')}\n${urunSatiri(u, r.one?.[u.id])}`).join('\n\n');

  bolum.kampanyalar = () => (r.kamp || []).map(g => {
    const c = kampanyalar.find(x => x.id === g.id);
    if (!c) return '';
    const h = kampanyaHesap(c, g, r);
    const urunler = kampanyaUrunleri(c);
    // Başlık kalın; boş satır; ayrıntılar satır satır italik. Aynı ciro iki kez yazılmaz: başlıktaysa tek satırda yoktur
    const bas = ciroBaslikta(c), tek = !urunler || urunler.length === 1;
    const sat = [];
    if (!urunler) sat.push(i(urunSatiri({ birim: c.birim || 'AD', stok: c.stokTakip }, g, !bas)));
    if (c.etki !== false && h.etki !== null) sat.push(i(`Ciroya Etki %: ≈%${yuzde(h.etki)}`));
    if (c.metrik && c.metrik !== 'yok' && h.adet !== null) {
      if (c.adetKaynak === 'fiyat') sat.push(i(`Satış: ${miktar(Math.round(h.adet * 100) / 100)} Adet`));
      if (h.sepetBasina !== null && (c.metrik === 'ortalama' || c.metrik === 'ikisi'))
        sat.push(i(`Sepet Başına Ürün: ${miktar(Math.round(h.sepetBasina * 1000) / 1000)} Adet`));
      if (h.oran !== null && (c.metrik === 'oran' || c.metrik === 'ikisi'))
        sat.push(i(`Adet / Müşteri Oranı: ≈%${yuzde(h.oran)}`));
    }
    let t = (bas ? `${k(c.ad + ' Ciro:')} ${para(h.ciro)}` : k(c.ad)) + (sat.length ? '\n\n' + sat.join('\n') : '');
    if (urunler) t += '\n\n' + urunler.map(u => ` ${k(u.ad)}\n${urunSatiri(u, g.urun?.[u.id], !(bas && tek))}`).join('\n\n');
    if (c.not && c.notGoster) t += '\n' + i(c.not);
    return t;
  }).filter(Boolean).join('\n\n');

  bolum.piyango = () => {
    const b = s.piyango?.biletler || [];
    if (!b.length) return '';
    const toplam = b.reduce((t, x) => t + n(r.piy?.[x.id]?.adet) * n(x.fiyat), 0);
    const sat = [`${k(s.piyango.baslik + ':')} ${para(toplam)}`];
    b.forEach((x, j) => {
      const g = r.piy?.[x.id];
      sat.push(`${j ? '\n' : ''} ${k(x.ad + ':')}\nSatış: ${miktar(n(g?.adet))} Adet  |  Ciro: ${para(n(g?.adet) * n(x.fiyat))}  |  Stok: ${miktar(n(g?.stok))} Adet`);
    });
    return sat.join('\n');
  };

  bolum.ekCiro = () => s.ekCiro.map(e => {
    const c = ekDeger(r, s, e);
    let t = `${k(e.ad + ' Ciro:')} ${para(c)}`;
    if (e.etki && n(r.net) > 0) t += `\n${k('Ciroya Etki %:')} ≈%${yuzde((c / n(r.net)) * 100)}`;
    return t;
  }).join('\n\n');

  bolum.urunTakip = () => s.urunGruplari.filter(g => g.urunler.length).map(g =>
    `${k(g.ad)}\n` + g.urunler.map(u => ` ${k(u.ad)}\n${urunSatiri(u, r.urun?.[u.id])}`).join('\n\n')
  ).join('\n\n');

  bolum.delist = () => {
    const d = r.delist || {};
    return `${k('Delist Ürün Satış:')} ${miktar(n(d.satisAdet))} Adet, ${para(n(d.satisTutar))}\n${k('Kalan Delist Stok:')} ${miktar(n(d.kalanAdet))} Adet, ${para(n(d.kalanTutar))}`;
  };

  bolum.kapanis = () => (r.kapanis ?? s.kapanis ?? '').trim();

  // Kategoriler ile hemen ardından gelen öne çıkan ürün arasında boş satır yok (mevcut mesaj düzeni).
  let cikti = '', onceki = null;
  for (const ad of s.bolumler) {
    if (s.gizli?.includes(ad)) continue;
    const t = bolum[ad]?.();
    if (!t) continue;
    cikti += cikti ? (ad === 'oneCikan' && onceki === 'kategoriler' ? '\n' : '\n\n') + t : t;
    onceki = ad;
  }
  return cikti;
}
