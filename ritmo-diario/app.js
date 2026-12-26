'use strict';
/* Ritmo Diario — günlük rutin ve yapılacaklar. Veriler yalnızca bu cihazda (localStorage). */

const KEY = 'ritmo-diario:v1';
const THEME_KEY = 'ritmo-diario:theme';
const CATS = { 'İş': '💼', 'Ev': '🏠', 'Kişisel': '🌿' };
const SLOTS = [
  { id: 'morning', name: 'Sabah rutini', icon: '🌅', done: 'Sabah rutini tamam! Güne güçlü başladın 🌅' },
  { id: 'day', name: 'Gün içi', icon: '☀️', done: 'Gün içi rutinlerin tamam ☀️' },
  { id: 'evening', name: 'Akşam rutini', icon: '🌙', done: 'Akşam rutini tamam. Huzurla dinlen 🌙' },
];
const DAY_SHORT = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const DAY_LONG = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const EMOJIS = ['💧', '🛏️', '🧘', '🚶', '🏃', '💪', '🥗', '☕', '📖', '📝', '🙏', '🌿', '🦷', '💊', '🎧', '🧹', '📵', '😴', '🌞', '✨'];
const QUOTES = [
  'Bugün attığın küçük adım, yarının büyük ritmidir.',
  'Mükemmel olmak zorunda değilsin, sadece başlaman yeterli.',
  'Her tamamlanan iş, kendine verdiğin bir sözün tutulmasıdır.',
  'Yavaş ama düzenli olan, sonunda hep varır.',
  'Zihnini boşalt, listeye yaz, gerisini adım adım hallet.',
  'Bugün kendin için bir şey yap. Gelecekteki sen teşekkür edecek.',
  'Disiplin, kendini sevmenin en sessiz halidir.',
  'Bir işi bitirmenin verdiği hafiflik, ertelemenin ağırlığından çok daha güzel.',
  'Ritmini bulduğunda her şey daha kolay akar.',
  'Sabahını kazanan, gününü kazanır.',
  'Odaklan, nefes al, bir sonraki adıma geç.',
  'Küçük alışkanlıklar, büyük değişimlerin tohumudur.',
  'Bugün dünden biraz daha iyi olman yeterli.',
  'Enerjin değerli; onu önemli olana ver.',
  'Başardığın her şeyi kutla, ne kadar küçük olursa olsun.',
  'Hayallerin, günlük rutinlerinin içinde saklı.',
  'Bir seferde tek bir iş. Huzur oradadır.',
  'Kendine nazik ol; ilerleme, mükemmellikten daha önemlidir.',
  'Bugün tohum ek, yarın filizini gör.',
  'Planlı bir gün, sakin bir zihin demektir.',
  'Devam etmek, hızlı gitmekten daha güçlüdür.',
  'Her yeni gün, ritmini yeniden kurman için bir davet.',
  'Yapabildiğinin en iyisini yap, gerisini akışa bırak.',
  'Seri kırılsa bile yeniden başlamak her zaman mümkün.',
  'Kendine ayırdığın on dakika, günün geri kalanını değiştirir.',
  'Bir bardak su, derin bir nefes, net bir niyet. Gün başlasın.',
  'Ertelediğin şey, yaptığında hissedeceğin rahatlıktır.',
  'Bugün de kendine verdiğin sözü tut.',
  'Düzen, özgürlüğün kapısını açar.',
  'Sen her gün biraz daha güçleniyorsun.',
];

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
const today = () => ymd(new Date());
const dow = (s) => parse(s).getDay();
const CHECK_SVG = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

// ---------- Veri ----------
let state = load();
function blank() { return { v: 1, routines: [], tasks: [], log: {}, best: 0, celebrated: {}, dreams: [], dreamsSeeded: false }; }
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Array.isArray(s.routines) && Array.isArray(s.tasks)) return { ...blank(), ...s };
  } catch (e) { /* bozuk veri: boş başla */ }
  return blank();
}
function save() { localStorage.setItem(KEY, JSON.stringify(state)); }

function routinesFor(date) {
  const wd = dow(date);
  return state.routines.filter((r) => r.days.includes(wd) && (r.created || '0000') <= date);
}
function tasksFor(date) { return state.tasks.filter((t) => t.date === date); }
function dayEntry(date) { return state.log[date] || { r: [] }; }

// Bugüne yetişmeyen görevler bugüne taşınır.
function carryOver() {
  const t = today();
  let moved = 0;
  state.tasks.forEach((k) => { if (!k.done && k.date && k.date < t) { k.date = t; k.carried = true; moved++; } });
  return moved;
}

// Günün özetini kaydet (haftalık grafik ve seri için).
function snapshot(date = today()) {
  const rs = routinesFor(date);
  const e = dayEntry(date);
  const ids = new Set(rs.map((r) => r.id));
  const r = e.r.filter((id) => ids.has(id));
  const ts = tasksFor(date);
  state.log[date] = { r, rt: rs.length, rd: r.length, tt: ts.length, td: ts.filter((x) => x.done).length };
  return state.log[date];
}

function progress(date = today()) {
  const e = snapshot(date);
  const total = e.rt + e.tt;
  const done = e.rd + e.td;
  return { total, done, pct: total ? Math.round((done / total) * 100) : 0, e };
}

function streak() {
  const t = today();
  let n = 0;
  const live = snapshot(t);
  if (live.rt > 0 && live.rd >= live.rt) n++;
  const first = state.routines.reduce((m, r) => (r.created && r.created < m ? r.created : m), t);
  let d = addDays(t, -1);
  for (let i = 0; i < 3650 && d >= first; i++, d = addDays(d, -1)) {
    const e = state.log[d];
    if (e && e.rt > 0) { if (e.rd >= e.rt) n++; else break; }
    else if (!e && routinesFor(d).length) break;
  }
  if (n > (state.best || 0)) state.best = n;
  return n;
}

// ---------- Tema ----------
function applyTheme() {
  const pref = localStorage.getItem(THEME_KEY) || 'auto';
  const dark = pref === 'dark' || (pref === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $$('#themeSeg button').forEach((b) => b.classList.toggle('active', b.dataset.v === pref));
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);

// ---------- Geri bildirim ----------
function haptic() {
  try { $('.haptic').click(); } catch (e) { /* yoksay */ }
  if (navigator.vibrate) navigator.vibrate(12);
}
let toastTimer;
function toast(msg, undoFn) {
  const el = $('#toast');
  el.innerHTML = `<span>${esc(msg)}</span>${undoFn ? '<button>Geri al</button>' : ''}`;
  el.hidden = false;
  if (undoFn) el.querySelector('button').onclick = () => { undoFn(); el.hidden = true; };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, undoFn ? 4500 : 2600);
}

// ---------- Görünümler ----------
let view = 'today';
let taskCat = 'all';
let taskMode = 'plan';
const expanded = new Set();
let weekOffset = 0;
let statsMode = 'week';
let yearShown = new Date().getFullYear();
let quoteShift = 0;

const TITLES = { today: 'Bugün', tasks: 'Görevler', routines: 'Rutinler', week: 'Hafta', bucket: 'Bucket List' };
function setView(v) {
  view = v;
  $$('.view').forEach((s) => { s.hidden = s.dataset.view !== v; });
  $$('.tabbar button').forEach((b) => b.classList.toggle('active', b.dataset.tab === v));
  $('#viewTitle').textContent = TITLES[v];
  window.scrollTo(0, 0);
  render();
}

