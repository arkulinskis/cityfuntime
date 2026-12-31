/* City Fun Time: the city in blocks (2026-12-29). The user: "each block has its bad guys ... a reason to travel from block to block by
   metro and liberate those ... the main game has Maslow's pyramid, and then all the bad guy blocks as DLCs ... the bad guys from other
   blocks do have an introduction in the main block". Who lives where, names and words: D.BLOCKS (cft-blocks-data.js).

   Your own 2 km block (0_0, the grid of cft-color.js) = learning the game + the main story. Eight stories get a block each round it:
   - survey(): looks at the map of the 3 x 3 blocks round home once (then 5 x 5 if too many of them are water or fields), counts streets
     and grocery stores, finds the metro station nearest each block's middle, and gives every story a block. Kept in save.story.map.
     No answer from the map server: the eight neighbours as they are. Fewer good blocks than stories: two stories share one.
   - the invitation: the first mission of a story is at home; its last scene is the villain with a metro ticket. The ticket opens a
     station near you and the one over there (a made-up stop where the map has none).
   - the map shows the missions of the block you stand in (B.pick, asked by G.openMissions): in a story's block its next chapter and up
     to two of the neighbours' missions, at home the main story. A mission belongs to its block: people and places of a step are
     looked for there; step out of the block and the arrow leads back to it (B.far, asked by cft-game resolveTarget / spotOf).
   - a villain only takes streets in its own block, and now and then one at yours (cft-story.js move); its block wears a hint of its colour.

   const B = CFTBlocks.attach(G, api)   by cft-game.js before G.color. api: {bump}
   B.on() (off in tests without CFT_TEST.campaign / .blocks, and in the opening) · B.of(id) -> 'home' | block id · B.open(id) · B.at(id) -> "bx_bz" ·
   B.here() -> [ids] · B.away(blk) · B.far(m, spec) -> a place to head for, or null · B.token(m, at) · B.place(token) · B.stop(id) · B.pick(ids) ·
   B.missions(key) -> {ids, done} · B.stores(key) · B.tint(key) · B.owner(key) · B.fights() · B.goal() · B.list() · B.rects(out) · B.markers(out) · B.tick(dt, paused)
   State: save.story.map {v, at: {id: key}, stop: {id: {lat, lon, name, real}}, st: {key: stores}, got: {id: day}, seen: {key: day}, hq: {id: day}}
   Tests: tools/live/blockstest.js (--blocks). */
