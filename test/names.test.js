import test from 'node:test'; import assert from 'node:assert/strict'; import '../public/engine.js'; import { tile } from './tile.js';
const X = 9777, Y = 6643;
test('names: streets and house numbers out of a vector tile', () => {
  const t = Engine.names(tile({ buildings: [{ type: 3, tags: { dummy: 1 }, lines: [[[1, 1], [9, 9], [3, 200]]] }], street_labels: [{ type: 2, tags: { name: 'בן גוריון', kind: 'secondary', name_en: 'Ben Gurion' }, lines: [[[100, 200], [300, 150], [4200, -20]]] }, { type: 2, tags: { kind: 'path' }, lines: [[[0, 0], [5, 5]]] }], addresses: [{ type: 1, tags: { housenumber: '12א' }, lines: [[[2048, 2048]]] }, { type: 1, tags: { housenumber: '7' }, lines: [[[-30, 10]]] }] }).buffer, 14, X, Y);
  assert.equal(t.streets.length, 1); assert.deepEqual([t.streets[0].name, t.streets[0].en, t.streets[0].kind, t.streets[0].path.length], ['בן גוריון', 'Ben Gurion', 'secondary', 3]);
  assert.equal(t.houses.length, 1, 'a house outside the tile belongs to the next one'); assert.equal(t.houses[0].num, '12א');
  const lon = (X + .5) / 2 ** 14 * 360 - 180; assert.ok(Math.abs(t.houses[0].lon - lon) < 1e-9); assert.ok(t.houses[0].lat > 31.9 && t.houses[0].lat < 32.2, String(t.houses[0].lat));
});
test('names: a broken answer is refused, an empty one is fine', () => { assert.throws(() => Engine.names(new Uint8Array([26, 200, 1, 5]).buffer, 14, X, Y)); assert.deepEqual(Engine.names(new ArrayBuffer(0), 14, X, Y), { streets: [], houses: [] }); });
