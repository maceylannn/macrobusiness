// Rehber: kurum şeması + mail alıcı önerisi.
// Kim kimin üstü, hangi birim/bölge; anahtar kelimeyle arayınca To (en yakın sorumlu) ve CC (grup müdürüne kadar üst zincir) önerir.
// Üst yönetim (Genel Müdür, GM Yardımcısı, Direktör) ayrı ve kırmızı işaretlenir, öneriye kendiliğinden girmez.
// Veriler YALNIZCA bu cihazda (localStorage). Depo herkese açık: gerçek kişi bilgisi koda yazılmaz.
import { $, $$, esc, id, altSayfa, altKapat, bildir, kopyala, onay } from './util.js';

const ANAHTAR = 'macrobusiness.rehber';
const oku = () => { try { return JSON.parse(localStorage.getItem(ANAHTAR)) || { kisiler: [] }; } catch { return { kisiler: [] }; } };
const yaz = d => localStorage.setItem(ANAHTAR, JSON.stringify(d));

/* ---------- metin ---------- */
const kucuk = s => String(s || '').toLocaleLowerCase('tr-TR');
const sade = s => kucuk(s).replace(/[çğıöşüâîû]/g, c => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' }[c])).replace(/[^a-z0-9@.\s-]/g, ' ');
const kelimeler = s => sade(s).split(/[\s,;/·-]+/).filter(k => k.length > 1);
const DOLGU = new Set(['ve', 'ile', 'icin', 'bolumu', 'birimi', 'departmani', 've', 'de', 'da']);

/* ---------- seviye ---------- */
// 0 GM · 1 GMY · 2 Direktör (üçü de "üst yönetim": doğrudan mail riskli) · 3 Grup müdürü · 4 Müdür · 5 Yönetici/Sorumlu · 6 Diğer
export function seviye(unvan) {
  const u = sade(unvan);
  if (/genel mudur (yardimcisi|yrd)|gm yardimcisi|\bgmy\b/.test(u)) return 1;
  if (/genel mudur|\bceo\b/.test(u)) return 0;
  if (/direktor|director/.test(u)) return 2;
  if (/grup mudur/.test(u)) return 3;
  if (/mudur|manager/.test(u)) return 4;
  if (/yonetici|sorumlu|sef|lider|koordinator|supervisor/.test(u)) return 5;
  return 6;
}
const SEVIYE_AD = ['Genel Müdür', 'GM Yardımcısı', 'Direktör', 'Grup Müdürü', 'Müdür', 'Yönetici', 'Çalışan'];
const riskli = k => seviye(k.unvan) <= 2;
const grupMu = k => seviye(k.unvan) === 3;
function rozet(k) {
  const s = seviye(k.unvan);
  if (s <= 2) return `<span class="rh-rozet risk" title="Doğrudan mail riskli">▲ ${SEVIYE_AD[s]}</span>`;
  if (s === 3) return `<span class="rh-rozet grup">◆ Grup Müdürü</span>`;
  return '';
}

/* ---------- ağaç ---------- */
function kur(d) {
  const by = new Map(d.kisiler.map(k => [k.id, k]));
  const alt = new Map(); d.kisiler.forEach(k => { const u = by.has(k.ust) ? k.ust : ''; if (!alt.has(u)) alt.set(u, []); alt.get(u).push(k); });
  const sirala = l => l.sort((a, b) => seviye(a.unvan) - seviye(b.unvan) || (a.birim || '').localeCompare(b.birim || '', 'tr') || a.ad.localeCompare(b.ad, 'tr'));
  alt.forEach(sirala);
  const zincir = k => { const z = []; let u = by.get(k.ust), say = 0; while (u && say++ < 30) { z.push(u); u = by.get(u.ust); } return z; }; // yakından uzağa
  return { by, alt, zincir, kokler: alt.get('') || [] };
}
/** Kişinin kendi anahtar kelimeleri (unvan, birim, bölge, elle eklenenler) */
const kendiKelime = k => new Set([...kelimeler(k.unvan), ...kelimeler(k.birim), ...kelimeler(k.bolge), ...(k.etiket || []).flatMap(kelimeler), ...kelimeler(k.ad)].filter(w => !DOLGU.has(w)));
/** Üstlerinden miras: birim ve bölge (ad/unvan değil) — "sebze" grubunun altındaki herkes sebze bağlamındadır */
const mirasKelime = (k, A) => new Set(A.zincir(k).filter(u => !riskli(u)).flatMap(u => [...kelimeler(u.birim), ...kelimeler(u.bolge), ...(u.etiket || []).flatMap(kelimeler)]));
const eslesir = (set, t) => { for (const w of set) if (w.startsWith(t)) return true; return false; };

/** Arama: her kelime kişinin kendisinde ya da (riskli olmayan) üstlerinin birim/bölgesinde geçmeli */
export function ara(d, sorgu) {
  const A = kur(d), T = sorgu.map(sade).flatMap(s => s.split(/\s+/)).filter(Boolean);
  if (!T.length) return { A, T, es: new Set(), to: [], cc: [], ust: [] };
  const es = new Set();
  for (const k of d.kisiler) {
    const kk = kendiKelime(k), mm = mirasKelime(k, A);
    if (T.every(t => eslesir(kk, t) || eslesir(mm, t)) && T.some(t => eslesir(kk, t))) es.add(k.id);
  }
  // To: eşleşen alt ağaçların tepesindekiler; tepe üst yönetimse bir alta in
  let to = d.kisiler.filter(k => es.has(k.id) && !es.has(k.ust));
  for (let i = 0; i < 4 && to.some(riskli); i++) to = to.flatMap(k => riskli(k) ? (A.alt.get(k.id) || []).filter(c => es.has(c.id) || !riskli(c)) : [k]);
  to = [...new Map(to.map(k => [k.id, k])).values()];
  // CC: To'nun üst zinciri, grup müdürüne kadar (dahil); üst yönetim ayrı listede
  const cc = new Map(), ust = new Map();
  for (const k of to) for (const u of A.zincir(k)) {
    if (riskli(u)) { ust.set(u.id, u); break; }
    cc.set(u.id, u); if (grupMu(u)) { const y = A.by.get(u.ust); if (y && riskli(y)) ust.set(y.id, y); break; }
  }
  to.forEach(k => cc.delete(k.id));
  return { A, T, es, to, cc: [...cc.values()], ust: [...ust.values()] };
}

/* ---------- içe aktarma ---------- */
// Satır: Ad Soyad | Unvan | Birim | Bölge | Yöneticisi | e-posta | ek anahtar kelimeler (virgüllü). Sekme (Excel) de olur.
export function metindenAl(metin, d) {
  const satir = metin.split(/\r?\n/).map(s => s.trim()).filter(s => s && !/^ad\s*soyad/i.test(s));
  const yeni = [], ustAd = new Map();
  for (const s of satir) {
    const p = s.split(/\s*[|\t;]\s*/);
    if (!p[0]) continue;
    const k = { id: id(), ad: p[0], unvan: p[1] || '', birim: p[2] || '', bolge: p[3] || '', mail: (p[5] || '').trim(), etiket: (p[6] || '').split(',').map(x => x.trim()).filter(Boolean), ust: '' };
    const var_ = d.kisiler.find(x => sade(x.ad) === sade(k.ad));
    if (var_) { Object.assign(var_, { ...k, id: var_.id, etiket: [...new Set([...(var_.etiket || []), ...k.etiket])] }); ustAd.set(var_.id, p[4]); }
    else { yeni.push(k); ustAd.set(k.id, p[4]); }
  }
  d.kisiler.push(...yeni);
  const adla = new Map(d.kisiler.map(k => [sade(k.ad), k.id]));
  ustAd.forEach((u, kid) => { if (u) { const k = d.kisiler.find(x => x.id === kid); k.ust = adla.get(sade(u)) || ''; } });
  return { yeni: yeni.length, guncel: satir.length - yeni.length };
}

/* ---------- örnek (uydurma) veri ---------- */
const ORNEK = `Örnek Genel Müdür | Genel Müdür | Genel Müdürlük | | |
Örnek GMY Ticaret | Genel Müdür Yardımcısı | Ticaret | | Örnek Genel Müdür |
Örnek Pazarlama Direktörü | Direktör | Pazarlama | | Örnek GMY Ticaret |
Ayla Örnek | Grup Müdürü | Sebze Pazarlama | | Örnek Pazarlama Direktörü | | yeşillik, patates, soğan
Kerem Örnek | Grup Müdürü | Meyve Pazarlama | | Örnek Pazarlama Direktörü | | narenciye, elma
Deniz Örnek | Bölge Sorumlusu | Sebze Pazarlama | Kuzey Ege | Ayla Örnek |
Selin Örnek | Bölge Sorumlusu | Sebze Pazarlama | Güney Ege | Ayla Örnek |
Burak Örnek | Bölge Sorumlusu | Meyve Pazarlama | Kuzey Ege | Kerem Örnek |
Ece Örnek | Bölge Sorumlusu | Meyve Pazarlama | Güney Ege | Kerem Örnek |
Okan Örnek | Uzman | Sebze Pazarlama | Kuzey Ege | Deniz Örnek | | İzmir kuzey, Manisa
Örnek Operasyon Direktörü | Direktör | Mağaza Operasyon | | Örnek GMY Ticaret |
Tuna Örnek | Grup Müdürü | Ege Bölge Operasyon | Ege | Örnek Operasyon Direktörü |
Melis Örnek | Bölge Müdürü | Mağaza Operasyon | Kuzey Ege | Tuna Örnek |
Can Örnek | Bölge Müdürü | Mağaza Operasyon | Güney Ege | Tuna Örnek |`;

/* ---------- görünüm ---------- */
let sorgu = [];
let sekme = 'ara';

export function goster(g) {
  const d = oku();
  const ornekMi = d.kisiler.some(k => /örnek/i.test(k.ad));
  g.innerHTML = `
    <div class="sayfa-baslik"><div><div class="etiket">Mail için doğru kişi</div><h1>Rehber</h1></div></div>
    <div class="segment">${[['ara', 'Kime yazayım?'], ['agac', 'Kurum şeması'], ['veri', 'Veri']].map(([k, ad]) => `<button data-s="${k}" class="${k === sekme ? 'secili' : ''}">${ad}</button>`).join('')}</div>
    ${ornekMi ? '<p class="rh-uyari">Şu an <b>uydurma örnek</b> veri görüyorsunuz. Kendi listenizi Veri sekmesinden ekleyin.</p>' : ''}
    <div id="rh-ic"></div>`;
  $$('[data-s]', g).forEach(b => b.onclick = () => { sekme = b.dataset.s; goster(g); });
  const ic = $('#rh-ic', g);
  if (!d.kisiler.length && sekme !== 'veri') { ic.innerHTML = `<div class="bos"><b>Rehber boş</b>Kurum listesini Veri sekmesinden yapıştırın ya da örnek veriyle deneyin.</div><button class="btn blok" id="rh-ornek">Örnek veriyle dene</button>`; $('#rh-ornek', ic).onclick = () => { metindenAl(ORNEK, d); yaz(d); goster(g); }; return; }
  if (sekme === 'ara') araEkrani(ic, d, g);
  else if (sekme === 'agac') agacEkrani(ic, d, g);
  else veriEkrani(ic, d, g);
}

function kisiSatir(k, ek = '', tag = 'button') {
  return `<${tag} class="rh-kisi ${riskli(k) ? 'riskli' : ''} ${grupMu(k) ? 'grup' : ''}" data-k="${k.id}">
    <span class="rh-ad"><b>${esc(k.ad)}</b>${rozet(k)}</span>
    <small>${esc([k.unvan, k.birim, k.bolge].filter(Boolean).join(' · '))}</small>${ek}</${tag}>`;
}

function araEkrani(ic, d, g) {
  const r = ara(d, sorgu);
  const etiketMetni = sorgu.length ? `[${sorgu.map(s => s.replace(/(^|\s)\S/g, x => x.toLocaleUpperCase('tr-TR'))).join(' · ')}]` : '';
  const alici = l => l.map(k => k.mail || k.ad).join('; ');
  // eşleşenleri grup müdürlerinin altında topla
  const A = r.A, grup = new Map();
  for (const kid of r.es) { const k = A.by.get(kid); if (riskli(k)) continue; const gm = grupMu(k) ? k : A.zincir(k).find(grupMu); const anah = gm ? gm.id : ''; if (!grup.has(anah)) grup.set(anah, []); grup.get(anah).push(k); }
  ic.innerHTML = `
    <div class="rh-ara">
      <div class="rh-cipler">${sorgu.map((s, i) => `<button class="rh-cip" data-sil="${i}">${esc(s)} ✕</button>`).join('')}
        <input id="rh-q" placeholder="${sorgu.length ? '+ kelime ekle (daralt)' : 'Anahtar kelime: pazarlama, sebze, kuzey ege…'}" autocomplete="off" enterkeyhint="search"></div>
      ${sorgu.length ? `<p class="ipucu" style="margin:6px 0 0">${r.es.size} kişi eşleşti · her yeni kelime listeyi daraltır.</p>` : `<p class="ipucu">Örnek: <b>pazarlama</b> yazın, sonra <b>sebze</b>, sonra <b>kuzey</b> ekleyin.</p>`}
    </div>
    ${sorgu.length ? `
    <div class="rh-oneri">
      <div class="rh-blok"><div class="rh-bb"><span class="etiket">Kime (To)</span><button class="rh-kopya" data-kop="to">Kopyala</button></div>
        ${r.to.map(k => kisiSatir(k)).join('') || '<p class="ipucu">Eşleşen yok.</p>'}</div>
      <div class="rh-blok"><div class="rh-bb"><span class="etiket">Bilgi (CC) · grup müdürüne kadar</span>${r.cc.length ? '<button class="rh-kopya" data-kop="cc">Kopyala</button>' : ''}</div>
        ${r.cc.map(k => kisiSatir(k)).join('') || '<p class="ipucu">Üst zincirde CC\'ye eklenecek kimse yok.</p>'}</div>
      ${r.ust.length ? `<div class="rh-blok risk"><div class="rh-bb"><span class="etiket">▲ Üst yönetim · doğrudan yazmayın</span></div>
        ${r.ust.map(k => kisiSatir(k)).join('')}<p class="ipucu">Gerekirse grup müdürü üzerinden iletilir.</p></div>` : ''}
      <div class="rh-blok"><div class="rh-bb"><span class="etiket">Konu etiketi (bağlam)</span><button class="rh-kopya" data-kop="konu">Kopyala</button></div>
        <div class="rh-konu">${esc(etiketMetni)} </div></div>
    </div>
    <div class="rh-bb" style="margin-top:22px"><span class="etiket">Eşleşenler · grup müdürlerine göre</span></div>
    ${[...grup.entries()].map(([gid, l]) => { const gm = A.by.get(gid); return `<details class="rh-grup" open><summary>${gm ? `<b>${esc(gm.ad)}</b> <span class="rh-rozet grup">◆ ${esc(gm.birim || 'Grup')}</span>` : '<b>Grup müdürü dışında</b>'} <i>${l.filter(k => k !== gm).length}</i></summary>
      ${l.filter(k => k !== gm).sort((a, b) => seviye(a.unvan) - seviye(b.unvan) || (a.bolge || '').localeCompare(b.bolge || '', 'tr')).map(k => kisiSatir(k)).join('') || '<p class="ipucu">Yalnız grup müdürü eşleşti.</p>'}</details>`; }).join('')}` : ''}`;
  const q = $('#rh-q', ic);
  const ekle = () => { const v = q.value.trim(); if (!v) return; q.value = ''; sorgu.push(...v.split(',').map(s => s.trim()).filter(t => t && !sorgu.some(x => sade(x) === sade(t)))); goster(g); requestAnimationFrame(() => $('#rh-q')?.focus()); };
  q.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); ekle(); } };
  q.onblur = () => { if (q.value.trim()) ekle(); };
  $$('[data-sil]', ic).forEach(b => b.onclick = () => { sorgu.splice(+b.dataset.sil, 1); goster(g); });
  $$('[data-kop]', ic).forEach(b => b.onclick = async () => { const t = { to: alici(r.to), cc: alici(r.cc), konu: etiketMetni + ' ' }[b.dataset.kop]; await kopyala(t); bildir('Kopyalandı'); });
  kisiBagla(ic, d, g);
}

