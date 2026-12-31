/* City Fun Time: colour blocks (2026-11-21). The user: "There needs to be a progression in the game. Separate any map into squares
   of 2 by 2 km. Inside each block everything starts off as grayscale. As you unlock grocery stores, metros, any other shops,
   the world becomes colourful. If all buildings are liberated they are full of colour. If all secret packages are found, the
   road and trees get colour... brainstorm, write out how it should work, implement it." The plan: docs/colour-blocks.md.

   The story: the Static drained the colour out of the city. Every 2 km block (your home in the middle of the first one) has
   three layers that come back separately, each with its own job (the user's rules, 2026-12-29; before that liberation held a lock
   on the other two and bonked figments coloured the trees):
     🏠 Buildings (orange bar)   the secret stashes in tight gaps: full at 80% of the block's stashes (secretNeed). A block has
                                 stashes: 10 of them at most (cft-camp.js K.room), fewer where the houses stand far apart.
     🛣️ Streets (purple bar)    liberated stores (Tom Hearton's, groceries): full at 50% of the block's stores (storeNeed).
                                 No stores at all: shops you walk into.
     🌳 Nature (green bar)       missions: full at 60% of the block's missions (missionNeed; whose block it is: cft-blocks.js). A block
                                 without a story: 60% of D.BLOCKS.JOBS odd jobs done in it.
   The sky is the average of the three in the block you stand in. All three full = BLOCK RESTORED (cash, XP, a banner).
   People, figments, you, moving cars, signs, pickups and lights always keep their colour. Every freed place, found stash and
   filled layer sends a ring of colour running out over the city (W.colorWave).

   const C = CFTColor.attach(G, api)   by cft-game.js after G.aim (G.color = C). api: {bump}
   C.tick(dt, paused) · C.visit(place) · C.freed(place, how) · C.secret(spot) · C.mission(id | null = an odd job) · C.block(x, z) -> progress ·
   C.summary() (the phone app) · C.hud() · C.apply() · C.destroy()
   World: W.setBlockColor, W.blockOf, W.colorWave, W.colorOff, W.skySat (cft-world.js "colour blocks").
   State: save.color {origin: {lat, lon} (the grid's centre), b: {key: {lib: {placeId: weight}, sn, hn (stores / shops seen here), sub: {tile: [share of the block, stashes]}, jobs, done}}, v: 3, visited: {placeId: day}, intro}. Setting
   save.settings.colour === false = full colour everywhere. Knobs: D.TUNE.color. Counters: blocks, colourwaves.
   Tests: tools/live/colortest.js (game_test.py --color). */