function render() {
  const d = new Date();
  $('#viewEyebrow').textContent = `${DAY_LONG[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
  if (view === 'today') renderToday();
  if (view === 'tasks') renderTasks();
  if (view === 'routines') renderRoutines();
  if (view === 'week') (statsMode === 'year' ? renderYear() : renderWeek());
  if (view === 'bucket') renderBucket();
  save();
}

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'İyi geceler 🌌';
  if (h < 12) return 'Günaydın ☀️';
  if (h < 18) return 'İyi günler 🌤️';
  return 'İyi akşamlar 🌙';
}

function heroMessage(p) {
  if (!p.total) return 'Bugün için plan boş. Bir rutin ya da görev ekleyerek başla.';
  if (p.pct === 100) return 'Bugünü tamamladın. Kendinle gurur duy 🌟';
  if (p.pct === 0) return 'Küçük bir adımla başla, gerisi akacak.';
  if (p.pct < 50) return 'Harika bir başlangıç, ritmini buluyorsun.';
  if (p.pct < 80) return 'Yarıyı geçtin, çok güzel gidiyorsun!';
  return 'Az kaldı, bitiş çizgisi göründü!';
}

function taskRow(t, opts = {}) {
  const meta = [];
  meta.push(`<span class="tag ${esc(t.cat)}">${CATS[t.cat] || ''} ${esc(t.cat)}</span>`);
  if (t.prio === 3) meta.push('<span class="tag prio">Öncelikli</span>');
  if (t.carried && !t.done && t.date === today()) meta.push('<span class="tag carry">Dünden kaldı</span>');
  if (opts.showDate && t.date) meta.push(`<span>${esc(niceDate(t.date))}</span>`);
  if (opts.wonDate && t.doneAt) { const d = new Date(t.doneAt); meta.push(`<span class="tag won">🏆 ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}</span>`); }
  const steps = t.steps || [];
  const sd = steps.filter((x) => x.done).length;
  const open = expanded.has(t.id);
  if (steps.length) meta.push(`<button class="tag steps ${sd === steps.length ? 'all' : ''}" data-expand="${t.id}">☰ ${sd}/${steps.length} adım ${open ? '▴' : '▾'}</button>`);
  if (t.note) meta.push(`<span>📝 ${esc(t.note.length > 40 ? t.note.slice(0, 40) + '…' : t.note)}</span>`);
  const stepsHtml = !steps.length ? '' : open
    ? `<div class="steps">${steps.map((x) => `<button class="step ${x.done ? 'on' : ''}" data-step="${t.id}|${x.id}"><span class="mini">${CHECK_SVG}</span><span class="st">${esc(x.title)}</span></button>`).join('')}</div>`
    : (t.done ? '' : `<div class="step-bar"><i style="width:${Math.round((sd / steps.length) * 100)}%"></i></div>`);
  return `<div class="item-wrap" data-task="${t.id}">
    <div class="swipe-bg"><span class="left ${t.date ? '' : 'today-bg'}">${t.done ? '' : (t.date ? 'Yarına ⏭' : 'Bugüne al ☀️')}</span><span class="right">Sil 🗑</span></div>
    <div class="item ${t.done ? 'done' : ''}">
      <button class="check ${t.done ? 'on' : ''} ${t.prio === 3 && !t.done ? 'p3' : ''}" data-toggle-task="${t.id}" aria-label="Tamamla">${CHECK_SVG}</button>
      <div class="body" data-edit-task="${t.id}"><span class="title">${esc(t.title)}</span><div class="meta">${meta.join('')}</div>${stepsHtml}</div>
    </div></div>`;
}

function niceDate(s) {
  const t = today();
  if (s === t) return 'Bugün';
  if (s === addDays(t, 1)) return 'Yarın';
  if (s === addDays(t, -1)) return 'Dün';
  const d = parse(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${DAY_SHORT[d.getDay()]}`;
}

function sortTasks(a, b) {
  if (a.done !== b.done) return a.done ? 1 : -1;
  return (b.prio || 2) - (a.prio || 2) || (a.created || 0) - (b.created || 0);
}

function renderToday() {
  const t = today();
  const p = progress(t);
  const done = new Set(p.e.r);
  const circ = 314.16;
  $('#ringFg').style.strokeDashoffset = String(circ - (circ * p.pct) / 100);
  $('#ringPct').textContent = `${p.pct}%`;
  $('#ringCount').textContent = `${p.done}/${p.total} tamam`;
  $('#heroTitle').textContent = greeting();
  $('#heroText').textContent = heroMessage(p);
  const s = streak();
  $('#streakPill').innerHTML = s ? `🔥 <span id="streakNum">${s}</span> günlük seri` : '🔥 Serini bugün başlat';
  $('#streakPill').hidden = !state.routines.length;
  const day = Math.floor(parse(t).getTime() / 864e5);
  $('#quoteText').textContent = QUOTES[(((day + quoteShift) % QUOTES.length) + QUOTES.length) % QUOTES.length];

  const rs = routinesFor(t);
  let html = '';
  SLOTS.forEach((slot) => {
    const items = rs.filter((r) => r.slot === slot.id);
    if (!items.length) return;
    const n = items.filter((r) => done.has(r.id)).length;
    html += `<h3 class="section-title">${slot.icon} ${slot.name}<small class="slot-progress">${n}/${items.length}</small></h3><div class="card list">`;
    items.forEach((r) => {
      const on = done.has(r.id);
      html += `<div class="item-wrap"><div class="item ${on ? 'done' : ''}">
        <span class="emoji">${esc(r.emoji || '✨')}</span>
        <div class="body" data-toggle-routine="${r.id}"><span class="title">${esc(r.title)}</span></div>
        <button class="check ${on ? 'on' : ''}" data-toggle-routine="${r.id}" aria-label="Tamamla">${CHECK_SVG}</button>
      </div></div>`;
    });
    html += '</div>';
  });
  $('#todayRoutines').innerHTML = html;

  const ts = tasksFor(t).sort(sortTasks);
  const open = ts.filter((x) => !x.done).length;
  $('#todayTasks').innerHTML = ts.length
    ? `<h3 class="section-title">✅ Bugünün görevleri<small class="slot-progress">${ts.length - open}/${ts.length}</small></h3><div class="card list">${ts.map((x) => taskRow(x)).join('')}</div>`
    : (rs.length ? '<h3 class="section-title">✅ Bugünün görevleri</h3><div class="card"><span class="hint">Bugün için görev yok. Aklına bir şey gelirse + ile ekle.</span></div>' : '');
  const free = state.tasks.filter((x) => !x.date && !x.done);
  $('#todayAnytime').innerHTML = free.length
    ? `<h3 class="section-title">🕊️ Müsait olunca<small class="slot-progress">yüzdeye dahil değil</small></h3>
       <button class="card anytime-card" data-goto-anytime="1"><span class="ac-icon">🕊️</span>
       <span class="ac-body"><strong>${free.length} iş uygun anını bekliyor</strong><span class="hint">${esc(free.slice(0, 2).map((x) => x.title).join(' · '))}${free.length > 2 ? ' …' : ''}</span></span><span class="chev">›</span></button>`
    : '';
  $('#todayEmpty').hidden = !!(rs.length || ts.length || free.length);
  bindSwipes($('#todayTasks'));
}

