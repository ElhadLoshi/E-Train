// Registro di un giorno. Salva a ogni modifica: non c'è un tasto "Salva" da ricordare.
import { today, addDays, dayLong, day3, clone, it as fmt, paceOf, pace, hms, mins, dow, setPath } from '../util.js';
import { FEET } from '../plan-data.js';
import * as L from '../logic.js';
import { getLog, saveLog, deleteLog } from '../store.js';
import { glyph } from '../art.js';
import { esc, md, it, icon, gymText, TYPES, facts, zonesBox, gymLabel, commit } from './common.js';
import { field, area, line, dur, pick, rpe, check, bind, toast, ask, STATUS_UI } from '../ui.js';
import { gymName } from '../report.js';

const opened = new Map(); // sezioni aggiunte a mano, per giorno
const THAI = [['tecnica', 'Tecnica'], ['pao', 'Pao'], ['sparring', 'Sparring']];
const ZONE = [...['Fascia plantare', 'Caviglia', 'Tibia', 'Anca', 'Spalla', 'Mano'].flatMap(z => [z + ' destra', z + ' sinistra']),
  ...['Piede', 'Mignolo del piede', 'Tallone', "Tendine d'Achille", 'Polpaccio', 'Ginocchio', 'Quadricipite', 'Femorale', 'Inguine', 'Polso'].flatMap(z => [z + ' destro', z + ' sinistro']), 'Schiena', 'Collo', 'Costole'];

