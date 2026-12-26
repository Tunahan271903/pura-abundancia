'use strict';

/* ================= Veri ================= */
const STORE_KEY = 'pura-abundancia:v2';
const OLD_KEY = 'pura-abundancia:v1';
const THEME_KEY = 'pura-abundancia:theme';
const CUR_KEY = 'pura-abundancia:currency';
const RATE_KEY = 'pura-abundancia:rates';
const RATE_URL = 'https://api.frankfurter.dev/v1/latest?base=EUR&symbols=TRY,USD';

const SUB_CATEGORIES = ['Eğlence', 'Müzik', 'Yazılım', 'Bulut depolama', 'Spor', 'Faturalar', 'Diğer'];
const EXPENSE_CATEGORIES = ['Market', 'Yemek', 'Ulaşım', 'Kira', 'Faturalar', 'Abonelik', 'Eğlence', 'Sağlık', 'Giyim', 'Eğitim', 'Kitap', 'Kurs', 'Spor', 'Kendine yatırım', 'Bağış', 'Hediye', 'Diğer'];
// Kendine yatırım payı: bu kategorilerdeki akışlar ayrıca gösterilir
const INVEST_CATEGORIES = new Set(['Eğitim', 'Kitap', 'Kurs', 'Spor', 'Kendine yatırım', 'Kişisel gelişim']);
// Paylaşım payı: bu kategorilerdeki akışlar "verdiğin bereket" sayılır
const SHARE_CATEGORIES = new Set(['Bağış', 'Hediye', 'Paylaşım', 'Sadaka', 'Yardım']);
const INCOME_CATEGORIES = ['Maaş', 'Ek gelir', 'Hediye', 'Diğer'];
const QUOTES = [
  'Bolluk, şükrettiğim her şeyle çoğalır.',
  'Param bana kolayca ve bereketle akar.',
  'Harcadığım her kuruş bana katlanarak geri döner.',
  'Her gün zenginliğe bir adım daha yaklaşıyorum.',
  'Bereket hayatımın her alanına yayılıyor.',
  'Paramı bilinçli yönetiyorum, param da beni büyütüyor.',
  'Evren bana sınırsız fırsatlar sunuyor.',
  'Sahip olduklarım için minnettarım, daha fazlasına açığım.',
  'Bolluk benim doğal hâlim.',
  'Kazancım her ay artıyor.',
  'Para, iyilik yapmam için bir araç; ona saygı duyuyorum.',
  'Biriktirdiğim her lira geleceğime ektiğim bir tohum.',
  'Hak ettiğim refahı kabul ediyorum.',
  'Cüzdanım da kalbim gibi dolu.',
  'Bugün attığım küçük adımlar yarının bolluğunu kuruyor.',
  'Paramla barışığım; o da benimle.',
  'Zenginlik önce zihinde başlar, sonra hayata yansır.',
  'Her fatura, sahip olduğum imkânların bir hatırlatıcısı.',
  'Bereket kapımı her gün yeniden çalıyor.',
  'Verdiğim değer, aldığım değeri büyütüyor.',
  'Finansal özgürlüğüme doğru emin adımlarla ilerliyorum.',
  'Bolluğu paylaştıkça çoğalıyor.',
  'İhtiyacım olan her şey doğru zamanda bana geliyor.',
  'Kontrol bende; harcamalarım hedeflerime hizmet ediyor.',
  'Şükür, bereketin anahtarıdır.',
  'Her yeni ay, daha bolluklu bir başlangıç.',
  'Kazanmak da biriktirmek de benim için kolay.',
  'Para enerjidir ve bana doğru akıyor.',
  'Bugün de bolluk içinde, huzurla yaşıyorum.',
  'Düzenli takip, sağlam bir geleceğin temelidir.',
];
const COLORS = ['#0a84ff', '#ff9f0a', '#30d158', '#bf5af2', '#ff375f', '#64d2ff', '#ffd60a', '#ac8e68', '#5e5ce6', '#ff6482', '#66d4cf'];

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));

let db = load();
let currency = localStorage.getItem(CUR_KEY) || 'TRY';
let view = 'home';
let month = startOfMonth(today()); // seçili ay
let selDay = today();
let txFilter = 'all';
let statType = 'expense';
let rates = loadRates();

/* ================= Kur ================= */
// Avrupa Merkez Bankası kurları (frankfurter.dev). Son alınan kur saklanır, çevrimdışıyken o kullanılır.
function loadRates() {
  try {
    const r = JSON.parse(localStorage.getItem(RATE_KEY));
    if (r && r.r && r.r.TRY > 0 && r.r.USD > 0) return r;
  } catch { /* yoksay */ }
  return null;
}
async function refreshRates() {
  try {
    const res = await fetch(RATE_URL, { cache: 'no-store' });
    if (!res.ok) throw new Error();
    const j = await res.json();
    if (!(j.rates && j.rates.TRY > 0 && j.rates.USD > 0)) throw new Error();
    rates = { date: j.date, fetched: Date.now(), r: { EUR: 1, TRY: j.rates.TRY, USD: j.rates.USD } };
    localStorage.setItem(RATE_KEY, JSON.stringify(rates));
    render();
  } catch { /* çevrimdışı: son kur kullanılır */ }
}
// Tutarı seçili para birimine çevirir. Kur yoksa ve birim farklıysa null döner.
function conv(amount, from, to = currency) {
  if (from === to) return amount;
  if (!rates) return null;
  return (amount / rates.r[from]) * rates.r[to];
}
function rateText() {
  if (!rates) return 'Kur bilgisi henüz alınamadı. İnternete bağlanınca diğer para birimleri de çevrilecek.';
  const d = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long' }).format(parseDate(rates.date));
  return `Kur (${d}): 1 $ = ${fmt(conv(1, 'USD', 'TRY'), 'TRY')} · 1 € = ${fmt(conv(1, 'EUR', 'TRY'), 'TRY')}`;
}
function hasOtherCurrencies() { return db.txs.some((t) => t.currency !== currency) || db.subs.some((s) => s.currency !== currency); }

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(STORE_KEY));
    if (d && Array.isArray(d.subs) && Array.isArray(d.txs)) { if (!Array.isArray(d.wishes)) d.wishes = []; return d; }
  } catch { /* yoksay */ }
  let subs = [];
  try { subs = JSON.parse(localStorage.getItem(OLD_KEY)) || []; } catch { /* yoksay */ }
  return { version: 2, subs, txs: [], wishes: [] };
}
function save() { localStorage.setItem(STORE_KEY, JSON.stringify(db)); }

