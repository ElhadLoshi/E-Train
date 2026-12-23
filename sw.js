// Offline: tutti i file dell'app stanno in una cache con il numero di versione.
// A ogni pubblicazione cambia VERSION (qui e in js/install.js): i telefoni ricevono l'avviso "Aggiorna".
const VERSION = '1.2.0';
const CACHE = `etrain-${VERSION}`;
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/util.js', 'js/plan-data.js', 'js/guide-data.js', 'js/store.js', 'js/logic.js', 'js/importer.js', 'js/report.js', 'js/timer.js', 'js/charts.js', 'js/ui.js', 'js/art.js', 'js/install.js', 'js/personal.js', 'js/sync.js', 'js/garmin.js', 'dati-personali.json',
  'js/views/common.js', 'js/views/oggi.js', 'js/views/piano.js', 'js/views/giorno.js', 'js/views/palestra.js', 'js/views/andamento.js', 'js/views/resoconto.js', 'js/views/aggiorna.js', 'js/views/guida.js', 'js/views/dati.js',
  'fonts/bagel-fat-one.woff2', 'fonts/rubik.woff2',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png',
];
self.addEventListener('install', e => {
  // cache: 'reload' salta la cache del browser, altrimenti si rischia di salvare file vecchi
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', e => {
  // solo le cache di E-Train: il dominio github.io è condiviso con altri siti dello stesso account
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('etrain-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'attiva') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true });
    return hit || fetch(e.request);
  })());
});
