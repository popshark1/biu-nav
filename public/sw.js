// The app, the map and the route engine work offline; shuttle data is never cached.
const C = 'nav-3.4.0', SHELL = ['./', 'rubik.css', 'campus.js', 'i18n.js', 'map.webp', 'area.webp', 'ground.webp', 'tree.webp', 'engine.js', 'street.js', 'app.js', 'icon.svg', 'manifest.webmanifest'];
addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== C).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !SHELL.some(s => new URL(s, registration.scope).href === e.request.url)) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request)));
});
