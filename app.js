'use strict';

/* ================= Veri ================= */
const STORE_KEY = 'pura-abundancia:v2';
const OLD_KEY = 'pura-abundancia:v1';
const THEME_KEY = 'pura-abundancia:theme';
const CUR_KEY = 'pura-abundancia:currency';

const SUB_CATEGORIES = ['Eğlence', 'Müzik', 'Yazılım', 'Bulut depolama', 'Spor', 'Faturalar', 'Diğer'];
const EXPENSE_CATEGORIES = ['Market', 'Yemek', 'Ulaşım', 'Kira', 'Faturalar', 'Abonelik', 'Eğlence', 'Sağlık', 'Giyim', 'Eğitim', 'Diğer'];
const INCOME_CATEGORIES = ['Maaş', 'Ek gelir', 'Hediye', 'Diğer'];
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

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(STORE_KEY));
    if (d && Array.isArray(d.subs) && Array.isArray(d.txs)) return d;
  } catch { /* yoksay */ }
  let subs = [];
  try { subs = JSON.parse(localStorage.getItem(OLD_KEY)) || []; } catch { /* yoksay */ }
  return { version: 2, subs, txs: [] };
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

const colorCache = {};
function colorFor(cat) {
  if (colorCache[cat]) return colorCache[cat];
  const all = [...new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES, ...SUB_CATEGORIES,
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
function txsIn(m, cur = currency) {
  return db.txs.filter((t) => t.currency === cur && inMonth(parseDate(t.date), m));
}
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
  const right = el('div', 'right');
  right.append(el('div', 'amt', fmt(s.amount, s.currency)));
  const badge = el('span', 'badge ' + (days < 0 ? 'soon' : days <= 3 ? 'soon' : days <= 7 ? 'near' : 'far'),
    days < 0 ? `${-days} gün gecikti` : days === 0 ? 'Bugün' : days === 1 ? 'Yarın' : `${days} gün`);
  right.append(badge);
  if (withPaid && days <= 7) {
    right.append(el('br'));
    const b = el('button', 'paid-btn', 'Ödendi ✓');
    b.addEventListener('click', (e) => { e.stopPropagation(); markPaid(s.id); });
    right.append(b);
  }
  li.append(av, info, right);
  return li;
}

// Aboneliği öde: gider kaydı oluştur, sonraki tarihi bir periyot ileri al.
function markPaid(id) {
  const s = db.subs.find((x) => x.id === id);
  if (!s) return;
  const due = dueDate(s);
  const t = today();
  db.txs.push({
    id: uid(), type: 'expense', amount: s.amount, currency: s.currency, category: 'Abonelik',
    date: iso(due > t ? t : due), note: s.name, subId: s.id,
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
    ? `Gelirinin %${Math.round((exp / inc) * 100)}'ini harcadın.`
    : (exp > 0 ? 'Bu ay gelir girilmedi.' : 'Bu ay için kayıt yok. + ile gelir veya gider ekle.');

  // Uyarı: gecikmiş veya 3 gün içindeki ödemeler (tüm para birimleri)
  const soon = db.subs.filter((s) => daysUntil(dueDate(s)) <= 3);
  const box = $('#alertBox');
  box.hidden = soon.length === 0;
  if (soon.length) {
    const late = soon.filter((s) => daysUntil(dueDate(s)) < 0).length;
    box.textContent = `⏰ ${soon.length} ödeme yaklaşıyor` + (late ? `, ${late} tanesi gecikmiş` : '') + ': ' +
      soon.map((s) => s.name).join(', ');
  }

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
    const totals = {};
    items.forEach((t) => { totals[t.currency] = (totals[t.currency] || 0) + (t.type === 'income' ? t.amount : -t.amount); });
    head.append(el('span', '', dayFmt.format(parseDate(d))),
      el('span', '', Object.entries(totals).map(([c, v]) => (v >= 0 ? '+' : '−') + fmt(Math.abs(v), c)).join('  ')));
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
  const inCur = db.subs.filter((s) => s.currency === currency);
  const m = inCur.reduce((a, s) => a + monthlyCost(s), 0);
  $('#subMonthly').textContent = fmt(m);
  $('#subYearly').textContent = fmt(m * 12);
  const others = db.subs.length - inCur.length;
  $('#subHint').textContent = `${inCur.length} abonelik bu para biriminde.` + (others ? ` ${others} tanesi diğer para birimlerinde.` : '');
  const ul = $('#subList'); ul.textContent = '';
  $('#subEmpty').hidden = db.subs.length > 0;
  [...db.subs].sort((a, b) => dueDate(a) - dueDate(b)).forEach((s) => ul.append(subRow(s)));
}

function renderStats() {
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
  const subCost = db.subs.filter((s) => s.currency === currency).reduce((a, s) => a + monthlyCost(s), 0);
  const rows = [
    ['Gelir', fmt(inc)],
    ['Gider', fmt(exp)],
    ['Net', fmt(inc - exp)],
    ['Tasarruf oranı', inc > 0 ? `%${Math.round(((inc - exp) / inc) * 100)}` : '—'],
    ['Günlük ortalama harcama', fmt(exp / days)],
    ['Geçen aya göre gider', prevExp > 0 ? `${exp >= prevExp ? '+' : '−'}%${Math.abs(Math.round(((exp - prevExp) / prevExp) * 100))}` : '—'],
    ['En büyük harcama', biggest ? `${biggest.note || biggest.category} · ${fmt(biggest.amount)}` : '—'],
    ['Aboneliklerin aylık yükü', fmt(subCost)],
  ];
  const kv = $('#statKv'); kv.textContent = '';
  rows.forEach(([k, v]) => { const li = el('li'); li.append(el('span', '', k), el('span', '', v)); kv.append(li); });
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
  $('#txTitle').textContent = t ? 'İşlemi düzenle' : 'Yeni işlem';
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
  if (txEditing) db.txs = db.txs.map((t) => (t.id === txEditing ? { ...t, ...data } : t));
  else db.txs.push({ id: uid(), ...data });
  save(); txSheet.close(); render();
});
$('#txDelete').addEventListener('click', () => {
  db.txs = db.txs.filter((t) => t.id !== txEditing);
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

  const hist = s ? db.txs.filter((t) => t.subId === s.id).sort((a, b) => b.date.localeCompare(a.date)) : [];
  $('#subHistoryWrap').hidden = !s;
  const ul = $('#subHistory'); ul.textContent = '';
  if (s && !hist.length) ul.append(Object.assign(el('li', 'static'), { textContent: 'Henüz ödeme işaretlenmedi.' }));
  hist.forEach((t) => {
    const li = el('li', 'static');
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
    period: f.period.value, nextDate: f.nextDate.value, note: f.note.value.trim(),
  };
  if (subEditing) db.subs = db.subs.map((s) => (s.id === subEditing ? { ...s, ...data } : s));
  else db.subs.push({ id: uid(), ...data });
  save(); subSheet.close(); render();
});
$('#subDelete').addEventListener('click', () => {
  db.subs = db.subs.filter((s) => s.id !== subEditing);
  save(); subSheet.close(); render();
});

// Ortak sheet davranışları
$$('dialog.sheet').forEach((d) => {
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  $('[data-close]', d).addEventListener('click', () => d.close());
});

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
    db = { version: 2, subs: subs.filter((s) => s && s.id && s.name && s.nextDate), txs: txs.filter((t) => t && t.id && t.date && t.amount) };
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
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js'));
}