function renderTasks() {
  const t = today();
  const tm = addDays(t, 1);
  $$('#taskMode button').forEach((b) => b.classList.toggle('active', b.dataset.v === taskMode));
  $('#anytimeHint').hidden = taskMode !== 'anytime';
  const anytime = taskMode === 'anytime';
  const list = state.tasks.filter((x) => (anytime ? !x.date : !!x.date) && (taskCat === 'all' || x.cat === taskCat));
  const openT = list.filter((x) => !x.done);
  const groups = anytime ? [['Yapılacaklar', openT]] : [
    ['Bugün', openT.filter((x) => x.date <= t)],
    ['Yarın', openT.filter((x) => x.date === tm)],
    ['Daha sonra', openT.filter((x) => x.date > tm).sort((a, b) => a.date.localeCompare(b.date))],
  ];
  let html = '';
  groups.forEach(([name, arr], i) => {
    if (!arr.length) return;
    if (i < 2) arr.sort(sortTasks);
    html += `<h3 class="section-title">${name}<small>${arr.length}</small></h3><div class="card list">${arr.map((x) => taskRow(x, { showDate: i === 2 })).join('')}</div>`;
  });
  const doneT = list.filter((x) => x.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
  if (anytime && doneT.length) {
    const now = new Date();
    const thisMonth = doneT.filter((x) => { const d = new Date(x.doneAt || 0); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); }).length;
    html += `<h3 class="section-title">🏆 Başardıklarım<small>${doneT.length}</small></h3>
      <div class="card achv"><span class="big-emoji">🏆</span><div><strong>${thisMonth ? `Bu ay ${thisMonth} iş başardın` : `Toplam ${doneT.length} iş başardın`}</strong><span class="hint">Her biri, müsait olduğun bir anı değerlendirdiğin için burada 🌟</span></div></div>`;
    const byMonth = new Map();
    doneT.forEach((x) => { const d = new Date(x.doneAt || 0); const k = `${MONTHS[d.getMonth()]} ${d.getFullYear()}`; if (!byMonth.has(k)) byMonth.set(k, []); byMonth.get(k).push(x); });
    byMonth.forEach((arr, k) => {
      html += `<div class="month-head">${k} · ${arr.length} iş</div><div class="card list">${arr.map((x) => taskRow(x, { wonDate: true })).join('')}</div>`;
    });
  } else if (doneT.length) {
    html += `<h3 class="section-title">Tamamlananlar 🎉<button class="link" id="clearDone" style="font-size:13px;text-transform:none">Temizle</button></h3>
      <div class="card list">${doneT.slice(0, 30).map((x) => taskRow(x, { showDate: true })).join('')}</div>`;
  }
  $('#taskList').innerHTML = html;
  $('#tasksEmpty').hidden = list.length > 0;
  $('#tasksEmpty').innerHTML = anytime
    ? '<div class="empty-icon">🕊️</div><strong>Acelesi olmayan işler</strong><p class="hint">Bir gün yapmak istediğin ama tarihi olmayan şeyleri buraya yaz. Müsait olduğunda yap ve işaretle; günlük yüzdeni etkilemez.</p>'
    : '<div class="empty-icon">📝</div><strong>Liste tertemiz</strong><p class="hint">Aklındakini buraya bırak, zihnin hafiflesin. Sağ alttaki + ile ekleyebilirsin.</p>';
  const cd = $('#clearDone');
  if (cd) cd.onclick = () => {
    const removed = list.filter((x) => x.done);
    state.tasks = state.tasks.filter((x) => !removed.includes(x));
    render();
    toast(`${removed.length} tamamlanan görev temizlendi`, () => { state.tasks.push(...removed); render(); });
  };
  bindSwipes($('#taskList'));
}

function daysText(days) {
  if (days.length === 7) return 'Her gün';
  const s = [...days].sort().join('');
  if (s === '12345') return 'Hafta içi';
  if (s === '06') return 'Hafta sonu';
  return [1, 2, 3, 4, 5, 6, 0].filter((d) => days.includes(d)).map((d) => DAY_SHORT[d]).join(', ');
}

function renderRoutines() {
  let html = '';
  SLOTS.forEach((slot) => {
    const items = state.routines.filter((r) => r.slot === slot.id);
    if (!items.length) return;
    html += `<h3 class="section-title">${slot.icon} ${slot.name}</h3><div class="card list">`;
    items.forEach((r) => {
      html += `<div class="item-wrap" data-routine="${r.id}">
        <div class="swipe-bg"><span class="left"></span><span class="right">Sil 🗑</span></div>
        <div class="item"><span class="emoji">${esc(r.emoji || '✨')}</span>
        <div class="body" data-edit-routine="${r.id}"><span class="title">${esc(r.title)}</span><span class="days-mini">${daysText(r.days)}</span></div>
        <span class="chev">›</span></div></div>`;
    });
    html += '</div>';
  });
  $('#routineList').innerHTML = html;
  $('#routinesEmpty').hidden = state.routines.length > 0;
  bindSwipes($('#routineList'));
}

function weekStart(offset) {
  const d = new Date();
  const wd = (d.getDay() + 6) % 7; // Pazartesi = 0
  d.setDate(d.getDate() - wd + offset * 7);
  return ymd(d);
}

function renderWeek() {
  const t = today();
  const start = weekStart(weekOffset);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const end = parse(days[6]);
  const sd = parse(start);
  $('#weekLabel').textContent = weekOffset === 0 ? 'Bu hafta'
    : `${sd.getDate()} ${MONTHS[sd.getMonth()].slice(0, 3)} – ${end.getDate()} ${MONTHS[end.getMonth()].slice(0, 3)}`;
  snapshot(t);
  let sum = 0, cnt = 0, doneCount = 0;
  $('#weekChart').innerHTML = days.map((d) => {
    const e = state.log[d];
    const future = d > t;
    const total = e ? e.rt + e.tt : 0;
    const dn = e ? e.rd + e.td : 0;
    const pct = total ? Math.round((dn / total) * 100) : null;
    if (!future && pct !== null) { sum += pct; cnt++; doneCount += dn; }
    const h = pct === null || future ? 0 : Math.max(pct, 4);
    return `<div class="bar-col ${d === t ? 'today' : ''} ${future ? 'future' : ''}">
      <div class="bar-track"><span class="bar-pct">${pct === null || future ? '' : pct + '%'}</span><div class="bar-fill ${pct === 100 ? 'full' : ''}" style="height:${h}%"></div></div>
      <span class="bar-day">${DAY_SHORT[dow(d)]}</span></div>`;
  }).join('');
  const avg = cnt ? Math.round(sum / cnt) : 0;
  $('#statAvg').textContent = `${avg}%`;
  $('#statDone').textContent = doneCount;
  const s = streak();
  $('#statStreak').textContent = `${s} 🔥`;
  $('#statBest').textContent = `${state.best || 0} 🏆`;
  let note;
  if (!cnt) note = 'Bu hafta için henüz kayıt yok. İlk adımı attığında grafiğin burada canlanacak 🌱';
  else if (avg >= 85) note = 'Muhteşem bir hafta! Ritmin oturmuş, aynen devam 🌟';
  else if (avg >= 60) note = 'Çok iyi gidiyorsun. Birkaç küçük dokunuşla mükemmel bir hafta olur 💪';
  else if (avg >= 30) note = 'Güzel bir temel kurdun. Her gün bir adım daha ekle, fark edeceksin 🌿';
  else note = 'Her hafta yeni bir başlangıç. Bugün küçük bir rutinle ritmini yeniden yakala 🌅';
  $('#weekNote').innerHTML = `<span>${note}</span>`;

  $('#habitGrid').innerHTML = state.routines.length
    ? state.routines.map((r) => `<div class="habit-row"><span>${esc(r.emoji || '✨')}</span><span class="name">${esc(r.title)}</span><div class="dots">${
        days.map((d) => {
          if (!r.days.includes(dow(d)) || (r.created && r.created > d)) return '<span class="dot off"></span>';
          const on = (state.log[d]?.r || []).includes(r.id);
          return `<span class="dot ${on ? 'on' : ''}"></span>`;
        }).join('')}</div></div>`).join('')
    : '<div class="habit-row"><span class="hint">Rutin eklediğinde her birinin haftalık izi burada görünür.</span></div>';
}

// ---------- İşlemler ----------
function checkCelebrations(before) {
  const t = today();
  const p = progress(t);
  // Dilim tamamlandı mı?
  const doneSet = new Set(p.e.r);
  const rs = routinesFor(t);
  SLOTS.forEach((slot) => {
    const items = rs.filter((r) => r.slot === slot.id);
    const wasDone = items.length && items.every((r) => before.has(r.id));
    const isDone = items.length && items.every((r) => doneSet.has(r.id));
    if (isDone && !wasDone && p.pct < 100) toast(slot.done);
  });
  if (p.total && p.pct === 100 && !state.celebrated[t]) {
    state.celebrated[t] = true;
    celebrate(p);
  }
}

