import { WEEKS, GOAL, key, dayOf, weekOf, countWeek, totals, layout, LOOP_CENTER } from './calendar.js';
import { openStore, inClaude, clean, newId } from './store.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const DAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const DAYNAMES = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
const label = d => `${d.getDate()} ${MONTHS[d.getMonth()]}`;
const blank = () => ({ id: newId(), name: '', measure: '', yearName: '', days: [], created: Date.now() });

let store = null, chains = [], current = blank(), editing = null, asked = false;
let now = new Date(), selected = clampWeek(weekOf(now));
const practice = new Set(); // Yıl başlamadan denenen halka, kaydedilmez.
const narrow = matchMedia('(max-width: 640px)');

function clampWeek(w) { return Math.max(0, Math.min(WEEKS - 1, w)); }
const early = () => weekOf(now) < 0;
const daysOf = () => new Set(current.days);

/* ---------- Çizim ---------- */
function ringParts(n, r, ray, angle = 0) {
  const at = q => { const t = q * Math.PI / 2 - Math.PI / 2; return `${r * Math.cos(t)} ${r * Math.sin(t)}`; };
  let s = `<circle class="base" r="${r}"/>`;
  if (n >= GOAL) s += `<circle class="arc" r="${r}"/>`;
  else if (n > 0) s += `<path class="arc" d="M${at(0)}A${r} ${r} 0 ${n > 2 ? 1 : 0} 1 ${at(n)}"/>`;
  [0, -38, 38].forEach((a, i) => {
    s += `<line class="ray${n > GOAL + i ? ' on' : ''}" y1="${-r - 4}" y2="${-r - 4 - ray}" transform="rotate(${angle + a})"/>`;
  });
  return s;
}

function written(x, y, lines, value, id, aria) {
  const long = value.length > 16;
  return `<g class="write" id="${id}" role="button" tabindex="0" aria-label="${esc(aria)}" transform="translate(${x} ${y})">
    <rect x="-120" y="-60" width="240" height="105" fill="transparent"/>
    <text class="q" y="-38">${lines[0]}</text><text class="q" y="-19">${lines[1]}</text>
    <text class="a${value ? '' : ' empty'}" y="${value ? 19 : 16}"${long ? ' textLength="220" lengthAdjust="spacingAndGlyphs"' : ''}>${esc(value || 'yazmak için dokun')}</text>
    <line x1="-105" x2="105" y1="27" y2="27"/></g>`;
}

function drawPoster() {
  const tall = narrow.matches, pts = layout(tall), days = daysOf(), thisWeek = weekOf(now);
  const box = tall ? '-218 -508 436 1016' : '-508 -218 1016 436';
  const C = LOOP_CENTER;
  const loops = tall ? [[0, -C], [0, C]] : [[-C, 0], [C, 0]];
  let s = `<path class="link" d="M${pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L')}Z"/>`;
  let lastMonth = -1;
  pts.forEach(([x, y], i) => {
    const date = dayOf(i, 0), n = countWeek(days, i), [cx, cy] = loops[i <= 26 ? 0 : 1];
    const len = Math.hypot(cx - x, cy - y), ix = (cx - x) / len, iy = (cy - y) / len;
    const out = i === 0 ? 0 : Math.atan2(-ix, iy) * 180 / Math.PI;
    if (date.getMonth() !== lastMonth) {
      lastMonth = date.getMonth();
      let lx = x + ix * 28, ly = y + iy * 30 + 5, a = ix > .45 ? 'start' : ix < -.45 ? 'end' : 'middle';
      if (i === 0) [lx, ly, a] = tall ? [38, 5, 'start'] : [0, -58, 'middle'];
      if (i === 26) [lx, ly, a] = tall ? [0, -72, 'middle'] : [-66, 5, 'end'];
      s += `<text class="month" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${a}">${MONTHS[lastMonth].toLocaleUpperCase('tr')}</text>`;
    }
    const state = n >= GOAL ? 'tamamlandı' : i > thisWeek ? 'henüz gelmedi' : `${n} gün`;
    s += `<g class="w${n ? ' started' : ''}${n >= GOAL ? ' full' : ''}${i === selected ? ' sel' : ''}" data-w="${i}" role="button"
      tabindex="${i === selected ? 0 : -1}" aria-label="${label(date)} haftası, ${state}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">
      <circle r="24" fill="transparent"/><circle class="halo" r="21"/>${ringParts(n, 15.5, 5, out)}<text class="n" y="5">${date.getDate()}</text></g>`;
  });
  s += written(...loops[0], ['Sonucunu hazır verseler bile', 'yapmak istediğim şey'], current.name, 'w-name', `Yapmak istediğim şey: ${current.name || 'boş'}. Düzenle`);
  s += written(...loops[1], ['Bir yıl sonra bu yılı', 'hangi adla anacağım?'], current.yearName && current.yearName + ' yıl', 'w-year', `Yılın adı: ${current.yearName || 'boş'}. Düzenle`);
  $('poster').innerHTML = `<svg viewBox="${box}" role="group" aria-label="52 haftalık sonsuzluk takvimi">${s}</svg>`;
}

