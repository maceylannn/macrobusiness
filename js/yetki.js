// Sicil ile giriş ve yetkiler
//  · Admin (kurucu): her şey + şablon ayarları, yedek, kişi yönetimi
//  · Yönetici: ciro girişi + tüm sekmeler (şifreyle)
//  · Kullanıcı: Kampanya, Hatırlat, Notlar, Afiş (yalnızca sicil); Ciro'yu düzenleyemez
// Uygulama girişsiz açılmaz; bir cihazda bir kez giriş yapmak yeterlidir (oturum kalıcı).
// Sunucu yok: kişiler her telefonda ayrı tutulur. Admin bir kişi ekleyince "davet kodu" üretilir;
// kişi kendi telefonunda kodu bir kez yapıştırır. Şifreler yalnızca tuzlu PBKDF2 özeti olarak durur.
import { $, $$, esc, altSayfa, altKapat, bildir, onay, kopyala } from './util.js';
import { db } from './store.js';

// Mağaza künyesi (giriş ekranı). Yeni mağaza eklenirse adresi buraya yazılır (al/index.html ile aynı).
const ADRES = { 'bornova macrocenter': 'Evka 3 Mah., 113 Sk., No: 56/A, Bornova/İzmir · Utopia Suit' };
const magazaAdi = () => { try { return (db().sablon?.magaza || 'Bornova Macrocenter').trim(); } catch { return 'Bornova Macrocenter'; } };

const OTURUM = 'macrobusiness.oturum', KAYIT = 'macrobusiness.girisler', SIFRE = 'macrobusiness.sifreler',
  KILIT = 'macrobusiness.kilit', KISILER = 'macrobusiness.kisiler', SILINEN = 'macrobusiness.silinen';
export const ROL_AD = { admin: 'Admin · Kurucu', yonetici: 'Yönetici', kullanici: 'Kullanıcı' };
const ROL_KISA = { admin: 'A', yonetici: 'Y', kullanici: 'K' };

// Yerleşik hesaplar (tüm telefonlarda geçerli)
const YERLESIK = {
  '294735': { rol: 'admin', ozet: '6497b41d7f9685cd87af02875e55149df321a6972e41587709c8bb1760fef5bf' },
  '310295': { rol: 'yonetici', ozet: '2fabd46b95490bcb24590c72d7b979ee00233bf708d8b6f8a88e281e65d014bf' },
  '73380': { rol: 'yonetici', ozet: 'eff97f7a2c563683666a68c5ec74db185f0897ceee6dc5f0551cab605f8ebd9b' },
};

const oku = (k, v) => { try { return JSON.parse(localStorage.getItem(k)) ?? v; } catch { return v; } };
const yaz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

/** Bu cihazda geçerli tüm kişiler: yerleşikler (çıkarılanlar hariç) + eklenenler */
export function kisiler() {
  const silinen = oku(SILINEN, []), l = {};
  for (const [s, u] of Object.entries(YERLESIK)) if (u.rol === 'admin' || !silinen.includes(s)) l[s] = { ...u, yerlesik: true };
  for (const [s, u] of Object.entries(oku(KISILER, {}))) if (!YERLESIK[s] || YERLESIK[s].rol !== 'admin') l[s] = { ...l[s], ...u };
  return l;
}

export const oturum = () => { const o = oku(OTURUM, null); return o && kisiler()[o.sicil]?.rol === o.rol ? o : null; };
export const rol = () => oturum()?.rol || null;
export const adminMi = () => rol() === 'admin';

/* ---------- Kişi bazlı yetkiler ---------- */
// Her yetkinin davet kodundaki tek harfi. Rol varsayılanı admin tarafından kişi kişi açılıp kapatılabilir.
export const YETKI = {
  ciro: { ad: 'Ciro girişi', h: 'c' }, sablon: { ad: 'Şablon ayarları & yedek', h: 's' },
  kampanya: { ad: 'Kampanya', h: 'k' }, hatirlat: { ad: 'Hatırlat', h: 'h' }, notlar: { ad: 'Notlar', h: 'n' }, afis: { ad: 'Afiş', h: 'a' },
};
const VARSAYILAN = { yonetici: ['ciro', 'kampanya', 'hatirlat', 'notlar', 'afis'], kullanici: ['kampanya', 'hatirlat', 'notlar', 'afis'] };
/** Kişinin geçerli yetki listesi (admin: hepsi) */
export function kisiYetkileri(sicil) {
  const u = kisiler()[sicil]; if (!u) return [];
  if (u.rol === 'admin') return Object.keys(YETKI);
  return Array.isArray(u.y) ? u.y.filter(k => YETKI[k]) : VARSAYILAN[u.rol];
}
export const yetkili = k => { const o = oturum(); return !!o && kisiYetkileri(o.sicil).includes(k); };
export const ciroYetkisi = () => yetkili('ciro');
export const sablonYetkisi = () => yetkili('sablon');
/** Bu oturumda açılabilecek ilk sekme */
export const ilkSekme = () => ['ciro', 'kampanya', 'hatirlat', 'notlar', 'afis'].find(yetkili) || 'kampanya';
function yetkiAyarla(sicil, liste) {
  const l = oku(KISILER, {}), u = kisiler()[sicil]; if (!u || u.rol === 'admin') return;
  const ozel = [...liste].sort().join() !== [...VARSAYILAN[u.rol]].sort().join();
  l[sicil] = { ...(l[sicil] || { rol: u.rol }), rol: u.rol };
  if (ozel) l[sicil].y = Object.keys(YETKI).filter(k => liste.includes(k)); else delete l[sicil].y;
  yaz(KISILER, l);
}