function agacEkrani(ic, d, g) {
  const A = kur(d);
  const dal = (k, der) => { const c = A.alt.get(k.id) || [];
    return c.length ? `<details class="rh-dal" ${der < 4 ? 'open' : ''}><summary>${kisiSatir(k, `<i class="rh-say">${c.length}</i>`, 'div')}</summary><div class="rh-cocuk">${c.map(x => dal(x, der + 1)).join('')}</div></details>`
      : `<div class="rh-yaprak">${kisiSatir(k)}</div>`; };
  ic.innerHTML = `<p class="ipucu" style="margin-top:0"><span class="rh-rozet risk">▲ Üst yönetim</span> doğrudan mail riskli · <span class="rh-rozet grup">◆ Grup Müdürü</span></p>
    <div class="rh-agac">${A.kokler.map(k => dal(k, 0)).join('')}</div>`;
  // adına dokununca profil, satırın geri kalanı dalı açıp kapatır
  $$('summary .rh-kisi', ic).forEach(b => b.addEventListener('click', e => { if (e.target.closest('.rh-ad b')) { e.preventDefault(); profil(d, b.dataset.k, () => goster(g)); } }));
  $$('.rh-yaprak .rh-kisi', ic).forEach(b => b.onclick = () => profil(d, b.dataset.k, () => goster(g)));
}