function statusText(n, week) {
  if (early()) {
    if (week > 0) return 'Bu halkanın haftası henüz gelmedi.';
    const lead = 'İlk halka 4 Ocak Pazartesi açılıyor. ';
    return n ? lead + `Alıştırma halkanda ${n} gün var, kaydedilmez.` : lead + 'O güne kadar aşağıdaki günlere dokunup dene, kaydedilmez.';
  }
  const w = weekOf(now);
  if (week > w) return 'Bu halkanın haftası henüz gelmedi.';
  if (n === 7) return 'Yedi gün, güneşin bütün ışınları tamam.';
  if (n > GOAL) return `Halka kapandı, güneşe ${n - GOAL} ışın eklendi.`;
  if (n === GOAL) return week === w ? 'Halka kapandı. Bundan sonrası ışın, keyfine kalmış.' : 'Halka kapandı.';
  if (week < w) return n ? 'Yarım kalan hafta yarım kalsın. Sıradaki halkadan devam.' : 'Bu hafta boş geçti. Sıradaki halkadan devam.';
  return n ? `${n} gün oldu, halkanın kapanmasına ${GOAL - n} gün var.` : 'Bu haftanın halkası seni bekliyor. Dört gün yeter.';
}

function drawWeek() {
  const trial = early() && selected === 0, days = trial ? practice : daysOf();
  const n = countWeek(days, selected), todayKey = key(now);
  $('ring').innerHTML = ringParts(n, 20, 5);
  $('ring').classList.toggle('full', n >= GOAL);
  const a = dayOf(selected, 0), b = dayOf(selected, 6);
  $('weekname').textContent = a.getMonth() === b.getMonth() ? `${a.getDate()}–${label(b)}` : `${label(a)} – ${label(b)}`;
  $('status').textContent = statusText(n, selected);
  $('prev').disabled = selected === 0;
  $('next').disabled = selected === WEEKS - 1;
  const focus = document.activeElement?.dataset?.day;
  $('days').innerHTML = DAYS.map((name, i) => {
    const d = dayOf(selected, i), k = key(d), on = days.has(k);
    return `<button type="button" data-day="${k}" aria-pressed="${on}" aria-label="${DAYNAMES[i]}, ${label(d)}"
      class="${k === todayKey ? 'now' : ''}"${!trial && k > todayKey ? ' disabled' : ''}>${name}<b>${d.getDate()}</b></button>`;
  }).join('');
  if (focus) document.querySelector(`[data-day="${focus}"]`)?.focus();

  const w = weekOf(now), inYear = w >= 0 && w < WEEKS, done = daysOf().has(todayKey);
  $('today').hidden = !inYear;
  $('today').classList.toggle('done', done);
  $('today').textContent = done ? 'Bugün tamam, geri al' : 'Bugün yaptım' + (current.measure ? `: ${current.measure}` : '');
  const t = totals(daysOf());
  $('total').textContent = t.marked ? `${t.marked} gün, ${t.suns} güneş` : '';
}

function drawChains() {
  const list = chains.some(c => c.id === current.id) ? chains : [...chains, current];
  $('chains').innerHTML = list.map(c =>
    `<button type="button" data-id="${esc(c.id)}" aria-current="${c.id === current.id}">${esc(c.name || 'İlk zincirim')}</button>`
  ).join('') + '<button type="button" class="add">+ Yeni zincir</button>';
}

function draw() {
  const el = document.activeElement, hold = el?.closest?.('#poster g');
  drawChains(); drawPoster(); drawWeek();
  if (hold) (hold.id ? $(hold.id) : document.querySelector('.w.sel'))?.focus();
}

/* ---------- Kayıt ---------- */
let toastTimer;
function toast(text) {
  $('toast').textContent = text; $('toast').hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 5000);
}
const failed = () => toast('Kaydedilemedi. Bağlantını kontrol edip yeniden dene.');

function save(chain) {
  if (!store) { toast('Kayıtların yükleniyor, birazdan dene.'); return false; }
  current = chain;
  chains = chains.some(c => c.id === chain.id) ? chains.map(c => c.id === chain.id ? chain : c) : [...chains, chain];
  store.put(chain).catch(failed);
  draw();
  return true;
}

