/* Yapım bilgisini internetten bulur. Dışarıya yalnızca aranan ad ya da yapımın kimliği gider.
   Wikidata: film ve dizi. TVmaze: dizi, sezon ve bölüm sayısı. İkisi de anahtarsız.
   OMDb: IMDb puanı, yalnızca Ayarlar'a anahtar girildiyse. */
const OMDB_KEY = 'noche-de-cine:omdb';
const WD = 'https://www.wikidata.org/w/api.php?format=json&origin=*&';
const WD_FILM = ['Q11424', 'Q24869', 'Q202866', 'Q29168811', 'Q506240', 'Q93204', 'Q24862', 'Q20650540'];
const WD_DIZI = ['Q5398426', 'Q1259759', 'Q63952888', 'Q581714', 'Q526877', 'Q117467246'];
// Sıra önemli: ilk uyan tür seçilir.
const WD_TURLER = [[/documentary/, 'Belgesel'], [/horror/, 'Korku'], [/science.fiction|superhero/, 'Bilim kurgu'], [/war film|war television/, 'Savaş'],
  [/biograph/, 'Biyografi'], [/sport/, 'Spor'], [/fantasy/, 'Fantastik'], [/crime|gangster|heist|police/, 'Suç'], [/thriller|mystery/, 'Gerilim'], [/action|martial/, 'Aksiyon'],
  [/adventure/, 'Macera'], [/roman/, 'Romantik'], [/histor|period/, 'Tarihî'], [/western/, 'Western'], [/animat|anime/, 'Animasyon'], [/musical/, 'Müzikal']];

async function getir(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(new URL(url).hostname + ' ' + r.status);
  return r.json();
}
const wd = (p) => getir(WD + new URLSearchParams(p));
const iddia = (e, p) => {
  const c = (e.claims?.[p] || []).filter((x) => x.rank !== 'deprecated' && x.mainsnak.datavalue);
  const tercih = c.filter((x) => x.rank === 'preferred');
  return (tercih.length ? tercih : c).map((x) => x.mainsnak.datavalue.value);
};
function turSec(adlar) {
  const s = adlar.join('|').toLowerCase();
  for (const [re, ad] of WD_TURLER) if (re.test(s)) return ad;
  const k = /comed|sitcom/.test(s), d = /drama/.test(s);
  return k && d ? 'Komedi dram' : k ? 'Komedi' : d ? 'Dram' : '';
}
const adTemizle = (s) => (s || '').replace(/\s*\((?:[^()]*\b(?:film|dizi|series)[^()]*|\d{4})\)$/i, '');
function dakika(v) {
  if (!v) return '';
  const birim = v.unit.split('/').pop();
  return Math.round(Number(v.amount) * ({ Q11574: 1 / 60, Q25235: 60 }[birim] || 1)) || '';
}

async function wikidataAra(ad) {
  const tipler = [...WD_FILM, ...WD_DIZI].map((q) => 'P31=' + q).join('|');
  let bulunan = (await wd({ action: 'query', list: 'search', srlimit: 20, srsearch: `${ad.replace(/["\\]/g, ' ')} haswbstatement:${tipler}` })).query.search.map((s) => s.title);
  if (!bulunan.length) return [];
  const aranan = sade(ad);
  const e = (await wd({ action: 'wbgetentities', ids: bulunan.join('|'), props: 'labels|aliases|claims|sitelinks', languages: 'tr|en|mul' })).entities;
  // Adı birebir uyanlar önde, sonra en çok dilde maddesi olan (en bilinen) yapım.
  const uyum = (q) => ([...Object.values(e[q].labels || {}), ...Object.values(e[q].aliases || {}).flat()].some((l) => sade(adTemizle(l.value)) === aranan) ? 1 : 0);
  const unlu = (q) => Object.keys(e[q].sitelinks || {}).length;
  bulunan = bulunan.sort((a, b) => uyum(b) - uyum(a) || unlu(b) - unlu(a)).slice(0, 8);
  const yan = [...new Set(bulunan.flatMap((q) => [...iddia(e[q], 'P136'), ...iddia(e[q], 'P364')].map((v) => v.id)))].slice(0, 50);
  const ek = yan.length ? (await wd({ action: 'wbgetentities', ids: yan.join('|'), props: 'labels', languages: 'tr|en' })).entities : {};
  return bulunan.map((q) => {
    const k = e[q];
    const tr = adTemizle(k.labels?.tr?.value), en = adTemizle((k.labels?.en || k.labels?.mul)?.value);
    const dizi = iddia(k, 'P31').some((v) => WD_DIZI.includes(v.id));
    const yillar = [...iddia(k, 'P577'), ...iddia(k, 'P580')].map((v) => Number(v.time.slice(1, 5))).filter(Boolean);
    const dilKod = iddia(k, 'P364')[0]?.id;
    const dil = (ek[dilKod]?.labels?.tr?.value || '').replace(/^.*ngilizcesi$/, 'İngilizce');
    const turler = iddia(k, 'P136').map((v) => ek[v.id]?.labels?.en?.value || '');
    return {
      tip: dizi ? 'dizi' : 'film', ad: tr || en || '', diger: tr && en && tr !== en ? en : '',
      yil: yillar.length ? Math.min(...yillar) : '', sure: dizi ? '' : dakika(iddia(k, 'P2047')[0]),
      imdbId: iddia(k, 'P345')[0] || '', unlu: unlu(q), uyum: uyum(q),
      tSezon: dizi ? Number(iddia(k, 'P2437')[0]?.amount) || '' : '', tBolum: dizi ? Number(iddia(k, 'P1113')[0]?.amount) || '' : '',
      dil: dil && dil[0].toLocaleUpperCase('tr') + dil.slice(1),
      tur: turSec(turler), yetiskin: /porn/i.test(turler.join()),
    };
  }).filter((s) => s.ad && !s.yetiskin).map(({ yetiskin, ...s }) => s);
}

