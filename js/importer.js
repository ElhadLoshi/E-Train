// Formato JSON delle settimane: lo stesso per esportare (nel resoconto) e importare (da Claude).
import { TYPES, KINDS, SHEETS, GYM_MODES } from './plan-data.js';
import { addDays, isIso, num, dow, slug, plain, dayShort, clone, round } from './util.js';
import { weeks, week, ZONES } from './logic.js';
import { get, set } from './store.js';

export const FORMAT = 'e-train-piano';

/* ---------- app -> JSON ---------- */
const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== false));
export function dayToJson(d) {
  return clean({
    data: d.date, tipo: d.type, descrizione: d.text, thai: d.thai, km: d.km, km_stimati: d.stima, durata_min: d.min, dislivello: d.dp,
    ritmi: d.zones?.length ? d.zones : undefined,
    ripetute: d.reps ? clean({ numero: d.reps.n, metri: d.reps.m, secondi: d.reps.s }) : undefined,
    palestra: d.gym ? clean({ scheda: d.gym.scheda, modo: d.gym.modo, facoltativa: d.gym.opt, esercizi: d.gym.ex }) : undefined,
    routine_piedi: d.feet,
    gara: d.race ? clean({ nome: d.race.name, ora: d.race.time, facoltativa: d.race.opt, nota: d.race.note }) : undefined,
  });
}
export const weekToJson = w => ({
  ...clean({ numero: w.n, inizio: w.start, titolo: w.title, tipo: w.kind, km: w.km, dislivello: w.dp, km_nota: w.kmNote, obiettivo: w.goal, nota: w.note }),
  giorni: w.days.map(dayToJson),
});
// un giorno per riga: compatto ma leggibile
export function weeksToText(ws) {
  return '{\n"formato": "' + FORMAT + '", "versione": 1,\n"settimane": [\n' + ws.map(w => {
    const { giorni, ...head } = weekToJson(w);
    return JSON.stringify(head).slice(0, -1) + ',"giorni":[\n  ' + giorni.map(d => JSON.stringify(d)).join(',\n  ') + '\n]}';
  }).join(',\n') + '\n]\n}';
}

/* ---------- testo incollato -> oggetto ---------- */
export function extractJson(text) {
  let s = String(text || '').replace(/^\uFEFF/, '').trim();
  if (!s) throw new Error('Incolla qui il JSON che ti ha dato Claude.');
  const fences = [...s.matchAll(/```[a-zA-Z]*\s*([\s\S]*?)```/g)].map(m => m[1]).filter(b => b.includes('{'));
  // se ci sono più blocchi, vale l'ultimo che contiene le settimane
  if (fences.length) s = fences.filter(b => b.includes('"settimane"') || b.includes('"giorni"')).at(-1) || fences.at(-1);
  const i = s.search(/[{[]/), j = Math.max(s.lastIndexOf('}'), s.lastIndexOf(']'));
  if (i < 0 || j <= i) throw new Error('Nel testo non trovo un JSON: deve cominciare con { e finire con }. Forse la copia si è interrotta a metà.');
  s = s.slice(i, j + 1);
  let first;
  for (const t of [s, s.replace(/,(\s*[}\]])/g, '$1'), s.replace(/[“”„]/g, '"').replace(/,(\s*[}\]])/g, '$1')]) {
    try { return JSON.parse(t); } catch (e) { first = first || e; }
  }
  const pos = Number(/position (\d+)/.exec(first.message)?.[1]);
  const near = Number.isFinite(pos) ? ` Vicino a: «${s.slice(Math.max(0, pos - 30), pos + 20).replace(/\s+/g, ' ')}»` : '';
  throw new Error(`Il JSON non è valido: controlla di averlo copiato tutto, oppure chiedi a Claude di riscriverlo.${near}`);
}

