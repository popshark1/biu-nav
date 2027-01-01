// Makes a small vector tile, to check the reader. layers: { name: [{ type, tags, lines: [[[x, y], ...]] }] }
const int = n => { const o = []; do { o.push(n % 128 + (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n); return o; };
const part = (id, b) => [...int(id * 8 + 2), ...int(b.length), ...b], str = s => [...new TextEncoder().encode(s)], zig = v => v < 0 ? -v * 2 - 1 : v * 2;
export function tile(layers) {
  const out = [];
  for (const [name, list] of Object.entries(layers)) {
    const keys = [], values = [], at = (a, v) => { let i = a.indexOf(v); if (i < 0) i = a.push(v) - 1; return i; }, features = list.map(f => {
      const tags = Object.entries(f.tags).flatMap(([k, v]) => [...int(at(keys, k)), ...int(at(values, v))]), g = []; let x = 0, y = 0; const to = ([a, b]) => { g.push(...int(zig(a - x)), ...int(zig(b - y))); x = a; y = b; };
      for (const l of f.lines) { g.push(...int(9)); to(l[0]); if (l.length > 1) { g.push(...int((l.length - 1) * 8 + 2)); l.slice(1).forEach(to); } }
      return part(2, [...int(8), 1, ...part(2, tags), ...int(24), f.type, ...part(4, g)]); });
    out.push(...part(3, [...part(1, str(name)), ...features.flat(), ...keys.flatMap(k => part(3, str(k))), ...values.flatMap(v => part(4, typeof v === 'number' ? [...int(40), ...int(v)] : part(1, str(v)))), ...int(40), ...int(4096), ...int(120), 2]));
  }
  return new Uint8Array(out);
}
