/* Film ve dizi listesi. Veri yalnızca cihazda durur. */
const KEY = 'noche-de-cine:v1';
const THEME_KEY = 'noche-de-cine:theme';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Aramada İ/ı/ş/é gibi harfler sade karşılığıyla da bulunur.
const sade = (s) => String(s ?? '').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
const yeniId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// İnternetten gelen ek bilgiler. sezon ve bolum kalınan yer, tSezon ve tBolum dizinin toplamıdır.
const EK = { imdbId: '', maze: '', tSezon: '', tBolum: '', bSure: '', denendi: '', guncel: '', platform: [] };
const PLATFORMLAR = ['Netflix', 'Prime Video', 'Disney+', 'HBO Max', 'Apple TV', 'TOD', 'GAİN', 'Exxen', 'tabii', 'TV+', 'MUBI', 'YouTube'];
const ISARETSIZ = 'İşaretlenmemiş';
function kayit(tip, [ad, diger, yil, tur, dil, izlendi, seri]) {
  // Kimlik sabit: IMDb puanı ve süre (bilgiler.js) bu kimlikle eşleşir.
  return { id: `${tip}:${ad}:${yil}`, tip, ad, diger: diger || '', yil: yil || '', tur: tur || '', dil: dil || '', izlendi: !!izlendi, izlenme: '', seri: seri || '', imdb: '', sure: '', sirada: false, sezon: 0, bolum: 0, ...EK, platform: [] };
}
const sayi = (x) => Math.max(0, Math.floor(Number(x)) || 0);
const puanCevir = (x) => { const n = parseFloat(String(x ?? '').replace(',', '.')); return n >= 1 && n <= 10 ? Math.round(n * 10) / 10 : ''; };
const puan = (i) => i.imdb || BILGILER[i.id]?.[0] || '';
const sure = (i) => (i.tip === 'film' && (i.sure || BILGILER[i.id]?.[1])) || '';
const toplam = (i) => ({ sezon: i.tSezon || BILGILER[i.id]?.[2] || '', bolum: i.tBolum || BILGILER[i.id]?.[3] || '' });
// Toplam dakika: filmde süre, dizide bölüm sayısı çarpı ortalama bölüm süresi.
const uzunluk = (i) => (i.tip === 'film' ? sure(i) : toplam(i).bolum * (i.bSure || BILGILER[i.id]?.[1] || 0)) || '';
const puanYaz = (n) => (n ? Number(n).toLocaleString('tr', { minimumFractionDigits: 1 }) : '');
const bugun = () => new Date().toLocaleDateString('sv');
// Notla gelen izlenmişlerin tarihi bilinmez (izlenme boş). Tarih yalnızca burada işaretlenince yazılır.
function izlendiYap(i, deger) {
  if (i.izlendi === deger) return;
  i.izlendi = deger;
  i.izlenme = deger ? bugun() : '';
  if (deger) i.sirada = false;
}
function baslangic() {
  return {
    items: [...FILMLER.map((f) => kayit('film', f)), ...DIZILER.map((d) => kayit('dizi', d))],
    netlesen: [],
  };
}
// Yedekten veya hafızadan gelen veriyi bilinen biçime indirger; bozuksa null döner.
function temizle(d) {
  if (!d || !Array.isArray(d.items)) return null;
  const items = d.items.filter((i) => i && typeof i.ad === 'string' && i.ad.trim()).map((i) => ({
    id: String(i.id || yeniId()), tip: i.tip === 'dizi' ? 'dizi' : 'film', ad: i.ad, diger: String(i.diger || ''),
    yil: Number(i.yil) || '', tur: String(i.tur || ''), dil: String(i.dil || ''), izlendi: !!i.izlendi, seri: String(i.seri || ''),
    izlenme: /^\d{4}-\d\d-\d\d$/.test(i.izlenme) ? i.izlenme : '', imdb: puanCevir(i.imdb), sure: sayi(i.sure) || '', sirada: !!i.sirada && !i.izlendi,
    imdbId: /^tt\d+$/.test(i.imdbId) ? i.imdbId : '', maze: sayi(i.maze) || '', tSezon: sayi(i.tSezon) || '', tBolum: sayi(i.tBolum) || '', bSure: sayi(i.bSure) || '',
    denendi: String(i.denendi || ''), guncel: String(i.guncel || ''),
    platform: Array.isArray(i.platform) ? [...new Set(i.platform.filter((x) => typeof x === 'string' && x.trim()))] : [], sezon: sayi(i.sezon), bolum: sayi(i.bolum),
  }));
  return { items, netlesen: Array.isArray(d.netlesen) ? d.netlesen.map(String) : [] };
}
function yukle() {
  const ham = localStorage.getItem(KEY);
  if (ham === null) return baslangic();
  try {
    const d = temizle(JSON.parse(ham));
    if (d) return d;
  } catch { /* aşağıda ele alınıyor */ }
  localStorage.setItem(KEY + ':bozuk', ham);
  return baslangic();
}
let state = yukle();
let sekme = 'tumu';
const durumlar = { tumu: 'hepsi', film: 'liste', dizi: 'liste' }; // her sekme kendi seçimini hatırlar
let arama = '';
let turSecim = '';
let dilSecim = '';
let platformSecim = '';
const SIRA_KEY = 'noche-de-cine:sira';
let siralama = localStorage.getItem(SIRA_KEY) || 'ad';

