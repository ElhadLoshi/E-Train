// Il resoconto da dare a Claude: piano contro fatto, più le istruzioni per riavere il JSON.
import { TYPES, KINDS, GYM_MODES, SHEETS } from './plan-data.js';
import { get, getLog, logDates } from './store.js';
import * as L from './logic.js';
import { weeksToText, FORMAT } from './importer.js';
import { addDays, today, dateRange, dayShort, dmy, dm, it, hms, mins, paceOf, pace, plain, plural, diffDays, stamp, round } from './util.js';

export const STATUS = { fatto: 'fatto', modificato: 'modificato', saltato: 'saltato' };
const THAI = { tecnica: 'tecnica', pao: 'pao', sparring: 'sparring' };

export function periodFor(kind, custom = {}, now = today()) {
  const first = [L.planStart(), logDates()[0]].filter(Boolean).sort()[0];
  if (kind === '7') return { from: addDays(now, -6), to: now };
  if (kind === '14') return { from: addDays(now, -13), to: now };
  if (kind === 'date') return { from: custom.from || first, to: custom.to || now };
  if (kind === 'invio') { const s = get.sent(); if (s) return { from: s.to > now ? now : s.to, to: now, since: s.ts }; }
  return { from: first > now ? now : first, to: now };
}

const join = a => a.filter(Boolean).join(', ');
export function setText(s) {
  const p = [];
  if (s.kg != null && s.rip != null) p.push(`${it(s.kg, 2)}x${it(s.rip)}`);
  else if (s.kg != null) p.push(`${it(s.kg, 2)} kg`);
  else if (s.rip != null) p.push(`x${it(s.rip)}`);
  if (s.m != null) p.push(`${it(s.m)} m`);
  if (s.sec != null) p.push(`${it(s.sec)} s`);
  return p.join(' ') || 'fatta';
}
export const exTarget = e => join([e.target ? `${e.sets.length} x ${e.target}${{ s: ' s', km: ' m' }[e.f] || ''}` : '', e.det]);

export function runText(r = {}) {
  return join([r.km ? `${it(r.km, 2)} km` : '', r.dur ? `in ${hms(r.dur)}` : '', paceOf(r.km, r.dur) && `passo ${paceOf(r.km, r.dur)}/km`,
    r.fc && `FC media ${r.fc}`, r.dp != null && `D+ ${it(r.dp)} m`, r.rpe && `RPE ${r.rpe}`]).replace(', in ', ' in ');
}
export const repText = r => join([r.m ? `${it(r.m)} m` : '', r.s ? `in ${hms(r.s)}` : '', r.m && r.s ? `${paceOf(r.m / 1000, r.s)}/km` : '', r.fc ? `FC ${r.fc}` : '']).replace(', in ', ' in ');
export const gymName = g => `${SHEETS[g.scheda]?.name || 'Palestra libera'}${g.modo && g.modo !== 'normale' ? ` (${GYM_MODES[g.modo].name.toLowerCase()})` : ''}`;

