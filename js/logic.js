// La logica dell'app: piano in vigore, confronto con i giorni registrati, ritmi, palestra, dolori.
import { WEEKS, RUN_TYPES, EXERCISES, SHEETS, WEIGHT_MARKS } from './plan-data.js';
import { get, getLog, logDates } from './store.js';
import { addDays, today, diffDays, num, pace, slug, dow, round } from './util.js';

/* ---------- piano ---------- */
export function weeks() {
  const over = get.plan().weeks || {}, prof = get.profile();
  const all = WEEKS.map(w => over[w.n] || (prof.days || prof.goals ? {
    ...w, goal: prof.goals?.[w.n] || w.goal, days: w.days.map(d => prof.days?.[d.date] ? { ...d, text: prof.days[d.date] } : d),
  } : w));
  for (const n of Object.keys(over)) if (!WEEKS.some(w => w.n === +n)) all.push(over[n]);
  return all.sort((a, b) => a.start < b.start ? -1 : 1);
}
export const isChanged = n => !!(get.plan().weeks || {})[n];
export const week = n => weeks().find(w => w.n === n) || null;
export const weekOf = date => weeks().find(w => date >= w.start && date <= addDays(w.start, 6)) || null;
export function planDay(date) {
  const w = weekOf(date); const day = w?.days.find(d => d.date === date);
  return day ? { week: w, day } : null;
}
export const planEnd = () => weeks().at(-1).days.at(-1).date;
export const planStart = () => weeks()[0].days[0].date;

export function races() {
  return weeks().flatMap(w => w.days.filter(d => d.race || d.type === 'gara').map(d => ({
    date: d.date, name: d.race?.name || 'Gara', opt: !!d.race?.opt, note: d.race?.note || '', time: d.race?.time || '',
  })));
}

/* ---------- cosa c'è nel piano e cosa è stato registrato ---------- */
export const COMP = { run: 'Corsa', bike: 'Bici', thai: 'Muay Thai', gym: 'Palestra' };
export function planned(day) {
  if (!day) return [];
  const c = [];
  if (RUN_TYPES.includes(day.type)) c.push('run');
  if (day.type === 'bici') c.push('bike');
  if (day.type === 'thai') c.push('thai');
  if ((day.gym && !day.gym.opt) || day.type === 'palestra') c.push('gym');
  return c;
}
const filled = (o, keys) => !!o && keys.some(k => o[k] != null && o[k] !== '');
export const setHasData = s => !!s && (s.ok || ['kg', 'rip', 'sec', 'm'].some(k => s[k] != null));
export const doneSets = ex => (ex.sets || []).filter(setHasData);
export const has = {
  run: l => filled(l?.run, ['km', 'dur', 'fc', 'dp', 'rpe']) || !!l?.run?.reps?.some(r => r.m || r.s) || !!l?.test?.sec,
  bike: l => filled(l?.bike, ['km', 'dur', 'fc', 'dp', 'rpe']),
  thai: l => filled(l?.thai, ['dur', 'rpe', 'note']) || !!l?.thai?.done,
  gym: l => !!l?.gym && (filled(l.gym, ['dur', 'rpe', 'note']) || !!l.gym.ex?.some(e => doneSets(e).length || e.note)),
  other: l => !!l?.other?.some(o => o.name || o.dur),
};
export const hasActivity = l => ['run', 'bike', 'thai', 'gym', 'other'].some(k => has[k](l));
// attività che contano nei totali: un giorno "saltato" non ne ha
export const counts = l => !!l && l.status !== 'saltato';
export const missing = (day, l) => counts(l) ? planned(day).filter(k => !has[k](l)) : [];
// "Fatto" vale per tutto quello che il piano prevede, anche senza dettagli
export const did = (k, day, l) => counts(l) && (has[k](l) || (l.status === 'fatto' && planned(day).includes(k)));

export function hasContent(l) {
  return !!l && (!!l.status || hasActivity(l) || !!l.pains?.length || ['sleep', 'weight', 'waist', 'notes', 'reason', 'feet'].some(k => l[k] != null && l[k] !== '' && l[k] !== false));
}

export function pendingDays(now = today()) {
  const out = [];
  for (const w of weeks()) for (const d of w.days) {
    if (d.date < now && d.type !== 'riposo' && !getLog(d.date)?.status) out.push(d.date);
  }
  return out;
}

