// Funzioni di base: date, numeri, tempi, testo.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// testo con **grassetto**, sicuro per innerHTML
export const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
export const plain = s => String(s ?? '').replace(/\*\*/g, '');

/* ---- date (stringhe YYYY-MM-DD, calcoli in UTC per non inciampare nell'ora legale) ---- */
const pad = n => String(n).padStart(2, '0');
const ms = iso => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export const isoOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => isoOf(new Date());
export function addDays(iso, n) {
  const d = new Date(ms(iso) + n * 864e5);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
export const diffDays = (a, b) => Math.round((ms(b) - ms(a)) / 864e5);
export function isIso(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && addDays(s, 0) === s;
}
export const dow = iso => (new Date(ms(iso)).getUTCDay() + 6) % 7; // 0 = lunedì
const G3 = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
const GL = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];
const ML = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
export const day3 = iso => G3[dow(iso)];
export const dm = iso => `${+iso.slice(8)}/${+iso.slice(5, 7)}`;
export const dmy = iso => `${dm(iso)}/${iso.slice(0, 4)}`;
export const dayShort = iso => `${day3(iso)} ${dm(iso)}`;
export const dayLong = iso => `${GL[dow(iso)]} ${+iso.slice(8)} ${ML[+iso.slice(5, 7) - 1]}`;
export const monthName = iso => ML[+iso.slice(5, 7) - 1];
export function rangeLabel(a, b) {
  const ma = ML[+a.slice(5, 7) - 1], mb = ML[+b.slice(5, 7) - 1];
  return ma === mb ? `${+a.slice(8)} – ${+b.slice(8)} ${mb}` : `${+a.slice(8)} ${ma} – ${+b.slice(8)} ${mb}`;
}
export function dateRange(a, b) { const out = []; for (let d = a; d <= b; d = addDays(d, 1)) out.push(d); return out; }
export function stamp(t) {
  const d = new Date(t); return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/* ---- numeri ---- */
export function num(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (v == null) return null;
  const s = String(v).trim().replace(',', '.');
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return null;
  return parseFloat(s);
}
export const it = (n, dec = 1) => n == null ? '' : Number(n).toLocaleString('it-IT', { maximumFractionDigits: dec, useGrouping: 'always' });
export const round = (n, d = 1) => { const p = 10 ** d; return Math.round((n + Number.EPSILON) * p) / p; };
export const plural = (n, uno, tanti) => `${n} ${n === 1 ? uno : tanti}`;

/* ---- tempi (secondi) ---- */
export function hms(sec) {
  if (sec == null) return '';
  sec = Math.round(sec);
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}
export function mins(sec) { // durata leggibile: 1h 05' / 45'
  if (sec == null) return '';
  const m = Math.round(sec / 60), h = Math.floor(m / 60);
  return !h ? `${m}'` : m % 60 ? `${h}h ${pad(m % 60)}'` : `${h}h`;
}
export const pace = secKm => { const s = Math.round(secKm); return `${Math.floor(s / 60)}:${pad(s % 60)}`; };
export const paceOf = (km, sec) => (km > 0 && sec > 0) ? pace(sec / km) : '';

/* ---- oggetti ---- */
export const clone = o => o == null ? o : JSON.parse(JSON.stringify(o));
export function getPath(o, path) { return path.split('.').reduce((a, k) => a == null ? undefined : a[k], o); }
export function setPath(o, path, v) {
  const ks = path.split('.'); let a = o;
  ks.slice(0, -1).forEach((k, i) => { if (a[k] == null) a[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; a = a[k]; });
  const last = ks[ks.length - 1];
  if (v == null || v === '') { if (Array.isArray(a)) a[last] = null; else delete a[last]; } else a[last] = v;
}
export const slug = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
