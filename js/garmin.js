// Dai dati letti da Garmin al registro del giorno. Riempie solo le caselle vuote o ancora uguali
// a quello che aveva messo Garmin: quello che scrivi (o cancelli) a mano resta com'è.
import * as L from './logic.js';
import { getLog } from './store.js';
import { clone, getPath, setPath, round } from './util.js';
import { commit } from './views/common.js';

const CARDIO = ['indoor_cardio', 'other', 'hiit', 'cardio', 'cardio_training', 'uncategorized'];
export function kindOf(a, day) {
  const t = String(a.tipo || '').toLowerCase();
  if (a.genitore === 1 || /run|jogging/.test(t)) return 'run';
  if (a.genitore === 2 || /cycl|bik|_ride|bmx/.test(t)) return 'bike';
  if (/box|martial|mma|kick|muay|karate|judo|jiu|wrestl/.test(t)) return 'thai';
  if (/strength|weight|gym/.test(t)) return 'gym';
  if (CARDIO.includes(t) && L.planned(day).includes('thai')) return 'thai';
  return 'other';
}
const sum = (l, k) => { const v = l.map(a => a[k]).filter(x => x > 0); return v.length ? v.reduce((a, b) => a + b, 0) : null; };
// FC media pesata sulla durata
const avgHr = l => { const v = l.filter(a => a.fc > 0 && a.sec > 0); return v.length ? Math.round(v.reduce((s, a) => s + a.fc * a.sec, 0) / v.reduce((s, a) => s + a.sec, 0)) : null; };
const NAMES = { hiking: 'Escursione', walking: 'Camminata', casual_walking: 'Camminata', speed_walking: 'Camminata veloce', yoga: 'Yoga', pilates: 'Pilates', lap_swimming: 'Nuoto', open_water_swimming: 'Nuoto', swimming: 'Nuoto', stair_climbing: 'Scale', elliptical: 'Ellittica', indoor_rowing: 'Vogatore', stretching: 'Stretching' };

export function importDay(date, g) {
  const day = L.planDay(date)?.day, old = getLog(date), log = clone(old) || { date }, val = { ...log.garmin?.val };
  const put = (path, v) => {
    if (v == null || v === 0) return;
    const cur = getPath(log, path), prev = val[path];
    if ((cur == null && prev == null) || (cur != null && cur === prev)) setPath(log, path, v);
    val[path] = v;
  };
  const by = { run: [], bike: [], thai: [], gym: [], other: [] };
  for (const a of g.attivita || []) by[kindOf(a, day)].push(a);
  if (log.status !== 'saltato') {
    if (by.run.length) {
      const km = sum(by.run, 'km'); put('run.km', km && round(km, 2)); put('run.dur', sum(by.run, 'sec')); put('run.fc', avgHr(by.run)); put('run.dp', sum(by.run, 'dislivello'));
      const t = day?.type === 'test' && by.run.map(a => a.sec_10km).find(x => x > 0);
      if (t) { put('test.sec', t); if (log.test && !log.test.n) log.test.n = L.defaultTestN(date); }
    }
    if (by.bike.length) { const km = sum(by.bike, 'km'); put('bike.dur', sum(by.bike, 'sec')); put('bike.km', km && round(km, 2)); put('bike.fc', avgHr(by.bike)); put('bike.dp', sum(by.bike, 'dislivello')); }
    if (by.thai.length) { put('thai.dur', sum(by.thai, 'sec')); if (log.thai && !log.thai.kind && day?.thai) log.thai.kind = day.thai; }
    if (by.gym.length) { if (!log.gym) log.gym = L.buildGym(date, day); put('gym.dur', sum(by.gym, 'sec')); }
    for (const a of by.other) {
      const k = 'other.' + a.id; if (val[k] != null || !a.sec) continue; // già aggiunta: se l'hai tolta non torna
      val[k] = a.sec; log.other = [...(log.other || []), { name: NAMES[a.tipo] || a.nome || 'Attività', dur: a.sec }];
    }
  }
  if (g.sonno?.sec) put('sleep', Math.round(g.sonno.sec / 60) / 60);
  put('weight', g.peso);
  const att = (g.attivita || []).map(a => ({ nome: a.nome, ora: a.inizio, km: a.km, sec: a.sec, fc: a.fc }));
  if (!att.length && !Object.keys(val).length) return false;
  log.garmin = { val, att };
  if (JSON.stringify(log) === JSON.stringify(old)) return false;
  commit(date, log); return true;
}
