import test from 'node:test'; import assert from 'node:assert/strict'; import http from 'node:http'; import { readFileSync } from 'node:fs'; import { createApp } from '../src/server.js'; import '../public/campus.js';
const E = globalThis.Engine, raw = JSON.parse(readFileSync(new URL('../src/parking.sample.json', import.meta.url))), noon = new Date('2027-01-01T10:15:00Z');   // 12:15 in Israel
const wall = d => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jerusalem', dateStyle: 'short', timeStyle: 'medium' }).format(d).replace(' ', 'T');
test('parking: real sample becomes free spaces', () => {
  const p = E.parking(raw, noon); assert.deepEqual(p.map(x => [x.name, x.free, x.capacity, x.status]), [['וואהל', 591, 608, 'free'], ['יהודית', 229, 229, 'free'], ['מוזיקה', 54, 73, 'free'], ['ספורט', 200, 200, 'free']]);
  assert.equal(p[0].updatedAt, '2027-01-01T10:14:00.000Z'); assert.equal(p[1].rawValue, 251);
  for (const x of p) assert.equal(globalThis.CAMPUS.parking.filter(c => c.name.includes(x.name)).length, 1, x.name);
});
test('parking: full, few, broken and old counts', () => {
  const one = (c, now = noon) => E.parking([{ ...raw[0], counter: { ...raw[0].counter, ...c } }], now)[0];
  assert.deepEqual([one({ counterValue: 1 }).status, one({ counterValue: 7 }).status, one({ counterValue: 8 }).status, one({ counterValue: -3 }).free], ['full', 'few', 'free', 0]);
  assert.equal(one({ counterValue: null }).status, 'unknown'); assert.equal(one({}).stale, false);
  for (const x of [one({}, new Date('2027-01-01T12:10:00Z')), one({ counterTime: null })]) { assert.equal(x.free, 591); assert.equal(x.stale, true); }   // an old count is kept and marked
  assert.equal(one({ counterTime: '2027-07-01T12:14:00.123' }, new Date('2027-07-01T09:15:00Z')).free, 591);   // summer time
  assert.throws(() => E.parking({})); assert.throws(() => E.parking([]));
});
test('parking API: one request a minute, and 503 when it was never read', async t => {
  let calls = 0, up = true; const site = http.createServer((q, r) => { calls++; if (!up) { r.statusCode = 500; return r.end(); } r.end(JSON.stringify(raw.map(x => ({ ...x, counter: { ...x.counter, counterTime: wall(new Date()) } })))); });
  const listen = s => new Promise(r => s.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${s.address().port}`))), url = await listen(site), a = createApp({ parkingUrl: url, url }), b = createApp({ parkingUrl: url, url });
  const A = await listen(a.server), B = await listen(b.server); t.after(() => { for (const s of [site, a.server, b.server]) { s.closeAllConnections(); s.close(); } });
  const rs = await Promise.all([1, 2, 3].map(() => fetch(A + '/api/v1/parking').then(r => r.json()))); assert.equal(rs[2].parking[0].free, 591); assert.equal(calls, 1); assert.ok(!JSON.stringify(rs).includes('carParkLogo'));
  up = false; assert.equal((await fetch(B + '/api/v1/parking')).status, 503);
});
