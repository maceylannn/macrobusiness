// Fiyat afişi editörü: canlı önizleme, PDF / JPG çıktı. Macrocenter formatı (siyah & beyaz).
import { db, kaydet } from './store.js';
import { $, $$, esc, id, sayi, girdi, fiyat as fiyatYaz, tarihYazi, tarihStr, altSayfa, altKapat, bildir, dosyaPaylas, IKON, onay } from './util.js';
import { canvasPdf } from './pdf.js';

const BOYUT = { A4: [210, 297], A5: [148, 210], A6: [105, 148] };
const MARKA = {
  macrocenter: 'Macrocenter', macroonline: 'Macroonline', butcher: 'The Butcher', homemade: 'Homemade', the_bakery: 'The Bakery',
  delicatessen: 'Delicatessen', macropicks: 'Macropicks', macrostyle: 'Macrostyle', macrocooks: 'Macrocooks', macrobalance: 'Macrobalance',
};
const SABLON = { fiyat: 'Fiyat afişi', indirim: 'İndirim afişi' };
const DPI = 200;

const resimler = {};
function resim(src) {
  return resimler[src] ??= new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
}

// Helvetica Neue Condensed (iPhone/Mac'te var) yoksa normal kalını yatayda sıkıştır
let yogun = null;
function yogunVarMi() {
  if (yogun !== null) return yogun;
  const c = document.createElement('canvas').getContext('2d');
  c.font = '100px monospace'; const a = c.measureText('MACROCENTER İŞ').width;
  c.font = '100px "HelveticaNeue-CondensedBold", monospace'; const b = c.measureText('MACROCENTER İŞ').width;
  return (yogun = Math.abs(a - b) > 1);
}
const HN = '"Helvetica Neue", Helvetica, Arial, sans-serif';
function baslikFont(ctx, px) {
  if (yogunVarMi()) { ctx.font = `700 ${px}px "HelveticaNeue-CondensedBold", ${HN}`; return 1; }
  ctx.font = `700 ${px}px ${HN}`; return 0.8; // sıkıştırma oranı
}
function yaz(ctx, t, x, y, sx = 1) {
  if (sx === 1) { ctx.fillText(t, x, y); return; }
  ctx.save(); ctx.translate(x, y); ctx.scale(sx, 1); ctx.fillText(t, 0, 0); ctx.restore();
}
function sar(ctx, metin, genislik, sx = 1) {
  const satirlar = []; let s = '';
  for (const k of metin.split(/\s+/).filter(Boolean)) {
    const d = s ? s + ' ' + k : k;
    if (ctx.measureText(d).width * sx > genislik && s) { satirlar.push(s); s = k; } else s = d;
  }
  if (s) satirlar.push(s);
  return satirlar;
}
const buyuk = t => (t || '').toLocaleUpperCase('tr-TR');
function aralikli(ctx, t, x, y, harf) { // harf aralıklı küçük başlık
  for (const c of t) { ctx.fillText(c, x, y); x += ctx.measureText(c).width + harf; }
  return x;
}
const aralikGenislik = (ctx, t, harf) => [...t].reduce((w, c) => w + ctx.measureText(c).width + harf, 0) - harf;