function kaydet() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { toast('Telefonda yer kalmadı, değişiklik kaydedilemedi'); }
}

/* ---------- Liste ---------- */
const ARTI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const YILDIZ = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.6 9.700l5.8-.8z"/></svg>';
const TIK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

function isaret(on, ad, attr) {
  return `<button class="isaret${on ? ' on' : ''}" ${attr} aria-pressed="${on}" aria-label="${esc(ad)}: ${on ? 'izledim, geri al' : 'izledim olarak işaretle'}">${on ? TIK : ARTI}</button>`;
}
function satir(i) {
  const meta = [sekme === 'tumu' ? (i.tip === 'film' ? 'Film' : 'Dizi') : '', i.yil, sure(i) ? `${sure(i)} dk` : '', i.tur, i.dil !== 'İngilizce' ? i.dil : ''].filter(Boolean).map(esc).join(', ');
  const p = puan(i), t = toplam(i), u = uzunluk(i);
  const boy = i.tip === 'dizi' && [t.sezon && `${t.sezon} sezon`, t.bolum && `${t.bolum} bölüm`, u && siralama.match(/kisa|uzun/) && `toplam ${Math.round(u / 60)} saat`].filter(Boolean).join(', ');
  const yer = i.sezon || i.bolum ? `${i.sezon || 1}. sezon, ${i.bolum}. bölümde kaldım` : 'Kaldığım yer';
  return `<li class="bilet">
    <div class="govde">
      <button class="bilgi" data-duzenle="${esc(i.id)}">
        <span class="ad">${esc(i.ad)}</span>
        ${i.diger && sade(i.diger) !== sade(i.ad) ? `<span class="diger">${esc(i.diger)}</span>` : ''}
        ${boy ? `<span class="meta">${boy}</span>` : ''}
        ${meta || p ? `<span class="meta">${meta}${p ? ` <b class="imdb">IMDb ${puanYaz(p)}</b>` : ''}</span>` : ''}
      </button>
      ${boyuEksik(i) && i.denendi ? `<button class="yer dolu" data-doldur="${esc(i.id)}">Bilgisi eksik, internetten seç</button>` : ''}
      ${i.izlendi ? (i.platform.length ? `<span class="meta">${esc(i.platform.join(', '))}</span>` : '')
    : `<button class="yer${i.platform.length ? ' dolu' : ''}" data-platform="${esc(i.id)}">${i.platform.length ? esc(i.platform.join(', ')) : 'Nereden izlenir'}</button>`}
      ${i.tip === 'dizi' && !i.izlendi ? `<button class="yer${i.sezon || i.bolum ? ' dolu' : ''}" data-yer="${esc(i.id)}">${yer}</button>` : ''}
    </div>
    ${i.izlendi ? '' : `<button class="yildiz${i.sirada ? ' on' : ''}" data-yildiz="${esc(i.id)}" aria-pressed="${i.sirada}" aria-label="${esc(i.ad)}: sıradakilere ${i.sirada ? 'ekli, çıkar' : 'ekle'}">${YILDIZ}</button>`}
    ${isaret(i.izlendi, i.ad, `data-isaret="${esc(i.id)}"`)}</li>`;
}

const sekmedekiler = () => state.items.filter((i) => sekme === 'tumu' || i.tip === sekme);
const sirala = (a, b) => (a.seri || a.ad).localeCompare(b.seri || b.ad, 'tr', { numeric: true }) || a.yil - b.yil || a.ad.localeCompare(b.ad, 'tr', { numeric: true });

const DEGER = { kisa: uzunluk, uzun: uzunluk, puan, yeni: (i) => i.yil, eski: (i) => i.yil, son: (i) => state.items.indexOf(i) + 1 };
function siralaSecimle(a, b) {
  const d = DEGER[siralama];
  if (!d) return sirala(a, b);
  const x = d(a), y = d(b);
  if (!x || !y) return !x && !y ? sirala(a, b) : x ? -1 : 1; // bilgisi olmayanlar sonda
  return (siralama === 'kisa' || siralama === 'eski' ? x - y : y - x) || sirala(a, b);
}

