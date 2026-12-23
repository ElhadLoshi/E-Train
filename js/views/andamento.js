import { today, addDays, dm, dmy, it, hms, pace, mins, plural, round } from '../util.js';
import * as L from '../logic.js';
import { getLog, logDates } from '../store.js';
import { esc } from './common.js';
import { weekBars, barsTable, weightLine } from '../charts.js';
import { setText } from '../report.js';

export function pacesBox(now = today()) {
  const p = L.pacesAt(now), ts = L.tests();
  return `<section class="card"><h2>I tuoi ritmi adesso</h2><div class="zones" style="border:0;padding:0">${L.ZONES.filter(z => !['allunghi', 'salite'].includes(z)).map(z => `<div><span>${p[z].name}${p[z].why ? `<br><span class="dim sm">${esc(p[z].why)}</span>` : ''}</span><b>${p[z].pace}</b></div>`).join('')}</div>
    ${ts.length ? `<div class="zones">${ts.map(t => `<div><span>Test ${t.n}, ${dmy(t.date)}${t.n === 2 ? `<br><span class="dim sm">Obiettivo mezza ${L.raceGoal(t.sec).goal}</span>` : ''}</span><b>${hms(t.sec)} · ${pace(t.sec / 10)}/km</b></div>`).join('')}</div>` : '<p class="sm mut">Nessun test registrato: valgono i ritmi scritti nel piano. Si aggiornano da soli quando registri il test sui 10 km.</p>'}
    ${L.lastTest(2) && L.lastTest(1) ? '<p class="sm mut">Il Test 2 cambia solo il ritmo mezza: soglia e ripetute restano quelle del Test 1, come dice il piano.</p>' : ''}</section>`;
}