async function ozet(sicil, sifre) {
  const enc = new TextEncoder();
  const anahtar = await crypto.subtle.importKey('raw', enc.encode(sifre.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  const bit = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('macrobusiness|' + sicil), iterations: 150000 }, anahtar, 256);
  return [...new Uint8Array(bit)].map(b => b.toString(16).padStart(2, '0')).join('');
}
// Admin şifresi kodda yenilenirse (araclar/admin_sifre.py) telefonda önceden konmuş şifre geçersiz olur
const gecerliOzet = sicil => {
  const s = oku(SIFRE, {}), y = YERLESIK[sicil];
  if (s[sicil] && y?.rol === 'admin' && s['_' + sicil] !== y.ozet) return y.ozet;
  return s[sicil] || kisiler()[sicil]?.ozet;
};
const ozetUyar = (hesap, beklenen) => !!beklenen && hesap.slice(0, beklenen.length) === beklenen; // davet kodlarında kısaltılmış özet

/** Giriş. Kullanıcı yalnızca sicille, yönetici/admin sicil + şifreyle. Hata metni ya da null döner. */
export async function girisYap(sicil, sifre, istenenRol) {
  const k = oku(KILIT, { say: 0, son: 0 });
  if (k.say >= 5 && Date.now() - k.son < 60000) return 'Çok fazla hatalı deneme. 1 dakika sonra tekrar deneyin.';
  sicil = (sicil || '').replace(/\D/g, '');
  if (!sicil) return 'Sicil numaranızı yazın.';
  const u = kisiler()[sicil];
  if (u && u.rol !== istenenRol) return `Bu sicil ${ROL_AD[u.rol].split(' ·')[0]} olarak kayıtlı. Yukarıdan ${ROL_AD[u.rol].split(' ·')[0]} sekmesini seçin.`;
  let dogru = !!u && u.rol === istenenRol;
  if (dogru && istenenRol !== 'kullanici') dogru = !!sifre && ozetUyar(await ozet(sicil, sifre), gecerliOzet(sicil));
  if (!dogru) {
    yaz(KILIT, { say: (k.say >= 5 ? 0 : k.say) + 1, son: Date.now() });
    return !u ? 'Bu sicil bu cihazda kayıtlı değil.' : 'Şifre hatalı.';
  }
  yaz(KILIT, { say: 0, son: 0 });
  const o = { sicil, rol: u.rol, zaman: Date.now() };
  yaz(OTURUM, o);
  yaz(KAYIT, [{ sicil, rol: u.rol, zaman: o.zaman }, ...oku(KAYIT, [])].slice(0, 30));
  return null;
}
export function cikisYap() { localStorage.removeItem(OTURUM); }

/* Şifremi unuttum: yalnız admin, yalnız bu telefonda daha önce admin girişi yapılmışsa. Yeni şifre bu telefona yazılır. */
const sifreSifirlanabilir = sicil => YERLESIK[sicil]?.rol === 'admin' && oku(KAYIT, []).some(x => x.sicil === sicil && x.rol === 'admin');
async function sifreSifirla(sicil, yeni, tekrar) {
  if (!sifreSifirlanabilir(sicil)) return 'Şifre yalnızca daha önce admin olarak giriş yapılmış telefonda yenilenebilir.';
  if ((yeni || '').length < 6) return 'Yeni şifre en az 6 karakter olmalı.';
  if (yeni !== tekrar) return 'İki şifre aynı değil.';
  const s = oku(SIFRE, {}); s[sicil] = await ozet(sicil, yeni); s['_' + sicil] = YERLESIK[sicil].ozet; yaz(SIFRE, s);
  yaz(KILIT, { say: 0, son: 0 });
  return null;
}

async function sifreDegistir(sicil, eski, yeni) {
  if (!ozetUyar(await ozet(sicil, eski), gecerliOzet(sicil))) return 'Mevcut şifre hatalı.';
  if ((yeni || '').length < 6) return 'Yeni şifre en az 6 karakter olmalı.';
  const s = oku(SIFRE, {}); s[sicil] = await ozet(sicil, yeni); if (YERLESIK[sicil]) s['_' + sicil] = YERLESIK[sicil].ozet; yaz(SIFRE, s);
  return null;
}

