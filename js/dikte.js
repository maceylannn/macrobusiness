// Sesle yazma (konuşmayı metne çevirir): tarayıcının konuşma tanıma özelliği, Türkçe.
// Ses tarayıcının/Apple'ın tanıma hizmetinde işlenir; uygulama sesi kaydetmez, saklamaz.
export const MIK_IKON = '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>';
export const dikteDestek = () => !!(window.SpeechRecognition || window.webkitSpeechRecognition);

/**
 * textarea'ya konuşarak yazar. Dokunuş anında çağrılmalı (iPhone mikrofon izni).
 * op.durum(aktif, araMetin) arayüzü günceller; op.yazildi() her kesin sonuçtan sonra çağrılır.
 * Geriye durdur() döner.
 */
export function dikteBaslat(alan, { durum = () => {}, yazildi = () => {}, hata = () => {} } = {}) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { hata('destek'); return null; }
  const t = new SR();
  t.lang = 'tr-TR'; t.continuous = true; t.interimResults = true; t.maxAlternatives = 1;
  let acik = true, sonIslenen = 0;
  const ekle = metin => {
    metin = metin.trim(); if (!metin) return;
    const v = alan.value, poz = alan.selectionEnd ?? v.length;
    const once = v.slice(0, poz), sonra = v.slice(poz);
    const cumleBasi = !once.trim() || /[.!?\n]\s*$/.test(once);
    if (cumleBasi) metin = metin.charAt(0).toLocaleUpperCase('tr-TR') + metin.slice(1);
    const ara = once && !/\s$/.test(once) ? ' ' : '';
    alan.value = once + ara + metin + sonra;
    const yeni = (once + ara + metin).length;
    alan.setSelectionRange(yeni, yeni);
    yazildi();
  };
  t.onresult = e => {
    let ara = '';
    for (let i = Math.max(e.resultIndex, sonIslenen); i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) { ekle(r[0].transcript); sonIslenen = i + 1; } else ara += r[0].transcript;
    }
    durum(true, ara);
  };
  t.onerror = e => {
    if (e.error === 'no-speech' || e.error === 'aborted') return;
    acik = false; durum(false, ''); hata(e.error);
  };
  // iPhone sessizlikte durdurabilir: kullanıcı durdurmadıysa yeniden başlat
  t.onend = () => { if (acik) { sonIslenen = 0; try { t.start(); } catch { acik = false; durum(false, ''); } } else durum(false, ''); };
  try { t.start(); } catch { hata('baslamadi'); return null; }
  durum(true, '');
  return () => { acik = false; try { t.stop(); } catch {} durum(false, ''); };
}

export const dikteHataMetni = h => h === 'destek'
  ? 'Bu cihazda sesle yazma açılamadı. Klavyedeki 🎤 tuşuyla dikte edebilirsiniz.'
  : h === 'not-allowed' || h === 'service-not-allowed'
    ? 'Mikrofon izni verilmedi. Ayarlar › Safari › Mikrofon (ya da Ayarlar › Gizlilik › Mikrofon) bölümünden izin verin; olmazsa klavyedeki 🎤 tuşunu kullanın.'
    : 'Sesle yazma durdu. Tekrar deneyin ya da klavyedeki 🎤 tuşunu kullanın.';