function kisiBagla(ic, d, g) { $$('.rh-kisi', ic).forEach(b => b.onclick = () => profil(d, b.dataset.k, () => goster(g))); }

function profil(d, kid, sonra) {
  const A = kur(d), k = A.by.get(kid); if (!k) return;
  const z = A.zincir(k).reverse(), c = A.alt.get(k.id) || [];
  const s = altSayfa({ baslik: k.ad, govde: `
    <div class="rh-profil">${rozet(k)}<p>${esc([k.unvan, k.birim, k.bolge].filter(Boolean).join(' · '))}</p>${k.mail ? `<p class="rh-mail">${esc(k.mail)}</p>` : ''}</div>
    <div class="etiket" style="margin:14px 0 6px">Bağlı olduğu zincir</div>
    <div class="rh-zincir">${z.map(u => `<span class="${riskli(u) ? 'risk' : grupMu(u) ? 'grup' : ''}">${esc(u.ad)} <small>${esc(u.unvan)}</small></span>`).join('<em>›</em>') || '<span>En üst</span>'}</div>
    <div class="etiket" style="margin:14px 0 6px">Doğrudan bağlı çalışanlar · ${c.length}</div>
    ${c.map(x => `<div class="rh-mini">${esc(x.ad)} <small>${esc([x.unvan, x.bolge].filter(Boolean).join(' · '))}</small></div>`).join('') || '<p class="ipucu" style="margin:0">Yok</p>'}
    <div class="etiket" style="margin:16px 0 6px">Anahtar kelimeler</div>
    <p class="ipucu" style="margin:0 0 6px">Otomatik: ${esc([...kendiKelime(k)].join(', '))}</p>
    <label class="alan"><span>Ek anahtar kelimeler (virgülle)</span><input id="rh-et" value="${esc((k.etiket || []).join(', '))}"></label>
    <label class="alan" style="margin-top:8px"><span>E-posta</span><input id="rh-ml" type="email" value="${esc(k.mail || '')}"></label>`,
    alt: `<button class="btn blok" id="rh-kay">Kaydet</button>` });
  $('#rh-kay', s).onclick = () => { k.etiket = $('#rh-et', s).value.split(',').map(x => x.trim()).filter(Boolean); k.mail = $('#rh-ml', s).value.trim(); yaz(d); altKapat(); sonra(); };
}

