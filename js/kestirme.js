// iPhone'da gerçek alarm ve bildirim: Apple "Kestirmeler" (Shortcuts) uygulaması üzerinden.
// Web uygulamaları kendi başına alarm çaldıramaz; bu yüzden tek seferlik kurulan "MacroBusiness"
// kestirmesi, Anımsatıcılar'a bildirimli bir öğe ekler ve istenirse Saat uygulamasında alarm kurar.
import { db, kaydet } from './store.js';
import { $, esc, altSayfa, bildir, IKON } from './util.js';

const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const kestirmeAdi = () => db().ayar?.kestirme || 'MacroBusiness';

/** "2026-12-08T21:30" → { tarih: "8 Aralık 2026 21:30", saat: "21:30" } */
function zamanMetni(z) {
  const d = new Date(z);
  const p = n => String(n).padStart(2, '0');
  const saat = `${p(d.getHours())}:${p(d.getMinutes())}`;
  return { tarih: `${d.getDate()} ${AYLAR[d.getMonth()]} ${d.getFullYear()} ${saat}`, saat };
}

/**
 * Kestirmeyi çalıştırır. girdi: { baslik, zaman: "YYYY-MM-DDTHH:MM", not, alarm: bool }
 * Kestirme metin girdisini sözlük olarak okur: baslik, zaman, saat, not, alarm ("1"/"0").
 */
export function kestirmeCalistir({ baslik, zaman, not = '', alarm = false }) {
  if (!db().ayar?.kestirmeKuruldu) { kurulumRehberi(() => kestirmeCalistir({ baslik, zaman, not, alarm })); return; }
  const z = zamanMetni(zaman);
  const veri = JSON.stringify({ baslik, zaman: z.tarih, saat: z.saat, not, alarm: alarm ? '1' : '0' });
  location.href = `shortcuts://run-shortcut?name=${encodeURIComponent(kestirmeAdi())}&input=text&text=${encodeURIComponent(veri)}`;
}

// ---- Görselli rehber: her adım bir iPhone ekranı çizimi + kısa açıklama ----
const tel = (ic, ust = '') => `<div class="ks-tel"><div class="ks-durum"><span>9:41</span><span>●●● ▮</span></div>${ust}<div class="ks-ekran">${ic}</div></div>`;
const kutu = (t, vurgu) => `<span class="ks-hap${vurgu ? ' vurgu' : ''}">${t}</span>`;
const eylem = (renk, ikon, ic, vurgu) => `<div class="ks-eylem${vurgu ? ' vurgu' : ''}"><i style="background:${renk}">${ikon}</i><div>${ic}</div></div>`;
const no = n => `<b class="ks-no">${n}</b>`;
const ustBar = (sol, orta, sag, vurgu) => `<div class="ks-ustbar"><span>${sol}</span><b>${orta}</b><span class="${vurgu === 'sag' ? 'ks-dokun' : ''}">${sag}</span></div>`;
const MAVI = '#2F7CF6', TURUNCU = '#F0A030', SARI = '#E8B10A', GRI = '#8E8E93';

