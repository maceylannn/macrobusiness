// SKT takibi: WhatsApp grubunun dışa aktarımı → fotoğraflar SKT ayına göre ayrılır → ay ay kontrol listesi (PDF)
import { $, $$, esc, altSayfa, altKapat, bildir, onay, dosyaPaylas, tarihStr, IKON } from './util.js';
import { dosyalariAc, sohbetMetni, mesajlar, eslestir, tarihBul, tarihOku, olcu, AYLAR } from './skt_oku.js';
import * as D from './skt_depo.js';
import { sktPdf, DUZEN } from './skt_ciz.js';

const YOK = 'yok';
const buyuk = s => s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1);
export const ayYazi = a => { const [y, m] = a.split('-'); return `${buyuk(AYLAR[m - 1])} ${y}`; };
export const sktYazi = t => { const [y, m, g] = t.split('-'); return g ? `${+g} ${buyuk(AYLAR[m - 1])} ${y}` : `${buyuk(AYLAR[m - 1])} ${y} · gün yok`; };
const ayEkle = (a, n) => { const [y, m] = a.split('-').map(Number), d = new Date(y, m - 1 + n, 1); return tarihStr(d).slice(0, 7); };
const buAy = () => tarihStr(new Date()).slice(0, 7);
const ayi = k => k.skt ? k.skt.slice(0, 7) : YOK;
const sirala = l => l.sort((a, b) => (a.skt || '').localeCompare(b.skt || '') || a.ts - b.ts);
const ayar = { get duzen() { return +localStorage.getItem('macrobusiness.skt.duzen') || 20; }, set duzen(v) { localStorage.setItem('macrobusiness.skt.duzen', v); } };

let acikAy = null, url = new Map(), mesgul = false;
// Yeni ürün getiren son aktarım (boş geçen tekrar aktarım 'yeni' işaretini silmez)
const sonGelen = ak => [...ak].sort((p, q) => q.ts - p.ts).find(a => a.yeni || a.tarihsiz)?.id;
const canli = async () => (await D.kayitlar()).filter(k => !k.silindi);
async function resimUrl(k) { if (url.has(k)) return url.get(k); const b = await D.fotoAl(k); const u = b ? URL.createObjectURL(new Blob([b], { type: 'image/jpeg' })) : ''; url.set(k, u); return u; }
function temizle() { url.forEach(u => u && URL.revokeObjectURL(u)); url = new Map(); }

/* ---------- Kurallar yenilenince eldeki tarihsizler yeniden okunur ---------- */
const KURAL = 2, KURAL_YER = 'macrobusiness.skt.kural', KURAL_OZET = 'macrobusiness.skt.kuralOzet';
const aylaraBol = l => { const m = new Map(); l.forEach(t => (m.get(t.slice(0, 7)) || m.set(t.slice(0, 7), []).get(t.slice(0, 7))).push(t)); return [...m.values()]; };
let kuralIsi = null;
/** Elle yazılmış, silinmiş ya da tarihi olan kayda dokunmaz */
const kuralUygula = () => kuralIsi ||= (async () => {
  if (+localStorage.getItem(KURAL_YER) >= KURAL) return;
  const l = await D.kayitlar(), var_ = new Set(l.map(k => k.id)), yaz = [], sil = [], aylar = {}; let n = 0;
  for (const k of l) {
    if (k.skt || k.elle || k.silindi || !k.metin) continue;
    const o = tarihOku(k.metin, k.ts);
    if (!o.l.length) { if (o.ipucu && !k.ipucu) yaz.push({ ...k, ipucu: o.ipucu }); continue; }
    const yeni = aylaraBol(o.l).map(g => ({ ...k, id: k.foto + '|' + g[0], skt: g[0], hepsi: g, kaynak: 'yazi', ipucu: null, tahmin: o.guc === 1 })).filter(y => !var_.has(y.id));
    if (!yeni.length) continue;
    yeni.forEach(y => { var_.add(y.id); yaz.push(y); aylar[ayi(y)] = (aylar[ayi(y)] || 0) + 1; }); sil.push(k.id); n++;
  }
  if (yaz.length) await D.yaz(yaz); if (sil.length) await D.kayitSil(sil);
  if (n) localStorage.setItem(KURAL_OZET, JSON.stringify({ n, aylar }));
  localStorage.setItem(KURAL_YER, KURAL);
})().finally(() => { kuralIsi = null; });