export function weekStats(w) {
  const s = { km: 0, dp: 0, runSec: 0, bikeSec: 0, bikeKm: 0, runs: 0, thai: 0, gym: 0, fatto: 0, modificato: 0, saltato: 0, trainDays: 0, logged: 0,
    plan: { run: 0, thai: 0, gym: 0, bike: 0 } };
  const inPlan = new Map(w.days.map(d => [d.date, d]));
  for (let i = 0; i < 7; i++) {
    const date = addDays(w.start, i), day = inPlan.get(date), l = getLog(date);
    for (const k of planned(day)) s.plan[k]++;
    if (day && day.type !== 'riposo') { s.trainDays++; if (l?.status) s.logged++; }
    if (l?.status) s[l.status]++;
    if (!counts(l)) continue;
    if (did('run', day, l)) { s.runs++; s.km += l.run?.km || 0; s.dp += l.run?.dp || 0; s.runSec += l.run?.dur || 0; }
    if (has.bike(l)) { s.bikeSec += l.bike.dur || 0; s.bikeKm += l.bike.km || 0; }
    if (did('thai', day, l)) s.thai++;
    if (did('gym', day, l)) s.gym++;
  }
  s.km = round(s.km, 2);
  return s;
}

/* ---------- ritmi e test sui 10 km ---------- */
// Il secondo test del piano decide l'obiettivo della mezza: da 10 giorni prima in poi un test vale "Test 2".
export function defaultTestN(date) {
  const t = weeks().flatMap(w => w.days).filter(d => d.type === 'test').map(d => d.date);
  return t.length > 1 && date >= addDays(t[1], -10) ? 2 : 1;
}
export function tests() {
  return logDates().map(d => ({ date: d, l: getLog(d) })).filter(x => counts(x.l) && x.l.test?.sec > 0)
    .map(({ date, l }) => ({ date, sec: l.test.sec, fc: l.test.fc ?? null, note: l.test.note || '', n: l.test.n || defaultTestN(date) }));
}
export const lastTest = (n, until = '9999-12-31') => tests().filter(t => t.n === n && t.date <= until).at(-1) || null;

export const RACE_TABLE = [
  { max: 46 * 60, incl: false, goal: "1h40' – 1h42'", lo: 285, hi: 290, label: 'sotto 46:00', note: "Si prova l'1h40': parti a 4:50 e scendi dopo il 10° km." },
  { max: 47 * 60 + 30, incl: true, goal: "1h43' – 1h45'", lo: 293, hi: 299, label: '46:00 – 47:30', note: 'Lo scenario su cui è costruito il piano.' },
  { max: 49 * 60 + 30, incl: true, goal: "1h46' – 1h49'", lo: 302, hi: 310, label: '47:30 – 49:30', note: 'Comunque un bel passo avanti.' },
  { max: Infinity, incl: true, goal: "1h50' – 1h52'", lo: 313, hi: 318, label: 'oltre 49:30', note: 'Qualcosa non va (sonno, peso, Thai): ne parliamo e si aggiusta il blocco trail.' },
];
export const raceGoal = sec => RACE_TABLE.find(r => r.incl ? sec <= r.max : sec < r.max);
const range = (a, b) => a === b ? pace(a) : `${pace(a)} – ${pace(b)}`;

