// Reads the public JSON that the shuttle site itself uses.
import { normalize } from './normalize.js';
const LIVE_MS = 5_000, IDLE_MS = 30_000, SLOW_MS = 10 * 60_000;
const sleep = (ms, signal) => new Promise(r => { const t = setTimeout(r, ms); signal.addEventListener('abort', () => { clearTimeout(t); r(); }, { once: true }); });

export class TracerSource {
  #stop = new AbortController(); #nap = new AbortController(); #slowAt = 0; #stations; #messages;
  /** isBusy: is anyone using the API now? If not, the source is asked less often. */
  constructor({ url = 'https://biu.tracer.co.il', onData, onError, isBusy = () => true }) { Object.assign(this, { url, onData, onError, isBusy }); }

  async #get(name) {
    const r = await fetch(`${this.url}/api/${name}`, {
      headers: { accept: 'application/json', 'user-agent': 'biu-nav/1.0 (unofficial client)' },
      signal: AbortSignal.any([this.#stop.signal, AbortSignal.timeout(10_000)]),
    });
    if (!r.ok) throw new Error(`Source /api/${name} answered ${r.status}`);
    return r.json();
  }
  async start() {
    let fails = 0;
    while (!this.#stop.signal.aborted) {
      try {
        if (!this.#stations || Date.now() - this.#slowAt > SLOW_MS) {
          this.#stations = await this.#get('stations');
          this.#messages = await this.#get('messages').catch(() => this.#messages); // not worth failing for
          this.#slowAt = Date.now();
        }
        this.onData(normalize({ stations: this.#stations, live: await this.#get('live'), messages: this.#messages }));
        fails = 0;
      } catch (e) { if (this.#stop.signal.aborted) return; fails++; this.onError(e); }
      this.#nap = new AbortController();
      await sleep(fails ? Math.min(5_000 * 2 ** fails, 120_000) : this.isBusy() ? LIVE_MS : IDLE_MS, this.#nap.signal);
      this.failing = fails > 0;
    }
  }
  /** Someone arrived after a quiet time: refresh now, unless we are backing off. */
  wake() { if (!this.failing) this.#nap.abort(); }
  async stop() { this.#stop.abort(); this.#nap.abort(); }
}