(function () {
'use strict';

function attach(G, api) {
  const D = G.D, W = G.W, U = G.ui, T = D.TUNE.color;
  const save = () => G.save;
  const P = () => W.player.pos;
  const C = {};
  let alive = true, scanT = 0, hudT = 0, cur = null;
  const shown = new Map();   // key -> [r, g, b, sky] currently on screen (eases toward the target)
  const LAYERS = [['sec', '🏠', 'Buildings'], ['lib', '🛣️', 'Streets'], ['mis', '🌳', 'Nature']];
  function st() {
    const s = save();
    if (!s.color || typeof s.color !== 'object') s.color = {};
    const c = s.color;
    if (!c.b || typeof c.b !== 'object') c.b = {};
    if (!c.visited || typeof c.visited !== 'object') c.visited = {};
    return c;
  }
  const keyOf = (x, z) => W.blockOf(x, z).key;
  const parse = k => { const a = k.split('_'); return [+a[0], +a[1]]; };
  function blk(key) { const c = st(); return c.b[key] || (c.b[key] = { lib: {}, done: 0 }); }
  // once it is quiet for good (cft-life.js), everything has its colour, except the blocks whose own story is still going
  const theirs = key => !!G.blocks && G.blocks.owner(key).some(id => id !== 'home' && !G.blocks.list().find(b => b.id === id).over);
  const calmed = key => !!(G.life && G.life.quiet()) && !theirs(key);
  const allOver = () => !!(G.life && G.life.quiet()) && !(G.blocks && G.blocks.on() && G.blocks.state().at && G.blocks.list().some(b => b.id !== 'home' && !b.over));   // quiet, and no story left anywhere
  const off = () => W.colorOff(save().settings.colour === false || allOver());
  const on = () => save().settings.colour !== false && !calmed(keyOf(P().x, P().z));

  // ------------------------------------------------------------------ what a place is worth, and whether it is free
  const OUTPOST = k => k === 'hearton' || k === 'grocery';
  function worth(pl) {
    if (!pl || !pl.kind || !pl.pin) return 0;
    if (OUTPOST(pl.kind)) return T.wOutpost;
    if (pl.kind === 'metro') return pl.virtual ? 0 : T.wMetro;
    const k = D.KINDS[pl.kind];
    if (!k || !k.sells || !k.sells.length) return 0;
    return pl.virtual || pl.made ? T.wMadeUp : T.wShop;
  }
  function isFree(pl) {
    const s = save();
    if (OUTPOST(pl.kind)) return !!(s.hero && s.hero.out && s.hero.out[pl.id]);
    if (pl.kind === 'metro') return !!(G.fun && G.fun.metroOpen && G.fun.metroOpen(pl));
    return !!st().visited[pl.id];
  }
  // secrets found in a block: from their ids (lat/lon in the id, so stashes found on other visits count too)
  function secretBlock(id) {
    const m = /^q(-?\d+):(-?\d+)$/.exec(id || '');
    if (!m) return null;
    const a = G.xz({ lat: +m[1] / 20000, lon: +m[2] / 20000 });
    return keyOf(a.x, a.z);
  }
  function secretsFound() {
    const out = {}, sc = (save().camp && save().camp.secrets) || {};
    for (const id in sc) { const k = secretBlock(id); if (k) out[k] = (out[k] || 0) + 1; }
    return out;
  }

  // ------------------------------------------------------------------ progress
  // levels 0..1 per layer for one block; `have` / `need` per layer and `all` = how many there are, for the HUD and the phone
  function stashes(b) {   // how many stashes this block has: the cap, or what the part of it you saw says
    let a = 0, n = 0; for (const k in b.sub || {}) { a += b.sub[k][0]; n += b.sub[k][1]; }
    return a < 0.5 || (a < 0.8 && !n) ? T.stashes : Math.min(T.stashes, Math.ceil(n / Math.min(1, a)));
  }
  function progress(key) {
    const b = blk(key), found = secretsFound()[key] || 0, seen = st().visited; let free = 0, shops = 0;
    for (const id in b.lib) if (seen[id]) shops++; else free++;
    const sAll = Math.max(found, stashes(b)), sNeed = Math.ceil(sAll * T.secretNeed - 1e-6);
    const known = b.sn != null || (G.blocks && G.blocks.stores(key) != null), lAll = Math.max(b.sn || 0, (G.blocks && G.blocks.stores(key)) || 0, free);
    const shopsOnly = known && !lAll, lNeed = shopsOnly ? Math.min(T.shopsInstead, b.hn || 0) : Math.max(1, Math.ceil(lAll * T.storeNeed));
    const q = G.blocks ? G.blocks.missions(key) : { ids: [], done: 0, jobs: true }, mAll = q.jobs ? D.BLOCKS ? D.BLOCKS.JOBS : 5 : q.ids.length, mDone = q.jobs ? b.jobs || 0 : q.done, mNeed = Math.ceil(mAll * T.missionNeed - 1e-6);
    const have = [found, shopsOnly ? shops : free, mDone], need = [sNeed, lNeed, mNeed], all = [sAll, shopsOnly ? b.hn || 0 : lAll, mAll];
    const raw = have.map((v, i) => (need[i] > 0 ? Math.min(1, v / need[i]) : 1)), lv = b.done ? [1, 1, 1] : raw;   // restored stays restored
    return { key, lv, raw, have, need, all, left: need.map((n, i) => Math.max(0, n - have[i])), avg: (lv[0] + lv[1] + lv[2]) / 3, found, free, shops, shopsOnly, jobs: q.jobs, done: !!b.done };
  }
  C.block = (x, z) => progress(keyOf(x == null ? P().x : x, z == null ? P().z : z));
  C.progress = progress;
  const floorSat = v => T.minSat + (1 - T.minSat) * v;
  function target(key) { if (G.camp && G.camp.inIntro && G.camp.inIntro()) return [1, 1, 1, 1];   // the opening dream is in full colour (2026-12-24)
    if (calmed(key)) return [1, 1, 1, 1];
    const p = progress(key); return [floorSat(p.lv[0]), floorSat(p.lv[1]), floorSat(p.lv[2]), floorSat(p.avg)]; }

  // scan the places that are loaded: how many there are per block, freed ones into the save (so they count after they unload too)
  function scan() {
    const c = st(), sn = {}, hn = {};
    for (const pl of G.allPlaces()) {
      const w = worth(pl); if (!w || pl.kind === 'metro') continue;
      const k = keyOf(pl.pin.x, pl.pin.z), q = OUTPOST(pl.kind) ? sn : hn; q[k] = (q[k] || 0) + 1; if (sn[k] == null) sn[k] = 0; if (hn[k] == null) hn[k] = 0;
      if (isFree(pl)) { const b = blk(k); if (b.lib[pl.id] == null) { b.lib[pl.id] = w; G.dirty(); } }
    }
    for (const k in sn) { const b = blk(k); if (b.sn == null || sn[k] > b.sn) b.sn = sn[k]; if (b.hn == null || hn[k] > b.hn) b.hn = hn[k]; }
    for (const k in c.b) checkDone(k);
  }
  C.sub = function (s, n) {   // cft-camp K.analyse looked at a tile: n stashes in it
    const w = s.x1 - s.x0, h = s.z1 - s.z0, x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2; if (!(w > 0 && h > 0)) return;
    const b = blk(keyOf(x, z)), l = G.ll(x, z); (b.sub = b.sub || {})[Math.round(l.lat * 2000) + ':' + Math.round(l.lon * 2000)] = [Math.round(w * h / (W.BLOCK * W.BLOCK) * 1e4) / 1e4, n]; G.dirty();
  };
  function checkDone(key) {
    const b = blk(key), p = progress(key);
    if (b.done || p.lv.some(v => v < 1)) return;
    b.done = save().day;
    api.bump('blocks');
    const L = G.level(), cash = Math.round(T.rewardCash * (1 + 0.15 * (L - 1))), xp = Math.round(T.rewardXp * (1 + 0.1 * (L - 1)));
    G.addMoney(cash); const got = G.addXp(xp, 'explore');
    const [bx, bz] = parse(key), cc = W.blockCentre(bx, bz), cx = cc.x, cz = cc.z;
    W.colorWave(P().x, P().z, { max: 900, life: 4.5 });
    U.banner('🌈 BLOCK RESTORED!', 'Every colour is back in this 2 km block. +$' + cash.toLocaleString() + ' · +' + got + ' XP', 'done');
    if (U.confetti) U.confetti();
    if (G.hero) G.hero.word('BLOCK RESTORED!', 'gold', 'The colour is back', true);
    G.log('Restored a block of the city', '🌈');
    G.dirty();
    return { cx, cz };
  }
  // tell the player when a layer fills (once per layer per block)
  function layerNews(key, before, after) {
    for (let i = 0; i < 3; i++) {
      if (before[i] < 1 && after[i] >= 1) {
        const L = LAYERS[i];
        U.banner(L[1] + ' ' + L[2] + ' in full colour!', i === 0 ? 'You found the stashes: every wall has its own colour again.' : i === 1 ? 'The stores are free: the streets are back.' : 'You did what this block needed: the trees and parks are back.', 'done');
        W.colorWave(P().x, P().z, { max: 420, life: 3.4 });
        api.bump('colourwaves');
      } else if (Math.floor(before[i] * 4) < Math.floor(after[i] * 4) && after[i] < 1) {
        U.feed(LAYERS[i][1], LAYERS[i][2] + ': ' + Math.round(after[i] * 100) + '% colour in this block');
      }
    }
  }
  function withNews(key, fn) {
    const a = progress(key); fn(); const q = progress(key); layerNews(key, a.lv, q.lv); checkDone(key); C.apply(true);
    return q.avg - a.avg;
  }

  // ------------------------------------------------------------------ events from the rest of the game
  C.visit = function (pl) {   // E on a shop (cft-game findInteraction)
    if (!alive || !pl || !worth(pl) || OUTPOST(pl.kind) || pl.kind === 'metro') return;
    const c = st();
    if (c.visited[pl.id]) return;
    const k = keyOf(pl.pin.x, pl.pin.z);
    withNews(k, () => { c.visited[pl.id] = save().day; blk(k).lib[pl.id] = worth(pl); });
    if (on()) { W.colorWave(pl.pin.x, pl.pin.z, { max: 60, life: 1.8 }); W.pop(pl.pin.x, W.groundAt(pl.pin.x, pl.pin.z) + 3, pl.pin.z, '🎨 +colour', '#ff5c8a', 0.7); }
    G.dirty();
  };
  C.freed = function (pl, how) {   // an outpost liberated (cft-hero), a metro station freed (cft-fun)
    if (!alive || !pl || !pl.pin) return;
    const k = keyOf(pl.pin.x, pl.pin.z);
    const up = Math.round(withNews(k, () => { const w = worth(pl) || (how === 'metro' ? T.wMetro : T.wOutpost); if (how !== 'metro') blk(k).lib[pl.id] = w; }) * 100);
    if (on()) { W.colorWave(pl.pin.x, pl.pin.z, { max: 220, life: 3 }); api.bump('colourwaves'); }
    U.feed('🎨', up > 0 ? 'Liberated: +' + up + '% colour in this block' : how === 'metro' ? 'The station is yours: ride to any block you have a ticket for' : 'Colour is coming back to the streets here');
  };
  C.secret = function (sp) {   // a stash opened (cft-camp)
    if (!alive || !sp) return;
    const k = keyOf(sp.x, sp.z);
    withNews(k, () => {});
    if (on()) { W.colorWave(sp.x, sp.z, { max: 120, life: 2.4 }); api.bump('colourwaves'); }
  };
  C.mission = function (id) {   // a mission is done (cft-game completeMission); null = an odd job
    if (!alive || !G.blocks) return;
    const blkId = id && G.blocks.of(id), k = blkId ? G.blocks.at(blkId) : keyOf(P().x, P().z); if (!k) return;
    if (!id && !G.blocks.missions(k).jobs) return;
    const was = progress(k); if (id) was.lv[2] = blk(k).done ? 1 : Math.min(1, Math.max(0, (was.have[2] - 1) / was.need[2])); else blk(k).jobs = (blk(k).jobs || 0) + 1;
    layerNews(k, was.lv, progress(k).lv); checkDone(k); C.apply(true); G.dirty();
  };

  // ------------------------------------------------------------------ the world: levels into the texture, the sky
  C.apply = function (now) {   // now = jump straight to the levels (no easing), e.g. after the setting changed
    off();
    const p = P(), here = keyOf(p.x, p.z);
    if (!shown.has(here)) shown.set(here, target(here));
    if (now === 'snap') for (const [key, s] of shown) { const t = target(key); for (let i = 0; i < 4; i++) s[i] = t[i]; s.sent = 0; }
    cur = here;
  };
  function ease(dt) {
    const k = Math.min(1, dt * 1.6);
    for (const [key, s] of shown) {
      const t = target(key);
      let moved = false;
      for (let i = 0; i < 4; i++) { const d = t[i] - s[i]; if (Math.abs(d) > 0.002) { s[i] += d * k; moved = true; } else s[i] = t[i]; }
      if (moved || !s.sent) { const [bx, bz] = parse(key); W.setBlockColor(bx, bz, s); s.sent = 1; }
    }
    const here = shown.get(cur);
    const sky = here ? here[3] : 0;
    W.skySat += (sky - W.skySat) * Math.min(1, dt * 1.2);
  }

  // ------------------------------------------------------------------ the HUD chip + the phone app
  C.hud = function () {
    const el = U.canvas.parentElement.querySelector('[data-colour]');
    if (!el) return;
    el.hidden = !on() || !(G.storyOn && G.storyOn());
    if (el.hidden) return;
    const p = progress(cur || keyOf(P().x, P().z));
    const txt = p.done ? '🌈 Block restored' : '🎨 ' + Math.round(p.avg * 100) + '% colour';
    const t = el.querySelector('[data-colourtext]'); if (t && t.textContent !== txt) t.textContent = txt;
    // colour went up: the chip pulses once (2026-12-15), so progress feels like a reward
    el.parentElement.closest('.cft').querySelectorAll('[data-cring]').forEach((c, i) => { const v = Math.round(p.lv[i] * 100); if (c._v !== v) { c._v = v; c.style.strokeDasharray = v + ' 200'; c.style.opacity = v < 1 ? 0 : 1; } });   // the three arcs over the block's name
    const pct = Math.round(p.avg * 100), was = el._pct, rn = el.closest('.cft').querySelector('[data-ringname]');
    el._pct = pct;
    if (was != null && pct > was) { el.classList.remove('gain'); void el.offsetWidth; el.classList.add('gain'); if (rn) { rn.classList.remove('gain'); void rn.getBoundingClientRect(); rn.classList.add('gain'); } clearTimeout(el._gt); el._gt = setTimeout(() => { el.classList.remove('gain'); if (rn) rn.classList.remove('gain'); }, 900); }
    el.classList.toggle('done', !!p.done);
    const bars = el.querySelectorAll('[data-cbar]');
    bars.forEach((b, i) => { const w = String(Math.round(p.lv[i] * 100) / 100); if (b.style.getPropertyValue('--p') !== w) b.style.setProperty('--p', w); });   // transform, not width (2026-12-15)
    const tip = '2 km block: 🏠 buildings ' + Math.round(p.lv[0] * 100) + '% (' + p.left[0] + ' more stashes) · 🛣️ streets ' + Math.round(p.lv[1] * 100) + '% (' + p.left[1] + ' more ' + (p.shopsOnly ? 'shops to walk into' : 'stores to liberate') + ') · 🌳 nature ' + Math.round(p.lv[2] * 100) + '% (' + p.left[2] + ' more ' + (p.jobs ? 'odd jobs' : 'missions') + ')';
    if (el.title !== tip) { el.title = tip; if (rn) { let q = rn.querySelector('title'); if (!q) rn.prepend(q = document.createElementNS('http://www.w3.org/2000/svg', 'title')); q.textContent = tip; } }
  };
  C.summary = function () {
    const c = st(), p = P(), here = keyOf(p.x, p.z), list = [];
    for (const k in c.b) { const q = progress(k), [bx, bz] = parse(k), cc = W.blockCentre(bx, bz); list.push(Object.assign(q, { here: k === here, bx, bz, dist: Math.round(Math.hypot(cc.x - p.x, cc.z - p.z) / 100) / 10 })); }
    if (!c.b[here]) { const q = progress(here), [bx, bz] = parse(here); list.push(Object.assign(q, { here: true, bx, bz, dist: 0 })); }
    list.sort((a, b) => (b.here - a.here) || (b.avg - a.avg));
    return { on: on(), here: progress(here), list, restored: list.filter(q => q.done).length, T, LAYERS };
  };
  C.markers = function () {};

  // ------------------------------------------------------------------ the tick
  C.tick = function (dt, paused) {
    if (!alive) return;
    hudT -= dt;
    if (hudT <= 0) { hudT = 0.5; C.hud(); off(); }
    const p = P(), here = keyOf(p.x, p.z);
    if (here !== cur) { if (!shown.has(here)) shown.set(here, target(here)); cur = here; }
    ease(dt);
    if (paused) return;
    scanT -= dt;
    if (scanT <= 0) { scanT = 2.5; scan(); }
    // the first time the story is on: say what happened to the colour
    const c = st();
    if (!c.intro && on() && G.storyOn && G.storyOn() && !(G.camp && G.camp.inIntro && G.camp.inIntro())) {
      c.intro = save().day; G.dirty();
      U.banner('🎨 The Static drained the colour', 'Hidden stashes colour the buildings, liberated stores (Tom Hearton\'s, groceries) the streets, missions the trees. The three little arcs over the map show how far this block is.', 'boro');
      c.v = 3;
    } else if (c.intro && c.v !== 3 && on() && G.storyOn && G.storyOn()) {   // a save from before 2026-12-29: say why the bars moved
      c.v = 3; G.dirty(); U.banner('🎨 New colours, same city', 'Stashes colour the buildings now, liberated stores the streets, missions the trees. Everything you did still counts.', 'boro');
    }
  };
  C.test = { scan, progress, target, stashes, worth, isFree, secretBlock, shown, checkDone };
  C.destroy = function () { alive = false; W.colorOff(false); };
  // start: every block we know about, straight to its level (no fade-in on load)
  st();
  { // the grid is pinned to where this save first started (the world is rebuilt around the current home, which can move)
    const c = st(), h = save().home || {};
    if (!c.origin || typeof c.origin.lat !== 'number') c.origin = { lat: h.lat || 0, lon: h.lon || 0 };
    const o = G.xz(c.origin); W.setBlockOrigin(o.x, o.z);
  }
  for (const k of Object.keys(st().b)) { const t = target(k); shown.set(k, t); const [bx, bz] = parse(k); W.setBlockColor(bx, bz, t); t.sent = 1; }
  cur = keyOf(P().x, P().z);
  if (!shown.has(cur)) { const t = target(cur); shown.set(cur, t); const [bx, bz] = parse(cur); W.setBlockColor(bx, bz, t); t.sent = 1; }
  W.skySat = (shown.get(cur) || [0, 0, 0, 0])[3];
  off();
  return C;
}

window.CFTColor = { attach };
})();