// ritmi validi in una certa data; i test contano dal giorno in cui sono fatti
export function pacesAt(date = today()) {
  const t1 = lastTest(1, date), t2 = lastTest(2, date), base = t1 || t2;
  const p10 = base ? base.sec / 10 : null;
  let soglia, ripetute, rm, rmWhy;
  if (p10) { soglia = range(p10 + 10, p10 + 15); ripetute = pace(p10); }
  else { soglia = date < '2027-03-01' ? '5:05 – 5:15' : '4:55 – 5:05'; ripetute = '4:45 – 4:55'; }
  if (t2) { const g = raceGoal(t2.sec); rm = range(g.lo, g.hi); rmWhy = `Test 2: obiettivo ${g.goal}`; }
  else if (t1) { rm = t1.sec < 48 * 60 ? '4:59' : pace(p10 + 15); rmWhy = t1.sec < 48 * 60 ? "Test 1 sotto i 48': 4:59" : 'passo del Test 1 + 15"'; }
  else { rm = '4:59'; rmWhy = "obiettivo 1h45'"; }
  const from = base ? `dal Test ${base.n}` : '';
  return {
    lento: { name: 'Lento', pace: '6:15 – 6:45', fc: 'sotto 148', why: '' },
    lungo: { name: 'Lungo', pace: '6:10 – 6:40', fc: 'sotto 150', why: '' },
    medio: { name: 'Medio', pace: '5:30 – 5:45', fc: '150 – 160', why: '' },
    soglia: { name: 'Soglia', pace: soglia, fc: '165 – 175', why: from },
    rm: { name: 'Ritmo mezza (RM)', pace: rm, fc: '165 – 175', why: rmWhy },
    ripetute: { name: 'Ripetute 1 km', pace: ripetute, fc: 'fino a 180', why: from },
    salite: { name: 'Salite', pace: 'a sensazione', fc: '165 – 180', why: '' },
    allunghi: { name: 'Allunghi', pace: '20" sciolti', fc: '', why: '40" camminando tra uno e l\'altro' },
  };
}
export const ZONES = ['lento', 'lungo', 'medio', 'soglia', 'rm', 'ripetute', 'salite', 'allunghi'];

// Lavaredo = tempo del Mugello x 0,85
export function lavaredoGoal() {
  const r = races().find(x => /mugello/i.test(x.name)); const l = r && getLog(r.date);
  return counts(l) && l.run?.dur ? { mugello: l.run.dur, goal: l.run.dur * 0.85 } : null;
}

/* ---------- dolori: semaforo ---------- */
export const PAIN_FLAGS = {
  worse: 'Peggiora correndo',
  limp: "Zoppico, o c'è anche a riposo",
  fascia: "Fascia plantare: più di 10-15' al mattino",
  stop: 'Un segnale di stop',
};
export const STOP_SIGNS = 'Punto preciso su un osso che fa male se premi · ginocchio gonfio o che cede · dolore che ti sveglia di notte · dolore al petto, fiato corto anomalo, palpitazioni o capogiri sotto sforzo';
export function painColor(p) {
  if (p.stop || p.worse || p.limp || (p.level ?? 0) > 4) return 'rosso';
  if (p.fascia || (p.level ?? 0) > 2) return 'giallo';
  return 'verde';
}
export const PAIN_DO = {
  verde: 'Continui normalmente.',
  giallo: 'Riduci: accorci il lungo, togli la qualità, bici al posto della corsa. Se in 3-4 giorni non migliora, ti fai vedere.',
  rosso: 'Ti fermi. Niente corsa finché qualcuno non ti ha visitato.',
  stop: 'Stop immediato e visita: niente allenamenti finché qualcuno non ti ha visitato.',
};
export const painAdvice = p => p.stop ? PAIN_DO.stop : PAIN_DO[painColor(p)];

/* ---------- palestra ---------- */
export const phaseAt = date => date < '2027-02-01' ? 1 : date < '2027-04-05' ? 2 : 3;
const UNIT = { rip: 'kr', ripetizioni: 'kr', sec: 's', secondi: 's', m: 'km', metri: 'km' };
const byName = Object.fromEntries(Object.entries(EXERCISES).map(([id, e]) => [slug(e.name), id]));
export const exerciseId = name => EXERCISES[name] ? name : byName[slug(name)] || slug(name) || 'esercizio';

