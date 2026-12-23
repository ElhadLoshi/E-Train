// Pezzi d'interfaccia riusati dalle schermate.
import { esc, num, it, setPath, getPath } from './util.js';
import { TYPES } from './plan-data.js';
import { glyph } from './art.js';

const I = {
  gear: '<path d="M4 7.500h8M20 7.500h0M4 16.500h0M12 16.500h8"/><circle cx="16" cy="7.500" r="2.600"/><circle cx="8" cy="16.500" r="2.600"/>',
  left: '<path d="M14.500 5.500L8 12l6.500 6.500"/>', right: '<path d="M9.500 5.500L16 12l-6.500 6.500"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', tilde: '<path d="M4 14c2.5-5 5.5-5 8-2s5.500 3 8-2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', dots: '<circle cx="12" cy="5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="19" r="1.4"/>',
};
export const icon = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

export const tag = (type, extra = '') => `<span class="tag t-${type}">${glyph(type)}${TYPES[type]}</span>${extra}`;
export const STATUS_UI = { fatto: ['check', 'Fatto'], modificato: ['tilde', 'Modificato'], saltato: ['x', 'Saltato'] };
export const statusDot = (st, label) => st ? `<span class="st st-${st}" role="img" aria-label="${STATUS_UI[st][1]}">${icon(STATUS_UI[st][0])}</span>` : `<span class="st" role="img" aria-label="${label || 'Non registrato'}"></span>`;

