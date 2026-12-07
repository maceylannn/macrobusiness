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
