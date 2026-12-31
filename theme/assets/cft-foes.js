/* City Fun Time: who comes out to play. Which figments you meet, when, in what size and colour (2026-12-25).
   The user: "Randomly finding them is not the best way to use them. I think they should come in different sizes and
   different colors, and enemy varieties should grow as the player accumulates levels. So at first there are only like 3
   enemy types but at level 200 or so you get all of them."

   - THE LADDER (D.FOES.ladder): three kinds at level 1, 25 at level 200, then one every ten levels up to 400 (2026-12-31,
     cft-foes-mid.js and the file after it; nothing here counts on how many there are). Each entry becomes D.MONSTERS[k].lvl
     (tunable in Admin > Balance). Colours and sizes have their own levels in between, so something new comes every few levels.
     Above 200 the kinds that moved in lately show up more (D.FOES.late).
   - THE INTRODUCTION: a kind you have reached but never met comes alone, plain and announced, with its weakness. One at a
     time, D.FOES.introGap seconds apart. Beat it once and it joins the ordinary mix (save.fun.met).
   - THE LOCAL CREW: each neighbourhood (a square of D.FOES.cell metres) has its own few kinds, different every day. The
     kind you met last shows up more until you have bonked it D.FOES.fresh times.
   - COLOURS AND SIZES (D.FOES.tints, D.FOES.bulks): each colour is always the same trait and weakness, on any figment. They
     start once you have bonked the plain one D.FOES.plain times: first learn it, then get surprised.

   - LATE SURPRISES: a Nesting one (bulks[].split) has two small ones inside; from D.FOES.twoTone.lvl some wear two colours.
   - THEIR OWN WAY (D.MONSTERS[k].gait and .voice, explained in cft-foes-mid.js): V.stride walks it, V.sway leans it, V.voice.

   const V = CFTFoes.attach(G, api)   by cft-game.js right after cft-fun (G.foes = V). api: {bump, bumpTo}
   V.known(kind) · V.order() · V.next() · V.plan(pool, night, x, z, guns) -> {kind, n, o, intro} · V.roll(kind, o) -> {tint, bulk} ·
   V.dress(def, o) -> {def, hp, atk, xp, size} (cft-fun spawnMonster) · V.onSpawn(m) · V.onKill(m) · V.unlocks(level) · V.megas() ·
   V.guardians() · V.view() (the phone) · V.tick(dt) · V.destroy(). Tests: tools/live/foestest.js (--foes). */
