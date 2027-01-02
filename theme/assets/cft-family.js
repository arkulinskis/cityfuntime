/* cft-family.js (2026-12-30): your family and pets help you in a fight. They don't hurt anybody, they make a figment VULNERABLE.

     G.family = CFTFamily.attach(G, api)   its row: cft-parts.js     words and numbers: D.FAMILY (cft-family-data.js)     test: --family (tools/live/familytest.js)
     The user: "the family is not attacking the enemy so it looses health, instead they are making them vulnerable! ... embarassed
     attacking your family so they become vulnerable right away when touched by a family member. so if there are 10 monsters, and you
     have a cat, dog, wife, baby then at least 4 monsters are vulnerable at all times." So: everybody picks a figment of their OWN
     (assign), touches it, and from then on it is wide open (F.crack 'family') and swings at them, misses and blushes (S.held), until
     it is gone. Hit it yourself and it turns on you again for D.FAMILY.back seconds, still open. A MEGA goes soft now and then, a boss
     who is open stays open a little longer.
     The dog bites ankles, the cat jumps on heads, the baby screams (that opens everything near for a moment), your partner, bigger
     children and your friend throw what they have; your partner also kisses you better. Three-minion babies: cft-babies.js.
     They walk by themselves while userData.duty = {x, z, sp, hop, pose, face} is set (cft-world.js updateFollowers).
     .tick(dt, still) · .log what they did (tests) · .destroy() */