function adimlar(ad) {
  const sozluk1 = eylem(TURUNCU, '{ }', `${kutu('Kestirme Girdisi')} içindeki ${kutu('baslik')} değerini al`);
  const sozluk2 = eylem(TURUNCU, '{ }', `${kutu('Kestirme Girdisi')} içindeki ${kutu('zaman')} değerini al`);
  return [
    { b: 'Kestirmeler uygulamasını açın',
      e: tel(`<div class="ks-liste-bas">Tüm Kestirmeler</div><div class="ks-kartlar"><div></div><div></div><div></div><div></div></div>`, ustBar('', '', '<b style="font-size:22px">+</b>', 'sag')),
      m: `iPhone'unuzda <b>Kestirmeler</b> uygulamasını açın (silinmişse App Store'dan ücretsiz indirebilirsiniz). Sağ üstteki <b>+</b> işaretine dokunun.`,
      ek: `<a class="btn ikincil blok" href="shortcuts://" style="margin-top:12px;text-decoration:none">Kestirmeler'i aç</a>` },
    { b: `Adını “${esc(ad)}” yapın`,
      e: tel(`<div class="ks-menu"><div>Yeniden Adlandır</div><div>Simge Seç</div></div><div class="ks-ara">Eylem ara</div>`, `<div class="ks-ustbar"><span></span><b class="ks-dokun">Yeni Kestirme ⌄</b><span>Bitti</span></div>`),
      m: `En üstteki <b>Yeni Kestirme</b> yazısına dokunun → <b>Yeniden Adlandır</b> → <b>${esc(ad)}</b> yazın. Harfler birebir aynı olmalıdır (büyük M, büyük B, boşluksuz).` },
    { b: 'Başlığı okuyan eylemi ekleyin',
      e: tel(`<div class="ks-ara dolu">🔍 sözlük</div>${eylem(TURUNCU, '{ }', '<b>Sözlük Değerini Al</b>', true)}<div class="ks-ok">⬇︎ eklenince</div>${sozluk1}`, ustBar('', esc(ad), 'Bitti')),
      m: `Alttaki arama kutusuna <b>sözlük</b> yazın ve <b>Sözlük Değerini Al</b> eylemine dokunun. Eklenen satırda mavi kutuları doldurun:<br>• <b>Anahtar</b> kutusuna <code>baslik</code> yazın.<br>• <b>Sözlük</b> kutusuna dokunun → <b>Kestirme Girdisi</b>'ni seçin.` },
    { b: 'Tarihi okuyan eylemi ekleyin',
      e: tel(`${no(1)}${sozluk1}${no(2)}${eylem(TURUNCU, '{ }', `${kutu('Kestirme Girdisi')} içindeki ${kutu('zaman', true)} değerini al`, true)}`, ustBar('', esc(ad), 'Bitti')),
      m: `Aynı eylemi bir kez daha ekleyin (yine <b>sözlük</b> diye arayın). Bu sefer <b>Anahtar</b> kutusuna <code>zaman</code> yazın; Sözlük yine <b>Kestirme Girdisi</b> olsun.` },
    { b: 'Anımsatıcıyı ekleyin',
      e: tel(`${no(1)}${sozluk1}${no(2)}${sozluk2}${no(3)}${eylem('#FF3B30', '☑︎', `${kutu('Sözlük Değeri 1', true)} öğesini ${kutu('Anımsatıcılar')} listesine ekle<div class="ks-alt">Uyar: ${kutu('Zamanda')} · ${kutu('Sözlük Değeri 2', true)}</div>`, true)}`, ustBar('', esc(ad), 'Bitti')),
      m: `<b>anımsatıcı</b> diye arayın → <b>Yeni Anımsatıcı Ekle</b>.<br>• <b>Anımsatıcı</b> kutusuna dokunun → <b>Değişken Seç</b> → 1. satırdaki turuncu eyleme dokunun (başlık).<br>• Satırın sağındaki <b>›</b> okuna dokunup ayrıntıları açın: <b>Uyar</b> → <b>Zamanda</b> → tarih kutusunda <b>Değişken Seç</b> → 2. satıra dokunun (tarih).` },
    { b: 'Sesli alarm ekleyin (isteğe bağlı)',
      e: tel(`${no(4)}${eylem(TURUNCU, '{ }', `${kutu('Kestirme Girdisi')} içindeki ${kutu('alarm')} değerini al`)}${no(5)}${eylem(GRI, 'Y', `<b>Eğer</b> ${kutu('Sözlük Değeri 4')} ${kutu('şudur')} ${kutu('1', true)}`, true)}<div class="ks-ic">${eylem(SARI, '⏰', `${kutu('Sözlük Değeri 2')} için alarm oluştur`, true)}</div>${eylem(GRI, '', '<b>Eğer Sonu</b>')}`, ustBar('', esc(ad), 'Bitti')),
      m: `Telefonun alarm gibi çalmasını da istiyorsanız:<br>• Bir <b>Sözlük Değerini Al</b> daha ekleyin, anahtarı <code>alarm</code> olsun.<br>• <b>eğer</b> diye arayın → <b>Eğer</b>: koşulu <b>şudur</b>, değeri <code>1</code>.<br>• <b>alarm</b> diye arayıp <b>Alarm Oluştur</b>'u Eğer'in içine sürükleyin; saat kutusuna 2. satırı seçin.<br><span style="color:var(--gri)">Bu adımı atlarsanız hatırlatıcılar yine bildirim olarak gelir.</span>` },
    { b: 'Kaydedin ve deneyin',
      e: tel(`<div class="ks-izin"><b>“${esc(ad)}”, Anımsatıcılar'a erişmek istiyor</b><div><span>İzin Verme</span><span class="ks-dokun">Her Zaman İzin Ver</span></div></div>`, ustBar('', esc(ad), '<b>Bitti</b>', 'sag')),
      m: `Sağ üstteki <b>Bitti</b>'ye dokunun ve MacroBusiness'a geri dönün. Aşağıdaki deneme düğmesine basın. iPhone izin sorarsa <b>Her Zaman İzin Ver</b>'i seçin. 2 dakika içinde bildirim gelirse kurulum tamamdır.`, son: true },
  ];
}

