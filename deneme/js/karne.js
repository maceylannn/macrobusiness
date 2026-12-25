// Kampanya sonu karnesi: kampanya süresince kaydedilen günlük raporlardan tek sayfalık sonuç görseli
import { db } from './store.js';
import { kampanyaHesap, kampanyaUrunleri } from './rapor.js';
import { sayi, para, miktar, yuzde, tarihYazi, bugun, altSayfa, dosyaPaylas, bildir, IKON, $ } from './util.js';
import { cizim, kapanisBandi, grafikBlob } from './grafik.js';

const n = v => sayi(v) ?? 0;
const { baslik, aralikli, sar, kisalt, tr, logoAl, ucgenCiz, HN, G, P, renk: { SIYAH, GRI, ACIK, CIZGI, KIRMIZI } } = cizim;
const ZEMIN = '#F4F4F5';

/** Kampanyanın günlük raporlardaki izinden özet çıkarır */
export function karneVerisi(c) {
  const d = db(), urunler = kampanyaUrunleri(c);
  const gunler = Object.keys(d.raporlar).sort()
    .filter(t => (!c.bas || t >= c.bas) && (!c.bit || t <= c.bit))
    .map(t => {
      const r = d.raporlar[t], g = r.kamp?.find(x => x.id === c.id);
      if (!g) return null;
      const h = kampanyaHesap(c, g, r);
      const stok = urunler ? null : sayi(g.stok);
      return { tarih: t, ciro: h.ciro, adet: h.adet, net: n(r.net), musteri: n(r.musteri), stok, g };
    })
    .filter(x => x && (x.ciro > 0 || x.adet > 0));
  const top = (k) => gunler.reduce((t, x) => t + (x[k] || 0), 0);
  const ciro = top('ciro'), net = gunler.filter(x => x.net > 0).reduce((t, x) => t + x.net, 0);
  const adetVar = gunler.some(x => x.adet !== null), adet = adetVar ? top('adet') : null;
  const musteri = top('musteri');
  const enIyi = gunler.reduce((m, x) => (!m || x.ciro > m.ciro ? x : m), null);
  const stoklar = gunler.filter(x => x.stok !== null);
  const urunOzet = urunler ? urunler.map(u => {
    const ciroU = gunler.reduce((t, x) => t + n(x.g.urun?.[u.id]?.ciro), 0);
    const satisU = gunler.reduce((t, x) => t + n(x.g.urun?.[u.id]?.satis), 0);
    const sk = gunler.map(x => sayi(x.g.urun?.[u.id]?.stok)).filter(v => v !== null);
    return { ad: u.ad, birim: u.birim || 'AD', ciro: ciroU, satis: satisU, stokIlk: sk[0] ?? null, stokSon: sk.at(-1) ?? null, stok: u.stok };
  }).sort((a, b) => b.ciro - a.ciro) : null;
  return {
    c, gunler, ciro, net, adet, musteri, enIyi, urunOzet,
    birim: c.birim || 'AD',
    etki: net > 0 ? ciro / net * 100 : null,
    gunlukOrt: gunler.length ? ciro / gunler.length : 0,
    sepet: adet !== null && musteri > 0 ? adet / musteri : null,
    stokIlk: stoklar[0]?.stok ?? null, stokSon: stoklar.at(-1)?.stok ?? null,
    bitti: !!c.bit && c.bit < bugun(),
  };
}

