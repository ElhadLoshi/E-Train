import { today, addDays, rangeLabel, day3, dm } from '../util.js';
import { KINDS } from '../plan-data.js';
import * as L from '../logic.js';
import { getLog } from '../store.js';
import { esc, md, it, icon, statusDot, facts, profile, kmMeter, weekKm, doneSummary, gymText, TYPES } from './common.js';
import { pebble } from '../art.js';

const kindBadge = w => (w.kind !== 'carico' && !new RegExp(KINDS[w.kind], 'i').test(w.title) ? `<span class="badge ${w.kind}">${KINDS[w.kind]}</span>` : '') + (L.isChanged(w.n) ? '<span class="badge upd">Aggiornata</span>' : '');

export function piano() {
  const now = today(), cur = L.weekOf(now)?.n;
  let block = '';
  const list = L.weeks().map(w => {
    const s = L.weekStats(w), h = w.start < '2027-04-05' ? 'Blocco strada, fino alla mezza' : 'Blocco trail, verso Lavaredo';
    const head = h !== block ? `<h2 class="sec">${block = h}</h2>` : '';
    const race = L.races().find(r => r.date >= w.start && r.date <= addDays(w.start, 6));
    return `${head}<a class="wk k-${w.kind}${w.n === cur ? ' cur' : addDays(w.start, 6) < now ? ' done' : ''}" href="#/piano/${w.n}"${w.n === cur ? ' id="cur"' : ''}><span class="no">${w.n}</span><span class="ti">${esc(w.title)}${kindBadge(w)}</span><span class="km"><b>${it(w.km)}</b> km${w.dp ? `<br>+${it(w.dp)} m` : ''}</span>
      <span class="mut sm">${rangeLabel(w.start, w.days.at(-1).date)}${race ? ` · <b style="color:var(--gara)">${esc(race.name)}</b>` : ''}</span>${w.start <= now ? `<span class="meter"><i style="width:${Math.min(100, 100 * s.km / (w.km || 1))}%"></i></span>` : ''}</a>`;
  }).join('');
  return { title: 'Piano', html: `<p class="mut">Più alta la collina, più km. Toccala per aprire la settimana.</p>${profile(cur)}
    <div class="row wrap" style="margin-top:12px"><a class="btn small grow" href="#/aggiorna">Aggiorna il piano</a><a class="btn small grow" href="#/guida/piano">Obiettivi e scelte</a></div>${list}`,
  mount(el, restored) { if (!restored) { const c = el.querySelector('#cur'); if (c && cur > 3) c.scrollIntoView({ block: 'center' }); } } };
}

export function settimana(n) {
  const ws = L.weeks(), i = ws.findIndex(w => w.n === +n), w = ws[i], now = today();
  if (!w) return { title: 'Piano', back: '#/piano', html: '<p class="card">Questa settimana non c\'è nel piano.</p>' };
  const s = L.weekStats(w);
  const nokm = w.days.filter(d => { const l = getLog(d.date); return L.counts(l) && l.status && L.did('run', d, l) && !l.run?.km; });
  const go = (x, ic, lab) => x ? `<a class="ibtn" href="#/piano/${x.n}" aria-label="${lab}" data-replace>${icon(ic)}</a>` : '<span class="ibtn"></span>';
  return { title: `Settimana ${w.n}`, back: '#/piano', actions: go(ws[i - 1], 'left', 'Settimana precedente') + go(ws[i + 1], 'right', 'Settimana successiva'),
    html: `<section class="wkbox" style="margin-top:0"><div class="row wrap"><h2 class="grow" style="font:400 40px/1.1 var(--big)">${esc(w.title)}</h2>${kindBadge(w)}</div>
      <p class="mut">${rangeLabel(w.start, w.days.at(-1).date)} · ${esc(weekKm(w))}</p><p>${md(w.goal)}</p>${kmMeter(w, s)}
      ${nokm.length ? `<p class="sm mut">Mancano i km di ${nokm.map(d => `<a class="link" style="padding:0;min-height:0" href="#/giorno/${d.date}">${day3(d.date)} ${dm(d.date)}</a>`).join(', ')}: il totale è più basso del vero.</p>` : ''}</section>
      ${w.days.map(d => { const l = getLog(d.date), sum = doneSummary(l, d); return `<a class="dayrow${d.date === now ? ' today' : ''}" href="#/giorno/${d.date}"><span class="d t-${d.type}">${pebble(+d.date.slice(8), d.type)}${day3(d.date)} ${dm(d.date)}</span><span><h3>${TYPES[d.type]}${d.gym ? ` <small>+ ${gymText(d.gym)}</small>` : ''}</h3><span class="tx">${md(d.text)}</span>${facts(d)}${sum ? `<span class="dn${l.status === 'saltato' ? ' no' : ''}">${sum}</span>` : ''}</span>${l?.status ? statusDot(l.status) : d.date < now && d.type !== 'riposo' ? statusDot() : '<span></span>'}</a>`; }).join('')}
      ${w.note ? `<div class="callout"><b>Nota.</b> ${md(w.note)}</div>` : ''}` };
}