/* ---------- oggetto -> settimane controllate ---------- */
const str = (v, max = 2000) => v == null ? '' : String(v).trim().slice(0, max);
const bool = v => v === true || v === 'true' || v === 1;
export function parseWeeks(obj, now) {
  const errors = [], warnings = [];
  const list = Array.isArray(obj) ? obj : obj?.settimane ?? (obj?.giorni ? [obj] : null);
  if (!Array.isArray(list) || !list.length) return { errors: ['Manca l\'elenco "settimane".'], warnings, weeks: [], motivo: '' };
  const cur = weeks(), out = [];
  const seenW = new Set();
  const quantity = (v, where, name, max) => {
    if (v == null || v === '') return undefined;
    const n = num(v);
    if (n == null || n < 0 || n > max) { errors.push(`${where}: "${name}" non è un numero valido (${str(v, 30)}).`); return undefined; }
    return n;
  };
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') { errors.push('Una settimana non è leggibile.'); continue; }
    const n = num(raw.numero), W = `Settimana ${n ?? '?'}`;
    if (!Number.isInteger(n) || n < 1 || n > 80) { errors.push(`"numero" della settimana mancante o sbagliato (${str(raw.numero, 20)}).`); continue; }
    if (seenW.has(n)) { errors.push(`${W}: compare due volte.`); continue; }
    seenW.add(n);
    const old = week(n), start = raw.inizio ?? old?.start;
    if (!isIso(start) || dow(start) !== 0) { errors.push(`${W}: "inizio" deve essere un lunedì, nel formato 2027-01-18.`); continue; }
    if (old && start !== old.start) { errors.push(`${W}: nel piano comincia il ${old.start}, non il ${start}.`); continue; }
    if (!old && start !== addDays(cur[0].start, (n - cur[0].n) * 7)) { errors.push(`${W}: le settimane nuove devono seguire quelle del piano (${W.toLowerCase()} comincerebbe il ${addDays(cur[0].start, (n - cur[0].n) * 7)}).`); continue; }
    if (!Array.isArray(raw.giorni) || !raw.giorni.length) { errors.push(`${W}: manca l'elenco "giorni".`); continue; }
    const days = new Map(), end = addDays(start, 6);
    for (const r of raw.giorni) {
      const D = `${W}, ${isIso(r?.data) ? dayShort(r.data) : str(r?.data, 20) || 'giorno senza data'}`;
      if (!isIso(r?.data)) { errors.push(`${D}: "data" mancante o sbagliata (serve 2027-01-18).`); continue; }
      if (r.data < start || r.data > end) { errors.push(`${D}: la data è fuori da questa settimana.`); continue; }
      if (days.has(r.data)) { errors.push(`${D}: compare due volte.`); continue; }
      const type = slug(r.tipo ?? '');
      if (!TYPES[type]) { errors.push(`${D}: tipo "${str(r.tipo, 20)}" sconosciuto. Valgono: ${Object.keys(TYPES).join(', ')}.`); continue; }
      const text = str(r.descrizione);
      if (!text) errors.push(`${D}: manca la "descrizione".`);
      const d = { date: r.data, type, text };
      const km = quantity(r.km, D, 'km', 200); if (km !== undefined) d.km = km;
      if (bool(r.km_stimati)) d.stima = true;
      const min = quantity(r.durata_min, D, 'durata_min', 1440); if (min !== undefined) d.min = min;
      const dp = quantity(r.dislivello, D, 'dislivello', 10000); if (dp !== undefined) d.dp = dp;
      if (type === 'thai') {
        const t = slug(r.thai ?? '');
        if (['tecnica', 'pao', 'sparring'].includes(t)) d.thai = t; else if (r.thai) warnings.push(`${D}: "thai" può essere tecnica, pao o sparring; ho ignorato "${str(r.thai, 20)}".`);
      }
      if (r.ritmi != null) {
        const z = (Array.isArray(r.ritmi) ? r.ritmi : [r.ritmi]).map(x => slug(x)), ok = z.filter(x => ZONES.includes(x));
        if (ok.length) d.zones = [...new Set(ok)];
        const no = z.filter(x => !ZONES.includes(x)); if (no.length) warnings.push(`${D}: ritmi non riconosciuti e ignorati: ${no.join(', ').slice(0, 60)}.`);
      }
      if (r.ripetute && typeof r.ripetute === 'object') {
        const k = quantity(r.ripetute.numero, D, 'ripetute.numero', 60), m = quantity(r.ripetute.metri, D, 'ripetute.metri', 42195), s = quantity(r.ripetute.secondi, D, 'ripetute.secondi', 7200);
        if (k >= 1 && (m || s)) d.reps = { n: Math.round(k), ...(m ? { m } : { s }) };
      }
      if (r.palestra) {
        const p = typeof r.palestra === 'string' ? { scheda: r.palestra } : r.palestra;
        const sk = /^core/i.test(p.scheda) ? 'core' : str(p.scheda, 10).toUpperCase() || 'A', mo = slug(p.modo ?? 'normale');
        if (!SHEETS[sk] && !Array.isArray(p.esercizi)) errors.push(`${D}: scheda "${str(p.scheda, 20)}" sconosciuta. Valgono A, B e core.`);
        else {
          if (!GYM_MODES[mo]) warnings.push(`${D}: modo palestra "${str(p.modo, 20)}" non riconosciuto, uso "normale".`);
          d.gym = { scheda: SHEETS[sk] ? sk : 'libera', modo: GYM_MODES[mo] ? mo : 'normale' };
          if (bool(p.facoltativa)) d.gym.opt = true;
          if (Array.isArray(p.esercizi) && p.esercizi.length) {
            d.gym.ex = p.esercizi.slice(0, 30).filter(e => e && str(e.nome, 80)).map(e => ({ nome: str(e.nome, 80), serie: Math.round(quantity(e.serie, D, 'serie', 12) || 3),
              obiettivo: str(e.obiettivo, 20), ...(e.unita ? { unita: slug(e.unita) } : {}), ...(e.note ? { note: str(e.note, 200) } : {}) }));
          }
        }
      }
      if (bool(r.routine_piedi)) d.feet = true;
      if (r.gara) {
        const g = typeof r.gara === 'string' ? { nome: r.gara } : r.gara;
        d.race = clean({ name: str(g.nome, 80) || 'Gara', time: str(g.ora, 10), opt: bool(g.facoltativa), note: str(g.nota, 200) });
      }
      days.set(r.data, d);
    }
    // giorni non indicati: restano come sono
    const kept = [];
    if (old) for (const d of old.days) if (!days.has(d.date) && !raw.giorni.some(r => r?.data === d.date)) { days.set(d.date, d); kept.push(dayShort(d.date)); }
    if (kept.length) warnings.push(`${W}: ${kept.join(', ')} non ${kept.length === 1 ? 'è indicato' : 'sono indicati'}, ${kept.length === 1 ? 'resta com\'è' : 'restano come sono'}.`);
    const arr = [...days.values()].sort((a, b) => a.date < b.date ? -1 : 1);
    const kind = slug(raw.tipo ?? old?.kind ?? 'carico');
    if (!KINDS[kind]) warnings.push(`${W}: tipo "${str(raw.tipo, 20)}" non riconosciuto, uso "carico".`);
    const sum = round(arr.reduce((a, d) => a + (d.km || 0), 0), 1), sumDp = arr.reduce((a, d) => a + (d.dp || 0), 0);
    const km = quantity(raw.km, W, 'km', 500) ?? sum, dp = quantity(raw.dislivello, W, 'dislivello', 30000) ?? (sumDp || null);
    if (km > 0 && sum > 0 && Math.abs(sum - km) > Math.max(3, km * 0.2)) warnings.push(`${W}: i giorni sommano ${sum} km ma il totale indicato è ${km}.`);
    out.push({ n, start, title: str(raw.titolo, 60) || old?.title || `Settimana ${n}`, kind: KINDS[kind] ? kind : 'carico', km, dp, kmNote: old && km !== old.km && raw.km_nota === old.kmNote ? '' : str(raw.km_nota, 80),
      goal: str(raw.obiettivo) || old?.goal || '', note: raw.nota === undefined ? old?.note || '' : str(raw.nota), days: arr });
  }
  // le settimane nuove non devono lasciare buchi
  const known = new Set([...cur.map(w => w.n), ...out.map(w => w.n)]);
  for (const w of out) if (!known.has(w.n - 1) && w.n > cur[0].n) errors.push(`Settimana ${w.n}: manca la settimana ${w.n - 1}.`);
  out.sort((a, b) => a.n - b.n);
  return { errors, warnings, weeks: out, motivo: str(obj?.motivo, 600) };
}