(function () {
'use strict';

function attach(G, api) {
  const D = G.D, W = G.W, U = G.ui, BL = D.BLOCKS, T = D.TUNE.blocks, SIZE = 2000;
  const save = () => G.save, P = () => W.player.pos, B = {};
  const done = id => !!(save().m[id] && save().m[id].s === 'done');
  const keyAt = (x, z) => W.blockOf(x, z).key, parse = k => k.split('_').map(Number);
  let alive = true, busy = false, slowT = 0, retry = 0, cur = null, hqT = 0, extra = [], news = [];
  const MB = {}; for (const m of D.MISSIONS) MB[m.id] = m.blk || 'home';

  function st() { const s = save(); if (!s.story || typeof s.story !== 'object') s.story = {}; if (!s.story.map || s.story.map.v !== 1) s.story.map = { v: 1, at: null, stop: {}, st: {}, got: {}, seen: {}, hq: {} }; return s.story.map; }
  const test = () => window.CFT_TEST && !window.CFT_TEST.campaign && !window.CFT_TEST.blocks;
  B.on = () => !test() && !(G.camp && G.camp.introPending());
  B.state = st;
  B.of = id => (MB[id] === undefined ? null : MB[id]);   // null: an odd job, it lives where you take it
  B.at = id => (id === 'home' ? '0_0' : (st().at || {})[id] || null);
  B.open = id => id === 'home' || !!BL.byId[id] && !BL.byId[id].off && done(BL.byId[id].intro);
  B.owner = key => { if (key === '0_0') return ['home']; const a = st().at; return a ? BL.LIST.filter(b => a[b.id] === key && !b.off).map(b => b.id) : []; };   // whose block it is
  B.here = () => B.owner(keyAt(P().x, P().z));
  const inBlock = (key, x, z) => keyAt(x, z) === key;
  const centre = key => { const [x, z] = parse(key); return W.blockCentre(x, z); };
  // how far you are outside a block (0 = in it)
  const outside = key => { const c = centre(key), p = P(); return Math.hypot(Math.max(0, Math.abs(p.x - c.x) - SIZE / 2), Math.max(0, Math.abs(p.z - c.z) - SIZE / 2)); };
  B.away = function (blk) {
    if (!B.on() || !blk || !B.open(blk)) return false;
    if (blk === 'home') { const h = B.here(); return h.length > 0 && h[0] !== 'home' && outside('0_0') > T.edge; }   // in nobody's block the main story goes on where you are
    const k = B.at(blk); return !!k && outside(k) > T.edge;
  };
  const metres = q => G.xz(q);
  // where you come up in a block: its metro station, or the middle of it
  B.stop = function (id) {
    if (id === 'home') { const h = G.homeSpot(); return Object.assign(G.ll(h.x, h.z), { name: 'your own block', kind: 'block' }); }
    const s = st().stop[id], b = BL.byId[id]; if (s) return { lat: s.lat, lon: s.lon, name: b.n, kind: 'block' };
    const k = B.at(id); if (!k) return null; const c = centre(k); return Object.assign(G.ll(c.x, c.z), { name: b.n, kind: 'block' });
  };
  // a step of a mission that needs a place, while you are somewhere else: head for its block first
  const FREE = new Set(['home', 'here', 'who', 'giver']);
  B.far = (m, spec) => (m && !FREE.has(spec) && B.away(B.of(m.id)) ? B.stop(B.of(m.id)) : null);
  // people stand in the block of their mission: "park#care" is another park than "park"
  B.token = (m, at) => { const b = m && B.on() && at !== 'home' && at !== 'here' ? B.of(m.id) : null; return b && b !== 'home' && B.at(b) ? at + '#' + b : at; };
  B.place = t => { const i = String(t).indexOf('#'); return i < 0 ? { at: t, blk: 'home' } : { at: t.slice(0, i), blk: t.slice(i + 1) }; };
  B.inside = blk => { const k = B.at(blk); return k ? (x, z) => inBlock(k, x, z) : null; };

  // ------------------------------------------------------------------ which missions the map shows
  B.pick = function (all) {
    if (!B.on()) return all;
    const here = B.here(), away = here.length && here[0] !== 'home', p = P(), out = [];
    const near = id => { const m = G.getM(id), s = m && save().spots[m.giver + '@' + B.token(m, m.at)]; if (!s) return false; const q = metres(s); return Math.hypot(q.x - p.x, q.z - p.z) < T.sight; };
    const side = {};
    for (const id of all) {
      const b = B.of(id), m = G.getM(id);
      if (b == null) { out.push(id); continue; }
      if (b === 'home') { if (!away || near(id)) out.push(id); continue; }
      if (!B.at(b) || !B.open(b)) continue;
      if (!(here.includes(b) || near(id) || (m.at === 'home' && here[0] === 'home'))) continue;
      if (m.extra) (side[b] = side[b] || []).push(id); else out.push(id);
    }
    // the neighbours over there: two at a time, and the same two until you take one
    extra = extra.filter(id => side[B.of(id)] && side[B.of(id)].includes(id));
    for (const b in side) for (const id of side[b]) { if (extra.filter(x => B.of(x) === b).length >= T.extras) break; if (!extra.includes(id)) extra.push(id); }
    return out.concat(extra);
  };
  B.missions = function (key) {   // the missions that colour a block green
    const o = B.owner(key), ids = [].concat(...o.map(BL.ofBlock)); return { ids, done: ids.filter(done).length, jobs: !ids.length };
  };
  B.stores = key => st().st[key];
  B.fights = () => { const h = B.here(); return h.length > 0 && h[0] !== 'home' && h.some(B.open); };   // shops held by figments, whatever the day is like at home
  // The stairs you can really go down. The point in the save is where the map has the station; its entrance is built on a pavement up to 160 m from
  // there (cft-world settle), and some blocks have no station at all (2026-12-31, the user: "every time I am close the purple disappears": the
  // arrow led to the bare map point and went out 6 m from it). It stays on until you ride.
  let ent = null;
  function entrance(id, q) {
    const p = P(), d = Math.hypot(q.x - p.x, q.z - p.z); if (ent && ent.id === id && G.rt.t - ent.t < 1 && G.rt.t >= ent.t) return ent;
    let b = null, bd = 420; for (const pl of G.allPlaces()) { if (pl.kind !== 'metro' || pl.gone) continue; const e = Math.hypot(pl.pin.x - q.x, pl.pin.z - q.z) + (pl.spot || pl.noStairs ? 0 : 60); if (e < bd && inBlock(B.at(id) || '0_0', pl.pin.x, pl.pin.z)) { bd = e; b = pl; } }
    if (!b && d < 180) { const l = W.loadStatus(q.x, q.z, 120); if (l.total && l.built === l.total) madeStop(id, G.ll(q.x, q.z), BL.byId[id] ? BL.byId[id].n : 'Metro'); }   // the block is built and has none: a stop of our own
    if (b && (b.spot || b.noStairs) && G.fun && !G.fun.metroOpen(b)) row(id, BL.byId[id] ? BL.byId[id].n : b.name, G.ll(b.pin.x, b.pin.z));   // your ticket is for this one
    ent = b ? { id, t: G.rt.t, x: b.pin.x, z: b.pin.z, pl: b } : { id, t: G.rt.t, x: q.x, z: q.z }; return ent;
  }
  B.entrance = entrance;
  // nothing to do here (a chapter waits for a level, or it is all done): the way out
  B.goal = function () {
    if (!B.on()) return null; const h = B.here(); if (!h.length || h[0] === 'home' || G.activeMissions().length) return null;
    const s = B.stop(h[0]), q = s && metres(s); if (!q) return null; const g = entrance(h[0], q); return { x: g.x, z: g.z, label: 'The metro home', e: '🚇' };
  };

  // ------------------------------------------------------------------ the map of the city, once per save
  const RING = n => { const o = []; for (let x = -n; x <= n; x++) for (let z = -n; z <= n; z++) if (Math.max(Math.abs(x), Math.abs(z)) === n) o.push([x, z]); return o; };
  const DIR = (x, z) => (z < 0 ? 'north' : z > 0 ? 'south' : '') + (x && z ? '-' : '') + (x < 0 ? 'west' : x > 0 ? 'east' : '');
  B.dir = id => { const k = B.at(id); if (!k) return ''; const [x, z] = parse(k); return x || z ? DIR(x, z) : 'here'; };
  function settle(info) {   // info: key -> {road, stores, metro: {lat, lon, name} | null, spot: {lat, lon} | null}, or null
    const m = st(), a = {}, all = info ? Object.keys(info).filter(k => k !== '0_0') : [];
    let good = all.filter(k => info[k].road >= T.minRoad && (info[k].spot || info[k].metro));
    if (info && !good.length) good = all.filter(k => info[k].road > 0).sort((x, y) => info[y].road - info[x].road).slice(0, 2);
    if (!good.length) good = RING(1).map(q => q.join('_'));
    const cost = k => { const [x, z] = parse(k), i = info && info[k]; return Math.max(Math.abs(x), Math.abs(z)) * 2 + (x && z ? 0.7 : 0) + (i ? (i.metro ? 0 : 0.4) + (i.road < T.minRoad * 2 ? 0.5 : 0) : 0); };
    good.sort((x, y) => cost(x) - cost(y) || (x < y ? -1 : 1));
    BL.LIST.filter(b => !b.off).forEach((b, i) => { a[b.id] = good[i % good.length]; });
    m.at = a; m.stop = {};
    if (info) for (const k in info) m.st[k] = info[k].stores;
    if (info) for (const id in a) { const i = info[a[id]], q = i && (i.metro || i.spot); if (q) m.stop[id] = { lat: q.lat, lon: q.lon, name: i.metro ? i.metro.name : '', real: i.metro ? 1 : 0 }; }
    m.sure = info ? 1 : 0; G.dirty();
  }
  B.settle = settle;
  let job = null;
  B.survey = () => job || (job = look().finally(() => { job = null; }));   // asked twice = the same look
  async function look() {
    if (!W.peekMap) return; busy = true;
    try {
      const info = {};
      for (const n of [1, 2]) {
        const keys = RING(n).concat(n === 1 ? [[0, 0]] : []);
        for (const q of keys) info[q.join('_')] = { road: 0, stores: 0, metro: null, spot: null, md: 1e9, sd: 1e9 };
        const R = (n + 0.5) * SIZE, c = W.blockCentre(0, 0);
        const okay = await W.peekMap(c.x - R, c.z - R, c.x + R, c.z + R, (kind, x, z, v) => {
          const k = keyAt(x, z), i = info[k]; if (!i || (n === 2 && Math.max(...parse(k).map(Math.abs)) < 2)) return;
          const o = centre(k), d = Math.hypot(x - o.x, z - o.z);
          if (kind === 'road') { i.road += v / 1000; if (d < i.sd) { i.sd = d; i.spot = G.ll(x, z); } }
          else if (kind === 'store') i.stores++;
          else if (kind === 'metro' && d < i.md && Math.max(Math.abs(x - o.x), Math.abs(z - o.z)) < SIZE / 2 - 120) { i.md = d; i.metro = Object.assign(G.ll(x, z), { name: v || '' }); }
        }, () => alive && !W.cine);
        if (!alive) return;
        if (!okay) { retry = 45; return; }
        if (Object.keys(info).filter(k => k !== '0_0' && info[k].road >= T.minRoad).length >= BL.LIST.length) break;
      }
      settle(info);
    } catch (e) { console.warn('blocks', e); retry = 45; } finally { busy = false; }
  }

  // ------------------------------------------------------------------ the ticket: a station here and one over there
  const row = (id, name, q) => { const s = save(); let r = s.metro.find(m => m.blk === id); if (!r) { r = { blk: id, gift: 1 }; s.metro.unshift(r); } Object.assign(r, { id: r.id || 'blk-' + id, name, lat: q.lat, lon: q.lon }); return r; };
  function madeStop(id, q, name) {   // no station on the map there: a stop of our own (a virtual metro is always open)
    const s = save(), vid = 'vblk-' + id; if (!s.vplaces.some(v => v.id === vid)) s.vplaces.push({ id: vid, kind: 'metro', name, lat: q.lat, lon: q.lon });
  }
  B.ticket = function (id) {
    const m = st(), b = BL.byId[id]; if (!b) return null; if (!m.at) settle(null);
    let s = m.stop[id]; if (!s) { const c = centre(m.at[id]); s = m.stop[id] = Object.assign(G.ll(c.x, c.z), { name: '', real: 0 }); }
    if (!s.real) madeStop(id, s, b.n);
    row(id, b.n, s);
    const h = G.homeSpot(), pl = G.findPlace('metro', h.x, h.z, { min: 0, max: 1400 });   // one near your own door (made up if there is none)
    const q = pl && G.ll(pl.pin.x, pl.pin.z), nm = pl && (pl.name || (G.fun && G.fun.stationName(pl)) || 'Home'); if (q) row('home', 'Home (' + nm + ')', q);
    m.got[id] = save().day; api.bump('tickets'); G.dirty(true);
    return { b, name: nm, dir: B.dir(id), d: pl ? Math.round(Math.hypot(pl.pin.x - P().x, pl.pin.z - P().z)) : 0, at: pl && pl.pin };
  };
  function tickets() {
    if (!st().at && !st().got) return;
    const l = BL.LIST.filter(b => !b.off && B.open(b.id) && !st().got[b.id]); if (!l.length) return;
    const t = l.map(b => B.ticket(b.id)).filter(Boolean);
    if (t.length > 2) { news.push(['🎫 ' + t.length + ' metro tickets', 'The city has blocks now. ' + t.map(x => x.b.e + ' ' + x.b.n).join(', ') + ': every story has moved to its own. Take the metro (' + t[0].name + ').', 'boro']); return; }
    for (const x of t) news.push(['🎫 ' + x.b.e + ' ' + x.b.n, 'A metro ticket. It is ' + (x.dir ? 'to the ' + x.dir : 'one stop away') + '. Your station: ' + x.name + (x.d ? ', ' + x.d + ' m' : '') + '. Go now, or any day you like (phone → 🎨 Colour).', 'boro']);
  }

  // ------------------------------------------------------------------ walking into a block
  function enter(key) {
    const o = B.owner(key).filter(id => id !== 'home'), m = st(); if (!o.length) return;
    for (const id of o) {
      const b = BL.byId[id], k = id + (B.open(id) ? '!' : '?');
      if (!m.seen[k]) { m.seen[k] = save().day; news.push(B.open(id) ? [b.e + ' ' + b.n, b.hello, 'boro'] : ['❓ Somebody\'s block', b.tease + ' Whoever it is will find you at home first.', 'boro']); G.dirty(); }
      else U.feed(B.open(id) ? b.e : '❓', B.open(id) ? b.n + ': ' + count(id) : 'Somebody\'s block');
    }
    hqT = 6;
  }
  const count = id => { const l = BL.ofBlock(id); return l.filter(done).length + ' of ' + l.length + ' missions done'; };
  B.count = id => { const l = BL.ofBlock(id); return [l.filter(done).length, l.length]; };
  // its villain has a street here when you arrive, once a day, until the story is over
  function hq() {
    const S = G.story, key = keyAt(P().x, P().z), m = st(); if (!S || !S.awake) return;
    for (const id of B.owner(key)) { const b = BL.byId[id]; if (!b || !b.side || !B.open(id) || !S.awake(b.side) || m.hq[id] === save().day || S.state().blocks[key]) continue;
      if (W.loadStatus(P().x, P().z, 160).pending) { hqT = 2; return; }
      m.hq[id] = save().day; S.takeOver(b.side, P().x, P().z, { quiet: true }); }
  }
  B.tint = function (key) {   // [r, g, b, how much] of the story that lives there
    if (!B.on()) return null; const id = B.owner(key).find(x => x !== 'home' && B.open(x)), b = id && BL.byId[id]; if (!b) return null;
    if (b.side ? G.story && G.story.state().end[b.side] : b.line.every(done)) return null;   // over: it keeps its own colours
    return b.tint;
  };
  // may a villain take a street here by itself? always in its own block; never in somebody else's; elsewhere one at a time
  B.mayTake = function (side, key, taken) {
    if (!B.on() || !st().at) return true; const o = B.owner(key), own = k => { const h = B.owner(k); return h.length > 0 && !h.includes('home'); };
    return o.includes(side) || (!own(key) && taken.filter(k => !own(k)).length < T.homeTaken);
  };
  B.wash = {};
  B.tints = () => (B.on() && st().at ? [...new Set(Object.values(st().at))].filter(B.tint) : []);

  // ------------------------------------------------------------------ the phone, the maps
  B.list = function () {
    const p = P(), h = B.here();
    return [BL.HOME].concat(BL.LIST.filter(b => !b.off)).map(b => {
      const key = B.at(b.id), op = B.open(b.id), c = B.count(b.id), s = key && b.id !== 'home' && B.stop(b.id), q = b.id === 'home' ? G.homeSpot() : s && metres(s);
      return { id: b.id, key, e: op ? b.e : '❓', n: op ? b.n : 'Somebody\'s block', who: b.who || 'The main story', open: op, here: h.includes(b.id), done: c[0], total: c[1], dir: b.id === 'home' ? '' : B.dir(b.id), d: q ? Math.hypot(q.x - p.x, q.z - p.z) : null,
        over: b.id !== 'home' && (b.side ? !!(G.story && G.story.state().end[b.side]) : (b.line || []).length > 0 && b.line.every(done)) };
    });
  };
  // the way there: the nearest station you can ride from; in the block already: nothing to show
  B.lead = function (id) {
    if (B.here().includes(id)) return false; const p = P(); let b = null, bd = 1e9;
    for (const pl of G.allPlaces()) if (pl.kind === 'metro' && (!G.fun || G.fun.metroOpen(pl))) { const d = Math.hypot(pl.pin.x - p.x, pl.pin.z - p.z); if (d < bd) { bd = d; b = pl; } }
    if (!b || bd > 1500) { const s = B.stop(id), q = s && metres(s); if (!q) return false; G.markAt(q.x, q.z); return true; }
    G.markAt(b.pin.x, b.pin.z); U.toast('🚇 ' + (b.name || 'The metro') + ', then ride to ' + (id === 'home' ? 'Home' : BL.byId[id].n)); return true;
  };
  B.rects = function (out) {
    if (!B.on() || !st().at) return; const by = {};
    for (const l of B.list()) if (l.key) (by[l.key] = by[l.key] || []).push(l);
    for (const k in by) { const c = centre(k), h = SIZE / 2 - 6, l = by[k], b = l[0].id === 'home' ? BL.HOME : BL.byId[l[0].id], op = l.some(q => q.open), col = op ? b.col : '#8a86a0'; out.push({ x0: c.x - h, z0: c.z - h, x1: c.x + h, z1: c.z + h, fill: col + '14', stroke: col + 'aa', label: l.map(q => q.e + ' ' + q.n).join(' + ') }); }
  };
  B.markers = function (out) {
    if (!B.on()) return; const m = st();
    for (const id in m.got) { const s = m.stop[id], b = BL.byId[id]; if (!s || !b) continue; const q = metres(s); out.push({ x: q.x, z: q.z, color: b.col, r: 7, emoji: b.e, ring: '#1f1a3d', kind: 'keep', top: true }); }
  };

  // ------------------------------------------------------------------ now and then
  B.tick = function (dt, paused) {
    if (!alive || paused || !B.on() || !save().color || !save().color.origin) return;
    slowT -= dt; if (retry > 0) retry -= dt; if (slowT > 0) return; slowT = 0.5;
    if (!st().sure && !busy && !(retry > 0) && !Object.keys(st().got).length && G.storyOn()) B.survey();
    B.wash = {}; for (const q of B.tints()) B.wash[q] = B.tint(q);
    const k = keyAt(P().x, P().z); if (k !== cur) { const first = cur === null; cur = k; if (st().at) { if (first && st().seen.start) hqT = 6; else enter(k); } st().seen.start = 1; }
    if (hqT > 0 && (hqT -= 0.5) <= 0) hq();
    if (!G.rt.busy && !W.cine && !U.isOpen()) { if (st().at || BL.LIST.some(b => !b.off && B.open(b.id))) tickets(); const n = news.shift(); if (n) { U.banner(n[0], n[1], n[2]); slowT = 3; } }
  };
  B.test = { st, keyAt, outside, centre, enter, hq, tickets, get news() { return news; }, set cur(v) { cur = v; } };
  B.destroy = () => { alive = false; };
  return B;
}

window.CFTBlocks = { attach };
})();
