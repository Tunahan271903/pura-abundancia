'use strict';

const STORE_KEY = 'pura-abundancia:v1';
const THEME_KEY = 'pura-abundancia:theme';
const CUR_KEY = 'pura-abundancia:currency';
const DEFAULT_CATEGORIES = ['Eğlence', 'Müzik', 'Yazılım', 'Bulut depolama', 'Spor', 'Faturalar', 'Diğer'];
const COLORS = ['#0a84ff', '#ff9f0a', '#30d158', '#bf5af2', '#ff375f', '#64d2ff', '#ffd60a', '#ac8e68', '#5e5ce6'];
const SYMBOLS = { TRY: '₺', USD: '$', EUR: '€' };

const $ = (s) => document.querySelector(s);
let subs = load();
let currency = localStorage.getItem(CUR_KEY) || 'TRY';
let editingId = null;

function load() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || []; } catch { return []; }
}
function save() { localStorage.setItem(STORE_KEY, JSON.stringify(subs)); }

/* ---------- Tarih hesapları ---------- */
function parseDate(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
function today() { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); }
function addPeriod(date, period, n, anchorDay) {
  const months = period === 'yearly' ? 12 * n : n;
  const y = date.getFullYear(), m = date.getMonth() + months;
  const last = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(anchorDay, last));
}
// Kayıtlı tarih geçmişte kaldıysa periyot ekleyerek bir sonraki ödemeyi bulur.
function nextPayment(sub) {
  const start = parseDate(sub.nextDate);
  const anchor = start.getDate();
  const t = today();
  let d = start, i = 0;
  while (d < t) { i++; d = addPeriod(start, sub.period, i, anchor); }
  return d;
}
function daysUntil(d) { return Math.round((d - today()) / 86400000); }

/* ---------- Biçimlendirme ---------- */
function fmt(n, cur) {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: cur, maximumFractionDigits: 2 }).format(n);
}
const dateFmt = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long' });
function monthly(sub) { return sub.period === 'yearly' ? sub.amount / 12 : sub.amount; }
// Her kategoriye sabit, birbirinden farklı bir renk verir.
function colorFor(cat) {
  const cats = [...new Set([...DEFAULT_CATEGORIES, ...subs.map((s) => s.category)])];
  const i = cats.indexOf(cat);
  return COLORS[(i < 0 ? 0 : i) % COLORS.length];
}

/* ---------- Çizim ---------- */
function render() {
  renderSummary();
  renderChart();
  renderList();
  renderCategories();
}

function renderSummary() {
  document.querySelectorAll('#currencySeg button').forEach((b) =>
    b.classList.toggle('active', b.dataset.cur === currency));
  const inCur = subs.filter((s) => s.currency === currency);
  const m = inCur.reduce((a, s) => a + monthly(s), 0);
  $('#monthlyTotal').textContent = fmt(m, currency);
  $('#yearlyTotal').textContent = fmt(m * 12, currency);
  const others = ['TRY', 'USD', 'EUR'].filter((c) => c !== currency && subs.some((s) => s.currency === c));
  $('#summaryHint').textContent = inCur.length
    ? `${inCur.length} abonelik.` + (others.length ? ' Diğer para birimleri ayrı gösterilir.' : '')
    : 'Bu para biriminde abonelik yok.';
}

function renderChart() {
  const inCur = subs.filter((s) => s.currency === currency);
  const byCat = {};
  inCur.forEach((s) => { byCat[s.category] = (byCat[s.category] || 0) + monthly(s); });
  const entries = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((a, [, v]) => a + v, 0);
  const card = $('#chartCard');
  card.hidden = total === 0;
  if (!total) return;

  const svg = $('#donut');
  const r = 15.915; // çevre = 100
  let offset = 0;
  svg.innerHTML = `<circle cx="21" cy="21" r="${r}" fill="none" stroke="var(--field)" stroke-width="6"></circle>`;
  const legend = $('#legend');
  legend.textContent = '';
  entries.forEach(([cat, v]) => {
    const pct = (v / total) * 100;
    const color = colorFor(cat);
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('cx', 21); c.setAttribute('cy', 21); c.setAttribute('r', r);
    c.setAttribute('fill', 'none'); c.setAttribute('stroke', color); c.setAttribute('stroke-width', 6);
    c.setAttribute('stroke-dasharray', `${pct} ${100 - pct}`);
    c.setAttribute('stroke-dashoffset', -offset);
    svg.appendChild(c);
    offset += pct;

    const li = document.createElement('li');
    const dot = document.createElement('span'); dot.className = 'dot'; dot.style.background = color;
    const name = document.createElement('span'); name.textContent = cat;
    const p = document.createElement('span'); p.className = 'pct';
    p.textContent = `${fmt(v, currency)} · %${Math.round(pct)}`;
    li.append(dot, name, p);
    legend.appendChild(li);
  });
}

