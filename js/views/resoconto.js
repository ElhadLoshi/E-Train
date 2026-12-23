import { today, dmy, it, stamp } from '../util.js';
import * as L from '../logic.js';
import { get, set } from '../store.js';
import { esc } from './common.js';
import { buildReport, periodFor } from '../report.js';
import { toast, copyText, download, icon } from '../ui.js';

const st = { kind: null, from: '', to: '', ask: '' };
const PER = [['invio', "Dall'ultimo invio"], ['7', '7 giorni'], ['14', '14 giorni'], ['tutto', 'Tutto'], ['date', 'Date scelte']];

export default function resoconto() {
  const now = today(), sent = get.sent(), s = get.settings();
  st.kind = st.kind || 'invio';
  const left = L.weeks().filter(w => w.days.at(-1).date >= now).length;
  const opts = [[0, 'Non includere'], [1, 'Solo questa settimana'], [2, '2 settimane'], [4, '4 settimane'], [6, '6 settimane'], [8, '8 settimane'], [99, `Tutte (${left})`]];
  return { title: 'Resoconto', html: `
    <p class="mut">Prepara il testo da incollare in Claude: piano contro fatto, e la richiesta di riaggiustare le settimane.</p>
    <section class="card"><div class="field"><span class="lab">Periodo</span><div class="chips" id="per" role="group" aria-label="Periodo">${PER.map(([k, n]) => `<button type="button" class="chip" data-k="${k}" aria-pressed="${st.kind === k}">${n}</button>`).join('')}</div></div>
      <div class="fields" id="dates" ${st.kind === 'date' ? '' : 'hidden'}><div class="field"><label for="df">Dal</label><input type="date" id="df" value="${st.from}"></div><div class="field"><label for="dt">Al</label><input type="date" id="dt" value="${st.to}"></div></div>
      <p class="mut sm" id="plab"></p>
      <div class="field"><label for="nw">Piano delle settimane successive</label><select id="nw">${opts.map(([v, n]) => `<option value="${v}" ${v === s.reportWeeks ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <label class="chk"><input type="checkbox" id="ctx" ${s.reportContext ? 'checked' : ''}><span>Spiega a Claude obiettivi e regole<small>Serve se apri una chat nuova</small></span></label>
      <div class="field"><label for="ask">Vuoi chiedere qualcosa di preciso?</label><textarea id="ask" rows="2" placeholder="Per esempio: la settimana prossima sono via da giovedì">${esc(st.ask)}</textarea></div></section>
    <details class="card" id="prev"><summary style="padding:0;min-height:0">Leggi il testo prima di inviarlo</summary><pre id="txt"></pre></details>
    <div class="sticky" style="margin-top:14px"><button type="button" class="btn primary" id="copy">Copia</button><button type="button" class="btn" id="share">Condividi</button></div>
    <p class="sm mut" style="margin-top:14px" id="sent">${sent ? `Ultimo invio: ${stamp(sent.ts)}, fino al ${dmy(sent.to)}.` : 'Non hai ancora inviato un resoconto: parto dall\'inizio.'}</p>
    <div class="row wrap"><button type="button" class="link" id="file">Salva come file di testo</button></div>
    <section class="card"><h2>E poi?</h2><p class="mut">Incolla il testo in Claude. Se cambia qualcosa ti risponde con un blocco JSON: copialo e aprilo qui.</p><a class="btn full" href="#/aggiorna">Aggiorna il piano</a></section>`,
  mount(el) {
    const $ = q => el.querySelector(q); let text = '', per = null;
    const build = () => {
      const p = periodFor(st.kind, { from: $('#df').value, to: $('#dt').value }, now);
      const bad = p.from > p.to || p.to > now;
      $('#plab').textContent = bad ? (p.from > p.to ? 'La data di inizio viene dopo quella di fine.' : 'La data di fine non può essere nel futuro.') : `Dal ${dmy(p.from)} al ${dmy(p.to)}`;
      $('#copy').disabled = $('#share').disabled = $('#file').disabled = bad; if (bad) { text = ''; $('#txt').textContent = ''; return; }
      per = p; text = buildReport({ ...p, nWeeks: +$('#nw').value, context: $('#ctx').checked, ask: st.ask });
      $('#txt').textContent = text; $('#prev summary').textContent = `Leggi il testo prima di inviarlo (${it(text.length, 0)} caratteri)`;
    };
    const mark = () => { const old = get.sent(); set.sent({ ts: Date.now(), from: per.from, to: per.to }); $('#sent').textContent = `Ultimo invio: ${stamp(Date.now())}, fino al ${dmy(per.to)}.`; return old; };
    const done = msg => { const old = mark(); toast(msg, { action: 'Non segnare come inviato', onAction: () => { set.sent(old); const x = document.querySelector('#sent'); if (x) x.textContent = old ? `Ultimo invio: ${stamp(old.ts)}, fino al ${dmy(old.to)}.` : 'Nessun invio segnato.'; } }); };
    $('#per').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; st.kind = b.dataset.k; el.querySelectorAll('#per button').forEach(x => x.setAttribute('aria-pressed', x === b));
      if (st.kind === 'date' && !$('#df').value) { const p = periodFor('7', {}, now); $('#df').value = st.from = p.from; $('#dt').value = st.to = p.to; } $('#dates').hidden = st.kind !== 'date'; build(); };
    $('#df').onchange = $('#dt').onchange = () => { st.from = $('#df').value; st.to = $('#dt').value; build(); };
    $('#nw').onchange = () => { set.settings({ reportWeeks: +$('#nw').value }); build(); };
    $('#ctx').onchange = () => { set.settings({ reportContext: $('#ctx').checked }); build(); };
    $('#ask').oninput = () => { st.ask = $('#ask').value; build(); };
    $('#copy').onclick = async () => { if (await copyText(text)) done('Resoconto copiato: incollalo in Claude'); else toast('Non riesco a copiare: usa "Condividi" o "Salva come file"', { ms: 5000 }); };
    $('#share').onclick = async () => {
      if (!navigator.share) { if (await copyText(text)) done('Condivisione non disponibile qui: ho copiato il testo'); return; }
      try { await navigator.share({ title: 'Resoconto E-Train', text }); done('Resoconto condiviso'); } catch (e) { if (e.name !== 'AbortError') toast('Condivisione non riuscita: prova con "Copia"', { ms: 5000 }); }
    };
    $('#file').onclick = () => { download(`resoconto-${per.to}.md`, text, 'text/markdown'); done('File salvato nei download'); };
    if (!navigator.share) $('#share').innerHTML = 'Condividi';
    build();
  } };
}