/* ---------- Aktarma ---------- */
async function kucult(buf, tur) {
  const b = await createImageBitmap(new Blob([buf], { type: tur }), { imageOrientation: 'from-image' });
  const o = Math.min(1, 1100 / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = Math.round(b.width * o); c.height = Math.round(b.height * o);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, c.width, c.height); b.close?.();
  const j = await new Promise(r => c.toBlob(r, 'image/jpeg', .8)); c.width = c.height = 0;
  if (!j) throw new Error('Fotoğraf çevrilemedi');
  return j.arrayBuffer();
}
/** 16×16 gri iz: HD gönderilen fotoğrafın küçük kopyasını tanımak için */
async function iz16(buf) {
  const b = await createImageBitmap(new Blob([buf])), c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, 64, 64); b.close?.();
  const d = x.getImageData(0, 0, 64, 64).data, o = new Float32Array(256);
  for (let i = 0; i < 4096; i++) o[(i >> 8) * 16 + ((i & 63) >> 2)] += (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 16;
  return o;
}
const izFark = (a, b) => a.reduce((n, v, i) => n + Math.abs(v - b[i]), 0) / 256;
/** WhatsApp HD fotoğrafı iki kez koyar (önce küçük, birkaç saniye sonra büyük). Küçük olan `ikiz` olur, yazısı ve tarihi büyüğe geçer */
async function ikizBul(l, al, adim) {
  const kisi = new Map(), iz = new Map(); let n = 0;
  const izi = async r => { if (!iz.has(r)) iz.set(r, await al(r).then(iz16).catch(() => null)); return iz.get(r); };
  for (const r of l) {
    adim(++n, l.length);
    try { r.olcu = olcu(await al(r)); } catch { r.olcu = null; }
    const once = (kisi.get(r.kim) || []).filter(k => Math.abs(r.ts - k.ts) <= 120e3); let en = null;
    if (r.olcu) for (const k of once) {
      if (k.ikiz || !k.olcu) continue;
      const [w, h] = r.olcu, [w2, h2] = k.olcu, buyuk = Math.max(w, w2) / Math.min(w, w2);
      if (buyuk < 1.15 || Math.abs(w / h / (w2 / h2) - 1) > .02) continue;
      const a = await izi(r), b = await izi(k); if (!a || !b) continue;
      const f = izFark(a, b); if (f <= 3 && (!en || f < en.f)) en = { k, f };
    }
    if (en) {
      const [B, K] = r.olcu[0] > en.k.olcu[0] ? [r, en.k] : [en.k, r];
      if (!B.skt.length && K.skt.length) { B.skt = K.skt; B.kaynak = K.kaynak; B.metin = K.metin; B.tahmin = K.tahmin; } else if (!B.metin) B.metin = K.metin;
      B.ipucu ||= K.ipucu; K.ikiz = B; (B.kucuk ||= []).push(K.dosya, ...(K.kucuk || []));
    }
    once.push(r); kisi.set(r.kim, once);
    for (const k of iz.keys()) if (k.kim === r.kim && !once.includes(k)) iz.delete(k);
  }
}
const ozet = async buf => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('');