function cipler(kutu, alan, secili) {
  const say = new Map();
  for (const i of sekmedekiler()) if (i[alan]) say.set(i[alan], (say.get(i[alan]) || 0) + 1);
  if (secili && !say.has(secili)) say.set(secili, 0);
  $(kutu).innerHTML = [...say].sort((a, b) => a[0].localeCompare(b[0], 'tr'))
    .map(([ad, n]) => `<button data-v="${esc(ad)}" aria-pressed="${ad === secili}">${esc(ad)} <span>${n}</span></button>`).join('');
}

// Kullanıcının elle yazdığı platformlar da listede çıkar.
const tumPlatformlar = () => [...new Set([...PLATFORMLAR, ...state.items.flatMap((i) => i.platform)])];
function platformSuzgeci() {
  const h = sekmedekiler();
  const satirlar = tumPlatformlar().map((p) => [p, h.filter((i) => i.platform.includes(p)).length]).filter(([p, n]) => n || p === platformSecim);
  satirlar.push([ISARETSIZ, h.filter((i) => !i.platform.length).length]);
  $('#platformlar').innerHTML = satirlar.map(([p, n]) => `<button data-v="${esc(p)}" aria-pressed="${p === platformSecim}">${esc(p)} <span>${n}</span></button>`).join('');
}

function ciz() {
  const ist = sekme === 'istatistik';
  $('#baslik').textContent = { tumu: 'Noche de Cine', film: 'Filmler', dizi: 'Diziler', istatistik: 'İstatistikler' }[sekme];
  $$('.tabbar button').forEach((b) => (b.dataset.sekme === sekme ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  $('#listeGorunum').hidden = ist; $('#ekle').hidden = ist; $('#istatistik').hidden = !ist;
  if (ist) return istatistikCiz();

  const durum = durumlar[sekme];
  const q = sade(arama.trim());
  const havuz = sekmedekiler().filter((i) => (!turSecim || i.tur === turSecim) && (!dilSecim || i.dil === dilSecim)
    && (!platformSecim || (platformSecim === ISARETSIZ ? !i.platform.length : i.platform.includes(platformSecim)))
    && (!q || [i.ad, i.diger, i.seri, i.tur, i.dil, i.yil].some((x) => sade(x).includes(q))));
  const izl = havuz.filter((i) => i.izlendi).length;
  $('#nListe').textContent = havuz.length - izl;
  $('#nIzledim').textContent = izl;
  $('#nHepsi').textContent = havuz.length;
  $$('#durum button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === durum));

  const secilen = [platformSecim, turSecim, dilSecim].filter(Boolean);
  $('#filtreAc').textContent = secilen.length ? `Filtre: ${secilen.join(', ')}` : 'Filtrele';
  $('#filtreAc').classList.toggle('dolu', secilen.length > 0);
  $('#filtreTemizle').hidden = !secilen.length;
  if (!$('#filtrePanel').hidden) { platformSuzgeci(); cipler('#turler', 'tur', turSecim); cipler('#diller', 'dil', dilSecim); }

  const gorunen = havuz.filter((i) => durum === 'hepsi' || (durum === 'izledim') === i.izlendi).sort(siralaSecimle);
  const sirada = gorunen.filter((i) => i.sirada);
  const kalanlar = gorunen.filter((i) => !i.sirada);
  $('#liste').innerHTML = (sirada.length ? `<li class="bolumBasi">Sıradakiler</li>${sirada.map(satir).join('')}${kalanlar.length ? '<li class="bolumBasi">Diğerleri</li>' : ''}` : '') + kalanlar.map(satir).join('');
  $('#bos').hidden = gorunen.length > 0;
  $('#bos').textContent = q || secilen.length
    ? 'Buna uyan bir şey yok. Aramayı ya da filtreyi değiştir, yoksa Ekle ile ekle.'
    : durum === 'izledim' ? 'İzlediğini artıya basarak işaretle, burada toplansın.' : 'Burada bir şey yok. Ekle düğmesiyle yenisini yaz.';

  const kalan = BELIRSIZLER.filter((b) => !state.netlesen.includes(b.id));
  $('#netlestir').hidden = !kalan.length;
  $('#netlestirSayi').textContent = kalan.length;
}

function isaretle(i) {
  const once = { izlendi: i.izlendi, izlenme: i.izlenme, sirada: i.sirada };
  izlendiYap(i, !i.izlendi);
  kaydet(); ciz();
  toast(i.izlendi ? `${i.ad} izlendi` : `${i.ad} izleyeceklerinde`, () => { Object.assign(i, once); kaydet(); ciz(); });
}

const bul = (id) => state.items.find((i) => i.id === id);
$('#liste').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.isaret) isaretle(bul(b.dataset.isaret));
  else if (b.dataset.yildiz) {
    const i = bul(b.dataset.yildiz);
    i.sirada = !i.sirada; kaydet(); ciz();
    toast(i.sirada ? `${i.ad} sıradakilere eklendi` : `${i.ad} sıradakilerden çıktı`);
  } else if (b.dataset.yer) yerAc(bul(b.dataset.yer));
  else if (b.dataset.platform) platformAc(bul(b.dataset.platform));
  else if (b.dataset.doldur) { form(bul(b.dataset.doldur)); araZamanla(0); }
  else if (b.dataset.duzenle) form(bul(b.dataset.duzenle));
});
$('#durum').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { durumlar[sekme] = b.dataset.v; ciz(); } });
$('.tabbar').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { sekme = b.dataset.sekme; ciz(); scrollTo(0, 0); } });
$('#arama').addEventListener('input', (e) => { arama = e.target.value; ciz(); });
$('#sirala').value = DEGER[siralama] ? siralama : 'ad';
$('#sirala').addEventListener('change', (e) => { siralama = e.target.value; localStorage.setItem(SIRA_KEY, siralama); ciz(); });
$('#filtreAc').addEventListener('click', () => {
  const p = $('#filtrePanel'); p.hidden = !p.hidden;
  $('#filtreAc').setAttribute('aria-expanded', !p.hidden); ciz();
});
$('#turler').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { turSecim = turSecim === b.dataset.v ? '' : b.dataset.v; ciz(); } });
$('#diller').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { dilSecim = dilSecim === b.dataset.v ? '' : b.dataset.v; ciz(); } });
$('#platformlar').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { platformSecim = platformSecim === b.dataset.v ? '' : b.dataset.v; ciz(); } });
$('#filtreTemizle').addEventListener('click', () => { turSecim = dilSecim = platformSecim = ''; ciz(); });

