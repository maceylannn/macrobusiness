// Macrocenter kampanya afişleri (A4 dikey, düzenlenebilir PPTX)
const pptxgen = require('pptxgenjs');
const path = require('path');
const fs = require('fs');

const LOGO = process.argv[2];               // logo_siyah.png
const CIKTI = process.argv[3];              // çıktı klasörü
const W = 8.27, H = 11.69, u = W / 1000, m = 60 * u;
const SIYAH = '0F0F0F', GRI = '505050', ACIK = 'BDBEC2', KIRMIZI = 'B5121B';
const BASLIK = 'Arial Narrow', GOVDE = 'Arial';
const logoBoy = (() => { const b = fs.readFileSync(LOGO); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; })();

// Arial Narrow Bold yaklaşık karakter genişlikleri (em)
const gen = ch => ' '.includes(ch) ? 0.23 : '1'.includes(ch) ? 0.46 : '+'.includes(ch) ? 0.48 : '%'.includes(ch) ? 0.73 : 'İI'.includes(ch) ? 0.23 : 'MWÖ'.includes(ch) ? 0.68 : '.,'.includes(ch) ? 0.23 : /\d/.test(ch) ? 0.46 : 0.57;
const metinEm = t => [...t].reduce((s, c) => s + gen(c), 0);
/** kutuya sığan punto (genişlik ve yükseklik sınırı) */
const sigPt = (t, wIn, hIn, max = 400) => Math.floor(Math.min(max, (wIn * 72) / metinEm(t), (hIn * 72) / 1.0));

function satirlaraBol(t, wIn, pt) {
  const k = t.split(/\s+/), s = []; let c = '';
  for (const x of k) { const d = c ? c + ' ' + x : x; if (metinEm(d) * pt / 72 > wIn && c) { s.push(c); c = x; } else c = d; }
  if (c) s.push(c); return s;
}

