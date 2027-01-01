import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
await import('../public/campus.js'); await import('../public/i18n.js');
const S = globalThis.CAMPUS.shelters, D = globalThis.I18N.D;
test('shelters: every place has a building, and sends to one that has protection', () => { const ids = new Set(globalThis.CAMPUS.buildings.map(b => b.id)); for (const [id, s] of Object.entries(S)) { assert.ok(ids.has(id), id); for (const a of s.alt ?? []) assert.notEqual(S[a]?.kind, 'none', `${id} > ${a}`); if (s.kind === 'none') assert.ok(s.alt?.length, id); } });
test('shelters: 216 was crossed out in the list and is not marked as a shelter', () => assert.equal(S[216].kind, 'cover'));
test('shelters: all texts are translated, and no phone number is kept', () => { for (const s of Object.values(S)) for (const t of [s.where, s.note]) if (t) assert.equal(D[t]?.length, 3, t); assert.doesNotMatch(readFileSync(new URL('../data/shelters.txt', import.meta.url), 'utf8').replace(/https?:\S+/g, ''), /\b0\d{1,2}-?\d{7}\b/); });