/* ---------- TVmaze ---------- */
const MAZE = 'https://api.tvmaze.com';
const MAZE_DIL = { English: 'İngilizce', Turkish: 'Türkçe', French: 'Fransızca', German: 'Almanca', Spanish: 'İspanyolca', Italian: 'İtalyanca', Portuguese: 'Portekizce', Korean: 'Korece', Japanese: 'Japonca', Chinese: 'Çince', Russian: 'Rusça', Arabic: 'Arapça', Hindi: 'Hintçe', Danish: 'Danca', Swedish: 'İsveççe', Norwegian: 'Norveççe', Finnish: 'Fince', Icelandic: 'İzlandaca', Dutch: 'Felemenkçe', Polish: 'Lehçe', Hebrew: 'İbranice', Greek: 'Yunanca' };
const mazeKayit = (s) => ({
  tip: 'dizi', ad: s.name, diger: '', yil: Number(s.premiered?.slice(0, 4)) || '', sure: '', dil: MAZE_DIL[s.language] || '', tur: turSec(s.genres || []),
  imdbId: s.externals?.imdb || '', maze: s.id, bSure: s.averageRuntime || '', unlu: 0,
});
async function mazeAra(ad) {
  const r = await getir(`${MAZE}/search/shows?q=${encodeURIComponent(ad)}`);
  return (r || []).slice(0, 5).map((x) => ({ ...mazeKayit(x.show), uyum: sade(x.show.name) === sade(ad) ? 1 : 0 }));
}

// Boş alanları kaynaktan tamamlar, dolu olana dokunmaz.
const ALANLAR = ['diger', 'yil', 'sure', 'dil', 'tur', 'imdbId', 'maze', 'bSure', 'tSezon', 'tBolum', 'imdb'];
function tamamla(hedef, kaynak) {
  for (const k of ALANLAR) if (!hedef[k] && kaynak[k]) hedef[k] = kaynak[k];
  return hedef;
}

async function internetteAra(ad) {
  const [w, m] = await Promise.allSettled([wikidataAra(ad), mazeAra(ad)]);
  if (w.status === 'rejected' && m.status === 'rejected') throw w.reason;
  const sonuc = w.value || [];
  const wikiBos = !sonuc.length;
  for (const d of m.value || []) {
    const ayni = sonuc.find((s) => s.tip === 'dizi' && (s.imdbId && d.imdbId ? s.imdbId === d.imdbId : s.yil === d.yil && (sade(s.ad) === sade(d.ad) || sade(s.diger) === sade(d.ad))));
    if (ayni) tamamla(ayni, d);
    else if (wikiBos || d.uyum || sade(d.ad).includes(sade(ad))) sonuc.push(d);
  }
  return sonuc.sort((a, b) => b.uyum - a.uyum || b.unlu - a.unlu).slice(0, 8);
}

// Kimliği bilinen yapımın sezon, bölüm ve puan bilgisini getirir.
async function ayrintiGetir(s) {
  const d = {};
  if (s.tip === 'dizi') {
    let id = s.maze;
    if (!id && s.imdbId) {
      const m = await getir(`${MAZE}/lookup/shows?imdb=${encodeURIComponent(s.imdbId)}`);
      if (m) { Object.assign(d, mazeKayit(m)); id = m.id; }
    }
    if (id) {
      const bolumler = ((await getir(`${MAZE}/shows/${id}/episodes`)) || []).filter((b) => b.airdate && b.airdate <= bugun()); // yalnızca yayınlananlar
      d.tSezon = new Set(bolumler.map((b) => b.season)).size;
      d.tBolum = bolumler.length;
      const sureler = bolumler.map((b) => b.runtime).filter(Boolean);
      if (sureler.length) d.bSure = Math.round(sureler.reduce((a, b) => a + b, 0) / sureler.length);
    }
  }
  const key = localStorage.getItem(OMDB_KEY);
  if (key && s.imdbId && !puan(s)) {
    try {
      const o = await getir(`https://www.omdbapi.com/?i=${encodeURIComponent(s.imdbId)}&apikey=${encodeURIComponent(key)}`);
      d.imdb = puanCevir(o?.imdbRating);
      if (s.tip === 'film') d.sure = parseInt(o?.Runtime, 10) || '';
    } catch { /* puan gelmezse kalan bilgi yine dolsun */ }
  }
  return d;
}
