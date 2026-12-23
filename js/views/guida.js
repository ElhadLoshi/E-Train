import { md, esc, hms, it, today } from '../util.js';
import { GUIDE, CHECKS } from '../guide-data.js';
import { FEET } from '../plan-data.js';
import * as L from '../logic.js';
import { get, set } from '../store.js';
import { pacesBox } from './andamento.js';
import { sectionPebble } from '../art.js';

const LOOK = { piano: ['piano', 'lento'], settimana: ['oggi', 'qualita'], ritmi: ['qualita', 'test'], regole: ['guida', 'lungo'], semaforo: ['semaforo', 'thai'], palestra: ['palestra', 'palestra'], piedi: ['piede', 'trail'], scarpe: ['scarpa', 'bici'], gare: ['gara', 'gara'], mezza: ['lungo', 'lungo'], lavaredo: ['trail', 'thai'], alimentazione: ['mela', 'lento'], checklist: ['lista', 'qualita'] };

// le sezioni personali caricate dal file prendono il posto di quelle pubbliche
export const sections = () => { const g = get.profile().guide || {}; return GUIDE.map(s => Array.isArray(g[s.id]) ? { ...s, blocks: g[s.id], personal: true } : s); };

const table = (head, rows) => `<div class="scroll"><table class="${head.length > 3 ? 'stack' : ''}"><thead><tr>${head.map(h => `<th>${md(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td data-l="${esc(head[i])}">${md(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const checklist = id => { const c = get.checks(); return `<section class="card" style="padding-block:6px">${(CHECKS[id] || []).map(x => { const on = !!c[`${id}:${x.id}`]; return `<label class="chk${on ? ' done' : ''}" style="margin:0"><input type="checkbox" data-check="${id}:${x.id}" ${on ? 'checked' : ''}><span>${esc(x.text)}${x.when ? `<small>${esc(x.when)}</small>` : ''}</span></label>`; }).join('')}</section>`; };
const live = {
  ritmi: () => pacesBox(today()),
  piedi: () => table(['Esercizio', 'Serie x ripetute', 'A cosa serve'], FEET),
  pesi: () => { const r = L.weightRef(); return r.length ? table(['Quando', 'Peso di riferimento'], r.map(x => [x.label, x.lo === x.hi ? `circa ${it(x.lo)} kg` : `circa ${it(x.lo)}-${it(x.hi)} kg`])) : '<div class="callout">I pesi di riferimento sono personali e stanno solo sul telefono. <a class="link" href="#/dati/pesi">Inserisci i pesi</a></div>'; },
  lavaredo: () => { const g = L.lavaredoGoal(); return g ? `<div class="callout"><b>Dal tuo Mugello (${hms(g.mugello)}):</b> primo riferimento per Lavaredo ${hms(g.goal)}.</div>` : ''; },
};
function block(b) {
  const [t, a, c] = b;
  switch (t) {
    case 'h': return `<h2>${md(a)}</h2>`;
    case 'p': return `<p>${md(a)}</p>`;
    case 'ul': return `<ul>${a.map(x => `<li>${md(x)}</li>`).join('')}</ul>`;
    case 't': return table(a, c);
    case 'n': return `<p class="sm" style="color:var(--tx3)">${md(a)}</p>`;
    case 'x': return `<div class="callout">${md(a)}</div>`;
    case 'sem': return `<section class="card"><div class="light ${['verde', 'giallo', 'rosso'].includes(a) ? a : ''}"><i></i><span><b>${md(c)}.</b> ${md(b[3])}</span></div><p><b>Cosa fai:</b> ${md(b[4])}</p></section>`;
    case 'live': return live[a]?.() || '';
    case 'check': return checklist(a);
    default: return '';
  }
}
export function guida() {
  const ck = get.checks(), tot = CHECKS.dafare.length, n = CHECKS.dafare.filter(x => ck['dafare:' + x.id]).length;
  return { title: 'Guida', html: `<div class="gl">${sections().map((s, i) => `<a class="t-${LOOK[s.id]?.[1]}" href="#/guida/${s.id}">${sectionPebble(i, LOOK[s.id]?.[0])}<b>${esc(s.title)}</b><span>${s.id === 'checklist' ? `${n} cose fatte su ${tot}, più il materiale` : esc(s.sub)}</span></a>`).join('')}</div>
    <p class="sm dim" style="margin-top:18px">Indicazioni generali dal tuo piano, non sostituiscono un medico.</p>` };
}
export function guidaPagina(id) {
  const s = sections().find(x => x.id === id);
  if (!s) return { title: 'Guida', back: '#/guida', html: '<p class="card">Questa pagina non c\'è.</p>' };
  return { title: s.title, back: '#/guida', html: `<article class="prose">${s.blocks.map(block).join('')}</article>`, mount(el) {
    el.addEventListener('change', e => { const k = e.target.dataset.check; if (!k) return; const c = { ...get.checks() }; if (e.target.checked) c[k] = Date.now(); else delete c[k]; set.checks(c); e.target.closest('.chk').classList.toggle('done', e.target.checked); });
  } };
}
