import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync } from 'node:fs'; import '../public/campus.js'; import '../public/engine.js';
const E = globalThis.Engine, C = globalThis.CAMPUS, sun = { dow: 0, min: 550 }, b504 = C.buildings.find(b => b.num === '504'), at = code => C.around.bus.find(s => s.code === code);
test('riding is never slower than walking, and an e-bike never slower than a bike', () => {
  const P = [...C.buildings, ...C.parking, ...C.around.bus]; for (let i = 0; i < 60; i++) { const a = P[i * 37 % P.length], b = P[(i * 53 + 11) % P.length]; if (a === b) continue;
    const o = E.plan(a, b, { at: sun, noSteps: true }), m = k => o.find(x => x.mode === k)?.total, w = m('walk'); if (w == null) continue; for (const k of ['scooter', 'bike', 'ebike']) assert.ok(m(k) <= w + 1e-9, `${k} ${a.id} ${b.id}`); assert.ok(m('ebike') <= m('bike') + 1e-9); }
  const o = E.plan(at('32908'), C.parking[1], { at: sun, noSteps: true }); assert.ok(o.find(x => x.mode === 'scooter').total < o.find(x => x.mode === 'walk').total - 1);   // the trip in the user's picture
});
test('stops on both sides of a road stay apart', () => {
  assert.equal(C.around.bus.length, 30); assert.equal(new Set(C.around.bus.map(s => s.code)).size, 30);
  for (const [a, b] of [['21258', '21627'], ['30530', '38128'], ['32907', '32941'], ['32908', '32940'], ['36499', '36500'], ['36534', '38630']]) { assert.equal(at(a).name, at(b).name); assert.ok(E.dist(at(a), at(b)) > 8); }
});
const T = m => new Date(Date.UTC(2027, 0, 3, 6, m)).toISOString(), stop = (code, m) => { const s = at(code); return { name: s.name, stopCode: code, lat: s.lat, lon: s.lon, arrival: T(m), departure: T(m) }; };
const trip = (line, m, stops) => ({ startTime: T(m - 5), endTime: T(m + 40), legs: [
  { mode: 'WALK', startTime: T(m - 5), endTime: T(m), distance: 300, from: { name: 'START' }, to: { name: 'x', lat: 32.06, lon: 34.78 }, legGeometry: { points: '', precision: 7 } },
  { mode: 'BUS', routeShortName: line, headsign: 'אונו_מרכז', startTime: T(m), endTime: T(m + 30), from: { name: 'x', stopCode: '1', lat: 32.06, lon: 34.78 }, to: stop(stops.at(-1), m + 30), intermediateStops: stops.slice(0, -1).map((c, i) => stop(c, m + 20 + i)), legGeometry: { points: '', precision: 7 } },
  { mode: 'WALK', startTime: T(m + 30), endTime: T(m + 40), distance: 800, from: {}, to: {}, legGeometry: { points: '', precision: 7 } }] });
