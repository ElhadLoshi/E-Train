// Copia automatica su GitHub, in un repository privato, e lettura dei dati Garmin che un workflow ci mette.
// Un file per giorno, un commit per salvataggio. Il token sta solo su questo telefono e non entra nei backup.
import { raw, silently, onStoreWrite, storeKeys } from './store.js';
import { dayShort, stamp, isIso } from './util.js';
import { importDay } from './garmin.js';

export const REPO = 'ElhadLoshi/E-Train-dati';
const API = `https://api.github.com/repos/${REPO}`;
export const LINKS = {
  token: 'https://github.com/settings/personal-access-tokens/new?' + new URLSearchParams({ name: 'E-Train telefono', description: 'Salva il diario di E-Train nel repository E-Train-dati', target_name: REPO.split('/')[0], expires_in: '366', contents: 'write' }).toString().replace(/\+/g, '%20'),
  repo: `https://github.com/${REPO}`, secret: `https://github.com/${REPO}/settings/secrets/actions/new`, garmin: 'https://connect.garmin.com/app/settings/personalApiToken',
};
const PART = { plan: 'app/piano.json', profile: 'app/profilo.json', checks: 'app/checklist.json', settings: 'app/impostazioni.json', sent: 'app/invii.json' };
const NAME = { plan: 'piano', profile: 'profilo', checks: 'checklist', settings: 'impostazioni', sent: 'resoconto inviato' };
const pathOf = k => k.startsWith('log:') ? `giorni/${k.slice(4)}.json` : PART[k];
const keyOf = p => { const m = /^giorni\/(\d{4}-\d\d-\d\d)\.json$/.exec(p); return m ? (isIso(m[1]) ? 'log:' + m[1] : null) : Object.keys(PART).find(k => PART[k] === p) || null; };
const garminOf = p => /^garmin\/(\d{4}-\d\d-\d\d)\.json$/.exec(p)?.[1];

/* ---- stato: { head, tree, shas:{percorso:sha}, dirty:{chiave:quando}, ok, err, asked, gst } ---- */
const load = () => ({ shas: {}, dirty: {}, ...(raw.get('sync') || {}) });
const patch = f => { const s = load(); f(s); raw.set('sync', s); return s; };
const auth = () => raw.get('gh');
export const connected = () => !!auth()?.token;
export const state = () => ({ ...load(), connected: connected(), busy: !!running, pending: Object.keys(load().dirty).length });
let onPulled = () => {}, timer = null, running = null, again = false, polls = [];

async function api(method, path, body, blob) {
  const a = auth(); if (!a) throw Object.assign(new Error('Non collegato'), { code: 'token' });
  const text = body && JSON.stringify(body); let r;
  try { r = await fetch(API + path, { method, body: text, cache: 'no-store', keepalive: !!text && text.length < 50000, headers: { Authorization: `Bearer ${a.token}`, Accept: blob ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } }); }
  catch { throw Object.assign(new Error('Rete assente'), { code: 'rete' }); }
  if (r.ok) return r.status === 204 ? null : blob ? r.text() : r.json();
  const m = r.status === 401 ? ['token', 'Il token GitHub non è valido o è scaduto: creane uno nuovo.']
    : r.status === 404 ? ['accesso', 'Il token non vede E-Train-dati: ricrealo scegliendo quel repository.']
    : r.status === 403 || r.status === 429 ? (r.headers.get('x-ratelimit-remaining') === '0' || r.status === 429 ? ['attesa', 'GitHub chiede di aspettare: riprovo più tardi.'] : ['accesso', 'Il token non può scrivere: serve il permesso "Contents: Read and write".'])
    : r.status === 409 || r.status === 422 ? ['conflitto', 'GitHub era occupato: riprovo.'] : ['server', `GitHub ha risposto ${r.status}: riprovo più tardi.`];
  throw Object.assign(new Error(m[1]), { code: m[0], status: r.status });
}
async function blobSha(text) {
  const b = new TextEncoder().encode(text), h = new TextEncoder().encode(`blob ${b.length}\0`), all = new Uint8Array(h.length + b.length); all.set(h); all.set(b, h.length);
  return [...new Uint8Array(await crypto.subtle.digest('SHA-1', all))].map(x => x.toString(16).padStart(2, '0')).join('');
}
// il giorno aperto con una casella attiva è in memoria nella pagina: non si tocca finché ci scrivi
const editing = date => /^#\/(giorno|palestra)\//.test(location.hash) && location.hash.includes(date) && !document.hidden && !!document.activeElement?.matches?.('#view input, #view textarea, #view select');

