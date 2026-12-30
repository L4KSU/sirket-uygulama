// Uygulama dosyalarını internetsiz de açar. GitHub verisine dokunmaz.
const AD = 'sirket-v6', D = ['./', 'index.html', 'stil.css', 'canli.js', 'motor.js', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(AD).then(c => c.addAll(D)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('sirket-') && x !== AD).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(y => { if (y.ok) { const k = y.clone(); caches.open(AD).then(c => c.put(e.request, k)); } return y; }).catch(() => caches.match(e.request, { ignoreSearch: true }))); });