function afis(pres, a) {
  const s = pres.addSlide({ masterName: 'AFIS' });
  const ar = a.tarih || '';
  if (ar) s.addText(ar, { objectName: 'Tarih', x: W - m - 3.2, y: m - 0.03, w: 3.2, h: 0.32, align: 'right', fontFace: GOVDE, bold: true, fontSize: 11, charSpacing: 2, color: SIYAH, margin: 0, isTextBox: true });

  // etiketler
  const cipler = [];
  if (a.marka) cipler.push([a.marka, SIYAH, 'FFFFFF', null]);
  if (a.etiket) cipler.push([a.etiket, 'FFFFFF', SIYAH, SIYAH]);
  if (a.money) cipler.push(["MONEY'E ÖZEL", KIRMIZI, 'FFFFFF', null]);
  const ch = 0.42, cy = m + 66 * u + 0.36;
  const cw = cipler.map(([t]) => 0.12 * [...t].length * 0.95 + 0.42);
  let cx = W / 2 - (cw.reduce((x, y) => x + y, 0) + (cipler.length - 1) * 0.12) / 2;
  cipler.forEach(([t, dolgu, renk, cizgi], i) => {
    s.addText(t, { objectName: 'Etiket ' + (i + 1), x: cx, y: cy, w: cw[i], h: ch, align: 'center', valign: 'middle', fontFace: GOVDE, bold: true, fontSize: 10, charSpacing: 2.5, color: renk, fill: { color: dolgu }, line: cizgi ? { color: cizgi, width: 1.25 } : undefined, margin: 0, isTextBox: true });
    cx += cw[i] + 0.12;
  });

  // panel
  const panelUst = H * 0.44, panelAlt = H - m - 0.72, panelH = panelAlt - panelUst;
  const alanUst = cy + (cipler.length ? ch : 0) + 0.25, alanAlt = panelUst - 0.25;

  // ürün adı
  const urunW = W - 2 * m;
  const altH = a.urunAlt ? 0.45 : 0;
  let pt = 72;
  for (; pt > 24; pt -= 2) { const sat = satirlaraBol(a.urun, urunW - 0.1, pt); if (sat.length <= 3 && sat.length * pt * 1.0 / 72 + altH <= alanAlt - alanUst) break; }
  const urunH = alanAlt - alanUst - altH;
  s.addText(a.urun, { objectName: 'Ürün adı', x: m, y: alanUst, w: urunW, h: urunH, align: 'center', valign: 'bottom', fontFace: BASLIK, bold: true, fontSize: pt, color: SIYAH, lineSpacingMultiple: 0.9, margin: 0, isTextBox: true });
  if (a.urunAlt) s.addText(a.urunAlt, { objectName: 'Alt satır', x: m, y: alanUst + urunH + 0.05, w: urunW, h: altH - 0.05, align: 'center', valign: 'top', fontFace: GOVDE, fontSize: 16, color: GRI, margin: 0, isTextBox: true });

  s.addShape(pres.shapes.RECTANGLE, { objectName: 'Kampanya paneli', x: m, y: panelUst, w: W - 2 * m, h: panelH, fill: { color: SIYAH }, line: { color: SIYAH, width: 0 } });
  const ic = 0.4, icW = W - 2 * m - 2 * ic;
  const ustH = a.ust ? 0.5 : 0, kelimeH = a.kelime ? panelH * 0.2 : 0, enH = a.en ? 0.45 : 0;
  let y = panelUst + ic;

  if (a.fiyat) {
    // çarpılı / fiyat
    const eskiH = a.eski ? 0.9 : 0;
    if (a.eski) {
      s.addText(a.eski, { objectName: 'Eski fiyat', x: m + ic, y, w: icW, h: eskiH, align: 'center', valign: 'middle', fontFace: BASLIK, bold: true, fontSize: 48, color: '9A9BA0', strike: 'sngStrike', margin: 0, isTextBox: true });
      y += eskiH;
    }
    const [tam, kur] = a.fiyat.split(',');
    const fh = panelAlt - ic - enH - y;
    const tamPt = sigPt(tam, icW * 0.74, fh * 0.95, 230);
    const tamW = metinEm(tam) * tamPt / 72 + 0.1, kurW = Math.max(metinEm(',' + kur) * tamPt * 0.38 / 72, 1.2);
    const x0 = W / 2 - (tamW + kurW) / 2;
    s.addText(tam, { objectName: 'Fiyat', x: x0, y, w: tamW, h: fh, align: 'right', valign: 'middle', fontFace: BASLIK, bold: true, fontSize: tamPt, color: 'FFFFFF', margin: 0, isTextBox: true });
    s.addText([{ text: ',' + kur, options: { fontSize: Math.round(tamPt * 0.38), bold: true, fontFace: BASLIK, breakLine: true } }, { text: '₺' + (a.birim ? '/' + a.birim : ''), options: { fontSize: Math.round(tamPt * 0.16), bold: true, fontFace: GOVDE } }],
      { objectName: 'Kuruş ve birim', x: x0 + tamW, y: y + fh * 0.12, w: kurW, h: fh * 0.62, align: 'left', valign: 'top', color: 'FFFFFF', margin: 0, isTextBox: true });
  } else {
    if (a.ust) { s.addText(a.ust, { objectName: 'Üst satır', x: m + ic, y, w: icW, h: ustH, align: 'center', valign: 'middle', fontFace: GOVDE, bold: true, fontSize: 18, charSpacing: 5, color: 'FFFFFF', margin: 0, isTextBox: true }); y += ustH; }
    const govdeH = panelAlt - ic - y - kelimeH - enH;
    const satirlar = a.vurgu;
    const pay = govdeH / satirlar.length;
    const vpt = Math.min(...satirlar.map(t => sigPt(t, icW, pay * 1.05, 300)));
    s.addText(satirlar.join('\n'), { objectName: 'Kampanya vurgusu', x: m + ic, y, w: icW, h: govdeH, align: 'center', valign: 'middle', fontFace: BASLIK, bold: true, fontSize: vpt, color: 'FFFFFF', lineSpacingMultiple: 0.9, margin: 0, isTextBox: true });
    y += govdeH;
    if (a.kelime) { s.addText(a.kelime, { objectName: 'Kampanya kelimesi', x: m + ic, y, w: icW, h: kelimeH, align: 'center', valign: 'middle', fontFace: BASLIK, bold: true, fontSize: sigPt(a.kelime, icW, kelimeH, 96), color: 'FFFFFF', margin: 0, isTextBox: true }); y += kelimeH; }
  }
  if (a.en) s.addText(a.en, { objectName: 'İngilizce', x: m + ic, y: panelAlt - ic - enH, w: icW, h: enH, align: 'center', valign: 'middle', fontFace: GOVDE, fontSize: 17, color: ACIK, margin: 0, isTextBox: true });

  // yasal metin
  s.addText(a.kosul, { objectName: 'Koşul metni', x: m + 0.2, y: panelAlt + 0.18, w: W - 2 * m - 0.4, h: 0.62, align: 'center', valign: 'top', fontFace: GOVDE, fontSize: 9.5, color: GRI, margin: 0, isTextBox: true });
}

