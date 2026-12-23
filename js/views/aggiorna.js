import { today, dayShort, stamp, plural, plain } from '../util.js';
import { TYPES, KINDS } from '../plan-data.js';
import * as L from '../logic.js';
import { get, getLog } from '../store.js';
import { esc, md, gymLabel } from './common.js';
import { toast, ask } from '../ui.js';
import * as imp from '../importer.js';

let draft = '';
const cell = d => d ? `<b>${TYPES[d.type]}${d.gym ? ` + ${gymLabel(d.gym)}${d.gym.modo !== 'normale' ? ` (${d.gym.modo})` : ''}` : ''}</b>${d.km ? `, ${String(d.km).replace('.', ',')} km` : ''}: ${esc(plain(d.text))}` : 'niente';

export default function aggiorna() {
  const p = get.plan(), h = p.history || [], changed = Object.keys(p.weeks || {}).length;
  return { title: 'Aggiorna il piano', back: '#/piano', html: `
    <p class="mut">Incolla la risposta di Claude con il JSON, anche tutta intera: prendo solo le settimane. Prima di cambiare qualcosa ti faccio vedere le differenze.</p>
    <section class="card"><div class="field"><label for="js">Risposta di Claude</label><textarea id="js" rows="7" spellcheck="false" autocapitalize="off" autocomplete="off" style="font:14px/1.45 ui-monospace,'Roboto Mono',monospace" placeholder='{"formato": "e-train-piano", …'>${esc(draft)}</textarea></div>
      <label class="chk"><input type="checkbox" id="past"><span>Cambia anche i giorni già passati<small>Di solito no: servono per confrontare il piano con quello che hai fatto</small></span></label>
      <div class="row wrap"><button type="button" class="btn grow" id="paste">Incolla</button><button type="button" class="btn primary grow" id="go">Controlla</button></div></section>
    <div id="out"></div>
    <h2 class="sec">Aggiornamenti fatti</h2><section class="card">${h.length ? h.map((x, i) => `<div class="diff" ${i ? '' : 'style="border:0;padding:0"'}><b>${stamp(x.ts)}</b> · ${plural(x.weeks.length, 'settimana', 'settimane')} (${x.weeks.join(', ')})${x.motivo ? `<br><span class="mut">${esc(x.motivo)}</span>` : ''}</div>`).join('') : '<p class="mut">Nessuno: stai seguendo il piano originale del PDF.</p>'}
      ${h.length ? '<button type="button" class="btn full" id="undo">Annulla l\'ultimo aggiornamento</button>' : ''}${changed ? '<button type="button" class="btn full ghost" id="reset">Torna al piano originale</button>' : ''}</section>`,
  mount(el, _, rerender) {
    const $ = q => el.querySelector(q), ta = $('#js'), out = $('#out'), now = today();
    ta.oninput = () => { draft = ta.value; out.innerHTML = ''; };
    $('#paste').onclick = async () => { try { const t = await navigator.clipboard.readText(); if (!t.trim()) return toast('Gli appunti sono vuoti'); ta.value = draft = t; check(); } catch { ta.focus(); toast('Tieni premuto nella casella e scegli Incolla', { ms: 5000 }); } };
    $('#go').onclick = check; $('#past').onchange = () => { if (out.innerHTML) check(); };
    const fail = list => { out.innerHTML = `<div class="callout bad"><b>Non ho cambiato niente.</b><ul style="padding-left:20px;margin-top:8px">${list.slice(0, 12).map(e => `<li>${esc(e)}</li>`).join('')}</ul>${list.length > 12 ? `<p>… e altri ${list.length - 12}</p>` : ''}<p class="sm" style="margin-top:8px">Puoi copiare questo messaggio a Claude e chiedergli di correggere il JSON.</p></div>`; out.scrollIntoView({ block: 'center' }); };
    function check() {
      let r; try { r = imp.parseWeeks(imp.extractJson(ta.value), now); } catch (e) { return fail([e.message]); }
      if (r.errors.length) return fail(r.errors);
      let ws = r.weeks, kept = 0; if (!$('#past').checked) ({ weeks: ws, kept } = imp.keepPast(ws, now));
      const diffs = ws.map(imp.diffWeek), live = diffs.filter(d => !imp.isEmptyDiff(d));
      if (!live.length) { out.innerHTML = `<div class="callout">Le settimane incollate sono uguali al piano di adesso${kept ? ', a parte i giorni già passati' : ''}: non c'è niente da cambiare.</div>`; return; }
      ws = ws.filter(w => live.some(d => d.n === w.n));
      const logged = live.flatMap(d => d.days).filter(d => L.hasContent(getLog(d.date))).map(d => dayShort(d.date));
      const notes = [...r.warnings, ...(kept ? [`${plural(kept, 'giorno già passato resta com\'era', 'giorni già passati restano com\'erano')}.`] : []), ...(logged.length ? [`Hai già registrato qualcosa per ${logged.join(', ')}: i dati restano, cambia solo il piano.`] : [])];
      out.innerHTML = `<h2 class="sec">Cosa cambia</h2>${r.motivo ? `<div class="callout">${esc(r.motivo)}</div>` : ''}${notes.length ? `<div class="callout warn"><ul style="padding-left:20px">${notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>` : ''}
        ${live.map(d => { const w = ws.find(x => x.n === d.n); return `<section class="card"><h3>Settimana ${d.n}: ${esc(w.title)}${d.isNew ? ' (nuova)' : ''}</h3>${d.head.map(x => `<div class="diff"><span class="mut">${x.name}</span> <span class="old">${esc(x.from)}</span><div class="new">${esc(x.to)}</div></div>`).join('')}${d.days.map(x => `<div class="diff"><span class="mut">${dayShort(x.date)}</span>${x.from ? `<div class="old">${cell(x.from)}</div>` : ''}<div class="new">${cell(x.to)}</div></div>`).join('')}</section>`; }).join('')}
        <button type="button" class="btn primary full" style="margin-top:12px" id="apply">Applica a ${plural(ws.length, 'settimana', 'settimane')}</button>`;
      $('#apply').onclick = () => { if (!imp.applyWeeks(ws, r.motivo)) return; draft = ''; rerender(); scrollTo(0, 0); toast(`Piano aggiornato: ${plural(ws.length, 'settimana cambiata', 'settimane cambiate')}`, { action: 'Annulla', onAction: () => { imp.undoLast(); rerender(); } }); };
      out.scrollIntoView({ block: 'start' });
    }
    if ($('#undo')) $('#undo').onclick = () => { const x = imp.undoLast(); rerender(); toast(`Annullato: ${plural(x.weeks.length, 'settimana torna', 'settimane tornano')} com'era prima`); };
    if ($('#reset')) $('#reset').onclick = async () => { if (await ask({ title: 'Tornare al piano originale?', text: `${plural(changed, 'settimana modificata torna', 'settimane modificate tornano')} come nel PDF. Le tue registrazioni restano.`, ok: 'Torna all\'originale', danger: true })) { imp.resetPlan(); rerender(); toast('Piano originale ripristinato'); } };
  } };
}
