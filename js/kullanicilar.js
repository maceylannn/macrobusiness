// Kullanıcılar (Users): erişim talebi, kayıt bağlantısı ve mağaza bazlı kullanıcı klasörleri.
// Sunucu yok: başka telefondaki kayıt admin'e WhatsApp mesajıyla gelir. Mesajdaki "MBU-…" kayıt kodu
// Admin Paneli › Kullanıcılar'a yapıştırılınca kişi mağazasının klasörüne düşer.
// Bu bölümdeki ad, sicil ve mağaza bilgileri yalnızca admin'in telefonunda (localStorage) durur.
import { $, $$, esc, altSayfa, bildir, onay, kopyala } from './util.js';

export const WHATSAPP = 'https://wa.me/maceylannn';
const USERS = 'macrobusiness.users', BAG = 'macrobusiness.baglantilar', PROFIL = 'macrobusiness.profil';
const oku = (k, v) => { try { return JSON.parse(localStorage.getItem(k)) ?? v; } catch { return v; } };
const yaz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const b64 = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64coz = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
const tarih = t => new Date(t).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(' ', ' · ');
const kucuk = s => (s || '').toLocaleLowerCase('tr-TR').trim();
/** "bornova macrocenter" → "Bornova Macrocenter" */
export const magazaYaz = s => (s || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr-TR').replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toLocaleUpperCase('tr-TR'));
export const adYaz = magazaYaz;

/* ---------- Bu telefonun sahibi (kayıtta yazılan bilgiler) ---------- */
export const profil = () => oku(PROFIL, null);
export const profilYaz = p => yaz(PROFIL, p);

/* ---------- Kayıt kodu ve WhatsApp mesajı ---------- */
export function kayitKodu({ sicil, ad, magaza, kod, tur, bag }) {
  return 'MBU-' + b64(JSON.stringify({ s: sicil, a: ad, m: magaza, k: kod || '', d: tur === 'kayit' ? 'k' : 't', b: bag || '', t: Date.now() }));
}
export function kayitMesaji(b) {
  const kayit = b.tur === 'kayit';
  return [
    `*MACROBUSINESS · ${kayit ? 'YENİ KAYIT' : 'ERİŞİM TALEBİ'}*`,
    '━━━━━━━━━━━━',
    `*Ad Soyad:* ${b.ad}`,
    `*Sicil:* ${b.sicil}`,
    `*Mağaza:* ${b.magaza}`,
    `*Mağaza kodu:* ${b.kod || '—'}`,
    `*${kayit ? 'Durum' : 'Talep'}:* ${kayit ? 'Kayıt bağlantısıyla kullanıcı olarak girdi' : 'Kullanıcı erişimi'}`,
    `*Tarih:* ${tarih(Date.now())}`,
    '━━━━━━━━━━━━',
    'Admin Paneli › Kullanıcılar › mesajı yapıştırın',
    kayitKodu(b),
  ].join('\n');
}
/** WhatsApp'ı hazır mesajla açar; mesaj ayrıca panoya kopyalanır (yazı gelmezse yapıştırılır) */
export function whatsappGonder(metin) {
  kopyala(metin).catch?.(() => {});
  window.open(`${WHATSAPP}?text=${encodeURIComponent(metin)}`, '_blank');
}

/* ---------- Kayıt bağlantıları (admin) ---------- */
export const baglantilar = () => oku(BAG, []);
export const baglantiAdresi = b => `${location.origin}${location.pathname}#kayit=${b64(JSON.stringify({ i: b.id, m: b.magaza || '', k: b.kod || '', e: b.bitis || 0, a: b.ad || '' }))}`;
/** Açılan bağlantıyı çözer: {v} ya da {hata} */
export function baglantiCoz(parca) {
  try {
    const v = JSON.parse(b64coz(parca));
    if (!v.i) throw 0;
    if (v.e && Date.now() > v.e) return { hata: 'Bu kayıt bağlantısının süresi dolmuş.', v };
    return { v };
  } catch { return { hata: 'Kayıt bağlantısı okunamadı.' }; }
}
const SURE = [['1', '1 gün', 864e5], ['7', '7 gün', 7 * 864e5], ['30', '30 gün', 30 * 864e5], ['0', 'Süresiz', 0]];
const bagDurum = b => b.iptal ? ['iptal', 'İptal edildi'] : b.bitis && Date.now() > b.bitis ? ['bitti', 'Süresi doldu'] : ['aktif', b.bitis ? 'Aktif · ' + new Date(b.bitis).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }) + "'e kadar" : 'Aktif · süresiz'];