function toggleRoutine(id, btn) {
  const t = today();
  const e = dayEntry(t);
  const before = new Set(e.r);
  e.r = e.r.includes(id) ? e.r.filter((x) => x !== id) : [...e.r, id];
  state.log[t] = e;
  const nowOn = e.r.includes(id);
  if (nowOn) haptic();
  const s0 = streak();
  animateCheck(btn, nowOn, () => {
    render();
    const s1 = streak();
    if (s1 > s0) { $('#streakPill').classList.add('bump'); setTimeout(() => $('#streakPill').classList.remove('bump'), 700); }
    if (nowOn) checkCelebrations(before);
  });
}

function toggleTask(id, btn) {
  const k = state.tasks.find((x) => x.id === id);
  if (!k) return;
  const before = new Set(dayEntry(today()).r);
  k.done = !k.done;
  k.doneAt = k.done ? Date.now() : null;
  if (k.done) { haptic(); if (k.date && k.date > today()) k.date = today(); if (!k.date) setTimeout(() => toast('Bir işi daha hallettin, eline sağlık ✨'), 400); }
  animateCheck(btn, k.done, () => { render(); if (k.done) checkCelebrations(before); });
}

function toggleStep(ref, btn) {
  const [tid, sid] = ref.split('|');
  const k = state.tasks.find((x) => x.id === tid);
  const st = k?.steps?.find((x) => x.id === sid);
  if (!st) return;
  st.done = !st.done;
  btn.classList.toggle('on', st.done);
  if (st.done) haptic();
  const all = k.steps.every((x) => x.done);
  if (all && !k.done) {
    const check = btn.closest('.item')?.querySelector('.check');
    setTimeout(() => { toast('Tüm adımlar tamam, görev bitti 🎉'); toggleTask(k.id, check); }, 250);
    return;
  }
  if (!st.done && k.done) { k.done = false; k.doneAt = null; }
  setTimeout(render, 200);
}

function animateCheck(btn, on, then) {
  if (!btn) return then();
  const check = btn.classList.contains('check') ? btn : btn.closest('.item')?.querySelector('.check');
  if (!check) return then();
  check.classList.toggle('on', on);
  check.closest('.item')?.classList.toggle('done', on);
  check.classList.remove('pop'); void check.offsetWidth; check.classList.add('pop');
  setTimeout(then, on ? 380 : 120);
}

function postponeTask(id) {
  const k = state.tasks.find((x) => x.id === id);
  if (!k || k.done) return render();
  const prev = k.date;
  if (!k.date) {
    k.date = today(); k.carried = false;
    render();
    toast('Bugünün listesine alındı ☀️', () => { k.date = null; render(); });
    return;
  }
  k.date = addDays(k.date < today() ? today() : k.date, 1);
  k.carried = false;
  render();
  toast(`“${k.title}” ${niceDate(k.date).toLowerCase()} için ertelendi`, () => { k.date = prev; render(); });
}
function deleteTask(id) {
  const i = state.tasks.findIndex((x) => x.id === id);
  if (i < 0) return;
  const [k] = state.tasks.splice(i, 1);
  render();
  toast('Görev silindi', () => { state.tasks.splice(i, 0, k); render(); });
}
function deleteRoutine(id) {
  const i = state.routines.findIndex((x) => x.id === id);
  if (i < 0) return;
  const [r] = state.routines.splice(i, 1);
  render();
  toast('Rutin silindi', () => { state.routines.splice(i, 0, r); render(); });
}

// ---------- Kaydırma (sola: sil, sağa: ertele) ----------
function bindSwipes(root) {
  $$('.item-wrap[data-task], .item-wrap[data-routine]', root).forEach((wrap) => {
    const item = wrap.querySelector('.item');
    const isTask = !!wrap.dataset.task;
    const canPostpone = isTask && !item.classList.contains('done');
    let x0 = 0, y0 = 0, dx = 0, active = false, locked = null;
    item.addEventListener('touchstart', (ev) => {
      const p = ev.touches[0]; x0 = p.clientX; y0 = p.clientY; dx = 0; active = true; locked = null;
      item.classList.add('dragging');
    }, { passive: true });
    item.addEventListener('touchmove', (ev) => {
      if (!active) return;
      const p = ev.touches[0];
      const mx = p.clientX - x0, my = p.clientY - y0;
      if (locked === null && (Math.abs(mx) > 8 || Math.abs(my) > 8)) locked = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
      if (locked !== 'x') return;
      dx = mx;
      if (dx > 0 && !canPostpone) dx = 0;
      item.style.transform = `translateX(${dx}px)`;
    }, { passive: true });
    const end = () => {
      if (!active) return;
      active = false;
      item.classList.remove('dragging');
      const w = item.offsetWidth;
      if (locked === 'x' && dx < -w * 0.35) {
        item.style.transform = `translateX(${-w}px)`;
        haptic();
        setTimeout(() => (isTask ? deleteTask(wrap.dataset.task) : deleteRoutine(wrap.dataset.routine)), 200);
      } else if (locked === 'x' && dx > w * 0.35 && canPostpone) {
        item.style.transform = `translateX(${w}px)`;
        haptic();
        setTimeout(() => postponeTask(wrap.dataset.task), 200);
      } else {
        item.style.transform = '';
      }
      if (locked === 'x' && Math.abs(dx) > 8) wrap.dataset.swiped = '1', setTimeout(() => delete wrap.dataset.swiped, 400);
    };
    item.addEventListener('touchend', end);
    item.addEventListener('touchcancel', end);
  });
}

// ---------- Formlar ----------
// Pencere açıkken arkadaki sayfa kaymasın (iOS Safari dahil)
let lockedY = 0;
function lockScroll() {
  if (document.body.classList.contains('locked')) return;
  lockedY = window.scrollY;
  document.body.style.top = `-${lockedY}px`;
  document.body.classList.add('locked');
}
function unlockScroll() {
  if (!document.body.classList.contains('locked')) return;
  if ($$('.sheet-backdrop:not([hidden])').length || !$('#celebrate').hidden) return;
  document.body.classList.remove('locked');
  document.body.style.top = '';
  window.scrollTo(0, lockedY);
}
function openSheet(id) { lockScroll(); $(id).hidden = false; }
function closeSheets() { $$('.sheet-backdrop').forEach((s) => { s.hidden = true; }); unlockScroll(); }
new MutationObserver(() => { if ($('#celebrate').hidden) unlockScroll(); else lockScroll(); })
  .observe(document.getElementById('celebrate'), { attributes: true, attributeFilter: ['hidden'] });
function segSet(sel, v) { $$(`${sel} button`).forEach((b) => b.classList.toggle('active', b.dataset.v === String(v))); }
function segGet(sel) { return $(`${sel} button.active`)?.dataset.v; }
$$('.seg').forEach((seg) => seg.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || seg.id === 'themeSeg') return;
  $$('button', seg).forEach((x) => x.classList.toggle('active', x === b));
  if (seg.id === 'dateSeg') $('#datePickWrap').hidden = b.dataset.v !== 'pick';
}));

