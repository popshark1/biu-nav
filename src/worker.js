// Cloudflare Worker: serves public/ and passes four read-only requests on to the shuttle and parking sites, so that the page gets live data.
const PARKING = 'https://webcounter.ipi.co.il:8080/api/Facility/GetFacilityCounters/34FC30E8-2357-4AEA-8B7A-D399713245E4';
const SOURCE = 'https://biu.tracer.co.il/api/', SECONDS = { live: 4, stations: 600, messages: 120, parking: 45 };
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname, name = path.match(/^\/api\/(live|stations|messages|parking)$/)?.[1];
    if (!name) return path.startsWith('/api/') ? new Response('{}', { status: 404, headers: { 'content-type': 'application/json' } }) : env.ASSETS.fetch(request);
    if (request.method !== 'GET') return new Response(null, { status: 405 });
    try {
      const r = await fetch(name === 'parking' ? PARKING : SOURCE + name, { headers: { 'user-agent': 'biu-nav/2.0 (unofficial client)' }, cf: { cacheTtl: SECONDS[name], cacheEverything: true }, signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw Error(r.status);
      return new Response(r.body, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
    } catch { return new Response('{}', { status: 502, headers: { 'content-type': 'application/json' } }); }
  }
};
