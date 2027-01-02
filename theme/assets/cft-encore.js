/* cft-encore.js (2026-12-31): the second helping of the six villains and of the quiet last chapter: what you DO in those 19 missions.
   The user: "more missions and jokes ... make sure things are properly animated." Missions and words: cft-encore-data.js (D.ENCORE).

     G.encore = CFTEncore.attach(G, api)   its row: cft-parts.js     test: --encore (tools/live/encoretest.js plays every one of them)
     It only ADDS to G.story.ACTS (mission steps {do: 'story', act}); cft-story.js runs them, asks them for the arrow, E and hits.

   - Fine       giggles  make people laugh before the Shusher's lid comes (it is catching) · band  keep five players at medium
   - Star       takes    do what the director shouts; the last take is nothing at all · queue  stand in a queue, and keep them in it
   - Club       puff     let the air out of a yoga class · gifts  catch birthdays that run away on party shoes
   - Careful    whatif   worries grow when you run and shrink when you ask "and then what?" · falls  let them fall, then help
   - Greener    fronts   push perfect houses over from behind · plants  water one and stay with it
   - Buzz       pairs    bring people together who write to each other in the same street · whisper  a message that gets better
   - Last chapter   noises  walk up to it and see what it is · chores  the Laundry, the Mug, the Envelope · circle  listen and nod
            dial  walk the big knob down, not off · badday  say two words and people come · tame  a biscuit under the bench
            newone  stay near somebody who fights nothing

   act(name, o): the frame they share. o.set(r, step, ms) builds it once you are there (false = no room yet, try again), o.tick every frame,
   o.use = what E does, o.hit = a swing, o.goal = the arrow. r = this act's things, gone when you leave; ms.k = how many are done (saved).
   Things are shape('en_<name>'): simple ones here, the sculpted ones take over by name (tools/models_vil6.py, models_vil7.py). */