/* ---------- Users kayıtları ---------- */
export const users = () => oku(USERS, {});
/** Yapıştırılan metindeki tüm MBU- kodlarını işler. {eklenen:[], hata} */
export function kodlariIsle(metin, { kisiler, kisiEkle }) {
  const kodlar = (metin || '').match(/MBU-[A-Za-z0-9_-]{10,}/g) || [];
  if (!kodlar.length) return { hata: 'Mesajda kayıt kodu (MBU-…) bulunamadı. Mesajın tamamını yapıştırın.' };
  const u = users(), bag = baglantilar(), eklenen = [], uyari = [];
  for (const k of kodlar) {
    try {
      const v = JSON.parse(b64coz(k.slice(4)));
      const sicil = String(v.s || '').replace(/\D/g, ''); if (!sicil) continue;
      const b = v.b && bag.find(x => x.id === v.b);
      const iptal = v.d === 'k' && b && b.iptal;
      u[sicil] = { ...(u[sicil] || {}), ad: adYaz(v.a), magaza: magazaYaz(v.m), kod: (v.k || '').trim(), kaynak: v.d === 'k' ? 'baglanti' : 'talep', bag: v.b || '', bagAd: b?.ad || '', t: v.t || Date.now(), eklenme: u[sicil]?.eklenme || Date.now(), ...(iptal ? { iptalBag: true } : {}) };
      // Bağlantıyla kaydolan kişi kendi telefonunda zaten kullanıcı; burada da kullanıcı olarak tanınır
      if (v.d === 'k' && !iptal && !kisiler()[sicil]) kisiEkle(sicil, 'kullanici');
      if (iptal) uyari.push(`${sicil}: iptal edilmiş bağlantıdan geldi, onay bekliyor`);
      eklenen.push(sicil);
    } catch {}
  }
  yaz(USERS, u);
  return { eklenen, uyari };
}

/* ---------- Admin Paneli › Kullanıcılar ---------- */
const KLASOR = '<svg viewBox="0 0 24 24"><path d="M3 6h7l2 2h9v11H3z"/></svg>';
const OK = '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>';
const LINK = '<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>';

