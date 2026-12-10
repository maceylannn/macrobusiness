// Üstteki macrocenter logosu üç parça: "macro", ▲, "center". Açılışta birleşir; her geçişte ▲ zıplar,
// ana sayfada ▲ kırmızıya döner. Görsel aynı dosyadır (img/logo_siyah.png), yalnızca parçalar hareket eder.
const $ = s => document.querySelector(s);
export function logoKur() {
  const b = $('#ust-logo'); if (!b || b.querySelector('.lg')) return;
  b.innerHTML = '<span class="lg" aria-hidden="true"><i class="lg-a"></i><i class="lg-u"></i><i class="lg-b"></i></span><span class="lg-sr">macrocenter</span>';
}
const oynat = (sinif, ms) => {
  const l = $('#ust-logo .lg'); if (!l || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  l.classList.remove(sinif); void l.offsetWidth; l.classList.add(sinif);
  clearTimeout(l['_' + sinif]); l['_' + sinif] = setTimeout(() => l.classList.remove(sinif), ms);
};
export const logoGiris = () => oynat('lg-giris', 1500);
export const logoZipla = () => oynat('lg-zipla', 700);
export const logoEv = ev => $('#ust-logo .lg')?.classList.toggle('lg-ev', ev);