/* ================= Tarih ================= */
function today() { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); }
function startOfMonth(d) { return new Date(d.getFullYear(), d.getMonth(), 1); }
function parseDate(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
function iso(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function sameDay(a, b) { return a.getTime() === b.getTime(); }
function inMonth(d, m) { return d.getFullYear() === m.getFullYear() && d.getMonth() === m.getMonth(); }
function addMonths(d, n) { return new Date(d.getFullYear(), d.getMonth() + n, 1); }
function addPeriod(start, period, n) {
  const months = period === 'yearly' ? 12 * n : n;
  const y = start.getFullYear(), m = start.getMonth() + months;
  const last = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(start.getDate(), last));
}
// Kayıtlı sonraki ödeme tarihi. Geçmişte kalmışsa o tarih "gecikmiş" sayılır.
function dueDate(sub) { return parseDate(sub.nextDate); }
function daysUntil(d) { return Math.round((d - today()) / 86400000); }
// Bir aboneliğin verilen aydaki planlı ödeme günleri (kayıtlı tarihten itibaren)
function occurrencesIn(sub, m) {
  const start = dueDate(sub), out = [];
  for (let i = 0; i < 400; i++) {
    const d = addPeriod(start, sub.period, i);
    if (d.getFullYear() > m.getFullYear() || (d.getFullYear() === m.getFullYear() && d.getMonth() > m.getMonth())) break;
    if (inMonth(d, m)) out.push(d);
  }
  return out;
}

/* ================= Biçim ================= */
function fmt(n, cur = currency) {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: cur, maximumFractionDigits: 2 }).format(n);
}
const monthFmt = new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric' });
const shortMonth = new Intl.DateTimeFormat('tr-TR', { month: 'short' });
const dayFmt = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });
const dateFmt = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long' });
function monthlyCost(s) { return s.period === 'yearly' ? s.amount / 12 : s.amount; }
function currencyName() { return { TRY: 'TL', USD: 'dolar', EUR: 'euro' }[currency]; }

const colorCache = {};
function colorFor(cat) {
  if (colorCache[cat]) return colorCache[cat];
  const all = [...new Set(['Hayatıma çektiklerim', ...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES, ...SUB_CATEGORIES,
    ...db.txs.map((t) => t.category), ...db.subs.map((s) => s.category)])];
  return (colorCache[cat] = COLORS[Math.max(0, all.indexOf(cat)) % COLORS.length]);
}
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

/* ================= Hesaplar ================= */
// Aydaki işlemler, tutarlar seçili para birimine çevrilmiş olarak (kuru olmayanlar atlanır)
function txsIn(m) {
  return db.txs
    .filter((t) => inMonth(parseDate(t.date), m))
    .map((t) => ({ ...t, amount: conv(t.amount, t.currency) }))
    .filter((t) => t.amount !== null);
}
function subsMonthly() {
  return db.subs.reduce((a, s) => { const v = conv(monthlyCost(s), s.currency); return v === null ? a : a + v; }, 0);
}
// Farklı para birimindeki tutarın altına "≈ ₺..." yazar
function approx(amount, cur) {
  if (cur === currency) return null;
  const v = conv(amount, cur);
  return v === null ? null : el('div', 'approx', '≈ ' + fmt(v));
}
function investedIn(list) { return list.filter((t) => t.type === 'expense' && INVEST_CATEGORIES.has(t.category)).reduce((a, t) => a + t.amount, 0); }
function sharedIn(list) { return list.filter((t) => t.type === 'expense' && SHARE_CATEGORIES.has(t.category)).reduce((a, t) => a + t.amount, 0); }
function sum(list, type) { return list.filter((t) => t.type === type).reduce((a, t) => a + t.amount, 0); }

/* ================= Satır bileşenleri ================= */
function txRow(t) {
  const li = el('li');
  li.addEventListener('click', () => openTx(t.id));
  const av = el('div', 'avatar', (t.category.trim()[0] || '?').toLocaleUpperCase('tr-TR'));
  av.style.background = colorFor(t.category);
  const info = el('div', 'info');
  info.append(el('div', 'name', t.note || t.category),
    el('div', 'sub', `${t.subId ? 'Abonelik ödemesi' : t.category} · ${dateFmt.format(parseDate(t.date))}`));
  const right = el('div', 'right');
  right.append(el('div', 'amt ' + (t.type === 'income' ? 'pos' : 'neg'),
    (t.type === 'income' ? '+' : '−') + fmt(t.amount, t.currency)));
  const ap = approx(t.amount, t.currency); if (ap) right.append(ap);
  li.append(av, info, right);
  return li;
}

function subRow(s, { withPaid = true, date = dueDate(s) } = {}) {
  const days = daysUntil(date);
  const li = el('li');
  li.addEventListener('click', () => openSub(s.id));
  const av = el('div', 'avatar', (s.name.trim()[0] || '?').toLocaleUpperCase('tr-TR'));
  av.style.background = colorFor(s.category);
  const info = el('div', 'info');
  info.append(el('div', 'name', s.name),
    el('div', 'sub', `${s.category} · ${s.period === 'yearly' ? 'Yıllık' : 'Aylık'} · ${dateFmt.format(date)}`));
  const paid = isPaid(s);
  const status = el('span', 'status ' + (paid ? 'ok' : 'no'), paid ? '✓ Ödendi' : 'Ödenmedi');
  info.append(status);
  if (s.unused) info.append(el('span', 'status tag', ' · 💭 Az kullanıyorum'));
  const right = el('div', 'right');
  right.append(el('div', 'amt', fmt(s.amount, s.currency)));
  const ap = approx(s.amount, s.currency); if (ap) right.append(ap);
  const badge = el('span', 'badge ' + (days < 0 ? 'soon' : days <= 3 ? 'soon' : days <= 7 ? 'near' : 'far'),
    days < 0 ? `${-days} gün gecikti` : days === 0 ? 'Bugün' : days === 1 ? 'Yarın' : `${days} gün`);
  right.append(badge);
  if (withPaid && !paid) {
    right.append(el('br'));
    const b = el('button', 'paid-btn', 'Öde');
    b.addEventListener('click', (e) => { e.stopPropagation(); markPaid(s.id); });
    right.append(b);
  }
  li.append(av, info, right);
  return li;
}