function runCard(log, day) {
  const r = log.run || {}, reps = r.reps || [], isTest = !!log.test || day?.type === 'test', t = log.test || {};
  const ph = day?.min ? { h: Math.floor(day.min / 60) || 'h', m: String(day.min % 60).padStart(2, '0') } : {};
  return `<section class="card" data-sec="run"><h2>${day?.type === 'gara' ? 'Gara' : 'Corsa'}</h2>
    ${isTest ? `<div class="painc"><b>Test sui 10 km</b>
      <div class="fields">${dur('test.sec', 'Tempo sui 10 km', t.sec, { h: false })}${field('test.fc', 'FC media nel test', t.fc, { dec: false })}</div>
      <div data-out="test">${testOut(log)}</div>
      ${pick('test.n', [[1, 'Test 1 (gennaio)'], [2, 'Test 2 (marzo)']], t.n || L.defaultTestN(log.date), { label: 'Quale test è', num: true, cls: 'must' })}
      ${area('test.note', 'Sensazioni', t.note)}</div><p class="sm mut">Qui sotto l'uscita intera, con riscaldamento e defaticamento.</p>` : ''}
    <div class="fields">${field('run.km', 'Distanza', r.km, { unit: 'km', ph: day?.km ? it(day.km) : '' })}${dur('run.dur', 'Durata', r.dur, { ph })}</div>
    ${day?.km ? `<button type="button" class="btn small" data-a="kmplan" ${r.km ? 'hidden' : ''}>Come da piano: ${it(day.km)} km</button>` : ''}
    <p class="pace"><b data-out="pace">${paceOf(r.km, r.dur) || ''}</b><span>al km, calcolato da distanza e durata</span></p>
    <div class="fields">${field('run.fc', 'FC media', r.fc, { dec: false, unit: 'bpm' })}${field('run.dp', 'Dislivello', r.dp, { dec: false, unit: 'm', ph: day?.dp ? it(day.dp) : '' })}</div>
    ${rpe('run.rpe', r.rpe)}
    <div><h3>Ripetute</h3>
      ${reps.length ? `<div class="reprow"><span></span><span class="reph">metri</span><span class="reph">tempo</span><span class="reph">FC</span><span class="reph">passo</span><span></span></div>${reps.map((x, i) => repRow(x, i, day)).join('')}` : ''}
      <div class="row wrap" style="margin-top:10px">${!reps.length && day?.reps ? `<button type="button" class="btn small" data-a="repplan">Prepara ${day.reps.n} x ${day.reps.m ? (day.reps.m % 1000 ? `${it(day.reps.m)} m` : `${day.reps.m / 1000} km`) : day.reps.s < 60 ? `${day.reps.s}"` : hms(day.reps.s).replace(/:00$/, "'")}</button>` : ''}<button type="button" class="btn small" data-a="repadd">${icon('plus')}Ripetuta</button></div>
      ${reps.length || r.repNote ? `<div style="margin-top:12px">${area('run.repNote', 'Note sulle ripetute', r.repNote, 'Recuperi, salita, come è venuta l\'ultima')}</div>` : ''}</div>
    ${day?.type === 'test' ? '' : check('isTest', 'È un test sui 10 km', !!log.test, 'Per rifare il test, o farlo in un altro giorno')}</section>`;
}
const repRow = (x, i, day) => `<div class="reprow" data-rep="${i}"><span class="no">${i + 1}</span><div class="inp"><input data-b="run.reps.${i}.m" data-t="num" type="text" inputmode="numeric" autocomplete="off" aria-label="Ripetuta ${i + 1}: metri" value="${x.m ?? ''}"></div>${dur(`run.reps.${i}.s`, '', x.s, { h: false, ph: { m: 'm', s: 's' } })}<div class="inp"><input data-b="run.reps.${i}.fc" data-t="num" type="text" inputmode="numeric" autocomplete="off" aria-label="Ripetuta ${i + 1}: FC" value="${x.fc ?? ''}"></div><span class="p" data-out="rep${i}">${x.m && x.s ? pace(x.s / x.m * 1000) : ''}</span><button type="button" class="xbtn" data-a="repdel" data-i="${i}" aria-label="Togli la ripetuta ${i + 1}">${icon('x')}</button></div>`;
function testOut(log) {
  const s = log.test?.sec; if (!s) return '<p class="sm mut">Scrivi il tempo: calcolo i ritmi nuovi.</p>';
  const n = log.test.n || L.defaultTestN(log.date);
  if (n === 2) { const g = L.raceGoal(s); return `<p><b>${pace(s / 10)}/km.</b> Obiettivo mezza: <b>${g.goal}</b>, ritmo gara ${pace(g.lo)} – ${pace(g.hi)}. <span class="mut">${esc(g.note)}</span></p>`; }
  const p = s / 10; return `<p><b>${pace(p)}/km.</b> Soglia ${pace(p + 10)} – ${pace(p + 15)}, ripetute ${pace(p)}, RM ${s < 2880 ? '4:59' : pace(p + 15)}.</p>`;
}
const bikeCard = b => `<section class="card" data-sec="bike"><h2>Bici</h2><div class="fields">${dur('bike.dur', 'Durata', b.dur, { s: false })}${field('bike.km', 'Distanza', b.km, { unit: 'km' })}${field('bike.fc', 'FC media', b.fc, { dec: false, unit: 'bpm' })}${field('bike.dp', 'Dislivello', b.dp, { dec: false, unit: 'm' })}</div>${rpe('bike.rpe', b.rpe)}</section>`;
const thaiCard = (t, day) => `<section class="card" data-sec="thai"><h2>Muay Thai</h2>${pick('thai.kind', THAI, t.kind || day?.thai, { label: 'Tipo', cls: 'must' })}<div class="fields">${dur('thai.dur', 'Durata', t.dur, { s: false, ph: { h: '1', m: '30' } })}</div>${rpe('thai.rpe', t.rpe)}${area('thai.note', 'Note', t.note, 'Botte alle gambe, come ti sei sentito')}</section>`;
function gymCard(log, day, date) {
  const g = log.gym, ok = L.has.gym(log);
  const sets = ok ? g.ex.reduce((a, e) => a + L.doneSets(e).length, 0) : 0;
  return `<section class="card" data-sec="gym"><h2>${ok ? esc(gymName(g)) : gymLabel(day?.gym) || 'Palestra'}</h2>
    <p class="mut">${ok ? `${sets} serie registrate${g.dur ? `, ${mins(g.dur)}` : ''}${g.rpe ? `, RPE ${g.rpe}` : ''}` : 'Scheda pronta con serie, obiettivi e carichi dell\'ultima volta.'}</p>
    <a class="btn full ${ok ? '' : 'primary'}" href="#/palestra/${date}">${ok ? 'Continua la scheda' : 'Apri la scheda'}</a></section>`;
}
const otherCards = list => (list || []).map((o, i) => `<section class="card" data-sec="other"><div class="row"><h2 class="grow">Altra attività</h2><button type="button" class="xbtn" data-a="otherdel" data-i="${i}" aria-label="Togli questa attività">${icon('x')}</button></div>
  <div class="fields">${line(`other.${i}.name`, 'Cosa', o.name, 'Camminata, nuoto, stretching…')}${dur(`other.${i}.dur`, 'Durata', o.dur, { s: false })}</div>${rpe(`other.${i}.rpe`, o.rpe)}${area(`other.${i}.note`, 'Note', o.note)}</section>`).join('');
const garminLine = g => g?.att?.length ? `<p class="sm mut" style="margin-top:14px">Dal Garmin: ${g.att.map(a => `<b>${esc(a.nome || 'Attività')}</b>${[a.ora, a.km && `${fmt(a.km)} km`, a.sec && mins(a.sec), a.fc && `FC ${a.fc}`].filter(Boolean).map(x => ', ' + x).join('')}`).join('; ')}. Se cambi un valore a mano, resta il tuo.</p>` : '';
const light = p => { const c = L.painColor(p); return `<div class="light ${c}"><i></i><span><b>${c[0].toUpperCase() + c.slice(1)}.</b> ${L.painAdvice(p)}</span></div>`; };
const painCard = (p, i) => `<div class="painc" data-pain="${i}"><div class="row"><div class="grow">${line(`pains.${i}.zone`, 'Dove', p.zone, 'Per esempio: ginocchio destro', 'zone')}</div><button type="button" class="xbtn" data-a="paindel" data-i="${i}" aria-label="Togli questo dolore">${icon('x')}</button></div>
  ${pick(`pains.${i}.level`, Array.from({ length: 11 }, (_, k) => [k, k]), p.level, { label: 'Quanto fa male, da 0 a 10', cls: 'ten eleven', num: true })}
  <div>${Object.entries(L.PAIN_FLAGS).map(([k, t]) => check(`pains.${i}.${k}`, t, p[k], k === 'stop' ? L.STOP_SIGNS : '')).join('')}</div>
  <div data-out="pain${i}">${light(p)}</div>${area(`pains.${i}.note`, 'Note', p.note)}</div>`;

export default function giorno(date, focus) {
  const p = L.planDay(date), day = p?.day, now = today();
  let log = clone(getLog(date)) || { date };
  log.date = date;
  if (!opened.has(date)) opened.set(date, new Set());
  const extra = opened.get(date);
  const w = p?.week || L.weekOf(date);
  const nav = `<a class="ibtn" href="#/giorno/${addDays(date, -1)}" aria-label="Giorno precedente" data-replace>${icon('left')}</a><a class="ibtn" href="#/giorno/${addDays(date, 1)}" aria-label="Giorno successivo" data-replace>${icon('right')}</a>`;

  function body() {
    const kinds = new Set(L.planned(day)); if (day?.gym) kinds.add('gym');
    for (const k of ['run', 'bike', 'thai', 'gym']) if (L.has[k](log) || extra.has(k)) kinds.add(k);
    const skip = log.status === 'saltato', future = date > now && !L.hasContent(log) && !extra.has('all');
    const plan = `<section class="slab t-${day?.type || 'riposo'}">${day ? `<div class="hd"><h2>${TYPES[day.type]}${day.thai ? ` ${day.thai}` : ''}${day.race ? `<small>${esc(day.race.name)}</small>` : day.gym ? `<small>+ ${gymText(day.gym)}</small>` : ''}</h2>${glyph(day.type)}</div>${day.thai && day.text.toLowerCase() === day.thai + '.' ? '' : `<p>${md(day.text)}</p>`}${facts(day)}${zonesBox(day, date)}` : '<p class="mut">Giorno fuori dal piano: puoi registrare comunque quello che fai.</p>'}${w ? `<a class="link" style="padding:0;min-height:32px" href="#/piano/${w.n}">Settimana ${w.n}: ${esc(w.title)}</a>` : ''}</section>`;
    if (future) return `${plan}<section class="card"><p class="mut">Questo giorno deve ancora arrivare.</p><button type="button" class="btn full" data-a="future">Registra comunque</button></section>`;
    const missing = log.status === 'fatto' && kinds.has('run') && !log.run?.km;
    const early = day?.type === 'qualita' && log.sleep != null && log.sleep < 6;
    return `${plan}
      ${early ? '<div class="callout warn"><b>Meno di 6 ore di sonno.</b> La regola del piano: solo il lento, niente qualità.</div>' : ''}
      <section style="margin-top:14px">${pick('status', Object.entries(STATUS_UI).map(([k, [ic, n]]) => [k, icon(ic) + n]), log.status, { cls: 'status' })}</section>
      ${log.status === 'modificato' || skip ? `<section class="card">${area('reason', skip ? 'Perché è saltato' : 'Cosa è cambiato', log.reason, skip ? 'Stanco, lavoro, dolore, palestra chiusa…' : 'Più corto, spostato, bici al posto della corsa…')}</section>` : ''}
      ${missing ? '<p class="sm mut" style="margin-top:10px">Scrivi almeno i km: servono al totale della settimana.</p>' : ''}
      ${garminLine(log.garmin)}
      ${skip ? '' : `${kinds.has('run') ? runCard(log, day) : ''}${kinds.has('bike') ? bikeCard(log.bike || {}) : ''}${kinds.has('thai') ? thaiCard(log.thai || {}, day) : ''}${kinds.has('gym') ? gymCard(log, day, date) : ''}${otherCards(log.other)}
      <h2 class="sec">Aggiungi un'attività</h2><div class="chips" style="margin-top:10px">${Object.entries(L.COMP).filter(([k]) => !kinds.has(k)).map(([k, n]) => `<button type="button" class="chip" data-a="open" data-k="${k}">${icon('plus')}${n}</button>`).join('')}<button type="button" class="chip" data-a="otheradd">${icon('plus')}Altro</button></div>`}
      <h2 class="sec" id="corpo">Come stai</h2>
      <section class="card"><div class="fields">${sleepField(log.sleep)}${field('weight', 'Peso', log.weight, { unit: 'kg' })}${field('waist', 'Giro vita', log.waist, { unit: 'cm' })}</div>
        ${day?.feet || log.feet || dow(date) === 4 ? `${check('feet', "Routine piedi fatta (10')", log.feet)}<details><summary>Gli esercizi</summary><ul class="sm" style="padding-left:18px">${FEET.map(f => `<li style="margin-top:6px">${esc(f[0])}: <b>${esc(f[1])}</b></li>`).join('')}</ul></details>` : ''}</section>
      <h2 class="sec">Dolori<small><a class="link" style="padding:0;min-height:0" href="#/guida/semaforo">Il semaforo</a></small></h2>
      <section class="card">${(log.pains || []).map(painCard).join('')}<button type="button" class="btn full" data-a="painadd">${icon('plus')}${log.pains?.length ? 'Un altro dolore' : 'Aggiungi un dolore'}</button></section>
      <h2 class="sec">Note</h2><section class="card">${area('notes', 'Note libere, finiscono nel resoconto', log.notes, '', 3)}</section>
      <p class="saved">Ogni modifica si salva da sola.</p>
      ${L.hasContent(log) ? '<div class="row" style="justify-content:center"><button type="button" class="link" data-a="wipe">Cancella tutto di questo giorno</button></div>' : ''}
      <datalist id="zone">${ZONE.map(z => `<option value="${esc(z)}">`).join('')}</datalist>`;
  }
  // il sonno è salvato in ore (7,5) ma si scrive in ore e minuti
  function sleepField(h) { return dur('sleepSec', 'Sonno', h == null ? null : h * 3600, { s: false }); }

  return { title: `${day3(date)} ${dayLong(date).split(' ').slice(1).join(' ')}`, color: day?.type || 'riposo', back: w ? `#/piano/${w.n}` : '#/oggi', actions: nav, html: body(), mount(el) {
    const redraw = () => { const y = scrollY; el.innerHTML = body(); scrollTo(0, y); };
    const save = (full = false) => { const auto = commit(date, log); if (auto) { toast('Segnato come fatto'); full = true; } if (full) redraw(); };
    if (focus === 'corpo') requestAnimationFrame(() => { el.querySelector('#corpo')?.scrollIntoView(); el.querySelector('[data-b=weight]')?.focus({ preventScroll: true }); });
    const model = new Proxy({}, { get: (_, k) => log[k], set: (_, k, v) => { log[k] = v; return true; }, deleteProperty: (_, k) => { delete log[k]; return true; } });
    bind(el, () => model, (path, v) => {
      const out = (k, t) => { const x = el.querySelector(`[data-out="${k}"]`); if (x) x.innerHTML = t; };
      if (path === 'sleepSec') { delete log.sleepSec; if (v == null) delete log.sleep; else if (v <= 86400) log.sleep = v / 3600; }
      if (path === 'isTest') { delete log.isTest; if (v) log.test = log.test || { n: L.defaultTestN(date) }; else delete log.test; return save(true); }
      if (path === 'status') {
        if (v == null) log.status = null; // tolto a mano: non si rimette da solo
        if (v === 'fatto' && day?.type === 'thai' && !L.has.thai(log)) log.thai = { ...log.thai, kind: log.thai?.kind || day.thai, done: true };
        if (v !== 'fatto' && log.thai?.done) { delete log.thai.done; }
        return save(true);
      }
      if (path.startsWith('run.reps.')) { const i = path.split('.')[2], x = log.run.reps[i] || {}; out('rep' + i, x.m && x.s ? pace(x.s / x.m * 1000) : ''); }
      if (path === 'run.km' || path === 'run.dur') { out('pace', paceOf(log.run?.km, log.run?.dur) || ''); const b = el.querySelector('[data-a=kmplan]'); if (b) b.hidden = !!log.run?.km; }
      if (path.startsWith('test.')) out('test', testOut(log));
      const m = /^pains\.(\d+)/.exec(path); if (m) out('pain' + m[1], light(log.pains[m[1]]));
      // il riepilogo automatico "fatto" non deve ridisegnare la pagina mentre si scrive
      const auto = commit(date, log);
      if (auto) { toast('Segnato come fatto'); el.querySelector('.status [data-v=fatto]')?.setAttribute('aria-pressed', 'true'); }
    });
    el.addEventListener('click', async e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const i = +b.dataset.i, a = b.dataset.a;
      const undo = msg => { const before = clone(log); return () => toast(msg, { action: 'Annulla', onAction: () => { log = before; saveLog(date, log); if (el.isConnected) redraw(); } }); };
      if (a === 'future') { extra.add('all'); return redraw(); }
      if (a === 'open') { extra.add(b.dataset.k); redraw(); el.querySelector(`[data-sec=${b.dataset.k}]`)?.scrollIntoView({ block: 'start' }); return; }
      if (a === 'kmplan') { setPath(log, 'run.km', day.km); return save(true); }
      if (a === 'repadd') { log.run = log.run || {}; const l = log.run.reps = log.run.reps || [], last = l.at(-1); l.push(last?.m ? { m: last.m } : {}); return save(true); }
      if (a === 'repplan') { log.run = log.run || {}; log.run.reps = Array.from({ length: day.reps.n }, () => day.reps.m ? { m: day.reps.m } : { s: day.reps.s }); saveLog(date, log); return redraw(); }
      if (a === 'repdel') { const t = undo('Ripetuta tolta'); log.run.reps.splice(i, 1); save(true); return t(); }
      if (a === 'otheradd') { log.other = [...(log.other || []), {}]; redraw(); const c = [...el.querySelectorAll('[data-sec=other]')].at(-1); c.scrollIntoView({ block: 'start' }); c.querySelector('input').focus({ preventScroll: true }); return; }
      if (a === 'otherdel') { const t = undo('Attività tolta'); log.other.splice(i, 1); save(true); return t(); }
      if (a === 'painadd') { log.pains = [...(log.pains || []), {}]; return redraw(); }
      if (a === 'paindel') { const t = undo('Dolore tolto'); log.pains.splice(i, 1); save(true); return t(); }
      if (a === 'wipe' && await ask({ title: 'Cancellare questo giorno?', text: 'Spariscono allenamento, serie, note, peso e dolori di questa data.', ok: 'Cancella', danger: true })) {
        const t = undo('Giorno cancellato'); deleteLog(date); log = { date }; extra.clear(); redraw(); t();
      }
    });
  } };
}