async function pull() {
  const ref = await api('GET', '/git/ref/heads/' + branch()), head = ref.object.sha, st = load();
  if (head === st.head) return { head, tree: st.tree, skip: [], changed: [] };
  const tree = (await api('GET', '/git/commits/' + head)).tree.sha, list = (await api('GET', `/git/trees/${tree}?recursive=1`)).tree.filter(x => x.type === 'blob');
  const want = list.filter(x => st.shas[x.path] !== x.sha && (keyOf(x.path) || garminOf(x.path) || x.path === 'garmin/stato.json')), got = [];
  const q = [...want]; await Promise.all(Array.from({ length: 6 }, async () => { for (let x; (x = q.shift());) { let v; try { v = JSON.parse(await api('GET', '/git/blobs/' + x.sha, null, true)); } catch (e) { if (e.code) throw e; console.warn('File illeggibile su GitHub', x.path); continue; } got.push({ ...x, v }); } }));
  // prima i giorni salvati, poi Garmin, che ci si appoggia sopra
  got.sort((a, b) => !!garminOf(a.path) - !!garminOf(b.path) || (a.path < b.path ? -1 : 1));
  const skip = [], changed = [], seen = {};
  for (const x of got) {
    const g = garminOf(x.path), k = keyOf(x.path);
    if (x.path === 'garmin/stato.json') { patch(s => { s.gst = x.v; }); seen[x.path] = x.sha; continue; }
    const date = g || (k.startsWith('log:') ? k.slice(4) : ''); if (date && editing(date)) { skip.push(k || x.path); if (k) skip.push(k); continue; }
    if (g) { if (importDay(g, x.v)) changed.push('log:' + g); seen[x.path] = x.sha; patch(s => { s.gdata = Date.now(); }); continue; }
    const mine = raw.get(k), dirty = load().dirty[k];
    const keep = dirty && (k.startsWith('log:') ? !mine || (mine.ts || 0) >= (x.v.ts || 0) : true);
    if (!keep) { silently(() => raw.set(k, x.v)); patch(s => { delete s.dirty[k]; }); changed.push(k); }
    seen[x.path] = x.sha;
  }
  const there = new Set(list.map(x => x.path));
  patch(s => { Object.assign(s.shas, seen); for (const p of Object.keys(s.shas)) if (!there.has(p)) delete s.shas[p]; if (!skip.length) { s.head = head; s.tree = tree; } });
  return { head, tree, skip, changed, there };
}
async function push({ head, tree, skip }) {
  const st = load(), entries = [], done = [];
  for (const [k, when] of Object.entries(st.dirty)) {
    const path = pathOf(k); if (!path) { patch(s => { delete s.dirty[k]; }); continue; } if (skip.includes(k)) continue;
    const v = raw.get(k);
    if (v == null) { if (st.shas[path]) entries.push({ path, mode: '100644', type: 'blob', sha: null }); done.push({ k, when, path, sha: null }); continue; }
    const content = JSON.stringify(v, null, 1) + '\n', sha = await blobSha(content);
    if (st.shas[path] !== sha) entries.push({ path, mode: '100644', type: 'blob', content });
    done.push({ k, when, path, sha });
  }
  let h = head, t = tree;
  if (entries.length) {
    const ks = done.filter(d => entries.some(e => e.path === d.path)).map(d => d.k), days = ks.filter(k => k.startsWith('log:')).map(k => dayShort(k.slice(4))), parts = ks.map(k => NAME[k]).filter(Boolean);
    const what = [days.length > 3 ? `${days.length} giorni` : days.join(', '), parts.join(', ')].filter(Boolean).join('; ');
    t = (await api('POST', '/git/trees', { base_tree: tree, tree: entries })).sha;
    h = (await api('POST', '/git/commits', { message: `Diario: ${what}`, tree: t, parents: [head] })).sha;
    await api('PATCH', '/git/refs/heads/' + branch(), { sha: h, force: false });
  }
  patch(s => { for (const d of done) { if (s.dirty[d.k] === d.when) delete s.dirty[d.k]; if (d.sha) s.shas[d.path] = d.sha; else delete s.shas[d.path]; } if (!skip.length) { s.head = h; s.tree = t; } });
}
const branch = () => auth()?.branch || 'main';