export async function aktar(files, geri = 4, ilerle = () => {}) {
  const l = await dosyalariAc(files), metin = await sohbetMetni(l);
  if (metin === null) throw new Error('Dosyanın içinde sohbet metni yok. WhatsApp › grup bilgisi › Sohbeti dışa aktar ile alınan zip dosyasını seçin.');
  const ms = mesajlar(metin, new Set(l.keys())); if (!ms.length) throw new Error('Mesajlar okunamadı. Dosyanın WhatsApp dışa aktarımı olduğundan emin olun.');
  const { kayit, say } = eslestir(ms, [...l.keys()]);
  if (!kayit.length && say.eksik) throw new Error(`Sohbet fotoğrafsız aktarılmış (${say.eksik} fotoğraf eksik). Dışa aktarırken "Medyayı ekle" seçin.`);
  if (!kayit.length) throw new Error(`Dosyada fotoğraf bulunamadı (${ms.length} mesaj okundu). Dışa aktarırken "Medyayı ekle" seçilmeli; Mac dosyayı klasöre açtıysa klasördeki her şeyi seçin.`);
  const simdi = Date.now(), altSinir = ayEkle(buAy(), -1), tsSinir = geri ? +new Date(new Date().getFullYear(), new Date().getMonth() - geri, new Date().getDate()) : 0;
  const S = { mesaj: say.mesaj, foto: say.foto, video: say.video, videolar: say.videolar.filter(v => v.ts >= tsSinir).slice(-8), eksik: say.eksik, yeni: 0, tarihsiz: 0, sahipsiz: say.sahipsiz || 0, ikiz: 0, vardi: 0, eski: 0, yerlesen: 0, dosyaYok: 0, acilmadi: 0, aylar: {} };
  const mevcut = new Map((await D.kayitlar()).map(k => [k.id, k])), fotoTarih = new Map();
  mevcut.forEach(k => (fotoTarih.get(k.foto) || fotoTarih.set(k.foto, []).get(k.foto)).push(k));
  await ikizBul(kayit.filter(r => l.has(r.dosya) && (r.ts >= tsSinir || r.skt.some(t => t.slice(0, 7) >= altSinir))).sort((a, b) => a.ts - b.ts), r => l.get(r.dosya).al(), (i, n) => ilerle(i, n, 'Kopyalar ayıklanıyor'));
  // Süresi geçmiş ya da çok eski mesajlar alınmaz (sayısı söylenir)
  const isle = kayit.filter(r => { if (r.ikiz) { S.ikiz++; return false; } const uygun = r.skt.length ? r.skt.some(t => t.slice(0, 7) >= altSinir) : r.ts >= tsSinir; if (uygun) return true;
    if (r.skt.length && r.ts >= tsSinir) return r.gecmis = true;      // tarihi geçmiş: yalnız listede tarihsiz duruyorsa ayına yerleşir
    S.eski++; return false; });
  const aktarimId = 'a' + simdi;
  let i = 0;
  try { for (const r of isle) {
    ilerle(++i, isle.length);
    const d = l.get(r.dosya); if (!d) { S.dosyaYok++; continue; }
    let buf, h; try { buf = await d.al(); h = await ozet(buf); } catch { S.acilmadi++; continue; }
    if (r.gecmis && !(fotoTarih.get(h) || []).some(k => k.id === h + '|' && !k.elle && !k.silindi)) { S.eski++; continue; }
    // Aynı fotoğrafta aynı aya ait birden çok gün tek kayıttır (ilk gün esas, hepsi yazılır)
    const gruplar = aylaraBol(r.skt.filter(t => r.gecmis || t.slice(0, 7) >= altSinir));
    const hedef = gruplar.length ? gruplar : [[]], once = fotoTarih.get(h) || [], yeni = [], sil = [];
    // Bu mesajın fotoğrafına elle tarih yazılmış ya da silinmişse sohbetteki yazı onu geri getirmez
    if (once.some(k => k.ts === r.ts && (k.elle || k.silindi))) { S.vardi++; continue; }
    // Geçen aktarımda yalnız küçük kopyası varmış: ikinci kez eklenmez
    if (!once.length && r.kucuk) { let var_ = false; for (const f of r.kucuk) { const e = l.get(f); if (e && fotoTarih.has(await ozet(await e.al()))) { var_ = true; break; } } if (var_) { S.vardi++; continue; } }
    for (const g of hedef) {
      const id = h + '|' + (g[0] || '');
      if (mevcut.has(id) || (!g.length && once.length)) { S.vardi++; const e = mevcut.get(id); if (!g.length && r.ipucu && e && !e.skt && !e.ipucu) await D.yaz([{ ...e, ipucu: r.ipucu }]); continue; }
      yeni.push({ id, foto: h, skt: g[0] || null, hepsi: g, ts: r.ts, kim: r.kim, metin: r.metin.slice(0, 300), kaynak: r.kaynak, coklu: !!r.coklu, ipucu: r.ipucu, tahmin: !!r.tahmin, aktarim: aktarimId, kontrol: 0 });
    }
    if (!yeni.length) continue;
    // Geçen sefer tarihi yoktu, bu sefer yazısı da geldi: tarihsiz kayıt kalkar
    if (yeni[0].skt) once.filter(k => k.id === h + '|' && !k.elle && !k.silindi).forEach(k => { sil.push(k.id); mevcut.delete(k.id); });
    if (sil.length) S.yerlesen++;
    const f = [];
    if (!(await D.fotoVar(h))) { try { f.push([h, await kucult(buf, /\.png$/i.test(r.dosya) ? 'image/png' : /\.webp$/i.test(r.dosya) ? 'image/webp' : 'image/jpeg')]); } catch { S.acilmadi++; continue; } }
    buf = null;
    await D.yaz(yeni, f); if (sil.length) await D.kayitSil(sil);
    for (const k of yeni) { mevcut.set(k.id, k); if (k.skt) { S.yeni++; S.aylar[ayi(k)] = (S.aylar[ayi(k)] || 0) + 1; } else S.tarihsiz++; }
    fotoTarih.set(h, [...once.filter(k => !sil.includes(k.id)), ...yeni]);
  } } finally { if (S.yeni || S.tarihsiz || i === isle.length) await D.aktarimYaz({ id: aktarimId, ts: simdi, ...S }).catch(() => {}); }
  navigator.storage?.persist?.().catch(() => {});
  return S;
}