// Son ödemeyi geri al: kaydı sil, tarihi bir periyot geri al
function undoPaid(id) {
  const s = db.subs.find((x) => x.id === id);
  if (!s) return;
  const prev = iso(addPeriod(dueDate(s), s.period, -1));
  const last = db.txs.filter((t) => t.subId === id && (t.dueFor ? t.dueFor >= prev : t.date >= prev))
    .sort((a, b) => (b.dueFor || b.date).localeCompare(a.dueFor || a.date))[0];
  if (!last) return;
  db.txs = db.txs.filter((t) => t.id !== last.id);
  s.nextDate = last.dueFor || prev;
  save(); render();
}

// Bu dönemin (bir önceki ödeme gününden sonraki) ödemesi yapıldı mı?
function isPaid(s) {
  const prev = iso(addPeriod(dueDate(s), s.period, -1));
  return db.txs.some((t) => t.subId === s.id && (t.dueFor ? t.dueFor >= prev : t.date >= prev));
}
// Aboneliği öde: gider kaydı oluştur, sonraki tarihi bir periyot ileri al.
function markPaid(id) {
  const s = db.subs.find((x) => x.id === id);
  if (!s) return;
  const due = dueDate(s);
  const t = today();
  db.txs.push({
    id: uid(), type: 'expense', amount: s.amount, currency: s.currency, category: 'Abonelik',
    date: iso(due > t ? t : due), note: s.name, subId: s.id, dueFor: iso(due),
  });
  s.nextDate = iso(addPeriod(due, s.period, 1));
  save(); render();
}

/* ================= Görünümler ================= */
function render() {
  Object.keys(colorCache).forEach((k) => delete colorCache[k]);
  $$('#currencySeg button').forEach((b) => b.classList.toggle('active', b.dataset.cur === currency));
  $$('.month-label').forEach((e) => { e.textContent = monthFmt.format(month); });
  const titles = { home: 'Özet', tx: 'İşlemler', cal: 'Takvim', subs: 'Abonelikler', stats: 'Analiz' };
  $('#viewTitle').textContent = titles[view];
  $$('.view').forEach((v) => { v.hidden = v.dataset.view !== view; });
  $$('.tabbar button').forEach((b) => b.classList.toggle('active', b.dataset.tab === view));
  ({ home: renderHome, tx: renderTx, cal: renderCal, subs: renderSubs, stats: renderStats })[view]();
}

function renderHome() {
  const list = txsIn(month);
  const inc = sum(list, 'income'), exp = sum(list, 'expense');
  const net = $('#homeNet');
  net.textContent = fmt(inc - exp);
  net.className = 'value big ' + (inc - exp < 0 ? 'neg' : '');
  $('#homeIncome').textContent = fmt(inc);
  $('#homeExpense').textContent = fmt(exp);
  $('#homeBar').style.width = inc > 0 ? Math.min(100, (exp / inc) * 100) + '%' : (exp > 0 ? '100%' : '0');
  $('#homeHint').textContent = inc > 0
    ? `Gelen bereketin %${Math.round((exp / inc) * 100)}'i akışa geçti.`
    : (exp > 0 ? 'Bu ay gelen bereket girilmedi.' : 'Bu ay için kayıt yok. + ile gelen bereketi veya akışı ekle.');
  const shared = sharedIn(list);
  $('#shareBox').hidden = shared <= 0;
  $('#shareText').textContent = `Bu ay verdiğin bereket: ${fmt(shared)}. Paylaştıkça çoğalıyor.`;
  const invested = investedIn(list);
  $('#investBox').hidden = invested <= 0;
  $('#investText').textContent = `Bu ay kendine yatırımın: ${fmt(invested)}. En değerli yatırım sensin.`;
  // Ayın ilk 5 günü geçen ayın bereket özeti Özet'te görünür
  const t0 = today();
  const showRecap = inMonth(month, t0) && t0.getDate() <= 5 && txsIn(addMonths(month, -1)).length > 0;
  $('#homeRecap').hidden = !showRecap;
  if (showRecap) fillRecap($('#homeRecap'), addMonths(month, -1));
  if (hasOtherCurrencies()) $('#homeHint').textContent += ' ' + (rates ? `Tüm tutarlar ${currencyName()} cinsinden.` : rateText());

  // Uyarı: gecikmiş veya 3 gün içindeki ödemeler (tüm para birimleri)
  const soon = db.subs.filter((s) => daysUntil(dueDate(s)) <= 3);
  const box = $('#alertBox');
  box.hidden = soon.length === 0;
  if (soon.length) {
    const late = soon.filter((s) => daysUntil(dueDate(s)) < 0).length;
    box.textContent = `⏰ ${soon.length} ödeme yaklaşıyor` + (late ? `, ${late} tanesi gecikmiş` : '') + ': ' +
      soon.map((s) => s.name).join(', ');
  }

  renderWishes();
  const up = $('#homeUpcoming'); up.textContent = '';
  [...db.subs].sort((a, b) => dueDate(a) - dueDate(b)).slice(0, 4).forEach((s) => up.append(subRow(s)));
  const rec = $('#homeRecent'); rec.textContent = '';
  [...db.txs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5).forEach((t) => rec.append(txRow(t)));
}

function renderTx() {
  $$('#txFilter button').forEach((b) => b.classList.toggle('active', b.dataset.f === txFilter));
  const wrap = $('#txGroups'); wrap.textContent = '';
  const list = db.txs
    .filter((t) => inMonth(parseDate(t.date), month) && (txFilter === 'all' || t.type === txFilter))
    .sort((a, b) => b.date.localeCompare(a.date));
  if (!list.length) { wrap.append(el('p', 'empty', 'Bu ay kayıt yok.')); return; }
  const byDay = {};
  list.forEach((t) => (byDay[t.date] = byDay[t.date] || []).push(t));
  Object.entries(byDay).forEach(([d, items]) => {
    const head = el('div', 'day-head');
    let tot = 0;
    items.forEach((t) => { const v = conv(t.amount, t.currency) ?? 0; tot += t.type === 'income' ? v : -v; });
    head.append(el('span', '', dayFmt.format(parseDate(d))), el('span', '', (tot >= 0 ? '+' : '−') + fmt(Math.abs(tot))));
    const ul = el('ul', 'list');
    items.forEach((t) => ul.append(txRow(t)));
    wrap.append(head, ul);
  });
}

