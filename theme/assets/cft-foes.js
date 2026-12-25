/* City Fun Time: who comes out to play. Which figments you meet, when, in what size and colour (2026-12-25).
   The user: "Randomly finding them is not the best way to use them. I think they should come in different sizes and
   different colors, and enemy varieties should grow as the player accumulates levels. So at first there are only like 3
   enemy types but at level 200 or so you get all of them."

   - THE LADDER (D.FOES.ladder): three kinds at level 1, the last of 25 at level 200. Each entry becomes D.MONSTERS[k].lvl
     (tunable in Admin > Balance). Colours and sizes have their own levels in between, so something new comes every few levels.
   - THE INTRODUCTION: a kind you have reached but never met comes alone, plain and announced, with its weakness. One at a
     time, D.FOES.introGap seconds apart. Beat it once and it joins the ordinary mix (save.fun.met).
   - THE LOCAL CREW: each neighbourhood (a square of D.FOES.cell metres) has its own few kinds, different every day. The
     kind you met last shows up more until you have bonked it D.FOES.fresh times.
   - COLOURS AND SIZES (D.FOES.tints, D.FOES.bulks): each colour is always the same trait and weakness, on any figment. They
     start once you have bonked the plain one D.FOES.plain times: first learn it, then get surprised.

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
  // the few kinds that hang around here today: a weighted draw that comes out the same until midnight
  V.crew = function (pool, x, z) {
    const id = Math.floor(x / X.cell) + ':' + Math.floor(z / X.cell) + ':' + G.save.day + ':';
    return pool.map(k => [Math.pow(hash(id + k), 1 / Math.max(0.2, D.MONSTERS[k].w)), k]).sort((a, b) => b[0] - a[0]).slice(0, X.crew).map(a => a[1]);
  };
  V.plan = function (pool, night, x, z, guns) {
    const now = G.rt.t;
    if (!(V.intro && F.monsters.includes(V.intro)) && now - V.lastIntro > X.introGap) {
      const k = V.order().find(q => !V.met(q) && F.canSpawn(q, night, true) && (guns || !(D.MONSTERS[q].ranged || D.MONSTERS[q].fly)));
      if (k) return { kind: k, n: 1, o: {}, intro: true };
    }
    if (!pool.length) return null;
    const last = pool.filter(k => lvlOf(k) > 1 && bonked(k) < X.fresh).sort((a, b) => lvlOf(b) - lvlOf(a))[0];
    const kind = last && Math.random() < X.freshShare ? last : weighted(V.crew(pool, x, z), k => D.MONSTERS[k].w);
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
    const bulks = X.bulks.filter(b => b.lvl <= L && b.k <= (opt.max || 9));
    if (bulks.length && Math.random() < X.bulkShare) out.bulk = weighted(bulks, b => b.w).id;
    return out;
  };

  // ------------------------------------------------------------------ what a colour and a size do to one
  V.dress = function (def, o) {
    const t = TINT[o.tint], b = BULK[o.bulk], r = { def, hp: 1, atk: 1, xp: 1, size: 1 };
    if ('nightBorn' in o && !o.champ) r.size *= 0.94 + Math.random() * 0.12;   // no two exactly the same
    if (!t && !b) return r;
    const d = r.def = Object.assign({}, def);
    let coins = 1;
    for (const q of [t, b]) { if (!q) continue; r.hp *= q.hp || 1; r.atk *= q.atk || 1; r.xp *= q.xp || 1; coins *= q.coins || 1; d.speed *= q.speed || 1; }
    if (b) r.size *= b.k;
    d.coins = def.coins.map(c => c * coins);
    if (t && t.weak) { d.weak = Object.assign({}, def.weak); for (const k in t.weak) d.weak[k] = Math.max(0.3, Math.min(2.2, (d.weak[k] || 1) * t.weak[k])); }
    if (!o.def) d.n = [b && b.n0, t && t.n, def.n].filter(Boolean).join(' ');   // captains, guardians and rares keep their own names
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
  V.color = m => cols[m.tint] || null;
  for (const t of X.tints) cols[t.id] = new THREE.Color(t.col);
  V.onSpawn = function (m) {
    const t = TINT[m.tint];
    if (!t) return;
    W.tintFoe(m.obj, t.id, cols[t.id], t.k || 0.85);
    if (m.glow) { if (!glows[t.id]) { glows[t.id] = m.glow.material.clone(); glows[t.id].map = glowMap(); glows[t.id].color = cols[t.id]; } m.glow.material = glows[t.id]; }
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
  V.onKill = function (m) {
    if (!D.MONSTERS[m.kind] || !wild(m.kind)) return;
    const f = mem(), first = m.newbie || (!f.met[m.kind] && lvlOf(m.kind) > 1 && bonked(m.kind) <= 1);
    f.met[m.kind] = f.met[m.kind] || G.save.day || 1;
    if (m.tint) f.tints[m.tint] = (f.tints[m.tint] || 0) + 1;
    api.bumpTo('foekinds', V.order().filter(k => bonked(k) > 0).length);
    api.bumpTo('foetints', X.tints.filter(t => f.tints[t.id] > 1).length);
    if (!first || m.introFoe) return;
    if (V.intro === m) V.intro = null;
    V.lastIntro = G.rt.t;
    const xp = Math.round((m.xpv || m.def.xp) * X.introXp);
    G.addXp(xp, 'monster');
    U.banner('👾 Figured out: ' + m.def.n, '+' + Math.round(xp * G.xpMul()) + ' XP. ' + V.weakText(m.def) + '. It joins the usual crowd now (phone: Figments).', 'done');
    G.dirty();
  };

  // ------------------------------------------------------------------ what the rest of the game may use at your level
  V.megas = () => { const l = D.CAMPAIGN.MEGA.filter(m => !D.MONSTERS[m.kind] || !wild(m.kind) || lvlOf(m.kind) <= G.level()); return l.length ? l : D.CAMPAIGN.MEGA; };
  V.guardians = () => { const l = Object.keys(D.GUARDIANS).filter(k => lvlOf(k) <= G.level()), big = l.filter(k => D.MONSTERS[k].hp >= 5 || lvlOf(k) >= 50); return big.length >= 3 ? big : l; };
  V.unlocks = function (lv) {
    const out = V.order().filter(k => lvlOf(k) === lv && lv > 1).map(k => D.MONSTERS[k].e + ' new figment on the streets');
    for (const t of X.tints) if (t.lvl === lv) out.push(t.e + ' new colour: ' + t.n);
    for (const b of X.bulks) if (b.lvl === lv && lv > 1) out.push('📏 new size: ' + b.n0);
    return out;
  };
  V.view = function () {
    const L = G.level(), nx = V.next(), f = mem();
    return { level: L, next: nx && lvlOf(nx), all: V.order().length, got: V.order().filter(k => bonked(k) > 0).length,
      kinds: V.order().map(k => ({ k, e: D.MONSTERS[k].e, n: F.localName(k), lvl: lvlOf(k), open: lvlOf(k) <= L, met: V.met(k) && (lvlOf(k) <= L || bonked(k) > 0), isNext: k === nx, kills: bonked(k), night: !!D.MONSTERS[k].night, weak: V.weakText(D.MONSTERS[k]) })),
      tints: X.tints.map(t => Object.assign({ open: t.lvl <= L, seen: !!f.tints[t.id] }, t)), bulks: X.bulks.map(b => Object.assign({ open: b.lvl <= L }, b)) };
  };

  // ------------------------------------------------------------------ every frame: colours that move, models a little ahead of time
  let t0 = 0, preT = 0, glT = 0;
  V.tick = function (dt) {
    t0 += dt; preT -= dt; glT -= dt;
    if (cols.disco) cols.disco.setHSL(t0 * 0.35 % 1, 0.9, 0.58);
    if (cols.glitch && glT <= 0) { glT = Math.random() < 0.3 ? 0.06 : 0.5; cols.glitch.set(pick([0x00ffd5, 0xff00c8, 0x111827, 0xf5ff3d])); }
    if (preT <= 0) { preT = 4; const L = G.level(); for (const k of V.order()) if (lvlOf(k) <= L + 2) W.needMonster(k); }
  };
  V.destroy = function () { for (const k in glows) glows[k].dispose(); if (glowTex) glowTex.dispose(); };
  V.TINT = TINT; V.BULK = BULK;
  return V;
}

window.CFTFoes = { attach };
})();