/** Karne görseli (1080 genişlik). canvas döner */
export async function karneCiz(v, canvas = document.createElement('canvas')) {
  const olc = canvas.getContext('2d');
  olc.font = `700 60px ${HN}`;
  const adSatir = Math.min(2, sar(olc, tr(v.c.ad), G - 2 * P).length || 1);
  const urunH = v.urunOzet ? 110 + v.urunOzet.length * 62 : 0;
  const stokH = v.stokIlk !== null ? 96 : 0;
  const H = 300 + adSatir * 66 + 60 + 2 * 172 + 24 + stokH + 140 + 330 + urunH + 60 + 170;
  canvas.width = G; canvas.height = H;
  const c = canvas.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0, 0, G, H);

  const l = await logoAl();
  if (l) { const lh = 40; c.drawImage(l, P, 64, l.width * lh / l.height, lh); }
  aralikli(c, 'KAMPANYA KARNESİ', G - P, 96, 21, 5, SIYAH, 700, 'right');
  c.fillStyle = SIYAH; c.fillRect(P, 132, G - 2 * P, 3);
  const aralik = `${v.c.bas ? tarihYazi(v.c.bas) : '…'} – ${v.c.bit ? tarihYazi(v.c.bit) : 'süresiz'}`;
  aralikli(c, tr(aralik) + '  ·  ' + v.gunler.length + ' GÜN', P, 190, 20, 4, GRI, 600);
  // durum çipi
  const durum = v.bitti ? 'TAMAMLANDI' : 'DEVAM EDİYOR';
  c.font = `700 17px ${HN}`; const dw = [...durum].reduce((t, h) => t + c.measureText(h).width + 3, 0) + 30;
  c.fillStyle = v.bitti ? SIYAH : KIRMIZI; c.fillRect(G - P - dw, 166, dw, 34);
  aralikli(c, durum, G - P - 15, 189, 17, 3, '#fff', 700, 'right');
  // kampanya adı
  c.font = `700 60px ${HN}`;
  let y = 268;
  for (const s of sar(c, tr(v.c.ad), G - 2 * P).slice(0, 2)) { baslik(c, kisalt(c, s, (G - 2 * P) / 0.8), P, y, 66); y += 66; }
  y += 30;

  // 2×2 özet kutuları
  const kutu = (x, yy, et, deger, alt, vurgu = false) => {
    const w = (G - 2 * P - 24) / 2, h = 172;
    c.fillStyle = vurgu ? SIYAH : ZEMIN; c.fillRect(x, yy, w, h);
    aralikli(c, et, x + 28, yy + 44, 17, 3.5, vurgu ? '#9A9BA0' : GRI, 600);
    baslik(c, deger, x + 28, yy + 112, 60, 'left', vurgu ? '#fff' : SIYAH);
    if (alt) { c.font = `400 20px ${HN}`; c.fillStyle = vurgu ? '#BDBEC2' : GRI; c.textAlign = 'left'; c.fillText(alt, x + 28, yy + 148); }
  };
  const w2 = (G - 2 * P - 24) / 2;
  kutu(P, y, 'TOPLAM CİRO', para(v.ciro), v.gunler.length ? `Günlük ortalama ${para(v.gunlukOrt)}` : 'Kayıtlı gün yok', true);
  kutu(P + w2 + 24, y, 'CİROYA ETKİ', v.etki === null ? '—' : '%' + yuzde(v.etki).replace('.', ','), v.net ? `${para(v.net)} net ciro içinde` : 'Net ciro girilmemiş');
  y += 172 + 24;
  const satisDeger = v.urunOzet ? miktar(Math.round(v.urunOzet.reduce((t, u) => t + u.satis, 0) * 100) / 100)
    : v.adet !== null ? miktar(Math.round(v.adet * 100) / 100) + ' ' + v.birim : '—';
  kutu(P, y, 'TOPLAM SATIŞ', satisDeger, v.sepet !== null ? `Sepet başına ${miktar(Math.round(v.sepet * 1000) / 1000)} · ≈%${yuzde(v.sepet * 100)}` : '');
  kutu(P + w2 + 24, y, 'EN İYİ GÜN', v.enIyi ? tr(tarihYazi(v.enIyi.tarih)) : '—', v.enIyi ? para(v.enIyi.ciro) : '');
  y += 172;

  // stok erimesi
  if (v.stokIlk !== null) {
    y += 40;
    const ilk = v.stokIlk, son = v.stokSon, eri = ilk > 0 ? Math.max(0, (ilk - son) / ilk) : null;
    aralikli(c, 'STOK', P, y + 20, 18, 4, GRI, 600);
    c.font = `700 30px ${HN}`; c.fillStyle = SIYAH; c.textAlign = 'left';
    c.fillText(`${miktar(ilk)} → ${miktar(son)} ${v.birim}`, P + 110, y + 22);
    if (eri !== null) { c.textAlign = 'right'; c.fillText(`%${Math.round(eri * 100)} eridi`, G - P, y + 22); c.textAlign = 'left'; }
    c.fillStyle = '#EFEFF0'; c.fillRect(P, y + 44, G - 2 * P, 8);
    c.fillStyle = SIYAH; c.fillRect(P, y + 44, (G - 2 * P) * (eri ?? 0), 8);
    y += stokH - 40;
  }

  // günlük ciro çubukları
  y += 70;
  aralikli(c, 'GÜNLÜK CİRO', P, y, 20, 5, GRI, 600);
  c.fillStyle = SIYAH; c.fillRect(P, y + 18, G - 2 * P, 2);
  const cy = y + 60, ch = 220, max = Math.max(1, ...v.gunler.map(x => x.ciro));
  if (v.gunler.length) {
    const adim = (G - 2 * P) / v.gunler.length, bw = Math.min(56, adim * 0.68);
    v.gunler.forEach((x, i) => {
      const bx = P + i * adim + (adim - bw) / 2, bh = Math.max(3, ch * x.ciro / max);
      const iyi = x === v.enIyi;
      c.fillStyle = iyi ? SIYAH : ACIK; c.fillRect(bx, cy + ch - bh, bw, bh);
      if (iyi || v.gunler.length <= 10) {
        c.font = `${iyi ? 700 : 500} 17px ${HN}`; c.fillStyle = iyi ? SIYAH : GRI; c.textAlign = 'center';
        c.fillText(miktar(Math.round(x.ciro / 100) / 10) + 'B', bx + bw / 2, cy + ch - bh - 10);
      }
      if (v.gunler.length <= 16 || i % Math.ceil(v.gunler.length / 12) === 0 || iyi) {
        c.font = `500 17px ${HN}`; c.fillStyle = GRI; c.textAlign = 'center';
        c.fillText(x.tarih.slice(8, 10), bx + bw / 2, cy + ch + 28);
      }
      c.textAlign = 'left';
    });
  } else {
    c.font = `400 24px ${HN}`; c.fillStyle = GRI; c.fillText('Bu kampanya için kayıtlı ciro yok.', P, cy + 100);
  }
  y = cy + ch + 50;

  // ürün bazında
  if (v.urunOzet) {
    y += 60;
    aralikli(c, 'ÜRÜN BAZINDA', P, y, 20, 5, GRI, 600);
    c.fillStyle = SIYAH; c.fillRect(P, y + 18, G - 2 * P, 2);
    y += 18;
    for (const u of v.urunOzet) {
      const pay = v.ciro > 0 ? u.ciro / v.ciro : 0;
      c.font = `500 24px ${HN}`; c.fillStyle = SIYAH; c.textAlign = 'left';
      c.fillText(kisalt(c, u.ad, 470), P, y + 38);
      c.font = `400 21px ${HN}`; c.fillStyle = GRI;
      c.fillText(`${miktar(Math.round(u.satis * 100) / 100)} ${u.birim}${u.stok && u.stokSon !== null ? ` · stok ${miktar(u.stokSon)}` : ''}`, P + 490, y + 38);
      c.textAlign = 'right'; c.font = `700 24px ${HN}`; c.fillStyle = SIYAH;
      c.fillText(para(u.ciro), G - P - 100, y + 38); c.fillText('%' + Math.round(pay * 100), G - P, y + 38); c.textAlign = 'left';
      c.fillStyle = '#EFEFF0'; c.fillRect(P, y + 50, 440, 5); c.fillStyle = SIYAH; c.fillRect(P, y + 50, Math.max(3, 440 * pay), 5);
      y += 62; c.fillStyle = CIZGI; c.fillRect(P, y - 1, G - 2 * P, 1);
    }
  }

  // not
  c.font = `400 20px ${HN}`; c.fillStyle = GRI; c.textAlign = 'left';
  c.fillText('Kampanya tarihleri içindeki kayıtlı günlük raporlardan hesaplanmıştır. Etki = kampanya cirosu ÷ net ciro.', P, H - 170 - 44);
  kapanisBandi(c, H - 170);
  return canvas;
}