function renderCal() {
  const grid = $('#calGrid'); grid.textContent = '';
  if (!inMonth(selDay, month)) selDay = inMonth(today(), month) ? today() : new Date(month);
  const first = new Date(month);
  const pad = (first.getDay() + 6) % 7; // Pazartesi başlangıç
  for (let i = 0; i < pad; i++) grid.append(el('span'));
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();

  const marks = {};
  const mark = (d, k) => { (marks[d] = marks[d] || new Set()).add(k); };
  db.txs.forEach((t) => { const d = parseDate(t.date); if (inMonth(d, month)) mark(d.getDate(), t.type === 'income' ? 'inc' : 'exp'); });
  db.subs.forEach((s) => occurrencesIn(s, month).forEach((d) => mark(d.getDate(), 'sub')));

  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(month.getFullYear(), month.getMonth(), day);
    const b = el('button');
    if (sameDay(d, today())) b.classList.add('today');
    if (sameDay(d, selDay)) b.classList.add('sel');
    b.append(el('span', '', String(day)));
    const dots = el('span', 'dots');
    ['inc', 'exp', 'sub'].forEach((k) => { if (marks[day] && marks[day].has(k)) dots.append(el('i', 'd ' + k)); });
    b.append(dots);
    b.addEventListener('click', () => { selDay = d; renderCal(); });
    grid.append(b);
  }

  $('#calDayTitle').textContent = dayFmt.format(selDay);
  const ul = $('#calDayList'); ul.textContent = '';
  db.subs.forEach((s) => {
    if (occurrencesIn(s, month).some((d) => sameDay(d, selDay))) ul.append(subRow(s, { withPaid: sameDay(dueDate(s), selDay), date: selDay }));
  });
  db.txs.filter((t) => sameDay(parseDate(t.date), selDay)).forEach((t) => ul.append(txRow(t)));
  if (!ul.children.length) ul.append(Object.assign(el('li', 'static'), { textContent: 'Bu gün için kayıt yok.' }));
}

function renderSubs() {
  const m = subsMonthly();
  $('#subMonthly').textContent = fmt(m);
  $('#subYearly').textContent = fmt(m * 12);
  const paid = db.subs.filter(isPaid).length;
  $('#subHint').textContent = db.subs.length
    ? `Bu dönem: ${paid} ödendi · ${db.subs.length - paid} ödenmedi.` + (hasOtherCurrencies() ? ' ' + rateText() : '')
    : '';
  const unused = db.subs.filter((s) => s.unused);
  $('#awareCard').hidden = unused.length === 0;
  if (unused.length) {
    const free = unused.reduce((a, s) => { const v = conv(monthlyCost(s), s.currency); return v === null ? a : a + v; }, 0);
    $('#awareText').textContent = `Az kullandığını işaretlediğin ${unused.length} abonelik (${unused.map((s) => s.name).join(', ')}) ` +
      `ayda ${fmt(free)}, yılda ${fmt(free * 12)} tutuyor. Bırakırsan bu bereket sana daha çok yarayan bir yere akabilir.`;
  }
  const ul = $('#subList'); ul.textContent = '';
  $('#subEmpty').hidden = db.subs.length > 0;
  [...db.subs].sort((a, b) => dueDate(a) - dueDate(b)).forEach((s) => ul.append(subRow(s)));
}

// Bir ayın bereket özeti kartı
function fillRecap(box, m) {
  const list = txsIn(m);
  const inc = sum(list, 'income'), exp = sum(list, 'expense');
  const saved = inc - exp;
  const last = new Date(m.getFullYear(), m.getMonth() + 1, 0);
  const done = last < today();
  box.textContent = '';
  box.append(el('h2', '', `✨ ${monthFmt.format(m)} bereket özeti`));
  const ul = el('ul', 'kv');
  [['Gelen bereket', fmt(inc)], ['Paylaştığın', fmt(sharedIn(list))], ['Kendine yatırımın', fmt(investedIn(list))],
    [saved >= 0 ? 'Biriktirdiğin' : 'Birikimden akan', fmt(Math.abs(saved))]]
    .forEach(([k, v]) => { const li = el('li'); li.append(el('span', '', k), el('span', '', v)); ul.append(li); });
  box.append(ul);
  const msg = !list.length ? 'Bu ay için henüz kayıt yok.'
    : saved > 0 ? `${done ? 'Bu ayı' : 'Şimdilik'} ${fmt(saved)} birikimle ${done ? 'kapattın' : 'ilerliyorsun'}. Bereketin büyüyor. 🌿`
      : 'Bu ay bereket akışta oldu. Yeni ay, yeni bolluk. 🌱';
  box.append(el('p', 'hint', msg));
}

