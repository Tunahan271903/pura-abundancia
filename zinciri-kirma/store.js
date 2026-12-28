// Kayıt katmanı. Claude'da yayınlanan sürüm hesaba bağlı özel veritabanını,
// kendi başına açılan sürüm tarayıcının localStorage'ını kullanır.
// Zincir: { id, name, measure, yearName, days: ['2027-01-04', …], created }
const KEY = 'zinciri-kirma-2027';
const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';

/** Dışarıdan gelen (yedek, veritabanı) kaydı beklenen biçime sokar. */
export function clean(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const days = Array.isArray(raw.days) ? raw.days.filter(d => /^\d{4}-\d\d-\d\d$/.test(d)) : [];
  return {
    id: /^[\w-]{1,64}$/.test(raw.id) ? raw.id : newId(),
    name: str(raw.name, 40), measure: str(raw.measure, 40), yearName: str(raw.yearName, 30),
    days: [...new Set(days)].sort(), created: Number(raw.created) || 0,
  };
}
export const newId = () => 'z' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const order = list => list.filter(Boolean).sort((a, b) => a.created - b.created);

function localStore(onChange) {
  const read = () => {
    try { return order((JSON.parse(localStorage.getItem(KEY)) || []).map(clean)); } catch { return []; }
  };
  const write = list => { localStorage.setItem(KEY, JSON.stringify(list)); };
  addEventListener('storage', e => { if (e.key === KEY) onChange(read()); });
  onChange(read());
  return {
    async put(c) { write([...read().filter(x => x.id !== c.id), c]); },
    async remove(id) { write(read().filter(x => x.id !== id)); },
  };
}

async function cloudStore(onChange, onError) {
  const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
  if (!db || !user) throw new Error('no db');
  const id = await user.id();
  if (!id) throw new Error('no user');
  const path = 'data/users/' + id;
  let pending = 0, last = null, chain = Promise.resolve();
  // Kendi yazdığımız bitmeden gelen anlık görüntü eskidir, ekrana basılmaz.
  const show = () => { if (!pending && last) onChange(last); };
  const write = fn => {
    pending++;
    const p = chain.then(fn);
    chain = p.catch(() => {}).then(() => { pending--; show(); });
    return p;
  };
  await new Promise((ok, fail) => {
    const timer = setTimeout(() => fail(new Error('timeout')), 15000);
    db.collection(path).onSnapshot(snap => {
      if (snap.metadata?.fromCache && !snap.docs.length) return;
      clearTimeout(timer);
      last = order(snap.docs.map(d => clean({ ...d.data(), id: d.id })));
      show(); ok();
    }, e => { clearTimeout(timer); fail(e); onError(); });
  });
  return {
    put: c => write(() => db.doc(path + '/' + c.id).set(c)),
    remove: cid => write(() => db.doc(path + '/' + cid).delete()),
  };
}

export const inClaude = typeof globalThis.claude?.use === 'function';
export const openStore = (onChange, onError) =>
  inClaude ? cloudStore(onChange, onError) : Promise.resolve(localStore(onChange));