function sonucYazi(S) {
  const a = Object.keys(S.aylar).sort();
  const satir = [
    a.length ? a.map(x => `<li><b>${ayYazi(x)}</b><span>${S.aylar[x]} yeni</span></li>`).join('') : '',
    S.tarihsiz ? `<li><b>Tarihi yazılmamış</b><span>${S.tarihsiz}</span></li>` : '',
    S.yerlesen ? `<li>Tarihsizken ayına yerleşen<span>${S.yerlesen}</span></li>` : '',
    S.ikiz ? `<li>HD fotoğrafın küçük kopyası, bir kez alındı<span>${S.ikiz}</span></li>` : '',
    S.sahipsiz ? `<li>Mesajı bulunamayan fotoğraf, tarihsizlere eklendi<span>${S.sahipsiz}</span></li>` : '',
    S.vardi ? `<li>Daha önce alınmış<span>${S.vardi}</span></li>` : '',
    S.eski ? `<li>Eski ya da tarihi geçmiş, alınmadı<span>${S.eski}</span></li>` : '',
    S.eksik ? `<li class="risk">WhatsApp'ın dosyaya koymadığı fotoğraf<span>${S.eksik}</span></li>` : '',
    S.dosyaYok ? `<li class="risk">Fotoğraf dosyada yok<span>${S.dosyaYok}</span></li>` : '',
    S.acilmadi ? `<li class="risk">Açılamayan fotoğraf<span>${S.acilmadi}</span></li>` : '',
    S.video ? `<li class="risk">Video, alınmadı; elle bakın<span>${S.video}</span></li>` : '',
  ].join('');
  const vid = S.videolar?.length ? `<p class="ipucu">Videolar: ${S.videolar.map(v => esc(`${v.kim}, ${new Date(v.ts).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })}${v.metin ? ` (${v.metin})` : ''}`)).join(' · ')}</p>` : '';
  return `<ul class="sk-sonuc">${satir}</ul>${vid}<p class="ipucu">Sohbette ${S.mesaj} mesaj, ${S.foto} fotoğraf okundu.</p>`;
}

function topla(A, B) {
  if (!A) return B;
  for (const k of Object.keys(B)) if (typeof B[k] === 'number') A[k] += B[k];
  for (const a in B.aylar) A.aylar[a] = (A.aylar[a] || 0) + B.aylar[a];
  A.videolar = [...A.videolar, ...B.videolar]; return A;
}
/** Sürüklenen klasörün içindekiler de alınır */
async function birakilan(dt) {
  const gir = [...dt.items].map(i => i.webkitGetAsEntry?.()).filter(Boolean), l = [];
  if (!gir.length) return [...dt.files];
  const gez = async e => {
    if (e.isFile) return l.push(await new Promise((ok, r) => e.file(ok, r)));
    const o = e.createReader(); for (;;) { const p = await new Promise((ok, r) => o.readEntries(ok, r)); if (!p.length) break; for (const x of p) await gez(x); }
  };
  for (const e of gir) await gez(e);
  return l;
}
function aktarEkrani(g, files) {
  if (mesgul) return bildir('Önceki aktarma sürüyor');
  const s = altSayfa({ baslik: 'Sohbeti aktar', govde: `
    <p class="sk-yol">WhatsApp'ta grubu açın › üstteki <b>grup adı</b> › <b>Sohbeti dışa aktar</b> › <b>Medyayı ekle</b>. Çıkan zip dosyasını burada seçin.</p>
    <label class="btn blok sk-sec">Dosya seç<input type="file" id="sk-dosya" multiple hidden></label>
    <label class="sk-satir"><span>Tarihi yazılmamış fotoğraflar</span><select id="sk-geri"><option value="3">son 3 ay</option><option value="4" selected>son 4 ay</option><option value="6">son 6 ay</option><option value="0">hepsi</option></select></label>
    <div id="sk-durum"></div>
    <p class="ipucu">Mac zip'i kendiliğinden açtıysa klasördeki dosyaların hepsini seçin. Fotoğraflar internete yüklenmez, yalnız bu cihazda durur.</p>` });
  const basla = async fl => {
    if (!fl.length || mesgul) return; mesgul = true;
    // Ekran kapatılıp başka sayfa açılsa da aktarma sürer: öğeler baştan tutulur
    const d = $('#sk-durum', s), sec = $('.sk-sec', s), geri = +$('#sk-geri', s).value; sec.hidden = true;
    let kilit = null; try { kilit = await navigator.wakeLock?.request('screen'); } catch {}
    d.innerHTML = '<div class="sk-ilerle"><i></i></div><p class="ipucu" id="sk-yuzde">Dosya açılıyor…</p>';
    try {
      const y = $('#sk-yuzde', d), c = $('.sk-ilerle i', d), adim = (i, n, is = 'Fotoğraflar alınıyor') => { y.textContent = `${is}: ${i} / ${n}. Bitene kadar uygulamadan çıkmayın.`; c.style.width = i / n * 100 + '%'; };
      // Her zip ayrı sohbettir (dosya adları çakışır)
      const zip = fl.filter(f => /\.zip$/i.test(f.name)), parti = zip.length ? zip.map(z => [z]) : [fl]; let S = null;
      for (const p of parti) S = topla(S, await aktar(p, geri, adim));
      d.innerHTML = sonucYazi(S) + '<button class="btn blok" id="sk-bitti">Tamam</button>'; $('#sk-bitti', d).onclick = altKapat;
      if (!d.isConnected || !s.classList.contains('acik')) bildir(`Aktarma bitti: ${S.yeni + S.tarihsiz} yeni fotoğraf`);
    } catch (e) { d.innerHTML = `<p class="sk-hata">${esc(e.name === 'QuotaExceededError' ? 'Cihazda yer kalmadı. Eski ayları silip yeniden deneyin; alınanlar duruyor.' : e.message || 'Dosya okunamadı')}</p>`; sec.hidden = false; $('#sk-dosya', sec).value = ''; if (!d.isConnected || !s.classList.contains('acik')) bildir('Aktarma yarım kaldı, yeniden deneyin'); }
    finally { mesgul = false; kilit?.release?.().catch(() => {}); }
    if (g.isConnected && $('.sk-kok', g)) goster(g);
  };
  $('#sk-dosya', s).onchange = e => basla([...e.target.files]);
  if (files) basla(files);
}

