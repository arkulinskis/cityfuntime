/* City Fun Time: baby minions (2026-12-18). The user: "Add 3d characters from the littleheroapp, randomly generated. They
   appear and follow you and fight for you as immortals. To make them appear you need to have a relationship with someone
   and get to a certain level, then the option that is usually gray (make babies) appears. You can only make one baby
   with a love interest. You can have up to 3 baby minions follow you. They should look about half the size of the main
   character in height."
   - WHO: Little Hero App children (its own 3D engine and hero kit), baked at random into theme/assets/babies.glb by
     tools/babies/bake.mjs: ten of them, each six rigid parts (body, head, arms, legs) with vertex colours = six draw
     calls a baby. A baby keeps its look (save: variant index v). Half your height (W.charH(1.75) / 2).
   - HOW: a sweetheart's menu (cft-fun sweetMenu) always lists "👶 Make a baby"; it is grey until their love reaches
     LOVE_NEED, and grey for good once you have had a baby together (one per sweetheart: c.baby).
   - WHAT THEY DO: up to MAX_FOLLOW babies walk with you in a little V behind you; any figment near you gets toddled at
     and bonked (F.hitMonster, damage grows with your level, so they stay useful), flyers get a jump-punch. They never
     take damage and never die. In a car they wait (hidden) and pop back out beside you. Who walks with you: phone ->
     Street life -> Baby squad.
   const Bb = CFTBabies.attach(G, api)   by cft-game.js after G.fun (G.babies = Bb). api: {bump}
   Bb.tick(dt, paused) · Bb.make(crush) · Bb.canMake(crush) · Bb.list() · Bb.toggle(id) · Bb.destroy()
   State: save.fun.babies [{id, name, v, from, fromName, born, follow}]. Counter: babies. */