// Yıl özeti: seçili ayın yılı için
function fillYear(box, year) {
  const list = db.txs
    .filter((t) => parseDate(t.date).getFullYear() === year)
    .map((t) => ({ ...t, amount: conv(t.amount, t.currency) }))
    .filter((t) => t.amount !== null);
  box.textContent = '';
  box.append(el('h2', '', `🌟 ${year} yıl özeti`));
  if (!list.length) { box.append(el('p', 'hint', 'Bu yıl için henüz kayıt yok.')); return; }
  const inc = sum(list, 'income'), exp = sum(list, 'expense');
  const byCat = {};
  list.filter((t) => t.type === 'expense').forEach((t) => { byCat[t.category] = (byCat[t.category] || 0) + t.amount; });
  const top = Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const months = [...Array(12)].map((_, i) => {
    const l = list.filter((t) => parseDate(t.date).getMonth() === i);
    return { i, n: l.length, net: sum(l, 'income') - sum(l, 'expense'), inc: sum(l, 'income') };
  }).filter((m) => m.n);
  const best = months.slice().sort((a, b) => b.net - a.net)[0];
  const monthName = (i) => new Intl.DateTimeFormat('tr-TR', { month: 'long' }).format(new Date(year, i, 1));
  const got = db.wishes.filter((w) => w.status === 'got' && w.doneAt && w.doneAt.startsWith(String(year))).length;
  const ul = el('ul', 'kv');
  const rows = [
    ['Gelen bereket', fmt(inc)],
    ['Akış', fmt(exp)],
    [inc - exp >= 0 ? 'Biriktirdiğin' : 'Birikimden akan', fmt(Math.abs(inc - exp))],
    ['Paylaştığın', fmt(sharedIn(list))],
    ['Kendine yatırımın', fmt(investedIn(list))],
    ['En iyi ay', best ? `${monthName(best.i)} · ${fmt(best.net)}` : '—'],
    ['Hayatına çektiklerin', `${got} şey`],
  ];
  rows.forEach(([k, v]) => { const li = el('li'); li.append(el('span', '', k), el('span', '', v)); ul.append(li); });
  box.append(ul);
  if (top.length) {
    box.append(el('h3', 'sub-title', 'En çok aktığı yerler'));
    const tl = el('ul', 'kv');
    top.forEach(([c, v], i) => {
      const li = el('li');
      li.append(el('span', '', `${['🥇', '🥈', '🥉'][i]} ${c}`), el('span', '', `${fmt(v)} · %${Math.round((v / exp) * 100)}`));
      tl.append(li);
    });
    box.append(tl);
  }
  box.append(el('p', 'hint', inc - exp > 0
    ? `Bu yıl ${fmt(inc - exp)} bereket biriktirdin. Bolluğun her yıl büyüsün. ✨`
    : 'Bu yıl bereket akışta oldu. Yeni yıl, yeni bolluk. 🌱'));
}

function renderStats() {
  fillRecap($('#statsRecap'), month);
  fillYear($('#yearRecap'), month.getFullYear());
  // Son 6 ay çubuk grafik
  const chart = $('#barChart'); chart.textContent = '';
  const months = [...Array(6)].map((_, i) => addMonths(month, i - 5));
  const data = months.map((m) => { const l = txsIn(m); return { m, inc: sum(l, 'income'), exp: sum(l, 'expense') }; });
  const max = Math.max(1, ...data.map((d) => Math.max(d.inc, d.exp)));
  data.forEach((d, i) => {
    const col = el('div', 'col' + (i === 5 ? ' cur' : ''));
    const pair = el('div', 'pair');
    const bi = el('div', 'b inc'); bi.style.height = (d.inc / max) * 100 + '%'; bi.title = fmt(d.inc);
    const be = el('div', 'b exp'); be.style.height = (d.exp / max) * 100 + '%'; be.title = fmt(d.exp);
    pair.append(bi, be);
    col.append(pair, el('span', 'm', shortMonth.format(d.m)));
    col.addEventListener('click', () => { month = d.m; render(); });
    chart.append(col);
  });

  // Kategori halkası
  $$('#statType button').forEach((b) => b.classList.toggle('active', b.dataset.t === statType));
  const list = txsIn(month).filter((t) => t.type === statType);
  const byCat = {};
  list.forEach((t) => { byCat[t.category] = (byCat[t.category] || 0) + t.amount; });
  const entries = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((a, [, v]) => a + v, 0);
  const svg = $('#donut'), legend = $('#legend');
  $('.chart-wrap').hidden = !total;
  $('#donutEmpty').hidden = !!total;
  svg.innerHTML = '<circle cx="21" cy="21" r="15.915" fill="none" stroke="var(--field)" stroke-width="6"></circle>';
  legend.textContent = '';
  let offset = 0;
  entries.forEach(([cat, v]) => {
    const pct = (v / total) * 100;
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    Object.entries({ cx: 21, cy: 21, r: 15.915, fill: 'none', stroke: colorFor(cat), 'stroke-width': 6,
      'stroke-dasharray': `${pct} ${100 - pct}`, 'stroke-dashoffset': -offset }).forEach(([k, val]) => c.setAttribute(k, val));
    svg.append(c); offset += pct;
    const li = el('li');
    const dot = el('span', 'dot'); dot.style.background = colorFor(cat);
    li.append(dot, el('span', '', cat), el('span', 'pct', `${fmt(v)} · %${Math.round(pct)}`));
    legend.append(li);
  });

  // Özet tablo
  const all = txsIn(month);
  const inc = sum(all, 'income'), exp = sum(all, 'expense');
  const prev = txsIn(addMonths(month, -1));
  const prevExp = sum(prev, 'expense');
  const days = inMonth(today(), month) ? today().getDate() : new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const expList = all.filter((t) => t.type === 'expense');
  const biggest = expList.sort((a, b) => b.amount - a.amount)[0];
  const subCost = subsMonthly();
  const rows = [
    ['Gelen bereket', fmt(inc)],
    ['Akış', fmt(exp)],
    ['Bereketin', fmt(inc - exp)],
    ['Verdiğin bereket', fmt(sharedIn(all))],
    ['Kendine yatırımın', fmt(investedIn(all))],
    ['Biriken bereket oranı', inc > 0 ? `%${Math.round(((inc - exp) / inc) * 100)}` : '—'],
    ['Günlük ortalama akış', fmt(exp / days)],
    ['Geçen aya göre akış', prevExp > 0 ? `${exp >= prevExp ? '+' : '−'}%${Math.abs(Math.round(((exp - prevExp) / prevExp) * 100))}` : '—'],
    ['En büyük akış', biggest ? `${biggest.note || biggest.category} · ${fmt(biggest.amount)}` : '—'],
    ['Aboneliklerin aylık yükü', fmt(subCost)],
  ];
  const kv = $('#statKv'); kv.textContent = '';
  rows.forEach(([k, v]) => { const li = el('li'); li.append(el('span', '', k), el('span', '', v)); kv.append(li); });
  $('#rateHint').textContent = rateText();
}

/* ================= Formlar ================= */
function fillDatalist(id, items) {
  const dl = $(id); dl.textContent = '';
  [...new Set(items)].forEach((c) => { const o = el('option'); o.value = c; dl.append(o); });
}