function dayLines(date) {
  const p = L.planDay(date), day = p?.day, l = getLog(date), out = [];
  const label = day ? [TYPES[day.type], day.gym && !day.gym.opt ? (SHEETS[day.gym.scheda]?.name || 'Palestra') : ''].filter(Boolean).join(' + ') : 'fuori dal piano';
  const st = l?.status ? STATUS[l.status].toUpperCase() : day?.type === 'riposo' ? (L.hasActivity(l) ? 'attività extra' : 'riposo') : date === today() && !L.hasContent(l) ? 'oggi, non ancora registrato' : 'NON REGISTRATO';
  out.push(`### ${dayShort(date)} · ${label} · ${st}`);
  if (day) out.push(`Piano: ${plain(day.text)}${day.km && !/km/.test(day.text) ? ` (circa ${it(day.km)} km)` : ''}`);
  if (!l) return out;
  if (l.reason) out.push(`${l.status === 'saltato' ? 'Motivo' : 'Cosa è cambiato'}: ${l.reason}`);
  if (L.counts(l)) {
    if (L.has.run(l)) {
      out.push(`Fatto, corsa: ${runText(l.run) || 'senza dati'}`);
      const reps = (l.run?.reps || []).filter(r => r.m || r.s);
      if (reps.length) out.push(`  Ripetute: ${reps.map((r, i) => `${i + 1}) ${repText(r)}`).join('; ')}`);
      if (l.run?.repNote) out.push(`  Nota ripetute: ${l.run.repNote}`);
      if (l.test?.sec) out.push(`  TEST ${l.test.n || L.defaultTestN(date)} SUI 10 KM: ${hms(l.test.sec)} (${pace(l.test.sec / 10)}/km)${l.test.fc ? `, FC media ${l.test.fc}` : ''}${l.test.note ? `. Sensazioni: ${l.test.note}` : ''}`);
    }
    if (L.has.bike(l)) out.push(`Fatto, bici: ${join([l.bike.km && `${it(l.bike.km, 1)} km`, l.bike.dur && mins(l.bike.dur), l.bike.dp != null && `D+ ${it(l.bike.dp)} m`, l.bike.fc && `FC media ${l.bike.fc}`, l.bike.rpe && `RPE ${l.bike.rpe}`])}`);
    if (L.has.thai(l)) out.push(`Fatto, Muay Thai: ${join([THAI[l.thai.kind || day?.thai] || '', l.thai.dur && mins(l.thai.dur), l.thai.rpe && `RPE ${l.thai.rpe}`]) || 'sì'}${l.thai.note ? `. ${l.thai.note}` : ''}`);
    if (L.has.gym(l)) {
      out.push(`Fatto, ${gymName(l.gym)}: ${join([l.gym.dur && mins(l.gym.dur), l.gym.rpe && `RPE ${l.gym.rpe}`]) || 'durata non segnata'}`);
      for (const e of l.gym.ex || []) {
        const s = L.doneSets(e); if (!s.length && !e.note) continue;
        out.push(`  - ${e.name}${exTarget(e) ? ` [${exTarget(e)}]` : ''}: ${s.map(setText).join(', ') || 'non fatto'}${e.note ? ` (nota: ${e.note})` : ''}`);
      }
      const skipped = (l.gym.ex || []).filter(e => !L.doneSets(e).length && !e.note).map(e => e.name);
      if (skipped.length) out.push(`  - Senza serie registrate: ${skipped.join(', ')}`);
      if (l.gym.note) out.push(`  Nota seduta: ${l.gym.note}`);
    }
    for (const o of l.other || []) if (o.name || o.dur) out.push(`Altra attività: ${join([o.name || 'senza nome', o.dur && mins(o.dur), o.rpe && `RPE ${o.rpe}`])}${o.note ? `. ${o.note}` : ''}`);
    if (day?.feet || l.feet) out.push(`Routine piedi: ${l.feet ? 'fatta' : 'non segnata'}`);
    const miss = l.status ? L.missing(day, l) : [];
    if (miss.length) out.push(`${l.status === 'fatto' ? 'Fatto, ma senza dettagli' : 'Previsto ma senza dati'}: ${miss.map(k => L.COMP[k]).join(', ')}`);
  }
  for (const x of l.pains || []) out.push(`Dolore ${L.painColor(x).toUpperCase()}: ${join([x.zone || 'zona non indicata', x.level != null && `${x.level}/10`, ...Object.keys(L.PAIN_FLAGS).filter(k => x[k]).map(k => L.PAIN_FLAGS[k].toLowerCase())])}${x.note ? `. ${x.note}` : ''}`);
  const body = join([l.sleep != null && `sonno ${mins(l.sleep * 3600)}`, l.weight != null && `peso ${it(l.weight)} kg`, l.waist != null && `giro vita ${it(l.waist)} cm`]);
  if (body) out.push(body[0].toUpperCase() + body.slice(1));
  if (l.notes) out.push(`Note: ${l.notes}`);
  return out;
}

export const nextWeeks = (k, now = today()) => L.weeks().filter(w => addDays(w.start, 6) >= now).slice(0, k);

