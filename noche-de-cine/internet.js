/* Yeni eklenen yapımın bilgisini Wikidata'dan bulur. Anahtar gerekmez, yalnızca aranan ad gönderilir. */
const WD = 'https://www.wikidata.org/w/api.php?format=json&origin=*&';
const WD_FILM = ['Q11424', 'Q24869', 'Q202866', 'Q29168811', 'Q506240', 'Q93204', 'Q24862', 'Q20650540'];
const WD_DIZI = ['Q5398426', 'Q1259759', 'Q63952888', 'Q581714', 'Q526877', 'Q117467246'];
// Sıra önemli: ilk uyan tür seçilir.
const WD_TURLER = [[/documentary/, 'Belgesel'], [/horror/, 'Korku'], [/science fiction|superhero/, 'Bilim kurgu'], [/western/, 'Western'], [/war film|war television/, 'Savaş'],
  [/biograph/, 'Biyografi'], [/sport/, 'Spor'], [/fantasy/, 'Fantastik'], [/crime|gangster|heist|police/, 'Suç'], [/thriller|mystery/, 'Gerilim'], [/action|martial/, 'Aksiyon'],
  [/adventure/, 'Macera'], [/roman/, 'Romantik'], [/histor|period/, 'Tarihî'], [/animat|anime/, 'Animasyon'], [/musical/, 'Müzikal']];

async function wd(p) {
  const r = await fetch(WD + new URLSearchParams(p), { signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error('wikidata ' + r.status);
  return r.json();
}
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
function dakika(v) {
  if (!v) return '';
  const birim = v.unit.split('/').pop();
  return Math.round(Number(v.amount) * ({ Q11574: 1 / 60, Q25235: 60 }[birim] || 1)) || '';
}

async function internetteAra(ad) {
  const tipler = [...WD_FILM, ...WD_DIZI].map((q) => 'P31=' + q).join('|');
  const bulunan = (await wd({ action: 'query', list: 'search', srlimit: 8, srsearch: `${ad.replace(/["\\]/g, ' ')} haswbstatement:${tipler}` })).query.search.map((s) => s.title);
  if (!bulunan.length) return [];
  const e = (await wd({ action: 'wbgetentities', ids: bulunan.join('|'), props: 'labels|claims', languages: 'tr|en|mul' })).entities;
  const yan = [...new Set(bulunan.flatMap((q) => [...iddia(e[q], 'P136'), ...iddia(e[q], 'P364')].map((v) => v.id)))].slice(0, 50);
  const ek = yan.length ? (await wd({ action: 'wbgetentities', ids: yan.join('|'), props: 'labels', languages: 'tr|en' })).entities : {};
  return bulunan.map((q) => {
    const k = e[q];
    const tr = k.labels?.tr?.value, en = (k.labels?.en || k.labels?.mul)?.value;
    const dizi = iddia(k, 'P31').some((v) => WD_DIZI.includes(v.id));
    const yillar = [...iddia(k, 'P577'), ...iddia(k, 'P580')].map((v) => Number(v.time.slice(1, 5))).filter(Boolean);
    const dilKod = iddia(k, 'P364')[0]?.id;
    const dil = ek[dilKod]?.labels?.tr?.value || '';
    return {
      tip: dizi ? 'dizi' : 'film', ad: tr || en || '', diger: tr && en && tr !== en ? en : '',
      yil: yillar.length ? Math.min(...yillar) : '', sure: dizi ? '' : dakika(iddia(k, 'P2047')[0]),
      dil: dil && dil[0].toLocaleUpperCase('tr') + dil.slice(1),
      tur: turSec(iddia(k, 'P136').map((v) => ek[v.id]?.labels?.en?.value || '')),
    };
  }).filter((s) => s.ad);
}
