import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import '../public/campus.js'; import '../public/engine.js';
const E = globalThis.Engine, r = JSON.parse(readFileSync(new URL('osrm.sample.json', import.meta.url))).routes[0];
test('a real answer of the road service becomes directions', () => {
  const g = E.driveGuide(r); assert.ok(Math.abs(g.total - r.distance) < 25, g.total); assert.ok(Math.abs(g.min - r.duration / 60) < .01);
  assert.deepEqual(g.steps.map(s => s.kind + (s.side ? ':' + s.side : '') + ':' + s.name), ['turn:left:הרב כהנמן', 'turn:left:מבצע קדש', 'turn:right:', 'arrive:left:']);
  assert.ok(Math.abs(g.steps[0].at - 71) < 5); assert.ok(Math.abs(E.driveLeft(g, 0) - g.min) < .05 && E.driveLeft(g, g.total) < .01 && E.driveLeft(g, 500) < E.driveLeft(g, 400));
});
test('roundabouts, exits, forks and bends', () => {
  const s = (type, modifier, x = {}) => ({ geometry: '_pybEe{ssEBd@', duration: 5, distance: 20, name: '', maneuver: { type, modifier, exit: x.exit }, ...x });
  const k = E.driveGuide({ legs: [{ steps: [s('depart'), s('roundabout', 'right', { exit: 2 }), s('exit roundabout', 'right'), s('off ramp', 'slight right', { destinations: 'כביש 4: חיפה, נתניה' }), s('fork', 'slight left'), s('merge', 'slight left'), s('continue', 'slight left'), s('turn', 'uturn'), s('end of road', 'sharp left'), s('arrive')] }] }).steps;
  assert.deepEqual(k.map(x => x.kind), ['round', 'exit', 'keep', 'merge', 'back', 'turn', 'arrive']); assert.equal(k[0].exit, 2); assert.equal(k[1].dest, 'חיפה, נתניה'); assert.equal(k[5].sharp, true);
});
