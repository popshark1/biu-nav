// The app, the map, the voices and the route engine work offline. Only the app's own files are kept: no places, routes or live data.
const C = 'nav-3.5.0';
const AT = 'public/';
const FILES = ['rubik.css', 'campus.js', 'i18n.js', 'map.webp', 'area.webp', 'ground.webp', 'tree.webp', 'engine.js', 'street.js', 'app.js', 'icon.svg', 'icon-192.png'];
const HOME = new URL('./', registration.scope).href, SHELL = new Set([HOME, new URL('manifest.webmanifest', HOME).href, ...FILES.map(f => new URL(AT + f, HOME).href)]), VOICE = /\/voice-\w\w\.(bin|json)$/;
addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll([...SHELL].map(u => new Request(u, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('nav-') && n !== C).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url), page = u.origin + u.pathname, key = SHELL.has(page) ? page : VOICE.test(page) && page.startsWith(HOME) ? page : null;
  if (e.request.method !== 'GET' || !key) return;
  e.respondWith(fetch(key, { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(key, k))); } return r; }).catch(async () => await caches.match(key) ?? Response.error()));   // no-cache: all files of one version
});