/** Karne sayfası: görsel + kaydet / paylaş (dosya önceden hazırlanır) */
export async function karneAc(c) {
  const v = karneVerisi(c);
  altSayfa({
    baslik: 'Kampanya Karnesi',
    govde: `<div class="karne-onizleme"><img id="karne-img" alt="Kampanya karnesi"></div>
      <p class="ipucu">${v.gunler.length ? `${v.gunler.length} günlük kayıt kullanıldı.` : 'Kampanya tarihlerinde bu kampanyaya ciro girilmiş rapor yok.'} ${v.bitti ? '' : 'Kampanya sürüyor; karne şimdiye kadarki sonuçtur.'}</p>`,
    alt: `<button class="btn ikincil" id="karne-kaydet">${IKON.pdf} Kaydet</button><button class="btn" id="karne-paylas">${IKON.paylas} Paylaş</button>`,
  });
  const cv = await karneCiz(v);
  if (!$('#karne-img')) return; // bu arada başka pencere açıldı
  $('#karne-img').src = cv.toDataURL('image/png');
  const blob = await grafikBlob(cv);
  if (!$('#karne-kaydet')) return;
  const ad = `Karne_${(c.ad || 'kampanya').replace(/[^\p{L}\p{N}]+/gu, '_')}.png`;
  $('#karne-kaydet').onclick = () => dosyaPaylas(blob, ad);
  $('#karne-paylas').onclick = () => blob ? dosyaPaylas(blob, ad, c.ad) : bildir('Hazırlanıyor…');
}
