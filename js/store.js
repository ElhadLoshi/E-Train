// Archivio sul telefono (localStorage). Una voce per giorno: il salvataggio è immediato
// e un giorno rovinato non porta via gli altri. Il prefisso serve perché github.io
// è condiviso da tutti i siti dello stesso account.
import { isIso, clone } from './util.js';

const P = 'etrain:';
const cache = new Map();
let logKeys = null;
let onError = () => {};
export const onStoreError = f => { onError = f; };

function read(key, def) {
  if (cache.has(key)) return cache.get(key);
  let v = def;
  try { const s = localStorage.getItem(P + key); if (s != null) v = JSON.parse(s); }
  catch (e) { console.error('Voce illeggibile', key, e); }
  cache.set(key, v);
  return v;
}
// chi tiene la copia su GitHub vuole sapere cosa cambia; silently() è per quello che arriva già da lì
let onWrite = () => {}, quiet = false;
export const onStoreWrite = f => { onWrite = f; };
export function silently(f) { quiet = true; try { return f(); } finally { quiet = false; } }
function write(key, v) {
  cache.set(key, v);
  if (key.startsWith('log:')) logKeys = null;
  try {
    if (v == null) localStorage.removeItem(P + key); else localStorage.setItem(P + key, JSON.stringify(v));
    if (!quiet) onWrite(key);
    return true;
  } catch (e) { console.error(e); onError(e); return false; }
}
// un'altra scheda ha scritto: si rilegge dal disco
addEventListener('storage', e => { if (!e.key) cache.clear(); else if (e.key.startsWith(P)) { cache.delete(e.key.slice(P.length)); logKeys = null; } });

/* ---- giorni ---- */
export function logDates() {
  if (!logKeys) {
    logKeys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k.startsWith(P + 'log:') && isIso(k.slice(P.length + 4))) logKeys.push(k.slice(P.length + 4));
    }
    logKeys.sort();
  }
  return logKeys;
}
export const getLog = date => read('log:' + date, null);
export function saveLog(date, log) {
  const isNew = !logDates().includes(date);
  const ok = write('log:' + date, { ...log, date, ts: Date.now() });
  if (isNew) logKeys = null;
  return ok;
}
export function deleteLog(date) { write('log:' + date, null); logKeys = null; }

/* ---- il resto ---- */
export const DEFAULT_SETTINGS = { sound: true, vibrate: true, autoTimer: true, reportWeeks: 4, reportContext: true };
export const get = {
  plan: () => read('plan', null) || { weeks: {}, history: [] },
  profile: () => read('profile', null) || {},
  checks: () => read('checks', null) || {},
  settings: () => ({ ...DEFAULT_SETTINGS, ...(read('settings', null) || {}) }),
  sent: () => read('sent', null),
  backup: () => read('backup', null),
  timer: () => read('timer', null),
};
export const set = {
  plan: v => write('plan', v), profile: v => write('profile', v), checks: v => write('checks', v),
  settings: v => write('settings', { ...get.settings(), ...v }),
  sent: v => write('sent', v), backup: v => write('backup', v), timer: v => write('timer', v),
};

/* ---- backup ---- */
const PARTS = ['plan', 'profile', 'checks', 'settings', 'sent'];
export const raw = { get: k => read(k, null), set: write };
export const storeKeys = () => [...logDates().map(d => 'log:' + d), ...PARTS.filter(p => read(p, null) != null)];
export function exportAll() {
  const out = { formato: 'e-train-backup', versione: 1, creato: new Date().toISOString(), giorni: {} };
  for (const d of logDates()) { const l = getLog(d); if (l) out.giorni[d] = l; }
  for (const p of PARTS) { const v = read(p, null); if (v != null) out[p] = v; }
  return out;
}
export function checkBackup(o) {
  if (!o || typeof o !== 'object' || o.formato !== 'e-train-backup' || !o.giorni || typeof o.giorni !== 'object') throw new Error('Questo file non è un backup di E-Train.');
  if (o.versione > 1) throw new Error("Il backup viene da una versione più nuova dell'app: prima aggiorna l'app.");
  const bad = Object.entries(o.giorni).filter(([d, l]) => !isIso(d) || !l || typeof l !== 'object' || Array.isArray(l));
  if (bad.length) throw new Error(`Il backup è rovinato: ${bad.length} giorni non leggibili (${bad[0][0]}).`);
  return Object.keys(o.giorni).sort();
}
export function wipe() {
  for (const d of [...logDates()]) deleteLog(d);
  for (const p of [...PARTS, 'timer', 'backup']) write(p, null);
}
// Sostituisce tutto. Se lo spazio non basta torna com'era.
export function importAll(o) {
  checkBackup(o);
  const before = exportAll();
  const put = x => {
    for (const d of [...logDates()]) deleteLog(d);
    let ok = true;
    for (const [d, l] of Object.entries(x.giorni)) ok = write('log:' + d, l) && ok;
    for (const p of PARTS) ok = write(p, x[p] ?? null) && ok;
    logKeys = null;
    return ok;
  };
  if (!put(clone(o))) { put(before); throw new Error('Non c\'è abbastanza spazio: ho lasciato i dati di prima.'); }
  return before;
}
