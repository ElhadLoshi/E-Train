// Installazione, aggiornamenti e protezione dei dati.
export const VERSION = '1.0.0';
let prompt = null, onReady = () => {};
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; onReady(); });
addEventListener('appinstalled', () => { prompt = null; navigator.storage?.persist?.(); });
export const onInstallReady = f => { onReady = f; };
export const installed = () => matchMedia('(display-mode: standalone)').matches;
export const canInstall = () => !!prompt;
export async function install() { if (!prompt) return false; const p = prompt; prompt = null; p.prompt(); return (await p.userChoice).outcome === 'accepted'; }
export async function persisted() { try { return await navigator.storage?.persisted?.(); } catch { return undefined; } }

export async function registerWorker(onUpdate) {
  if (!('serviceWorker' in navigator)) return;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloading) location.reload(); });
  try {
    const reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
    const offer = w => { if (w && navigator.serviceWorker.controller) onUpdate(() => { reloading = true; w.postMessage('attiva'); }); };
    offer(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); }); });
    // l'app installata resta aperta a lungo: si controlla quando torna in primo piano
    let last = Date.now();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - last > 36e5) { last = Date.now(); reg.update().catch(() => {}); } });
  } catch (e) { console.warn('Service worker non attivo', e); }
}
