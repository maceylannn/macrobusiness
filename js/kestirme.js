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

const adim = (no, baslik, ic) => `<div style="display:flex;gap:12px;padding:12px 0;border-bottom:1px solid var(--cizgi)">
  <div style="flex:none;width:26px;height:26px;background:var(--siyah);color:#fff;display:grid;place-items:center;font-size:13px;font-weight:700">${no}</div>
  <div style="font-size:14.5px;line-height:1.5"><b>${baslik}</b><div style="color:var(--gri)">${ic}</div></div></div>`;
const kod = t => `<code style="background:var(--zemin);padding:1px 5px;font-size:13px;color:var(--siyah)">${t}</code>`;

/** Tek seferlik kurulum rehberi */
export function kurulumRehberi(sonra) {
  const ad = kestirmeAdi();
  altSayfa({
    baslik: 'Alarm Kurulumu',
    govde: `<p class="ipucu" style="margin-top:0;font-size:14px;color:var(--siyah)">Web uygulamaları kendi başına alarm çaldıramaz. iPhone'un <b>Kestirmeler</b> uygulamasıyla bir kez köprü kuruyoruz (yaklaşık 2 dakika). Sonrasında her hatırlatıcı <b>Anımsatıcılar</b>'a bildirimli olarak eklenir; isterseniz <b>Saat</b> uygulamasında sesli alarm da kurulur.</p>
      <div class="bolum"><div class="bolum-baslik"><h2>Kestirmeyi oluşturun</h2><span class="etiket">bir kez</span></div>
      ${adim(1, 'Kestirmeler uygulamasını açın', `Sağ üstteki ${kod('+')} ile yeni kestirme oluşturun. Üstteki adına dokunup ${kod(esc(ad))} yazın (harfi harfine).`)}
      ${adim(2, '"Sözlük Değerini Al" ekleyin', `Arama kutusuna ${kod('sözlük')} yazın → <b>Sözlük Değerini Al</b> (Get Dictionary Value). <br>"Anahtar" yerine ${kod('baslik')} yazın, "Sözlük" kısmına dokunup <b>Kestirme Girdisi</b>'ni seçin.`)}
      ${adim(3, 'İkinci "Sözlük Değerini Al"', `Aynı eylemi bir daha ekleyin: anahtar ${kod('zaman')}, sözlük <b>Kestirme Girdisi</b>.`)}
      ${adim(4, '"Yeni Anımsatıcı Ekle"', `${kod('anımsatıcı')} arayın → <b>Yeni Anımsatıcı Ekle</b> (Add New Reminder). <br>Başlık yerine 2. adımın sonucunu (<b>Sözlük Değeri</b>) seçin. <b>Uyar</b>'ı açın → "Tarihte/Zamanda" → tarih olarak 3. adımın sonucunu seçin.`)}
      ${adim(5, 'Sesli alarm (isteğe bağlı)', `Bir "Sözlük Değerini Al" daha: anahtar ${kod('alarm')}. Sonra ${kod('eğer')} arayın → <b>Eğer</b> (If): koşul <b>"şudur"</b> ${kod('1')}. İçine ${kod('alarm')} arayıp <b>Alarm Oluştur</b> (Create Alarm) ekleyin: saat = 3. adımın sonucu, etiket = 2. adımın sonucu.`)}
      ${adim(6, 'Bitti', `Sağ üstteki <b>Bitti</b>'ye dokunun. İlk çalıştırmada iPhone izin sorarsa <b>Her Zaman İzin Ver</b> deyin.`)}
      </div>
      <p class="ipucu">Kestirmenin adını farklı yazdıysanız buraya da aynısını yazın:</p>
      <label class="alan"><span>Kestirme adı</span><input id="ks-ad" value="${esc(ad)}"></label>
      <button class="btn ikincil blok" id="ks-test" style="margin-top:12px">${IKON.takvim} 2 dakika sonrası için deneme</button>
      <p class="ipucu">Deneme bildirimi 2 dakika içinde gelmeli. Gelmezse Ayarlar › Anımsatıcılar › Bildirimler'in açık olduğunu kontrol edin.</p>`,
    alt: `<button class="btn blok" id="ks-tamam">Kurdum, devam et</button>`,
  });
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
