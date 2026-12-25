// iPhone'da bildirimli hatırlatıcı: Apple "Kestirmeler" (Shortcuts) uygulaması üzerinden.
// Web uygulamaları kendi başına alarm çaldıramaz. Hazır, imzalı "MacroBusiness" kestirmesi
// (araclar/kestirme_uret.py ile üretilir) iCloud bağlantısından tek dokunuşla yüklenir;
// metin girdisindeki JSON'u okuyup Anımsatıcılar'a zamanında uyaran bir öğe ekler.
import { db, kaydet } from './store.js';
import { $, esc, altSayfa, bildir, IKON } from './util.js';

// Ad "MacroBusiness Hatırlat": eski denemelerdeki "MacroBusiness" kopyalarıyla karışmasın diye.
// Ayar anahtarları da yeni (kestirme2 / kestirmeKuruldu2), böylece eski kurulum rehberi yeniden görünür.
export const VARSAYILAN_AD = 'MacroBusiness Hatırlat';
export const kestirmeAdi = () => db().ayar?.kestirme2 || VARSAYILAN_AD;
export const kestirmeKurulu = () => !!db().ayar?.kestirmeKuruldu2;
const ICLOUD = 'https://www.icloud.com/shortcuts/6674e152fca444a4b33aa7155e451201';
const DOSYA = 'kestirme/MacroBusiness.shortcut';

