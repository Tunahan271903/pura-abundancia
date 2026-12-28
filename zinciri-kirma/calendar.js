// Takvim hesapları ve şeklin geometrisi. DOM'a dokunmaz, tests/ altında sınanır.
export const WEEKS = 52;
export const START = [2027, 0, 4]; // İlk halka: 4 Ocak 2027 Pazartesi
export const GOAL = 4;

const pad = n => String(n).padStart(2, '0');
/** Yerel tarihi YYYY-MM-DD yapar (toISOString saat dilimi kaydırır). */
export const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const dayOf = (week, day) => new Date(START[0], START[1], START[2] + week * 7 + day);

/** Tarihin düştüğü halka; yıl başlamadan eksi, bittikten sonra 52 ve üstü. */
export function weekOf(date) {
  const utc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor((utc - Date.UTC(...START)) / 864e5 / 7);
}

export function countWeek(days, week) {
  let n = 0;
  for (let d = 0; d < 7; d++) if (days.has(key(dayOf(week, d)))) n++;
  return n;
}

export function totals(days) {
  let suns = 0, marked = 0;
  for (let w = 0; w < WEEKS; w++) {
    const n = countWeek(days, w);
    marked += n;
    if (n >= GOAL) suns++;
  }
  return { suns, marked };
}

// ∞: merkezleri ±D'de iki çember ve ortadan geçen iki ortak teğet.
const R = 185, D = 290;
const A = Math.asin(R / D), L = Math.sqrt(D * D - R * R);
const ARC = R * (Math.PI + 2 * A), LOOP = 2 * L + ARC;

/** Sol ilmekte s uzunluğundaki nokta: ortadan sol üste, üstten dolanıp geri. */
function onLoop(s) {
  if (s <= L) return [-s * Math.cos(A), -s * Math.sin(A)];
  if (s >= L + ARC) { const r = LOOP - s; return [-r * Math.cos(A), r * Math.sin(A)]; }
  const t = Math.PI / 2 - A + (s - L) / R; // çemberin sağından saat yönünün tersine
  return [-D + R * Math.cos(t), -R * Math.sin(t)];
}

/** 52 halkanın yeri. İlki tam ortada, 26'sı sol ilmekte, 25'i sağda. */
export function layout(portrait) {
  const turn = ([x, y]) => portrait ? [-y, x] : [x, y];
  return Array.from({ length: WEEKS }, (_, i) => {
    if (i === 0) return turn([0, 0]);
    if (i <= 26) return turn(onLoop(LOOP * i / 27));
    const [x, y] = onLoop(LOOP * (i - 26) / 26);
    return turn([-x, y]);
  });
}
export const LOOP_CENTER = D;