function sunum() {
  const pres = new pptxgen();
  pres.defineLayout({ name: 'A4_DIKEY', width: W, height: H });
  pres.layout = 'A4_DIKEY';
  pres.author = 'MacroBusiness';
  pres.company = 'Macrocenter';
  pres.theme = { headFontFace: BASLIK, bodyFontFace: GOVDE };
  pres.defineSlideMaster({
    title: 'AFIS', background: { color: 'FFFFFF' },
    objects: [
      { image: { path: LOGO, x: m, y: m, h: 34 * u, w: 34 * u * logoBoy.w / logoBoy.h } },
      { rect: { x: m, y: m + 66 * u, w: W - 2 * m, h: 2 * u, fill: { color: SIYAH }, line: { color: SIYAH, width: 0 } } },
    ],
  });
  return pres;
}

const kosul = (ar, money) => `Kampanya ${ar} tarihleri arasında Macrocenter mağazalarında${money ? ' Money kart ile yapılan alışverişlerde' : ''} geçerlidir. Stoklarla sınırlıdır.`;

const REVIZE = [
  ['1+1_Afis_Macrocenter.pptx', { tarih: '26 – 29 MART', money: true, urun: 'EVCİL HAYVAN MAMA VE AKSESUARLAR', vurgu: ['1+1'], kelime: 'HEDİYE', en: 'Buy 1, get 1 free', kosul: kosul('26 – 29 Mart', true) }],
  ['2.Urun_Indirim_Afis_Macrocenter.pptx', { tarih: '17 – 31 MART', money: true, marka: 'DELICATESSEN', urun: 'PARMAREGGIO SNACK', urunAlt: '5×20 g', ust: '2. ÜRÜNDE', vurgu: ['%50'], kelime: 'İNDİRİM', en: '50% off the 2nd item', kosul: kosul('17 – 31 Mart', true) }],
  ['Carpili_Fiyat_Afis_Macrocenter.pptx', { tarih: '8 – 30 NİSAN', money: true, marka: 'THE BUTCHER', urun: 'DANA BONFİLE', urunAlt: 'Biga yöresi', fiyat: '2.599,95', eski: '2.899,95 ₺', birim: 'KG', en: 'Special price', kosul: kosul('8 – 30 Nisan 2026', true) }],
  ['Yuzde_Indirim_Afis_Macrocenter.pptx', { tarih: '14 – 15 KASIM', money: true, urun: 'SEÇİLİ YOĞURTLARDA', vurgu: ['%25'], kelime: 'İNDİRİM', en: '25% off', kosul: kosul('14 – 15 Kasım', true) }],
];
const EK = [
  { tarih: 'GG – GG AY', urun: 'ÜRÜN / KATEGORİ ADI', vurgu: ['2 AL', '1 ÖDE'], en: 'Buy 2, pay for 1', kosul: kosul('GG – GG Ay', false) },
  { tarih: 'GG – GG AY', money: true, urun: 'ÜRÜN / KATEGORİ ADI', vurgu: ['2 AL', '1 İADE'], en: 'Buy 2, get 1 refunded', kosul: kosul('GG – GG Ay', true) },
  { tarih: 'GG – GG AY', urun: 'ÜRÜN / KATEGORİ ADI', vurgu: ['3 AL', '2 ÖDE'], en: 'Buy 3, pay for 2', kosul: kosul('GG – GG Ay', false) },
];

(async () => {
  fs.mkdirSync(CIKTI, { recursive: true });
  for (const [ad, a] of REVIZE) { const p = sunum(); afis(p, a); await p.writeFile({ fileName: path.join(CIKTI, ad) }); }
  const t = sunum();
  for (const [, a] of REVIZE) afis(t, a);
  for (const a of EK) afis(t, a);
  await t.writeFile({ fileName: path.join(CIKTI, 'Tum_Kampanya_Turleri_Macrocenter.pptx') });
  for (const [i, a] of EK.entries()) { const p = sunum(); afis(p, a); await p.writeFile({ fileName: path.join(process.argv[4], 'ek' + i + '.pptx') }); }
  console.log('tamam');
})();
