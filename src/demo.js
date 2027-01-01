// Simulated shuttles on the real stop list (recorded 1 Jan 2027).
import { readFileSync } from 'node:fs';
import { normalize } from './normalize.js';
const stations = JSON.parse(readFileSync(new URL('./stations.sample.json', import.meta.url)));
const S = stations.stations, PER_STOP = 0.8; // minutes between stops

export class DemoSource {
  constructor({ onData }) { this.onData = onData; this.t0 = Date.now(); }
  #tick() {
    const now = Math.floor(Date.now() / 1000), t = (Date.now() - this.t0) / 60_000 / PER_STOP;
    const buses = [[1, '500-20', 4.3], [2, '700-23', 12.6]].map(([id, name, at]) => ({ id, name, at: (at + t) % S.length }));
    const shuttles = buses.map(({ id, name, at }) => {
      const a = S[Math.floor(at)], b = S[Math.ceil(at) % S.length], f = at % 1;
      return { id, name, state: 'moving', nextStationId: b.id, position: { lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f, heading: 0, speedKmh: 20, at: now } };
    });
    const arrivals = Object.fromEntries(S.map((s, i) => [s.id, buses.map(b => ({ shuttleId: b.id, shuttleName: b.name, basis: 'estimated', minutes: Math.floor(((i - b.at + S.length) % S.length) * PER_STOP) }))]));
    this.onData(normalize({ stations, live: { now, serviceActive: true, shuttles, arrivals } }));
  }
  async start() { this.#tick(); this.timer = setInterval(() => this.#tick(), 5000); }
  wake() {}
  async stop() { clearInterval(this.timer); }
}