export function newExercise(name, o = {}) {
  const id = exerciseId(name), e = EXERCISES[id];
  return { id, name: e && !o.keepName ? e.name : name, f: o.f || e?.f || 'kr', target: o.target || '', det: o.det || '', rest: o.rest || e?.rest || 90,
    note: '', sets: Array.from({ length: Math.min(Math.max(o.sets || 3, 1), 12) }, () => ({})) };
}
export function buildGym(date, day, choice = {}) {
  const pg = day?.gym || (day?.type === 'palestra' ? { scheda: 'A', modo: 'normale' } : null);
  const scheda = choice.scheda ?? pg?.scheda ?? (dow(date) >= 4 ? 'B' : 'A');
  const modo = choice.modo ?? (pg && pg.scheda === scheda ? pg.modo : null) ?? 'normale';
  const sheet = SHEETS[scheda];
  const phase = scheda === 'A' ? (choice.phase ?? phaseAt(date)) : 0;
  const g = { scheda, modo, phase, ex: [] };
  if (!choice.scheda && pg?.ex?.length) {
    g.custom = true;
    g.ex = pg.ex.map(e => newExercise(e.nome, { sets: e.serie, target: e.obiettivo, det: e.note, f: UNIT[e.unita] || undefined, keepName: true }));
    return g;
  }
  if (!sheet) return g; // scheda "libera"
  const noJumps = date > '2027-03-14'; // balzi solo nelle settimane 7-12
  for (const [id, sets, target, det] of sheet.phases[phase].ex) {
    if (id === 'balzi-box' && noJumps) continue;
    const main = ['squat', 'stacco-rumeno'].includes(id);
    g.ex.push(newExercise(id, {
      sets: modo === 'leggera' ? 2 : modo === 'moderata' || modo === 'ridotta' ? 3 : sets,
      target: modo === 'ridotta' && main ? '3-5' : target, det: modo === 'leggera' && /^RPE/.test(det) ? '' : det,
    }));
  }
  return g;
}

// ultima seduta con questo esercizio prima di una data; le sedute "leggere" si usano solo se non c'è altro
export function lastFor(id, before) {
  let light = null;
  const ds = logDates();
  for (let i = ds.length - 1; i >= 0; i--) {
    if (ds[i] >= before) continue;
    const l = getLog(ds[i]);
    if (!l?.gym || !counts(l)) continue;
    const ex = l.gym.ex?.find(e => e.id === id && doneSets(e).length);
    if (!ex) continue;
    const r = { date: ds[i], modo: l.gym.modo, sets: doneSets(ex), note: ex.note || '' };
    if (l.gym.modo !== 'leggera') return r;
    light = light || r;
  }
  return light;
}
const FIELDS = { kr: ['kg', 'rip'], r: ['rip'], s: ['sec'], km: ['kg', 'm'] };
export const fieldsOf = f => FIELDS[f] || FIELDS.kr;
// valori proposti per la serie i: quelli dell'ultima volta (al 60% se la seduta è leggera), altrimenti l'obiettivo se è un numero solo
export function suggest(ex, i, modo, last) {
  const out = {}, src = last ? last.sets[i] || last.sets.at(-1) : null;
  if (src) for (const k of ['kg', 'rip', 'sec', 'm']) if (src[k] != null) out[k] = src[k];
  if (src && modo === 'leggera' && last.modo !== 'leggera' && out.kg != null) out.kg = Math.round(out.kg * 0.6 * 2) / 2;
  const main = fieldsOf(ex.f).at(-1), t = num(ex.target);
  if (t != null && (out[main] == null)) out[main] = t;
  return out;
}

export function gymHistory(id) {
  return logDates().map(d => ({ date: d, l: getLog(d) })).filter(x => counts(x.l) && x.l.gym)
    .flatMap(({ date, l }) => l.gym.ex.filter(e => e.id === id && doneSets(e).length).map(e => ({ date, modo: l.gym.modo, name: e.name, sets: doneSets(e), note: e.note || '' })));
}
export const gymSessions = () => logDates().filter(d => { const l = getLog(d); return counts(l) && has.gym(l); });
export const maxKg = sets => sets.reduce((m, s) => s.kg != null && (m == null || s.kg > m) ? s.kg : m, null);

/* ---------- peso ---------- */
export const weights = () => logDates().map(d => ({ date: d, kg: getLog(d)?.weight, waist: getLog(d)?.waist })).filter(x => x.kg != null || x.waist != null);
export function weightRef() {
  const r = get.profile().weightRef || {};
  return WEIGHT_MARKS.map(m => ({ ...m, lo: r[m.date]?.lo ?? null, hi: r[m.date]?.hi ?? r[m.date]?.lo ?? null })).filter(m => m.lo != null);
}
// riferimento interpolato tra due date
export function refAt(date) {
  const r = weightRef(); if (!r.length || date < r[0].date || date > r.at(-1).date) return null;
  for (let i = 1; i < r.length; i++) if (date <= r[i].date) {
    const a = r[i - 1], b = r[i], t = diffDays(a.date, date) / diffDays(a.date, b.date);
    return { lo: round(a.lo + (b.lo - a.lo) * t), hi: round(a.hi + (b.hi - a.hi) * t) };
  }
  return { lo: r[0].lo, hi: r[0].hi };
}
