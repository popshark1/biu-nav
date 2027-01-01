import test from 'node:test'; import assert from 'node:assert/strict'; import http from 'node:http'; import { readFileSync } from 'node:fs';
import { createApp } from '../src/server.js'; import { normalize } from '../src/normalize.js';
const stations = JSON.parse(readFileSync(new URL('../src/stations.sample.json', import.meta.url)));
// Cut from the real /api/live answer of 1 Jan 2027.
const live = () => ({ now: Math.floor(Date.now() / 1000), serviceActive: true, shuttles: [
  { id: 600035142, name: '500-20', state: 'moving', nextStationId: 17, position: { lat: 32.0726933333, lon: 34.8493155555, heading: 106, at: 1798792954, speedKmh: 13 }, track: [] },
  { id: 25607989, name: '500-54', state: 'parked', position: { lat: 32.0727577778, lon: 34.8502244445, heading: 94, at: 1798739206, speedKmh: 0 } }],
  arrivals: { 18: [{ minutes: 7, basis: 'schedule' }], 17: [{ shuttleId: 600035142, shuttleName: '500-20', minutes: 0, basis: 'estimated' }] } });
const messages = { messages: [{ id: 'a', title: { he: 'כותרת' }, body: { he: 'גוף' }, active: true }, { id: 'b', title: {}, body: {}, active: false }] };
const listen = s => new Promise(r => s.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${s.address().port}`)));

test('maps source ids to the numbers on the signs', () => {
  const d = normalize({ stations, live: live(), messages });
  assert.equal(d.stops.length, 17);
  assert.deepEqual([d.stops[0].sourceId, d.stops[0].next], [18, { minutes: 7, kind: 'scheduled', shuttle: null }]);
  assert.deepEqual([d.stops[16].sourceId, d.stops[16].dropOffOnly, d.stops[16].next], [17, true, { minutes: 0, kind: 'estimated', shuttle: '500-20' }]);
  assert.equal(d.stops[5].next, null); assert.equal(d.vehicles[0].nextStop, 16); assert.equal(d.vehicles[1].nextStop, null);
  assert.equal(d.messages.length, 1);
  assert.throws(() => normalize({ stations, live: { error: 1 } }));
});

test('API end to end, and behaviour when the source fails', async t => {
  let down = false; const calls = [];
  const site = http.createServer((q, r) => { calls.push(q.url); if (down) { r.statusCode = 500; return r.end(); } r.end(JSON.stringify({ '/api/stations': stations, '/api/live': live(), '/api/messages': messages }[q.url])); });
  const { server, source } = createApp({ url: await listen(site) }), base = await listen(server) + '/api/v1/';
  t.after(async () => { await source.stop(); server.closeAllConnections(); server.close(); site.closeAllConnections(); site.close(); });
  const get = async p => { const r = await fetch(base + p); return [r.status, await r.json()]; };
  assert.equal((await get('stops'))[0], 503);
  source.start(); await new Promise(r => setTimeout(r, 400));
  assert.equal((await get('health'))[0], 200);
  assert.deepEqual((await get('stops/16/arrivals'))[1].arrivals, [{ minutes: 0, kind: 'estimated', shuttle: '500-20' }]);
  assert.equal((await get('vehicles'))[1].vehicles.length, 2); assert.equal((await get('stops/99'))[0], 404);
  for (let i = 0; i < 30; i++) await get('snapshot');
  assert.ok(calls.length <= 4, 'users do not add load on the source');
  down = true; await new Promise(r => setTimeout(r, 5300));
  const h = (await get('health'))[1]; assert.match(h.error, /500/); assert.equal((await get('stops'))[0], 200);
});