/* ---------- Ekranlar ---------- */
export async function goster(g, param) {
  if (param !== undefined) acikAy = param?.ay || null;
  // Veri gelene kadar başka sekmeye geçildiyse o ekranın üstüne yazılmaz
  if (!$('.sk-kok', g)) g.innerHTML = '<div class="sk-kok"></div>';
  const iz = $('.sk-kok', g); if (!mesgul) await kuralUygula().catch(() => {}); const l = await canli().catch(() => null); if (!iz.isConnected) return;
  if (!l) { iz.innerHTML = '<div class="bos"><b>Kayıtlar açılamadı</b>Özel (gizli) sekmede çalışmaz. Uygulamayı normal sekmede açın ya da kapatıp yeniden deneyin.</div>'; return; }
  if (g.dataset.skt !== '1') { g.dataset.skt = '1'; g.addEventListener('dragover', e => { if ($('.sk-kok', g)) e.preventDefault(); }); g.addEventListener('drop', e => { if (!$('.sk-kok', g)) return; e.preventDefault(); birakilan(e.dataTransfer).then(f => aktarEkrani(g, f)).catch(() => bildir('Dosya okunamadı')); }); }
  temizle();
  if (acikAy && l.some(k => ayi(k) === acikAy)) return ayEkraniCiz(g, l, iz);
  acikAy = null;
  const ak = (await D.aktarimlar()).sort((a, b) => b.ts - a.ts), son = sonGelen(ak), aylar = [...new Set(l.filter(k => k.skt).map(ayi))].sort(), gelecek = ayEkle(buAy(), 1), yok = l.filter(k => !k.skt); if (!iz.isConnected) return;
  const durumu = a => a === YOK || !acikSay(a) ? '' : a < buAy() ? '<span class="sk-gecti">Süresi geçti</span> · ' : a === buAy() ? 'Bu ay · ' : '';
  const n = a => l.filter(k => ayi(k) === a), acikSay = a => n(a).filter(k => !k.kontrol).length;
  const sat = a => { const x = n(a), y = x.filter(k => k.aktarim === son).length, k = acikSay(a); return `<button class="kart" data-ay="${a}"><div class="govde"><div class="bas">${a === YOK ? 'Tarihi yazılmamış' : ayYazi(a)}</div><div class="alt">${durumu(a)}${[k ? `${k} kontrol bekliyor` : 'Kontrol edildi', y && ak.length > 1 ? `${y} yeni` : ''].filter(Boolean).join(' · ')}</div></div><b class="sk-n">${x.length}</b>${IKON.ok.replace('<svg', '<svg class="ok"')}</button>`; };
  let ko = null; try { ko = JSON.parse(localStorage.getItem(KURAL_OZET)); } catch {}
  g.innerHTML = `<div class="sk-kok">
    <div class="sayfa-baslik"><div><div class="etiket">Son kullanma tarihi</div><h1>SKT takibi</h1></div></div>
    ${aylar.includes(gelecek) && acikSay(gelecek) ? `<button class="sk-one" data-ay="${gelecek}"><span>Gelecek ay</span><b>${ayYazi(gelecek)}</b><em>${acikSay(gelecek)} ürün kontrol edilecek</em></button>` : ''}
    ${ko ? `<div class="sk-kural"><b>${ko.n} tarihsiz fotoğraf ayına yerleşti</b><p>“10. ay”, “01” gibi yazılar artık okunuyor.</p><ul class="sk-sonuc">${Object.keys(ko.aylar).sort().map(a => `<li><b>${ayYazi(a)}</b><span>${ko.aylar[a]}</span></li>`).join('')}</ul><button class="btn hafif blok" id="sk-kural">Tamam</button></div>` : ''}
    <button class="btn blok" id="sk-aktar">WhatsApp sohbetini aktar</button>
    ${l.length ? `<div class="bolum"><div class="bolum-baslik"><h2>Aylar</h2><span class="etiket">${l.length} fotoğraf</span></div><div class="liste">${aylar.map(sat).join('')}${yok.length ? sat(YOK) : ''}</div></div>` : '<div class="bos"><b>Henüz ürün yok</b>Grubun sohbetini medyasıyla aktarın; fotoğraflar SKT ayına göre ayrılır.</div>'}
    <div class="bolum"><div class="liste"><button class="kart" id="sk-hatirlat"><div class="govde"><div class="bas">Her ayın 1'inde hatırlat</div><div class="alt">Takviminize ekler, 09.00</div></div>${IKON.takvim.replace('<svg', '<svg class="ok"')}</button></div></div>
    ${ak.length ? `<details class="sk-gecmis"><summary>Aktarım geçmişi · ${ak.length}</summary>${ak.map(a => `<p>${new Date(a.ts).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}: ${a.yeni} tarihli, ${a.tarihsiz} tarihsiz yeni fotoğraf</p>`).join('')}<button class="btn tehlike blok" id="sk-sifirla">Tüm SKT kayıtlarını sil</button></details>` : ''}</div>`;
  $('#sk-aktar', g).onclick = () => aktarEkrani(g);
  $$('[data-ay]', g).forEach(b => b.onclick = () => { goster(g, { ay: b.dataset.ay }); scrollTo(0, 0); });
  $('#sk-hatirlat', g).onclick = takvim;
  $('#sk-kural', g)?.addEventListener('click', e => { localStorage.removeItem(KURAL_OZET); e.target.closest('.sk-kural').remove(); });
  $('#sk-sifirla', g)?.addEventListener('click', async () => { if (!onay('Bu cihazdaki tüm SKT fotoğrafları ve tarihleri silinsin mi?')) return; await D.hepsiniSil(); goster(g); });
}

