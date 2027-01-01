{
  const { LANG, STORE, T, translate, lookup } = I18N, tr = s => s ? lookup(LANG, s) : s;
  /* language, direction, text size and contrast, before anything is drawn */
  { const r = document.documentElement, W = /[א-ת]/, rtl = LANG === 'he' || LANG === 'ar'; r.lang = LANG; r.dir = rtl ? 'rtl' : 'ltr';
    const get = k => { try { return JSON.parse(localStorage.getItem(STORE + k)); } catch { return null; } }; r.style.setProperty('--fs', get('size') ?? 1); r.classList.toggle('contrast', !!get('contrast')); r.classList.toggle('calm', !!get('calm'));
    if (LANG !== 'he') { const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (walk.nextNode()) { const n = walk.currentNode; if (W.test(n.data) && !/SCRIPT|STYLE/.test(n.parentElement.tagName)) n.data = tr(n.data); } for (const e of document.querySelectorAll('[aria-label]')) e.setAttribute('aria-label', tr(e.getAttribute('aria-label'))); document.title = tr(document.title); } }
  const $ = id => document.getElementById(id), E = Engine, C = CAMPUS, NS = 'http://www.w3.org/2000/svg';
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(STORE + k)) ?? d; } catch { return d; } }, save = (k, v) => { try { localStorage.setItem(STORE + k, JSON.stringify(v)); } catch {} };
  const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
  const svg = (t, a, text) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (text != null) e.textContent = text; return e; };
  const clock = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
  /** A time of day, always 00:00-23:59 whatever the language of the phone. Used like an input: value is '08:30', or '' when not chosen. */
  for (const box of document.querySelectorAll('.clock')) {
    const two = n => String(n).padStart(2, '0'), list = (name, max, step) => { const s = el('select', { ariaLabel: name }); s.append(new Option('--', ''), ...Array.from({ length: max / step }, (_, i) => new Option(two(i * step), two(i * step)))); return s; };
    const h = list(T`שעה`, 24, 1), m = list(T`דקות`, 60, 5); box.append(h, ':', m);
    h.onchange = () => { if (!h.value) m.value = ''; else if (!m.value) m.value = '00'; };
    Object.defineProperty(box, 'value', { get: () => h.value && m.value ? h.value + ':' + m.value : '', set: v => {
      const [a = '', b = ''] = (v || '').split(':'); if (b && ![...m.options].some(o => o.value === b)) m.add(new Option(b, b), [...m.options].find(o => o.value > b)); h.value = a; m.value = b; } });   // a minute between the fives, saved earlier
  }
  const mins = m => { const n = Math.max(1, Math.round(m)); return n === 1 ? T`דקה` : n === 2 ? T`2 דקות` : T`${n} דקות`; };
  const short = n => String(n).split('-').at(-1);

  for (const k of ['buildings', 'gates', 'parking']) for (const p of C[k]) { p.he = p.name; p.name = tr(p.name); if (p.where) { p.heWhere = p.where; p.where = tr(p.where); } }
  for (const s of [...C.stops, ...C.around.bus, ...C.around.lots, ...C.around.inner]) { s.he = s.name; s.name = tr(s.name); if (s.description) s.description = tr(s.description); if (s.where) s.where = tr(s.where); }
  const PLACES = [
    ...C.buildings.map(b => ({ ...b, tag: b.num, label: T`בניין ${b.num}, ${b.name}`, find: `${b.num} ${b.he} ${b.name} ${b.words}${['shelter', 'room'].includes(C.shelters[b.id]?.kind) ? ` מקלט ממ"ד ממ״ד ממ"ק מרחב מוגן shelter ${T`מקלט`}` : ''}` })),
    ...C.gates.filter(g => g.foot).map(g => ({ ...g, label: g.name, find: `שער ${g.num} ${g.he} ${g.name}` })),
    ...C.parking.map(p => ({ ...p, label: p.name, find: `חניון חניה רכב ${p.he} ${p.heWhere} ${p.name} ${p.where} parking` })),
    ...C.stops.map(s => ({ ...s, id: 's' + s.id, type: 'stop', label: `${s.name}${s.description ? ', ' + s.description : ''}`, find: `שאטל shuttle ${s.he} ${s.name} ${s.description}` })),
    ...C.around.bus.map(s => ({ ...s, type: 'bus', label: s.name || T`תחנת אוטובוס`, find: `תחנת אוטובוס bus ${s.code} ${s.he} ${s.name}` })),
    ...C.around.inner.map(s => ({ ...s, type: 'inner', label: s.name, find: `חניון חניה פנימי רכב parking ${s.he} ${s.name}` })),
    ...C.around.lots.map(s => ({ ...s, type: 'lot', label: s.name, find: `חניה רכב parking ${s.he} ${s.name}` }))];
  const byId = id => id && typeof id === 'object' ? id : PLACES.find(p => p.id === id);
  const sel = { from: null, to: null }, clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  let exam = false, tried = false, data = null, got = 0, options = [], chosen = 0, lastPlan = null, watch = null, me = null, tab = 'go', note = '', peek = null, room = '', when = null, hour = '', goAt = false;   // room: the classroom; when: the date, 2027-02-14; hour: 08:30, or '' for now; goAt: they are for setting out, not for arriving
  const calm = () => load('calm', false) || matchMedia('(prefers-reduced-motion:reduce)').matches, contrast = load('contrast', false), FS = load('size', 1);
  const layers = { traffic: true, shuttle: false, photo: true, names: true, shelters: true, ...load('layers', {}) };

  /* ---------- live data: our server, the Android wrapper, or the source itself ---------- */
  const SRC = 'https://biu.tracer.co.il/api', inApp = location.hostname === 'biunav.local', isFile = location.protocol === 'file:', isPages = !!document.querySelector('base');   // isPages: the public page, which has no live data
  let feed = null, slow = { at: 0 };
  const json = async u => { const r = await fetch(u, { signal: AbortSignal.timeout?.(9000) }); if (!r.ok) throw Error(r.status); return r.json(); };
  const raw = base => async () => {
    if (Date.now() - slow.at > 6e5) slow = { at: Date.now(), stations: await json(base + '/stations'), messages: await json(base + '/messages').catch(() => null) };
    return { source: 'live', ...E.normalize({ stations: slow.stations, messages: slow.messages, live: await json(base + '/live') }) };
  };
  const feeds = isPages ? [] : inApp ? [raw('/api')] : isFile ? [raw(SRC)] : [async () => { const d = await json('api/v1/snapshot'); if (!d.stops) throw 0; if (d.stale) throw Error('stale'); return d; }, raw('api')];
  async function poll() {
    if (!document.hidden) {
      for (const f of feed ? [feed] : feeds) { try { data = await f(); got = Date.now(); feed = f; break; } catch { feed = null; slow.at = data ? slow.at : 0; } }
      tried = true;
      tick();
    }
    setTimeout(poll, feed ? 5000 : 20000);
  }
  /* ---------- free parking spaces ---------- */
  let lots = load('lots', null), lotsFail = '';
  const slowJson = async u => { const r = await fetch(u, { signal: AbortSignal.timeout?.(45000) }), body = await r.json().catch(() => null); if (!r.ok || !body) throw Error(body?.error ?? `HTTP ${r.status}`); return body; };
  const direct = async () => E.parking(await slowJson(E.PARKING_URL));
  const lotFeeds = isPages ? [] : inApp ? [async () => E.parking(await slowJson('/api/parking'))] : isFile ? [direct] : [async () => (await slowJson('api/v1/parking')).parking ?? E.parking(0), async () => E.parking(await slowJson('api/parking'))];
  let lotTimer = 0;
  async function pollLots() {
    clearTimeout(lotTimer);
    if (!document.hidden) {
      const why = []; let got = null;
      for (const f of lotFeeds) try { got = await f(); break; } catch (e) { why.push(e.message); }
      if (got) { lots = got; save('lots', lots); } lotsFail = got ? '' : why[0] ?? ''; lotCheck(); show(); draw();
    }
    clearTimeout(lotTimer); lotTimer = setTimeout(pollLots, lotsFail ? 30000 : 60000);
  }
  const spaces = p => { const l = p?.type === 'parking' && lots?.find(l => p.he.includes(l.name)); return l && l.free != null ? l : null; };
  const old = l => !l.updatedAt || Math.abs(Date.now() - Date.parse(l.updatedAt)) > 20 * 60000;
  const at = l => { if (!l.updatedAt) return T`שעה לא ידועה`; const d = new Date(l.updatedAt), z = { timeZone: 'Asia/Jerusalem' }; return (Math.abs(Date.now() - d) > 12 * 3600000 ? d.toLocaleDateString('en-GB', { ...z, day: 'numeric', month: 'numeric' }) + ' ' : '') + d.toLocaleTimeString('en-GB', { ...z, hour: '2-digit', minute: '2-digit' }); };
  const lotEnd = p => { const l = spaces(p), e = el('span', { className: 'e', textContent: !l ? T`אין נתון` : l.status === 'full' ? T`מלא` : `${l.free} ${l.free === 1 ? T`פנוי` : T`פנויים`}` }); if (!l) e.classList.add('none'); else { if (l.status === 'full') e.classList.add('bad'); e.append(el('span', { className: 'sub', textContent: old(l) ? T`נכון ל-${at(l)}` : l.capacity ? T`מתוך ${l.capacity}` : '' })); } return e; };
  function lotNote() {
    const l = C.parking.map(p => spaces({ ...p, type: 'parking' })).find(Boolean), out = [];
    if (l) out.push(hint(T`מקומות פנויים לפי מפעיל החניונים, נכון ל-${at(l)}. המונה לא תמיד מדויק.`));
    if (lotsFail) out.push(el('p', { className: 'warn', textContent: location.protocol === 'file:' ? T`הדף נפתח כקובץ, והדפדפן לא מאפשר לו לקרוא את נתוני החניונים. הם מופיעים באפליקציית האנדרואיד.` : /^certificate expired/.test(lotsFail) ? T`תעודת האבטחה של אתר החניונים פגה, ולכן אי אפשר לקרוא ממנו נתונים בצורה בטוחה.` : T`לא התקבל עדכון ממפעיל החניונים.` }, ...(location.protocol === 'file:' ? [] : [el('span', { className: 'why', dir: 'ltr', textContent: lotsFail })])), el('button', { className: 'link', type: 'button', textContent: T`לנסות שוב`, onclick: () => pollLots() }));
    else if (!l) out.push(hint(T`טוען את נתוני החניונים…`));
    return out;
  }
  const fresh = () => data && Date.now() - got < 45000;

  /* ---------- small building blocks ---------- */
  const wide = matchMedia('(min-width:860px)');
  const fill = (box, kids) => { const t = el('div'); t.append(...kids); if (t.innerHTML === box.innerHTML) return false; const y = box.scrollTop; box.replaceChildren(...t.childNodes); box.scrollTop = y; return true; };
  const TAG = { train: () => '🚆', place: () => '⌂', point: () => '⌖', bus: () => '🚌', lot: () => 'P', inner: () => 'P', route: () => '↱', gate: p => p.num, parking: () => 'P', stop: p => p.id.slice(1), me: () => '◎', building: p => p.num };
  const badge = p => el('span', { className: 'tag ' + p.type, textContent: TAG[p.type](p) });
  const title = p => p.type === 'building' ? p.name : p.label;
  const point = (lat, lon) => ({ id: `@${lat.toFixed(5)},${lon.toFixed(5)}`, type: 'point', label: T`נקודה ${lat.toFixed(5)}, ${lon.toFixed(5)}`, lat, lon }), CENTRE = { lat: 32.0698, lon: 34.8445 }, isNear = p => E.dist(p, CENTRE) < 1500, isObj = p => p.type === 'point' || p.type === 'place', far = p => !!p && (isObj(p) || p.type === 'me') && !isNear(p);   // far: comes from outside, by car
  const line = (p, name, sub, end, onclick) => { const b = el('button', { className: 'r', type: 'button', onclick }, badge(p), el('span', {}, name, ...[].concat(sub || []).map(t => el('span', { className: 'sub', textContent: t })))); if (end) b.append(end); return b; };
  const brief = t => t.replace(/ ע"ש.*$/, '');                      // the donor's name, dropped where space is short
  const hint = t => el('p', { className: 'hint', textContent: t });

  /* ---------- search screen ---------- */
  const SAME = { bus: 'stop', lot: 'parking', inner: 'parking' }, KINDS = [['', T`הכול`], ['building', T`מבנים`], ['gate', T`שערים`], ['parking', T`חניונים`], ['stop', T`תחנות`]];
  const SHELTER = { test: t => { t = t.toLowerCase().replace(/["'`´’‘“”„״׳.?!-]/g, ''); return /(^|\s)(?:[הלבומשכ]{0,2})(מקלט|מיגונית|ממ[דקמ]($|\s|ים)|מיגון|ממוג[ןנ]|מוג[ןנ]|מרחב)/.test(t) || /(^|\s)(shelter|safe ?room|protected|bunker|mamad|miklat)|ملج|ملاج|محص|መጠለያ|የተጠበቀ/.test(t); } }; let askedMe = false;   // looking for a shelter, not for a building
  let pickFirst = () => {}, asking = null, kind = '', hits = [], cur = -1;
  function ask(key) {
    asking = key; askedMe = false; kind = ''; $('q').value = ''; $('q').ariaLabel = $('q').placeholder = key === 'here' ? T`באיזה בניין אתה נמצא?` : key === 'to' || key === 'class' ? T`בניין, חדר, מחלקה או נ״צ` : T`מאיפה יוצאים?`;
    $('find').hidden = false; if (!history.state?.find) history.pushState({ find: 1 }, ''); search(); $('q').focus();
  }
  function shut() { if ($('find').hidden) return; $('find').hidden = true; $('q').blur(); }
  const leave = () => history.state?.find ? history.back() : shut();
  addEventListener('popstate', () => { if (!$('find').hidden) shut(); else if (car) shutCar(); else if (fp) shutStreet(); else if (!$('when').hidden) shutWhen(); else if (legal) { legal = false; show(); } else shutEdit(); });
  const recent = () => load('recent', []).map(byId).filter(Boolean).map(p => p.type === 'point' ? point(p.lat, p.lon) : p);
  function search() {
    let text = $('q').value.trim().toLowerCase().replace(/^(בניין|building|مبنى|ሕንፃ)\s*/, ''); const spot = E.parsePoint(text), inRoom = text.match(/^(\d{3,4}[abאב]?)\s*(?:[/\-,]|\s(?:חדר|כיתה|אולם|room|hall|قاعة|غرفة|ክፍል))\s*(\S.*)$/); let roomText = ''; if (!spot && inRoom) { text = inRoom[1]; roomText = inRoom[2]; }
    const words = text.split(/\s+/).filter(Boolean), other = asking === 'to' ? sel.from : asking === 'from' ? sel.to : null;
    hits = PLACES.filter(p => p.id !== other?.id && (!kind || (SAME[p.type] ?? p.type) === kind)).filter(p => words.every(w => p.find.toLowerCase().includes(w)));
    const wide_ = asking === 'from' || asking === 'usual', fits = spot && (wide_ || isNear(spot));
    pickFirst = () => spot ? fits && pick(point(spot.lat, spot.lon)) : hits[cur] ? pick(hits[cur]) : wide_ && text.length > 1 && geocode();
    const starts = p => !!text && String(p.num ?? '').toLowerCase().startsWith(text);
    const rank = { here: { building: 0, gate: 1, parking: 2, stop: 3 }, class: { building: 0, gate: 1, parking: 2, stop: 3 }, usual: { gate: 0, parking: 1, stop: 2, building: 3 }, from: { gate: 0, parking: 1, stop: 2, building: 3 }, to: { building: 0, gate: 1, parking: 2, stop: 3 } }[asking];
    const named = p => words.every(w => p.label.toLowerCase().includes(w));
    hits.sort((a, b) => starts(b) - starts(a) || named(b) - named(a) || (text ? 0 : (rank[a.type] ?? 4) - (rank[b.type] ?? 4)));
    cur = text && hits.length ? 0 : -1;
    $('kinds').replaceChildren(...KINDS.map(([k, t]) => { const b = el('button', { type: 'button', textContent: t, onclick: () => { kind = k; search(); } }); b.setAttribute('aria-pressed', k === kind); return b; }));
    $('clear').hidden = !$('q').value;
    const why = p => LANG !== 'he' || !text || named(p) || !p.words ? '' : p.words.split(',').find(t => words.some(w => t.toLowerCase().includes(w)))?.trim() ?? '';   // what matched, when it is not in the name
    const pick = p => { choose(asking, p, roomText); leave(); }, row = p => { const r = line(p, title(p), p.type === 'parking' ? p.where : p.type === 'building' && roomText ? T`חדר ${roomText}` : p.type === 'bus' ? T`תחנת אוטובוס, קוד ${p.code}` : p.type === 'inner' ? p.where : why(p), p.type === 'parking' ? lotEnd(p) : null, () => pick(p)); r.setAttribute('role', 'option'); r.setAttribute('aria-selected', p === hits[cur]); return r; }, out = [];
    if (spot) out.push(fits ? line(point(spot.lat, spot.lon), T`נקודה ${spot.lat.toFixed(5)}, ${spot.lon.toFixed(5)}`, T`נ״צ`, null, () => pick(point(spot.lat, spot.lon))) : hint(T`הנקודה הזו רחוקה מהקמפוס.`));
    if (asking === 'from' && !text && !kind) out.push(line({ type: 'me' }, T`המיקום שלי`, T`לפי ה-GPS של הטלפון`, null, () => { leave(); gps(true); }));
    if (wide_ && !text && !kind) out.push(...load('places', []).map(p => line(p, p.label, p.more, null, () => pick(p))));
    out.push(...hits.map(row));
    if (wide_ && !spot && text.length > 1) out.push(...found.for === text ? found.list.length ? found.list.map(p => line(p, p.label, p.more, null, () => { save('places', [p, ...load('places', []).filter(x => x.id !== p.id)].slice(0, 5)); pick(p); })) : [hint(found.wait ? T`מחפש…` : found.fail ? T`אין חיבור לשירות הכתובות. כדאי לבדוק את האינטרנט.` : T`לא נמצאה כתובת כזו. כדאי לכתוב רחוב, מספר ועיר.`)] : [el('button', { className: 'act main wideb', type: 'button', textContent: T`חיפוש כתובת: ${$('q').value.trim()}`, onclick: geocode })]);
    if (wide_ && !text) out.unshift(hint(T`אפשר לכתוב כתובת או עיר בכל הארץ. הכתובת נשלחת לשירות החיפוש של OpenStreetMap.`));
    if (!text && asking !== 'from') out.push(hint(T`אפשר גם להקליד בניין וחדר, למשל 504/12, או להדביק נ״צ, למשל 32.0677, 34.8426 או 185290/663882.`));
    if (!hits.length && !spot && !wide_) out.push(hint(T`לא נמצא מקום כזה. אפשר לחפש לפי מספר בניין, מחלקה או שם.`));
    if ((asking === 'to' || asking === 'from') && SHELTER.test($('q').value)) {
      const here = [me, sel.from].find(p => p && !far(p)) ?? me, go = p => { leave(); setTimeout(() => here ? goSafe(p, here) : (safe = true, choose('to', p)), 60); };
      if (here) { const { open, shut } = bySafe(here); pickFirst = () => open[0] && go(open[0].p); out.splice(0, out.length, ...nearestSafe(here, go), ...[...open.slice(1), ...shut].map(x => line(x.p, x.p.name, safeLines(C.shelters[x.p.id]), el('span', { className: 'e', textContent: awayFrom(x) }), () => go(x.p))), safeNote()); }
      else {
        if (watch == null && !askedMe) { askedMe = true; gps(false); } const wait = watch != null; pickFirst = () => {};
        out.splice(0, out.length, hint(wait ? T`מאתר את המיקום שלך כדי למצוא את המקלט הקרוב ביותר…` : T`בלי המיקום שלך אי אפשר לדעת מה המקלט הקרוב ביותר. זו הרשימה המלאה.`), ...(wait ? [] : [el('button', { className: 'act main wideb', type: 'button', textContent: T`מציאת המקלט הקרוב אליי`, onclick: () => { gps(false); search(); } })]), whereAmI(), ...SAFE.map(p => line(p, p.name, safeLines(C.shelters[p.id]), null, () => go(p))), safeNote());
      }
    }
    $('hits').replaceChildren(...out); $('hits').scrollTop = 0;
  }
  /* ---------- addresses and roads, from OpenStreetMap services; no key ---------- */
  const NET = inApp ? { tile: (z, x, y) => `/net/tile/${z}/${x}/${y}.png`, route: p => `/net/osrm/route/${p}`, table: p => `/net/osrm/table/${p}`, geo: q => `/net/geo?lang=${LANG}&q=${encodeURIComponent(q)}`, transit: q => `/net/transit?${q}`, foot: p => `/net/osrm/foot/${p}`, names: (x, y) => `/net/names/${x}/${y}`, news: n => `/net/news/${n}` }
    : { names: (x, y) => `https://vector.openstreetmap.org/shortbread_v1/14/${x}/${y}.mvt`, tile: (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`, route: p => `https://routing.openstreetmap.de/routed-car/route/v1/driving/${p}?overview=false&steps=true&geometries=polyline&alternatives=${p.split(';').length > 2 ? 'false' : 3}`, transit: q => `https://api.transitous.org/api/v1/plan?${q}&numItineraries=6&detailedTransfers=false`, foot: p => `https://routing.openstreetmap.de/routed-foot/route/v1/driving/${p}?overview=full&geometries=polyline&steps=false`, table: p => `https://routing.openstreetmap.de/routed-car/table/v1/driving/${p}?sources=0&annotations=duration`, geo: q => `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=il,ps&limit=8&accept-language=${LANG}&q=${encodeURIComponent(q)}` };
  let found = { for: null, list: [] };
  async function geocode() {
    const key = $('q').value.trim().toLowerCase().replace(/^(בניין|building|مبنى|ሕንፃ)\s*/, ''), mine = found = { for: key, list: [], wait: true }; search();
    try { const r = await json(NET.geo($('q').value.trim())); mine.list = r.map(x => { const parts = String(x.display_name).split(',').map(s => s.trim()).filter(s => !/^\d{5,7}$/.test(s)), num = /^\d+[א-ת]?$/; if (num.test(parts[0]) && parts[1]) parts.splice(0, 2, `${parts[1]} ${parts[0]}`); else if (num.test(parts[1]) && parts[2]) parts.splice(1, 2, `${parts[2]} ${parts[1]}`); return { id: `@${(+x.lat).toFixed(5)},${(+x.lon).toFixed(5)}`, type: 'place', label: parts.slice(0, 2).join(', '), more: parts.slice(2, 5).join(', '), lat: +x.lat, lon: +x.lon }; }).filter((p, i, a) => a.findIndex(q => q.label === p.label && q.more === p.more) === i); }
    catch { mine.fail = true; }
    mine.wait = false; if (found === mine && !$('find').hidden) search();
  }
  const keyOf = p => `${p.lat.toFixed(4)},${p.lon.toFixed(4)}`, tables = new Map(), roads = new Map();
  /** A cached answer for this starting place, or one within 400 m of it. */
  const nearby = (map, p, tail = '') => map.get(keyOf(p) + tail) ?? [...map].filter(([k, v]) => v.from && k.endsWith(tail) && E.dist(v.from, p) < 400).map(x => x[1]).pop();
  function ask4(map, p, tail, url, read) {                                  // one request for each question; a failed one may be tried again after 15 seconds
    const have = nearby(map, p, tail); if (have && !(have.fail && Date.now() - have.at > (map === transits ? 60000 : 15000))) return have;
    const v = { from: { lat: p.lat, lon: p.lon }, wait: true, at: Date.now() }; map.set(keyOf(p) + tail, v);
    json(url).then(r => { if (r.code !== 'Ok' && !r.itineraries) throw 0; Object.assign(v, read(r)); }).catch(() => { v.fail = true; }).finally(() => { v.wait = false; v.at = Date.now(); if (sel.from && sel.to && !car && !fp) { const was = options[chosen]?.mode; lastPlan = compute(); options = lastPlan.list; lastPlan.car ? rechoose() : chosen = Math.max(0, options.findIndex(o => o.mode === was)); if (tail) fit(); } show(); size(level); });
    return v;
  }
  const LL = p => `${p.lon.toFixed(5)},${p.lat.toFixed(5)}`, PARKED = 4;     // minutes to park and goAt the car park
  const DRIVE = C.around.drive.map(d => ({ ...d, gate: C.gates.find(g => g.num === d.num) }));
  const driveTimes = p => ask4(tables, p, '', NET.table([p, ...C.parking, ...DRIVE.map(d => d.gate)].map(LL).join(';')), r => ({ min: r.durations[0].slice(1).map(s => s == null ? null : s / 60) }));
  const roadTo = (p, end, via) => ask4(roads, p, '>' + end.id + (via ? `~${LL(via)}` : ''), NET.route([p, ...(via ? [via] : []), end].map(LL).join(';')), r => ({ guides: r.routes.map(E.driveGuide).sort((a, b) => a.min - b.min), snap: snapOf(r) }));
  const snapOf = r => { const w = r.waypoints?.[0]; return w?.location ? { lat: w.location[1], lon: w.location[0], off: w.distance } : null; };
  /* on foot outside the campus, over the paths of OpenStreetMap; a straight line when the service does not answer */
  const feet = new Map(), PACE = 80, footWay = (p, end) => ask4(feet, p, `>${keyOf(end)}~${LL(p)}`, NET.foot(`${LL(p)};${LL(end)}`), r => E.footPath(r, p, end)), straight = (p, end) => ({ path: [[p.lat, p.lon], [end.lat, end.lon]], meters: Math.round(E.dist(p, end) * 1.25) });
  const footLeg = (p, end, speed = 1) => { const w = footWay(p, end), f = w.path ? w : w.fail ? straight(p, end) : null; return f ? { kind: 'walk', min: f.meters / PACE / speed, meters: f.meters, path: f.path } : null; };
  /** Walking all the way: outside to the open gate that suits the building, and inside over the campus paths. */
  function footPlan(from, to, at) {
    const o = { at, pace: +$('pace').value, noSteps: $('nosteps').checked }, best = C.gates.filter(g => g.foot && E.gateOpen(g, at)).map(g => ({ g, w: E.route(g, to, 'walk', o) })).filter(x => x.w).sort((a, b) => E.dist(from, a.g) * 1.25 + a.w.meters - E.dist(from, b.g) * 1.25 - b.w.meters)[0]; if (!best) return { list: [] };
    const out = footLeg(from, best.g, best.w.meters > 50 ? best.w.meters / best.w.min / PACE : 1); if (!out) return { wait: true, list: [] };
    const leg = { kind: 'walk', min: out.min + best.w.min, meters: out.meters + best.w.meters, path: [...out.path, ...best.w.path], final: true }; return { list: [{ mode: 'walk', total: leg.min, gate: best.g, legs: [leg] }] };
  }
  /** Extra time for traffic. The road service knows nothing about it, so this is a rule of thumb that the user can change. */
  const jamFor = t => { const s = load('jam', 'auto'); return s !== 'auto' ? s : t.dow < 5 && (t.min >= 420 && t.min < 600 || t.min >= 930 && t.min < 1170) ? .5 : t.dow === 6 ? .05 : .2; };
  /** Drive to a car park, park, walk to the door. The nearest car park to the door with free spaces comes first; with an entry permit, the internal ones. */
  function carPlans(from, to, t, soon) {
    const d = driveTimes(from); if (!d.min) return { wait: !d.fail, fail: d.fail, list: [] }; const jam = jamFor(t), foot = lot => E.route(lot, to, 'walk', { at: t, pace: +$('pace').value, noSteps: $('nosteps').checked }), sure = l => l && !old(l);
    const list = C.parking.map((lot, i) => { const w = d.min[i] != null && foot(lot); if (!w) return null; const s = soon && spaces({ ...lot, type: 'parking' }); return { lot, end: lot, walk: w, free: d.min[i], drive: d.min[i] * (1 + jam), full: sure(s) && s.status === 'full' }; });
    if (load('permit', false)) for (const lot of C.around.inner) {
      const w = foot(lot), ways = w ? DRIVE.map((g, i) => { const m = d.min[C.parking.length + i], leg = m != null && E.carGateOpen(g, t) && E.route(g.gate, lot, 'car', { at: t }); return leg && { lot, end: g.gate, gate: g.num, leg, walk: w, free: m + leg.min, drive: m * (1 + jam) + leg.min, inner: true }; }).filter(Boolean) : [];
      list.push(ways.sort((a, b) => a.drive - b.drive)[0]);
    }
    return { jam, list: list.filter(Boolean).map(c => ({ ...c, total: c.drive + PARKED + c.walk.min })).sort((a, b) => !!b.inner - !!a.inner || !!a.full - !!b.full || a.walk.min - b.walk.min) };
  }
  /** The road to a car park: the one that was picked, or one that keeps off the roads to avoid. */
  const keepsOff = g => ![...avoid].some(n => (g.roads.get(n) ?? []).reduce((a, [x, y]) => a + y - x, 0) > 250);
  function roadFor(from, c) {
    const r = roadTo(from, c.end); if (!r.guides) return { wait: r.wait, fail: r.fail }; let list = r.guides, stuck = false;
    if (avoid.size) { let ok = list.filter(keepsOff); if (!ok.length) { const more = [...avoid].flatMap(n => E.detours(list[0], n)).map(v => roadTo(from, c.end, v)); if (more.some(m => m.wait && !m.guides)) return { wait: true }; ok = more.flatMap(m => m.guides ?? []).filter(keepsOff).sort((a, b) => a.min - b.min).slice(0, 2); } if (ok.length) list = ok; else stuck = true; }
    const g = list[roadPick] ?? list[0]; return { snap: r.snap, list, pick: list.indexOf(g), stuck, guide: c.inner ? E.driveInside(g, c.leg, c.gate) : g, plain: g };
  }
  /* public transport, planned by Transitous with the timetable of the Ministry of Transport */
  const transits = new Map(), MINUTE = 6e4, minuteNow = () => Math.floor(Date.now() / MINUTE) * MINUTE;
  const RAIL = { id: 'il-Israel-MOT_37358', lat: 32.083714, lon: 34.79825 };   // Tel Aviv Savidor Center station
  function busPlans(from, to, at, by, after) {                             // by: the latest arrival; after: the earliest start
    const base = after ?? minuteNow();
    const t = by ?? after ?? Math.floor(Date.now() / 3e5) * 3e5, iso = new Date(t).toISOString().replace(/\.\d+/, ''), q = `fromPlace=${from.lat.toFixed(5)},${from.lon.toFixed(5)}&toPlace=${to.lat.toFixed(5)},${to.lon.toFixed(5)}&time=${iso}&arriveBy=${!!by}`, v = ask4(transits, from, `>${to.id}|${iso}|${by ? 1 : 0}`, NET.transit(q), r => ({ raw: r, q }));
    if (!v.raw) return { wait: !v.fail, fail: v.fail, list: [] };
    const train = v.raw.itineraries.some(it => it.legs.some(l => /RAIL/.test(l.mode))), w = !train && E.dist(from, RAIL) > 7000 ? ask4(transits, from, `>${to.id}|${iso}|${by ? 1 : 0}|rail`, NET.transit(`${v.q}&via=${RAIL.id}`), r => ({ raw: { itineraries: r.itineraries.filter(it => it.legs.some(l => /RAIL/.test(l.mode))).slice(0, 3) } })) : null;
    const o = { at, by, pace: +$('pace').value, noSteps: $('nosteps').checked }, key = JSON.stringify(o) + !!w?.raw; if (v.key !== key) { v.key = key; v.list = E.transit({ itineraries: [...v.raw.itineraries, ...(w?.raw?.itineraries ?? [])] }, to, o); } const more = w?.wait, noTrain = w?.fail;
    return { more, noTrain, list: by ? v.list : v.list.filter(x => x.start > Date.now() - 2 * MINUTE).map(x => ({ ...x, total: (x.finish - (x.start - base > 90 * MINUTE ? x.start : base)) / MINUTE })) };
  }
  /* ---------- news flashes about blocked roads ---------- */
  let news = [], newsAt = 0, newsFail = false; const avoid = new Set(); let roadPick = 0, busPick = null;
  async function pollNews() {
    if (!inApp) return; const got = await Promise.allSettled(['ynet', 'walla'].map(async n => { const r = await fetch(NET.news(n), { signal: AbortSignal.timeout?.(12000) }); if (!r.ok) throw 0; return E.roadNews(await r.text()).map(x => ({ ...x, by: n })); }));
    const ok = got.filter(x => x.status === 'fulfilled'); newsFail = !ok.length; if (ok.length) { newsAt = Date.now(); news = ok.flatMap(x => x.value).sort((a, b) => b.at - a.at).filter((x, i, a) => a.findIndex(y => y.title === x.title) === i); }
    if (car) { const n = concerns(car.g)[0]; if (n && !car.news?.has(n.title)) { (car.news ??= new Set()).add(n.title); car.warn = n.title; if (load('voice', true)) say(V`שימו לב, דיווח על חסימה או עומס בדרך.`); } } else show();
  }
  const concerns = g => news.filter(n => n.near || n.roads.some(r => g?.roads.has(r))), KIND = { block: T`חסימה`, demo: T`הפגנה`, jam: T`עומס` }, ago = t => { const m = Math.round((Date.now() - t) / MINUTE); return m < 60 ? T`לפני ${mins(m)}` : T`לפני ${Math.round(m / 60)} שעות`; };
  const flash = n => el(n.link ? 'a' : 'div', { className: 'r news', ...(n.link ? { href: n.link, target: '_blank', rel: 'noopener' } : {}) }, el('span', { className: 'tag gate', textContent: '!' }), el('span', { lang: 'he', dir: 'rtl' }, n.title, el('span', { className: 'sub', textContent: `${KIND[n.kind]}, ${ago(n.at)}, ${n.by}` })));
  /** What is reported on the roads: first what may touch this way, then the rest. */
  function newsPart(g, soon) {
    if (!inApp || !soon) return []; const mine = concerns(g), rest = news.filter(n => !mine.includes(n)), out = [el('h3', { textContent: T`דיווחים על הדרכים` })];
    if (newsFail && !newsAt) return [...out, hint(T`לא התקבלו דיווחים. כדאי לבדוק את האינטרנט.`)]; if (!newsAt) return [...out, hint(T`טוען דיווחים…`)];
    out.push(...mine.map(flash)); const numbers = [...new Set(mine.filter(n => n.kind !== 'jam').flatMap(n => n.roads))].filter(n => g?.roads.has(n) && !avoid.has(n));
    for (const n of numbers) out.push(el('button', { className: 'act', type: 'button', textContent: T`מסלול שעוקף את כביש ${n}`, onclick: () => { avoid.add(n); roadPick = 0; changed(); } }));
    if (!mine.length) out.push(hint(T`אין דיווח על חסימה, הפגנה או עומס שנוגע לדרך הזו.`)); if (rest.length) out.push(el('details', {}, el('summary', { textContent: T`דיווחים נוספים בארץ (${rest.length})` }), ...rest.slice(0, 8).map(flash)));
    return [...out, hint(T`מתוך המבזקים של ynet ו-וואלה ב-6 השעות האחרונות. ייתכן שחסימה לא דווחה, או שכבר נפתחה.`)];
  }

  $('q').oninput = search; $('clear').onclick = () => { $('q').value = ''; search(); $('q').focus(); }; $('back').onclick = leave;
  $('qf').onsubmit = e => { e.preventDefault(); pickFirst(); };
  $('find').onkeydown = e => {
    if (e.key === 'Escape') return leave();
    if (!/^Arrow(Up|Down)$/.test(e.key) || !hits.length) return;
    e.preventDefault(); const rows = [...$('hits').querySelectorAll('[role=option]')]; rows[cur]?.setAttribute('aria-selected', 'false');
    cur = (cur + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length; rows[cur].setAttribute('aria-selected', 'true'); rows[cur].scrollIntoView({ block: 'nearest' });
  };
  $('from').onclick = () => ask('from'); $('to').onclick = () => ask('to');
  $('swap').onclick = () => { if (sel.from?.type === 'me') stopGps(); [sel.from, sel.to] = [sel.to, sel.from]; if (sel.to?.type === 'me') { sel.to = null; } changed(); };

  /* ---------- my location ---------- */
  function stopGps() { if (watch != null) navigator.geolocation.clearWatch(watch); watch = null; $('gps').classList.remove('on'); }
  function gps(asStart) {
    const fail = t => { stopGps(); if (sel.from?.type === 'me') sel.from = null; note = t; if (tab !== 'go') setTab('go'); changed(); if (!$('find').hidden) search(); };
    if (!navigator.geolocation) return fail(T`אין גישה למיקום. אפשר לבחור נקודת מוצא מהרשימה.`);
    stopGps(); $('gps').classList.add('on'); if (asStart) { note = T`מאתר את המיקום שלך…`; changed(); }
    let first = true;
    let rough = false; const got_ = ({ coords: c }) => {
      me = { id: 'me', type: 'me', label: T`המיקום שלי`, lat: c.latitude, lon: c.longitude, acc: c.accuracy };
      const looking = !$('find').hidden && SHELTER.test($('q').value.trim()); if (!first) { if (looking && !(safeAt && E.dist(safeAt, me) < 15)) search(); if (safe && !(safeAt && E.dist(safeAt, me) < 15)) show(); return draw(); }
      first = false;
      if (E.dist(me, CENTRE) > 600000) { me = null; return fail(T`המיקום שלך רחוק מדי.`); }
      note = c.accuracy > 60 ? T`המיקום לא מדויק (כ-${Math.round(c.accuracy)} מ׳).` : '';
      if (asStart) { sel.from = me; changed(); } else { if (looking) search(); if (safe) show(); centre(me); }
    }, none = e => { if (!first && e.code !== 1) return; if (e.code !== 1 && !rough) { rough = true; if (watch != null) navigator.geolocation.clearWatch(watch); watch = navigator.geolocation.watchPosition(got_, none, { enableHighAccuracy: false, timeout: 15000, maximumAge: 120000 }); return; } fail(T`אין גישה למיקום. אפשר לבחור נקודת מוצא מהרשימה.`); };
    watch = navigator.geolocation.watchPosition(got_, none, { enableHighAccuracy: true, timeout: 9000, maximumAge: 30000 });
  }
  $('gps').onclick = () => gps(false); $('safe').onclick = () => openSafe();

  /* ---------- plan ---------- */
  let lotPick = null, car = null;                                          // the car park the user chose; the drive under way
  const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jerusalem' }).format(new Date()), daysTo = iso => Math.round((Date.parse(iso + 'T00:00Z') - Date.parse(today() + 'T00:00Z')) / 864e5), dowOf = iso => new Date(iso + 'T00:00Z').getUTCDay();   // whole days; iso: 2027-02-14
  const inMin = t => +t.slice(0, 2) * 60 + +t.slice(3), dayIn = n => new Date(Date.parse(today() + 'T00:00Z') + n * 864e5).toISOString().slice(0, 10), noTime = () => { hour = ''; when = null; goAt = exam = false; };
  /** A date and a time on the clock in Israel, as a moment; right also across the change to summer time. */
  const epoch = (iso, t) => { const g = Date.parse(iso + 'T00:00Z') + (inMin(t) - 120) * MINUTE, d = (inMin(t) - E.israel(new Date(g)).min + 2160) % 1440 - 720; return g + d * MINUTE; };
  const extraMin = () => (exam ? EXAM : MARGIN) + (room ? FIND : 0);       // minutes in hand, and to find the room
  function compute() {
    let now = E.israel(), target = null, dep = null, at = now, planned = false; const wait = hour ? (epoch(when, hour) - minuteNow()) / MINUTE : 0;
    if (hour && wait < (goAt ? 0 : -180)) noTime();                        // it has passed
    if (hour && goAt) { at = now = { dow: dowOf(when), min: inMin(hour) }; dep = { ...now, wait }; planned = wait > 5; }
    else if (hour) {
      target = inMin(hour); const dow = dowOf(when);
      planned = wait > 40;                                                 // too far ahead for live arrivals
      if (planned) at = { dow, min: Math.max(0, target - 20) };
      target = { min: target, wait, dow, tomorrow: when !== today() };
    }
    const live = fresh() ? data : null;
    if (far(sel.from)) {
      const soon = wait < 180, p = carPlans(sel.from, sel.to, at, soon), c = p.list.find(x => x.lot.id === lotPick) ?? p.list[0], by = target && target.wait > 0 ? minuteNow() + (target.wait - extraMin()) * MINUTE : null, bus = busPlans(sel.from, sel.to, at, by, dep && minuteNow() + wait * MINUTE), list = [];
      if (c) { const r = roadFor(sel.from, c), jam = Math.max(p.jam, soon && concerns(r.guide).some(n => n.kind === 'jam') ? .5 : 0), inside = c.leg?.min ?? 0, drive = r.plain ? r.plain.min * (1 + jam) + inside : c.drive, free = r.plain ? r.plain.min + inside : c.free, first = r.snap?.off > 40 ? footLeg(sel.from, r.snap) : null, total = (first?.min ?? 0) + drive + PARKED + c.walk.min;
        list.push({ mode: 'car', total, pick: { ...c, drive, free, total }, jam, road: r, first, legs: [...(first ? [first] : []), { kind: 'drive', min: drive, path: r.guide?.pts ?? [], guide: r.guide }, { kind: 'park', min: PARKED }, { kind: 'walk', min: c.walk.min, meters: c.walk.meters, path: c.walk.path }] }); }
      const noRoad = !p.wait && (!c || list[0]?.road.fail), on = E.dist(sel.from, sel.to) < (noRoad ? 12000 : 6000), foot = on ? footPlan(sel.from, sel.to, at) : null; if (noRoad) list.splice(0);
      list.push(...bus.list, ...(foot?.list ?? [])); return { now, target, dep, planned, soon, live: false, car: p, noRoad, bus, foot, list };
    }
    const list = E.plan(sel.from, sel.to, { at, planned, live, age: live ? (Date.now() - got) / 60000 : 0, pace: +$('pace').value, noSteps: $('nosteps').checked });
    const w = list.find(o => o.mode === 'walk'); if (w?.outside > 80 && E.offPath(sel.from) > 40) { const f = footPlan(sel.from, sel.to, at).list[0]; if (f) Object.assign(w, { total: f.total, legs: f.legs, outside: 0 }); }   // outside the campus: over real paths once the service answers
    return { now, target, dep, planned, live: !!live, list };
  }
  function choose(key, p, inRoom = '') {
    if (key === 'class') { draft.to = isObj(p) ? p : p.id; if (inRoom) $('croom').value = inRoom; return drawEdit(); }
    if (key === 'here') { sel.from = p; note = ''; return openSafe(true); }
    if (key === 'usual') { save('usual', isObj(p) ? p : p.id); return show(); }
    sel[key] = p; safeTo = safe && key === 'to' ? p.id : key === 'to' ? null : safeTo; safe = false; note = ''; peek = null; lotPick = busPick = null; roadPick = 0; avoid.clear(); if (key === 'from') stopGps();
    if (key === 'to') { room = inRoom; if (exam) noTime(); save('recent', [isObj(p) ? p : p.id, ...load('recent', []).filter(x => (x.id ?? x) !== p.id)].slice(0, 6)); }
    if (tab !== 'go') setTab('go'); changed();
  }
  function changed() {                                                     // the places or the preferences changed: new plan, map on the route
    lastPlan = sel.from && sel.to ? compute() : null; options = lastPlan?.list ?? [];
    rechoose(); show(); size(1); sel.to ? fit() : draw(); showLive();
  }
  /** The same way as before when it is still there, else the kind of way the user prefers. */
  function rechoose() { if (!lastPlan?.car) return pickMode(); const want = load('farmode', 'car'), i = options.findIndex(o => o.mode === want && (want === 'car' || !busPick || idOf(o) === busPick)); chosen = i >= 0 ? i : options.findIndex(o => o.mode === want); if (chosen < 0 && !lastPlan.car.wait && want === 'car') chosen = options.findIndex(o => o.mode === 'walk'); }   // no road where the user stands: on foot
  const idOf = o => o.lines.join() + '@' + o.start;
  function pickMode() { const like = options.findIndex(o => o.mode === load('mode', '')); chosen = like >= 0 ? like : Math.max(0, options.findIndex(o => o.mode === 'walk' || o.mode === 'shuttle')); }
  for (const id of ['pace', 'nosteps']) $(id).addEventListener('change', () => { save('pace', $('pace').value); save('steps', $('nosteps').checked); changed(); });
  /* when to set out or to arrive */
  let whenKind = 'by';                                                         // in the form: now, go or by
  function drawWhen() { $('wkind').replaceChildren(...[['now', T`יציאה עכשיו`], ['go', T`יציאה ב…`], ['by', T`להגיע עד…`]].map(([k, t]) => { const b = el('button', { type: 'button', textContent: t, onclick: () => { whenKind = k; drawWhen(); $('wkind').children[['now', 'go', 'by'].indexOf(k)].focus(); } }); b.setAttribute('aria-pressed', k === whenKind); return b; })); $('wfields').hidden = whenKind === 'now'; $('wwarn').hidden = true; }
  /** The day in words and the date as day.month.year: the browser may write it the American way. */
  const sayDate = id => { const v = $(id).value; $(id + 'text').textContent = v ? `${DAYS[dowOf(v)]}, ${+v.slice(8)}.${+v.slice(5, 7)}.${v.slice(0, 4)}` : ''; }; for (const id of ['date', 'cdate']) $(id).oninput = () => sayDate(id);
  function openWhen() {
    const t = (Math.floor(E.israel().min / 30) + 2) * 30; whenKind = hour && goAt ? 'go' : 'by'; $('date').min = today(); $('date').value = when ?? dayIn(t >= 1440 ? 1 : 0); $('time').value = hour || clock(t % 1440); sayDate('date');
    $('when').hidden = false; history.pushState({ when: 1 }, ''); drawWhen(); $('wkind').children[whenKind === 'go' ? 1 : 2].focus();
  }
  function shutWhen() { $('when').hidden = true; $('timebox').focus(); }
  $('timebox').onclick = openWhen; $('wback').onclick = () => history.back(); $('when').onkeydown = e => { if (e.key === 'Escape') history.back(); };
  $('wf').onsubmit = e => {
    e.preventDefault(); const d = $('date').value, t = $('time').value, miss = whenKind === 'now' ? '' : !d ? T`צריך לבחור תאריך.` : !t ? T`צריך לבחור שעה.` : epoch(d, t) < minuteNow() ? T`השעה הזו כבר עברה. אפשר לבחור תאריך או שעה מאוחרים יותר.` : '';
    $('wwarn').textContent = miss; $('wwarn').hidden = !miss; if (miss) return;
    if (whenKind === 'now') noTime(); else { if (d !== when || t !== hour || whenKind === 'go') exam = false; when = d; hour = t; goAt = whenKind === 'go'; } busPick = null; changed(); history.back();
  };
  const dateText = iso => iso === today() ? '' : iso === dayIn(1) ? T`מחר` : `${+iso.slice(8)}.${+iso.slice(5, 7)}`, whenText = () => [dateText(when), hour].filter(Boolean).join(' ');
  const timeLink = () => hour ? [el('button', { className: 'link', type: 'button', textContent: goAt ? T`ביטול שעת היציאה` : T`ביטול שעת ההגעה`, onclick: () => { noTime(); changed(); } })] : [];
  const NAME = { walk: T`ברגל`, shuttle: T`שאטל`, bike: T`אופניים`, ebike: T`אופניים חשמליים`, scooter: T`קורקינט` };
  const DAYS = [T`יום א׳`, T`יום ב׳`, T`יום ג׳`, T`יום ד׳`, T`יום ה׳`, T`יום ו׳`, T`שבת`], dayOf = (dow, wait, now) => wait < 1440 - now.min ? T`היום` : wait < 2880 - now.min ? T`מחר` : DAYS[dow] + (wait > 8640 - now.min ? ' ' + new Date(Date.now() + wait * 6e4).toLocaleDateString('en-GB', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'numeric' }) : '');

  const NAME_BY = { car: T`ברכב`, walk: T`ברגל`, shuttle: T`בשאטל`, bike: T`באופניים`, ebike: T`באופניים חשמליים`, scooter: T`בקורקינט`, transit: T`באוטובוס` };

  /* ---------- what the sheet shows ---------- */
  const QUICK = ['504', '304', '107', '401', '502', '1005'];
  const classes = () => load('classes', []).filter(c => byId(c.to)), MARGIN = 3, FIND = 2, EXAM = 15;   // minutes: in hand, and to find the room
  function coming() {                                                     // my classes by time, the nearest first
    const now = E.israel(), out = [];
    for (const c of classes()) if (c.date) { const m = +c.time.slice(0, 2) * 60 + +c.time.slice(3), wait = daysTo(c.date) * 1440 + m - now.min; if (wait > -15) out.push({ c, d: dowOf(c.date), m, wait, now, place: byId(c.to), exam: true }); } else for (const d of c.days) { const m = +c.time.slice(0, 2) * 60 + +c.time.slice(3); let wait = (d - now.dow + 7) % 7 * 1440 + m - now.min; if (wait < -15) wait += 7 * 1440; out.push({ c, d, m, wait, now, place: byId(c.to) }); }
    return out.sort((a, b) => a.wait - b.wait);
  }
  function leaveAt(n) {                                                    // when to set out for a class, from the usual starting place
    const from = sel.from ?? byId(load('usual', null)); if (!from || from.id === n.place.id) return null;
    const extra = (n.exam ? EXAM : MARGIN) + (n.c.room ? FIND : 0), when_ = { dow: n.d, min: Math.max(0, n.m - 20) };
    if (far(from)) {
      if (load('farmode', 'car') === 'transit') { if (n.wait > 1440 || n.wait <= extra) return null; const by = minuteNow() + (n.wait - extra) * MINUTE, b = busPlans(from, n.place, when_, by).list[0]; return b && b.finish <= by ? { at: n.now.min + (b.start - minuteNow()) / MINUTE, wait: (b.start - minuteNow()) / MINUTE, from, o: b } : null; }
      const c = carPlans(from, n.place, when_, n.wait < 180).list[0], all = c && c.total + extra; return c ? { at: n.m - all, wait: n.wait - all, from, o: { mode: 'car' } } : null;
    }
    const list = E.plan(from, n.place, { at: { dow: n.d, min: Math.max(0, n.m - 20) }, planned: n.wait > 40, pace: +$('pace').value, noSteps: $('nosteps').checked }), o = list.find(o => o.mode === load('mode', '')) ?? list.find(o => o.mode === 'walk'); if (!o) return null;
    return { at: n.m - o.total - extra, wait: n.wait - o.total - extra, from, o };
  }
  function toClass(n) { if (!sel.from) sel.from = byId(load('usual', null)) ?? null; if (sel.from?.id === n.place.id) sel.from = null; sel.to = n.place; room = n.c.room; when = n.exam ? n.c.date : dayIn(Math.floor((n.wait + n.now.min) / 1440)); goAt = false; exam = !!n.exam; lotPick = busPick = null; roadPick = 0; avoid.clear(); hour = n.c.time; note = ''; peek = null; if (tab !== 'go') setTab('go'); changed(); }
  const whereIs = (p, r) => `${brief(p.label)}${r ? T`, חדר ${r}` : ''}`;
  function classCard(n) {
    const l = leaveAt(n), late = l && l.wait < 0;
    return el('div', { className: 'next' }, el('p', { className: 'sub', textContent: `${n.exam ? T`מבחן` + ', ' : ''}${dayOf(n.d, n.wait, n.now)}, ${n.c.time}${n.c.end ? '–' + n.c.end : ''}` }), el('h2', { textContent: n.c.name || brief(title(n.place)) }), el('p', { textContent: whereIs(n.place, n.c.room) }),
      ...(l && n.exam ? [el('p', { className: 'sub', textContent: T`כולל רבע שעה לפני תחילת המבחן` })] : []), ...(l ? [el('p', { className: 'go' + (late ? ' late' : ''), textContent: late ? T`לצאת עכשיו` : T`לצאת ב-${clock(l.at)} ${NAME_BY[l.o.mode]}` })] : []), el('button', { className: 'act main', type: 'button', textContent: n.exam ? T`ניווט למבחן` : T`ניווט לשיעור`, onclick: () => toClass(n) }));
  }
  function home() {
    const r = recent(), list = [...r, ...QUICK.map(n => byId(n))].filter((p, i, a) => p && a.findIndex(q => q.id === p.id) === i).slice(0, 6), n = coming()[0];
    return [...(n ? [classCard(n)] : [el('h2', { textContent: T`להגיע בזמן לשיעור` }), el('button', { className: 'act main', type: 'button', textContent: T`הוספת שיעור`, onclick: () => openEdit() })]), el('h3', { textContent: r.length ? T`יעדים אחרונים ונפוצים` : T`יעדים נפוצים` }), el('div', { className: 'grid' }, ...list.map(p => el('button', { className: 'quick', type: 'button', onclick: () => choose('to', p) }, badge(p), el('span', { textContent: brief(title(p)).split(/[,،፣]/)[0] })))), safeButton(), hint(T`אפשר להקיש על כל מקום במפה ולנווט אליו.`), ...installPart(), hint(T`מה ששומרים כאן נשאר רק במכשיר הזה.`), legalLink()];
  }
  function mine() {
    const list = coming().filter((n, i, a) => a.findIndex(m => m.c.id === n.c.id) === i), u = byId(load('usual', null));
    const row = n => line(n.place, n.c.name || brief(title(n.place)), [whereIs(n.place, n.c.room), n.exam ? T`${dayOf(n.d, n.wait, n.now)}, בעוד ${Math.max(0, daysTo(n.c.date))} ימים` : n.c.days.map(d => DAYS[d]).join(', ')], el('span', { className: 'e', textContent: n.c.time }), () => openEdit(n.c)), exams = list.filter(n => n.exam), rest = list.filter(n => !n.exam), past = classes().filter(c => c.date && !exams.some(n => n.c.id === c.id));
    return [el('h2', { textContent: T`השיעורים והמבחנים שלי` }), ...(exams.length ? [el('h3', { textContent: T`מבחנים` }), ...exams.map(row)] : []), ...(rest.length ? [el('h3', { textContent: T`שיעורים` }), ...rest.map(row)] : []), ...(list.length ? [] : [hint(T`כאן שומרים שיעורים ומבחנים: בניין, חדר ושעה. האפליקציה תגיד מתי לצאת כדי להגיע בזמן.`)]),
      el('div', { className: 'acts' }, el('button', { className: 'act main', type: 'button', textContent: T`הוספת שיעור`, onclick: () => openEdit() }), el('button', { className: 'act', type: 'button', textContent: T`הוספת מבחן`, onclick: () => openEdit(null, true) }), el('button', { className: 'act', type: 'button', textContent: u ? T`מגיע בדרך כלל מ: ${brief(u.label)}` : T`מאיפה אני מגיע בדרך כלל?`, onclick: () => ask('usual') }), ...(past.length ? [el('button', { className: 'act', type: 'button', textContent: T`מחיקת מבחנים שעברו (${past.length})`, onclick: () => { save('classes', classes().filter(c => !past.includes(c) && !past.some(p => p.id === c.id))); show(); } })] : [])),
      hint(T`את מועדי המבחנים מזינים ידנית מתוך המידע האישי באתר האוניברסיטה. האפליקציה לא מתחברת אליו.`)];
  }
  /* the form of one class */
  let draft = null;
  function openEdit(c, isExam) { draft = c ? { ...c, days: [...c.days] } : { date: isExam ? today() : null, end: '', id: Date.now(), name: '', to: null, room: '', days: [E.israel().dow === 6 ? 0 : E.israel().dow], time: '' }; $('cname').value = draft.name; $('croom').value = draft.room; $('ctime').value = draft.time; { const x = !!draft.date; $('cdate').value = draft.date ?? ''; sayDate('cdate'); $('cdate').min = today(); $('cend').value = draft.end ?? ''; $('fdate').hidden = $('fend').hidden = !x; $('fdays').hidden = x; $('chead').textContent = x ? T`מבחן` : T`שיעור`; $('cwhat').textContent = x ? T`שם המבחן` : T`שם השיעור`; $('edit').setAttribute('aria-label', $('chead').textContent); } $('cdel').hidden = !c; $('cwarn').hidden = true; $('edit').hidden = false; history.pushState({ edit: 1 }, ''); drawEdit(); $('cname').focus(); }
  function shutEdit() { if ($('edit').hidden) return; $('edit').hidden = true; draft = null; show(); }
  function drawEdit() { $('cplace').textContent = draft.to ? brief(byId(draft.to).label) : T`בחירת בניין`; $('cdays').replaceChildren(...DAYS.slice(0, 6).map((d, i) => { const b = el('button', { type: 'button', textContent: d, onclick: () => { draft.days = draft.days.includes(i) ? draft.days.filter(x => x !== i) : [...draft.days, i].sort(); drawEdit(); } }); b.setAttribute('aria-pressed', draft.days.includes(i)); return b; })); }
  $('cplace').onclick = () => ask('class'); $('cback').onclick = () => history.back();
  $('ef').onsubmit = e => { e.preventDefault(); const c = { ...draft, name: $('cname').value.trim(), room: $('croom').value.trim(), time: $('ctime').value, ...(draft.date == null ? {} : { date: $('cdate').value, end: $('cend').value }) }, miss = !c.to ? T`צריך לבחור בניין.` : !c.time ? T`צריך לבחור שעה.` : c.date === '' ? T`צריך לבחור תאריך.` : c.date && c.end && c.end <= c.time ? T`שעת הסיום צריכה להיות אחרי ההתחלה.` : !c.date && !c.days.length ? T`צריך לבחור לפחות יום אחד.` : ''; $('cwarn').textContent = miss; $('cwarn').hidden = !miss; if (miss) return; save('classes', [...classes().filter(x => x.id !== c.id), c]); keep(); history.back(); };
  $('cdel').onclick = () => { save('classes', classes().filter(x => x.id !== draft.id)); history.back(); };

  /* ---------- shelters and protected rooms, from the list of the university ---------- */
  let safe = false, safeTo = null, safeAt = null, safeList = [];           // safe: the list is open; safeTo: the building that was chosen from it
  const LISTED = 'https://tiful.biu.ac.il/sites/tiful/files/shared/240501_khrbvt_brzl_-_tvknyt_mqlvt_vmkhsvt_.pdf', isSafe = id => ['shelter', 'room'].includes(C.shelters[id]?.kind), shutIn = id => ['all', 'kids'].includes(C.shelters[id]?.lock);
  const safeKind = s => s.kind === 'shelter' ? T`מקלט` : s.kind === 'room' ? T`מרחב מוגן` : T`אין מקלט פתוח. המקום המוגן ביותר בבניין`;
  const safeLines = s => s.kind === 'none' ? [T`אין מקלט בבניין.`] : [[safeKind(s) + (s.where ? ': ' + I18N.lookup(LANG, s.where) : ''), s.places ? T`${s.places} מקומות` : ''].filter(Boolean).join(', '), s.rooms ? s.rooms.includes(',') ? T`חדרים ${s.rooms}` : T`חדר ${s.rooms}` : '', s.lock === 'all' ? T`לפי הרשימה צריך שיפתחו אותו. ייתכן שהוא נעול.` : s.lock === 'part' ? T`חלק מהחדרים עשויים להיות נעולים.` : s.lock === 'kids' ? T`מיועד לילדי המעון.` : '', s.note ? I18N.lookup(LANG, s.note) : ''].filter(Boolean);
  function protection(p) {
    const s = C.shelters[p.id], go = id => { const b = byId(id); return line(b, b.name, safeLines(C.shelters[id]).slice(0, 1), null, () => tap(b)); };
    return [el('h3', { textContent: T`מיגון` }), ...(s ? safeLines(s) : [T`הבניין לא מופיע ברשימת המקלטים של האוניברסיטה.`]).map(t => el('p', { className: 'sub', textContent: t })), ...(s?.alt ? [hint(T`מקומות נוספים לפי הרשימה:`), ...s.alt.map(go)] : []), safeButton(), safeNote()];
  }
  const safeButton = () => el('button', { className: 'act wideb', type: 'button', textContent: T`מקלטים ומרחבים מוגנים קרובים`, onclick: openSafe });
  const safeNote = () => el('p', { className: 'hint' }, T`לפי רשימת אגף התפעול של האוניברסיטה, אוקטובר 2023. ייתכן שהיו שינויים. בזמן אזעקה פועלים לפי הנחיות פיקוד העורף והשילוט במקום.`, ' ', el('a', { href: LISTED, target: '_blank', rel: 'noopener', textContent: T`הרשימה הרשמית` }), ', ', el('a', { href: 'https://www.oref.org.il', target: '_blank', rel: 'noopener', textContent: T`פיקוד העורף` }));
  function openSafe(known) { if (tab !== 'go') setTab('go'); peek = null; safe = true; safeAt = null; show(); $('body').scrollTop = 0; size(1); draw(); if (known === true) centre(sel.from); else if (me) centre(me); else gps(false); }
  /** The buildings with a shelter or a protected room, by the walk to the door. */
  function bySafe(here) {
    if (!(safeAt && safeAt.id === here.id && E.dist(safeAt, here) < 15)) { safeAt = { ...here }; const out = far(here); safeList = SAFE.map(p => out ? { p, min: E.dist(here, p), far: true } : { p, min: p.id === here.id ? 0 : E.route(here, p, 'walk', { at: E.israel(), pace: +$('pace').value, noSteps: $('nosteps').checked })?.min }).filter(x => x.min != null).sort((a, b) => a.min - b.min); }
    return { open: safeList.filter(x => !shutIn(x.p.id)), shut: safeList.filter(x => shutIn(x.p.id)) };
  }
  const SAFE = C.buildings.filter(b => isSafe(b.id) && b.id !== '210').map(b => byId(b.id)), awayFrom = x => x.far ? km(x.min) : mins(Math.max(1, Math.ceil(x.min)));
  const whereAmI = () => el('button', { className: 'act wideb', type: 'button', textContent: T`אני אכתוב באיזה בניין אני`, onclick: () => ask('here') }), around_ = () => el('a', { className: 'act wideb', href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(T`מקלט ציבורי`)}`, target: '_blank', rel: 'noopener', textContent: T`מקלטים ציבוריים סביבי, ב-Google Maps` });
  function goSafe(p, here) { sel.from = here; if (here.id === p.id) { sel.from = null; return tap(p); } safe = true; choose('to', p); const w = options.findIndex(o => o.mode === 'walk'); if (w >= 0) { chosen = w; show(); fit(); } }
  /** In words: which one is the nearest, how far, where in the building; and a nearer one that may be locked. */
  function nearestSafe(here, go) {
    const { open, shut } = bySafe(here), x = open[0]; if (!x) return []; const s = C.shelters[x.p.id], mine = here === me, out = x.far;
    return [...(out ? [el('p', { className: 'warn', textContent: T`אתה מחוץ לקמפוס. בזמן אזעקה נכנסים למקום מוגן סמוך, ולא נוסעים לקמפוס.` }), around_()] : []), el('div', { className: 'nearest' }, el('h2', { textContent: out ? T`המקום המוגן הקרוב ביותר אליך בתוך הקמפוס` : s.kind === 'shelter' ? mine ? T`המקלט הקרוב ביותר אליך` : T`המקלט הקרוב ביותר` : mine ? T`המרחב המוגן הקרוב ביותר אליך` : T`המרחב המוגן הקרוב ביותר` }), el('p', { className: 'which', textContent: `${x.p.label}, ${awayFrom(x)}` }), ...safeLines(s).map(t => el('p', { className: 'sub', textContent: t })),
      el('button', { className: 'act main wideb', type: 'button', textContent: T`ניווט לכאן`, onclick: () => go(x.p) }), ...(shut[0]?.min < x.min ? [hint(T`קרוב יותר, אבל ייתכן שנעול: ${shut[0].p.label}, ${awayFrom(shut[0])}.`)] : []))];
  }
  function nearSafe() {
    const here = [me, sel.from, sel.to].find(p => p && !far(p)) ?? me;
    const row = x => { const { p, min } = x; return line(p, p.name, safeLines(C.shelters[p.id]), min == null ? null : el('span', { className: 'e', textContent: awayFrom(x) }), () => min == null ? tap(p) : goSafe(p, here)); };
    const out = [...(here ? nearestSafe(here, p => goSafe(p, here)) : [el('h2', { textContent: T`מקלטים ומרחבים מוגנים` })]), ...(note && here ? [el('p', { className: 'warn', textContent: note })] : [])];
    if (here) { const { open, shut } = bySafe(here); out.push(el('h3', { textContent: T`מקומות נוספים` }), el('p', { className: 'sub', textContent: here === me && far(me) ? T`המרחק הוא בקו ישר מהמיקום שלך.` : here === me ? T`הקרובים למיקום שלך. הזמן הוא עד הכניסה לבניין, בלי הירידה למקלט.` : T`הקרובים אל ${brief(here.label)}. הזמן הוא עד הכניסה לבניין, בלי הירידה למקלט.` }), ...open.slice(1, 5).map(row), el('h3', { textContent: T`ייתכן שנעולים` }), ...shut.slice(0, 4).map(row), el('details', {}, el('summary', { textContent: T`כל השאר` }), ...[...open.slice(5), ...shut.slice(4)].map(row))); }
    else out.push(hint(watch != null ? T`מאתר את המיקום שלך כדי למצוא את המקלט הקרוב ביותר…` : T`בלי המיקום שלך אי אפשר לדעת מה המקלט הקרוב ביותר. זו הרשימה המלאה.`), whereAmI(), ...SAFE.map(p => row({ p })));
    return [...out, safeNote(), el('button', { className: 'link', type: 'button', textContent: T`סגירה`, onclick: () => { safe = false; note = ''; show(); size(1); draw(); } })];
  }
  function card(p) {                                                      // what was tapped on the map
    const now = E.israel(), sub = [], n = p.type === 'stop' && fresh() ? data.stops.find(s => 's' + s.id === p.id)?.next : null, l = spaces(p);
    if (p.type === 'building') sub.push(T`בניין ${p.num}${p.words && LANG === 'he' ? '. ' + p.words : ''}`);
    if (p.type === 'bus') sub.push(T`תחנת אוטובוס, קוד ${p.code}`); if (p.type === 'inner') sub.push(p.where, T`החניה לבעלי אישור כניסה. אין נתון חי על מקומות פנויים.`); if (p.type === 'lot') sub.push(T`חניה מחוץ לקמפוס, לפי OpenStreetMap. לא ידוע אם היא פתוחה לציבור.`);
    if (p.type === 'point') { const b = C.buildings.map(b => [E.dist(b, p), b]).sort((a, b) => a[0] - b[0])[0]; if (b[0] < 90) sub.push(T`ליד בניין ${b[1].num}, ${brief(b[1].name)}`); }
    if (p.type === 'gate') sub.push(E.gateOpen(p, now) ? T`פתוח עכשיו` : T`סגור עכשיו`); if (p.type === 'parking') sub.push(p.where, !l ? T`אין נתון על מקומות פנויים` : T`${l.status === 'full' ? T`מלא` : l.free + T` מקומות פנויים`}, נכון ל-${at(l)}`);
    if (p.type === 'stop') { if (p.description) sub.push(p.name); sub.push(n ? n.minutes ? T`שאטל בעוד ${n.minutes} דק׳` : T`שאטל עכשיו` : T`אין זמן הגעה כרגע`); }
    return [el('h2', { textContent: p.type === 'building' ? p.name : p.type === 'stop' && p.description ? p.description : p.label }), ...sub.map(t => el('p', { className: 'sub', textContent: t })), el('div', { className: 'acts' }, el('button', { className: 'act main', type: 'button', textContent: T`ניווט לכאן`, onclick: () => { if (sel.from?.id === p.id) sel.from = null; choose('to', p); } }), el('button', { className: 'act', type: 'button', textContent: T`יציאה מכאן`, onclick: () => { if (sel.to?.id === p.id) sel.to = null; choose('from', p); } })), ...(p.type === 'building' ? protection(p) : []), ...(['bus', 'lot'].includes(p.type) ? [el('p', { className: 'hint' }, el('a', { href: `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}`, target: '_blank', rel: 'noopener', textContent: p.type === 'bus' ? T`קווים וזמנים ב-Google Maps` : T`פתיחה ב-Google Maps` }))] : []), el('button', { className: 'link', type: 'button', textContent: T`סגירה`, onclick: () => { peek = null; show(); size(1); draw(); } })];
  }
  const stab = e => { if (moved) return; const r = m.getBoundingClientRect(), x = view.x + (e.clientX - r.left) * view.w / r.width, y = view.y + (e.clientY - r.top) * view.w / r.width, p = point(32.0755 - y / 100000, 34.839 + x / KX); if (isNear(p)) tap(p); };
  const tap = p => { if (moved) return; peek = p; if (tab !== 'go') { tab = 'go'; } show(); $('body').scrollTop = 0; size(1); draw(); };
  function needStart() {
    const near = C.gates.filter(g => g.foot && E.gateOpen(g, E.israel())).slice(0, 8).map(g => byId(g.id));
    return [el('h2', { textContent: T`מאיפה יוצאים?` }), ...(note ? [el('p', { className: 'warn', textContent: note })] : []), line({ type: 'me' }, T`המיקום שלי`, T`לפי ה-GPS של הטלפון`, null, () => gps(true)), line({ type: 'place' }, T`כתובת או עיר בארץ`, T`ברכב עד החניון או בתחבורה ציבורית, ומשם ברגל`, null, () => ask('from')), ...C.parking.map(p => byId(p.id)).map(p => line(p, p.name, '', lotEnd(p), () => choose('from', p))), ...near.map(p => line(p, p.label, '', null, () => choose('from', p))), el('button', { className: 'r', type: 'button', onclick: () => ask('from') }, el('span', { className: 'tag stop', textContent: '…' }), el('span', { textContent: T`תחנה או בניין` }))];
  }
  const km = m => m >= 950 ? T`${(m / 1000).toFixed(m < 9950 ? 1 : 0)} ק״מ` : T`${Math.round(m / 50) * 50} מ׳`, long = m => m < 60 ? mins(m) : T`${Math.floor(m / 60)}:${String(Math.round(m % 60)).padStart(2, '0')} שעות`;
  /** What a ride is called: bus 64, train, light rail. */
  const rideName = l => /RAIL/.test(l.mode) ? T`רכבת` : l.mode === 'TRAM' || l.mode === 'SUBWAY' ? T`רכבת קלה ${l.line}` : T`אוטובוס ${l.line}`, chain = o => o.legs.filter(l => l.kind === 'transit').map(rideName).join(', '), chosenFar = () => options[chosen]?.mode ?? load('farmode', 'car');
  /** Car, public transport or on foot, with their times. */
  function farModes() {
    const rows = [['car', T`ברכב`, lastPlan.noRoad ? {} : lastPlan.car], ['transit', T`תחבורה ציבורית`, lastPlan.bus], ...(lastPlan.foot ? [['walk', T`ברגל`, lastPlan.foot]] : [])], box = el('div', { className: 'modes ' + (rows.length === 3 ? 'three' : 'two') }), want = chosenFar();
    for (const [k, name, state] of rows) { const o = options.find((o, i) => o.mode === k && (k !== want || i === chosen || chosen < 0)) ?? options.find(o => o.mode === k), b = el('button', { className: 'mode', type: 'button', onclick: () => { save('farmode', k); busPick = null; rechoose(); show(); size(1); fit(); } }, el('b', { textContent: o ? long(o.total) : state.wait ? T`מחשב…` : T`לא נמצא` }), el('span', { textContent: name })); b.setAttribute('aria-pressed', k === want); box.append(b); }
    return box;
  }
  /** Walking all the way from outside. */
  function footTrip(o) {
    const { now, target } = lastPlan, v = el('h2'), sub = el('p', { className: 'sub' }); if (!o) return [el('h2', { textContent: lastPlan.foot?.wait ? T`מחשב…` : T`לא נמצא מסלול` }), farModes()];
    if (target) { const go = target.min - o.total - extraMin(); v.textContent = target.wait < o.total ? T`איחור של כ-${long(o.total - target.wait)}` : target.wait - o.total < extraMin() ? T`לצאת עכשיו` : target.tomorrow ? T`${dayOf(target.dow, target.wait, now)}, לצאת עד ${clock(go)}` : T`לצאת עד ${clock(go)}`; if (target.wait < o.total) v.className = 'late'; } else v.textContent = T`הגעה ב-${clock(now.min + o.total)}`; sub.textContent = km(o.legs[0].meters);
    return [v, sub, farModes(), ...(lastPlan.noRoad ? [el('p', { className: 'warn', textContent: T`לא נמצא כביש ליד נקודת המוצא, ולכן המסלול הוא ברגל.` })] : []), ...(globalThis.Street ? [el('button', { className: 'act main', id: 'street', type: 'button', textContent: T`ניווט ברגל`, onclick: () => openStreet() })] : []),
      el('ol', { id: 'steps' }, el('li', { className: 'walk' }, el('b', { textContent: T`ללכת אל ${sel.to.label}` }), el('span', { className: 't', textContent: long(o.total) }), el('span', { className: 'sub', textContent: T`כניסה דרך ${o.gate.name}` }))), ...timeLink(), hint(T`המסלול והמפה: © OpenStreetMap, שירות המסלולים של FOSSGIS. נקודת המוצא נשלחת אליו לצורך החישוב.`)];
  }
  const hm = t => clock(E.israel(new Date(t)).min), dayAt = t => { const now = E.israel(), wait = (t - minuteNow()) / MINUTE; return wait < 1440 - now.min ? '' : dayOf(E.israel(new Date(t)).dow, wait, now); };   // '' today, else the day
  function busTrip(o) {
    const { target, dep, bus, soon } = lastPlan, base = minuteNow() + (dep?.wait ?? 0) * MINUTE; if (!o) return [el('h2', { textContent: bus.wait ? T`מחפש אוטובוסים…` : T`לא נמצאה נסיעה` }), farModes(), ...(bus.wait ? [] : [hint(bus.fail ? T`אין תשובה משירות התחבורה הציבורית. כדאי לבדוק את האינטרנט.` : T`אין נסיעה מתאימה בשעה הזו. בשבת ובערבי חג רוב הקווים לא פועלים.`), ...(!bus.fail && hour && daysTo(when) > 14 ? [hint(T`ייתכן שלוח הזמנים לתאריך הזה עוד לא פורסם.`)] : []), el('button', { className: 'link', type: 'button', textContent: T`לנסות שוב`, onclick: () => { transits.clear(); changed(); } })]), ...newsPart(null, soon)];
    const extra = extraMin(), v = el('h2'), sub = el('p', { className: 'sub' }), out = [v, sub, farModes()], due = target && minuteNow() + target.wait * MINUTE, end = o.legs.at(-1), rides = o.legs.filter(l => l.kind === 'transit');
    if (due && o.finish > due) { v.className = 'late'; v.textContent = T`איחור של כ-${long((o.finish - due) / MINUTE)}`; sub.textContent = T`יציאה ב-${hm(o.start)}, הגעה ב-${hm(o.finish)}`; }
    else { v.textContent = dayAt(o.start) ? T`${dayAt(o.start)}, לצאת ב-${hm(o.start)}` : o.start - Date.now() < 2 * MINUTE ? T`לצאת עכשיו` : T`לצאת ב-${hm(o.start)}`; sub.textContent = T`הגעה ב-${hm(o.finish)}` + (due ? ', ' + T`${mins((due - o.finish) / MINUTE)} לפני הזמן` : ''); }
    const all = lastPlan.list.filter(x => x.mode === 'transit'), ways = all.filter((x, i) => all.findIndex(y => chain(y) === chain(x)) === i), same = all.filter(x => chain(x) === chain(o)), way = (x, t) => { const b = line({ type: x.legs.some(l => /RAIL/.test(l.mode)) ? 'train' : 'bus' }, t, [dayAt(x.start), T`יציאה ב-${hm(x.start)}, ${long(x.total)}`, x.lines.length > 1 ? T`החלפות: ${x.lines.length - 1}` : T`בלי החלפות`].filter(Boolean).join(', '), el('span', { className: 'e', textContent: hm(x.finish) }), () => { busPick = idOf(x); rechoose(); show(); fit(); }); b.setAttribute('aria-pressed', x === o); return b; };
    if (!target && o.start - base > 90 * MINUTE) out.push(el('p', { className: 'warn', textContent: T`אין נסיעה קרובה יותר. בשבת ובחג רוב הקווים לא פועלים.` }));
    out.push(el('h3', { textContent: T`באיזו דרך?` }), ...ways.slice(0, 6).map(x => { const y = chain(x) === chain(o) ? o : x; return way(y, chain(y)); }), ...(bus.more ? [hint(T`מחפש גם דרך עם רכבת…`)] : bus.noTrain ? [hint(T`החיפוש של דרך עם רכבת לא הצליח. אפשר לנסות שוב בעוד דקה.`)] : []));
    const walkTo = o.legs[0]; if (globalThis.Street && walkTo.kind === 'walk' && !walkTo.final && walkTo.path.length > 1) out.push(el('button', { className: 'act main', type: 'button', textContent: T`ניווט ברגל לתחנה`, onclick: () => openStreet({ mode: 'walk', total: walkTo.min, legs: [walkTo] }, { ...o.legs[1].from, type: 'bus', label: o.legs[1].from.name }) }));
    const ol = el('ol', { id: 'steps' }), step = (k, a, t, s) => ol.append(el('li', { className: k }, el('b', { textContent: a }), el('span', { className: 't', textContent: t }), el('span', { className: 'sub', textContent: s })));
    const WHAT = { BUS: n => T`קו ${n}`, COACH: n => T`קו ${n}`, TRAM: n => T`רכבת קלה, קו ${n}`, SUBWAY: n => T`רכבת קלה, קו ${n}` }, stop = p => p.code ? T`${p.name} (קוד ${p.code})` : p.name;
    o.legs.forEach((l, i) => {
      if (l.final) step('walk', T`ללכת אל ${sel.to.label}`, mins(l.min), T`${l.meters} מ׳${room ? T`, ואז לחדר ${room}` : ''}`);
      else if (l.kind === 'walk' && i && l.meters < 15) return;             // the next bus stops right there
      else if (l.kind === 'walk') step('walk', T`ללכת לתחנה ${stop(o.legs[i + 1]?.from ?? l.to)}`, mins(l.min), T`${l.meters} מ׳`);
      else { const b = o.legs[i - 1]?.kind === 'transit' ? T`להחליף בתחנה ${stop(l.from)}. ` : ''; step('ride', `${(WHAT[l.mode] ?? (() => T`רכבת`))(l.line)}${l.sign ? ' ' + T`לכיוון ${l.sign}` : ''}`, hm(l.start), b + T`${l.stops === 1 ? T`תחנה אחת` : T`${l.stops} תחנות`}, ${mins(l.min)}. לרדת ב-${hm(l.end)} בתחנה ${stop(l.to)}`); }
    });
    out.push(ol); if (same.length > 1) out.push(el('h3', { textContent: T`שעות נוספות באותה דרך` }), ...same.filter(x => x !== o).slice(0, 4).map(x => way(x, T`יציאה ב-${hm(x.start)}`))); for (const t of rides.flatMap(l => l.notes)) out.push(el('p', { className: 'warn', textContent: t }));
    if (globalThis.Street) out.push(el('button', { className: 'act', id: 'street', type: 'button', textContent: T`מהתחנה לבניין, במבט ראשון`, onclick: () => { const q = rides.at(-1).to, known = C.around.bus.find(s => s.code === q.code); sel.from = known ? byId(known.id) : point(q.lat, q.lon); changed(); chosen = Math.max(0, options.findIndex(x => x.mode === 'walk')); if (options.length) openStreet(); } }));
    out.push(...newsPart(null, soon)); if (soon && concerns(null).length) out.push(hint(T`כשכביש חסום, אוטובוסים עשויים לשנות מסלול או להתעכב.`));
    out.push(...timeLink());
    return [...out, hint(rides.some(l => l.live) ? T`חלק מהזמנים לפי מיקום האוטובוס בזמן אמת.` : T`הזמנים לפי לוח הזמנים, לא לפי מיקום האוטובוס.`), el('p', { className: 'hint' }, T`נקודת המוצא והיעד נשלחים לשירות התכנון החופשי Transitous.`, ' ', el('a', { href: 'https://transitous.org/sources', target: '_blank', rel: 'noopener', textContent: T`מקורות הנתונים` }))];
  }
  function carTrip(o) {
    const { now, target, car: p } = lastPlan;
    if (!o) return [el('h2', { textContent: p.wait ? T`מחשב את הנסיעה…` : T`לא נמצא מסלול נסיעה` }), farModes(), ...(p.wait ? [] : [hint(T`צריך חיבור לאינטרנט. אם יש חיבור, ייתכן ששירות המסלולים עמוס.`), el('button', { className: 'link', type: 'button', textContent: T`לנסות שוב`, onclick: () => { tables.clear(); roads.clear(); changed(); } })])];
    const c = o.pick, extra = extraMin(), v = el('h2'), sub = el('p', { className: 'sub' }), lot = c.lot, out = [v, sub, farModes()];
    if (target) { const spare = target.wait - o.total - extra, go = target.min - o.total - extra;
      if (target.wait < o.total) { v.className = 'late'; v.textContent = T`איחור של כ-${long(o.total - target.wait)}`; sub.textContent = T`הגעה ב-${clock(now.min + o.total)}`; }
      else { v.textContent = spare < 0 ? T`לצאת עכשיו` : target.tomorrow ? T`${dayOf(target.dow, target.wait, now)}, לצאת עד ${clock(go)}` : T`לצאת עד ${clock(go)}`; sub.textContent = room ? T`כולל ${exam ? EXAM : MARGIN} דקות ספייר ו-2 דקות למציאת חדר ${room}` : T`כולל ${exam ? EXAM : MARGIN} דקות ספייר`; }
    } else { v.textContent = T`הגעה ב-${clock(now.min + o.total)}`; sub.textContent = T`${long(o.total)} מדלת לדלת`; }
    const roadsPart = []; if (o.road.list?.length > 1) roadsPart.push(el('h3', { textContent: T`באיזו דרך?` }), ...o.road.list.map((g, i) => { const b = line({ type: 'route' }, g.via.length ? T`דרך ${g.via.join(', ')}` : T`מסלול ${i + 1}`, km(g.total), el('span', { className: 'e', textContent: long(g.min * (1 + o.jam)) }), () => { roadPick = i; changed(); }); b.setAttribute('aria-pressed', i === o.road.pick); return b; }));
    out.push(...roadsPart);
    if (o.first && globalThis.Street) out.push(el('p', { className: 'hint', textContent: T`אין כביש בנקודת המוצא. קודם הולכים ${o.first.meters} מ׳ עד הכביש.` }), el('button', { className: 'act main', type: 'button', textContent: T`ניווט ברגל אל הכביש`, onclick: () => openStreet({ mode: 'walk', total: o.first.min, legs: [o.first] }, { ...point(o.road.snap.lat, o.road.snap.lon), label: T`הכביש`, next: { text: T`המשך ברכב`, go: () => { chosen = options.findIndex(x => x.mode === 'car'); startCar(); } } }) }));
    out.push(el('button', { className: o.first ? 'act' : 'act main', id: 'street', type: 'button', disabled: !o.road.guide, textContent: o.road.guide ? T`ניווט ברכב` : o.road.fail ? T`לא נמצא מסלול נסיעה` : T`מחשב את הנסיעה…`, onclick: startCar }));
    const ol = el('ol', { id: 'steps' }), step = (k, a, t, s) => ol.append(el('li', { className: k }, el('b', { textContent: a }), el('span', { className: 't', textContent: t }), el('span', { className: 'sub', textContent: s })));
    if (o.first) step('walk', T`ללכת אל הכביש`, mins(o.first.min), T`${o.first.meters} מ׳`);
    step('ride', c.inner ? T`לנסוע אל ${lot.name}, דרך שער ${c.gate}` : T`לנסוע אל ${lot.name}`, long(c.drive), [o.road.guide ? km(o.road.guide.total) : '', T`מתוך זה ${mins(Math.max(1, c.drive - c.free))} תוספת לעומס`].filter(Boolean).join(', '));
    step('wait', T`לחנות ולצאת מהחניון`, mins(PARKED), lotEndText(lot)); step('walk', T`ללכת אל ${sel.to.label}`, mins(c.walk.min), T`${c.walk.meters} מ׳${room ? T`, ואז לחדר ${room}` : ''}`); out.push(ol);
    if (c.inner) out.push(hint(T`לפי אישור הכניסה שסומן בהגדרות. אין נתון חי על מקומות בחניונים הפנימיים, ושעות השערים לרכב הן לפי פרסום מיולי 2025. בתוך הקמפוס יש כביש טבעתי חד-סטרי, ולכן צריך לנסוע לפי התמרורים.`));
    else if (c.full) out.push(el('p', { className: 'warn', textContent: T`כל החניונים מלאים כרגע.` }));
    if (o.road.stuck) out.push(el('p', { className: 'warn', textContent: T`לא נמצא מסלול שעוקף את כביש ${[...avoid].join(', ')}.` }));
    if (avoid.size) out.push(el('button', { className: 'link', type: 'button', textContent: T`ביטול העקיפה של כביש ${[...avoid].join(', ')}`, onclick: () => { avoid.clear(); roadPick = 0; changed(); } }));
    out.push(...newsPart(o.road.plain, lastPlan.soon));
    out.push(el('p', { className: 'hint' }, el('a', { href: `https://waze.com/ul?ll=${c.end.lat},${c.end.lon}&navigate=yes`, target: '_blank', rel: 'noopener', textContent: T`ניווט ב-Waze, עם עומסים בזמן אמת` })));
    out.push(el('h3', { textContent: T`באיזה חניון?` }), ...p.list.map(x => { const e = el('span', { className: 'e' + (x.full ? ' bad' : ''), textContent: long(x.lot.id === c.lot.id ? c.total : x.total) }), s = !x.inner && lastPlan.soon && spaces({ ...x.lot, type: 'parking' }); if (s) e.append(el('span', { className: 'sub', textContent: s.status === 'full' ? T`מלא` : T`${s.free} פנויים` })); const b = line({ ...x.lot, type: 'parking' }, x.lot.name, T`${mins(x.walk.min)} הליכה`, e, () => { lotPick = x.lot.id; roadPick = 0; changed(); }); b.setAttribute('aria-pressed', x.lot.id === c.lot.id); return b; }), hint(lastPlan.soon ? T`נבחר החניון הקרוב ביותר לבניין שיש בו מקום.` : T`נבחר החניון הקרוב ביותר לבניין. מקומות פנויים נבדקים בשלוש השעות שלפני ההגעה.`));
    const jam = load('jam', 'auto'); out.push(el('h3', { textContent: T`תוספת לעומסי תנועה` }), el('div', { className: 'seg' }, ...[['auto', T`אוטומטי`], [0, T`בלי`], [.25, '25%'], [.5, '50%'], [1, '100%']].map(([v, t]) => { const b = el('button', { type: 'button', textContent: t, onclick: () => { save('jam', v); changed(); } }); b.setAttribute('aria-pressed', jam === v); return b; })), hint(T`שירות המסלולים לא יודע על עומסים. התוספת האוטומטית היא הערכה לפי יום ושעה.`));
    if (note) out.push(el('p', { className: 'warn', textContent: note }));
    if (o.road.guide) { out.push(el('button', { className: 'link', type: 'button', textContent: turnsOpen ? T`הסתרת הוראות הנסיעה` : T`הוראות הנסיעה`, onclick: () => { turnsOpen = !turnsOpen; show(); } })); if (turnsOpen) out.push(el('ol', { className: 'turns' }, ...o.road.guide.steps.map((s, i, a) => el('li', {}, el('span', { textContent: driveText(s, T) }), el('span', { className: 'sub', textContent: km(s.at - (a[i - 1]?.at ?? 0)) }))))); }
    out.push(...timeLink());
    return [...out, hint(T`המסלול והמפה: © OpenStreetMap, שירות המסלולים של FOSSGIS. נקודת המוצא נשלחת אליו לצורך החישוב.`)];
  }
  let turnsOpen = false; const lotEndText = lot => { const l = spaces({ ...lot, type: 'parking' }); return !l ? '' : T`${l.status === 'full' ? T`מלא` : T`${l.free} מקומות פנויים`}, נכון ל-${at(l)}`; };
  function trip() {
    const out = tripParts(), d = lastPlan.dep; if (d && out[1]?.className === 'sub' && options[chosen]?.mode !== 'transit') out[1].textContent = `${dayOf(d.dow, d.wait, E.israel())}, ${T`יציאה ב-${clock(d.min)}`}. ${out[1].textContent}`;
    return out;
  }
  function tripParts() {
    const { now, target, planned } = lastPlan, o = options[chosen];
    if (lastPlan.car) { const k = chosenFar(); return k === 'transit' ? busTrip(o) : k === 'walk' ? footTrip(o) : carTrip(o); }
    if (!o) return [el('h2', { textContent: T`לא נמצא מסלול` }), hint(T`ייתכן שהשער סגור בשעה הזו, או שאין דרך בלי מדרגות. אפשר לנסות נקודת מוצא אחרת.`)];
    const v = el('h2'), sub = el('p', { className: 'sub' }), out = [v, sub], more = [];
    if (target) {
      const spare = target.wait - o.total, slowest = o.mode === 'shuttle' ? o.total - o.legs[1].min + Math.max(E.HEADWAY, o.legs[1].min) : o.total, extra = extraMin(), go = target.min - slowest - extra; // leaving later means another shuttle: allow a full wait
      if (spare < 0) { v.className = 'late'; v.textContent = T`איחור של כ-${mins(-spare)}`; sub.textContent = T`הגעה ב-${clock(now.min + o.total)}`; }
      else if (target.wait - slowest < extra) { v.textContent = T`לצאת עכשיו`; sub.textContent = T`הגעה ב-${clock(now.min + o.total)}`; }
      else { v.textContent = target.tomorrow ? T`${dayOf(target.dow, target.wait, now)}, לצאת עד ${clock(go)}` : T`לצאת עד ${clock(go)}`; sub.textContent = room ? T`כולל ${exam ? EXAM : MARGIN} דקות ספייר ו-2 דקות למציאת חדר ${room}` : sel.to.type === 'building' ? T`כולל ${exam ? EXAM : MARGIN} דקות ספייר, עד דלת הבניין` : T`כולל ${exam ? EXAM : MARGIN} דקות ספייר`; if (o.mode === 'shuttle') more.push(hint(T`החישוב כולל המתנה של עד 7 דקות לשאטל.`)); }
    } else { v.textContent = T`הגעה ב-${clock(now.min + o.total)}`; sub.textContent = o.mode === 'shuttle' ? `${o.board.name} ← ${o.alight.name}, ${o.live ? T`לפי שאטל חי` : T`לפי תדירות`}` : T`${o.legs[0].meters} מ׳`; }
    const runs = E.shuttleRuns(target && planned ? { dow: target.dow, min: target.min } : now), modes = el('div', { className: 'modes' }); out.push(modes);
    for (const k of ['walk', 'shuttle', 'scooter', 'bike', 'ebike']) {
      const i = options.findIndex(p => p.mode === k), b = el('button', { className: 'mode', type: 'button', disabled: i < 0, onclick: () => { chosen = i; save('mode', k); show(); fit(); } }, i < 0 ? el('b', { textContent: k === 'shuttle' && !runs ? T`לא פועל` : T`לא עוזר` }) : el('b', {}, String(Math.max(1, Math.round(options[i].total))), el('small', { textContent: T` דק׳` })), el('span', { textContent: NAME[k] }));
      b.setAttribute('aria-pressed', i >= 0 && i === chosen); modes.append(b);
    }
    if (safeTo && safeTo === sel.to?.id) out.push(...safeLines(C.shelters[safeTo]).map(t => el('p', { className: 'sub', textContent: t })));
    out.push(el('div', { className: 'acts two' }, el('button', { className: 'act main', id: 'street', type: 'button', onclick: () => openStreet(undefined, null, 'eye') }, T`ניווט במבט ראשון`), el('button', { className: 'act', id: 'bymap', type: 'button', onclick: () => openStreet(undefined, null, 'map') }, T`ניווט במפה`)));
    for (const p of [sel.from, sel.to]) if (p.type === 'gate' && !E.gateOpen(p, now) && !planned) out.push(el('p', { className: 'warn', textContent: T`${p.name} סגור עכשיו.` }));
    for (const p of [sel.from, sel.to]) { const l = !planned && spaces(p); if (l) out.push(el('p', { className: l.status === 'free' ? 'hint' : 'warn', textContent: T`${p.name}: ${l.status === 'full' ? T`מלא` : l.status === 'few' ? T`כמעט מלא, ${l.free} פנויים` : T`${l.free} מקומות פנויים`}, נכון ל-${at(l)}` })); }
    if (note) out.push(el('p', { className: 'warn', textContent: note }));
    const ol = el('ol', { id: 'steps' }), step = (k, a, t, s) => ol.append(el('li', { className: k }, el('b', { textContent: a }), el('span', { className: 't', textContent: t }), el('span', { className: 'sub', textContent: s })));
    for (const [i, l] of o.legs.entries()) {
      if (l.kind === 'walk') step('walk', i === o.legs.length - 1 ? T`ללכת אל ${sel.to.label}` : T`ללכת אל ${o.board.name}`, mins(l.min), T`${l.meters} מ׳${i === o.legs.length - 1 && room ? T`, ואז לחדר ${room}` : ''}`);
      if (l.kind === 'wait') step('wait', T`לחכות ל${o.shuttle ? T`שאטל ` + short(o.shuttle) : T`שאטל הבא`}`, l.min < .7 ? T`מיד` : mins(l.min), [o.board.description, o.live ? '' : T`הערכה`].filter(Boolean).join('. '));
      if (l.kind === 'ride') step('ride', T`לנסוע ${l.count === 1 ? T`תחנה אחת` : l.count + T` תחנות`} ולרדת ב${o.alight.name}`, mins(l.min), o.alight.description ?? '');
      if (l.kind === 'scooter') step('bike', T`לנסוע בקורקינט אל ${sel.to.label}`, mins(l.min), T`${l.meters} מ׳`);
      if (l.kind === 'bike' || l.kind === 'ebike') step('bike', T`לרכוב אל ${sel.to.label}`, mins(l.min), T`${l.meters} מ׳`);
    }
    out.push(ol, ...more);
    out.push(...timeLink());
    { const speed = { scooter: [17, 9], bike: [13, 8], ebike: [18, 10] }[o.mode]; if (speed) out.push(hint(T`לפי מהירות ממוצעת של ${speed[0]} קמ״ש בכביש ו-${speed[1]} קמ״ש בשבילים, כולל עד חצי דקה לקשירה. כדאי לבדוק מה כללי הרכיבה בקמפוס.`)); }
    if (o.outside) out.push(hint(T`כ-${o.outside} מ׳ מהדרך הם מחוץ לקמפוס. החלק הזה הוא הערכה.`));
    for (const p of [sel.from, sel.to]) if (p.type === 'point' && !o.outside) { const d = E.offPath(p); if (d > 20) out.push(hint(T`הנקודה במרחק כ-${Math.round(d)} מ׳ מהשביל הקרוב.`)); }
    for (const p of [sel.from, sel.to]) if (p.approx) out.push(hint(T`המיקום של ${p.label} הוא אומדן, בדיוק של כ-20 מ׳.`));
    return out;
  }
  const hours = h => h === 'all' ? T`תמיד פתוח` : h ? `${clock(h[0])}–${clock(h[1])}` : T`סגור`;
  const look = p => () => { setTab(tab, 0); centre(p); };
  function buses() {
    const ok = fresh(), out = [el('h3', { textContent: T`שאטל` })];
    if (!ok) return [...out, ...(location.protocol === 'file:' ? [el('p', { className: 'warn', textContent: T`הדף נפתח כקובץ, והדפדפן לא מאפשר לו לקרוא את נתוני השאטלים. נתונים חיים יש באפליקציית האנדרואיד ובאתר השאטלים.` })] : []), el('p', { className: 'hint' }, el('a', { href: 'https://biu.tracer.co.il/', target: '_blank', rel: 'noopener', textContent: T`פתיחת אתר השאטלים` })), hint(T`אין כרגע נתונים חיים. השאטל עובר כל 5–7 דקות, בימים א׳–ה׳ 07:30–20:00 ובשישי עד 12:00.`)];
    for (const s of data.stops) {
      const n = s.next, e = el('span', { className: 'e', textContent: !n ? '–' : n.minutes ? T`${n.minutes} דק׳` : T`עכשיו` }); if (n) e.append(el('span', { className: 'sub', textContent: n.kind === 'scheduled' ? T`לפי לוח` : T`זמן אמת` }));
      const p = byId('s' + s.id) ?? { ...s, id: 's' + s.id, type: 'stop' }; out.push(line(p, tr(s.description) || tr(s.name), s.description ? tr(s.name) : '', e, look(p)));
    }
    return [...out, hint(T`הזמנים הם הערכות של אתר השאטלים.`)];
  }
  function entrances() {
    const now = E.israel();
    return [safeButton(), el('h3', { textContent: T`שערים` }), ...C.gates.map(g => {
      const open = g.foot && E.gateOpen(g, now), e = el('span', { className: 'e' + (open ? '' : ' bad'), textContent: open ? T`פתוח` : g.num === '1' ? T`רק לרכב` : T`סגור` });
      const h = g.num === '1' ? T`24 שעות, סגור בשבת` : !g.foot ? T`סגור בכל השעות` : g.week === 'all' ? T`פתוח תמיד` : [T`א׳–ה׳ ${hours(g.week)}`, T`שישי וערב חג ${hours(g.fri)}`];
      return line({ ...g, type: 'gate' }, g.name.replace(/^שער \d+ ?,? ?/, '') || g.name, h, e, look(g));
    }), el('h3', { textContent: T`חניונים` }), ...C.parking.map(p => line({ ...p, type: 'parking' }, p.name, p.where, lotEnd({ ...p, type: 'parking' }), look(p))),
    ...lotNote(),
    el('p', { className: 'hint' }, el('a', { href: 'https://webcounter.ipi.co.il/counters/barilan', target: '_blank', rel: 'noopener', textContent: T`אתר מפעיל החניונים` })),
    el('h3', { textContent: T`חניה מחוץ לקמפוס` }), ...C.around.lots.map(s => byId(s.id)).map(p => line(p, p.label, '', null, look(p))), hint(T`לפי OpenStreetMap. לא ידוע אם החניות האלה פתוחות לציבור.`),
    el('h3', { textContent: T`תחנות אוטובוס` }), ...C.around.bus.map(s => byId(s.id)).map(p => line(p, p.label, T`קוד תחנה ${p.code}`, null, look(p))), hint(T`אותו שם מופיע פעמיים כשיש תחנה בכל צד של הכביש. קוד התחנה מופיע על השלט.`),
    ...buses()];
  }
  const again = () => { save('back', tab); location.reload(); };
  /* ---------- installing, keeping and erasing ---------- */
  let installer = null, kept = null, showHow = false, erase = false, legal = false; const installed = inApp || isFile || matchMedia('(display-mode:standalone)').matches || navigator.standalone === true;
  const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); installer = e; show(); }); addEventListener('appinstalled', () => { installer = null; save('noinstall', true); keep(); show(); });
  /** Asks the browser not to clear the data by itself. */
  const keep = () => { if (!inApp && !isFile) navigator.storage?.persist?.().then(v => { kept = v; }).catch(() => {}); }; if (!inApp && !isFile) navigator.storage?.persisted?.().then(v => { kept = v; }).catch(() => {});
  function installPart(asked) {
    if (installed || (!asked && (load('noinstall', false) || !(installer || isApple)))) return [];
    const how = isApple ? T`ב-Safari: כפתור השיתוף, ואז "הוספה למסך הבית".` : T`בתפריט הדפדפן: "התקנת האפליקציה" או "הוספה למסך הבית".`;
    return [el('div', { className: 'next' }, el('h2', { textContent: T`התקנה כאפליקציה` }), el('p', { textContent: T`השיעורים וההגדרות נשמרים לאורך זמן, והאפליקציה נפתחת מהמסך הראשי וגם בלי אינטרנט.` }),
      ...(showHow || (asked && !installer) ? [el('p', { textContent: how }), ...(isApple ? [el('p', { className: 'sub', textContent: T`באייפון לאפליקציה המותקנת יש אחסון נפרד מהדפדפן. כדאי להתקין לפני שמזינים שיעורים.` })] : [])] : []),
      ...(installer || !(showHow || asked) ? [el('button', { className: 'act main', type: 'button', textContent: T`התקנה`, onclick: async () => { if (!installer) { showHow = true; return show(); } const p = installer; installer = null; await p.prompt(); show(); } })] : []),
      ...(asked ? [] : [el('button', { className: 'link', type: 'button', textContent: T`לא עכשיו`, onclick: () => { save('noinstall', true); show(); } })]))];
  }
  async function forget() {
    try { for (const k of Object.keys(localStorage)) if (k.startsWith(STORE) && k !== STORE + 'v') localStorage.removeItem(k); } catch {}
    try { for (const k of await caches.keys()) if (/^(biu-)?nav-/.test(k)) await caches.delete(k); } catch {} if (inApp) await fetch('/api/forget').catch(() => {});
    location.reload();
  }
  const openLegal = () => { legal = true; history.pushState({ legal: 1 }, ''); show(); $('body').scrollTop = 0; size(2); }, legalLink = () => el('button', { className: 'link', type: 'button', textContent: T`מדיניות פרטיות`, onclick: openLegal });
  function policy() {
    const p = (...t) => el('p', { className: 'say' }, ...t), h = t => el('h3', { textContent: t }), a = (href, t) => el('li', {}, el('a', { href, target: '_blank', rel: 'noopener', textContent: t }));
    return [el('button', { className: 'link', type: 'button', textContent: T`חזרה`, onclick: () => history.back() }), el('h2', { textContent: T`מדיניות פרטיות` }), el('p', { className: 'sub', textContent: T`עודכן ב-1.1.2027` }),
      p(T`אין באפליקציה הרשמה, עוגיות, פרסומות או כלי מעקב, ואין לנו שרת שאוסף מידע. משתמש אחד לא יכול לראות מידע של משתמש אחר.`),
      h(T`מה נשמר במכשיר`), p(T`שיעורים ומבחנים, מקום היציאה הקבוע, יעדים וכתובות אחרונים וההגדרות. הם נשמרים באחסון של הדפדפן או של האפליקציה, ולא נשלחים אלינו.`), p(T`מי שמשתמש באותו מכשיר ובאותו פרופיל דפדפן יכול לראות אותם. במחשב משותף כדאי למחוק אותם בסיום.`),
      h(T`מה נשלח לשירותים חיצוניים`), p(T`חיפוש בניין, חדר או תחנה וניווט בתוך הקמפוס נעשים במכשיר. בפעולות האלה המכשיר פונה ישירות לשירות חיצוני:`),
      el('ul', { className: 'points' }, ...[T`חיפוש כתובת: הטקסט שנכתב נשלח ל-Nominatim של OpenStreetMap.`, T`דרך מחוץ לקמפוס, ברכב או ברגל: נקודת המוצא והיעד נשלחים לשירות המסלולים של FOSSGIS.`, T`תחבורה ציבורית: המוצא, היעד והשעה נשלחים ל-Transitous.`, T`מפה מחוץ לקמפוס, שמות רחובות ומספרי בתים: האזור שמוצג נשלח ל-OpenStreetMap כדי לקבל את המפה והשמות.`, ...(inApp ? [T`נתוני שאטלים, חניונים ומבזקים נטענים מהאתרים שלהם, בלי מידע עליך. אם שירות המסלולים לא עונה, הבקשה נשלחת לשרת של פרויקט OSRM.`] : [])].map(t => el('li', { textContent: t }))),
      p(T`כל שירות רואה גם את כתובת ה-IP, ועשוי לשמור את הבקשה לפי המדיניות שלו. שמות השיעורים ומספרי החדרים לא נשלחים.`), p(T`אם נשמר מקום יציאה קבוע מחוץ לקמפוס, הבקשות נשלחות גם כשמוצג השיעור הקרוב.`),
      h(T`מיקום`), p(T`המיקום מתבקש רק כשבוחרים "המיקום שלי" או ניווט לפי מיקום, והוא לא נשמר. מחוץ לקמפוס הוא נשלח כנקודת מוצא, כמו שכתוב למעלה.`),
      ...(inApp ? [] : [h(T`אחסון האתר`), p(T`האתר נמצא ב-GitHub Pages, ו-GitHub עשויה לרשום את כתובת ה-IP של מי שנכנס.`)]),
      h(T`מחיקה`), p(T`הכפתור "מחיקת כל המידע שלי" בהגדרות מוחק את מה שנשמר במכשיר. מידע שכבר נשלח לשירות חיצוני כפוף למדיניות של אותו שירות.`),
      h(T`שאלות`), p(T`אפשר לפנות דרך GitHub. הפניות שם ציבוריות, ולכן לא כדאי לכתוב בהן פרטים אישיים.`),
      el('ul', { className: 'points' }, a('https://osmfoundation.org/wiki/Privacy_Policy', T`מדיניות הפרטיות של OpenStreetMap`), a('https://routing.openstreetmap.de/about.html', T`על שירות המסלולים של FOSSGIS`), a('https://transitous.org/', 'Transitous'), a('https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement', T`הצהרת הפרטיות של GitHub`), a('https://github.com/popshark1/biu-nav/issues', T`פנייה דרך GitHub`))];
  }
  function dataPart() {
    return [el('h3', { textContent: T`המידע שלי` }), hint(T`השיעורים, היעדים וההגדרות נשמרים רק במכשיר הזה.`), ...(installed || kept == null ? [] : [hint(kept ? T`הדפדפן אישר לשמור אותם באופן קבוע.` : T`הדפדפן עלול למחוק אותם אחרי זמן בלי שימוש. התקנה כאפליקציה מקטינה את הסיכוי לכך.`)]),
      ...(erase ? [el('p', { className: 'warn', textContent: T`למחוק את כל השיעורים, המבחנים, היעדים וההגדרות? אי אפשר לשחזר.` }), el('div', { className: 'acts' }, el('button', { className: 'act main', type: 'button', textContent: T`כן, למחוק`, onclick: forget }), el('button', { className: 'act', type: 'button', textContent: T`ביטול`, onclick: () => { erase = false; show(); } }))]
        : [el('div', { className: 'acts' }, el('button', { className: 'act', type: 'button', textContent: T`מחיקת כל המידע שלי`, onclick: () => { erase = true; show(); } }), el('button', { className: 'act', type: 'button', textContent: T`מדיניות פרטיות`, onclick: openLegal }))])];
  }
  function settings() {
    const row = (name, opts, key, now, after) => el('div', { className: 'opt' }, el('h3', { textContent: name }), el('div', { className: 'seg' }, ...opts.map(([v, label, lang]) => { const b = el('button', { type: 'button', textContent: label, lang: lang ?? '', onclick: () => { save(key, v); (after ?? again)(); } }); b.setAttribute('aria-pressed', v === now); return b; })));
    const yes = [[true, T`פועל`], [false, T`כבוי`]];
    return [el('h2', { textContent: T`הגדרות` }), ...installPart(true), ...dataPart(),
      row(T`שפה`, [['he', T`עברית`, 'he'], ['en', 'English', 'en'], ['ar', 'العربية', 'ar'], ['am', 'አማርኛ', 'am']], 'lang', LANG),
      row(T`אישור כניסה ברכב לאוניברסיטה`, [[false, T`אין`], [true, T`יש`]], 'permit', load('permit', false), () => { lotPick = null; if (sel.from && sel.to) { lastPlan = compute(); options = lastPlan.list; rechoose(); } show(); draw(); }), hint(T`כשיש אישור, הניווט ברכב מסתיים בחניון פנימי של האוניברסיטה.`),
      row(T`גודל טקסט`, [[1, T`רגיל`], [1.2, T`גדול`], [1.4, T`גדול מאוד`]], 'size', FS), row(T`ניגודיות גבוהה`, yes, 'contrast', contrast), row(T`פחות תנועה באפליקציה`, yes, 'calm', load('calm', false), () => show()),
      row(T`הנחיות קוליות בניווט`, yes, 'voice', load('voice', true), () => show()), row(T`מסלול בלי מדרגות`, yes, 'steps', $('nosteps').checked, () => { $('nosteps').checked = load('steps', false); show(); }),
      el('div', { className: 'acts' }, el('button', { className: 'act', type: 'button', textContent: T`בדיקת הקול`, onclick: async () => { sound(); await voiceReady(); say(V`בעוד ${100} מטרים` + ', ' + V`לפנות ימינה` + '.'); } }), el('button', { className: 'act', type: 'button', textContent: T`הקראת המסלול בקול`, onclick: () => { sound(); readAloud(); } })), hint(T`ההנחיות מוקלטות בתוך האפליקציה ולא תלויות במנוע הדיבור של הטלפון. הן נשמעות בעוצמת המדיה. שמות רחובות מופיעים על המסך ולא מוקראים.`), ...(voiceNote ? [el('p', { className: 'warn', textContent: voiceNote })] : []),
      hint(T`האפליקציה עובדת גם עם TalkBack. אפשר לנווט בלי המפה: כל השלבים כתובים במסך "הגעה". מידע על דרכים נגישות לכיסא גלגלים אין במפה הזו, וצריך לבדוק אותו מול האוניברסיטה.`),
      ...(LANG === 'he' ? [] : [hint(T`התרגום אוטומטי ועדיין לא נבדק על ידי דובר השפה.`)]),
      el('p', { className: 'hint' }, T`גרסה ${C.version}. אפליקציה לא רשמית. שעות השערים לפי אתר האוניברסיטה, ינואר 2027, בלי חגים ומועדים מיוחדים.`),
      el('p', { className: 'hint' }, el('a', { href: 'https://github.com/popshark1/biu-nav', target: '_blank', rel: 'noopener', textContent: T`קוד המקור ודיווח על בעיות` })),
      hint(T`הקולות נוצרו במחשב: עברית בעזרת BlueTTS, והשאר בעזרת Piper: אנגלית בקול LJ Speech, ערבית בקול Dii של OpenVoiceOS ו-TigreGotico (CC BY-NC-SA 4.0), אמהרית בקול Jirka (CC0). ההקלטות באמהרית לא נבדקו.`),
      el('p', { className: 'hint' }, T`המפה מצוירת לפי נתוני OpenStreetMap. העצים, הגגות וגובה המבנים הם להמחשה.`, ' ', el('a', { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener', textContent: '© OpenStreetMap' }))];
  }
  async function readAloud() {
    await voiceReady(); const o = options[chosen]; if (!o) return say(V`עדיין לא נבחר מסלול.`); const out = [V`היעד שלך` + ', ' + spoken(sel.to) + '.', V`${clamp(Math.round(o.total), 1, 120)} דקות` + '.'];
    if (o.mode === 'car') out.push(V`לנסוע לחניון` + ', ' + lookup(vlang, o.pick.lot.he) + '.', V`ללכת לבניין` + ', ' + meters(o.pick.walk.meters) + '.');
    else if (o.mode === 'transit') for (const l of o.legs) out.push(l.kind === 'transit' ? V`קו ${l.line}` + '.' : (l.final ? V`ללכת לבניין` : V`ללכת לתחנה`) + ', ' + meters(l.meters) + '.');
    else out.push(...E.guide(o.legs, C).steps.map((s, i, a) => { const n = s.at - (a[i - 1]?.at ?? 0); return (n > 7 ? inMeters(n) + ', ' : '') + turnText(s.kind, V, o) + '.'; }));
    say(out.join(' '));
  }
  function show() {
    document.body.classList.toggle('home', !sel.to);
    for (const [k, t] of [['from', T`מאיפה יוצאים?`], ['to', T`לאיזה בניין או כיתה?`]]) { $(k).lastElementChild.textContent = k === 'to' && sel.to ? whereIs(sel.to, room) : brief(sel[k]?.label ?? t); $(k).classList.toggle('empty', !sel[k]); }
    $('timetext').textContent = !hour ? T`יציאה עכשיו` : goAt ? T`לצאת ב-${whenText()}` : T`להגיע עד ${whenText()}`; $('timebox').classList.toggle('on', !!hour);
    $('pacetext').textContent = $('pace').selectedOptions[0].textContent; $('stepbox').classList.toggle('on', $('nosteps').checked);
    for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-selected', b.dataset.tab === tab);
    fill($('body'), tab === 'mine' ? mine() : legal ? policy() : tab === 'set' ? settings() : tab === 'in' ? entrances() : peek ? card(peek) : safe ? nearSafe() : !sel.to ? home() : !sel.from ? needStart() : trip());
  }
  const showLive = () => { if (sel.to && tab !== 'in' && options[chosen]?.mode !== 'shuttle') $('live').hidden = true; };
  function setTab(t, at = 1) { const same = t === tab; tab = t; peek = null; safe = legal = erase = false; show(); if (!same) $('body').scrollTop = 0; size(at); }
  for (const b of document.querySelectorAll('nav button')) b.onclick = () => { setTab(b.dataset.tab); tab === 'go' ? fit() : start(); };
  function tick() {
    const ok = fresh(), on = ok ? data.vehicles.filter(v => v.state === 'moving') : [];
    const ride = options[chosen]?.mode === 'shuttle' || tab === 'in' || layers.shuttle, n = !ride && !sel.to && coming()[0], l = n && n.wait < 240 && leaveAt(n);
    $('live').hidden = !ride && !l; $('live').classList.toggle('ok', ride ? !!ok && data.serviceActive : !!l && l.wait >= 0); $('live').classList.toggle('bad', !!l && l.wait < 0);
    $('live').textContent = l ? l.wait < 0 ? T`לצאת עכשיו לשיעור` : T`לצאת לשיעור בעוד ${mins(l.wait)}` : !data && !tried ? T`מתחבר לשאטלים…` : !ok ? T`אין חיבור לשאטלים` : data.source === 'demo' ? T`הדגמה, לא זמן אמת` : !data.serviceActive ? T`השאטל לא פועל עכשיו` : on.length === 1 ? T`שאטל אחד בתנועה` : T`${on.length} שאטלים בתנועה`;
    if (!car && lastPlan && (!lastPlan.planned || lastPlan.car) && options.length && sel.from && sel.to) { const mode = options[chosen]?.mode; if (sel.from.type === 'me' && me) sel.from = me; lastPlan = compute(); options = lastPlan.list; chosen = Math.max(0, options.findIndex(o => o.mode === mode)); }
    show(); draw();
  }

  /* ---------- the sheet: three heights, dragged or tapped ---------- */
  const sheet = $('sheet'); let level = 1, tall = 0;
  const between = () => $('stage').clientHeight - document.querySelector('header').offsetHeight - document.querySelector('nav').offsetHeight;   // between the search card and the tabs
  function heights() {
    const H = between(), all = 26 + $('body').scrollHeight, steps = $('steps');
    const mid = tab === 'go' && peek ? all : tab === 'go' && steps ? 26 + steps.offsetTop - $('body').offsetTop + 6 : tab === 'go' && !sel.to ? Math.min(all, H * .55) : H * .5;
    return [26, Math.min(mid, H * .6), Math.max(Math.min(H * .6, mid), Math.min(H - 56, content()))];
  }
  const content = () => { const b = $('body'), last = b.lastElementChild; return last ? 26 + last.offsetTop + last.offsetHeight - b.offsetTop + 20 : 26; };
  const pad = () => wide.matches ? { top: 0, bottom: 0, side: 432 } : { top: document.querySelector('header').offsetHeight, bottom: document.querySelector('nav').offsetHeight + Math.min(tall, between() * .62), side: 0 };   // what covers the map
  function size(n) { level = n; tall = Math.round(heights()[n]); sheet.style.setProperty('--h', tall + 'px'); }
  let grab = null; const grip = $('grip');
  grip.onpointerdown = e => { grab = { y: e.clientY, h: sheet.offsetHeight, moved: false }; grip.setPointerCapture(e.pointerId); };
  grip.onpointermove = e => { if (!grab) return; const d = grab.y - e.clientY; if (Math.abs(d) > 5) grab.moved = true; if (grab.moved) { sheet.classList.add('drag'); sheet.style.setProperty('--h', clamp(grab.h + d, 26, between() - 56) + 'px'); } };
  const drop = e => {
    if (!grab) return; const g = grab, d = g.y - e.clientY; grab = null; sheet.classList.remove('drag');
    if (!g.moved) return; const hs = heights(), h = g.h + d; let n = hs.reduce((b, x, i) => Math.abs(x - h) < Math.abs(hs[b] - h) ? i : b, 0);
    if (n === level && Math.abs(d) > 30) n = clamp(level + Math.sign(d), 0, 2); size(n); swiped = true; draw();
  };
  let swiped = false; grip.onpointerup = drop; grip.onpointercancel = drop;
  grip.onclick = () => { if (swiped) { swiped = false; return; } size(level === 1 ? 2 : 1); draw(); };

  /* ---------- map ---------- */
  const m = $('map'), KX = 100000 * Math.cos(32.07 * Math.PI / 180), X = lon => (lon - 34.839) * KX, Y = lat => (32.0755 - lat) * 100000;
  let view = { x: 0, y: 0, w: 1060, h: 1060 };
  const land = svg('g', {}), base = svg('g', {}), houses = svg('g', {}), over = svg('g', {}); m.append(land, base, houses, over);
  const S = C.shapes, str = p => p.map(q => q.join()).join(' ');
  for (const s of S.streets) land.append(svg('polyline', { points: str(s.p), fill: 'none', stroke: s.major ? '#f2c9a8' : '#fff', 'stroke-width': s.w, 'stroke-linejoin': 'round' }));
  land.append(svg('polygon', { points: str(S.campus), fill: '#f5f1e4' }), ...S.green.map(p => svg('polygon', { points: str(p), fill: '#cfe3b8' })));
  const photo = $('photo'), [PX, PY, PU] = S.image, wideArea = $('area'), [AX, AY, AW, AH] = S.area; let pictured = false;
  wideArea.onload = () => { wideArea.style.width = wideArea.naturalWidth + 'px'; draw(); }; if (!contrast) wideArea.src = 'area.webp';
  /* the country: OpenStreetMap tiles, only those on screen */
  const sheetOf = $('tiles'), tiles = new Map(), OUT = 5.2, N_ = z => 2 ** z, lonOf = (x, z) => x / N_(z) * 360 - 180, latOf = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / N_(z)))) * 180 / Math.PI, xOf = (lon, z) => (lon + 180) / 360 * N_(z), yOf = (lat, z) => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * N_(z);
  let tilesDown = false;
  function country(u) {
    const z = clamp(Math.round(Math.log2(132650 / (u * 1.11)) + .25), 6, 18), lonAt = x => x / KX + 34.839, latAt = y => 32.0755 - y / 100000, want = new Set();
    for (let x = Math.floor(xOf(lonAt(view.x), z)); x <= xOf(lonAt(view.x + view.w), z); x++) for (let y = Math.floor(yOf(latAt(view.y), z)); y <= yOf(latAt(view.y + view.h), z); y++) {
      const k = `${z}/${x}/${y}`; want.add(k); if (tiles.has(k)) continue;
      const im = el('img', { alt: '', draggable: false, decoding: 'async' }); im.at = [X(lonOf(x, z)), Y(latOf(y, z)), X(lonOf(x + 1, z)), Y(latOf(y + 1, z))]; im.onload = () => { im.ok = true; tilesDown = false; draw(); }; im.onerror = () => { im.bad = true; tilesDown = true; tiles.delete(k); im.remove(); }; im.src = NET.tile(z, x, y); tiles.set(k, im); sheetOf.append(im);
    }
    const ready = [...want].every(k => tiles.get(k)?.ok);
    for (const [k, im] of tiles) { if (!want.has(k) && (ready || tiles.size > 90)) { im.remove(); tiles.delete(k); continue; } const [a, b, c, d] = im.at; im.style.cssText = `transform:translate(${(a - view.x) / u}px,${(b - view.y) / u}px);width:${(c - a) / u + .6}px;height:${(d - b) / u + .6}px;z-index:${want.has(k) ? 1 : 0}`; }
  }
  /* street names and house numbers around what is on screen, from the vector tiles of OpenStreetMap */
  const NZ = 14, known = new Map(); let placed = { key: '' }, namesAt = 0;
  /** Asks for the tiles of this part of the map (map units) that are not here yet; what is here is in known. */
  function wantNames(x0, y0, x1, y1) {
    if (!layers.names) return; const lonAt = x => x / KX + 34.839, latAt = y => 32.0755 - y / 100000, a = Math.floor(xOf(lonAt(x0), NZ)), b = Math.floor(xOf(lonAt(x1), NZ)), c = Math.floor(yOf(latAt(y0), NZ)), d = Math.floor(yOf(latAt(y1), NZ));
    if ((b - a + 1) * (d - c + 1) > 9) return;
    for (let x = a; x <= b; x++) for (let y = c; y <= d; y++) { const k = x + '/' + y, had = known.get(k); if (had && !(had.bad && Date.now() - had.bad > 6e4)) continue; known.set(k, { wait: true }); loadNames(k, x, y); }
  }
  const inCampus = (x, y) => { const p = S.campus; let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [ax, ay] = p[i], [bx, by] = p[j]; if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) c = !c; } return c || C.buildings.some(b => Math.hypot(X(b.lon) - x, Y(b.lat) - y) < 25); };
  async function loadNames(k, x, y) {
    try {
      const r = await fetch(NET.names(x, y), { signal: AbortSignal.timeout?.(20000) }); if (!r.ok) throw Error(r.status); const t = E.names(await r.arrayBuffer(), NZ, x, y);
      known.set(k, { streets: t.streets.map(s => { const p = s.path.map(([a, b]) => [X(b), Y(a)]); return { name: LANG !== 'he' && s.en || s.name, kind: s.kind, p, box: [Math.min(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[0])), Math.max(...p.map(q => q[1]))] }; }), houses: t.houses.map(h => ({ num: h.num, x: X(h.lon), y: Y(h.lat) })).filter(h => !inCampus(h.x, h.y)) });   // the campus has its own numbers
      namesAt++; draw();
    } catch { known.set(k, { bad: Date.now() }); }
  }
  const namesOf = what => [...known.values()].flatMap(t => t[what] ?? []);
  /** Where the names go at this scale: along the street, upright, apart from each other. */
  function placeNames(u) {
    const key = u.toPrecision(3) + '|' + namesAt; if (placed.key === key) return placed; const streets = [], spots = new Map(), cell = 40 * u;
    const clash = (x, y, l, a) => { const n = Math.max(1, Math.ceil(l / (24 * u))), dots = []; for (let i = 0; i <= n; i++) { const t = (i / n - .5) * l; dots.push([x + Math.cos(a) * t, y + Math.sin(a) * t]); } for (const [a, b] of dots) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of spots.get(`${Math.floor(a / cell) + i},${Math.floor(b / cell) + j}`) ?? []) if (Math.hypot(q[0] - a, q[1] - b) < 19 * u) return true; for (const d of dots) { const k = `${Math.floor(d[0] / cell)},${Math.floor(d[1] / cell)}`; spots.has(k) ? spots.get(k).push(d) : spots.set(k, [d]); } return false; };
    const big = /motorway|trunk|primary|secondary|tertiary/, all = namesOf('streets').filter(s => u < 1.5 || (u < 2.4 ? big : /motorway|trunk|primary|secondary/).test(s.kind)).sort((a, b) => big.test(b.kind) - big.test(a.kind)), last = new Map();
    for (const s of all) {
      const need = (s.name.length * 7.2 + 10) * u, at = [0]; for (let i = 1; i < s.p.length; i++) at.push(at[i - 1] + Math.hypot(s.p[i][0] - s.p[i - 1][0], s.p[i][1] - s.p[i - 1][1])); const total = at.at(-1); if (total < need * .8) continue;
      const point = d => { d = clamp(d, 0, total); let i = 1; while (i < at.length - 1 && at[i] < d) i++; const k = (d - at[i - 1]) / (at[i] - at[i - 1] || 1); return [0, 1].map(j => s.p[i - 1][j] + (s.p[i][j] - s.p[i - 1][j]) * k); }, n = Math.max(1, Math.floor(total / Math.max(need * 2.5, 260 * u)));
      for (let i = 0; i < n; i++) { const d = total * (i + .5) / n, a = point(d - need / 2), b = point(d + need / 2), [x, y] = point(d), l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < Math.min(need, total) * .9) continue; let t = Math.atan2(b[1] - a[1], b[0] - a[0]); if (Math.cos(t) < 0) t += Math.PI; if ((last.get(s.name) ?? []).some(q => Math.hypot(q[0] - x, q[1] - y) < 170 * u) || clash(x, y, need, t)) continue; last.set(s.name, [...last.get(s.name) ?? [], [x, y]]); streets.push({ name: s.name, x, y, t: t * 180 / Math.PI }); }
    }
    return placed = { key, streets, houses: u < .75 ? namesOf('houses').filter(h => !clash(h.x, h.y, 0, 0)) : [] };
  }
  /** The street a person stands in, or ''. */
  function streetAt(x, y) { let best = '', d = 16; for (const s of namesOf('streets')) { if (x < s.box[0] - d || y < s.box[1] - d || x > s.box[2] + d || y > s.box[3] + d) continue; for (let i = 1; i < s.p.length; i++) { const [ax, ay] = s.p[i - 1], dx = s.p[i][0] - ax, dy = s.p[i][1] - ay, k = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1), e = Math.hypot(ax + dx * k - x, ay + dy * k - y); if (e < d) { d = e; best = s.name; } } } return best; }
  const flat = () => contrast || !layers.photo || !pictured;
  photo.onload = () => { pictured = true; photo.style.width = photo.naturalWidth + 'px'; draw(); }; if (!contrast) photo.src = 'map.webp';
  const shapes = S.buildings.map(b => {
    const e = svg('polygon', { points: str(b.p), 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke' }), list = b.n.map(n => byId(n)).filter(Boolean);
    if (list.length) { e.style.cursor = 'pointer'; e.append(svg('title', {}, list.map(p => p.name).join(' / '))); e.onclick = () => tap(list.includes(peek) ? list[(list.indexOf(peek) + 1) % list.length] : list[0]); } houses.append(e); return { e, list };
  });
  for (const [a, b, k] of C.edges) { const p = C.nodes[a], q = C.nodes[b]; base.append(svg('line', { x1: X(p[1]), y1: Y(p[0]), x2: X(q[1]), y2: Y(q[0]), stroke: k === 2 ? '#fff' : k === 1 ? '#c9a08d' : '#e2d9c3', 'stroke-width': k === 2 ? 8 : 3, 'stroke-linecap': 'round' })); }
  /** A long road with only the points that matter at this scale, and only near the screen. */
  function thin(path, u) {
    const out = [], x0 = view.x - view.w, x1 = view.x + 2 * view.w, y0 = view.y - view.h, y1 = view.y + 2 * view.h; let px = NaN, py = NaN, was = null;
    for (const [a, b] of path) { const x = X(b), y = Y(a); if (x < x0 || x > x1 || y < y0 || y > y1) { was = [x, y]; continue; } if (was) { out.push(was[0].toFixed(1) + ',' + was[1].toFixed(1)); was = null; px = NaN; } if (!(Math.abs(x - px) < 2 * u && Math.abs(y - py) < 2 * u)) { out.push(x.toFixed(1) + ',' + y.toFixed(1)); px = x; py = y; } }
    if (was && out.length) out.push(was[0].toFixed(1) + ',' + was[1].toFixed(1)); return out.join(' ');
  }
  function draw() {
    const r = m.getBoundingClientRect(); if (!r.width || !r.height) return;
    const u = view.w / r.width, c = pad(), seen = Math.max(80, r.height - c.top - c.bottom) * u;   // map units per screen pixel; height not hidden by the sheet
    view.h = r.height * u;
    const cx = view.x + (view.w - c.side * u) / 2, cy = view.y + c.top * u + seen / 2, reach = Math.min(view.w, seen) * .3; let near = null, d = Infinity;
    for (const n of C.nodes) { const nx = X(n[1]), ny = Y(n[0]), k = Math.hypot(nx - cx, ny - cy); if (k < d) { d = k; near = [nx, ny]; } }
    const walkOut = fp?.flat && fp.here && (X(fp.here[1]) < AX + 60 || Y(fp.here[0]) < AY + 60 || X(fp.here[1]) > AX + AW - 60 || Y(fp.here[0]) > AY + AH - 60), online = !!car || walkOut || u > OUT; if (online) { const ex = clamp(cx, X(34), X(36)) - cx, ey = clamp(cy, Y(33.6), Y(29.3)) - cy; view.x += ex; view.y += ey; } else if (d > reach && !fp) { const k = 1 - reach / d; view.x += (near[0] - cx) * k; view.y += (near[1] - cy) * k; }   // part of the campus always stays in sight
    m.setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`);
    sheetOf.hidden = !online; $('credit').hidden = !online && !namesAt; $('credit').style.bottom = (wide.matches ? 8 : car || fp ? $('fpbar').offsetHeight + 6 : c.bottom + 6) + 'px'; if (online) country(u); else if (tiles.size) { for (const im of tiles.values()) im.remove(); tiles.clear(); }
    const plain = flat(), shuttles = layers.shuttle || tab === 'in' || options[chosen]?.mode === 'shuttle'; document.documentElement.classList.toggle('photo', !plain); photo.hidden = wideArea.hidden = plain || online; land.style.display = base.style.display = plain && !online ? '' : 'none'; houses.style.display = online ? 'none' : '';
    if (!plain && !online) wideArea.style.transform = `translate(${(AX - view.x) / u}px,${(AY - view.y) / u}px) scale(${AW / (wideArea.naturalWidth || 1) / u})`;
    if (!plain) photo.style.transform = `translate(${(PX - view.x) / u}px,${(PY - view.y) / u}px) scale(${PU / photo.naturalWidth / u})`;
    for (const { e, list } of shapes) { const on = list.some(p => p.id === sel.to?.id), lit = list.includes(peek), a = on ? ['#ffcb1f', '#7a5a00'] : lit ? ['#ffe48a', '#7a5a00'] : !plain ? ['transparent', 'transparent'] : contrast ? ['#ffffff', '#000000'] : list.length ? ['#dcd3c3', '#bdb19c'] : ['#e6dfd2', '#d3c9b7']; if (e.getAttribute('fill') !== a[0]) { e.setAttribute('fill', a[0]); e.setAttribute('stroke', a[1]); } }
    const g = [], press = (e, p) => { e.style.cursor = 'pointer'; e.onclick = () => tap(p); return e; }, dot = (p, rad, fill, stroke, w = 1.5) => svg('circle', { cx: X(p.lon), cy: Y(p.lat), r: rad * u, fill, stroke, 'stroke-width': w * u });
    const halo = plain ? {} : { stroke: '#20241c', 'stroke-width': 3 * u, 'paint-order': 'stroke', 'stroke-linejoin': 'round' }, text = (p, t, size, fill, dy = .35, weight = 500, u = view.w / r.width) => svg('text', { x: X(p.lon), y: Y(p.lat) + size * u * dy, 'font-size': size * u, 'text-anchor': 'middle', fill, 'font-weight': weight }, t);
    const o = fp?.o ?? options[chosen], small = u < 3.6; if (!online && small) wantNames(view.x, view.y, view.x + view.w, view.y + view.h); const named = layers.names && !online && small && known.size && namesAt;
    if (layers.traffic && !online) {
      for (const s of S.streets) if (s.t || s.major) g.push(svg('polyline', { points: str(s.p), fill: 'none', stroke: s.major ? '#ff9d2e' : '#ffd23f', 'stroke-opacity': plain ? .9 : .62, 'stroke-width': Math.max(s.major ? 5 * u : 4 * u, s.w * .34), 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'pointer-events': 'none' }));
      for (const [n, la, lo, a] of [[T`מקס ואנה ווב`, 32.0704, 34.8453, -84], [T`ז׳בוטינסקי`, 32.07435, 34.8486, 28], [T`כביש 4`, 32.0705, 34.84135, -62], [T`דרך אשכול`, 32.0650, 34.8431, -9]]) if (u < 1.9 && (!named || n === T`כביש 4`)) { const e = text({ lat: la, lon: lo }, n, 13, '#fff', .35, 600); for (const [k, v] of Object.entries({ stroke: '#20241c', 'stroke-width': 3.5 * u, 'paint-order': 'stroke', 'stroke-linejoin': 'round' })) e.setAttribute(k, v); e.setAttribute('transform', `rotate(${a} ${X(lo)} ${Y(la)})`); g.push(e); }
      const z = u > 1.6 ? .7 : 1; for (const s of C.around.bus) { if (u > 1.6) { g.push(press(dot(s, 4.5, '#00794f', '#fff', 1.5), byId(s.id))); continue; } const w = 20 * z * u, x = X(s.lon), y = Y(s.lat), e = svg('g', {}); e.append(svg('rect', { x: x - w / 2, y: y - w / 2, width: w, height: w, rx: w * .25, fill: '#00794f', stroke: '#fff', 'stroke-width': 1.5 * u }), svg('path', { d: `M${x - w * .27} ${y - w * .27}h${w * .54}v${w * .42}h${-w * .54}zM${x - w * .2} ${y + w * .2}h${w * .12}v${w * .1}h${-w * .12}zM${x + w * .08} ${y + w * .2}h${w * .12}v${w * .1}h${-w * .12}z`, fill: '#fff' }), svg('title', {}, s.name || T`תחנת אוטובוס`)); g.push(press(e, byId(s.id))); }
      if (load('permit', false)) for (const s of C.around.inner) { const w = 18 * z * u, e = svg('g', {}); e.append(svg('rect', { x: X(s.lon) - w / 2, y: Y(s.lat) - w / 2, width: w, height: w, rx: w * .2, fill: '#1557c0', stroke: '#ffcb1f', 'stroke-width': 2 * u }), text(s, 'P', 12 * z, '#fff', .36, 700)); g.push(press(e, byId(s.id))); }
      for (const s of C.around.lots) { const w = 18 * z * u, e = svg('g', {}); e.append(svg('rect', { x: X(s.lon) - w / 2, y: Y(s.lat) - w / 2, width: w, height: w, rx: w * .2, fill: '#fff', stroke: '#1557c0', 'stroke-width': 2 * u }), text(s, 'P', 12 * z, '#1557c0', .36, 700)); g.push(press(e, byId(s.id))); }
    }
    const used = o?.board ? [o.board.id, o.alight.id] : [];
    for (const pass of [0, 1]) for (const l of o?.legs ?? []) if (l.path) g.push(svg('polyline', { points: l.kind === 'drive' || lastPlan?.car ? thin(l.path, u) : l.path.map(([a, b]) => `${X(b)},${Y(a)}`).join(' '), fill: 'none', 'pointer-events': 'none', stroke: !pass ? '#fff' : l.kind === 'ride' || l.kind === 'transit' ? '#7a2fb5' : ['bike', 'ebike', 'scooter'].includes(l.kind) ? '#00794f' : '#1557c0', 'stroke-width': (pass ? contrast ? 7 : 5 : contrast ? 12 : 9) * u, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', ...(pass && l.kind === 'walk' ? { 'stroke-dasharray': `${1 * u} ${8 * u}` } : {}) }));
    if (named) {
      const { streets, houses: numbers } = placeNames(u), seen = (x, y, k) => x > view.x - k * u && y > view.y - k * u && x < view.x + view.w + k * u && y < view.y + view.h + k * u, edge = plain ? { stroke: '#fff', 'stroke-width': 3 * u, 'paint-order': 'stroke', 'stroke-linejoin': 'round' } : halo, put = (x, y, t, size, weight, turn) => g.push(svg('text', { x, y: y + size * u * .35, 'font-size': size * u, 'text-anchor': 'middle', 'font-weight': weight, fill: plain ? '#2c3029' : '#fff', 'pointer-events': 'none', ...edge, ...(turn == null ? {} : { transform: `rotate(${turn.toFixed(1)} ${x} ${y})` }) }, t));
      for (const h of numbers) if (seen(h.x, h.y, 10)) put(h.x, h.y, h.num, 11, 500); for (const s of streets) if (seen(s.x, s.y, 60)) put(s.x, s.y, s.name, 13, 600, s.t);
    }
    if (online && !sel.to) { const p = { lat: 32.0695, lon: 34.843 }; g.push(press(dot(p, 9, '#c4281b', '#fff', 3), byId('401'))); }
    for (const b of online ? [] : C.buildings) {
      if (b === sel.to || b.id === sel.to?.id || b.id === sel.from?.id) continue;
      if (u > 1.25) continue;
      const same = C.buildings.filter(x => x.lat === b.lat && x.lon === b.lon); if (same[0] !== b) continue;
      const num = same.map(x => x.num).join('/'), w = num.length * 8.5 + 8, e = svg('g', { style: 'cursor:pointer' }); e.append(svg('rect', { x: X(b.lon) - w * u / 2, y: Y(b.lat) - 9 * u, width: w * u, height: 18 * u, rx: 4 * u, fill: '#fff', 'fill-opacity': 0 }), Object.entries(halo).reduce((e, [k, v]) => (e.setAttribute(k, v), e), text(b, num, 13, plain ? contrast ? '#000' : '#3b3528' : '#fff', .35, 700))); e.append(svg('title', {}, same.map(x => x.name).join(' / '))); e.onclick = () => tap(same.map(x => byId(x.id)).find(x => x !== peek) ?? byId(b.id)); g.push(e);
    }
    if ((layers.shelters || safe) && !online && u < (safe ? 3 : 1.25)) for (const b of C.buildings) if (isSafe(b.id) && b.id !== '210') {
      const k = u * (safe ? 1.25 : .95), x = X(b.lon), y = Y(b.lat) - (u < 1.25 ? 17 : 0) * u, lock = shutIn(b.id), e = svg('g', {}); e.append(svg('path', { d: 'M0 -8L7 -5V0C7 4.500 4 7 0 9C-4 7 -7 4.500 -7 0V-5Z', transform: `translate(${x} ${y}) scale(${k})`, fill: lock ? '#fff' : '#0a7d4f', stroke: lock ? '#0a7d4f' : '#fff', 'stroke-width': lock ? 2 : 1.5 }), svg('title', {}, `${b.num}: ${safeLines(C.shelters[b.id])[0]}`)); g.push(press(e, byId(b.id)));
    }
    for (const s of online ? [] : C.stops) if (used.includes(s.id) || (shuttles && u < 2.2)) { const on = used.includes(s.id); for (const e of [dot(s, on ? 11 : 8, on ? '#1557c0' : '#fff', '#1557c0', 2), text(s, s.id, on ? 12 : 10, on ? '#fff' : '#1557c0')]) g.push(press(e, byId('s' + s.id))); }
    { const u = view.w / r.width * (view.w / r.width > 1.6 ? .78 : 1);
    for (const t of online ? [] : C.gates) if (t.foot || t.num === '40') { const open = E.gateOpen(t, E.israel()), w = 22; for (const e of [svg('rect', { x: X(t.lon) - w * u / 2, y: Y(t.lat) - 8 * u, width: w * u, height: 16 * u, fill: open ? '#fff' : '#c4281b', stroke: '#c4281b', 'stroke-width': 2 * u }), text(t, t.num, 11, open ? '#c4281b' : '#fff', .36, 700, u)]) { const q = byId(t.id); g.push(q ? press(e, q) : e); } }
    for (const p of online && !(car && view.w / r.width < 4) ? [] : C.parking) { const l = spaces({ ...p, type: 'parking' }); if (l) { const t = l.status === 'full' ? T`מלא` : String(l.free), w = t.length * 8 + 8; g.push(svg('rect', { x: X(p.lon) - w * u / 2, y: Y(p.lat) + 6 * u, width: w * u, height: 17 * u, rx: 4 * u, fill: l.status === 'free' ? '#fff' : '#c4281b', stroke: old(l) ? '#8a8d96' : '#1557c0', 'stroke-width': 1.5 * u }), text(p, t, 12, l.status === 'free' ? '#1557c0' : '#fff', 1.55, 600, u)); } }
    for (const p of online && !(car && view.w / r.width < 4) ? [] : C.parking) for (const e of [svg('rect', { x: X(p.lon) - 9 * u, y: Y(p.lat) - 9 * u, width: 18 * u, height: 18 * u, rx: 4 * u, fill: '#1557c0' }), text(p, 'P', 12, '#fff', .36, 700, u)]) g.push(press(e, byId(p.id)));
    }
    if (fresh() && shuttles) for (const v of data.vehicles.filter(v => v.state === 'moving')) g.push(dot(v, 12, '#ffcb1f', '#17181c', 2), text(v, short(v.name), 12, '#17181c', .36, 700));
    if (car) { const [x, y] = [X(car.here[1]), Y(car.here[0])], e = svg('path', { d: 'M0 -15L11 12L0 6L-11 12Z', fill: '#1557c0', stroke: '#fff', 'stroke-width': 2.5, 'stroke-linejoin': 'round', transform: `translate(${x} ${y}) scale(${u * 1.15}) rotate(${car.head})` }); g.push(e); }
    if (fp?.flat && fp.here) { const [x, y] = [X(fp.here[1]), Y(fp.here[0])]; if (fp.back) g.push(svg('line', { x1: x, y1: y, x2: X(fp.back[1]), y2: Y(fp.back[0]), stroke: '#c4281b', 'stroke-width': 4 * u, 'stroke-dasharray': `${7 * u} ${7 * u}`, 'stroke-linecap': 'round' })); g.push(svg('path', { d: 'M0 -15L11 12L0 6L-11 12Z', fill: '#1557c0', stroke: '#fff', 'stroke-width': 2.5, 'stroke-linejoin': 'round', transform: `translate(${x} ${y}) scale(${u * 1.15}) rotate(${fp.head})` })); }
    else if (me && !car) g.push(dot(me, 7, '#1a73e8', '#fff', 3));
    if (sel.from && sel.from.type !== 'me') g.push(dot(sel.from, 8, '#fff', '#17181c', 4));
    if (dest()) { const p = dest(); g.push(svg('path', { d: `M${X(p.lon)} ${Y(p.lat)}l${-9 * u} ${-15 * u}a${10.5 * u} ${10.5 * u} 0 1 1 ${18 * u} 0z`, fill: '#c4281b', stroke: '#fff', 'stroke-width': 1.5 * u }), svg('text', { x: X(p.lon), y: Y(p.lat) - 17 * u, 'font-size': (p.num?.length > 3 ? 8 : 10) * u, 'text-anchor': 'middle', fill: '#fff', 'font-weight': 700 }, p.num ?? '')); }
    over.replaceChildren(...g);
  }
  function frame(x0, y0, x1, y1, min, mx = 130, my = 90) {
    const r = m.getBoundingClientRect(); if (!r.width || !r.height) return;
    const c = pad(), free = Math.max(120, r.height - c.top - c.bottom), broad = r.width - c.side, u = Math.max((x1 - x0) / (broad - mx), (y1 - y0) / Math.max(60, free - my), min);
    view = { w: r.width * u, h: r.height * u }; view.x = (x0 + x1) / 2 - broad * u / 2; view.y = (y0 + y1) / 2 - (c.top + free / 2 + 8) * u; draw();
  }
  function fit() {
    let pts = (options[chosen]?.legs ?? []).flatMap(l => l.path ?? []); if (!pts.length) { if (!sel.to) return start(); return centre(sel.to); }
    const xs = pts.map(p => X(p[1])), ys = pts.map(p => Y(p[0])); frame(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), .35);
  }
  const centre = p => frame(X(p.lon), Y(p.lat), X(p.lon), Y(p.lat), .7), start = () => frame(85, wide.matches ? 60 : -40, 975, 1010, .35, 30, 40);
  function zoom(f, cx, cy) {
    const r = m.getBoundingClientRect(), c = pad(), k = clamp(view.w * f / r.width, .2, 700) * r.width / view.w;
    const px = cx == null ? (r.width - c.side) / 2 / r.width : (cx - r.left) / r.width, py = cy == null ? (r.height + c.top - c.bottom) / 2 / r.height : (cy - r.top) / r.height;
    view.x += view.w * (1 - k) * px; view.y += view.h * (1 - k) * py; view.w *= k; view.h *= k; draw();
  }
  const ptr = new Map(); let moved = false;
  m.onclick = e => { if (e.target === m || e.target.tagName === 'polyline' || e.target.tagName === "line") stab(e); }; m.oncontextmenu = e => { e.preventDefault(); stab(e); };
  /* ten quiet seconds after the map was moved, it goes back to the middle */
  let astray = false, lastTouch = Date.now(); for (const t of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) addEventListener(t, e => { if (t !== 'pointermove' || e.buttons || e.pointerType === 'touch') lastTouch = Date.now(); }, { capture: true, passive: true });
  function glide(go) {
    const a = { ...view }; go(); const b = { ...view }; if (calm() || fp) return; const t0 = performance.now();
    const step = t => { if (Date.now() - lastTouch < 600) return; const k = Math.min(1, (t - t0) / 450), q = k * k * (3 - 2 * k); for (const c of ['x', 'y', 'w', 'h']) view[c] = a[c] + (b[c] - a[c]) * q; draw(); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
  }
  setInterval(() => {
    if (Date.now() - lastTouch < 10000 || document.hidden) return;
    if (car) return;
    if (fp) { if (fp.look || fp.tilt) { fp.look = fp.tilt = 0; label(); } return; }
    if (!astray || ptr.size || !$('find').hidden || !$('edit').hidden || !$('when').hidden) return; astray = false;
    glide(() => peek ? centre(peek) : tab === 'go' && sel.to ? fit() : me && $('gps').classList.contains('on') ? centre(me) : start());
  }, 500);
  m.onpointerdown = e => { if (!ptr.size) moved = false; ptr.set(e.pointerId, [e.clientX, e.clientY]); };
  addEventListener('pointermove', e => {
    const old = ptr.get(e.pointerId); if (!old) return; const r = m.getBoundingClientRect(), now = [e.clientX, e.clientY];
    if (!moved && Math.hypot(now[0] - old[0], now[1] - old[1]) < 5) return; moved = true; astray = true;
    if (ptr.size === 1) { view.x -= (now[0] - old[0]) * view.w / r.width; view.y -= (now[1] - old[1]) * view.h / r.height; ptr.set(e.pointerId, now); draw(); }
    else { const o = [...ptr].find(([id]) => id !== e.pointerId)[1], a = Math.hypot(old[0] - o[0], old[1] - o[1]), b = Math.hypot(now[0] - o[0], now[1] - o[1]); ptr.set(e.pointerId, now); if (a && b) zoom(a / b, (now[0] + o[0]) / 2, (now[1] + o[1]) / 2); }
  });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => ptr.delete(e.pointerId));
  m.addEventListener('wheel', e => { e.preventDefault(); astray = true; zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY); }, { passive: false });
  $('zin').onclick = () => { astray = true; zoom(1 / 1.5); }; $('zout').onclick = () => { astray = true; zoom(1.5); }; $('layers').onclick = () => { $('lay').hidden = !$('lay').hidden; $('layers').setAttribute('aria-expanded', !$('lay').hidden); };
  for (const b of document.querySelectorAll('#lay input')) { b.checked = layers[b.value]; b.onchange = () => { layers[b.value] = b.checked; save('layers', layers); tick(); }; }
  $('whole').onclick = () => { if (level === 2) size(1); tab === 'go' ? fit() : start(); };
  new ResizeObserver(() => $('stage').style.setProperty('--top', document.querySelector('header').offsetHeight + 'px')).observe(document.querySelector('header'));
  let was = ''; new ResizeObserver(() => { const r = m.getBoundingClientRect(), k = r.width + 'x' + r.height; if (k === was || !$('find').hidden) return; was = k; size(level); tab === 'go' ? fit() : start(); }).observe(m);

  /* ---------- driving ---------- */
  const driveText = (s, T) => { const to = s.name ? ' ' + T`אל ${s.name}` : '', sign = s.dest ? ' ' + T`לכיוון ${s.dest}` : '', L = s.side === 'left', slight = s.slight;
    return ({ turn: () => (s.sharp ? L ? T`פנייה חדה שמאלה` : T`פנייה חדה ימינה` : slight ? L ? T`לפנות קלות שמאלה` : T`לפנות קלות ימינה` : L ? T`לפנות שמאלה` : T`לפנות ימינה`) + to, back: () => T`לעשות פרסה`, round: () => T`בכיכר, יציאה ${s.exit}` + to, keep: () => (L ? T`להישאר משמאל` : T`להישאר מימין`) + (sign || to), exit: () => (L ? T`לצאת משמאל` : T`לצאת מימין`) + (sign || to), merge: () => T`להשתלב בתנועה` + to, gate: () => T`להיכנס לקמפוס בשער ${s.exit}`, arrive: () => T`הגעה לחניון` })[s.kind](); };
  const driveSign = s => s.kind === 'arrive' ? 'arrive' : s.kind === 'back' ? 'back' : s.kind === 'merge' || s.kind === 'round' ? 'on' : s.side ?? 'on';
  function startCar() {
    const o = options[chosen], g = o?.road?.guide; if (!g) return; sound(); const p = E.along(g.pts, 1);
    car = { o, g, s: 0, goal: 0, here: p, head: p[4], play: false, live: false, last: 0, drawn: 0, said: new Set(), msg: '' };
    $('fp').hidden = false; $('fp').classList.add('car'); document.body.classList.add('driving'); $('stage').inert = $('sheet').inert = true; history.pushState({ fp: 1 }, ''); $('way').max = Math.round(g.total); awake(1);
    navigator.wakeLock?.request('screen').then(l => { car ? car.lock = l : l.release(); }, () => {});
    if (sel.from.type === 'me') carFollow(); else car.play = true;
    voiceReady().then(() => { if (!car) return; car.talk = true; if (load('voice', true)) say(V`מתחילים.` + ' ' + V`לנסוע לחניון` + ', ' + lookup(vlang, car.o.pick.lot.he) + '.'); }); carLabel(); $('fpexit').focus(); requestAnimationFrame(carMove);
  }
  function carUnfollow() { if (car.watch != null) navigator.geolocation.clearWatch(car.watch); car.watch = null; car.live = false; car.msg = ''; }
  function shutCar() { if (!car) return; awake(0); say(''); carUnfollow(); car.lock?.release?.(); car = null; $('fp').hidden = true; $('fp').classList.remove('car'); document.body.classList.remove('driving'); $('stage').inert = $('sheet').inert = false; lastPlan = sel.from && sel.to ? compute() : null; options = lastPlan?.list ?? []; rechoose(); show(); size(1); fit(); }
  function fromCar() { const lot = byId(car.o.pick.lot.id); history.state?.fp ? history.back() : shutCar(); setTimeout(() => { sel.from = lot; changed(); if (options.length) { chosen = Math.max(0, options.findIndex(o => o.mode === 'walk')); openStreet(); follow(); } }, 120); }
  function carFollow() {
    if (!navigator.geolocation) { car.msg = T`אין גישה למיקום.`; return; }
    car.live = true; car.play = false; car.msg = T`מאתר את המיקום שלך…`;
    car.watch = navigator.geolocation.watchPosition(({ coords: c }) => {
      if (!car?.live) return; me = { id: 'me', type: 'me', label: T`המיקום שלי`, lat: c.latitude, lon: c.longitude, acc: c.accuracy }; car.speed = c.speed; const q = E.locate(car.g.pts, me, car.goal), lost = q.off > Math.max(70, c.accuracy * 1.5);
      if (!lost) { car.goal = q.at; car.lostAt = 0; car.msg = c.accuracy > 60 ? T`המיקום לא מדויק (כ-${Math.round(c.accuracy)} מ׳).` : ''; }
      else { car.lostAt ||= Date.now(); car.msg = T`המיקום שלך במרחק ${Math.round(q.off)} מ׳ מהמסלול.`; if (Date.now() - car.lostAt > 5000 && Date.now() - (car.asked ?? 0) > 25000) again_(); } carLabel();
    }, e => { if (!car) return; if (e.code === 1) { carUnfollow(); car.msg = T`אין גישה למיקום. אפשר להמשיך בהדגמה.`; } else car.msg = T`ממתין לקליטת מיקום…`; carLabel(); }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 1000 });
  }
  async function again_(quiet) {                                                // off the road: a new road from here to the same car park
    car.asked = Date.now(); if (!quiet && load('voice', true)) say(V`מחשב מסלול חדש.`); const mine = car;
    try { const here = me ?? { lat: car.here[0], lon: car.here[1] }, c = car.o.pick, r = await json(NET.route(`${LL(here)};${LL(c.end)}`)); if (car !== mine || car.o.pick !== c || r.code !== 'Ok') return; const list = r.routes.map(E.driveGuide).sort((a, b) => a.min - b.min), g = list.find(keepsOff) ?? list[0]; car.g = c.inner ? E.driveInside(g, c.leg, c.gate) : g; car.o.legs.find(l => l.kind === 'drive').path = car.g.pts; car.s = car.goal = 0; car.lostAt = 0; car.said.clear(); car.msg = ''; $('way').max = Math.round(car.g.total); carLabel(); } catch { /* tried again later */ }
  }
  /** The car park filled up on the way: on to the nearest one that still has room. */
  function lotCheck() {
    if (!car || car.o.pick.inner || car.g.total - car.s < 45) return; const now = spaces({ ...car.o.pick.lot, type: 'parking' }); if (!now || old(now) || now.status !== 'full' || lotPick === car.o.pick.lot.id) return;
    const at = E.israel(), next = C.parking.map(lot => ({ lot, end: lot, s: spaces({ ...lot, type: 'parking' }), walk: E.route(lot, sel.to, 'walk', { at, pace: +$('pace').value, noSteps: $('nosteps').checked }) })).filter(x => x.walk && x.s && !old(x.s) && x.s.status !== 'full').sort((a, b) => a.walk.min - b.walk.min)[0]; if (!next) return;
    car.o = { ...car.o, pick: { ...car.o.pick, ...next, full: false }, legs: [...car.o.legs.slice(0, -1), { ...car.o.legs.at(-1), min: next.walk.min, meters: next.walk.meters, path: next.walk.path }] }; if (load('voice', true)) say(V`החניון מלא.` + ' ' + V`לנסוע לחניון` + ', ' + lookup(vlang, next.lot.he) + '.'); car.warn = T`החניון התמלא. הנסיעה ממשיכה אל ${next.lot.name}.`; again_(true);
  }
  function carMove(t) {
    if (!car) return; const dt = Math.min(.1, (t - (car.last || t)) / 1000), g = car.g; car.last = t;
    if (car.live) car.s += (car.goal - car.s) * Math.min(1, dt * 2); else if (car.play) car.s = Math.min(g.total, car.s + dt * Math.max(25, g.total / 90));
    const p = E.along(g.pts, car.s), q = E.along(g.pts, Math.min(g.total, car.s + 25)); car.here = car.live && car.lostAt && me ? [me.lat, me.lon] : p; const want = g.total - car.s > 3 ? Math.atan2(X(q[1]) - X(p[1]), Y(p[0]) - Y(q[0])) * 180 / Math.PI : car.head; car.head += (((want - car.head + 540) % 360 + 360) % 360 - 180) * Math.min(1, dt * 4);
    if (t - car.drawn > (calm() ? 400 : 60)) {
      car.drawn = t; const r = m.getBoundingClientRect(), next = g.steps.find(s => s.at > car.s + 5), left = next ? next.at - car.s : 0, u = left > 2500 ? 5 : left > 700 ? 2.6 : 1.25; car.u = car.u ? car.u + (u - car.u) * .08 : u; const top = $('fptop').getBoundingClientRect().bottom, free = r.height - top - $('fpbar').offsetHeight;
      view.w = r.width * car.u; view.h = r.height * car.u; view.x = X(car.here[1]) - view.w / 2; view.y = Y(car.here[0]) - (top + free * .58) * car.u; draw();
    }
    if (t - (car.told ?? 0) > 250) { car.told = t; carLabel(); } requestAnimationFrame(carMove);
  }
  function carLabel() {
    if (!car) return; const { g, s, o } = car, next = g.steps.find(t => t.at > s + 5) ?? g.steps.at(-1), left = Math.max(0, next.at - s), there = g.total - s < 45, put = (id, t) => { if ($(id).textContent !== t) $(id).textContent = t; }, lot = o.pick.lot;
    $('fpsign').setAttribute('d', SIGN[there ? 'arrive' : left > 1500 ? 'on' : driveSign(next)]); put('fpdo', there ? T`הגעת אל ${lot.name}` : left < 40 ? driveText(next, T) : T`בעוד ${km(left)}, ${driveText(next, T)}`);
    put('fpnear', there ? o.pick.inner ? lot.where : lotEndText(lot) : E.along(g.pts, s)[3] || ''); const drive = E.driveLeft(g, s) * (1 + o.jam), all = drive + (there ? 0 : PARKED) + o.pick.walk.min, goal = lastPlan?.target, spare = goal && goal.wait < 600 ? Math.round(goal.wait - all) : null;
    put('fpleft', `${km(g.total - s)}, ${long(drive)}`); put('fpmode', !car.live ? T`הדגמה` : spare == null || spare > 300 ? T`בבניין ב-${clock(E.israel().min + all)}` : spare < 0 ? T`איחור של כ-${mins(-spare)}` : T`בבניין ב-${clock(E.israel().min + all)}, ${mins(spare)} לפני הזמן`);
    const msg = car.msg || car.warn || (tilesDown ? T`אין חיבור למפה. הוראות הנסיעה ממשיכות.` : ''); put('fpmsg', msg); $('fpmsg').hidden = !msg; $('fpnew').hidden = !there; put('fpnew', there ? T`המשך ברגל לבניין` : T`מסלול חדש מכאן`);
    $('fpplay').hidden = car.live; $('fpplay').textContent = there ? T`מההתחלה` : car.play ? T`עצירה` : T`המשך`; $('fplive').textContent = car.live ? T`מעבר להדגמה` : T`לפי המיקום שלי`; $('fpback').hidden = true; $('way').disabled = car.live; if (document.activeElement !== $('way') || car.play || car.live) $('way').value = s;
    if (!load('voice', true) || !car.talk || (!car.live && !car.play) || car.lostAt) return; const tell = (k, t) => { if (!car.said.has(k)) { car.said.add(k); say(t); } }, aloud = s => driveText({ ...s, name: '', dest: '' }, V);
    if (there) return tell('end', V`הגעת לחניון` + ', ' + lookup(vlang, lot.he) + '.'); const now = Math.max(55, (car.speed ?? 14) * 4.5), key = next.at;
    if (left < now) { car.said.add(key + 'b').add(key + 'c'); tell(key + 'a', aloud(next)); } else if (left < 350 && left > now + 90) { car.said.add(key + 'c'); tell(key + 'b', inMeters(left) + ', ' + aloud(next)); } else if (left < 2100 && left > 1300) tell(key + 'c', inMeters(left) + ', ' + aloud(next));
  }

  /* ---------- first-person view ---------- */
  const turnText = (kind, T, o) => ({ left: T`לפנות שמאלה`, right: T`לפנות ימינה`, 'sharp-left': T`פנייה חדה שמאלה`, 'sharp-right': T`פנייה חדה ימינה`, back: T`לחזור לאחור`, board: T`לעלות לשאטל בתחנה ${o?.board?.id ?? ''}`, alight: T`לרדת מהשאטל בתחנה ${o?.alight?.id ?? ''}`, arrive: T`הגעה ליעד` })[kind];
  /* spoken directions: recorded clips inside the app, one file for each language, joined here. No speech engine of the phone is used. */
  const vlang = LANG; let audio = null, clips = null, voiceNote = '', playing = [];
  const V = (s, ...a) => translate(vlang, s, a), spoken = p => p.type === 'building' ? V`בניין ${p.num}` + ', ' + brief(lookup(vlang, p.he)) : p.type === 'point' || p.type === 'place' || p.type === 'bus' ? V`הנקודה שבחרת` : lookup(vlang, p.he) || p.label;
  /** Distances are said as round numbers, the ones that were recorded. */
  const round = m => m < 95 ? Math.max(10, Math.round(m / 10) * 10) : Math.max(100, Math.round(m / 50) * 50), kilo = m => Math.min(5, m / 1000).toFixed(1).replace('.0', ''), inMeters = m => round(m) >= 1000 ? V`בעוד ${kilo(m)} קילומטרים` : V`בעוד ${round(m)} מטרים`, meters = m => round(m) >= 1000 ? V`${kilo(m)} קילומטרים` : V`${round(m)} מטרים`;
  function sound() { try { audio ??= new (globalThis.AudioContext ?? webkitAudioContext)(); if (audio.state !== 'running') audio.resume(); } catch { /* voiceReady says so */ } return audio; }   // called from a tap, which is when sound may start
  let loading = null; const voiceReady = () => loading ??= (async () => {
    try { if (!sound()) throw 0; const [index, bytes] = await Promise.all([json(`voice-${vlang}.json`), fetch(`voice-${vlang}.bin`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })]); clips = { index, bytes, ready: new Map() }; voiceNote = ''; }
    catch { voiceNote = T`קובץ ההקלטות לא נטען, ולכן אין הנחיות קוליות.`; loading = null; } show();
  })();
  const clipOf = k => { const at = clips.index[k]; if (!clips.ready.has(k)) clips.ready.set(k, audio.decodeAudioData(clips.bytes.slice(at[0], at[0] + at[1]))); return clips.ready.get(k); };
  /** The recorded parts of a sentence, in order. Room numbers are said digit by digit; what was not recorded is left out. */
  const partsOf = text => String(text).split(/[.,،፣።]+(?:\s+|$)/).map(t => t.trim()).filter(Boolean).flatMap(t => { if (clips.index[t]) return [t]; const m = t.match(/^(\D+?)\s*([\dA-Za-zא-ת/-]*\d[\dA-Za-zא-ת/-]*)$/), d = m?.[2].match(/\d/g); return m && clips.index[m[1]] && d.length < 6 ? [m[1], ...d] : []; });
  function hush() { for (const n of playing) try { n.stop(); } catch { /* ended */ } playing = []; }
  let turnOf = 0;
  async function say(text) {
    const mine = ++turnOf; hush(); if (!text || !clips || !audio) return; if (audio.state !== 'running') await audio.resume().catch(() => {});
    const list = partsOf(text), bufs = await Promise.all(list.map(k => clipOf(k).catch(() => null))); if (mine !== turnOf) return; let t = audio.currentTime + .05; (globalThis.spokenLog ??= []).push(list.join(' + '));
    for (const [i, b] of bufs.entries()) { if (!b) continue; const n = audio.createBufferSource(); n.buffer = b; n.connect(audio.destination); n.start(t); t += b.duration + (/^\d$/.test(list[i]) ? .03 : .16); playing.push(n); }
  }
  function guideAloud() {
    if (!load('voice', true) || !fp.talk || (!fp.live && !fp.play)) return; const { guide, s, o } = fp, quick = o.mode !== 'walk' && o.mode !== 'shuttle', tell = (key, text) => { if (!fp.said.has(key)) { fp.said.add(key); say(text); return true; } };
    if (fp.lost) { if (!fp.toldLost) { fp.toldLost = true; say(V`סטית מהמסלול.`); } return; } fp.toldLost = false;
    if (guide.total - s < 5) return tell('end', V`הגעת ליעד.` + ' ' + (fp.to ? '' : spoken(dest())) + (room && !fp.to ? ', ' + V`חדר ${room}` : ''));
    const next = guide.steps.find(t => t.at > s + 1); if (!next || next.kind === 'arrive') return; const far = next.at - s, near = next.near ? ', ' + V`ליד בניין ${next.near}` : '';
    if (far < (quick ? 22 : 12)) { fp.said.add(next.at + 'far'); tell(next.at + 'now', turnText(next.kind, V, o) + near); } else if (far < (quick ? 110 : 50) && far > (quick ? 45 : 25)) tell(next.at + 'far', inMeters(far) + ', ' + turnText(next.kind, V, o));
  }
  const SIGN = { left: 'M15 20v-8a3 3 0 0 0-3-3H5M9 5 5 9l4 4', right: 'M9 20v-8a3 3 0 0 1 3-3h7M15 5l4 4-4 4', back: 'M8 20V9a4 4 0 0 1 8 0v6M12 12l4 4 4-4', board: 'M4 5h16v12H4zM4 11h16M8 20v-3M16 20v-3', alight: 'M4 5h16v12H4zM4 11h16M8 20v-3M16 20v-3', arrive: 'M6 21V4h12l-3 4 3 4H6', on: 'M12 20V5M6 11l6-6 6 6' };
  let street = null, fp = null;                                            // fp: { guide, s, live, play, look, head, ... } while the view is open
  const awake = on => { if (inApp) fetch('/api/awake/' + on).catch(() => {}); };
  const dest = () => fp?.to ?? sel.to, BOX = S.area, modelled = (x, y) => x > BOX[0] + 90 && y > BOX[1] + 90 && x < BOX[0] + BOX[2] - 90 && y < BOX[1] + BOX[3] - 90;   // where the 3D town is
  /** o and to: another walk than the chosen one, such as to the bus stop. */
  function openStreet(o = options[chosen], to = null, view_ = null) {       // view_: map or eye; else as the last time
    if (!o || o.mode === 'car' || o.mode === 'transit') return; if (view_) save('view', view_); sound(); $('fp').hidden = false; $('stage').inert = $('sheet').inert = true;
    street ??= Street($('scene'), $('signs'), C, X, Y, s => s);
    history.pushState({ fp: 1 }, ''); fp = { to }; aim(o); fp.lock = null; navigator.wakeLock?.request('screen').then(l => { fp ? fp.lock = l : l.release(); }, () => {});
    if (sel.from?.type === 'me') follow(); else if (calm()) fp.play = false;
    awake(1); voiceReady().then(() => { if (!fp) return; fp.talk = true; if (load('voice', true)) say(V`מתחילים.` + ' ' + meters(fp.guide.total) + (fp.to ? '.' : ', ' + spoken(dest()))); }); label(); $('fpexit').focus(); requestAnimationFrame(move);
  }
  function aim(o) {
    const guide = E.guide(o.legs, C), full = guide.total; let end = full;
    if (dest()?.type === 'building') { const wall = s => { const p = E.along(guide.pts, s); return !!street && street.within(dest().num, X(p[1]), Y(p[0])); }; while (end > 1 && wall(end)) end--; if (end < full) { end = Math.max(1, end - 9); guide.total = end; guide.steps = guide.steps.filter(t => t.kind === 'arrive' || t.at < end - 2); guide.steps.at(-1).at = end; } }   // stop in front of the building, not inside it
    const ride = guide.steps.find(t => t.kind === 'board');
    fp = { ...fp, said: new Set(), guide, o, s: 0, goal: 0, play: true, lost: false, lostAt: 0, look: 0, tilt: 0, last: 0, off: 0, head: E.along(guide.pts, 1)[4], ride };
    street?.route(guide.pts.map(p => [X(p[1]), Y(p[0])]), dest(), dest().type === 'gate' ? dest().name : T`היעד`); $('way').max = Math.round(guide.total);
  }
  function shutStreet() {
    if (!fp) return; awake(0); say(''); fp.lock?.release?.(); if (fp.watch != null) navigator.geolocation.clearWatch(fp.watch); for (const t of ['deviceorientationabsolute', 'deviceorientation']) removeEventListener(t, compass);
    fp = null; flatView(false); $('fp').hidden = true; $('stage').inert = $('sheet').inert = false; $('street')?.focus(); lastPlan = sel.from && sel.to ? compute() : null; options = lastPlan?.list ?? []; lastPlan?.car ? rechoose() : chosen = clamp(chosen, 0, Math.max(0, options.length - 1)); show(); draw();
  }
  function compass(e) {                                                    // where the phone points: its top edge when it lies flat, its back when it stands
    if (!fp) return; let h;
    if (e.webkitCompassHeading != null) h = e.webkitCompassHeading;
    else { if (!e.absolute || e.alpha == null) return; const k = Math.PI / 180, a = e.alpha * k, b = e.beta * k, g = e.gamma * k, x = -Math.sin(a) * Math.cos(b) - Math.cos(a) * Math.sin(g) - Math.sin(a) * Math.sin(b) * Math.cos(g), y = Math.cos(a) * Math.cos(b) - Math.sin(a) * Math.sin(g) + Math.cos(a) * Math.sin(b) * Math.cos(g); h = Math.atan2(x, y) / k + 5; }   // 5: magnetic to true north in Israel
    fp.compass = (h + (screen.orientation?.angle ?? 0) + 360) % 360; fp.compassAt = Date.now();
  }
  function follow() {
    if (!navigator.geolocation) { fp.msg = T`אין גישה למיקום.`; return label(); }
    fp.live = true; fp.play = false; fp.msg = T`מאתר את המיקום שלך…`; DeviceOrientationEvent?.requestPermission?.().catch(() => {});
    addEventListener('deviceorientationabsolute', compass); addEventListener('deviceorientation', compass);
    fp.watch = navigator.geolocation.watchPosition(({ coords: c }) => {
      if (!fp?.live) return; me = { id: 'me', type: 'me', label: T`המיקום שלי`, lat: c.latitude, lon: c.longitude, acc: c.accuracy };
      const q = E.locate(fp.guide.pts, me, fp.goal); fp.off = q.off; const lost = q.off > Math.max(35, c.accuracy * 1.2);
      fp.lost = lost; fp.msg = lost ? T`המיקום שלך במרחק ${Math.round(q.off)} מ׳ מהמסלול.` : c.accuracy > 40 ? T`המיקום לא מדויק (כ-${Math.round(c.accuracy)} מ׳).` : ''; if (!lost) { fp.goal = q.at; fp.lostAt = 0; } else { fp.lostAt ||= Date.now(); if (c.accuracy < 60 && Date.now() - fp.lostAt > 6000 && Date.now() - (fp.asked ?? 0) > 20000) reroute(); } label();
    }, e => { if (fp?.live && e.code !== 1) { fp.msg = T`ממתין לקליטת מיקום…`; label(); } else if (fp) { stopFollow(); fp.msg = T`אין גישה למיקום. אפשר להמשיך בהדגמה.`; label(); } }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 2000 });
  }
  /** Off the way: a new one from where the user stands, by the same means. */
  async function reroute() {
    fp.asked = Date.now(); const mine = fp, own = fp.to, mode = fp.o.mode; let o = null;
    if (!own && !far(me)) { sel.from = me; lastPlan = compute(); options = lastPlan.list; chosen = Math.max(0, options.findIndex(x => x.mode === mode)); o = options[chosen]; }
    else { const end = own ?? footPlan(me, sel.to, E.israel()).list[0]?.gate ?? CENTRE; try { const f = E.footPath(await json(NET.foot(`${LL(me)};${LL(end)}`)), me, end), rest = own ? null : E.route(end, sel.to, 'walk', { at: E.israel(), pace: +$('pace').value, noSteps: $('nosteps').checked }), legs = [{ kind: 'walk', min: f.meters / PACE + (rest?.min ?? 0), meters: f.meters + (rest?.meters ?? 0), path: [...f.path, ...(rest?.path ?? [])] }]; o = { mode: 'walk', total: legs[0].min, legs }; } catch { /* tried again later */ } if (fp !== mine) return; }
    if (!o?.legs) { fp.msg = T`לא נמצא מסלול מהמקום הזה.`; return label(); } if (load('voice', true)) say(V`מחשב מסלול חדש.`); aim(o); fp.play = false; fp.msg = ''; label();
  }
  /** The map in place of the 3D view: the real place of the user, the way, and a line back to it. */
  function flatView(on) { $('fp').classList.toggle('car', on); document.body.classList.toggle('driving', on); if (fp) fp.flat = on; }
  function drawFlat(p) {
    const r = m.getBoundingClientRect(), top = $('fptop').getBoundingClientRect().bottom, free = r.height - top - $('fpbar').offsetHeight, u = Math.max(.3, fp.live && fp.lost ? fp.off / 1.11 / Math.max(120, Math.min(r.width, free) * .36) : .45); fp.u = fp.u ? fp.u + (u - fp.u) * .15 : u;
    fp.here = fp.live && me ? [me.lat, me.lon] : [p[0], p[1]]; fp.back = fp.live && fp.lost ? [p[0], p[1]] : null; view.w = r.width * fp.u; view.h = r.height * fp.u; view.x = X(fp.here[1]) - view.w / 2; view.y = Y(fp.here[0]) - (top + free * .55) * fp.u; draw();
  }
  function stopFollow() { if (fp.watch != null) navigator.geolocation.clearWatch(fp.watch); fp.watch = null; fp.live = fp.lost = false; fp.msg = ''; fp.goal = fp.s; }
  function label() {
    if (!fp || car) return; const { guide, s, o } = fp, next = guide.steps.find(t => t.at > s + 2) ?? guide.steps.at(-1), far = Math.max(0, next.at - s), riding = E.along(guide.pts, s + 1)[3] === 'ride', there = guide.total - s < 4;
    const round = far > 100 ? Math.round(far / 10) * 10 : Math.round(far / 5) * 5, name = turnText(next.kind, T, o);
    const side = next.kind.replace('sharp-', ''), put = (id, t) => { if ($(id).textContent !== t) $(id).textContent = t; };
    $('fpsign').setAttribute('d', SIGN[there ? 'arrive' : far > 60 && !riding && /left|right|back/.test(side) ? 'on' : SIGN[side] ? side : 'on']);
    put('fpdo', there ? T`הגעת ליעד` : riding ? name : round < 10 ? name : round >= 1000 ? T`בעוד ${km(round)}, ${name}` : T`בעוד ${round} מ׳, ${name}`);
    put('fpnear', there || next.kind === 'arrive' ? brief(dest().label) : riding ? T`בנסיעה בשאטל` : [fp.street, next.near ? T`ליד בניין ${next.near}` : next.kind === 'board' ? o.board.description ?? '' : ''].filter(Boolean).join(', '));
    const rest = o.total * (1 - s / guide.total), goal = fp.to ? null : lastPlan?.target, spare = goal && goal.wait < 600 ? Math.round(goal.wait - rest) : null;
    put('fpleft', guide.total - s >= 1000 ? T`נותרו ${km(guide.total - s)}` : T`${Math.round((guide.total - s) / 10) * 10} מ׳ נותרו`); put('fpmode', !fp.live ? T`הדגמה, מהירה מהליכה` : spare == null ? T`הגעה ב-${clock(E.israel().min + rest)}` : spare < 0 ? T`איחור של כ-${mins(-spare)}` : T`הגעה ב-${clock(E.israel().min + rest)}, ${mins(spare)} לפני הזמן`); guideAloud();
    put('fpmsg', fp.msg ?? ''); $('fpmsg').hidden = !fp.msg; { const next = there && fp.to?.next; $('fpnew').hidden = !fp.lost && !next; put('fpnew', next ? next.text : T`מסלול חדש מכאן`); }
    $('fpplay').hidden = fp.live; $('fpplay').textContent = there ? T`מההתחלה` : fp.play ? T`עצירה` : T`המשך`; $('fplive').textContent = fp.live ? T`מעבר להדגמה` : T`לפי המיקום שלי`; $('fpback').hidden = Math.abs(fp.look) < 4 && Math.abs(fp.tilt) < 4;
    $('way').disabled = !!fp.live; if (document.activeElement !== $('way') || fp.play) $('way').value = s;
  }
  let said = 0;
  const viewLook = map => { if (viewLook.was === map) return; viewLook.was = map; $('fpview').setAttribute('aria-label', map ? T`מעבר למבט ראשון` : T`מעבר למפה`); $('fpviewicon').setAttribute('d', map ? 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z' : 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14'); };
  $('fpview').onclick = () => { save('view', load('view', 'eye') === 'map' ? 'eye' : 'map'); };
  function move(t) {
    if (!fp) return; const dt = Math.min(.1, (t - (fp.last || t)) / 1000); fp.last = t; const { pts, total } = fp.guide, here = E.along(pts, fp.s + .5);
    if (fp.live) fp.s += (fp.goal - fp.s) * Math.min(1, dt * 2.5); else if (fp.play && fp.s < total) fp.s = Math.min(total, fp.s + dt * (here[3] === 'ride' ? 28 : ['bike', 'ebike', 'scooter'].includes(here[3]) ? 10 : 6));
    const p = E.along(pts, fp.s), q = E.along(pts, Math.min(total, fp.s + 9)), b = E.along(pts, Math.max(0, total - 9)), ahead = total - fp.s > 2 ? Math.atan2(X(q[1]) - X(p[1]), Y(p[0]) - Y(q[0])) * 180 / Math.PI : dest() ? Math.atan2(X(dest().lon) - X(b[1]), Y(b[0]) - Y(dest().lat)) * 180 / Math.PI : fp.head;
    const want = fp.live && fp.compass != null && Date.now() - fp.compassAt < 3000 ? fp.compass : ahead; fp.head += (((want - fp.head + 540) % 360 + 360) % 360 - 180) * Math.min(1, dt * 3.2);
    if (!fp.held && fp.play && fp.look) fp.look *= Math.exp(-dt * .8);
    const hx = X(p[1]), hy = Y(p[0]); if (t - (fp.asked ?? -9e9) > 1500) { fp.asked = t; wantNames(hx - 160, hy - 160, hx + 160, hy + 160); fp.street = streetAt(hx, hy); if (street && layers.names && fp.has !== namesAt) { fp.has = namesAt; street.names(namesOf('streets'), namesOf('houses')); } }
    const must = !street || fp.live && fp.lost || !modelled(X(p[1]), Y(p[0])), flat = must || load('view', 'eye') === 'map'; $('fpview').hidden = must; viewLook(flat); if (flat !== !!fp.flat) { fp.u = 0; flatView(flat); }
    if (flat) { if (t - (fp.drawn ?? 0) > (calm() ? 400 : 60)) { fp.drawn = t; drawFlat(p); } } else street.draw({ x: X(p[1]), y: Y(p[0]), turn: fp.head + fp.look, tilt: fp.tilt }, { top: $('fptop').getBoundingClientRect().bottom, bottom: $('fpbar').offsetHeight }, calm() ? 0 : t / 1400 % 1000, FS);
    if (t - said > 200) { said = t; label(); } requestAnimationFrame(move);
  }
  $('fpexit').onclick = () => history.state?.fp ? history.back() : car ? shutCar() : shutStreet();
  $('fpplay').onclick = () => { if (car) { if (car.g.total - car.s < 5) { car.s = 0; car.said.clear(); car.play = true; } else car.play = !car.play; return carLabel(); } if (fp.guide.total - fp.s < 4) { fp.s = 0; fp.said.clear(); fp.play = true; fp.head = E.along(fp.guide.pts, 1)[4]; } else fp.play = !fp.play; label(); };
  const muteLook = () => { const on = load('voice', true); $('fpmute').setAttribute('aria-pressed', on); $('fpmute').classList.toggle('off', !on); }; $('fpmute').onclick = () => { const on = !load('voice', true); save('voice', on); muteLook(); if (!on) say(''); }; muteLook();
  $('fplive').onclick = () => { if (car) { car.live ? carUnfollow() : carFollow(); return carLabel(); } fp.live ? stopFollow() : follow(); label(); }; $('fpback').onclick = () => { fp.look = fp.tilt = 0; label(); };
  $('way').oninput = () => { if (car) { car.play = false; car.s = +$('way').value; car.said.clear(); return carLabel(); } fp.play = false; fp.said.clear(); fp.s = +$('way').value; fp.head = E.along(fp.guide.pts, fp.s + 1)[4]; label(); };
  $('fpnew').onclick = () => { if (car) return fromCar(); const next = fp.to?.next; if (!fp.lost && next) { history.back(); setTimeout(next.go, 150); return; } reroute(); };
  const sc = $('signs'); sc.onpointerdown = e => { fp.held = [e.clientX, e.clientY]; sc.setPointerCapture(e.pointerId); };
  sc.onpointermove = e => { if (!fp?.held) return; fp.look = ((fp.look - (e.clientX - fp.held[0]) * .28 + 540) % 360 + 360) % 360 - 180; fp.tilt = clamp(fp.tilt + (e.clientY - fp.held[1]) * .15, -35, 40); fp.held = [e.clientX, e.clientY]; };
  sc.onpointerup = sc.onpointercancel = () => { if (fp) fp.held = null; };
  $('fp').onkeydown = e => { if (e.key === 'Escape') $('fpexit').click(); };

  $('pace').value = load('pace', '1'); $('nosteps').checked = load('steps', false);
  history.replaceState(null, ''); { const b = load('back', null); if (b) { save('back', null); tab = b; } } tick(); size(1); start(); document.fonts?.ready.then(() => size(level));
  poll(); pollLots(); pollNews(); setInterval(() => { if (!document.hidden) pollNews(); }, 3e5); document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); if (Date.now() - newsAt > 3e5) pollNews(); } });
  if (!inApp && !isFile && navigator.serviceWorker) {                       // works offline; the public page sits one folder above its files
    navigator.serviceWorker.register(isPages ? '../sw.js' : 'sw.js').catch(() => {});
    if (isPages) navigator.serviceWorker.getRegistrations().then(l => l.forEach(r => { if (new URL(r.scope).pathname === new URL('./', document.baseURI).pathname) r.unregister(); })).catch(() => {});
  }
}