(function () {
'use strict';
const TAU = Math.PI * 2, { sin, cos, abs, min, max, hypot, atan2 } = Math;

// ------------------------------------------------------------------ bodies (cft-street-acts.js explains the joints)
function poses(B) {
  const { stand, bow, ease } = B;
  return {
    eHold(u, t, J) { stand(u, t, J); const s = sin(t * 23) * 0.02 + max(0, sin(t * 2.1)) * 0.05; J.AL.x = 1.28; J.AL.z = 0.26; J.EL.x = 1.95; J.AR.x = 1.32; J.AR.z = -0.26; J.ER.x = 1.95; J.B.x = -0.05 - s; J.B.z = sin(t * 19) * 0.015; J.H.x = 0.05 + s * 2; },   // both hands over a laugh
    eRoar(u, t, J) { const s = abs(sin(t * 8)); stand(u, t, J, { w: 0.14 }); J.B.x = 0.16 - s * 0.1; J.H.x = 0.4 - s * 0.18; J.AL.x = 0.7 + s * 0.12; J.AL.z = 0.18; J.EL.x = 1.35; J.AR.x = 2.2 + sin(t * 5) * 0.4; J.AR.z = 0.5; J.ER.x = 0.5; },
    eTrumpet(u, t, J) { stand(u, t, J); const b = sin(t * 5.2); J.AR.x = 1.3 + b * 0.05; J.AR.z = -0.18; J.ER.x = 1.05; J.AL.x = 1.25 + b * 0.05; J.AL.z = 0.32; J.EL.x = 1.0; J.B.x = 0.08 + b * 0.05; J.B.z = sin(t * 2.6) * 0.06; J.H.x = 0.1; },
    eTuba(u, t, J) { stand(u, t, J, { w: 0.15 }); const b = max(0, sin(t * 5.2)); J.AL.x = 0.62; J.AL.z = 0.1; J.EL.x = 1.5; J.AR.x = 0.85; J.AR.z = -0.2; J.ER.x = 1.7; J.B.x = 0.05 + b * 0.05; J.B.z = sin(t * 2.6) * 0.09; J.H.x = 0.02; },
    eDrum(u, t, J) { stand(u, t, J); const a = max(0, sin(t * 10.4)), b = max(0, -sin(t * 10.4)); J.AR.x = 0.5 + a * 0.5; J.AR.z = -0.08; J.ER.x = 1.1 + a * 0.35; J.AL.x = 0.5 + b * 0.5; J.AL.z = 0.08; J.EL.x = 1.1 + b * 0.35; J.H.x = -0.1 + sin(t * 5.2) * 0.07; J.B.z = sin(t * 5.2) * 0.03; },
    eTing(u, t, J) { stand(u, t, J); const s = max(0, sin(t * 5.2)) ** 4; J.AL.x = 1.55; J.AL.z = 0.12; J.EL.x = 0.7; J.AR.x = 1.2 + s * 0.2; J.AR.z = -0.2 - s * 0.15; J.ER.x = 0.8; J.H.x = 0.06 - s * 0.1; J.H.z = 0.1; },
    eShout(u, t, J) { stand(u, t, J, { w: 0.13 }); J.AR.x = 1.42; J.AR.z = -0.14; J.ER.x = 1.15; J.AL.x = 1.2 + sin(t * 3.3) * 0.35; J.AL.z = -0.35; J.EL.x = 0.3; J.B.x = -0.12 + sin(t * 9) * 0.012; J.H.x = 0.1; },
    eFloat(u, t, J) { const s = sin(t * 1.3 + u.seed * 6); u.body.position.y = 0; J.AL.z = -1.25 - s * 0.1; J.AR.z = 1.25 + s * 0.1; J.EL.z = -0.25; J.ER.z = 0.25; J.L.z = -0.5; J.R.z = 0.5; J.L.x = s * 0.12; J.R.x = -s * 0.12; J.KL.x = J.KR.x = -0.2; J.H.x = 0.14; J.H.y = s * 0.3; },   // round as a balloon
    eWobble(u, t, J) { const s = sin(t * 7), k = min(1, t / 4); J.AL.z = -1.45 - s * 0.55 * k; J.AR.z = 1.45 - s * 0.55 * k; J.AL.x = J.AR.x = sin(t * 5) * 0.3 * k; J.L.x = 0.35; J.KL.x = -0.6; J.R.x = -0.05; J.KR.x = -0.45; u.body.position.y = -0.09; J.B.z = s * 0.13 * k; J.B.x = -0.14; J.H.z = -s * 0.12 * k; },   // on a board, more and more
    eSprawl(u, t, J) { u.body.position.y = -0.74; J.L.x = 1.5; J.R.x = 1.35; J.L.z = -0.35; J.R.z = 0.3; J.KL.x = -0.35; J.KR.x = -0.9; J.AL.x = J.AR.x = -0.55; J.AL.z = -0.35; J.AR.z = 0.35; J.B.x = 0.24; J.H.x = 0.1; J.H.y = sin(t * 1.7) * 0.25; },   // sat down, not on purpose
    eSwing(u, t, J) { const c = t % 1.25, a = ease(0, 0.45, c) * (1 - ease(0.5, 0.68, c)), h = ease(0.5, 0.68, c) * (1 - ease(0.9, 1.25, c)); stand(u, t, J, { w: 0.17, step: 0.12 }); J.B.y = -a * 0.75 + h * 0.85; J.AR.x = 1.0 + a * 1.3 + h * 0.25; J.AR.z = 0.25 + a * 0.4 - h * 0.7; J.ER.x = 0.9 * a + 0.12; J.AL.x = 1.0 + a * 0.9 + h * 0.2; J.AL.z = 0.35 - h * 0.1; J.EL.x = 0.9 * a + 0.4; J.B.x = -0.1 - h * 0.18; J.H.y = a * 0.55 - h * 0.6; },   // a frying pan, both hands
    eLower(u, t, J) { stand(u, t, J); const b = sin(t * 2.4); J.AR.x = 0.18; J.AL.x = 0.12; J.B.x = -0.16 + b * 0.03; J.H.x = -0.32 + b * 0.03; J.EL.x = J.ER.x = 0.2; },
    ePush(u, t, J) { stand(u, t, J, { step: 0.2 }); J.B.x = -0.45; J.AL.x = J.AR.x = 1.5; J.EL.x = J.ER.x = 0.25; J.H.x = 0.25; },
    eHeave(u, t, J) { stand(u, t, J); const a = sin(t * 6.5); J.B.x = -0.5; J.AL.x = J.AR.x = 1.55; J.EL.x = J.ER.x = 0.2; J.H.x = 0.3; J.L.x = a * 0.6 - 0.1; J.R.x = -a * 0.6 - 0.1; J.KL.x = -0.25 - max(0, -a) * 0.7; J.KR.x = -0.25 - max(0, a) * 0.7; u.body.position.y -= 0.05 + abs(a) * 0.03; },   // pushing it round
    eWhisper(u, t, J) { bow(u, 0.3, J, { step: 0.08 }); J.AR.x = 1.3; J.AR.z = -0.05; J.ER.x = 1.7; J.AL.x = 0.2; J.H.x = 0.08; J.H.y = 0.2; },
    eWater(u, t, J) { stand(u, t, J); J.AR.x = 1.05 + sin(t * 2) * 0.05; J.AR.z = 0.05 + sin(t * 1.4) * 0.12; J.ER.x = 0.35; J.AL.z = -0.6; J.EL.z = 1.2; J.B.x = -0.12; J.H.x = -0.25; },
    eProud(u, t, J) { stand(u, t, J, { w: 0.13 }); const h = abs(sin(t * 6)) * 0.03; u.body.position.y += h; J.AL.z = -0.75; J.EL.z = 1.25; J.AR.z = 0.75; J.ER.z = -1.25; J.B.x = 0.1; J.H.x = 0.16; },
  };
}

window.CFTEncore = { attach(G, api) {
  const W = G.W, U = G.ui, D = G.D, THREE = W.THREE, F = G.fun, ST = G.story, K = ST.kit, C = W.crowd, L = D.ENCORE, S = {};
  const { P, pick, rnd, clamp, gy, dist, onFoot, busy, synth } = CFTParts.tools(G), { shape, word, shake, later, wash } = K, R = K.R, GEO = W.GEO;
  if (!L.giggles) return null;
  if (C && C.addPoses) C.addPoses(poses(C.body));
  const LOW = !W.renderer.shadowMap.enabled, CK = W.CHAR_K || 1, now = () => G.rt.t, ch = k => ST.state().ch[k], ended = k => ST.state().end[k];
  const near2 = (a, b) => hypot(a.x - b.x, a.z - b.z), say = (o, t, s) => W.say(o, t, s || 2.6), chirp = (...a) => synth().chirp(...a);
  const pop = (q, h, t, c, s) => W.pop(q.x, gy(q.x, q.z) + h, q.z, t, c || '#ffc21f', s || 1.1), burst = (q, h, e, n, o) => W.burst(q.x, gy(q.x, q.z) + h, q.z, e, n || 6, o || { spread: 2.5, up: 4 });
  const next = (a, i) => a[i % a.length], ease = (a, b, t) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

  // ------------------------------------------------------------------ things and people of an act
  const put = (r, o, x, z, y) => { o.position.set(x, y == null ? gy(x, z) : y, z); W.scene.add(o); (r.objs = r.objs || []).push(o); return o; };
  const drop = (r, o) => { W.removeObj(o); const i = (r.objs || []).indexOf(o); if (i >= 0) r.objs.splice(i, 1); };
  const clean = r => { for (const o of r.objs || []) W.removeObj(o); r.objs = []; };
  const en = (n, fn) => shape('en_' + n, fn);
  function hold(o, thing) {   // into the right hand: a street thing by name, or one of ours
    const u = o.userData; if (!u || !u.handR) return; if (u.held) { u.held.parent && u.held.parent.remove(u.held); u.held = null; }
    if (thing) { u.held = typeof thing === 'string' ? C.make(thing) : thing; u.handR.add(u.held); }
  }
  const holdL = (o, thing) => { const u = o.userData; if (u && u.handL && thing) u.handL.add(thing); };
  function person(r, who, x, z, w) {   // a townsperson by body, or somebody from the cast
    let o; if (D.CAST[who]) o = G.makeCastObj(who); else { o = K.body(who); if (w) wash(o, w); }
    put(r, o, x, z); return { obj: o, x, z, who, k0: o.scale.x, t: Math.random() * 5 };
  }
  const face = (q, to) => { q.obj.rotation.y = atan2(q.x - to.x, q.z - to.z); };
  const anim = (q, sp, dt, pose) => W.animate(q.obj, sp, dt, pose);
  const at = q => q.obj.position.set(q.x, gy(q.x, q.z) + (q.y || 0), q.z);
  function walk(q, to, sp, dt, stop, pose) {   // -> how far it still is
    const d = near2(q, to); if (d <= (stop || 0.3)) { anim(q, 0, dt, pose || null); return d; }
    const v = min(sp, d / max(dt, 1e-3)), e = { x: q.x + (to.x - q.x) / d * v * dt, z: q.z + (to.z - q.z) / d * v * dt }; W.collide(e, 0.3); q.x = e.x; q.z = e.z; at(q); face(q, to); anim(q, v, dt); return d;
  }
  // full of air (f = 1: as they were): the chest, arms and legs swell, neck and head stay. People are rigged models, so it is their bones
  // that swell: a limb across its length, the chest every way; low quality has the built figure's groups
  const across = (b, child, a) => { if (!b) return; const c = child && child.position, m = c ? max(abs(c.x), abs(c.y), abs(c.z)) : 0; b.scale.set(c && abs(c.x) === m ? 1 : a, !c || abs(c.y) === m ? 1 : a, c && abs(c.z) === m && abs(c.y) !== m ? 1 : a); };
  function inflate(o, f) {
    const u = o.userData, a = 1 + (f - 1) * 1.5, m = u.model && u.model.bones; if (!u.body || !u.legL) return;
    if (m && m.Spine) {
      const c = 1 + (f - 1) * 0.85; m.Spine.scale.setScalar(c); if (m.Neck) m.Neck.scale.setScalar(1 / c); for (const s of ['Left', 'Right']) { const sh = m[s + 'Shoulder'], up = m[s + 'UpperArm'], lo = m[s + 'LowerArm'], ul = m[s + 'UpperLeg'], ll = m[s + 'LowerLeg']; if (sh) sh.scale.setScalar(1 / c); across(up, lo, a); if (up && !sh) up.scale.multiplyScalar(1 / c); across(ul, ll, a * 1.06); }
      return;
    }
    u.chest = u.chest || u.body.children.filter(c => c.isMesh); for (const c of u.chest) c.scale.set(1 + (f - 1) * 1.05, 1 + (f - 1) * 0.05, 1 + (f - 1) * 1.9); for (const l of [u.legL, u.legR, u.armL, u.armR]) l.scale.set(a, 1, a);
  }
  const FOLK = ['m1', 'w2', 'm3', 'w4', 'm8', 'w10', 'm11', 'w13', 'm14', 'w17', 'm16', 'w18', 'm17', 'w9', 'm9', 'w12'];
  const folk = i => FOLK[i % FOLK.length];
  // a place for people and things: no wall, no car lane, no tree, bin or parked car; wide = with room all round it
  const free = (x, z, r) => W.clearAt(x, z, r) && !W.onStreet(x, z) && !W.nearestSmash(x, z, r + 0.4) && !W.propNear(x, z, r + 0.6, { cars: true });
  const wide = (x, z, r) => { if (!free(x, z, r)) return false; if (r > 1.2) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, u = x + cos(a) * r, v = z + sin(a) * r; if (!W.clearAt(u, v, 0.4) || W.onStreet(u, v)) return false; } return true; };
  // the nearest open place round b with room w; no such place = a smaller one
  function opening(b, w, from) {
    for (const k of [1, 0.75, 0.5, 0.3]) for (let d = from; d < (k > 0.6 ? 60 : 40); d += 2.5) for (let i = 0, n = max(1, Math.round(d * 1.6)); i < n; i++) { const a = i / n * TAU + d, x = b.x + cos(a) * d, z = b.z + sin(a) * d; if (wide(x, z, w * k)) return { x, z }; }
    return null;
  }
  const clearSpot = (c, a, d, r) => { const x = c.x + cos(a) * d, z = c.z + sin(a) * d; if (free(x, z, r || 0.5)) return { x, z }; for (let i = 1; i < 9; i++) { const b = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.22, e = d + (i > 4 ? 1.2 : 0), u = c.x + cos(b) * e, v = c.z + sin(b) * e; if (free(u, v, r || 0.5)) return { x: u, z: v }; } return W.randomWalkSpot(c.x, c.z, max(0, d - 4), d + 6, (x, z) => free(x, z, r || 0.5)) || W.nearestWalk(x, z, 25) || { x, z }; };
  const roam = (a, b, ok) => W.randomWalkSpot(P().x, P().z, a, b, (x, z) => free(x, z, 0.8) && (!ok || ok(x, z)));
  const closest = l => l.slice().sort((a, b) => dist(a) - dist(b))[0];
  const arrow = (q, label, e) => q && { x: q.x, z: q.z, label, e };
  let mine = null;   // a pose the player holds for a moment
  function mime(pose, secs, thing) { if (!onFoot()) return; mine = { pose, till: now() + secs }; W.pose = pose; if (thing) W.holdUp(thing); mine.thing = !!thing; }
  function unmime() { if (!mine) return; if (W.pose === mine.pose) W.pose = null; if (mine.thing) W.holdUp(null); mine = null; }
  const turnTo = q => { W.player.face = W.player.heading = atan2(P().x - q.x, P().z - q.z); };
  const scoot = q => { const o = P(); return hypot(q.x - o.x, q.z - o.z); };

  // ------------------------------------------------------------------ the frame
  function act(name, o) {
    const place = (step, ms) => step.at === 'home' ? G.homeSpot() : ms.tg && step.at !== 'here' ? G.xz(ms.tg) : null;
    const fresh = r => { clean(r); if (o.end) o.end(r); for (const k in r) if (k !== 'objs') delete r[k]; };
    ST.ACTS[name] = {
      begin(id, step, ms) { ms.k = 0; },
      step(id, step, ms, dt) {
        const r = R(id); if (r.c && dist(r.c) > (o.far || 100)) fresh(r);
        if (!r.c) {
          const q = place(step, ms); if (q && dist(q) > (o.near || 30)) return; if ((r.wait = (r.wait || 0) - dt) > 0) return; r.wait = 0.4;
          if (o.pre && W.needMonster) { for (const k of o.pre) if (D.MONSTERS[k]) W.needMonster(k); if (o.pre.some(k => D.MONSTERS[k] && W.monsterReady && !W.monsterReady(k)) && (r.load = (r.load || 0) + 1) < 15) return; }
          const w = o.room || 1, b = q || P(), n = q ? 0 : 3, c = q || w > 1.2 ? opening(b, w, n) || W.nearestWalk(b.x, b.z, 40) || b : { x: b.x, z: b.z };
          r.c = { x: c.x, z: c.z }; r.t = 0; if (o.set && o.set(r, step, ms) === false) { fresh(r); r.wait = 0.4; return; }
        }
        r.t += dt; o.tick(r, dt, ms, step);
        if (r.fin != null) { r.fin -= dt; return r.fin <= 0; }
        if (ms.k >= step.n) { r.fin = o.fin == null ? 1.6 : o.fin; if (o.done) o.done(r, ms, step); }
      },
      interact(id, step, ms) { const r = R(id); return r.c && r.fin == null && o.use ? o.use(r, ms, step) || null : null; },
      hit(id, p, f, reach) { const r = R(id); return !!(r.c && r.fin == null && o.hit && o.hit(r, save(id), f, reach, p)); },
      goal(id, step, ms) { const r = R(id); if (r.fin != null) return null; if (!r.c) { const q = place(step, ms); return q && { x: q.x, z: q.z, label: step.at === 'home' ? 'home' : ms.tg.name, e: o.e }; } return o.goal ? o.goal(r, ms) || null : null; },
      left: (id, step, ms) => o.left ? o.left(step, ms, R(id)) : max(0, Math.ceil(step.n - (ms.k || 0))),
      end(id) { const r = R(id); clean(r); if (o.end) o.end(r); unmime(); },
    };
    S.acts.push(name);
  }
  S.acts = [];
  const save = id => G.save.m[id];
  const one = (ms, q, e) => { ms.k++; burst(q, 1.6, e, 9); G.sfx.done(); G.dirty(); };

  // ================================================================== Fine: a street that is holding it in
  const lidMesh = () => en('lid', m => { m.add(GEO.CYL, 0xaab2bd, 0, 0.02, 0, 0, 0, 0, 0.44, 0.04, 0.44); m.add(GEO.SPHERE, 0x2a2e37, 0, 0.08, 0, 0, 0, 0, 0.08, 0.07, 0.08); });
  act('giggles', {
    e: '😂', far: 80,
    set(r, step, ms) {
      r.list = []; for (let i = 0; i < 4; i++) { const q = roam(7, 26, (x, z) => r.list.every(o => near2(o, { x, z }) > 5)) || clearSpot(P(), i * 1.6, 8); if (q) r.list.push(Object.assign(person(r, folk(i + ms.k), q.x, q.z), { s: 'hold', puff: 0, say: rnd(0, 3) })); }
      if (!r.list.length) return false; const q = roam(14, 30) || r.c; r.sh = person(r, ST.kit && D.STORY.SIDES.fine.staff ? D.STORY.SIDES.fine.staff[0] : 'm4', q.x, q.z, [1.0, 0.88, 0.7, 0.8]); r.lid = lidMesh(); hold(r.sh.obj, r.lid); holdL(r.sh.obj, en('meter', m => { m.box(0.1, 0.17, 0.05, 0x2f9f8a, 0, 0.09, 0); m.box(0.08, 0.06, 0.01, 0xfff6e0, 0, 0.12, -0.03); m.add(GEO.SPHERE, 0x2a2e37, 0, 0.21, 0, 0, 0, 0, 0.06, 0.06, 0.06); })); r.i = 0;
      U.toast('🤫 They are all holding a laugh in. Get to them before the Shusher does. It is catching!');
    },
    tick(r, dt, ms, step) {
      for (const q of r.list) {
        q.t += dt; q.say -= dt;
        if (q.s === 'hold') { q.puff = min(1, q.puff + dt * 0.12); inflate(q.obj, 1 + q.puff * 0.24 * (1 + sin(q.t * 17) * 0.12)); if (dist(q) < 12) face(q, P()); anim(q, 0, dt, 'eHold'); if (q.say < 0) { q.say = rnd(4, 8); if (dist(q) < 22) say(q.obj, pick(L.giggles.hold), 2); } }
        else if (q.s === 'laugh') { q.lt += dt; inflate(q.obj, 1 + max(0, 0.3 - q.lt) + abs(sin(q.lt * 8)) * 0.04); anim(q, 0, dt, q.lt % 3.4 < 2 ? 'eRoar' : 'cLaugh'); if (q.lt < 4 && (q.ha = (q.ha || 0) - dt) < 0) { q.ha = 0.34; chirp(rnd(330, 620), rnd(260, 420), 0.09, 'triangle', 0.05); burst(q, 1.7, '😂', 1, { spread: 1.5, up: 4 }); } if (q.lt > 7 && ms.k < step.n) { const s = roam(9, 26, (x, z) => r.list.every(o => o === q || near2(o, { x, z }) > 5)); if (s && r.list.filter(o => o.s === 'hold').length < min(3, step.n - ms.k)) { drop(r, q.obj); Object.assign(q, person(r, folk(ms.k + 5 + (r.n = (r.n || 0) + 1)), s.x, s.z), { s: 'hold', puff: 0, say: 1 }); } } }
        else { q.lt += dt; anim(q, 0, dt, 'cFold'); if (q.lt > 9) { q.s = 'hold'; q.puff = 0; } }
      }
      const h = r.sh; h.say = (h.say || 0) - dt;
      if (r.fin != null || r.lastT) { r.lastT = (r.lastT || 0) + dt; anim(h, 0, dt, r.lastT < 1.6 ? 'eHold' : 'eRoar'); return; }
      const t = r.list.filter(q => q.s === 'hold' && q.puff > 0.25).sort((a, b) => near2(a, h) - near2(b, h))[0];
      if (h.lay > 0) { h.lay -= dt; anim(h, 0, dt, 'dPut'); if (h.lay <= 0 && h.on && h.on.s === 'hold') { h.on.s = 'lid'; h.on.lt = 0; inflate(h.on.obj, 1.12); pop(h.on, 2.6, 'CLONK!', '#d9ccb4', 1.2); chirp(260, 200, 0.3, 'square', 0.05); say(h.obj, next(L.giggles.lid, r.i++), 2); } }
      else if (t) { if (walk(h, t, 2.5, dt, 1.1) <= 1.15) { h.lay = 1.2; h.on = t; } else if (h.say < 0) { h.say = rnd(3, 6); say(h.obj, pick(L.giggles.shush), 2); burst(h, 1.9, '🤫', 1, { spread: 0.4, up: 2 }); } }
      else anim(h, 0, dt, 'dHush');
    },
    use(r, ms) { const q = closest(r.list.filter(q => q.s === 'hold')); return q && dist(q) < 3.2 && { t: next(L.giggles.me, ms.k), fn: () => { turnTo(q); mime('sJump' in W.poses ? 'cRobot' : 'cRobot', 1.3); S.laugh(r, q, ms); } }; },
    goal: r => arrow(closest(r.list.filter(q => q.s === 'hold')), 'somebody about to burst', '🤭'),
    fin: 3.4, done(r) { const h = r.sh; L.giggles.last.forEach((l, i) => later(0.3 + i * 1.1, () => { if (h.obj.parent) { say(h.obj, l, 1.6); if (i === 2) { burst(h, 2, '😂', 12, { spread: 5, up: 7 }); h.obj.userData.held && (h.obj.userData.held.visible = false); shake(0.3); } } })); },
  });
  S.laugh = function (r, q, ms) {   // and it is catching
    if (q.s !== 'hold') return; q.s = 'laugh'; q.lt = 0; say(q.obj, next(L.giggles.go, ms.k), 3); pop(q, 2.7, 'HA HA HA!', '#ffc21f', 1.6); one(ms, q, '😂'); W.colorWave(q.x, q.z, { max: 60, life: 1.8 }); shake(0.12);
    const o = r.list.filter(o => o.s === 'hold' && near2(o, q) < 9)[0]; if (o && Math.random() < 0.6) later(0.9, () => { if (r.fin == null && o.obj.parent) S.laugh(r, o, ms); });
  };

  // ------------------------------------------------------------------ a band called Medium
  const horn = (m, x) => { m.add(GEO.CYL, 0xe0a126, 0, 0.02, -0.1, 1.5708, 0, 0, 0.03, 0.42, 0.03); m.add(GEO.CONE, 0xe0a126, 0, 0.02, -0.34, 1.5708, 0, 0, 0.2, 0.16, 0.2); };
  const BANDS = [['busker', 'eTrumpet', o => hold(o, en('trumpet', horn)), 392, 'sawtooth'], ['m17', 'eTuba', o => { const t = en('tuba', m => { m.add(GEO.CYL, 0xc98a2a, 0, 0.1, 0.1, 0, 0, 0, 0.3, 0.5, 0.3); m.add(GEO.CONE, 0xe0a126, 0, 0.5, 0.05, 3.14, 0, 0, 0.5, 0.3, 0.5); }); holdL(o, t); }, 98, 'square'],
    ['w18', 'eDrum', o => { const d = en('drum', m => { m.add(GEO.CYL, 0xc8362a, 0, 0, 0, 0, 0, 0, 0.5, 0.4, 0.5); m.add(GEO.CYL, 0xf4f1ea, 0, 0.21, 0, 0, 0, 0, 0.48, 0.02, 0.48); }); d.position.set(0, 1.0, -0.38); (o.userData.body || o).add(d); hold(o, en('drumstick', m => m.box(0.03, 0.03, 0.4, 0xc99a5b, 0, 0, -0.18))); holdL(o, en('drumstick')); }, 150, 'noise'],
    ['w9', 'eTing', o => { hold(o, en('beater', m => m.box(0.015, 0.015, 0.2, 0xb9c0ca, 0, 0, -0.1))); holdL(o, en('triangle', m => { for (let i = 0; i < 3; i++) m.box(0.2, 0.015, 0.015, 0xb9c0ca, [0, 0.05, -0.05][i], [-0.3, -0.2, -0.2][i], 0, 0, 0, [0, 1.05, -1.05][i]); })); }, 1976, 'sine'], ['m13', 'cWatch', o => hold(o, 'satchel'), 0, '']];
  act('band', {
    e: '🎚️', room: 2.4, far: 70,
    set(r) {
      r.list = BANDS.map((b, i) => { const a = -0.95 + i * 0.475, q = { x: r.c.x + sin(a) * 4.6, z: r.c.z - cos(a) * 4.6 }, s = W.clearAt(q.x, q.z, 0.4) ? q : clearSpot(r.c, a - 1.57, 4.2); const o = Object.assign(person(r, b[0], s.x, s.z), { b, i, v: 1, want: 1, out: 0 }); if (b[0] === 'busker') hold(o.obj, null); b[2](o.obj); face(o, r.c); return o; });
      r.f = person(r, 'fine', r.c.x, r.c.z); hold(r.f.obj, 'baton'); r.f.obj.rotation.y = 0; r.cd = 2; r.beat = 0; r.said = 3;
      U.toast('🎚️ Ms. Fine wants "medium". Somebody gets too loud? Calm them. Somebody nods off? Wake them. (E next to them)');
    },
    tick(r, dt, ms, step) {
      r.cd -= dt; r.said -= dt; const out = r.list.filter(q => q.want !== 1), pace = max(2.2, 4.4 - ms.k * 0.22);
      if (r.cd <= 0 && out.length < 2 && ms.k + out.length < step.n) { r.cd = pace; const q = pick(r.list.filter(q => q.want === 1 && q !== r.last)); if (q) { r.last = q; q.want = Math.random() < 0.5 ? 2 : 0; q.out = 0; say(q.obj, q.want === 2 ? L.band.loud[q.i] : pick(L.band.quiet), 2.4); } }
      for (const q of r.list) {
        q.v += (q.want - q.v) * min(1, dt * 2.5); const lo = q.v > 1.25, hi = q.v < 0.6; q.obj.scale.setScalar(q.k0 * (0.94 + q.v * 0.07 + (lo ? abs(sin(r.t * 10.4)) * 0.05 : 0)));
        anim(q, 0, dt * (lo ? 1.5 : 1), hi ? 'cYawn' : q.b[1]); if (q.want !== 1) { q.out += dt; if (q.out > 13) { q.out = 3; ms.k = max(0, ms.k - 1); say(r.f.obj, pick(L.band.off), 3); G.sfx.fail(); } }
        if (lo && (q.p = (q.p || 0) - dt) < 0) { q.p = 0.7; burst(q, 2, '💢', 2, { spread: 3, up: 4 }); } if (hi && (q.p = (q.p || 0) - dt) < 0) { q.p = 1.4; burst(q, 1.9, '💤', 1, { spread: 0.4, up: 1.6, grav: -1 }); }
      }
      r.beat -= dt; if (r.beat < 0) { r.beat = 0.3; r.n = (r.n || 0) + 1; const T = [0, 4, 7, 12, 7, 4, 5, 9][r.n % 8], near = clamp(1 - dist(r.c) / 45, 0, 1) * 0.035; for (const q of r.list) { const [, , , f, w] = q.b; if (!f || q.v < 0.25) continue; if (q.i === 1 ? r.n % 2 : q.i === 3 ? r.n % 4 : 0) continue; if (w === 'noise') synth().noise(0.05, near * q.v * 1.6, 900); else chirp(f * 2 ** (T / 12), f * 2 ** (T / 12), q.i === 3 ? 0.4 : 0.2, w, near * q.v * (q.i === 0 ? 0.5 : 0.9)); if (q.v > 0.7 && r.n % 3 === q.i % 3) burst(q, 2.1, '🎵', 1, { spread: 1.2, up: 2.5, grav: 1 }); } }
      const m = r.list.reduce((a, q) => a + q.v, 0) / 5; r.f.obj.rotation.x = 0; anim(r.f, 0, dt * (0.7 + m * 0.4), 'cConduct'); if (r.said < 0) { r.said = rnd(7, 11); say(r.f.obj, pick(L.band.fine), 2.6); }
    },
    use(r, ms) { const q = closest(r.list.filter(q => q.want !== 1)); if (!q || dist(q) > 2.9) return null; const loud = q.want === 2; return { t: loud ? '🤏 "A bit less!"' : '📢 "Wake up!"', fn: () => { turnTo(q); mime(loud ? 'dHush' : 'eShout', 0.9); q.want = 1; q.out = 0; say(q.obj, pick(loud ? L.band.less : L.band.more), 2); one(ms, q, loud ? '🎵' : '🎶'); pop(q, 2.5, loud ? 'A BIT LESS' : 'A BIT MORE', '#d9ccb4', 1); } }; },
    goal: r => { const q = closest(r.list.filter(q => q.want !== 1)); return q ? arrow(q, q.want === 2 ? 'too loud' : 'too quiet', q.want === 2 ? '💢' : '💤') : arrow(r.c, 'the band', '🎚️'); },
    fin: 3, done(r) { word('MEDIUM!', 'gold', 'all five of them'); for (const q of r.list) { q.want = 1; burst(q, 2, '🎉', 4); } },
  });

  // ================================================================== The Main Character: take nine
  const board = () => { const g = new THREE.Group(); g.add(en('clapboard', m => { m.box(0.36, 0.25, 0.02, 0x22252c, 0, 0.13, 0); })); const s = en('clapstick', m => m.box(0.36, 0.05, 0.025, 0xf4f1ea, 0.18, 0.02, 0)); s.position.set(-0.18, 0.27, 0); g.add(s); g.userData.stick = s; return g; };
  act('takes', {
    e: '🎬', room: 1.6, far: 60,
    set(r) {
      const f = W.player.face || 0, p = P(), sp = (a, d) => clearSpot(p, a, d), ang = atan2(-cos(f), -sin(f)); const a = sp(ang, 5), b = sp(ang + 0.42, 5.4), c = sp(ang - 0.45, 4.6);
      const ch2 = put(r, en('dirchair', m => { m.box(0.6, 0.05, 0.45, 0x22252c, 0, 0.62, 0); m.box(0.6, 0.3, 0.03, 0x22252c, 0, 1.0, 0.24); for (const x of [-0.3, 0.3]) m.box(0.04, 1.1, 0.04, 0xc99a5b, x, 0.55, 0.22); }), a.x + 0.9, a.z); ch2.rotation.y = atan2(ch2.position.x - p.x, ch2.position.z - p.z);
      r.d = person(r, 'star', a.x, a.z); hold(r.d.obj, en('megaphone', m => m.add(GEO.CONE, 0xf4f1ea, 0, 0, -0.2, 1.5708, 0, 0, 0.26, 0.4, 0.26))); const cam = put(r, en('filmcam', m => { m.box(0.25, 0.3, 0.5, 0x2a2e37, 0, 1.45, 0); for (let i = 0; i < 3; i++) m.box(0.04, 1.4, 0.04, 0x8a8a92, sin(i * 2.09) * 0.25, 0.7, cos(i * 2.09) * 0.25, cos(i * 2.09) * -0.2, 0, sin(i * 2.09) * 0.2); }), b.x, b.z); r.cam = { obj: cam, x: b.x, z: b.z }; r.op = person(r, 'm6', b.x + sin(atan2(b.x - p.x, b.z - p.z)) * 0.6, b.z + cos(atan2(b.x - p.x, b.z - p.z)) * 0.6, [1.3, 1.0, 0.35, 0.35]);
      r.s = person(r, 'w10', c.x, c.z, [1.3, 1.0, 0.35, 0.35]); r.bd = board(); hold(r.s.obj, r.bd); r.s.obj.userData.held = r.bd; r.gap = 1.2; r.sc = 0;
      U.toast('🎬 Listen to the director, and do exactly that. Quickly!');
    },
    tick(r, dt, ms, step) {
      const p = P(), pl = W.player, c = G.save.counters; for (const q of [r.d, r.op, r.s]) face(q, p); r.cam.obj.rotation.y = r.d.obj.rotation.y; anim(r.d, 0, dt, r.gap > 0 ? 'cFold' : 'eShout'); anim(r.op, 0, dt, 'cPhoto' in W.poses ? 'cScope' : null); anim(r.s, 0, dt, 'dShow');
      const st = r.bd.userData.stick; r.clap = max(0, (r.clap || 0) - dt); st.rotation.z = r.clap > 0.35 ? 0.75 : r.clap > 0 ? 0.75 * (r.clap - 0.25) / 0.1 : 0; if (st.rotation.z < 0) st.rotation.z = 0; if (r.clap > 0 && r.clap < 0.27 && !r.snap) { r.snap = 1; chirp(900, 300, 0.06, 'square', 0.07); burst(r.s, 1.6, '🎬', 2); }
      // what you did since the last frame
      const did = []; if (r.gr && !pl.grounded && pl.vy > 3) did.push('jump'); r.gr = pl.grounded; if (pl.dodge && !r.dg) did.push('dodge'); r.dg = !!pl.dodge; for (const [k, w] of [['farts', 'toot'], ['photos', 'photo']]) { if ((c[k] || 0) > (r[k] == null ? 1e9 : r[k])) did.push(w); r[k] = c[k] || 0; }
      const v = hypot(p.x - (r.px == null ? p.x : r.px), p.z - (r.pz == null ? p.z : r.pz)); r.px = p.x; r.pz = p.z;
      if (r.fin != null) return;
      if (r.gap > 0) { r.gap -= dt; if (r.gap <= 0) { const q = L.takes.list[ms.k % L.takes.list.length]; r.q = q; r.left = q[0] === 'nothing' ? 30 : 15; r.still = 0; r.far = dist(r.d); r.clap = 0.6; r.snap = 0; say(r.s.obj, next(L.takes.slate, ms.k), 1.4); say(r.d.obj, q[1], 6); word(q[1].replace(/ \(.\)$/, '').split(/[!:]/)[0] + '!', 'gold', q[1]); } return; }
      const q = r.q; if (!q) { r.gap = 0.1; return; } r.left -= dt; let ok = did.includes(q[0]), bad = !ok && did.length;
      if (q[0] === 'away') { ok = dist(r.d) - r.far > 8; bad = false; } if (q[0] === 'nothing') { if (did.length || v > 0.02) { if (r.still > 1.5) say(r.d.obj, 'That was something! Less!', 2); r.still = 0; } else r.still += dt; ok = r.still > 5; bad = false; if (r.still > 2.4 && !mine) mime('cShop', 2.6); }
      if (ok) { one(ms, p, '⭐'); say(r.d.obj, q[0] === 'nothing' ? '...' : next(L.takes.good, ms.k), 2.6); if (q[0] !== 'nothing') pop(p, 2.8, 'CUT! YES!', '#ffc21f', 1.4); r.gap = 2.6; r.q = null; }
      else if ((bad && !(r.cd > now())) || r.left <= 0) { r.cd = now() + 1.5; say(r.d.obj, r.left <= 0 ? 'Anybody? Hello? We are losing the... no, we are never losing the light.' : pick(L.takes.cut), 2.6); G.sfx.fail(); r.gap = 2.2; r.q = null; }
    },
    goal: r => arrow(r.q && r.q[0] === 'away' ? null : r.d, 'the director', '🎬'), fin: 1.8,
    end() {},
  });

  // ------------------------------------------------------------------ the queue
  act('queue', {
    e: '📮', far: 60, room: 1, near: 26,
    set(r, step, ms) {
      const a = W.agentOn(r.c.x, r.c.z, false); if (!a) return false; W.agentAdvance(a, 0.01, false); const d = W.agentPoint(a); r.ux = -d.ux; r.uz = -d.uz; r.c = { x: d.x, z: d.z }; r.gap = 1.05;
      const slot = i => ({ x: r.c.x + r.ux * i * r.gap, z: r.c.z + r.uz * i * r.gap }); r.slot = slot; r.list = [];
      for (let i = 0; i < step.n - ms.k; i++) { const s = slot(i); r.list.push(Object.assign(person(r, folk(i * 3 + 1), s.x, s.z), { pose: ['cWatch', 'cText', 'cFold', 'cYawn', 'cLunch', 'cListen', 'cCall'][i % 7], say: rnd(4, 14) })); } for (const q of r.list) if (q.pose === 'cText' || q.pose === 'cCall') hold(q.obj, 'phone');
      const s = slot(step.n - ms.k + 1); r.star = person(r, 'star', s.x, s.z); r.mark = put(r, shape('en_slot', m => { m.add(GEO.CYL, 0xffc21f, 0, 0.02, 0, 0, 0, 0, 0.9, 0.03, 0.9); m.add(GEO.CYL, 0xfff6e0, 0, 0.03, 0, 0, 0, 0, 0.7, 0.03, 0.7); }), s.x, s.z); r.go = 5; r.act = 4; r.out = 0;
      U.toast('📮 Stand on the yellow spot. Move up when the queue does. And keep an eye on the one behind you.');
    },
    tick(r, dt, ms, step) {
      const my = r.slot(r.list.length), d = dist(my), on = d < 0.85; r.mark.position.set(my.x, gy(my.x, my.z) + 0.02, my.z); r.mark.scale.setScalar(on ? 0.9 : 1 + sin(r.t * 5) * 0.08);
      r.list.forEach((q, i) => { const s = r.slot(i); q.say -= dt; if (walk(q, s, 1.6, dt, 0.08, q.pose) < 0.1) q.obj.rotation.y = atan2(r.ux, r.uz); if (q.say < 0) { q.say = rnd(12, 24); if (dist(q) < 14) say(q.obj, pick(L.queue.folk), 2.4); } });
      const b = r.slot(r.list.length + 1), s = r.star;
      if (r.fin == null && on) r.out = 0; else if (r.fin == null) { r.out += dt; if (r.out > 7 && r.list.length < step.n && ms.k > 0) { r.out = 0; ms.k--; const l = r.slot(r.list.length); const q = Object.assign(person(r, folk(ms.k + 4), l.x, l.z), { pose: 'cFold', say: 3 }); hold(q.obj, 'parcels'); r.list.push(q); U.toast(L.queue.lost); G.sfx.fail(); } }
      if (r.up > 0) {   // they have started: cheering, jumping, then a flip
        r.up += dt; s.obj.position.y = gy(s.x, s.z) + abs(sin(r.up * 6)) * 0.35; s.obj.rotation.x = r.up > 3.4 ? min(TAU, (r.up - 3.4) * 9) : 0; anim(s, 0, dt, 'cheer');
        if (r.up > 4.15) { r.up = 0; s.obj.rotation.x = 0; at(s); r.act = 5; r.go += 4; pop(s, 2.8, L.queue.flip, '#ffc21f', 1.6); burst(s, 2, '🎆', 10); for (const q of r.list.slice(-3)) later(rnd(0.3, 1.2), () => q.obj.parent && say(q.obj, pick(L.queue.huff), 2.6)); G.sfx.fail(); }
      } else { if (walk(s, b, 2, dt, 0.08, r.calmT > now() ? 'eProud' : 'cHips') < 0.1) s.obj.rotation.y = atan2(r.ux, r.uz); r.act -= dt; if (r.act < 0 && r.fin == null && r.list.length) { r.up = 0.01; r.act = rnd(5, 8); say(s.obj, next(L.queue.star, r.n = (r.n || 0) + 1), 3); } }
      if (r.fin != null) return;
      if (on && !(r.up > 0)) r.go -= dt; if (r.go < 0 && r.list.length) { r.go = 4.6; const q = r.list.shift(); r.gone = (r.gone || []).concat(Object.assign(q, { t: 0 })); hold(q.obj, 'envelope'); ms.k++; G.sfx.tick(); chirp(988, 988, 0.12, 'sine', 0.05); pop(r.slot(0), 2.6, 'NEXT!', '#ffffff', 1.1); G.dirty(); }
      for (const q of (r.gone || []).slice()) { q.t += dt; if (q.t < 1) anim(q, 0, dt, 'cheer'); else walk(q, { x: r.c.x - r.ux * 40, z: r.c.z - r.uz * 40 }, 1.7, dt); if (q.t > 9) { drop(r, q.obj); r.gone.splice(r.gone.indexOf(q), 1); } }
    },
    use(r) { return r.up > 0 && dist(r.star) < 3.4 && { t: '✋ "Just stand. Like this."', fn: () => { r.up = 0; r.star.obj.rotation.x = 0; at(r.star); r.act = rnd(6, 9); r.calmT = now() + 3; turnTo(r.star); mime('dHush', 0.8); say(r.star.obj, next(L.queue.calm, r.m = (r.m || 0) + 1), 3); burst(r.star, 1.8, '🧡', 3); G.sfx.pick(); } }; },
    goal: r => (r.up > 0 && dist(r.star) > 3 ? arrow(r.star, 'they have started', '🌟') : arrow(r.slot(r.list.length), 'your place', '📮')),
    fin: 1.4,
  });

  // ================================================================== The Evergreen Club: a yoga class that never breathed out
  act('puff', {
    e: '🧘', room: 4, far: 80,
    set(r, step, ms) {
      const n = step.n - ms.k; r.list = []; for (let i = 0; i < n; i++) { const a = i / n * TAU + 0.5, s = clearSpot(r.c, a, 3.4 + (i % 2) * 2.4), mat = put(r, en('mat', m => m.box(0.65, 0.02, 1.8, 0xff8fb0, 0, 0.01, 0)), s.x, s.z); mat.rotation.y = a; const q = Object.assign(person(r, folk(i * 2 + 3), s.x, s.z), { hx: s.x, hz: s.z, y: 0.3 + i * 0.28, fat: 1.7 + i * 0.05, a, say: rnd(1, 6), s: 'full' }); r.list.push(q); }
      r.te = person(r, 'w8', r.c.x, r.c.z, D.STORY.SIDES.club.wash); r.in = 5; U.toast('🧘 They have been breathing in for two hours. Get hold of a foot and let the air out. Somebody a bit high? Jump!');
    },
    tick(r, dt, ms) {
      r.in -= dt; if (r.in < 0 && r.fin == null) { r.in = rnd(7, 10); const l = pick(L.puff.teach); say(r.te.obj, l, 3); for (const q of r.list) if (q.s === 'full') { q.y = min(1.9, q.y + 0.35); q.fat = min(2.0, q.fat + 0.09); } chirp(300, 620, 0.7, 'sine', 0.04); }
      face(r.te, P()); anim(r.te, 0, dt, 'cYoga');
      for (const q of r.list) {
        q.t += dt; q.say -= dt;
        if (q.s === 'full') { q.f = (q.f || 1) + (q.fat - (q.f || 1)) * min(1, dt * 2); q.yy = (q.yy || 0) + (q.y - (q.yy || 0)) * min(1, dt); q.x = q.hx + sin(q.t * 0.4 + q.a) * 0.35; q.z = q.hz + cos(q.t * 0.33) * 0.35; inflate(q.obj, q.f); q.obj.position.set(q.x, gy(q.x, q.z) + q.yy + sin(q.t * 1.1) * 0.12, q.z); q.obj.rotation.y += dt * 0.25; q.obj.rotation.z = sin(q.t * 0.7) * 0.12; anim(q, 0, dt, 'eFloat'); if (q.say < 0) { q.say = rnd(5, 10); if (dist(q) < 18) say(q.obj, pick(L.puff.hold), 1.8); } }
        else if (q.s === 'fly') { // a balloon that got away
          q.ft += dt; const k = q.ft / 2.3, a = q.fa + q.ft * 6.5, rr = 0.6 + sin(min(1, k) * 3.14) * 3.2; q.f = 1 + (q.f0 - 1) * max(0, 1 - k); inflate(q.obj, q.f); q.x = q.hx + cos(a) * rr; q.z = q.hz + sin(a) * rr; q.obj.position.set(q.x, gy(q.hx, q.hz) + q.h0 * (1 - k) + sin(min(1, k) * 3.14) * 3.4, q.z); q.obj.rotation.set(sin(q.ft * 9) * 0.9, -a, cos(q.ft * 7) * 0.9); anim(q, 0, dt, 'air');
          if ((q.pf = (q.pf || 0) - dt) < 0) { q.pf = 0.09; chirp(rnd(130, 260) * (1.4 - k * 0.6), rnd(90, 160), 0.09, 'sawtooth', 0.045); W.burst(q.x, q.obj.position.y + 0.5, q.z, '💨', 1, { spread: 2, up: 1 }); }
          if (k >= 1) { q.s = 'down'; q.dt = 0; q.x = q.hx; q.z = q.hz; q.obj.rotation.set(0, q.a, 0); inflate(q.obj, 1); at({ obj: q.obj, x: q.x, z: q.z }); say(q.obj, next(L.puff.out, r.n = (r.n || 0) + 1), 3); pop(q, 2.4, 'AAAH.', '#ff9a7a', 1.3); G.sfx.bump(0.3); }
        } else { q.dt += dt; anim(q, 0, dt, q.dt < 3 ? 'eSprawl' : 'cStretch'); }
      }
    },
    use(r, ms) { const p = P(), q = closest(r.list.filter(q => q.s === 'full' && q.obj.position.y - p.y < 2.3)); return q && dist(q) < 2.6 && { t: '💨 Let the air out', fn: () => { turnTo(q); mime('cReach', 0.7); q.s = 'fly'; q.ft = 0; q.fa = rnd(0, 6.28); q.f0 = q.f; q.h0 = q.yy; one(ms, q, '💨'); pop(q, 2.6, 'PFFFFFFFT!', '#ff9a7a', 1.8); shake(0.15); } }; },
    goal: r => arrow(closest(r.list.filter(q => q.s === 'full')), 'somebody very round', '🎈'), fin: 3.6,
  });

  // ------------------------------------------------------------------ birthdays with party shoes
  const GCOL = [0xff5c8a, 0x4dc3e8, 0xffc21f, 0xa78bff, 0x5fd04a, 0xff8a3d];
  function gift(i) {
    const g = new THREE.Group(), c = GCOL[i % 6], b = en('gift', m => { m.box(0.62, 0.5, 0.62, 0xffffff, 0, 0.45, 0); m.box(0.12, 0.52, 0.64, 0xf4f1ea, 0, 0.45, 0); for (const s of [-1, 1]) { m.add(GEO.SPHERE, 0xffffff, s * 0.13, 0.5, -0.31, 0, 0, 0, 0.15, 0.17, 0.05); m.add(GEO.SPHERE, 0x1f1a3d, s * 0.13, 0.49, -0.335, 0, 0, 0, 0.06, 0.08, 0.03); } });
    if (W.paintedPiece) W.usePiece(b, 's_en_gift', c); g.add(b); const l = en('giftlid', m => { m.box(0.68, 0.12, 0.68, 0xffffff, 0, 0.05, 0); m.add(GEO.SPHERE, 0xf4f1ea, -0.12, 0.18, 0, 0, 0, 0.5, 0.26, 0.14, 0.12); m.add(GEO.SPHERE, 0xf4f1ea, 0.12, 0.18, 0, 0, 0, -0.5, 0.26, 0.14, 0.12); }); W.usePiece(l, 's_en_giftlid', c); l.position.y = 0.7; g.add(l);
    const legs = [-1, 1].map(s => { const q = en('giftleg', m => { m.add(GEO.CYL, 0x2a2e37, 0, -0.08, 0, 0, 0, 0, 0.06, 0.16, 0.06); m.add(GEO.SPHERE, 0xc8362a, 0, -0.17, -0.05, 0, 0, 0, 0.12, 0.08, 0.2); }); q.position.set(s * 0.16, 0.2, 0); g.add(q); return q; }); g.userData = { lid: l, legs, sayY: 1.6 }; return g;
  }
  act('gifts', {
    e: '🎁', far: 1e9,
    set(r) { r.list = []; r.cd = 0; },
    tick(r, dt, ms, step) {
      r.cd -= dt; const p = P();
      if (r.cd <= 0 && r.fin == null && r.list.filter(q => q.s === 'run').length < min(2, step.n - ms.k)) { r.cd = 0.6; const s = roam(9, 24); if (s) { const i = (r.i = r.i == null ? ms.k : r.i + 1); r.list.push({ obj: put(r, gift(i), s.x, s.z), x: s.x, z: s.z, s: 'run', t: 0, puff: 1, yaw: 0, say: 0.4, turn: 0 }); } }
      for (const q of r.list.slice()) {
        q.t += dt; q.say -= dt; const u = q.obj.userData;
        if (q.s === 'run') {
          const d = dist(q); if (d > 80) { drop(r, q.obj); r.list.splice(r.list.indexOf(q), 1); continue; }
          q.puff = clamp(q.puff + (d < 10 ? -dt * 0.16 : dt * 0.25), 0.25, 1); const sp = d < 10 ? 6.6 * q.puff : 1.3; q.turn -= dt; if (q.turn < 0) { q.turn = rnd(0.5, 1.1); q.off = rnd(-0.8, 0.8); }
          const want = d < 10 ? atan2(-(q.x - p.x), -(q.z - p.z)) + q.off : q.yaw + q.off * dt; q.yaw += atan2(sin(want - q.yaw), cos(want - q.yaw)) * min(1, dt * 6); const e = { x: q.x - sin(q.yaw) * sp * dt, z: q.z - cos(q.yaw) * sp * dt }, b = { x: e.x, z: e.z }; W.collide(e, 0.4); if (hypot(e.x - b.x, e.z - b.z) > 0.01) { q.yaw += 1.4 * (q.off > 0 ? 1 : -1); } q.x = e.x; q.z = e.z;
          q.ph = (q.ph || 0) + sp * dt * 5; q.obj.position.set(q.x, gy(q.x, q.z) + abs(sin(q.ph)) * 0.12, q.z); q.obj.rotation.set(0, q.yaw, sin(q.ph) * 0.13); u.legs.forEach((l, i) => { l.rotation.x = sin(q.ph + i * 3.14) * 0.9; }); u.lid.rotation.z = sin(q.ph * 2) * 0.05; u.lid.position.y = 0.7 + max(0, sin(q.ph * 2)) * 0.04;
          if (q.say < 0 && d < 16) { q.say = rnd(3, 6); say(q.obj, pick(L.gifts.run), 1.8); } if (d < 1.25 && abs(p.y - q.obj.position.y) < 1.8) S.unwrap(r, q, ms);
        } else { // open: the lid flies, a number rises
          const k = q.ot = q.ot + dt; u.lid.position.set(sin(q.yaw) * k * 0.9, 0.7 + k * 3.2 - k * k * 3.4, cos(q.yaw) * k * 0.9); u.lid.rotation.x += dt * 5; if (u.lid.position.y < 0.1) u.lid.visible = false; const w = 1 + sin(min(1, k * 3) * 3.14) * 0.25; q.obj.scale.set(w, 2 - w, w); u.legs.forEach(l => { l.rotation.x = -1.3; }); q.obj.position.y = gy(q.x, q.z) - 0.16; q.obj.rotation.z = 0;
          if (k > 7) { burst(q, 0.6, '✨', 4); drop(r, q.obj); r.list.splice(r.list.indexOf(q), 1); }
        }
      }
    },
    hit(r, ms, f, reach) { const q = closest(r.list.filter(q => q.s === 'run')); if (!q || dist(q) > reach + 0.7) return false; S.unwrap(r, q, ms); return true; },
    use(r, ms) { const q = closest(r.list.filter(q => q.s === 'run')); return q && dist(q) < 2.4 && { t: '🎁 Catch it!', fn: () => S.unwrap(r, q, ms) }; },
    goal: r => arrow(closest(r.list.filter(q => q.s === 'run')), 'a birthday', '🎁'), fin: 2.6,
  });
  S.unwrap = function (r, q, ms) { if (q.s !== 'run') return; q.s = 'open'; q.ot = 0; const o = next(L.gifts.open, ms.k); one(ms, q, '🎉'); burst(q, 1, '🎈', 5, { spread: 1, up: 3, grav: -1 }); pop(q, 2.1, String(o[0]) + '!', '#ff9a7a', 2); U.feed('🎁', 'Number ' + o[0] + ': ' + o[1]); for (let i = 0; i < 4; i++) later(i * 0.09, () => chirp(523 * 2 ** ([0, 4, 7, 12][i] / 12), 523 * 2 ** ([0, 4, 7, 12][i] / 12), 0.15, 'triangle', 0.06)); };

  // ================================================================== Careful: What-Ifs
  const cloud = () => en('whatif', m => { for (const [x, y, s] of [[0, 0, 0.6], [-0.26, -0.05, 0.42], [0.26, -0.05, 0.42], [0.08, 0.2, 0.4]]) m.add(GEO.SPHERE, 0x8f9bb3, x, y, 0, 0, 0, 0, s, s * 0.8, s * 0.8); for (const s of [-1, 1]) { m.add(GEO.SPHERE, 0xffffff, s * 0.12, 0.05, -0.27, 0, 0, 0, 0.17, 0.2, 0.08); m.add(GEO.SPHERE, 0x1f1a3d, s * 0.12, 0.03, -0.31, 0, 0, 0, 0.07, 0.08, 0.04); } });
  act('whatif', {
    e: '☁️', far: 1e9,
    set(r, step, ms) { r.list = []; for (let i = ms.k; i < step.n; i++) { const a = rnd(0, 6.28), p = P(), g = new THREE.Group(); g.add(cloud()); g.userData.sayY = 1.0; const q = { obj: put(r, g, p.x + cos(a) * 7, p.z + sin(a) * 7), x: p.x + cos(a) * 7, z: p.z + sin(a) * 7, i, step: 0, s: 1, t: rnd(0, 5), vx: 0, vz: 0, say: 1 + i * 2 }; r.list.push(q); } U.toast('☁️ They follow you. If you run, they grow. Turn round and ask them (E)!'); },
    tick(r, dt, ms) {
      const p = P(), v = min(20, hypot(p.x - (r.px == null ? p.x : r.px), p.z - (r.pz == null ? p.z : r.pz)) / max(dt, 1e-3)); r.px = p.x; r.pz = p.z; const live = r.list.filter(q => !q.oh);
      live.forEach((q, k) => { // the first one comes close, the others queue behind it, worrying
        q.t += dt; q.say -= dt; const d = dist(q); if (d > 60) { const s = K.front(-6); q.x = s.x; q.z = s.z; } const want = 2.1 + k * 1.9, pull = clamp((d - want) * 1.6, -3, 9), nx = (p.x - q.x) / (d || 1), nz = (p.z - q.z) / (d || 1); q.vx += (nx * pull - q.vx) * min(1, dt * 3); q.vz += (nz * pull - q.vz) * min(1, dt * 3); q.x += q.vx * dt; q.z += q.vz * dt;
        for (const o of live) if (o !== q) { const dd = near2(o, q); if (dd < 1.6 && dd > 0.01) { q.x += (q.x - o.x) / dd * dt * 1.5; q.z += (q.z - o.z) / dd * dt * 1.5; } }
        const base = [1.5, 1.15, 0.85, 0.6][q.step] || 0.6; q.big = clamp((q.big || 0) + (v > 4.5 && d > 2 ? dt * 0.45 : -dt * 0.3), 0, 1.4); const s = base * (1 + q.big); q.s += (s - q.s) * min(1, dt * 3);
        q.obj.scale.set(q.s * (1 + sin(q.t * 2.3) * 0.03), q.s * (1 - sin(q.t * 2.3) * 0.03), q.s); q.obj.position.set(q.x, gy(q.x, q.z) + 1.0 + q.s * 0.45 + sin(q.t * 1.7) * 0.1, q.z); q.obj.rotation.set(0.1, atan2(q.x - p.x, q.z - p.z), sin(q.t * 13) * 0.025);
        if (q.big > 1.1 && !(r.big > now())) { r.big = now() + 7; pop(q, 3.4, 'WHAT IF?!', '#9fb2d9', 1.8); say(q.obj, L.whatif.big, 2.8); chirp(120, 70, 0.7, 'sawtooth', 0.05); }
        else if (q.say < 0 && k === 0) { q.say = 6; say(q.obj, L.whatif.chain[q.i % L.whatif.chain.length][q.step], 5.2); } if ((q.rain = (q.rain || 0) - dt) < 0 && d < 25) { q.rain = 0.5; W.burst(q.x, q.obj.position.y - q.s * 0.3, q.z, '💧', 1, { spread: 0.3, up: 0 }); }
      });
      for (const q of r.list.slice()) if (q.oh) { q.oh += dt; const k = q.oh / 1.6; q.obj.scale.setScalar(max(0.05, q.s * (k < 0.2 ? 1 + k : 1.2 - k * 1.1))); q.obj.position.y += dt * 0.9; if (k >= 1) { W.burst(q.x, q.obj.position.y, q.z, '🌤️', 1, { spread: 0.2, up: 2, size: 1.1 }); drop(r, q.obj); r.list.splice(r.list.indexOf(q), 1); } }
    },
    use(r, ms) { const q = r.list.filter(q => !q.oh)[0]; if (!q || dist(q) > 4.6) return null; return { t: '☁️ "And then what?"', fn: () => { turnTo(q); mime('cPoint', 0.7); q.step++; q.big = 0; const c = L.whatif.chain[q.i % L.whatif.chain.length]; say(W.avatar, pick(L.whatif.me), 1.4); chirp(500 - q.step * 90, 420 - q.step * 90, 0.18, 'sine', 0.07); if (q.step >= 3) { say(q.obj, c[3], 3); q.oh = 0.01; later(1, () => { if (q.obj.parent) say(q.obj, pick(L.whatif.oh), 1.2); }); one(ms, q, '🌤️'); pop(q, 2.8, 'OH.', '#9fb2d9', 1.4); } else { q.say = 6; say(q.obj, c[q.step], 5); burst(q, 1.4, '💨', 3); } } }; },
    goal: r => arrow(r.list.filter(q => !q.oh)[0], 'a What-If', '☁️'), fin: 1.8,
  });

  // ------------------------------------------------------------------ Advanced Falling
  const deck = () => en('skate', m => { m.box(0.22, 0.02, 0.8, 0xe8453c, 0, 0.11, 0); for (const z of [-0.26, 0.26]) for (const x of [-0.08, 0.08]) m.add(GEO.CYL, 0xf4f1ea, x, 0.04, z, 0, 0, 1.5708, 0.08, 0.05, 0.08); });
  act('falls', {
    e: '🩹', room: 2, far: 90,
    set(r) {
      r.list = []; for (let i = 0; i < 4; i++) { const s = clearSpot(r.c, i * 1.6, 5 + i), q = Object.assign(person(r, folk(i * 2), s.x, s.z), { s: 'roll', a: W.agentOn(s.x, s.z, false), go: rnd(2, 5) + i * 1.5, t: 0, say: rnd(1, 4) }); q.bd = put(r, deck(), s.x, s.z); r.list.push(q); }
      const w = clearSpot(r.c, 4, 2); r.w = person(r, 'careful', w.x, w.z); r.w.say = 2; r.k = person(r, 'kai', w.x + 0.9, w.z); U.toast('🛹 Do NOT stop anybody. Wait until they are on the ground, then help them up.');
    },
    tick(r, dt, ms) {
      const p = P(); r.w.say -= dt; face(r.w, closest(r.list) || p); const down = r.list.some(q => q.s === 'down'); anim(r.w, 0, dt, down ? 'cClap' : 'eHold'); face(r.k, r.c); anim(r.k, 0, dt, down ? 'cheer' : 'cFold'); if (r.w.say < 0) { r.w.say = rnd(6, 10); say(r.w.obj, down ? L.falls.warden[3] : pick(L.falls.warden), 2.6); }
      for (const q of r.list) {
        q.t += dt; q.say -= dt;
        if (q.s === 'roll') {
          const v = 2.4 + min(2.4, q.t * 0.5); if (q.a) { W.agentAdvance(q.a, v * dt, false); const o = W.agentPoint(q.a); if (near2(o, r.c) > 22) q.go = min(q.go, 0.4); q.x = o.x; q.z = o.z; q.yaw = atan2(-o.ux, -o.uz); } const k = clamp(q.t / (q.t + max(0.01, q.go)), 0, 1), w = sin(q.t * 7) * 0.2 * k; q.go -= dt;
          q.bd.position.set(q.x, gy(q.x, q.z), q.z); q.bd.rotation.set(0, q.yaw, w * 0.4); q.obj.position.set(q.x, gy(q.x, q.z) + 0.12, q.z); q.obj.rotation.set(0, q.yaw + 0.9, w); anim(q, 0, dt, 'eWobble'); if (q.say < 0) { q.say = 9; if (dist(q) < 22) say(q.obj, pick(L.falls.roll), 1.8); } if ((q.rl = (q.rl || 0) - dt) < 0 && dist(q) < 20) { q.rl = 0.16; synth().noise(0.05, 0.012, 260); }
          if (q.go <= 0) { q.s = 'fall'; q.ft = 0; q.sx = -sin(q.yaw) * v; q.sz = -cos(q.yaw) * v; }
        } else if (q.s === 'fall') { // up, over, and down
          q.ft += dt; const k = min(1, q.ft / 0.75), h = sin(k * 3.14) * 0.9; q.x += q.sx * dt * (1 - k * 0.6); q.z += q.sz * dt * (1 - k * 0.6); q.obj.position.set(q.x, gy(q.x, q.z) + h, q.z); q.obj.rotation.set(-k * TAU, q.yaw, 0, 'YXZ'); anim(q, 0, dt, 'air'); q.bd.position.x += q.sx * dt * 1.6; q.bd.position.z += q.sz * dt * 1.6; q.bd.rotation.x += dt * 14; q.bd.position.y = gy(q.bd.position.x, q.bd.position.z) + h * 0.6;
          if (k >= 1) { q.s = 'down'; q.t = 0; q.obj.rotation.set(0, q.yaw, 0, 'XYZ'); q.bd.rotation.x = 3.14; q.bd.position.y = gy(q.bd.position.x, q.bd.position.z) + 0.12; at(q); pop(q, 2, pick(L.falls.down), '#ff7a1a', 1.6); burst(q, 0.4, '💨', 6); shake(0.12); G.sfx.bump(0.5); say(q.obj, pick(L.falls.sat), 3.2); }
        } else if (q.s === 'down') { anim(q, 0, dt, 'eSprawl'); if ((q.st = (q.st || 0) - dt) < 0) { q.st = 1.2; burst(q, 1.5, '💫', 1, { spread: 0.8, up: 1.4, grav: 1 }); } if (dist(q) > 60) q.s = 'up', q.t = 9; }
        else { face(q, p); anim(q, 0, dt, q.t < 1.6 ? 'cheer' : 'eProud'); if (q.t > 3 && r.fin == null) { q.s = 'roll'; q.t = 0; q.go = rnd(4, 8); q.a = W.agentOn(q.x, q.z, false); q.bd.rotation.x = 0; } }
      }
    },
    use(r, ms) { const l = closest(r.list.filter(q => q.s === 'down')); if (l && dist(l) < 2.6) return { t: '🩹 Help them up', fn: () => { turnTo(l); mime('cReach', 0.9); l.s = 'up'; l.t = 0; const pl = put(r, en('plaster', m => { m.box(0.3, 0.02, 0.09, 0xf0c9a0, 0, 0.01, 0); m.box(0.1, 0.025, 0.08, 0xfff6e0, 0, 0.01, 0); }), l.x, l.z, gy(l.x, l.z) + 1.5); pl.scale.setScalar(2); later(1.1, () => drop(r, pl)); one(ms, l, '🩹'); pop(l, 2.7, next(['STEGOSAURUS!', 'DIPLODOCUS!', 'T-REX!'], ms.k), '#ff7a1a', 1.2); say(l.obj, next(L.falls.up, ms.k), 2.6); } }; const q = closest(r.list.filter(q => q.s === 'roll')); return q && dist(q) < 2.2 && { t: '✋ (Let them.)', fn: () => { say(r.w.obj, L.falls.early, 2.4); G.sfx.fail(); } }; },
    goal: r => { const q = closest(r.list.filter(q => q.s === 'down')); return q ? arrow(q, 'somebody on the ground', '🩹') : arrow(r.c, 'wait for it...', '🛹'); }, fin: 2.4,
  });

  // ================================================================== Greener: houses with only a front
  const front = () => en('front', m => { m.box(1.7, 4.6, 0.14, 0xf0d9a0, -1.35, 2.3, 0); m.box(1.7, 4.6, 0.14, 0xf0d9a0, 1.35, 2.3, 0); m.box(1.0, 2.85, 0.14, 0xf0d9a0, 0, 1.42, 0); m.box(1.0, 0.7, 0.14, 0xf0d9a0, 0, 4.25, 0); m.box(0.9, 1.9, 0.06, 0x2f8f3c, 0, 0.95, -0.09); for (const s of [-1, 1]) { m.box(0.9, 1.0, 0.05, 0xbfe6f5, s * 1.4, 1.6, -0.09); m.box(0.08, 2.4, 0.08, 0xc99a5b, s * 1.6, 1.1, 0.5, 0.45); } });
  act('fronts', {
    e: '🏠', far: 1e9,
    set(r) { r.list = []; r.cd = 0; },
    tick(r, dt, ms, step) {
      r.cd -= dt; const p = P(), up = r.list.filter(q => q.s === 'up');
      if (r.cd <= 0 && r.fin == null && up.length < min(2, step.n - ms.k)) { r.cd = 0.7; const s = W.randomWalkSpot(p.x, p.z, 12, 36, (x, z) => W.clearAt(x, z, 2.7) && r.list.every(o => hypot(o.x - x, o.z - z) > 12)) || W.randomWalkSpot(p.x, p.z, 10, 46, (x, z) => W.clearAt(x, z, 1.6) && r.list.every(o => hypot(o.x - x, o.z - z) > 9)); if (s) { const i = (r.i = r.i == null ? ms.k : r.i + 1), yaw = atan2(s.x - p.x, s.z - p.z), g = put(r, new THREE.Group(), s.x, s.z); g.rotation.y = yaw; const w = front(); g.add(w); const q = { x: s.x, z: s.z, yaw, g, w, s: 'up', t: 0, i, say: rnd(0, 2), fam: [] };
        for (let k = 0; k < 3; k++) { const f = Object.assign(person(r, [folk(i * 3), folk(i * 3 + 1), 'k' + (1 + i % 4)][k], 0, 0), { k }), lx = [-1.5, 1.5, 0.85][k], lz = k === 2 ? -1.5 : -1.1; f.x = s.x + cos(yaw) * lx + sin(yaw) * lz; f.z = s.z - sin(yaw) * lx + cos(yaw) * lz; at(f); f.obj.rotation.y = yaw; if (k === 0) hold(f.obj, 'bowl'); q.fam.push(f); } r.list.push(q); } }
      for (const q of r.list.slice()) {
        q.t += dt; q.say -= dt; if (dist(q) > 90) { drop(r, q.g); for (const f of q.fam) drop(r, f.obj); r.list.splice(r.list.indexOf(q), 1); continue; }
        if (q.s === 'up') { q.w.rotation.x = (q.nudge = max(0, (q.nudge || 0) - dt)) > 0 ? sin(q.nudge * 30) * 0.02 : 0; for (const f of q.fam) anim(f, 0, dt, ['cPosing', 'cLaugh', 'wave'][f.k]); if (q.say < 0 && dist(q) < 26) { q.say = rnd(3, 6); say(pick(q.fam).obj, pick(L.fronts.smile), 2); } }
        else if (q.s === 'fall') { // slowly, then all at once; it comes down over them, and the attic window is just big enough
          q.v += (0.35 + sin(q.a) * 4.2) * dt; q.a = min(1.5, q.a + q.v * dt); q.w.rotation.x = -q.a; for (const f of q.fam) anim(f, 0, dt, q.a > 0.25 ? 'cFrozen' : 'cPosing');
          if (q.a >= 1.5) { q.s = 'down'; q.t = 0; shake(0.8); G.sfx.bump(1); pop(q, 2.6, 'WHUMP!', '#3fbf3f', 2.2); const fx = q.x - sin(q.yaw) * 2.2, fz = q.z - cos(q.yaw) * 2.2; for (let k = 0; k < 4; k++) burst({ x: fx + rnd(-2, 2), z: fz + rnd(-2, 2) }, 0.3, '💨', 4, { spread: 4, up: 2 }); synth().noise(0.35, 0.16, 160); const lx = (p.x - q.x) * -sin(q.yaw) + (p.z - q.z) * -cos(q.yaw), sx = abs((p.x - q.x) * cos(q.yaw) - (p.z - q.z) * sin(q.yaw)); if (lx > 0.4 && lx < 4.6 && sx < 2) { pop(p, 2.8, pick(L.fronts.gap), '#ffffff', 1.6); G.addHappy(1); }
            for (const f of q.fam) { const s2 = 1; f.x += -sin(q.yaw) * 0; f.obj.position.y = gy(f.x, f.z) + 0.12 * s2; } later(0.7, () => { if (q.fam[0].obj.parent) { const f = pick(q.fam); say(f.obj, next(L.fronts.down, q.i), 3.2); } }); } }
        else { q.fam.forEach(f => anim(f, 0, dt, q.t < 0.8 ? 'cFrozen' : ['cYawn', 'cStretch', 'cLaugh'][f.k])); if (q.t > 16 && dist(q) > 16) { drop(r, q.g); for (const f of q.fam) drop(r, f.obj); r.list.splice(r.list.indexOf(q), 1); } }
      }
    },
    hit(r, ms, f, reach) {
      const q = closest(r.list.filter(q => q.s === 'up')); if (!q || dist(q) > 3.4 + reach * 0.4) return false; const p = P(), back = (p.x - q.x) * sin(q.yaw) + (p.z - q.z) * cos(q.yaw), side = abs((p.x - q.x) * cos(q.yaw) - (p.z - q.z) * sin(q.yaw)); if (side > 2.7 || abs(back) > reach + 1) return false;
      if (back < 0) { q.nudge = 0.4; if (!(r.no > now())) { r.no = now() + 3; say(q.fam[1].obj, pick(L.fronts.wrong), 2.8); U.toast('🏠 That is the front. Walk round to the back.'); } return true; } S.topple(r, q, ms); return true;
    },
    use(r, ms) { const q = closest(r.list.filter(q => q.s === 'up')); if (!q || dist(q) > 3) return null; const p = P(), back = (p.x - q.x) * sin(q.yaw) + (p.z - q.z) * cos(q.yaw); return back > 0.1 && { t: '🏠 Give it a push', fn: () => { W.player.face = W.player.heading = q.yaw; mime('ePush', 0.6); S.topple(r, q, ms); } }; },
    goal: r => { const q = closest(r.list.filter(q => q.s === 'up')); return q && { x: q.x + sin(q.yaw) * 1.4, z: q.z + cos(q.yaw) * 1.4, label: 'round the back', e: '🏠' }; }, fin: 3.4,
  });
  S.topple = (r, q, ms) => { if (q.s !== 'up') return; q.s = 'fall'; q.a = 0.02; q.v = 0; chirp(180, 60, 0.9, 'sawtooth', 0.05); pop(q, 4.8, 'CREEEAK...', '#c99a5b', 1.2); one(ms, q, '🧱'); };

  // ------------------------------------------------------------------ first prize for everybody
  act('plants', {
    e: '🪴', room: 4.2, far: 80,
    set(r, step, ms) {
      r.list = []; for (let i = 0; i < step.n; i++) { const a = i / step.n * TAU, s = clearSpot(r.c, a, 5), g = put(r, new THREE.Group(), s.x, s.z), k = i; if (k !== 4) g.add(en('pot', m => { m.add(new THREE.CylinderGeometry(0.25, 0.18, 0.4, 20), 0xc0683e, 0, 0.2, 0); m.add(GEO.CYL, 0x3a2a1c, 0, 0.39, 0, 0, 0, 0, 0.42, 0.03, 0.42); })); const pl = en('plant' + k, m => { m.add(GEO.CYL, 0x3f8f3a, 0, 0.5, 0, 0, 0, k === 0 ? 0.5 : 0, 0.06, 1, 0.06); m.add(GEO.SPHERE, [0x55c050, 0xffc21f, 0x7ad06a, 0x3f8f3a, 0xc8362a][k], k === 0 ? -0.24 : 0, 0.95, 0, 0, 0, 0, 0.4, 0.34, 0.34); }); pl.position.y = k === 4 ? 0 : 0.38; g.add(pl); g.rotation.y = atan2(s.x - r.c.x, s.z - r.c.z) + Math.PI;
        const o = person(r, folk(i * 2 + 7), s.x + cos(a) * 1.1, s.z + sin(a) * 1.1); face(o, r.c); r.list.push({ x: s.x, z: s.z, g, pl, k: i < ms.k ? 1 : 0, own: o, i, say: rnd(1, 9), done: i < ms.k }); }
      U.toast('🪴 Water one (E), and stay with it until it is done.');
    },
    tick(r, dt, ms) {
      for (const q of r.list) {
        q.say -= dt; const on = r.on === q; if (on) { if (dist(q) < 3.2) { q.k = min(1, q.k + dt * 0.36); if ((q.w = (q.w || 0) - dt) < 0) { q.w = 0.12; W.burst(q.x + rnd(-0.2, 0.2), gy(q.x, q.z) + 1.1, q.z + rnd(-0.2, 0.2), '💧', 1, { spread: 0.4, up: 0.5 }); chirp(500 + q.k * 500, 520 + q.k * 520, 0.07, 'sine', 0.035); } if (mine) mine.till = now() + 0.2; turnTo(q); } else { r.on = null; U.toast('🪴 ' + L.plants.stay); q.k = max(0, q.k - 0.2); } }
        const e = q.k, s = 0.12 + 0.88 * (e < 1 ? e + sin(e * 14) * 0.05 : 1 + sin(r.t * 2 + q.i) * 0.012); q.pl.scale.set(s * (0.7 + 0.3 * e), s, s * (0.7 + 0.3 * e)); q.pl.rotation.z = sin(r.t * 1.3 + q.i * 2) * 0.05 * (1 + (on ? 2 : 0)); q.pl.rotation.y = on ? (1 - e) * 5 : 0;
        if (on && q.k >= 1 && !q.done) { q.done = true; r.on = null; unmime(); one(ms, q, '🌼'); pop(q, 2.6, 'FIRST PRIZE!', '#3fbf3f', 1.5); say(q.own.obj, L.plants.up[q.i], 3); burst(q, 1.6, '🏆', 2); }
        const nb = r.list[(q.i + 1) % r.list.length]; if (q.done) face(q.own, q); else face(q.own, nb); anim(q.own, 0, dt, q.done ? (r.t % 6 < 1.4 ? 'cheer' : 'eProud') : 'cPeek'); if (q.say < 0 && !q.done) { q.say = rnd(8, 15); if (dist(q) < 16) say(q.own.obj, L.plants.them[q.i], 2.6); }
      }
    },
    use(r) { const q = closest(r.list.filter(q => !q.done)); return q && !r.on && dist(q) < 2.6 && { t: '💧 Water it', fn: () => { r.on = q; turnTo(q); mime('eWater', 9, 'can'); } }; },
    goal: r => (r.on ? null : arrow(closest(r.list.filter(q => !q.done)), 'a thirsty plant', '🪴')), fin: 2.6, end: () => unmime(),
  });

  // ================================================================== Buzz: somebody near you
  const sign = e => { const l = W.label(e, { size: 60, height: 0.6, bg: '#ffffff', fg: '#1f1a3d', border: '#a259ff' }); return l; };
  act('pairs', {
    e: '📱', far: 90,
    set(r, step, ms) {
      r.list = []; for (let i = ms.k; i < step.n; i++) for (let j = 0; j < 2; j++) { const s = [6, 4, 2.5].reduce((q, g) => q || roam(6, 34, (x, z) => r.list.every(o => near2(o, { x, z }) > g)), null) || clearSpot(P(), i * 2 + j + 1, 8 + i * 4 + j * 3); const q = Object.assign(person(r, folk(i * 4 + j * 5 + 1), s.x, s.z), { i, e: L.pairs.sign[i % 3], say: rnd(0, 6), s: 'type' }); hold(q.obj, 'phone'); q.l = sign(q.e); q.l.position.set(0, 2.2, 0); q.obj.add(q.l); q.obj.rotation.y = rnd(0, 6.28); r.list.push(q); }
      U.toast('📱 The sign over their head is what they are chatting about. Take one along to the other one with the same sign!');
    },
    tick(r, dt, ms) {
      const p = P(); r.cd = (r.cd || 0) - dt;
      for (const q of r.list) {
        q.say -= dt;
        if (q.s === 'type') { anim(q, 0, dt, 'cText'); if (q.say < 0) { q.say = rnd(6, 12); if (dist(q) < 18) { say(q.obj, pick(L.pairs.type), 2); chirp(1200, 1500, 0.05, 'sine', 0.02); } } }
        else if (q.s === 'lead') { const d = dist(q); if (d > 40) { q.s = 'type'; r.on = null; continue; } if (d > 1.7) walk(q, p, min(9, 2 + d), dt, 1.5); else anim(q, 0, dt, 'cText'); if (q.say < 0) { q.say = rnd(4, 7); say(q.obj, pick(L.pairs.lead), 2.2); }
          const o = r.list.find(o => o !== q && o.s === 'type' && near2(o, q) < 3); if (o && o.i === q.i) { r.on = null; for (const x of [q, o]) { x.s = 'met'; x.t = 0; x.l.visible = false; hold(x.obj, null); } q.o = o; o.o = q; const w = next(L.pairs.meet, ms.k); say(q.obj, w, 3); later(1.4, () => o.obj.parent && say(o.obj, 'Hi! Hi. HI!', 2.4)); one(ms, q, '💜'); pop(q, 2.8, 'IN PERSON!', '#c78bff', 1.6); W.colorWave(q.x, q.z, { max: 60, life: 1.8 }); } else if (o && r.cd < 0) { r.cd = 4; say(q.obj, L.pairs.wrong.replace('{e}', q.e), 2.6); } }
        else { q.t += dt; const o = q.o; if (near2(q, o) > 0.62 && q.t < 6) walk(q, o, 1.8, dt, 0.6); else { face(q, o); anim(q, 0, dt, q.t < 3.4 ? 'cHug' : q.t < 7 ? 'cLaugh' : 'cTalk'); } }
      }
    },
    use(r) { const q = closest(r.list.filter(q => q.s === 'type')); if (!q || dist(q) > 2.8 || (r.on && r.on.i === q.i)) return null; return { t: '🫴 "Come with me" ' + q.e, fn: () => { if (r.on) r.on.s = 'type'; r.on = q; q.s = 'lead'; q.say = 0.6; turnTo(q); mime('cReach', 0.6); G.sfx.pick(); } }; },
    goal: r => { const q = r.on ? r.list.find(o => o !== r.on && o.i === r.on.i) : closest(r.list.filter(q => q.s === 'type')); return arrow(q, r.on ? 'the other one, ' + r.on.e : 'somebody typing', r.on ? r.on.e : '📱'); }, fin: 3.4,
  });

  // ------------------------------------------------------------------ pass it on
  act('whisper', {
    e: '👂', far: 120,
    set(r) { r.crowd = []; },
    tick(r, dt, ms, step) {
      const p = P(); if (!r.q && r.fin == null && ms.k < step.n) { const s = roam(14, 30); if (s) { r.q = Object.assign(person(r, folk(ms.k * 3 + 2), s.x, s.z), { s: 'wait', t: 0 }); } }
      const q = r.q; if (q) { q.t += dt; face(q, p); if (q.s === 'wait') anim(q, 0, dt, dist(q) < 9 ? 'wave' : ['cSweep', 'cShop', 'cStretch', 'cIce', 'cGroove'][ms.k % 5]); else { anim(q, 0, dt, q.t < 1.5 ? 'cListen' : q.t < 3.4 ? 'eRoar' : 'cheer'); if (q.t > 1.5 && !q.said) { q.said = 1; say(q.obj, L.whisper.chain[q.n][1], 4.4); burst(q, 2, ['🧱', '🪿', '🫎', '🛏️', '🪜'][q.n], 7, { spread: 3, up: 5 }); chirp(400, 800, 0.2, 'triangle', 0.06); } if (q.t > 4 || r.fin != null) { r.crowd.push(q); hold(q.obj, ['brolly', 'basket', 'book', 'blanket', 'broom'][q.n]); r.q = null; } } }
      r.crowd.forEach((c, i) => { const a = i ? r.crowd[i - 1] : p, d = near2(c, a), v = d > 1.5 ? min(9.5, 1.5 + d * 1.6) : 0; if (dist(c) > 40) { const s = K.front(-5 - i); c.x = s.x; c.z = s.z; at(c); } if (v) walk(c, a, v, dt, 1.2); else { face(c, a); anim(c, 0, dt, 'cHop' in W.poses && i % 2 ? 'cHop' : 'cheer'); } if ((c.say2 = (c.say2 == null ? rnd(3, 8) : c.say2) - dt) < 0) { c.say2 = rnd(8, 15); say(c.obj, pick(L.whisper.along), 2.2); } });
    },
    use(r, ms) { const q = r.q; return q && q.s === 'wait' && dist(q) < 2.8 && { t: '👂 Whisper it', fn: () => { turnTo(q); mime('eWhisper', 1.4); q.s = 'told'; q.t = 0; q.n = ms.k; say(W.avatar, L.whisper.chain[ms.k][0], 2.4); one(ms, q, '💬'); } }; },
    goal: r => arrow(r.q && r.q.s === 'wait' ? r.q : null, 'tell this one', '👂'), fin: 5,
    done(r) { word('MOOSE!', 'gold', 'the whole street is coming'); },
  });

  // ================================================================== The Volume, Down: what was that?
  const beast = () => en('beast', m => { m.add(GEO.SPHERE, 0x2b2f55, 0, 1.6, 0, 0, 0, 0, 3, 3.6, 2); m.add(GEO.SPHERE, 0x2b2f55, 0, 3.2, 0, 0, 0, 0, 2, 1.8, 1.6); for (const s of [-1, 1]) { m.add(GEO.SPHERE, 0x2b2f55, s * 0.7, 4, 0, 0, 0, 0, 0.6, 0.8, 0.4); m.add(GEO.SPHERE, 0xfff3b0, s * 0.42, 3.3, -0.72, 0, 0, 0, 0.5, 0.55, 0.2); m.add(GEO.SPHERE, 0x1a1a2c, s * 0.42, 3.28, -0.82, 0, 0, 0, 0.16, 0.2, 0.08); } });
  function real(r, kind, x, z) {   // what it was all along
    if (kind === 'cat') { const g = put(r, new THREE.Group(), x, z), b = en('crisps', m => m.box(0.36, 0.26, 0.5, 0xe8453c, 0, 0.13, 0)), c = W.animal('cat', 0xd98a3a); c.position.z = -0.12; g.add(b, c); b.scale.setScalar(1.35); return { obj: g, x, z, an: dt => { g.rotation.z = sin(now() * 14) * 0.03; if (W.animateAnimal) W.animateAnimal(c, dt, 0); else W.animate(c, 0, dt); } }; }
    if (kind === 'pigeon') { const g = put(r, W.animal('pigeon'), x, z); g.scale.multiplyScalar(2.2); return { obj: g, x, z, an: dt => { W.animate(g, 0, dt); g.position.y = gy(x, z) + abs(sin(now() * 5)) * 0.06; } }; }
    if (kind === 'dmitri') { const q = person(r, 'dmitri', x, z); return Object.assign(q, { an: dt => anim(q, 0, dt, 'cListen') }); }
    const q = person(r, kind === 'kid' ? 'k3' : 'm18', x, z); if (kind === 'kid') hold(q.obj, en('trumpet', horn)); else hold(q.obj, 'broom'); return Object.assign(q, { an: dt => { anim(q, 0, dt, kind === 'kid' ? 'eTrumpet' : 'cSweep'); if (kind === 'blower' && Math.random() < dt * 4) burst(q, 0.4, '🍂', 1, { spread: 2, up: 2 }); } });
  }
  act('noises', {
    e: '🔦', far: 1e9,
    set(r) { r.olds = []; },
    tick(r, dt, ms, step) {
      const p = P(); if (!r.b && r.fin == null && ms.k < step.n && (r.cd = (r.cd || 0) - dt) < 0) { const s = roam(24, 40); r.cd = 0.5; if (s) { const o = put(r, beast(), s.x, s.z); r.b = { obj: o, x: s.x, z: s.z, i: ms.k, t: 0, sn: 1, sh: 0 }; r.b.real = null; } }
      const b = r.b; if (b) {
        b.t += dt; b.sn -= dt; const d = dist(b), q = L.noises.list[b.i % L.noises.list.length]; if (d > 100) { drop(r, b.obj); r.b = null; return; }
        if (!b.sh) { const near = clamp((d - 5) / 25, 0, 1); b.obj.rotation.set(0, atan2(b.x - p.x, b.z - p.z), sin(b.t * 1.3) * 0.06); b.obj.scale.set(1 + sin(b.t * 2.1) * 0.04, 0.55 + near * 0.55 + sin(b.t * 1.7) * 0.05, 1); b.obj.position.y = gy(b.x, b.z) - 0.1; if (b.sn < 0) { b.sn = 3.2; pop(b, 5, q[0], '#9fb2ff', 1.8); chirp(90 + b.i * 12, 55, 0.8, 'sawtooth', 0.05 * clamp(1.3 - d / 45, 0.2, 1)); if (Math.random() < 0.5) say(W.avatar, pick(L.noises.far), 2); }
          if (d < 4.6) { b.sh = 0.01; b.real = real(r, q[1], b.x, b.z); b.real.obj.rotation.y = b.obj.rotation.y; one(ms, b, '✨'); chirp(300, 900, 0.35, 'triangle', 0.07); mime('cScope', 1); } }
        else { b.sh += dt; const k = min(1, b.sh / 0.8); b.obj.scale.set(1 - k * 0.97, max(0.03, (1 - k) * 0.6), 1 - k * 0.97); if (k >= 1 && !b.said) { b.said = 1; drop(r, b.obj); pop(b, 2.2, '...OH.', '#ffffff', 1.2); U.feed('📋', q[2]); say(b.real.obj, q[3], 3.6); r.olds.push(b.real); r.b = null; r.cd = 3; } b.real.an(dt); }
      }
      for (const o of r.olds.slice()) { o.an(dt); if (dist(o) > 55) { drop(r, o.obj); r.olds.splice(r.olds.indexOf(o), 1); } }
    },
    goal: r => arrow(r.b && !r.b.sh ? r.b : null, 'something', '❔'), fin: 3.2,
  });

  // ------------------------------------------------------------------ small boss fights
  const FOE = { laundry: m => { for (let i = 0; i < 9; i++) m.add(GEO.SPHERE, [0x5b7fa8, 0xe8a0b0, 0xf4f1ea, 0x7fa88a][i % 4], cos(i * 2.4) * 0.5 * (1 - i / 12), 0.35 + i * 0.2, sin(i * 2.4) * 0.5 * (1 - i / 12), 0, 0, 0, 1.1 - i * 0.07, 0.6, 1.1 - i * 0.07); }, mug: m => { m.add(GEO.CYL, 0x4d8fb8, 0, 1, 0, 0, 0, 0, 1.5, 2, 1.5); }, envelope: m => { m.box(2.1, 1.5, 0.12, 0xf6efe2, 0, 0.75, 0); m.box(0.3, 0.3, 0.14, 0xe8453c, 0.75, 1.2, 0); } };
  const TIDY = { folded: m => { for (let i = 0; i < 4; i++) m.box(0.5, 0.1, 0.36, [0x5b7fa8, 0xe8a0b0, 0xf4f1ea, 0x7fa88a][i], 0, 0.06 + i * 0.11, 0); }, mugclean: m => m.add(GEO.CYL, 0x4d8fb8, 0, 0.15, 0, 0, 0, 0, 0.24, 0.3, 0.24), letteropen: m => m.box(0.4, 0.02, 0.5, 0xffffff, 0, 0.02, 0) };
  act('chores', {
    e: '🧺', room: 2, near: 24, far: 70,
    set(r, step, ms) { const m = clearSpot(r.c, 2, 3.4); r.m = person(r, 'max', m.x, m.z); r.m.say = 4; r.i = -1; r.cd = 0.6; },
    tick(r, dt, ms, step) {
      const p = P(); r.cd -= dt; r.m.say -= dt; face(r.m, r.b || p); anim(r.m, 0, dt, r.b && !r.b.win ? 'cheer' : 'cClap'); if (r.b && !r.b.win && r.m.say < 0) { r.m.say = rnd(6, 9); say(r.m.obj, pick(L.chores.max), 2.2); }
      if (!r.b && r.cd < 0 && ms.k < step.n && r.fin == null) { const q = L.chores.list[ms.k % 3], b = r.b = { x: r.c.x, z: r.c.z, q, hp: q[4].length, h0: q[4].length, t: 0, sq: 0, obj: put(r, new THREE.Group(), r.c.x, r.c.z) }; b.m = en(q[0], FOE[q[0]]); b.obj.add(b.m); b.obj.userData.sayY = 2.9; b.pl = W.foePlate(); b.pl.position.y = 2.75; b.obj.add(b.pl); U.banner('🧺 ' + q[2], ['It has been here since March.', 'It has been in the sink the whole time.', 'You put a plant on it.'][ms.k % 3], 'fail'); shake(0.3); G.sfx.bump(0.8); say(b.obj, q[5][0], 3); }
      const b = r.b; if (!b) return; b.t += dt; b.sq = max(0, b.sq - dt); b.obj.rotation.y = atan2(b.x - p.x, b.z - p.z);
      if (!b.win) { const f = 0.45 + 0.55 * b.hp / b.h0, w = 1 + sin(b.t * 3) * 0.025 + (b.sq > 0 ? sin(b.sq * 24) * 0.09 : 0); b.f = (b.f || 0.1) + (f - (b.f || 0.1)) * min(1, dt * 5); b.m.scale.set(b.f * w, b.f * (2 - w), b.f * w); b.m.position.y = max(0, sin(b.t * 2.2)) * 0.07; b.m.rotation.z = sin(b.t * 1.4) * 0.05; b.pl.userData.plate.set({ name: b.q[3] + ' ' + b.q[2], lvl: 99, pct: b.hp / b.h0, rank: 'boss' }, dt); }
      else { b.win += dt; const k = min(1, b.win / 0.7); if (b.tidy) { b.tidy.position.y = max(0, 1.4 - b.win * b.win * 5) + (k < 1 ? 0 : abs(sin(b.win * 6)) * max(0, 1.6 - b.win) * 0.1); b.tidy.rotation.y = b.win * 2; } if (b.win > 3.2 && ms.k < step.n) { drop(r, b.obj); r.b = null; r.cd = 0.3; } }
    },
    use(r, ms) { const b = r.b; if (!b || b.win || dist(b) > 3.4) return null; return { t: b.q[4][b.h0 - b.hp], fn: () => S.chore(r, b, ms) }; },
    hit(r, ms, f, reach) { const b = r.b; if (!b || b.win || dist(b) > reach + 1.6) return false; b.sq = 0.4; if (!(r.no > now())) { r.no = now() + 3; pop(b, 3, next(['0', 'POOF', 'NOPE'], ms.k), '#ffffff', 1.1); say(b.obj, 'You can\'t BONK me! You have to DO me!', 2.6); } return true; },
    goal: r => arrow(r.b && !r.b.win ? r.b : r.b ? null : r.c, 'it is looking at you', '🧺'), fin: 3.4,
  });
  S.chore = function (r, b, ms) {
    if (b.win) return; b.hp--; b.sq = 0.5; turnTo(b); mime(['dLay', 'cSweep', 'dSign'][ms.k % 3], 0.8); burst(b, 1.5, ['🧦', '🫧', '✉️'][ms.k % 3], 9, { spread: 4, up: 5 }); chirp(330 + (b.h0 - b.hp) * 90, 420 + (b.h0 - b.hp) * 110, 0.14, 'triangle', 0.07); shake(0.15); pop(b, 3.1, ['SWISH!', 'SQUEAK!', 'RUSTLE!'][ms.k % 3], '#ffc21f', 1.4);
    if (b.hp > 0) { say(b.obj, b.q[5][b.h0 - b.hp], 2.6); return; }
    b.win = 0.01; b.pl.visible = false; b.obj.remove(b.m); b.tidy = en(b.q[1], TIDY[b.q[1]]); b.obj.add(b.tidy); b.obj.userData.sayY = 1.2; word(L.chores.win[ms.k % 3], 'gold', 'by you, on a ' + (['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][G.save.day % 7])); one(ms, b, '✨'); burst(b, 1.6, '💨', 10, { spread: 5, up: 3 }); shake(0.5); G.sfx.level();
  };

  // ------------------------------------------------------------------ Thursday: a circle of chairs
  const chair = () => en('chair', m => { m.box(0.44, 0.04, 0.44, 0x4d8fb8, 0, 0.45, 0); m.box(0.44, 0.36, 0.04, 0x4d8fb8, 0, 0.78, 0.21); for (const x of [-0.19, 0.19]) for (const z of [-0.19, 0.19]) m.box(0.03, 0.45, 0.03, 0x8a8a92, x, 0.22, z); });
  const CHUMS = ['slime', 'goose', 'sock', 'bin', 'wisp', 'slime'];
  act('circle', {
    pre: CHUMS, e: '🪑', room: 2.6, far: 60, near: 26,
    set(r, step, ms) {
      const g = L.circle.guest, extra = Object.keys(g).filter(k => ended(k)).map(k => g[k]), who = L.circle.who.slice(0, step.n); for (let i = 0; i < min(3, extra.length); i++) who[step.n - 1 - i] = extra[i];
      const n = step.n + 1; r.list = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, x = r.c.x + sin(a) * 2.1, z = r.c.z + cos(a) * 2.1, c = put(r, chair(), x, z); c.rotation.y = a; if (i === 0) { r.seat = { x, z, a, obj: c }; continue; } const q = Object.assign(person(r, who[i - 1][0], x, z), { a, line: who[i - 1][1], i: i - 1, s: 'sit' }); q.obj.rotation.y = a; hold(q.obj, i % 2 ? 'cup' : null); const f = W.monster(D.MONSTERS[CHUMS[i - 1]] ? CHUMS[i - 1] : 'slime'), s = 0.34; f.scale.setScalar(s); put(r, f, x + cos(a) * 0.62 + sin(a) * 0.25, z - sin(a) * 0.62 + cos(a) * 0.25); f.rotation.y = a; q.f = f; q.fy = gy(f.position.x, f.position.z); r.list.push(q); }
      const u = clearSpot(r.c, 0.6, 3.6), ur = put(r, en('urn', m => { m.box(0.8, 0.05, 0.5, 0xc99a5b, 0, 0.72, 0); m.add(GEO.CYL, 0xaab2bd, 0, 1, 0, 0, 0, 0, 0.36, 0.5, 0.36); }), u.x, u.z); ur.rotation.y = atan2(u.x - r.c.x, u.z - r.c.z); r.turn = ms.k; U.toast('🪑 There is a chair for you.');
    },
    tick(r, dt, ms, step) {
      const p = P(), s = r.seat; if (r.on) { if (W.input.f || W.input.b || W.input.l || W.input.r || W.input.jump || !onFoot()) { r.on = false; if (W.pose === 'cSit') W.pose = null; } else { p.x = s.x; p.z = s.z; W.player.vel.set(0, 0, 0); W.player.face = W.player.heading = s.a; W.pose = r.nod > 0 ? 'cSitTalk' : 'cSit'; } } r.nod = max(0, (r.nod || 0) - dt);
      const cur = r.list[ms.k]; if (r.on && cur && r.fin == null) { if (cur.s === 'sit') { cur.s = 'talk'; cur.t = 0; const l = cur.line.replace(/^Star: /, ''); cur.len = clamp(l.length * 0.055, 4, 9); say(cur.obj, l, cur.len + 1.5); } cur.t += dt; if (cur.s === 'talk' && cur.t > cur.len) { cur.s = 'wait'; cur.t = 0; say(cur.obj, '...', 6); if (ms.k === 0) U.toast('🪑 ' + L.circle.wait); } }
      for (const q of r.list) { const me = q === cur && r.on; q.obj.rotation.y = q.a; anim(q, 0, dt, me && q.s === 'talk' ? 'cSitTalk' : 'cSit'); const j = me && q.s === 'talk' ? abs(sin(now() * 6)) * 0.12 : abs(sin(now() * 1.6 + q.i)) * 0.03; if (q.f) { q.f.position.y = q.fy + j; q.f.rotation.y = me ? atan2(q.f.position.x - q.x, q.f.position.z - q.z) : q.a; const k = q.s === 'done' ? 0.26 : 0.34; q.f.scale.setScalar(k + sin(now() * 2 + q.i) * 0.008); } }
    },
    use(r, ms) { if (!r.on) return dist(r.seat) < 2.2 && { t: '🪑 Sit down', fn: () => { r.on = true; G.sfx.tick(); } }; const q = r.list[ms.k]; return q && q.s === 'wait' && { t: '🙂 Nod', fn: () => { r.nod = 1; q.s = 'done'; say(q.obj, next(L.circle.nod, ms.k), 2.2); if (q.f) W.burst(q.f.position.x, q.f.position.y + 0.6, q.f.position.z, '🧡', 3, { spread: 0.8, up: 2, grav: 2 }); burst(r.seat, 1.6, '🙂', 1, { spread: 0.2, up: 2 }); ms.k++; G.sfx.pick(); G.dirty(); } }; },
    goal: r => (r.on ? null : arrow(r.seat, 'the empty chair', '🪑')), fin: 2.4, end(r) { if (W.pose === 'cSit' || W.pose === 'cSitTalk') W.pose = null; },
  });

  // ------------------------------------------------------------------ the big knob
  // (2027-01-01, the user: "i was not able to grab onto it and was not sure what to do ... clicking E just made me talk to her"): E takes the free handle before
  // any talking (only: cft-game.js findAll), then forward pushes the number down, back lets it up again, and a card says which. Nothing turns without your hands on it
  const RK = 3.1, STEP = 27.5 * Math.PI / 180;
  const grip = (r, k) => { const b = -r.val * STEP, o = k == null ? 0.52 : k; return { x: r.c.x - sin(b) * RK + cos(b) * o, z: r.c.z - cos(b) * RK - sin(b) * o, yaw: b + Math.PI / 2 }; };   // where you stand: behind the free handle
  const touch = () => matchMedia('(pointer: coarse)').matches;
  function help(r, t, h) { if (!r.card) { r.card = document.createElement('div'); r.card.className = 'cft-snag'; r.card.setAttribute('role', 'status'); r.card.innerHTML = '<b></b><span></span>'; const sh = U.canvas.parentElement; (sh.querySelector('.cft-hud') || sh).appendChild(r.card); } const k = t + h; if (r.cardK === k) return; r.cardK = k; r.card.children[0].textContent = t; r.card.children[1].textContent = h; }
  function letGo(r) { if (!r.held) return; r.held = false; if (W.pose === 'ePush' || W.pose === 'eHeave') W.pose = null; }
  act('dial', {
    e: '🎚️', room: 4.2, near: 34, far: 70,
    left: (step, ms, r) => (r.val == null ? 11 : Math.round(r.val)),
    set(r) {
      const base = put(r, en('knobbase', m => m.add(GEO.CYL, 0x3a3f4c, 0, 0.06, 0, 0, 0, 0, 7.8, 0.12, 7.8)), r.c.x, r.c.z); r.k = put(r, en('knob', m => { m.add(GEO.CYL, 0x5b6480, 0, 0.5, 0, 0, 0, 0, 4.6, 0.8, 4.6); m.box(0.2, 0.05, 1.8, 0xffffff, 0, 0.93, -1.2); m.box(6.2, 0.12, 0.12, 0xc99a5b, 0, 0.95, 0); m.box(0.12, 0.12, 6.2, 0xc99a5b, 0, 0.95, 0); }), r.c.x, r.c.z, gy(r.c.x, r.c.z) + 0.1); r.base = base;
      for (let i = 0; i <= 11; i++) { const l = W.label(String(i), { size: 60, height: i === 4 ? 0.95 : 0.7, bg: 'rgba(0,0,0,0)', fg: i === 0 ? '#d9ccb4' : i < 4 ? '#9fe6ff' : i < 7 ? '#7fe08a' : i < 10 ? '#ffc21f' : '#ff5a4a', stroke: '#1f1a3d' }), a = -i * 27.5 * Math.PI / 180; put(r, l, r.c.x - sin(a) * 3.6, r.c.z - cos(a) * 3.6, gy(r.c.x, r.c.z) + 0.75); }
      r.val = 11; r.list = ['max', 'rosa', 'busker'].map((w, i) => Object.assign(person(r, w, r.c.x, r.c.z), { h: i + 1, say: 2 + i * 4 })); r.low = false; r.ok = 0; r.zero = 0;
      r.ball = put(r, en('knobgrip', m => { m.add(GEO.SPHERE, 0xffc21f, 0, 0, 0, 0, 0, 0, 0.42, 0.42, 0.42); m.add(GEO.CYL, 0xff8a1a, 0, 0, 0.3, Math.PI / 2, 0, 0, 0.2, 0.34, 0.2); }), r.c.x, r.c.z); r.sign = put(r, W.label('E', { size: 60, height: 0.8, bg: '#ffc21f', fg: '#1f1a3d', border: '#1f1a3d' }), r.c.x, r.c.z);
    },
    tick(r, dt, ms, step) {
      const p = P(), d = dist(r.c);
      const I = W.input, pl = W.player; if (r.held && (I.jump || !onFoot() || d > 6 || r.fin != null)) letGo(r);
      const push = r.held ? clamp((I.f ? 1 : 0) - (I.b ? 1 : 0) + (abs(I.jy) > 0.25 ? I.jy : 0), -1, 1) : 0, slow = r.low && r.val > 3 && r.val < 5.4 ? 0.45 : 1;   // it goes heavy round the four: easy to stop there
      r.w = (r.w || 0) + (push * 1.9 * slow - (r.w || 0)) * min(1, dt * (push ? 5 : 14)); if (!push && abs(r.w) < 0.05) r.w = 0;
      const v0 = r.val; if (r.fin == null) r.val = clamp(r.val - r.w * dt, 0, r.low ? 4 : 11);   // on the way back it stops at the four by itself
      const dv = r.val - v0; r.sp = (r.sp || 0) + ((abs(dv) / max(dt, 1e-3)) - (r.sp || 0)) * min(1, dt * 6);
      const ha = -r.val * STEP, hx = r.c.x - sin(ha) * RK, hz = r.c.z - cos(ha) * RK, hy = gy(r.c.x, r.c.z) + 1.08;
      r.ball.position.set(hx, hy, hz); r.ball.rotation.y = ha; r.ball.scale.setScalar(r.held ? 0.85 : 1 + sin(now() * 5) * 0.14); r.sign.visible = !r.held && r.fin == null; r.sign.position.set(hx, hy + 0.85 + sin(now() * 3) * 0.1, hz);
      if (r.held) { const g = grip(r); r.gt = min(1, (r.gt || 0) + dt * 3.5); const k = r.gt < 1 ? min(1, dt * 12) : 1; p.x += (g.x - p.x) * k; p.z += (g.z - p.z) * k; pl.vel.set(0, 0, 0); pl.speed = 0; pl.face = pl.heading = g.yaw; W.pose = abs(r.w) > 0.25 ? 'eHeave' : 'ePush'; }
      const n = Math.round(r.val), go = touch() ? ['Stick up', 'Stick down', 'the stick'] : ['W', 'S', 'the keys'];
      if (r.fin != null) { if (r.card) r.card.hidden = true; }
      else { if (d < 12) help(r, '🎚️ ' + n + ' of 11', !r.held ? (d < 5.6 ? (touch() ? 'Tap the button' : 'Press E') + ' to grab the yellow handle.' : 'Go to the yellow handle.') : !r.low ? 'Hold ' + go[0] + ' to push it down, all the way.' : r.val < 3.4 ? 'Nought is too quiet. Hold ' + go[1] + ' until it says 4.' : 'That is it! Let go of ' + go[2] + '.'); if (r.card) r.card.hidden = d >= 12; }
      r.k.rotation.y = ha; if (abs(dv) > 0.001 && (r.tk = (r.tk || 0) + abs(dv)) > 0.25) { r.tk = 0; chirp(140 + r.val * 40, 130 + r.val * 40, 0.05, 'square', 0.03); }
      const still = r.val < 0.35; r.list.forEach(q => { const b = ha + q.h * Math.PI / 2; q.x = r.c.x - sin(b) * RK + cos(b) * 0.52; q.z = r.c.z - cos(b) * RK - sin(b) * 0.52; at(q); q.obj.position.y = gy(r.c.x, r.c.z) + 0.12; q.obj.rotation.y = b + Math.PI / 2; anim(q, 0, dt, r.sp > 0.15 ? 'eHeave' : still ? 'cFrozen' : 'ePush'); q.say -= dt; if (q.say < 0 && !still) { q.say = rnd(7, 13); say(q.obj, pick(r.low ? L.dial.up : L.dial.push), 2.2); } });
      if (still) { r.zero += dt; if (r.zero > 0.5 && !r.low) { r.low = true; ms.k = 2; for (const q of r.list) say(q.obj, L.dial.zero[q.h - 1], 3); U.banner('🤍 Nought', L.dial.none, 'fail'); later(3.4, () => { if (r.c) U.toast('🎚️ ' + L.dial.back); }); } }
      const nz = clamp(r.val / 11, 0, 1); if ((r.fx = (r.fx || 0) - dt) < 0 && !still) { r.fx = 0.35 + (1 - nz) * 1.6; const b = rnd(0, 6.28); W.burst(r.c.x + cos(b) * 2, gy(r.c.x, r.c.z) + 1.2, r.c.z + sin(b) * 2, r.val > 7 ? pick(['💥', '📢', '🚨']) : r.val > 2 ? '🎵' : '〰️', 1 + Math.round(nz * 2), { spread: 1 + nz * 4, up: 2 + nz * 5 }); if (r.val > 7) shake(0.05); }
      if (r.fin == null) { const good = r.low && r.val > 3.3 && r.val < 5.2; r.ok = good && abs(dv) < 0.004 ? r.ok + dt : 0; if (r.ok > 1.1) { ms.k = step.n; pop(r.c, 3.4, 'FOUR.', '#7fe08a', 2); W.colorWave(r.c.x, r.c.z, { max: 160, life: 3 }); G.sfx.done(); G.dirty(); for (const q of r.list) say(q.obj, q.who === 'busker' ? L.dial.good : 'Oh, that\'s nice.', 3); } }
    },
    use(r) { if (r.held) return { only: true, t: '🎚️ Let go of the handle', fn: () => letGo(r) }; return dist(r.c) < 5.6 && { only: true, t: '🎚️ Grab the handle', fn: () => { if (!onFoot()) { U.toast('🎚️ You need both feet on the ground for this. Get off first (V).'); return; } r.held = true; r.gt = 0; r.w = 0; W.player.vel.set(0, 0, 0); G.sfx.tick(); for (const q of r.list) say(q.obj, pick(L.dial.push), 2); } }; },
    goal: r => { const g = grip(r); return !r.held && dist(r.c) > 5 ? { x: g.x, z: g.z, label: 'the yellow handle', e: '🎚️' } : null; }, fin: 3, end(r) { letGo(r); if (r.card) { r.card.remove(); r.card = null; } },
  });

  // ------------------------------------------------------------------ two words
  act('badday', {
    pre: ['wisp', 'slime', 'ghost', 'goose'], e: '📞', far: 90, room: 1.4,
    set(r, step, ms) { r.ring = []; r.fr = []; r.lvl = ms.k; for (let i = 0; i < 9; i++) { const o = put(r, W.monster(pick(['wisp', 'slime', 'ghost', 'goose'].filter(k => D.MONSTERS[k]))), r.c.x, r.c.z); r.ring.push({ obj: o, a: i / 9 * TAU, t: rnd(0, 6), s: 0.1 }); } U.toast('🌩️ Here it comes. Leave the weapon. Two words are enough (E).'); r.nz = 1; },
    tick(r, dt, ms, step) {
      const p = P(); r.nz -= dt; r.grow = max(0, (r.grow || 0) - dt * 0.2); const k = r.fin != null || ms.k >= step.n ? step.n : ms.k, R0 = 5 + k * 0.9, S0 = (1.9 - k * 0.4) * (1 + (r.grow || 0));
      r.ring.forEach((q, i) => { q.t += dt; q.a += dt * (0.32 - k * 0.075); q.s += (max(0.3, S0) - q.s) * min(1, dt * 1.6); const cx = W.camera.position.x - p.x, cz = W.camera.position.z - p.z, cl = hypot(cx, cz) || 1, beh = max(0, (cos(q.a) * cx + sin(q.a) * cz) / cl - 0.55) * 14, rr = R0 + beh * q.s + sin(q.t) * 0.5, x = p.x + cos(q.a) * rr, z = p.z + sin(q.a) * rr;   // never between you and your own eyes
        q.obj.scale.setScalar(q.s); q.x = x; q.z = z; q.obj.position.set(x, gy(x, z) + abs(sin(q.t * (4 - k * 0.8))) * 0.4 * (1 - k * 0.22), z); q.obj.rotation.y = atan2(x - p.x, z - p.z); if (W.animateMonster) W.animateMonster(q.obj, dt, k < 3 ? 1.5 : 0); });
      if (r.nz < 0) { r.nz = 1.4 + k * 0.9; const q = pick(r.ring); if (k < step.n) { pop(q, 2 + q.s, k > 2 ? pick(L.badday.calm) : pick(L.badday.noise), k > 2 ? '#9fb2d9' : '#ff5a4a', max(0.8, 2 - k * 0.35)); chirp(rnd(70, 130), rnd(50, 80), 0.5, 'sawtooth', 0.05 * (1 - k * 0.2)); if (k < 2) shake(0.12); } }
      r.fr.forEach((f, i) => { const a = (W.player.face || 0) + [1.1, -1.1, 2.3, -2.3][i], to = { x: p.x - sin(a) * 1.35, z: p.z - cos(a) * 1.35 }; f.say -= dt; if (near2(f, to) > 0.5) { walk(f, to, min(9, 5 + near2(f, to) * 0.5), dt, 0.35); } else { f.here = f.here || 0.01; f.obj.rotation.y = atan2(f.x - p.x, f.z - p.z) + (i > 1 ? 0 : 0); anim(f, 0, dt, f.pose); } if (f.here && !f.said) { f.said = 1; if (f.thing) hold(f.obj, f.thing); say(f.obj, f.l[0], 4.4); burst(f, 1.8, '🧡', 4); f.say = 9; } if (f.here && f.say < 0 && f.said === 1) { f.said = 2; say(f.obj, f.l[1], 3.4); } });
    },
    use(r, ms, step) { if (ms.k >= step.n || r.fr.some(f => !f.here)) return null; return { t: '📞 "Bad day."', fn: () => { const w = L.badday.who[ms.k % 4], s = roam(12, 20) || K.front(-12); mime('cCall', 1.6, 'phone'); say(W.avatar, L.badday.me[0], 1.8); const f = Object.assign(person(r, w[0], s.x, s.z), { pose: w[1], thing: w[2], l: w[3], say: 9 }); hold(f.obj, null); r.fr.push(f); chirp(660, 660, 0.2, 'sine', 0.05); later(0.25, () => chirp(880, 880, 0.3, 'sine', 0.05)); ms.k++; G.dirty(); } }; },
    hit(r) { const q = r.ring.find(q => dist(q) < 4.5); if (!q) return false; r.grow = min(0.8, (r.grow || 0) + 0.22); q.a += 0.3; pop(q, 2 + q.s, 'BIGGER', '#ff5a4a', 1.4); if (!(r.no > now())) { r.no = now() + 4; U.toast('📞 ' + L.badday.swing); } return true; },
    goal: () => null, fin: 7, done(r) { W.colorWave(r.c.x, r.c.z, { max: 200, life: 4 }); },
  });

  // ------------------------------------------------------------------ something under the bench
  act('tame', {
    pre: ['wisp'], e: '🍪', room: 2, near: 26, far: 60,
    set(r) {
      const o = W.streetMesh('bench') || shape('en_bench', m => m.box(1.8, 0.05, 0.5, 0xa8743f, 0, 0.45, 0)); put(r, o, r.c.x, r.c.z); const p = P(); r.yaw = atan2(r.c.x - p.x, r.c.z - p.z); o.rotation.y = r.yaw;
      const f = put(r, W.monster('wisp'), r.c.x, r.c.z); f.scale.setScalar(0.42); f.userData.sayY = 1.6; r.f = { obj: f, x: r.c.x, z: r.c.z, t: 0, s: 'hide', out: 0 }; const d = clearSpot(r.c, 1, 3.4); r.rex = put(r, G.makeCastObj('rex') || W.animal('dog', 0x8a5a2b), d.x, d.z); r.rex.rotation.y = atan2(d.x - r.c.x, d.z - r.c.z); r.o = person(r, 'ollie', d.x + 0.9, d.z + 0.3); r.px = p.x; r.pz = p.z; r.say = 2;
    },
    tick(r, dt, ms) {
      const p = P(), f = r.f, v = min(20, hypot(p.x - r.px, p.z - r.pz) / max(dt, 1e-3)); r.px = p.x; r.pz = p.z; f.t += dt; r.say -= dt; r.v = (r.v || 0) + (v - (r.v || 0)) * min(1, dt * 5); const d = dist(r.c);
      W.animate(r.rex, 0, dt); face(r.o, r.c); anim(r.o, 0, dt, 'cPeek'); const lx = -sin(r.yaw), lz = -cos(r.yaw);
      if (r.b) { const far = 1.0 + ms.k * 0.32; r.b.position.set(r.c.x + lx * far, gy(r.c.x + lx * far, r.c.z + lz * far) + 0.03, r.c.z + lz * far);
        if (f.s === 'hide') { if (d < 2.6 || r.v > 4.5) { r.quiet = 0; if (r.say < 0) { r.say = 5; U.toast('🍪 ' + (d < 2.6 ? L.tame.wait : L.tame.fast)); say(f.obj, pick(L.tame.hide), 1.6); } } else { r.quiet = (r.quiet || 0) + dt; if (r.quiet > 1.6) { f.s = 'come'; say(f.obj, L.tame.out[0], 1.8); } } }
        else if (f.s === 'come') { f.out = min(1, f.out + dt * 0.55); if (d < 1.9 || (d < 7 && r.v > 6)) { f.s = 'hide'; r.quiet = 0; say(f.obj, 'eep!', 1.4); U.toast('🍪 ' + L.tame.fast); burst(f, 0.6, '💨', 4); } else if (f.out >= 1) { f.s = 'eat'; f.et = 0; } }
        else if (f.s === 'eat') { f.et += dt; r.b.scale.setScalar(max(0.05, 1.6 * (1 - f.et / 2.2))); if ((f.cr = (f.cr || 0) - dt) < 0) { f.cr = 0.4; synth().noise(0.05, 0.05, 2400); W.burst(f.x, gy(f.x, f.z) + 0.4, f.z, '🍪', 1, { spread: 0.7, up: 1.6, size: 0.25 }); } if (f.et > 2.2) { drop(r, r.b); r.b = null; f.s = 'hide'; f.stay = 1; one(ms, f, '🧡'); say(f.obj, next(L.tame.out, ms.k), 2); r.quiet = 0; } } }
      else if (f.s === 'hide' && f.stay && ms.k < 4) f.out = max(0.12 * ms.k, f.out - dt * 0.5);
      if (f.s === 'hide' && !f.stay) f.out = max(0, f.out - dt * 2.4); const far = 0.1 + f.out * (0.75 + ms.k * 0.32); f.x = r.c.x + lx * far; f.z = r.c.z + lz * far; f.obj.position.set(f.x, gy(f.x, f.z) + 0.06 + abs(sin(f.t * (f.s === 'come' ? 5 : 1.4))) * 0.05, f.z); f.obj.rotation.set(f.s === 'eat' ? sin(f.et * 14) * 0.12 : 0, r.yaw + (f.s === 'hide' ? sin(f.t * 0.8) * 0.5 : 0), f.s === 'hide' && !f.stay ? sin(f.t * 26) * 0.03 : 0); f.obj.scale.setScalar(0.36 + ms.k * 0.03);
    },
    use(r, ms) { if (r.b || ms.k >= 4) return null; const lx = -sin(r.yaw), lz = -cos(r.yaw), q = { x: r.c.x + lx * 1.4, z: r.c.z + lz * 1.4 }; return dist(q) < 3 && { t: '🍪 Put down a biscuit', fn: () => { turnTo(q); mime('dPut', 1.4); r.quiet = 0; r.f.stay = ms.k; r.b = put(r, en('biscuit', m => { m.add(GEO.CYL, 0xd9a55b, 0, 0.01, 0, 0, 0, 0, 0.11, 0.02, 0.11); }), q.x, q.z); r.b.scale.setScalar(1.6); G.sfx.pick(); if (!ms.k) U.toast('🍪 ' + L.tame.wait); } }; },
    goal: r => (r.b ? null : { x: r.c.x - sin(r.yaw) * 1.6, z: r.c.z - cos(r.yaw) * 1.6, label: 'the bench', e: '🍪' }), fin: 2,
  });

  // ------------------------------------------------------------------ a new one on the steps
  act('newone', {
    e: '🍳', room: 1.6, near: 26, far: 60,
    set(r) { r.q = Object.assign(person(r, 'robin', r.c.x, r.c.z), { say: 0.5, a: 0 }); r.pan = null; hold(r.q.obj, C.make('robinpan')); },
    tick(r, dt, ms, step) {
      const p = P(), q = r.q, d = dist(q), k = clamp(ms.k / step.n, 0, 1); q.say -= dt; q.t += dt;
      if (d > 1.8 && d < 9 && onFoot() && r.fin == null) { ms.k = min(step.n, ms.k + dt); }
      if (k < 0.62) { q.a += dt * (1.1 - k); const h = 0.5 + sin(q.t * 0.7) * 1.1; q.x = r.c.x + cos(q.t * 0.5) * h; q.z = r.c.z + sin(q.t * 0.6) * h; at(q); q.obj.rotation.y = q.a + sin(q.t) * 0.6; anim(q, 0, dt * (1 - k * 0.5), 'eSwing'); if ((q.w = (q.w || 0) - dt * (1 - k * 0.5)) < 0) { q.w = 1.25; if (d < 25) { synth().noise(0.12, 0.05, 700); W.burst(q.x - sin(q.obj.rotation.y) * 1.2, gy(q.x, q.z) + 1.1, q.z - cos(q.obj.rotation.y) * 1.2, '💨', 2, { spread: 2, up: 1 }); } } if (q.say < 0) { q.say = rnd(3, 5); say(q.obj, pick(L.newone.swing), 2.4); } }
      else { face(q, p); anim(q, 0, dt, 'eLower'); if (q.say < 0) { q.say = 3.4; say(q.obj, next(L.newone.slow, r.i = (r.i == null ? 0 : r.i + 1)), 2.8); } }
    },
    hit(r, ms) { if (dist(r.q) > 6) return false; ms.k = 0; r.i = null; pop(r.q, 2.6, '!', '#ff5a4a', 1.6); if (!(r.no > now())) { r.no = now() + 3; U.toast('🍳 ' + L.newone.scare); } return true; },
    goal: r => (dist(r.q) > 8 ? arrow(r.q, 'somebody with a pan', '🍳') : null), fin: 0.8,
  });

  S.tick = function (dt, still) { if (mine && (now() > mine.till || W.player.speed > 1.5 && W.pose === mine.pose && mine.pose !== 'eWater')) unmime(); };
  S.destroy = function () { unmime(); for (const n of S.acts) delete ST.ACTS[n]; };
  if (C && C.addProps) C.addProps({ robinpan(m) { m.add(C.body.G.CYL, 0x2a2e37, 0, 0, -0.42, 0, 0, 0, 0.3, 0.05, 0.3); m.add(C.body.G.CYL, 0x474c58, 0, 0.018, -0.42, 0, 0, 0, 0.26, 0.03, 0.26); m.box(0.035, 0.03, 0.34, 0x5b4636, 0, 0, -0.13); } });
  return S;
} };
})();