function takvim() {
  const d = new Date(), b = new Date(d.getFullYear(), d.getMonth() + 1, 1), t = tarihStr(b).replace(/-/g, '');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MacroBusiness//SKT//TR', 'BEGIN:VEVENT', 'UID:skt-aylik@macrobusiness', `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${t}T090000`, `DTEND:${t}T091500`, 'RRULE:FREQ=MONTHLY;BYMONTHDAY=1', 'SUMMARY:SKT listesi: gelecek ayın ürünleri', 'DESCRIPTION:SKT grubunun sohbetini medyasıyla dışa aktarın\\, MacroBusiness › SKT takibi ile PDF alın.', 'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:SKT listesi', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  dosyaPaylas(new Blob([ics], { type: 'text/calendar' }), 'skt-hatirlatma.ics', 'SKT hatırlatması', true);
}

async function ayEkraniCiz(g, l, iz) {
  const a = acikAy, yok = a === YOK, x = sirala(l.filter(k => ayi(k) === a)), son = sonGelen(await D.aktarimlar()), bek = x.filter(k => !k.kontrol), tarihsiz = l.filter(k => !k.skt && !k.kontrol);
  if (!iz.isConnected) return;
  const yeniSay = x.filter(k => k.aktarim === son).length;
  g.innerHTML = `<div class="sk-kok">
    <button class="sk-geri" id="sk-don">‹ Aylar</button>
    <div class="sayfa-baslik"><div><div class="etiket">${x.length} fotoğraf · ${bek.length} bekliyor</div><h1>${yok ? 'Tarihi yazılmamış' : ayYazi(a)}</h1></div></div>
    ${yok ? `<p class="ipucu">Yazısında tarih bulunmayanlar. Fotoğraftaki tarihi okuyup yazarsanız ürün kendi ayına geçer; yazmazsanız her ayın PDF'inin sonunda basılır.</p><button class="btn blok" id="sk-hizli">Tarihleri sırayla yaz</button>` : ''}
    <div class="sk-secenek">
      <label class="sk-satir"><span>Bir sayfada</span><select id="sk-duzen">${Object.keys(DUZEN).map(n => `<option value="${n}" ${+n === ayar.duzen ? 'selected' : ''}>${n} fotoğraf</option>`).join('')}</select></label>
      <label class="sk-satir"><span>Basılacaklar</span><select id="sk-hangi"><option value="bekleyen">Kontrol bekleyenler (${bek.length})</option><option value="hepsi">Hepsi (${x.length})</option>${yeniSay && yeniSay < x.length ? `<option value="yeni">Son aktarımda gelenler (${yeniSay})</option>` : ''}</select></label>
      ${!yok && tarihsiz.length ? `<label class="sk-satir"><span>Tarihsizleri sona ekle (${tarihsiz.length})</span><input type="checkbox" id="sk-ek" checked></label>` : ''}
      <button class="btn ${yok ? 'ikincil' : ''} blok" id="sk-pdf">PDF al <span id="sk-sayfa"></span></button>
      <button class="btn hafif blok" id="sk-kontrol">${bek.length ? 'Hepsi kontrol edildi' : 'Kontrol işaretini kaldır'}</button>
      ${!yok && a <= buAy() && !bek.length ? '<button class="btn tehlike blok" id="sk-aysil">Bu ayı sil</button>' : ''}
    </div>
    <div class="sk-izgara">${x.map(k => `<button class="sk-foto ${k.kontrol ? 'tamam' : ''}" data-k="${esc(k.id)}"><img data-f="${k.foto}" alt="" loading="lazy"><b>${k.skt ? (k.hepsi?.length > 1 ? k.hepsi.map(t => +t.slice(8) || '').filter(Boolean).join(', ') + ' ' + buyuk(AYLAR[+k.skt.slice(5, 7) - 1]) : sktYazi(k.skt).replace(/ \d{4}/, '')) : k.ipucu ? sktYazi(k.ipucu).replace(/ \d{4}/, '') + '?' : 'Tarih yok'}</b><small>${esc(k.metin || k.kim)}</small></button>`).join('')}</div></div>`;
  $('#sk-don', g).onclick = () => { acikAy = null; goster(g); scrollTo(0, 0); };
  const secim = () => { const h = $('#sk-hangi', g).value; return { ana: x.filter(k => h === 'hepsi' || (h === 'yeni' ? k.aktarim === son : !k.kontrol)), ek: $('#sk-ek', g)?.checked ? tarihsiz : [] }; };
  const sayfa = () => { const { ana, ek } = secim(), n = ayar.duzen; $('#sk-sayfa', g).textContent = `· ${Math.ceil(ana.length / n) + Math.ceil(ek.length / n)} sayfa`; };
  $('#sk-duzen', g).onchange = e => { ayar.duzen = e.target.value; sayfa(); }; $('#sk-hangi', g).onchange = sayfa; $('#sk-ek', g)?.addEventListener('change', sayfa); sayfa();
  $('#sk-hizli', g)?.addEventListener('click', () => hizli(g, bek.length ? bek : x));
  $('#sk-pdf', g).onclick = async e => {
    const b = e.currentTarget, { ana, ek } = secim(); if (!ana.length && !ek.length) return bildir('Basılacak ürün yok');
    b.disabled = true; const m = b.innerHTML;
    try {
      const bol = [ana.length && { baslik: yok ? 'Tarihi yazılmamış' : ayYazi(a), l: ana }, ek.length && { baslik: 'Tarihi yazılmamış', l: sirala(ek) }].filter(Boolean);
      const pdf = await sktPdf(bol, ayar.duzen, D.fotoAl, (i, n) => { b.textContent = `Hazırlanıyor ${i}/${n}`; });
      await dosyaPaylas(pdf, `SKT ${yok ? 'tarihsiz' : ayYazi(a)}.pdf`, 'SKT kontrol listesi', matchMedia('(hover:hover) and (pointer:fine)').matches);
    } catch (err) { bildir('PDF hazırlanamadı: ' + (err.message || '')); }
    b.disabled = false; b.innerHTML = m; if (b.isConnected) sayfa();
  };
  $('#sk-kontrol', g).onclick = async () => { const z = bek.length ? Date.now() : 0; if (z && !onay(`${bek.length} fotoğraf kontrol edildi sayılsın mı? Sonraki PDF'te basılmazlar.`)) return; await D.yaz(x.map(k => ({ ...k, kontrol: z ? k.kontrol || z : 0 }))); goster(g); };
  $('#sk-aysil', g)?.addEventListener('click', async () => { if (!onay(`${ayYazi(a)} listesindeki ${x.length} fotoğraf silinsin mi? Yeniden aktarınca geri gelmezler.`)) return; await kayitlariSil(x); acikAy = null; goster(g); });
  $$('[data-k]', g).forEach(b => b.onclick = () => detay(g, x.find(k => k.id === b.dataset.k)));
  const gz = new IntersectionObserver(es => es.forEach(async e => { if (!e.isIntersecting) return; gz.unobserve(e.target); e.target.src = await resimUrl(e.target.dataset.f); }), { rootMargin: '400px' });
  $$('[data-f]', g).forEach(i => gz.observe(i));
}