/** "2026-12-08T21:30" → "2026-12-08 21:30" (her dilde tarih olarak okunur) */
function zamanMetni(z) {
  const d = new Date(z), p = n => String(n).padStart(2, '0');
  return { tarih: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`, saat: `${p(d.getHours())}:${p(d.getMinutes())}` };
}

/** Kestirmeyi çalıştırır. girdi: { baslik, zaman: "YYYY-MM-DDTHH:MM", not } */
export function kestirmeCalistir({ baslik, zaman, not = '', alarm = false }) {
  if (!kestirmeKurulu()) { kurulumRehberi(() => kestirmeCalistir({ baslik, zaman, not, alarm })); return; }
  const z = zamanMetni(zaman);
  const veri = JSON.stringify({ baslik, zaman: z.tarih, saat: z.saat, not: not || ' ', alarm: alarm ? '1' : '0' });
  location.href = `shortcuts://run-shortcut?name=${encodeURIComponent(kestirmeAdi())}&input=text&text=${encodeURIComponent(veri)}`;
}

// ---- Rehber: iPhone ekranı çizimleri (koyu tema, iOS 26 görünümü) ----
const tel = (ic, ust = '') => `<div class="ks-tel koyu"><div class="ks-durum"><span>9:41</span><span>●●● ▮</span></div>${ust}<div class="ks-ekran">${ic}</div></div>`;
const ustBar = (orta, sag = '', vurgu) => `<div class="ks-ustbar"><span></span><b>${orta}</b><span class="${vurgu ? 'ks-dokun' : ''}">${sag}</span></div>`;

function adimlar(ad) {
  return [
    { b: 'Eski denemeleri silin',
      e: tel(`<div class="ks-liste-bas">Kestirmeler</div><div class="ks-kartlar tek"><div class="ks-kk"><span>MacroBusiness</span></div><div></div></div>
        <div class="ks-menu koyu"><div>Düzenle</div><div>Paylaş</div><div class="ks-sil ks-dokun">Sil</div></div>`),
      m: `<b>Kestirmeler</b> uygulamasında adı yalnızca <b>MacroBusiness</b> veya <b>MacroBusiness 1</b> olan kartlar varsa silin: karta <b>basılı tutun</b> → <b>Sil</b>. Bunlar eski denemelerdir.<br><span style="color:var(--gri)">Yoksa bu adımı atlayın. <b>${esc(ad)}</b> zaten listedeyse silmeyin, 3. adıma geçin.</span>`,
      ek: `<a class="btn ikincil blok" href="shortcuts://" style="margin-top:12px;text-decoration:none">Kestirmeler'i aç</a>` },
    { b: 'Hazır kestirmeyi yükleyin',
      e: tel(`<div class="ks-ekle"><div class="ks-ekle-ikon">☑︎</div><b>${esc(ad)}</b><small>Sözlük Al · Değer Al · Yeni Anımsatıcı Ekle</small>
        <div class="ks-ekle-btn ks-dokun">Kestirme Ekle</div><span>Ekleme</span></div>`),
      m: `Aşağıdaki <b>Kestirmeyi yükle</b> düğmesine dokunun. Apple'ın iCloud sayfası açılır: <b>Kestirmeyi Al</b>'a, Kestirmeler açılınca <b>Kestirme Ekle</b>'ye basın.<br><span style="color:var(--gri)">iCloud'a aynı Apple hesabıyla girilen Mac'te kurulduysa kestirme telefonda kendiliğinden de görünebilir; o zaman bu adımı atlayın.</span>`,
      ek: `<a class="btn blok" id="ks-yukle" href="${ICLOUD}" target="_blank" rel="noopener" style="margin-top:12px;text-decoration:none">${IKON.arti} Kestirmeyi yükle</a>
        <p class="ipucu">Açılmazsa: <a href="${DOSYA}" download="${esc(ad)}.shortcut">dosyayı indirin</a> ve Mac'te açıp ekleyin; iCloud ile telefona gelir.</p>` },
    { b: 'İzin verin ve deneyin',
      e: tel(`<div class="ks-izin koyu"><b>“${esc(ad)}” Anımsatıcılar'a erişmek istiyor</b><div class="ks-izin-3"><span class="ks-dokun">Her Zaman İzin Ver</span><span>Bir Kez İzin Ver</span><span>İzin Verme</span></div></div>`),
      m: `<b>Deneme</b> düğmesine dokunun. İlk seferde iPhone izin sorar: <b>Her Zaman İzin Ver</b>'i seçin. Ardından MacroBusiness'a geri dönün. Anımsatıcılar'da "MacroBusiness deneme" görünür ve <b>2 dakika sonra</b> bildirim gelir.<br><span style="color:var(--gri)">Kestirmeyi Kestirmeler içindeki ▶ ile çalıştırmayın: veri olmadan çalışamaz ve "kendi başına çalışmaz" uyarısı verir. Her zaman MacroBusiness'tan tetiklenir.</span>`, son: true },
  ];
}

/** Tek seferlik kurulum rehberi */
export function kurulumRehberi(sonra) {
  const ad = kestirmeAdi();
  const A = adimlar(ad);
  altSayfa({
    baslik: 'Hatırlatıcı Kurulumu',
    govde: `<p class="ipucu" style="margin-top:0;font-size:14px;color:var(--siyah)">Web uygulamaları telefonda kendi başına bildirim kuramaz. Bunun için hazır bir <b>Kestirmeler</b> kestirmesi kullanıyoruz. Elle bir şey oluşturmanız gerekmez; tek dokunuşla yüklenir (yaklaşık 1 dakika).</p>
      <div class="ks-noktalar" id="ks-nokta">${A.map((_, i) => `<button data-git="${i}" class="${i ? '' : 'secili'}">${i + 1}</button>`).join('')}</div>
      <div class="ks-kaydir" id="ks-kaydir">${A.map((x, i) => `<section class="ks-adim">
        <div class="etiket">Adım ${i + 1} / ${A.length}</div><h4>${x.b}</h4>${x.e}<p class="ks-metin">${x.m}</p>${x.ek || ''}
        ${x.son ? `<button class="btn blok" id="ks-test" style="margin-top:12px">${IKON.takvim} Deneme: 2 dakika sonra bildirim</button>
          <p class="ipucu">Bildirim gelmezse: Ayarlar › Uygulamalar › Anımsatıcılar › Bildirimler açık olmalı.</p>
          <details class="ks-detay"><summary>Kestirmenin adını değiştirdiyseniz</summary><label class="alan" style="margin-top:8px"><span>Kestirme adı (birebir aynı)</span><input id="ks-ad" value="${esc(ad)}"></label></details>` : ''}
      </section>`).join('')}</div>
      <div class="yatay ks-gezin"><button class="btn ikincil" id="ks-geri">Geri</button><button class="btn" id="ks-ileri">İleri</button></div>`,
    alt: `<button class="btn blok" id="ks-tamam">Kurulum tamam</button>`,
  });
  const kay = $('#ks-kaydir'), noktalar = [...document.querySelectorAll('#ks-nokta button')];
  const simdi = () => Math.round(kay.scrollLeft / kay.clientWidth);
  const git = i => { i = Math.max(0, Math.min(A.length - 1, i)); kay.scrollTo({ left: i * kay.clientWidth, behavior: 'smooth' }); };
  kay.addEventListener('scroll', () => {
    const i = simdi();
    noktalar.forEach((b, k) => b.classList.toggle('secili', k === i));
    $('#ks-geri').disabled = i === 0;
    $('#ks-ileri').textContent = i === A.length - 1 ? 'Başa dön' : 'İleri';
  }, { passive: true });
  $('#ks-geri').disabled = true;
  noktalar.forEach(b => b.onclick = () => git(+b.dataset.git));
  $('#ks-geri').onclick = () => git(simdi() - 1);
  $('#ks-ileri').onclick = () => git(simdi() === A.length - 1 ? 0 : simdi() + 1);
  $('#ks-yukle').addEventListener('click', () => setTimeout(() => git(2), 1500));
  const adKaydet = () => { db().ayar ??= {}; db().ayar.kestirme2 = ($('#ks-ad')?.value || '').trim() || VARSAYILAN_AD; };
  $('#ks-test').onclick = () => {
    adKaydet(); db().ayar.kestirmeKuruldu2 = true; kaydet(true);
    const z = new Date(Date.now() + 2 * 60000), p = n => String(n).padStart(2, '0');
    kestirmeCalistir({ baslik: 'MacroBusiness deneme', zaman: `${z.getFullYear()}-${p(z.getMonth() + 1)}-${p(z.getDate())}T${p(z.getHours())}:${p(z.getMinutes())}`, not: 'Kurulum denemesi' });
  };
  $('#ks-tamam').onclick = () => {
    adKaydet(); db().ayar.kestirmeKuruldu2 = true; kaydet(true); bildir('Hatırlatıcı köprüsü hazır');
    document.querySelector('[data-kapat]')?.click();
    if (sonra) setTimeout(sonra, 300);
  };
}
