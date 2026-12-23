// La seduta di palestra: scheda pronta, serie, carichi dell'ultima volta, timer.
import { dayLong, clone, dm, it, num, hms, today, slug } from '../util.js';
import { SHEETS, GYM_MODES, EXERCISES } from '../plan-data.js';
import * as L from '../logic.js';
import { getLog, saveLog, get, set } from '../store.js';
import { esc, icon, commit } from './common.js';
import { bind, field, dur, rpe, area, toast, ask, check } from '../ui.js';
import { setText, exTarget } from '../report.js';
import * as timer from '../timer.js';

const UNITS = [['kr', 'Kg e ripetizioni'], ['r', 'Solo ripetizioni'], ['s', 'Secondi'], ['km', 'Kg e metri']];

export default function palestra(date) {
  const day = L.planDay(date)?.day;
  let log = clone(getLog(date)) || { date };
  if (!L.has.gym(log) && !log.gym?.picked) log.gym = L.buildGym(date, day); // una seduta cambiata a mano resta com'è
  let g = log.gym, menu = -1;
  const lasts = new Map();
  const last = id => { if (!lasts.has(id)) lasts.set(id, L.lastFor(id, date)); return lasts.get(id); };
  const persist = () => { log.gym = g; return commit(date, log); };

  const val = (s, k) => s[k] == null ? '' : it(s[k], 2).replace(/\./g, '');
  function setRow(e, i, j) {
    const s = e.sets[j], sug = L.suggest(e, j, g.modo, last(e.id)), use = L.fieldsOf(e.f), second = e.f === 'km' ? 'm' : 'rip';
    const inp = (k, name) => `<input data-b="gym.ex.${i}.sets.${j}.${k}" data-t="num" type="text" inputmode="${k === 'kg' ? 'decimal' : 'numeric'}" autocomplete="off" enterkeyhint="next" class="${use.includes(k) ? '' : 'off'}" aria-label="Serie ${j + 1}: ${name}" value="${val(s, k)}" placeholder="${sug[k] != null ? it(sug[k], 2) : use.includes(k) && k !== 'kg' && e.target ? esc(e.target) : ''}">`;
    return `<div class="setrow"><span class="no">${j + 1}</span>${inp('kg', 'kg')}${inp(second, second === 'm' ? 'metri' : 'ripetizioni')}${inp('sec', 'secondi')}<button type="button" class="okb" data-a="ok" data-i="${i}" data-j="${j}" aria-pressed="${!!s.ok}" aria-label="Serie ${j + 1} fatta">${icon('check')}</button></div>`;
  }
  function lastLine(e) {
    const l = last(e.id); if (!l) return '';
    return `<p class="last">Ultima volta (${dm(l.date)}${l.modo === 'leggera' ? ', leggera' : ''}): <b>${esc(l.sets.map(setText).join(', '))}</b>${g.modo === 'leggera' && l.modo !== 'leggera' && L.maxKg(l.sets) != null ? '. Proposti i carichi al 60%' : ''}${l.note ? `<br>${esc(l.note)}` : ''}</p>`;
  }
  function exCard(e, i) {
    const n = L.doneSets(e).length, full = e.sets.length > 0 && e.sets.every(s => s.ok);
    return `<section class="ex${full ? ' full' : ''}" data-ex="${i}"><div class="exh"><h3>${i + 1}. ${esc(e.name)}</h3><button type="button" class="ibtn" data-a="menu" data-i="${i}" aria-expanded="${menu === i}" aria-label="Opzioni di ${esc(e.name)}">${icon('dots')}</button></div>
      ${exTarget(e) ? `<p class="tgt">${esc(exTarget(e))}</p>` : ''}${lastLine(e)}
      ${menu === i ? `<div class="menu"><div class="row">${[['up', 'Sposta su', i === 0], ['down', 'Sposta giù', i === g.ex.length - 1]].map(([a, t, d]) => `<button type="button" class="btn small grow" data-a="${a}" data-i="${i}" ${d ? 'disabled' : ''}>${t}</button>`).join('')}</div>
        <div class="fields"><div class="field"><label for="rest${i}">Recupero</label><select id="rest${i}" data-sel="rest" data-i="${i}">${[...new Set([30, 45, 60, 75, 90, 120, 150, 180, 240, e.rest])].sort((a, b) => a - b).map(s => `<option value="${s}" ${s === e.rest ? 'selected' : ''}>${hms(s)}</option>`).join('')}</select></div>
        <div class="field"><label for="unit${i}">Cosa si misura</label><select id="unit${i}" data-sel="f" data-i="${i}">${UNITS.map(([k, t]) => `<option value="${k}" ${k === e.f ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
        <button type="button" class="btn small danger" data-a="exdel" data-i="${i}">Togli l'esercizio</button></div>` : ''}
      <div class="setrow h"><span></span><span>kg</span><span>${e.f === 'km' ? 'metri' : 'rip.'}</span><span>sec.</span><span>fatta</span></div>${e.sets.map((_, j) => setRow(e, i, j)).join('')}
      <div class="exf"><button type="button" class="btn small" data-a="setadd" data-i="${i}">+ serie</button><button type="button" class="btn small" data-a="setdel" data-i="${i}" ${e.sets.length ? '' : 'disabled'}>− serie</button>${e.note || e.noteOpen ? '' : `<button type="button" class="btn small" data-a="note" data-i="${i}">Nota</button>`}</div>
      ${e.note || e.noteOpen ? `<div style="margin-top:10px">${area(`gym.ex.${i}.note`, 'Nota', e.note, 'Tecnica, fastidi, carico da provare la prossima volta')}</div>` : ''}</section>`;
  }
  const progress = () => { const tot = g.ex.reduce((a, e) => a + e.sets.length, 0), done = g.ex.reduce((a, e) => a + L.doneSets(e).length, 0); return { tot, done }; };
  function body() {
    const { tot, done } = progress(), set = get.settings();
    const phases = g.scheda === 'A' ? Object.entries(SHEETS.A.phases) : [];
    return `<section class="card" style="margin-top:4px"><div class="fields"><div class="field"><label for="sch">Scheda</label><select id="sch" data-sel="scheda">${[...Object.entries(SHEETS).map(([k, s]) => [k, s.name]), ['libera', g.custom ? 'Dal piano' : 'Vuota']].map(([k, n]) => `<option value="${k}" ${k === g.scheda ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
        <div class="field"><label for="modo">Intensità</label><select id="modo" data-sel="modo">${Object.entries(GYM_MODES).map(([k, m]) => `<option value="${k}" ${k === g.modo ? 'selected' : ''}>${m.name}</option>`).join('')}</select></div>
        ${phases.length ? `<div class="field wide"><label for="fase">Fase</label><select id="fase" data-sel="phase">${phases.map(([k, p]) => `<option value="${k}" ${+k === g.phase ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>` : ''}</div>
        ${GYM_MODES[g.modo]?.hint ? `<p class="mut">${esc(GYM_MODES[g.modo].hint)}</p>` : ''}
        <div><div class="mlab"><span>Serie fatte</span><span data-out="prog"><b>${done}</b> di ${tot}</span></div><div class="meter"><i data-out="bar" style="width:${tot ? 100 * done / tot : 0}%"></i></div></div>
        <p class="sm mut">Kg = carico totale: due manubri da 20 kg si segnano 40. Tocca la spunta con le caselle vuote per confermare i valori in grigio.</p></section>
      ${g.ex.map(exCard).join('')}
      <button type="button" class="btn full" style="margin-top:12px" data-a="exadd">${icon('plus')}Aggiungi un esercizio</button>
      <h2 class="sec">Recupero</h2><section class="card"><div class="tpre">${[45, 60, 90, 120, 180].map(s => `<button type="button" class="btn" data-a="timer" data-s="${s}">${hms(s)}</button>`).join('')}</div>
        <div>${check('_auto', 'Parte da solo quando spunti una serie', set.autoTimer)}${check('_sound', 'Suono alla fine', set.sound)}${check('_vibrate', 'Vibrazione alla fine', set.vibrate)}</div></section>
      <h2 class="sec">La seduta</h2><section class="card"><div class="fields">${dur('gym.dur', 'Durata', g.dur, { s: false })}</div>${rpe('gym.rpe', g.rpe)}${area('gym.note', 'Note sulla seduta', g.note)}</section>
      <a class="btn primary full" style="margin-top:16px" href="#/giorno/${date}" data-back>Fine</a><p class="saved">Ogni modifica si salva da sola.</p>`;
  }
  return { title: g.scheda === 'libera' ? 'Palestra' : SHEETS[g.scheda].name, back: `#/giorno/${date}`, html: `<p class="mut" style="margin:0 0 8px">${dayLong(date)}</p><div id="gym">${body()}</div>`, mount(root) {
    const el = root.querySelector('#gym');
    const redraw = () => { const y = scrollY; el.innerHTML = body(); scrollTo(0, y); };
    const prog = () => { const { tot, done } = progress(); el.querySelector('[data-out=prog]').innerHTML = `<b>${done}</b> di ${tot}`; el.querySelector('[data-out=bar]').style.width = (tot ? 100 * done / tot : 0) + '%'; };
    const said = auto => { if (auto) toast('Allenamento del giorno segnato come fatto'); };
    bind(el, () => ({ gym: g }), (path, v) => {
      if (path[0] === '_') { set.settings({ [{ _auto: 'autoTimer', _sound: 'sound', _vibrate: 'vibrate' }[path]]: !!v }); return; }
      said(persist()); prog();
    });
    const undo = msg => { const before = clone(g); return () => toast(msg, { action: 'Annulla', onAction: () => { g = before; persist(); if (el.isConnected) redraw(); } }); };
    async function rebuild(choice) {
      if (g.ex.some(e => L.doneSets(e).length || e.note) && !await ask({ title: 'Cambiare scheda?', text: 'Le serie già scritte in questa seduta vengono sostituite dalla scheda nuova.', ok: 'Cambia scheda', danger: true })) return redraw();
      const keep = { dur: g.dur, rpe: g.rpe, note: g.note };
      g = { ...L.buildGym(date, day, { scheda: g.scheda, modo: g.modo, phase: g.phase || undefined, ...choice }), ...JSON.parse(JSON.stringify(keep)), picked: true };
      menu = -1; persist(); redraw();
      const t = document.querySelector('#top h1'); if (t) t.textContent = SHEETS[g.scheda]?.name || 'Palestra';
    }
    el.addEventListener('change', e => {
      const s = e.target.dataset.sel; if (!s) return;
      if (s === 'scheda') return rebuild({ scheda: e.target.value, phase: undefined });
      if (s === 'phase') return rebuild({ phase: +e.target.value });
      if (s === 'modo') { if (g.ex.some(x => L.doneSets(x).length || x.note)) { g.modo = e.target.value; persist(); return redraw(); } return rebuild({ modo: e.target.value }); }
      const x = g.ex[+e.target.dataset.i]; x[s] = s === 'rest' ? +e.target.value : e.target.value; g.picked = true; persist(); redraw();
    });
    el.addEventListener('click', async e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const a = b.dataset.a, i = +b.dataset.i, x = g.ex[i];
      if (a === 'timer') return timer.start(+b.dataset.s);
      if (a === 'ok') {
        const j = +b.dataset.j, s = x.sets[j];
        if (s.ok) { delete s.ok; } else {
          const sug = L.suggest(x, j, g.modo, last(x.id)); // solo le caselle vuote
          for (const k of L.fieldsOf(x.f)) if (s[k] == null && sug[k] != null) s[k] = sug[k];
          s.ok = true;
          if (get.settings().autoTimer) timer.start(x.rest, x.name);
        }
        const auto = persist();
        const row = b.closest('.setrow'), tmp = document.createElement('div'); tmp.innerHTML = setRow(x, i, j); row.replaceWith(tmp.firstChild);
        el.querySelector(`[data-ex="${i}"]`).classList.toggle('full', x.sets.every(q => q.ok));
        prog(); return said(auto);
      }
      if (a === 'menu') { menu = menu === i ? -1 : i; return redraw(); }
      if (a === 'note') { x.noteOpen = true; redraw(); delete x.noteOpen; return el.querySelector(`[data-b="gym.ex.${i}.note"]`)?.focus(); }
      if (a !== 'exadd') g.picked = true;
      if (a === 'setadd') { x.sets.push({}); persist(); return redraw(); }
      if (a === 'setdel') { const t = undo('Serie tolta'), s = x.sets.at(-1); x.sets.pop(); persist(); redraw(); if (L.setHasData(s)) t(); return; }
      if (a === 'up' || a === 'down') { const k = i + (a === 'up' ? -1 : 1); [g.ex[i], g.ex[k]] = [g.ex[k], g.ex[i]]; menu = k; persist(); redraw(); return el.querySelector(`[data-ex="${k}"]`)?.scrollIntoView({ block: 'nearest' }); }
      if (a === 'exdel') { const t = undo(`${x.name}: tolto`); g.ex.splice(i, 1); menu = -1; persist(); redraw(); return t(); }
      if (a === 'exadd') {
        const names = [...new Set([...Object.values(EXERCISES).map(q => q.name), ...L.gymSessions().flatMap(d => getLog(d).gym.ex.map(q => q.name))])].sort((p, q) => p.localeCompare(q, 'it'));
        const d = await ask({ title: 'Aggiungi un esercizio', ok: 'Aggiungi', html: `<div class="field"><label for="nx">Nome</label><div class="inp"><input id="nx" list="nxl" autocomplete="off" placeholder="Scegli o scrivi"></div><datalist id="nxl">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist></div><div class="field"><label for="nu">Cosa si misura</label><select id="nu"><option value="">Automatico</option>${UNITS.map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></div><div class="fields" style="margin-top:14px"><div><label class="lab" for="ns">Serie</label><div class="inp"><input id="ns" inputmode="numeric" value="3"></div></div><div><label class="lab" for="nt">Obiettivo</label><div class="inp"><input id="nt" placeholder="8-10"></div></div></div>` });
        if (!d) return; const name = d.querySelector('#nx').value.trim(); if (!name) return toast('Scrivi il nome dell\'esercizio');
        g.picked = true;
        g.ex.push(L.newExercise(name.slice(0, 80), { f: d.querySelector('#nu').value || undefined, sets: Math.round(num(d.querySelector('#ns').value) || 3), target: d.querySelector('#nt').value.trim().slice(0, 20) }));
        persist(); redraw(); el.querySelector(`[data-ex="${g.ex.length - 1}"]`).scrollIntoView({ block: 'center' });
      }
    });
  } };
}