/* ---- avvisi ---- */
let tt;
export function toast(msg, { action, onAction, ms = 3200 } = {}) {
  const t = document.getElementById('toast');
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action)}</button>` : ''}`;
  t.classList.add('show');
  if (action) t.querySelector('button').onclick = () => { t.classList.remove('show'); onAction(); };
  clearTimeout(tt); if (ms) tt = setTimeout(() => t.classList.remove('show'), action ? Math.max(ms, 7000) : ms);
}
export function ask({ title, text = '', html = '', ok = 'Conferma', cancel = 'Annulla', danger = false }) {
  const d = document.getElementById('dlg');
  d.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}${html}<div class="row end"><button class="btn ghost" value="no">${esc(cancel)}</button><button class="btn ${danger ? 'danger' : 'primary'}" value="ok">${esc(ok)}</button></div></form>`;
  d.returnValue = 'no'; d.showModal();
  return new Promise(r => { d.onclose = () => r(d.returnValue === 'ok' ? d : null); });
}
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* si prova alla vecchia maniera */ }
  const a = document.createElement('textarea'); a.value = text; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* no */ } a.remove(); return ok;
}
export function download(name, text, type) {
  const u = URL.createObjectURL(new Blob([text], { type })), a = document.createElement('a');
  a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}

/* ---- campi ---- */
let uid = 0;
const LIM = { fc: [30, 230], weight: [35, 250], waist: [40, 200], km: [0, 300], dp: [0, 12000], kg: [0, 600], rip: [0, 999], sec: [0, 7200], m: [0, 100000] };
export function field(path, label, value, { unit = '', ph = '', dec = true, wide = false } = {}) {
  const id = 'f' + (++uid);
  return `<div class="field${wide ? ' wide' : ''}"><label for="${id}">${label}</label><div class="inp"><input id="${id}" data-b="${path}" data-t="num" type="text" inputmode="${dec ? 'decimal' : 'numeric'}" autocomplete="off" enterkeyhint="next" value="${value == null ? '' : it(value, 3).replace(/\./g, '')}" placeholder="${esc(ph)}">${unit ? `<span>${unit}</span>` : ''}</div></div>`;
}
export const area = (path, label, value, ph = '', rows = 2) => { const id = 'f' + (++uid); return `<div class="field wide"><label for="${id}">${label}</label><textarea id="${id}" data-b="${path}" data-t="text" rows="${rows}" placeholder="${esc(ph)}">${esc(value || '')}</textarea></div>`; };
export const line = (path, label, value, ph = '', list = '') => { const id = 'f' + (++uid); return `<div class="field wide"><label for="${id}">${label}</label><div class="inp"><input id="${id}" data-b="${path}" data-t="text" type="text" ${list ? `list="${list}"` : ''} autocomplete="off" value="${esc(value || '')}" placeholder="${esc(ph)}"></div></div>`; };
// durata: ore, minuti, secondi in caselle separate (la tastiera numerica di Android non ha i due punti). Valore in secondi.
export function dur(path, label, sec, { h = true, s = true, ph = {} } = {}) {
  if (sec != null) sec = Math.round(sec);
  const v = sec == null ? {} : { h: h ? Math.floor(sec / 3600) : 0, m: Math.floor((h ? sec % 3600 : sec) / 60), s: Math.round(sec % 60) };
  const p = (k, name, pl) => `<input data-part="${k}" type="text" inputmode="numeric" maxlength="3" autocomplete="off" enterkeyhint="next" aria-label="${esc(label || 'Tempo')}: ${name}" placeholder="${pl}" value="${sec == null || (k === 'h' && !v.h) ? '' : k === 'h' || (k === 'm' && !v.h) ? v[k] : String(v[k]).padStart(2, '0')}">`;
  const parts = [h && p('h', 'ore', ph.h ?? 'h'), p('m', 'minuti', ph.m ?? 'min'), s && p('s', 'secondi', ph.s ?? 'sec')].filter(Boolean).join('<i>:</i>');
  return label ? `<div class="field"><span class="lab">${label}</span><div class="dur" data-b="${path}" data-t="dur">${parts}</div></div>` : `<div class="dur" data-b="${path}" data-t="dur">${parts}</div>`;
}
export const pick = (path, opts, value, { label = '', after = '', cls = '', num: isNum = false } = {}) => `<div class="field wide">${label ? `<span class="lab">${label}${after}</span>` : ''}<div class="pick ${cls}" role="group" aria-label="${esc(label)}" data-b="${path}" data-t="${isNum ? 'pnum' : 'pick'}">${opts.map(([v, n]) => `<button type="button" data-v="${v}" aria-pressed="${String(value ?? '') === String(v)}">${n}</button>`).join('')}</div></div>`;
const RPE = ['', 'Riposo', 'Molto facile', 'Facile', 'Tranquillo', 'Impegnativo', 'Impegnativo +', 'Duro', 'Molto duro', 'Quasi al massimo', 'Massimo'];
export const rpe = (path, value) => pick(path, Array.from({ length: 10 }, (_, i) => [i + 1, i + 1]), value, { label: 'Sforzo (RPE)', after: `<em data-rpe>${value ? RPE[value] : ''}</em>`, cls: 'ten', num: true });
export const check = (path, label, value, sub = '') => `<label class="chk"><input type="checkbox" data-b="${path}" data-t="bool" ${value ? 'checked' : ''}><span>${label}${sub ? `<small>${sub}</small>` : ''}</span></label>`;

// Collega i campi [data-b] a un oggetto. onChange(path, value) dopo ogni modifica valida.
export function bind(root, getModel, onChange) {
  const store = (el, path, v) => { setPath(getModel(), path, v); onChange(path, v, el); };
  const bad = (el, on, msg = 'Valore non valido: non salvato') => {
    el.setAttribute('aria-invalid', on); const f = el.closest('.field, .setrow, .reprow'); if (!f) return;
    let m = f.querySelector(':scope > .err'); if (on && !m) { m = document.createElement('div'); m.className = 'err'; f.append(m); } if (m) { m.textContent = on ? msg : ''; m.hidden = !on; }
  };
  root.addEventListener('input', e => {
    const el = e.target, part = el.dataset.part;
    if (part) {
      const box = el.closest('[data-t=dur]'), ins = [...box.querySelectorAll('input')], raw = ins.map(i => i.value.trim());
      if (raw.some(v => v && !/^\d+$/.test(v))) return bad(box, true);
      const val = k => +(box.querySelector(`[data-part=${k}]`)?.value || 0);
      if (val('s') > 59 || (box.querySelector('[data-part=h]') && val('h') && val('m') > 59)) return bad(box, true, 'Minuti e secondi vanno da 0 a 59: non salvato');
      bad(box, false);
      return store(box, box.dataset.b, raw.every(v => !v) ? null : val('h') * 3600 + val('m') * 60 + val('s') || null);
    }
    const path = el.dataset.b; if (!path) return;
    if (el.dataset.t === 'text') return store(el, path, el.value);
    if (el.dataset.t === 'num') {
      if (!el.value.trim()) { bad(el, false); return store(el, path, null); }
      const n = num(el.value), l = LIM[path.split('.').at(-1)];
      if (n == null || n < 0 || (l && (n < l[0] || n > l[1]))) return bad(el, true, n != null && l ? `Deve stare tra ${it(l[0])} e ${it(l[1])}: non salvato` : undefined);
      bad(el, false); return store(el, path, n);
    }
  });
  root.addEventListener('change', e => { if (e.target.dataset.t === 'bool') store(e.target, e.target.dataset.b, e.target.checked || null); });
  root.addEventListener('click', e => {
    const b = e.target.closest('.pick button'); if (!b) return;
    const box = b.closest('.pick'); if (!box.dataset.b) return;
    const off = b.getAttribute('aria-pressed') === 'true' && !box.classList.contains('must');
    const v = off ? null : box.dataset.t === 'pnum' ? +b.dataset.v : b.dataset.v;
    box.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', !off && x === b));
    const em = box.parentElement.querySelector('[data-rpe]'); if (em) em.textContent = v ? RPE[v] : '';
    store(box, box.dataset.b, v);
  });
}
export { getPath };
