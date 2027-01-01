// Free spaces in the car parks, read from the operator's public counters at most once a minute, and only when someone asks.
import '../public/engine.js';
const { parking, PARKING_URL } = globalThis.Engine;
export { PARKING_URL };
export class ParkingSource {
  #at = 0; #raw; #busy; error = null;
  constructor({ url = PARKING_URL, everyMs = 60_000 } = {}) { Object.assign(this, { url, everyMs }); }
  async #read() {
    try {
      const r = await fetch(this.url, { headers: { accept: 'application/json', 'user-agent': 'biu-nav/2.1 (unofficial client)' }, signal: AbortSignal.timeout(10_000) });
      if (!r.ok) throw new Error(`Parking source answered ${r.status}`);
      const raw = (await r.json()).map(({ carPark, counter }) => ({ carPark: { ...carPark, carParkLogo: undefined }, counter }));   // without the logos, 20 KB each
      parking(raw); this.#raw = raw; this.error = null;
    } catch (e) { this.error = e.cause?.code ?? e.message; console.error('[parking]', this.error); }
    this.#at = Date.now();
  }
  /** The car parks, or null when nothing was ever read. Old counts are marked stale. */
  async get() {
    if (Date.now() - this.#at > this.everyMs) await (this.#busy ??= this.#read().finally(() => { this.#busy = null; }));
    return this.#raw ? parking(this.#raw) : null;
  }
}