/* ---------- İstatistikler ---------- */
function dagilim(baslik, alan, items) {
  const say = new Map();
  for (const i of items) if (i[alan]) say.set(i[alan], (say.get(i[alan]) || 0) + 1);
  const sirali = [...say].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'tr'));
  if (!sirali.length) return '';
  return `<h2>${baslik}</h2><ul class="dagilim">${sirali.map(([ad, n]) => `<li><span>${esc(ad)}</span><i style="--g:${(n / sirali[0][1]) * 100}%"></i><b>${n}</b></li>`).join('')}</ul>`;
}
function istatistikCiz() {
  const izl = state.items.filter((i) => i.izlendi);
  const film = izl.filter((i) => i.tip === 'film').length;
  const yil = bugun().slice(0, 4);
  const buYil = izl.filter((i) => i.izlenme.startsWith(yil));
  const buYilFilm = buYil.filter((i) => i.tip === 'film').length;
  $('#istatistik').innerHTML = `
    <div class="ozet"><p><strong>${film}</strong>film izledin</p><p><strong>${izl.length - film}</strong>dizi izledin</p><p><strong>${state.items.length - izl.length}</strong>izlenecek</p></div>
    <h2>${yil} yılında</h2>
    <p class="not">${buYil.length ? `${buYilFilm} film, ${buYil.length - buYilFilm} dizi izledin.` : 'Henüz işaretlediğin bir şey yok.'} Bu sayı artıya bastığın gün başlar. Notundan gelen izlenmişler hangi yıl izlendiği bilinmediği için yalnızca toplamda.</p>
    ${dagilim('En çok izlediğin türler', 'tur', izl)}${dagilim('İzlediğin diller', 'dil', izl)}`;
}

/* ---------- Pencereler ---------- */
$$('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-kapat]')) d.close(); }));

