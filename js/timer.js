// Timer del recupero: si basa sull'ora di fine, quindi resta giusto anche se il telefono rallenta la pagina.
import { get, set } from './store.js';
import { hms } from './util.js';

let st = get.timer(), tick = null, audio = null, lock = null, bar = null, onChange = () => {};
export const running = () => !!st && st.end > Date.now();
export const onTimer = f => { onChange = f; };

function ensureAudio() { // va creato dentro un tocco, altrimenti il browser lo tiene muto
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch { /* niente audio */ }
}
function beep() {
  if (!audio) return;
  [0, .22, .44].forEach((t, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + t;
    o.frequency.value = i === 2 ? 1175 : 880; o.connect(g).connect(audio.destination);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.5, at + .02); g.gain.exponentialRampToValueAtTime(0.0001, at + .18);
    o.start(at); o.stop(at + .2);
  });
}
async function keepAwake(on) {
  try {
    if (on && !lock && document.visibilityState === 'visible') { lock = await navigator.wakeLock?.request('screen') || null; lock?.addEventListener('release', () => { lock = null; }); if (!running()) keepAwake(false); }
    else if (!on && lock) { const l = lock; lock = null; await l.release(); }
  } catch { lock = null; }
}
export function start(sec, label = '') {
  ensureAudio();
  st = { end: Date.now() + sec * 1000, dur: sec, label, done: false };
  set.timer(st); loop();
}
export function add(sec) { if (!st) return; ensureAudio(); st = { ...st, end: Math.max(Date.now(), st.end) + sec * 1000, dur: st.dur + sec, done: false }; set.timer(st); loop(); }
export function stop() { st = null; set.timer(null); keepAwake(false); draw(); }
function finish() {
  st.done = true; set.timer(st);
  const s = get.settings();
  if (s.vibrate) navigator.vibrate?.([250, 120, 250, 120, 500]);
  if (s.sound) beep();
  keepAwake(false);
}
function loop() {
  clearInterval(tick);
  if (!st) return draw();
  if (!st.done) { keepAwake(true); tick = setInterval(step, 250); }
  step();
}
function step() {
  if (!st) { clearInterval(tick); return draw(); }
  if (!st.done && st.end <= Date.now()) { clearInterval(tick); finish(); }
  // un avviso vecchio di oltre 10 minuti non serve più
  if (st.done && Date.now() - st.end > 6e5) { stop(); return; }
  draw();
}
function draw() {
  if (!bar) return;
  document.body.classList.toggle('has-timer', !!st);
  bar.hidden = !st;
  if (st) {
    const left = Math.max(0, Math.ceil((st.end - Date.now()) / 1000));
    bar.classList.toggle('done', !!st.done);
    bar.querySelector('.t-time').textContent = st.done ? 'Vai!' : hms(left);
    bar.querySelector('.t-label').textContent = st.done ? 'Recupero finito' : st.label || 'Recupero';
    bar.querySelector('.t-fill').style.transform = `scaleX(${st.done ? 1 : 1 - left / Math.max(1, st.dur)})`;
  }
  onChange(st);
}
export function mountTimer(el) {
  bar = el;
  bar.innerHTML = '<div class="t-fill"></div><div class="t-txt"><span class="t-label"></span><span class="t-time" role="timer"></span></div>'
    + '<button type="button" class="t-btn" data-t="add">+15 s</button><button type="button" class="t-btn" data-t="stop" aria-label="Chiudi il timer">✕</button>';
  bar.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; b.dataset.t === 'add' ? add(15) : stop(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && st) loop(); });
  if (st) loop(); else draw();
}
