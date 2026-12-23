import { isIso, today } from './util.js';
import { icon, toast } from './ui.js';
import { tabGlyph } from './art.js';
import { onStoreError, logDates } from './store.js';
import { mountTimer } from './timer.js';
import { registerWorker, onInstallReady } from './install.js';
import { loadPersonal } from './personal.js';
import * as sync from './sync.js';
import oggi from './views/oggi.js';
import { piano, settimana } from './views/piano.js';
import giorno from './views/giorno.js';
import palestra from './views/palestra.js';
import andamento from './views/andamento.js';
import resoconto from './views/resoconto.js';
import aggiorna from './views/aggiorna.js';
import { guida, guidaPagina } from './views/guida.js';
import dati from './views/dati.js';

const TABS = [['oggi', 'Oggi'], ['piano', 'Piano'], ['andamento', 'Andamento'], ['resoconto', 'Resoconto'], ['guida', 'Guida']];
const tabOf = { giorno: 'piano', palestra: 'piano', aggiorna: 'piano' };
function route(hash) {
  const [a = 'oggi', b, c] = decodeURIComponent(hash.replace(/^#\/?/, '')).split('/').filter(Boolean);
  switch (a) {
    case 'piano': return b ? settimana(b) : piano();
    case 'giorno': return isIso(b) ? giorno(b, c) : oggi();
    case 'palestra': return isIso(b) ? palestra(b) : oggi();
    case 'andamento': return andamento();
    case 'resoconto': return resoconto();
    case 'aggiorna': return aggiorna();
    case 'guida': return b ? guidaPagina(b) : guida();
    case 'dati': return dati(b);
    default: return oggi();
  }
}
const view = document.getElementById('view'), top = document.getElementById('top'), tabs = document.getElementById('tabs');
tabs.innerHTML = TABS.map(([k, n]) => `<a href="#/${k}" data-tab="${k}">${tabGlyph(k)}${n}</a>`).join('');

const scroll = new Map(); // posizione di ogni pagina, per tornare dov'eri
let cur = null, drawnOn = today(), depth = 0;
function render({ keep = false } = {}) {
  const hash = location.hash || '#/oggi', back = scroll.has(hash) && render.pop;
  if (cur && cur !== hash) scroll.set(cur, render.y ?? scrollY);
  let v;
  try { v = route(hash); } catch (e) {
    console.error(e);
    v = { title: 'Qualcosa non va', back: '#/oggi', html: `<section class="card"><p>Questa pagina non si apre. I tuoi dati non sono stati toccati.</p><pre></pre><a class="btn full" href="#/dati">Vai a Dati e salva un backup</a></section>`, mount: el => { el.querySelector('pre').textContent = String(e.stack || e).slice(0, 800); } };
  }
  const y = scrollY, el = document.createElement('div');
  el.innerHTML = v.html; view.replaceChildren(el);
  top.innerHTML = `${v.back ? `<a class="ibtn" href="${v.back}" data-back aria-label="Indietro">${icon('left')}</a>` : ''}<h1></h1>${v.actions || ''}${v.back ? '' : `<a class="ibtn" href="#/dati" aria-label="Dati e impostazioni">${icon('gear')}</a>`}`;
  top.className = v.over ? 'over' : v.color ? `color t-${v.color}` : ''; view.classList.toggle('nopad', !!v.over);
  document.querySelector('meta[name=theme-color]').content = v.over ? '#2f6a5c' : v.color ? getComputedStyle(top).backgroundColor : '#14241b';
  top.querySelector('h1').textContent = v.title; document.title = `${v.title} · E-Train`;
  const tab = hash.split('/')[1] || 'oggi', on = tabOf[tab] || tab;
  tabs.querySelectorAll('a').forEach(a => a.dataset.tab === on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (keep) scrollTo(0, y); else scrollTo(0, back ? scroll.get(hash) : 0);
  v.mount?.(el, !!back || keep, () => render({ keep: true }));
  cur = hash; drawnOn = today(); render.pop = false; render.y = null;
}
history.scrollRestoration = 'manual';
addEventListener('popstate', () => { render.pop = !clicked; clicked = false; });
let clicked = false, replaced = false;
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#/"]'); if (!a) return;
  render.y = scrollY; clicked = true;
  if (a.hasAttribute('data-replace')) { e.preventDefault(); replaced = true; location.replace(a.getAttribute('href')); return; }
  // "indietro": se la pagina di prima è quella giusta si torna nella cronologia, così il tasto di Android non fa giri
  if (a.hasAttribute('data-back') && depth > 0 && prev.at(-1) === a.getAttribute('href')) { e.preventDefault(); clicked = false; history.back(); }
}, true);
const prev = [];
addEventListener('hashchange', e => {
  const from = '#' + (e.oldURL.split('#')[1] || '/oggi'), to = location.hash;
  if (replaced) replaced = false; else if (prev.at(-1) === to) { prev.pop(); depth--; } else { prev.push(from); depth++; if (prev.length > 60) prev.shift(); }
  render();
});
document.addEventListener('visibilitychange', () => {
  // dopo mezzanotte "Oggi" deve essere davvero oggi
  if (document.visibilityState === 'visible' && today() !== drawnOn && /^#?\/?(oggi)?$/.test(location.hash.replace('#/', ''))) render({ keep: true });
});

onStoreError(() => toast('Non riesco a salvare: lo spazio è finito. Fai subito un backup da Dati.', { ms: 0 }));
onInstallReady(() => { if (location.hash === '#/dati') render({ keep: true }); });
mountTimer(document.getElementById('timer'));
render();
const typing = () => document.activeElement?.matches('#view input, #view textarea, #view select') || document.getElementById('dlg').open;
loadPersonal().then(ok => {
  if (ok && !typing()) render({ keep: true });
  // sono arrivati dati da GitHub: si ridisegna, tranne le pagine di un altro giorno o dove stai scrivendo
  sync.start(keys => { const m = /^#\/(?:giorno|palestra)\/([\d-]+)/.exec(location.hash); if (m ? keys.includes('log:' + m[1]) : !typing()) render({ keep: true }); });
});
registerWorker(activate => toast('È pronta una versione nuova di E-Train', { action: 'Aggiorna', onAction: activate, ms: 60000 }));
if (logDates().length) navigator.storage?.persist?.().catch(() => {});