// --- İşlem ---
const txSheet = $('#txSheet'), txForm = $('#txForm');
let txEditing = null, txType = 'expense';
function setTxType(t) {
  txType = t;
  $$('#txType button').forEach((b) => b.classList.toggle('active', b.dataset.type === t));
  const base = t === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  fillDatalist('#txCats', [...base, ...db.txs.filter((x) => x.type === t).map((x) => x.category)]);
}
function openTx(id = null, date = null) {
  txEditing = id; txForm.reset();
  const t = id ? db.txs.find((x) => x.id === id) : null;
  $('#txTitle').textContent = t ? 'Kaydı düzenle' : 'Yeni kayıt';
  $('#txDelete').hidden = !t;
  setTxType(t ? t.type : 'expense');
  const f = txForm.elements;
  if (t) ['amount', 'currency', 'category', 'date', 'note'].forEach((k) => { f[k].value = t[k] ?? ''; });
  else { f.currency.value = currency; f.date.value = iso(date || today()); }
  txSheet.showModal();
}
$$('#txType button').forEach((b) => b.addEventListener('click', () => { setTxType(b.dataset.type); txForm.elements.category.value = ''; }));
txForm.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!txForm.reportValidity()) return;
  const f = txForm.elements;
  const data = {
    type: txType, amount: Math.round(parseFloat(f.amount.value) * 100) / 100, currency: f.currency.value,
    category: f.category.value.trim(), date: f.date.value, note: f.note.value.trim(),
  };
  const isNew = !txEditing;
  if (txEditing) db.txs = db.txs.map((t) => (t.id === txEditing ? { ...t, ...data } : t));
  else db.txs.push({ id: uid(), ...data });
  save(); txSheet.close(); render();
  if (isNew && data.type === 'income') celebrate(data);
});
$('#txDelete').addEventListener('click', () => {
  const t = db.txs.find((x) => x.id === txEditing);
  const s = t && t.subId && t.dueFor && db.subs.find((x) => x.id === t.subId);
  // Son abonelik ödemesi silinirse ödeme tarihi geri alınır (Ödenmedi'ye döner)
  if (s && s.nextDate === iso(addPeriod(parseDate(t.dueFor), s.period, 1))) s.nextDate = t.dueFor;
  db.txs = db.txs.filter((x) => x.id !== txEditing);
  save(); txSheet.close(); render();
});

// --- Abonelik ---
const subSheet = $('#subSheet'), subForm = $('#subForm');
let subEditing = null;
function openSub(id = null) {
  subEditing = id; subForm.reset();
  const s = id ? db.subs.find((x) => x.id === id) : null;
  $('#subTitle').textContent = s ? 'Aboneliği düzenle' : 'Yeni abonelik';
  $('#subDelete').hidden = !s;
  fillDatalist('#subCats', [...SUB_CATEGORIES, ...db.subs.map((x) => x.category)]);
  const f = subForm.elements;
  if (s) ['name', 'category', 'amount', 'currency', 'period', 'nextDate', 'note'].forEach((k) => { f[k].value = s[k] ?? ''; });
  else { f.currency.value = currency; f.nextDate.value = iso(today()); }
  f.unused.checked = !!(s && s.unused);
  // Pencereden de ödendi işaretleme / geri alma
  $('#subPayWrap').hidden = !s;
  if (s) {
    const paid = isPaid(s);
    const btn = $('#subPayBtn');
    btn.textContent = paid ? '↩︎ Bu dönemin ödemesini geri al' : `✓ Ödedim (${dateFmt.format(dueDate(s))} ödemesi)`;
    btn.classList.toggle('undo', paid);
    btn.onclick = () => {
      if (paid) undoPaid(s.id); else markPaid(s.id);
      subSheet.close();
    };
  }

  const hist = s ? db.txs.filter((t) => t.subId === s.id).sort((a, b) => b.date.localeCompare(a.date)) : [];
  $('#subHistoryWrap').hidden = !s;
  const ul = $('#subHistory'); ul.textContent = '';
  if (s && !hist.length) ul.append(Object.assign(el('li', 'static'), { textContent: 'Henüz ödeme işaretlenmedi.' }));
  hist.forEach((t) => {
    const li = el('li');
    li.addEventListener('click', () => { subSheet.close(); openTx(t.id); });
    const info = el('div', 'info'); info.append(el('div', 'name', dateFmt.format(parseDate(t.date)) + ' ' + t.date.slice(0, 4)));
    li.append(info, el('div', 'amt neg', fmt(t.amount, t.currency)));
    ul.append(li);
  });
  if (hist.length) {
    const tot = {};
    hist.forEach((t) => { tot[t.currency] = (tot[t.currency] || 0) + t.amount; });
    const li = el('li', 'static');
    const info = el('div', 'info'); info.append(el('div', 'name', `Toplam (${hist.length} ödeme)`));
    li.append(info, el('div', 'amt', Object.entries(tot).map(([c, v]) => fmt(v, c)).join(' + ')));
    ul.append(li);
  }
  subSheet.showModal();
}
subForm.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!subForm.reportValidity()) return;
  const f = subForm.elements;
  const data = {
    name: f.name.value.trim(), category: f.category.value.trim(),
    amount: Math.round(parseFloat(f.amount.value) * 100) / 100, currency: f.currency.value,
    period: f.period.value, nextDate: f.nextDate.value, note: f.note.value.trim(), unused: f.unused.checked,
  };
  if (subEditing) db.subs = db.subs.map((s) => (s.id === subEditing ? { ...s, ...data } : s));
  else db.subs.push({ id: uid(), ...data });
  save(); subSheet.close(); render();
});
$('#subDelete').addEventListener('click', () => {
  db.subs = db.subs.filter((s) => s.id !== subEditing);
  save(); subSheet.close(); render();
});

// Pencere açıkken arkadaki sayfa kaymasın (iOS Safari dahil)
let lockedY = 0;
function lockScroll() {
  if (document.body.classList.contains('locked')) return;
  lockedY = window.scrollY;
  document.body.style.top = `-${lockedY}px`;
  document.body.classList.add('locked');
}
function unlockScroll() {
  if (!document.body.classList.contains('locked') || $$('dialog[open]').length) return;
  document.body.classList.remove('locked');
  document.body.style.top = '';
  window.scrollTo(0, lockedY);
}
const nativeShowModal = HTMLDialogElement.prototype.showModal;
HTMLDialogElement.prototype.showModal = function showModal() { lockScroll(); nativeShowModal.call(this); };

// Ortak sheet davranışları
$$('dialog.sheet').forEach((d) => {
  d.addEventListener('close', unlockScroll);
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  $('[data-close]', d).addEventListener('click', () => d.close());
});