/** Afişi canvas'a çizer */
export async function ciz(a, canvas, olcek = 1) {
  const [mmW, mmH] = BOYUT[a.boyut] || BOYUT.A4;
  const W = Math.round(mmW / 25.4 * DPI * olcek), H = Math.round(mmH / 25.4 * DPI * olcek);
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d');
  const u = W / 1000; // birim
  const m = 70 * u;
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#0F0F0F'; c.textBaseline = 'alphabetic';

  // Üst: logo / alt marka imzası
  const logo = await resim(a.marka === 'macroonline' ? 'img/macroonline_siyah.png' : 'img/logo_siyah.png');
  const lh = 34 * u;
  let ustY = m;
  if (a.marka === 'macrocenter' || a.marka === 'macroonline' || !a.marka) {
    if (logo) c.drawImage(logo, m, ustY, lh * logo.width / logo.height, lh);
  } else {
    const sx = baslikFont(c, 54 * u);
    const ad = MARKA[a.marka].toUpperCase();
    yaz(c, ad, m, ustY + 44 * u, sx);
    const aw = c.measureText(ad).width * sx;
    c.fillRect(m + aw + 18 * u, ustY + 2 * u, 2 * u, 46 * u);
    c.font = `300 ${22 * u}px ${HN}`; c.fillText('by', m + aw + 36 * u, ustY + 40 * u);
    const bx = m + aw + 36 * u + c.measureText('by ').width;
    if (logo) c.drawImage(logo, bx, ustY + 21 * u, 20 * u * logo.width / logo.height, 20 * u);
  }
  // sağ üst tarih
  c.font = `500 ${21 * u}px ${HN}`; c.textAlign = 'right';
  if (a.tarih) { const t = buyuk(a.tarih); c.fillText(t, W - m, ustY + 30 * u); }
  c.textAlign = 'left';
  let y = ustY + 80 * u;
  c.fillRect(m, y, W - 2 * m, 2 * u);
  y += 2 * u;

  // Fiyat kutusu yüksekliği (alttan)
  const altNotY = H - m + 8 * u;
  const kutuH = Math.min(H * 0.34, 470 * u);
  const kutuY = altNotY - 60 * u - kutuH;

  // Etiket satırı
  y += 92 * u;
  if (a.etiket) {
    c.font = `500 ${23 * u}px ${HN}`; c.fillStyle = '#505050';
    let x = m;
    if (a.sezon) { c.fillStyle = '#B5121B'; c.fillText('★', x, y); x += 36 * u; c.fillStyle = '#505050'; }
    aralikli(c, buyuk(a.etiket), x, y, 5 * u);
    c.fillStyle = '#0F0F0F';
    y += 26 * u;
  }

  // Ürün adı — kutuya sığana kadar küçült
  const urun = buyuk(a.urun || 'Ürün adı');
  const aciklamaH = a.aciklama ? 110 * u : 0, cipH = (a.mensei || a.gramaj) ? 90 * u : 0;
  const alan = kutuY - y - aciklamaH - cipH - 40 * u;
  const rozetR = 58 * u, baslikW = W - 2 * m - (a.sezon ? rozetR * 2 + 24 * u : 0);
  let px = 190 * u, satirlar, sx;
  for (; px > 50 * u; px -= 6 * u) {
    sx = baslikFont(c, px);
    satirlar = sar(c, urun, baslikW, sx);
    if (satirlar.length <= 4 && satirlar.length * px * 0.98 <= alan && satirlar.every(s => c.measureText(s).width * sx <= baslikW)) break;
  }
  const baslikUst = y;
  for (const s of satirlar) { y += px * 0.98; yaz(c, s, m, y, sx); }

  // Sezon rozeti
  if (a.sezon) {
    const r = rozetR, cx = W - m - r, cy = baslikUst + r + 10 * u;
    c.fillStyle = '#164230'; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.textAlign = 'center';
    c.font = `italic 400 ${25 * u}px "Snell Roundhand", "Great Vibes", "Brush Script MT", cursive`;
    c.fillText('Yeni Yıl', cx, cy + 9 * u); c.textAlign = 'left'; c.fillStyle = '#0F0F0F';
  }

  // Açıklama
  if (a.aciklama) {
    c.font = `300 ${34 * u}px ${HN}`; c.fillStyle = '#303030';
    y += px * 0.22 + 44 * u;
    for (const s of sar(c, a.aciklama, W - 2 * m).slice(0, 2)) { c.fillText(s, m, y); y += 42 * u; }
    y -= 42 * u; c.fillStyle = '#0F0F0F';
  }
  // Çipler
  if (a.mensei || a.gramaj) {
    y += 40 * u;
    let x = m;
    c.font = `500 ${21 * u}px ${HN}`;
    for (const t of [a.mensei, a.gramaj].filter(Boolean).map(buyuk)) {
      const w = aralikGenislik(c, t, 3 * u) + 36 * u;
      c.lineWidth = 2 * u; c.strokeStyle = '#0F0F0F'; c.strokeRect(x, y, w, 46 * u);
      aralikli(c, t, x + 18 * u, y + 31 * u, 3 * u);
      x += w + 12 * u;
    }
  }

  // Fiyat kutusu
  c.fillStyle = '#0F0F0F'; c.fillRect(m, kutuY, W - 2 * m, kutuH);
  c.fillStyle = '#fff';
  const ic = 40 * u;
  const f = sayi(a.fiyat), ef = sayi(a.eskiFiyat), ind = sayi(a.indirim);
  const fiyatSag = W - m - ic;
  let fiyatSol = m + ic;
  const indirimli = a.sablon === 'indirim' && ind;
  if (indirimli) {
    const bolme = m + (W - 2 * m) * 0.44;
    const t = '%' + Math.round(ind);
    let ipx = kutuH * 0.62, sx2;
    for (; ipx > 40 * u; ipx -= 4 * u) { sx2 = baslikFont(c, ipx); if (c.measureText(t).width * sx2 <= bolme - m - 2 * ic) break; }
    const taban = kutuY + kutuH * 0.66;
    yaz(c, t, m + ic, taban, sx2);
    c.font = `500 ${22 * u}px ${HN}`;
    aralikli(c, 'İNDİRİM', m + ic + 4 * u, kutuY + kutuH - ic + 4 * u, 6 * u);
    c.fillStyle = 'rgba(255,255,255,.35)';
    c.fillRect(bolme, kutuY + ic, 2 * u, kutuH - 2 * ic);
    c.fillStyle = '#fff';
    fiyatSol = bolme + ic;
  }
  if (f) {
    const [tam, kur] = fiyatYaz(f).split(',');
    const genis = fiyatSag - fiyatSol;
    let bpx = kutuH * 0.6, tw, kw, s3, s4;
    for (; bpx > 30 * u; bpx -= 4 * u) {
      s3 = baslikFont(c, bpx); tw = c.measureText(tam).width * s3;
      s4 = baslikFont(c, bpx * 0.42); kw = c.measureText(',' + kur).width * s4;
      if (tw + kw + 12 * u <= genis) break;
    }
    const x0 = fiyatSag - tw - kw - 10 * u, taban = kutuY + kutuH * 0.66 + bpx * 0.08;
    yaz(c, tam, x0, taban, baslikFont(c, bpx));
    yaz(c, ',' + kur, x0 + tw + 8 * u, taban - bpx * 0.4, baslikFont(c, bpx * 0.42));
    c.font = `700 ${bpx * 0.34}px ${HN}`; c.fillText('₺', x0 + tw + 12 * u, taban);
    if (ef) {
      c.font = `400 ${30 * u}px ${HN}`; c.textAlign = 'right'; c.fillStyle = '#BDBEC2';
      const et = fiyatYaz(ef) + ' ₺';
      c.fillText(et, fiyatSag, kutuY + ic + 22 * u);
      const ew = c.measureText(et).width;
      c.fillRect(fiyatSag - ew - 4 * u, kutuY + ic + 12 * u, ew + 8 * u, 2.5 * u);
      c.textAlign = 'left'; c.fillStyle = '#fff';
    }
    if (a.fiyatAlt) {
      c.font = `500 ${21 * u}px ${HN}`;
      const t = buyuk(a.fiyatAlt);
      aralikli(c, t, fiyatSag - aralikGenislik(c, t, 4 * u), kutuY + kutuH - ic + 4 * u, 4 * u);
    }
  }

  // Alt satır: birim fiyat & yasal not
  c.fillStyle = '#505050'; c.font = `400 ${19 * u}px ${HN}`;
  if (a.birimFiyat) c.fillText(a.birimFiyat, m, altNotY - 22 * u);
  c.textAlign = 'right';
  if (a.not) c.fillText(a.not, W - m, altNotY - 22 * u);
  c.textAlign = 'left';
  return { W, H, mmW, mmH };
}