let editingTask = null;
function openTaskForm(id) {
  const f = $('#taskForm');
  const k = id ? state.tasks.find((x) => x.id === id) : null;
  editingTask = k;
  f.reset();
  $('#taskFormTitle').textContent = k ? 'Görevi düzenle' : 'Yeni görev';
  f.title.value = k?.title || '';
  f.note.value = k?.note || '';
  segSet('#catSeg', k?.cat || (taskCat !== 'all' ? taskCat : 'Kişisel'));
  const freeMode = k ? !k.date : (view === 'tasks' && taskMode === 'anytime');
  segSet('#prioSeg', k?.prio || 2);
  const t = today();
  const date = k?.date || t;
  const mode = freeMode ? 'anytime' : date === t ? 'today' : date === addDays(t, 1) ? 'tomorrow' : 'pick';
  segSet('#dateSeg', mode);
  $('#datePickWrap').hidden = mode !== 'pick';
  f.date.value = date;
  $('#taskDelete').hidden = !k;
  $('#stepsEdit').innerHTML = '';
  (k?.steps || []).forEach((x) => addStepRow(x.title, x.id, x.done));
  $('#stepNew').value = '';
  openSheet('#taskSheet');
  if (!k) setTimeout(() => f.title.focus(), 250);
}
function addStepRow(title, id = uid(), done = false) {
  const row = document.createElement('div');
  row.className = 'step-edit';
  row.dataset.sid = id;
  row.dataset.done = done ? '1' : '';
  row.innerHTML = `<input maxlength="100"><button type="button" class="step-del" aria-label="Adımı sil">✕</button>`;
  row.querySelector('input').value = title;
  row.querySelector('.step-del').onclick = () => row.remove();
  $('#stepsEdit').appendChild(row);
}
function addStepFromInput() {
  const v = $('#stepNew').value.trim();
  if (!v) return;
  addStepRow(v);
  $('#stepNew').value = '';
  $('#stepNew').focus();
}
$('#stepAdd').addEventListener('click', addStepFromInput);
$('#stepNew').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addStepFromInput(); } });
$('#stepsEdit').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });

$('#taskForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target;
  const title = f.title.value.trim();
  if (!title) return;
  const mode = segGet('#dateSeg');
  const t = today();
  let date = mode === 'anytime' ? null : mode === 'tomorrow' ? addDays(t, 1) : mode === 'pick' ? (f.date.value || t) : t;
  if (date && date < t) date = t;
  addStepFromInput();
  const steps = $$('#stepsEdit .step-edit').map((r) => ({ id: r.dataset.sid, title: r.querySelector('input').value.trim(), done: r.dataset.done === '1' })).filter((x) => x.title);
  const data = { title, note: f.note.value.trim(), cat: segGet('#catSeg') || 'Kişisel', prio: Number(segGet('#prioSeg') || 2), date, steps };
  if (editingTask) {
    if (editingTask.date !== date) editingTask.carried = false;
    Object.assign(editingTask, data);
  } else {
    state.tasks.push({ id: uid(), ...data, done: false, doneAt: null, created: Date.now(), carried: false });
    toast(!date ? 'Müsait olunca listesine eklendi 🕊️' : date === t ? 'Bugüne eklendi ✨' : `${niceDate(date)} için eklendi ✨`);
  }
  closeSheets();
  render();
});
$('#taskDelete').addEventListener('click', () => { const id = editingTask?.id; closeSheets(); if (id) deleteTask(id); });

let editingRoutine = null;
$('#emojiPick').innerHTML = EMOJIS.map((e) => `<button type="button">${e}</button>`).join('');
$('#emojiPick').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) $('#routineForm').emoji.value = b.textContent; });
function setDays(days) { $$('#daySeg button').forEach((b) => b.classList.toggle('active', days.includes(Number(b.dataset.d)))); }
$('#daySeg').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) b.classList.toggle('active'); });
$$('.quick-days [data-days]').forEach((b) => b.addEventListener('click', () => {
  setDays({ all: [0, 1, 2, 3, 4, 5, 6], week: [1, 2, 3, 4, 5], weekend: [0, 6] }[b.dataset.days]);
}));
function openRoutineForm(id) {
  const f = $('#routineForm');
  const r = id ? state.routines.find((x) => x.id === id) : null;
  editingRoutine = r;
  f.reset();
  $('#routineFormTitle').textContent = r ? 'Rutini düzenle' : 'Yeni rutin';
  f.title.value = r?.title || '';
  f.emoji.value = r?.emoji || '';
  const h = new Date().getHours();
  segSet('#slotSeg', r?.slot || (h < 12 ? 'morning' : h < 18 ? 'day' : 'evening'));
  setDays(r?.days || [0, 1, 2, 3, 4, 5, 6]);
  $('#routineDelete').hidden = !r;
  openSheet('#routineSheet');
  if (!r) setTimeout(() => f.title.focus(), 250);
}
$('#routineForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target;
  const title = f.title.value.trim();
  const days = $$('#daySeg button.active').map((b) => Number(b.dataset.d));
  if (!title) return;
  if (!days.length) { toast('En az bir gün seç'); return; }
  const data = { title, emoji: f.emoji.value.trim() || '✨', slot: segGet('#slotSeg') || 'morning', days };
  if (editingRoutine) Object.assign(editingRoutine, data);
  else { state.routines.push({ id: uid(), ...data, created: today() }); toast('Rutin eklendi, ritmin büyüyor 🌱'); }
  closeSheets();
  render();
});
$('#routineDelete').addEventListener('click', () => { const id = editingRoutine?.id; closeSheets(); if (id) deleteRoutine(id); });

$('#sampleBtn').addEventListener('click', () => {
  const all = [0, 1, 2, 3, 4, 5, 6];
  const t = today();
  [
    ['💧', 'Bir bardak su iç', 'morning'], ['🛏️', 'Yatağını topla', 'morning'], ['🧘', '5 dakika nefes egzersizi', 'morning'],
    ['🚶', '10 dakika yürüyüş', 'day'],
    ['📖', '10 sayfa kitap oku', 'evening'], ['📝', 'Yarını planla', 'evening'],
  ].forEach(([emoji, title, slot]) => state.routines.push({ id: uid(), emoji, title, slot, days: all, created: t }));
  render();
  toast('Örnek rutinler eklendi. Dokunarak düzenleyebilirsin');
});

// ---------- Kutlama ----------
function celebrate(p) {
  const s = streak();
  $('#celebrateTitle').textContent = 'Günü tamamladın!';
  $('#toast').hidden = true;
  $('#celebrateText').textContent = s > 1
    ? `${p.done} adımın hepsi tamam. Serin ${s} güne çıktı 🔥 Bu ritim sana çok yakışıyor.`
    : `${p.done} adımın hepsi tamam. Kendine verdiğin sözü tuttun, bunu hak ettin 🌟`;
  $('#celebrate').hidden = false;
  confetti();
}
$('#celebrateClose').addEventListener('click', () => { $('#celebrate').hidden = true; });
function confetti() {
  const c = $('#confetti');
  const ctx = c.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  ctx.scale(dpr, dpr);
  const colors = ['#ff9a5a', '#ff5e7e', '#7b5cff', '#ffd25e', '#2ec4a6', '#5b8cff'];
  const parts = Array.from({ length: 140 }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * 80, y: innerHeight * 0.45,
    vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 15 - 5,
    r: Math.random() * 6 + 4, a: Math.random() * Math.PI, va: (Math.random() - 0.5) * 0.3,
    c: colors[(Math.random() * colors.length) | 0],
  }));
  const t0 = performance.now();
  (function frame(now) {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    parts.forEach((p) => {
      p.vy += 0.38; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c;
      ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore();
    });
    if (now - t0 < 3200 && !$('#celebrate').hidden) requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, innerWidth, innerHeight);
  })(t0);
}