/** Tek seferlik, görselli kurulum rehberi */
export function kurulumRehberi(sonra) {
  const ad = kestirmeAdi();
  const A = adimlar(ad);
  altSayfa({
    baslik: 'Alarm Kurulumu',
    govde: `<p class="ipucu" style="margin-top:0;font-size:14px;color:var(--siyah)">Web uygulamaları telefonda kendi başına alarm çaldıramaz. Bu yüzden iPhone'un <b>Kestirmeler</b> uygulamasında bir kez küçük bir kestirme oluşturuyoruz (yaklaşık 3 dakika). Sonrasında kaydettiğiniz her hatırlatıcı <b>Anımsatıcılar</b>'a bildirimli olarak eklenir.</p>
      <div class="ks-noktalar" id="ks-nokta">${A.map((_, i) => `<button data-git="${i}" class="${i ? '' : 'secili'}">${i + 1}</button>`).join('')}</div>
      <div class="ks-kaydir" id="ks-kaydir">${A.map((x, i) => `<section class="ks-adim">
        <div class="etiket">Adım ${i + 1} / ${A.length}</div><h4>${x.b}</h4>${x.e}<p class="ks-metin">${x.m}</p>${x.ek || ''}
        ${x.son ? `<label class="alan" style="margin-top:12px"><span>Kestirme adı (farklı yazdıysanız düzeltin)</span><input id="ks-ad" value="${esc(ad)}"></label>
          <button class="btn ikincil blok" id="ks-test" style="margin-top:10px">${IKON.takvim} Deneme: 2 dakika sonra bildirim</button>
          <p class="ipucu">Bildirim gelmezse Ayarlar › Anımsatıcılar › Bildirimler'in açık olduğunu kontrol edin.</p>` : ''}
      </section>`).join('')}</div>
      <div class="yatay ks-gezin"><button class="btn ikincil" id="ks-geri">Geri</button><button class="btn" id="ks-ileri">İleri</button></div>`,
    alt: `<button class="btn blok" id="ks-tamam">Kurdum, devam et</button>`,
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
  const adKaydet = () => { db().ayar ??= {}; db().ayar.kestirme = $('#ks-ad').value.trim() || 'MacroBusiness'; };
  $('#ks-test').onclick = () => {
    adKaydet(); db().ayar.kestirmeKuruldu = true; kaydet(true);
    const z = new Date(Date.now() + 2 * 60000);
    const p = n => String(n).padStart(2, '0');
    kestirmeCalistir({ baslik: 'MacroBusiness deneme', zaman: `${z.getFullYear()}-${p(z.getMonth() + 1)}-${p(z.getDate())}T${p(z.getHours())}:${p(z.getMinutes())}`, alarm: true });
  };
  $('#ks-tamam').onclick = () => {
    adKaydet(); db().ayar.kestirmeKuruldu = true; kaydet(true); bildir('Alarm köprüsü hazır');
    if (sonra) sonra(); else document.querySelector('[data-kapat]')?.click();
  };
}