export function kullanicilarPanel(y) {
  // y: yetki.js'ten { kisiler, kisiEkle, kisiCikar, davetPaylas, ROL_AD }
  const acik = new Set();
  let sureSec = '7';
  altSayfa({
    baslik: 'Kullanıcılar',
    govde: `<div class="kl-ozet" id="kl-ozet"></div>
      <div class="kl-gelen"><div class="etiket">WhatsApp'tan gelen talep ya da kayıt</div>
        <textarea id="kl-metin" rows="3" placeholder="Mesajın tamamını yapıştırın (MBU-… kodu içinde)"></textarea>
        <div class="yatay"><button type="button" class="btn ikincil" id="kl-pano">Panodan yapıştır</button><button type="button" class="btn" id="kl-ekle">Users'a ekle</button></div></div>
      <div class="bolum"><div class="bolum-baslik"><h2>Users</h2><span class="etiket">mağaza klasörleri</span></div>
        <div class="kl-klasorler" id="kl-klasorler"></div></div>
      <div class="bolum"><div class="bolum-baslik"><h2>Kayıt bağlantıları</h2><span class="etiket">paylaş · iptal et</span></div>
        <button type="button" class="kl-yeni-bag" id="kl-bag-ac">${LINK}<span><b>Yeni kayıt bağlantısı</b><small>Bağlantıyı açan kişi sicil, ad soyad ve mağazasını yazıp direkt kullanıcı olur; kaydı size WhatsApp'tan gelir.</small></span></button>
        <div class="ge-acilir" id="kl-bag-kap"><div><form class="kl-bag-form" id="kl-bag-form" autocomplete="off">
          <label class="alan"><span>Bağlantı adı (size görünür)</span><input name="ad" placeholder="ör. Bornova ekip · Aralık"></label>
          <div class="kl-iki"><label class="alan"><span>Mağaza adı (önceden dolu gelir)</span><input name="magaza" placeholder="ör. Bornova Macrocenter"></label>
          <label class="alan"><span>Mağaza kodu</span><input name="kod" inputmode="numeric" placeholder="ör. 7050"></label></div>
          <div class="etiket" style="margin:12px 0 6px">Geçerlilik</div>
          <div class="segment" id="kl-sure">${SURE.map(([k, ad]) => `<button type="button" data-s="${k}" class="${k === sureSec ? 'secili' : ''}">${ad}</button>`).join('')}</div>
          <button class="btn blok" style="margin-top:12px">${LINK} Oluştur ve paylaş</button></form></div></div>
        <div class="kl-bag-liste" id="kl-bag-liste"></div>
        <p class="ipucu">Sunucu olmadığından iptal, bağlantıyı başkalarının telefonunda anında kapatamaz: iptal edilen bağlantıdan gelen kayıtlar burada otomatik kabul edilmez, onayınızı bekler. Kesin kapanış için süreli bağlantı kullanın.</p></div>`,
  });
  const ciz = () => {
    const u = users(), k = y.kisiler();
    // Users + bu telefondaki kişiler (bilgisi olmayanlar "Mağaza bilgisi yok" klasörüne)
    const hepsi = {};
    for (const [s, x] of Object.entries(u)) hepsi[s] = { ...x, sicil: s, rol: k[s]?.rol || null };
    for (const [s, x] of Object.entries(k)) if (!hepsi[s] && x.rol !== 'admin') hepsi[s] = { sicil: s, rol: x.rol, ad: '', magaza: '', kod: '', yerlesik: x.yerlesik };
    const gruplar = new Map();
    for (const x of Object.values(hepsi)) {
      const anahtar = x.magaza ? kucuk(x.magaza) : '~';
      if (!gruplar.has(anahtar)) gruplar.set(anahtar, { ad: x.magaza || 'Mağaza bilgisi yok', kodlar: new Set(), l: [] });
      const g = gruplar.get(anahtar); g.l.push(x); if (x.kod) g.kodlar.add(x.kod);
    }
    const sirali = [...gruplar.entries()].sort((a, b) => a[0] === '~' ? 1 : b[0] === '~' ? -1 : a[1].ad.localeCompare(b[1].ad, 'tr'));
    const bekleyen = Object.values(hepsi).filter(x => !x.rol).length;
    $('#kl-ozet').innerHTML = `<div><b>${Object.keys(hepsi).length}</b><span>Kişi</span></div><div><b>${sirali.filter(([a]) => a !== '~').length}</b><span>Mağaza</span></div><div><b>${Object.values(hepsi).filter(x => x.rol === 'yonetici').length}</b><span>Yönetici</span></div><div class="${bekleyen ? 'var' : ''}"><b>${bekleyen}</b><span>Bekleyen</span></div>`;
    $('#kl-klasorler').innerHTML = sirali.map(([a, g]) => {
      const yon = g.l.filter(x => x.rol === 'yonetici').length, bek = g.l.filter(x => !x.rol).length;
      return `<div class="kl-klasor ${acik.has(a) ? 'acik' : ''}" data-g="${esc(a)}">
        <button type="button" class="kl-klasor-bas" data-ac="${esc(a)}"><span class="klasor-ikon">${KLASOR}</span><span class="kl-kb"><b>${esc(g.ad)}</b><small>${g.kodlar.size ? 'Kod ' + [...g.kodlar].map(esc).join(', ') + ' · ' : ''}${g.l.length} kişi${yon ? ' · ' + yon + ' yönetici' : ''}</small></span>${bek ? `<i class="kl-rozet">${bek} bekliyor</i>` : ''}<span class="kl-ok">${OK}</span></button>
        <div class="kl-ic"><div>${g.l.sort((p, q) => (p.rol ? 1 : 0) - (q.rol ? 1 : 0) || (p.ad || p.sicil).localeCompare(q.ad || q.sicil, 'tr')).map(x => kisiSatir(x)).join('')}</div></div></div>`;
    }).join('') || '<p class="ipucu">Henüz kimse yok. Kayıt bağlantısı paylaşın ya da gelen mesajı yukarıya yapıştırın.</p>';
    const bl = baglantilar();
    $('#kl-bag-liste').innerHTML = bl.slice().reverse().map(b => { const [d, yazi] = bagDurum(b), n = Object.values(u).filter(x => x.bag === b.id).length;
      return `<div class="kl-bag ${d}" data-b="${b.id}"><div><b>${esc(b.ad || 'Kayıt bağlantısı')}</b><small>${esc(b.magaza || 'Mağaza serbest')}${b.kod ? ' · ' + esc(b.kod) : ''} · ${n} kayıt</small><i>${yazi}</i></div>
        ${d === 'aktif' ? `<button type="button" class="ikon-btn" data-paylas="${b.id}" aria-label="Paylaş"><svg viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5M5 13v8h14v-8"/></svg></button><button type="button" class="kl-iptal" data-iptal="${b.id}">İptal et</button>` : `<button type="button" class="kl-iptal" data-kaldir="${b.id}">Kaldır</button>`}</div>`; }).join('');
  };
  const kisiSatir = x => {
    const rolAd = x.rol ? y.ROL_AD[x.rol].split(' ·')[0] : 'Onay bekliyor';
    return `<div class="kl-kisi" data-s="${esc(x.sicil)}"><button type="button" class="kl-kisi-bas" data-kisi="${esc(x.sicil)}">
        <span class="kl-bas-harf">${esc((x.ad || '#').trim().split(/\s+/).map(p => p[0]).slice(0, 2).join('').toLocaleUpperCase('tr-TR'))}</span>
        <span class="kl-kb"><b>${esc(x.ad || 'Ad girilmemiş')}</b><small>Sicil ${esc(x.sicil)}${x.kaynak ? ' · ' + (x.kaynak === 'baglanti' ? 'bağlantıyla kayıt' : 'erişim talebi') : x.yerlesik ? ' · yerleşik' : ''}${x.t ? ' · ' + new Date(x.t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) : ''}</small></span>
        <span class="rol-cip ${x.rol || 'bekliyor'}">${rolAd}</span></button>
      <div class="kl-duzen"><div><div class="kl-duzen-ic">
        ${x.iptalBag ? '<p class="ipucu kl-uyari">İptal ettiğiniz bir bağlantıdan kaydoldu. Onaylarsanız kullanıcı olur.</p>' : ''}
        <label class="alan"><span>Ad Soyad</span><input data-f="ad" value="${esc(x.ad || '')}"></label>
        <div class="kl-iki"><label class="alan"><span>Mağaza adı</span><input data-f="magaza" value="${esc(x.magaza || '')}"></label><label class="alan"><span>Mağaza kodu</span><input data-f="kod" inputmode="numeric" value="${esc(x.kod || '')}"></label></div>
        <div class="etiket" style="margin:12px 0 6px">Rol</div>
        <div class="segment kl-rol"><button type="button" data-rol="kullanici" class="${x.rol === 'kullanici' ? 'secili' : ''}">Kullanıcı</button><button type="button" data-rol="yonetici" class="${x.rol === 'yonetici' ? 'secili' : ''}">Yönetici</button></div>
        <div class="ge-acilir kl-sifre"><div><label class="alan" style="margin-top:10px"><span>Yöneticinin şifresi (siz belirleyin, en az 4 karakter)</span><input data-f="sifre" autocomplete="off" autocapitalize="off"></label></div></div>
        <div class="yatay" style="margin-top:12px"><button type="button" class="btn tehlike" data-sil>Sil</button><button type="button" class="btn ikincil" data-kaydet>Kaydet</button><button type="button" class="btn" data-davet>${x.rol ? 'Kodu gönder' : 'Onayla'}</button></div>
        <p class="ipucu">"${x.rol ? 'Kodu gönder' : 'Onayla'}" rolü kaydeder ve kişinin telefonuna yapıştıracağı davet kodunu paylaşım ekranıyla gönderir. Rolü kişiye iletmeden onun telefonunda değişmez.</p>
      </div></div></div></div>`;
  };
  ciz();
  const g = $('#sayfa-alt .sa-govde'); // her açılışta yeni öğe: dinleyiciler birikmez
  const kisiKaydet = async (satir, gonder) => {
    const s = satir.dataset.s, u = users(), al = f => $(`[data-f="${f}"]`, satir)?.value || '';
    const secRol = $('.kl-rol .secili', satir)?.dataset.rol || null;
    u[s] = { ...(u[s] || { eklenme: Date.now(), t: Date.now() }), ad: adYaz(al('ad')), magaza: magazaYaz(al('magaza')), kod: al('kod').trim() };
    delete u[s].iptalBag;
    yaz(USERS, u);
    const mevcut = y.kisiler()[s]?.rol;
    if (gonder || (secRol && secRol !== mevcut)) {
      const r = secRol || 'kullanici';
      if (r === 'yonetici' && (r !== mevcut || al('sifre'))) {
        if (al('sifre').length < 4) { bildir('Yönetici için en az 4 karakterli şifre belirleyin'); return false; }
        const h = await y.kisiEkle(s, 'yonetici', al('sifre')); if (h) { bildir(h); return false; }
      } else if (r !== mevcut) { const h = await y.kisiEkle(s, r); if (h) { bildir(h); return false; } }
    }
    return true;
  };
  g.addEventListener('click', async e => {
    const t = e.target;
    const ac = t.closest('[data-ac]'); if (ac) { const a = ac.dataset.ac; acik.has(a) ? acik.delete(a) : acik.add(a); ac.closest('.kl-klasor').classList.toggle('acik'); return; }
    const kb = t.closest('[data-kisi]'); if (kb) { kb.closest('.kl-kisi').classList.toggle('acik'); return; }
    const rb = t.closest('[data-rol]'); if (rb) { const sat = rb.closest('.kl-kisi'); $$('.kl-rol button', sat).forEach(x => x.classList.toggle('secili', x === rb)); $('.kl-sifre', sat).classList.toggle('acik', rb.dataset.rol === 'yonetici'); return; }
    const sat = t.closest('.kl-kisi');
    if (sat && t.closest('[data-kaydet]')) { if (await kisiKaydet(sat)) { bildir('Kaydedildi'); ciz(); } return; }
    if (sat && t.closest('[data-davet]')) {
      if (!$('.kl-rol .secili', sat)) $('.kl-rol [data-rol="kullanici"]', sat).classList.add('secili');
      const s = sat.dataset.s;
      if (await kisiKaydet(sat, true)) { y.davetPaylas(s); setTimeout(ciz, 400); }
      return;
    }
    if (sat && t.closest('[data-sil]')) {
      const s = sat.dataset.s; if (!onay(`${s} Users'tan ve bu telefondaki kişilerden silinsin mi?`)) return;
      const u = users(); delete u[s]; yaz(USERS, u); y.kisiCikar(s); bildir('Silindi'); ciz(); return;
    }
    const p = t.closest('[data-paylas]'); if (p) { const b = baglantilar().find(x => x.id === p.dataset.paylas); if (b) bagPaylas(b); return; }
    const ip = t.closest('[data-iptal]'); if (ip) { if (!onay('Bağlantı iptal edilsin mi? Bundan sonra gelen kayıtlar onayınızı bekler.')) return; const l = baglantilar(); const b = l.find(x => x.id === ip.dataset.iptal); if (b) b.iptal = Date.now(); yaz(BAG, l); bildir('Bağlantı iptal edildi'); ciz(); return; }
    const kd = t.closest('[data-kaldir]'); if (kd) { yaz(BAG, baglantilar().filter(x => x.id !== kd.dataset.kaldir)); ciz(); return; }
    const ss = t.closest('#kl-sure [data-s]'); if (ss) { sureSec = ss.dataset.s; $$('#kl-sure button').forEach(x => x.classList.toggle('secili', x === ss)); return; }
  });
  $('#kl-bag-ac').onclick = () => { $('#kl-bag-kap').classList.toggle('acik'); const f = $('#kl-bag-form'); if (!f.magaza.value) f.magaza.value = (window.MB_magaza?.() || ''); };
  $('#kl-bag-form').onsubmit = e => {
    e.preventDefault(); const f = e.target;
    const sure = SURE.find(s => s[0] === sureSec);
    const b = { id: Math.random().toString(36).slice(2, 10), ad: f.ad.value.trim() || 'Kayıt bağlantısı', magaza: magazaYaz(f.magaza.value), kod: f.kod.value.trim(), bitis: sure[2] ? Date.now() + sure[2] : 0, t: Date.now() };
    const l = baglantilar(); l.push(b); yaz(BAG, l);
    $('#kl-bag-kap').classList.remove('acik'); f.ad.value = ''; ciz(); bagPaylas(b);
  };
  $('#kl-pano').onclick = async () => { try { $('#kl-metin').value = await navigator.clipboard.readText(); } catch { bildir('Pano okunamadı; mesajı kutuya yapıştırın'); } };
  $('#kl-ekle').onclick = () => {
    const r = kodlariIsle($('#kl-metin').value, y);
    if (r.hata) return bildir(r.hata);
    $('#kl-metin').value = '';
    const uu = users(); r.eklenen.forEach(s => uu[s]?.magaza && acik.add(kucuk(uu[s].magaza)));
    ciz(); bildir(r.uyari?.length ? r.uyari[0] : `${r.eklenen.length} kişi Users'a eklendi`);
    r.eklenen.forEach(s => $(`.kl-kisi[data-s="${s}"]`)?.classList.add('yeni'));
  };
}
async function bagPaylas(b) {
  const adres = baglantiAdresi(b);
  const metin = `MacroBusiness kayıt bağlantısı${b.magaza ? ' · ' + b.magaza : ''}\nBağlantıyı açın, sicilinizi ve bilgilerinizi yazın, uygulamaya hemen girin.${b.bitis ? '\nSon geçerlilik: ' + new Date(b.bitis).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) : ''}\n\n${adres}`;
  try { if (navigator.share) { await navigator.share({ text: metin }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  await kopyala(metin); bildir('Bağlantı kopyalandı');
}