/* ---------- Kişi yönetimi (admin) ---------- */
async function kisiEkle(sicil, r, sifre) {
  sicil = (sicil || '').replace(/\D/g, '');
  if (sicil.length < 3) return 'Geçerli bir sicil girin.';
  if (YERLESIK[sicil]?.rol === 'admin') return 'Bu sicil admin.';
  if (r === 'yonetici' && (sifre || '').length < 4) return 'Yönetici için en az 4 karakterli bir şifre belirleyin.';
  const l = oku(KISILER, {});
  l[sicil] = { rol: r, ...(r === 'yonetici' ? { ozet: await ozet(sicil, sifre) } : {}), eklenme: Date.now() };
  yaz(KISILER, l);
  const sif = oku(SIFRE, {}); delete sif[sicil]; yaz(SIFRE, sif); // admin yeni şifre belirlediyse eskisi geçersiz
  yaz(SILINEN, oku(SILINEN, []).filter(x => x !== sicil));
  return null;
}
function kisiCikar(sicil) {
  const l = oku(KISILER, {}); delete l[sicil]; yaz(KISILER, l);
  if (YERLESIK[sicil]) yaz(SILINEN, [...new Set([...oku(SILINEN, []), sicil])]);
}

/* ---------- Davet kodu: MB-… (kişiyi başka telefona taşır) ---------- */
const b64 = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64coz = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
export function davetKodu(sicil) {
  const u = kisiler()[sicil]; if (!u) return null;
  const v = { s: sicil, r: u.rol === 'yonetici' ? 'y' : 'k' };
  if (u.rol === 'yonetici') v.o = (oku(SIFRE, {})[sicil] || u.ozet).slice(0, 32);
  if (Array.isArray(u.y)) v.y = u.y.map(k => YETKI[k]?.h || '').join('');
  return 'MB-' + b64(JSON.stringify(v));
}
/** Davet kodunu bu cihaza işler. {sicil, rol} ya da hata metni döner */
export function davetIsle(metin) {
  const m = (metin || '').match(/MB-[A-Za-z0-9_-]{8,}/);
  if (!m) return 'Kod okunamadı. "MB-" ile başlayan kodun tamamını yapıştırın.';
  try {
    const v = JSON.parse(b64coz(m[0].slice(3)));
    const sicil = String(v.s || '').replace(/\D/g, ''), r = v.r === 'y' ? 'yonetici' : v.r === 'k' ? 'kullanici' : null;
    if (!sicil || !r || YERLESIK[sicil]?.rol === 'admin' || (r === 'yonetici' && !/^[0-9a-f]{32}$/.test(v.o || ''))) throw 0;
    const y = typeof v.y === 'string' ? Object.keys(YETKI).filter(k => v.y.includes(YETKI[k].h)) : null;
    const l = oku(KISILER, {}); l[sicil] = { rol: r, ...(v.o ? { ozet: v.o } : {}), ...(y ? { y } : {}), eklenme: Date.now() }; yaz(KISILER, l);
    const sif = oku(SIFRE, {}); delete sif[sicil]; yaz(SIFRE, sif);
    yaz(SILINEN, oku(SILINEN, []).filter(x => x !== sicil));
    return { sicil, rol: r };
  } catch { return 'Kod geçersiz ya da eksik kopyalanmış.'; }
}
async function davetPaylas(sicil) {
  const k = davetKodu(sicil), u = kisiler()[sicil]; if (!k) return;
  const yt = kisiYetkileri(sicil).map(k => YETKI[k].ad).join(', ');
  const metin = `MacroBusiness davetiniz\nSicil: ${sicil} · ${ROL_AD[u.rol]}\nYetkiler: ${yt}\n\n1) Uygulamayı açın: https://maceylannn.github.io/macrobusiness/\n2) Giriş ekranında "Davet kodum var"a dokunun ve bu mesajı yapıştırın\n3) Sicilinizle giriş yapın${u.rol === 'yonetici' ? ' (şifreniz size ayrıca iletilecek)' : ''}\n(Zaten giriş yaptıysanız: sağ üstteki kişi simgesi › "Güncelleme kodu" bölümüne yapıştırın.)\n\n${k}`;
  try { if (navigator.share) { await navigator.share({ text: metin }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  kopyala(metin);
}

/* ---------- Simgeler ---------- */
const KILIT_IKON = '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const KISI_IKON = '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>';
const PAYLAS_IKON = '<svg viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5M5 13v8h14v-8"/></svg>';
const ANAHTAR_IKON = '<svg viewBox="0 0 24 24"><circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M16 7l3 3M14 9l2 2"/></svg>';
const SIL_IKON = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>';

/** Üst çubuktaki oturum düğmesi */
export function oturumDugmesi() {
  const b = $('#oturum-btn'); if (!b) return;
  const r = rol();
  b.hidden = !r;
  b.innerHTML = KISI_IKON + (r ? `<i class="rol-rozet ${r}">${ROL_KISA[r]}</i>` : '');
  b.setAttribute('aria-label', r ? ROL_AD[r] : 'Giriş');
  b.onclick = () => panel();
}

/* ---------- Tam ekran giriş ---------- */
/**
 * Uygulama açılışında (oturum yoksa) ya da yetki yükseltmede gösterilir.
 * op.rol: başlangıç sekmesi · op.kapatilabilir: kapatma düğmesi · op.sonra: başarıdan sonra
 */
export function girisEkrani({ rol: bas = 'kullanici', kapatilabilir = false, sonra = null } = {}) {
  $('#giris-ekran')?.remove();
  const SEKME = ['kullanici', 'yonetici', 'admin'];
  let sekme = SEKME.includes(bas) ? bas : 'kullanici';
  const el = document.createElement('section');
  el.id = 'giris-ekran'; el.className = 'giris-ekran'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = `
    ${kapatilabilir ? `<button class="ikon-btn ge-kapat" aria-label="Kapat">${SIL_IKON}</button>` : ''}
    <div class="ge-ic">
      <img class="ge-logo" src="img/logo_siyah.png" alt="macrocenter">
      <div class="ge-cizgi"></div>
      <div class="ge-ust"><span class="ge-magaza">${esc(magazaAdi())}</span><span class="etiket">Mağaza asistanı</span></div>
      <h1 class="ge-baslik">Hoş<br>geldiniz</h1>
      <p class="ge-alt" id="ge-alt"></p>
      <div class="ge-sekme" id="ge-sekme"><i class="ge-isaret"></i>${SEKME.map(s => `<button type="button" data-r="${s}">${ROL_AD[s].split(' ·')[0]}</button>`).join('')}</div>
      <form id="ge-form" autocomplete="off" novalidate>
        <label class="alan"><span>Sicil</span><input name="sicil" inputmode="numeric" pattern="[0-9]*" autocomplete="username" placeholder="Sicil numaranız"></label>
        <div class="ge-acilir" id="ge-sifre-kap"><div><label class="alan" style="margin-top:10px"><span>Şifre</span><input name="sifre" type="password" autocomplete="current-password"></label></div></div>
        <p class="ge-hata" id="ge-hata" aria-live="polite"></p>
        <div class="ge-erisim" id="ge-erisim"><b>Erişiminiz yok mu?</b><p>Yöneticinizden davet kodu isteyin. Gelen kodu aşağıdaki "Davet kodum var" alanına yapıştırıp sicilinizle girin.</p>
          <div class="yatay"><button type="button" class="btn" id="ge-erisim-iste">Erişim iste</button><button type="button" class="btn ikincil" id="ge-erisim-kod">Kodu yapıştır</button></div></div>
        <button class="btn blok ge-gir" id="ge-gir"><span>Giriş yap</span><i class="ge-yukleniyor"></i></button>
      </form>
      <button type="button" class="ge-davet-ac" id="ge-unuttum" hidden>Şifremi unuttum</button>
      <div class="ge-acilir" id="ge-yeni-kap"><div>
        <label class="alan"><span>Yeni şifre (en az 6 karakter)</span><input id="ge-yeni1" type="password" autocomplete="new-password"></label>
        <label class="alan" style="margin-top:10px"><span>Yeni şifre tekrar</span><input id="ge-yeni2" type="password" autocomplete="new-password"></label>
        <p class="ge-hata" id="ge-yeni-hata" aria-live="polite"></p>
        <button type="button" class="btn blok" id="ge-yeni-kaydet">Şifreyi yenile ve gir</button></div></div>
      <button type="button" class="ge-davet-ac" id="ge-davet-ac">Davet kodum var</button>
      <div class="ge-acilir" id="ge-davet-kap"><div>
        <label class="alan"><span>Davet kodu (mesajın tamamını yapıştırabilirsiniz)</span><textarea id="ge-davet" rows="2" placeholder="MB-…"></textarea></label>
        <button type="button" class="btn ikincil blok" id="ge-davet-isle" style="margin-top:10px">Kodu kaydet</button></div></div>
      <footer class="ge-alt-bilgi">
        <div class="ge-kunye"><b>${esc(magazaAdi())}</b>${ADRES[magazaAdi().toLocaleLowerCase('tr-TR')] ? `<span>${ADRES[magazaAdi().toLocaleLowerCase('tr-TR')].split(' · ').map(esc).join('<br>')}</span>` : ''}</div>
        <div class="ge-imza" lang="en"><div><b>MACROBUSINESS</b><span>A WEB APPLICATION</span></div><div class="ge-kurucu"><span>FOUNDER</span><b lang="tr">MUHAMMET ALİ CEYLAN</b></div></div>
        <button type="button" class="ge-yasal-ac" id="ge-yasal-ac" aria-expanded="false">Yasal bilgi</button>
        <div class="ge-acilir" id="ge-yasal-kap"><div><p class="ge-yasal">Bu uygulama, mağaza ekibinin günlük işlerini kolaylaştırmak için bağımsız olarak hazırlanmış gönüllü bir çalışma aracıdır. Macrocenter'ın veya Migros Ticaret A.Ş.'nin resmî ürünü değildir; şirket tarafından geliştirilmemiş, onaylanmamış ya da desteklenmemektedir ve ticari bir amaç taşımaz. Macrocenter, Migros ve ilgili logo ve markalar sahiplerine aittir; burada yalnızca mağazayı tanımlamak için kullanılır. Girilen tüm veriler yalnızca bu cihazda saklanır ve hiçbir sunucuya gönderilmez. Geri dönüş için yazılan müşteri adı ve telefonu yalnızca o müşteriye haber vermek amacıyla tutulur; iş bitince silinmelidir. Tutanak ve fotoğraflar da yalnızca bu cihazdadır. Kurumsal duyuru, fiyat ve kampanya koşullarında şirketin resmî kanalları esastır.</p></div></div>
      </footer>
    </div>`;
  document.body.append(el);
  document.body.classList.add('giris-acik');
  requestAnimationFrame(() => el.classList.add('acik'));
  setTimeout(() => el.classList.add('hazir'), 1200); // açılış bitti: sallama vb. öğeleri gizleyemez
  const f = $('#ge-form', el);
  const aciklama = { kullanici: 'Sicilinizle girin. Kampanya, Hatırlat, Notlar ve Afiş.', yonetici: 'Sicil ve şifrenizle girin. Ciro girişleri dahil tüm bölümler.', admin: 'Kurucu girişi. Her şey ve kişi yönetimi.' };
  const sec = (r, anim = true) => {
    sekme = r;
    const btn = $$('#ge-sekme button', el), i = SEKME.indexOf(r);
    btn.forEach((b, j) => b.classList.toggle('secili', j === i));
    const isaret = $('.ge-isaret', el);
    if (!anim) isaret.style.transition = 'none';
    isaret.style.transform = `translateX(${i * 100}%)`;
    if (!anim) requestAnimationFrame(() => (isaret.style.transition = ''));
    $('#ge-sifre-kap', el).classList.toggle('acik', r !== 'kullanici');
    $('#ge-unuttum', el).hidden = r !== 'admin'; if (r !== 'admin') $('#ge-yeni-kap', el).classList.remove('acik');
    $('#ge-alt', el).textContent = aciklama[r];
    $('#ge-hata', el).textContent = ''; $('#ge-erisim', el).classList.remove('acik');
  };
  sec(sekme, false);
  $$('#ge-sekme button', el).forEach(b => b.onclick = () => sec(b.dataset.r));
  const kapat = () => {
    el.classList.remove('acik'); el.classList.add('cikis');
    document.body.classList.remove('giris-acik');
    setTimeout(() => el.remove(), 520);
  };
  $('.ge-kapat', el)?.addEventListener('click', kapat);
  const hata = m => {
    const h = $('#ge-hata', el); h.textContent = m;
    f.classList.remove('salla'); void f.offsetWidth; f.classList.add('salla');
  };
  f.onsubmit = async e => {
    e.preventDefault();
    const b = $('#ge-gir', el); b.classList.add('bekle'); b.disabled = true;
    const h = await girisYap(f.sicil.value, f.sifre.value, sekme);
    b.classList.remove('bekle'); b.disabled = false;
    if (h) {
      hata(h); f.sifre.value = '';
      const yok = h.includes('kayıtlı değil');
      $('#ge-erisim', el).classList.toggle('acik', yok);
      if (yok) setTimeout(() => $('#ge-erisim', el).scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 150);
      return;
    }
    el.classList.add('basarili');
    bildir(`Hoş geldiniz · ${ROL_AD[rol()]}`);
    setTimeout(() => { kapat(); oturumDugmesi(); sonra ? sonra() : window.MB.git(location.hash.slice(1) || ilkSekme()); }, 380);
  };
  $('#ge-yasal-ac', el).onclick = e => { const k = $('#ge-yasal-kap', el), a = k.classList.toggle('acik'); e.currentTarget.setAttribute('aria-expanded', a); if (a) setTimeout(() => k.scrollIntoView({ behavior: 'smooth', block: 'end' }), 200); };
  f.sicil.addEventListener('input', () => { $('#ge-hata', el).textContent = ''; });
  $('#ge-unuttum', el).onclick = () => {
    const sc = (f.sicil.value || '').replace(/\D/g, '');
    if (!sc) { hata('Önce sicil numaranızı yazın.'); f.sicil.focus(); return; }
    if (!sifreSifirlanabilir(sc)) { hata('Şifre yalnızca daha önce admin olarak giriş yapılmış telefonda yenilenebilir.'); return; }
    const k = $('#ge-yeni-kap', el); k.classList.add('acik'); $('#ge-hata', el).textContent = '';
    setTimeout(() => { k.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); $('#ge-yeni1', el).focus(); }, 200);
  };
  $('#ge-yeni-kaydet', el).onclick = async () => {
    const sc = (f.sicil.value || '').replace(/\D/g, ''), y1 = $('#ge-yeni1', el).value, y2 = $('#ge-yeni2', el).value;
    const h = await sifreSifirla(sc, y1, y2);
    $('#ge-yeni-hata', el).textContent = h || '';
    if (h) return;
    $('#ge-yeni1', el).value = $('#ge-yeni2', el).value = ''; $('#ge-yeni-kap', el).classList.remove('acik');
    f.sifre.value = y1; f.requestSubmit();
  };
  $('#ge-erisim-iste', el).onclick = async () => {
    const sc = (f.sicil.value || '').replace(/\D/g, '');
    const metin = `Merhaba, MacroBusiness'a giriş için erişim istiyorum.\nSicil: ${sc || '—'}\nMağaza: ${magazaAdi()}\nRol: ${ROL_AD[sekme].split(' ·')[0]}\nDavet kodunu (MB-…) buraya gönderebilir misiniz?`;
    try { if (navigator.share) { await navigator.share({ text: metin }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    await kopyala(metin); bildir('Mesaj kopyalandı · yöneticinize gönderin');
  };
  $('#ge-erisim-kod', el).onclick = () => { const k = $('#ge-davet-kap', el); k.classList.add('acik'); setTimeout(() => { $('#ge-davet', el).focus(); k.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 300); };
  $('#ge-davet-ac', el).onclick = () => { const k = $('#ge-davet-kap', el); k.classList.toggle('acik'); if (k.classList.contains('acik')) setTimeout(() => $('#ge-davet', el).focus(), 300); };
  $('#ge-davet-isle', el).onclick = () => {
    const s = davetIsle($('#ge-davet', el).value);
    if (typeof s === 'string') { hata(s); return; }
    $('#ge-davet-kap', el).classList.remove('acik'); $('#ge-davet', el).value = '';
    sec(s.rol); f.sicil.value = s.sicil || '';
    bildir('Davet kaydedildi. Sicilinizle giriş yapın.');
    setTimeout(() => f.sicil.focus(), 250);
  };
}

/* ---------- Panel ---------- */
export function panel() {
  const o = oturum(); if (!o) return girisEkrani();
  const admin = o.rol === 'admin';
  const tarih = t => new Date(t).toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  const kisiListe = () => Object.entries(kisiler()).sort(([, a], [, b]) => ['admin', 'yonetici', 'kullanici'].indexOf(a.rol) - ['admin', 'yonetici', 'kullanici'].indexOf(b.rol))
    .map(([s, u]) => `<div class="kisi" data-sicil="${esc(s)}"><b>${esc(s)}</b><span class="rol-cip ${u.rol}">${ROL_AD[u.rol].split(' ·')[0]}</span>${u.yerlesik ? '<small>yerleşik</small>' : '<small></small>'}
      ${u.rol === 'admin' ? '' : `<button type="button" class="ikon-btn ${Array.isArray(u.y) ? 'ozel' : ''}" data-yetki="${esc(s)}" aria-label="Yetkiler${Array.isArray(u.y) ? ' (özel)' : ''}" aria-expanded="false">${ANAHTAR_IKON}</button><button type="button" class="ikon-btn" data-davet="${esc(s)}" aria-label="Davet kodunu paylaş">${PAYLAS_IKON}</button><button type="button" class="ikon-btn" data-cikar="${esc(s)}" aria-label="Çıkar">${SIL_IKON}</button>`}</div>`).join('');
  const kayitlar = oku(KAYIT, []);
  altSayfa({
    baslik: admin ? 'Admin Paneli' : ROL_AD[o.rol],
    govde: `<div class="panel-oturum"><div><div class="etiket">Oturum</div><b>${esc(o.sicil)}</b> · ${ROL_AD[o.rol]}</div><span class="rol-rozet buyuk ${o.rol}">${ROL_KISA[o.rol]}</span></div>
      ${admin ? `
      <div class="bolum"><div class="bolum-baslik"><h2>Kişiler</h2><span class="etiket">sicil bazlı</span></div>
        <div class="kisi-liste" id="pn-kisiler">${kisiListe()}</div>
        <form class="kisi-ekle" id="pn-ekle" autocomplete="off">
          <div class="segment" id="pn-rol"><button type="button" data-r="kullanici" class="secili">Kullanıcı</button><button type="button" data-r="yonetici">Yönetici</button></div>
          <label class="alan"><span>Sicil</span><input name="sicil" inputmode="numeric" pattern="[0-9]*" placeholder="ör. 123456"></label>
          <div class="ge-acilir" id="pn-sifre-kap"><div><label class="alan" style="margin-top:10px"><span>Yöneticinin şifresi (siz belirleyin)</span><input name="sifre" autocomplete="off" autocapitalize="off"></label></div></div>
          <button class="btn blok" style="margin-top:10px">Ekle ve davet kodunu paylaş</button>
        </form>
        <p class="ipucu">Eklenen kişi bu telefonda hemen girebilir. Kendi telefonunda girebilmesi için davet kodunu bir kez yapıştırması yeterlidir. Çıkarma bu telefonda geçerlidir.</p></div>
      <div class="bolum"><div class="bolum-baslik"><h2>Yetkiler</h2><span class="etiket">varsayılan</span></div>
        <p class="ipucu" style="margin-top:0">Kişi listesindeki anahtar simgesiyle her sicile ayrı yetki verip alabilirsiniz; kırmızı noktalı anahtar özel yetkili kişidir. Değişikliği kişinin kendi telefonuna iletmek için "Telefonuna ilet"e dokunun.</p>
        <table class="yetki-tablo"><tr><th></th><th>Ciro</th><th>Şablon & yedek</th><th>Diğer sekmeler</th></tr>
          <tr><td><b>Admin</b></td><td>✓</td><td>✓</td><td>✓</td></tr>
          <tr><td><b>Yönetici</b></td><td>✓</td><td>—</td><td>✓</td></tr>
          <tr><td><b>Kullanıcı</b></td><td>—</td><td>—</td><td>✓</td></tr></table></div>
      <div class="bolum"><div class="bolum-baslik"><h2>Yönetim</h2><span class="etiket">yalnızca admin</span></div>
        <button type="button" class="btn ikincil blok" id="pn-sablon">Şablon ayarları & yedek</button></div>
      <div class="bolum"><div class="bolum-baslik"><h2>Bu cihazdaki girişler</h2><span class="etiket">son ${Math.min(kayitlar.length, 30)}</span></div>
        <div class="giris-liste">${kayitlar.map(k => `<div><b>${esc(k.sicil)}</b><span>${ROL_AD[k.rol] || k.rol}</span><i>${tarih(k.zaman)}</i></div>`).join('') || '<p class="ipucu">Kayıt yok</p>'}</div></div>` : ''}
      ${!admin ? `<div class="bolum"><div class="bolum-baslik"><h2>Yetkilerim</h2><span class="etiket">bu cihazda</span></div>
        <div class="yetki-cipler">${Object.keys(YETKI).map(k => `<span class="yetki-cip ${kisiYetkileri(o.sicil).includes(k) ? 'var' : ''}">${YETKI[k].ad}</span>`).join('')}</div>
        <button type="button" class="ge-davet-ac" id="pn-kod-ac" style="padding-bottom:4px">Güncelleme kodu</button>
        <div class="ge-acilir" id="pn-kod-kap"><div><label class="alan"><span>Admin'in gönderdiği kod (mesajın tamamı)</span><textarea id="pn-kod" rows="2" placeholder="MB-…"></textarea></label>
          <button type="button" class="btn ikincil blok" id="pn-kod-isle" style="margin-top:10px">Kodu uygula</button></div></div></div>` : ''}
      ${o.rol !== 'kullanici' ? `<div class="bolum"><div class="bolum-baslik"><h2>Şifre değiştir</h2><span class="etiket">bu cihazda</span></div>
        <form id="pn-sifre" autocomplete="off">
          <label class="alan"><span>Mevcut şifre</span><input name="eski" type="password" autocomplete="current-password"></label>
          <label class="alan" style="margin-top:10px"><span>Yeni şifre (en az 6 karakter)</span><input name="yeni" type="password" autocomplete="new-password"></label>
          <button class="btn ikincil blok" style="margin-top:10px">Şifreyi değiştir</button></form>
        <p class="ipucu">Yeni şifre yalnızca bu telefonda geçerli olur.</p></div>` : `<p class="ipucu" style="margin-top:16px">Ciro girişleri için yönetici olarak giriş yapın.</p>
        <button type="button" class="btn ikincil blok" id="pn-yonetici">Yönetici olarak giriş</button>`}`,
    alt: `<button class="btn tehlike blok" id="pn-cikis">${KILIT_IKON} Çıkış yap</button>`,
  });
  $('#pn-cikis').onclick = () => {
    if (!onay('Çıkış yapılsın mı? Tekrar girmek için sicil gerekir.')) return;
    cikisYap(); altKapat(); oturumDugmesi();
    setTimeout(() => girisEkrani(), 340);
  };
  $('#pn-sifre')?.addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target;
    const h = await sifreDegistir(o.sicil, f.eski.value, f.yeni.value);
    f.eski.value = f.yeni.value = '';
    bildir(h || 'Şifre değiştirildi');
  });
  $('#pn-yonetici')?.addEventListener('click', () => { altKapat(); setTimeout(() => girisEkrani({ rol: 'yonetici', kapatilabilir: true }), 340); });
  $('#pn-sablon')?.addEventListener('click', async () => {
    const { sablonAyarlari } = await import('./ayarlar.js');
    altKapat(); setTimeout(() => sablonAyarlari(() => window.MB.git(location.hash.slice(1) || 'ciro')), 360);
  });
  $('#pn-kod-ac')?.addEventListener('click', () => $('#pn-kod-kap').classList.toggle('acik'));
  $('#pn-kod-isle')?.addEventListener('click', () => {
    const r = davetIsle($('#pn-kod').value);
    if (typeof r === 'string') { bildir(r); return; }
    if (r.sicil !== o.sicil) { bildir(`Kod ${r.sicil} sicili için kaydedildi`); return; }
    altKapat(); oturumDugmesi(); bildir('Yetkiler güncellendi');
    setTimeout(() => oturum() ? window.MB.git(location.hash.slice(1) || ilkSekme()) : girisEkrani(), 360);
  });
  if (!admin) return;
  // kişi ekle / çıkar / davet
  let yeniRol = 'kullanici';
  const f = $('#pn-ekle');
  $$('#pn-rol button').forEach(b => b.onclick = () => {
    yeniRol = b.dataset.r;
    $$('#pn-rol button').forEach(x => x.classList.toggle('secili', x === b));
    $('#pn-sifre-kap').classList.toggle('acik', yeniRol === 'yonetici');
  });
  const listeYenile = (vurgula) => {
    $('#pn-kisiler').innerHTML = kisiListe();
    if (vurgula) $(`#pn-kisiler [data-sicil="${vurgula}"]`)?.classList.add('yeni');
  };
  f.onsubmit = async e => {
    e.preventDefault();
    const sicil = f.sicil.value.replace(/\D/g, '');
    if (kisiler()[sicil] && !onay(`${sicil} zaten kayıtlı. Rolü ve şifresi güncellensin mi?`)) return;
    const h = await kisiEkle(sicil, yeniRol, f.sifre.value);
    if (h) { bildir(h); return; }
    f.sicil.value = f.sifre.value = '';
    listeYenile(sicil);
    bildir(`${sicil} eklendi · ${ROL_AD[yeniRol]}`);
    davetPaylas(sicil);
  };
  // kişi bazlı yetki düzenleyici (satırın altında açılır)
  const yetkiAc = (sicil, btn) => {
    const satir = btn.closest('.kisi'), acik = satir.nextElementSibling?.classList.contains('yetki-duzen');
    $$('#pn-kisiler .yetki-duzen').forEach(x => { x.classList.remove('acik'); setTimeout(() => x.remove(), 380); });
    $$('#pn-kisiler [data-yetki]').forEach(x => x.setAttribute('aria-expanded', 'false'));
    if (acik) return;
    const u = kisiler()[sicil];
    const d = document.createElement('div'); d.className = 'yetki-duzen ge-acilir';
    const ciz = () => {
      const liste = kisiYetkileri(sicil);
      d.innerHTML = `<div><div class="yetki-ic">
        ${Object.keys(YETKI).map(k => `<label class="yetki-sec"><input type="checkbox" data-k="${k}" ${liste.includes(k) ? 'checked' : ''}><i></i><span>${YETKI[k].ad}</span>${VARSAYILAN[u.rol].includes(k) ? '' : '<small>ek</small>'}</label>`).join('')}
        <p class="ipucu">${ROL_AD[u.rol]} varsayılanı: ${VARSAYILAN[u.rol].map(k => YETKI[k].ad).join(', ')}.${u.rol === 'kullanici' ? ' Kullanıcılar şifresiz (yalnızca sicille) girer; ciro yetkisini bunu bilerek verin.' : ''}</p>
        <div class="yatay"><button type="button" class="btn ikincil" data-varsayilan>Varsayılan</button><button type="button" class="btn" data-ilet>${PAYLAS_IKON} Telefona ilet</button></div></div></div>`;
    };
    ciz();
    satir.after(d); requestAnimationFrame(() => d.classList.add('acik'));
    btn.setAttribute('aria-expanded', 'true');
    d.onchange = () => {
      yetkiAyarla(sicil, $$('input[data-k]', d).filter(x => x.checked).map(x => x.dataset.k));
      btn.classList.toggle('ozel', Array.isArray(kisiler()[sicil].y));
      bildir(`${sicil} yetkileri kaydedildi`);
    };
    d.onclick = ev => {
      if (ev.target.closest('[data-varsayilan]')) { yetkiAyarla(sicil, VARSAYILAN[u.rol]); ciz(); btn.classList.remove('ozel'); bildir('Varsayılan yetkiler'); }
      if (ev.target.closest('[data-ilet]')) davetPaylas(sicil);
    };
  };
  $('#pn-kisiler').onclick = e => {
    const yb = e.target.closest('[data-yetki]'); if (yb) { yetkiAc(yb.dataset.yetki, yb); return; }
    const d = e.target.closest('[data-davet]'), c = e.target.closest('[data-cikar]');
    if (d) davetPaylas(d.dataset.davet);
    if (c) {
      const s = c.dataset.cikar;
      if (!onay(`${s} bu telefondan çıkarılsın mı? Açık oturumu da kapanır.`)) return;
      const satir = c.closest('.kisi'); satir.classList.add('gidiyor');
      setTimeout(() => { kisiCikar(s); listeYenile(); bildir(`${s} çıkarıldı`); }, 320);
    }
  };
}

/** Ciro sekmesi yetkisizken (kullanıcı) gösterilen ekran */
export function kilitEkrani(g, yol = 'ciro') {
  const acik = ['kampanya', 'hatirlat', 'notlar', 'afis'].filter(yetkili).map(k => YETKI[k].ad);
  g.innerHTML = `<div class="kilit-ekran">
    <div class="kilit-simge">${KILIT_IKON}</div>
    <div class="etiket">Yetkili bölüm</div>
    <h1>${YETKI[yol]?.ad.replace(' girişi', '') || 'Bölüm'}</h1>
    <p>Bu bölüm için yetkiniz yok. Yetki için admin ile görüşün.</p>
    <button class="btn blok" id="kilit-giris">Yönetici olarak giriş</button>
    ${acik.length ? `<p class="ipucu">Açık bölümleriniz: ${acik.join(', ')}.</p>` : ''}</div>`;
  $('#kilit-giris', g).onclick = () => girisEkrani({ rol: 'yonetici', kapatilabilir: true });
}
