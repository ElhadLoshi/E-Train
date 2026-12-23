// Grafici SVG disegnati alla larghezza reale del contenitore (testo sempre nitido).
import { esc, it, dm, day3, diffDays } from './util.js';

const nice = max => { for (const s of [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000]) if (max / s <= 4.2) return s; return 2000; };
// colonna: base dritta sulla linea, testa arrotondata
function col(x, w, y, y0, r, cls) {
  const h = y0 - y; if (h <= 0) return ''; r = Math.min(r, w / 2, h);
  return `<path class="${cls}" d="M${x} ${y0}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y0}Z"/>`;
}
function tip(box, html, x, w) {
  let t = box.querySelector('.tip'); if (!t) { t = document.createElement('div'); t.className = 'tip'; t.setAttribute('role', 'status'); box.append(t); }
  t.innerHTML = html; t.hidden = false;
  const tw = t.offsetWidth; t.style.left = Math.max(0, Math.min(w - tw, x - tw / 2)) + 'px';
}
const hideTip = box => { const t = box.querySelector('.tip'); if (t) t.hidden = true; box.querySelectorAll('.on').forEach(e => e.classList.remove('on')); };

function observe(box, draw) {
  let last = 0;
  const go = () => { const w = Math.floor(box.clientWidth); if (w > 120 && w !== last) { last = w; draw(w); } };
  new ResizeObserver(go).observe(box); go();
}