test('public transport: the best stop to get off for the building, and the last trip that is in time', () => {
  const r = { itineraries: [trip('64', 0, ['30530', '32906', '32943', '32942', '32941']), trip('64', 10, ['30530', '32906', '32943', '32942', '32941']), trip('8', 30, ['32567'])] };
  const l = E.transit(r, b504, { at: sun, by: Date.parse(T(45)) }); assert.equal(l[0].lines[0], '64'); assert.equal(l[0].start, Date.parse(T(5)));
  const ride = l[0].legs.find(x => x.kind === 'transit'), walk = l[0].legs.at(-1); assert.ok(walk.final && walk.path.length > 2); assert.ok(l[0].finish <= Date.parse(T(45)));
  for (const c of ['30530', '32941']) { const w = E.route(at(c), b504, 'walk', { at: sun }); assert.ok(walk.min <= w.min + 5); } assert.ok(ride.to.code && ride.to.code !== '30530'); assert.equal(ride.sign, 'אונו, מרכז');
  assert.deepEqual(E.transit({ itineraries: [] }, b504, { at: sun }), []); assert.equal(E.transit(r, b504, { at: sun, by: Date.parse(T(1)) })[0].start, Date.parse(T(-5)));   // none in time: the earliest to arrive
});
test('internal car parks are reached through the car gates', () => {
  for (const d of C.around.drive) { const g = C.gates.find(g => g.num === d.num); for (const lot of C.around.inner) { const r = E.route(g, lot, 'car', { at: sun }); assert.ok(r && r.min < 8, d.num + lot.id); const e = E.driveInside({ pts: [[32.06, 34.84, 0, '', 0], [g.lat, g.lon, 900, '', 2]], total: 900, min: 2, steps: [{ at: 900, kind: 'arrive' }] }, r, d.num); assert.deepEqual(e.steps.map(s => s.kind), ['gate', 'arrive']); assert.ok(Math.abs(e.min - 2 - r.min) < .3); } }
  const g = n => C.around.drive.find(d => d.num === n); assert.equal(E.carGateOpen(g('1'), { dow: 6, min: 600 }), false); assert.equal(E.carGateOpen(g('20'), { dow: 1, min: 900 }), false); assert.equal(E.carGateOpen(g('10'), { dow: 1, min: 1400 }), true);
});
test('news flashes: only the roads, with their numbers', () => {
  const now = Date.parse('2027-01-03T08:00:00Z'), it = (t, d = '', m = 20) => `<item><title><![CDATA[${t}]]></title><link>https://x.co.il/1</link><pubDate>${new Date(now - m * 6e4).toUTCString()}</pubDate><description><![CDATA[<p>${d}</p>]]></description></item>`;
  const l = E.roadNews('<rss>' + [it('מפגינים חסמו את כביש 4 סמוך למחלף גבעת שמואל'), it('כוחות עצרו חשודים בשומרון'), it('כביש 1 נפתח לתנועה', 'לאחר החסימה'), it('עומסי תנועה כבדים בכבישים 5 ו-40'), it('חסימת כביש 6', '', 900), it('רוכב קורקינט נפצע קשה ברחוב מזא"ה'), it('מחאה: איילון צפון חסום')].join('') + '</rss>', now);
  assert.deepEqual(l.map(n => [n.kind, n.roads, n.near]), [['block', ['4'], true], ['jam', ['5', '40'], false], ['block', ['20'], false]]); assert.deepEqual(E.roadNews('nonsense'), []);
});
test('a detour leaves the blocked road', () => { const g = { pts: [[32, 34.8, 0, '', 0], [32.1, 34.8, 11100, '', 9]], roads: new Map([['4', [[2000, 9000]]]]) }, d = E.detours(g, '4'); assert.equal(d.length, 2); assert.ok(d.every(p => Math.abs(E.dist(p, { lat: 32.0495, lon: 34.8 }) - 2500) < 120)); assert.deepEqual(E.detours(g, '9'), []); });
for (const l of ['he', 'en', 'ar', 'am']) test('recorded voice: ' + l, async () => {
  const at = f => new URL(`../public/voice-${l}.${f}`, import.meta.url); assert.ok(existsSync(at('bin'))); const i = JSON.parse(readFileSync(at('json'), 'utf8')), b = readFileSync(at('bin'));
  await import('../public/i18n.js'); const V = (s, ...a) => globalThis.I18N.translate(l, s, a); for (const [k, [o, n]] of Object.entries(i)) assert.ok(n > 300 && b.subarray(o, o + 4).toString() === 'OggS' && o + n <= b.length, k);
  const parts = t => t.split(/[.,،፣።]+(?:\s+|$)/).map(x => x.trim()).filter(Boolean); for (const t of [V`לפנות ימינה`, V`לפנות שמאלה`, V`בעוד ${100} מטרים`, V`בעוד ${1.5} קילומטרים`, V`בכיכר, יציאה ${2}`, V`הגעת ליעד.`, V`החניון מלא.`, V`לנסוע לחניון`, V`בניין ${504}`, V`ליד בניין ${401}`, V`להיכנס לקמפוס בשער ${10}`, V`שימו לב, דיווח על חסימה או עומס בדרך.`, V`סטית מהמסלול.`, V`להשתלב בתנועה`, V`לחזור לאחור`]) for (const p of parts(t)) assert.ok(i[p], p);
});
test('walking outside: the path of the service, from the very spot to the very goal', () => {
  const a = { lat: 32.1, lon: 34.799 }, b = { lat: 32.103, lon: 34.8006 }, f = E.footPath({ routes: [{ geometry: 'ap|bEstksEAAICMEGEECGGAAEIIMCICIIAIAo@SWEWDG@AKGBCMB?@HqAZc@JA@C@aAe@QEuAb@]iBl@qCeAe@q@V' }] }, a, b);   // a real answer
  assert.deepEqual(f.path[0], [a.lat, a.lon]); assert.deepEqual(f.path.at(-1), [b.lat, b.lon]); assert.ok(f.meters > 480 && f.meters < 600, String(f.meters)); assert.throws(() => E.footPath({ code: 'NoRoute' }, a, b));
});
test('a trip by bus, train and bus keeps its parts in order', () => {
  const t = trip('63א', 0, ['30530']), last = trip('64', 40, ['32906', '32943']); const rail = { mode: 'REGIONAL_RAIL', routeShortName: '', headsign: 'תל אביב', startTime: T(32), endTime: T(38), from: { name: 'נתניה', lat: 32.32, lon: 34.87 }, to: { name: 'תל אביב מרכז', lat: 32.0837, lon: 34.79825 }, intermediateStops: [], legGeometry: { points: '', precision: 6 } };
  const o = E.transit({ itineraries: [{ startTime: T(-5), endTime: T(80), legs: [...t.legs.slice(0, 2), rail, ...last.legs.slice(1)] }] }, b504, { at: sun })[0]; assert.deepEqual(o.legs.filter(l => l.kind === 'transit').map(l => l.mode), ['BUS', 'REGIONAL_RAIL', 'BUS']); assert.ok(o.legs.at(-1).final);
});
test('the web page is the same app, with its files in public/', () => { const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), a = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8'); assert.equal(h.replace('<base href="public/">', '').replace('../manifest', 'manifest'), a); });
