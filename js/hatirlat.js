// Alarmlar & hatırlatıcılar. Bildirim/alarm, Kestirmeler köprüsüyle (kestirme.js) iPhone'a kurulur.
import { db, kaydet } from './store.js';
import { $, $$, esc, id, tarihYazi, saatYazi, tarihStr, altSayfa, altKapat, bildir, IKON, onay } from './util.js';
import { kestirmeCalistir, kurulumRehberi, kestirmeKurulu } from './kestirme.js';
import { musteriHtml, musteriBagla, bekleyenMusteri } from './musteri.js';
import { belgeHtml, belgeBagla, uyarilanBelgeler, belgeDurum } from './belge.js';
import { yedekGun, yedekPaylas } from './store.js';
import { bugun } from './util.js';
import { eksikButce, ayEkrani, BUTCE_IKON } from './butce.js';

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
  if (h.tekrar === 'yok' || (t >= simdi && h.tekrar !== 'haftaici')) return t;
  if (h.tekrar === 'aylik') { // ayın 31'i kısa aylarda son güne iner, sonraki ay yine 31 olur
    const ilk = new Date(t);
    for (let i = 1; t < simdi && i < 600; i++) { t = new Date(ilk); t.setDate(1); t.setMonth(ilk.getMonth() + i); t.setDate(Math.min(h.gun || ilk.getDate(), new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate())); }
    return t;
  }
  const ileri = { gunluk: d => d.setDate(d.getDate() + 1), haftaici: d => d.setDate(d.getDate() + 1), haftalik: d => d.setDate(d.getDate() + 7) }[h.tekrar];
  if (!ileri) return t;
  let say = 0;
  while ((t < simdi || (h.tekrar === 'haftaici' && [0, 6].includes(t.getDay()))) && say++ < 2000) ileri(t);
  return t;
}
const gecikti = h => !h.tamam && h.tekrar === 'yok' && new Date(h.zaman) < new Date();
export const bekleyenSayi = () => {
  if (!db()) return 0;
  return db().hatirlaticilar.filter(gecikti).length + kampanyaGorevleri().filter(x => !x.tamam).length + uyarilanBelgeler().filter(b => belgeDurum(b).k === 'gecti').length;
};

