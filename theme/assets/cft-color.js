/* City Fun Time: colour blocks (2026-11-21). The user: "There needs to be a progression in the game. Separate any map into squares
   of 2 by 2 km. Inside each block everything starts off as grayscale. As you unlock grocery stores, metros, any other shops,
   the world becomes colourful. If all buildings are liberated they are full of colour. If all secret packages are found, the
   road and trees get colour... brainstorm, write out how it should work, implement it." The plan: docs/colour-blocks.md.

   The story: the Static drained the colour out of the city. Every 2 km block (your home in the middle of the first one) has
   three layers that come back separately, each with its own job:
     🏠 Buildings (walls, roofs)      liberate places: outposts (Tom Hearton's, groceries) and metro stations, points / libTarget;
                                      shops you walk into (E) are only the last shopShare (20%) of it.
     🛣️ Streets (roads, pavements,    find the secret stashes in the block's tight gaps. Found / secretTarget.
        plazas, furniture, decor)
     🌳 Nature (trees, bushes, grass,  bonk figments inside the block (the Static thins out). Bonked / killTarget.
        parks, water, sand)
   Liberation is the key (2026-12-28, the user, 67% with one shop liberated: "it might make the player feel like liberation is not
   necessary"): streets and nature never show more than the GATE, which opens with the share of places freed: from gateHome (50%)
   in the block you started in, from gateAway (15%) everywhere else. What is earned above it is kept and comes out when a place is
   freed. So nothing freed = 40% at most at home, 17% elsewhere. Missions add no colour themselves.
   The sky is the average of the three in the block you stand in. All three full = BLOCK RESTORED (cash, XP, a banner).
   People, figments, you, moving cars, signs, pickups and lights always keep their colour. Every freed place, found stash and
   filled layer sends a ring of colour running out over the city (W.colorWave).

   const C = CFTColor.attach(G, api)   by cft-game.js after G.aim (G.color = C). api: {bump}
   C.tick(dt, paused) · C.visit(place) · C.onKill(m) · C.freed(place, how) · C.secret(spot) · C.block(x, z) -> progress ·
   C.summary() (the phone app) · C.hud() · C.apply() · C.destroy()
   World: W.setBlockColor, W.blockOf, W.colorWave, W.colorOff, W.skySat (cft-world.js "colour blocks").
   State: save.color {origin: {lat, lon} (the grid's centre), b: {key: {lib: {placeId: weight}, kills, done, tf, ts (points of places to free / of shops seen here), locked}}, v: 2, visited: {placeId: day}, intro}. Setting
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
  const LAYERS = [['lib', '🏠', 'Buildings'], ['sec', '🛣️', 'Streets'], ['kill', '🌳', 'Nature']];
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
  function blk(key) { const c = st(); return c.b[key] || (c.b[key] = { lib: {}, kills: 0, done: 0 }); }
  const on = () => save().settings.colour !== false && !(G.life && G.life.quiet());   // once it is quiet for good, everything has its colour (cft-life.js)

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
  // levels 0..1 per layer for one block; `need` = what is left, for the HUD and the phone
  function progress(key) {
    const b = blk(key), found = secretsFound()[key] || 0;
    const seen = st().visited; let free = 0, shops = 0;
    for (const id in b.lib) if (seen[id]) shops += b.lib[id]; else free += b.lib[id];
    // a block with fewer places than the target needs all of them; with nothing to liberate the shops are the key; not seen yet: the targets
    const freeT = b.tf == null ? T.libTarget : Math.min(T.libTarget, b.tf), shopT = b.ts == null ? T.shopTarget : Math.min(T.shopTarget, b.ts);
    const fr = freeT > 0 ? Math.min(1, free / freeT) : null, sh = shopT > 0 ? Math.min(1, shops / shopT) : null, share = fr != null ? fr : sh || 0;
    const base = key === '0_0' ? T.gateHome : T.gateAway, gate = b.done ? 1 : base + (1 - base) * share;
    const raw = [fr == null ? sh || 0 : sh == null ? fr : (1 - T.shopShare) * fr + T.shopShare * sh, Math.min(1, found / Math.max(1, T.secretTarget)), Math.min(1, (b.kills || 0) / Math.max(1, T.killTarget))];
    const lv = b.done ? [1, 1, 1] : [raw[0], Math.min(raw[1], gate), Math.min(raw[2], gate)];   // restored stays restored
    const avg = (lv[0] + lv[1] + lv[2]) / 3;
    return { key, lv, raw, gate, held: raw.map((v, i) => Math.max(0, v - lv[i])), avg, lib: free + shops, free, freeT, shops, shopT, found, kills: b.kills || 0, done: !!b.done,
      need: [Math.max(0, Math.ceil((freeT - free) / Math.max(1, T.wOutpost))), Math.max(0, T.secretTarget - found), Math.max(0, T.killTarget - (b.kills || 0))] };
  }
  C.block = (x, z) => progress(keyOf(x == null ? P().x : x, z == null ? P().z : z));
  C.progress = progress;
  const floorSat = v => T.minSat + (1 - T.minSat) * v;
  function target(key) { if (G.camp && G.camp.inIntro && G.camp.inIntro()) return [1, 1, 1, 1];   // the opening dream is in full colour (2026-12-24)
    const p = progress(key); return [floorSat(p.lv[0]), floorSat(p.lv[1]), floorSat(p.lv[2]), floorSat(p.avg)]; }

  // scan the places that are loaded: totals per block, freed ones into the save (so they count after they unload too)
  function scan() {
    const c = st(), tf = {}, ts = {};
    for (const pl of G.allPlaces()) {
      const w = worth(pl);
      if (!w) continue;
      const k = keyOf(pl.pin.x, pl.pin.z);
      const q = OUTPOST(pl.kind) || pl.kind === 'metro' ? tf : ts; q[k] = (q[k] || 0) + w; if (tf[k] == null) tf[k] = 0; if (ts[k] == null) ts[k] = 0;
      if (isFree(pl)) { const b = blk(k); if (b.lib[pl.id] == null) { b.lib[pl.id] = w; G.dirty(); } }
    }
    for (const k in tf) { const b = blk(k); if (b.tf == null || tf[k] > b.tf) b.tf = tf[k]; if (b.ts == null || ts[k] > b.ts) b.ts = ts[k]; delete b.tot; }
    for (const k in c.b) checkDone(k);
  }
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
        U.banner(L[1] + ' ' + L[2] + ' in full colour!', i === 0 ? 'You liberated what this block needed.' : i === 1 ? 'You found the stashes: the streets are back.' : 'The Static thinned out: the trees and parks are back.', 'done');
        W.colorWave(P().x, P().z, { max: 420, life: 3.4 });
        api.bump('colourwaves');
      } else if (Math.floor(before[i] * 4) < Math.floor(after[i] * 4) && after[i] < 1) {
        U.feed(LAYERS[i][1], LAYERS[i][2] + ': ' + Math.round(after[i] * 100) + '% colour in this block');
      }
    }
  }
  function withNews(key, fn) {
    const a = progress(key); fn(); const q = progress(key); layerNews(key, a.lv, q.lv); checkDone(key); C.apply(true);
    // earned, but the Static holds it: say what opens the lock (a banner the first time ever, then one line per block and per freed place)
    const b = blk(key), at = Math.round(q.gate * 100);
    if (on() && !b.done && b.locked !== at && [1, 2].some(i => q.held[i] > 0.005 && q.raw[i] > a.raw[i])) {
      b.locked = at; const c = st(), what = 'Liberate a Tom Hearton\'s, a grocery or a metro station in this block: the colour you earned is waiting behind it.';
      if (!c.lockTold) { c.lockTold = save().day; U.banner('🔒 The Static holds on at ' + at + '%', what, 'boro'); } else U.feed('🔒', 'The Static holds the rest: liberate a place in this block');
    }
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
    const up = Math.round(withNews(k, () => { const w = worth(pl) || (how === 'metro' ? T.wMetro : T.wOutpost); blk(k).lib[pl.id] = w; }) * 100);
    if (on()) { W.colorWave(pl.pin.x, pl.pin.z, { max: 220, life: 3 }); api.bump('colourwaves'); }
    U.feed('🎨', up > 0 ? 'Liberated: +' + up + '% colour in this block' : 'Colour is coming back to the buildings here');
  };
  C.secret = function (sp) {   // a stash opened (cft-camp)
    if (!alive || !sp) return;
    const k = keyOf(sp.x, sp.z);
    withNews(k, () => {});
    if (on()) { W.colorWave(sp.x, sp.z, { max: 120, life: 2.4 }); api.bump('colourwaves'); }
  };
  C.onKill = function (m) {   // a figment popped (cft-fun hitMonster)
    if (!alive || !m || m.introFoe) return;
    const k = keyOf(m.x, m.z);
    withNews(k, () => { const b = blk(k); b.kills = (b.kills || 0) + (m.def && (m.def.boss || m.def.rare) ? 3 : m.guard ? 5 : m.champ ? 2 : 1); });
  };

  // ------------------------------------------------------------------ the world: levels into the texture, the sky
  C.apply = function (now) {   // now = jump straight to the levels (no easing), e.g. after the setting changed
    W.colorOff(!on());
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
    const txt = p.done ? '🌈 Block restored' : (p.held[1] > 0.005 || p.held[2] > 0.005 ? '🔒 ' : '🎨 ') + Math.round(p.avg * 100) + '% colour';
    const t = el.querySelector('[data-colourtext]'); if (t && t.textContent !== txt) t.textContent = txt;
    // colour went up: the chip pulses once (2026-12-15), so progress feels like a reward
    const pct = Math.round(p.avg * 100), was = el._pct;
    el._pct = pct;
    if (was != null && pct > was) { el.classList.remove('gain'); void el.offsetWidth; el.classList.add('gain'); clearTimeout(el._gt); el._gt = setTimeout(() => el.classList.remove('gain'), 700); }
    el.classList.toggle('done', !!p.done);
    const bars = el.querySelectorAll('[data-cbar]');
    bars.forEach((b, i) => { const w = String(Math.round(p.lv[i] * 100) / 100); if (b.style.getPropertyValue('--p') !== w) b.style.setProperty('--p', w); });   // transform, not width (2026-12-15)
    const tip = '2 km block: 🏠 buildings ' + Math.round(p.lv[0] * 100) + '% (liberate ' + p.need[0] + ' more places) · 🛣️ streets ' + Math.round(p.lv[1] * 100) + '% (' + p.need[1] + ' more secrets) · 🌳 nature ' + Math.round(p.lv[2] * 100) + '% (' + p.need[2] + ' more figments)' + (p.held[1] > 0.005 || p.held[2] > 0.005 ? ' · 🔒 earned colour is waiting: liberate places to set it free' : '');
    if (el.title !== tip) el.title = tip;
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
    if (hudT <= 0) { hudT = 0.5; C.hud(); }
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
      U.banner('🎨 The Static drained the colour', 'Liberate places (Tom Hearton\'s, groceries, metros) to bring it back, block by block. Stashes colour the streets, figments the trees, but only as far as the places you freed let them. The 🎨 chip shows how far you are.', 'boro');
      c.v = 2;
    } else if (c.intro && c.v !== 2 && on() && G.storyOn && G.storyOn()) {   // a save from before 2026-12-28: say why the number went down
      c.v = 2; G.dirty(); U.banner('🎨 Liberation is the key now', 'Your colour here may have dropped: nothing you did is lost. Liberate places in this block and it comes rushing back.', 'boro');
    }
  };
  C.test = { scan, progress, target, worth, isFree, secretBlock, shown, checkDone };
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
  W.colorOff(!on());
  return C;
}

window.CFTColor = { attach };
})();