/** Elle yazılan tarih ("0212", "2 aralık", "aralık") kayda geçer; boşsa null döner */
const elleTarih = (y, k) => tarihBul(y, k.ts, { elle: true });
async function tarihVer(k, t) { await D.yaz([{ ...k, skt: t[0], hepsi: t.filter(z => z.slice(0, 7) === t[0].slice(0, 7)), kaynak: 'elle', elle: 1, tahmin: false, kontrol: 0 }]); }

// Silinen, sohbet yeniden aktarılınca geri gelmesin diye işaretli kalır; fotoğrafı yer kaplamaz
async function kayitlariSil(l) {
  await D.yaz(l.map(k => ({ ...k, silindi: Date.now() })));
  const kalan = new Set((await canli()).map(k => k.foto)); await D.fotoSil([...new Set(l.map(k => k.foto))].filter(f => !kalan.has(f)));
}

async function detay(g, k) {
  const s = altSayfa({ baslik: k.skt ? sktYazi(k.skt) : 'Tarihi yazılmamış', govde: `<img class="sk-buyuk" src="${await resimUrl(k.foto)}" alt="">
    <p class="sk-bilgi">${k.metin ? `“${esc(k.metin)}”<br>` : ''}<small>${esc(k.kim)} · ${new Date(k.ts).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}${k.kaynak === 'mesaj' ? ' · tarih fotoğrafın yanındaki mesajdan' : k.elle ? ' · tarih elle yazıldı' : ''}${k.skt && k.tahmin && !k.elle ? ' · yazıdan yorumlandı, yanlışsa aşağıdan değiştirin' : ''}</small></p>
    <form class="sk-form"><input id="sk-t" placeholder="0212, 2 aralık ya da 10. ay" value="${!k.skt && k.ipucu ? k.ipucu.split('-').reverse().join('.') : ''}" autocomplete="off"><button class="btn">Kaydet</button></form>`,
    alt: `<button class="btn tehlike" id="sk-sil">Sil</button><button class="btn" id="sk-tek">${k.kontrol ? 'Kontrolü geri al' : 'Kontrol edildi'}</button>` });
  $('.sk-form', s).onsubmit = async e => { e.preventDefault(); const t = elleTarih($('#sk-t', s).value, k); if (!t.length) return bildir('Tarih anlaşılmadı: 0212 gibi yazın'); await tarihVer(k, t); altKapat(); bildir(sktYazi(t[0])); goster(g); };
  $('#sk-tek', s).onclick = async () => { await D.yaz([{ ...k, kontrol: k.kontrol ? 0 : Date.now() }]); altKapat(); goster(g); };
  $('#sk-sil', s).onclick = async () => { if (!onay('Bu fotoğraf listeden silinsin mi?')) return; await kayitlariSil([k]); altKapat(); goster(g); };
}

