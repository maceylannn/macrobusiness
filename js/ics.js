// iPhone Takvimi'ne alarmlı etkinlik ekleme (.ics)
import { id, dosyaPaylas } from './util.js';

const p = n => String(n).padStart(2, '0');
const yerel = d => `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}00`;
const utc = d => `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}T${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`;
const kac = s => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');

/** etkinlikler: [{baslik, bas: Date, sureDk, not, tekrar: 'yok'|'gunluk'|'haftaici'|'haftalik'|'aylik', alarmDk: [0, 15]}] */
export function icsUret(etkinlikler) {
  const s = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MacroBusiness//TR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const e of etkinlikler) {
    const bit = new Date(e.bas.getTime() + (e.sureDk || 15) * 60000);
    s.push('BEGIN:VEVENT', `UID:${id()}${Date.now()}@macrobusiness`, `DTSTAMP:${utc(new Date())}`,
      `DTSTART;TZID=Europe/Istanbul:${yerel(e.bas)}`, `DTEND;TZID=Europe/Istanbul:${yerel(bit)}`,
      `SUMMARY:${kac(e.baslik)}`);
    if (e.not) s.push(`DESCRIPTION:${kac(e.not)}`);
    const rr = { gunluk: 'FREQ=DAILY', haftaici: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', haftalik: 'FREQ=WEEKLY', aylik: 'FREQ=MONTHLY' }[e.tekrar];
    if (rr) s.push('RRULE:' + rr);
    for (const dk of e.alarmDk || [0]) s.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${kac(e.baslik)}`, `TRIGGER:-PT${dk}M`, 'END:VALARM');
    s.push('END:VEVENT');
  }
  s.push('END:VCALENDAR');
  return s.join('\r\n');
}

export async function takvimeEkle(etkinlikler, dosyaAdi = 'hatirlatici') {
  const metin = icsUret(etkinlikler);
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios) {
    // iOS: takvim dosyasını açınca "Tümünü Ekle" ekranı gelir
    location.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(metin);
    return;
  }
  await dosyaPaylas(new Blob([metin], { type: 'text/calendar' }), dosyaAdi.replace(/[^\wçğıöşüÇĞİÖŞÜ-]+/g, '_') + '.ics');
}