let duzenlenen = null;
let formPlatform = [];
let bekleyen = null; // netleştirmeden gelen elle ekleme
function form(i, taslak = {}) {
  duzenlenen = i || null;
  const v = i || { tip: sekme === 'dizi' ? 'dizi' : 'film', izlendi: durumlar[sekme] === 'izledim', ...taslak };
  const f = $('#form');
  f.reset();
  $('#formBaslik').textContent = i ? 'Düzenle' : 'Yeni ekle';
  for (const k of ['ad', 'diger', 'yil', 'tur', 'dil', 'seri']) f.elements[k].value = v[k] ?? '';
  f.elements.imdb.value = i ? puanYaz(puan(i)) : '';
  f.elements.sure.value = i ? sure(i) : '';
  f.elements.tSezon.value = i ? toplam(i).sezon : '';
  f.elements.tBolum.value = i ? toplam(i).bolum : '';
  secilen = null;
  formPlatform = [...(v.platform || [])]; platformCiz('#formPlatformlar', formPlatform);
  $('#internet').hidden = !i;
  f.elements.tip.value = v.tip;
  $('#sonuclar').innerHTML = ''; aramaNo++; clearTimeout(aramaZaman);
  if (!i && v.ad) araZamanla(0);
  f.elements.izlendi.checked = !!v.izlendi;
  $('#sil').hidden = !i;
  $('#seriler').innerHTML = [...new Set(state.items.map((x) => x.seri).filter(Boolean))].map((s) => `<option value="${esc(s)}">`).join('');
  $('#formPencere').showModal();
}
// Ad yazıldıkça internette arar; seçilen sonuç formu doldurur.
let aramaZaman, aramaNo = 0, sonuclar = [], secilen = null;
function araZamanla(bekle = 600) {
  clearTimeout(aramaZaman);
  const no = ++aramaNo;
  const ad = $('#form').elements.ad.value.trim();
  if (ad.length < 2) { $('#sonuclar').innerHTML = ''; return; }
  aramaZaman = setTimeout(async () => {
    const kutu = $('#sonuclar');
    kutu.innerHTML = '<p>İnternette aranıyor…</p>';
    let metin = '';
    try { sonuclar = await internetteAra(ad); } catch { sonuclar = []; metin = 'İnternete ulaşılamadı. Bilgileri elle yazabilirsin.'; }
    if (no !== aramaNo) return; // bu arada yeni bir şey yazıldı
    kutu.innerHTML = sonuclar.length
      ? '<p>Doğru olana dokun, bilgileri dolsun.</p>' + sonuclar.map((s, n) => `<button type="button" data-n="${n}"><b>${esc(s.ad)}</b><span>${[s.tip === 'dizi' ? 'Dizi' : 'Film', s.yil, s.sure && s.sure + ' dk', s.tur, s.diger].filter(Boolean).map(esc).join(', ')}</span></button>`).join('')
      : `<p>${metin || 'İnternette bulunamadı. Bilgileri elle yazabilirsin.'}</p>`;
  }, bekle);
}
$('#form').elements.ad.addEventListener('input', () => { if (!duzenlenen) { secilen = null; araZamanla(); } });
$('#internet').addEventListener('click', () => araZamanla(0));
$('#sonuclar').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const s = secilen = sonuclar[b.dataset.n], f = $('#form').elements;
  const yaz = (x) => { for (const k of ['ad', 'diger', 'yil', 'tur', 'dil', 'sure', 'tSezon', 'tBolum']) if (x[k]) f[k].value = x[k]; if (x.imdb) f.imdb.value = puanYaz(x.imdb); };
  for (const k of ['diger', 'yil', 'tur', 'dil', 'sure', 'tSezon', 'tBolum', 'imdb']) f[k].value = '';
  f.tip.value = s.tip;
  yaz(s);
  $('#sonuclar').innerHTML = '<p>Bilgiler dolduruldu.</p>';
  ayrintiGetir(s).then((d) => {
    Object.assign(s, Object.fromEntries(Object.entries(d).filter(([k, v]) => v && ALANLAR.includes(k) && (!s[k] || k === 'tSezon' || k === 'tBolum'))));
    if (secilen === s && $('#formPencere').open) yaz({ tSezon: s.tSezon, tBolum: s.tBolum, sure: s.sure, imdb: s.imdb });
  }).catch(() => {}); // kayıttan sonra doldurHepsi yeniden dener
});
$('#ekle').addEventListener('click', () => { bekleyen = null; form(null, { ad: arama.trim() }); });
$('#formPencere').addEventListener('close', () => { bekleyen = null; });
$('#form').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target.elements;
  const d = { tip: f.tip.value, yil: Number(f.yil.value) || '', imdb: puanCevir(f.imdb.value), sure: f.tip.value === 'film' ? sayi(f.sure.value) || '' : '',
    tSezon: f.tip.value === 'dizi' ? sayi(f.tSezon.value) || '' : '', tBolum: f.tip.value === 'dizi' ? sayi(f.tBolum.value) || '' : '', denendi: '', platform: formPlatform };
  if (secilen) for (const k of ['imdbId', 'maze', 'bSure']) d[k] = secilen[k] || '';
  for (const k of ['ad', 'diger', 'tur', 'dil', 'seri']) d[k] = f[k].value.trim();
  if (!d.ad) return f.ad.focus();
  if (duzenlenen) {
    // Değişmediyse boş kalsın, güncel değer bilgiler.js'ten gelsin.
    if (d.imdb === BILGILER[duzenlenen.id]?.[0]) d.imdb = '';
    if (d.sure === BILGILER[duzenlenen.id]?.[1]) d.sure = '';
    if (d.tSezon === BILGILER[duzenlenen.id]?.[2]) d.tSezon = '';
    if (d.tBolum === BILGILER[duzenlenen.id]?.[3]) d.tBolum = '';
    Object.assign(duzenlenen, d);
    izlendiYap(duzenlenen, f.izlendi.checked);
  }
  else {
    const ayni = state.items.find((i) => i.tip === d.tip && (sade(i.ad) === sade(d.ad) || sade(i.diger) === sade(d.ad)) && (!d.yil || !i.yil || i.yil === d.yil));
    if (ayni) return toast(`${ayni.ad} zaten listende`);
    const i = { ...EK, id: yeniId(), ...d, izlendi: false, izlenme: '', sirada: false, sezon: 0, bolum: 0 };
    izlendiYap(i, f.izlendi.checked);
    if (bekleyen) i.izlenme = ''; // nottan gelen kayıt, izlenme yılı bilinmiyor
    state.items.push(i);
    if (bekleyen) state.netlesen.push(bekleyen);
    // Yeni kayıt hemen görünsün diye arama ve filtre temizlenir.
    arama = turSecim = dilSecim = platformSecim = ''; $('#arama').value = '';
    if (sekme !== 'tumu') sekme = d.tip;
    if (durumlar[sekme] !== 'hepsi') durumlar[sekme] = i.izlendi ? 'izledim' : 'liste';
  }
  kaydet(); $('#formPencere').close(); ciz(); toast('Kaydedildi');
  doldurHepsi();
});
$('#sil').addEventListener('click', () => {
  const i = duzenlenen; const yer = state.items.indexOf(i);
  state.items.splice(yer, 1);
  kaydet(); $('#formPencere').close(); ciz();
  toast(`${i.ad} silindi`, () => { state.items.splice(yer, 0, i); kaydet(); ciz(); });
});