/* ---------- Ekran ---------- */
export function goster(g) {
  const d = db();
  const liste = [...d.afisler].sort((x, y) => (y.guncel || 0) - (x.guncel || 0));
  g.innerHTML = `
    <div class="sayfa-baslik"><div><div class="etiket">PDF & JPG çıktı</div><h1>Afişler</h1></div></div>
    <div class="liste">${liste.map(a => `<button class="kart" data-ac="${a.id}"><div class="govde"><div class="bas">${esc(a.urun || 'Adsız afiş')}</div>
      <div class="alt">${SABLON[a.sablon]} · ${a.boyut} · ${MARKA[a.marka] || ''}${sayi(a.fiyat) ? ' · ' + fiyatYaz(sayi(a.fiyat)) + ' ₺' : ''}</div></div>${IKON.ok.replace('<svg', '<svg class="ok"')}</button>`).join('')
      || `<div class="bos"><b>Henüz afiş yok</b>Fiyat ve indirim afişlerini buradan hazırlayıp PDF olarak yazdırın.</div>`}</div>
    <button class="ekle-btn" id="a-yeni">${IKON.arti} Yeni afiş</button>
    <p class="ipucu">PowerPoint taslaklarınızı ilettiğinizde yeni şablonlar bu listeye eklenecek.</p>`;
  $$('[data-ac]', g).forEach(b => b.onclick = () => editor(d.afisler.find(a => a.id === b.dataset.ac)));
  $('#a-yeni', g).onclick = () => editor(null);
}

