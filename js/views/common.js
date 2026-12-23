// Parti condivise tra le schermate.
import { esc, md, it, mins, dayShort, plain, today } from '../util.js';
import { SHEETS, GYM_MODES, TYPES } from '../plan-data.js';
import * as L from '../logic.js';
import { getLog, saveLog, deleteLog } from '../store.js';
import { icon, tag, statusDot } from '../ui.js';
import { runText, gymName } from '../report.js';
import { glyph, ridge } from '../art.js';

export const gymLabel = g => !g ? '' : g.scheda === 'core' ? "Core 20'" : g.scheda === 'libera' ? 'Palestra' : `Palestra ${g.scheda}`;
export const gymTag = g => g ? `<span class="tag t-palestra">${glyph('palestra')}${gymLabel(g)}${g.modo && !['normale'].includes(g.modo) ? ` · ${GYM_MODES[g.modo].name.toLowerCase()}` : ''}${g.opt ? ' · facolt.' : ''}</span>` : '';
export const dayTags = d => `<div class="tags">${tag(d.type)}${d.gym ? gymTag(d.gym) : ''}</div>`;
export function facts(d) {
  const f = [];
  if (d.km) f.push(`<span><b>${it(d.km)} km</b>${d.stima ? ' stimati' : ''}</span>`);
  if (d.dp) f.push(`<span><b>+${it(d.dp)} m</b></span>`);
  if (d.min) f.push(`<span><b>${mins(d.min * 60)}</b></span>`);
  return f.length ? `<div class="facts">${f.join('')}</div>` : '';
}
export function zonesBox(d, date) {
  if (!d.zones?.length) return '';
  const p = L.pacesAt(date);
  return `<div class="zones">${d.zones.map(z => `<div><span>${p[z].name}${p[z].fc ? ` <span class="dim">FC ${p[z].fc}</span>` : ''}</span><b>${p[z].pace}</b></div>`).join('')}</div>`;
}
export function doneSummary(l, day) {
  if (!l || !L.counts(l)) return l?.reason ? esc(l.reason) : '';
  const p = [];
  if (L.has.run(l)) p.push(runText(l.run) || 'Corsa');
  if (L.has.bike(l)) p.push(`Bici ${[l.bike.km && `${it(l.bike.km)} km`, l.bike.dur && mins(l.bike.dur)].filter(Boolean).join(', ')}`);
  if (L.has.thai(l)) p.push(`Thai${l.thai.dur ? ` ${mins(l.thai.dur)}` : ''}`);
  if (L.has.gym(l)) p.push(`${gymName(l.gym)}${l.gym.dur ? ` ${mins(l.gym.dur)}` : ''}`);
  for (const o of l.other || []) if (o.name) p.push(o.name);
  return esc(p.join(' · '));
}
export const profile = cur => ridge(L.weeks(), cur);
// "Palestra A · leggera" accanto al tipo
export const gymText = g => !g ? '' : `${gymLabel(g)}${g.modo && g.modo !== 'normale' ? `, ${GYM_MODES[g.modo].name.toLowerCase()}` : ''}${g.opt ? ' (facoltativa)' : ''}`;
export const kmMeter = (w, s) => `<div><div class="mlab"><span>Corsa</span><span><b>${it(s.km)}</b> di ${it(w.km)} km</span></div><div class="meter"><i style="width:${Math.min(100, 100 * s.km / (w.km || 1))}%"></i></div></div>`
  + (w.dp ? `<div><div class="mlab"><span>Dislivello</span><span><b>${it(s.dp)}</b> di ${it(w.dp)} m</span></div><div class="meter"><i style="width:${Math.min(100, 100 * s.dp / w.dp)}%"></i></div></div>` : '');
export const weekKm = w => w.kmNote || `circa ${it(w.km)} km${w.dp ? `, +${it(w.dp)} m` : ''}`;

// salva il giorno; se quello che il piano prevede c'è tutto, lo segna "fatto" da solo
export function commit(date, log) {
  const day = L.planDay(date)?.day;
  let auto = false;
  if (log.status === undefined && day && day.type !== 'riposo' && L.planned(day).length && L.missing(day, log).length === 0) { log.status = 'fatto'; auto = true; }
  if (L.hasContent(log) || log.status === null || log.gym?.picked) saveLog(date, log); else if (getLog(date)) deleteLog(date);
  return auto;
}
export { esc, md, it, plain, dayShort, icon, tag, statusDot, SHEETS, TYPES };