/* ---------- Nereden izlenir ---------- */
function platformCiz(kutu, secili) {
  $(kutu).innerHTML = [...new Set([...tumPlatformlar(), ...secili])].map((p) => `<button type="button" data-v="${esc(p)}" aria-pressed="${secili.includes(p)}">${esc(p)}</button>`).join('');
}
const degistir = (liste, p) => (liste.includes(p) ? liste.filter((x) => x !== p) : [...liste, p]);
$('#formPlatformlar').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  formPlatform = degistir(formPlatform, b.dataset.v); platformCiz('#formPlatformlar', formPlatform);
});
let platformKaydi = null;
function platformAc(i) {
  platformKaydi = i;
  $('#platformBaslik').textContent = i.ad;
  $('#baskaPlatform').value = '';
  platformCiz('#platformSec', i.platform); $('#platformPencere').showModal();
}
function platformYaz(liste) { platformKaydi.platform = liste; kaydet(); platformCiz('#platformSec', liste); ciz(); }
$('#platformSec').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) platformYaz(degistir(platformKaydi.platform, b.dataset.v)); });
$('#baskaForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const ad = $('#baskaPlatform').value.trim(); if (!ad) return;
  const p = tumPlatformlar().find((x) => sade(x) === sade(ad)) || ad; // aynı platform iki farklı yazımla eklenmesin
  if (!platformKaydi.platform.includes(p)) platformYaz([...platformKaydi.platform, p]);
  $('#baskaPlatform').value = '';
});

/* ---------- Eksik bilgileri kendiliğinden doldurma ---------- */
const boyuEksik = (i) => (i.tip === 'film' ? !sure(i) : !toplam(i).sezon || !toplam(i).bolum);
function eksik(i) {
  return !i.yil || !i.tur || boyuEksik(i);
}
const puanBekliyor = (i) => !puan(i) && !!localStorage.getItem(OMDB_KEY) && i.denendi !== bugun();
const mazeNo = (i) => i.maze || (i.tip === 'dizi' && BILGILER[i.id]?.[4]) || '';
const gunFarki = (t) => (Date.now() - new Date(t || BILGI_TARIHI)) / 864e5;
const bayat = (i) => i.tip === 'dizi' && mazeNo(i) && gunFarki(i.guncel) > 14;

