// Sesle yazma (konuşmayı metne çevirir): tarayıcının konuşma tanıma özelliği, Türkçe.
// Ses tarayıcının/Apple'ın tanıma hizmetinde işlenir; uygulama sesi kaydetmez, saklamaz.
export const MIK_IKON = '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>';
export const dikteDestek = () => !!(window.SpeechRecognition || window.webkitSpeechRecognition);

let acikKayit = null; // aynı anda tek kayıt; ekran değişince ya da uygulama arkaya geçince kapanır
/** Açık kayıt varsa hemen kapatır (o ana dek duyulan yazıya geçer) */
export const dikteDur = () => acikKayit?.();
addEventListener('pagehide', dikteDur);
document.addEventListener('visibilitychange', () => { if (document.hidden) dikteDur(); });
document.addEventListener('mb-sayfa', dikteDur); // alt sayfa açıldı, değişti ya da kapandı

const SESSIZ_SINIR = 60000; // bu kadar süre hiç söz gelmezse kayıt kendiliğinden kapanır

/**
 * Konuşarak yazar. Dokunuş anında çağrılmalı (iPhone mikrofon izni).
 * alan: yazı kutusu ya da onu veren işlev (liste yeniden çizilince kutu değişebilir).
 * op.durum(aktif, araMetin) arayüzü günceller; op.yazildi(kutu) her eklemeden sonra çağrılır.
 * Geriye durdur() döner. Durdurmak tarayıcının yanıtını beklemez: iPhone bazen hiç yanıt vermiyor.
 */
export function dikteBaslat(alan, { durum = () => {}, yazildi = () => {}, hata = () => {} } = {}) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { hata('destek'); return null; }
  dikteDur();
  const kutu = typeof alan === 'function' ? alan : () => alan;
  const t = new SR();
  t.lang = 'tr-TR'; t.continuous = true; t.interimResults = true; t.maxAlternatives = 1;
  let acik = true, sonIslenen = 0, araMetin = '', basladi = 0, hizli = 0, bekle = 0, sessiz = 0;
  const ekle = metin => {
    metin = metin.trim(); const k = kutu(); if (!metin || !k) return;
    const v = k.value, poz = k.selectionEnd ?? v.length;
    const once = v.slice(0, poz), sonra = v.slice(poz);
    const cumleBasi = !once.trim() || /[.!?\n]\s*$/.test(once);
    if (cumleBasi) metin = metin.charAt(0).toLocaleUpperCase('tr-TR') + metin.slice(1);
    const ara = once && !/\s$/.test(once) ? ' ' : '';
    k.value = once + ara + metin + sonra;
    const yeni = (once + ara + metin).length;
    k.setSelectionRange(yeni, yeni);
    yazildi(k);
  };
  const kapat = neden => {
    if (!acik) return;
    acik = false; clearTimeout(bekle); clearTimeout(sessiz);
    if (acikKayit === durdur) acikKayit = null;
    t.onresult = t.onerror = t.onend = null; // geç gelen sonuç kapanan kaydı diriltmesin
    try { t.abort(); } catch {}
    const kalan = araMetin; araMetin = '';
    if (kalan) ekle(kalan);
    durum(false, '');
    if (neden) hata(neden);
  };
  const durdur = () => kapat();
  const sessizKur = () => { clearTimeout(sessiz); sessiz = setTimeout(() => kapat('sessiz'), SESSIZ_SINIR); };
  const basla = () => { sonIslenen = 0; basladi = Date.now(); t.start(); };
  t.onresult = e => {
    if (!acik) return;
    let ara = ''; hizli = 0; sessizKur();
    // bazı telefonlar sonuç listesini baştan başlatır: eski sayaçla yeni sözler atlanmasın
    if (e.results.length < sonIslenen || (sonIslenen && !e.results[sonIslenen - 1].isFinal)) sonIslenen = 0;
    for (let i = sonIslenen ? Math.max(e.resultIndex, sonIslenen) : e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) { sonIslenen = i + 1; araMetin = ''; ekle(r[0].transcript); } else ara += r[0].transcript;
    }
    araMetin = ara; durum(true, ara);
  };
  t.onerror = e => { if (e.error !== 'no-speech' && e.error !== 'aborted') kapat(e.error); };
  // iPhone sessizlikte kendisi durabilir: az bekleyip sürdür; üst üste hemen kapanıyorsa vazgeç (ekranı kilitlemesin)
  t.onend = () => {
    if (!acik) return;
    if (araMetin) { const k = araMetin; araMetin = ''; ekle(k); durum(true, ''); }
    hizli = Date.now() - basladi < 1500 ? hizli + 1 : 0;
    if (hizli >= 3) return kapat('kesildi');
    bekle = setTimeout(() => { if (!acik) return; try { basla(); } catch { kapat('kesildi'); } }, 300);
  };
  try { basla(); } catch { acik = false; t.onresult = t.onerror = t.onend = null; hata('baslamadi'); return null; }
  acikKayit = durdur; sessizKur(); durum(true, '');
  return durdur;
}

export const dikteHataMetni = h => h === 'destek'
  ? 'Bu cihazda sesle yazma açılamadı. Klavyedeki 🎤 tuşuyla dikte edebilirsiniz.'
  : h === 'not-allowed' || h === 'service-not-allowed'
    ? 'Mikrofon izni verilmedi. Ayarlar › Safari › Mikrofon (ya da Ayarlar › Gizlilik › Mikrofon) bölümünden izin verin; olmazsa klavyedeki 🎤 tuşunu kullanın.'
    : h === 'sessiz' ? 'Bir dakikadır ses gelmedi, sesle yazma kapandı.'
    : 'Sesle yazma durdu. Tekrar deneyin ya da klavyedeki 🎤 tuşunu kullanın.';
