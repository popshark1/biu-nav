import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const f = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
test('privacy: the page may contact only the services named in the policy', () => {
  const csp = f('index.html').match(/Content-Security-Policy" content="([^"]+)"/)[1], hosts = [...new Set(csp.match(/https:\/\/[^\s;]+/g))].sort();
  assert.deepEqual(hosts, ['https://api.transitous.org', 'https://nominatim.openstreetmap.org', 'https://routing.openstreetmap.de', 'https://tile.openstreetmap.org', 'https://vector.openstreetmap.org']);
  for (const n of ['Nominatim', 'FOSSGIS', 'Transitous', 'OpenStreetMap', 'GitHub Pages']) assert.ok(f('PRIVACY.md').includes(n), n);
});
test('privacy: what is kept is under one name, and nothing else is used to keep data', () => {
  const s = f('public/app.js'); assert.ok(!/document\.cookie|sessionStorage|indexedDB/.test(s));
  for (const m of s.matchAll(/localStorage\.(?:get|set)Item\(([^,)]+)/g)) assert.match(m[1], /^STORE \+ k$/);
});
test('install: the public page is inside the scope of its manifest and its service worker', () => {
  const m = JSON.parse(f('manifest.webmanifest')); assert.equal(m.start_url, './'); for (const i of m.icons) assert.ok(readFileSync(new URL('../' + i.src, import.meta.url)).length);
  assert.ok(f('index.html').includes('href="../manifest.webmanifest"')); assert.ok(f('sw.js').includes("AT = 'public/'"));
});
