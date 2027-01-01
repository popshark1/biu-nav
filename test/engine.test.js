import test from 'node:test'; import assert from 'node:assert/strict'; import '../public/campus.js'; import '../public/engine.js';
const E = globalThis.Engine, C = globalThis.CAMPUS, P = id => [...C.buildings, ...C.gates, ...C.parking].find(x => x.id === id), sun10 = { dow: 0, min: 600 }, sat = { dow: 6, min: 600 };
test('the path network is one piece, and every building, open gate and car park reaches every building', () => {
  const { nodes, adj } = E.graph(), seen = new Set([0]), q = [0]; while (q.length) for (const [v] of adj[q.pop()]) if (!seen.has(v)) { seen.add(v); q.push(v); }
  assert.equal(seen.size, nodes.length);
  for (const a of [...C.buildings, ...C.gates.filter(g => g.foot), ...C.parking]) { const r = E.route(a, P('401'), 'walk', { at: sun10 }); assert.ok(r, a.id); assert.ok(r.meters >= E.dist(a, P('401')) - 1 && r.meters < E.dist(a, P('401')) * 2.5 + 250, `${a.id} ${r.meters}`); }
});
test('closed gates are never walked through', () => {
  const bridge = { lat: 32.0676, lon: 34.83975 };
  assert.ok(E.route(bridge, P('211'), 'walk', { at: sun10 }).meters < 500);
  const r = E.route(bridge, P('211'), 'walk', { at: sat }); assert.ok(!r || r.meters > 800);
  const g = n => C.gates.find(x => x.num === n); assert.equal(E.gateOpen(g('40'), sun10), false); assert.equal(E.gateOpen(g('2'), sat), true); assert.equal(E.gateOpen(g('5'), { dow: 5, min: 800 }), false); assert.equal(E.gateOpen(g('1'), sun10), false);
});
test('no steps when asked', () => {
  const steps = new Set(C.edges.filter(e => e[2] === 1).flatMap(e => [e[0] + '-' + e[1], e[1] + '-' + e[0]])), at = p => C.nodes.findIndex(n => n[0] === p[0] && n[1] === p[1]);
  for (const a of C.buildings) { const r = E.route(a, P('1105'), 'walk', { at: sun10, noSteps: true }); assert.ok(r, a.id); const n = r.path.map(at); n.forEach((x, i) => assert.ok(!steps.has(n[i - 1] + '-' + x))); }
});
test('shuttle: a live one you can catch is used, one you would miss is not', () => {
  const live = m => ({ serviceActive: true, stops: C.stops.map(s => ({ ...s, arrivals: [{ minutes: m + s.id, kind: 'estimated', shuttle: '500-20' }] })) }), from = P('g30'), to = P('1105');
  const a = E.plan(from, to, { at: sun10, live: live(-5) }).find(o => o.mode === 'shuttle'); assert.equal(a.live, true); assert.equal(a.board.id, 7); assert.ok(Math.abs(a.legs[0].min + a.legs[1].min - 2) < .01);
  assert.equal(a.legs[2].min, a.alight.id - 7);
  const b = E.plan(from, to, { at: sun10, live: live(-7), age: 0 }).find(o => o.mode === 'shuttle'); assert.ok(b.legs[1].min >= 0); assert.ok(b.total > a.total || b.board.id !== 7);
  for (const at of [sat, { dow: 5, min: 730 }, { dow: 1, min: 1210 }]) assert.ok(!E.plan(from, to, { at }).some(o => o.mode === 'shuttle'));
  for (const f of C.buildings.slice(0, 30)) { const s = E.plan(f, P('g30'), { at: sun10 }).find(o => o.mode === 'shuttle'); if (s) assert.ok(s.board.id !== 16 && s.alight.id > s.board.id && Math.abs(s.legs.reduce((t, l) => t + l.min, 0) - s.total) < .01); }
});
test('corrected places sit where the official navigation puts them, and departments are searchable', () => {
  for (const [id, lat, lon] of [['306', 32.067708, 34.844323], ['508', 32.071579, 34.843976], ['1300B', 32.071384, 34.849995]]) assert.ok(E.dist(P(id), { lat, lon }) < 2, id);
  assert.ok(E.dist(C.parking.find(p => p.name === 'חניון יהודית'), { lat: 32.072382, lon: 34.847231 }) < 2);
  assert.match(P('213').words, /קרימינולוגיה/); assert.deepEqual(C.buildings.filter(b => b.approx).map(b => b.num), ['509', '801', '906']);
});
test('one version number everywhere', async () => {
  const { readFileSync } = await import('node:fs'), f = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8'), v = JSON.parse(f('package.json')).version;
  assert.equal(C.version, v); assert.ok(f('android/AndroidManifest.xml').includes(`versionName="${v}"`)); assert.ok(f('public/sw.js').includes(`'nav-${v}'`)); assert.ok(f('CHANGELOG.md').includes(`## ${v} `));
});
test('guide: turns, shuttle steps and position along the way', () => {
  const p = [[32.07, 34.84], [32.071, 34.84], [32.071, 34.842]], g = Engine.guide([{ kind: 'walk', path: p }]);
  assert.deepEqual(g.steps.map(s => s.kind), ['right', 'arrive']); assert.ok(Math.abs(g.steps[0].at - 111) < 2); assert.ok(Math.abs(g.total - 300) < 4);
  assert.equal(Engine.guide([{ kind: 'walk', path: [...p].reverse() }]).steps[0].kind, 'left');
  const q = Engine.locate(g.pts, { lat: 32.0705, lon: 34.8401 }); assert.ok(Math.abs(q.at - 55) < 2 && Math.abs(q.off - 9.4) < 1);
  assert.deepEqual(Engine.guide([{ kind: 'walk', path: p.slice(0, 2) }, { kind: 'wait' }, { kind: 'ride', path: p.slice(1) }, { kind: 'walk', path: [p[2], [32.0715, 34.842]] }]).steps.map(s => s.kind), ['board', 'alight', 'arrive']);
});
