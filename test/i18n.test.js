import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import '../public/campus.js'; import '../public/i18n.js'; import '../public/engine.js';
const { D, translate, lookup } = globalThis.I18N, C = globalThis.CAMPUS, E = globalThis.Engine, app = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8'), page = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8').replace(/<style>[\s\S]*?<\/style>/g, '');
test('every text on screen and every place has a translation', () => {
  const miss = new Set(), need = k => { k = k.trim(); if (/[א-ת]/.test(k) && !D[k] && !/^תחנה \d+$/.test(k)) miss.add(k); };
  for (const m of page.matchAll(/>([^<>]*[א-ת][^<>]*)<|aria-label="([^"]*)"/g)) need(m[1] ?? m[2]);
  for (const k of ['buildings', 'gates', 'parking', 'stops']) for (const p of C[k]) { need(p.name); need(p.where ?? ''); need(p.description ?? ''); }
  for (const p of [...C.around.bus, ...C.around.lots, ...C.around.inner]) { need(p.name); need(p.where ?? ''); }
  for (const m of app.matchAll(/\b[TV]`([^`$]*)`/g)) need(m[1].replace(/\\(.)/g, '$1'));
  assert.deepEqual([...miss], []); assert.equal(translate('en', ['בניין ', ', ', ''], ['401', 'x']), 'Building 401, x'); assert.equal(lookup('ar', 'תחנה 3'), 'المحطة 3');
});
test('typed coordinates: decimal, degrees, Israeli grid, UTM', () => {
  for (const s of ['32.067692, 34.842606', '34.842606 32.067692', '185290 663882', '663882/185290', '673929 3549424', '32°04\'03.7" 34°50\'33.4"']) { const p = E.parsePoint(s); assert.ok(p && E.dist(p, { lat: 32.067692, lon: 34.842606 }) < 1.5, s); }
  for (const s of ['401', '504 12', '504/12', '10:20 12:30', '52.1, 4.3', '']) assert.equal(E.parsePoint(s), null, s);
});
test('scooters use roads; places outside come in through an open gate', () => {
  const o = { at: { dow: 0, min: 600 } }, a = C.gates.find(g => g.num === '30'), b = C.buildings.find(b => b.num === '504'), p = E.plan(a, b, o), m = k => p.find(x => x.mode === k); assert.ok(m('scooter').total < m('walk').total);
  const bus = C.around.bus.find(s => /^גולדה/.test(s.name)), w = E.plan(bus, b, o).find(x => x.mode === 'walk'); assert.ok(w.outside > 0 && w.legs[0].meters > E.dist(bus, b));
  assert.ok(E.plan({ lat: 32.0688, lon: 34.8425 }, b, o).find(x => x.mode === 'walk').legs[0].meters > 50);
});