(function () {
'use strict';

function attach(G, api) {
  const D = G.D, W = G.W, U = G.ui, THREE = W.THREE, X = D.FOES, F = G.fun;
  const V = { lastIntro: -999, intro: null };
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const TINT = Object.fromEntries(X.tints.map(t => [t.id, t])), BULK = Object.fromEntries(X.bulks.map(b => [b.id, b]));
  const bonked = k => (G.save.counters || {})['bonk_' + k] || 0;
  const wild = k => D.MONSTERS[k].w > 0 && !D.MONSTERS[k].boss;
  const lvlOf = k => D.MONSTERS[k].lvl || 1;
  V.order = () => Object.keys(D.MONSTERS).filter(wild).sort((a, b) => lvlOf(a) - lvlOf(b));

  function mem() {
    const s = G.save; if (!s.fun || typeof s.fun !== 'object') s.fun = {};
    const f = s.fun;
    if (!f.met || typeof f.met !== 'object') f.met = {};
    if (!f.tints || typeof f.tints !== 'object') f.tints = {};
    return f;
  }
  V.met = k => lvlOf(k) <= 1 || !!mem().met[k] || bonked(k) > 0;   // the starters need no introduction
  V.known = k => lvlOf(k) <= G.level() && V.met(k);
  V.next = () => { const L = G.level(); return V.order().find(k => lvlOf(k) > L) || null; };

  // ------------------------------------------------------------------ who comes next
  const hash = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
  function weighted(list, w) { let t = 0; for (const a of list) t += w(a); let r = Math.random() * t; for (const a of list) { r -= w(a); if (r < 0) return a; } return list[list.length - 1]; }
  // how often a kind comes: its own w; above level 200 the ones that moved in lately count at least late.w
  const weight = k => { const w = D.MONSTERS[k].w, L = G.level(), T = X.late; return T && L > T.from && lvlOf(k) >= L - T.near ? Math.max(w, T.w) : w; };
  V.weight = weight;
  // the few kinds that hang around here today: a weighted draw that comes out the same until midnight
  V.crew = function (pool, x, z) {
    const id = Math.floor(x / X.cell) + ':' + Math.floor(z / X.cell) + ':' + G.save.day + ':';
    return pool.map(k => [Math.pow(hash(id + k), 1 / Math.max(0.2, weight(k))), k]).sort((a, b) => b[0] - a[0]).slice(0, X.crew).map(a => a[1]);
  };
  V.plan = function (pool, night, x, z, guns) {
    const now = G.rt.t;
    if (!(V.intro && F.monsters.includes(V.intro)) && now - V.lastIntro > X.introGap) {
      const k = V.order().find(q => !V.met(q) && F.canSpawn(q, night, true) && (guns || !(D.MONSTERS[q].ranged || D.MONSTERS[q].fly)));
      if (k) return { kind: k, n: 1, o: {}, intro: true };
    }
    if (!pool.length) return null;
    const last = pool.filter(k => lvlOf(k) > 1 && bonked(k) < X.fresh).sort((a, b) => lvlOf(b) - lvlOf(a))[0];
    const kind = last && Math.random() < X.freshShare ? last : weighted(V.crew(pool, x, z), weight);
    const o = V.roll(kind), b = BULK[o.bulk];
    return { kind, n: b && b.n || 1, o };
  };
  // a colour and a size for this one; opt.max = the biggest size allowed, opt.any = ignore levels (the dream)
  V.roll = function (kind, opt) {
    opt = opt || {};
    const L = opt.any ? 1e9 : G.level(), out = {};
    if (!opt.any && bonked(kind) < X.plain) return out;
    const tints = X.tints.filter(t => t.lvl <= L), seen = mem().tints;
    const fresh = opt.any ? null : tints.find(t => !seen[t.id]);
    if (fresh && Math.random() < 0.5) out.tint = fresh.id;
    else if (tints.length && Math.random() < Math.min(X.tintMax, X.tintBase + X.tintStep * tints.length)) out.tint = weighted(tints, t => t.w).id;
    if (out.tint && X.twoTone && X.twoTone.lvl <= L && Math.random() < X.twoTone.share) { const q = partner(out.tint, tints); if (q) out.tint2 = q; }
    const bulks = X.bulks.filter(b => b.lvl <= L && b.k <= (opt.max || 9));
    if (bulks.length && Math.random() < X.bulkShare) out.bulk = weighted(bulks, b => b.w).id;
    return out;
  };

  // today's second colour for a colour: the same all day, so only a few pairs are ever painted
  function partner(id, tints) { const l = tints.filter(t => t.id !== id); return l.length ? l[Math.floor(hash(id + ':two:' + G.save.day) * l.length)].id : null; }

  // ------------------------------------------------------------------ what a colour and a size do to one
  V.dress = function (def, o) {
    const t = TINT[o.tint], t2 = t && TINT[o.tint2], b = BULK[o.bulk], r = { def, hp: 1, atk: 1, xp: 1, size: 1 };
    if ('nightBorn' in o && !o.champ) r.size *= 0.94 + Math.random() * 0.12;   // no two exactly the same
    if (!t && !b) return r;
    const d = r.def = Object.assign({}, def);
    let coins = 1;
    for (const q of [t, t2, b]) { if (!q) continue; r.hp *= q.hp || 1; r.atk *= q.atk || 1; r.xp *= q.xp || 1; coins *= q.coins || 1; d.speed *= q.speed || 1; }
    if (b) r.size *= b.k;
    d.coins = def.coins.map(c => c * coins);
    d.speed = Math.min(d.speed, D.WALK.run * 0.75);   // two fast colours on a fast one: you can still outrun it
    for (const q of [t, t2]) if (q && q.weak) { d.weak = Object.assign({}, d.weak); for (const k in q.weak) d.weak[k] = Math.max(0.3, Math.min(2.2, (d.weak[k] || 1) * q.weak[k])); }
    if (!o.def) d.n = [b && b.n0, t && t.n, t2 && t2.n, def.n].filter(Boolean).join(' ');   // captains, guardians and rares keep their own names
    return r;
  };
  const cols = {}, glows = {};
  let glowTex = null;   // the pool of light under it, white, so it takes the colour (the ordinary one is red)
  function glowMap() {
    if (glowTex) return glowTex;
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.45, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return (glowTex = new THREE.CanvasTexture(c));
  }
  V.color = m => cols[m.tint2 ? m.tint + '+' + m.tint2 : m.tint] || null;
  const pairs = {};   // 'a+b' -> its colour runs from one to the other and back (V.tick)
  function pairCol(a, b) { const id = a + '+' + b; if (!cols[id]) { cols[id] = cols[a].clone(); pairs[id] = [cols[a], cols[b]]; } return id; }
  for (const t of X.tints) cols[t.id] = new THREE.Color(t.col);
  V.onSpawn = function (m) {
    const t = TINT[m.tint];
    if (!t) return;
    const id = TINT[m.tint2] ? pairCol(t.id, m.tint2) : t.id;
    W.tintFoe(m.obj, id, cols[id], t.k || 0.85);
    if (m.glow) { if (!glows[id]) { glows[id] = m.glow.material.clone(); glows[id].map = glowMap(); glows[id].color = cols[id]; } m.glow.material = glows[id]; }
    const f = mem();
    if (!f.tints[t.id] && !m.introFoe && G.level() >= t.lvl) { f.tints[t.id] = 1; U.feed(t.e, 'New colour: ' + t.n + '. ' + t.d); G.dirty(); }
  };
  // "Weak to 🌩️ Lightning and 💧 Water" (the two best ones)
  V.weakText = function (def) {
    const l = D.DMG_TYPES.filter(t => (def.weak[t[0]] || 1) >= 1.2).sort((a, b) => def.weak[b[0]] - def.weak[a[0]]).slice(0, 2);
    return l.length ? 'Weak to ' + l.map(t => t[1] + ' ' + t[2].toLowerCase()).join(' and ') : 'No special weakness';
  };
  V.introduce = function (m) {
    V.intro = m; V.lastIntro = G.rt.t; m.newbie = true;
    U.banner(m.def.e + ' New in town: ' + m.def.n, V.weakText(m.def) + '. It came to introduce itself. Loudly.', 'fail');
    if (W.guide) W.guide(m.x, m.z, { hue: 0.8, max: D.TUNE.aim.guideMax });
  };
  // a Nesting one: two small ones climb out, the same kind and colour
  function unpack(m) {
    const s = (BULK[m.bulk] || {}).split;
    if (!s || m.introFoe) return;
    W.pop(m.x, m.obj.position.y + 2.6, m.z, 'SOMEBODY IS INSIDE!', '#ffc21f', 1.2);
    for (let i = 0; i < s.n; i++) {
      const a = m.obj.rotation.y + (i + 0.5) / s.n * 6.283, q = F.spawnMonster(m.kind, m.x + Math.cos(a) * 1.3, m.z + Math.sin(a) * 1.3, { bulk: s.bulk, tint: m.tint, tint2: m.tint2, lvl: m.lvl, nightBorn: m.nightBorn, event: m.event, stun: 0.6 });
      if (q) { q.kx = Math.cos(a) * 7; q.kz = Math.sin(a) * 7; q.mad = m.mad; }
    }
  }
  V.onKill = function (m) {
    V.voice(m, 'out');
    if (!D.MONSTERS[m.kind] || !wild(m.kind)) return;
    const f = mem(), first = m.newbie || (!f.met[m.kind] && lvlOf(m.kind) > 1 && bonked(m.kind) <= 1);
    f.met[m.kind] = f.met[m.kind] || G.save.day || 1;
    for (const t of [m.tint, m.tint2]) if (t) f.tints[t] = (f.tints[t] || 0) + 1;
    unpack(m);
    api.bumpMax('foekinds', V.order().filter(k => bonked(k) > 0).length);
    api.bumpMax('foetints', X.tints.filter(t => f.tints[t.id] > 1).length);
    if (!first || m.introFoe) return;
    if (V.intro === m) V.intro = null;
    V.lastIntro = G.rt.t;
    const xp = Math.round((m.xpv || m.def.xp) * X.introXp);
    const got = G.addXp(xp, 'monster');
    U.banner('👾 Figured out: ' + m.def.n, '+' + got + ' XP. ' + V.weakText(m.def) + '. It joins the usual crowd now (phone: Figments).', 'done');
    G.dirty();
  };

  // ------------------------------------------------------------------ what the rest of the game may use at your level
  V.megas = () => { const l = D.CAMPAIGN.MEGA.filter(m => !D.MONSTERS[m.kind] || !wild(m.kind) || lvlOf(m.kind) <= G.level()); return l.length ? l : D.CAMPAIGN.MEGA; };
  V.guardians = () => { const l = Object.keys(D.GUARDIANS).filter(k => lvlOf(k) <= G.level()), big = l.filter(k => D.MONSTERS[k].hp >= 5 || lvlOf(k) >= 50); return big.length >= 3 ? big : l; };
  V.unlocks = function (lv) {
    const out = V.order().filter(k => lvlOf(k) === lv && lv > 1).map(k => D.MONSTERS[k].e + ' new figment on the streets');
    for (const t of X.tints) if (t.lvl === lv) out.push(t.e + ' new colour: ' + t.n);
    for (const b of X.bulks) if (b.lvl === lv && lv > 1) out.push('📏 new size: ' + b.n0);
    if (X.twoTone && X.twoTone.lvl === lv) out.push('🎨 new trick: figments in two colours at once');
    return out;
  };
  V.view = function () {
    const L = G.level(), nx = V.next(), f = mem();
    return { level: L, next: nx && lvlOf(nx), all: V.order().length, got: V.order().filter(k => bonked(k) > 0).length,
      kinds: V.order().map(k => ({ k, e: D.MONSTERS[k].e, n: F.localName(k), lvl: lvlOf(k), open: lvlOf(k) <= L, met: V.met(k) && (lvlOf(k) <= L || bonked(k) > 0), isNext: k === nx, kills: bonked(k), night: !!D.MONSTERS[k].night, weak: V.weakText(D.MONSTERS[k]) })),
      tints: X.tints.map(t => Object.assign({ open: t.lvl <= L, seen: !!f.tints[t.id] }, t)), bulks: X.bulks.map(b => Object.assign({ open: b.lvl <= L }, b)).concat(X.twoTone ? [{ id: 'two', n0: 'Two colours at once', lvl: X.twoTone.lvl, open: X.twoTone.lvl <= L }] : []).sort((a, b) => a.lvl - b.lvl) };
  };

  // ------------------------------------------------------------------ their own way of moving and their own voice (cft-foes-mid.js)
  // the step it takes towards you instead of a straight walk; returns the speed for its animation
  V.stride = function (m, d, dt, sp, walk) {
    const g = m.def.gait, p = W.player.pos, t = G.rt.t + (m.born || 0) * 1.7, dx = (p.x - m.x) / (d || 1), dz = (p.z - m.z) / (d || 1), far = Math.min(1, Math.max(0, (d - m.r - 1.5) / 5));
    let a = 0, side = 0;
    if (g.pulse) sp *= 1 + g.pulse[1] * Math.sin(t * g.pulse[0] * 6.283) * 1.1;
    if (g.orbit) a = g.orbit * Math.PI / 180 * far * (Math.sin((m.born || 0) * 5.1) > 0 ? 1 : -1);
    if (g.weave) side = Math.cos(t * g.weave[1] * 6.283) * g.weave[0] * g.weave[1] * 6.283 * 0.5 * far;
    if (g.shy) { const f = W.player.face, look = -Math.sin(f) * -dx + -Math.cos(f) * -dz; m.seen = look > 0.45 && d < 30; sp *= m.seen ? g.shy : g.bold || 1; }   // you face it: it stands there like a thing
    sp = Math.max(0.05, Math.min(sp, D.WALK.run * 0.85));
    const c = Math.cos(a), s = Math.sin(a), ux = dx * c - dz * s, uz = dx * s + dz * c, vx = ux * sp - uz * side, vz = uz * sp + ux * side, v = Math.hypot(vx, vz) || 1;
    m.swing = side; walk(m, m.x + vx / v * 6, m.z + vz / v * 6, Math.min(v, D.WALK.run * 0.85), dt, m.r);
    return sp;
  };
  // the body over its feet: lean, bob, spin (after the model's own animation; hits and finishers have the body first)
  V.sway = function (m, dt, sp) {
    const g = m.def.gait, u = m.obj.userData, b = u.body, k = Math.min(1, sp / 2.5);
    if (!b || u.hurt > 0 || u.hop) return;
    if (u.gy == null) { u.gy = b.position.y; u.gr = b.rotation.y; u.spun = 0; }
    const t = G.rt.t + (m.born || 0) * 1.7, act = m.mv || m.wind > 0;
    if (g.bob) b.position.y = u.gy + g.bob[0] * (1 + Math.sin(t * g.bob[1] * 6.283)) / 2 * (m.def.fly ? 1 : k);
    if (g.lean) { const w = g.weave ? -Math.cos(t * g.weave[1] * 6.283) : g.orbit ? -(Math.sin((m.born || 0) * 5.1) > 0 ? 1 : -1) : Math.sin(t * 4); b.rotation.z += ((act ? 0 : w * g.lean * k) - b.rotation.z) * Math.min(1, dt * 6); }
    if (g.turn || g.yaw) {
      if (g.turn && !act && k > 0.1) u.spun += g.turn * dt;
      else u.spun += Math.atan2(Math.sin(-u.spun), Math.cos(-u.spun)) * Math.min(1, dt * 8);   // face you to fight
      b.rotation.y = u.gr + u.spun + (g.yaw && !act ? g.yaw * Math.PI / 180 * k : 0);
    }
  };
  let hush = 0;
  V.voice = function (m, what) {
    const l = m.def.voice && m.def.voice[what], y = G.chaos && G.chaos.synth, p = W.player.pos, d = Math.hypot(m.x - p.x, m.z - p.z);
    if (!l || !y || d > 26 || G.save.settings.sound === false || (what === 'say' && G.rt.t < hush)) return;
    hush = G.rt.t + 1.2;
    const k = Math.max(0.15, 1 - d / 28) * 1.3, pitch = 1.25 - 0.25 * Math.min(2, m.obj.userData.size || 1);   // small ones squeak, big ones rumble
    let at = 0;
    for (const s of l) { const n = s[0] === 'n'; setTimeout(() => { if (dead) return; if (n) y.noise(s[1], s[2] * k, s[3], s[4]); else y.chirp(s[0] * pitch, s[1] * pitch, s[2], s[3], s[4] * k); }, at * 1000); at += (n ? s[1] : s[2]) * 0.85; }
  };
  let dead = false;
  for (const a of D.RPG.ACH) if (a.all) a.c = a.all === 'tints' ? X.tints.length : V.order().length;   // "every kind": however many there are

  // ------------------------------------------------------------------ every frame: colours that move, models a little ahead of time
  let t0 = 0, preT = 0, glT = 0;
  V.tick = function (dt) {
    t0 += dt; preT -= dt; glT -= dt;
    if (cols.disco) cols.disco.setHSL(t0 * 0.35 % 1, 0.9, 0.58);
    if (cols.neon) { const q = 0.5 + 0.5 * Math.sin(t0 * 5); cols.neon.setRGB(0.55 + 0.35 * q, 1, 0.04 * q); }
    if (cols.cosmic) cols.cosmic.setHSL(0.68 + 0.1 * Math.sin(t0 * 0.9), 0.95, 0.5 + 0.1 * Math.sin(t0 * 2.3));
    for (const id in pairs) cols[id].copy(pairs[id][0]).lerp(pairs[id][1], Math.max(0, Math.min(1, 0.5 + 0.9 * Math.sin(t0 * 1.6))));
    if (cols.glitch && glT <= 0) { glT = Math.random() < 0.3 ? 0.06 : 0.5; cols.glitch.set(pick([0x00ffd5, 0xff00c8, 0x111827, 0xf5ff3d])); }
    if (preT <= 0) { preT = 4; const L = G.level(); for (const k of V.order()) if (lvlOf(k) <= L + 2) W.needMonster(k); }
  };
  V.destroy = function () { dead = true; for (const k in glows) glows[k].dispose(); if (glowTex) glowTex.dispose(); };
  V.TINT = TINT; V.BULK = BULK;
  return V;
}

window.CFTFoes = { attach };
})();
