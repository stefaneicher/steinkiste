/* Offline-Betrieb: kleine Dateien zuerst aus dem Netz, grosse (Netze, Laufzeit, Bilder) aus dem Speicher. */
const NAME = 'steinkiste-20', GROSS = /\.(wasm|onnx|webp|woff2|jpg|png)$/;
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(NAME).then((c) => c.addAll(['./', 'index.html', 'stil.css', 'daten/katalog.json', 'daten/teile.webp', 'schrift/rubik.woff2', 'app/haupt.js', 'app/hilf.js', 'app/erfassen.js', 'app/kiste.js', 'app/bauen.js', 'app/ki.js', 'app/live.js', 'app/arbeiter.js', 'app/netze.js', 'app/netzarbeiter.js', ...['bau', 'bestand', 'bild', 'entwurf', 'erkennung', 'katalog', 'live', 'massnetz', 'modelle', 'video', 'wunsch', 'zeichnen'].map((k) => 'kern/' + k + '.js')]))); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('steinkiste-') && n !== NAME).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const netz = () => fetch(e.request).then((r) => { if (r.ok && r.status === 200) { const k = r.clone(); caches.open(NAME).then((c) => c.put(e.request, k)); } return r; });
  e.respondWith(GROSS.test(u.pathname) ? caches.match(e.request).then((r) => r || netz()) : netz().catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || Response.error())));
});
