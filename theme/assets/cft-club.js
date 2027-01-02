/* cft-club.js (2026-12-31): Dance clubs around the city: walk in, dance with falling arrows. The user: "add clubs around the city where you
   can dance. in it there should be dance games with falling down arrows you have to follow".

     G.club = CFTClub.attach(G, api)   its row: cft-parts.js     words and numbers: D.CLUB (cft-club-data.js)     test: --club (tools/live/clubtest.js)
     .enter(place)      the visit, resolves on the street with what you did in there      .interaction(place)  E at the door
     .goal() .near() .task() .markers()   where the nearest one is: the arrow, a tap on the map, the map's list, the pins
     .tick(dt, still)   the fronts on the street: neon, the queue, the man at the door     .test  the open room, for tests and the play-test panel
   Four pieces below: PLACES + STREET, SOUND (the music and its clock), GAME (charts, judging, the falling arrows), ROOM (the hall and who is in it).
   The clock of the game is the clock of the sound card, never the frames. Where it can't play (no net, a test) a dry clock counts on.
   In the save: G.save.club = {n visits, songs, best: {'song:level': {s, stars}}, duel: {theme: wins}, moves: {worm: 1}, made: {block: n}, day, today}.
   On this device: localStorage 'cityfuntime.clublag' (arrows earlier or later, ms). Counters: clubsongs, danceoffs. */
