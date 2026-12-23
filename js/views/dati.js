import { stamp, plural, today, it, dmy, num } from '../util.js';
import { WEIGHT_MARKS } from '../plan-data.js';
import * as store from '../store.js';
import { get, set } from '../store.js';
import { esc } from './common.js';
import { toast, ask, download, copyText } from '../ui.js';
import * as app from '../install.js';
import { loadPersonal } from '../personal.js';
import * as sync from '../sync.js';

const kb = n => n < 1024 * 100 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${it(n / 1048576, 1)} MB`;

export default function dati(focus) {
  const bk = get.backup(), n = store.logDates().length, ref = get.profile().weightRef || {};
  const w = (d, k) => ref[d]?.[k] == null ? '' : it(ref[d][k]);
  return { title: 'Dati e impostazioni', back: '#/oggi', html: `
    ${app.installed() ? '' : `<section class="card" style="margin-top:4px"><h2>Installa l'app</h2><p class="mut" id="insttxt">${app.canInstall() ? 'Va nella schermata Home e si apre anche senza rete.' : 'In Chrome apri il menu con i tre puntini e scegli "Aggiungi a schermata Home", poi "Installa".'}</p>${app.canInstall() ? '<button type="button" class="btn primary full" id="inst">Installa E-Train</button>' : ''}</section>`}
    <h2 class="sec" id="github">Copia su GitHub</h2>${sync.connected() ? `<section class="card"><p><b data-sync>${esc(sync.statusText())}</b></p>
      <p class="mut sm">Ogni salvataggio finisce in E-Train-dati, il tuo repository privato, qualche secondo dopo. Se sei senza rete aspetta e copia dopo.</p>
      <button type="button" class="btn full" id="ghrun">Copia adesso</button><div class="row wrap"><a class="link" href="${sync.LINKS.repo}" target="_blank" rel="noopener">Guarda su GitHub</a><button type="button" class="link" id="ghoff">Scollega</button></div></section>`
    : `<section class="card"><p>Ogni registrazione viene salvata anche nel tuo repository privato <b class="nw">E-Train-dati</b>. Si collega una volta sola:</p>
      <ol class="steps"><li>Apri GitHub: il modulo è già compilato.</li><li>In "Repository access" scegli <b>Only select repositories</b> e poi <b class="nw">E-Train-dati</b>.</li><li>Premi <b>Generate token</b>, copialo e incollalo qui sotto.</li></ol>
      <a class="btn full" href="${sync.LINKS.token}" target="_blank" rel="noopener">Crea il token su GitHub</a>
      <div class="field"><label for="tok">Incolla qui il token</label><div class="inp"><input id="tok" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="github_pat_…"></div></div>
      <button type="button" class="btn primary full" id="ghon">Collega</button><p class="mut sm">Il token resta su questo telefono e può toccare solo quel repository. Non finisce nei backup.</p></section>`}
    <h2 class="sec" id="garmin">Garmin</h2><section class="card">${!sync.connected() ? '<p class="mut">Prima collega GitHub qui sopra: i dati del Garmin passano da lì.</p>' : `<p><b data-sync="garmin">${esc(sync.garminText())}</b></p>
      ${sync.garminOk() ? '<p class="mut sm">Attività, sonno e peso arrivano ogni due ore e quando apri l\'app. Riempiono solo le caselle vuote.</p>' : `<ol class="steps"><li><a href="${sync.LINKS.garmin}" target="_blank" rel="noopener">Crea la chiave su Garmin Connect</a>: Create Key, durata un anno, poi copiala.</li><li><a href="${sync.LINKS.secret}" target="_blank" rel="noopener">Salvala su GitHub</a>: Name <b>GARMIN_API_KEY</b>, Secret la chiave.</li><li>Torna qui e premi il tasto.</li></ol>`}
      <button type="button" class="btn full ${sync.garminOk() ? '' : 'primary'}" id="gask">${sync.garminOk() ? 'Leggi adesso dal Garmin' : 'Prova il collegamento'}</button>`}</section>
    <h2 class="sec">Backup</h2><section class="card"><p><b>${plural(n, 'giorno registrato', 'giorni registrati')}.</b> <span class="mut">${bk ? `Ultimo backup: ${stamp(bk.ts)}.` : 'Nessun backup fatto.'}</span></p>
      <p class="mut sm">${sync.connected() ? 'La copia su GitHub basta già: questo file serve se vuoi una copia in più.' : 'I dati stanno solo su questo telefono: se lo cambi, o se cancelli i dati di Chrome, si perdono. Collega GitHub, oppure ogni tanto salva una copia.'}</p>
      <button type="button" class="btn primary full" id="bshare">Salva o condividi il backup</button><button type="button" class="btn full" id="bfile">Scarica il file</button>
      <button type="button" class="btn full" id="brest">Carica un file</button><p class="mut sm">Riconosce da solo i backup e il file con i dati personali.</p><input type="file" id="file" accept=".json,application/json,text/plain" hidden></section>
    <h2 class="sec" id="pesi">Pesi di riferimento</h2><section class="card"><p class="mut sm">I valori della tabella "Peso e misure" del piano. Servono al grafico e al resoconto. Se li cambi, la modifica resta sul telefono.</p>
      ${WEIGHT_MARKS.map(m => `<div class="row" data-ref="${m.date}"><span class="grow">${m.label}<br><span class="dim sm">${dmy(m.date)}</span></span><div class="inp" style="width:84px"><input inputmode="decimal" autocomplete="off" aria-label="${m.label}: minimo" placeholder="da" value="${w(m.date, 'lo')}"></div><div class="inp" style="width:84px"><input inputmode="decimal" autocomplete="off" aria-label="${m.label}: massimo" placeholder="a" value="${ref[m.date]?.hi !== ref[m.date]?.lo ? w(m.date, 'hi') : ''}"></div></div>`).join('')}
      <button type="button" class="btn full" id="refsave">Salva i pesi</button></section>
    <h2 class="sec">Su di te, per Claude</h2><section class="card"><div class="field"><label for="ctx">Finisce nel resoconto. Se lo cambi, la modifica resta sul telefono</label><textarea id="ctx" rows="5" placeholder="Età, altezza, gare passate, scarpe, cosa mangi e cosa no…">${esc(get.profile().context || '')}</textarea></div></section>
    <h2 class="sec">Cancella</h2><section class="card"><p class="mut sm">Toglie da questo telefono registrazioni, modifiche al piano e impostazioni, e scollega GitHub. La copia su GitHub resta.</p><button type="button" class="btn danger full" id="wipe">Cancella tutti i dati</button></section>
    <p class="saved">E-Train ${esc(app.VERSION)}<br><span id="pers"></span></p>`,
  mount(el, _, rerender) {
    const $ = q => el.querySelector(q);
    if (['pesi', 'github', 'garmin'].includes(focus)) requestAnimationFrame(() => $('#' + focus).scrollIntoView());
    if ($('#ghon')) $('#ghon').onclick = async () => { const b = $('#ghon'), v = $('#tok').value; if (!v.trim()) return toast('Incolla prima il token'); b.disabled = true; b.textContent = 'Collego…';
      try { await sync.connect(v); rerender(); toast('GitHub collegato: ogni salvataggio viene copiato'); } catch (e) { b.disabled = false; b.textContent = 'Collega'; ask({ title: 'Collegamento non riuscito', text: e.message, ok: 'Va bene', cancel: 'Chiudi' }); } };
    if ($('#ghrun')) $('#ghrun').onclick = async () => { if (await sync.run()) toast('Tutto copiato su GitHub'); };
    if ($('#ghoff')) $('#ghoff').onclick = async () => { if (await ask({ title: 'Scollegare GitHub?', text: 'I dati restano sul telefono e quelli già copiati restano su GitHub. Le novità non vengono più copiate.', ok: 'Scollega', danger: true })) { sync.disconnect(); rerender(); } };
    if ($('#gask')) $('#gask').onclick = async () => { const b = $('#gask'); b.disabled = true; try { await sync.askGarmin(); toast('Lettura avviata: ci vuole circa mezzo minuto', { ms: 5000 }); setTimeout(() => { if (b.isConnected) rerender(); }, 60000); } catch (e) { b.disabled = false; toast(e.message, { ms: 5000 }); } };
    app.persisted().then(p => { $('#pers').textContent = p === true ? 'Chrome protegge questi dati dalla pulizia automatica.' : p === false ? 'Chrome potrebbe liberare spazio cancellando i dati: installa l\'app e fai un backup.' : ''; });
    if ($('#inst')) $('#inst').onclick = async () => { if (await app.install()) toast('Installazione avviata'); };
    const make = () => ({ name: `e-train-backup-${today()}.json`, text: JSON.stringify(store.exportAll()) });
    const ok = msg => { set.backup({ ts: Date.now() }); toast(msg); rerender(); };
    $('#bfile').onclick = () => { const b = make(); download(b.name, b.text, 'application/json'); ok(`Backup scaricato: ${b.name}`); };
    $('#bshare').onclick = async () => {
      const b = make();
      // Android accetta la condivisione dei .txt ma non sempre quella dei .json
      const file = [new File([b.text], b.name, { type: 'application/json' }), new File([b.text], b.name.replace('.json', '.txt'), { type: 'text/plain' })].find(f => navigator.canShare?.({ files: [f] }));
      if (!file) { download(b.name, b.text, 'application/json'); return ok(`Backup scaricato: ${b.name}`); }
      try { await navigator.share({ files: [file], title: 'Backup E-Train' }); ok('Backup condiviso'); } catch (e) { if (e.name !== 'AbortError') { download(b.name, b.text, 'application/json'); ok(`Backup scaricato: ${b.name}`); } }
    };
    $('#brest').onclick = () => $('#file').click();
    $('#file').onchange = async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      try {
        let o; try { o = JSON.parse((await f.text()).replace(/^\uFEFF/, '')); } catch { throw new Error('Il file non è leggibile: non è un backup di E-Train, o è rovinato.'); }
        if (o?.formato === 'e-train-personale') {
          const { formato, versione, ...rest } = o; set.profile({ ...get.profile(), ...rest });
          rerender(); return toast('Dati personali caricati: guida completa, pesi e contesto per Claude', { ms: 5000 });
        }
        const days = store.checkBackup(o);
        if (!await ask({ title: 'Ripristinare il backup?', text: `Il file ha ${plural(days.length, 'giorno', 'giorni')}${days.length ? `, dal ${dmy(days[0])} al ${dmy(days.at(-1))}` : ''}${o.creato ? `, creato il ${stamp(o.creato)}` : ''}. Sostituisce tutto quello che c'è adesso (${plural(store.logDates().length, 'giorno', 'giorni')}).`, ok: 'Ripristina', danger: store.logDates().length > 0 })) return;
        const before = store.importAll(o); rerender();
        toast('Backup ripristinato', { action: 'Annulla', onAction: () => { store.importAll(before); rerender(); } });
      } catch (err) { ask({ title: 'File non caricato', text: `${err.message} I tuoi dati non sono cambiati.`, ok: 'Va bene', cancel: 'Chiudi' }); }
    };
    $('#refsave').onclick = () => {
      const r = {}; let bad = '';
      for (const row of el.querySelectorAll('[data-ref]')) { const [a, b] = [...row.querySelectorAll('input')].map(i => i.value.trim()); if (!a && !b) continue; const lo = num(a || b), hi = num(b || a); if (lo == null || hi == null || lo < 35 || hi > 250 || lo > hi) bad = bad || row.querySelector('.grow').firstChild.textContent; else r[row.dataset.ref] = { lo, hi }; }
      if (bad) return toast(`Controlla i valori di "${bad}"`); set.profile({ ...get.profile(), weightRef: r }); toast('Pesi di riferimento salvati');
    };
    $('#ctx').oninput = () => set.profile({ ...get.profile(), context: $('#ctx').value });
    $('#wipe').onclick = async () => { if (await ask({ title: 'Cancellare tutti i dati?', text: `${plural(store.logDates().length, 'giorno registrato', 'giorni registrati')}, modifiche al piano e impostazioni spariscono da questo telefono. Se non hai un backup non si recuperano.`, ok: 'Cancella tutto', danger: true })) { sync.forget(); store.silently(() => store.wipe()); await loadPersonal(); rerender(); toast('Dati cancellati'); } };
  } };
}