// Adı ve tipi birebir uyan tek yapımı, birden fazlaysa açık ara en bilineni seçer. Emin değilse null.
function eminSec(i, liste) {
  const ayniAd = (s) => s.uyum || sade(s.ad) === sade(i.ad) || (s.diger && sade(s.diger) === sade(i.ad));
  const a = liste.filter((s) => s.tip === i.tip && ayniAd(s) && (!i.yil || !s.yil || Math.abs(i.yil - s.yil) <= 1)).sort((x, y) => y.unlu - x.unlu);
  return a.length === 1 || (a.length > 1 && a[0].unlu >= 5 && a[0].unlu >= 3 * a[1].unlu) ? a[0] : null;
}
async function doldur(i) {
  let s = { tip: i.tip, imdbId: i.imdbId, maze: mazeNo(i), imdb: puan(i) };
  if (!s.imdbId && !s.maze) {
    s = eminSec(i, await internetteAra(i.ad));
    if (!s) return null;
  } else if (!i.yil || !i.tur || (i.tip === 'film' && !sure(i))) {
    const ayni = (await internetteAra(i.ad)).find((x) => (s.imdbId && x.imdbId === s.imdbId) || (s.maze && x.maze === s.maze));
    if (ayni) s = { ...ayni, ...Object.fromEntries(Object.entries(s).filter(([, v]) => v)) };
  }
  const d = await ayrintiGetir(s);
  return { ...tamamla({ ...d }, s), yeniSayi: d.tSezon && d.tBolum ? d : null };
}
let dolduruyor = false;
async function doldurHepsi() {
  if (dolduruyor || !navigator.onLine) return;
  dolduruyor = true;
  let dolan = 0, hata = 0;
  const bakilan = new Set();
  while (hata < 3) {
    try {
      const i = state.items.find((x) => !bakilan.has(x.id) && ((eksik(x) && x.denendi !== bugun()) || puanBekliyor(x) || bayat(x)));
      if (!i) break;
      bakilan.add(i.id);
      const eksikti = eksik(i);
      const s = await doldur(i);
      hata = 0;
      // Düzenleme penceresi açıkken altındaki kayıt değişmesin.
      while ($('#formPencere').open) await new Promise((r) => setTimeout(r, 400));
      if (!state.items.includes(i)) continue;
      if (s) {
        tamamla(i, s);
        if (s.yeniSayi) { i.tSezon = s.yeniSayi.tSezon; i.tBolum = s.yeniSayi.tBolum; i.guncel = bugun(); }
      }
      i.denendi = bugun();
      if (eksikti && !eksik(i)) dolan++;
      kaydet(); ciz();
      await new Promise((r) => setTimeout(r, 500)); // servisleri yormamak için
    } catch { hata++; } // art arda 3 hatada bırakır, sonraki açılışta sürer
  }
  dolduruyor = false;
  if (dolan) toast(dolan === 1 ? '1 kaydın bilgisi internetten dolduruldu' : `${dolan} kaydın bilgisi internetten dolduruldu`);
}
addEventListener('online', doldurHepsi);

/* ---------- Dizide kalınan yer ---------- */
let yerDizi = null;
function yerCiz() { $('#ySezon').textContent = yerDizi.sezon; $('#yBolum').textContent = yerDizi.bolum; }
function yerAc(i) {
  yerDizi = i;
  if (!i.sezon) i.sezon = 1;
  $('#yerBaslik').textContent = i.ad;
  yerCiz(); $('#yerPencere').showModal();
}
$('#yerPencere').addEventListener('click', (e) => {
  const b = e.target.closest('[data-alan]'); if (!b) return;
  const { alan, adim } = b.dataset;
  const once = yerDizi[alan];
  yerDizi[alan] = Math.max(alan === 'sezon' ? 1 : 0, once + Number(adim));
  if (alan === 'sezon' && yerDizi.sezon !== once) yerDizi.bolum = 0;
  yerCiz();
});
$('#yerSil').addEventListener('click', () => { yerDizi.sezon = yerDizi.bolum = 0; $('#yerPencere').close(); });
$('#yerPencere').addEventListener('close', () => {
  if (!yerDizi.bolum && yerDizi.sezon === 1) yerDizi.sezon = 0; // hiçbir şey girilmediyse boş kalsın
  kaydet(); ciz();
});