export function run() {
  if (!connected()) return Promise.resolve(false);
  if (running) { again = true; return running; }
  clearTimeout(timer); timer = null;
  running = (async () => {
    paint(); let wait = 0;
    try {
      for (let i = 0; ; i++) { try { const p = await pull(); if (p.changed.length) onPulled(p.changed); await push(p); if (p.skip.length) wait = 15000; break; } catch (e) { if (e.code !== 'conflitto' || i >= 3) throw e; await new Promise(r => setTimeout(r, 400 * (i + 1))); } }
      patch(s => { s.ok = Date.now(); s.err = null; }); return true;
    } catch (e) {
      if (!e.code) console.error(e); if (connected()) patch(s => { s.err = { code: e.code || 'errore', text: e.code ? e.message : 'Copia non riuscita: riprovo più tardi.', ts: Date.now() }; });
      if (['rete', 'attesa', 'server', 'conflitto'].includes(e.code)) wait = 60000; return false;
    } finally { running = null; paint(); if (again) { again = false; wait = wait || 1000; } if (wait) later(wait); }
  })();
  return running;
}
function later(ms) { if (!connected()) return; clearTimeout(timer); timer = setTimeout(run, ms); }

/* ---- collegare e scollegare ---- */
export async function connect(token, opts = {}) {
  token = token.trim(); if (!/^(github_pat_|gh[pous]_)\w{20,}$/.test(token)) throw new Error('Non sembra un token GitHub: comincia con github_pat_');
  const before = auth(); raw.set('gh', { token, ...opts });
  try {
    const r = await api('GET', ''); if (!r.private) throw new Error('E-Train-dati risulta pubblico: rendilo privato prima di collegarlo.');
    const p = await pull(); if (p.changed.length) onPulled(p.changed);
    const have = load().shas; patch(s => { for (const k of storeKeys()) if (pathOf(k) && !have[pathOf(k)]) s.dirty[k] = s.dirty[k] || Date.now(); s.err = null; });
  } catch (e) { raw.set('gh', before); throw e; }
  return run();
}
export function disconnect() { clearTimeout(timer); raw.set('gh', null); patch(s => { s.err = null; }); paint(); }
export function forget() { clearTimeout(timer); polls.forEach(clearTimeout); raw.set('gh', null); raw.set('sync', null); }

/* ---- Garmin: si chiede al workflow di leggere, poi si guarda se è arrivato qualcosa ---- */
export async function askGarmin() {
  await api('POST', '/dispatches', { event_type: 'garmin' }); patch(s => { s.asked = Date.now(); }); paint();
  polls.forEach(clearTimeout); polls = [20, 35, 55, 90].map(s => setTimeout(run, s * 1000));
}
const autoGarmin = () => { const s = load(); if (connected() && s.gst?.ok && !document.hidden && Date.now() - (s.asked || 0) > 15 * 60000) askGarmin().catch(() => {}); };

/* ---- testi di stato, aggiornati da soli dove c'è [data-sync] ---- */
export function statusText() {
  const s = state(); if (!s.connected) return 'Non collegato.';
  if (s.busy) return 'Copia in corso…';
  if (s.err) return s.err.code === 'rete' ? `Senza rete: ${s.pending ? 'copio' : 'controllo'} appena torna.` : s.err.text;
  return s.pending ? 'Salvo tra qualche secondo…' : s.ok ? `Tutto copiato, ${stamp(s.ok)}.` : '';
}
export function garminText() {
  const s = load(); if (!s.gst) return 'Non ancora controllato.';
  if (s.gst.ok) return `Collegato.${s.gdata ? ` Ultimi dati nuovi: ${stamp(s.gdata)}.` : ' Ancora nessun dato.'}`;
  return s.gst.errore === 'chiave-mancante' ? 'Manca la chiave di Garmin.' : s.gst.errore === 'chiave-non-valida' ? 'La chiave di Garmin non è valida o è scaduta: creane una nuova.' : `Ultima lettura non riuscita (${s.gst.errore}). Riprova da sola tra un paio d'ore.`;
}
export const garminOk = () => !!load().gst?.ok;
function paint() { document.querySelectorAll('[data-sync]').forEach(e => { e.textContent = e.dataset.sync === 'garmin' ? garminText() : statusText(); }); }

export function start(pulled) {
  onPulled = pulled;
  onStoreWrite(k => { if (!pathOf(k)) return; patch(s => { s.dirty[k] = Date.now(); }); if (connected()) { later(4000); paint(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (state().pending) run(); } else { run(); autoGarmin(); } });
  addEventListener('online', run);
  run().then(autoGarmin);
}