export function buildReport({ from, to, since, nWeeks = 4, context = true, ask = '' }, now = today()) {
  const o = [], add = (...x) => o.push(...x);
  const days = dateRange(from, to);
  const late = since ? logDates().filter(d => d < from && (getLog(d)?.ts || 0) > since) : [];
  add(`# Resoconto allenamenti, dal ${dmy(from)} al ${dmy(to)}`, '');
  add('Ciao Claude, questo è il resoconto del mio programma di allenamento, preparato dalla mia app E-Train. Confronta il piano con quello che ho fatto davvero e aiutami a riaggiustare le prossime settimane.', '');

  /* contesto */
  const cw = L.weekOf(now);
  add('## A che punto sono');
  add(`- Oggi è ${dayShort(now)}/${now.slice(0, 4)}${cw ? `, settimana ${cw.n} di ${L.weeks().length} (${cw.title}, ${KINDS[cw.kind].toLowerCase()})` : ', fuori dalle settimane del piano'}.`);
  for (const r of L.races()) if (r.date >= now) add(`- ${r.name}: ${dmy(r.date)}, tra ${plural(diffDays(now, r.date), 'giorno', 'giorni')}${r.opt ? ' (facoltativa)' : ''}${r.note ? `. ${r.note}` : ''}`);
  if (context) {
    add("- Obiettivi: mezza in 1h45' (1h40'-1h42' solo se il test di marzo sui 10 km è sotto i 46'); Lavaredo 20K finita bene, obiettivo di tempo dopo il Mugello.");
    add('- Settimana tipo: Thai lunedì (tecnica), mercoledì (pao), giovedì (sparring); corsa martedì (qualità) e venerdì (lento), lungo il sabato; domenica bici. Palestra A (gambe) martedì, Palestra B (parte alta) domenica, o venerdì nel blocco trail.');
    const c = get.profile().context; if (c) add(`- Su di me: ${c}`);
    add('- Regole del piano: scarico ogni 3-4 settimane e non si salta; se salta qualcosa la priorità è lungo, qualità, lento, palestra, bici; un allenamento saltato non si recupera il giorno dopo; niente sparring nelle 2 settimane prima di mezza e Lavaredo; niente Thai nella settimana di gara (al Mugello solo niente sparring); bastoncini non ammessi a Lavaredo.');
    add('- Semaforo dolori: verde fino a 2/10; giallo 3-4/10 (accorcia, togli la qualità, bici); rosso oltre 4/10, o se peggiora correndo, fa zoppicare o c\'è a riposo (stop e visita).');
  }
  add('');

  /* riepilogo */
  const ws = L.weeks().filter(w => w.start <= to && addDays(w.start, 6) >= from);
  if (ws.length) {
    add('## Riepilogo per settimana (settimane intere)', '| Sett. | Date | Tipo | Km piano | Km fatti | D+ piano | D+ fatto | Corse | Thai | Palestra | Bici | Registrati | Modificati | Saltati |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
    for (const w of ws) {
      const s = L.weekStats(w), run = addDays(w.start, 6) >= now ? ' (in corso)' : '';
      add(`| ${w.n}${run} | ${dm(w.start)}-${dm(addDays(w.start, 6))} | ${KINDS[w.kind]} | ${it(w.km)} | ${it(s.km)} | ${w.dp ? it(w.dp) : '-'} | ${s.dp ? it(s.dp) : '-'} | ${s.runs}/${s.plan.run} | ${s.thai}/${s.plan.thai} | ${s.gym}/${s.plan.gym} | ${s.bikeSec ? mins(s.bikeSec) : s.plan.bike ? '0' : '-'} | ${s.logged}/${s.trainDays} | ${s.modificato} | ${s.saltato} |`);
    }
    add('');
  }

  /* giorni */
  add('## Giorno per giorno: piano e fatto', 'Kg = carico totale (due manubri da 20 kg = 40). Le serie sono scritte kg x ripetizioni.', '');
  for (const d of days) if (L.planDay(d) || L.hasContent(getLog(d))) add(...dayLines(d), '');
  if (late.length) {
    add("## Giorni precedenti registrati o corretti dopo l'ultimo invio", '');
    for (const d of late) add(...dayLines(d), '');
  }

  /* corpo, dolori, test, carichi */
  const all = [...late, ...days];
  const wt = L.weights().filter(x => all.includes(x.date) && x.kg != null);
  if (wt.length) {
    add('## Peso corporeo');
    for (const x of wt) { const r = L.refAt(x.date); add(`- ${dayShort(x.date)}: ${it(x.kg)} kg${r ? ` (riferimento del piano: ${r.lo === r.hi ? it(r.lo) : `${it(r.lo)}-${it(r.hi)}`} kg)` : ''}`); }
    add('');
  }
  const pains = all.flatMap(d => (getLog(d)?.pains || []).map(p => ({ d, p })));
  if (pains.length) { add('## Dolori nel periodo'); for (const { d, p } of pains) add(`- ${dayShort(d)}: ${p.zone || 'zona non indicata'} ${p.level ?? '?'}/10, ${L.painColor(p)}`); add(''); }
  const ts = L.tests();
  if (ts.length) {
    add('## Test sui 10 km (tutti)');
    for (const t of ts) add(`- Test ${t.n}, ${dmy(t.date)}: ${hms(t.sec)} (${pace(t.sec / 10)}/km)${t.fc ? `, FC media ${t.fc}` : ''}${t.n === 2 ? `. Obiettivo mezza dalla tabella del piano: ${L.raceGoal(t.sec).goal}` : ''}`);
    const p = L.pacesAt(now); add(`- Ritmi in uso oggi: soglia ${p.soglia.pace}, ripetute ${p.ripetute.pace}, RM ${p.rm.pace} (al km)`, '');
  }
  const ids = new Map();
  for (const d of all) { const l = getLog(d); if (L.counts(l)) for (const e of l.gym?.ex || []) if (L.doneSets(e).length) ids.set(e.id, e.name); }
  const prog = [...ids].map(([id, name]) => ({ name, h: L.gymHistory(id).filter(x => x.date <= to && L.maxKg(x.sets) != null) })).filter(x => x.h.length > 1);
  if (prog.length) {
    add('## Andamento dei carichi (serie più pesante per seduta, ultime 6)');
    for (const { name, h } of prog) add(`- ${name}: ${h.slice(-6).map(x => `${dm(x.date)} ${it(L.maxKg(x.sets), 2)} kg${x.modo === 'leggera' ? ' (leggera)' : ''}`).join(' → ')}`);
    add('');
  }

  /* piano futuro e richiesta */
  const nw = nWeeks > 0 ? nextWeeks(nWeeks, now) : [];
  if (nw.length) add(`## Il piano da qui in avanti (${plural(nw.length, 'settimana', 'settimane')}, formato dell'app)`, '```json', weeksToText(nw), '```', '');
  add('## Cosa ti chiedo');
  if (ask.trim()) add(`**La mia richiesta:** ${ask.trim()}`, '');
  add('1. Dimmi in breve come sta andando: cosa funziona, cosa no, se ci sono segnali di rischio (dolori, sonno, peso che scende troppo in fretta, carichi fermi).');
  add('2. Proponi le modifiche alle prossime settimane e spiegami perché. Se non serve cambiare niente, dimmelo e fermati qui.');
  add('3. Se cambi qualcosa, chiudi la risposta con **un solo blocco di codice JSON** con le settimane modificate: lo incollo nell\'app in "Aggiorna il piano".', '');
  add('### Regole del JSON');
  add(`- Struttura: \`{"formato": "${FORMAT}", "versione": 1, "motivo": "perché, in una frase", "settimane": [ ... ]}\`.`);
  add('- Metti solo le settimane che cambiano, ma ognuna completa: tutti i giorni, anche quelli che restano uguali. L\'app sostituisce la settimana intera.');
  add('- Settimana: `numero`, `inizio` (il lunedì, AAAA-MM-GG, non si sposta), `titolo`, `tipo` (carico, scarico o gara), `km`, `dislivello` (o null), `obiettivo`, `nota`, `giorni`.');
  add(`- Giorno, obbligatori: \`data\` (AAAA-MM-GG), \`tipo\` (${Object.keys(TYPES).join(', ')}), \`descrizione\` (testo completo dell'allenamento, in italiano).`);
  add(`- Giorno, facoltativi: \`km\`, \`durata_min\`, \`dislivello\`, \`thai\` (tecnica, pao, sparring), \`ritmi\` (${L.ZONES.join(', ')}), \`ripetute\` ({"numero": 5, "metri": 1000} oppure {"numero": 6, "secondi": 180}), \`routine_piedi\` (true), \`gara\` ({"nome": "...", "ora": "17:00", "facoltativa": true}).`);
  add(`- Palestra del giorno: \`"palestra": {"scheda": "A", "modo": "normale"}\`. Schede: A, B, core. Modi: ${Object.keys(GYM_MODES).join(', ')} (leggera = 2 serie al 60%). Per una scheda su misura aggiungi \`"esercizi": [{"nome": "Squat", "serie": 4, "obiettivo": "6", "unita": "rip", "note": "RPE 7"}]\`, con unita rip, sec o m.`);
  add('- Numeri senza virgolette e con il punto decimale (6.5). Nelle descrizioni scrivi i secondi come 45 s, senza virgolette doppie, così il JSON resta valido.');
  add('- Non cambiare i giorni già passati.');
  add('', 'Esempio di un giorno: `{"data": "2027-01-19", "tipo": "lento", "descrizione": "40\' lento + 6 allunghi. Palestra A leggera.", "km": 6.5, "durata_min": 40, "ritmi": ["lento", "allunghi"], "palestra": {"scheda": "A", "modo": "leggera"}}`');
  return o.join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
}
