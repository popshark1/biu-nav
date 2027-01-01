import test from 'node:test'; import assert from 'node:assert/strict'; import w from '../src/worker.js';
test('the worker passes on only the three shuttle requests', async () => {
  const real = globalThis.fetch, asked = []; globalThis.fetch = async u => { asked.push(u); return new Response('{"a":1}'); };
  const env = { ASSETS: { fetch: async () => new Response('page') } }, go = (p, o) => w.fetch(new Request('https://x.dev' + p, o), env);
  try {
    assert.deepEqual(await (await go('/api/live')).json(), { a: 1 }); assert.deepEqual(asked, ['https://biu.tracer.co.il/api/live']);
    await go('/api/parking'); assert.match(asked.pop(), /ipi\.co\.il:8080.*GetFacilityCounters/); assert.equal((await go('/api/admin')).status, 404); assert.equal((await go('/api/live', { method: 'POST' })).status, 405); assert.equal(await (await go('/')).text(), 'page'); assert.equal(asked.length, 1);
    globalThis.fetch = async () => { throw Error('down'); }; assert.equal((await go('/api/live')).status, 502);
  } finally { globalThis.fetch = real; }
});