/* ---------- Kampanya görevleri (kampanya tarihlerinden kendiliğinden) ---------- */
const gunFark = (t, n) => { const d = new Date(t + 'T12:00'); d.setDate(d.getDate() + n); return tarihStr(d); };
export function kampanyaGorevleri() {
  const d = db(), b = bugun(), yarin = gunFark(b, 1), dun = gunFark(b, -1), yapilan = d.ayar?.kampGorev || {};
  const l = [];
  for (const c of d.kampanyalar) {
    if (c.bas === b) l.push({ k: `${c.id}:bas:${b}`, t: 'Bugün başladı: afişleri as, etiketleri değiştir', ad: c.ad });
    else if (c.bas === yarin) l.push({ k: `${c.id}:hazir:${b}`, t: 'Yarın başlıyor: afişleri bas, etiketleri hazırla', ad: c.ad });
    if (c.bit === b) l.push({ k: `${c.id}:son:${b}`, t: 'Bugün son gün: kapanışta afişleri indir', ad: c.ad });
    else if (c.bit === dun) l.push({ k: `${c.id}:bitti:${b}`, t: 'Dün bitti: afişlerin kalktığından emin olun, etiketleri eski fiyata çevirin', ad: c.ad });
  }
  return l.map(x => ({ ...x, tamam: !!yapilan[x.k] }));
}
const BUGUN_IKON = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
function bugunKarti(tum) {
  const b = bugun();
  const bugunkuler = tum.filter(x => !x.h.tamam && tarihStr(x.t) === b);
  const gec = tum.filter(x => gecikti(x.h)).length;
  const gorev = kampanyaGorevleri(), mus = bekleyenMusteri().length, bel = uyarilanBelgeler(), yd = yedekGun();
  const eb = eksikButce();
  const satirlar = [
    ...gorev.map(x => `<button class="bugun-satir gorev ${x.tamam ? 'yapildi' : ''}" data-gorev="${esc(x.k)}"><i class="tikkutu">${x.tamam ? '✓' : ''}</i><span><b>${esc(x.ad)}</b>${esc(x.t)}</span></button>`),
    bugunkuler.length ? `<button class="bugun-satir" data-git="yaklasan-liste"><i class="sayi">${bugunkuler.length}</i><span><b>Bugünkü hatırlatıcılar</b>${bugunkuler.slice(0, 3).map(x => `${x.t.toTimeString().slice(0, 5)} ${esc(x.h.baslik)}`).join(' · ')}</span></button>` : '',
    gec ? `<button class="bugun-satir uyari" data-git="yaklasan-liste"><i class="sayi">${gec}</i><span><b>Geciken hatırlatıcı</b>Aşağıdaki listede "Gecikti" olarak işaretli</span></button>` : '',
    mus ? `<button class="bugun-satir" data-git="musteri"><i class="sayi">${mus}</i><span><b>Haber bekleyen müşteri</b>Ürünü gelenleri arayın ya da WhatsApp'tan yazın</span></button>` : '',
    bel.length ? `<button class="bugun-satir ${bel.some(x => belgeDurum(x).k === 'gecti') ? 'uyari' : ''}" data-git="belge"><i class="sayi">${bel.length}</i><span><b>Süresi yaklaşan belge</b>${bel.slice(0, 2).map(x => esc(x.tur) + ' · ' + belgeDurum(x).uzun.toLocaleLowerCase('tr-TR')).join(' · ')}</span></button>` : '',
    eb ? `<button class="bugun-satir" data-butce="${eb.y}-${eb.a}"><i class="sayi">${BUTCE_IKON}</i><span><b>${eb.ad} bütçesini yükleyin</b>Hedef Ciro her gün otomatik dolsun · dokunun, tabloyu okutun</span></button>` : '',
    yd !== null && yd >= 7 ? `<button class="bugun-satir" data-yedek><i class="sayi">${IKON.paylas}</i><span><b>Yedek alma zamanı</b>${db().ayar?.sonYedek ? `Son yedek ${yd} gün önce` : 'Henüz yedek alınmadı'} · dokunun, dosyayı kendinize gönderin</span></button>` : '',
  ].filter(Boolean);
  return `<section class="bugun-kart"><div class="bugun-bas"><span>${BUGUN_IKON}Bugün</span><small>${tarihYazi(b, true)}</small></div>
    ${satirlar.join('') || '<p class="bugun-bos">Bugün için bekleyen iş yok. Kampanya başlangıç ve bitişleri, belge süreleri ve müşteri dönüşleri burada görünür.</p>'}</section>`;
}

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
  const liste = (sekme === 'tamam' ? tum.filter(x => x.h.tamam) : tum.filter(x => !x.h.tamam)).sort((a, b) => a.t - b.t);
  let son = '';
  const satirlar = liste.map(({ h, t }) => {
    const gr = grupAdi(t), bas = gr !== son ? `<div class="etiket" style="margin:18px 0 2px">${gr}</div>` : '';
    son = gr;
    return bas + `<div class="kart">
      <button class="ikon-btn" data-tamam="${h.id}" aria-label="Tamamlandı" style="border:1.5px solid ${h.tamam ? 'var(--siyah)' : 'var(--acik)'};width:28px;height:28px;flex:none;background:${h.tamam ? 'var(--siyah)' : 'none'};color:var(--beyaz)">${h.tamam ? '<svg viewBox="0 0 24 24" style="width:16px"><path d="m5 12 5 5 9-10"/></svg>' : ''}</button>
      <button class="govde" data-ac="${h.id}" style="text-align:left"><div class="bas" style="${h.tamam ? 'text-decoration:line-through;color:var(--gri)' : ''}">${esc(h.baslik)}</div>
        <div class="alt">${TEKRAR[h.tekrar]}${h.not ? ' · ' + esc(h.not) : ''}</div></button>
      <div class="sag"><b style="font-size:17px;color:var(--siyah)">${saatYazi(tarihStr(t) + 'T' + t.toTimeString().slice(0, 5))}</b>${gecikti(h) ? '<br><span class="durum gecikti">Gecikti</span>' : ''}</div></div>`;
  }).join('');
  $('#ust-sag').innerHTML = `<button class="ikon-btn" id="h-kurulum" aria-label="Hatırlatıcı kurulumu">${IKON.ayar}</button>`;
  $('#h-kurulum').onclick = () => kurulumRehberi();
  const kurulu = kestirmeKurulu();
  g.innerHTML = `
    <div class="sayfa-baslik"><div><div class="etiket">Alarm & hatırlatıcı</div><h1>Hatırlat</h1></div></div>
    ${kurulu ? '' : `<button class="kart" id="h-kur" style="background:var(--panel);color:#fff;padding:14px;margin-bottom:14px;border:0"><div class="govde"><div class="bas">iPhone bildirimlerini bağlayın</div><div class="alt" style="color:#BDBEC2">Hazır kestirmeyi tek dokunuşla yükleyin (yaklaşık 1 dakika). Sonrasında her hatırlatıcı zamanında bildirim olarak gelir.</div></div>${IKON.ok.replace('<svg', '<svg class="ok" style="color:#fff"')}</button>`}
    ${sekme === 'yaklasan' ? bugunKarti(tum) + '<button class="kart" data-git="skt"><div class="govde"><div class="bas">SKT takibi</div><div class="alt">WhatsApp grubundan ay ay kontrol listesi</div></div>' + IKON.ok.replace('<svg', '<svg class="ok"') + '</button><div style="height:14px"></div>' : ''}
    <div class="segment">${[['yaklasan', 'Yaklaşan'], ['musteri', 'Müşteri', bekleyenMusteri().length], ['belge', 'Belgeler', uyarilanBelgeler().length], ['tamam', 'Biten']].map(([k, t, n]) => `<button data-s="${k}" class="${sekme === k ? 'secili' : ''}">${t}${n ? ` · ${n}` : ''}</button>`).join('')}</div>
    ${sekme === 'musteri' ? musteriHtml() : sekme === 'belge' ? belgeHtml() : `
    <div class="liste" id="h-liste">${satirlar || `<div class="bos"><b>Hatırlatıcı yok</b>Yeni bir hatırlatıcı ekleyin; kaydettiğinizde iPhone'unuza bildirim olarak kurulur.</div>`}</div>
    <button class="ekle-btn" id="h-yeni">${IKON.arti} Yeni hatırlatıcı</button>`}
    ${sekme === 'yaklasan' ? `<div class="bolum"><div class="bolum-baslik"><h2>Hızlı ekle</h2><span class="etiket">dokunup düzenleyin</span></div>
      <div class="liste">${HAZIR.map((x, i) => `<button class="kart" data-hazir="${i}"><div class="govde"><div class="bas">${x.baslik}</div><div class="alt">${x.saat} · ${TEKRAR[x.tekrar]}</div></div>${IKON.arti.replace('<svg', '<svg class="ok"')}</button>`).join('')}</div></div>` : ''}`;
  $$('[data-s]', g).forEach(b => b.onclick = () => { sekme = b.dataset.s; yenile(); });
  $$('[data-ac]', g).forEach(b => b.onclick = () => duzenle(d.hatirlaticilar.find(h => h.id === b.dataset.ac)));
  $$('[data-tamam]', g).forEach(b => b.onclick = () => {
    const h = d.hatirlaticilar.find(x => x.id === b.dataset.tamam);
    if (!h.tamam && h.tekrar !== 'yok') { // tekrarlayan iş bitmez: bu seferki yapıldı, sıradaki güne geçer
      const simdi = new Date(), t = sonraki(h), gece = new Date(); gece.setHours(0, 0, 0, 0);
      const bugunku = sonraki(h, gece), gecti = tarihStr(bugunku) === bugun() && bugunku < simdi; // bugünün saati geçtiyse sıradaki zaten ileride
      const ileride = tarihStr(t) !== bugun() && ['gunluk', 'haftaici'].includes(h.tekrar);        // yarının işi bugünden kapanmaz
      const s = gecti || ileride ? t : sonraki(h, new Date(t.getTime() + 60000));
      if (h.tekrar === 'aylik') h.gun ??= t.getDate();
      h.zaman = `${tarihStr(s)}T${s.toTimeString().slice(0, 5)}`; bildir(`Yapıldı · sıradaki ${tarihYazi(tarihStr(s))}`);
    } else h.tamam = !h.tamam;
    kaydet();
    b.closest('.kart').style.opacity = '.3'; setTimeout(yenile, 250);
  });
  $$('[data-hazir]', g).forEach(b => b.onclick = () => {
    const x = HAZIR[b.dataset.hazir], z = new Date();
    const [hh, mm] = x.saat.split(':'); z.setHours(+hh, +mm, 0, 0); if (z < new Date()) z.setDate(z.getDate() + 1);
    duzenle(null, { baslik: x.baslik, tekrar: x.tekrar, zaman: `${tarihStr(z)}T${x.saat}` });
  });
  $('#h-yeni', g)?.addEventListener('click', () => duzenle(null));
  if (sekme === 'musteri') musteriBagla(g, yenile);
  if (sekme === 'belge') belgeBagla(g, yenile);
  $('[data-butce]', g)?.addEventListener('click', e => { const [y, a] = e.currentTarget.dataset.butce.split('-'); ayEkrani(+y, +a, yenile); });
  $$('[data-gorev]', g).forEach(b => b.onclick = () => {
    const k = ((db().ayar ??= {}).kampGorev ??= {});
    if (k[b.dataset.gorev]) delete k[b.dataset.gorev]; else k[b.dataset.gorev] = Date.now();
    kaydet(); b.classList.toggle('yapildi', !!k[b.dataset.gorev]); $('.tikkutu', b).textContent = k[b.dataset.gorev] ? '✓' : ''; window.MB.rozet?.();
  });
  $$('[data-git]', g).forEach(b => b.onclick = () => {
    if (b.dataset.git === 'skt') { window.MB.git('skt'); return; }
    if (b.dataset.git === 'yaklasan-liste') { $('#h-liste')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    sekme = b.dataset.git; yenile();
  });
  $('[data-yedek]', g)?.addEventListener('click', async () => { await yedekPaylas(); yenile(); });
  $('#h-kur', g)?.addEventListener('click', () => kurulumRehberi());
}
function yenile() { window.MB.yenile('hatirlat'); }

