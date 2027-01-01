import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { TracerSource } from './tracer.js';
import { DemoSource } from './demo.js';
import { ParkingSource } from './parking.js';

const STALE_MS = 45_000;
const PUBLIC = new URL('../public/', import.meta.url);
const FILES = {
  '/': ['index.html', 'text/html'], '/rubik.css': ['rubik.css', 'text/css'], '/app.js': ['app.js', 'text/javascript'], '/sw.js': ['sw.js', 'text/javascript'], '/campus.js': ['campus.js', 'text/javascript'], '/street.js': ['street.js', 'text/javascript'], '/i18n.js': ['i18n.js', 'text/javascript'], '/map.webp': ['map.webp', 'image/webp'], '/area.webp': ['area.webp', 'image/webp'], '/ground.webp': ['ground.webp', 'image/webp'], '/tree.webp': ['tree.webp', 'image/webp'], '/engine.js': ['engine.js', 'text/javascript'],
  '/manifest.webmanifest': ['manifest.webmanifest', 'application/manifest+json'], '/icon.svg': ['icon.svg', 'image/svg+xml'], ...Object.fromEntries(['icon-180', 'icon-192', 'icon-512', 'icon-maskable'].map(n => [`/${n}.png`, [`${n}.png`, 'image/png']])),
  '/openapi.json': ['openapi.json', 'application/json'],
};

export function createApp({ demo = false, url, parkingUrl, corsOrigin = '' } = {}) {
  const lots = new ParkingSource({ url: parkingUrl });
  let data = null, readAt = 0, error = null, usedAt = 0;
  const clients = new Set();
  const snapshot = () => ({
    source: demo ? 'demo' : 'live', readAt: new Date(readAt).toISOString(),
    stale: Date.now() - readAt > STALE_MS || readAt - Date.parse(data.sourceAt) > 2 * 60_000, ...data,
  });
  const onData = d => {
    data = d; readAt = Date.now(); error = null;
    const msg = `data: ${JSON.stringify(snapshot())}\n\n`;
    for (const c of clients) c.write(msg);
  };
  const onError = e => { error = e.message.split('\n')[0]; console.error('[source]', error); };
  const source = demo ? new DemoSource({ onData }) : new TracerSource({ url, onData, onError, isBusy });
  function isBusy() { return clients.size > 0 || Date.now() - usedAt < 60_000; }

  const server = http.createServer(async (req, res) => {
    const path = new URL(req.url, 'http://x').pathname;
    if (corsOrigin) res.setHeader('access-control-allow-origin', corsOrigin);
    res.setHeader('x-content-type-options', 'nosniff');
    const json = (code, body) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
    try {
      if (req.method !== 'GET') return json(405, { error: 'method_not_allowed' });
      if (FILES[path]) {
        const [file, type] = FILES[path];
        res.writeHead(200, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-cache' });
        return res.end(await readFile(new URL(file, PUBLIC)));
      }
      if (!path.startsWith('/api/v1/')) return json(404, { error: 'not_found' });
      const route = path.slice(8);
      if (route === 'parking') {
        const parking = await lots.get();
        return parking ? json(200, { readAt: new Date().toISOString(), parking }) : json(503, { error: 'parking_unavailable', detail: lots.error });
      }
      if (route !== 'health') { if (!isBusy()) source.wake(); usedAt = Date.now(); }
      if (route === 'health') {
        const ok = !!data && !snapshot().stale;
        return json(ok ? 200 : 503, { ok, source: demo ? 'demo' : 'live', readAt: data && snapshot().readAt, sourceAt: data?.sourceAt ?? null, error });
      }
      if (route === 'stream') {
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
        res.write('retry: 5000\n\n');
        if (data) res.write(`data: ${JSON.stringify(snapshot())}\n\n`);
        clients.add(res);
        return req.on('close', () => clients.delete(res));
      }
      if (!data) return json(503, { error: 'source_unavailable', detail: error ?? 'starting' });
      const snap = snapshot(), meta = { source: snap.source, readAt: snap.readAt, stale: snap.stale, serviceActive: snap.serviceActive };
      if (route === 'snapshot') return json(200, snap);
      if (route === 'stops') return json(200, { ...meta, stops: snap.stops });
      if (route === 'vehicles') return json(200, { ...meta, vehicles: snap.vehicles });
      if (route === 'messages') return json(200, { ...meta, messages: snap.messages });
      const m = route.match(/^stops\/(\d{1,3})(\/arrivals)?$/);
      const stop = m && snap.stops.find(s => s.id === Number(m[1]));
      if (!stop) return json(404, { error: 'not_found' });
      return json(200, m[2] ? { ...meta, stopId: stop.id, arrivals: stop.arrivals } : { ...meta, stop });
    } catch (e) { console.error(e); if (!res.headersSent) json(500, { error: 'internal' }); else res.end(); }
  });
  return { server, source };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const demo = process.argv.includes('--demo');
  const { server, source } = createApp({ demo, url: process.env.SOURCE_URL, parkingUrl: process.env.PARKING_URL, corsOrigin: process.env.CORS_ORIGIN });
  const port = Number(process.env.PORT ?? 8080), host = process.env.HOST ?? '127.0.0.1';
  server.listen(port, host, () => console.log(`http://${host}:${port}  (${demo ? 'demo' : 'live'})`));
  source.start();
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { await source.stop(); process.exit(0); });
}
