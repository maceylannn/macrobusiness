// Alarmlar & hatırlatıcılar. Bildirim/alarm, Kestirmeler köprüsüyle (kestirme.js) iPhone'a kurulur.
import { db, kaydet } from './store.js';
import { $, $$, esc, id, tarihYazi, saatYazi, tarihStr, altSayfa, altKapat, bildir, IKON, onay } from './util.js';
import { kestirmeCalistir, kurulumRehberi } from './kestirme.js';

const TEKRAR = { yok: 'Tek sefer', gunluk: 'Her gün', haftaici: 'Hafta içi', haftalik: 'Her hafta', aylik: 'Her ay' };
const HAZIR = [
  { baslik: 'Ciro mesajını gönder', saat: '21:30', tekrar: 'gunluk' },
  { baslik: 'Delist stok kontrolü', saat: '10:00', tekrar: 'haftalik' },
  { baslik: 'Milli Piyango stok sayımı', saat: '18:00', tekrar: 'gunluk' },
  { baslik: 'Kampanya etiketlerini değiştir', saat: '08:30', tekrar: 'yok' },
];
let sekme = 'yaklasan';

/** Tekrarlayan hatırlatıcının bir sonraki zamanı */
export function sonraki(h, simdi = new Date()) {
  let t = new Date(h.zaman);
  if (isNaN(t)) return null;
  if (h.tekrar === 'yok' || t >= simdi) return t;
  const ileri = { gunluk: d => d.setDate(d.getDate() + 1), haftaici: d => d.setDate(d.getDate() + 1), haftalik: d => d.setDate(d.getDate() + 7), aylik: d => d.setMonth(d.getMonth() + 1) }[h.tekrar];
  let say = 0;
  while ((t < simdi || (h.tekrar === 'haftaici' && [0, 6].includes(t.getDay()))) && say++ < 2000) ileri(t);
  return t;
}
const gecikti = h => !h.tamam && h.tekrar === 'yok' && new Date(h.zaman) < new Date();
export const bekleyenSayi = () => (db()?.hatirlaticilar || []).filter(gecikti).length;

function grupAdi(t) {
  const b = tarihStr(new Date()), y = new Date(); y.setDate(y.getDate() + 1);
  const s = tarihStr(t);
  if (s < b) return 'Gecikmiş';
  if (s === b) return 'Bugün';
  if (s === tarihStr(y)) return 'Yarın';
  return tarihYazi(s, true);
}