// ---------- Yedek ----------
$('#exportBtn').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify({ app: 'ritmo-diario', v: 1, exported: new Date().toISOString(), data: state }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `ritmo-diario-yedek-${today()}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('Yedek hazırlandı 📦');
});
$('#importInput').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const j = JSON.parse(await file.text());
    const d = j.app === 'ritmo-diario' ? j.data : null;
    if (!d || !Array.isArray(d.routines) || !Array.isArray(d.tasks)) throw new Error('format');
    const prev = state;
    state = { ...blank(), ...d };
    carryOver();
    closeSheets();
    render();
    toast('Yedek geri yüklendi ✅', () => { state = prev; render(); });
  } catch (err) {
    toast('Bu dosya bir Ritmo Diario yedeği değil');
  }
});

// ---------- Olaylar ----------
document.addEventListener('click', (e) => {
  const stp = e.target.closest('[data-step]');
  if (stp) { if (!stp.closest('.item-wrap')?.dataset.swiped) toggleStep(stp.dataset.step, stp); return; }
  const ex = e.target.closest('[data-expand]');
  if (ex) { const id = ex.dataset.expand; expanded.has(id) ? expanded.delete(id) : expanded.add(id); render(); return; }
  const ga = e.target.closest('[data-goto-anytime]');
  if (ga) { taskMode = 'anytime'; setView('tasks'); return; }
  const el = e.target.closest('[data-toggle-routine],[data-toggle-task],[data-edit-task],[data-edit-routine],[data-goto],[data-action],[data-close],[data-tab],[data-week]');
  if (!el) return;
  if (el.closest('.item-wrap')?.dataset.swiped) return;
  const d = el.dataset;
  if (d.toggleRoutine) toggleRoutine(d.toggleRoutine, el);
  else if (d.toggleTask) toggleTask(d.toggleTask, el);
  else if (d.editTask) openTaskForm(d.editTask);
  else if (d.editRoutine) openRoutineForm(d.editRoutine);
  else if (d.goto) setView(d.goto);
  else if (d.action === 'newTask') openTaskForm();
  else if (d.action === 'newRoutine') openRoutineForm();
  else if ('close' in d) closeSheets();
  else if (d.tab) setView(d.tab);
  else if (d.week) { weekOffset = Math.min(0, weekOffset + Number(d.week)); renderWeek(); }
});
$$('.sheet-backdrop').forEach((b) => b.addEventListener('click', (e) => { if (e.target === b) closeSheets(); }));
$('#fab').addEventListener('click', () => (view === 'routines' ? openRoutineForm() : view === 'bucket' ? openDreamForm() : openTaskForm()));
$('#taskMode').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  taskMode = b.dataset.v;
  renderTasks();
});
$('#taskFilter').addEventListener('click', (e) => {
  const b = e.target.closest('.chip'); if (!b) return;
  taskCat = b.dataset.cat;
  $$('#taskFilter .chip').forEach((x) => x.classList.toggle('active', x === b));
  renderTasks();
});
$('#quoteCard').addEventListener('click', () => { quoteShift++; renderToday(); });
$('#settingsBtn').addEventListener('click', () => { applyTheme(); openSheet('#settingsSheet'); });
$('#themeSeg').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  localStorage.setItem(THEME_KEY, b.dataset.v); applyTheme();
});
$('#themeBtn').addEventListener('click', () => {
  const dark = document.documentElement.dataset.theme === 'dark';
  localStorage.setItem(THEME_KEY, dark ? 'light' : 'dark'); applyTheme();
});

// Gün değişince (uygulama açık kalsa da) yenile.
let lastDay = today();
function dayCheck() {
  if (today() !== lastDay) {
    snapshot(lastDay);
    lastDay = today();
    const moved = carryOver();
    render();
    if (moved) toast(`Dünden ${moved} görev bugüne taşındı`);
  }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { dayCheck(); render(); } });
setInterval(dayCheck, 60000);

// ---------- Bucket List ----------
// Başlangıç listesi telefona yalnızca bir kez yazılır; sonra silinen madde geri gelmez.
const DREAM_SEED = [
  ['⚽', 'Premier Lig maçı izlemek canlı olarak'],
  ['🌍', 'Dünyayı gezmek'],
  ['🏀', 'NBA maçı izlemek'],
  ['🚁', 'Helikopter veya uçaktan atlamak'],
  ['🪂', 'Uçaktan paraşütle atlamak'],
  ['🏆', 'Şampiyonlar Ligi maçı izlemek canlı olarak statta'],
  ['🤿', 'Dalış yapmak'],
  ['⛷️', 'Kayak yapmak'],
  ['🏰', "Mont-Saint-Michel'e gitmek"],
  ['🦅', "Beşiktaş'ın maçına gitmek"],
];
const DREAM_EMOJIS = ['🌍', '✈️', '🏝️', '🗼', '🏰', '🗽', '🏔️', '🌋', '🌌', '🎢', '🪂', '🤿', '⛷️', '🏄', '🚀', '⚽', '🏀', '🎸', '🎤', '📚', '🏠', '🚗', '❤️', '🌠'];
const DREAM_GRADS = [
  ['#ff9a5a', '#ff5e7e'], ['#7b5cff', '#5b8cff'], ['#2ec4a6', '#3a86ff'], ['#ff5e7e', '#7b5cff'],
  ['#ffb13b', '#ff6f61'], ['#5b8cff', '#2ec4a6'], ['#c450ff', '#ff5e9a'], ['#00b4d8', '#7b5cff'],
];
let bucketMode = 'open';
let openDreamId = null;
let editingDream = null;
let lastFulfilled = null;

function seedDreams() {
  if (!Array.isArray(state.dreams)) state.dreams = [];
  if (state.dreamsSeeded) return;
  const t = Date.now();
  DREAM_SEED.forEach(([emoji, title], i) => state.dreams.push({ id: uid(), emoji, title, note: '', steps: [], done: false, doneAt: null, memory: '', created: t + i }));
  state.dreamsSeeded = true;
  save();
}

function dreamGrad(d) {
  const i = Math.max(0, state.dreams.indexOf(d)) % DREAM_GRADS.length;
  const [a, b] = DREAM_GRADS[i];
  return `linear-gradient(135deg, ${a}, ${b})`;
}

function niceLongDate(s) {
  if (!s) return '';
  const d = parse(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

function makeStars() {
  const box = $('.stars');
  if (box.childElementCount) return;
  box.innerHTML = Array.from({ length: 26 }, () => {
    const s = Math.random() * 2.5 + 1.5;
    return `<i style="left:${Math.random() * 100}%;top:${Math.random() * 100}%;width:${s}px;height:${s}px;animation-delay:${(Math.random() * 3).toFixed(2)}s;animation-duration:${(2 + Math.random() * 3).toFixed(2)}s"></i>`;
  }).join('');
}

function renderBucket() {
  makeStars();
  const all = state.dreams || [];
  const done = all.filter((d) => d.done);
  $('#bucketCount').textContent = all.length ? `${all.length} hayalden ${done.length} tanesi gerçekleşti` : 'Hayallerini yaz';
  $('#bucketSub').textContent = !all.length ? 'İlk hayalini + ile ekle 🌠'
    : done.length === all.length ? 'Hepsini yaşadın! Yeni hayaller ekleme zamanı 🌟'
    : done.length ? 'Her biri yaşanmış bir hikâye. Sırada ne var?' : 'Hepsi bir gün gerçek olacak. İlk adımı seç ✨';
  requestAnimationFrame(() => { $('#bucketBar').style.width = `${all.length ? Math.round((done.length / all.length) * 100) : 0}%`; });
  $$('#bucketMode button').forEach((b) => b.classList.toggle('active', b.dataset.v === bucketMode));

  const list = bucketMode === 'done'
    ? done.sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || ''))
    : all.filter((d) => !d.done);
  let html = list.map((d, i) => {
    const steps = d.steps || [];
    const sd = steps.filter((x) => x.done).length;
    const pulse = d.id === lastFulfilled ? 'pulse' : '';
    return `<button class="dream ${d.done ? 'done' : ''} ${pulse}" data-dream="${d.id}" style="background:${dreamGrad(d)};animation-delay:${Math.min(i, 12) * 55}ms">
      ${d.done ? '<span class="d-check">✓</span>' : ''}
      <span class="d-emoji">${esc(d.emoji || '🌠')}</span>
      <span><span class="d-title">${esc(d.title)}</span>
      ${d.done ? `<span class="d-date">🏆 ${esc(niceLongDate(d.doneAt))}</span>`
        : steps.length ? `<span class="d-steps">${sd}/${steps.length} adım</span><span class="d-bar"><i style="width:${Math.round((sd / steps.length) * 100)}%"></i></span>` : ''}</span>
    </button>`;
  }).join('');
  if (bucketMode === 'open') html += `<button class="dream add" data-dream-add="1" style="animation-delay:${Math.min(list.length, 12) * 55}ms"><span class="d-emoji">＋</span><span class="d-title">Yeni hayal ekle</span></button>`;
  $('#bucketGrid').innerHTML = html;
  lastFulfilled = null;
  const empty = bucketMode === 'done' && !list.length;
  $('#bucketEmpty').hidden = !empty;
  $('#bucketEmpty').innerHTML = '<div class="empty-icon">🏆</div><strong>İlk hayalin seni bekliyor</strong><p class="hint">Bir hayalini gerçekleştirdiğinde burada tarihi ve anı notuyla parlayacak.</p>';
}

function openDream(id) {
  const d = state.dreams.find((x) => x.id === id);
  if (!d) return;
  openDreamId = id;
  $('#dreamTop').style.background = d.done ? 'linear-gradient(135deg, #ffd25e, #ffb13b 50%, #ff8a3d)' : dreamGrad(d);
  $('#dreamEmoji').textContent = d.emoji || '🌠';
  $('#dreamTitle').textContent = d.title;
  $('#dreamBadge').hidden = !d.done;
  $('#dreamBadge').textContent = d.done ? `🏆 ${niceLongDate(d.doneAt)} tarihinde gerçekleşti` : '';
  $('#dreamNote').hidden = !d.note;
  $('#dreamNote').textContent = d.note || '';
  $('#dreamMemory').hidden = !(d.done && d.memory);
  $('#dreamMemory').innerHTML = d.memory ? `<b>Anı notu</b>${esc(d.memory)}` : '';
  renderDreamSteps(d);
  $('#fulfillBox').hidden = true;
  $('#fulfillBtn').hidden = d.done;
  $('#dreamUndoBtn').hidden = !d.done;
  openSheet('#dreamSheet');
}

function renderDreamSteps(d) {
  const steps = d.steps || [];
  $('#dreamStepsBox').hidden = !steps.length;
  $('#dreamStepsCount').textContent = steps.length ? `· ${steps.filter((x) => x.done).length}/${steps.length}` : '';
  $('#dreamSteps').innerHTML = steps.map((x) => `<div class="item-wrap"><div class="item"><button class="step ${x.done ? 'on' : ''}" data-dstep="${x.id}" style="flex:1"><span class="mini">${CHECK_SVG}</span><span class="st">${esc(x.title)}</span></button></div></div>`).join('');
}

$('#dreamSteps').addEventListener('click', (e) => {
  const b = e.target.closest('[data-dstep]');
  const d = state.dreams.find((x) => x.id === openDreamId);
  if (!b || !d) return;
  const st = d.steps.find((x) => x.id === b.dataset.dstep);
  st.done = !st.done;
  if (st.done) haptic();
  save();
  renderDreamSteps(d);
  if (d.steps.every((x) => x.done) && !d.done) toast('Tüm adımlar hazır! Sıra o anı yaşamakta ✨');
  if (view === 'bucket') renderBucket();
});

$('#fulfillBtn').addEventListener('click', () => {
  $('#fulfillBtn').hidden = true;
  $('#fulfillBox').hidden = false;
  $('#fulfillDate').value = today();
  $('#fulfillMemory').value = '';
  setTimeout(() => $('#fulfillBox').scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
});
$('#fulfillSave').addEventListener('click', () => {
  const d = state.dreams.find((x) => x.id === openDreamId);
  if (!d) return;
  d.done = true;
  d.doneAt = $('#fulfillDate').value || today();
  d.memory = $('#fulfillMemory').value.trim();
  (d.steps || []).forEach((x) => { x.done = true; });
  haptic();
  save();
  closeSheets();
  lastFulfilled = d.id;
  bucketMode = 'done';
  renderBucket();
  const all = state.dreams.length;
  const n = state.dreams.filter((x) => x.done).length;
  $('#celebrateTitle').textContent = 'Bir hayal gerçek oldu!';
  $('#celebrateText').textContent = `${d.emoji || '🌠'} ${d.title}. Artık ${all} hayalinden ${n} tanesini yaşadın. Bu anı hep seninle 🌟`;
  $('.celebrate-emoji').textContent = '🌠';
  $('#toast').hidden = true;
  $('#celebrate').hidden = false;
  confetti();
  starBurst();
});
$('#dreamUndoBtn').addEventListener('click', () => {
  const d = state.dreams.find((x) => x.id === openDreamId);
  if (!d) return;
  const prev = { doneAt: d.doneAt, memory: d.memory };
  d.done = false; d.doneAt = null;
  save();
  closeSheets();
  render();
  toast('Hayal listene geri döndü', () => { d.done = true; d.doneAt = prev.doneAt; d.memory = prev.memory; render(); });
});
$('#celebrateClose').addEventListener('click', () => { $('.celebrate-emoji').textContent = '🎉'; });

function starBurst() {
  const cx = innerWidth / 2, cy = innerHeight * 0.4;
  ['⭐', '✨', '🌟', '💫'].forEach((e) => {
    for (let i = 0; i < 4; i++) {
      const s = document.createElement('span');
      s.className = 'star-burst';
      s.textContent = e;
      const a = Math.random() * Math.PI * 2, r = 120 + Math.random() * 140;
      s.style.left = `${cx}px`; s.style.top = `${cy}px`;
      s.style.setProperty('--dx', `${Math.cos(a) * r}px`);
      s.style.setProperty('--dy', `${Math.sin(a) * r}px`);
      s.style.animationDelay = `${Math.random() * 0.25}s`;
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 1500);
    }
  });
}

// Form
$('#dreamEmojiPick').innerHTML = DREAM_EMOJIS.map((e) => `<button type="button">${e}</button>`).join('');
$('#dreamEmojiPick').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) $('#dreamForm').emoji.value = b.textContent; });
function addDreamStepRow(title, id = uid(), done = false) {
  const row = document.createElement('div');
  row.className = 'step-edit';
  row.dataset.sid = id;
  row.dataset.done = done ? '1' : '';
  row.innerHTML = '<input maxlength="100"><button type="button" class="step-del" aria-label="Adımı sil">✕</button>';
  row.querySelector('input').value = title;
  row.querySelector('.step-del').onclick = () => row.remove();
  $('#dreamStepsEdit').appendChild(row);
}
function addDreamStepFromInput() {
  const v = $('#dreamStepNew').value.trim();
  if (!v) return;
  addDreamStepRow(v);
  $('#dreamStepNew').value = '';
}
$('#dreamStepAdd').addEventListener('click', addDreamStepFromInput);
$('#dreamStepNew').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addDreamStepFromInput(); } });
$('#dreamStepsEdit').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });

function openDreamForm(id) {
  const f = $('#dreamForm');
  const d = id ? state.dreams.find((x) => x.id === id) : null;
  editingDream = d;
  f.reset();
  $('#dreamFormTitle').textContent = d ? 'Hayali düzenle' : 'Yeni hayal';
  f.emoji.value = d?.emoji || '';
  f.title.value = d?.title || '';
  f.note.value = d?.note || '';
  $('#dreamStepsEdit').innerHTML = '';
  (d?.steps || []).forEach((x) => addDreamStepRow(x.title, x.id, x.done));
  $('#dreamStepNew').value = '';
  $('#dreamDelete').hidden = !d;
  closeSheets();
  openSheet('#dreamFormSheet');
  if (!d) setTimeout(() => f.title.focus(), 250);
}
$('#dreamForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target;
  const title = f.title.value.trim();
  if (!title) return;
  addDreamStepFromInput();
  const steps = $$('#dreamStepsEdit .step-edit').map((r) => ({ id: r.dataset.sid, title: r.querySelector('input').value.trim(), done: r.dataset.done === '1' })).filter((x) => x.title);
  const data = { emoji: f.emoji.value.trim() || '🌠', title, note: f.note.value.trim(), steps };
  if (editingDream) Object.assign(editingDream, data);
  else {
    state.dreams.push({ id: uid(), ...data, done: false, doneAt: null, memory: '', created: Date.now() });
    bucketMode = 'open';
    toast('Yeni hayal listende 🌠');
  }
  closeSheets();
  render();
});
$('#dreamDelete').addEventListener('click', () => {
  const d = editingDream;
  closeSheets();
  if (!d) return;
  const i = state.dreams.indexOf(d);
  state.dreams.splice(i, 1);
  render();
  toast('Hayal silindi', () => { state.dreams.splice(i, 0, d); render(); });
});
$('#dreamEditBtn').addEventListener('click', () => openDreamForm(openDreamId));

$('#bucketGrid').addEventListener('click', (e) => {
  const add = e.target.closest('[data-dream-add]');
  if (add) return openDreamForm();
  const b = e.target.closest('[data-dream]');
  if (b) { haptic(); openDream(b.dataset.dream); }
});
$('#bucketMode').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  bucketMode = b.dataset.v;
  renderBucket();
});

// ---------- Yıllık takvim ----------
function dayPct(d) {
  const e = state.log[d];
  if (!e) return null;
  const total = (e.rt || 0) + (e.tt || 0);
  if (!total) return null;
  return Math.round((((e.rd || 0) + (e.td || 0)) / total) * 100);
}
function level(p) {
  if (p === null || p === 0) return 0;
  if (p >= 100) return 4;
  if (p >= 67) return 3;
  if (p >= 34) return 2;
  return 1;
}

function renderYear() {
  const t = today();
  snapshot(t);
  const y = yearShown;
  const nowY = new Date().getFullYear();
  $('#yearLabel').textContent = String(y);
  $$('[data-year="1"]').forEach((b) => { b.style.visibility = y >= nowY ? 'hidden' : ''; });
  let full = 0, active = 0, sum = 0;
  let best = null;
  let html = '';
  for (let m = 0; m < 12; m++) {
    const first = new Date(y, m, 1);
    const days = new Date(y, m + 1, 0).getDate();
    const lead = (first.getDay() + 6) % 7; // Pazartesi başlangıç
    let mSum = 0, mCnt = 0, mFull = 0;
    let cells = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pa'].map((w) => `<span class="wd">${w}</span>`).join('');
    cells += '<span class="yd blank"></span>'.repeat(lead);
    for (let d = 1; d <= days; d++) {
      const key = `${y}-${pad(m + 1)}-${pad(d)}`;
      const fut = key > t;
      const p = fut ? null : dayPct(key);
      if (p !== null) { active++; sum += p; mSum += p; mCnt++; if (p >= 100) { full++; mFull++; } }
      cells += `<button class="yd lv${level(p)} ${key === t ? 'today' : ''} ${fut ? 'fut' : ''}" data-yday="${key}" aria-label="${d} ${MONTHS[m]}"></button>`;
    }
    const mAvg = mCnt ? Math.round(mSum / mCnt) : null;
    if (mAvg !== null && (!best || mAvg > best.avg)) best = { m, avg: mAvg };
    const isFuture = new Date(y, m, 1) > new Date();
    const isCur = y === nowY && m === new Date().getMonth();
    html += `<div class="ymonth ${isFuture ? 'future' : ''} ${isCur ? 'current' : ''}" style="animation-delay:${m * 45}ms">
      <div class="ymonth-head"><strong>${MONTHS[m]}</strong><span>${mFull ? `🔥 ${mFull}` : mAvg !== null ? `${mAvg}%` : ''}</span></div>
      <div class="ydays">${cells}</div></div>`;
  }
  $('#yearGrid').innerHTML = html;
  $('#yFull').textContent = `${full} 🌟`;
  $('#yActive').textContent = active;
  $('#yAvg').textContent = `${active ? Math.round(sum / active) : 0}%`;
  $('#yBest').textContent = best ? MONTHS[best.m] : '–';
  $('#yearNote').textContent = !active
    ? 'Bu yıl için henüz kayıt yok. Tamamladığın her gün burada bir renk olacak 🌱'
    : full
      ? `Bu yıl ${full} günü eksiksiz tamamladın. Her renkli kare, kendine verdiğin bir sözün izi ✨`
      : 'Her renkli kare, ritmine bir adım daha yaklaştığın bir gün. Takvim doldukça yılın parlayacak ✨';
}

$('#statsMode').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  statsMode = b.dataset.v;
  $('#yearPane').hidden = statsMode !== 'year';
  $('#weekPane').hidden = statsMode === 'year';
  render();
});
$('#yearPane').addEventListener('click', (e) => {
  const nav = e.target.closest('[data-year]');
  if (nav) {
    yearShown = Math.min(new Date().getFullYear(), yearShown + Number(nav.dataset.year));
    renderYear();
    return;
  }
  const c = e.target.closest('[data-yday]');
  if (!c || c.classList.contains('fut')) return;
  const key = c.dataset.yday;
  const e2 = state.log[key];
  const p = dayPct(key);
  const d = parse(key);
  const label = `${d.getDate()} ${MONTHS[d.getMonth()]} ${DAY_LONG[d.getDay()]}`;
  if (p === null) toast(`${label}: kayıt yok`);
  else toast(`${label}: ${(e2.rd || 0) + (e2.td || 0)}/${(e2.rt || 0) + (e2.tt || 0)} tamam · %${p}${p === 100 ? ' 🌟' : ''}`);
});

// ---------- Renk temaları ----------
const COLOR_KEY = 'ritmo-diario:color';
const COLOR_THEMES = [
  { id: 'klasik', name: 'Klasik', colors: ['#ff9a5a', '#ff5e7e', '#7b5cff'] },
  { id: 'okyanus', name: 'Okyanus', colors: ['#64d2ff', '#0a84ff', '#0a5fd1'] },
  { id: 'portakal', name: 'Portakal', colors: ['#ffc56b', '#ff8a1f', '#e8620c'] },
  { id: 'suyesili', name: 'Su yeşili', colors: ['#7be0d4', '#12b5a6', '#0a8378'] },
  { id: 'bereket', name: 'Bereket', colors: ['#c9a227', '#3f9a62', '#0f7a5c'] },
  { id: 'lavanta', name: 'Lavanta', colors: ['#c9b8ff', '#8b6cf0', '#6544d6'] },
  { id: 'gul', name: 'Gül kurusu', colors: ['#f4b6c2', '#d9577a', '#b8385e'] },
  { id: 'gunbatimi', name: 'Gün batımı', colors: ['#ffb35c', '#f2643d', '#b44fd1'] },
  { id: 'gece', name: 'Gece mavisi', colors: ['#1fb6c9', '#3a5bd9', '#2a3f9e'] },
];
function applyColor() {
  const c = localStorage.getItem(COLOR_KEY) || 'klasik';
  document.documentElement.dataset.color = c;
  $$('#colorGrid button').forEach((b) => b.classList.toggle('active', b.dataset.c === c));
}
$('#colorGrid').innerHTML = COLOR_THEMES.map((t) => `<button type="button" class="theme-chip" data-c="${t.id}"><span class="swatch" style="background:linear-gradient(135deg, ${t.colors.join(', ')})"></span><span>${t.name}</span></button>`).join('');
$('#colorGrid').addEventListener('click', (e) => {
  const b = e.target.closest('[data-c]'); if (!b) return;
  localStorage.setItem(COLOR_KEY, b.dataset.c);
  applyColor();
  haptic();
  render();
});
applyColor();

// ---------- Başlat ----------
applyTheme();
seedDreams();
const movedAtStart = carryOver();
setView('today');
if (movedAtStart) toast(`Yetişmeyen ${movedAtStart} görev bugüne taşındı, sorun değil 🌿`);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