function duzenle(h, sablon = {}) {
  const yeni = !h;
  const z = new Date(Date.now() + 3600000);
  h = h ? { ...h } : { id: id(), baslik: '', zaman: `${tarihStr(z)}T${String(z.getHours()).padStart(2, '0')}:00`, tekrar: 'yok', not: '', alarm: 0, tamam: false, ...sablon };
  altSayfa({
    baslik: yeni ? 'Yeni Hatırlatıcı' : 'Hatırlatıcı', koru: true,
    govde: `<form id="hf" autocomplete="off">
      <label class="alan"><span>Başlık</span><input name="baslik" value="${esc(h.baslik)}" placeholder="ör. Ciro mesajını gönder" required></label>
      <div class="izgara" style="margin-top:10px">
        <label class="alan"><span>Tarih</span><input type="date" name="tarih" value="${h.zaman.slice(0, 10)}"></label>
        <label class="alan"><span>Saat</span><input type="time" name="saat" value="${h.zaman.slice(11, 16)}"></label>
        <label class="alan"><span>Tekrar</span><select name="tekrar">${Object.entries(TEKRAR).map(([k, v]) => `<option value="${k}" ${k === h.tekrar ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label class="alan"><span>Erken uyarı</span><select name="alarm">${[[0, 'Tam zamanında'], [5, '5 dk önce'], [15, '15 dk önce'], [30, '30 dk önce'], [60, '1 saat önce']].map(([k, v]) => `<option value="${k}" ${+k === +(h.alarm || 0) ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      </div>
      <label class="alan" style="margin-top:10px"><span>Not</span><textarea name="not" rows="2">${esc(h.not)}</textarea></label>
      <p class="ipucu">Kaydet'e dokunduğunuzda Kestirmeler kısa bir süre açılır ve hatırlatıcı Anımsatıcılar'a bildirimli olarak eklenir; ardından MacroBusiness'a geri dönebilirsiniz. Tekrarlayan hatırlatıcılarda tekrar ayarını Anımsatıcılar uygulamasında bir kez yapmanız yeterlidir.</p>
      ${yeni ? '' : `<button type="button" class="btn ikincil blok" id="hf-tekrar" style="margin-top:12px">${IKON.takvim} iPhone'a yeniden kur</button>
      <button type="button" class="btn tehlike blok" id="hf-sil" style="margin-top:10px">${IKON.sil} Sil</button>`}
    </form>`,
    alt: `<button class="btn blok" id="hf-kaydet">Kaydet</button>`,
  });
  const f = $('#hf');
  const oku = () => ({ ...h, baslik: f.baslik.value.trim(), gun: undefined, zaman: `${f.tarih.value}T${f.saat.value || '09:00'}`, tekrar: f.tekrar.value, alarm: +f.alarm.value, not: f.not.value.trim() });
  const iphone = x => {
    const once = new Date(sonraki(x).getTime() - (x.alarm || 0) * 60000); // geçmiş saatli tekrarlarda sıradaki gün
    const p = n => String(n).padStart(2, '0');
    kestirmeCalistir({ baslik: x.baslik, zaman: `${once.getFullYear()}-${p(once.getMonth() + 1)}-${p(once.getDate())}T${p(once.getHours())}:${p(once.getMinutes())}`, not: x.not });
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