export function goster(g) {
  const d = db();
  const tum = d.hatirlaticilar.map(h => ({ h, t: sonraki(h) })).filter(x => x.t);
  const liste = (sekme === 'yaklasan' ? tum.filter(x => !x.h.tamam) : tum.filter(x => x.h.tamam)).sort((a, b) => a.t - b.t);
  let son = '';
  const satirlar = liste.map(({ h, t }) => {
    const gr = grupAdi(t), bas = gr !== son ? `<div class="etiket" style="margin:18px 0 2px">${gr}</div>` : '';
    son = gr;
    return bas + `<div class="kart">
      <button class="ikon-btn" data-tamam="${h.id}" aria-label="Tamamlandı" style="border:1.5px solid ${h.tamam ? 'var(--siyah)' : 'var(--acik)'};width:28px;height:28px;flex:none;background:${h.tamam ? 'var(--siyah)' : 'none'};color:#fff">${h.tamam ? '<svg viewBox="0 0 24 24" style="width:16px"><path d="m5 12 5 5 9-10"/></svg>' : ''}</button>
      <button class="govde" data-ac="${h.id}" style="text-align:left"><div class="bas" style="${h.tamam ? 'text-decoration:line-through;color:var(--gri)' : ''}">${esc(h.baslik)}</div>
        <div class="alt">${TEKRAR[h.tekrar]}${h.not ? ' · ' + esc(h.not) : ''}</div></button>
      <div class="sag"><b style="font-size:17px;color:var(--siyah)">${saatYazi(tarihStr(t) + 'T' + t.toTimeString().slice(0, 5))}</b>${gecikti(h) ? '<br><span class="durum gecikti">Gecikti</span>' : ''}</div></div>`;
  }).join('');
  $('#ust-sag').innerHTML = `<button class="ikon-btn" id="h-kurulum" aria-label="Alarm kurulumu">${IKON.ayar}</button>`;
  $('#h-kurulum').onclick = () => kurulumRehberi();
  const kurulu = d.ayar?.kestirmeKuruldu;
  g.innerHTML = `
    <div class="sayfa-baslik"><div><div class="etiket">Alarm & hatırlatıcı</div><h1>Hatırlat</h1></div></div>
    ${kurulu ? '' : `<button class="kart" id="h-kur" style="background:var(--siyah);color:#fff;padding:14px;margin-bottom:14px;border:0"><div class="govde"><div class="bas">iPhone alarmını bağlayın</div><div class="alt" style="color:#BDBEC2">Yalnızca bir kez, yaklaşık 3 dakika. Sonrasında her hatırlatıcı telefonunuza bildirim olarak gelir; isterseniz alarm da çalar.</div></div>${IKON.ok.replace('<svg', '<svg class="ok" style="color:#fff"')}</button>`}
    <div class="segment"><button data-s="yaklasan" class="${sekme === 'yaklasan' ? 'secili' : ''}">Yaklaşan</button><button data-s="tamam" class="${sekme === 'tamam' ? 'secili' : ''}">Tamamlanan</button></div>
    <div class="liste">${satirlar || `<div class="bos"><b>Hatırlatıcı yok</b>Yeni bir hatırlatıcı ekleyin; kaydettiğinizde iPhone'unuza bildirim olarak kurulur.</div>`}</div>
    <button class="ekle-btn" id="h-yeni">${IKON.arti} Yeni hatırlatıcı</button>
    ${sekme === 'yaklasan' ? `<div class="bolum"><div class="bolum-baslik"><h2>Hızlı ekle</h2><span class="etiket">dokunup düzenleyin</span></div>
      <div class="liste">${HAZIR.map((x, i) => `<button class="kart" data-hazir="${i}"><div class="govde"><div class="bas">${x.baslik}</div><div class="alt">${x.saat} · ${TEKRAR[x.tekrar]}</div></div>${IKON.arti.replace('<svg', '<svg class="ok"')}</button>`).join('')}</div></div>` : ''}`;
  $$('[data-s]', g).forEach(b => b.onclick = () => { sekme = b.dataset.s; yenile(); });
  $$('[data-ac]', g).forEach(b => b.onclick = () => duzenle(d.hatirlaticilar.find(h => h.id === b.dataset.ac)));
  $$('[data-tamam]', g).forEach(b => b.onclick = () => {
    const h = d.hatirlaticilar.find(x => x.id === b.dataset.tamam); h.tamam = !h.tamam; kaydet();
    b.closest('.kart').style.opacity = '.3'; setTimeout(yenile, 250);
  });
  $$('[data-hazir]', g).forEach(b => b.onclick = () => {
    const x = HAZIR[b.dataset.hazir], z = new Date();
    const [hh, mm] = x.saat.split(':'); z.setHours(+hh, +mm, 0, 0); if (z < new Date()) z.setDate(z.getDate() + 1);
    duzenle(null, { baslik: x.baslik, tekrar: x.tekrar, zaman: `${tarihStr(z)}T${x.saat}` });
  });
  $('#h-yeni', g).onclick = () => duzenle(null);
  $('#h-kur', g)?.addEventListener('click', () => kurulumRehberi());
}
function yenile() { window.MB.git('hatirlat'); }

function duzenle(h, sablon = {}) {
  const yeni = !h;
  const z = new Date(Date.now() + 3600000);
  h = h ? { ...h } : { id: id(), baslik: '', zaman: `${tarihStr(z)}T${String(z.getHours()).padStart(2, '0')}:00`, tekrar: 'yok', not: '', alarm: 0, tamam: false, ...sablon };
  altSayfa({
    baslik: yeni ? 'Yeni Hatırlatıcı' : 'Hatırlatıcı',
    govde: `<form id="hf" autocomplete="off">
      <label class="alan"><span>Başlık</span><input name="baslik" value="${esc(h.baslik)}" placeholder="ör. Ciro mesajını gönder" required></label>
      <div class="izgara" style="margin-top:10px">
        <label class="alan"><span>Tarih</span><input type="date" name="tarih" value="${h.zaman.slice(0, 10)}"></label>
        <label class="alan"><span>Saat</span><input type="time" name="saat" value="${h.zaman.slice(11, 16)}"></label>
        <label class="alan"><span>Tekrar</span><select name="tekrar">${Object.entries(TEKRAR).map(([k, v]) => `<option value="${k}" ${k === h.tekrar ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label class="alan"><span>Erken uyarı</span><select name="alarm">${[[0, 'Tam zamanında'], [5, '5 dk önce'], [15, '15 dk önce'], [30, '30 dk önce'], [60, '1 saat önce']].map(([k, v]) => `<option value="${k}" ${+k === +(h.alarm || 0) ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      </div>
      <label class="alan" style="margin-top:10px"><span>Not</span><textarea name="not" rows="2">${esc(h.not)}</textarea></label>
      <label class="anahtar"><span>Sesli alarm da kur<small>Bildirime ek olarak Saat uygulamasında alarm çalar</small></span><input type="checkbox" name="sesli" ${h.sesli ? 'checked' : ''}></label>
      <p class="ipucu">Kaydet'e dokunduğunuzda Kestirmeler kısa bir süre açılır ve hatırlatıcı Anımsatıcılar'a bildirimli olarak eklenir; ardından MacroBusiness'a geri dönebilirsiniz. Tekrarlayan hatırlatıcılarda tekrar ayarını Anımsatıcılar uygulamasında bir kez yapmanız yeterlidir.</p>
      ${yeni ? '' : `<button type="button" class="btn ikincil blok" id="hf-tekrar" style="margin-top:12px">${IKON.takvim} iPhone'a yeniden kur</button>
      <button type="button" class="btn tehlike blok" id="hf-sil" style="margin-top:10px">${IKON.sil} Sil</button>`}
    </form>`,
    alt: `<button class="btn blok" id="hf-kaydet">Kaydet</button>`,
  });
  const f = $('#hf');
  const oku = () => ({ ...h, baslik: f.baslik.value.trim(), zaman: `${f.tarih.value}T${f.saat.value || '09:00'}`, tekrar: f.tekrar.value, alarm: +f.alarm.value, not: f.not.value.trim(), sesli: f.sesli.checked });
  const iphone = x => {
    const once = new Date(new Date(x.zaman).getTime() - (x.alarm || 0) * 60000);
    const p = n => String(n).padStart(2, '0');
    kestirmeCalistir({ baslik: x.baslik, zaman: `${once.getFullYear()}-${p(once.getMonth() + 1)}-${p(once.getDate())}T${p(once.getHours())}:${p(once.getMinutes())}`, not: x.not, alarm: x.sesli });
  };
  const kaydetH = () => {
    const x = oku();
    if (!x.baslik || !f.tarih.value) { bildir('Başlık ve tarih gerekli'); return null; }
    const d = db(), i = d.hatirlaticilar.findIndex(y => y.id === x.id);
    if (i >= 0) d.hatirlaticilar[i] = x; else d.hatirlaticilar.push(x);
    kaydet(); return x;
  };
  $('#hf-kaydet').onclick = () => {
    const x = kaydetH(); if (!x) return;
    altKapat(); bildir('Kaydedildi'); setTimeout(yenile, 300);
    if (new Date(x.zaman) > new Date() || x.tekrar !== 'yok') setTimeout(() => iphone(x), 350);
  };
  $('#hf-tekrar')?.addEventListener('click', () => { const x = kaydetH(); if (x) iphone(x); });
  $('#hf-sil')?.addEventListener('click', () => {
    if (!onay('Hatırlatıcı silinsin mi?')) return;
    const d = db(); d.hatirlaticilar = d.hatirlaticilar.filter(y => y.id !== h.id); kaydet();
    altKapat(); bildir('Silindi'); setTimeout(yenile, 300);
  });
}