/** Tarihsizleri hızlı yazma: foto büyük, 0212 + Enter → sıradaki */
async function hizli(g, l) {
  let i = 0, bekle = false;
  const s = altSayfa({ baslik: 'Tarihleri yaz', govde: '<div id="sk-h"></div>', kapaninca: () => { if ($('.sk-kok', g)) goster(g); } });
  const ciz = async () => {
    const h = $('#sk-h', s), k = l[i];
    if (!k) { h.innerHTML = '<div class="bos"><b>Bitti</b>Yazdıklarınız kendi ayına geçti.</div>'; return; }
    h.innerHTML = `<img class="sk-buyuk" src="${await resimUrl(k.foto)}" alt=""><p class="sk-bilgi"><small>${i + 1} / ${l.length} · ${esc(k.kim)}${k.metin ? ' · ' + esc(k.metin) : ''}</small></p>
      <form class="sk-form"><input id="sk-t" placeholder="0212, 2 aralık ya da 10. ay" value="${k.ipucu ? k.ipucu.split('-').reverse().join('.') : ''}" autocomplete="off" enterkeyhint="next"><button class="btn">Sıradaki</button></form><p class="ipucu">Okunmuyorsa boş bırakıp geçin.</p>`;
    $('#sk-t', h).focus();
    $('.sk-form', h).onsubmit = async e => { e.preventDefault(); if (bekle) return; const v = $('#sk-t', h).value.trim(), t = v ? elleTarih(v, k) : []; if (v && !t.length) return bildir('Tarih anlaşılmadı: 0212 gibi yazın');
      bekle = true; try { if (v) await tarihVer(k, t); i++; await ciz(); } finally { bekle = false; } };
  };
  ciz();
}