function veriEkrani(ic, d, g) {
  ic.innerHTML = `
    <p class="ipucu" style="margin-top:0">Liste <b>yalnızca bu telefonda</b> saklanır; yedeğe ve internete gitmez.</p>
    <label class="btn blok" style="position:relative;margin-bottom:14px">Dosyadan yükle<input type="file" id="rh-dosya" accept=".txt,.csv,.tsv,text/plain,text/csv" aria-label="Kişi listesi dosyası seç" style="position:absolute;inset:0;width:100%;opacity:0"></label>
    <label class="alan"><span>Ya da yapıştır · her satır bir kişi</span><textarea id="rh-met" rows="8" placeholder="Ad Soyad | Unvan | Birim | Bölge | Yöneticisi | e-posta | ek kelimeler"></textarea></label>
    <p class="ipucu">Sıra: <b>Ad Soyad | Unvan | Birim | Bölge | Yöneticisinin adı | e-posta | ek anahtar kelimeler</b>. Excel'den kopyalanan sekmeli satırlar da olur. Aynı ad tekrar gelirse güncellenir.</p>
    <div class="yatay" style="margin-top:10px;gap:8px"><button class="btn ikincil" id="rh-al" style="flex:1">Yazılanı içe al</button></div>
    <div class="yatay" style="margin-top:8px;gap:8px">
      <button class="btn ikincil" id="rh-ver" style="flex:1">Dışa aktar</button>
      <button class="btn ikincil" id="rh-orn" style="flex:1">Örnek veri</button>
      <button class="btn tehlike" id="rh-temizle" style="flex:1">Temizle</button></div>
    <p class="ipucu">${d.kisiler.length} kişi kayıtlı.</p>`;
  const al = t => {
    if (!t.trim()) { bildir('Önce listeyi yapıştırın ya da dosya seçin'); return; }
    // Yanlış metin (panodaki başka bir yazı) kişi diye kaydedilmesin
    if (!t.split(/\r?\n/).some(s => s.split(/[|\t;]/).length > 1)) { bildir('Bu bir kişi listesi değil · bilgiler | ile ayrılmalı'); return; }
    if (d.kisiler.some(k => /örnek/i.test(k.ad))) d.kisiler = d.kisiler.filter(k => !/örnek/i.test(k.ad)); const r = metindenAl(t, d);
    try { yaz(d); } catch { bildir('Telefonda yer kalmadı · liste kaydedilemedi'); goster(g); return; }
    bildir(`${r.yeni} yeni · ${r.guncel} güncellendi`); sekme = 'ara'; goster(g);
  };
  $('#rh-al', ic).onclick = () => al($('#rh-met', ic).value);
  $('#rh-dosya', ic).onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { al((await f.text()).replace(/^\uFEFF/, '')); } catch { bildir('Dosya okunamadı'); }
  };
  $('#rh-ver', ic).onclick = async () => { const A = kur(d); await kopyala(d.kisiler.map(k => [k.ad, k.unvan, k.birim, k.bolge, A.by.get(k.ust)?.ad || '', k.mail || '', (k.etiket || []).join(', ')].join(' | ')).join('\n')); bildir('Liste panoya kopyalandı'); };
  $('#rh-orn', ic).onclick = () => { d.kisiler = []; metindenAl(ORNEK, d); yaz(d); sekme = 'ara'; sorgu = []; goster(g); };
  $('#rh-temizle', ic).onclick = () => { if (!onay('Rehberdeki tüm kişiler bu telefondan silinsin mi?')) return; yaz({ kisiler: [] }); sorgu = []; goster(g); };
}