/* ================= Hayatıma çektiklerim ================= */
// Durumlar: 'open' (çekiliyor), 'got' (hayatıma geldi), 'released' (serbest bırakıldı)
const WISH_DAYS = 7;
function wishDue(w) { return w.status === 'open' && daysUntil(addDays(parseDate(w.askAt || w.added), WISH_DAYS)) <= 0; }
function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
function renderWishes() {
  const open = db.wishes.filter((w) => w.status === 'open');
  const done = db.wishes.filter((w) => w.status !== 'open').sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || ''));
  const ul = $('#wishList'); ul.textContent = '';
  open.sort((a, b) => Number(wishDue(b)) - Number(wishDue(a)) || a.added.localeCompare(b.added)).forEach((w) => {
    const li = el('li');
    li.addEventListener('click', () => openWish(w.id));
    const info = el('div', 'info');
    const days = -daysUntil(parseDate(w.added));
    info.append(el('div', 'name', w.name), el('div', 'sub', (w.note ? w.note + ' · ' : '') + (days === 0 ? 'Bugün eklendi' : `${days} gündür çekiyorsun`)));
    const right = el('div', 'right');
    if (w.amount) right.append(el('div', 'amt', fmt(w.amount, w.currency)));
    if (wishDue(w)) {
      li.classList.add('ask');
      const q = el('div', 'wish-ask');
      q.append(el('span', '', 'Bu hâlâ kalbinde mi?'));
      const yes = el('button', 'paid-btn', 'Evet, çekmeye devam 💚');
      yes.addEventListener('click', (e) => { e.stopPropagation(); w.askAt = iso(today()); save(); render(); });
      const got = el('button', 'paid-btn gold', 'Hayatıma geldi 🎉');
      got.addEventListener('click', (e) => { e.stopPropagation(); wishGot(w.id); });
      const rel = el('button', 'paid-btn soft', 'Serbest bırak 🍃');
      rel.addEventListener('click', (e) => { e.stopPropagation(); wishRelease(w.id); });
      q.append(yes, got, rel);
      info.append(q);
    }
    li.append(el('div', 'avatar wish-av', '✨'), info, right);
    ul.append(li);
  });
  const gotN = db.wishes.filter((w) => w.status === 'got').length;
  $('#wishSummary').textContent = open.length || gotN
    ? `${open.length} şeyi hayatına çekiyorsun` + (gotN ? `, ${gotN} tanesi hayatına geldi. 🎉` : '.') + ' Bir hafta sonra kalbinde hâlâ yerleri var mı diye nazikçe soracağım.'
    : 'Hayatına çekmek istediğin şeyleri yaz. Bir hafta sonra kalbinde hâlâ yerleri var mı diye nazikçe soracağım.';
  $('#wishDoneWrap').hidden = done.length === 0;
  $('#wishDoneTitle').textContent = `Gerçekleşenler ve serbest bıraktıklarım (${done.length})`;
  const dl = $('#wishDone'); dl.textContent = '';
  done.forEach((w) => {
    const li = el('li');
    li.addEventListener('click', () => openWish(w.id));
    const info = el('div', 'info');
    info.append(el('div', 'name', w.name), el('div', 'sub', (w.status === 'got' ? '🎉 Hayatıma geldi' : '🍃 Serbest bıraktım') + (w.doneAt ? ' · ' + dateFmt.format(parseDate(w.doneAt)) : '')));
    const right = el('div', 'right');
    if (w.amount) right.append(el('div', 'amt', fmt(w.amount, w.currency)));
    li.append(el('div', 'avatar wish-av', w.status === 'got' ? '🎉' : '🍃'), info, right);
    dl.append(li);
  });
}
// Hayatıma geldi: tutarı varsa akış olarak kaydedilir, kutlama gösterilir
function wishGot(id) {
  const w = db.wishes.find((x) => x.id === id);
  if (!w) return;
  w.status = 'got'; w.doneAt = iso(today());
  if (w.amount > 0) {
    db.txs.push({ id: uid(), type: 'expense', amount: w.amount, currency: w.currency, category: 'Hayatıma çektiklerim', date: iso(today()), note: w.name, wishId: w.id });
  }
  save(); render();
  celebrate({ title: w.name, text: 'Hayatına çektin! Bolluk sana akmaya devam ediyor.' });
}
function wishRelease(id) {
  const w = db.wishes.find((x) => x.id === id);
  if (!w) return;
  w.status = 'released'; w.doneAt = iso(today());
  save(); render();
}

const wishSheet = $('#wishSheet'), wishForm = $('#wishForm');
let wishEditing = null;
function openWish(id = null) {
  wishEditing = id; wishForm.reset();
  const w = id ? db.wishes.find((x) => x.id === id) : null;
  $('#wishTitle').textContent = w ? 'Hayatıma çektiğim' : 'Hayatıma çekiyorum';
  $('#wishDelete').hidden = !w;
  $('#wishActions').hidden = !(w && w.status === 'open');
  const f = wishForm.elements;
  if (w) { f.name.value = w.name; f.amount.value = w.amount || ''; f.currency.value = w.currency; f.note.value = w.note || ''; }
  else f.currency.value = currency;
  wishSheet.showModal();
}
wishForm.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!wishForm.reportValidity()) return;
  const f = wishForm.elements;
  const amt = parseFloat(f.amount.value);
  const data = { name: f.name.value.trim(), amount: amt > 0 ? Math.round(amt * 100) / 100 : 0, currency: f.currency.value, note: f.note.value.trim() };
  if (wishEditing) db.wishes = db.wishes.map((w) => (w.id === wishEditing ? { ...w, ...data } : w));
  else db.wishes.push({ id: uid(), ...data, status: 'open', added: iso(today()) });
  save(); wishSheet.close(); render();
});
$('#wishGotBtn').addEventListener('click', () => { const id = wishEditing; wishSheet.close(); wishGot(id); });
$('#wishReleaseBtn').addEventListener('click', () => { const id = wishEditing; wishSheet.close(); wishRelease(id); });
$('#wishDelete').addEventListener('click', () => {
  db.wishes = db.wishes.filter((w) => w.id !== wishEditing);
  save(); wishSheet.close(); render();
});
$('#addWishBtn').addEventListener('click', () => openWish());