(function () {
'use strict';
window.CFTFamily = { attach(G, api) {
  const W = G.W, U = G.ui, D = G.D, F = G.fun, T = D.FAMILY, { P, pick, rnd, clamp, gy, dist, calm, synth } = CFTParts.tools(G), S = { log: [] };
  const st = new Map(), flying = [];   // who -> their clocks; what is in the air
  let talkT = 4, busyT = 0, fought = 0, kissT = 0;
  const kindOf = f => { const s = G.save, w = String(f.who); if (w.startsWith('pet:')) { const p = s.pets[+w.slice(4)]; return p && p.kind === 'cat' ? 'cat' : 'dog'; } if (w === 'kid' || w.startsWith('kid:')) { const i = w === 'kid' ? 0 : +w.slice(4); return !G.isBaby(i) ? 'kid' : f.obj.userData.tucked && G.doing && G.doing.pram() ? 'baby' : null; } if (w === s.partner) return 'partner'; return s.settings.follow.friend === w ? 'friend' : null; };
  // what you are fighting: a figment near you, a giant, or a boss who is open
  function foes() {
    const p = P(), l = F.monsters.filter(m => !m.dead && !m.hidden && !m.introFoe && !m.starer && !m.own && dist(m, p) < T.r).map(m => ({ m, x: m.x, z: m.z, r: m.r || 0.6, y: m.obj.position.y, h: 1.2 }));
    if (G.camp) for (const m of G.camp.megas) if (!m.dead && dist(m, p) < T.r + 8) l.push({ mega: m, x: m.x, z: m.z, r: m.r || 2, y: gy(m.x, m.z), h: 2.5 });
    const B = G.payback && G.payback.fighting() && G.payback.boss; if (B) l.push({ boss: B, x: B.x, z: B.z, r: B.r, y: gy(B.x, B.z), h: 2 });
    return l.sort((a, b) => dist(a, p) - dist(b, p));
  }
  const alive = t => t && (t.m ? !t.m.dead && F.monsters.includes(t.m) : t.mega ? !t.mega.dead : G.payback.boss === t.boss && !t.boss.leaving);
  const place = t => { const q = t.m || t.mega || t.boss; t.x = q.x; t.z = q.z; if (t.m) t.y = t.m.obj.position.y; return t; };
  const megaT = new Map();
  function hit(who, t, word) {   // a touch: no damage, it is wide open from now on
    if (!alive(t)) return; place(t);
    if (t.m) { if (!t.on) { t.on = true; if (G.moves) G.moves.cancel(t.m); if (F.calmDown) F.calmDown(t.m); tip(); } keep(t); W.pop(t.x, t.y + t.h + 0.9, t.z, word, '#ffc21f', 0.8); }
    else if (t.mega) { if ((megaT.get(t.mega) || 0) > G.rt.t) return; megaT.set(t.mega, G.rt.t + T.megaEvery); G.camp.crackMega(t.mega, false); }
    else if (G.payback.help(T.boss.secs)) W.pop(t.x, t.y + 3, t.z, word, '#ffc21f', 0.8); else return;
    if (api.bump) api.bump('familybonks'); S.log.push({ who, word }); if (S.log.length > 60) S.log.shift();
  }
  function keep(t) { F.crack(t.m, 'family'); t.m.held = G.rt.t + 0.5; t.m.heldBy = t.by; }
  function tip() { const f = G.save.fun; if (f.famTip) return; f.famTip = 1; U.tip('💛 Your family keeps figments busy: whatever they touch swings at them, misses and is wide open. Hit the ones with stars round their heads!', () => { delete f.famTip; }); }
  // the figment's side of it (cft-fun.js monster tick): it swings at whoever touched it and makes a fool of itself
  S.held = function (m, dt, walk) {
    const o = m.heldBy && m.heldBy.position; if (!o) return 0;
    const dx = o.x - m.x, dz = o.z - m.z, d = Math.hypot(dx, dz) || 1, want = Math.atan2(-dx, -dz); m.obj.rotation.y += Math.atan2(Math.sin(want - m.obj.rotation.y), Math.cos(want - m.obj.rotation.y)) * Math.min(1, dt * 9);
    m.oops = (m.oops == null ? rnd(0.3, 1) : m.oops) - dt;
    if (m.oops <= 0) { m.oops = rnd(T.oops[0], T.oops[1]); m.kx = dx / d * 4; m.kz = dz / d * 4; W.pop(m.x, m.obj.position.y + 2.2, m.z, pick(T.WORDS.oops), '#ffffff', 0.9); W.burst(m.x, m.obj.position.y + 1.8, m.z, '😳', 1, { spread: 0.4, up: 1.4, size: 0.5, life: 0.9 }); }
    if (d > 6) { walk(m, o.x, o.z, 2, dt, m.r); return 2; } return 0;
  };
  // everybody gets one of their own, the nearest that nobody has; more helpers than figments: they share
  function assign(who, c, l) {
    const id = t => t.m || t.mega || t.boss, mine = id(c.t || {}), taken = new Set(); for (const [w, q] of st) if (w !== who && q.t && !q.shared && alive(q.t)) taken.add(id(q.t));
    if (c.t && alive(c.t) && dist(place(c.t), P()) < T.r + 10 && !c.shared && !taken.has(mine)) return;
    const own = l.find(t => !taken.has(id(t))); if (!own && c.t && alive(c.t) && l.some(t => id(t) === mine)) return;
    c.shared = !own; c.t = own || pick(l); c.leap = null; c.cd = Math.min(c.cd, 0.4);
  }
  function talk(kind, obj, force) { if (talkT > 0 && !force) return; const t = pick(T.LINES[kind]); talkT = T.gap; const u = obj.userData, was = u.ownVoice; u.ownVoice = true; W.say(obj, t, 1.5 + t.length * 0.055, true); u.ownVoice = was; if (G.cine && G.cine.tell) G.cine.tell(G.save.partner, t, { pri: 1, keep: 2.5 }); }

  function toss(who, f, t, o) {   // out of their hand, in a bow, onto the figment
    const thing = W.crowd.make(pick(o.things)), a = f.obj.position; W.scene.add(thing); thing.scale.multiplyScalar(1.5); f.obj.userData.duty = Object.assign(f.obj.userData.duty || { x: a.x, z: a.z, sp: 0 }, { pose: 'cThrow' in W.poses ? 'cThrow' : 'wave' }); f.obj.userData.ct = 0;
    flying.push({ thing, who, t, o, from: { x: a.x, y: a.y + (who === 'kid' ? 0.9 : 1.4), z: a.z }, k: -0.25, secs: clamp(dist(a, t) / 15, 0.3, 0.9), spin: rnd(6, 14) });
  }
  function flyTick(dt) {
    for (let i = flying.length - 1; i >= 0; i--) { const b = flying[i]; b.k += dt / b.secs; if (alive(b.t)) place(b.t); const k = clamp(b.k, 0, 1), y1 = b.t.y + b.t.h * 0.6; b.thing.visible = b.k > 0; b.thing.position.set(b.from.x + (b.t.x - b.from.x) * k, b.from.y + (y1 - b.from.y) * k + Math.sin(k * Math.PI) * 1.5, b.from.z + (b.t.z - b.from.z) * k); b.thing.rotation.x += dt * b.spin; b.thing.rotation.z += dt * b.spin * 0.6;
      if (b.k >= 1) { hit(b.who, b.t, pick(T.WORDS[b.who])); W.scene.remove(b.thing); flying.splice(i, 1); } }
  }
  const DO = {
    dog(f, c, t, dt) {
      const o = f.obj.position, dx = t.x - o.x, dz = t.z - o.z, d = Math.hypot(dx, dz) || 1, reach = t.r + 0.55, du = f.obj.userData.duty = f.obj.userData.duty || {};
      du.x = d > reach ? t.x - dx / d * reach * 0.85 : o.x; du.z = d > reach ? t.z - dz / d * reach * 0.85 : o.z; du.sp = T.dog.speed; du.face = Math.atan2(-dx, -dz); c.hop = Math.max(0, (c.hop || 0) - dt); du.hop = Math.sin(c.hop / 0.3 * Math.PI) * 0.35;
      if (d < reach + 0.4 && c.cd <= 0) { c.n = (c.n || 0) + 1; const hold = c.n % T.dog.hold === 0; c.cd = T.dog.cd * rnd(0.85, 1.2); c.hop = 0.3; hit('dog', t, pick(hold ? T.WORDS.hold : T.WORDS.dog)); if (G.city && G.city.play) G.city.play('dog', { x: o.x, z: o.z }); }
    },
    cat(f, c, t, dt) {   // sits, stares, then lands on its head
      const o = f.obj.position, du = f.obj.userData.duty = f.obj.userData.duty || { x: o.x, z: o.z };
      if (c.leap) { const l = c.leap; l.t += dt; if (alive(t)) place(t); const k = clamp(l.t / 0.45, 0, 1), on = l.t > 0.45, back = clamp((l.t - 1.5) / 0.45, 0, 1), top = t.h * 0.95; du.warp = true; du.x = l.x + (t.x - l.x) * k * (1 - back); du.z = l.z + (t.z - l.z) * k * (1 - back); du.hop = Math.max(0, top * k * (1 - back) + Math.sin((back ? back : k) * Math.PI) * 0.9 + (t.y - gy(t.x, t.z)) * k * (1 - back)); du.face = on ? l.t * 9 : Math.atan2(l.x - t.x, l.z - t.z);
        if (on && !back && (l.next -= dt) <= 0 && l.n < T.cat.scratches) { l.n++; l.next = 0.24; hit('cat', t, pick(T.WORDS.cat)); synth().chirp(900, 1500, 0.07, 'sawtooth', 0.03); } if (back >= 1) { c.leap = null; du.warp = false; du.hop = 0; c.cd = T.cat.cd * rnd(0.85, 1.25); } return; }
      const d = dist(o, t); du.x = d > 6 ? t.x + (o.x - t.x) / d * 5 : o.x; du.z = d > 6 ? t.z + (o.z - t.z) / d * 5 : o.z; du.sp = 9; du.hop = 0; du.face = Math.atan2(o.x - t.x, o.z - t.z); if (d < 7 && c.cd <= 0) c.leap = { x: o.x, z: o.z, t: 0, n: 0, next: 0 };
    },
    baby(f, c, t) {
      if (c.cd > 0 && (t.on || c.cd < T.baby.cd - 3)) { if (!t.on && !t.boss) c.cd = Math.min(c.cd, 1); return; } if (c.cd > 0) return; const o = f.obj.userData.tucked && G.doing && G.doing.pram() ? G.doing.pram().position : f.obj.position, l = foes().filter(e => dist(e, o) < T.baby.r); if (!l.length) return; c.cd = T.baby.cd * rnd(0.9, 1.2);
      const w = pick(T.WORDS.baby); W.pop(o.x, gy(o.x, o.z) + 2, o.z, w, '#ff8fb8', 1.6); for (let i = 0; i < 3; i++) W.burst(o.x, gy(o.x, o.z) + 1, o.z, '💢', 3, { spread: 5, up: 2.5, size: 0.45 }); if (G.doing && G.doing.scream) G.doing.scream(); else synth().chirp(760, 430, 0.5, 'sawtooth', 0.03);
      for (const e of l) if (e.m && e.m !== t.m) { F.crack(e.m, 'family'); e.m.open = Math.max(e.m.open, G.rt.t + T.baby.all); } hit('baby', t, pick(T.WORDS.baby));
    },
    partner(f, c, t) {
      const h = F.hp() / F.maxHp(), K = T.partner.kiss; if (c.kiss || (h < K.under && kissT <= 0 && P().y - gy(P().x, P().z) < 2)) return kiss(f, c); throwing('partner', f, c, t); talk('fight', f.obj);
    },
    kid: (f, c, t) => throwing('kid', f, c, t), friend: (f, c, t) => throwing('friend', f, c, t),
  };
  function throwing(who, f, c, t) {   // behind you, a few steps from it, never in front
    const o = f.obj.position, p = P(), d = dist(p, t) || 1, side = c.side || (c.side = Math.random() < 0.5 ? 1 : -1), ux = (p.x - t.x) / d, uz = (p.z - t.z) / d, du = f.obj.userData.duty = f.obj.userData.duty || {};
    const x = p.x + ux * 1.8 - uz * side * 1.9, z = p.z + uz * 1.8 + ux * side * 1.9, off = Math.hypot(x - o.x, z - o.z); du.x = off > 1.6 ? x : o.x; du.z = off > 1.6 ? z : o.z; du.sp = 6; du.face = Math.atan2(o.x - t.x, o.z - t.z); if (c.cd < T[who].cd - 0.9) du.pose = null;
    if (c.cd <= 0 && (!t.boss || t.boss.open > 0) && dist(o, t) < T.r + 4) { c.cd = T[who].cd * rnd(0.85, 1.25); toss(who, f, t, T[who]); }
  }
  function kiss(f, c) {   // you are nearly out: a kiss, and on you go
    const o = f.obj.position, p = P(), d = dist(o, p), du = f.obj.userData.duty = f.obj.userData.duty || {}; c.kiss = 1; du.sp = 11; du.pose = null; du.x = d > 0.95 ? p.x + (o.x - p.x) / d * 0.85 : o.x; du.z = d > 0.95 ? p.z + (o.z - p.z) / d * 0.85 : o.z; du.face = Math.atan2(o.x - p.x, o.z - p.z);
    if (d < 1.4) { c.kiss = 0; kissT = T.partner.kiss.cd; F.heal(F.maxHp() * T.partner.kiss.heal); W.pop(p.x, p.y + 2.5, p.z, '💋 ' + pick(T.WORDS.kiss), '#ff5c8a', 1.5); W.burst(p.x, p.y + 1.7, p.z, '💗', 8, { spread: 1.6, up: 2.5, grav: 0.5, life: 1.5 }); G.sfx.pick(); talk('kiss', f.obj, true); S.log.push({ who: 'partner', word: 'kiss' }); if (api.bump) api.bump('kisses'); }
  }
  const free = () => { for (const f of G.rt.followers) if (f.obj.userData.duty) delete f.obj.userData.duty; for (const c of st.values()) { c.leap = null; c.kiss = 0; c.t = null; } };
  let had = false;
  S.tick = function (dt, still) {
    if (still) return; flyTick(dt); talkT -= dt; kissT -= dt;
    const off = calm() || F.dying || G.dreaming() || W.ride().mode === 'drive' || !G.rt.followers.length, l = off ? [] : foes();
    if (!l.length) { if (had) { had = false; free(); if (fought > 6 && !off) { const f = G.rt.followers.find(q => q.who === G.save.partner); if (f) talk('won', f.obj); } fought = 0; } return; }
    had = true; fought += dt; for (const w of [...st.keys()]) if (!G.rt.followers.some(f => f.who === w)) st.delete(w);
    for (const f of G.rt.followers) {
      const k = kindOf(f); if (!k || Object.values(G.rt.escorts).some(e => e.who === f.who)) continue;
      let c = st.get(f.who); if (!c) st.set(f.who, c = { cd: rnd(0.3, 1.5) }); c.cd -= dt; assign(f.who, c, l); c.t.by = f.obj; if (c.t.on && c.t.m) keep(c.t); DO[k](f, c, place(c.t), dt);
    }
  };
  S.destroy = function () { free(); for (const b of flying) W.scene.remove(b.thing); flying.length = 0; };
  return S;
} };
})();
