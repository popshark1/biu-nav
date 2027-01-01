/* First-person view of a route: the campus in 3D, drawn with WebGL. No libraries.
   Positions are map units (see app.js): x east, y south, one unit = 1.11 m. Outlines are real (OpenStreetMap), on the campus and in the town around it; heights, facades and trees are illustrative. */
globalThis.Street = function (canvas, paper, C, X, Y, lookup) {
  const gl = canvas.getContext('webgl', { antialias: true, alpha: false }); if (!gl) return null;
  const S = C.shapes, [IX, IY, IU] = S.image, [AX, AY, AW, AH] = S.area;
  const VS = `attribute vec3 p,c,t;uniform mat4 m;uniform vec3 eye,right;varying vec3 vc,vt,vp;varying float d;void main(){vec3 q=p;if(t.z<-3.5)q+=right*c.x+vec3(0.,c.y,0.);gl_Position=m*vec4(q,1.);vc=c;vt=t;vp=q;d=distance(q,eye);}`;
  // vt: along the wall, height, and what it is: building index, -2 route, -3 ground, -4 tree
  const FS = `precision highp float;varying vec3 vc,vt,vp;varying float d;uniform float goal,a,now,pic;uniform vec3 haze;uniform sampler2D land,tree,wide;uniform float pic2;
    float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
    float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
    void main(){vec3 c=vc;
    if(vt.z<-3.5){vec4 x=texture2D(tree,vt.xy);if(x.a<.5)discard;c=x.rgb*1.06;}
    else if(vt.z<-2.5){vec2 u=(vp.xz-vec2(${IX}.,${IY}.))/${IU}.;c=vec3(.64,.65,.55);vec2 o=(vp.xz-vec2(${AX.toFixed(1)},${AY.toFixed(1)}))/vec2(${AW.toFixed(1)},${AH.toFixed(1)});if(o.x>0.&&o.y>0.&&o.x<1.&&o.y<1.)c=mix(c,texture2D(wide,o).rgb,pic2);if(u.x>0.&&u.y>0.&&u.x<1.&&u.y<1.)c=mix(c,texture2D(land,u).rgb,pic);
      float k=smoothstep(45.,4.,d);c*=1.+k*(.20*(n2(vp.xz*9.)-.5)+.16*(n2(vp.xz*31.)-.5));}
    else if(vt.z<-1.5){float k=fract((vt.x+abs(vt.y)*1.4)/5.-now);c=mix(c,vec3(1.),step(.72,k)*step(abs(vt.y),.55)*smoothstep(90.,40.,d));}
    else{float who=floor(vt.z+.5),s=h1(vec2(mod(who,97.),3.)),near=smoothstep(170.,40.,d);c*=.93+.14*s;
      if(vt.y>0.){vec2 b=vec2(vt.x/.95,vt.y/.5);b.x+=.5*mod(floor(b.y),2.);vec2 j=fract(b);float seam=smoothstep(.0,.05,j.x)*smoothstep(.0,.09,j.y);
        c*=mix(1.,(.93+.07*seam)*(.94+.12*h1(floor(b))),smoothstep(60.,12.,d));
        float fl=3.1,w=2.7+s*1.1;vec2 g=vec2(fract(vt.x/w),fract(vt.y/fl)),id=floor(vec2(vt.x/w,vt.y/fl));
        float e=.012+d*.0009,fr=smoothstep(.20-e,.20+e,g.x)*smoothstep(.80+e,.80-e,g.x)*smoothstep(.30-e,.30+e,g.y)*smoothstep(.84+e,.84-e,g.y),gs=smoothstep(.235-e,.235+e,g.x)*smoothstep(.765+e,.765-e,g.x)*smoothstep(.335-e,.335+e,g.y)*smoothstep(.805+e,.805-e,g.y)*(1.-smoothstep(.012+e,.012,abs(g.x-.5))*.8);
        vec3 glass=mix(vec3(.16,.21,.26),vec3(.55,.68,.78),clamp(g.y*.75+.25*h1(id+mod(who,97.)),0.,1.))*(.7+.5*h1(id*1.7+mod(who,97.)));
        c=mix(c,c*.62,fr*near);c=mix(c,glass,gs*mix(.55,1.,near));c*=1.-.28*smoothstep(.30,.22,g.y)*smoothstep(.12,.2,g.y)*step(.2,g.x)*step(g.x,.8)*near;
        c*=.70+.30*smoothstep(0.,3.5,vt.y);c*=.9+.1*n2(vec2(vt.x*.35,vt.y*.2));}
      else c*=.9+.2*n2(vp.xz*1.3);
      if(abs(vt.z-goal)<.5)c=mix(c,vec3(1.,.72,.12),.42);}
    gl_FragColor=vec4(mix(c,haze,smoothstep(120.,620.,d)*.93),a);}`;
  const SV = `attribute vec2 s;uniform mat3 r;varying vec3 v;void main(){gl_Position=vec4(s,.9999,1.);v=r*vec3(s,1.);}`;
  const SF = `precision highp float;varying vec3 v;uniform vec3 haze;float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){vec3 d=normalize(v);float y=max(d.y,0.);vec3 c=mix(haze,vec3(.25,.48,.78),pow(y,.55));vec2 p=d.xz/(y+.12)*1.6;float k=n(p)*.55+n(p*2.1)*.28+n(p*4.3)*.17;c=mix(c,vec3(1.),smoothstep(.52,.80,k)*smoothstep(.02,.25,y)*.85);gl_FragColor=vec4(c,1.);}`;
  const make = (v, f) => { const P = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(P, o); } gl.linkProgram(P); return gl.getProgramParameter(P, gl.LINK_STATUS) ? P : null; };
  const P = make(VS, FS), Q = make(SV, SF); if (!P || !Q) return null;
  const at = (p, ...n) => Object.fromEntries(n.map(k => [k, gl.getUniformLocation(p, k)])), U = at(P, 'm', 'eye', 'right', 'goal', 'a', 'now', 'pic', 'haze', 'land', 'tree', 'wide', 'pic2'), V = at(Q, 'r', 'haze'), A = ['p', 'c', 't'].map(n => gl.getAttribLocation(P, n)), B = gl.getAttribLocation(Q, 's');
  const mesh = list => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.STATIC_DRAW); return { b, n: list.length / 9 }; };
  const paint = o => { if (!o?.n) return; gl.bindBuffer(gl.ARRAY_BUFFER, o.b); A.forEach((a, i) => gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 36, i * 12)); gl.drawArrays(gl.TRIANGLES, 0, o.n); };
  let pic = 0, pic2 = 0;
  function picture(unit, src, done) {
    const t = gl.createTexture(), im = new Image(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    im.onload = () => { let s = im; const two = n => (n & (n - 1)) === 0; if (!two(im.width) || !two(im.height)) { s = document.createElement('canvas'); s.width = 2 ** Math.round(Math.log2(im.width)); s.height = 2 ** Math.round(Math.log2(im.height)); s.getContext('2d').drawImage(im, 0, 0, s.width, s.height); }
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, unit === 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s); gl.generateMipmap(gl.TEXTURE_2D);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(x.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); done?.(); };
    im.src = src;
  }
  picture(0, 'ground.webp', () => { pic = 1; }); picture(1, 'tree.webp'); picture(2, 'area.webp', () => { pic2 = 1; });
  const area = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  function ears(poly) {                                                   // ear clipping; outlines are small
    const p = area(poly) < 0 ? [...poly].reverse() : [...poly], out = []; let guard = 4000;
    while (p.length > 3 && guard--) { let cut = false; for (let i = 0; i < p.length; i++) { const a = p[(i + p.length - 1) % p.length], b = p[i], c = p[(i + 1) % p.length]; if (cross(a, b, c) <= 1e-9) { if (Math.abs(cross(a, b, c)) < 1e-9) { p.splice(i, 1); cut = true; break; } continue; } if (p.some(q => q !== a && q !== b && q !== c && !(q[0] === a[0] && q[1] === a[1]) && !(q[0] === c[0] && q[1] === c[1]) && cross(a, b, q) >= 0 && cross(b, c, q) >= 0 && cross(c, a, q) >= 0)) continue; out.push(a, b, c); p.splice(i, 1); cut = true; break; } if (!cut) break; }
    if (p.length === 3) out.push(...p); return out;
  }
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), flat = (o, poly, col, z = 0, id = -1) => { for (const q of ears(poly)) o.push(q[0], z, q[1], ...col, 0, 0, id); };
  function strip(o, a, b, w, col, z, s) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (!l) return; const nx = -dy / l * w / 2, ny = dx / l * w / 2;
    const v = [[a[0] + nx, a[1] + ny, s, w / 2], [a[0] - nx, a[1] - ny, s, -w / 2], [b[0] + nx, b[1] + ny, s + l, w / 2], [b[0] - nx, b[1] - ny, s + l, -w / 2]];
    for (const i of [0, 1, 2, 2, 1, 3]) o.push(v[i][0], z, v[i][1], ...col, v[i][2], v[i][3], -2);
  }
  const g = [], far = 3000; for (let i = -6; i < 7; i++) for (let j = -6; j < 7; j++) { const k = far / 6, a = 500 + i * k, b = 500 + j * k; flat(g, [[a, b], [a + k, b], [a + k, b + k], [a, b + k]], [0, 0, 0], 0, -3); }
  const ground = mesh(g), w = [], sun = [-.55, .83];
  const blocks = S.buildings.map((b, id) => {
    const p = area(b.p) < 0 ? [...b.p].reverse() : b.p, h = b.h; let s = 0;
    p.forEach((a, i) => { const c = p[(i + 1) % p.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (!l) return; const nx = (c[1] - a[1]) / l, ny = -(c[0] - a[0]) / l, k = .76 + .26 * Math.max(-.6, nx * sun[0] + ny * sun[1]), col = [[.93, .88, .78][0] * k, .88 * k, .78 * k + (1 - k) * .1];
      for (const [q, z, t] of [[a, 0, s], [c, 0, s + l], [a, h, s], [a, h, s], [c, 0, s + l], [c, h, s + l]]) w.push(q[0], z, q[1], ...col, t, z + .001, id); s += l; });
    flat(w, p, rgb('#c9c2b4'), h, id); return { id, p, h, n: b.n, c: [0, 1].map(k => p.reduce((t, q) => t + q[k], 0) / p.length) };
  }), walls = mesh(w), tr = [];
  /* the town around: [corners * 16 + floors, x, y, ...] in quarters of a unit */
  const shorts = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Int16Array(u.buffer); };
  const town = [], tw = [], WALL = [[.93, .90, .84], [.88, .84, .77], [.95, .93, .90], [.84, .78, .69], [.90, .85, .74], [.80, .78, .75]], TILE = [.74, .42, .30];
  { const v = shorts(C.town.houses); for (let i = 0; i < v.length;) { const n = v[i] >> 4, fl = v[i++] & 15, q = []; for (let k = 0; k < n; k++) q.push([v[i++] / 4, v[i++] / 4]); town.push({ p: area(q) < 0 ? q.reverse() : q, h: fl * 2.8 + .6, fl, c: [0, 1].map(k => q.reduce((t, a) => t + a[k], 0) / n) }); } }
  town.forEach((b, j) => {
    const { p, h } = b, id = 1000 + j, tint = WALL[(j * 7 + b.fl) % 6]; let s = 0; const lit = (nx, ny) => .86 + .24 * Math.max(-.6, nx * sun[0] + ny * sun[1]);
    p.forEach((a, i) => { const c = p[(i + 1) % p.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (!l) return; const k = lit((c[1] - a[1]) / l, -(c[0] - a[0]) / l), col = [tint[0] * k, tint[1] * k, tint[2] * k + (1 - k) * .1];
      for (const [q, z, t] of [[a, 0, s], [c, 0, s + l], [a, h, s], [a, h, s], [c, 0, s + l], [c, h, s + l]]) tw.push(q[0], z, q[1], ...col, t, z + .001, id); s += l; });
    if (p.length === 4 && b.fl < 4 && j % 5 < 3) {                         // a tiled roof with a ridge along the longer side
      const L = i => Math.hypot(p[(i + 1) % 4][0] - p[i][0], p[(i + 1) % 4][1] - p[i][1]), o = L(0) >= L(1) ? 0 : 1, P = i => p[(i + o) % 4], mid = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], in_ = Math.min(.5, L(1 - o) / 2 / L(o)), e = mid(P(3), P(0), .5), f = mid(P(1), P(2), .5), r1 = mid(e, f, in_), r2 = mid(e, f, 1 - in_), up = h + Math.min(3, L(1 - o) * .22);
      const face = (...t) => { const [a, , c] = [t[0], 0, t[1]], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, k = .25 + .9 * lit((c[1] - a[1]) / l, -(c[0] - a[0]) / l); for (const q of t) tw.push(q[0], q[2] ?? h, q[1], TILE[0] * k, TILE[1] * k, TILE[2] * k, 0, 0, id); }, A1 = [...r1, up], A2 = [...r2, up];
      face(P(0), P(1), A2); face(P(0), A2, A1); face(P(2), P(3), A1); face(P(2), A1, A2); face(P(1), P(2), A2); face(P(3), P(0), A1);
    } else flat(tw, p, j % 3 ? [.79, .77, .72] : [.70, .68, .64], h, id);
  });
  const houses = mesh(tw); tw.length = 0; { const v = shorts(C.town.trees); for (let i = 0; i < v.length; i += 3) S.trees.push([v[i] / 4, v[i + 1] / 4, v[i + 2] / 4]); }
  for (const [x, y, r] of [...S.trees]) { const v = (x * 7 + y * 3) % 1 < .5 ? 0 : .5, hw = r * 1.25, hh = r * 2.5 + 1.2; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) tr.push(x, 0, y, (a * 2 - 1) * hw, b * hh, 0, v + a * .5, b, -4); }
  const trees = mesh(tr), full = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, full); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const nameOf = n => lookup(C.buildings.find(b => b.num === n)?.name ?? '').replace(/ ע"ש.*$/, '').split(/[,،፣]/)[0];
  const signs = blocks.filter(b => b.n.length).map(b => ({ block: b, at: b.c, h: b.h, num: b.n.join('/'), name: nameOf(b.n[0]) }));
  for (const b of C.buildings) if (!signs.some(s => s.block?.n.includes(b.num))) signs.push({ at: [X(b.lon), Y(b.lat)], h: 4, num: b.num, name: nameOf(b.num) });
  /* street signs and house numbers of the town */
  let posts = [], plates = [];
  function names(streets, houses) {
    posts = []; for (const s of streets) { let d = 20; for (let i = 1; i < s.p.length; i++) { const [a, b] = [s.p[i - 1], s.p[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (; d < l; d += 36) posts.push({ name: s.name, at: [a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l] }); d -= l; } }
    const grid = new Map(), key = (x, y) => Math.floor(x / 60) + ',' + Math.floor(y / 60); for (const b of town) { const k = key(...b.c); grid.has(k) ? grid.get(k).push(b) : grid.set(k, [b]); }
    plates = houses.map(h => { let best = null, far = 14; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const b of grid.get(key(h.x + i * 60, h.y + j * 60)) ?? []) { const d = inside(b.p, h.x, h.y) ? 0 : Math.hypot(b.c[0] - h.x, b.c[1] - h.y); if (d < far) { far = d; best = b; } } return { num: h.num, at: [h.x, h.y], b: best }; });
  }
  const inside = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [ax, ay] = p[i], [bx, by] = p[j]; if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) c = !c; } return c; };
  /** Spots on the walls of a house that can be seen from here, the widest view first. */
  const faces = (b, me) => { const o = []; b.p.forEach((c, i) => { const d = b.p[(i + 1) % b.p.length], l = Math.hypot(d[0] - c[0], d[1] - c[1]); if (l < 2) return; for (const k of [.5, .18, .82]) { const x = c[0] + (d[0] - c[0]) * k, y = c[1] + (d[1] - c[1]) * k, far = Math.hypot(me[0] - x, me[1] - y) || 1, turn = ((me[0] - x) * (d[1] - c[1]) - (me[1] - y) * (d[0] - c[0])) / l / far; if (turn > .12) o.push([turn * l * (k === .5 ? 1.4 : 1), [x + (me[0] - x) / far * .15, y + (me[1] - y) / far * .15]]); } }); return o.sort((a, b) => b[0] - a[0]).map(q => q[1]); };
  let way = null, pts = [], goal = -1, goalAt = null, flag = null;
  function route(line, to, name) {
    pts = line; const o = []; let s = 0; for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i]; strip(o, a, b, 1.5, rgb('#1557c0'), .06, s); s += Math.hypot(b[0] - a[0], b[1] - a[1]); }
    if (way) gl.deleteBuffer(way.b); way = mesh(o); goalAt = to ? [X(to.lon), Y(to.lat)] : null; goal = blocks.find(b => b.n.includes(to?.num) && to.type === 'building')?.id ?? -1;
    flag = to && to.type !== 'building' ? { at: goalAt, h: 2.5, num: name, name: '', flag: true } : null;
  }
  const hits = (a, b, p) => { for (let i = 0; i < p.length; i++) { const c = p[i], d = p[(i + 1) % p.length]; if (cross(a, b, c) > 0 !== cross(a, b, d) > 0 && cross(c, d, a) > 0 !== cross(c, d, b) > 0) return true; } return false; };
  const cx = paper.getContext('2d'), F = '600 %px Rubik,Arial,sans-serif';
  function pill(x, y, lines, back, ink, k) {
    cx.font = F.replace('%', 15 * k); const tw = Math.max(...lines.map(t => cx.measureText(t).width)) + 16 * k, th = (lines.length * 18 + 8) * k, l = x - tw / 2, t = y - th;
    cx.fillStyle = back; cx.beginPath(); cx.moveTo(l + 7 * k, t); for (const [a, b, c, d] of [[l + tw, t, l + tw, t + th], [l + tw, t + th, l, t + th], [l, t + th, l, t], [l, t, l + tw, t]]) cx.arcTo(a, b, c, d, 7 * k); cx.fill();
    cx.beginPath(); cx.moveTo(x - 6 * k, y - 1); cx.lineTo(x + 6 * k, y - 1); cx.lineTo(x, y + 7 * k); cx.fill(); cx.fillStyle = ink; lines.forEach((s, i) => cx.fillText(s, x, t + (18 * i + 13.5) * k));
  }
  /** Is this spot inside (or right at the wall of) the building numbered num? */
  function within(num, x, y) { const b = blocks.find(b => b.n.includes(num)); let c = false; if (b) for (let i = 0, j = b.p.length - 1; i < b.p.length; j = i++) { const [ax, ay] = b.p[i], [bx, by] = b.p[j]; if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) c = !c; } return c; }
  /** cam: {x, y, turn: degrees from north, tilt: degrees}; cover: {top, bottom} CSS pixels covered by the cards; size: text size factor. */
  function draw(cam, cover, time, size = 1) {
    const r = canvas.getBoundingClientRect(), px = Math.min(devicePixelRatio || 1, 1.75), W = Math.round(r.width * px), H = Math.round(r.height * px); if (!W || !H) return;
    for (const c of [canvas, paper]) if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const th = cam.turn * Math.PI / 180, ti = cam.tilt * Math.PI / 180, f = [Math.sin(th) * Math.cos(ti), Math.sin(ti), -Math.cos(th) * Math.cos(ti)], rt = [Math.cos(th), 0, Math.sin(th)], up = [-Math.sin(th) * Math.sin(ti), Math.cos(ti), Math.cos(th) * Math.sin(ti)];
    const eye = [cam.x, 2.3, cam.y], free = (cover.top + (r.height - cover.top - cover.bottom) * .36) / r.height, shift = 1 - 2 * free;         // the horizon sits above the middle of what the cards leave open: more ground, less sky
    const fov = W > H ? 58 : 74, t = 1 / Math.tan(fov * Math.PI / 360), asp = W / H, n = .25, z = 1600, dot = a => a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2], A2 = (z + n) / (n - z), B2 = 2 * z * n / (n - z), sx = t / asp;
    const rows = [[rt[0] * sx, rt[1] * sx, rt[2] * sx, -dot(rt) * sx], [0, 1, 2, 3].map(i => i < 3 ? up[i] * t + f[i] * shift : -dot(up) * t - dot(f) * shift), [-f[0] * A2, -f[1] * A2, -f[2] * A2, dot(f) * A2 + B2], [f[0], f[1], f[2], -dot(f)]];
    const m = new Float32Array(16); rows.forEach((q, i) => q.forEach((v, j) => { m[j * 4 + i] = v; }));
    const haze = [.80, .86, .89]; gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    gl.useProgram(Q); A.forEach(a => gl.disableVertexAttribArray(a)); gl.enableVertexAttribArray(B); gl.bindBuffer(gl.ARRAY_BUFFER, full); gl.vertexAttribPointer(B, 2, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix3fv(V.r, false, [...rt.map(v => v / sx), ...up.map(v => v / t), ...f.map((v, i) => v - up[i] * shift / t)]); gl.uniform3fv(V.haze, haze); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disableVertexAttribArray(B);
    gl.useProgram(P); A.forEach(a => gl.enableVertexAttribArray(a)); gl.uniformMatrix4fv(U.m, false, m); gl.uniform3fv(U.eye, eye); gl.uniform3fv(U.right, rt); gl.uniform3fv(U.haze, haze); gl.uniform1f(U.goal, goal); gl.uniform1f(U.now, time); gl.uniform1f(U.a, 1); gl.uniform1f(U.pic, pic); gl.uniform1i(U.land, 0); gl.uniform1i(U.tree, 1); gl.uniform1i(U.wide, 2); gl.uniform1f(U.pic2, pic2);
    paint(ground); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.frontFace(gl.CW); paint(walls); paint(houses); gl.disable(gl.CULL_FACE); paint(way); paint(trees);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.GREATER); gl.uniform1f(U.a, .22); paint(way); gl.depthFunc(gl.LEQUAL);
    /* signs */
    cx.clearRect(0, 0, W, H); cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.direction = document.documentElement.dir || 'rtl';
    const see = (x, y, h) => { const c = rows.map(q => q[0] * x + q[1] * h + q[2] * y + q[3]); return c[3] > 1 ? [(c[0] / c[3] + 1) / 2 * W, (1 - c[1] / c[3]) / 2 * H] : null; }, me = [cam.x, cam.y], taken = [], close = town.filter(b => Math.hypot(b.c[0] - cam.x, b.c[1] - cam.y) < 200), solid = close.filter(b => !inside(b.p, cam.x, cam.y));   // solid: not the house that an inexact position falls in
    const show = [...signs, ...(flag ? [flag] : [])].map(s => ({ s, d: Math.hypot(s.at[0] - me[0], s.at[1] - me[1]), aim: s.flag || (s.block ? s.block.id === goal : goalAt && Math.hypot(s.at[0] - goalAt[0], s.at[1] - goalAt[1]) < 1) })).filter(q => q.aim || (q.d < 190 && q.d > 6)).sort((a, b) => b.aim - a.aim || a.d - b.d);
    let count = 0;
    for (const { s, d, aim } of show) {
      if (count > 6) break; const p = see(s.at[0], s.at[1], Math.min(s.h + 1, 2 + d * .32)); if (!p || p[0] < 10 || p[0] > W - 10) continue;
      if (!aim && (blocks.some(b => b !== s.block && hits(me, s.at, b.p)) || solid.some(b => hits(me, s.at, b.p)))) continue;
      const k = px * size * (aim ? 1.1 : Math.max(.78, 1.05 - d / 500)); cx.font = F.replace('%', 15 * k); const wide = cx.measureText(s.name || s.num).width / 2 + 10 * k, x = Math.min(W - wide - 4, Math.max(wide + 4, p[0])), y = Math.max((cover.top + 54 * size) * px, Math.min(p[1], H - (cover.bottom + 30) * px));
      if (taken.some(q => Math.abs(q[0] - x) < q[2] + wide && Math.abs(q[1] - y) < 50 * k)) continue; taken.push([x, y, wide]); count++;
      pill(x, y, s.name ? [s.num, s.name] : [s.num], aim ? '#c4281b' : '#2c3029', '#fff', k);
    }
    const hidden = (at, own) => blocks.some(b => hits(me, at, b.p)) || solid.some(b => b !== own && hits(me, at, b.p)), free_ = (x, y, w, h) => { if (taken.some(q => Math.abs(q[0] - x) < q[2] + w && Math.abs(q[1] - y) < (50 * px + h) / 2)) return false; taken.push([x, y, w]); return true; }, top = (cover.top + 30) * px, low = H - (cover.bottom + 8) * px;
    { const best = new Map(); for (const s of posts) { const d = Math.hypot(s.at[0] - me[0], s.at[1] - me[1]); if (d < 9 || d > 130) continue; const p = see(s.at[0], s.at[1], 3.4); if (!p || p[0] < 0 || p[0] > W) continue; const was = best.get(s.name); if (!was || Math.abs(d - 30) < Math.abs(was.d - 30)) best.set(s.name, { s, d, p }); }
      let n = 0; for (const { s, d, p } of [...best.values()].sort((a, b) => a.d - b.d)) { if (n > 4) break; if (hidden(s.at)) continue; const k = px * size * Math.max(.72, 1 - d / 400), y = Math.max(p[1], top + 20 * px); cx.font = F.replace('%', 15 * k); const w = cx.measureText(s.name).width / 2 + 10 * k, x = Math.min(W - w - 4, Math.max(w + 4, p[0])); if (y > low || !free_(x, y, w, 26 * k)) continue; n++;
        const foot = see(s.at[0], s.at[1], 0); if (foot && Math.abs(x - p[0]) < w) { cx.strokeStyle = '#6b7078'; cx.lineWidth = Math.max(1.5, 90 / d) * px / 2; cx.beginPath(); cx.moveTo(p[0], y); cx.lineTo(foot[0], Math.min(foot[1], low)); cx.stroke(); }
        cx.fillStyle = '#1557c0'; cx.strokeStyle = '#fff'; cx.lineWidth = 1.5 * px; cx.beginPath(); cx.rect(x - w, y - 24 * k, 2 * w, 24 * k); cx.fill(); cx.stroke(); cx.fillStyle = '#fff'; cx.fillText(s.name, x, y - 11.5 * k); } }
    { let n = 0; for (const { q, d } of plates.map(q => ({ q, d: Math.hypot(q.at[0] - me[0], q.at[1] - me[1]) })).filter(q => q.d < 95 && q.d > 4).sort((a, b) => a.d - b.d)) {
      if (n > 13) break; let p = null; for (const at of q.b ? faces(q.b, me) : [q.at]) { const r = see(at[0], at[1], 2.9); if (r && r[0] > 14 * px && r[0] < W - 14 * px && r[1] > top && r[1] < low && !hidden(at, q.b)) { p = r; break; } } if (!p) continue; const k = px * size * Math.max(.7, 1.05 - d / 220); cx.font = F.replace('%', 14 * k); const w = Math.max(11 * k, cx.measureText(q.num).width / 2 + 6 * k); if (!free_(p[0], p[1], w, 20 * k)) continue; n++;
      cx.fillStyle = '#fff'; cx.strokeStyle = '#1557c0'; cx.lineWidth = 1.5 * px; cx.beginPath(); cx.rect(p[0] - w, p[1] - 10 * k, 2 * w, 20 * k); cx.fill(); cx.stroke(); cx.fillStyle = '#17181c'; cx.fillText(q.num, p[0], p[1] + .5 * k); } }
    cx.save(); cx.direction = 'ltr'; cx.textAlign = 'left'; cx.font = F.replace('600', '400').replace('%', 11 * px); cx.fillStyle = '#fff'; cx.strokeStyle = '#0008'; cx.lineWidth = 2.5 * px; cx.strokeText('© OpenStreetMap', 10 * px, H - (cover.bottom + 12) * px); cx.fillText('© OpenStreetMap', 10 * px, H - (cover.bottom + 12) * px); cx.restore();
    /* small map, the way ahead is up */
    const R = 50 * px, ox = W - R - 14 * px, oy = H - cover.bottom * px - R - 14 * px, k = .42 * px; cx.save(); cx.beginPath(); cx.arc(ox, oy, R, 0, 7); cx.fillStyle = '#f3f0e6'; cx.fill(); cx.save(); cx.clip(); cx.translate(ox, oy); cx.rotate(-th); cx.scale(k, k); cx.translate(-cam.x, -cam.y);
    const trace = p => { cx.beginPath(); p.forEach((q, i) => i ? cx.lineTo(q[0], q[1]) : cx.moveTo(q[0], q[1])); };
    for (const b of close) { trace(b.p); cx.fillStyle = '#d9d2c4'; cx.fill(); }
    for (const b of blocks) if (Math.hypot(b.c[0] - cam.x, b.c[1] - cam.y) < 200) { trace(b.p); cx.fillStyle = b.id === goal ? '#ffcb1f' : '#cbc1b0'; cx.fill(); }
    trace(pts); cx.strokeStyle = '#1557c0'; cx.lineWidth = 9; cx.lineJoin = 'round'; cx.stroke(); cx.restore();
    cx.beginPath(); cx.arc(ox, oy, R, 0, 7); cx.strokeStyle = '#fff'; cx.lineWidth = 3 * px; cx.stroke(); cx.beginPath(); cx.moveTo(ox, oy - 9 * px); cx.lineTo(ox + 7 * px, oy + 7 * px); cx.lineTo(ox, oy + 3 * px); cx.lineTo(ox - 7 * px, oy + 7 * px); cx.closePath(); cx.fillStyle = '#17181c'; cx.fill(); cx.strokeStyle = '#fff'; cx.lineWidth = 1.5 * px; cx.stroke(); cx.restore();
  }
  return { route, draw, within, names };
};