function toggle(k) {
  if (early()) { practice.has(k) ? practice.delete(k) : practice.add(k); drawWeek(); return; }
  if (k > key(now)) return;
  const days = daysOf();
  days.has(k) ? days.delete(k) : days.add(k);
  save({ ...current, days: [...days].sort() });
}

function received(list) {
  chains = list;
  current = list.find(c => c.id === current.id) || list[0] || (current.days.length || current.name ? blank() : current);
  draw();
}

/* ---------- Etkileşim ---------- */
function select(w, focus) {
  selected = clampWeek(w); draw();
  if (focus) document.querySelector('.w.sel')?.focus();
}
function openEdit(chain, field = 'f-name') {
  if (!store) { toast('Kayıtların yükleniyor, birazdan dene.'); return; }
  editing = chain; asked = false;
  const known = chains.some(c => c.id === chain.id);
  $('edit-title').textContent = known ? 'Zinciri düzenle' : 'Yeni zincir';
  $('f-name').value = chain.name; $('f-measure').value = chain.measure; $('f-year').value = chain.yearName;
  $('delete').hidden = !known; $('delete').textContent = 'Zinciri sil';
  $('edit').showModal(); $(field).focus();
}

$('poster').addEventListener('click', e => {
  const w = e.target.closest('.w'), t = e.target.closest('.write');
  if (w) {
    select(+w.dataset.w);
    // Telefonda günler şeklin altında kalıyor, seçilen haftayı göster.
    if (narrow.matches) $('week').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  } else if (t) openEdit(current, t.id === 'w-year' ? 'f-year' : 'f-name');
});
$('poster').addEventListener('keydown', e => {
  const g = e.target.closest('.w, .write');
  if (!g) return;
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); g.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (step && g.dataset.w) { e.preventDefault(); select(+g.dataset.w + step, true); }
});
$('days').addEventListener('click', e => { const b = e.target.closest('button'); if (b) toggle(b.dataset.day); });
$('today').addEventListener('click', () => { now = new Date(); selected = clampWeek(weekOf(now)); toggle(key(now)); });
$('prev').addEventListener('click', () => select(selected - 1));
$('next').addEventListener('click', () => select(selected + 1));
$('chains').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.classList.contains('add')) { openEdit(blank()); return; }
  current = chains.find(c => c.id === b.dataset.id) || current; draw();
});
$('form').addEventListener('submit', e => {
  const name = $('f-name').value.trim();
  if (!name) { e.preventDefault(); return; }
  // Düzenleme açıkken başka cihazdan gelen günler kaybolmasın diye güncel kayda yazılır.
  const base = chains.find(c => c.id === editing.id) || editing;
  save({ ...base, name, measure: $('f-measure').value.trim(), yearName: $('f-year').value.trim() });
});
$('cancel').addEventListener('click', () => $('edit').close());
$('delete').addEventListener('click', () => {
  if (!asked) { asked = true; $('delete').textContent = 'Emin misin? Günler de silinir'; return; }
  const id = editing.id;
  chains = chains.filter(c => c.id !== id);
  current = chains[0] || blank();
  store.remove(id).catch(failed);
  $('edit').close(); draw();
});

$('export').addEventListener('click', async () => {
  const data = JSON.stringify({ app: 'zinciri-kirma', year: 2027, chains }, null, 2), filename = 'zinciri-kirma-2027-yedek.json';
  if (inClaude) {
    const d = await claude.use('downloads');
    if (!d) { toast('Bu görünümde indirme yapılamıyor.'); return; }
    d.save({ filename, data }).catch(() => {});
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$('import').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async () => {
  const file = $('file').files[0]; $('file').value = '';
  if (!file) return;
  try {
    if (!store) throw 0;
    const raw = JSON.parse(await file.text());
    if (raw?.app !== 'zinciri-kirma' || !Array.isArray(raw.chains)) throw 0;
    const list = raw.chains.map(clean).filter(Boolean);
    for (const c of list) {
      // Var olan zincirin günleri silinmez, yedekle birleştirilir.
      const old = chains.find(x => x.id === c.id);
      save(old ? { ...old, days: [...new Set([...old.days, ...c.days])].sort() } : c);
    }
    toast(`${list.length} zincir yüklendi.`);
  } catch { toast('Bu dosya bir Zinciri Kırma yedeği gibi görünmüyor.'); }
});

// Sayfa gece açık kalırsa yeni güne geç.
function tick() {
  const t = new Date();
  if (key(t) === key(now)) return;
  const follow = selected === clampWeek(weekOf(now));
  now = t; if (follow) selected = clampWeek(weekOf(now));
  draw();
}
setInterval(tick, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
narrow.addEventListener('change', draw);

draw();
openStore(received, failed).then(s => { store = s; }, () => toast('Kayıtlarına ulaşılamadı. Sayfayı yenileyip tekrar dene.'));
if (!inClaude && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