export default function andamento() {
  const now = today(), ws = L.weeks(), stats = ws.map(w => ({ w, s: L.weekStats(w) })), cur = L.weekOf(now)?.n;
  const past = stats.filter(x => x.w.start <= now), closed = stats.filter(x => addDays(x.w.start, 6) < now);
  const sum = (l, f) => l.reduce((a, x) => a + f(x), 0);
  const rows = stats.map(({ w, s }) => ({ n: w.n, label: w.title, kind: w.kind, plan: w.km || 0, done: round(s.km), now: w.n === cur }));
  const dpRows = stats.slice(Math.max(0, stats.findIndex(x => x.w.dp || x.s.dp))).map(({ w, s }) => ({ n: w.n, label: w.title, kind: w.kind, plan: w.dp || 0, done: Math.round(s.dp), now: w.n === cur }));
  const ref = L.weightRef(), pts = L.weights().filter(x => x.kg != null).map(x => ({ date: x.date, v: x.kg, ref: L.refAt(x.date) })), waist = L.weights().filter(x => x.waist != null);
  const sess = L.gymSessions(), names = new Map();
  for (const d of sess) for (const e of getLog(d).gym.ex) if (L.doneSets(e).length) names.set(e.id, e.name);
  const lastW = pts.at(-1);
  return { title: 'Andamento', html: `
    <div class="tiles"><div class="tile"><span>Corsa finora</span><b>${it(sum(past, x => x.s.km), 0)} km</b><small>${closed.length ? `previsti ${it(sum(closed, x => x.w.km || 0), 0)} nelle settimane chiuse` : 'prima settimana in corso'}</small></div>
      <div class="tile"><span>Allenamenti fatti</span><b>${sum(past, x => x.s.fatto + x.s.modificato)}</b><small>${plural(sum(past, x => x.s.saltato), 'saltato', 'saltati')}</small></div>
      <div class="tile"><span>Palestra</span><b>${sum(past, x => x.s.gym)}</b><small>sedute</small></div><div class="tile"><span>Bici</span><b>${mins(sum(past, x => x.s.bikeSec))}</b><small>in tutto</small></div></div>
    <h2 class="sec">Km a settimana</h2><section class="card"><div class="legend"><span><i class="c-done"></i>Fatti</span><span><i class="c-plan"></i>Previsti</span></div><div class="chart" data-c="km"></div>${barsTable(rows, 'km')}</section>
    <h2 class="sec">Dislivello a settimana</h2><section class="card"><div class="legend"><span><i class="c-done"></i>Fatto</span><span><i class="c-plan"></i>Previsto</span></div><div class="chart" data-c="dp"></div>${barsTable(dpRows, 'm')}</section>
    <h2 class="sec">Peso${lastW ? `<small>${it(lastW.v)} kg il ${dm(lastW.date)}</small>` : ''}</h2>
    <section class="card">${pts.length || ref.length ? `<div class="legend"><span><i class="ln"></i>Il tuo peso</span>${ref.length ? '<span><i class="ln da"></i>Riferimento del piano</span>' : ''}</div><div class="chart" data-c="kg"></div>
      <details class="tbl"><summary>Vedi i numeri in tabella</summary><div class="scroll"><table><thead><tr><th>Data</th><th>Peso</th><th>Riferimento</th></tr></thead><tbody>${[...pts.map(p => ({ d: p.date, v: p.v, r: p.ref })), ...ref.map(r => ({ d: r.date, l: r.label, r }))].sort((a, b) => a.d < b.d ? -1 : 1).map(x => `<tr><td>${dmy(x.d)}${x.l ? ` · ${x.l}` : ''}</td><td class="n">${x.v != null ? it(x.v) : ''}</td><td class="n">${x.r ? (x.r.lo === x.r.hi ? it(x.r.lo) : `${it(x.r.lo)} – ${it(x.r.hi)}`) : ''}</td></tr>`).join('')}</tbody></table></div></details>` : '<p class="mut">Ancora nessun peso registrato. Ti pesi il mercoledì mattina: lo scrivi nel registro del giorno, in "Come stai".</p>'}
      ${ref.length ? '' : '<div class="callout" style="background:var(--s2)">Per vedere anche i valori del piano, inserisci i pesi di riferimento. <a class="link" href="#/dati/pesi">Inserisci i pesi</a></div>'}
      ${waist.length ? `<p class="sm mut">Giro vita: ${waist.slice(-5).map(x => `<b>${it(x.waist)} cm</b> (${dm(x.date)})`).join(', ')}</p>` : ''}</section>
    <h2 class="sec">Ritmi e test</h2>${pacesBox(now)}
    <h2 class="sec">Diario della palestra<small>${plural(sess.length, 'seduta', 'sedute')}</small></h2>
    <section class="card">${names.size ? `<div class="field"><label for="exsel">Esercizio</label><select id="exsel">${[...names].sort((a, b) => a[1].localeCompare(b[1], 'it')).map(([id, n]) => `<option value="${esc(id)}">${esc(n)}</option>`).join('')}</select></div><div id="exh"></div>` : '<p class="mut">Quando registri la prima seduta, qui trovi la storia di ogni esercizio: carichi, serie e note.</p>'}
      ${sess.length ? `<details><summary>Tutte le sedute</summary><div class="chips">${sess.slice().reverse().map(d => `<a class="chip" href="#/palestra/${d}">${dmy(d)}</a>`).join('')}</div></details>` : ''}</section>`,
  mount(el) {
    const open = n => { location.hash = `#/piano/${n}`; };
    weekBars(el.querySelector('[data-c=km]'), rows, { unit: 'km', name: 'Km di corsa a settimana, previsti e fatti', onOpen: open });
    weekBars(el.querySelector('[data-c=dp]'), dpRows, { unit: 'm', name: 'Dislivello a settimana, previsto e fatto', onOpen: open });
    const kg = el.querySelector('[data-c=kg]'); if (kg) weightLine(kg, pts, ref, { from: L.planStart(), to: L.planEnd() });
    const sel = el.querySelector('#exsel'), show = () => {
      const h = L.gymHistory(sel.value).reverse(), best = L.maxKg(h.flatMap(x => x.sets));
      el.querySelector('#exh').innerHTML = `${best != null ? `<p class="mut">Carico più alto: <b style="color:var(--tx)">${it(best, 2)} kg</b></p>` : ''}<div class="scroll" style="margin-top:10px"><table><thead><tr><th>Data</th><th>Serie</th></tr></thead><tbody>${h.map(x => `<tr><td><a href="#/palestra/${x.date}">${dm(x.date)}</a>${x.modo === 'leggera' ? '<br><span class="dim sm">leggera</span>' : ''}</td><td>${esc(x.sets.map(setText).join(', '))}${x.note ? `<br><span class="mut sm">${esc(x.note)}</span>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
    };
    if (sel) { sel.onchange = show; show(); }
  } };
}