// I giorni già passati restano quelli del piano di allora: servono per il confronto col fatto.
export function keepPast(ws, now) {
  let kept = 0;
  const out = ws.map(w => {
    const old = week(w.n); if (!old) return w;
    const days = w.days.map(d => { const o = d.date < now && old.days.find(x => x.date === d.date); if (o && !sameDay(o, d)) { kept++; return o; } return o || d; });
    return { ...w, days };
  });
  return { weeks: out, kept };
}
const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v;
export const sameDay = (a, b) => JSON.stringify(canon(dayToJson(a))) === JSON.stringify(canon(dayToJson(b)));
export function diffWeek(w) {
  const old = week(w.n);
  if (!old) return { n: w.n, isNew: true, head: [], days: w.days.map(d => ({ date: d.date, to: d })) };
  const head = [];
  const h = (name, a, b) => { if ((a ?? '') !== (b ?? '')) head.push({ name, from: a ?? '—', to: b ?? '—' }); };
  h('Titolo', old.title, w.title); h('Tipo', KINDS[old.kind], KINDS[w.kind]); h('Km', old.km, w.km); h('Dislivello', old.dp, w.dp);
  h('Obiettivo', plain(old.goal), plain(w.goal)); h('Nota', plain(old.note), plain(w.note));
  const days = [];
  for (const d of w.days) { const o = old.days.find(x => x.date === d.date); if (!o || !sameDay(o, d)) days.push({ date: d.date, from: o, to: d }); }
  return { n: w.n, isNew: false, head, days };
}
export const isEmptyDiff = d => !d.isNew && !d.head.length && !d.days.length;

/* ---------- applicare e annullare ---------- */
export function applyWeeks(ws, motivo = '') {
  const p = clone(get.plan()), before = {};
  for (const w of ws) { before[w.n] = p.weeks[w.n] || null; p.weeks[w.n] = w; }
  p.history = [{ ts: Date.now(), motivo, weeks: ws.map(w => w.n), before }, ...(p.history || [])].slice(0, 12);
  return set.plan(p);
}
export function undoLast() {
  const p = clone(get.plan()), h = p.history?.shift(); if (!h) return null;
  for (const [n, w] of Object.entries(h.before)) if (w) p.weeks[n] = w; else delete p.weeks[n];
  set.plan(p); return h;
}
export function resetPlan() {
  const p = clone(get.plan());
  const h = { ts: Date.now(), motivo: 'Ripristinato il piano originale', weeks: Object.keys(p.weeks).map(Number), before: p.weeks };
  set.plan({ weeks: {}, history: [h, ...(p.history || [])].slice(0, 12) });
}
