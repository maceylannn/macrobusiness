// Tek sayfalık PDF üretir: canvas → JPEG → PDF (harici kütüphane yok)
const enc = new TextEncoder();

export async function canvasPdf(canvas, genislikPt, yukseklikPt, kalite = 0.93) {
  const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', kalite));
  const jpeg = new Uint8Array(await blob.arrayBuffer());
  const W = canvas.width, H = canvas.height;
  const parcalar = [], ofset = [];
  let uz = 0;
  const yaz = p => { const b = typeof p === 'string' ? enc.encode(p) : p; parcalar.push(b); uz += b.length; };
  const nesne = (n, govde) => { ofset[n] = uz; yaz(`${n} 0 obj\n${govde}\nendobj\n`); };

  yaz('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  nesne(1, '<< /Type /Catalog /Pages 2 0 R >>');
  nesne(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  nesne(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${genislikPt.toFixed(2)} ${yukseklikPt.toFixed(2)}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  ofset[4] = uz;
  yaz(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);
  yaz(jpeg);
  yaz('\nendstream\nendobj\n');
  const icerik = `q ${genislikPt.toFixed(2)} 0 0 ${yukseklikPt.toFixed(2)} 0 0 cm /Im0 Do Q`;
  nesne(5, `<< /Length ${icerik.length} >>\nstream\n${icerik}\nendstream`);
  const xref = uz;
  yaz(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map(n => String(ofset[n]).padStart(10, '0') + ' 00000 n \n').join('')}`);
  yaz(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parcalar, { type: 'application/pdf' });
}

/** Çok sayfalı PDF: her canvas bir sayfa (aynı boyut) */
export async function canvaslarPdf(canvaslar, genislikPt, yukseklikPt, kalite = 0.9) {
  const l = []; for (const cv of canvaslar) l.push(await sayfaJpeg(cv, kalite));
  return jpeglerPdf(l, genislikPt, yukseklikPt);
}
/** Canvas → PDF sayfası için JPEG (canvas hemen bırakılabilir; telefonda bellek dostu) */
export async function sayfaJpeg(cv, kalite = 0.9) {
  const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', kalite));
  return { j: new Uint8Array(await blob.arrayBuffer()), W: cv.width, H: cv.height };
}
export function jpeglerPdf(resimler, genislikPt, yukseklikPt) {
  const parcalar = [], ofset = [];
  let uz = 0;
  const yaz = p => { const b = typeof p === 'string' ? enc.encode(p) : p; parcalar.push(b); uz += b.length; };
  const n = resimler.length, sayfaNo = i => 3 + i * 3; // her sayfa: sayfa, resim, içerik
  const w = genislikPt.toFixed(2), h = yukseklikPt.toFixed(2);
  yaz('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  ofset[1] = uz; yaz('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  ofset[2] = uz; yaz(`2 0 obj\n<< /Type /Pages /Kids [${resimler.map((_, i) => sayfaNo(i) + ' 0 R').join(' ')}] /Count ${n} >>\nendobj\n`);
  resimler.forEach((r, i) => {
    const s = sayfaNo(i);
    ofset[s] = uz; yaz(`${s} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 ${s + 1} 0 R >> >> /Contents ${s + 2} 0 R >>\nendobj\n`);
    ofset[s + 1] = uz;
    yaz(`${s + 1} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${r.W} /Height ${r.H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${r.j.length} >>\nstream\n`);
    yaz(r.j); yaz('\nendstream\nendobj\n');
    const icerik = `q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`;
    ofset[s + 2] = uz; yaz(`${s + 2} 0 obj\n<< /Length ${icerik.length} >>\nstream\n${icerik}\nendstream\nendobj\n`);
  });
  const son = 2 + n * 3, xref = uz;
  yaz(`xref\n0 ${son + 1}\n0000000000 65535 f \n`);
  for (let i = 1; i <= son; i++) yaz(String(ofset[i]).padStart(10, '0') + ' 00000 n \n');
  yaz(`trailer\n<< /Size ${son + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parcalar, { type: 'application/pdf' });
}