// rows: [{n, label, kind, plan, done, now, future}]
export function weekBars(box, rows, { unit, name, onOpen }) {
  observe(box, W => {
    const H = 190, L = 34, R = 4, T = 14, B = 22, pw = W - L - R, slot = pw / rows.length;
    const max = Math.max(1, ...rows.map(r => Math.max(r.plan || 0, r.done || 0))), step = nice(max), top = Math.ceil(max / step) * step;
    const y = v => T + (H - T - B) * (1 - v / top), y0 = y(0);
    const bw = Math.min(20, slot - 2), dw = Math.max(3, Math.round(bw * .52));
    let g = '';
    for (let v = 0; v <= top; v += step) g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${L - 6}" y="${y(v) + 3.5}" text-anchor="end">${it(v)}</text>`;
    const every = slot < 14 ? 3 : slot < 20 ? 2 : 1;
    const bars = rows.map((r, i) => {
      const x = L + slot * i + slot / 2;
      return `<g class="slot${r.now ? ' now' : ''}" data-i="${i}" tabindex="0" role="button" aria-label="Settimana ${r.n}: previsti ${it(r.plan)} ${unit}, fatti ${it(r.done)} ${unit}">
        <rect class="hit" x="${x - slot / 2}" y="${T}" width="${slot}" height="${H - T}"/>
        ${col(x - bw / 2, bw, y(r.plan || 0), y0, 3, 'b-plan')}${col(x - dw / 2, dw, y(r.done || 0), y0, 2, 'b-done')}
        ${(i % every === 0 && !(rows[i + 1]?.now || rows[i - 1]?.now)) || r.now ? `<text class="ax${r.now ? ' axnow' : ''}" x="${x}" y="${H - 7}" text-anchor="middle">${r.n}</text>` : ''}</g>`;
    }).join('');
    box.innerHTML = `<svg width="${W}" height="${H}" role="group" aria-label="${esc(name)}">${g}${bars}</svg>`;
    const show = el => { hideTip(box); el.classList.add('on'); const r = rows[+el.dataset.i];
      tip(box, `<div class="tr"><span><b>Sett. ${r.n}</b> ${esc(r.label)}</span>${onOpen ? '<button type="button" class="tiplink">Apri</button>' : ''}</div><div><i class="k done"></i><b>${it(r.done)}</b> fatti <i class="k plan" style="margin-left:8px"></i><b>${it(r.plan)}</b> previsti (${unit})</div>`, L + slot * (+el.dataset.i + .5), W);
      box.querySelector('.tiplink')?.addEventListener('click', () => onOpen(r.n)); };
    const svg = box.querySelector('svg');
    svg.addEventListener('click', e => { const s = e.target.closest('.slot'); if (s) show(s); else hideTip(box); });
    svg.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { const s = e.target.closest('.slot'); if (s) show(s); } });
    svg.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const s = e.target.closest('.slot'); if (s) show(s); } });
  });
}
export const barsTable = (rows, unit) => `<details class="tbl"><summary>Vedi i numeri in tabella</summary><div class="scroll"><table><thead><tr><th>Sett.</th><th>Previsti (${unit})</th><th>Fatti (${unit})</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r.n} · ${esc(r.label)}</td><td class="n">${it(r.plan)}</td><td class="n">${it(r.done)}</td></tr>`).join('')}</tbody></table></div></details>`;

// pts: [{date, v}], ref: [{date, lo, hi, label}]
export function weightLine(box, pts, ref, { from, to }) {
  observe(box, W => {
    const H = 210, L = 34, R = 12, T = 14, B = 24;
    const vals = [...pts.map(p => p.v), ...ref.flatMap(r => [r.lo, r.hi])];
    let lo = Math.floor(Math.min(...vals) - .5), hi = Math.ceil(Math.max(...vals) + .5);
    const step = hi - lo <= 5 ? 1 : hi - lo <= 12 ? 2 : 5; lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
    const a = [from, ...pts.map(p => p.date)].sort()[0], b = [to, ...pts.map(p => p.date)].sort().at(-1), span = Math.max(1, diffDays(a, b));
    const x = d => L + (W - L - R) * diffDays(a, d) / span, y = v => T + (H - T - B) * (hi - v) / (hi - lo);
    let g = '';
    for (let v = lo; v <= hi; v += step) g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${L - 6}" y="${y(v) + 3.5}" text-anchor="end">${v}</text>`;
    const MS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
    for (let [yy, m] = a.split('-').map(Number), k = 0; k < 30; k++) { m++; if (m > 12) { m = 1; yy++; } const d = `${yy}-${String(m).padStart(2, '0')}-01`; if (d > b) break;
      g += `<line class="tick" x1="${x(d)}" x2="${x(d)}" y1="${H - B}" y2="${H - B + 4}"/><text class="ax" x="${x(d)}" y="${H - 7}" text-anchor="middle">${MS[m - 1]}</text>`; }
    let band = '';
    if (ref.length > 1) {
      const up = ref.map(r => `${x(r.date)} ${y(r.hi)}`), dn = ref.map(r => `${x(r.date)} ${y(r.lo)}`).reverse();
      band = `<path class="band" d="M${up.join('L')}L${dn.join('L')}Z"/><path class="refl" d="M${ref.map(r => `${x(r.date)} ${y((r.lo + r.hi) / 2)}`).join('L')}"/>`;
    }
    const line = pts.length > 1 ? `<path class="wline" d="M${pts.map(p => `${x(p.date)} ${y(p.v)}`).join('L')}"/>` : '';
    const dots = pts.map((p, i) => `<circle class="wdot" data-i="${i}" cx="${x(p.date)}" cy="${y(p.v)}" r="4"/>`).join('');
    const end = pts.at(-1);
    const lab = end ? `<text class="val" x="${Math.min(W - R - 2, x(end.date) + 8)}" y="${y(end.v) - 9}" text-anchor="${x(end.date) > W - 60 ? 'end' : 'start'}">${it(end.v)} kg</text>` : '';
    box.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="Peso registrato e riferimento del piano">${g}${band}<line class="cross" y1="${T}" y2="${H - B}" hidden/>${line}${dots}${lab}</svg>`;
    const svg = box.querySelector('svg'), cross = svg.querySelector('.cross');
    const near = e => {
      const px = e.clientX - svg.getBoundingClientRect().left;
      const all = [...pts.map(p => ({ ...p, t: 'p' })), ...(pts.length ? [] : ref.map(r => ({ date: r.date, t: 'r', r })))]; if (!all.length) return;
      const m = all.reduce((q, p) => Math.abs(x(p.date) - px) < Math.abs(x(q.date) - px) ? p : q);
      hideTip(box); cross.removeAttribute('hidden'); cross.setAttribute('x1', x(m.date)); cross.setAttribute('x2', x(m.date));
      const r = m.ref; const rt = r ? `<div><i class="k plan"></i><b>${r.lo === r.hi ? it(r.lo) : `${it(r.lo)}-${it(r.hi)}`}</b> riferimento (kg)</div>` : m.r ? `<div><i class="k plan"></i><b>${m.r.lo === m.r.hi ? it(m.r.lo) : `${it(m.r.lo)}-${it(m.r.hi)}`}</b> ${esc(m.r.label)}</div>` : '';
      tip(box, `<b>${day3(m.date)} ${dm(m.date)}</b>${m.v != null ? `<div><i class="k done"></i><b>${it(m.v)}</b> kg</div>` : ''}${rt}`, x(m.date), W);
    };
    svg.addEventListener('pointerdown', near);
    svg.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) near(e); });
  });
}