(function () {
'use strict';
const LOVE_NEED = 80, MAX_FOLLOW = 3;
const NAMES = ['Pip', 'Bean', 'Nugget', 'Mochi', 'Tater Tot', 'Bubbles', 'Peanut', 'Biscuit', 'Waffles', 'Noodle', 'Sprout', 'Pickle', 'Dumpling', 'Pudding', 'Taco', 'Gizmo', 'Jellybean', 'Meatball', 'Turbo', 'Button'];
const WORDS = ['BABY BONK!', 'GOO GOO POW!', 'WAAAH!', 'TINY FIST!', 'NAP TIME!', 'MINE!', 'DADA SMASH!', 'BOOP!', 'NO NO NO!', 'YEET!'];
const CHATTER = ['Goo goo!', 'Ga!', 'Hehehe!', 'Bad figment!', 'Snack?', 'Up! Up!', '*happy screech*', 'Bonk bonk!', 'Wheee!'];

function attach(G, api) {
  const D = G.D, W = G.W, U = G.ui, THREE = W.THREE;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const P = () => W.player.pos;
  const Bb = { live: [] };
  let alive = true, src = null, loading = false, waiters = [], chatT = 6, refreshT = 0;
  const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 });
  const LOW = !W.renderer.shadowMap.enabled;

  function babies() {
    const s = G.save;
    if (!s.fun || typeof s.fun !== 'object') s.fun = {};
    if (!Array.isArray(s.fun.babies)) s.fun.babies = [];
    return s.fun.babies;
  }
  Bb.list = babies;

  // ---- the models (loaded the first time a baby is needed)
  function load(cb) {
    if (src) { cb(src); return; }
    waiters.push(cb);
    if (loading) return;
    loading = true;
    new THREE.GLTFLoader().load('_/theme/babies.glb?v=1', gl => {
      src = gl.scene.children.filter(n => /^baby_/.test(n.name));
      for (const n of src) n.traverse(o => { if (o.isMesh) { o.material = MAT; o.castShadow = !LOW; o.frustumCulled = false; } });
      if (!alive) return;
      const w = waiters.splice(0); for (const f of w) f(src);
    }, undefined, e => { loading = false; waiters = []; console.warn('[cft] babies.glb', e); });
  }
  const PARTS = ['body', 'head', 'armL', 'armR', 'legL', 'legR'];
  function makeObj(b, models) {
    const base = models[(b.v || 0) % models.length], inner = base.clone(true), g = new THREE.Group(), parts = {};
    for (const c of inner.children) { const k = PARTS.find(p => c.name === p || c.name.startsWith(p + '_')); if (k && !parts[k]) parts[k] = c; }
    for (const k of PARTS) if (parts[k]) parts[k].userData.r0 = parts[k].rotation.clone();
    inner.rotation.y = Math.PI;   // the Little Hero App's children face +z; everyone here faces -z
    const holder = new THREE.Group(); holder.add(inner);
    holder.scale.setScalar(W.charH(1.75) * 0.5);   // half your height
    g.add(holder);
    const tag = W.label('👶 ' + b.name, { size: 30, height: 0.32, bg: 'rgba(255,255,255,.92)', fg: '#1f1a3d', border: '#1f1a3d' });
    tag.position.y = W.charH(1.75) * 0.5 + 0.32; g.add(tag);
    return { obj: g, holder, parts, tag };
  }

  // ---- making a baby (from a sweetheart's menu, cft-fun sweetMenu)
  Bb.LOVE_NEED = LOVE_NEED;
  Bb.canMake = c => !!c && !c.baby && (c.love || 0) >= LOVE_NEED;
  Bb.label = c => c.baby ? '👶 Your little one: ' + ((babies().find(b => b.id === c.baby) || {}).name || 'a baby')
    : '👶 Make a baby' + ((c.love || 0) >= LOVE_NEED ? '' : '  (love ' + Math.round(c.love || 0) + ' / ' + LOVE_NEED + ')');
  Bb.make = function (c, at) {
    if (!Bb.canMake(c)) return null;
    const list = babies(), used = new Set(list.map(b => b.name));
    const name = NAMES.filter(n => !used.has(n))[Math.floor(Math.random() * Math.max(1, NAMES.length - used.size))] || 'Baby';
    const variants = [...Array(10).keys()].filter(v => !list.some(b => b.v === v));
    const b = { id: 'b' + Date.now().toString(36), name, v: variants.length ? pick(variants) : Math.floor(Math.random() * 10), from: c.id, fromName: c.name, born: G.save.day,
      follow: list.filter(x => x.follow).length < MAX_FOLLOW };
    list.push(b); c.baby = b.id;
    if (api.bump) api.bump('babies');
    const p = at || P();
    W.burst(p.x, p.y + 1.8, p.z, '💕', 14, { spread: 2.5, up: 4, grav: 1.5, life: 1.6 });
    U.banner('👶 Say hello to ' + name + '!', b.follow ? name + ' (with ' + c.name + ') toddles along with you, bonks figments for you and can\'t be hurt.' : 'Three babies already walk with you. Swap who comes along: phone → Street life → Baby squad.', 'friend');
    G.log(name + ' was born (with ' + c.name + ')', '👶');
    if (G.sfx) G.sfx.level();
    refreshT = 0;
    G.dirty(true);
    return b;
  };
  Bb.toggle = function (id) {
    const list = babies(), b = list.find(x => x.id === id);
    if (!b) return;
    if (!b.follow && list.filter(x => x.follow).length >= MAX_FOLLOW) { U.toast('Three babies at a time! Send one home first.'); return; }
    b.follow = !b.follow; refreshT = 0; G.dirty();
  };
  Bb.MAX_FOLLOW = MAX_FOLLOW;
  // one baby for the loading screen's shader warm-up (cft-world W.warmUp), only for players who have babies with them
  Bb.sample = cb => { if (!babies().some(b => b.follow)) return cb(null); load(models => cb(makeObj({ name: 'Baby' }, models).obj)); };

  // ---- the squad in the world
  function sync() {
    const want = babies().filter(b => b.follow).slice(0, MAX_FOLLOW);
    for (let i = Bb.live.length - 1; i >= 0; i--) { const m = Bb.live[i]; if (!want.includes(m.b)) { W.burst(m.x, m.obj.position.y + 0.5, m.z, '💨', 4, { spread: 1, up: 1.5, size: 0.4 }); W.scene.remove(m.obj); Bb.live.splice(i, 1); } }
    if (!want.some(b => !Bb.live.some(m => m.b === b))) return;
    load(models => {
      if (!alive) return;
      for (const b of babies().filter(x => x.follow).slice(0, MAX_FOLLOW)) {
        if (Bb.live.some(m => m.b === b)) continue;
        const p = P(), a = Math.random() * 6.28, x = p.x + Math.cos(a) * 1.5, z = p.z + Math.sin(a) * 1.5;
        const o = makeObj(b, models), m = Object.assign(o, { b, x, z, phase: Math.random() * 6, cd: 0.5 + Math.random(), punch: 0, hop: 0, yaw: 0, speed: 0 });
        m.obj.position.set(x, W.standAt(x, z), z);
        W.scene.add(m.obj); Bb.live.push(m);
        W.burst(x, m.obj.position.y + 0.5, z, '✨', 6, { spread: 1.2, up: 2, size: 0.45 });
      }
    });
  }
  // the figment a baby goes for: the nearest one close to you (and not too far from the baby)
  function targetFor(m) {
    const F = G.fun; if (!F) return null;
    const p = P(); let best = null, bd = 1e9;
    for (const f of F.monsters) {
      if (f.dead) continue;
      const dp = Math.hypot(f.x - p.x, f.z - p.z); if (dp > 16) continue;
      const d = Math.hypot(f.x - m.x, f.z - m.z); if (d < bd && d < 26) { bd = d; best = f; }
    }
    return best;
  }
  function animate(m, sp, dt) {
    const k = clamp(sp / 6, 0, 1), P2 = m.parts;
    m.phase += dt * (6 + sp * 1.3) * (k > 0.05 ? 1 : 0.25);
    const s = Math.sin(m.phase), sw = 0.75 * k;
    if (P2.legL) P2.legL.rotation.x = s * sw; if (P2.legR) P2.legR.rotation.x = -s * sw;
    if (P2.armL) P2.armL.rotation.x = -s * sw * 0.8;
    if (P2.armR) P2.armR.rotation.x = m.punch > 0 ? -1.6 * Math.sin(Math.PI * m.punch / 0.3) - 0.2 : s * sw * 0.8;   // a forward jab when it punches
    if (m.punch > 0) m.punch = Math.max(0, m.punch - dt);
    const bob = Math.abs(Math.cos(m.phase)) * 0.06 * k + (k < 0.05 ? Math.sin(m.phase * 0.8) * 0.01 : 0);
    m.holder.position.y = bob + (m.hop > 0 ? Math.sin(Math.PI * m.hop / 0.55) * 1.4 : 0);
    if (m.hop > 0) m.hop = Math.max(0, m.hop - dt);
    if (P2.head) { P2.head.rotation.z = Math.sin(m.phase * 0.5) * 0.06 * (1 - k * 0.5); P2.head.rotation.x = -0.04 * k; }
    m.holder.rotation.z = Math.sin(m.phase) * 0.05 * k;   // the toddler waddle
  }
  function hit(m, f) {
    const F = G.fun;
    const dmg = (D.SLAP.dmg + (D.SLAP.add || 0)) * 0.55 * D.calc.dmgMul(G.level());
    const dx = f.x - m.x, dz = f.z - m.z, d = Math.hypot(dx, dz) || 1;
    F.hitMonster(f, { dmg, auto: true, type: 'bonk', knock: 2.2, stun: 0.35, word: pick(WORDS) }, { x: dx / d, z: dz / d });
    m.punch = 0.3;
    if (api.bump) api.bump('babybonks');
  }
  Bb.tick = function (dt, paused) {
    if (!alive) return;
    if ((refreshT -= dt) <= 0) { refreshT = 1.5; sync(); }
    if (!Bb.live.length) return;
    const p = P(), inCar = W.ride && W.ride().mode === 'drive', face = W.player.face, fx = -Math.sin(face), fz = -Math.cos(face);
    chatT -= dt;
    Bb.live.forEach((m, i) => {
      m.obj.visible = !inCar;
      m.tag.visible = Math.hypot(m.x - p.x, m.z - p.z) < 30;
      if (inCar) { m.x = p.x; m.z = p.z; return; }
      if (paused) { animate(m, 0, dt); return; }
      m.cd -= dt;
      // the V behind you: one left, one right, one straight behind
      const side = [-1, 1, 0][i] || 0, back = i === 2 ? 2.1 : 1.5;
      let tx = p.x - fx * back + fz * side * 1.1, tz = p.z - fz * back - fx * side * 1.1, sp = 0;
      const f = targetFor(m);
      if (f) {
        const dx = f.x - m.x, dz = f.z - m.z, d = Math.hypot(dx, dz), reach = f.r + 0.75, high = f.obj.position.y - W.standAt(f.x, f.z) > 1.4;
        if (d > reach) { tx = f.x - dx / d * reach * 0.8; tz = f.z - dz / d * reach * 0.8; }
        else { tx = m.x; tz = m.z; m.yaw = Math.atan2(-dx, -dz); }
        if (d < reach + (high ? 0.8 : 0) && m.cd <= 0) {
          if (high) m.hop = 0.55;   // a flyer: jump-punch
          hit(m, f); m.cd = 0.75 + Math.random() * 0.35;
        }
      }
      const dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz), far = Math.hypot(p.x - m.x, p.z - m.z);
      if (far > 40) { m.x = p.x - fx * 1.5 + fz * side; m.z = p.z - fz * 1.5 - fx * side; W.burst(m.x, p.y + 0.5, m.z, '💨', 3, { spread: 1, up: 1, size: 0.4 }); }
      else if (d > 0.12) {
        sp = Math.min(d * 3.2, far > 9 ? 17 : f ? 9 : 10);   // they keep up with your sprint
        const e = { x: m.x + dx / d * Math.min(d, sp * dt), z: m.z + dz / d * Math.min(d, sp * dt) };
        W.collide(e, 0.22); m.x = e.x; m.z = e.z;
        if (!f || d > 0.6) m.yaw = Math.atan2(-dx, -dz);
      } else if (!f) m.yaw += Math.atan2(Math.sin(face - m.yaw), Math.cos(face - m.yaw)) * Math.min(1, dt * 3);
      m.speed += (sp - m.speed) * Math.min(1, dt * 10);
      m.obj.position.set(m.x, W.standAt(m.x, m.z), m.z);
      m.obj.rotation.y += Math.atan2(Math.sin(m.yaw - m.obj.rotation.y), Math.cos(m.yaw - m.obj.rotation.y)) * Math.min(1, dt * 12);
      animate(m, m.speed, dt);
    });
    if (chatT <= 0) { chatT = 9 + Math.random() * 12; const m = pick(Bb.live); if (m && m.obj.visible && W.say) W.say(m.obj, pick(CHATTER), 1.6); }
  };
  Bb.markers = out => { for (const m of Bb.live) out.push({ x: m.x, z: m.z, color: '#ff8fb8', r: 3, ring: '#fff' }); };
  Bb.destroy = function () { alive = false; for (const m of Bb.live) W.scene.remove(m.obj); Bb.live = []; };
  return Bb;
}
window.CFTBabies = { attach };
})();