function editor(a) {
  const yeni = !a;
  a = a ? { ...a } : { id: id(), sablon: 'fiyat', boyut: 'A4', marka: 'macrocenter', etiket: '', urun: '', aciklama: '', mensei: '', gramaj: '', fiyat: '', eskiFiyat: '', indirim: '', fiyatAlt: '', birimFiyat: '', tarih: '', not: 'Kampanya stoklarla sınırlıdır.', sezon: false };
  const metin = (ad, et, ph = '', tip = '') => `<label class="alan"><span>${et}</span><input name="${ad}" value="${esc(tip === 'sayi' ? girdi(a[ad]) : a[ad])}" placeholder="${ph}" ${tip === 'sayi' ? 'inputmode="decimal"' : ''} autocomplete="off"></label>`;
  const secim = (ad, et, s) => `<label class="alan"><span>${et}</span><select name="${ad}">${Object.entries(s).map(([k, v]) => `<option value="${k}" ${k === a[ad] ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`;
  altSayfa({
    baslik: yeni ? 'Yeni Afiş' : 'Afiş',
    govde: `<div class="afis-onizleme"><canvas id="af-c"></canvas></div>
      <form id="af" class="izgara">
        ${secim('sablon', 'Şablon', SABLON)}${secim('boyut', 'Boyut', { A4: 'A4 dikey', A5: 'A5 dikey', A6: 'A6 dikey' })}
        <div class="tam">${secim('marka', 'Marka', MARKA)}</div>
        <div class="tam">${metin('urun', 'Ürün adı', 'ör. Bonne Maman Çilek Reçeli')}</div>
        ${metin('etiket', 'Üst etiket', 'ör. Dünyadan seçimler')}${metin('tarih', 'Tarih', 'ör. 10 – 15 Aralık')}
        <div class="tam">${metin('aciklama', 'Açıklama', 'Kısa bir cümle')}</div>
        ${metin('mensei', 'Menşei çipi', 'ör. Fransa')}${metin('gramaj', 'Gramaj çipi', 'ör. 370 g')}
        ${metin('fiyat', 'Fiyat ₺', '189,95', 'sayi')}${metin('eskiFiyat', 'Eski fiyat ₺', 'isteğe bağlı', 'sayi')}
        ${metin('indirim', 'İndirim %', 'ör. 25', 'sayi')}${metin('fiyatAlt', 'Fiyat altı', 'ör. Adet / KG')}
        <div class="tam">${metin('birimFiyat', 'Birim fiyat', 'ör. Birim fiyat: 513,38 ₺/kg')}</div>
        <div class="tam">${metin('not', 'Yasal not', '')}</div>
        <label class="anahtar tam"><span>Yılbaşı dokunuşu<small>Çam yeşili rozet + kırmızı yıldız</small></span><input type="checkbox" name="sezon" ${a.sezon ? 'checked' : ''}></label>
      </form>
      ${yeni ? '' : `<button class="btn tehlike blok" id="af-sil" style="margin-top:18px">${IKON.sil} Afişi sil</button>`}`,
    alt: `<button class="btn ikincil" id="af-jpg">JPG</button><button class="btn" id="af-pdf">${IKON.pdf} PDF al</button>`,
  });
  const f = $('#af'), cv = $('#af-c');
  let bekle;
  const oku = () => {
    for (const el of f.elements) if (el.name) a[el.name] = el.type === 'checkbox' ? el.checked : ['fiyat', 'eskiFiyat', 'indirim'].includes(el.name) ? sayi(el.value) ?? '' : el.value;
    // fiyat & eski fiyat verildiyse indirimi otomatik hesapla
    if (!sayi(f.indirim.value) && sayi(a.fiyat) && sayi(a.eskiFiyat) > sayi(a.fiyat)) a.indirim = Math.round((1 - sayi(a.fiyat) / sayi(a.eskiFiyat)) * 100);
  };
  const yenile = () => { clearTimeout(bekle); bekle = setTimeout(() => { oku(); ciz(a, cv, 0.5); kaydetA(); }, 120); };
  const kaydetA = () => {
    if (!a.urun && !a.fiyat) return;
    a.guncel = Date.now();
    const d = db(), i = d.afisler.findIndex(x => x.id === a.id);
    if (i >= 0) d.afisler[i] = { ...a }; else d.afisler.push({ ...a });
    kaydet();
  };
  f.addEventListener('input', yenile); f.addEventListener('change', yenile);
  oku(); ciz(a, cv, 0.5);
  const dosyaAdi = () => (a.urun || 'afis').replace(/[^\wçğıöşüÇĞİÖŞÜ]+/g, '_').slice(0, 40) + '_' + a.boyut;
  $('#af-pdf').onclick = async () => {
    oku(); kaydetA(); bildir('PDF hazırlanıyor…');
    const tam = document.createElement('canvas'); const o = await ciz(a, tam, 1);
    const pdf = await canvasPdf(tam, o.mmW / 25.4 * 72, o.mmH / 25.4 * 72);
    await dosyaPaylas(pdf, dosyaAdi() + '.pdf', a.urun);
  };
  $('#af-jpg').onclick = async () => {
    oku(); kaydetA();
    const tam = document.createElement('canvas'); await ciz(a, tam, 1);
    tam.toBlob(b => dosyaPaylas(b, dosyaAdi() + '.jpg', a.urun), 'image/jpeg', 0.93);
  };
  $('#af-sil')?.addEventListener('click', () => {
    if (!onay('Afiş silinsin mi?')) return;
    const d = db(); d.afisler = d.afisler.filter(x => x.id !== a.id); kaydet(); altKapat(); bildir('Afiş silindi');
    setTimeout(() => window.MB.git('afis'), 300);
  });
  const eski = $('#sayfa-alt');
  const gozle = new MutationObserver(() => { if (!eski.classList.contains('acik')) { gozle.disconnect(); setTimeout(() => window.MB.git('afis'), 300); } });
  gozle.observe(eski, { attributes: true, attributeFilter: ['class'] });
}
