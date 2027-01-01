// Route engine. No DOM and no network here, so the app, the server and the tests share it.
globalThis.Engine = (() => {
  const WHEELS = { scooter: { road: 290, path: 150 }, bike: { road: 220, path: 130 }, ebike: { road: 300, path: 165 } };   // metres per minute, door to door averages; slower on footpaths, where people walk
  const LOCK = .5;                                                         // minutes to lock or fold, but never more than half of what the ride saves
  const WALK = 80, HEADWAY = 7, BUS = 420, CAR = 330, DWELL = 0.1; // metres per minute, minutes
  const SERVICE = { week: [450, 1200], fri: [450, 720] };                                  // 07:30-20:00, 07:30-12:00
  const num = v => typeof v === 'number' && Number.isFinite(v);
  const K = 111320, C = Math.cos(32.07 * Math.PI / 180);
  const dist = (a, b) => Math.hypot((a.lat - b.lat) * K, (a.lon - b.lon) * K * C);

  /* ---------- source JSON -> model (stop id = the number on the sign) ---------- */
  function normalize({ stations, live, messages }) {
    if (!Array.isArray(stations?.stations) || !Array.isArray(live?.shuttles) || typeof live.arrivals !== 'object' || !live.arrivals) throw new Error('Unexpected source format');
    const iso = s => num(s) ? new Date(s * 1000).toISOString() : null;
    const list = stations.stations.filter(s => num(s.id) && num(s.lat) && num(s.lon) && num(s.routeOrder));
    if (!list.length) throw new Error('Source returned no stops');
    const number = new Map(list.map(s => [s.id, s.routeOrder]));
    const stops = list.sort((a, b) => a.routeOrder - b.routeOrder).map(s => {
      const arrivals = (live.arrivals[s.id] ?? []).filter(a => num(a.minutes)).map(a => ({ minutes: a.minutes, kind: { estimated: 'estimated', schedule: 'scheduled' }[a.basis] ?? 'unknown', shuttle: a.shuttleName ?? null })).sort((a, b) => a.minutes - b.minutes);
      const description = s.description?.trim() || null;
      return { id: s.routeOrder, sourceId: s.id, name: s.name, description, lat: s.lat, lon: s.lon, dropOffOnly: /הורדה בלבד/.test(description ?? ''), next: arrivals[0] ?? null, arrivals };
    });
    const vehicles = live.shuttles.filter(v => num(v.position?.lat) && num(v.position?.lon)).map(v => ({ id: v.id, name: v.name, state: v.state, lat: v.position.lat, lon: v.position.lon, heading: v.position.heading ?? null, speedKmh: v.position.speedKmh ?? null, positionAt: iso(v.position.at), nextStop: number.get(v.nextStationId) ?? null }));
    return { sourceAt: iso(live.now), serviceActive: live.serviceActive !== false, stops, vehicles, messages: (messages?.messages ?? []).filter(m => m.active).map(({ id, title, body }) => ({ id, title, body })) };
  }

  /* ---------- time in Israel ---------- */
  function israel(date = new Date()) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jerusalem', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date).map(x => [x.type, x.value]));
    return { dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), min: +p.hour * 60 + +p.minute };
  }
  /* ---------- car parks: the operator's counters -> free spaces ---------- */
  const PARKING_URL = 'https://webcounter.ipi.co.il:8080/api/Facility/GetFacilityCounters/34FC30E8-2357-4AEA-8B7A-D399713245E4', OLD = 20 * 60000;
  /** counterValue is the number of free spaces: the operator's own levels call it "free" from 8 up and "full" at 1. It can drift above the capacity, so it is capped. */
  function parking(list, now = new Date()) {
    if (!Array.isArray(list)) throw new Error('Unexpected parking format');
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }).formatToParts(now).map(x => [x.type, +x.value]));
    const wall = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);          // the source gives Israeli clock time without a zone
    const out = list.filter(x => x?.carPark?.active !== false && x?.counter && x.carPark?.carParkName).map(({ carPark: a, counter: c }) => {
      const at = Date.parse(String(c.counterTime).replace(/(\.\d+)?Z?$/, 'Z')), age = wall - at, known = num(c.counterValue), cap = num(c.counterMax) && c.counterMax > 0 ? c.counterMax : null;
      const free = known ? Math.max(0, cap ? Math.min(cap, c.counterValue) : c.counterValue) : null;
      return { id: String(a.carPark_IPI_ID), name: a.carParkDisplayName || a.carParkName, free, capacity: cap, status: free == null ? 'unknown' : free <= (c.counterFullLevel ?? 1) ? 'full' : free <= (c.counterFewLevel ?? 7) ? 'few' : 'free', stale: !num(age) || Math.abs(age) > OLD, updatedAt: num(age) ? new Date(now - age).toISOString() : null, rawValue: c.counterValue ?? null };
    });
    if (!out.length) throw new Error('Source returned no car parks');
    return out;
  }
  const gateOpen = (g, t) => {
    if (!g.foot) return false;
    const h = t.dow === 5 ? g.fri : g.week;
    if (h === 'all') return true;
    return t.dow !== 6 && !!h && t.min >= h[0] && t.min < h[1]; // Saturday: only gates that are always open
  };
  const shuttleRuns = t => { const h = t.dow === 6 ? null : t.dow === 5 ? SERVICE.fri : SERVICE.week; return !!h && t.min >= h[0] && t.min < h[1]; };

  /* ---------- graph ---------- */
  let G;
  function graph() {
    if (G) return G;
    const nodes = CAMPUS.nodes.map(([lat, lon]) => ({ lat, lon })), adj = nodes.map(() => []);
    const edges = CAMPUS.edges.map(([a, b, kind]) => ({ a, b, kind, len: dist(nodes[a], nodes[b]) }));
    for (const e of edges) { adj[e.a].push([e.b, e]); adj[e.b].push([e.a, e]); }
    return G = { nodes, edges, adj };
  }
  const cost = (e, mode, o) => {
    if (mode === 'bus') return e.kind === 2 ? e.len / BUS : Infinity;
    if (mode === 'car') return e.kind === 2 ? e.len / CAR : Infinity;
    if (e.kind === 1 && (o.noSteps || WHEELS[mode])) return Infinity;
    if (WHEELS[mode]) return e.len / (e.kind === 2 ? WHEELS[mode].road : WHEELS[mode].path);
    return e.len * (e.kind === 1 ? 1.5 : 1) / (WALK * (o.pace ?? 1));
  };
  /** Nearest edges to a point, with the closest point on each. */
  function snap(p, mode, o, blocked) {
    const { nodes, edges } = graph(), out = [];
    for (const e of edges) {
      if (cost(e, mode, o) === Infinity) continue;
      const a = nodes[e.a], b = nodes[e.b], ax = (a.lon - p.lon) * K * C, ay = (a.lat - p.lat) * K, dx = (b.lon - a.lon) * K * C, dy = (b.lat - a.lat) * K;
      const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
      out.push({ e, t, d: Math.hypot(ax + t * dx, ay + t * dy), lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t });
    }
    out.sort((x, y) => x.d - y.d);
    return out.filter(x => x.d <= out[0].d + 12).slice(0, 6);
  }
  /** How far a place is from the nearest path on campus, in metres. */
  const offPath = p => snap(p, 'walk', {})[0].d;
  /** Shortest path in minutes; null if none. A place outside is reached through the best open gate, with the outer part estimated. */
  function route(from, to, mode = 'walk', o = {}) {
    if (mode === 'bus' || mode === 'car') return inside(from, to, mode, o);
    const far = [from, to].map(p => !CAMPUS.buildings.includes(p) && offPath(p) > 45);
    if (!far[0] && !far[1]) return inside(from, to, mode, o);
    const gates = CAMPUS.gates.filter(g => gateOpen(g, o.at ?? israel())), out = (p, g) => dist(p, g) * 1.35, speed = WHEELS[mode] ? WHEELS[mode].road * .75 : WALK * (o.pace ?? 1);
    if (far[0] && far[1]) { const m = dist(from, to) * 1.35; return { min: m / speed, meters: Math.round(m), path: [[from.lat, from.lon], [to.lat, to.lon]], outside: Math.round(m) }; }
    let best = null; const p = far[0] ? from : to;
    for (const g of gates) { const r = far[0] ? inside(g, to, mode, o) : inside(from, g, mode, o), m = out(p, g); if (!r) continue; const min = r.min + m / speed; if (!best || min < best.min) best = { min, meters: Math.round(r.meters + m), path: far[0] ? [[p.lat, p.lon], ...r.path] : [...r.path, [p.lat, p.lon]], outside: Math.round(m), gate: g }; }
    return best;
  }
  function inside(from, to, mode = 'walk', o = {}) {
    const { nodes, adj } = graph(), blocked = new Set();
    if (mode !== 'car') for (const g of CAMPUS.gates) if (mode === 'bus' || !gateOpen(g, o.at ?? israel())) for (const n of g.nodes) blocked.add(n);
    const A = snap(from, mode, o), Z = snap(to, mode, o);
    if (!A.length || !Z.length) return null;
    const off = d => mode === 'bus' ? 0 : mode === 'car' ? d * 1.2 / 160 : d * 1.2 / (WHEELS[mode]?.path ?? WALK * (o.pace ?? 1));
    const D = new Float64Array(nodes.length).fill(Infinity), prev = new Int32Array(nodes.length).fill(-1), start = [], done = new Uint8Array(nodes.length);
    let best = { min: Infinity };
    for (const s of A) {
      const c = cost(s.e, mode, o);
      for (const [n, f] of [[s.e.a, s.t], [s.e.b, 1 - s.t]]) { const v = off(s.d) + c * f; if (!blocked.has(n) && v < D[n]) { D[n] = v; start[n] = s; } }
      for (const z of Z) if (z.e === s.e) { const v = off(s.d) + off(z.d) + c * Math.abs(s.t - z.t); if (v < best.min) best = { min: v, pts: [s, z] }; }
    }
    for (;;) {
      let u = -1; for (let i = 0; i < D.length; i++) if (!done[i] && D[i] < Infinity && (u < 0 || D[i] < D[u])) u = i;
      if (u < 0 || D[u] >= best.min) break;
      done[u] = 1;
      for (const [v, e] of adj[u]) { const d = D[u] + cost(e, mode, o); if (!blocked.has(v) && d < D[v]) { D[v] = d; prev[v] = u; start[v] = null; } }
      for (const z of Z) for (const [n, f] of [[z.e.a, z.t], [z.e.b, 1 - z.t]]) if (n === u) { const v = D[u] + cost(z.e, mode, o) * f + off(z.d); if (v < best.min) best = { min: v, end: u, z }; }
    }
    if (best.min === Infinity) return null;
    let pts = best.pts;
    if (!pts) { pts = [best.z]; let n = best.end; for (;;) { pts.unshift(nodes[n]); if (prev[n] < 0 || start[n]) { pts.unshift(start[n]); break; } n = prev[n]; } }
    const path = [from, ...pts, to].map(p => [p.lat, p.lon]);
    let meters = 0; for (let i = 1; i < path.length; i++) meters += dist({ lat: path[i - 1][0], lon: path[i - 1][1] }, { lat: path[i][0], lon: path[i][1] });
    return { min: best.min, meters: Math.round(meters), path };
  }

  /* ---------- shuttle ---------- */
  const rideCache = new Map();
  function ride(stops, i, j) {
    let min = 0, path = [];
    for (let k = i; k < j; k++) {
      const a = stops[k], b = stops[k + 1], key = `${a.lat},${a.lon},${b.lat},${b.lon}`;
      if (!rideCache.has(key)) rideCache.set(key, route(a, b, 'bus') ?? { min: dist(a, b) * 1.3 / BUS, path: [[a.lat, a.lon], [b.lat, b.lon]] });
      const r = rideCache.get(key); min += r.min + DWELL; path = path.concat(r.path);
    }
    return { min, path };
  }
  /** The first shuttle that can be caught, `walk` minutes from now. */
  function catchShuttle(stop, walk, age) {
    const list = (stop.arrivals ?? []).map(a => ({ ...a, minutes: a.minutes - age })).filter(a => a.minutes >= -0.5);
    const hit = list.find(a => a.minutes >= walk);
    if (hit) return { at: hit.minutes, live: hit.kind === 'estimated', shuttle: hit.shuttle };
    if (!list.length) return { at: walk + HEADWAY, live: false, shuttle: null };
    let at = list.at(-1).minutes; while (at < walk) at += HEADWAY;
    return { at, live: false, shuttle: null };
  }
  function shuttlePlan(from, to, o) {
    const live = o.live, stops = live?.stops ?? CAMPUS.stops, planned = !!o.planned;
    if (!shuttleRuns(o.at) || (live && !planned && !live.serviceActive)) return null;
    const byDist = p => [...stops.keys()].sort((a, b) => dist(stops[a], p) - dist(stops[b], p));
    const on = byDist(from).filter(i => !stops[i].dropOffOnly).slice(0, 6).map(i => [i, route(from, stops[i], 'walk', o)]).filter(x => x[1]);
    const offs = byDist(to).slice(0, 6).map(j => [j, route(stops[j], to, 'walk', o)]).filter(x => x[1]);
    let best = null;
    for (const [i, w1] of on) for (const [j, w2] of offs) {
      if (j <= i) continue;                                  // nobody rides past the last stop
      const c = live && !planned ? catchShuttle(stops[i], w1.min, o.age ?? 0) : { at: w1.min + HEADWAY, live: false, shuttle: null };
      const r = ride(stops, i, j), same = c.live && c.shuttle && stops[j].arrivals?.find(a => a.shuttle === c.shuttle && a.kind === 'estimated' && a.minutes - (o.age ?? 0) > c.at);
      const rideMin = same ? same.minutes - (o.age ?? 0) - c.at : r.min, total = c.at + rideMin + w2.min;
      if (!best || total < best.total) best = { mode: 'shuttle', total, live: c.live, shuttle: c.shuttle, board: stops[i], alight: stops[j], legs: [
        { kind: 'walk', min: w1.min, meters: w1.meters, path: w1.path }, { kind: 'wait', min: c.at - w1.min },
        { kind: 'ride', min: rideMin, path: r.path, count: j - i }, { kind: 'walk', min: w2.min, meters: w2.meters, path: w2.path }] };
    }
    return best;
  }
  /** All ways to get there, fastest first. */
  function plan(from, to, o = {}) {
    o = { at: israel(), ...o };
    const out = [], w = route(from, to, 'walk', o), s = shuttlePlan(from, to, o);
    if (w) out.push({ mode: 'walk', total: w.min, outside: w.outside, legs: [{ kind: 'walk', min: w.min, meters: w.meters, path: w.path }] });
    const push = route(from, to, 'walk', { ...o, noSteps: true });           // a bike can always be pushed along, so riding is never slower than walking the same way
    for (const k in WHEELS) { const b = route(from, to, k, o); if (!b) continue; const lock = push ? Math.min(LOCK, Math.max(0, push.min - b.min) / 2) : LOCK, min = Math.min(b.min + lock, push?.min ?? Infinity); out.push({ mode: k, total: min, outside: b.outside, legs: [{ kind: k, min, meters: b.meters, path: b.path }] }); }
    if (s && s.legs[2].count) out.push(s);
    return out.sort((x, y) => x.total - y.total);
  }
  /**
   * Turn-by-turn guidance for the legs of a plan. Distances are metres from the start along the whole way.
   * Returns { pts: [[lat, lon, metres, kind]], total, steps: [{ at, kind, near }] }; kind: left, right, sharp-left, sharp-right, back, board, alight, arrive.
   */
  function guide(legs, campus) {
    const pts = [], steps = []; let s = 0, before = null;
    for (const l of legs) {
      if (!l.path?.length) continue;
      if (l.kind === 'ride') steps.push({ at: s, kind: 'board' }); else if (before === 'ride') steps.push({ at: s, kind: 'alight' });
      before = l.kind;
      for (const [lat, lon] of l.path) { const p = pts.at(-1), d = p ? dist({ lat: p[0], lon: p[1] }, { lat, lon }) : 0; if (p && d < .5) continue; s += d; pts.push([lat, lon, s, l.kind]); }
    }
    const turn = (a, b) => ((b - a + 540) % 360) - 180, cands = [];
    for (let i = 1; i < pts.length - 1; i++) {
      const p = pts[i]; if (p[3] === 'ride' || pts[i + 1][3] === 'ride') continue;
      const d = turn(bearing(along(pts, p[2] - 12), p), bearing(p, along(pts, p[2] + 12))); if (Math.abs(d) >= 40) cands.push({ at: p[2], d, p });
    }
    for (let i = 0; i < cands.length;) {                                    // corners a few steps apart are one turn
      let j = i; while (cands[j + 1] && cands[j + 1].at - cands[j].at < 14) j++;
      const c = cands.slice(i, j + 1).sort((a, b) => Math.abs(b.d) - Math.abs(a.d))[0], a = Math.abs(c.d), side = c.d > 0 ? 'right' : 'left'; i = j + 1;
      const near = campus?.buildings.filter(b => !campus.shapes || campus.shapes.buildings.some(s => s.n.includes(b.num))).map(b => ({ b, d: dist(b, { lat: c.p[0], lon: c.p[1] }) })).sort((x, y) => x.d - y.d)[0];
      if (c.at > 4 && s - c.at > 4) steps.push({ at: c.at, kind: a > 150 ? 'back' : a > 110 ? 'sharp-' + side : side, near: near?.d < 45 ? near.b.num : null });
    }
    steps.push({ at: s, kind: 'arrive' });
    return { pts, total: s, steps: steps.sort((a, b) => a.at - b.at) };
  }
  const bearing = (a, b) => (Math.atan2((b[1] - a[1]) * Math.cos(a[0] * Math.PI / 180), b[0] - a[0]) * 180 / Math.PI + 360) % 360;
  /** The point this many metres along the guide's points: [lat, lon, metres, kind, bearing]. */
  function along(pts, s) {
    let i = 1; while (i < pts.length - 1 && pts[i][2] < s) i++;
    const a = pts[i - 1], b = pts[i], k = Math.max(0, Math.min(1, (s - a[2]) / (b[2] - a[2] || 1)));
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, b[3], bearing(a, b)];
  }
  /** The nearest place on the way: { at, off } in metres. Places close to the last known one win, for ways that cross themselves. */
  function locate(pts, p, last = 0) {
    const kx = 111320 * Math.cos(p.lat * Math.PI / 180), ky = 110950; let best = null;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], ax = (a[1] - p.lon) * kx, ay = (a[0] - p.lat) * ky, dx = (b[1] - a[1]) * kx, dy = (b[0] - a[0]) * ky, k = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
      const off = Math.hypot(ax + dx * k, ay + dy * k), at = a[2] + (b[2] - a[2]) * k, cost = off + Math.abs(at - last) * .1; if (!best || cost < best.cost) best = { at, off, cost };
    }
    return best;
  }
  /* ---------- typed coordinates ---------- */
  function tm(lat, lon, lon0, lat0, k0, fe, fn) {                          // transverse Mercator, GRS80/WGS84
    const a = 6378137, f = 1 / 298.257222101, e = f * (2 - f), ep = e / (1 - e), R = Math.PI / 180, p = lat * R, { sin, cos, tan } = Math;
    const M = p => a * ((1 - e / 4 - 3 * e ** 2 / 64 - 5 * e ** 3 / 256) * p - (3 * e / 8 + 3 * e ** 2 / 32 + 45 * e ** 3 / 1024) * sin(2 * p) + (15 * e ** 2 / 256 + 45 * e ** 3 / 1024) * sin(4 * p) - 35 * e ** 3 / 3072 * sin(6 * p));
    const n = a / Math.sqrt(1 - e * sin(p) ** 2), t = tan(p) ** 2, c = ep * cos(p) ** 2, A = (lon - lon0) * R * cos(p);
    return [fe + k0 * n * (A + (1 - t + c) * A ** 3 / 6 + (5 - 18 * t + t * t + 72 * c - 58 * ep) * A ** 5 / 120), fn + k0 * (M(p) - M(lat0 * R) + n * tan(p) * (A * A / 2 + (5 - t + 9 * c + 4 * c * c) * A ** 4 / 24 + (61 - 58 * t + t * t + 600 * c - 330 * ep) * A ** 6 / 720))];
  }
  const GRIDS = { itm: (a, b) => { const r = tm(a, b, 35.2045169444444, 31.7343936111111, 1.0000067, 219529.584, 626907.39); return [r[0] + -66.26, r[1] + -40.8]; }, utm: (a, b) => tm(a, b, 33, 0, .9996, 500000, 0) };   // the datum shift of the Israeli grid is taken as constant; true to a metre around the campus
  function ungrid(grid, e, n) { let lat = 32.07, lon = 34.84; for (let i = 0; i < 12; i++) { const r = GRIDS[grid](lat, lon); lat += (n - r[1]) / 110900; lon += (e - r[0]) / 94400; } return { lat, lon }; }
  /** "32.0690, 34.8440", degrees-minutes-seconds, the Israeli grid (185290 / 663882) or UTM 36. Returns {lat, lon} or null. */
  function parsePoint(text) {
    const s = String(text ?? '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim(), ok = (lat, lon) => lat > 29 && lat < 34 && lon > 33.5 && lon < 36.5 ? { lat: +lat.toFixed(6), lon: +lon.toFixed(6) } : null;
    const dms = [...s.matchAll(/(\d{1,2})\s*°\s*(?:(\d{1,2}(?:\.\d+)?)\s*['׳′’]\s*(?:(\d{1,2}(?:\.\d+)?)\s*(?:["״″”]|'')?)?)?/g)].map(m => +m[1] + (+m[2] || 0) / 60 + (+m[3] || 0) / 3600);
    const n = dms.length === 2 ? dms : /^[^\d]*\d[\d.]*[^\d]+\d[\d.]*[^\d]*$/.test(s) ? s.match(/\d[\d.]*/g).map(Number) : []; if (n.length !== 2 || !n.every(Number.isFinite)) return null;
    const [a, b] = n, lo = Math.min(a, b), hi = Math.max(a, b);
    if (hi < 90) return /[.°]/.test(s) ? ok(a, b) ?? ok(b, a) : null;
    if (lo > 1e5 && lo < 3e5 && hi > 35e4 && hi < 85e4) { const p = ungrid('itm', lo, hi); return ok(p.lat, p.lon); }
    if (lo > 6e5 && lo < 8e5 && hi > 32e5 && hi < 38e5) { const p = ungrid('utm', lo, hi); return ok(p.lat, p.lon); }
    return null;
  }
  /** Turns an OSRM route into the same kind of guide: { pts: [[lat, lon, metres, street]], total, steps: [{ at, kind, side, sharp, slight, name, dest, exit, min }] }. */
  function driveGuide(r) {
    const pts = [], steps = [], roads = new Map(), parts = r.legs.flatMap(l => l.steps); let s = 0, min = 0; const long = new Map(); for (const p of parts) { const n = p.name ? String(p.name).split(/[;,:]/)[0].trim() : /^\d/.test(p.ref ?? '') ? 'כביש ' + String(p.ref).split(/[;,]/)[0].trim() : ''; if (n) long.set(n, (long.get(n) ?? 0) + p.distance); } const via = [...long].sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0]);
    for (const p of parts) {
      const m = p.maneuver, mod = m.modifier ?? '', side = /left/.test(mod) ? 'left' : /right/.test(mod) ? 'right' : null, clean = t => t ? String(t).split(/[;,:]/)[0].trim() : '', name = clean(p.name) || clean(p.ref), dest = p.destinations ? String(p.destinations).split(':').pop().split(',').slice(0, 2).map(s => s.trim()).join(', ') : '';
      const t = m.type, kind = t === 'arrive' ? p === parts.at(-1) ? 'arrive' : null : t === 'depart' || t === 'new name' || t === 'notification' || /^exit (roundabout|rotary)$/.test(t) ? null : t === 'roundabout' || t === 'rotary' ? 'round' : t === 'merge' ? 'merge' : t === 'off ramp' ? side ? 'exit' : null : t === 'fork' ? side ? 'keep' : null : mod === 'uturn' ? 'back' : side && !(t === 'continue' && /slight/.test(mod)) ? 'turn' : null;
      if (kind) steps.push({ at: s, kind, side, sharp: /sharp/.test(mod), slight: /slight/.test(mod), name, dest, exit: m.exit ?? 1 });
      for (const n of String(p.ref ?? '').split(/[;,]/).map(x => x.trim()).filter(x => /^\d{1,4}$/.test(x))) roads.set(n, [...(roads.get(n) ?? []), [s, s + p.distance]]);
      for (const [lat, lon] of unpack(p.geometry)) { const q = pts.at(-1), d = q ? dist({ lat: q[0], lon: q[1] }, { lat, lon }) : 0; if (q && d < .5) continue; s += d; pts.push([lat, lon, s, name, min]); }
      min += p.duration / 60; if (pts.length) pts.at(-1)[4] = min;
    }
    return { pts, total: s, min, steps, roads, via };
  }
  /** Minutes of driving left from this many metres along, without traffic. */
  const driveLeft = (g, s) => { let i = 1; while (i < g.pts.length - 1 && g.pts[i][2] < s) i++; let j = i; while (j < g.pts.length - 1 && g.pts[j][4] === g.pts[i - 1][4]) j++; const a = g.pts[i - 1], b = g.pts[j]; return Math.max(0, g.min - (a[4] + (b[4] - a[4]) * Math.max(0, Math.min(1, (s - a[2]) / (b[2] - a[2] || 1))))); };
  function unpack(t, k10 = 1e5) { const out = []; let i = 0, lat = 0, lon = 0; const next = () => { let r = 0, k = 0, b; do { b = t.charCodeAt(i++) - 63; r |= (b & 31) << k; k += 5; } while (b >= 32); return r & 1 ? ~(r >> 1) : r >> 1; }; while (i < t.length) { lat += next(); lon += next(); out.push([lat / k10, lon / k10]); } return out; }
  /** An answer of the walking service, from the very spot to the very goal. */
  function footPath(r, from, to) { const w = r.routes?.[0]; if (!w) throw 0; const path = [[from.lat, from.lon], ...unpack(w.geometry), [to.lat, to.lon]]; let meters = 0; path.forEach((p, i) => { if (i) meters += dist({ lat: path[i - 1][0], lon: path[i - 1][1] }, { lat: p[0], lon: p[1] }); }); return { path, meters: Math.round(meters) }; }
  /** The drive goes on inside the campus: through the gate and over the campus roads to an internal car park. */
  function driveInside(g, leg, gate) {
    const pts = g.pts.map(p => [...p]), steps = g.steps.filter(t => t.kind !== 'arrive'); let s = g.total, min = g.min; steps.push({ at: s, kind: 'gate', side: null, exit: gate, name: '', dest: '' });
    const rate = leg.min / Math.max(1, leg.meters); for (const [lat, lon] of leg.path) { const q = pts.at(-1), d = dist({ lat: q[0], lon: q[1] }, { lat, lon }); if (d < .5) continue; s += d; min += d * rate; pts.push([lat, lon, s, '', min]); }
    steps.push({ at: s, kind: 'arrive', side: null, name: '', dest: '', exit: 1 }); return { ...g, pts, steps, total: s, min };
  }
  /** Two places to drive through instead of a blocked road: to either side of the middle of the blocked part. */
  function detours(g, road, away = 2500) {
    const part = g.roads.get(road)?.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0]; if (!part) return [];
    const [lat, lon, , , turn] = (() => { const p = along(g.pts, (part[0] + part[1]) / 2); return [p[0], p[1], 0, 0, p[4]]; })();
    return [90, -90].map(d => { const a = (turn + d) * Math.PI / 180; return { lat: lat + Math.cos(a) * away / K, lon: lon + Math.sin(a) * away / K / C }; });
  }
  /* ---------- public transport: an answer of the Transitous planner -> ways to a building ---------- */
  /**
   * For every ride the best place to get off is worked out here, from all the stops it still passes, with the campus gates that are open then.
   * o: { at: {dow, min} at arrival, by: latest arrival as ms or null, pace, noSteps }. Times are ms.
   */
  function transit(r, to, o = {}) {
    const ms = t => Date.parse(t), foot = l => l.mode === 'WALK', place = p => ({ name: p.name, code: p.stopCode ?? '', lat: p.lat, lon: p.lon }), line = l => unpack(l.legGeometry?.points ?? '', 10 ** (l.legGeometry?.precision ?? 7));
    const out = [], seen = new Set();
    for (const it of r.itineraries ?? []) {
      let last = it.legs.length - 1; while (last >= 0 && foot(it.legs[last])) last--; if (last < 0) continue; const end = it.legs[last]; if (it.legs.some(l => l.cancelled)) continue;
      let best = null; for (const q of [...(end.intermediateStops ?? []), end.to]) { if (q.dropoffType === 'NOT_ALLOWED' || q.cancelled || dist(q, to) > 2500) continue; const t = ms(q.arrival ?? q.departure ?? end.endTime), w = route(q, to, 'walk', { ...o, at: israel(new Date(t)) }); if (w && (!best || t + w.min * 6e4 < best.t + best.w.min * 6e4 - 3e4)) best = { q, w, t }; }
      if (!best) continue;
      const legs = it.legs.slice(0, last + 1).map(l => { const pts = line(l); return foot(l) ? { kind: 'walk', min: (ms(l.endTime) - ms(l.startTime)) / 6e4, meters: Math.round(l.distance ?? 0), path: pts, to: place(l.to) } : { kind: 'transit', mode: l.mode, line: l.routeShortName || l.displayName || '', sign: (l.headsign ?? '').replace(/_/g, ', '), agency: l.agencyName ?? '', live: !!l.realTime, from: place(l.from), to: place(l.to), start: ms(l.startTime), end: ms(l.endTime), min: (ms(l.endTime) - ms(l.startTime)) / 6e4, stops: (l.intermediateStops?.length ?? 0) + 1, path: pts, notes: (l.alerts ?? []).map(a => a.headerText || a.descriptionText).filter(Boolean) }; }).filter(l => l.kind !== 'walk' || l.min >= .5);
      const ride = legs.at(-1); if (best.q !== end.to) { const at = (end.intermediateStops ?? []).indexOf(best.q); let n = 0, d = Infinity; ride.path.forEach(([lat, lon], i) => { const e = dist({ lat, lon }, best.q); if (e < d) { d = e; n = i; } }); ride.path = ride.path.slice(0, n + 1); Object.assign(ride, { to: place(best.q), end: best.t, min: (best.t - ride.start) / 6e4, stops: at + 1 }); }
      legs.push({ kind: 'walk', min: best.w.min, meters: best.w.meters, path: best.w.path, final: true });
      const rides = legs.filter(l => l.kind === 'transit'), start = ms(it.startTime), finish = best.t + best.w.min * 6e4, id = rides.map(l => l.line + '@' + l.start).join(); if (seen.has(id)) continue; seen.add(id);
      out.push({ mode: 'transit', start, finish, total: (finish - start) / 6e4, lines: rides.map(l => l.line), legs });
    }
    const ok = o.by ? out.filter(x => x.finish <= o.by) : []; return ok.length ? ok.sort((a, b) => b.start - a.start || a.total - b.total) : out.sort((a, b) => a.finish - b.finish || b.start - a.start);
  }
  /* ---------- news flashes about the roads ---------- */
  const NEAR = /בר[- ]אילן|גבעת שמואל|רמת גן|קרי?ית אונו|בני ברק|פתח תקוו?ה|גהה|גוש דן|אם המושבות|אלוף שדה|תל השומר/;
  /** Blocked roads, demonstrations and jams in the last hours, out of an RSS feed of news flashes. Returns [{ title, link, at, kind, roads, near }]. */
  function roadNews(xml, now = Date.now(), hours = 6) {
    const clean = t => String(t ?? '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]*>/g, ' ').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&lt;|&gt;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(), pick = (x, k) => clean(x.match(new RegExp(`<${k}[^>]*>([\\s\\S]*?)</${k}>`))?.[1]);
    return [...String(xml).matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/g)].map(m => { const title = pick(m[1], 'title'), body = title + ' ' + pick(m[1], 'description'), link = pick(m[1], 'link'), at = Date.parse(pick(m[1], 'pubDate'));
      const road = /כביש|כבישים|מחלף|צומת|צמתים|נתיב|איילון|ציר(?:ים)? (?:ה)?תנועה|התנועה|לתנועה|רחוב|גשר/.test(body), open = /(?:נפתח|נפתחו|נפתחה)(?: מחדש)? (?:לתנועה|הכביש|הצומת)|הכביש נפתח|החסימה הוסרה|החסימות הוסרו|נפתח לתנועה/.test(body), block = /חסימ|חוסמ|חסמ|חסו[מם]|ייחסמ|נחסמ|ייסגר|נסגר|סגור(?:ים|ה)? לתנועה|סגירת/.test(body), demo = /הפגנ|מפגינ|מחאה|מחאת|עצרת|תהלוכ|צעד[הת]/.test(body), jam = /עומס(?:י|ים)?(?: ה?תנועה| כבד)|פקק/.test(body);
      if (!road || open || !(block || demo || jam) || !(at > now - hours * 36e5 && at < now + 6e5)) return null;
      const roads = [...new Set([...body.matchAll(/כבי(?:ש|שים) (\d{1,4}(?:(?:, ?| ו-?)\d{1,4})*)/g)].flatMap(x => x[1].match(/\d+/g)))]; if (/איילון/.test(body) && !roads.includes('20')) roads.push('20');
      return { title, link: /^https:\/\//.test(link) ? link : '', at, kind: block ? 'block' : demo ? 'demo' : 'jam', roads, near: NEAR.test(body) }; }).filter(Boolean).sort((a, b) => b.at - a.at);
  }
  /** Minutes of the week at which cars may enter; the gates differ from those for people. */
  const carGateOpen = (g, t) => { const h = t.dow === 6 ? null : t.dow === 5 ? g.fri : g.week; return h === 'all' || !!h && t.min >= h[0] && t.min < h[1]; };
  /**
   * Street names and house numbers out of one vector map tile (Mapbox Vector Tile, Shortbread schema) of OpenStreetMap.
   * Returns { streets: [{ name, en, kind, path: [[lat, lon], ...] }], houses: [{ num, lat, lon }] }.
   */
  function names(buffer, z, x, y) {
    const B = new Uint8Array(buffer), text = new TextDecoder(), out = { streets: [], houses: [] };
    const reader = (i, end) => ({
      more: () => i < end, skip(t) { if (t === 0) this.int(); else if (t === 1) i += 8; else if (t === 2) i += this.int(); else if (t === 5) i += 4; else throw Error('tile'); },
      int() { let v = 0, m = 1, b; do { if (i >= end) throw Error('tile'); b = B[i++]; v += (b & 127) * m; m *= 128; } while (b > 127); return v; },
      part() { const n = this.int(), a = i; i += n; if (i > end) throw Error('tile'); return [a, i]; } });
    const each = (span, f) => { const r = reader(...span); while (r.more()) { const k = r.int(); if (f(k >> 3, r, k & 7) === undefined) r.skip(k & 7); } }, str = span => text.decode(B.subarray(...span));
    const n = 2 ** z, place = (px, py, size) => [Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + py / size) / n))) * 180 / Math.PI, (x + px / size) / n * 360 - 180];
    each([0, B.length], (id, r) => {
      if (id !== 3) return; const span = r.part(); let layer = '', size = 4096; const keys = [], values = [], features = [];
      each(span, (id, r) => { if (id === 1) layer = str(r.part()); else if (id === 2) features.push(r.part()); else if (id === 3) keys.push(str(r.part())); else if (id === 5) size = r.int(); else if (id === 4) { let v = null; each(r.part(), (id, r, t) => { if (id === 1) v = str(r.part()); else if ((id === 4 || id === 5) && t === 0) v = r.int(); else return; return 1; }); values.push(v); } else return; return 1; });
      if (layer !== 'street_labels' && layer !== 'addresses') return 1;
      for (const f of features) {
        const tags = {}, lines = []; let geo = null; each(f, (id, r) => { if (id === 2) { const t = reader(...r.part()); while (t.more()) { const k = keys[t.int()]; tags[k] = values[t.int()]; } } else if (id === 4) geo = r.part(); else return; return 1; }); if (!geo) continue;
        const g = reader(...geo), turn = v => v % 2 ? -(v + 1) / 2 : v / 2; let cx = 0, cy = 0; while (g.more()) { const c = g.int(), what = c & 7; for (let k = c >> 3; k > 0 && what < 3; k--) { cx += turn(g.int()); cy += turn(g.int()); if (what === 1) lines.push([]); lines.at(-1)?.push([cx, cy]); } }
        if (layer === 'addresses') { const [q] = lines[0] ?? []; if (tags.housenumber && q && q[0] >= 0 && q[1] >= 0 && q[0] < size && q[1] < size) { const [lat, lon] = place(...q, size); out.houses.push({ num: String(tags.housenumber), lat, lon }); } }
        else if (tags.name) for (const l of lines) if (l.length > 1) out.streets.push({ name: tags.name, en: tags.name_en || '', kind: tags.kind ?? '', path: l.map(q => place(...q, size)) });
      }
      return 1;
    });
    return out;
  }
  return { names, footPath, transit, roadNews, carGateOpen, driveInside, detours, driveGuide, driveLeft, guide, along, locate, parsePoint, offPath, normalize, parking, PARKING_URL, israel, gateOpen, shuttleRuns, route, plan, dist, graph, HEADWAY };
})();
