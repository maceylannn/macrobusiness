// Macrocenter yer imi aracı: macrocenter.com.tr'de kampanya / kategori / arama sayfasındayken çalıştırılır.
// Sitenin kendi verisini (aynı kaynaktan) okur, ürün görsellerini küçültüp kırpar ve hepsini tek metin olarak panoya kopyalar.
// Uygulama bu metni "Panodan al" ile okur. Siteye hiçbir şey yazılmaz, giriş/şifre kullanılmaz.
// (Uygulamadan doğrudan çekilemiyor: site başka adreslerden gelen isteklere izin vermiyor.)

function arac() {
  const D = document, L = location;
  if (!/macrocenter\.com\.tr$/.test(L.hostname)) { alert('Bu aracı macrocenter.com.tr sayfasında çalıştırın (kampanya, kategori ya da arama sayfası).'); return; }
  D.getElementById('mb-arac')?.remove();
  const k = D.createElement('div'); k.id = 'mb-arac';
  k.style.cssText = 'position:fixed;inset:auto 12px 12px 12px;z-index:2147483647;background:#0F0F0F;color:#fff;font:15px/1.4 -apple-system,Helvetica,Arial,sans-serif;padding:16px;box-shadow:0 10px 40px rgba(0,0,0,.4);max-width:460px;margin:0 auto';
  const yaz = (m, d) => { k.innerHTML = `<div style="font-size:11px;letter-spacing:1.5px;color:#BDBEC2;margin-bottom:6px">MACROBUSINESS · ÜRÜN AL</div><div>${m}</div>`; if (d) k.append(d); };
  D.body.append(k); yaz('Ürünler okunuyor…');
  const api = y => fetch('/rest/' + y, { credentials: 'include' }).then(r => r.json());
  const yol = L.pathname, sp = new URLSearchParams(L.search), q = sp.get('q');
  // Sayfadaki sıralama ve filtreler adreste durur (?sirala=…&markalar=…); site de aynı adlarla sorgular, olduğu gibi aktarılır
  const duzen = new URLSearchParams();
  [...sp.keys()].sort().forEach(a => { if (!/^(q|page|sayfa|page-size|shoppinglist-id|category-id|brand-id|reid|gclid|fbclid|utm_.*)$/.test(a) && sp.get(a) && !duzen.has(a) && !(a === 'sirala' && sp.get(a) === 'onerilenler')) duzen.set(a, sp.getAll(a).join(',')); });
  const ek = duzen.toString() ? '&' + duzen : '', sirali = duzen.get('sirala') || '', filtre = [...duzen.keys()].filter(a => a !== 'sirala').length;
  const guvenli = t => String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const kamp = { link: L.href, ad: '', aciklama: '', bit: 0, duzen: duzen.toString() };
  let ara, m;
  (async () => {
    if ((m = yol.match(/-l-([0-9a-f]+)\/?$/))) {
      ara = 'shoppinglist-id=' + parseInt(m[1], 16);
      try { const c = await api('shopping-lists/placeholder/CAMPAIGN_LIST'); const x = (c.data || []).find(z => z.prettyName && yol.includes(z.prettyName)); if (x) { kamp.ad = x.name; kamp.aciklama = x.description || ''; kamp.bit = x.finishDate || 0; } } catch (e) {}
    } else if ((m = yol.match(/-c-([0-9a-f]+)\/?$/))) ara = 'category-id=' + parseInt(m[1], 16);
    else if ((m = yol.match(/-b-([0-9a-f]+)\/?$/))) ara = 'brand-id=' + parseInt(m[1], 16);
    else if (q) ara = 'q=' + encodeURIComponent(q);
    else { yaz('Bu sayfada ürün listesi yok. Bir kampanya, kategori, marka ya da arama sayfasını açıp tekrar deneyin.'); setTimeout(() => k.remove(), 6000); return; }
    if (!kamp.ad) kamp.ad = (D.querySelector('h1')?.textContent || D.title || '').trim();
    let urun = [], s = 1, toplam = 1, hepsi = 0, siraAd = '';
    do { const r = await api(`products/search?${ara}${ek}&page-size=60&page=${s}`); const d = r.data || {}; hepsi = d.hitCount || hepsi; siraAd ||= (d.sortCriteria || []).find(z => z.requestParam === sirali)?.label || ''; toplam = Math.min(d.pageCount || 1, 3); urun = urun.concat(d.storeProductInfos || []); s++; } while (s <= toplam && urun.length < 40);
    if (!urun.length) { yaz(filtre ? 'Bu filtrelerle ürün bulunamadı.' : 'Ürün bulunamadı.'); setTimeout(() => k.remove(), 5000); return; }
    urun = urun.slice(0, 40);
    const cv = D.createElement('canvas'), c = cv.getContext('2d', { willReadFrequently: true });
    const gorsel = async p => {
      const u = p.images?.[0]?.urls; const src = u && (u.PRODUCT_DETAIL || u.PRODUCT_HD || u.PRODUCT_LIST); if (!src) return '';
      try {
        const al = async y => { const r = await fetch(y, { mode: 'cors', cache: 'no-store' }); if (!r.ok) throw 0; return createImageBitmap(await r.blob()); };
        const im = await al(src).catch(() => al(src + '?mb=' + Date.now())).catch(() => al(u.PRODUCT_LIST_2 || u.PRODUCT_LIST));
        const o = Math.min(1, 640 / Math.max(im.width, im.height)), w = Math.round(im.width * o), h = Math.round(im.height * o);
        cv.width = w; cv.height = h; c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.drawImage(im, 0, 0, w, h);
        const v = c.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (v[i] < 244 || v[i + 1] < 244 || v[i + 2] < 244) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
        if (x1 > x0 && y1 > y0) { const pd = 4; x0 = Math.max(0, x0 - pd); y0 = Math.max(0, y0 - pd); x1 = Math.min(w - 1, x1 + pd); y1 = Math.min(h - 1, y1 + pd);
          const t = c.getImageData(x0, y0, x1 - x0 + 1, y1 - y0 + 1); cv.width = t.width; cv.height = t.height; c.putImageData(t, 0, 0); }
        return cv.toDataURL('image/jpeg', .82);
      } catch (e) { return ''; }
    };
    const liste = [];
    for (let i = 0; i < urun.length; i++) {
      const p = urun[i]; yaz(`Görseller hazırlanıyor… ${i + 1}/${urun.length}`);
      liste.push({ ad: p.name, marka: p.brand?.name || '', kat: [p.category?.name, ...(p.categoryAscendants || []).map(a => a.name)].filter(Boolean).join(' › '),
        etiket: (p.crmDiscountTags || []).map(t => t.tag).join(' · '), sku: p.sku, g: await gorsel(p) });
    }
    const metin = 'MBV1' + JSON.stringify({ s: 3, k: kamp, u: liste });
    const btn = D.createElement('button'); btn.textContent = 'Kopyala';
    btn.style.cssText = 'margin-top:12px;width:100%;padding:14px;background:#fff;color:#0F0F0F;border:0;font:700 16px -apple-system,Helvetica,Arial,sans-serif;letter-spacing:.5px';
    const kapat = D.createElement('button'); kapat.textContent = 'Kapat';
    kapat.style.cssText = 'margin-top:8px;width:100%;padding:10px;background:transparent;color:#BDBEC2;border:1px solid #505050;font:600 14px -apple-system,Helvetica,Arial,sans-serif'; kapat.onclick = () => k.remove();
    btn.onclick = async () => {
      let ok = false;
      try { await navigator.clipboard.writeText(metin); ok = true; } catch (e) {
        const t = D.createElement('textarea'); t.value = metin; t.style.cssText = 'position:fixed;opacity:0'; D.body.append(t); t.select(); try { ok = D.execCommand('copy'); } catch (e2) {} t.remove();
      }
      btn.textContent = ok ? 'Kopyalandı ✓  Afiş sayfasına dönüp yapıştırın (⌘V / Ctrl+V)' : 'Kopyalanamadı, tekrar deneyin';
    };
    const kutu = D.createElement('div'); kutu.append(btn, kapat);
    const eksik = liste.filter(x => !x.g).length;
    const bilgi = [siraAd || sirali, filtre && 'filtreli liste'].filter(Boolean).join(' · ');
    yaz(`<b>${liste.length} ürün hazır.</b>${hepsi > liste.length ? ` (${hepsi} üründen ilk ${liste.length})` : ''}${bilgi ? `<br>Sıra: ${guvenli(bilgi)}`.replace('Sıra: filtreli', 'Filtreli') : ''}${eksik ? ` ${eksik} ürünün görseli alınamadı.` : ''}<br><span style="color:#BDBEC2">${guvenli(kamp.ad)}</span>`, kutu);
  })().catch(e => { yaz('Okunamadı: ' + (e && e.message || e)); setTimeout(() => k.remove(), 7000); });
}

/** Yer imine yapıştırılacak adres */
export const YER_IMI = 'javascript:' + encodeURIComponent(`(${arac.toString()})()`);