function renderList() {
  const list = $('#list');
  list.textContent = '';
  $('#empty').hidden = subs.length > 0;
  const rows = subs.map((s) => ({ s, next: nextPayment(s) })).sort((a, b) => a.next - b.next);
  rows.forEach(({ s, next }) => {
    const days = daysUntil(next);
    const li = document.createElement('li');
    li.addEventListener('click', () => openSheet(s.id));

    const av = document.createElement('div');
    av.className = 'avatar'; av.style.background = colorFor(s.category);
    av.textContent = (s.name.trim()[0] || '?').toLocaleUpperCase('tr-TR');

    const info = document.createElement('div'); info.className = 'info';
    const n = document.createElement('div'); n.className = 'name'; n.textContent = s.name;
    const sub = document.createElement('div'); sub.className = 'sub';
    sub.textContent = `${s.category} · ${s.period === 'yearly' ? 'Yıllık' : 'Aylık'} · ${dateFmt.format(next)}`;
    info.append(n, sub);

    const right = document.createElement('div'); right.className = 'right';
    const amt = document.createElement('div'); amt.className = 'amt'; amt.textContent = fmt(s.amount, s.currency);
    const badge = document.createElement('span');
    badge.className = 'badge ' + (days <= 3 ? 'soon' : days <= 7 ? 'near' : 'far');
    badge.textContent = days === 0 ? 'Bugün' : days === 1 ? 'Yarın' : `${days} gün`;
    right.append(amt, badge);

    li.append(av, info, right);
    list.appendChild(li);
  });
}

function renderCategories() {
  const cats = [...new Set([...DEFAULT_CATEGORIES, ...subs.map((s) => s.category)])];
  const dl = $('#cats'); dl.textContent = '';
  cats.forEach((c) => { const o = document.createElement('option'); o.value = c; dl.appendChild(o); });
}

/* ---------- Form ---------- */
const sheet = $('#sheet');
const form = $('#form');

function openSheet(id = null) {
  editingId = id;
  form.reset();
  const s = id ? subs.find((x) => x.id === id) : null;
  $('#sheetTitle').textContent = s ? 'Aboneliği düzenle' : 'Yeni abonelik';
  $('#deleteBtn').hidden = !s;
  if (s) {
    for (const k of ['name', 'category', 'amount', 'currency', 'period', 'nextDate', 'note']) form.elements[k].value = s[k] ?? '';
  } else {
    form.elements.currency.value = currency;
    const t = today();
    form.elements.nextDate.value = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  }
  sheet.showModal();
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!form.reportValidity()) return;
  const f = form.elements;
  const data = {
    name: f.name.value.trim(),
    category: f.category.value.trim(),
    amount: Math.round(parseFloat(f.amount.value) * 100) / 100,
    currency: f.currency.value,
    period: f.period.value,
    nextDate: f.nextDate.value,
    note: f.note.value.trim(),
  };
  if (editingId) {
    subs = subs.map((s) => (s.id === editingId ? { ...s, ...data } : s));
  } else {
    subs.push({ id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), ...data });
  }
  save(); sheet.close(); render();
});

$('#cancelBtn').addEventListener('click', () => sheet.close());
$('#deleteBtn').addEventListener('click', () => {
  if (!editingId) return;
  subs = subs.filter((s) => s.id !== editingId);
  save(); sheet.close(); render();
});
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });
$('#addBtn').addEventListener('click', () => openSheet());

$('#currencySeg').addEventListener('click', (e) => {
  const cur = e.target.dataset && e.target.dataset.cur;
  if (!cur) return;
  currency = cur; localStorage.setItem(CUR_KEY, cur); render();
});

/* ---------- Tema ---------- */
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

/* ---------- Yedek ---------- */
$('#exportBtn').addEventListener('click', async () => {
  const json = JSON.stringify({ app: 'pura-abundancia', version: 1, subs }, null, 2);
  const file = new File([json], `pura-abundancia-yedek-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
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
    const list = Array.isArray(data) ? data : data.subs;
    if (!Array.isArray(list)) throw new Error();
    subs = list.filter((s) => s && s.id && s.name && s.nextDate);
    save(); render();
  } catch {
    $('#summaryHint').textContent = 'Yedek dosyası okunamadı.';
  }
  e.target.value = '';
});

/* ---------- Başlat ---------- */
applyTheme();
render();
// Gün değişince sayaçlar güncellensin
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js'));
}