/* ================= Gelir kutlaması ================= */
const THANKS = [
  'Bereketin artıyor. Şükürler olsun!',
  'Bolluk sana akmaya devam ediyor.',
  'Emeğinin karşılığı geldi. Tebrikler!',
  'Hak ettiğin bereket kapında.',
  'Ne güzel! Gelen her kuruş için minnettarız.',
];
let celebrateTimer;
function celebrate(t) {
  const box = $('#celebrate');
  $('#celebrateAmount').textContent = t.title || ('+' + fmt(t.amount, t.currency));
  $('#celebrateText').textContent = t.text || THANKS[Math.floor(Math.random() * THANKS.length)];
  $$('.coin', box).forEach((c) => box.removeChild(c));
  for (let i = 0; i < 18; i++) {
    const c = el('span', 'coin', ['🪙', '✨', '💚', '🌟'][i % 4]);
    c.style.left = Math.random() * 100 + '%';
    c.style.animationDelay = Math.random() * 0.6 + 's';
    c.style.fontSize = 18 + Math.random() * 16 + 'px';
    box.append(c);
  }
  box.hidden = false;
  if (navigator.vibrate) navigator.vibrate(30);
  clearTimeout(celebrateTimer);
  celebrateTimer = setTimeout(() => { box.hidden = true; }, 2800);
}
$('#celebrate').addEventListener('click', () => { $('#celebrate').hidden = true; });

/* ================= Günün sözü ================= */
// Her gün aynı söz gelir; karta dokununca başka bir söz gösterilir.
let quoteIdx = Math.floor(today() / 86400000) % QUOTES.length;
function showQuote() { $('#quoteText').textContent = QUOTES[quoteIdx]; }
$('#quoteCard').addEventListener('click', () => {
  let n; do { n = Math.floor(Math.random() * QUOTES.length); } while (n === quoteIdx && QUOTES.length > 1);
  quoteIdx = n; showQuote();
});
showQuote();

/* ================= Gezinme ================= */
$$('.tabbar button').forEach((b) => b.addEventListener('click', () => { view = b.dataset.tab; render(); window.scrollTo(0, 0); }));
$$('[data-month]').forEach((b) => b.addEventListener('click', () => { month = addMonths(month, +b.dataset.month); render(); }));
$('#currencySeg').addEventListener('click', (e) => {
  const c = e.target.dataset && e.target.dataset.cur;
  if (!c) return;
  currency = c; localStorage.setItem(CUR_KEY, c); render();
});
$('#txFilter').addEventListener('click', (e) => { if (e.target.dataset.f) { txFilter = e.target.dataset.f; renderTx(); } });
$('#statType').addEventListener('click', (e) => { if (e.target.dataset.t) { statType = e.target.dataset.t; renderStats(); } });
$('#addBtn').addEventListener('click', () => {
  if (view === 'subs') openSub();
  else openTx(null, view === 'cal' ? selDay : null);
});
$('#addSubBtn').addEventListener('click', () => openSub());

/* ================= Renk temaları ================= */
const COLOR_KEY = 'pura-abundancia:color';
const COLOR_THEMES = [
  { id: 'klasik', name: 'Klasik', colors: ['#0a84ff', '#0f7a5c'] },
  { id: 'okyanus', name: 'Okyanus', colors: ['#0a84ff', '#64d2ff'] },
  { id: 'portakal', name: 'Portakal', colors: ['#ff8a1f', '#ffc56b'] },
  { id: 'suyesili', name: 'Su yeşili', colors: ['#12b5a6', '#7be0d4'] },
  { id: 'bereket', name: 'Bereket', colors: ['#0f7a5c', '#c9a227'] },
  { id: 'lavanta', name: 'Lavanta', colors: ['#8b6cf0', '#c9b8ff'] },
  { id: 'gul', name: 'Gül kurusu', colors: ['#d9577a', '#f4b6c2'] },
  { id: 'gunbatimi', name: 'Gün batımı', colors: ['#f2643d', '#b44fd1'] },
  { id: 'gece', name: 'Gece mavisi', colors: ['#3a5bd9', '#1fb6c9'] },
];
function applyColor() {
  const c = localStorage.getItem(COLOR_KEY) || 'klasik';
  document.documentElement.dataset.color = c;
  $$('#themeGrid button').forEach((b) => b.classList.toggle('active', b.dataset.c === c));
}
COLOR_THEMES.forEach((t) => {
  const b = el('button', 'theme-chip');
  b.dataset.c = t.id;
  const sw = el('span', 'swatch');
  sw.style.background = `linear-gradient(135deg, ${t.colors[0]}, ${t.colors[1]})`;
  b.append(sw, el('span', '', t.name));
  b.addEventListener('click', () => { localStorage.setItem(COLOR_KEY, t.id); applyColor(); });
  $('#themeGrid').append(b);
});
applyColor();

/* ================= Tema ================= */
function applyTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  const dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}
$('#themeBtn').addEventListener('click', () => {
  const dark = document.documentElement.dataset.theme !== 'dark';
  localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
  applyTheme();
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

/* ================= Yedek ================= */
$('#exportBtn').addEventListener('click', async () => {
  const json = JSON.stringify({ app: 'pura-abundancia', ...db }, null, 2);
  const file = new File([json], `pura-abundancia-yedek-${iso(today())}.json`, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch { /* iptal */ }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$('#importFile').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    const subs = Array.isArray(data) ? data : data.subs;
    const txs = Array.isArray(data.txs) ? data.txs : [];
    if (!Array.isArray(subs)) throw new Error();
    const wishes = Array.isArray(data.wishes) ? data.wishes.filter((w) => w && w.id && w.name) : [];
    db = { version: 2, subs: subs.filter((s) => s && s.id && s.name && s.nextDate), txs: txs.filter((t) => t && t.id && t.date && t.amount), wishes };
    save(); render();
    $('#dataHint').textContent = 'Yedek yüklendi.';
  } catch {
    $('#dataHint').textContent = 'Yedek dosyası okunamadı.';
  }
  e.target.value = '';
});

/* ================= Başlat ================= */
applyTheme();
save();
render();
refreshRates();
document.addEventListener('visibilitychange', () => { if (!document.hidden) { render(); refreshRates(); } });
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js'));
}
