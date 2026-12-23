import { today, addDays, dayLong, day3, dm, dmy, diffDays, dow, plural, stamp } from '../util.js';
import { CHECKS } from '../guide-data.js';
import * as L from '../logic.js';
import { getLog, get, set, logDates } from '../store.js';
import { esc, md, it, icon, statusDot, dayTags, facts, zonesBox, profile, kmMeter, doneSummary, gymLabel, TYPES } from './common.js';
import { scene, pebble, glyph } from '../art.js';
import * as sync from '../sync.js';

export default function oggi() {
  const now = today(), p = L.planDay(now), l = getLog(now), w = p?.week || L.weekOf(now), day = p?.day;
  const start = L.planStart(), end = L.planEnd();
  let hero;
  if (day) {
    const act = l?.status || L.hasActivity(l), dup = day.thai && day.text.toLowerCase() === day.thai + '.';
    hero = `<section class="top-scene">${scene(day.type, day.race && !day.race.opt ? day.race.name : '')}<div class="sc-txt"><p>${dayLong(now)}</p><h2>${TYPES[day.type]}${day.thai ? ` ${day.thai}` : ''}${day.race ? `<small>${esc(day.race.name)}</small>` : day.gym && !day.gym.opt ? `<small>+ ${gymLabel(day.gym)}</small>` : ''}</h2></div></section>
      <section class="lead">${facts(day)}${dup ? '' : `<p class="what">${md(day.text)}</p>`}${zonesBox(day, now)}
      ${act ? `<p class="row">${statusDot(l?.status)}<span class="grow">${doneSummary(l, day) || 'Registrato'}</span></p>` : ''}
      <div class="row wrap"><a class="btn ${act ? '' : 'primary'} grow" href="#/giorno/${now}">${act ? 'Modifica' : 'Registra'}</a>
      ${day.gym ? `<a class="btn grow" href="#/palestra/${now}">${gymLabel(day.gym)}</a>` : ''}</div></section>`;
  } else {
    hero = `<section class="top-scene">${scene('riposo')}<div class="sc-txt"><p>${dayLong(now)}</p><h2>${now < start ? 'Si parte presto' : now > end ? 'Piano finito' : 'Giorno libero'}</h2></div></section>
      <section class="lead"><p class="what">${now < start ? `Il piano comincia tra ${plural(diffDays(now, start), 'giorno', 'giorni')}, il ${dmy(start)}.` : now > end ? 'Puoi continuare a registrare quello che fai e chiedere a Claude le settimane nuove.' : 'Oggi il piano non prevede niente.'}</p>
      <a class="btn full" href="#/giorno/${now}">Registra un'attività</a></section>`;
  }

  const warn = [];
  if (day?.type === 'qualita' && l?.sleep != null && l.sleep < 6) warn.push('<div class="callout warn"><b>Hai dormito meno di 6 ore.</b> La regola del piano: oggi solo il lento, niente qualità.</div>');
  const recent = [now, addDays(now, -1)].flatMap(d => getLog(d)?.pains || []).filter(x => L.painColor(x) !== 'verde');
  for (const x of recent.slice(0, 2)) { const c = L.painColor(x); warn.push(`<div class="callout ${c === 'rosso' ? 'bad' : 'warn'}"><b>${esc(x.zone || 'Dolore')}: ${c}.</b> ${L.painAdvice(x)}</div>`); }
  if (dow(now) === 2 && l?.weight == null) warn.push(`<div class="callout"><b>Mercoledì: giorno della bilancia.</b> A digiuno, dopo il bagno. <a class="link" href="#/giorno/${now}/corpo">Segna il peso</a></div>`);


  let wk = '';
  if (w) {
    const s = L.weekStats(w), past = w.days.filter(d => d.date <= now && d.type !== 'riposo').length;
    wk = `<h2 class="sec">Settimana ${w.n}: ${esc(w.title)}<small><a class="link" style="padding:0;min-height:0" href="#/piano/${w.n}">Apri</a></small></h2>
    <section class="wkbox"><div class="stones">${w.days.map(d => `<a class="t-${d.type}${d.date === now ? ' today' : d.date > now ? ' no' : ''}" href="#/giorno/${d.date}" aria-label="${day3(d.date)} ${dm(d.date)}, ${TYPES[d.type]}${getLog(d.date)?.status ? ', ' + getLog(d.date).status : ''}">${pebble(+d.date.slice(8), d.type)}${getLog(d.date)?.status ? statusDot(getLog(d.date).status) : ''}<span>${day3(d.date)} ${+d.date.slice(8)}</span></a>`).join('')}</div>
      <p class="mut">${md(w.goal)}</p>
      ${kmMeter(w, s)}
      <div class="facts"><span><b>${s.logged}</b> di ${s.trainDays} allenamenti registrati</span><span>Palestra <b>${s.gym}</b>/${s.plan.gym}</span><span>Thai <b>${s.thai}</b>/${s.plan.thai}</span></div></section>`;
  }

  const pend = L.pendingDays(now), show = pend.slice(-6).reverse();
  const pe = pend.length ? `<h2 class="sec">Da registrare<small>${plural(pend.length, 'giorno', 'giorni')}</small></h2>
    <div class="chips" style="margin-top:12px">${show.map(d => { const x = L.planDay(d).day; return `<a class="chip t-${x.type}" href="#/giorno/${d}">${glyph(x.type)}${day3(d)} ${dm(d)} · ${TYPES[x.type]}</a>`; }).join('')}${pend.length > show.length ? `<span class="chip" style="background:none">e altri ${pend.length - show.length}</span>` : ''}</div>` : '';

  const rs = L.races().filter(r => r.date >= now);
  const ra = rs.length ? `<h2 class="sec">Alle gare</h2><div class="races">${rs.map(r => { const n = diffDays(now, r.date); return `<a href="#/giorno/${r.date}"><span class="n">${n || 'Oggi'}${n ? `<small>${n === 1 ? 'giorno' : 'giorni'}</small>` : ''}</span><span><b>${esc(r.name)}</b>${r.opt ? ' <span class="badge">facoltativa</span>' : ''}<br><span class="mut sm">${day3(r.date)} ${dmy(r.date)}${r.time ? `, ore ${esc(r.time)}` : ''}${r.note ? `. ${esc(r.note)}` : ''}</span></span></a>`; }).join('')}</div>` : '';

  const ck = get.checks(), due = CHECKS.dafare.filter(c => !ck['dafare:' + c.id] && diffDays(now, c.due) <= 21);
  const du = due.length ? `<h2 class="sec">In scadenza</h2><section class="card">${due.map(c => `<div class="row"><span class="grow">${esc(c.text)}<br><span class="sm ${c.due < now ? '' : 'dim'}" ${c.due < now ? 'style="color:var(--bad)"' : ''}>${esc(c.when)}</span></span></div>`).join('')}<a class="link" href="#/guida/checklist">Apri la checklist</a></section>` : '';

  // la copia su GitHub: si dice solo se serve fare qualcosa
  const sy = sync.state();
  if (!sy.connected) { if (!get.settings().noGh) warn.push('<div class="callout"><b>Salva da sola su GitHub.</b> Ogni registrazione finisce anche nel tuo repository privato, e da lì arrivano i dati del Garmin. <br><a class="link" href="#/dati/github">Collega</a> &nbsp; <button type="button" class="link" data-a="nogh">Non ora</button></div>'); }
  else if (sy.err && ['token', 'accesso'].includes(sy.err.code)) warn.push(`<div class="callout warn"><b>La copia su GitHub è ferma.</b> ${esc(sy.err.text)} <br><a class="link" href="#/dati/github">Sistema</a></div>`);
  else if (sy.pending && sy.ok && Date.now() - sy.ok > 2 * 864e5) warn.push('<div class="callout warn"><b>Da due giorni non riesco a copiare su GitHub.</b> <a class="link" href="#/dati/github">Controlla</a></div>');
  else if (sy.gst?.errore === 'chiave-non-valida') warn.push('<div class="callout warn"><b>La chiave di Garmin è scaduta.</b> <a class="link" href="#/dati/garmin">Creane una nuova</a></div>');

  const bk = get.backup(), n = sy.connected ? 0 : logDates().length;
  const bak = n >= 7 && (!bk || Date.now() - bk.ts > 14 * 864e5) ? `<div class="callout"><b>${bk ? `Ultimo backup: ${stamp(bk.ts)}.` : 'Non hai ancora fatto un backup.'}</b> I dati stanno solo su questo telefono. <a class="link" href="#/dati">Salva una copia</a></div>` : '';

  return { title: 'Oggi', over: true, html: `${hero}${warn.join('')}${wk}${pe}${ra}
    <h2 class="sec">Tutto il piano</h2><p class="mut">Più alta la collina, più km. Le bandiere sono le gare.</p>${profile(w?.n)}${du}${bak}`,
    mount(el) { const b = el.querySelector('[data-a=nogh]'); if (b) b.onclick = () => { set.settings({ noGh: true }); b.closest('.callout').remove(); }; } };
}