(function () {
'use strict';
const TAU = Math.PI * 2, LAG = 'cityfuntime.clublag', LANE = ['#ff5c9a', '#35c9ff', '#ffc21f', '#8f6bff'], ROT = [Math.PI / 2, Math.PI, 0, -Math.PI / 2];   // left up down right; the drawn arrow points down
const mix = (a, b, k) => a + (b - a) * k, ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hex = c => '#' + (c >>> 0).toString(16).padStart(6, '0');

// a chart as text -> [{t: seconds, k: lane, len: seconds held}] (the letters: tools/club_charts.py)
const PAIR = { A: [0, 3], B: [0, 1], C: [0, 2], D: [1, 3], E: [1, 2], F: [2, 3] };
function parse(c, lv) {
  const s = c.lv[lv], u = 60 / c.bpm / 4, end = c.bars * 16 * u, out = []; let at = 0;
  for (let i = 0; i < s.length;) {
    at += parseInt(s[i++], 36); const q = s[i++];
    if (PAIR[q]) for (const k of PAIR[q]) out.push({ t: at * u, k, len: 0 });
    else if (q >= 'a') out.push({ t: at * u, k: q.charCodeAt(0) - 97, len: Math.min(parseInt(s[i++], 36) * u, end - at * u) });
    else out.push({ t: at * u, k: +q, len: 0 });
  }
  return out;
}

// the icon on every map: a mirror ball in a ring of the floor's colours
function icon(g, x, y, r, name) {
  g.save(); g.translate(x, y); g.beginPath(); g.arc(0, 0, r, 0, 6.3); g.fillStyle = '#241a4d'; g.fill();
  for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(0, 0, r * 0.86, i * TAU / 8 + 0.06, (i + 1) * TAU / 8 - 0.06); g.lineWidth = r * 0.2; g.strokeStyle = LANE[i % 4]; g.stroke(); }
  g.beginPath(); g.arc(0, 0, r * 0.62, 0, 6.3); g.fillStyle = '#dfe8ff'; g.fill(); g.save(); g.clip(); g.lineWidth = Math.max(0.6, r * 0.05); g.strokeStyle = '#6d7fb8';
  for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(-r, i * r * 0.22); g.lineTo(r, i * r * 0.22); g.stroke(); g.beginPath(); g.ellipse(0, 0, Math.abs(i) * r * 0.24 + 0.01, r * 0.62, 0, 0, 6.3); g.stroke(); }
  if (r > 7) for (const [a, b, c] of [[-0.3, -0.3, '#ff5c9a'], [0.12, -0.12, '#ffc21f'], [-0.12, 0.2, '#35c9ff'], [0.32, 0.26, '#8f6bff']]) { g.fillStyle = c; g.fillRect(a * r, b * r, r * 0.2, r * 0.18); }
  g.restore(); g.beginPath(); g.arc(0, 0, r, 0, 6.3); g.lineWidth = r * 0.12; g.strokeStyle = '#1f1a3d'; g.stroke();
  if (name) { g.font = '700 ' + Math.round(r * 0.8) + 'px Fredoka, Nunito, system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = r * 0.3; g.strokeStyle = '#fffaf0'; g.strokeText(name, 0, r * 1.65); g.fillStyle = '#a3157a'; g.fillText(name, 0, r * 1.65); }
  g.restore();
}

function attach(G, api) {
  const W = G.W, U = G.ui, D = G.D, C = D.CLUB, V = window.CFTVolume, THREE = W.THREE, { P, pick, rnd, clamp, gy, onFoot, synth } = CFTParts.tools(G), S = { on: false };
  const still = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches), T = () => window.CFT_TEST || null, low = () => !W.renderer.shadowMap.enabled;
  let alive = true;
  const st = () => { const s = G.save; if (!s.club) s.club = {}; const c = s.club; for (const k of ['best', 'duel', 'moves', 'made']) c[k] = c[k] || {}; c.n = c.n || 0; c.songs = c.songs || 0; return c; };
  const starsAll = () => Object.values(st().best).reduce((a, q) => a + (q.stars || 0), 0);
  const knows = m => !!st().moves[m.id] || starsAll() >= m.stars;

  // ================================================================== PLACES
  const clubs = () => G.placesOf('club'), themeOf = q => C.themeOf(q && q.name);
  const byNear = () => { const p = P(); return clubs().map(q => ({ q, d: Math.hypot(q.pin.x - p.x, q.pin.z - p.z) })).sort((a, b) => a.d - b.d); };
  const door = q => { const f = G.frontOf(q); return { x: f.x, z: f.z }; };
  S.near = (x, z, r) => { let b = null, bd = r; for (const q of clubs()) { const d = Math.hypot(q.pin.x - x, q.pin.z - z); if (d < bd) { bd = d; b = q; } } return b && Object.assign(door(b), { name: b.name || 'Dance club' }); };
  S.goal = () => { const b = byNear()[0]; return b ? Object.assign(door(b.q), { label: b.q.name || 'the dance club', e: '🪩' }) : null; };
  S.task = () => { const b = byNear()[0]; return b ? [Object.assign(door(b.q), { id: 'club', e: '🪩', n: 'Dance at ' + (b.q.name || 'the club'), d: b.d })] : []; };
  S.markers = function (list) {
    const shown = [];
    for (const { q, d } of byNear().slice(0, 40)) {
      if (shown.some(s => Math.hypot(s.x - q.pin.x, s.z - q.pin.z) < 50)) continue;
      shown.push(q.pin); list.push({ x: q.pin.x, z: q.pin.z, r: 12, paint: icon, name: q.name || 'Dance club', color: '#ff4fa3', edge: shown.length === 1 && d < 2500, kind: 'keep', top: true });
    }
  };
  // a house for a made-up club (cft-game.js createVirtual): its wall looks at a pavement, not into a back alley, and is wide enough
  S.good = b => { const w = W.wallSpot(b); if (!w) return false; for (let d = 1; d < 8; d += 0.8) if (W.paveAt(w.x + w.nx * d, w.z + w.nz * d)) return true; return false; };
  // every 2 km block has C.perBlock clubs: the ones of the map, and made-up ones in different corners for the rest (one at a time, where the streets are loaded)
  function makeSure() {
    if (G.state() !== 'play' || (G.dreaming && G.dreaming())) return;
    const p = P(), key = W.blockOf(p.x, p.z).key, c = st(), have = clubs().filter(q => W.blockOf(q.pin.x, q.pin.z).key === key), n = c.made[key] || 0;
    if (have.length >= C.perBlock || n >= C.perBlock) return;
    const l = W.loadStatus(p.x, p.z, 350); if (!l.total || l.built < l.total) return;
    if (n && have.some(q => Math.hypot(q.pin.x - p.x, q.pin.z - p.z) < 420)) return;   // the next one further on
    c.made[key] = n + 1; G.makePlace('club', p.x, p.z); G.dirty();
  }

  // ================================================================== STREET: the front of a club
  const fronts = new Map(); let shared = null, frontT = 0, lookT = 3, clock = 0, told = 0;
  const grey = m => { if (W.greyify) W.greyify(m, 'r'); if (W.seeThrough && !low()) W.seeThrough(m); return m; };
  function kitOf() {
    if (shared) return shared; const ins = G.inside, s = shared = { mats: [], geos: [] };
    const basic = p => { const m = grey(new THREE.MeshBasicMaterial(p)); s.mats.push(m); return m; }, lam = p => { const m = grey(new THREE.MeshLambertMaterial(p)); s.mats.push(m); return m; };
    s.vc = lam({ vertexColors: true }); s.neon = [0, 1, 2].map(() => basic({ vertexColors: true })); s.basic = basic; s.lam = lam;
    // the dancing sign: one figure, two ways to stand
    const dancer = f => ins.canvasTex(256, 320, (g, w, h) => {
      g.fillStyle = '#1a1238'; g.fillRect(0, 0, w, h); g.lineCap = g.lineJoin = 'round'; g.translate(f ? w : 0, 0); g.scale(f ? -1 : 1, 1);
      const L = (c, lw, ...p) => { for (const [cc, ww] of [[c, lw], ['#ffffff', lw * 0.34]]) { g.strokeStyle = cc; g.lineWidth = ww; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); } };
      L('#ffc21f', 16, [118, 122], [70, 92], [48, 44]); L('#ffc21f', 16, [138, 122], [190, 150], [214, 112]); L('#ff4fa3', 18, [128, 118], [132, 190]); L('#35c9ff', 16, [132, 190], [92, 236], [104, 290]); L('#35c9ff', 16, [132, 190], [178, 226], [222, 262]);
      for (const [c, lw] of [['#ff4fa3', 15], ['#ffffff', 5]]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.arc(128, 74, 25, 0, 7); g.stroke(); }
      g.setTransform(1, 0, 0, 1, 0, 0); g.strokeStyle = '#8f6bff'; g.lineWidth = 9; g.strokeRect(9, 9, w - 18, h - 18);
    });
    s.dance = [0, 1].map(f => basic({ map: dancer(f) })); return s;
  }
  // the thing above the door that says what kind of club it is, about 1.1 m
  function emblem(g, s, th) {
    const m = new W.Merge(), cy = new THREE.CylinderGeometry(0.5, 0.5, 1, 20), tor = new THREE.TorusGeometry(0.5, 0.09, 8, 24), ball = new THREE.SphereGeometry(0.5, 18, 12);
    if (th === 'disco') { m.add(new THREE.IcosahedronGeometry(0.62, 3), 0xcfd8f2, 0, 0, 0, 0, 0, 0, 1, 1, 1); for (let i = 0; i < 70; i++) { const y = 1 - (i + 0.5) / 35, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4; m.box(0.13, 0.13, 0.03, [0xffffff, 0xff8cc4, 0xffd76a, 0x9fc4ff][i % 4], Math.sin(a) * r * 0.62, y * 0.62, Math.cos(a) * r * 0.62, -Math.asin(y), a, 0); } }
    else if (th === 'neon') { m.add(cy, 0xb87bff, 0, -0.1, 0, 0, 0, 0, 0.12, 1.5, 0.12); for (let i = 0; i < 3; i++) m.add(tor, [0x22d3ee, 0xff4fd8, 0x7cf56a][i], 0, 0.1 + i * 0.28, 0, Math.PI / 2, 0, 0, 1.2 - i * 0.32, 1.2 - i * 0.32, 1); m.add(ball, 0xffe45c, 0, 0.85, 0, 0, 0, 0, 0.3, 0.3, 0.3); }
    else if (th === 'roller') { m.box(0.34, 0.62, 0.36, 0xffffff, 0, 0.36, -0.2); m.box(0.36, 0.34, 0.92, 0xffffff, 0, 0.05, 0.08); m.box(0.38, 0.12, 0.38, 0xff5c9a, 0, 0.62, -0.2); m.box(0.4, 0.07, 1.0, 0xff5c9a, 0, -0.15, 0.08); for (const z of [-0.26, 0.4]) for (const x of [-0.19, 0.19]) m.add(cy, 0xffc21f, x, -0.32, z, 0, 0, Math.PI / 2, 0.32, 0.13, 0.32); for (let i = 0; i < 4; i++) m.box(0.2, 0.035, 0.03, 0xff5c9a, 0, 0.2 + i * 0.1, 0.02 - i * 0.012); }
    else if (th === 'polka') { for (const x of [-0.52, 0.52]) m.box(0.26, 0.86, 0.5, 0xc8322b, x, 0.1, 0); for (let i = 0; i < 7; i++) m.box(0.07, 0.78 - (i % 2) * 0.08, 0.44 - (i % 2) * 0.06, i % 2 ? 0x2a1a14 : 0xf4ead2, -0.33 + i * 0.11, 0.1, 0); for (let i = 0; i < 6; i++) { m.box(0.06, 0.1, 0.06, 0xfffaf0, 0.52, -0.2 + i * 0.12, 0.27); m.add(ball, 0xffd23f, -0.52, -0.2 + i * 0.12, 0.27, 0, 0, 0, 0.07, 0.07, 0.07); } }
    else { m.add(new THREE.TorusGeometry(0.5, 0.075, 8, 24, Math.PI), 0x2b3550, 0, 0.12, 0, 0, 0, 0, 1.15, 1.25, 1); for (const x of [-0.57, 0.57]) { m.add(cy, 0x3be0b0, x, 0.02, 0, 0, 0, Math.PI / 2, 0.52, 0.2, 0.52); m.add(cy, 0x2b3550, x * 0.86, 0.02, 0, 0, 0, Math.PI / 2, 0.44, 0.16, 0.44); } }
    const o = m.mesh(); o.material = s.vc; g.add(o); return o;
  }
  const body = own => W.realPerson(Object.assign(W.randomLook((own.b || '').charCodeAt(1) * 31 + own.w), { hat: null, silly: null, balloon: null, bag: null, phones: null }), 'walk', own);
  function front(q) {
    const s = kitOf(), f = G.frontOf(q), w = f.wall, th = themeOf(q), Th = C.THEMES[th], g = new THREE.Group(), cw = w ? clamp(w.hw * 2, 3.4, 6) : 4.4, x0 = w ? w.x : f.x, z0 = w ? w.z : f.z, nx = w ? w.nx : 0, nz = w ? w.nz : 1;
    g.position.set(x0, W.groundAt(x0 + nx * 1.2, z0 + nz * 1.2), z0); g.rotation.y = Math.atan2(nx, nz);
    const e = { g, q, th, wall: !!w, t: Math.random() * 9, people: [], own: [], hw: cw / 2 }, m = new W.Merge(), n = [0, 1, 2].map(() => new W.Merge()), top = 2.75, [c0, c1, c2] = Th.col, dark = 0x1c1436;
    // a dark portal round the door, three lines of neon tube round it, a canopy, a carpet
    for (const x of [-1, 1]) m.box(0.62, top, 0.22, dark, x * (cw / 2 - 0.31), top / 2, 0.1); m.box(cw, 1.25, 0.3, dark, 0, top + 0.62, 0.14); m.box(cw + 0.16, 0.12, 0.9, Th.trim, 0, top, 0.45); m.box(1.5, 0.025, 2.3, 0xc2185b, 0, 0.02, 1.25); for (const x of [-1, 1]) m.box(0.07, 0.03, 2.3, 0xffc21f, x * 0.72, 0.022, 1.25);
    // the door: two red leaves with a round window each, lit from inside, and a long brass handle
    m.box(1.72, 2.36, 0.06, dark, 0, 1.18, 0.1); for (const x of [-1, 1]) { m.box(0.74, 2.16, 0.07, 0xb3122f, x * 0.39, 1.09, 0.13); m.box(0.6, 0.5, 0.03, 0x8f0d26, x * 0.39, 0.42, 0.165); m.add(new THREE.CylinderGeometry(0.21, 0.21, 0.04, 22), 0xd9a441, x * 0.39, 1.52, 0.165, Math.PI / 2, 0, 0); n[1].add(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 22), 0xffe08a, x * 0.39, 1.52, 0.17, Math.PI / 2, 0, 0); m.box(0.045, 0.6, 0.05, 0xf0c766, x * 0.1, 1.02, 0.2); }
    [c0, c1, c2].forEach((c, i) => { const o = 0.09 + i * 0.17, hx = cw / 2 - o; for (const x of [-1, 1]) n[i].box(0.055, top - 0.08, 0.05, c, x * hx, top / 2, 0.235); });
    for (let i = 0; i < Math.round(cw / 0.32); i++) n[i % 3].box(0.12, 0.05, 0.12, [c0, c1, c2][i % 3], -cw / 2 + 0.16 + i * 0.32, top - 0.075, 0.82);
    // the rope and its posts, on the side where people wait
    const side = q.pin.x * 13 % 2 > 0 ? 1 : -1, rx = side * (cw / 2 + 0.35); e.side = side;
    const posts = [0.6, 1.9, 3.2]; for (const d of posts) { m.box(0.3, 0.05, 0.3, 0xd9a441, rx, 0.03, d); m.box(0.06, 0.95, 0.06, 0xd9a441, rx, 0.5, d); m.box(0.12, 0.1, 0.12, 0xf0c766, rx, 1.0, d); }
    for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6, y = 0.86 - Math.sin(a * Math.PI) * 0.2; m.box(0.05, 0.05, 0.235, 0xb3122f, rx, y, posts[k] + a * 1.3, Math.cos(a * Math.PI) * 0.45, 0, 0); }
    const mm = m.mesh(); mm.material = s.vc; g.add(mm); n.forEach((k, i) => { const o = k.mesh(); o.material = s.neon[i]; o.castShadow = false; g.add(o); });
    // the name in tube letters, the dancer that sways, the thing on top
    const nm = G.inside.canvasTex(1024, 224, (c, a, b) => { c.fillStyle = '#1a1238'; c.fillRect(0, 0, a, b); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.font = '700 116px Fredoka, Nunito, system-ui'; let z = 116; while (z > 50 && c.measureText(q.name || 'Dance club').width > a - 70) { z -= 4; c.font = '700 ' + z + 'px Fredoka, Nunito, system-ui'; } c.lineWidth = 17; c.strokeStyle = hex(c0); c.strokeText(q.name || 'Dance club', a / 2, 88); c.fillStyle = '#fffaf0'; c.fillText(q.name || 'Dance club', a / 2, 88); c.font = '700 44px Fredoka, Nunito, system-ui'; c.fillStyle = hex(c1); c.fillText(Th.n.toUpperCase() + '  ·  ALWAYS OPEN', a / 2, 186, a - 60); });
    e.nm = nm; e.nmat = grey(new THREE.MeshBasicMaterial({ map: nm })); const pl = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); g.add(o); e.own.push(geo); return o; }; pl(new THREE.PlaneGeometry(cw - 0.2, (cw - 0.2) * 0.2), e.nmat, 0, top + 0.64, 0.3);
    const dy = top + 1.25 + 0.72; e.dance = [0, 1].map(i => { const o = pl(new THREE.PlaneGeometry(1.1, 1.38), s.dance[i], -side * (cw / 2 - 0.62), dy, 0.25); o.visible = !i; return o; }); const bk = new THREE.BoxGeometry(1.2, 1.48, 0.12); pl(bk, e.dark = grey(new THREE.MeshLambertMaterial({ color: dark })), -side * (cw / 2 - 0.62), dy, 0.18);
    e.emblem = emblem(g, s, th); e.emblem.position.set(side * (cw / 2 - 0.95), top + 1.25 + 0.72, 0.5); e.emblem.scale.setScalar(1.05);
    W.scene.add(g); return e;
  }
  // who stands there: the man at the door (unless the story has its own Tiny here), two or three who wait
  const toWorld = (e, x, z) => { const a = e.g.rotation.y, c = Math.cos(a), s = Math.sin(a); return { x: e.g.position.x + x * c + z * s, z: e.g.position.z - x * s + z * c }; };
  function people(e) {
    const put = (o, x, z, look, sway) => { const p = toWorld(e, x, z); if (!W.clearAt(p.x, p.z, 0.25)) { W.removeObj(o); return null; } o.position.set(p.x, gy(p.x, p.z), p.z); o.rotation.y = e.g.rotation.y + look; W.scene.add(o); const q = { o, x: p.x, z: p.z, d: window.CFTDance.fresh(false), sway, said: 0 }; o.userData.dn = q.d; e.people.push(q); return q; };
    const t = put(G.makeCastObj('tiny'), -e.side * 1.15, 1.0, Math.PI, false); if (t) t.tiny = true;
    if (!low()) for (let i = 0; i < 3; i++) { const l = Object.assign(W.randomLook(Math.random() * 1e6 | 0), { balloon: null, bag: null }); W.crowdFor(l, 'walk'); if (l.kid || W.isKid && W.isKid(l, 'walk')) continue; put(W.person(l), e.side * (e.hw + 0.8), 0.9 + i * 0.95, 0, i !== 1); }
  }
  const drop = k => { const e = fronts.get(k); fronts.delete(k); clearPeople(e); e.nm.dispose(); e.nmat.dispose(); e.dark.dispose(); for (const g of e.own) g.dispose(); W.removeObj(e.g); };
  const clearPeople = e => { for (const q of e.people) W.removeObj(q.o); e.people.length = 0; e.full = false; };
  S.shown = () => [...fronts.values()];
  const realTiny = e => { const a = G.rt.actors && G.rt.actors.get && [...G.rt.actors.values()].find(q => q && q.who === 'tiny' || q && q.id === 'tiny'); return !!a && a.obj && Math.hypot(a.obj.position.x - e.g.position.x, a.obj.position.z - e.g.position.z) < 14; };
  S.tick = function (dt, paused) {
    if ((lookT -= dt) <= 0) { lookT = 4; if (!(T() && !T().club)) makeSure(); }
    const p = P();
    if ((frontT -= dt) <= 0) {
      frontT = 0.6; const l = byNear(); let made = 0;
      for (const [k, e] of fronts) { const d = Math.hypot(e.q.pin.x - p.x, e.q.pin.z - p.z); if (d > 260 || e.q.gone || !e.wall && d < 60 && G.frontOf(e.q).wall) { drop(k); continue; } if (d < 62 && !e.full) { e.full = true; people(e); } else if (d > 85 && e.full) clearPeople(e); if (e.full) for (const q of e.people) if (q.tiny) q.o.visible = !realTiny(e); }
      for (const { q, d } of l) { if (d > 210 || made) break; if (!fronts.has(q.id) && W.loadStatus(q.pin.x, q.pin.z, 30).built) { fronts.set(q.id, front(q)); made++; } }
      const n = l[0]; if (n && n.d < 40 && !paused && !st().n && told < 1 && !(G.dreaming && G.dreaming())) { told++; U.tip('🪩 ' + (n.q.name || 'A dance club') + '! Go up to the door (E; phone: tap the button) and dance with the falling arrows.'); }
    }
    if (!fronts.size || dt <= 0) return; clock += dt; const beat = clock * 1.9, night = W.night || 0, s = shared;
    s.neon.forEach((m, i) => m.color.setScalar(still ? 1 : 0.9 + 0.12 * Math.sin(clock * 2.4 + i * 2.1) + night * 0.12)); const flip = Math.floor(clock * 0.95) % 2;
    for (const e of fronts.values()) {
      e.t += dt; if (!still) { e.emblem.rotation.y += dt * 0.7; e.dance[0].visible = !flip; e.dance[1].visible = !!flip; }
      if (!e.people.length) continue; const near = Math.hypot(e.g.position.x - p.x, e.g.position.z - p.z);
      for (const q of e.people) {
        if (!q.o.visible) continue; if (near < 45) { q.d.beat = beat + (q.tiny ? 0 : q.x % 2); W.animate(q.o, 0, dt, q.sway ? 'dnMove' : null); if (q.tiny && near < 9) { const a = Math.atan2(-(p.x - q.x), -(p.z - q.z)), df = Math.atan2(Math.sin(a - q.o.rotation.y), Math.cos(a - q.o.rotation.y)); q.o.rotation.y += df * Math.min(1, dt * 4); } }
        if (!paused && !q.tiny && near < 11 && clock > (e.word || 0) && Math.hypot(q.x - p.x, q.z - p.z) < 5) { e.word = clock + 14; W.say(q.o, pick(C.queue), 3.6); }
      }
    }
  };
  S.destroy = () => { alive = false; for (const k of [...fronts.keys()]) drop(k); if (shared) for (const m of shared.mats) { if (m.map) m.map.dispose(); m.dispose(); } if (actx) try { actx.close(); } catch (e) { /* closed already */ } };
  S.interaction = pl => ({ t: '🪩 Go in and dance · ' + (pl.name || 'Dance club'), fn: () => S.knock(pl) });
  // E at the door: the man says his word, then you are in. After your first visit he just nods
  S.knock = async function (pl) {
    const c = st(), e = fronts.get(pl.id), t = e && e.people.find(q => q.tiny && q.o.visible);
    if (t && !(T() && T().calm)) { W.say(t.o, pick(c.n ? C.doorAgain : C.door), 2.6); await new Promise(r => setTimeout(r, 1100)); if (!alive || G.ui.isOpen() || G.rt.busy) return null; }
    return S.enter(pl);
  };
  S.enter = async function (pl, o) {
    if (S.on || !G.inside || G.inside.on) return null;
    if (W.ride().mode !== 'foot') { if (G.save.equip.ride || W.ride().mode === 'drive') G.toggleRide(); }
    S.on = true; const c = st(), room = make(pl || { name: C.NAMES[0][0] }, o || {}), t0 = performance.now(); let r = null; c.n++;
    try { r = await G.inside.enter(room); } finally { S.on = false; S.test = null; }
    if (!alive || !r) return r; void t0;
    G.passTime(0.2 + r.songs * 0.35); if (r.money) G.addMoney(r.money, 'dancing'); if (r.xp) G.addXp(r.xp); if (r.happy) G.addHappy(Math.min(30, r.happy)); if (r.songs) G.addStat('style', Math.min(1, 0.2 * r.songs), true);
    for (let i = 0; i < r.songs; i++) api.bump('clubsongs'); for (let i = 0; i < r.wins; i++) api.bump('danceoffs');
    if (r.songs) { const x = pick(C.out[clamp(3 - r.stars, 0, 3)]); U.banner('🪩 ' + (r.songs === 1 ? 'One song danced' : r.songs + ' songs danced') + (r.money ? ' · +' + G.fmt$(r.money) : ''), x, 'done'); G.log('Danced ' + (r.songs === 1 ? 'a song' : r.songs + ' songs') + ' at ' + (pl && pl.name || 'a club'), '🪩'); }
    G.dirty(true); return r;
  };

  // ================================================================== SOUND: a piece of a song and where we are in it
  let actx = null; const bufs = new Map();
  const lag = () => { try { return clamp(+localStorage.getItem(LAG) || 0, -200, 200); } catch (e) { return 0; } }, setLag = v => { try { localStorage.setItem(LAG, String(clamp(v, -200, 200))); } catch (e) { /* until the page closes */ } };
  // the first `secs` seconds of a track (128 kbit/s: 16,000 bytes a second), decoded; the rest is never fetched
  function load(id, secs) {
    const c = C.CHARTS[id], had = bufs.get(id); if (had && had.secs >= secs) return had.p;
    const p = (async () => {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume().catch(() => {});
      const r = await fetch(window.ArkMusic.url(c.file)); if (!r.ok) throw new Error('song ' + r.status);
      const need = Math.ceil((secs + 1) * 16000) + 65536, parts = []; let n = 0;
      if (r.body && r.body.getReader) { const rd = r.body.getReader(); while (n < need) { const q = await rd.read(); if (q.done) break; parts.push(q.value); n += q.value.length; } rd.cancel().catch(() => {}); } else { const a = new Uint8Array(await r.arrayBuffer()); parts.push(a.subarray(0, need)); n = parts[0].length; }
      const all = new Uint8Array(n); let at = 0; for (const q of parts) { all.set(q, at); at += q.length; }
      return new Promise((y, no) => { const pr = actx.decodeAudioData(all.buffer, y, no); if (pr && pr.catch) pr.catch(no); });
    })();
    const e = { p, secs }; bufs.set(id, e); p.catch(() => { if (bufs.get(id) === e) bufs.delete(id); }); while (bufs.size > 2) bufs.delete(bufs.keys().next().value); return p;
  }
  // one run of a song. pos() = seconds since the first bar, by the sound card's clock
  function runner(id, o) {
    const c = C.CHARTS[id], len = c.bars * 240 / c.bpm, loop = o.loop ? Math.min(c.bars, 16) * 240 / c.bpm : 0, lead = o.loop ? 0 : 3; let src = null, vol = null, filt = null, base = 0, dry = null, sm = -lead, last = 0, dead = false, held = false, state = 'load', buf = null, sync = 0, tried = 0;
    const speed = () => (T() && T().clubSpeed) || 1, off = () => (actx.outputLatency || actx.baseLatency || 0.01) + lag() / 1000;
    const raw = () => { let q = actx.currentTime - base - off(); if (loop && q > 0) q %= loop; return q; };
    const play = from => {   // from = the place in the song (seconds since the first bar) that sounds first
      src = actx.createBufferSource(); src.buffer = buf; vol = actx.createGain(); filt = actx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 20000; src.connect(filt); filt.connect(vol); vol.connect(V.out(actx, 'music'));
      const t = actx.currentTime + 0.08, a = c.t0 + from, wait = Math.max(0, -a); base = t - from; const g = G.save.settings.music === false ? 0.0001 : o.gain == null ? 0.9 : o.gain;   // the music is switched off: so is this
      vol.gain.setValueAtTime(0.0001, t + wait); vol.gain.exponentialRampToValueAtTime(g, t + wait + (o.loop ? 0.5 : 0.25)); if (!loop) { const e = base + len; vol.gain.setValueAtTime(g, e); vol.gain.exponentialRampToValueAtTime(0.0001, e + 1.6); }
      if (loop) { src.loop = true; src.loopStart = c.t0; src.loopEnd = c.t0 + loop; } src.start(t + wait, Math.max(0, a)); state = 'live'; sm = from - 0.08;
    };
    const R = {
      id, c, len, get state() { return state; }, get dry() { return dry != null; },
      ready: () => state === 'live',
      go() {   // when it is loaded: off we go; after `max` seconds without it: without it
        state = 'wait'; const test = T() && !T().music, max = o.max || 9000; const without = () => { if (dead || state === 'live') return; dry = -lead; state = 'live'; if (!test && !o.loop) U.toast('🎵 The music got stuck on its way. The beat is still here!'); };
        if (test || !window.ArkMusic) { without(); return R; } const tm = setTimeout(without, max);
        load(id, c.t0 + (loop || len) + 2).then(b => { if (dead || state === 'live') return; buf = b; const start = () => { if (dead || state === 'live') return; if (actx.state === 'running') { clearTimeout(tm); play(-lead); } else if (tried++ < 12) { actx.resume().catch(() => {}); setTimeout(start, 120); } else { clearTimeout(tm); without(); } }; start(); }).catch(e => { console.warn('[cft] club song', e && e.message); clearTimeout(tm); setTimeout(without, 200); });
        return R;
      },
      tick(dt) { if (state !== 'live' || held) return; last = performance.now(); if (dry != null) { dry += dt * speed(); if (loop && dry > loop) dry -= loop; sm = dry; return; } const q = raw(); sm += dt; const e = q - sm; if (Math.abs(e) > 0.09) sm = q; else sm += e * Math.min(1, dt * 7); sync = q; },
      pos() { return sm; }, now() { return state !== 'live' || held ? sm : dry != null ? sm : sm + Math.min(0.05, (performance.now() - last) / 1000); },   // now: between two frames, for a key press
      tone(f, g) { if (filt) { filt.frequency.setTargetAtTime(f, actx.currentTime, 0.25); vol.gain.setTargetAtTime(G.save.settings.music === false ? 0.0001 : g, actx.currentTime, 0.25); } },
      hold(on) { if (on === held || state !== 'live') return; held = on; if (dry != null) return; if (on) { R.kill(0.05); } else { play(Math.max(-lead, sm - 1.2)); } },   // back in a bit before where you were
      kill(s) { if (src) { const x = src; try { vol.gain.cancelScheduledValues(actx.currentTime); vol.gain.setTargetAtTime(0.0001, actx.currentTime, s / 3); x.stop(actx.currentTime + s + 0.1); } catch (e) { /* not started */ } src = null; } },
      stop(s) { dead = true; if (state === 'live' || src) R.kill(s == null ? 0.3 : s); state = 'dead'; }, sync: () => sync, buffer: () => buf, ctx: () => actx,
    };
    return R;
  }
  S.sound = { load, runner, parse };   // tests

  // ================================================================== GAME: one dance. No pictures in here: the room reads g and draws
  function game(id, lv, run, on) {
    const c = C.CHARTS[id], notes = parse(c, lv).map(n => Object.assign(n, { j: 0, hold: 0 })), win = C.win[lv], M = C.meter, down = [null, null, null, null], out = win[2];
    const g = { id, lv, notes, total: notes.length, score: 0, combo: 0, best: 0, n: [0, 0, 0, 0], worth: 0, max: notes.reduce((a, q) => a + 1 + (q.len ? 0.5 : 0), 0), meter: M.start, fever: false, fevers: 0, over: false, lost: false, from: 0, last: null, len: run.len };
    const crowd = v => { g.meter = clamp(g.meter + v, M.floor[lv], 100); if (g.meter <= 0 && !g.lost) { g.lost = g.over = true; } };
    const cheer = up => { if (up) { g.combo++; g.best = Math.max(g.best, g.combo); if (!g.fever && g.combo >= C.fever[lv]) { g.fever = true; g.fevers++; on('fever'); } } else { if (g.combo >= 8) on('drop'); g.combo = 0; if (g.fever) { g.fever = false; on('cool'); } } };
    function judge(n, i, late) {   // i 0 perfect, 1 great, 2 ok, 3 miss
      n.j = i + 1; g.n[i]++; g.last = { i, k: n.k, t: run.pos(), late };
      if (i < 3) { g.worth += C.worth[i]; cheer(true); g.score += C.pts[i] * (g.fever ? 2 : 1) + Math.min(50, g.combo) * 5; crowd(M.hit[i]); if (n.len) { n.hold = 1; down[n.k] = n; } } else { cheer(false); crowd(-M.miss[lv]); }
      on(i < 3 ? 'hit' : 'miss', n, i);
    }
    g.press = function (k, at) {
      if (g.over) return; const t = at == null ? run.now() : at; let b = null, bd = out;
      for (let i = g.from; i < notes.length; i++) { const n = notes[i]; if (n.t - t > out) break; if (n.j || n.k !== k) continue; const d = Math.abs(n.t - t); if (d < bd) { bd = d; b = n; } }
      if (!b) { on('tap', { k }); return; } judge(b, bd <= win[0] ? 0 : bd <= win[1] ? 1 : 2, t - b.t);
    };
    const endHold = (n, ok) => { n.hold = ok ? 2 : 3; if (down[n.k] === n) down[n.k] = null; if (ok) { g.worth += 0.5; g.score += 500 * (g.fever ? 2 : 1); crowd(1.5); on('held', n); } else { cheer(false); crowd(-M.miss[lv] * 0.4); on('let', n); } };
    g.release = function (k, at) { const n = down[k]; if (!n) return; const t = at == null ? run.now() : at; endHold(n, t > n.t + n.len - 0.2); };
    g.auto = null;   // 'perfect' | 'miss': a test or the play-test panel dances
    g.tick = function () {
      if (g.over) return; const t = run.pos();
      if (g.auto === 'perfect') for (let i = g.from; i < notes.length && notes[i].t <= t; i++) if (!notes[i].j) g.press(notes[i].k, notes[i].t);
      for (const n of down) if (n && t >= n.t + n.len) endHold(n, true);
      while (g.from < notes.length && (notes[g.from].j || t - notes[g.from].t > out)) { const n = notes[g.from++]; if (!n.j) judge(n, 3); if (g.over) return; }
      if (t > g.len - 0.4 && g.from >= notes.length && !down.some(n => n && t < g.len)) g.over = true;
    };
    g.acc = () => g.worth / Math.max(1, g.max); g.stars = () => g.lost ? 0 : C.stars.filter(s => g.acc() >= s).length; g.down = down;
    return g;
  }
  S.game = game;

  // ================================================================== ROOM
  const RW = 15, RD = 12.4, RH = 4.7, TX = 8, TZ = 6, TS = 0.92, FZ = 5.2, SPOT = 6.25;   // metres; the floor of light: tiles, their size, its middle; where you dance
  // ---- the moves of the free dance: b = beat, m = the limbs (cft-dance.js P0), r = where the whole body is {y, tilt, turn, x}
  const saw = v => v - Math.floor(v), wob = (b, n) => Math.sin(b * Math.PI * (n || 1)), side1 = b => Math.floor(b) % 2 ? 1 : -1;
  const DO = {
    point(b, m) { const M = window.CFTDance.M.side[0], up = Math.floor(b) % 2; Object.assign(m, Math.floor(b / 4) % 2 ? window.CFTDance.mirror(M) : M); if (up) { m.cx = 0.9; m.cz = -0.45; m.ce = 0.5; m.hy *= -0.5; } },
    chicken(b, m, r) { const f = Math.abs(wob(b, 2)); Object.assign(m, { lx: 0.5, rx: 0.5, lk: -0.95, rk: -0.95, lz: 0.22, rz: 0.22, ax: 0.1, cx: 0.1, az: 0.55 + f * 0.75, cz: 0.55 + f * 0.75, ae: 2.2, ce: 2.2, bx: -0.22, hx: 0.25 - f * 0.4, bt: wob(b, 0.5) * 0.35 }); r.y = f * 0.05; },
    robot(b, m) { const s = Math.floor(b * 2) % 8, a = [[0, 1.5], [1.5, 1.5], [1.5, 0], [0, 0], [0, 1.5], [1.5, 0], [0.8, 0.8], [0, 0]][s]; Object.assign(m, { ax: a[0], cx: a[1], az: 0.25, cz: 0.25, ae: 1.55 - a[0] * 0.5, ce: 1.55 - a[1] * 0.5, bt: [0.4, 0.4, -0.4, -0.4, 0, 0, 0.3, -0.3][s], hy: [-0.5, 0.5, 0.5, -0.5, 0, 0, -0.4, 0.4][s], lk: -0.1, rk: -0.1 }); },
    sprinkler(b, m) { const k = saw(b / 4), t = k < 0.75 ? Math.floor(k * 16) / 12 : 1 - (k - 0.75) * 4; Object.assign(m, { ax: 2.4, az: 0.7, ae: 2.3, cx: 1.5, cz: 0.05, ce: 0.05, bt: 0.8 - t * 1.6, hy: 0.2 - t * 0.4, lx: 0.2, rx: -0.1, lk: -0.35, rk: -0.2, lz: 0.2, rz: 0.2 }); },
    moonwalk(b, m, r) { const s = wob(b), l = Math.max(0, s), q = Math.max(0, -s); Object.assign(m, { lx: 0.35 - l * 0.5, lk: -0.9 * q - 0.05, rx: 0.35 - q * 0.5, rk: -0.9 * l - 0.05, ax: s * 0.5, cx: -s * 0.5, ae: 0.6, ce: 0.6, bx: -0.1, hx: 0.15 }); r.turn = -Math.PI / 2; r.x = Math.sin(b * Math.PI / 8) * 1.3; if (Math.cos(b * Math.PI / 8) < 0) r.turn = Math.PI / 2; r.x = -Math.abs(0) + r.x; },
    squat(b, m, r) { const o = side1(b) > 0; Object.assign(m, { ax: 0.85, cx: 0.85, az: -0.5, cz: -0.5, ae: 1.35, ce: 1.35, lx: o ? 1.5 : 1.45, lk: o ? -0.15 : -2.4, rx: o ? 1.45 : 1.5, rk: o ? -2.4 : -0.15, lz: 0.2, rz: 0.2, bx: 0.05 }); r.y = Math.abs(wob(b)) * 0.12; },
    heli(b, m, r) { Object.assign(m, { ax: 0, cx: 0, az: 1.5, cz: 1.5, ae: 0, ce: 0, lx: 0.9, lk: -1.6, rx: 0, rk: -0.1, hx: 0.2 }); r.turn = b * Math.PI; r.y = Math.abs(wob(b)) * 0.22; },
    worm(b, m, r) { const a = b * Math.PI, s = Math.sin(a); Object.assign(m, { ax: 2.2 + s * 0.5, cx: 2.2 + s * 0.5, az: 0.25, cz: 0.25, ae: 0.9 - s * 0.7, ce: 0.9 - s * 0.7, lx: -0.25 - Math.cos(a) * 0.45, rx: -0.25 - Math.cos(a) * 0.45, lk: -0.35 - Math.max(0, Math.cos(a)) * 0.8, rk: -0.35 - Math.max(0, Math.cos(a)) * 0.8, bx: s > 0 ? s * 0.4 : s * 0.08, hx: 0.5 + s * 0.2 }); r.tilt = -Math.PI / 2 + Math.max(0, Math.cos(a)) * 0.17; r.y = 0.09 + Math.max(0, Math.sin(a + 0.6)) * 0.09; r.turn = Math.PI / 2; r.x = -1 + (saw(b / 16) < 0.5 ? saw(b / 16) : 1 - saw(b / 16)) * 4; if (saw(b / 16) >= 0.5) r.turn = -Math.PI / 2; },
    // what the crowd does while you are busy
    bounce(b, m) { const q = Math.abs(wob(b)); Object.assign(m, { ax: 1.4 + wob(b) * 0.3, cx: 1.4 - wob(b) * 0.3, az: 0.3, cz: 0.3, ae: 1.7, ce: 1.7, lx: 0.12 + q * 0.12, rx: 0.12 + q * 0.12, lk: -0.24 - q * 0.24, rk: -0.24 - q * 0.24, bt: wob(b, 0.5) * 0.2, hx: q * 0.12 }); },
    wave(b, m) { const s = wob(b, 0.5); Object.assign(m, { ax: 2.75, cx: 2.75, az: 0.25 - s * 0.32, cz: 0.25 + s * 0.32, ae: 0.2, ce: 0.2, bz: s * 0.12, lk: -0.16, rk: -0.16, lx: 0.08, rx: 0.08, lz: 0.16, rz: 0.16, hz: -s * 0.12 }); },
    clap(b, m) { const c = Math.max(0, Math.cos(b * TAU)); Object.assign(m, { clap: Math.max(0, 0.13 - c * 0.15), ax: 1.5, cx: 1.5, az: 0.12 - c * 0.35, cz: 0.12 - c * 0.35, ae: 0.75, ce: 0.75, lx: 0.1, rx: 0.1, lk: -0.2 - c * 0.15, rk: -0.2 - c * 0.15 }); },
    skate(b, m) { const s = wob(b, 0.5); Object.assign(m, { lx: 0.25 + s * 0.4, rx: 0.25 - s * 0.4, lk: -0.55, rk: -0.55, lz: 0.1 + Math.max(0, -s) * 0.25, rz: 0.1 + Math.max(0, s) * 0.25, ax: 0.25 - s * 0.5, cx: 0.25 + s * 0.5, az: 0.5, cz: 0.5, ae: 0.7, ce: 0.7, bx: -0.28, bz: s * 0.1, hx: 0.25 }); },
    scratch(b, m) { Object.assign(m, { ax: 1.1 + wob(b, 2) * 0.12, cx: 1.1, az: 0.05, cz: 0.05, ae: 0.7, ce: 0.7, hx: -0.1 + Math.abs(wob(b)) * 0.2, bt: wob(b, 0.5) * 0.12 }); },
  };
  S.DO = DO;

  function make(pl, opt) {
    const Dn = window.CFTDance, th = C.THEMES[opt.theme] ? opt.theme : themeOf(pl), Th = C.THEMES[th], name = pl.name || Th.n, touch = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches) || !!(T() && T().touch), LOW = low(), CK = W.CHAR_K || 1;
    const o = { name, cls: 'cft-homein cft-clubin', music: false, result: { songs: 0, wins: 0, money: 0, xp: 0, happy: 0, stars: 0 } }, R = o.result, cols = Th.col.map(c => new THREE.Color(c)), teach = G.wants && G.wants('clubsongs') && opt.teach !== false;
    let K = null, me = null, d = null, t = 0, yaw = 0, mode = 'walk', near = null, drag = null, sit = null, sayT = 0, step = 0, run = null, g = null, duel = null, sel = 0, lv = 0, asked = null, sayA = null, foot = null, dead = false, spin = -1, fall = -1, tired = 0, free1 = null, conf = null, confT = 0, tile = null, dots = null, ballM = null, blobs = null, dj = null, reg = null, tiny = null, glass = null, moodWas = null, phones = null, lastMode = '', result1 = null, hush = false, pulse = 0, bigT = 0, camAt = 'walk', camT = 0;
    const songs = Th.songs, solids = [], spots = [], crew = [], keys = {}, stick = { x: 0, y: 0, id: null }, pos = { x: -RW / 2 + 1.1, z: RD - 1.7, yaw: -Math.PI / 2 }, cam = { x: 0, y: 2.6, z: RD + 2, lx: 0, ly: 1.1, lz: 5, f: 48 }, root = { y: 0, tilt: 0, turn: 0, x: 0 }, waits = [], toWear = [], rings = [0, 1, 2, 3, 4, 5].map(() => ({ t: 9, k: 0, i: 0 })), padDown = [0, 0, 0, 0], ptr = new Map();
    const HK = touch ? '' : '<kbd>Esc</kbd>', K1 = k => touch ? '' : '<kbd>' + k + '</kbd>';
    o.html = '<p class="cft-hall-say" data-say hidden></p><div class="cft-home-t"><b>' + Th.e + ' ' + esc(name) + '</b><span>' + esc(Th.n) + '</span><span data-me></span></div>' +
      '<div class="cft-home-b" data-bar><button type="button" data-a="use" class="cft-home-e" hidden>' + K1('E') + '<span data-e></span></button><button type="button" data-a="menu">💃 <span>Dance</span>' + K1('M') + '</button><button type="button" data-a="leave">🚪 <span>Leave</span>' + HK + '</button></div>' +
      '<div class="cft-home-stick" data-stick><i></i></div><canvas class="cft-club-lanes" data-lanes hidden></canvas><button type="button" class="cft-club-stop" data-a="pause" aria-label="Pause" hidden><i></i><i></i></button>' +
      '<div class="cft-club-free" data-free hidden></div><div class="cft-club-pan" data-pan hidden role="dialog" aria-label="Dance"></div>';
    const $ = q => K.el.querySelector(q), box$ = () => K.el.querySelector('.cft-in');
    const say = (x, who, s) => { const e = $('[data-say]'); e.innerHTML = (who ? '<b>' + esc(who) + ':</b> ' : '') + esc(x); e.hidden = false; sayT = s || 3.8; };
    // a voiced line (the recordings: tools/voice_missions.py): the words stand there as long as it is spoken
    const speak = (id, who, raw) => { const q = G.cine && G.cine.clip(id, raw, ''), secs = q ? q.dur + 0.35 : 1.6 + raw.length * 0.055; say(raw, who, secs); if (q && !T() && G.save.settings.sound !== false) { if (sayA) sayA.pause(); sayA = new Audio(q.url); V.play(sayA, 0.95); const p = sayA.play(); if (p && p.catch) p.catch(() => {}); } return secs; };
    const wait = s => new Promise(r => waits.push({ t: s, r })), until = f => new Promise(r => waits.push({ t: 1e9, f, r }));
    const beat = () => run && run.state === 'live' ? run.pos() * run.c.bpm / 60 : t * 1.9;

    // ---------------------------------------------------------------- the hall
    o.build = function (k) {
      K = k; const { scene, camera, rbox, canvasTex } = K, lam = p => new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, p)), low1 = (x, y) => 0.66 + 0.34 * clamp(y / 1.8, 0, 1), box = (a, b, c) => new THREE.BoxGeometry(a, b, c), cyl = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n || 18), ball = (r, n) => new THREE.SphereGeometry(r, n || 16, 12);
      camera.near = 0.1; camera.far = 90; camera.updateProjectionMatrix(); scene.background = new THREE.Color(Th.sky ? 0x141b46 : 0x120d1f);
      const L = o.L = { hemi: new THREE.HemisphereLight(0xfff0e4, 0x9a86b0, 0.78), key: new THREE.DirectionalLight(0xfff2e0, 0.5), a: new THREE.PointLight(Th.col[0], 0.55, 11, 1.4), b: new THREE.PointLight(Th.col[2], 0.55, 11, 1.4) };
      L.key.position.set(3, 7, 13); L.a.position.set(-3.6, 3.4, 4.6); L.b.position.set(3.6, 3.4, 5.6); scene.add(L.hemi, L.key, L.a, L.b);
      const Q = K.parts(), N = K.parts(), add = (geo, c, x, y, z, a, sh, rx, rz) => Q.add(geo, c, x, y, z, rx || 0, a || 0, rz || 0, sh === false ? null : low1), neon = (geo, c, x, y, z, a, rx, rz) => N.add(geo, c, x, y, z, rx || 0, a || 0, rz || 0);
      const sheet = (w, h, mat, x, y, z, rx, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, 0); scene.add(m); return m; }, pic = (w, h, paint) => new THREE.MeshBasicMaterial({ map: canvasTex(w, h, paint) });
      const solid = (x, z, w, h) => solids.push([x - w / 2, x + w / 2, z - h / 2, z + h / 2]), spot = (id, x, z, r, text, fn) => spots.push({ id, x, z, r, t: text, fn });
      // ---- the floor round the tiles, the walls
      const floorT = canvasTex(512, 512, (c, w) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, w); if (th === 'polka' || th === 'roller') for (let y = 0; y < 8; y++) for (let x = 0; x < 3; x++) { const v = 205 + (x * 37 + y * 61) % 45; c.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; c.fillRect((x + (y % 2) * 0.5) * 171 - 85, y * 64, 169, 61); if (x === 2) c.fillRect((3 + (y % 2) * 0.5) * 171 - 85, y * 64, 169, 61); } else { c.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2) c.fillRect(x * 128, y * 128, 128, 128); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; for (let i = 0; i <= 4; i++) { c.strokeRect(-2, i * 128, w + 4, 1); c.strokeRect(i * 128, -2, 1, w + 4); } } }); floorT.wrapS = floorT.wrapT = THREE.RepeatWrapping; floorT.repeat.set(RW / 3.2, (RD + 3) / 3.2);
      const fm = sheet(RW, RD + 3, new THREE.MeshLambertMaterial({ map: floorT, color: Th.floorC }), 0, 0, (RD + 3) / 2, -Math.PI / 2); fm.renderOrder = -1;
      const WALL = Th.sky ? 1.0 : RH;
      const paper = canvasTex(1024, 512, (c, w, h) => paintWall(c, w, h)); paper.wrapS = THREE.RepeatWrapping;
      if (!Th.sky) {
        const wm = r => { const q = paper.clone(); q.needsUpdate = true; q.repeat.set(r, 1); return new THREE.MeshLambertMaterial({ map: q }); };
        sheet(RW, RH, wm(2), 0, RH / 2, 0); sheet(RD + 3, RH, wm(2), -RW / 2, RH / 2, (RD + 3) / 2, 0, Math.PI / 2); sheet(RD + 3, RH, wm(2), RW / 2, RH / 2, (RD + 3) / 2, 0, -Math.PI / 2);
        add(box(RW, 0.14, RD + 3), new THREE.Color(Th.wall2).multiplyScalar(0.62).getHex(), 0, RH + 0.05, (RD + 3) / 2, 0, false); for (let i = 0; i < 5; i++) add(box(RW, 0.22, 0.2), new THREE.Color(Th.wall2).multiplyScalar(0.85).getHex(), 0, RH - 0.1, 1 + i * 2.6, 0, false);
        for (const s of [-1, 1]) { add(box(0.1, 0.16, RD + 3), Th.trim, s * (RW / 2 - 0.05), 0.08, (RD + 3) / 2, 0, false); neon(box(0.05, 0.06, RD + 1), Th.col[s > 0 ? 2 : 0], s * (RW / 2 - 0.05), 3.35, (RD + 1) / 2); } add(box(RW, 0.16, 0.1), Th.trim, 0, 0.08, 0.05, 0, false); neon(box(RW - 0.3, 0.06, 0.05), Th.col[1], 0, 3.75, 0.05);
      } else {   // the roof of a house: a low wall, the city at night behind it, strings of bulbs
        sheet(64, 24, new THREE.MeshBasicMaterial({ map: canvasTex(2048, 768, (c, w, h) => skyline(c, w, h)), fog: false }), 0, 6.5, -14); for (const s of [-1, 1]) { const q = sheet(40, 24, new THREE.MeshBasicMaterial({ map: canvasTex(1024, 768, (c, w, h) => skyline(c, w, h)), fog: false }), s * 24, 6.5, 4, 0, -s * Math.PI / 2.4); void q; }
        add(box(RW + 0.4, WALL, 0.3), Th.wall, 0, WALL / 2, -0.1); add(box(RW + 0.5, 0.1, 0.42), Th.trim, 0, WALL + 0.03, -0.1, 0, false); for (const s of [-1, 1]) { add(box(0.3, WALL, RD + 3), Th.wall, s * (RW / 2 + 0.1), WALL / 2, (RD + 3) / 2); add(box(0.42, 0.1, RD + 3), Th.trim, s * (RW / 2 + 0.1), WALL + 0.03, (RD + 3) / 2, 0, false); neon(box(0.05, 0.05, RD), Th.col[s > 0 ? 1 : 2], s * (RW / 2 - 0.07), 0.82, RD / 2); }
        for (const [x, z] of [[-6.9, 0.7], [6.9, 0.7], [-6.9, 11.4], [6.9, 11.4]]) { add(cyl(0.06, 0.07, 4.6, 10), 0x2b3560, x, 2.3, z); add(cyl(0.34, 0.28, 0.55, 16), 0xd9713c, x, 0.28, z); add(ball(0.42), 0x3f9a58, x, 0.8, z); }
        const wire = (x1, z1, x2, z2) => { for (let i = 0; i <= 13; i++) { const a = i / 13; N.add(ball(0.055, 8), [0xffe9a8, Th.col[0], Th.col[1], Th.col[2]][i % 4], mix(x1, x2, a), 4.5 - Math.sin(a * Math.PI) * 0.7, mix(z1, z2, a)); } }; wire(-6.9, 0.7, 6.9, 0.7); wire(-6.9, 0.7, -6.9, 11.4); wire(6.9, 0.7, 6.9, 11.4); wire(-6.9, 0.7, 6.9, 11.4); wire(6.9, 0.7, -6.9, 11.4);
      }
      // ---- the floor of light
      add(rbox(TX * TS + 0.36, 0.1, TZ * TS + 0.36, 0.03), Th.trim, 0, 0.0, FZ, 0, false);
      const tt = canvasTex(128, 128, (c, w) => { c.fillStyle = '#39324f'; c.fillRect(0, 0, w, w); c.beginPath(); c.roundRect(5, 5, w - 10, w - 10, 12); const q = c.createRadialGradient(w / 2, w / 2, 8, w / 2, w / 2, 86); q.addColorStop(0, '#ffffff'); q.addColorStop(1, '#c9c4d6'); c.fillStyle = q; c.fill(); c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 3; c.stroke(); });
      const tg = new THREE.PlaneGeometry(TS, TS); tg.rotateX(-Math.PI / 2); tile = new THREE.InstancedMesh(tg, new THREE.MeshBasicMaterial({ map: tt }), TX * TZ); tile.frustumCulled = false; const m4 = new THREE.Matrix4(), c0 = new THREE.Color(0.5, 0.5, 0.5); for (let i = 0; i < TX * TZ; i++) { m4.makeTranslation((i % TX - (TX - 1) / 2) * TS, 0.056, FZ + ((i / TX | 0) - (TZ - 1) / 2) * TS); tile.setMatrixAt(i, m4); tile.setColorAt(i, c0); } scene.add(tile); o.now = new Float32Array(TX * TZ * 3).fill(0.4);
      // ---- the mirror ball and its dots of light: small, sharp, slow
      const bx = o.ball = new THREE.Vector3(0, 3.75, FZ); if (Th.sky) { for (const s of [-1, 1]) add(cyl(0.05, 0.05, 5.0, 8), 0x2b3560, s * 4.5, 2.4, FZ - 2.9); add(cyl(0.04, 0.04, 9.0, 8), 0x2b3560, 0, 4.85, FZ - 2.9, 0, false, 0, Math.PI / 2); bx.z = FZ - 2.6; } add(cyl(0.02, 0.02, RH - bx.y, 6), 0xc9ced8, bx.x, (RH + bx.y) / 2, bx.z, 0, false);
      const bg = new THREE.PlaneGeometry(0.098, 0.098), nb = 15 * 30, bm = ballM = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ color: 0xffffff }), nb), ob = new THREE.Object3D(), bc = new THREE.Color(); let bi = 0; for (let r = 0; r < 15; r++) { const ph = (r + 0.5) / 15 * Math.PI, n = Math.max(4, Math.round(Math.sin(ph) * 30)); for (let i = 0; i < n && bi < nb; i++) { const a = i / n * TAU + r * 0.2; ob.position.set(Math.sin(ph) * Math.cos(a) * 0.52, Math.cos(ph) * 0.52, Math.sin(ph) * Math.sin(a) * 0.52); ob.lookAt(ob.position.x * 2, ob.position.y * 2, ob.position.z * 2); ob.updateMatrix(); bm.setMatrixAt(bi, ob.matrix); const v = 0.55 + 0.45 * ((i * 7 + r * 13) % 10) / 10; bc.setRGB(v, v, Math.min(1, v * 1.08)); if ((i * 5 + r * 3) % 11 === 0) bc.lerp(cols[(i + r) % 3], 0.6); bm.setColorAt(bi++, bc); } } bm.count = bi; bm.position.copy(bx); scene.add(bm); add(ball(0.5, 20), 0x8f9ab8, bx.x, bx.y, bx.z, 0, false);
      const nd = LOW ? 46 : 96, dg = new THREE.CircleGeometry(0.06, 14); dots = new THREE.InstancedMesh(dg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), nd); dots.frustumCulled = false; for (let i = 0; i < nd; i++) { bc.set(0xffffff).lerp(cols[i % 3], i % 2 ? 0.35 : 0); dots.setColorAt(i, bc); } scene.add(dots);
      // ---- the stage and the DJ's desk
      add(rbox(5.4, 0.42, 1.9, 0.06), Th.wall2, 0, 0.21, 1.0); add(box(5.42, 0.05, 0.05), Th.trim, 0, 0.42, 1.96, 0, false); neon(box(5.2, 0.05, 0.04), Th.col[0], 0, 0.12, 1.97); solid(0, 1.0, 5.6, 2.1);
      add(rbox(2.7, 0.95, 0.6, 0.06), 0x2a2140, 0, 0.9, 1.5); add(rbox(2.86, 0.08, 0.76, 0.03), Th.trim, 0, 1.4, 1.5, 0, false); for (const s of [-1, 1]) { add(cyl(0.25, 0.25, 0.05, 28), 0x15121f, s * 0.72, 1.46, 1.48, 0, false); add(cyl(0.09, 0.09, 0.055, 18), Th.col[s > 0 ? 1 : 0], s * 0.72, 1.465, 1.48, 0, false); } add(rbox(0.5, 0.06, 0.42, 0.015), 0x3b3358, 0, 1.46, 1.48, 0, false); for (let i = 0; i < 6; i++) add(box(0.03, 0.03, 0.07), i % 2 ? 0xffc21f : 0xffffff, -0.17 + i * 0.068, 1.5, 1.4 + (i * 5 % 3) * 0.06, 0, false);
      const eq = o.eq = []; for (let i = 0; i < 11; i++) { const m = new THREE.Mesh(box(0.17, 0.62, 0.02), new THREE.MeshBasicMaterial({ color: Th.col[i % 3] })); m.position.set(-1.1 + i * 0.22, 0.9, 1.81); scene.add(m); eq.push(m); }
      for (const s of [-1, 1]) { const x = s * 3.55; add(rbox(1.15, 2.1, 0.8, 0.05), 0x221b36, x, 1.05, 0.6); solid(x, 0.6, 1.2, 0.9); for (const [y, r] of [[0.6, 0.4], [1.35, 0.27], [1.78, 0.12]]) { add(cyl(r, r, 0.05, 28), Th.trim, x, y, 1.0, 0, false, Math.PI / 2); add(cyl(r * 0.86, r * 0.86, 0.06, 28), 0x3f3760, x, y, 1.005, 0, false, Math.PI / 2); add(ball(r * 0.36), 0x15121f, x, y, 1.02, 0, false); } }
      dj = toaster(rbox, box, cyl, ball); spot('dj', 0, 2.35, 1.1, '🍞 Talk to DJ Toaster', () => { say(pick(C.dj), 'DJ Toaster'); dj.pop = 0; dj.look = 3; });
      // ---- the bar on the left
      { const x = -RW / 2 + 1.55, z = 5.4, l = 4.4; add(rbox(0.6, 1.02, l, 0.05), Th.wall2, x, 0.51, z); add(rbox(0.8, 0.08, l + 0.24, 0.03), Th.trim, x, 1.06, z, 0, false); neon(box(0.03, 0.05, l - 0.2), Th.col[1], x + 0.32, 0.2, z); solid(x - 0.35, z, 1.4, l + 0.3); for (let i = 0; i < 3; i++) { const sz = z - 1.4 + i * 1.4; add(cyl(0.2, 0.2, 0.09, 20), Th.col[i], x + 0.85, 0.74, sz, 0, false); add(cyl(0.035, 0.035, 0.7, 8), 0xc9ced8, x + 0.85, 0.36, sz); add(cyl(0.17, 0.2, 0.04, 18), 0xc9ced8, x + 0.85, 0.02, sz); solid(x + 0.85, sz, 0.3, 0.3); }
        for (let r = 0; r < 3; r++) { const y = 1.35 + r * 0.55; if (Th.sky && r > 1) break; add(box(0.3, 0.05, l - 0.4), Th.trim, -RW / 2 + 0.18, y, z, 0, false); for (let i = 0; i < 13; i++) { const c = [0xff5c9a, 0x35c9ff, 0xffc21f, 0x4fbf6b, 0xff8a3d, 0x8f6bff][(i * 5 + r * 2) % 6], bz = z - l / 2 + 0.42 + i * 0.3, h = 0.2 + (i * 7 + r) % 3 * 0.05; add(cyl(0.055, 0.06, h, 10), c, -RW / 2 + 0.2, y + 0.03 + h / 2, bz, 0, false); add(cyl(0.02, 0.03, 0.09, 8), 0xf4f1ea, -RW / 2 + 0.2, y + 0.06 + h, bz, 0, false); } }
        add(cyl(0.13, 0.1, 0.26, 16), 0xff8a3d, x, 1.23, z + 1.7, 0, false); for (let i = 0; i < 5; i++) add(cyl(0.012, 0.012, 0.34, 6), [0xff5c9a, 0xffffff, 0x35c9ff][i % 3], x - 0.04 + i * 0.02, 1.4, z + 1.7, 0, false, 0.1 * (i - 2), 0.08 * (i - 2));
        glass = new THREE.Group(); { const q = K.parts(); q.add(cyl(0.075, 0.05, 0.17, 16), 0xff7a59, 0, 0.085, 0); q.add(cyl(0.078, 0.076, 0.03, 16), 0xffd76a, 0, 0.175, 0); for (let i = 0; i < 3; i++) { q.add(new THREE.ConeGeometry(0.07, 0.045, 10), [0xff4fa3, 0x35c9ff, 0xffe45c][i], -0.05 + i * 0.05, 0.27 + (i % 2) * 0.03, 0, 0, 0, (i - 1) * -0.4); q.add(cyl(0.005, 0.005, 0.14, 5), 0xf4ead2, -0.045 + i * 0.045, 0.21, 0, 0, 0, (i - 1) * -0.4); } glass.add(q.mesh(lam())); } glass.visible = false; glass.userData.t = 9; scene.add(glass); o.barX = x; o.barZ = z;
        spot('bar', x + 1.25, z, 1.7, () => { const q = C.DRINKS[R.drinks || 0]; return q ? q[0] + ' ' + q[1] + ' · ' + G.fmt$(q[2]) : '🍹 The barkeeper'; }, drink); }
      // ---- sofas on the right, a table
      { const x = RW / 2 - 0.75, c = Th.col[2]; for (const z of [4.2, 7.4]) { add(rbox(1.0, 0.42, 2.2, 0.12), c, x, 0.25, z); add(rbox(0.34, 1.0, 2.3, 0.14), c, x + 0.45, 0.6, z); for (const s of [-1, 1]) add(rbox(0.95, 0.66, 0.26, 0.1), c, x, 0.36, z + s * 1.12); for (const s of [-1, 1]) add(rbox(0.16, 0.42, 0.5, 0.07), Th.col[s > 0 ? 1 : 0], x + 0.2, 0.68, z + s * 0.6, 0, true, 0, 0.25); solid(x, z, 1.1, 2.5); } add(cyl(0.4, 0.4, 0.06, 24), Th.trim, x - 0.1, 0.52, 5.8, 0, false); add(cyl(0.05, 0.05, 0.5, 8), 0x3b3358, x - 0.1, 0.26, 5.8); add(cyl(0.05, 0.035, 0.13, 10), 0x35c9ff, x - 0.2, 0.62, 5.7, 0, false); add(cyl(0.05, 0.035, 0.13, 10), 0xff5c9a, x, 0.62, 5.9, 0, false);
        spot('sofa', x - 1.0, 7.4, 1.0, '🛋️ Sit and watch', () => { sit = { x: x - 0.1, z: 7.4, y: 0, yaw: Math.PI / 2, t: 0 }; }); }
      // ---- the door, the shoes behind glass, what this kind of club has on its walls
      { const x = -RW / 2, z = RD - 1.7; add(box(0.12, 2.24, 1.2), Th.trim, x + 0.04, 1.12, z, 0, false); add(rbox(0.1, 2.1, 1.02, 0.02), 0xb3122f, x + 0.09, 1.05, z); add(ball(0.05), 0xffd257, x + 0.18, 1.05, z - 0.36, 0, false); const ex = pic(256, 96, (c, a, b) => { c.fillStyle = '#0c5a34'; c.fillRect(0, 0, a, b); c.fillStyle = '#eafff2'; c.font = '700 60px Fredoka, system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('OUT', a / 2, b / 2 + 4); }); sheet(0.8, 0.3, ex, x + 0.12, 2.45, z, 0, Math.PI / 2); spot('door', x + 0.6, z, 1.05, '🚪 Back to the street', () => G.inside.leave()); }
      if (!G.save.owned.discoshoes) { const x = -RW / 2 + 0.75, z = 8.75; add(rbox(0.8, 0.9, 0.8, 0.04), Th.wall2, x, 0.45, z); add(rbox(0.86, 0.06, 0.86, 0.02), Th.trim, x, 0.93, z, 0, false); solid(x, z, 0.9, 0.9); const q = K.parts(); for (const s of [-1, 1]) { q.add(rbox(0.13, 0.12, 0.34, 0.05), 0xf2f5ff, s * 0.1, 0.12, 0); q.add(rbox(0.13, 0.16, 0.14, 0.05), 0xf2f5ff, s * 0.1, 0.2, 0.09); q.add(rbox(0.14, 0.05, 0.36, 0.02), 0xff4fa3, s * 0.1, 0.04, 0); for (let i = 0; i < 14; i++) q.add(box(0.03, 0.03, 0.03), [0xff8cc4, 0xffd76a, 0x9fc4ff][i % 3], s * 0.1 + (i % 3 - 1) * 0.05, 0.13 + (i % 4) * 0.035, -0.14 + (i * 5 % 7) * 0.04, 0.6, i, 0); } o.shoes = q.mesh(lam()); o.shoes.position.set(x, 0.97, z); scene.add(o.shoes); const gl = new THREE.Mesh(box(0.7, 0.55, 0.7), new THREE.MeshBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.14, depthWrite: false })); gl.position.set(x, 1.24, z); scene.add(gl); o.shoeGlass = gl;
        spot('shoes', x + 0.95, z, 0.95, () => G.save.owned.discoshoes ? '' : '🪩 Disco shoes · ' + G.fmt$(G.priceOf('discoshoes')), () => { if (G.save.owned.discoshoes) return; const why = G.canBuy('discoshoes', pl); if (why) { say('Disco shoes: ' + why + '.'); return; } if (G.buy('discoshoes', pl)) { o.shoes.visible = false; say('They sparkle when you walk. Faster feet, +3 style.'); burst(30); } }); }
      deco({ add, neon, box, rbox, cyl, ball, sheet, pic, canvasTex, solid, scene });
      scene.add(Q.mesh(lam())); scene.add(N.mesh(new THREE.MeshBasicMaterial({ vertexColors: true })));
      // ---- confetti: one mesh, thrown when there is something to throw it for
      conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.075, 0.12), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 110); conf.frustumCulled = false; conf.visible = false; for (let i = 0; i < 110; i++) conf.setColorAt(i, bc.set(LANE[i % 4])); scene.add(conf); o.bits = [...Array(110)].map(() => ({ x: 0, y: -1, z: 0, vx: 0, vy: 0, vz: 0, r: Math.random() * 6 }));
      // ---- shadows under the feet
      const sb = canvasTex(64, 64, c => { const q = c.createRadialGradient(32, 32, 4, 32, 32, 31); q.addColorStop(0, 'rgba(16,8,24,.62)'); q.addColorStop(0.7, 'rgba(16,8,24,.4)'); q.addColorStop(1, 'rgba(16,8,24,0)'); c.fillStyle = q; c.fillRect(0, 0, 64, 64); }), sg = new THREE.PlaneGeometry(0.85, 0.85); sg.rotateX(-Math.PI / 2); blobs = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ map: sb, transparent: true, depthWrite: false }), 26); blobs.frustumCulled = false; blobs.renderOrder = 2; scene.add(blobs);
      // ---- you, the regular, everybody else
      me = K.me(); d = Dn.fresh(false); if (me) { me.visible = true; K.seat(me, pos.x, 0, pos.z, pos.yaw); me.rotation.order = 'YXZ'; me.userData.dn = d; moodWas = me.userData.moodRest; me.userData.moodRest = 'joy'; }
      const rf = body(Th.reg); K.seat(rf, 4.7, 0, 6.1, 0.9); rf.rotation.order = 'YXZ'; reg = { f: rf, d: Dn.fresh(false), x: 4.7, z: 6.1, hx: 4.7, hz: 6.1, yaw: 0.9, move: 'point', root: { y: 0, tilt: 0, turn: 0, x: 0 } }; rf.userData.dn = reg.d; if (th === 'silent') wearPhones(rf, 0xff4fa3); spot('reg', 3.8, 6.1, 1.5, Th.reg.e + ' ' + Th.reg.n + ': dance-off!', () => { say(Th.reg.hi, Th.reg.n, 4.6); openMenu(true); });
      crowd(); wake();
    };
    // headphones for the silent disco: on the real skull, so they wait until somebody's model is there (fitPhones, every frame)
    const wearPhones = (f, c) => { const q = { f, c, on: true, m: null }; toWear.push(q); return q; };
    function fitPhones() {
      for (let i = toWear.length - 1; i >= 0; i--) {
        const w = toWear[i], u = w.f && w.f.userData, M = u && u.model; if (!u || !u.head) { toWear.splice(i, 1); continue; } if (u.modelId && !M) continue; toWear.splice(i, 1);
        const F = M && M.fit, rx = F ? 0.0905 * F.sx + 0.012 : 0.155, y = F ? F.y - 0.012 : 0.13, top = F ? 0.1145 * F.sy + 0.03 : 0.155, z = F ? (F.z || 0) + 0.01 : 0.01, q = K.parts();
        const band = new THREE.TorusGeometry(1, 0.1, 8, 22, Math.PI); band.scale(rx + 0.012, top, 0.16); q.add(band, 0x2b3550, 0, y, z); for (const x of [-1, 1]) { q.add(new THREE.CylinderGeometry(0.046, 0.05, 0.045, 18), w.c, x * (rx + 0.016), y, z, 0, 0, Math.PI / 2); q.add(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 14), 0xffffff, x * (rx + 0.018), y, z, 0, 0, Math.PI / 2); }
        const m = w.m = q.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x333333 })), h = M ? M.bones.Head : u.head; if (M) m.scale.setScalar(M.k); m.visible = w.on; h.add(m); (o.worn = o.worn || []).push([h, m]);
      }
    }
    function crowd() {
      const n = LOW ? C.crowdLow : C.crowd, slots = [[-3.3, 3.2], [-2.0, 3.6], [-0.8, 3.1], [0.9, 3.3], [2.2, 3.0], [3.4, 3.7], [-3.5, 4.9], [-2.3, 5.2], [2.4, 4.7], [3.5, 5.0], [4.3, 2.3], [-3.4, 7.1], [3.3, 7.3], [5.2, 3.0], [-4.7, 2.7]];
      for (let i = 0; i < n; i++) {
        const l = Object.assign(W.randomLook(Math.random() * 1e6 | 0), { hat: null, silly: null, balloon: null, bag: null, phones: null }); if (W.isKid && W.isKid(l, 'walk')) l.h = 0.95; W.crowdFor(l, 'walk'); const f = W.person(l), s = slots[(i * 7) % slots.length], q = { f, d: Dn.fresh(false), x: s[0] + rnd(-0.15, 0.15), z: s[1] + rnd(-0.15, 0.15), yaw: Math.PI + rnd(-0.7, 0.7), lag: rnd(-0.06, 0.06), mv: pick(['bounce', 'wave', 'groove', 'clap', 'bounce']), next: rnd(6, 20), a: i / n * TAU }; f.visible = false;
        K.seat(f, q.x, 0, q.z, q.yaw); f.userData.dn = q.d; if (th === 'silent') wearPhones(f, Th.col[i % 3]); crew.push(q);
      }
      // (skates: everybody in this city wears them anyway)
    }

    // ---- DJ Toaster: a chrome head with two slots, a bow tie, two arms on two records
    function toaster(rbox, box, cyl, ball) {
      const gr = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ vertexColors: true }), part = f => { const q = K.parts(); f(q); return q.mesh(mat); }, q = { g: gr, pop: 9, look: 0 };
      gr.add(part(p => { p.add(rbox(0.62, 0.72, 0.4, 0.1), 0x7a2be2, 0, 1.06, 0); p.add(rbox(0.3, 0.62, 0.06, 0.02), 0xfffaf0, 0, 1.08, 0.19); for (const s of [-1, 1]) p.add(new THREE.ConeGeometry(0.08, 0.15, 4), 0xff4fa3, s * 0.08, 1.33, 0.24, 0, 0, s * Math.PI / 2); p.add(cyl(0.1, 0.12, 0.16), 0x8f9ab8, 0, 1.48, 0); }));
      const h = q.head = new THREE.Group(); h.position.y = 1.5; gr.add(h);
      h.add(part(p => { p.add(rbox(0.82, 0.54, 0.46, 0.13), 0xd9e0ee, 0, 0.3, 0); p.add(rbox(0.86, 0.08, 0.5, 0.03), 0x8f9ab8, 0, 0.05, 0); for (const z of [-0.1, 0.1]) p.add(box(0.6, 0.02, 0.09), 0x2a2140, 0, 0.572, z); p.add(rbox(0.07, 0.13, 0.12, 0.02), 0xff4fa3, 0.45, 0.36, 0); for (const s of [-1, 1]) { p.add(ball(0.095), 0xffffff, s * 0.18, 0.36, 0.2); p.add(ball(0.045), 0x1a1238, s * 0.17, 0.36, 0.285); p.add(box(0.17, 0.03, 0.03), 0x1a1238, s * 0.19, 0.49, 0.24, 0, 0, s * 0.18); } const mo = new THREE.TorusGeometry(0.13, 0.022, 8, 18, Math.PI); p.add(mo, 0x1a1238, 0, 0.23, 0.235, 0, 0, Math.PI); p.add(new THREE.TorusGeometry(0.47, 0.03, 8, 24, Math.PI), 0x2b3550, 0, 0.3, 0); for (const s of [-1, 1]) p.add(cyl(0.12, 0.12, 0.08), 0xffc21f, s * 0.46, 0.26, 0, 0, 0, Math.PI / 2); }));
      q.toast = [-0.1, 0.1].map(z => { const m = part(p => { p.add(rbox(0.4, 0.36, 0.06, 0.025), 0xb9753a, 0, 0, 0); p.add(rbox(0.33, 0.29, 0.066, 0.025), 0xf0c98a, 0, 0, 0); }); m.position.set(0, 0.42, z); h.add(m); return m; });
      q.arm = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * 0.36, 1.32, 0); a.add(part(p => { p.add(cyl(0.065, 0.06, 0.4, 12), 0x7a2be2, 0, -0.17, 0.05, -0.35); p.add(cyl(0.055, 0.05, 0.42, 12), 0x8f9ab8, 0, -0.33, 0.3, -1.25); p.add(ball(0.085), 0xfffaf0, 0, -0.39, 0.5); })); gr.add(a); return a; });
      gr.position.set(0, 0.1, 0.92); K.scene.add(gr); return q;
    }
    function drink() {
      const q = C.DRINKS[R.drinks || 0]; if (!q) { say(pick(C.bar), 'Barkeeper'); return; } if (glass.userData.t < 2.4) return; if (G.save.money < q[2]) { say('That is ' + G.fmt$(q[2]) + '. You have ' + G.fmt$(G.save.money) + '.', 'Barkeeper'); return; }
      R.drinks = (R.drinks || 0) + 1; G.addMoney(-q[2], ''); G.sfx.cash(); G.addEnergy(q[3]); G.addHappy(q[4]); say(q[5] + ' +' + q[3] + ' ⚡', q[1], 4); glass.userData.t = 0;
    }
    function paintWall(c, w, h) {
      const base = hex(Th.wall), two = hex(Th.wall2), [a, b, e] = Th.col.map(hex); c.fillStyle = base; c.fillRect(0, 0, w, h);
      if (th === 'disco') { for (let y = 0; y < 3; y++) for (let x = 0; x < 8; x++) { const X = x * 128 + 64, Y = y * 128 + 40; for (const [r, q] of [[58, '#e07a2f'], [43, '#f2b134'], [27, two], [13, '#ff8cc4']]) { c.beginPath(); c.arc(X, Y, r, 0, 7); c.fillStyle = q; c.globalAlpha = 0.72; c.fill(); } } c.globalAlpha = 1; }
      else if (th === 'roller') { c.fillStyle = two; c.fillRect(0, 0, w, h * 0.42); [a, '#ffffff', b, '#ffffff', e].forEach((q, i) => { c.fillStyle = q; c.fillRect(0, h * 0.42 + i * 17, w, 17); }); c.fillStyle = '#fff'; for (let i = 0; i < 9; i++) star(c, 60 + i * 114, 62 + (i % 2) * 74, 24); }
      else if (th === 'polka') { for (let i = 0; i < 16; i++) { const v = (i * 37) % 24; c.fillStyle = 'rgb(' + (150 + v) + ',' + (100 + v) + ',' + (62 + v) + ')'; c.fillRect(i * 64, 0, 62, h); c.strokeStyle = 'rgba(70,36,16,.28)'; c.lineWidth = 2; for (let k = 0; k < 3; k++) { c.beginPath(); const x = i * 64 + 12 + k * 17; c.moveTo(x, 0); c.bezierCurveTo(x + 9, h * 0.3, x - 9, h * 0.6, x + 4, h); c.stroke(); } } c.fillStyle = '#6e4428'; c.fillRect(0, h * 0.64, w, 14); }
      else { for (let y = 0; y < 5; y++) for (let x = 0; x < 16; x++) { const X = x * 64, Y = y * 64; for (const [p, q] of [[[0, 0, 64, 0], 'rgba(255,255,255,.17)'], [[64, 0, 64, 64], 'rgba(0,0,0,.13)'], [[64, 64, 0, 64], 'rgba(0,0,0,.24)'], [[0, 64, 0, 0], 'rgba(255,255,255,.07)']]) { c.fillStyle = q; c.beginPath(); c.moveTo(X + 32, Y + 32); c.lineTo(X + p[0], Y + p[1]); c.lineTo(X + p[2], Y + p[3]); c.fill(); } } }
      c.fillStyle = two; c.fillRect(0, h * 0.74, w, h * 0.26); c.fillStyle = hex(Th.trim); c.fillRect(0, h * 0.735, w, 7); c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 4; for (let i = 0; i < 8; i++) c.strokeRect(i * 128 + 12, h * 0.78, 104, h * 0.17);
    }
    const star = (c, x, y, r) => { c.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? r * 0.45 : r, a = i * Math.PI / 5 - Math.PI / 2; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); };
    function skyline(c, w, h) {
      const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#0f1640'); q.addColorStop(0.55, '#31307a'); q.addColorStop(0.8, '#8a4a94'); c.fillStyle = q; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; for (let i = 0; i < 130; i++) c.fillRect((i * 397) % w, (i * 173) % (h * 0.5), 2 + i % 2, 2 + i % 2); c.fillStyle = '#fff3cf'; c.beginPath(); c.arc(w * 0.76, h * 0.17, 40, 0, 7); c.fill(); c.fillStyle = '#e9d9ab'; for (const [x, y, r] of [[-12, -8, 8], [14, 10, 6], [6, -18, 5]]) { c.beginPath(); c.arc(w * 0.76 + x, h * 0.17 + y, r, 0, 7); c.fill(); }
      for (let l = 0; l < 3; l++) { let x = -20; for (let i = 0; x < w; i++) { const bw = 58 + (i * 47 + l * 31) % 76, hh = h * (0.5 - l * 0.09) * (0.5 + ((i * 61 + l * 29) % 50) / 100), y = h - hh; c.fillStyle = ['#2b2b6e', '#22215a', '#191745'][l]; c.fillRect(x, y, bw - 4, hh); if (i % 3 === 0) { c.fillRect(x + bw / 2 - 3, y - 34, 5, 34); c.fillStyle = '#ff5c6a'; c.fillRect(x + bw / 2 - 4, y - 38, 7, 7); } for (let yy = y + 12; yy < h - 6; yy += 20) for (let xx = x + 8; xx < x + bw - 16; xx += 16) if ((xx * 7 + yy * 13 + l * 5 | 0) % 5 < 2) { c.fillStyle = ['#ffd98a', '#ffeec2', '#8fd8ff'][(xx + yy | 0) % 3]; c.fillRect(xx, yy, 8, 11); } x += bw; } }
    }
    function deco(k) {
      const { add, neon, box, rbox, cyl, ball, sheet, pic, solid } = k, [a, b, e] = Th.col, font = 'px Fredoka, Nunito, system-ui';
      const sign = (txt, w, h, x, y, z, ry, c1) => { const m = sheet(w, h, pic(1024, Math.round(1024 * h / w), (c, W0, H0) => { c.fillStyle = '#1a1238'; c.fillRect(0, 0, W0, H0); c.strokeStyle = hex(c1); c.lineWidth = 12; c.strokeRect(12, 12, W0 - 24, H0 - 24); let s = Math.round(H0 * 0.56); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.font = '700 ' + s + font; while (s > 30 && c.measureText(txt).width > W0 - 110) { s -= 4; c.font = '700 ' + s + font; } c.lineWidth = s * 0.17; c.strokeText(txt, W0 / 2, H0 / 2 + 4); c.fillStyle = '#fffaf0'; c.fillText(txt, W0 / 2, H0 / 2 + 4); }), x, y, z, 0, ry); return m; };
      if (!Th.sky) sign(name, 4.6, 0.92, 0, 3.15, 0.07, 0, a); else { add(box(4.9, 1.1, 0.12), 0x2b3560, 0, 3.1, -0.1, 0, false); for (const s of [-1, 1]) add(cyl(0.05, 0.05, 3, 8), 0x2b3560, s * 2.1, 1.6, -0.1); sign(name, 4.6, 0.92, 0, 3.1, -0.03, 0, a); }
      const poster = (x, y, z, ry, em, txt, bg) => { sheet(0.95, 1.3, pic(380, 520, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = '#fffaf0'; c.lineWidth = 12; c.strokeRect(12, 12, w - 24, h - 24); c.font = '190px "cft-emoji", "Segoe UI Emoji", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(em, w / 2, h * 0.4); c.fillStyle = '#fffaf0'; txt.forEach((s, i) => { c.font = '700 48' + font; c.fillText(s, w / 2, h * 0.73 + i * 54, w - 50); }); }), x, y, z, 0, ry); };
      if (!Th.sky) { const r = RW / 2 - 0.03; poster(r, 2.25, 4.2, -Math.PI / 2, songs[1] && C.SONGS[songs[1]].e, C.SONGS[songs[1]].n.split(/ (?=\S+$)/), hex(a)); poster(r, 2.25, 7.4, -Math.PI / 2, C.SONGS[songs[3]].e, C.SONGS[songs[3]].n.split(/ (?=\S+$)/), hex(Th.wall2)); poster(-r, 2.0, 9.2, Math.PI / 2, '🐧', ['Wobble like', 'nobody looks'], '#3a4fb8'); }
      if (th === 'disco') { for (const s of [-1, 1]) { add(cyl(0.02, 0.02, 0.5, 6), 0xc9ced8, s * 5.2, RH - 0.3, 4.5, 0, false); for (let i = 0; i < 3; i++) neon(ball(0.28 - i * 0.05), [0xff8a3d, 0xffc21f, 0xfff0c4][i], s * 5.2, RH - 0.75 - i * 0.16, 4.5); } }
      if (th === 'roller') { for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const z = 2.6 + i * 1.05; if (s > 0 && i > 2) continue; add(cyl(0.035, 0.035, 0.85, 8), 0xffffff, s * 4.15, 0.42, z); if (i < 5 && !(s > 0 && i > 1)) add(cyl(0.035, 0.035, 1.05, 8), a, s * 4.15, 0.85, z + 0.52, 0, false, Math.PI / 2); } for (let i = 0; i < 5; i++) { const x = -5.6 + i * 0.42; add(rbox(0.13, 0.26, 0.15, 0.04), i % 2 ? 0xffffff : 0xffe45c, x, 1.76, 0.24, 0, false); add(rbox(0.13, 0.13, 0.32, 0.04), i % 2 ? 0xffffff : 0xffe45c, x, 1.62, 0.3, 0, false); for (const z of [0.2, 0.4]) add(cyl(0.04, 0.04, 0.12, 10), a, x, 1.52, z, 0, false, 0, Math.PI / 2); } add(box(2.3, 0.05, 0.42), 0xffffff, -4.75, 1.47, 0.26, 0, false); }
      if (th === 'polka') { for (const [x, z] of [[-5.6, 0.75], [-4.6, 0.75], [-5.1, 0.75], [5.4, 0.75], [6.4, 0.75]]) { const y = x === -5.1 ? 1.35 : 0.48; add(cyl(0.4, 0.4, 0.88, 20), 0xa8693a, x, y, z, 0, true, Math.PI / 2); for (const q of [-0.3, 0.3]) add(cyl(0.415, 0.415, 0.06, 20), 0x3a3030, x, y, z + q, 0, false, Math.PI / 2); add(cyl(0.34, 0.34, 0.03, 20), 0xc98a52, x, y, z + 0.44, 0, false, Math.PI / 2); add(cyl(0.03, 0.03, 0.14, 8), 0xffd257, x, y - 0.2, z + 0.5, 0, false, Math.PI / 2); } solid(-5.1, 0.75, 1.9, 1.1); solid(5.9, 0.75, 1.9, 1.1);
        for (const [x1, z1, x2, z2] of [[-7.3, 1, 7.3, 6], [7.3, 1, -7.3, 6], [-7.3, 8.5, 7.3, 8.5]]) for (let i = 0; i < 26; i++) { const q = i / 25, m = new THREE.ConeGeometry(0.16, 0.32, 3); add(m, [0xffffff, a, b, e, 0x3a7fd9][i % 5], mix(x1, x2, q), 4.3 - Math.sin(q * Math.PI) * 0.55, mix(z1, z2, q), 0, false, Math.PI); } }
      if (th === 'silent') { sign('SHH! THE FLOOR IS LISTENING', 4.4, 0.5, -RW / 2 + 0.06, 3.0, 5.4, Math.PI / 2, a); for (let i = 0; i < 6; i++) { const x = 4.6 + i * 0.42; add(cyl(0.02, 0.02, 0.2, 6), 0xc9ced8, x, 1.96, 0.14, 0, false, Math.PI / 2); add(new THREE.TorusGeometry(0.13, 0.02, 8, 18, Math.PI), 0x1b2a33, x, 1.86, 0.2, 0, false); for (const s of [-1, 1]) add(cyl(0.055, 0.055, 0.05, 14), Th.col[i % 3], x + s * 0.13, 1.84, 0.2, 0, false, 0, Math.PI / 2); } }
      if (th === 'neon') for (const s of [-1, 1]) { neon(cyl(0.05, 0.05, 1.7, 8), b, s * 5.7, 1.9, 0.3); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU; neon(rbox(0.75, 0.07, 0.07, 0.03), e, s * 5.7 + Math.cos(q) * 0.36, 2.76 + Math.sin(q) * 0.26, 0.3, 0, 0, q * 0.9); } neon(ball(0.1), a, s * 5.7, 2.7, 0.36); }
    }

    // ---------------------------------------------------------------- the panel: songs, levels, the timing; after a song: how it went; a break
    const pan = html => { const p = $('[data-pan]'); p.innerHTML = html || ''; p.hidden = !html; box$().classList.toggle('panel', !!html); };
    const starRow = n => '<i class="cft-club-st" aria-label="' + n + ' of 3 stars">' + '★'.repeat(n) + '<u>' + '★'.repeat(3 - n) + '</u></i>', bestOf = (id, l) => st().best[id + ':' + l] || { s: 0, stars: 0 };
    function openMenu(off) {
      mode = 'menu'; asked = off ? 'duel' : null; rise(); calm(); G.sfx.tick(); if (off && lv < 1 && starsAll() > 3) lv = 1; drawMenu(); const f = $('[data-a="go"]'); if (f && !touch) f.focus({ preventScroll: true });
    }
    function drawMenu() {
      const off = asked === 'duel', quiet = V.get('music') < 0.02 || G.save.settings.music === false, ms = lag();
      pan('<button type="button" class="cft-x" data-a="back" aria-label="Close">✕</button><h3>' + (off ? Th.reg.e + ' Dance-off against ' + esc(Th.reg.n) : '🪩 What shall we dance?') + '</h3><div class="cft-club-songs">' +
        songs.map((id, i) => { const q = C.SONGS[id]; return '<button type="button" data-song="' + i + '" class="' + (i === sel ? 'on' : '') + '" aria-pressed="' + (i === sel) + '"><span aria-hidden="true">' + q.e + '</span><b>' + esc(q.n) + '</b><small>' + esc(q.feel) + '</small>' + starRow(Math.max(0, ...[0, 1, 2].map(l => bestOf(id, l).stars))) + '</button>'; }).join('') + '</div>' +
        '<div class="cft-club-lv" role="group" aria-label="How hard">' + C.LEVELS.map((n, i) => '<button type="button" data-lv="' + i + '" class="' + (i === lv ? 'on' : '') + '" aria-pressed="' + (i === lv) + '">' + n + '</button>').join('') + '</div>' +
        '<p class="cft-club-note">' + (off ? 'Collect more points than ' + esc(Th.reg.n) + '. First win here: ' + G.fmt$(st().duel[th] ? 20 : C.duel.money[lv]) + '.' : bestOf(songs[sel], lv).s ? 'Your best on ' + C.LEVELS[lv] + ': ' + bestOf(songs[sel], lv).s.toLocaleString('en') + ' points' : touch ? 'Tap the big arrows when the falling ones land on them.' : 'Hit the arrow keys (or W A S D) when the falling ones land on the line.') + '</p>' +
        (quiet ? '<p class="cft-club-note warn">🔇 The music is off. <button type="button" data-a="loud">Turn it on</button></p>' : '') +
        '<div class="cft-club-go"><button type="button" class="big" data-a="go">' + (off ? '🔥 Dance-off!' : '💃 Dance!') + '</button>' + (off ? '' : '<button type="button" data-a="free">🕺 Just dance</button>') + '</div>' +
        '<details class="cft-club-more"><summary>Timing and music</summary><p>Do the arrows land too early or too late for your ears? <span class="cft-club-lag"><button type="button" data-lag="-10" aria-label="10 milliseconds earlier">−</button><b>' + (ms > 0 ? '+' : '') + ms + ' ms</b><button type="button" data-lag="10" aria-label="10 milliseconds later">+</button></span></p><small>' + esc(C.credits) + '</small></details>');
    }
    function back() { pan(''); mode = 'walk'; asked = null; $('[data-lanes]').hidden = true; $('[data-free]').hidden = true; $('[data-a="pause"]').hidden = true; if (free1) { free1 = null; d.st = 'groove'; } if (d) d.beat = null; g = null; duel = null; idle(); }

    // the floor's own music between two dances: sixteen bars of the first song, round and round
    function idle() { if (dead) return; if (run && run.idle) return; if (run) run.stop(0.5); run = runner(songs[sel] || songs[0], { loop: true, gain: th === 'silent' ? 0.12 : 0.42 }); run.idle = true; o.lp = null; run.go(); }

    // ---------------------------------------------------------------- a dance
    async function start(i, l, how) {
      how = how || {}; const id = songs[i]; sel = i; lv = l; pan(''); $('[data-free]').hidden = true; free1 = null; mode = 'load'; rise(); g = null; result1 = null; if (run) run.stop(0.4); run = null; const mine = run = runner(id, {}); mine.go(); duel = asked === 'duel' || how.duel ? { score: 0, combo: 0, hit: 0, skill: C.duel.skill[l] } : null; asked = null;
      Object.assign(d, { st: 'groove', x: 0, z: 0, y: 0, m: null, lift: false }); spin = fall = -1; tired = 0; hush = false; for (let k = 0; k < 4; k++) padDown[k] = 0; ptr.clear(); if (duel) { reg.move = 'groove'; reg.d.st = 'groove'; }
      $('[data-lanes]').hidden = false; $('[data-a="pause"]').hidden = false; fit(); camAt = 'dance'; bigT = 0;
      await until(() => dead || run !== mine || mine.state === 'live'); if (dead || run !== mine) return null;
      const q = g = game(id, l, mine, (e, n, j) => heard(e, n, j)); q.first = !!how.first; q.auto = how.auto || (T() && T().dance) || null; mode = 'dance'; q.duelAt = 0;
      await until(() => dead || g !== q || q.over); if (dead || g !== q) return null;
      const s = q.stars(), won = duel ? q.score > duel.score && !q.lost : false; d.st = s || won ? 'win' : 'lose'; d.t = 0; if (duel) { reg.d.st = won ? 'lose' : 'win'; reg.d.t = 0; }
      if (s > 1 || won) { burst(110); G.sfx.done(); } else G.sfx.pick(); mode = 'end'; box$().classList.remove('play'); await wait(s ? 1.7 : 1.3); if (dead || g !== q) return null; mine.stop(1.2); return finish(q, s, won, how);
    }
    function heard(e, n, j) {   // what the dance does to you and to the room
      if (e === 'hit') { Dn.go(d, n.k); const r = rings.reduce((a, b) => b.t > a.t ? b : a); r.t = 0; r.k = n.k; r.i = j; tired = 0; bigT = 0; if (g.combo > 0 && g.combo % 12 === 0) spin = 0; if (g.combo === 25 || g.combo === 60) { cheerAll(pick(C.cheer)); } light(n.k, 1); }
      else if (e === 'miss') { bigT = 0; if (++tired >= 5 && fall < 0) { fall = 0; tired = 0; G.sfx.boing(); cheerAll(pick(C.tough)); } else if (fall < 0) { d.st = 'miss'; d.t = 0; } }
      else if (e === 'fever') { burst(60); cheerAll(''); G.sfx.level(); }
      else if (e === 'held') light(n.k, 0.6);
    }
    const cheerAll = x => { if (crew.length && hush < t) { hush = t + 5; const q = crew[Math.random() * crew.length | 0]; if (x && q.f.visible) say(x, 'Somebody on the floor', 2); } for (const q of crew) q.up = 2.4; };
    function finish(q, s, won, how) {
      const id = q.id, l = q.lv, key = id + ':' + l, c = st(), had = bestOf(id, l), top = q.score > had.s && s > 0, knew = C.MOVES.filter(knows).map(m => m.id), today = c.day === G.save.day ? c.today || 0 : 0;
      let money = 0, xp = 0, happy = 0;
      if (s) { const k = today >= C.pay.full ? 0.5 : 1; money = C.pay.money[l] * s * k; if (!had.stars) money *= C.pay.first; xp = C.pay.xp[l] * (0.5 + s * 0.25) * k; happy = C.pay.happy[l]; c.best[key] = { s: Math.max(had.s, q.score), stars: Math.max(had.stars, s) }; c.day = G.save.day; c.today = today + 1; }
      if (won) { money += c.duel[th] ? 20 : C.duel.money[l]; xp += 60; c.duel[th] = (c.duel[th] || 0) + 1; R.wins++; }
      money = Math.round(money); R.money += money; R.xp += Math.round(xp); R.happy += happy; R.stars = Math.max(R.stars, s); if (!q.lost || q.first) { R.songs++; c.songs++; } G.dirty();
      const learned = C.MOVES.filter(m => knows(m) && !knew.includes(m.id)); result1 = { q, s, won, money, top, learned, duel: !!duel, his: duel ? duel.score : 0 };
      mode = 'end'; $('[data-lanes]').hidden = true; $('[data-a="pause"]').hidden = true; camAt = 'me'; if (duel) { say(won ? Th.reg.win : Th.reg.lose, Th.reg.n, 5); reg.move = won ? 'groove' : 'point'; reg.d.st = 'groove'; } if (!how.quiet) showResult(); idle(); return result1;
    }
    function showResult() {
      const r = result1, q = r.q, w = C.out[clamp(3 - r.s, 0, 3)]; mode = 'result';
      pan('<h3>' + (r.duel ? (r.won ? '🏆 You beat ' : 'Beaten by ') + esc(Th.reg.n) + '!' : q.lost ? 'The crowd went for a drink' : r.s === 3 ? 'The floor is yours!' : r.s ? 'Nicely danced!' : 'Well. You were there.') + '</h3><div class="cft-club-big">' + [1, 2, 3].map(i => '<i class="' + (i <= r.s ? 'on' : '') + '" style="--i:' + i + '">★</i>').join('') + '</div><p class="cft-club-score"><b>' + q.score.toLocaleString('en') + '</b> points' + (r.top ? ' <em>New best!</em>' : '') + (r.duel ? '<br>' + esc(Th.reg.n) + ': ' + r.his.toLocaleString('en') : '') + '</p><p class="cft-club-n">' + ['Perfect', 'Great', 'OK', 'Miss'].map((n, i) => '<span><b>' + q.n[i] + '</b>' + n + '</span>').join('') + '<span><b>' + q.best + '</b>in a row</span></p>' +
        '<p class="cft-club-note">' + (r.money ? '💵 ' + G.fmt$(r.money) + ' thrown on the floor for you. ' : '') + esc(r.learned.length ? '' : pick(w)) + '</p>' + r.learned.map(m => '<p class="cft-club-new">' + m.e + ' New move: <b>' + esc(m.n) + '</b>. Try it with "Just dance"!</p>').join('') +
        '<div class="cft-club-go"><button type="button" class="big" data-a="again">🔁 Again</button><button type="button" data-a="menu">🎵 Songs</button><button type="button" data-a="back">Walk around</button></div>'); const f = $('[data-a="again"]'); if (f && !touch) f.focus({ preventScroll: true });
    }
    function pause(on) {
      if (on && mode === 'dance') { mode = 'pause'; run.hold(true); pan('<h3>A short break</h3><div class="cft-club-go col"><button type="button" class="big" data-a="resume">▶ Go on</button><button type="button" data-a="again">🔁 From the start</button><button type="button" data-a="back">Stop dancing</button></div>'); const f = $('[data-a="resume"]'); if (f && !touch) f.focus({ preventScroll: true }); }
      else if (!on && mode === 'pause') { pan(''); mode = 'dance'; run.hold(false); }
    }
    // ---- just dancing: your moves on the four corners of the hand
    function freeDance() { pan(''); mode = 'free'; rise(); camAt = 'free'; idle(); d.x = d.z = d.y = 0; const f = $('[data-free]'); f.innerHTML = C.MOVES.map((m, i) => { const k = knows(m); return '<button type="button" data-mv="' + m.id + '"' + (k ? '' : ' disabled') + ' title="' + esc(k ? m.n : m.how || m.stars + ' stars') + '">' + (touch ? '' : '<kbd>' + (i + 1) + '</kbd>') + '<span aria-hidden="true">' + (k ? m.e : '🔒') + '</span><small>' + esc(k ? m.n : m.how ? '?' : m.stars + ' ★') + '</small></button>'; }).join('') + '<button type="button" data-a="back"><span aria-hidden="true">✋</span><small>Stop</small></button>'; f.hidden = false; doMove(C.MOVES[0].id); say('Pick a move. More stars, more moves: you have ' + starsAll() + ' ★.'); }
    function doMove(id) { const m = C.MOVES.find(q => q.id === id); if (!m || !knows(m)) return; free1 = id; for (const b of K.el.querySelectorAll('[data-mv]')) b.classList.toggle('on', b.dataset.mv === id); o.freeN = (o.freeN || 0) + 1; if (o.freeN % 4 === 0) cheerAll(pick(C.cheer)); }

    // ---------------------------------------------------------------- the mission: the toaster explains, one easy song, and then somebody large
    async function lesson() {
      mode = 'scene'; await until(() => dead || !K.el.querySelector('.cft-in-cover').classList.contains('on')); if (dead) return; camAt = 'dj'; dj.look = 9; await wait(0.5); if (dead) return;
      await wait(speak('toaster', 'DJ Toaster', C.SAY.toaster[0])); if (dead) return; await start(Math.max(0, songs.indexOf('stress')), 0, { first: true, quiet: true }); if (dead || !result1) return; await payoff(); if (dead) return; showResult();
    }
    async function payoff() {
      mode = 'scene'; camAt = 'dj'; dj.look = 6; await wait(speak('toaster', 'DJ Toaster', C.SAY.toaster[1])); if (dead) return;
      tiny = { f: G.makeCastObj('tiny'), d: Dn.fresh(false), x: -5.6, z: 9.4, yaw: 0, to: [-2.7, 6.0], root: { y: 0, tilt: 0, turn: 0, x: 0 }, big: 1 }; K.seat(tiny.f, tiny.x, 0, tiny.z, 0); tiny.f.rotation.order = 'YXZ'; tiny.f.userData.dn = tiny.d; tiny.d.st = 'groove'; camAt = 'tiny'; pos.x = 2.3; pos.z = 4.0; pos.yaw = 2.4;
      await until(() => dead || !tiny.to); if (dead) return; tiny.yaw = Math.PI; await wait(speak('tiny', 'Tiny', C.SAY.tiny[0])); if (dead) return;
      tiny.worm = 0; const said = t; await until(() => dead || tiny.worm > 1.6); if (dead) return; burst(110); dj.pop = 0; camAt = 'worm'; for (const q of crew) q.up = 7; const s = speak('toaster', 'DJ Toaster', C.SAY.toaster[2]); await wait(Math.max(s, 4)); if (dead) return; void said; await until(() => dead || tiny.worm >= 8); if (dead) return;
      tiny.worm = null; tiny.yaw = Math.PI * 0.9; camAt = 'tiny'; st().moves.worm = 1; result1.learned.push(C.MOVES.find(m => m.id === 'worm')); G.dirty(); await wait(speak('tiny', 'Tiny', C.SAY.tiny[1])); if (dead) return; tiny.to = [-5.9, 9.6]; tiny.yaw = 0; camAt = 'me';
    }

    // ---------------------------------------------------------------- the lanes: the arrows fall, the targets wait at the bottom
    let lay = null, art = null, cv = null, cx = null;
    function fit() {
      cv = cv || $('[data-lanes]'); cx = cx || cv.getContext('2d'); const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1); if (!w || !h) return; if (lay && lay.w === w && lay.h === h && cv.width === Math.round(w * dpr)) return;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); const tall = box$().clientHeight > box$().clientWidth, hud = h < 430 ? 54 : 66, pad = touch ? clamp(h * 0.25, 64, 128) : h < 430 ? 34 : 48, lw = Math.min((w - 16) / 4, touch ? 118 : 96), size = Math.min(lw * 0.84, 76, Math.max(40, h * 0.17)), x0 = (w - lw * 4) / 2;
      lay = { w, h, dpr, hud, pad, lw, size, x0, tall, y: h - pad - size * 0.62 - 6, k: [0, 1, 2, 3].map(i => x0 + lw * (i + 0.5)) };
      const one = (col, edge, hollow) => { const c = document.createElement('canvas'), s = Math.ceil(size * dpr); c.width = c.height = s; const q = c.getContext('2d'), r = s / 2; q.translate(r, r); q.scale(r, r); q.lineJoin = 'round'; q.beginPath(); for (const [x, y] of [[0, 0.82], [0.8, 0.02], [0.36, 0.02], [0.36, -0.78], [-0.36, -0.78], [-0.36, 0.02], [-0.8, 0.02]]) q.lineTo(x, y); q.closePath(); q.lineWidth = 0.26; q.strokeStyle = edge; q.stroke(); q.fillStyle = col; q.fill(); if (!hollow) { q.lineWidth = 0.07; q.strokeStyle = 'rgba(255,255,255,.85)'; q.stroke(); } return c; };
      art = { note: LANE.map(c => one(c, '#140d2b')), gold: one('#fff3c4', '#ff8a1f'), wait: one('#2b2350', '#8d84b8', true), hit: LANE.map(c => one(c, '#ffffff')), gone: one('#4a4368', '#241d42', true) };
    }
    const put = (img, x, y, k, s) => { const z = lay.size * (s || 1); cx.save(); cx.translate(x, y); cx.rotate(ROT[k]); cx.drawImage(img, -z / 2, -z / 2, z, z); cx.restore(); };
    function draw() {
      if (!lay) return; const L = lay, q = g, c = cx, p = run && run.state === 'live' ? run.pos() : -3, fall = C.fall[lv], y = L.y; c.setTransform(L.dpr, 0, 0, L.dpr, 0, 0); c.clearRect(0, 0, L.w, L.h);
      const hot = q && q.fever; c.fillStyle = 'rgba(18,12,42,.9)'; c.beginPath(); c.roundRect(L.x0 - 7, 4, L.lw * 4 + 14, L.h + 20, 16); c.fill(); c.lineWidth = 3; c.strokeStyle = hot ? '#ffc21f' : 'rgba(255,255,255,.28)'; c.stroke();
      c.save(); c.beginPath(); c.rect(L.x0 - 7, L.hud, L.lw * 4 + 14, L.h); c.clip();
      for (let k = 0; k < 4; k++) { c.fillStyle = k % 2 ? 'rgba(255,255,255,.035)' : 'rgba(255,255,255,.075)'; c.fillRect(L.x0 + k * L.lw, L.hud, L.lw, L.h); if (padDown[k]) { c.globalAlpha = 0.22; c.fillStyle = LANE[k]; c.fillRect(L.x0 + k * L.lw, L.hud, L.lw, L.h); c.globalAlpha = 1; } }
      const sp = (y - L.hud + L.size / 2) / fall, u = 60 / (run ? run.c.bpm : 120); for (let b = Math.ceil(p / u); b * u < p + fall; b++) { if (b < 0) continue; const Y = y - (b * u - p) * sp; c.fillStyle = b % 4 ? 'rgba(255,255,255,.09)' : 'rgba(255,255,255,.26)'; c.fillRect(L.x0, Y - 1, L.lw * 4, 2); }
      const pu = still ? 1 : 1 + 0.045 * Math.max(0, 1 - ((p / u) % 1 + 1) % 1 * 2.5); for (let k = 0; k < 4; k++) put(padDown[k] ? art.hit[k] : art.wait, L.k[k], y, k, padDown[k] ? 0.93 : pu);
      if (q) {
        for (let i = q.notes.length - 1; i >= 0; i--) { const n = q.notes[i]; if (n.t > p + fall || n.t + n.len < p - 0.4) continue; const Y = y - (n.t - p) * sp, X = L.k[n.k]; if (n.j && !n.len) { if (n.j === 4 && Y < L.h) { c.globalAlpha = 0.6; put(art.gone, X, Y, n.k, 0.9); c.globalAlpha = 1; } continue; }
          if (n.len) { const Y2 = y - (n.t + n.len - p) * sp, Y1 = n.hold === 1 ? y : Y; if (n.hold === 2) continue; const bw = L.size * 0.42; c.fillStyle = n.hold === 3 || n.j === 4 ? '#4a4368' : hot ? '#ffe08a' : LANE[n.k]; if (Y1 > Y2) { c.beginPath(); c.roundRect(X - bw / 2, Y2, bw, Y1 - Y2, bw / 2); c.fill(); c.fillStyle = 'rgba(255,255,255,.38)'; c.fillRect(X - 3, Y2 + bw / 3, 6, Math.max(0, Y1 - Y2 - bw / 2)); } if (n.hold === 1) { put(art.hit[n.k], X, y, n.k, 1.04); continue; } if (n.j === 4 || n.hold === 3) { c.globalAlpha = 0.6; put(art.gone, X, Y, n.k, 0.9); c.globalAlpha = 1; continue; } }
          put(hot ? art.gold : art.note[n.k], X, Y, n.k); }
        for (const r of rings) if (r.t < 0.32) { const a = r.t / 0.32; c.globalAlpha = 1 - a; c.lineWidth = 6 * (1 - a) + 1; c.strokeStyle = ['#ffffff', '#ffe08a', '#9fd8ff'][r.i]; c.beginPath(); c.arc(L.k[r.k], y, L.size * (0.5 + a * 0.45), 0, 7); c.stroke(); c.globalAlpha = 1; }
        const e = q.last; if (e && p - e.t < 0.55 && p >= e.t) { const a = p - e.t, s = still ? 1 : 1 + 0.22 * Math.max(0, 1 - a / 0.12), fs = Math.min(40, L.lw * 0.44) * s; c.globalAlpha = clamp((0.55 - a) / 0.15, 0, 1); word(['PERFECT!', 'GREAT!', 'OK', 'MISS'][e.i], L.w / 2, y - L.size * 1.5, fs, ['#fff3a8', '#7df0b0', '#9fd8ff', '#ff9ab0'][e.i]); if (e.i === 2 || e.i === 1) word(e.late > 0 ? 'a bit late' : 'a bit early', L.w / 2, y - L.size * 1.5 + fs * 0.75, fs * 0.42, '#ffffff'); c.globalAlpha = 1; }
        if (q.combo > 3) word(q.combo + '', L.w / 2, y - L.size * 2.45, Math.min(46, L.lw * 0.5), hot ? '#ffc21f' : '#ffffff'); if (hot) word('FEVER × 2', L.w / 2, L.hud + 26, Math.min(26, L.lw * 0.3), '#ffc21f');
        if (p < 0 && p > -3) { const n = Math.ceil(-p / u); if (n <= 4) word(n + '', L.w / 2, (y + L.hud) / 2, 80, '#ffffff'); }
        if (q.first && p < 9 && p > -2.6) word(touch ? 'Tap when it lands on its twin!' : 'Press when it lands on its twin!', L.w / 2, L.hud + 30, Math.min(21, L.lw * 0.23), '#fff3a8');
      } else word('🎵 The record is on its way...', L.w / 2, L.h * 0.45, Math.min(22, L.lw * 0.22), '#ffe7b3');
      c.restore();
      // the pads (phones) or the names of the keys
      for (let k = 0; k < 4; k++) { const X = L.x0 + k * L.lw, Y = L.h - L.pad; if (touch) { c.fillStyle = padDown[k] ? LANE[k] : '#352a63'; c.beginPath(); c.roundRect(X + 4, Y + 4, L.lw - 8, L.pad - 10, 14); c.fill(); c.lineWidth = 3; c.strokeStyle = LANE[k]; c.stroke(); put(art.note[k], L.k[k], Y + L.pad / 2 - 1, k, Math.min(1, (L.pad - 26) / L.size)); } else word(['← A', '↑ W', '↓ S', '→ D'][k], L.k[k], L.h - L.pad / 2, 17, '#cfc6f2'); }
      // the crowd, the points, how far the song is
      const mw = L.lw * 4 - 12, X = L.x0 + 6, m = q ? q.meter / 100 : 0.55, th1 = L.hud < 60; c.fillStyle = '#2f2658'; c.beginPath(); c.roundRect(X, 13, mw, 15, 8); c.fill(); c.fillStyle = m < 0.25 ? '#ff6b7d' : m > 0.75 ? '#7df0b0' : '#ffc21f'; c.beginPath(); c.roundRect(X, 13, Math.max(15, mw * m), 15, 8); c.fill(); c.font = '15px "cft-emoji", "Segoe UI Emoji", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(m < 0.25 ? '😬' : m > 0.75 ? '🤩' : '🙂', X + Math.max(12, mw * m - 9), 21);
      if (q) { c.font = '700 ' + (th1 ? 14 : 19) + 'px Fredoka, Nunito, system-ui'; c.textAlign = 'left'; c.fillStyle = '#ffffff'; c.fillText(duel ? 'You ' + q.score.toLocaleString('en') : q.score.toLocaleString('en'), X + 2, th1 ? 38 : 45); c.textAlign = 'right'; c.fillStyle = duel ? '#ffb3cf' : '#cfc6f2'; c.fillText(duel ? Th.reg.s + ' ' + duel.score.toLocaleString('en') : C.SONGS[q.id].n, X + mw - 2, th1 ? 38 : 45, mw * 0.62); c.fillStyle = '#5a4f8f'; c.fillRect(X, L.hud - 5, mw, 3); c.fillStyle = '#ffffff'; c.fillRect(X, L.hud - 5, mw * clamp(p / q.len, 0, 1), 3); }
    }
    const word = (s, x, y, z, col) => { cx.font = '700 ' + z.toFixed(1) + 'px Fredoka, Nunito, system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.lineJoin = 'round'; cx.lineWidth = Math.max(3, z * 0.2); cx.strokeStyle = '#140d2b'; cx.strokeText(s, x, y); cx.fillStyle = col; cx.fillText(s, x, y); };

    // ---------------------------------------------------------------- hands: keys, thumbs, the stick
    const CODE = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 'run', ShiftRight: 'run' }, LK = { l: 0, f: 1, b: 2, r: 3 }, calm = () => { for (const c in keys) keys[c] = 0; for (let k = 0; k < 4; k++) if (padDown[k]) { padDown[k] = 0; if (g) g.release(k); } ptr.clear(); };
    const pressK = k => { padDown[k]++; if (mode === 'dance' && g) g.press(k); }, freeK = k => { padDown[k] = Math.max(0, padDown[k] - 1); if (!padDown[k] && g) g.release(k); };
    const up = e => { const c = CODE[e.code]; if (!c) return; if (keys[c] === 2 && LK[c] != null) freeK(LK[c]); keys[c] = 0; };
    o.key = e => {
      const c = CODE[e.code], foc = document.activeElement, onB = foc && foc.tagName === 'BUTTON' && K.el.contains(foc);
      if (mode === 'dance' || mode === 'load') { if (c && LK[c] != null) { if (!e.repeat && !keys[c]) { keys[c] = 2; pressK(LK[c]); } return true; } if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'load') back(); else act('pause'); } return e.code !== 'Tab'; }
      if (mode === 'pause') { if (e.code === 'Escape' || e.code === 'KeyP') { act('resume'); return true; } return false; }
      if (mode === 'menu') { if (e.code === 'Escape') { act('back'); return true; } if (c === 'f' || c === 'b') { sel = (sel + (c === 'f' ? 3 : 1)) % 4; G.sfx.tick(); redraw(); return true; } if (c === 'l' || c === 'r') { lv = clamp(lv + (c === 'l' ? -1 : 1), 0, 2); G.sfx.tick(); redraw(); return true; } if (e.code === 'KeyE') { act('go'); return true; } return false; }
      if (mode === 'result') { if (e.code === 'Escape') { act('back'); return true; } return false; }
      if (mode === 'end' || mode === 'scene') return e.code !== 'Tab';
      if (mode === 'free') { const n = /^Digit([1-8])$/.exec(e.code); if (n) { doMove(C.MOVES[n[1] - 1].id); return true; } if (e.code === 'Escape' || c) { back(); if (c) keys[c] = 1; return true; } return false; }
      if (c) { keys[c] = 1; return true; } if (e.repeat) return true; if (e.code === 'KeyE' || e.code === 'Enter' && !onB) { act('use'); return true; } if (e.code === 'KeyM') { act('menu'); return true; } if (e.code === 'Escape') { act('leave'); return true; }
      return /^(Key|Digit|Space)/.test(e.code);
    };
    const redraw = () => { drawMenu(); const f = $('[data-a="go"]'); if (f && !touch) f.focus({ preventScroll: true }); };
    function rise() { if (!sit) return; pos.x = sit.x - 1.1; pos.z = sit.z; sit = null; }
    function act(a) {
      if (a === 'use') { if (sit) rise(); else if (near && mode === 'walk') near.fn(); }
      else if (a === 'menu') { if (mode === 'walk' || mode === 'result') { $('[data-lanes]').hidden = true; openMenu(false); } } else if (a === 'leave') { if (mode === 'walk') G.inside.leave(); }
      else if (a === 'back') back(); else if (a === 'go') start(sel, lv); else if (a === 'free') freeDance(); else if (a === 'pause') pause(true); else if (a === 'resume') pause(false);
      else if (a === 'again') { const w = !!duel; start(sel, lv, { duel: w }); } else if (a === 'loud') { if (V.get('music') < 0.02) V.set('music', 0.8); G.save.settings.music = true; G.dirty(); if (run) run.stop(0.1); run = null; idle(); redraw(); }
    }
    function wake() {
      K.el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a) act(b.dataset.a); else if (b.dataset.song) { sel = +b.dataset.song; G.sfx.tick(); redraw(); } else if (b.dataset.lv) { lv = +b.dataset.lv; G.sfx.tick(); redraw(); } else if (b.dataset.lag) { setLag(lag() + +b.dataset.lag); const q = b.parentNode.querySelector('b'); q.textContent = (lag() > 0 ? '+' : '') + lag() + ' ms'; } else if (b.dataset.mv) doMove(b.dataset.mv); if (!$('[data-pan]').contains(b)) b.blur(); });
      const cv0 = $('[data-lanes]'), laneOf = e => { const r = cv0.getBoundingClientRect(), k = Math.floor((e.clientX - r.left - (lay ? lay.x0 : 0)) / (lay ? lay.lw : 1)); return clamp(k, 0, 3); };
      cv0.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (mode !== 'dance') return; const k = laneOf(e); ptr.set(e.pointerId, k); try { cv0.setPointerCapture(e.pointerId); } catch (err) { /* gone already */ } pressK(k); });
      const off = e => { if (!ptr.has(e.pointerId)) return; const k = ptr.get(e.pointerId); ptr.delete(e.pointerId); freeK(k); }; cv0.addEventListener('pointerup', off); cv0.addEventListener('pointercancel', off); cv0.addEventListener('contextmenu', e => e.preventDefault());
      const inp = box$();
      inp.addEventListener('pointerdown', e => { if (e.target.closest('button, canvas, [data-pan]') || mode !== 'walk') return; const r = inp.getBoundingClientRect(), tch = e.pointerType !== 'mouse'; if (tch && stick.id == null && e.clientX - r.left < r.width * 0.5) { stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; const q = $('[data-stick]'); q.style.left = e.clientX - r.left + 'px'; q.style.top = e.clientY - r.top + 'px'; q.classList.add('on'); } else drag = { id: e.pointerId, x: e.clientX }; try { inp.setPointerCapture(e.pointerId); } catch (err) { /* gone already */ } });
      inp.addEventListener('pointermove', e => { if (e.pointerId === stick.id) { stick.x = clamp((e.clientX - stick.ox) / 52, -1, 1); stick.y = clamp((e.clientY - stick.oy) / 52, -1, 1); $('[data-stick] i').style.transform = 'translate(' + stick.x * 34 + 'px,' + stick.y * 34 + 'px)'; } else if (drag && e.pointerId === drag.id) { yaw = clamp(yaw - (e.clientX - drag.x) * 0.004, -0.8, 0.8); drag.x = e.clientX; } });
      const end = e => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; $('[data-stick]').classList.remove('on'); $('[data-stick] i').style.transform = ''; } else if (drag && e.pointerId === drag.id) drag = null; }; inp.addEventListener('pointerup', end); inp.addEventListener('pointercancel', end);
      document.addEventListener('keyup', up, true); window.addEventListener('blur', calm); document.addEventListener('visibilitychange', hid); window.addEventListener('resize', fit); idle(); if (teach) lesson(); else if (!st().songs) say(touch ? 'Walk with your left thumb. The floor of light is for dancing.' : 'Welcome to ' + name + '! Step on the floor of light and press E to dance.', null, 6);
    }
    const hid = () => { if (document.hidden) { calm(); if (mode === 'dance') pause(true); else if (run && run.idle) { run.stop(0.05); run = null; } } else if (!run && mode !== 'dance' && mode !== 'pause') idle(); };

    // ---------------------------------------------------------------- lights and little things
    const mObj = new THREE.Object3D(), mV = new THREE.Vector3(), mC = new THREE.Color(), glow = new Float32Array(TX * TZ); let patT = 0, patN = 0;
    function light(k, v) { const x = clamp(Math.round((pos.x + d.tx) / TS + (TX - 1) / 2), 0, TX - 1), z = clamp(Math.round((pos.z + d.tz - FZ) / TS + (TZ - 1) / 2), 0, TZ - 1); for (let i = 0; i < TX * TZ; i++) { const a = Math.abs(i % TX - x) + Math.abs((i / TX | 0) - z); if (a < 2) glow[i] = Math.max(glow[i], v * (a ? 0.5 : 1)); } void k; }
    // colours change at most once in two beats and flow into each other: nothing here blinks. Reduced motion: once in four bars
    function lights(dt) {
      const b = beat(), s = Math.floor(b / (still ? 16 : g && g.fever ? 1.999 : 4)), pat = Math.floor(s / 4) % 4; pulse = still ? 0.5 : Math.pow(1 - saw(b), 1.5); const e = Math.min(1, dt * 4.5), a = tile.instanceColor.array, f = o.now, hot = g && g.fever;
      for (let i = 0; i < TX * TZ; i++) {
        const x = i % TX, z = i / TX | 0, n = pat === 0 ? (x + z + s) % 3 : pat === 1 ? (Math.floor(Math.hypot(x - 3.5, z - 2.5)) + s) % 3 : pat === 2 ? ((x >> 1) + (z >> 1) + s) % 3 : (x + s * 2 + (z % 2) * 2) % 3, c = cols[(n + 3) % 3], v = 0.74 + ((x * 5 + z * 3) % 4) * 0.045 + (hot ? 0.12 : 0) + pulse * 0.1; glow[i] = Math.max(0, glow[i] - dt * 2.6);
        const q = glow[i] * 0.8; for (let k = 0; k < 3; k++) { const w = (k ? k === 1 ? c.g : c.b : c.r) * v; f[i * 3 + k] += (w - f[i * 3 + k]) * e; a[i * 3 + k] = f[i * 3 + k] + (1 - f[i * 3 + k]) * q; }
      }
      tile.instanceColor.needsUpdate = true; const L = o.L; L.a.intensity = 0.5 + pulse * 0.12; L.b.intensity = 0.5 + pulse * 0.12; L.a.color.lerp(cols[(s + 3) % 3], dt * 2); L.b.color.lerp(cols[(s + 4) % 3], dt * 2);
      // the dots: rays from the ball to whatever wall, ceiling or floor they meet
      const rot = still ? 0.4 : t * 0.16; ballM.rotation.y = rot; const B = o.ball, n = dots.count;
      for (let i = 0; i < n; i++) {
        const u = 0.62 - (i + 0.5) / n * 1.5, r = Math.sqrt(1 - Math.min(1, u * u)), h = i * 2.39996 + rot, dx = Math.cos(h) * r, dz = Math.sin(h) * r; let k = 1e9, ax = 0;
        if (dx) { const q = ((dx > 0 ? RW / 2 : -RW / 2) - B.x) / dx; if (q < k) { k = q; ax = 1; } } if (dz) { const q = dz > 0 ? (RD + 2 - B.z) / dz : (0.02 - B.z) / dz; if (q < k) { k = q; ax = dz > 0 ? 4 : 2; } } { const q = u > 0 ? (RH - 0.02 - B.y) / u : (0.075 - B.y) / u; if (q < k) { k = q; ax = 3; } }
        const X = B.x + dx * k, Y = B.y + u * k, Z = B.z + dz * k; mObj.position.set(X, Y, Z); mObj.rotation.set(ax === 3 ? (u > 0 ? Math.PI / 2 : -Math.PI / 2) : 0, ax === 1 ? (dx > 0 ? -Math.PI / 2 : Math.PI / 2) : 0, 0); if (ax === 1) mObj.position.x -= Math.sign(dx) * 0.03; else if (ax === 2) mObj.position.z += 0.05; mObj.scale.setScalar(ax === 4 || Th.sky && Y > 0.9 ? 0.0001 : 0.8 + k * 0.05); mObj.updateMatrix(); dots.setMatrixAt(i, mObj.matrix);
      }
      dots.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < o.eq.length; i++) { const h = 0.25 + 0.75 * Math.abs(Math.sin(b * Math.PI * (0.5 + (i % 3) * 0.25) + i * 1.3)) * (0.55 + pulse * 0.45), m = o.eq[i]; m.scale.y += (h - m.scale.y) * Math.min(1, dt * 9); m.position.y = 0.58 + m.scale.y * 0.31; }
      // the toaster nods, scratches, and on every sixteenth beat: toast
      const q = dj, bob = still ? 0 : Math.abs(Math.sin(b * Math.PI)) * 0.05; q.g.position.y = 0.1 + 0.32 - bob; q.head.rotation.x = 0.06 + bob * 2; q.look = Math.max(0, q.look - dt); q.head.rotation.y += ((q.look ? clamp(Math.atan2(pos.x, pos.z - 0.9), -0.8, 0.8) : Math.sin(b * Math.PI / 4) * 0.3) - q.head.rotation.y) * Math.min(1, dt * 4);
      q.arm.forEach((m, i) => { m.rotation.y = Math.sin(b * Math.PI * (i ? 1 : 2)) * 0.14; m.rotation.x = -0.06 - (i && saw(b / 16) > 0.75 ? 1.5 : 0); }); if (Math.floor(b / 16) !== q.at) { q.at = Math.floor(b / 16); if (mode !== 'scene') q.pop = 0; } q.pop += dt; q.toast.forEach((m, i) => { const k = q.pop - i * 0.09, h = k > 0 && k < 0.95 ? Math.sin(k / 0.95 * Math.PI) * 1.05 : 0; m.position.y = 0.42 + h; m.rotation.x = h ? k * 6.6 : 0; });
    }
    function burst(n) { conf.visible = true; confT = 4.5; for (let i = 0; i < n; i++) { const b = o.bits[i]; b.x = rnd(-3, 3); b.y = rnd(3.2, 4.4); b.z = rnd(3.6, 8); b.vx = rnd(-0.6, 0.6); b.vy = rnd(-0.4, 0.8); b.vz = rnd(-0.5, 0.5); } }
    function rain(dt) { if (confT <= 0) { conf.visible = false; return; } confT -= dt; for (let i = 0; i < o.bits.length; i++) { const b = o.bits[i]; b.vy = Math.max(-1.5, b.vy - dt * 2.4); if (b.y > 0.09) { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.r += dt * 5; } mObj.position.set(b.x, Math.max(0.08, b.y), b.z); mObj.rotation.set(b.y > 0.1 ? b.r : -Math.PI / 2, b.r * 0.7, 0); mObj.scale.setScalar(confT < 0.6 ? Math.max(0.001, confT / 0.6) : b.y < -0.5 ? 0.001 : 1); mObj.updateMatrix(); conf.setMatrixAt(i, mObj.matrix); } conf.instanceMatrix.needsUpdate = true; }

    // ---------------------------------------------------------------- people
    // somebody does move `id` of DO in time; r = where the whole body is
    const doing = (q, id, b, dt) => { const e = q.d; if (id === 'groove') { if (e.st === 'show') e.st = 'groove'; } else if (e.st !== 'show' || e.id !== id) { e.st = 'show'; e.id = id; e.t = 0; e.fn = (bb, m) => DO[id](bb, m, q.root || root); } e.beat = b; const r = q.root; if (r) { r.y = r.tilt = r.turn = r.x = 0; } };
    const stand = (f, x, y, z, turn, tilt) => { f.position.set(x * CK, y * CK, z * CK); f.rotation.set(tilt || 0, turn, 0); };
    let blobN = 0; const blob = (x, z, s, y) => { if (blobN >= 26) return; mObj.position.set(x, (y || 0.062) + blobN * 0.0004, z); mObj.rotation.set(0, 0, 0); mObj.scale.set(s || 1, 1, s || 1); mObj.updateMatrix(); blobs.setMatrixAt(blobN++, mObj.matrix); };
    const mePart = { get d() { return d; }, root };
    function folk(dt) {
      const b = beat(), hot = g && g.fever, playing = mode === 'dance' || mode === 'end' || mode === 'pause' || mode === 'load'; blobN = 0;
      // ---- you
      if (me) {
        if (playing || mode === 'free' || mode === 'result') {
          const x = duel && mode !== 'result' ? -0.85 : 0; pos.x += (x - pos.x) * Math.min(1, dt * 5); pos.z += (SPOT - pos.z) * Math.min(1, dt * 5); pos.yaw = Math.PI; let tilt = 0, y = 0, turn = Math.PI, dx = 0;
          if (mode === 'free' && free1) { doing(mePart, free1, b, dt); d.x = d.z = d.y = 0; me.userData.dn = d; W.animate(me, 0, dt, 'dnMove'); tilt = root.tilt; y = root.y; turn = Math.PI + root.turn; dx = root.x; }
          else {
            d.beat = b; if (mode !== 'pause') Dn.travel(d); dx = d.x; y = d.y; W.animate(me, 0, mode === 'pause' ? 0 : dt, 'dnMove'); if (spin >= 0) { spin += dt / 0.5; if (spin >= 1) spin = -1; else turn += ease(spin) * TAU; }
            if (fall >= 0) { fall += dt; const k = fall < 0.3 ? ease(fall / 0.3) : fall < 0.95 ? 1 : 1 - ease((fall - 0.95) / 0.35); tilt = k * 1.42; y = k * 0.16 + (fall < 0.3 ? Math.sin(fall / 0.3 * Math.PI) * 0.35 : 0); if (fall > 1.3) fall = -1; const u = me.userData; if (u.legL && k > 0.2) { u.legL.rotation.x = 0.7 + Math.sin(t * 14) * 0.4; u.legR.rotation.x = 0.7 - Math.sin(t * 14) * 0.4; } }
          }
          stand(me, pos.x + dx, y + 0.056, pos.z + (mode === 'free' ? 0 : d.z), turn, tilt); blob(pos.x + dx - (tilt < -1 ? Math.sin(turn) * 0.85 : 0), pos.z + (mode === 'free' ? 0 : d.z), tilt ? 1.9 : 1);
        } else if (sit) { sit.t += dt; stand(me, sit.x, sit.y, sit.z, sit.yaw); W.animate(me, 0, dt, 'sit'); }
        else walk(dt);
      }
      // ---- the regular: dances for themself, beside you in a dance-off
      const rx = duel && playing ? 0.95 : reg.hx, rz = duel && playing ? SPOT - 0.1 : reg.hz; reg.x += (rx - reg.x) * Math.min(1, dt * 3); reg.z += (rz - reg.z) * Math.min(1, dt * 3); 
      if (duel && playing) { reg.d.beat = b; Dn.travel(reg.d); W.animate(reg.f, 0, mode === 'pause' ? 0 : dt, 'dnMove'); stand(reg.f, reg.x + reg.d.x * 0.7, reg.d.y + 0.056, reg.z + reg.d.z * 0.6, Math.PI); blob(reg.x + reg.d.x * 0.7, reg.z + reg.d.z * 0.6); }
      else { const list = { disco: ['point', 'heli', 'groove'], neon: ['robot', 'moonwalk', 'point'], roller: ['skate', 'heli', 'skate'], polka: ['squat', 'clap', 'squat'], silent: ['wave', 'sprinkler', 'groove'] }[th], id = list[(Math.floor(b / 16) % 3 + 3) % 3]; doing(reg, id, b, dt); W.animate(reg.f, 0, dt, 'dnMove'); const r = reg.root, near1 = Math.hypot(pos.x - reg.x, pos.z - reg.z) < 1.9; stand(reg.f, reg.x + r.x * 0.35, r.y, reg.z, near1 ? Math.atan2(-(pos.x - reg.x), -(pos.z - reg.z)) : Math.PI - 0.5 + r.turn, r.tilt); blob(reg.x + r.x * 0.35, reg.z, 1, 0.012); }
      // ---- the crowd. On wheels they go round and round
      for (const q of crew) {
        if (!q.f.visible) { if (!q.f.userData.modelId || q.f.userData.model || t > 5) q.f.visible = true; else continue; }
        q.up = Math.max(0, (q.up || 0) - dt); if ((q.next -= dt) <= 0) { q.next = rnd(8, 22); q.mv = pick(['bounce', 'wave', 'groove', 'clap', 'point', 'bounce']); }
        const m = Th.skate ? 'skate' : q.up || hot ? 'wave' : q.mv; doing(q, m, b + q.lag, dt); W.animate(q.f, 0, dt, 'dnMove'); let y = 0;
        if (Th.skate) { q.a += dt * 0.42; const A = q.a + 0.0, ex = 3.35, ez = 1.55, x = Math.cos(A) * ex, z = 4.15 + Math.sin(A) * ez; q.x = x; q.z = z; q.yaw = Math.atan2(Math.sin(A) * ex, -Math.cos(A) * ez); } else if (q.up && m === 'wave') y = Math.abs(Math.sin((b + q.lag) * Math.PI)) * 0.14;
        const on = Math.abs(q.x) < TX * TS / 2 && Math.abs(q.z - FZ) < TZ * TS / 2, hide = playing || mode === 'free' || mode === 'result' ? q.z > SPOT - 0.9 && Math.abs(q.x) < 4 : mode === 'scene' && (camAt === 'worm' ? q.z > 4.6 : camAt === 'dj' ? Math.abs(q.x) < 2 : camAt === 'tiny' && tiny && q.z > tiny.z - 0.8 && Math.abs(q.x - tiny.x) < 3 || tiny && Math.hypot(q.x - pos.x, q.z - pos.z) < 0.9); q.side = (q.side || 0) + ((hide ? 1 : 0) - (q.side || 0)) * Math.min(1, dt * 3);
        const X = q.x + (q.x < 0 ? -1 : 1) * q.side * 2.2; stand(q.f, X, y + (on ? 0.056 : 0), q.z, q.yaw); if (on || !LOW) blob(X, q.z, 0.9, on ? 0.062 : 0.012);
      }
      if (tiny) giant(dt, b);
    }
    function giant(dt, b) {
      const q = tiny; if (q.worm != null) { q.worm += dt; doing(q, 'worm', b, dt); W.animate(q.f, 0, dt, 'dnMove'); const r = q.root, x = -3.2 + Math.min(1, q.worm / 8) * 4.8; r.turn = -Math.PI / 2; const k = ease(q.worm / 0.5) * (1 - ease((q.worm - 7.5) / 0.5)); stand(q.f, x, r.y * k * 1.35 + 0.056, 6.0, mix(Math.PI, -Math.PI / 2, ease(q.worm / 0.4)), r.tilt * k); q.x = x; q.z = 6.0; blob(x + 0.95, 6.0, 2.3); light2(x + 1, 6.0); return; }
      let v = 0; if (q.to) { const dx = q.to[0] - q.x, dz = q.to[1] - q.z, l = Math.hypot(dx, dz); if (l < 0.12) q.to = null; else { v = 1.9; q.x += dx / l * v * dt; q.z += dz / l * v * dt; q.yaw = Math.atan2(-dx, -dz); } } if (q.d.st === 'show') q.d.st = 'groove'; W.animate(q.f, v * CK, dt, null); stand(q.f, q.x, 0.03, q.z, q.yaw); blob(q.x, q.z, 1.5);
    }
    const light2 = (x, z) => { for (let i = 0; i < TX * TZ; i++) { const a = Math.hypot((i % TX - (TX - 1) / 2) * TS - x, FZ + ((i / TX | 0) - (TZ - 1) / 2) * TS - z); if (a < 1.2) glow[i] = Math.max(glow[i], 1 - a / 1.5); } };
    const open = (x, z) => { const r = 0.24; if (x < -RW / 2 + r || x > RW / 2 - r || z < r || z > RD - 0.3) return false; for (const q of solids) if (x > q[0] - r && x < q[1] + r && z > q[2] - r && z < q[3] + r) return false; return Math.hypot(x - reg.x, z - reg.z) > 0.5; };
    function walk(dt) {
      let mx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0) + stick.x, mz = (keys.b ? 1 : 0) - (keys.f ? 1 : 0) + stick.y, l = Math.hypot(mx, mz), sp = 0; if (mode !== 'walk') l = 0;
      if (l > 0.15) { if (l > 1) { mx /= l; mz /= l; l = 1; } sp = (keys.run ? 4.6 : 2.8) * l; const c = Math.cos(yaw), s = Math.sin(yaw), vx = mx * c + mz * s, vz = -mx * s + mz * c, n = Math.hypot(vx, vz) || 1, q = sp * dt, nx = pos.x + vx / n * q, nz = pos.z + vz / n * q, stuck = !open(pos.x, pos.z); if (stuck || open(nx, pos.z)) pos.x = clamp(nx, -RW / 2 + 0.24, RW / 2 - 0.24); if (stuck || open(pos.x, nz)) pos.z = clamp(nz, 0.24, RD - 0.3); const w = Math.atan2(-vx, -vz), df = Math.atan2(Math.sin(w - pos.yaw), Math.cos(w - pos.yaw)); pos.yaw += df * Math.min(1, dt * 12); if ((step += sp * dt) > 1.1) { step = 0; if (G.sfx.feet) G.sfx.feet('step'); if (floorAt(pos.x, pos.z)) light2(pos.x, pos.z); } }
      const on = floorAt(pos.x, pos.z); if (!sp && on && mode === 'walk') { if (d.st !== 'groove') d.st = 'groove'; d.beat = beat(); W.animate(me, 0, dt, 'dnMove'); } else W.animate(me, sp * CK, dt, mode === 'scene' && camAt === 'worm' ? 'cheer' : null); stand(me, pos.x, on ? 0.056 : 0, pos.z, pos.yaw); blob(pos.x, pos.z, 1, on ? 0.062 : 0.012);
    }
    const floorAt = (x, z) => Math.abs(x) < TX * TS / 2 + 0.1 && Math.abs(z - FZ) < TZ * TS / 2 + 0.1;

    // ---------------------------------------------------------------- the camera
    function look(dt) {
      const c = K.camera, a = c.aspect, tall = a < 1, dance = mode === 'dance' || mode === 'load' || mode === 'pause' || mode === 'end' && !$('[data-lanes]').hidden, w = dance ? 'dance' : mode === 'walk' || mode === 'menu' ? 'walk' : camAt; let X, Y, Z, lx, ly, lz, f = 46;
      if (w === 'dance') { const cxx = duel ? 0.05 : 0; if (tall) { f = 50; Z = SPOT + (duel ? 6.6 : 5.2); const h = Math.tan(25 * Math.PI / 180) * (Z - SPOT); X = lx = cxx; Y = 1.75; ly = 1.12 - h * 0.6; } else { f = 40; const D1 = duel ? 6.0 : 5.0, hw = Math.tan(20 * Math.PI / 180) * D1 * a, share = lay ? lay.w / Math.max(1, box$().clientWidth) : 0.4; Z = SPOT + D1; X = lx = cxx + hw * share * 0.98; Y = 1.7; ly = 1.02; } lz = SPOT; }
      else if (w === 'dj') { X = 0.9; Y = 2.0; Z = tall ? 5.6 : 4.4; lx = 0; ly = tall ? 1.7 : 1.75; lz = 0.9; f = tall ? 50 : 42; }
      else if (w === 'tiny' && tiny) { X = tiny.x + 0.7; Y = 1.7; Z = Math.min(RD + 1, tiny.z + (tall ? 5.4 : 4.2)); lx = tiny.x; ly = 1.1; lz = tiny.z; f = tall ? 52 : 42; }
      else if (w === 'worm' && tiny) { X = tiny.x * 0.6; Y = 2.4; Z = tall ? 13.4 : 11; lx = tiny.x * 0.8; ly = 0.5; lz = 5.6; f = tall ? 56 : 44; }
      else if (w === 'free' || w === 'me') { X = tall ? 0 : w === 'me' ? 2.35 : 0; Y = 1.8; Z = SPOT + (tall ? 6.4 : 4.9); lx = X; ly = tall ? (w === 'me' ? -0.2 : 0.7) : 0.95; lz = SPOT; f = tall ? 50 : 42; }
      else { const tx = sit ? sit.x : pos.x, tz = sit ? sit.z : pos.z, bk = tall ? 6.4 : 5.2, lim = RW / 2 - 0.5; X = clamp(clamp(tx * 0.82, -lim, lim) + Math.sin(yaw) * bk, -lim, lim); Z = Math.max(tz + 2.8, Math.min(tz + bk * Math.cos(yaw), RD + (tall ? 3.4 : 2.4))); Y = 2.75; lx = clamp(tx * 0.92, -lim, lim); ly = 1.15; lz = tz - 1.1; f = tall ? 62 : 50; }
      const k = lastMode === '' ? 1 : Math.min(1, dt * 4.2); lastMode = w; cam.x += (X - cam.x) * k; cam.y += (Y - cam.y) * k; cam.z += (Z - cam.z) * k; cam.lx += (lx - cam.lx) * k; cam.ly += (ly - cam.ly) * k; cam.lz += (lz - cam.lz) * k; cam.f += (f - cam.f) * k; if (Math.abs(c.fov - cam.f) > 0.01) { c.fov = cam.f; c.updateProjectionMatrix(); } c.position.set(cam.x, cam.y, cam.z); c.lookAt(cam.lx, cam.ly, cam.lz);
    }

    // ---------------------------------------------------------------- every frame
    let rivalAt = 0;
    o.tick = function (dt) {
      dt = Math.min(dt, 0.1); if (dead || !K || G.inside.kit() !== K) return; t += mode === 'pause' ? 0 : dt; if (run) run.tick(dt);
      for (let i = waits.length - 1; i >= 0; i--) { const w = waits[i]; w.t -= dt; if (w.t <= 0 || w.f && w.f()) { waits.splice(i, 1); w.r(); } }
      if (sayT > 0 && (sayT -= dt) <= 0) $('[data-say]').hidden = true; for (const r of rings) r.t += dt; const cl = box$().classList, pl1 = mode === 'dance' || mode === 'load' || mode === 'pause' || mode === 'end' || mode === 'scene' || mode === 'free'; if (cl.contains('play') !== pl1) cl.toggle('play', pl1);
      if (mode === 'dance' && g) {
        g.tick();
        if (duel) { const p = run.pos(), N = g.notes; while (rivalAt < N.length && N[rivalAt].t <= p) { const n = N[rivalAt++]; if (Math.random() < duel.skill) { duel.combo++; duel.score += (Math.random() < 0.5 ? 1000 : 700) + Math.min(50, duel.combo) * 5; Dn.go(reg.d, n.k); } else { duel.combo = 0; reg.d.st = 'miss'; reg.d.t = 0; } } }
      }
      if (mode === 'load') rivalAt = 0;
      if (th === 'silent' && run && run.idle && run.state === 'live') { const on = floorAt(pos.x, pos.z) || mode !== 'walk' ? 1 : 0; if (o.lp !== on) { o.lp = on; run.tone(on ? 20000 : 420, on ? 0.45 : 0.1); if (on && !phones) phones = wearPhones(me, 0xffc21f); if (phones) { phones.on = !!on; if (phones.m) phones.m.visible = !!on; } } }
      if (toWear.length) fitPhones();
      if (glass.userData.t < 4.5) { const u = glass.userData; u.t += dt; const k = ease(u.t / 0.9); glass.visible = true; glass.position.set(o.barX, 1.1, mix(o.barZ - 1.8, clamp(pos.z, o.barZ - 1.6, o.barZ + 1.6), k)); if (u.t > 4.4) glass.visible = false; }
      if (o.shoes && o.shoes.visible) o.shoes.rotation.y += dt * 0.8;
      folk(dt); while (blobN < 26) { mObj.scale.setScalar(0.0001); mObj.position.set(0, -1, 0); mObj.updateMatrix(); blobs.setMatrixAt(blobN++, mObj.matrix); } blobs.instanceMatrix.needsUpdate = true; lights(dt); rain(dt); look(dt);
      if (!$('[data-lanes]').hidden) { fit(); draw(); }
      // ---- the nearest thing to do
      let b = null, bd = 9; if (!sit && mode === 'walk') { for (const q of spots) { const e = Math.hypot(q.x - pos.x, q.z - pos.z); if (e < q.r && e / q.r < bd) { const s = typeof q.t === 'function' ? q.t() : q.t; if (s) { bd = e / q.r; b = q; } } } if (!b && floorAt(pos.x, pos.z)) b = floorSpot; } near = b;
      const txt = mode !== 'walk' ? '' : sit ? 'Get up' : b ? typeof b.t === 'function' ? b.t() : b.t : '', btn = $('[data-a="use"]'); if (btn.dataset.t !== txt) { btn.dataset.t = txt; btn.hidden = !txt; $('[data-e]').textContent = txt; }
      const line = '💵 ' + G.fmt$(G.save.money + R.money) + ' · ' + starsAll() + ' ★'; if (o.line !== line) { o.line = line; $('[data-me]').textContent = line; }
    };
    const floorSpot = { id: 'floor', t: '💃 Dance!', fn: () => openMenu(false) };
    o.ready = () => (G.inside.quick ? true : t > 0.5 && [me, reg.f].every(f => !f || !f.userData.modelId || f.userData.model) && crew.filter(q => q.f.userData.model || !q.f.userData.modelId).length >= crew.length * 0.6);
    o.stop = () => { if (run) run.stop(0.45); if (sayA) sayA.pause(); };
    o.close = () => { dead = true; run = null; for (const [h, m] of o.worn || []) { h.remove(m); m.geometry.dispose(); m.material.dispose(); } if (me) { delete me.userData.dn; me.userData.moodRest = moodWas; me.rotation.order = 'XYZ'; } document.removeEventListener('keyup', up, true); window.removeEventListener('blur', calm); document.removeEventListener('visibilitychange', hid); window.removeEventListener('resize', fit); for (const w of waits.splice(0)) if (w.f) w.r(); };
    S.test = { room: o, pos, act, start, song: i => songs[i], go(id) { rise(); if (id === 'floor') { pos.x = 0; pos.z = 5; return true; } const q = spots.find(z => z.id === id); if (!q) return false; pos.x = q.x; pos.z = q.z; return open(q.x, q.z); }, spots: () => spots.map(q => q.id), near: () => near, state: () => ({ mode, camAt, th, crowd: crew.length, seen: crew.filter(q => q.f.visible).length, run: run && run.state, dry: run && run.dry, beat: beat(), sit: !!sit, fall, st: d.st, tiny: !!tiny, worm: tiny && tiny.worm, duel }), game: () => g, run: () => run, result: () => result1, doMove, freeDance, openMenu, set(q) { if (q.sel != null) sel = q.sel; if (q.lv != null) lv = q.lv; if (q.duel) asked = 'duel'; }, press: pressK, free: freeK, burst };
    return o;
  }
  return S;
}
window.CFTClub = { attach, parse, icon };
})();