/* ---------- Netleştirme ---------- */
function netlestirCiz() {
  const kalan = BELIRSIZLER.filter((b) => !state.netlesen.includes(b.id));
  if (!kalan.length) { $('#netPencere').close(); return; }
  $('#netListe').innerHTML = kalan.map((b) => `<section class="soru">
    <h3>${esc(b.yazilan)}</h3><p>${b.izlendi ? 'Notunda izlendi işaretli' : 'Notunda izlenecek'}</p>
    ${b.secenekler.map(([ad, acik], n) => `<button data-b="${b.id}" data-n="${n}"><b>${esc(ad)}</b><span>${esc(acik)}</span></button>`).join('')}
    <button class="baska" data-b="${b.id}" data-n="-1">Başka bir şey, ben yazayım</button></section>`).join('');
}
$('#netlestir').addEventListener('click', () => { netlestirCiz(); $('#netPencere').showModal(); });
$('#netListe').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const soru = BELIRSIZLER.find((x) => x.id === b.dataset.b);
  if (b.dataset.n === '-1') {
    $('#netPencere').close();
    form(null, { ad: soru.yazilan, izlendi: !!soru.izlendi });
    bekleyen = soru.id;
    return;
  }
  for (const [t, ad, diger, yil, tur, dil, seri] of soru.secenekler[b.dataset.n][2]) {
    state.items.push(kayit(t, [ad, diger, yil, tur, dil, soru.izlendi, seri]));
  }
  state.netlesen.push(soru.id);
  kaydet(); ciz(); netlestirCiz(); toast(`${soru.yazilan} tamam`);
});

/* ---------- Ayarlar ---------- */
const koyuMu = matchMedia('(prefers-color-scheme: dark)');
function temaUygula() {
  const t = localStorage.getItem(THEME_KEY) || 'auto';
  const koyu = t === 'dark' || (t === 'auto' && koyuMu.matches);
  document.documentElement.dataset.theme = koyu ? 'dark' : 'light';
  $('#temaRengi').content = koyu ? '#10131a' : '#eceff4';
  $$('#tema button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === t));
}
koyuMu.addEventListener('change', temaUygula);
$('#tema').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { localStorage.setItem(THEME_KEY, b.dataset.v); temaUygula(); } });
$('#ayarlar').addEventListener('click', () => $('#ayarPencere').showModal());
$('#omdb').value = localStorage.getItem(OMDB_KEY) || '';
$('#omdbKaydet').addEventListener('click', async () => {
  const key = $('#omdb').value.trim();
  if (!key) { localStorage.removeItem(OMDB_KEY); return toast('Anahtar silindi'); }
  try {
    const r = await fetch(`https://www.omdbapi.com/?i=tt0111161&apikey=${encodeURIComponent(key)}`);
    if (r.status === 401) return toast('Bu anahtar çalışmıyor. E-postadaki onay bağlantısına bastın mı?');
    if (!r.ok) throw 0;
  } catch { return toast('Şu an denenemedi, birazdan tekrar dene'); }
  localStorage.setItem(OMDB_KEY, key);
  state.items.forEach((i) => { if (!puan(i)) i.denendi = ''; });
  toast('Anahtar çalışıyor, puanlar dolduruluyor');
  doldurHepsi();
});
$('#yedekAl').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'noche-de-cine', v: 1, data: state }, null, 2)], { type: 'application/json' }));
  a.download = `noche-de-cine-yedek-${new Date().toLocaleDateString('sv')}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});
$('#yedekSec').addEventListener('change', async (e) => {
  const dosya = e.target.files[0]; e.target.value = '';
  if (!dosya) return;
  let yeni = null;
  try { const j = JSON.parse(await dosya.text()); if (j.app === 'noche-de-cine') yeni = temizle(j.data); } catch { /* geçersiz dosya */ }
  if (!yeni) return toast('Bu dosya bu uygulamanın yedeği değil');
  const eski = state;
  state = yeni; kaydet(); ciz(); $('#ayarPencere').close();
  toast(`Yedek yüklendi, ${yeni.items.length} kayıt`, () => { state = eski; kaydet(); ciz(); });
});

let toastZaman;
function toast(metin, geri) {
  // Açık pencerenin üstünde görünmesi için bildirim o pencerenin içine taşınır.
  const t = $('#toast'); ($('dialog[open]') || document.body).append(t);
  t.innerHTML = `<span>${esc(metin)}</span>${geri ? '<button>Geri al</button>' : ''}`;
  if (geri) $('button', t).onclick = () => { t.hidden = true; geri(); };
  t.hidden = false;
  clearTimeout(toastZaman);
  toastZaman = setTimeout(() => { t.hidden = true; }, geri ? 5000 : 2500);
}

temaUygula(); kaydet(); ciz(); doldurHepsi();
navigator.storage?.persist?.();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
