/* City Fun Time: BIG SCENES, a plug-in file (2026-12-29). The large animated moments of the story: a wedding with guests and a flying
   bouquet, a birth, a coronation, a concert. cft-show.js (the engine) reads this list, so a new big scene = one new entry here.
   How to add one, with examples: docs/dev/big-scenes.md. Pictures of every beat: python -I tools/live/game_test.py --showshots OUTDIR

     'mission id:outro' (or :intro): {
       card    [emoji, words]     what you see while the set is built
       r       free room it needs, metres round the middle (flat, no street, no trees)
       cast    name: { at: [x, z], face: [x, z] | a name, pose, wear (an outfit: the real person in other clothes; 'wedding' = a white dress or a black suit), who (somebody in D.CAST under
               another name), animal + color, extra: a number (a passer-by, always the same one) + kid / outfit, hold: a prop, k: size, hide }
               me = you, sam = whoever you date.   x = right, z = towards the camera, metres
       things  [name, kind (below, or a prop of cft-street-acts.js), [x, z, height], { turn, tint, k, hide }]
       lines   what is said ('Rosa: ...'), voiced by tools/voice_missions.py
       beats   in order: { secs } a silent one, or { line: n } as long as that line. Each may have
                 cam   { a, b (from, to), la, lb (looks at: a point [x, y, z] or a name), fa, fb (lens: 25 close, 60 wide) }   or functions (t, k, S)
                 start(S)   once      tick(S, t, k)   every frame: t = seconds, k = 0..1
       tick(S, t)   all the time }
   S: go(name, x, z, secs, then pose) · pose(names, pose) · face(names, to) · at · up(name, m) · tilt · hold(name, prop) · on(name, prop) (on the head)
      move(thing, x, y, z, turn) · show(name, true/false) · mood(names, 'joy') · crowd([not these]) · fx(emoji, x, y, z, n, opts) · paper(x, y, z, n,
      {petal, col, up, spread, wide}) · firework(x, z, height) · tune(notes, {bpm}) · sfx('whoosh' | 'pop') · every(key, secs, f) · once(key, f) */
(function () {
'use strict';
window.CFTShows = function (K) {
  const { TAU, ease, D } = K, B = K.B, { sin, cos, abs, max, beat, ik, stand, bow, sitLegs, G } = B, PI = Math.PI;
  const BABY = (s, i) => window.CFT_DATA.calc.baby(s, i), LAST = s => s.kids.length > 0 && BABY(s, s.kids.length - 1);   // still a baby? It lies in the stroller then

  // ------------------------------------------------------------------ tunes (all of them old enough to belong to everybody)
  const TUNE = {
    bride: [[[-7, -4], 1], [[-2, 0], 0.75], [[-2, 0], 0.25], [[-2, 0], 2], [[-7, -4], 1], [[0, 3], 0.75], [[-3, -1], 0.25], [[-2, 0], 2], [[-7, -4], 1], [[-2, 0], 0.75], [[3, 5], 0.25], [[3, 5], 1], [[2, 5], 0.75], [[0, 3], 0.25], [[-2, 2], 1], [[-3, 0], 0.75], [[-2, 2], 0.25], [[0, 3], 2]],
    bells: [[[3, 10], 0.5], [[2, 9], 0.5], [[0, 7], 0.5], [[-2, 5], 0.5], [[3, 10], 0.5], [[2, 9], 0.5], [[0, 7], 0.5], [[-2, 5], 0.5], [[3, 7, 10], 2]],
    waltz: [[-9, 1], [-9, 1], [-5, 1], [-2, 1], [-2, 1], [[10, 14], 1], [[10, 14], 1], [null, 1], [[7, 10], 1], [[7, 10], 1], [null, 1], [-9, 1], [-9, 1], [-5, 1], [-2, 1], [-2, 1], [[10, 15], 1], [[10, 15], 1], [null, 1], [[8, 11], 1], [[8, 11], 1]],
    lullaby: [[-5, 0.5], [-5, 0.5], [-2, 2], [-5, 0.5], [-5, 0.5], [-2, 2], [-5, 0.5], [-2, 0.5], [3, 1], [2, 1], [0, 1], [0, 1], [-2, 1]],
    fanfare: [[-5, 0.34], [-5, 0.33], [-5, 0.33], [[0, 4], 1], [[-5, 0], 0.5], [[0, 4], 0.5], [[4, 7], 2]],
    joy: [[7, 1], [7, 1], [8, 1], [10, 1], [10, 1], [8, 1], [7, 1], [5, 1], [3, 1], [3, 1], [5, 1], [7, 1], [7, 1.5], [5, 0.5], [5, 2]],
    rock: [[[-17, -10, -5], 0.5], [[-17, -10, -5], 0.5], [[-14, -7, -2], 0.5], [[-12, -5, 0], 1], [[-17, -10, -5], 0.5], [[-17, -10, -5], 0.5], [[-14, -7, -2], 0.5], [[-11, -4, 1], 0.5], [[-12, -5, 0], 1], [[-17, -10, -5], 0.5], [[-14, -7, -2], 0.5], [[-12, -5, 0], 1], [[-14, -7, -2], 0.5], [[-17, -10, -5], 1.5]],
    polka: [[3, 0.5], [7, 0.5], [10, 0.5], [7, 0.5], [3, 0.5], [7, 0.5], [10, 1], [8, 0.5], [10, 0.5], [12, 0.5], [10, 0.5], [8, 0.5], [7, 0.5], [5, 1], [3, 0.5], [7, 0.5], [10, 0.5], [7, 0.5], [12, 0.5], [10, 0.5], [8, 0.5], [5, 0.5], [3, 1], [-2, 0.5], [3, 1]],
  };

  // ------------------------------------------------------------------ poses only these scenes need
  const poses = {
    sKneel(u, t, J) { u.body.position.y = -0.43; J.B.x = 0.02; J.L.x = 1.6; J.KL.x = -1.6; J.R.x = 0.05; J.KR.x = -1.6; J.AL.x = J.AR.x = 1.25 + sin(t * 1.3) * 0.03; J.AL.z = 0.2; J.AR.z = -0.2; J.EL.x = J.ER.x = 0.5; J.H.x = 0.35; },
    sGasp(u, t, J) { stand(u, t, J, { step: 0.03 }); const b = abs(sin(t * 8)) * 0.05; u.body.position.y += b; J.AL.x = J.AR.x = 1.0; J.AL.z = 0.28; J.AR.z = -0.28; J.EL.x = J.ER.x = 2.15; J.H.z = sin(t * 5) * 0.06; J.B.x = 0.05; },
    sJump(u, t, J) { const w = (t * 2.1) % 1, up = sin(w * PI); u.body.position.y = up * 0.3; J.KL.x = J.KR.x = -0.9 * up; J.L.x = J.R.x = 0.45 * up; J.AL.x = J.AR.x = 2.75; J.AL.z = -0.3; J.AR.z = 0.3; J.EL.x = J.ER.x = 0.25; J.H.x = 0.2; },
    sSwoon(u, t, J) { stand(u, t, J, { step: 0.03 }); J.AR.x = 0.75; J.AR.z = -0.42; J.ER.x = 1.75; J.AL.x = 0.3 + sin(t * 2) * 0.05; J.AL.z = -0.2; J.EL.x = 0.4; J.H.z = 0.14 + sin(t * 1.1) * 0.03; J.H.x = 0.05; J.B.x = 0.05; },   // a hand on the heart
    sHold(u, t, J) { stand(u, t, J, { step: 0.03 }); J.AL.x = J.AR.x = 0.95; J.AL.z = 0.16; J.AR.z = -0.16; J.EL.x = J.ER.x = 0.35; J.H.x = 0.02; J.H.z = sin(t * 0.8) * 0.05; },
    sKiss(u, t, J) { stand(u, t, J, { step: 0.05, fwd: 0.04 }); const s = ease(0, 1.1, t); J.B.x = -0.1 * s; J.AL.x = 0.62; J.AR.x = 0.8; J.AL.z = 0.1; J.AR.z = -0.1; J.EL.x = J.ER.x = 0.75; J.H.z = 0.24 * s; J.H.x = -0.05 * s; },
    sLifted(u, t, J) { J.L.x = -0.25; J.R.x = -0.4; J.KL.x = -1.1; J.KR.x = -0.75; J.B.x = -0.12; J.AL.x = 1.5; J.AR.x = 1.5; J.AL.z = 0.12; J.AR.z = -0.12; J.EL.x = J.ER.x = 0.5; J.H.x = 0.2; },
    sLifter(u, t, J) { stand(u, t, J, { w: 0.16, step: 0.08 }); J.B.x = 0.06; J.AL.x = J.AR.x = 1.35; J.AL.z = 0.1; J.AR.z = -0.1; J.EL.x = J.ER.x = 0.35; J.H.x = 0.25; },
    sWaltz(u, t, J) { const s = sin(t * 3.3 + 0.4); ik(u, s * 0.05, -0.03 - abs(s) * 0.03, 0.02, 0.1, 0.1 * cos(t * 3.3)); J.AL.x = 1.0; J.AL.z = -0.75; J.EL.x = 0.4; J.AR.x = 0.72; J.AR.z = -0.1; J.ER.x = 0.8; J.B.z = s * 0.06; J.H.z = s * 0.1; J.H.y = 0.12; },
    sVows(u, t, J) { stand(u, t, J); J.AL.x = 0.7; J.AR.x = 0.75; J.AL.z = 0.12; J.AR.z = -0.12; J.EL.x = 1.35; J.ER.x = 1.35; J.H.x = -0.22 + 0.24 * beat(t, 5, 2, 2.4, 4.2, 4.6); J.H.y = sin(t * 0.7) * 0.12; },   // reading from a little book
    sTears(u, t, J) { stand(u, t, J); const s = abs(sin(t * 6.5)) * 0.03; J.AR.x = 1.05; J.AR.z = -0.2; J.ER.x = 2.2 + sin(t * 4) * 0.08; J.AL.x = 0.35; J.EL.x = 1.2; J.AL.z = 0.12; J.B.x = -0.1 - s; J.H.x = -0.22 + s; J.H.z = 0.1; },
    sToss(u, t, J) { const a = ease(0, 0.9, t), b = ease(0.9, 1.25, t); stand(u, t, J, { down: 0.02 + 0.1 * a * (1 - b) }); J.AL.x = J.AR.x = 0.4 + a * 0.3 + b * 2.4; J.AL.z = 0.18; J.AR.z = -0.18; J.EL.x = J.ER.x = 0.6 - b * 0.4; J.B.x = -0.15 * a + 0.35 * b; J.H.x = b * 0.35; },
    sCatch(u, t, J) { const w = (t * 1.6 + u.seed) % 1, up = sin(w * PI); u.body.position.y = up * 0.22; J.KL.x = J.KR.x = -0.6 * up; J.L.x = J.R.x = 0.3 * up; J.AL.x = 2.4 + sin(t * 7) * 0.2; J.AR.x = 2.5 - sin(t * 6) * 0.2; J.AL.z = -0.2; J.AR.z = 0.2; J.EL.x = J.ER.x = 0.35; J.H.x = 0.35; },
    sCradle(u, t, J) { stand(u, t, J); const r = sin(t * 1.5); J.AL.x = 0.62; J.AR.x = 0.72; J.AL.z = 0.18; J.AR.z = -0.22; J.EL.x = 1.35; J.ER.x = 1.3; J.EL.z = 0.35; J.ER.z = -0.35; J.B.z += r * 0.045; J.H.x = -0.34; J.H.z = 0.08 + r * 0.04; },
    sPeek(u, t, J) { bow(u, 0.42 + sin(t * 1.4 + u.seed * 6) * 0.05, J, { step: 0.1 }); J.AL.x = J.AR.x = 0.15; J.EL.x = J.ER.x = 0.9; J.AL.z = -0.2; J.AR.z = 0.2; J.H.x = -0.05; J.H.z = sin(t * 0.9 + u.seed * 6) * 0.16; },
    sReel(u, t, J) { const s = ease(0, 0.25, t) * (1 - ease(1.2, 1.9, t)); stand(u, t, J, { step: 0.12, w: 0.13 }); J.B.x = 0.28 * s; J.AL.x = J.AR.x = 1.3 * s; J.AL.z = -0.9 * s; J.AR.z = 0.9 * s; J.EL.x = J.ER.x = 0.5; J.H.x = 0.15 * s; u.body.position.y += 0.06 * s; },
    sThrone(u, t, J) { u.body.position.y = -0.42; sitLegs(J, t, true); J.AL.x = 0.75; J.AR.x = 0.75; J.AL.z = -0.3; J.AR.z = 0.3; J.EL.x = J.ER.x = 0.75; J.B.x = 0.06; J.H.x = 0.05; J.H.y = sin(t * 0.7) * 0.35; },
    sRoyal(u, t, J) { poses.sThrone(u, t, J); J.AR.x = 2.0; J.AR.z = 0.35; J.ER.x = 0.9; J.ER.z = sin(t * 4) * 0.25; },
    sHomage(u, t, J) { bow(u, 0.95 * ease(0, 0.6, t) * (1 - ease(2.2, 3, t)), J, { step: 0.12 }); J.AR.x = 0.55; J.AR.z = -0.3; J.ER.x = 1.4; J.AL.z = -0.5; },
    sPlace(u, t, J) { stand(u, t, J, { fwd: 0.03 }); const s = ease(0, 1, t) * (1 - ease(2.4, 3, t)); J.AL.x = J.AR.x = 0.6 + 1.15 * s; J.AL.z = 0.1; J.AR.z = -0.1; J.EL.x = J.ER.x = 0.8 - 0.4 * s; J.H.x = -0.1 * s; },
    sSnip(u, t, J) { stand(u, t, J, { step: 0.1 }); const c = beat(t, 1.6, 0.3, 0.6, 0.7, 1); J.AL.x = J.AR.x = 1.15; J.AL.z = -0.24 * (1 - c) + 0.1; J.AR.z = 0.24 * (1 - c) - 0.1; J.EL.x = J.ER.x = 0.3; J.B.x = -0.12; J.H.x = -0.15; },
    sConga(u, t, J) { const s = sin(t * 5.4), c = cos(t * 5.4); ik(u, s * 0.06, -0.05 - abs(c) * 0.03, 0, 0.12, 0.13 * c); J.AL.x = J.AR.x = 1.35; J.AL.z = -0.05; J.AR.z = 0.05; J.EL.x = J.ER.x = 0.35; J.B.z = -s * 0.12; J.H.z = s * 0.14; },
    sHero(u, t, J) { u.body.position.y = 0.0; J.L.x = 1.5; J.R.x = 1.5; J.KL.x = -1.45 + sin(t * 3) * 0.15; J.KR.x = -1.45 - sin(t * 3) * 0.15; J.L.z = -0.2; J.R.z = 0.2; J.AL.x = 2.5 + sin(t * 4) * 0.2; J.AR.x = 2.5 - sin(t * 4.3) * 0.2; J.AL.z = -0.5; J.AR.z = 0.5; J.EL.x = J.ER.x = 0.3; J.H.y = sin(t * 0.9) * 0.4; },   // sitting on shoulders, both arms up
    sBear(u, t, J) { stand(u, t, J, { w: 0.13, step: 0.06 }); const b = abs(sin(t * 5.4)); u.body.position.y -= b * 0.02; J.AL.x = 2.6; J.AR.x = 2.6; J.AL.z = 0.05; J.AR.z = -0.05; J.EL.x = J.ER.x = 0.7; J.H.x = 0.05; },                // carrying them
    sStatue(u, t, J) { J.L.x = 0.35; J.KL.x = -0.35; J.R.x = -0.15; J.AR.x = 2.75; J.AR.z = 0.3; J.ER.x = 0.1; J.AL.z = -0.75; J.EL.z = 1.25; J.B.x = 0.05; J.H.x = 0.18; J.H.y = 0.25; },
    sPull(u, t, J) { const s = beat(t, 1.4, 0, 0.5, 0.7, 1.2); bow(u, -0.25 * s, J, { step: 0.2, w: 0.15, down: 0.08 }); J.AL.x = J.AR.x = 1.4 - s * 0.35; J.AL.z = 0.12; J.AR.z = -0.12; J.EL.x = J.ER.x = 0.2 + s * 0.9; },
    sDrums(u, t, J) { u.body.position.y = -0.4; sitLegs(J, t, false); J.L.z = -0.3; J.R.z = 0.3; const a = sin(t * 12), b = sin(t * 12 + PI); J.AL.x = 0.85 + a * 0.35; J.AR.x = 0.85 + b * 0.35; J.EL.x = 0.7 + a * 0.45; J.ER.x = 0.7 + b * 0.45; J.AL.z = -0.15 + 0.3 * sin(t * 1.5); J.AR.z = 0.15 + 0.3 * sin(t * 1.5); J.H.x = -abs(sin(t * 6)) * 0.3; J.H.y = sin(t * 1.5) * 0.4; },
    sShred(u, t, J) { B.P.cGuitar(u, t, J); const p = beat(t, 6, 2, 2.4, 4.2, 4.8); J.B.x = p * 0.38; J.H.x = 0.2 * p - abs(sin(t * 5.4)) * 0.25 * (1 - p); J.L.x += 0.3 * p; J.KL.x -= 0.5 * p; },
    sMosh(u, t, J) { const w = (t * 1.8 + (u.seed > 0.5 ? 0.12 : 0)) % 1, up = sin(w * PI); u.body.position.y = up * 0.2; J.KL.x = J.KR.x = -0.4 * up; J.L.x = J.R.x = 0.2 * up; J.AR.x = 2.6 + sin(t * 11) * 0.12; J.AR.z = 0.15; J.ER.x = 0.3; J.AL.x = u.seed > 0.4 ? 2.5 : 0.3; J.AL.z = -0.2; J.EL.x = 0.4; J.H.x = 0.15 - up * 0.3; },
    sSurf(u, t, J) { J.AL.x = 2.8 + sin(t * 2) * 0.15; J.AR.x = 2.8 - sin(t * 2.3) * 0.15; J.AL.z = -0.7; J.AR.z = 0.7; J.L.x = 0.15 + sin(t * 3) * 0.1; J.R.x = 0.15 - sin(t * 3) * 0.1; J.L.z = -0.15; J.R.z = 0.15; J.KL.x = J.KR.x = -0.25; J.H.x = 0.1; },   // lying on many hands
    sCarry(u, t, J) { stand(u, t, J); J.AL.x = J.AR.x = 2.85; J.AL.z = -0.08 + sin(t * 3 + u.seed * 6) * 0.05; J.AR.z = 0.08; J.EL.x = J.ER.x = 0.2 + abs(sin(t * 3 + u.seed * 6)) * 0.15; J.H.x = 0.35; },
    sPhone(u, t, J) { B.P.cCall(u, t, J); const w = abs(sin(t * 7)); u.body.position.y += w * 0.06; J.AL.x = 1.6 + sin(t * 6) * 0.6; J.AL.z = -0.5; },
  };

  // ------------------------------------------------------------------ what stands on the set (m = the builder of cft-street-acts.js props)
  const ring = (n, f) => { for (let k = 0; k < n; k++) f(k * TAU / n, k); };
  const FLOWER = [0xff9ec4, 0xffffff, 0xffd9e6, 0xffc21f, 0xf7a1c9, 0xfff6e0];
  const bloom = (m, c, x, y, z, s) => { ring(5, a => m.add(G.SPHERE, c, x + cos(a) * s * 0.42, y + sin(a) * s * 0.42, z, 0, 0, 0, s * 0.62, s * 0.62, s * 0.35)); m.add(G.SPHERE, 0xffc21f, x, y, z + s * 0.12, 0, 0, 0, s * 0.35, s * 0.35, s * 0.35); };
  const props = {
    // a corner of the nursery: a wall with a window, stars and a duck, and a round rug. tint 1: at night, with the moon in it
    nursery(m, night) { m.box(5.4, 2.7, 0.08, night ? 0x4a5f9e : 0x5a86a0, 0, 1.35, 0); m.box(5.4, 0.14, 0.12, 0xb9b4a8, 0, 0.07, 0.03); m.box(5.4, 0.05, 0.1, 0xb9b4a8, 0, 0.95, 0.03); m.box(5.4, 0.9, 0.09, night ? 0x3b4c84 : 0x7d7a72, 0, 0.5, 0.005);
      m.box(1.2, 1.1, 0.1, 0xb9b4a8, -1.3, 1.75, 0.02); m.box(1.06, 0.96, 0.11, night ? 0x16204a : 0x5fa8d6, -1.3, 1.75, 0.025); m.box(0.05, 0.96, 0.12, 0xb9b4a8, -1.3, 1.75, 0.03); m.box(1.06, 0.05, 0.12, 0xb9b4a8, -1.3, 1.75, 0.03); m.add(G.SPHERE, night ? 0xfff3c4 : 0xffd23f, -1.05, 1.98, 0.08, 0, 0, 0, 0.26, 0.26, 0.05);
      for (const s of [-1, 1]) m.box(0.26, 1.35, 0.07, 0xc7628c, -1.3 + s * 0.68, 1.72, 0.08, 0, 0, s * 0.05); for (let k = 0; k < 12; k++) m.add(G.SPHERE, k % 3 ? 0xe0b23c : 0xc9c4b8, -0.35 + (k % 6) * 0.42, 1.35 + ((k * 7) % 5) * 0.24, 0.05, 0, 0, 0, 0.09, 0.09, 0.03);
      m.box(0.62, 0.62, 0.05, 0xd9a441, 1.75, 1.8, 0.05); m.box(0.52, 0.52, 0.06, 0xc9bfa2, 1.75, 1.8, 0.055); m.add(G.SPHERE, 0xffc21f, 1.73, 1.74, 0.09, 0, 0, 0, 0.3, 0.2, 0.05); m.add(G.SPHERE, 0xffc21f, 1.84, 1.89, 0.09, 0, 0, 0, 0.16, 0.16, 0.05); m.box(0.08, 0.03, 0.04, 0xff7a1f, 1.94, 1.88, 0.09);
      m.add(G.CYL, 0xb8557f, 0, 0.012, 1.8, 0, 0, 0, 3.6, 0.02, 2.9); m.add(G.CYL, 0xc9bfa2, 0, 0.016, 1.8, 0, 0, 0, 3.1, 0.02, 2.4); m.add(G.CYL, 0x5a93b8, 0, 0.02, 1.8, 0, 0, 0, 2.2, 0.02, 1.6); },
    stand(m) { m.box(1.5, 0.06, 0.7, 0xa0683f, 0, 0.49, 0); for (const x of [-0.68, 0.68]) for (const z of [-0.28, 0.28]) m.box(0.06, 0.48, 0.06, 0x7a4a2c, x, 0.24, z); m.box(0.2, 0.06, 0.06, 0x35e07a, 0.5, 0.55, 0.15); m.box(0.2, 0.06, 0.06, 0xe8453c, 0.52, 0.55, 0.02, 0, 0.5); },
    arch(m) { for (const s of [-1, 1]) { m.add(G.CYL6, 0xf6efe2, s * 1.05, 1.1, 0, 0, 0, 0, 0.09, 2.2, 0.09); m.add(G.CYL6, 0xf6efe2, s * 1.05, 1.1, -0.45, 0, 0, 0, 0.09, 2.2, 0.09); }
      for (let k = 0; k <= 34; k++) { const q = k / 34, x = q < 0.3 ? -1.05 : q > 0.7 ? 1.05 : -1.05 * cos((q - 0.3) / 0.4 * PI), y = q < 0.3 ? q / 0.3 * 2.15 : q > 0.7 ? (1 - q) / 0.3 * 2.15 : 2.15 + sin((q - 0.3) / 0.4 * PI) * 0.62; for (let j = 0; j < 2; j++) { m.add(G.SPHERE, 0x5f9e58, x + sin(k * 3 + j) * 0.09, y, -0.45 * j + sin(k * 5) * 0.05, 0, k, 0, 0.24, 0.2, 0.2); } bloom(m, FLOWER[k % 6], x + sin(k * 2.1) * 0.1, y + cos(k * 1.7) * 0.06, 0.12, 0.17 + (k % 3) * 0.035); }
      for (let k = 0; k < 7; k++) m.box(0.3, 0.02, 0.5, k % 2 ? 0xfff6f2 : 0xffe3ec, -0.9 + k * 0.3, 2.28 + sin(k / 6 * PI) * 0.4, -0.22, 0, 0, 0.5 * cos(k / 6 * PI)); },
    runner(m) { m.box(1.15, 0.014, 8.6, 0xfbf4ea, 0, 0.012, 0); for (const s of [-1, 1]) m.box(0.05, 0.016, 8.6, 0xe9c46a, s * 0.54, 0.014, 0); for (let k = 0; k < 40; k++) m.add(G.SPHERE, k % 2 ? 0xff9ec4 : 0xe8456f, sin(k * 7.3) * 0.5, 0.026, -4.2 + k * 0.21, 0, k, 0, 0.085, 0.012, 0.055); },
    red(m) { m.box(1.3, 0.014, 6.4, 0xb4232f, 0, 0.012, 0); for (const s of [-1, 1]) m.box(0.06, 0.016, 6.4, 0xffc21f, s * 0.6, 0.014, 0); },
    chair(m) { m.box(0.42, 0.05, 0.42, 0xfbfaf6, 0, 0.44, 0); m.box(0.42, 0.5, 0.04, 0xfbfaf6, 0, 0.72, 0.2); for (const x of [-0.18, 0.18]) for (const z of [-0.18, 0.18]) m.box(0.035, 0.44, 0.035, 0xe6dfd0, x, 0.22, z); m.add(G.SPHERE, 0xff9ec4, 0, 0.93, 0.23, 0, 0, 0, 0.22, 0.09, 0.06); m.box(0.05, 0.3, 0.012, 0xff9ec4, 0, 0.78, 0.23); },
    heart(m) { for (let k = 0; k < 26; k++) { const a = k * TAU / 26, x = 16 * Math.pow(sin(a), 3) / 9.5, z = -(13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)) / 9.5; m.add(G.CYL, 0xfff6e0, x, 0.07, z, 0, 0, 0, 0.09, 0.14, 0.09); m.add(G.SPHERE, 0xffa92e, x, 0.185, z, 0, 0, 0, 0.045, 0.1, 0.045); m.add(G.SPHERE, 0xfff0a0, x, 0.17, z, 0, 0, 0, 0.025, 0.05, 0.03); } for (let k = 0; k < 46; k++) { const a = k * 2.4, r = 0.25 + (k * 0.37 % 1) * 1.05; m.add(G.SPHERE, k % 3 ? 0xe8456f : 0xff9ec4, cos(a) * r, 0.015, sin(a) * r * 0.9 - 0.15, 0, a, 0, 0.09, 0.012, 0.06); } },
    ringbox(m) { m.box(0.09, 0.05, 0.09, 0x7a1f3d, -0.02, 0.05, -0.04); m.box(0.09, 0.012, 0.09, 0x7a1f3d, -0.02, 0.115, 0.012, -1.1); m.add(G.RING, 0xffd23f, -0.02, 0.09, -0.04, 0, 0, 0, 0.045, 0.045, 0.045); m.add(G.SPHERE, 0xcdf3ff, -0.02, 0.118, -0.04, 0, 0, 0, 0.026, 0.026, 0.026); },
    bush(m) { for (let k = 0; k < 110; k++) { const y = 0.1 + (k / 110) * 0.92, a = k * 2.4, r = 0.68 * Math.sqrt(max(0.05, 1 - Math.pow((y - 0.35) / 0.75, 2))) * (0.86 + 0.14 * sin(k * 5.3)), s = 0.2 + 0.1 * abs(sin(k * 1.7)); m.add(G.SPHERE, [0x3a8345, 0x4f9a4c, 0x68b25a, 0x2f7a3f][(k * 7 + (y > 0.7 ? 1 : 0)) % 4], cos(a) * r * 1.25, y, sin(a) * r * 0.72, sin(k), k, 0, s * 1.15, s * 0.8, s); } for (let k = 0; k < 9; k++) bloom(m, FLOWER[k % 6], -0.75 + k * 0.19, 0.45 + sin(k * 4) * 0.3, 0.5, 0.12); },
    lantern(m) { m.add(G.CYL6, 0x2a2e37, 0, 1.25, 0, 0, 0, 0, 0.05, 2.5, 0.05); m.add(G.CYL6, 0x2a2e37, 0.16, 2.46, 0, 0, 0, TAU / 4, 0.035, 0.36, 0.035); m.add(G.SPHERE, 0xffe08a, 0.32, 2.2, 0, 0, 0, 0, 0.26, 0.32, 0.26); m.add(G.CYL6, 0xe8453c, 0.32, 2.37, 0, 0, 0, 0, 0.16, 0.04, 0.16); m.add(G.CYL6, 0xe8453c, 0.32, 2.03, 0, 0, 0, 0, 0.14, 0.04, 0.14); },
    bulbs(m) { for (let r = 0; r < 5; r++) for (let k = 0; k <= 22; k++) { const x = -6 + k * 12 / 22, z = -5 + r * 2.5, y = 3.6 - sin(k / 22 * PI) * 0.7 - (r % 2) * 0.1; m.add(G.SPHERE, [0xffe9a8, 0xffc9de, 0xfff6e0, 0xbfe9ff][(k + r) % 4], x, y, z, 0, 0, 0, 0.12, 0.15, 0.12); if (k < 22) m.box(0.56, 0.012, 0.012, 0x4a4238, x + 0.27, y + 0.09, z, 0, 0, -cos((k + 0.5) / 22 * PI) * -0.19); } },
    poles(m) { for (const x of [-6, 6]) for (const z of [-5, -2.5, 0, 2.5, 5]) m.add(G.CYL6, 0x8a6a3c, x, 1.85, z, 0, 0, 0, 0.09, 3.7, 0.09); },
    bundle(m, c) { m.add(G.SPHERE, c || 0xfff0c2, 0, 0, 0, 0, 0, TAU / 4 - 0.16, 0.23, 0.46, 0.2); m.add(G.SPHERE, 0xf2b98c, -0.17, 0.045, 0.05, 0, 0, 0, 0.17, 0.17, 0.16); m.add(G.SPHERE, c || 0xfff0c2, -0.2, 0.05, 0.0, 0, 0, 0, 0.21, 0.2, 0.18); for (const s of [-1, 1]) m.add(G.SPHERE, 0x2a1d18, -0.165 + s * 0.035, 0.065, 0.132, 0, 0, 0, 0.018, 0.022, 0.012); m.add(G.SPHERE, 0xd8637a, -0.165, 0.02, 0.13, 0, 0, 0, 0.035, 0.016, 0.012); m.add(G.SPHERE, 0x7a4a2a, -0.18, 0.135, 0.075, 0, 0, 0.4, 0.05, 0.05, 0.03); for (let k = 0; k < 3; k++) m.add(G.SPHERE, [0xffc21f, 0xff9ec4, 0x8fd3ff][k], 0.02 + k * 0.08, 0.04, 0.095, 0, 0, 0, 0.04, 0.04, 0.012); },
    pram(m) { m.add(G.SPHERE, 0x7ab8d9, 0, 0.72, 0, 0, 0, 0, 0.5, 0.4, 0.85); m.add(G.SPHERE, 0x4f93b8, 0, 0.88, -0.24, 0, 0, 0, 0.52, 0.5, 0.5); for (const z of [-0.28, 0.28]) for (const s of [-1, 1]) { m.add(G.RING, 0xf4f1ea, s * 0.24, 0.2, z, 0, TAU / 4, 0, 0.42, 0.42, 0.42); m.box(0.02, 0.4, 0.02, 0xc9ced8, s * 0.22, 0.4, z * 0.7, z * -0.7); } m.box(0.5, 0.03, 0.03, 0x2a2e37, 0, 1.02, 0.62); for (const s of [-1, 1]) m.box(0.02, 0.42, 0.02, 0xc9ced8, s * 0.22, 0.86, 0.48, 0.75); },
    balloons(m) { for (let k = 0; k < 9; k++) { const a = k * 2.4, r = 0.12 + (k % 4) * 0.11, y = 1.75 + (k * 0.29 % 0.8), x = cos(a) * r, z = sin(a) * r; m.add(G.SPHERE, [0xff9ec4, 0x8fd3ff, 0xffe08a, 0xb9e6a1][k % 4], x, y, z, 0, 0, 0, 0.34, 0.41, 0.34); m.box(0.008, y - 0.35, 0.008, 0xf4f1ea, x / 2, (y - 0.3) / 2 + 0.12, z / 2, z / y, 0, -x / y); } m.box(0.16, 0.12, 0.16, 0xc9a26a, 0, 0.06, 0); },
    throne(m) { // paint cans, a sofa cushion and a lot of confidence
      m.box(0.92, 0.36, 0.8, 0x7b2d8e, 0, 0.18, 0); m.box(0.8, 0.12, 0.7, 0xb18cff, 0, 0.42, 0.02); m.box(0.92, 1.5, 0.16, 0x5b2070, 0, 0.95, -0.38); m.box(0.7, 1.1, 0.04, 0xb18cff, 0, 0.98, -0.28); for (const s of [-1, 1]) { m.box(0.14, 0.3, 0.74, 0x5b2070, s * 0.46, 0.55, 0); for (let k = 0; k < 6; k++) { m.add(G.CYL, [0xe8453c, 0xffc21f, 0x2b9fd9, 0x2f9e6e, 0xff6fa8, 0xff8a1a][k], s * 0.56, 0.3 + k * 0.26, -0.38, 0, 0, 0, 0.13, 0.23, 0.13); m.add(G.CYL6, 0xe6e9ee, s * 0.56, 0.43 + k * 0.26, -0.38, 0, 0, 0, 0.06, 0.05, 0.06); } }
      for (let k = 0; k < 5; k++) m.add(G.CONE, 0xffc21f, -0.36 + k * 0.18, 1.82 + (k === 2 ? 0.08 : 0), -0.38, 0, 0, 0, 0.15, 0.3 + (k === 2 ? 0.14 : 0), 0.08); m.box(1.5, 0.1, 1.4, 0xd8cbb2, 0, 0.0, 0.1); },
    crown(m) { m.add(G.CYL, 0xffc21f, 0, 0.02, 0, 0, 0, 0, 0.27, 0.07, 0.3); ring(8, (a, k) => { m.add(G.CONE, 0xffc21f, sin(a) * 0.115, 0.1, cos(a) * 0.13, 0, 0, 0, 0.075, 0.13, 0.04); m.add(G.SPHERE, [0xe8453c, 0x2b9fd9, 0x2f9e6e, 0xff6fa8][k % 4], sin(a) * 0.14, 0.02, cos(a) * 0.155, 0, 0, 0, 0.035, 0.035, 0.035); m.add(G.SPHERE, 0xfff6e0, sin(a) * 0.115, 0.17, cos(a) * 0.13, 0, 0, 0, 0.03, 0.03, 0.03); }); },
    heldcrown(m) { ring(8, (a) => { m.add(G.CONE, 0xffc21f, -0.1 + sin(a) * 0.115, 0.16, -0.12 + cos(a) * 0.13, 0, 0, 0, 0.075, 0.13, 0.04); }); m.add(G.CYL, 0xffc21f, -0.1, 0.08, -0.12, 0, 0, 0, 0.27, 0.07, 0.3); },
    ribbon(m) { for (const s of [-1, 1]) { m.add(G.CYL, 0xffc21f, s * 1.7, 0.5, 0, 0, 0, 0, 0.09, 1, 0.09); m.add(G.SPHERE, 0xffc21f, s * 1.7, 1.04, 0, 0, 0, 0, 0.16, 0.16, 0.16); m.add(G.CYL, 0x3a3f4a, s * 1.7, 0.03, 0, 0, 0, 0, 0.4, 0.06, 0.4); } },
    half(m, s) { const q = s === 2 ? 1 : -1; m.box(1.68, 0.12, 0.012, 0xe8453c, q * 0.85, 0.86, 0); for (const k of [-1, 1]) m.add(G.CONE, 0xe8453c, q * 0.12 + k * 0.09, 0.88, 0.03, 0, 0, k * TAU / 4, 0.16, 0.16, 0.05); },
    scissors(m) { for (const s of [-1, 1]) { m.box(0.05, 0.62, 0.02, 0xdfe5ec, s * 0.05, 0.05, -0.5, TAU / 4, 0, s * 0.12); m.add(G.RING, 0xe8453c, -0.08 + s * 0.12, 0.05, -0.05, TAU / 4, 0, 0, 0.24, 0.3, 0.2); } m.add(G.CYL, 0xffc21f, -0.02, 0.05, -0.22, 0, 0, 0, 0.06, 0.05, 0.06); },
    shops(m) { [[0xe8453c, 0xfff6e0], [0x2b9fd9, 0xffe08a], [0x2f9e6e, 0xf4f1ea], [0xb18cff, 0xffc21f], [0xff8a1a, 0xf4f1ea]].forEach(([c, d], i) => { const x = -2.6 + i * 1.3, z = -abs(i - 2) * -0.25; m.box(1.1, 1.5, 0.7, c, x, 0.75, z); m.box(0.8, 0.6, 0.03, 0xbfe9ff, x, 0.75, z + 0.36); for (let k = 0; k < 6; k++) m.box(0.19, 0.05, 0.42, k % 2 ? d : 0xfbfaf6, x - 0.48 + k * 0.19, 1.24, z + 0.5, 0.45); m.box(0.9, 0.22, 0.05, d, x, 1.58, z + 0.36); m.add(G.CONE, c, x, 1.75, z, 0, TAU / 8, 0, 1.5, 0.5, 1); }); },   // your five little empires
    bag(m) { m.add(G.SPHERE, 0x4f8a42, 0, 0.3, 0, 0, 0, 0, 0.62, 0.66, 0.55); m.add(G.CONE, 0x4f8a42, 0, 0.68, 0, PI, 0, 0, 0.3, 0.26, 0.3); m.add(G.CYL, 0xffc21f, 0, 0.6, 0, 0, 0, 0, 0.24, 0.05, 0.24); m.box(0.05, 0.34, 0.02, 0xffe08a, 0, 0.3, 0.27); m.box(0.2, 0.05, 0.02, 0xffe08a, 0, 0.4, 0.26); m.box(0.2, 0.05, 0.02, 0xffe08a, 0, 0.3, 0.28); m.box(0.2, 0.05, 0.02, 0xffe08a, 0, 0.2, 0.26); },
    cake(m) { [[0.95, 0.4, 0xfff6e0], [0.72, 0.36, 0xffc2d6], [0.5, 0.32, 0xfff6e0], [0.3, 0.26, 0xffc2d6]].reduce((y, [r, h, c]) => { m.add(G.CYL, c, 0, y + h / 2, 0, 0, 0, 0, r * 2, h, r * 2); const n = Math.round(r * 24); ring(n, (a, k) => { m.add(G.SPHERE, 0xffffff, sin(a) * r, y + h, cos(a) * r, 0, 0, 0, 0.12, 0.09, 0.12); if (k % 2) m.add(G.SPHERE, [0xe8453c, 0x2b9fd9, 0xffc21f][k % 3], sin(a) * r * 1.0, y + h * 0.5, cos(a) * r, 0, 0, 0, 0.08, 0.08, 0.08); }); return y + h; }, 0.62); m.add(G.CYL, 0xc9ced8, 0, 0.58, 0, 0, 0, 0, 2.3, 0.05, 2.3); m.add(G.CONE, 0xfbfaf6, 0, 0.32, 0, 0, 0, 0, 2.2, 1.3, 2.2); m.add(G.CYL, 0xe8453c, 0, 2.02, 0, 0, 0, 0, 0.05, 0.2, 0.05); m.add(G.SPHERE, 0xffa92e, 0, 2.17, 0, 0, 0, 0, 0.07, 0.14, 0.07); },
    banner(m) { for (const s of [-1, 1]) m.add(G.CYL6, 0x8a6a3c, s * 2.6, 1.6, 0, 0, 0, 0, 0.1, 3.2, 0.1); m.box(5.1, 0.75, 0.03, 0xfff6e0, 0, 2.75, 0); m.box(5.1, 0.06, 0.04, 0xe8453c, 0, 3.12, 0); m.box(5.1, 0.06, 0.04, 0xe8453c, 0, 2.38, 0); [0xe8453c, 0xffc21f, 0x2f9e6e, 0x2b9fd9, 0xb18cff].forEach((c, i) => { const x = -1.9 + i * 0.95; m.add(G.CONE, c, x, 2.92, 0.03, 0, TAU / 8, 0, 0.56, 0.24, 0.05); m.box(0.36, 0.36, 0.04, c, x, 2.63, 0.02); m.box(0.1, 0.18, 0.05, 0xfff6e0, x, 2.54, 0.03); }); for (let k = 0; k < 14; k++) m.add(G.CONE, [0xe8453c, 0xffc21f, 0x2b9fd9][k % 3], -2.4 + k * 0.37, 2.24, 0, PI, 0, 0, 0.2, 0.24, 0.02); },   // a row of little houses, no words to translate
    key(m) { m.add(G.RING, 0xffc21f, -0.02, 0.95, -0.05, 0, 0, 0, 0.5, 0.5, 0.6); m.add(G.CYL, 0xffc21f, -0.02, 0.32, -0.05, 0, 0, 0, 0.09, 0.95, 0.09); for (const [y, l] of [[-0.1, 0.24], [0.04, 0.18]]) m.box(l, 0.08, 0.07, 0xffc21f, 0.06 + l / 4, y, -0.05); m.add(G.SPHERE, 0xe8453c, -0.02, 0.76, -0.02, 0, 0, 0, 0.11, 0.11, 0.09); },
    base(m) { m.box(1.5, 0.2, 1.5, 0x8f897e, 0, 0.1, 0); m.box(1.15, 0.85, 1.15, 0xb5ae9f, 0, 0.62, 0); m.box(1.3, 0.1, 1.3, 0x8f897e, 0, 1.08, 0); m.box(0.7, 0.34, 0.03, 0xffc21f, 0, 0.62, 0.59); m.add(G.SPHERE, 0xb4332a, 0, 0.66, 0.61, 0, 0, 0, 0.13, 0.13, 0.02); },
    drape(m) { for (let k = 0; k < 18; k++) { const a = k * TAU / 18; m.add(G.CONE, k % 2 ? 0xb4232f : 0x9a1c28, sin(a) * 0.34, 1.35, cos(a) * 0.34, 0, a, 0, 0.62, 2.7, 0.42); } m.add(G.SPHERE, 0xb4232f, 0, 2.45, 0, 0, 0, 0, 0.7, 0.8, 0.7); m.add(G.CONE, 0xb4232f, 0.12, 2.8, 0, 0, 0, -0.25, 0.42, 0.9, 0.42); },
    couch(m) { m.box(2.0, 0.32, 0.85, 0x4a8f5a, 0, 0.32, 0); m.box(2.0, 0.62, 0.24, 0x3f7f4e, 0, 0.68, -0.36); for (const s of [-1, 1]) { m.box(0.26, 0.56, 0.88, 0x3f7f4e, s * 1.02, 0.42, 0); m.box(0.84, 0.16, 0.66, 0x5fa86d, s * 0.44, 0.53, 0.06); } m.box(0.2, 0.02, 0.2, 0xffc21f, 0.6, 0.62, 0.1, 0, 0.4); m.box(0.3, 0.3, 0.12, 0xff8a1a, -0.7, 0.75, -0.12, -0.3); for (const x of [-0.9, 0.9]) for (const z of [-0.32, 0.32]) m.box(0.08, 0.16, 0.08, 0x5b4030, x, 0.08, z); },
    podium(m) { m.box(6.4, 0.6, 2.6, 0x2a2536, 0, 0.3, 0); m.box(6.5, 0.05, 2.7, 0x6a4a34, 0, 0.62, 0); for (let k = 0; k < 13; k++) m.add(G.SPHERE, [0xffc21f, 0xff6fa8, 0x3fe0c5][k % 3], -3 + k * 0.5, 0.45, 1.33, 0, 0, 0, 0.14, 0.14, 0.1); for (const s of [-1, 1]) { m.box(0.9, 1.9, 0.7, 0x1c1a24, s * 2.75, 1.58, -0.5); for (const [y, r] of [[1.15, 0.62], [1.85, 0.62], [2.32, 0.26]]) { m.add(G.CYL, 0x3a3f4a, s * 2.75, y, -0.14, TAU / 4, 0, 0, r, 0.04, r); m.add(G.SPHERE, 0x15171c, s * 2.75, y, -0.12, 0, 0, 0, r * 0.5, r * 0.5, 0.1); } } },
    rig(m) { for (const s of [-1, 1]) m.add(G.CYL6, 0x8f949c, s * 3.1, 1.9, -1.2, 0, 0, 0, 0.1, 3.8, 0.1); m.box(6.3, 0.1, 0.1, 0x8f949c, 0, 3.8, -1.2); m.box(6.3, 0.1, 0.1, 0x8f949c, 0, 3.5, -1.2); for (let k = 0; k < 7; k++) { const x = -2.6 + k * 0.87, c = [0xff5c8a, 0xffc21f, 0x3fe0c5, 0xb18cff][k % 4]; m.add(G.CYL, 0x1c1a24, x, 3.3, -1.12, 0.5, 0, 0, 0.22, 0.3, 0.22); m.add(G.SPHERE, c, x, 3.16, -1.04, 0, 0, 0, 0.2, 0.12, 0.2); } m.box(5.8, 2.7, 0.04, 0x3a2a5c, 0, 1.98, -1.3); for (let k = 0; k < 12; k++) { const a = k * TAU / 12; m.box(0.16, 1.1, 0.03, k % 2 ? 0xffc21f : 0xff6fa8, sin(a) * 0.85, 2.05 + cos(a) * 0.85, -1.27, 0, 0, -a); } m.add(G.SPHERE, 0xfff6e0, 0, 2.05, -1.25, 0, 0, 0, 0.75, 0.75, 0.08); },
    kit(m) { m.add(G.CYL, 0xe8453c, 0, 0.32, 0.25, TAU / 4, 0, 0, 0.62, 0.42, 0.62); m.add(G.CYL, 0xfbfaf6, 0, 0.32, 0.465, TAU / 4, 0, 0, 0.56, 0.02, 0.56); for (const s of [-1, 1]) { m.add(G.CYL, 0xe8453c, s * 0.24, 0.74, 0.22, 0.25, 0, 0, 0.32, 0.22, 0.32); m.add(G.CYL, 0xe8453c, s * 0.52, 0.5, -0.1, 0, 0, 0, 0.4, 0.3, 0.4); m.add(G.CYL6, 0xc9ced8, s * 0.72, 0.55, 0.25, 0, 0, 0, 0.03, 1.1, 0.03); m.add(G.CYL, 0xf2c14e, s * 0.72, 1.12, 0.25, 0.15, 0, s * 0.18, 0.5, 0.015, 0.5); } m.add(G.CYL, 0x2a2e37, 0, 0.44, -0.55, 0, 0, 0, 0.36, 0.1, 0.36); },
    mic(m) { m.add(G.CYL6, 0x9aa0a8, 0, 0.72, 0, 0, 0, 0, 0.03, 1.44, 0.03); m.add(G.CYL, 0x2a2e37, 0, 0.02, 0, 0, 0, 0, 0.36, 0.04, 0.36); m.add(G.SPHERE, 0x2a2e37, 0, 1.47, 0.03, 0, 0, 0, 0.09, 0.09, 0.11); },
    soup(m) { m.add(G.CYL, 0xe8453c, -0.1, 0.06, -0.14, 0, 0, 0, 0.3, 0.18, 0.3); m.add(G.CYL, 0xffb35c, -0.1, 0.155, -0.14, 0, 0, 0, 0.27, 0.01, 0.27); for (const s of [-1, 1]) m.box(0.07, 0.03, 0.05, 0x2a2e37, -0.1 + s * 0.18, 0.1, -0.14); },
    cushion(m) { m.box(0.24, 0.06, 0.2, 0xb4232f, 0, 0.36, 0); for (const s of [-1, 1]) { m.add(G.RING, 0xffd23f, s * 0.045, 0.415, 0, 0.5, 0, 0, 0.08, 0.08, 0.1); m.add(G.SPHERE, 0xffc21f, s * 0.12, 0.35, 0.1, 0, 0, 0, 0.03, 0.05, 0.03); } },
    vowbook(m) { m.box(0.1, 0.14, 0.012, 0xffe3ec, -0.06, 0.07, -0.05, -0.5, 0.2); m.box(0.1, 0.14, 0.012, 0xffe3ec, -0.155, 0.07, -0.05, -0.5, -0.2); },
  };

  // ------------------------------------------------------------------ building blocks
  const SKY = [0xff5c8a, 0xffc21f, 0x3fe0c5, 0xb18cff, 0xff8a1a];
  const fireworks = (S, every, w) => S.every('fw', every, () => S.firework(S.rand(-(w || 7), w || 7), S.rand(-13, -7), S.rand(8, 13), SKY[Math.random() * 5 | 0]));
  const orbit = (r, h, a0, a1, cx, cz) => (t, k) => { const a = a0 + (a1 - a0) * k; return [(cx || 0) + sin(a) * (typeof r === 'function' ? r(k) : r), typeof h === 'function' ? h(k) : h, (cz || 0) + cos(a) * (typeof r === 'function' ? r(k) : r)]; };
  // two people in each other's arms, turning round (x, z)
  const pair = (S, a, b, x, z, ang, gap) => { const A = S.A[a], q = S.A[b], g = gap || 0.2; A.x = x + sin(ang) * g; A.z = z + cos(ang) * g; q.x = x - sin(ang) * g; q.z = z - cos(ang) * g; A.yaw = ang; q.yaw = ang + PI; A.go = q.go = null; };
  const GUESTS = { max: { at: [-1.25, 0.1], face: 'me' }, kim: { at: [-2.05, 0.15], face: 'me' }, jay: { at: [1.25, 0.1], face: 'me' }, benny: { at: [2.05, 0.15], face: 'me' }, zoe: { at: [-1.25, 1.45], face: 'me' }, chad: { at: [-2.05, 1.5], face: 'me' }, priya: { at: [1.25, 1.45], face: 'me' }, ollie: { at: [2.05, 1.5], face: 'me' } };
  const cheerers = (n, f) => { const o = {}; for (let i = 0; i < n; i++) o['g' + i] = Object.assign({ extra: 40 + i * 13, at: [0, 0] }, f(i)); return o; };

  // ------------------------------------------------------------------ the five floors (2027-01-01, the user: "I would even go as far as adding an animation by
  // Max telling you what is in it and how you are advancing"). A set high above your street: the pyramid of the five needs, block by block.
  //   G.cine.play({ who: 'max', kind: 'scene', m: { id: 'needs', mode: 'tour' | 'step' } })   by cft-life.js L.tour
  // tour = Max explains all five and where you are; step = the floor you just finished turns to gold and you hop on to it. Gold = done, colour = now, pale = later.
  const N5 = {
    H: 0.62, Z: -1.5, W: [2.6, 2.1, 1.6, 1.1, 0.62], C: [0x4fa564, 0x3f8fc4, 0xe8823a, 0xd9527f, 0x7f5fe0],
    FLOOR: ['Max: Bottom floor: money. Not yacht money. Soup money. You can\'t think about anything else while you are counting coins.',
      'Max: Second floor: a door that locks. Right now you have my couch. And you can\'t slam a couch.',
      'Max: Third floor: a reason to get up. Something that misses you on a Tuesday.',
      'Max: Fourth floor: somebody to call. Somebody who steals your fries, and you let them.',
      'Max: And the top one: being you, out loud. With a hat, if you want.'],
    HERE: ['Max: And this is you! Down here, looking up. Everybody starts there. I did. I may still live there.',
      'Max: Look at that, the money floor is gold! Next up: a door of your own.',
      'Max: Two floors in gold! You have soup AND a key. Next: a reason to get up.',
      'Max: Three floors! People are starting to look up at you. Next: somebody to call.',
      'Max: Four floors, cuz. You should see how small I look from up there. One to go, and that one is all you.',
      'Max: All five. All gold. I am not crying. It is windy up here.'],
    PART: ['Max: This floor has only just begun. One thing at a time. Left foot, right foot.', 'Max: And you are about half way through this floor. I checked. I have a ruler.', 'Max: And this floor is nearly done! I can smell the icing.'],
    INTRO: 'Max: Okay cuz, close your eyes. Picture a birthday cake. But the cake is your life, and it has five floors.',
    END: 'Max: It can wobble. That is allowed. Then you build it up again, and I hold the ladder.',
  };
  const n5top = d => d <= 0 ? [1.7, N5.Z + 3.5, 0] : d >= 5 ? [0, N5.Z, 5 * N5.H] : [N5.W[d - 1] - 0.24, N5.Z + N5.W[d - 1] - 0.24, d * N5.H];   // where you stand with d floors done: the right corner of the last one
  const n5max = k => k <= 0 ? [-3.1, 1.3, 0] : [-N5.W[k - 1] + 0.24, N5.Z + N5.W[k - 1] - 0.24, k * N5.H];          // ... and Max on the left corner
  const n5hop = (S, id, to, then) => { const a = S.A[id]; (S.hp = S.hp || {})[id] = { x: a.x, z: a.z, y: a.y, to, t: 0, d: 0.5 + Math.hypot(a.x - to[0], a.z - to[1]) * 0.09, then }; S.pose(id, 'sJump'); S.sfx('whoosh'); };
  const n5state = (S, k, st) => { for (const q of ['c', 'g', 'p']) S.show(q + k, q === st); S.n5[k].st = st; };
  const n5drop = (S, k, st) => { const q = S.n5[k]; if (q.t != null) return; q.t = 0; n5state(S, k, st || 'c'); };
  const n5gold = (S, k) => { n5state(S, k, 'g'); S.paper(0, (k + 1) * N5.H, N5.Z + N5.W[k], 46, { wide: N5.W[k] * 2, col: [0xffc21f, 0xfff6e0, 0xffe08a], up: 4.5 }); };
  function needs(G, mode) {
    const v = G && G.life && G.life.summary ? G.life.summary() : { stage: 3, done: 2, total: 8, healed: false, stages: [] }, now = v.healed ? 6 : Math.max(1, +v.stage || 1), d = Math.min(5, now - 1), part = v.total ? v.done / v.total : 0;
    const Z = N5.Z, H = N5.H, face = k => Z + N5.W[k], names = (v.stages.length ? v.stages : [['💵', 'Get by'], ['🔑', 'A door that locks'], ['💼', 'A reason to get up'], ['🤝', 'Somebody to call'], ['👑', 'Being somebody']].map(q => ({ e: q[0], n: q[1] }))).slice(0, 5);
    const sign = (S, text, bg, fg, hgt) => { const q = S.W.label(text, { bg, fg, size: 60, height: hgt }), T = S.W.THREE, m = new T.Mesh(new T.PlaneGeometry(q.scale.x, q.scale.y), new T.MeshBasicMaterial({ map: q.material.map, transparent: true, fog: false, toneMapped: false })); m.userData.own = 1; q.material.dispose(); return m; };   // painted on the cake, not turned to the camera
    const setup = S => {
      S.n5 = names.map(() => ({ t: null, st: null })); names.forEach((q, k) => { const y = k * H;
        S.mesh('n' + k, sign(S, q.n, 'rgba(31,26,61,1)', '#fff6e0', k > 3 ? 0.18 : 0.3), [k > 3 ? 0.13 : 0.15, face(k) + 0.04, y + H * 0.43]);
        if (S.W.bits) { const e = S.mesh('e' + k, S.W.bits.thing(q.e), [k > 3 ? -0.5 : -0.95 + (k === 0 ? 0.3 : 0), face(k) + 0.16, y + H * 0.45]); e.scale.setScalar(k > 3 ? 0.24 : 0.4); } });
      names.forEach((q, k) => { for (const t of ['c', 'g', 'p', 'n', 'e']) S.show(t + k, false); });
      S.mood(['me', 'max'], 'joy');
    };
    const tick = (S, t, dt) => {
      names.forEach((q, k) => { const o = S.n5[k]; if (o.t == null) return; o.t += dt; const a = o.t, y = a < 0.55 ? 9 * (1 - (a / 0.55) * (a / 0.55)) : a < 0.95 ? abs(sin((a - 0.55) / 0.4 * PI)) * 0.16 : 0;   // falls, bounces once, stays
        if (a >= 0.55 && !o.hit) { o.hit = 1; S.sfx('pop'); S.fx('💨', N5.W[k], k * H + 0.1, face(k), 2, { up: 0.8, spread: 1.2, grav: 0.6, life: 0.7 }); S.fx('💨', -N5.W[k], k * H + 0.1, face(k), 2, { up: 0.8, spread: 1.2, grav: 0.6, life: 0.7 }); }
        for (const c of ['c', 'g', 'p']) S.move(c + k, 0, k * H + y, Z); const nm = a > 0.7; S.show('n' + k, nm); S.show('e' + k, nm); if (S.T['e' + k]) { S.T['e' + k].rotation.y = sin(t * 1.6 + k) * 0.5; } });
      for (const id in S.hp || {}) { const h = S.hp[id], a = S.A[id]; if (!h) continue; h.t += dt; const k = Math.min(1, h.t / h.d); a.x = h.x + (h.to[0] - h.x) * k; a.z = h.z + (h.to[1] - h.z) * k; a.y = h.y + (h.to[2] - h.y) * k + sin(k * PI) * 0.75; if (k >= 1) { S.hp[id] = null; S.pose(id, h.then); } }
    };
    const prog = (S, k) => { if (k > 4 || S.T.prog) return; S.mesh('prog', sign(S, v.done + ' of ' + v.total + ' done', 'rgba(255,194,31,1)', '#1f1a3d', k > 3 ? 0.2 : 0.28), k > 2 ? [0, face(k) + 0.5, k * H - 0.1] : [k ? N5.W[k] - 0.72 : -1.7, face(k) + 0.05, k * H + H * 0.43]); };
    const end = { secs: 2.8, cam: { a: [-0.6, 2.3, 7.4], b: [0.4, 4.6, 10.6], la: [0, 1.7, -1], lb: [0, 1.5, -1], fa: 48, fb: 50 }, start(S) { S.pose(['me', 'max'], 'cheer'); } };
    const at = (k, x, up, far) => ({ a: [x, k * H + up, face(Math.min(4, k)) + far], b: [x * 0.6, k * H + up * 0.85, face(Math.min(4, k)) + far * 0.84] });
    if (mode === 'step' && d > 0) return { setup(S) { setup(S); names.forEach((q, k) => { n5drop(S, k, k < d - 1 ? 'g' : k < d ? 'c' : 'p'); S.n5[k].t = 2; S.n5[k].hit = 1; }); const a = n5top(d - 1), b = n5max(d - 1); S.at('me', a[0], a[1]); S.up('me', a[2]); S.at('max', b[0], b[1]); S.up('max', b[2]); }, tick, lines: [N5.HERE[d]], beats: [
      { secs: 4, cam: { a: [-2.2, 0.9 + d * 0.3, 6.6], b: [1.4, 1.6 + d * H, 5.2], la: [0, 0.9, 0], lb: [0.3, d * H + 0.5, -0.6], fa: 50, fb: 44 }, start(S) { S.tune(TUNE.fanfare, { bpm: 120 }); S.pose(['me', 'max'], 'cListen'); }, tick(S, t) { if (t > 0.8) S.once('g', () => n5gold(S, d - 1)); if (t > 1.5) S.once('h', () => { n5hop(S, 'me', n5top(d), 'cheer'); n5hop(S, 'max', n5max(d > 4 ? 4 : d), 'cClap'); }); } },
      { line: 0, cam: Object.assign(at(d, 1.5, 1.5, 3.7), { la: [0, d * H + 0.95, Z + 0.9], fa: 44, fb: 38 }), start(S) { S.face('max', [0.4, 6]); S.pose('max', 'cPoint'); S.face('me', [0.6, 7]); S.pose('me', 'cHips'); prog(S, d); } },
      Object.assign({}, end, { start(S) { end.start(S); S.tune(TUNE.joy, { bpm: 170 }); } }),
    ] };
    return { setup, tick, lines: [N5.INTRO].concat(N5.FLOOR, N5.HERE[d], now > 5 ? [] : N5.PART[part < 0.34 ? 0 : part < 0.75 ? 1 : 2], N5.END), beats: [
      { secs: 2.4, cam: { a: [0.5, 3.6, 9.5], b: [-0.8, 1.9, 6.0], la: [0, 0.6, 0], lb: [-1.2, 1.0, 1], fa: 52, fb: 46 }, start(S) { S.tune(TUNE.lullaby, { bpm: 110, vol: 0.05 }); } },
      { line: 0, cam: { a: [-0.9, 1.5, 3.7], b: [-1.5, 1.45, 3.0], la: 'max', fa: 44, fb: 38 }, start(S) { S.pose('max', 'cTalk'); S.face('max', 'me'); } },
      ...names.map((q, k) => ({ line: k + 1, cam: { a: [1.3 - k * 0.2, k * H + 1.9, face(k) + 4.6], b: [0.5, k * H + 1.35, face(k) + 3.5], la: [-0.35, k * H + 0.75, face(k) - 0.2], fa: 48, fb: 42 }, start(S) { n5drop(S, k); if (k) { n5hop(S, 'max', n5max(k), 'cTalk'); } S.face('max', [1.5, 7]); S.face('me', [0, Z]); S.pose('me', k % 2 ? 'cListen' : 'cHips'); } })),
      { line: 6, cam: d ? Object.assign(at(d, 1.6, 1.5, 4.0), { la: [0.3, d * H + 0.8, Z + 1], fa: 48, fb: 40 }) : { a: [1.9, 2.5, 9.4], b: [1.5, 2.0, 7.9], la: [0.2, 1.75, 0], fa: 46, fb: 44 }, start(S) { names.forEach((q, k) => { if (k < d) n5gold(S, k); else if (k > d) n5state(S, k, 'p'); }); if (d) n5hop(S, 'me', n5top(d), 'cheer'); else S.pose('me', 'wave'); S.face('me', [0.6, 8]); S.pose('max', 'cPoint'); S.face('max', 'me'); } },
      ...(now > 5 ? [] : [{ line: 7, cam: !d ? { a: [-2.0, 1.7, face(0) + 4.6], b: [-1.3, 1.4, face(0) + 3.8], la: [-0.1, 0.65, face(0)], fa: 46, fb: 42 } : { a: [2.6, d * H + 1.3, face(d) + 3.4], b: [1.9, d * H + 1.1, face(d) + 2.9], la: [0.7, d * H + 0.5, face(d)], fa: 46, fb: 40 }, start(S) { prog(S, d); S.pose('me', 'cHips'); S.face('me', [0.4, Z]); } }]),
      { line: now > 5 ? 7 : 8, cam: { a: [-1.6, 2.7, 6.4], b: [0.9, 3.2, 7.6], la: [0, 1.6, -1], fa: 46, fb: 50 }, start(S) { S.face(['me', 'max'], [0, 8]); S.pose('max', 'cHips'); S.pose('me', 'cListen'); S.tune(TUNE.joy, { bpm: 150, vol: 0.05 }); }, tick(S, t) { for (const k of [0, 1, 2, 3, 4]) { const w = sin(t * 2.6 + k * 0.5) * 0.02 * (k + 1) * (1 - ease(2, 3.4, t)); for (const c of ['c', 'g', 'p']) S.T[c + k].rotation.z = w; } } },
      end,
    ] };
  }
  Object.assign(props, {
    n5floor(m, o) { const w = N5.W[o.k] * 2, h = N5.H, c = o.s === 'g' ? 0xd99a1e : o.s === 'p' ? 0x77718a : N5.C[o.k], ice = o.s === 'g' ? 0xa5843c : o.s === 'p' ? 0x8f8a9e : 0x94866c, r = w / 2; m.box(w, h - 0.02, w, c, 0, h / 2, 0); m.box(w + 0.08, 0.07, w + 0.08, ice, 0, h - 0.035, 0);   // a block of cake with icing that runs over the edge
      for (const [ux, uz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) for (let i = 0; i < w * 3.2; i++) { const q = -r + 0.14 + i / (w * 3.2) * (w - 0.1), l = 0.05 + abs(sin(i * 2.7 + o.k)) * 0.07; m.add(G.SPHERE, ice, ux * (r + 0.02) + (uz ? q : 0), h - 0.07, uz * (r + 0.02) + (ux ? q : 0), 0, 0, 0, 0.19, l * 2, 0.1); } },
    paStreet(m) {   // a piece of street with pavements, a line of little flags over it, on a cloud
      m.box(34, 0.16, 6.4, 0x4a4f5c, 0, -0.1, 0); for (const q of [-1, 1]) { m.box(34, 0.24, 3.4, 0xa39c90, 0, -0.12 + 0.02, q * 4.9); m.box(34, 0.26, 0.22, 0xbdb5a6, 0, -0.1, q * 3.3); } for (let i = -8; i <= 8; i++) m.box(1.1, 0.02, 0.14, 0xfff6e0, i * 2, -0.01, 0);
      for (let k = 0; k < 40; k++) { const a = k * 2.4, s = 4 + abs(sin(k * 3.1)) * 2.5; m.add(G.SPHERE, k % 3 ? 0xf4f6fb : 0xe3e9f4, (k - 20) * 0.9, -1.4 - abs(sin(k * 1.9)) * 0.8, sin(a) * 4.4, 0, k, 0, s, s * 0.45, s); }
      for (const x of [-8.5, 8.5]) { for (const q of [-1, 1]) { m.add(G.CYL, 0xff5c8a, x, 3, q * 6.2, 0, 0, 0, 0.14, 6, 0.14); m.add(G.SPHERE, 0xffc21f, x, 6.1, q * 6.2, 0, 0, 0, 0.4, 0.4, 0.4); } for (let i = 0; i < 16; i++) { const z = -6 + i * 0.8, y = 5.9 - sin(i / 15 * PI) * 0.7; m.add(G.CONE, [0xff5c8a, 0xffe14d, 0x35c06a, 0x38bdf8, 0x9b5cf6][i % 5], x, y - 0.25, z, PI, PI / 2, 0, 0.55, 0.55, 0.06); } }
    },
    n5plate(m) { m.add(G.CYL, 0x50647a, 0, -0.1, 0, 0, 0, 0, 10.4, 0.2, 10.4); m.add(G.CYL, 0xd99a1e, 0, -0.16, 0, 0, 0, 0, 10.8, 0.12, 10.8); for (let k = 0; k < 30; k++) { const a = k * 2.4, r = 1 + Math.sqrt(k / 30) * 4.4, s = 2.6 + abs(sin(k * 3.1)) * 1.8; m.add(G.SPHERE, k % 3 ? 0x707a8a : 0x626e82, cos(a) * r, -1.1 - abs(sin(k * 1.9)) * 0.9 + r * 0.09, sin(a) * r, 0, k, 0, s, s * 0.55, s); } },   // a cake plate on a cloud
  });

  // Vera's drawing: the floors of things you really did fall onto it, one after another
  function towerTalk(G2) {
    const got = G2 && G2.tower ? G2.tower.keys().slice().sort((a, b) => (b.got ? 1 : 0) - (a.got ? 1 : 0)).map(q => q.key).slice(0, 7) : [], K1 = 0.105, H1 = 3.4 * K1;
    const fall = (S, i, t) => { const m = S.F && S.F[i]; if (!m || t < 0) return; S.show('f' + i); const e = Math.min(1, t / 0.55), y = 0.09 + i * H1; S.move('f' + i, 0, y + 3.2 * (1 - e * e), 0, (1 - e) * 1.6 + sin(i * 2.1) * 0.07); m.scale.set(K1 * (1 + (e >= 1 ? Math.max(0, 0.16 - (t - 0.55) * 0.7) : 0)), K1 * (1 - (e >= 1 ? Math.max(0, 0.2 - (t - 0.55) * 0.9) : 0)), K1 * (1 + (e >= 1 ? Math.max(0, 0.16 - (t - 0.55) * 0.7) : 0))); if (e >= 1) S.once('l' + i, () => { S.sfx('pop'); S.fx('✨', 0, y + 0.3, 0, 4, { spread: 2, up: 2, size: 0.4 }); }); };
    return { lines: D.TOWER.MISSION.intro,
      setup(S) { S.F = G2.tower.mini(got).map((g, i) => { g.scale.setScalar(K1); S.mesh('f' + i, g, [0, 0, 6]); S.show('f' + i, false); return g; });
        const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#2459a8'; g.fillRect(0, 0, 512, 512); g.strokeStyle = 'rgba(255,255,255,.28)'; for (let i = 0; i <= 512; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.moveTo(0, i); g.lineTo(512, i); g.stroke(); } g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(150, 150, 212, 212); g.setLineDash([14, 10]); g.strokeRect(118, 118, 276, 276); for (const [x, y] of [[150, 150], [362, 150], [150, 362], [362, 362]]) { g.beginPath(); g.ellipse(x, y, 26, 40, 0, 0, TAU); g.stroke(); } g.fillStyle = '#fff'; g.font = '700 30px Fredoka, system-ui'; g.textAlign = 'center'; g.fillText('4 shoes', 256, 92); g.fillText('and then UP', 256, 452);
        const sheet = new window.THREE.Mesh(new window.THREE.PlaneGeometry(3, 3).rotateX(-PI / 2), new window.THREE.MeshLambertMaterial({ map: new window.THREE.CanvasTexture(c) })); sheet.userData.own = 1; S.mesh('sheet', sheet, [0, 0, 0.05]); S.sheet = sheet; S.mood('vera', 'joy'); },
      beats: [
        { secs: 2.8, cam: { a: [0.4, 3.4, 7.4], b: [0.2, 2.3, 5.6], la: [0, 0.9, 0], fa: 50, fb: 44 }, start(S) { S.pose('vera', 'cBow' in B ? 'cBow' : 'cHips'); S.sfx('whoosh'); }, tick(S, t) { const k = ease(0.3, 1.5, t); S.sheet.scale.set(1, 1, Math.max(0.02, k)); } },
        { line: 0, cam: { a: [-0.5, 1.5, 3.1], b: [-0.9, 1.5, 2.6], la: 'vera', fa: 40, fb: 33 }, start(S) { S.pose('vera', 'cPoint'); } },
        { line: 1, cam: { a: [0.6, 1.5, 3.3], b: [0.9, 1.5, 2.9], la: 'me', fa: 38, fb: 32 }, start(S) { S.pose('me', 'cText'); S.hold('me', 'phone'); S.pose('vera', 'cFold'); } },
        { line: 2, cam: { a: [0.3, 1.5, 5.4], b: [0.1, 1.6, 4.6], la: [0, 0.9, 0], fa: 44, fb: 40 }, start(S) { S.hold('me', null); S.pose('me', 'sGasp'); S.face(['me', 'vera'], [0, 0]); S.pose('vera', 'cConduct'); }, tick(S, t) { for (let i = 0; i < 4; i++) fall(S, i, t - 0.5 - i * 0.8); } },
        { line: 3, cam: { a: [-1.9, 1.3, 3.3], b: [-1.3, 1.7, 3.2], la: [0, 1.1, 0], fa: 44, fb: 42 }, start(S) { S.pose('vera', 'cLost'); S.pose('me', 'cLaugh'); }, tick(S, t) { for (let i = 0; i < 7; i++) fall(S, i, i < 4 ? 9 : t - 0.3 - (i - 4) * 0.6); } },
        { line: 4, cam: { a: [2.4, 0.8, 3.0], b: [0.4, 3.9, 4.4], la: [0, 1.0, 0], lb: [0, 2.0, 0], fa: 46, fb: 50 }, start(S) { S.pose('vera', 'cHips'); S.pose('me', 'cheer'); S.mood('me', 'joy'); S.tune(TUNE.fanfare, { bpm: 110 }); }, tick(S, t) { for (let i = 0; i < 7; i++) fall(S, i, 9); S.every('p', 0.3, () => S.paper(S.rand(-1.5, 1.5), 4, S.rand(-1, 1), 3, { up: 1 })); } },
      ] };
  }
  // the first parade: for once somebody else sees what you see
  const SEES = ['Sam: So that is what you see. How interesting!', 'Sam: You are very talented.', 'Sam: You have a wonderful imagination.'];
  function seen(G2) {
    const love = G2 && !G2.save.partner ? 'max' : 'sam', id = (G2 && G2.save.parade && G2.save.parade.last) || 'agent', d = D.PARADE.SHOW[id] || D.PARADE.STORY[id];
    const X = [-13, 15]; let T0 = 0; const roll = (S, x, dt) => { S.fx0 = x; S.move('float', x, 0, -4.7, -PI / 2 - 0.35); S.FL.tick(dt, S.tt, 1.5); S.BL.forEach((b, i) => { S.move('b' + i, x + 5 + i * 2.6, 3.7 + sin(S.tt * 1.5 + i) * 0.3, -4.6 + (i % 2 ? 0.9 : -0.9), -PI / 2 - 0.5); b.tick(dt, S.tt, i); }); S.BT.forEach((b, i) => S.move('t' + i, x - 4.4 - i * 1.25, abs(sin(S.tt * 5 + i)) * 0.45, -4.7 + (i % 2 ? 0.8 : -0.8), -PI / 2 - 0.6)); };
    return { lines: SEES.map(l => (love === 'max' ? l.replace('Sam:', 'Max:') : l)).concat(D.PARADE.MISSION.outro),
      setup(S) { S.tt = 0; S.FL = G2.parade.float(id); S.mesh('float', S.FL.obj, [-13, -3.3, 0]); S.BL = d.figs.map((k, i) => { const b = G2.parade.balloon(k, 1.9); S.mesh('b' + i, b.obj, [-9, -3, 3.7]); return b; }); S.BT = [0, 1, 2, 3].map(i => { const b = G2.parade.bit(d.bits[i % d.bits.length], 1.0); S.mesh('t' + i, b, [-16, -3, 0]); return b; }); S.mood(S.crowd([love]), 'joy'); S.x = -9; roll(S, S.x, 0.01); },
      tick(S, t, dt) { S.tt += dt; S.x += dt * 1.15 * (S.x > -1.5 && S.x < 0.6 ? 0.25 : 0.8); roll(S, Math.min(S.x, X[1]), dt); S.every('conf', 0.22, () => S.paper(S.rand(-6, 6), 5.5, Math.random() < 0.6 ? S.rand(-7, -4.5) : S.rand(3, 5), 3, { up: 1, spread: 1 })); },
      beats: [
        { secs: 4.6, cam: { a: [2.2, 1.9, 6.6], b: [0.9, 1.75, 5.0], la: [-2.2, 2.9, -4.6], lb: [-0.8, 3.0, -4.6], fa: 58, fb: 54 }, start(S) { S.tune(TUNE.polka, { bpm: 150, vol: 0.05 }); S.pose(love, 'cListen'); } },
        { secs: 2.6, cam: { a: [0.5, 1.5, -2.0], b: [0.5, 1.48, -1.3], la: love, fa: 42, fb: 34 }, start(S) { S.pose(love, 'sGasp'); S.mood(love, 'surprised'); } },
        { line: 0, cam: { a: [0.2, 1.5, -1.3], b: [0.3, 1.5, -1.0], la: love, fa: 36, fb: 31 }, start(S) { S.pose(love, 'cListen'); S.mood(love, 'joy'); } },
        { secs: 3.4, cam: { a: [1.6, 0.6, 0.0], b: [1.0, 0.9, -0.3], la: (t, k, S) => [S.fx0 * 0.8, 3.2, -4.7], fa: 62, fb: 56 }, start(S) { S.pose('e1', 'cHail'); S.firework(-4, -9, 12); S.firework(4, -9, 13); } },
        { line: 1, cam: { a: [-0.9, 1.52, -1.15], b: [-0.7, 1.5, -0.85], la: love, fa: 38, fb: 33 }, start(S) { S.face(love, 'me'); S.face('me', love); S.pose(love, 'cClap'); S.pose('me', 'sSwoon'); } },
        { line: 2, cam: { a: [1.5, 1.5, -1.4], b: [1.1, 1.48, -1.2], la: 'me', fa: 42, fb: 37 }, start(S) { S.pose(love, 'sSwoon'); S.mood('me', love === 'sam' ? 'love' : 'joy'); S.pose('me', 'cHips'); } },
        { secs: 2.8, cam: { a: [0.3, 1.5, -2.3], b: [0.1, 1.7, -2.8], la: [0, 1.15, 0.6], fa: 42, fb: 48 }, start(S) { S.at('me', -0.24, 0.6); S.at(love, 0.24, 0.6); S.face('me', love); S.face(love, 'me'); S.pose(['me', love], 'cHug'); S.pose(['e0', 'e1', 'e2', 'e3'], 'sJump'); S.fx(love === 'sam' ? '💗' : '🎉', 0, 2, 0.6, 6, { spread: 1.5, up: 3 }); } },
        { line: 3, cam: { a: [1.3, 1.5, -1.5], b: [1.6, 1.5, -1.1], la: 'coco', fa: 42, fb: 36 }, start(S) { S.pose('coco', 'cheer'); S.pose(['me', love], 'cListen'); S.face('coco', 'me'); } },
        { line: 4, cam: { a: [1.2, 1.6, -0.5], b: [1.5, 1.55, -0.4], la: 'coco', fa: 38, fb: 33 }, start(S) { S.pose('coco', 'cConduct'); } },
        { secs: 3.2, cam: { a: [0, 2.2, 5.4], b: [0, 3.0, 7.4], la: [0, 2.9, -4.7], fa: 56, fb: 62 }, start(S) { S.hour(20.0); S.x = -1.6; S.at('me', -0.45, 0.6); S.at(love, 0.5, 0.6); S.face(['me', love, 'coco'], [0, -6]); S.pose(['me', love], 'cheer'); S.pose('coco', 'sJump'); S.tune(TUNE.fanfare, { bpm: 120 }); }, tick(S, t) { fireworks(S, 0.5, 9); } },
      ] };
  }

  const scenes = {
    'needs:scene': Object.assign({ card: ['🎂', 'The five floors'], who: 'max', sky: 46, r: 6, hour: 11,
      cast: { max: { at: [-3.1, 1.3], face: 'me' }, me: { at: n5top(0).slice(0, 2), face: 'max', pose: 'cListen' } },
      things: [['plate', 'n5plate', [0, 0]]].concat(...[0, 1, 2, 3, 4].map(k => ['c', 'g', 'p'].map(s => [s + k, 'n5floor', [0, N5.Z, k * N5.H], { tint: { k, s }, hide: 1 }]))),
      all: [N5.INTRO, N5.END].concat(N5.FLOOR, N5.HERE, N5.PART), plan: needs }, needs(null, 'tour')),

    // ================================================================== what money is for (cft-tower.js, cft-parade.js, 2027-01-01)
    'c7-tower:intro': { ...towerTalk(null), card: ['📐', 'Vera has a drawing'], sky: 40, r: 6, hour: 10.5,
      cast: { vera: { at: [-2.1, 0.9], face: 'me', pose: 'cHips' }, me: { at: [2.0, 1.1], face: 'vera', pose: 'cListen' } },
      things: [['plate', 'n5plate', [0, 0]]], all: D.TOWER.MISSION.intro, plan: towerTalk },
    'c7-parade:outro': { ...seen(null), card: ['🎊', 'Everybody can see them'], sky: 34, r: 6, hour: 15.5, who: 'coco',
      cast: { me: { at: [-0.45, 0.6], face: [0, -6], pose: 'cHips' }, sam: { at: [0.5, 0.6], face: [0, -6], pose: 'cListen', if: s => !!s.partner }, max: { at: [0.5, 0.6], face: [0, -6], pose: 'cListen', if: s => !s.partner }, coco: { at: [3.4, 0.2], face: [0, -6], pose: 'cConduct' },
        e0: { extra: 7611, at: [-3.2, 0.9], face: [0, -6], pose: 'cheer' }, e1: { extra: 7614, kid: 1, at: [-2.2, 0.5], face: [0, -6], pose: 'sJump' }, e2: { extra: 7618, at: [6.1, 0.9], face: [0, -6], pose: 'cClap' }, e3: { extra: 7621, at: [-4.6, 0.6], face: [0, -6], pose: 'cClap' }, e4: { extra: 7627, at: [-3.9, -8.7], face: [0, 6], pose: 'cheer' }, e5: { extra: 7631, at: [3.6, -8.8], face: [0, 6], pose: 'sJump' }, e6: { extra: 7634, kid: 1, at: [0.4, -8.7], face: [0, 6], pose: 'cheer' } },
      things: [['street', 'paStreet', [0, -4.4]]], all: SEES.concat(SEES.map(l => l.replace('Sam:', 'Max:')), D.PARADE.MISSION.outro), plan: seen },

    // ================================================================== yes
    'c5-ask:outro': {
      card: ['💐', 'So...'], r: 3.4, hour: 18.4,
      cast: { me: { at: [-0.45, 0], face: 'sam', pose: 'sHold', hold: 'bouquet' }, sam: { at: [0.45, 0], face: 'me', pose: 'sGasp' } },
      things: [['l1', 'lantern', [-1.9, -1.1]], ['l2', 'lantern', [1.8, -1.2], { turn: PI }], ['b1', 'bush', [-1.2, -2.2]], ['b2', 'bush', [1.1, -2.3]]],
      lines: ['Sam: My {pt}... I mean, I\'m YOUR {pt}. You know what I mean.', 'Sam: Are you dancing? There isn\'t any music. ... Okay. Don\'t stop.'],
      tick(S) { S.every('p', 0.35, () => S.paper(S.rand(-2, 2), 4, S.rand(-2, 1), 2, { petal: 1, col: [0xff9ec4, 0xffd9e6, 0xffffff], up: 0, spread: 0.6 })); },
      beats: [
        { secs: 3, cam: { a: [-0.7, 1.55, 1.35], b: [-0.62, 1.52, 1.05], la: 'sam', fa: 34, fb: 29 }, start(S) { S.mood('sam', 'joy'); S.mood('me', 'smile'); } },
        { line: 0, cam: { a: [0.2, 1.5, 2.9], b: [0.0, 1.4, 2.2], la: [0, 1.25, 0], fa: 42 }, start(S) { S.hold('me', null); S.hold('sam', 'bouquet'); S.pose('sam', 'cFlower'); S.fx('💗', 0, 1.9, 0, 6, { up: 1.6, spread: 1, grav: 1, life: 1.6 }); } },
        { line: 1, cam: { a: orbit(3.1, 1.3, 0.2, 1.3), la: [0, 1.15, 0], fa: 42 }, start(S) { S.hold('sam', null); S.pose(['me', 'sam'], 'sWaltz'); S.tune(TUNE.waltz, { bpm: 150, vol: 0.05 }); }, tick(S, t) { pair(S, 'me', 'sam', 0, 0, 1.2 + t * 0.9); } },
        { secs: 5.5, cam: { a: orbit(k => 3 + k * 2.4, k => 1.2 + k * 2.6, 1.3, 2.6), la: [0, 1.1, 0], fa: 42, fb: 48 }, tick(S, t) { pair(S, 'me', 'sam', 0, 0, 4 + t * 1.15); S.every('h', 0.9, () => S.fx('💗', S.rand(-0.4, 0.4), 1.9, 0, 1, { up: 1.4, spread: 0.6, grav: 0.4, life: 2 })); } },
      ],
    },

    // ================================================================== the proposal
    'c8-propose:outro': {
      card: ['💍', 'One knee. Deep breath.'], r: 4, hour: 19.5,
      cast: { me: { at: [-3.2, 0.1], face: 'sam' }, sam: { at: [-2.6, -0.4], face: [6, 0] }, max: { at: [-1.5, -3.1], face: 'sam', hide: 1 }, rosa: { at: [1.6, -3.1], face: 'sam', hide: 1, hold: 'soup' } },
      things: [['h', 'heart', [0, 0]], ['b1', 'bush', [-1.5, -2.6]], ['b2', 'bush', [1.6, -2.6]], ['l1', 'lantern', [-2.7, -1.6]], ['l2', 'lantern', [2.8, -1.6], { turn: PI }]],
      lines: ['Sam: Yes! Yes, yes, yes! Yes! Yes, yes, yes, YES!', 'Max: We were NOT hiding in this bush for two hours!', 'Rosa: I brought soup. A proposal can take a long time.', 'Sam: Engaged! I have to call everyone. EVERYONE.'],
      beats: [
        { secs: 3.4, cam: { a: (t, k) => [-2.4 + k * 1.9, 0.75 + k * 0.4, 3.1], la: (t, k) => [-2.3 + k * 2.1, 1.05, 0], fa: 44 }, start(S) { S.go('me', -0.5, 0, 3.1, 'cHips'); S.go('sam', 0.5, -0.05, 3, 'sGasp'); S.tune(TUNE.lullaby, { bpm: 80 }); } },
        { secs: 3.2, cam: { a: [1.35, 1.75, 1.3], b: [1.1, 1.6, 0.95], la: 'me', fa: 40, fb: 32 }, start(S) { S.face('sam', 'me'); S.face('me', 'sam'); S.pose('me', 'sKneel'); S.hold('me', 'ringbox'); S.mood('me', 'smile'); } },
        { secs: 2, cam: { a: [-0.75, 0.85, 0.6], b: [-0.7, 0.9, 0.5], la: 'sam', fa: 40, fb: 30 }, start(S) { S.pose('sam', 'sGasp'); S.mood('sam', 'joy'); }, tick(S) { S.every('t', 0.5, () => S.fx('✨', 0.8, 1.2, -1.6, 1, { up: 1, spread: 0.6, grav: 0.4, life: 1.2 })); } },
        { line: 0, cam: { a: [0.3, 0.55, 3.2], b: [0.1, 0.7, 2.7], la: [0.1, 1.2, 0], fa: 46 }, start(S) { S.pose('sam', 'sJump'); S.paper(0, 1.4, 0, 40, { petal: 1, col: [0xff9ec4, 0xe8456f, 0xffffff], up: 5 }); } },
        { secs: 5, cam: { a: orbit(3.3, k => 0.8 + k * 1.2, -0.5, 0.9), la: [0, 1.35, 0], fa: 44 }, start(S) { S.hold('me', null); S.pose('me', 'sLifter'); S.pose('sam', 'sLifted'); S.tune(TUNE.joy, { bpm: 170 }); }, tick(S, t, k) { pair(S, 'me', 'sam', 0, 0, 1.6 + t * 2.6 * (1 - 0.35 * k), 0.24); S.up('sam', 0.42 * ease(0, 0.6, t) * (1 - ease(4.2, 4.9, t))); fireworks(S, 0.55); S.every('h', 0.5, () => S.fx('💗', 0, 2.3, 0, 1, { up: 2, spread: 1.2, grav: 0.5, life: 1.8 })); } },
        { line: 1, cam: { a: [-0.9, 1.35, 0.5], b: [-1.1, 1.35, -0.2], la: 'max', fa: 44, fb: 36 }, start(S) { S.up('sam', 0); S.A.me.yaw = S.A.sam.yaw = null; S.at('me', -0.45, 0.2); S.at('sam', 0.45, 0.1); S.pose(['me', 'sam'], 'cHips'); S.face(['me', 'sam'], [0, -5]); S.show('max'); S.show('rosa'); S.up('rosa', 0.24); S.pose('max', 'sJump'); S.sfx('pop'); S.paper(-1.5, 1.2, -2.7, 40, { up: 5 }); S.paper(1.6, 1.2, -2.7, 40, { up: 5 }); } },
        { line: 2, cam: { a: [1.1, 1.4, 0.4], b: [1.35, 1.4, -0.3], la: 'rosa', fa: 44, fb: 36 }, start(S) { S.pose('rosa', 'cOffer'); S.pose('max', 'cLaugh'); } },
        { line: 3, cam: { a: [0, 2.2, 5.2], b: [0, 1.5, 3.6], la: [0, 1.1, -0.6], fa: 46 }, start(S) { S.hold('sam', 'phone'); S.pose('sam', 'sPhone'); S.pose('me', 'cLaugh'); S.face('me', 'sam'); S.pose('max', 'cheer'); }, tick(S, t) { const a = t * 1.5, q = S.A.sam; q.x = sin(a) * 1.25; q.z = cos(a) * 1.0; q.yaw = a + PI * 1.5; q.sp = 1.7; q.stepPose = null; fireworks(S, 0.9); } },
        { secs: 1.6, cam: { a: [0, 1.7, 3.6], b: [0, 2.6, 6.4], la: [0, 1.3, -0.6], fa: 46 }, start(S) { S.A.sam.sp = 0; S.A.sam.yaw = null; S.at('me', -0.35, 0.3); S.at('sam', 0.4, 0.3); S.pose('me', 'cheer'); S.face('me', [0, 5]); S.face('sam', [0, 5]); S.pose('sam', 'sJump'); S.firework(-3, -8, 11); S.firework(3, -8, 12); } },
      ],
    },

    // ================================================================== 2026-12-30: what the family talks about is there to see: the crib, the baby falling asleep, the picnic, the volcano, the robot
    'c8-nest:outro': {
      card: ['🍼', 'Some assembly required'], r: 3.4, hour: 15.5,
      cast: { me: { at: [-1.3, 0.75], face: [0, 0], pose: 'dPut' }, sam: { at: [1.25, 0.35], face: 'me', pose: 'cHips' } },
      things: [['wall', 'nursery', [0, -1.6]], ['box', 'cribbox', [-2.0, 0.05, 0.16], { k: 1.6, turn: 0.4 }], ['crib', 'crib', [0, 0], { turn: PI / 2 }], ['mob', 'mobile', [0, 0, 2.15], { hide: 1 }], ['ted', 'teddy', [0.2, 0, 0.6], { hide: 1 }]],
      lines: ['Sam: It\'s perfect. Tiny socks are next.'],
      tick(S, t) { S.T.mob.rotation.y = t * 0.7; },
      beats: [
        { secs: 4, cam: { a: [2.6, 1.9, 3.4], b: [1.7, 1.7, 3.1], la: [-0.3, 0.8, 0], fa: 46 }, start(S) { S.tune(TUNE.lullaby, { bpm: 92 }); S.T.crib.scale.y = 0.05; }, tick(S, t) { const k = ease(0.3, 2.6, t), c = S.T.crib; c.scale.y = Math.max(0.05, k + sin(k * PI * 4) * 0.05); S.every('w', 0.5, () => { S.fx(['🔩', '🔧', '🪛'][Math.floor(t * 2) % 3], S.rand(-0.5, 0.5), 1.1, 0.1, 1, { up: 1.6, spread: 1, life: 0.9, size: 0.35 }); S.sfx('pop'); }); } },
        { secs: 3, cam: { a: [-0.9, 2.2, 2.5], b: [-0.3, 2.0, 2.2], la: [0, 1.2, 0], fa: 44 }, start(S) { S.T.crib.scale.y = 1; S.show('mob'); S.show('ted'); S.pose('me', 'cheer'); S.go('sam', 1.05, 0.7, 1, 'sPlace'); S.mood(['me', 'sam'], 'joy'); S.paper(0, 1.6, 0, 30, { up: 4 }); }, tick(S) { S.move('ted', 0.3, 0.56, 0, PI / 2 + 1.2); } },
        { line: 0, cam: { a: [1.0, 1.55, 2.5], b: [0.75, 1.5, 1.9], la: 'sam', fa: 40, fb: 33 }, start(S) { S.hold('sam', 'socks'); S.pose('sam', 'dShow'); S.face('sam', [0.8, 5]); S.pose('me', 'cClap'); S.face('me', 'sam'); } },
        { secs: 2.6, cam: { a: [0, 1.5, 3.4], b: [0, 1.9, 4.8], la: [0, 0.95, 0], fa: 46 }, start(S) { S.at('me', -0.95, 0.75); S.at('sam', -0.55, 0.8); S.hold('sam', null); S.face(['me', 'sam'], [0.1, 0]); S.pose('me', 'cHips'); S.pose('sam', 'sSwoon'); S.fx('💗', -0.6, 1.9, 0.6, 5, { up: 1.4, spread: 1, grav: 0.5, life: 1.8 }); } },
      ],
    },
    'c8-stroll:outro': {
      card: ['🌙', 'Shh. Back home, on tiptoe'], r: 3.4, hour: 20.6,
      cast: { me: { at: [-0.35, 2.4], face: [0, 0] }, sam: { at: [1.35, 0.9], face: 'me', pose: 'dHush' } },
      things: [['wall', 'nursery', [0, -1.6], { tint: 1 }], ['crib', 'crib', [0, 0], { turn: PI / 2 }], ['mob', 'mobile', [0, 0, 2.15]], ['lamp', 'nightlamp', [-1.75, -0.7]], ['l1', 'lantern', [1.9, -0.9]], ['pram', 'stroller', [1.75, 2.0], { turn: 0.9 }], ['ted', 'teddy', [0.38, 0, 0.6], { turn: 2.6 }], ['baby', 'babyzz', [0, 0]]],
      lines: ['Sam: Out like a light. You\'re a natural parent.'],
      setup(S) { S.arms = 1; },
      tick(S, t) { S.T.mob.rotation.y = t * 0.6; const a = S.A.me, b = S.T.baby; if (S.arms) { const f = a.g.rotation.y; S.move('baby', a.x + 0.02, 1.02 + sin(t * 1.5) * 0.015, a.z - 0.3, PI / 2 + 0.25); b.rotation.z = 0; } b.scale.y = 1 + sin(t * 1.6) * 0.05; S.every('z', 1.9, () => S.fx('💤', b.userData.set.x - 0.2, S.arms ? 1.5 : 1.25, b.userData.set.z, 1, { up: 0.7, spread: 0.25, grav: 0.05, size: 0.3, life: 1.8 })); },
      beats: [
        { secs: 4, cam: { a: [-2.3, 1.75, 1.7], b: [-1.6, 1.6, 1.2], la: [0, 1.05, 0.6], fa: 46, fb: 42 }, start(S) { S.tune(TUNE.lullaby.concat(TUNE.lullaby), { bpm: 74, wave: 'sine', vol: 0.09 }); S.pose('me', 'sCradle'); S.go('me', 0, 0.78, 3.2, 'sCradle'); S.mood(['me', 'sam'], 'love'); }, tick(S, t) { const a = S.A.me; if (a.go) a.stepPose = 'sCradle'; } },
        { secs: 3.6, cam: { a: [-1.35, 1.75, 0.75], b: [-1.1, 1.6, 0.55], la: [0, 0.85, 0.1], fa: 44, fb: 40 }, start(S) { S.at('me', 0, 0.78); S.pose('me', 'dLay'); }, tick(S, t) { const k = ease(0.3, 1.7, t); S.arms = k < 1 ? 1 : 0; S.move('baby', 0.02, 1.02 - 0.5 * k - (k < 1 ? 0 : 0), 0.48 * (1 - k), PI / 2); if (k >= 1) S.arms = 0; } },
        { secs: 3.4, cam: { a: [-0.55, 1.75, 0.55], b: [-0.3, 1.45, 0.32], la: [-0.1, 0.6, 0], fa: 40, fb: 32 }, start(S) { S.arms = 0; S.move('baby', 0.02, 0.52, 0, PI / 2); S.at('me', 0.85, 1.1); S.pose('me', 'cHips'); } },
        { line: 0, cam: { a: [-0.6, 1.5, 2.2], b: [-0.3, 1.45, 1.8], la: 'sam', fa: 42, fb: 36 }, start(S) { S.at('me', 0.35, 0.95); S.at('sam', 0.95, 0.9); S.face(['me', 'sam'], [0, 0]); S.face('sam', 'me'); S.pose('sam', 'cTalk'); S.pose('me', 'sSwoon'); } },
        { secs: 4, cam: { a: [0, 1.5, 2.9], b: [0, 2.1, 5.2], la: [0, 0.95, 0], fa: 44, fb: 50 }, start(S) { S.at('me', -0.14, 0.95); S.at('sam', 0.22, 0.95); S.A.me.yaw = -0.35; S.A.sam.yaw = 0.35; S.pose(['me', 'sam'], 'cHug'); S.mood(['me', 'sam'], 'smile'); }, tick(S, t) { S.every('st', 0.6, () => S.fx('✨', S.rand(-1, 1), 1.9, -0.6, 1, { up: 0.5, spread: 0.4, grav: 0.1, life: 1.6, size: 0.3 })); } },
      ],
    },
    'c8-picnic:outro': {
      card: ['🧺', 'The good spot, before anybody else'], r: 3.8, hour: 13.5,
      cast: { me: { at: [-0.75, 0.15], face: [0.2, 0.6], pose: 'ground' }, sam: { at: [0.75, 0.05], face: [-0.2, 0.6], pose: 'ground' }, kid: { at: [0.05, -0.65], face: [0, 3], pose: 'ground', if: s => s.kids.length > 0 && !BABY(s, 0) } },
      things: [['b', 'blanket', [0, 0]], ['bask', 'picnicbag', [-0.25, 0.5, 0.42], { turn: 0.4 }], ['dish', 'loaf', [0.3, 0.55, 0.12], { turn: 0.8, k: 1.1 }], ['cake', 'cake', [0.1, 0.3], { k: 0.14 }], ['kite', 'kite', [2.4, -2.6, 3.6]], ['bu', 'bush', [-2.3, -1.9]], ['bu2', 'bush', [2.4, -2.0]], ['pram', 'stroller', [0.1, -1.25], { turn: PI, if: LAST }], ['bb', 'babyup', [0.1, -1.25, 0.78], { turn: PI, if: LAST }]],
      lines: ['Sam: Sun, sandwiches and the people I love. Perfect day.'],
      tick(S, t) { S.move('kite', 2.4 + sin(t * 0.9) * 0.6, 3.5 + sin(t * 1.4) * 0.3, -2.6, sin(t) * 0.3); S.every('b', 1.6, () => S.fx('🦋', S.rand(-1.6, 1.6), 1.0, S.rand(-1, 0.4), 1, { up: 0.9, spread: 1, grav: 0, life: 2.4, size: 0.28 })); },
      beats: [
        { secs: 4.4, cam: { a: orbit(k => 4.4 - k, 1.7, -0.9, -0.2), la: [0, 0.6, 0], fa: 46 }, start(S) { S.tune(TUNE.joy, { bpm: 150 }); S.hold('me', 'sandwich'); S.hold('sam', 'cup'); S.mood(['me', 'sam', 'kid'], 'joy'); } },
        { line: 0, cam: { a: [-0.3, 0.95, 2.0], b: [0, 0.9, 1.6], la: 'sam', fa: 40, fb: 34 }, start(S) { S.face('sam', 'me'); S.face('me', 'sam'); } },
        { secs: 4.2, cam: { a: [0, 0.9, 3.0], b: [0, 2.6, 5.6], la: [0, 0.6, 0], lb: [0, 0.9, -0.4], fa: 44, fb: 50 }, start(S) { S.hold('me', null); S.hold('sam', null); S.face(['me', 'sam'], 'kid'); if (S.A.kid) { S.at('kid', 0.0, -0.95); S.pose('kid', 'sJump'); } S.pose(['me', 'sam'], 'ground'); S.fx('💛', 0, 1.6, 0, 6, { up: 1.5, spread: 1.4, grav: 0.4, life: 2 }); } },
      ],
    },
    's-kid-science:outro': {
      card: ['🌋', 'Stand back. Further.'], r: 4, hour: 14,
      cast: { me: { at: [-1.6, 0.5], face: [0, 0], pose: 'cWatch' }, sam: { at: [-2.2, -0.2], face: [0, 0], pose: 'cWatch' }, kid: { at: [0.95, 0.25], face: [0, 0], pose: 'cPoint' }, judge: { extra: 63, at: [1.9, -0.5], face: [0, 0], pose: 'cWatch', hold: 'clipboard' }, a: { extra: 91, kid: 1, at: [-1.4, -1.3], face: [0, 0], pose: 'cWatch' }, b: { extra: 105, kid: 1, at: [1.5, -1.5], face: [0, 0], pose: 'cWatch' } },
      things: [['v', 'volcano', [0, 0]], ['t1', 'toast', [0, 0, 1.2], { hide: 1 }], ['t2', 'toast', [0, 0, 1.2], { hide: 1 }], ['bn', 'balloons', [2.7, -1.6]]],
      lines: ['{kid}: First prize!! The volcano erupted AND made toast.'],
      beats: [
        { secs: 3, cam: { a: [1.7, 1.5, 2.6], b: [1.0, 1.35, 2.2], la: [0, 1.0, 0], fa: 44 }, start(S) { S.tune(TUNE.fanfare, { bpm: 100 }); }, tick(S, t) { S.move('v', sin(t * 40) * 0.012 * t, 0, 0); S.every('s', 0.3, () => S.fx('💨', 0, 1.35, 0, 1, { up: 1.4, spread: 0.3, grav: 0, life: 1.1, size: 0.3 })); } },
        { secs: 4, cam: { a: [0.2, 0.95, 3.6], b: [0, 1.2, 4.6], la: [0, 1.5, 0], lb: [0, 1.9, 0], fa: 46, fb: 52 }, start(S) { S.sfx('whoosh'); S.pose(S.crowd(['judge']), 'sGasp'); S.pose('judge', 'sReel'); S.show('t1'); S.show('t2'); S.mood(S.crowd([]), 'joy'); }, tick(S, t) { S.every('l', 0.08, () => S.fx(t % 0.4 < 0.2 ? '🔥' : '🟠', 0, 1.35, 0, 1, { up: 6, spread: 1.6, grav: 7, life: 1.4, size: 0.3 })); for (const [n, x, d] of [['t1', -0.95, 0], ['t2', 0.8, 0.25]]) { const k = Math.min(1, Math.max(0, (t - 0.2 - d) / 1.9)); S.move(n, x * k, 1.25 + sin(k * PI) * 1.7 - k * 0.45 + (k >= 1 ? 0 : 0), 0.1 * k); S.T[n].rotation.x = k < 1 ? t * 9 : -PI / 2; S.T[n].visible = k < 1; } S.once('grab', () => {}); if (t > 2.2) S.once('got', () => { S.hold('me', 'toast'); S.pose('me', 'dShow'); S.sfx('pop'); }); } },
        { line: 0, cam: { a: [0.3, 1.25, 2.2], b: [0.5, 1.15, 1.8], la: 'kid', fa: 42, fb: 34 }, start(S) { S.hold('kid', 'cup'); S.face('kid', [0.4, 4]); S.pose('kid', 'sJump'); S.pose(S.crowd(['kid', 'me']), 'cClap'); S.paper(0.9, 1.9, 0.2, 50, { up: 5 }); } },
        { secs: 3, cam: { a: [0, 1.3, 3.8], b: [0, 1.9, 5.4], la: [0, 1.1, 0], fa: 46 }, start(S) { S.at('me', 0.35, 0.75); S.at('sam', 1.55, 0.7); S.at('kid', 0.95, 0.8); S.face(S.crowd([]), [0.9, 6]); S.pose(['me', 'sam', 'kid'], 'cheer'); S.tune(TUNE.joy, { bpm: 170 }); }, tick(S) { S.every('l', 0.4, () => S.fx('🔥', 0, 1.35, 0, 1, { up: 3, spread: 0.8, grav: 5, life: 1, size: 0.25 })); } },
      ],
    },
    's-jay-battery:outro': {
      card: ['🤖', 'Four batteries later'], r: 3.4, hour: 15,
      cast: { jay: { at: [0.75, 0.15], face: [0, 0], pose: 'dPut' }, me: { at: [-0.95, 0.35], face: [0, 0], pose: 'cHips' } },
      things: [['table', 'stand', [0, -0.1]], ['bot', 'toaster', [0, -0.1, 0.52], { k: 1.5 }], ['t1', 'toast', [0, -0.1, 0.7], { hide: 1, k: 1.3 }]],
      lines: ['Jay: It lives! It... makes toast. Perfect toast.'],
      beats: [
        { secs: 3.2, cam: { a: [-0.2, 1.4, 2.5], b: [0, 1.15, 1.8], la: [0, 0.75, 0], fa: 44, fb: 38 }, start(S) { S.tune(TUNE.fanfare, { bpm: 96 }); }, tick(S, t) { S.every('z', 0.3, () => S.fx('⚡', S.rand(-0.2, 0.2), 0.9, 0, 1, { up: 1.5, spread: 1, life: 0.6, size: 0.3 })); const w = ease(1.4, 2.4, t); S.move('bot', sin(t * 30) * 0.02 * w, 0.52 + abs(sin(t * 9)) * 0.06 * w, -0.1, sin(t * 6) * 0.35 * w); } },
        { line: 0, cam: { a: [0.1, 1.5, 2.9], b: [0.25, 1.45, 2.6], la: 'jay', lb: [0.45, 1.35, 0], fa: 42, fb: 42 }, start(S) { S.sfx('pop'); S.show('t1'); S.face('jay', [0.2, 4]); S.pose('jay', 'sJump'); S.pose('me', 'sGasp'); S.mood(['jay', 'me'], 'joy'); S.fx('🍞', 0, 1.1, 0, 3, { up: 4, spread: 1.4, life: 1.3 }); }, tick(S, t) { const k = Math.min(1, t / 1.3); S.move('t1', -0.7 * k, 0.8 + sin(k * PI) * 1.1 + 0.25 * k, 0.15 * k); S.T.t1.rotation.x = t * 8; if (k >= 1) S.once('got', () => { S.show('t1', false); S.hold('me', 'toast'); S.pose('me', 'cIce'); }); S.move('bot', 0, 0.52 + abs(sin(t * 5)) * 0.05, -0.1, sin(t * 3) * 0.3); } },
        { secs: 2.6, cam: { a: [0, 1.2, 2.6], b: [0, 1.5, 3.8], la: [0, 1.0, 0], fa: 44 }, start(S) { S.pose('jay', 'cHips'); S.face('jay', 'me'); S.fx('⭐', -0.9, 1.9, 0.3, 4, { up: 1.6, spread: 1, life: 1.4 }); }, tick(S, t) { S.move('bot', 0, 0.52 + abs(sin(t * 5)) * 0.05, -0.1, sin(t * 3) * 0.3); } },
      ],
    },

    // ================================================================== the wedding
    'c8-wedding:outro': {
      card: ['💒', 'Everybody is here. Even Chad.'], r: 5.6, hour: 16.6,
      cast: Object.assign({ me: { at: [-0.5, -2.25], face: [0, 6], pose: 'cHips' }, sam: { at: [0, 6.6], face: [0, -3], wear: 'wedding', hold: 'bouquet' }, rosa: { at: [0, -3.05], face: [0, 6], pose: 'sVows', hold: 'vowbook' }, cat: { animal: 'cat', color: 0xd98a4a, at: [0, 4.4], face: [0, -3] } }, GUESTS),
      things: [['arch', 'arch', [0, -3.1]], ['run', 'runner', [0, 0.9]], ['cushion', 'cushion', [0, 4.4]]].concat([[-1.25, 0.55], [-2.05, 0.6], [1.25, 0.55], [2.05, 0.6], [-1.25, 1.9], [-2.05, 1.95], [1.25, 1.9], [2.05, 1.95]].map(([x, z], i) => ['ch' + i, 'chair', [x, z]]), [['bulbs', 'bulbs', [0, 0]], ['poles', 'poles', [0, 0]], ['cake', 'cake', [-3.6, -2.6], { k: 0.85 }]]),
      lines: ['Rosa: Dearly beloved, and also Chad. These two can\'t stop looking at each other, so we may as well make it official.',
        'Sam: You came in for flowers, and you didn\'t know the name of a single one. I have loved you since "the red one, please".',
        'Max: I have the rings! I had the rings. The CAT has the rings!',
        'Rosa: Then by the power of this city, and a website Jay found, you are married! Kiss, kiss! What are you waiting for?',
        'Chad: No. No, no, no. ... It does smell nice, though.',
        'Everyone: 🎉 CONGRATULATIONS! 🎉', 'Max: I\'m not crying, YOU\'RE crying.'],
      setup(S) { S.mood(S.crowd(['chad']), 'smile'); S.mood('chad', 'firm'); },
      beats: [
        { secs: 5.2, cam: { a: [6.4, 5.2, 8.6], b: [2.6, 2.0, 5.6], la: [0, 0.8, 0], lb: [0, 0.6, 1.4], fa: 52, fb: 42 }, start(S) { S.tune(TUNE.bride, { bpm: 84 }); S.face(S.crowd(['me', 'sam', 'rosa']), 'cat'); S.go('cat', 0.75, -2.1, 9.5); }, tick(S) { const c = S.A.cat; S.move('cushion', c.x, 0.02, c.z); } },
        { secs: 7.2, cam: { a: (t, k, S) => [0.45 - k * 0.2, 1.1 + k * 0.3, max(S.A.sam.z - 3.1 + k * 0.7, -2.6)], la: 'sam', fa: 44, fb: 40, low: 0.32 }, start(S) { S.go('sam', 0.5, -0.2, 7, 'sHold'); S.face(S.crowd(['me', 'sam', 'rosa']), 'sam'); S.pose(S.crowd(['me', 'sam', 'rosa', 'chad']), 'cClap'); S.pose('chad', 'cFold'); S.pose('benny', 'sTears'); }, tick(S, t) { const c = S.A.cat; S.move('cushion', c.x, 0.02, c.z); S.every('p', 0.22, () => S.paper(S.rand(-1.8, 1.8), 2.8, S.A.sam.z - 0.8, 2, { petal: 1, col: [0xff9ec4, 0xffffff, 0xffd9e6], up: 0.4, spread: 0.7 })); } },
        { secs: 2.6, cam: { a: [0.55, 1.5, -0.8], b: [0.4, 1.48, -1.1], la: 'me', fa: 38, fb: 30 }, start(S) { S.at('sam', 0.5, -2.25); S.pose('sam', 'sHold'); S.pose('me', 'sSwoon'); S.mood('me', 'joy'); S.face('me', 'sam'); S.face('sam', 'me'); } },
        { line: 0, cam: { a: [0.1, 1.5, 0.1], b: [0, 1.5, -0.7], la: 'rosa', fa: 46, fb: 42 }, start(S) { S.pose('me', 'sHold'); S.hold('sam', null); S.pose('sam', 'sHold'); S.pose(S.crowd(['me', 'sam', 'rosa']), 'cListen'); S.pose('chad', 'cFold'); S.face(S.crowd(['me', 'sam', 'rosa']), [0, -2.6]); } },
        { line: 1, cam: { a: [-0.95, 1.62, -1.0], b: [-0.8, 1.58, -1.3], la: 'sam', fa: 36, fb: 28 }, start(S) { S.mood('sam', 'love'); } },
        { line: 2, cam: { a: [-0.2, 1.4, 1.9], b: [-0.5, 1.4, 1.6], la: 'max', lb: [-0.6, 0.9, 0.0], fa: 44, fb: 48 }, start(S) { S.pose('max', 'cLost'); S.face('max', [0, 6]); } },
        { secs: 3, cam: { a: [0.2, 0.5, -0.4], b: [0.05, 0.75, -1.05], la: [0.6, 0.35, -2.1], lb: [0, 1.15, -2.25], fa: 40, fb: 30 }, start(S) { S.pose('max', 'cClap'); }, tick(S, t) { if (t > 1.3) S.show('cushion', false); S.every('r', 0.45, () => S.fx('✨', 0, 1.15, -2.2, 1, { up: 1, spread: 0.5, grav: 0.3, life: 1.1 })); } },
        { line: 3, cam: { a: [-0.12, 1.45, -0.3], b: [0, 1.5, -0.9], la: 'rosa', fa: 46, fb: 40 }, start(S) { S.pose('rosa', 'cheer'); S.mood('rosa', 'joy'); } },
        { secs: 5.6, cam: { a: orbit(k => 1.7 + k * 0.35, k => 1.35 + k * 0.75, -0.7, 0.7, 0, -2.25), la: [0, 1.35, -2.25], fa: 36, fb: 46 }, start(S) { S.at('me', -0.2, -2.25); S.at('sam', 0.2, -2.25); S.pose(['me', 'sam'], 'sKiss'); S.pose(S.crowd(['me', 'sam', 'chad']), 'sJump'); S.pose('chad', 'cClap'); S.mood(S.crowd([]), 'joy'); S.tune(TUNE.bells, { bpm: 150, wave: 'sine', vol: 0.09 }); }, tick(S, t) { S.once('c', () => { S.paper(-2, 1, -1.6, 90, { up: 8 }); S.paper(2, 1, -1.6, 90, { up: 8 }); S.sfx('pop'); }); S.every('h', 0.4, () => S.fx('💗', S.rand(-0.5, 0.5), 2, -2.25, 1, { up: 2, spread: 1, grav: 0.4, life: 2 })); S.every('d', 0.8, () => S.fx('🕊️', S.rand(-2, 2), 1.6, -3, 2, { up: 6, spread: 3, grav: -1, life: 2.2 })); } },
        { secs: 5, cam: { a: [2.0, 1.6, -2.6], b: [1.3, 2.4, -2.5], la: [0.15, 1.5, -1.5], lb: [-0.8, 1.1, 1.3], fa: 54, fb: 50 }, start(S) { S.hold('sam', 'bouquet'); S.at('sam', 0.2, -1.7); S.face('sam', [0.2, -6]); S.pose('sam', 'sToss'); S.pose('me', 'cClap'); S.face('me', 'sam'); S.face(S.crowd(['me', 'sam', 'rosa']), [0, -2]); S.pose(['max', 'kim', 'jay', 'benny', 'zoe', 'priya', 'ollie'], 'sCatch'); S.pose('chad', 'cFold'); S.thing('fly', 'bouquet', [0, 0], { hide: 1, k: 1.25 }); },
          tick(S, t) { const k = (t - 1.1) / 1.9; if (k < 0) return; if (k < 1) { S.once('off', () => { S.hold('sam', null); S.show('fly'); }); S.move('fly', 0.2 - 2.25 * k, 1.9 + 4 * k * (1 - k) * 2.1 - 0.75 * k, -1.7 + 3.0 * k, k * 9); } else S.once('got', () => { S.show('fly', false); S.hold('chad', 'bouquet'); S.pose('chad', 'cFrozen'); S.pose(['zoe', 'max', 'kim'], 'cLaugh'); S.face(S.crowd(['chad']), 'chad'); S.paper(-2, 1.6, 1.4, 30, { petal: 1, col: [0xff9ec4, 0xffffff] }); }); } },
        { line: 4, cam: { a: [-1.5, 1.6, 3.1], b: [-1.7, 1.55, 2.75], la: 'chad', fa: 36, fb: 30 }, start(S) { S.face('chad', [-1.6, 5]); S.pose('chad', 'cFlower'); } },
        { line: 5, cam: { a: [0, 1.4, 6.8], b: [0, 2.1, 5.6], la: [0, 1.1, 0], fa: 50 }, start(S) {
            S.hour(20.2); for (let i = 0; i < 8; i++) S.show('ch' + i, false); S.show('run', false); S.hold('chad', null); S.at('rosa', 0, -2.4); S.show('cat', false);
            S.crowd(['me', 'sam']).forEach((id, i, l) => { const a = i / l.length * TAU + 0.35; S.at(id, sin(a) * 2.9, cos(a) * 2.5); S.face(id, [0, 0]); S.pose(id, i % 3 ? 'cClap' : 'cheer'); }); S.at('me', -0.2, 0); S.at('sam', 0.2, 0); S.pose(['me', 'sam'], 'sWaltz'); S.tune(TUNE.waltz.concat(TUNE.waltz), { bpm: 160, vol: 0.06 }); }, tick(S, t) { pair(S, 'me', 'sam', 0, 0, t * 1.1, 0.23); fireworks(S, 0.7, 8); } },
        { secs: 7, cam: { a: orbit(k => 2.0 + k * 0.4, k => 1.25 + k * 1.1, 0.3, 2.6), la: [0, 1.15, 0], fa: 42, fb: 52 }, start(S) { S.pose(['zoe', 'jay', 'kim'], 'dance'); S.pose(['max'], 'sTears'); }, tick(S, t) { const a = 1.5 + t * 1.25; pair(S, 'me', 'sam', sin(t * 0.6) * 0.5, cos(t * 0.6) * 0.4, a, 0.23); S.every('b', 0.18, () => S.paper(S.rand(-2.5, 2.5), 4.2, S.rand(-2, 2), 2, { petal: Math.random() < 0.5, up: 0, spread: 0.8 })); fireworks(S, 0.6, 8); } },
        { line: 6, cam: { a: 0, la: 'max', fa: 38, fb: 32 }, start(S) { const m = S.A.max, l = Math.hypot(m.x, m.z) || 1; this.cam.a = [m.x - m.x / l * 1.5 + 0.3, 1.6, m.z - m.z / l * 1.5]; this.cam.a[1] = 1.3; this.cam.b = [m.x - m.x / l * 1.2 + 0.25, 1.3, m.z - m.z / l * 1.2]; S.pose('max', 'sTears'); }, tick(S, t) { pair(S, 'me', 'sam', 0, 0, t * 1.1, 0.23); } },
        { secs: 3.4, cam: { a: [0, 1.5, 5.6], b: [0, 1.45, 5.0], la: [0, 1.05, 0], fa: 44 }, start(S) {   // the photograph
            S.A.me.yaw = S.A.sam.yaw = null; S.at('me', -0.35, 0.5); S.at('sam', 0.35, 0.5); S.face(['me', 'sam'], [0, 8]); S.pose(['me', 'sam'], 'cHug'); S.show('cat'); S.at('cat', 0.95, 1.1); S.face('cat', [0, 8]); S.crowd(['me', 'sam']).forEach((id, i, l) => { const q = i < 5 ? [-1.9 + i * 0.95, -0.35] : [-1.45 + (i - 5) * 0.95, -1.15]; S.at(id, q[0], q[1]); S.face(id, [0, 8]); S.pose(id, ['cheer', 'sGasp', 'cheer', 'cPosing', 'cLaugh'][i % 5]); if (i > 4) S.up(id, 0.32); }); },
          tick(S, t) { if (t > 2.1) S.once('flash', () => { S.fx('📸', 0, 1.5, 3.8, 1, { up: 0.5, spread: 0.1, life: 0.6 }); S.paper(0, 2.6, -1, 80, { up: 5, spread: 4 }); S.firework(-4, -9, 12); S.firework(4, -9, 12); }); } },
      ],
    },

    // ================================================================== somebody new
    'c8-baby:outro': {
      card: ['👶', 'Eleven minutes later (or eleven hours)'], r: 4,
      cast: { me: { at: [-1.9, 1.2], face: [6, 1.2] }, max: { at: [1.6, -0.3], face: 'me', pose: 'cStretch' }, rosa: { at: [2.2, 0.5], face: 'me', pose: 'cWatch', hold: 'soup' }, kim: { at: [1.1, -1.1], face: 'me', pose: 'cFold' }, sam: { at: [0, -1.9], face: [0, 6], hide: 1 } },
      things: [['ball', 'balloons', [-1.7, -1.4]], ['pram', 'pram', [2.0, -1.6], { turn: 0.7 }], ['l1', 'lantern', [-2.7, -0.6]], ['baby', 'bundle', [0, 0], { hide: 1, k: 0.62 }]],
      lines: ['Max: Is it here? Is it a girl? Is it a boy? Is it a DRUMMER?', 'Narrator: A tiny voice fills the air. Welcome to the family, little one. 👶', 'Sam: These are your people. They are very loud. You\'ll fit right in.', 'Rosa: Look at those cheeks! I made soup. No teeth? Then it\'s for later.'],
      beats: [
        { secs: 4.6, cam: { a: [-0.6, 1.1, 5.2], b: [0.3, 1.2, 4.7], la: [0, 1, 0], fa: 44 }, start(S) { S.go('me', 0.9, 1.3, 1.15); }, tick(S, t) { const leg = Math.floor(t / 1.15); if (S.leg !== leg) { S.leg = leg; S.go('me', leg % 2 ? -1.5 : 0.9, 1.3, 1.15); } } },
        { line: 0, cam: { a: [0.2, 1.5, 1.6], b: [0.5, 1.5, 1.2], la: 'max', fa: 42, fb: 36 }, start(S) { S.at('me', -1.2, 0.9); S.face('me', 'max'); S.pose('me', 'cHips'); S.pose('max', 'cLost'); } },
        { secs: 3.4, cam: { a: [0, 1.0, 1.9], b: [0, 1.35, 0.4], la: [0, 1.2, -1.9], fa: 46, fb: 34 }, start(S) { S.show('sam'); S.pose('sam', 'sCradle'); S.go('sam', 0, -1.0, 2.6, 'sCradle'); S.show('baby'); S.mood('sam', 'love'); S.tune(TUNE.lullaby, { bpm: 76, wave: 'sine', vol: 0.09 }); S.face(['me', 'max', 'rosa', 'kim'], 'sam'); S.pose(['me', 'max', 'rosa', 'kim'], 'sGasp'); }, tick(S, t) { S.nurse('sam'); } },
        { line: 1, cam: { a: [-0.35, 1.45, 0.1], b: [-0.25, 1.4, -0.2], la: [0, 1.12, -1.15], fa: 38, fb: 32 }, tick(S) { S.nurse('sam'); S.every('s', 0.7, () => S.fx('✨', S.rand(-0.3, 0.3), 1.4, -1.2, 1, { up: 0.6, spread: 0.4, grav: 0.1, life: 1.4 })); } },
        { secs: 2.6, cam: { a: [0.1, 0.95, -1.9], b: [0.1, 1.0, -1.7], la: [0, 1.5, 0.4], fa: 62 }, start(S) { S.show('sam', false); S.show('baby', false); S.at('me', -0.12, -0.75); S.at('max', 0.42, -0.65); S.at('rosa', -0.62, -0.55); S.at('kim', 0.9, -0.4); S.face(['me', 'max', 'rosa', 'kim'], [0.05, -1.9]); S.hold('rosa', null); S.pose(['me', 'max', 'rosa', 'kim'], 'sPeek'); S.mood(['me', 'max', 'rosa', 'kim'], 'joy'); } },   // what the baby sees
        { secs: 2.2, cam: { a: [0.5, 1.4, 2.6], b: [0.4, 1.4, 2.4], la: [0, 1.15, -0.8], fa: 42 }, start(S) { S.show('sam'); S.show('baby'); S.at('sam', 0, -1.25); S.pose('sam', 'sCradle'); S.at('me', -0.75, -0.8); S.at('max', 0.85, -0.7); S.at('rosa', -1.35, -0.2); S.at('kim', 1.45, 0); S.face(['me', 'max', 'rosa', 'kim'], 'sam'); S.pose(['me', 'max', 'rosa', 'kim'], 'sPeek'); }, tick(S, t) { S.nurse('sam'); if (t > 0.7) S.once('achoo', () => { S.fx('💨', 0, 1.2, -0.9, 3, { up: 0.6, spread: 1, grav: 0, life: 0.8 }); S.sfx('swish'); S.pose(['me', 'max', 'rosa', 'kim'], 'sReel'); }); } },   // it sneezed. The smallest sneeze in the city
        { line: 2, cam: { a: [-0.9, 1.5, 0.7], b: [-0.6, 1.5, 0.3], la: 'sam', fa: 38, fb: 32 }, start(S) { S.pose(['me', 'max', 'rosa', 'kim'], 'cLaugh'); }, tick(S) { S.nurse('sam'); } },
        { line: 3, cam: { a: [-0.2, 1.5, 1.2], b: [-0.4, 1.5, 0.9], la: 'rosa', fa: 40, fb: 34 }, start(S) { S.hold('rosa', 'soup'); S.face('rosa', 'sam'); S.pose('rosa', 'cOffer'); S.pose(['me', 'max', 'kim'], 'cClap'); }, tick(S) { S.nurse('sam'); } },
        { secs: 5, cam: { a: [0, 1.0, 1.9], b: [0, 0.7, 4.4], la: [0, 1.6, -1.1], lb: [0, 2.1, -1.0], fa: 44, fb: 52 }, start(S) { S.at('me', -0.02, -0.95); S.at('sam', -0.85, -1.0); S.face('me', [0, 6]); S.face(['sam', 'max', 'rosa', 'kim'], 'me'); S.pose('me', 'sCarry'); S.pose('sam', 'sGasp'); S.pose(['max', 'kim', 'rosa'], 'sJump'); S.tune(TUNE.fanfare, { bpm: 110 }); }, tick(S, t, k) { S.move('baby', 0.0, 1.78 + ease(0, 1, t) * 0.06, -0.86, 0); S.move('ball', -1.7, t * t * 0.16, -1.4); S.once('b', () => S.paper(0, 2.2, -1, 90, { up: 6, spread: 3, col: [0xff9ec4, 0x8fd3ff, 0xffe08a, 0xffffff] })); fireworks(S, 0.8, 6); } },
      ],
      setup(S) { S.nurse = id => { const a = S.A[id]; S.move('baby', a.x + 0.03, 0.99 + sin(S.nt = (S.nt || 0) + 0.02) * 0.015, a.z + 0.21, 0); }; },
    },

    // ================================================================== the crown
    'c6-king:outro': {
      card: ['👑', 'By order of nobody in particular'], r: 5,
      cast: Object.assign({ me: { at: [0, 5.2], face: [0, -3] }, luna: { at: [0.95, -2.3], face: [0, 6], hold: 'heldcrown', pose: 'cHips' }, kai: { at: [-1.1, 2.6], face: 'me' }, jay: { at: [1.1, 2.6], face: 'me' }, dmitri: { at: [-1.1, 1.3], face: 'me' }, bouchard: { at: [1.1, 1.3], face: 'me' }, zoe: { at: [-1.1, 0], face: 'me' }, noor: { at: [1.1, 0], face: 'me' } }, cheerers(4, i => ({ at: [i % 2 ? 1.9 : -1.9, 2 - (i >> 1) * 1.4], face: 'me', outfit: ['bandleader', 'wizard', 'artist', 'cat'][i] }))),
      things: [['th', 'throne', [0, -2.6]], ['red', 'red', [0, 1]]],
      lines: ['Luna: Everybody kneel! Not you. You sit.', 'Luna: By the power of paint, and because nobody else wanted the paperwork: the ruler of these streets!', 'Luna: You did it. The whole neighbourhood is a gallery now. Thank you, {name}.'],
      beats: [
        { secs: 6.4, cam: { a: (t, k, S) => [0.3 - k * 0.6, 0.75 + k * 0.5, S.A.me.z - 2.7 + k * 1.1], la: 'me', fa: 48, fb: 46, low: 0.3 }, start(S) { S.tune(TUNE.fanfare.concat(TUNE.joy), { bpm: 116 }); S.go('me', 0, -0.3, 6.2); }, tick(S) { const z = S.A.me.z; for (const id of S.crowd(['me', 'luna'])) if (z < S.A[id].z + 1.2) S.once('b' + id, () => S.pose(id, 'sHomage')); S.every('p', 0.2, () => S.paper(S.rand(-1.4, 1.4), 2.9, z - 0.6, 2, { up: 0.3, spread: 0.8 })); } },
        { line: 0, cam: { a: [-0.4, 1.55, -0.6], b: [-0.1, 1.55, -0.9], la: 'luna', fa: 42, fb: 36 }, start(S) { S.face('luna', 'me'); S.at('me', -0.5, -1.6); S.face('me', 'luna'); } },
        { secs: 2.4, cam: { a: [0, 0.7, 1.8], b: [0, 0.9, 0.8], la: [0, 1.2, -2.5], fa: 44 }, start(S) { S.at('me', 0, -2.42); S.face('me', [0, 6]); S.up('me', 0.03); S.pose('me', 'sThrone'); S.pose(S.crowd(['me', 'luna']), 'sHomage'); S.face(S.crowd(['me', 'luna']), 'me'); } },
        { line: 1, cam: { a: [-1.4, 1.5, -0.7], b: [-1.0, 1.45, -1.1], la: 'me', lb: [0.2, 1.4, -2.4], fa: 44, fb: 36 }, start(S) { S.at('luna', 0.62, -2.15); S.face('luna', 'me'); S.pose('luna', 'sPlace'); }, tick(S, t) { if (t > 1.6) S.once('on', () => { S.hold('luna', null); S.on('me', 'crown'); S.fx('✨', 0, 1.7, -2.4, 10, { up: 2, spread: 1.4, grav: 1, life: 1.2 }); S.sfx('stamp'); }); } },
        { secs: 5, cam: { a: orbit(k => 3.2 + k * 2.4, k => 1.7 + k * 1.3, 0.3, -0.3, 0, -2.4), la: [0, 1.3, -2.2], fa: 44, fb: 52 }, start(S) { S.pose('me', 'sRoyal'); S.at('luna', 1.1, -2.2); S.face('luna', [0, 6]); S.pose('luna', 'cheer'); S.pose(S.crowd(['me', 'luna']), 'sJump'); S.mood(S.crowd([]), 'joy'); S.tune(TUNE.joy, { bpm: 180 }); }, tick(S) { S.once('c', () => { S.paper(-2, 0.8, -1.8, 90, { up: 8 }); S.paper(2, 0.8, -1.8, 90, { up: 8 }); }); fireworks(S, 0.5); S.every('paint', 0.35, () => S.fx(['🎨', '⭐', '👑'][Math.random() * 3 | 0], S.rand(-2, 2), 1.8, S.rand(-1, 2), 1, { up: 4, spread: 1, life: 1.3 })); } },
        { line: 2, cam: { a: [-0.3, 1.5, -0.6], b: [0.1, 1.45, -0.9], la: 'luna', fa: 40, fb: 34 }, start(S) { S.at('luna', 0.8, -1.9); S.face('luna', 'me'); S.pose('luna', null); S.pose(S.crowd(['me', 'luna']), 'cClap'); } },
      ],
    },

    // ================================================================== five businesses
    'c7-tycoon:outro': {
      card: ['✂️', 'Grand opening (all five)'], r: 4,
      cast: { me: { at: [0, 1.4], face: [0, -3], hold: 'scissors' }, priya: { at: [0.95, 0.9], face: 'me', pose: 'cPoint' }, benny: { at: [-1.6, -0.7], face: 'me', pose: 'cClap' }, tomas: { at: [1.7, -0.6], face: 'me', pose: 'cClap' }, dmitri: { at: [-2.4, 0], face: 'me', pose: 'cFold' }, rosa: { at: [2.5, 0.2], face: 'me', pose: 'cClap' } },
      things: [['shops', 'shops', [0, -2.4]], ['posts', 'ribbon', [0, 0.4]], ['r1', 'half', [0, 0.4], { tint: 1 }], ['r2', 'half', [0, 0.4], { tint: 2 }], ['m1', 'bag', [-2.6, -1.1]], ['m2', 'bag', [2.7, -1.0], { k: 1.2 }]],
      lines: ['Priya: Cut here. No, HERE. That is my scarf.', 'Priya: I knew it the day Rosa sent you. You\'re a natural.'],
      beats: [
        { secs: 2.6, cam: { a: [2.6, 1.1, 4.2], b: [1.2, 1.3, 3.9], la: [0, 1, 0], fa: 48 }, start(S) { S.tune(TUNE.fanfare, { bpm: 112 }); } },
        { line: 0, cam: { a: [-0.9, 1.5, -0.4], b: [-0.5, 1.5, -0.7], la: 'me', lb: 'priya', fa: 44, fb: 40 }, start(S) { S.pose('me', 'sSnip'); S.pose('priya', 'cTalk'); } },
        { secs: 4.4, cam: { a: [0.5, 0.95, -1.2], b: [0, 1.6, -1.9], la: [0, 1.0, 1], fa: 46, fb: 54 }, start(S) { S.at('me', 0, 1.15); S.pose('me', 'sSnip'); S.pose('priya', 'cClap'); },
          tick(S, t) { if (t < 0.6) return; const k = ease(0.6, 1.5, t); S.move('r1', -k * 0.35, -k * 0.75, 0.4, 0); S.move('r2', k * 0.35, -k * 0.75, 0.4, 0); S.once('cut', () => { S.sfx('swish'); S.hold('me', null); S.pose('me', 'sJump'); S.pose(['benny', 'tomas', 'rosa', 'priya', 'dmitri'], 'sJump'); S.mood(S.crowd([]), 'joy'); S.tune(TUNE.polka, { bpm: 190 }); S.paper(-1.5, 0.8, 0, 80, { up: 8 }); S.paper(1.5, 0.8, 0, 80, { up: 8 }); }); } },
        { secs: 4.6, cam: { a: orbit(4.6, k => 1.1 + k * 1.3, -0.6, 0.6), la: [0, 1.2, -0.6], fa: 50 }, start(S) { S.pose(['me', 'benny', 'rosa'], 'dance'); S.pose('tomas', 'cGroove'); S.pose('dmitri', 'cRobot'); S.pose('priya', 'cheer'); S.face(S.crowd([]), [0, 6]); }, tick(S) { S.every('m', 0.14, () => S.paper(S.rand(-2.6, 2.6), 4, S.rand(-1.5, 1.5), 2, { up: 0, spread: 0.6, col: [0x7fbf6a, 0x9ad389, 0xffd23f] })); S.every('c', 0.5, () => S.fx('💰', S.rand(-2.6, 2.6), 0.9, -1.1, 1, { up: 5, spread: 1.2, life: 1.2 })); } },
        { line: 1, cam: { a: [-0.1, 1.5, 2.5], b: [0.15, 1.5, 2.2], la: 'priya', fa: 38, fb: 32 }, start(S) { S.pose('priya', null); S.face('priya', 'me'); S.pose('me', 'cHips'); S.face('me', 'priya'); } },
      ],
    },

    // ================================================================== the best block in town
    'c9-final:outro': {
      card: ['🏘️', 'The whole neighbourhood is outside'], r: 5.6, hour: 18.2,
      cast: Object.assign({ me: { at: [-0.7, -1.6], face: [0, 6], pose: 'cHips' }, rosa: { at: [-1.6, -1.5], face: 'mayor', pose: 'cClap' }, mayor: { at: [0.75, -1.7], face: [0, 6], pose: 'sVows', hold: 'vowbook' }, chad: { at: [2.6, -0.6], face: 'mayor', pose: 'cFold' }, max: { at: [-2.6, 0], face: 'mayor' }, luna: { at: [2.7, 0.9], face: 'mayor' }, okafor: { at: [-2.8, 1.2], face: 'mayor' }, kai: { at: [1.9, 2.0], face: 'mayor' } }, cheerers(4, i => ({ at: [-1.9 + i * 0.9, 2.5 + (i % 2) * 0.4], face: 'mayor', pose: 'cListen', kid: i === 1, outfit: ['chef', null, 'gardener', 'waiter'][i] }))),
      things: [['ban', 'banner', [0, -2.9]], ['cake', 'cake', [0, 1.0], { hide: 1 }], ['bulbs', 'bulbs', [0, 0]], ['poles', 'poles', [0, 0]]],
      lines: ['Mayor: And the best block in town is... I have it upside down. One moment. ... THIS ONE!', 'Chad: I am only here for the cake.', 'Rosa: You did it. You really did it. This neighbourhood is yours, {name}. It always was.', 'Narrator: The Mayor hands you the 🗝️ Key to the City!'],
      beats: [
        { secs: 3.4, cam: { a: [-5.5, 4.6, 6.2], b: [-2.4, 2.0, 4.8], la: [0, 1.2, -1.6], fa: 54, fb: 44 } },
        { line: 0, cam: { a: [0.2, 1.6, 0.9], b: [0.45, 1.6, 0.3], la: 'mayor', fa: 42, fb: 34 }, start(S) { S.pose(S.crowd(['me', 'mayor', 'chad']), 'cListen'); } },
        { secs: 4, cam: { a: [0, 0.8, 4.6], b: [0, 1.8, 6.4], la: [0, 1.5, -1.5], fa: 48, fb: 54 }, start(S) { S.pose(S.crowd(['chad', 'mayor']), 'sJump'); S.pose('mayor', 'cheer'); S.mood(S.crowd(['chad']), 'joy'); S.tune(TUNE.fanfare.concat(TUNE.joy), { bpm: 160 }); S.sfx('pop'); }, tick(S) { S.once('c', () => { for (const x of [-2.6, 2.6]) S.paper(x, 1, -2.6, 100, { up: 9, spread: 3.4 }); }); fireworks(S, 0.35, 8); } },
        { secs: 7, cam: { a: orbit(k => 5 - k * 1.2, k => 2.4 - k * 1.2, 0, 1.6, 0, 1), la: [0, 1.15, 1], fa: 50 }, start(S) { S.show('cake'); S.tune(TUNE.polka.concat(TUNE.polka), { bpm: 200 }); S.line = S.crowd([]); S.pose(S.line, 'sConga'); S.mood('chad', 'firm'); },
          tick(S, t) { S.line.forEach((id, i) => { const a = -t * 0.75 + i * TAU / S.line.length, q = S.A[id]; q.x = sin(a) * 2.35; q.z = 1 + cos(a) * 2.2; q.yaw = a - PI / 2 + PI; q.go = null; }); fireworks(S, 0.8, 8); S.every('n', 0.5, () => S.fx('🎶', S.rand(-2, 2), 2, 1 + S.rand(-2, 2), 1, { up: 2, spread: 0.5, grav: 0.4, life: 1.4 })); } },
        { line: 1, cam: { a: [2.2, 1.6, 3.6], b: [2.0, 1.55, 3.3], la: 'chad', fa: 36, fb: 30 }, start(S) { for (const id of S.line) S.A[id].yaw = null; S.crowd(['chad', 'me', 'rosa', 'mayor']).forEach((id, i) => { S.at(id, -2.9 + i * 0.75, -1.2 + (i % 2) * 0.5); S.face(id, [0, 6]); S.pose(id, ['cClap', 'dance', 'cGroove', 'cLaugh'][i % 4]); }); S.at('chad', 1.75, 1.7); S.face('chad', [2.2, 6]); S.hold('chad', 'cup'); S.pose('chad', 'cGroove'); S.at('me', -0.35, 2.6); S.at('rosa', 0.4, 2.55); S.at('mayor', -1.3, 2.7); S.face('me', 'rosa'); S.face('rosa', 'me'); S.pose(['me', 'rosa'], 'sHold'); S.pose('mayor', null); } },
        { line: 2, cam: { a: [-0.75, 1.6, 3.9], b: [-0.6, 1.58, 3.6], la: 'rosa', fa: 38, fb: 30 }, start(S) { S.mood('rosa', 'love'); } },
        { line: 3, cam: { a: [0, 1.1, 5.4], b: [0, 1.5, 5.0], la: [-0.5, 1.5, 2.6], fa: 42 }, start(S) { S.hold('mayor', 'key'); S.face('mayor', 'me'); S.face('me', 'mayor'); S.pose('mayor', 'cOffer'); S.pose('rosa', 'cClap'); S.face('rosa', 'me'); }, tick(S, t) { if (t > 1.5) S.once('k', () => { S.hold('mayor', null); S.hold('me', 'key'); S.face('me', [0, 9]); S.pose('me', 'sStatue'); S.pose('mayor', 'cClap'); S.paper(-0.4, 2.4, 2.4, 60, { up: 5, col: [0xffc21f, 0xffe08a, 0xffffff] }); }); fireworks(S, 0.5, 8); } },
        { secs: 3, cam: { a: [0, 1.6, 5.6], b: [0, 5.2, 9.5], la: [0, 1.4, 1], lb: [0, 2.2, -1], fa: 46, fb: 58 }, start(S) { S.hour(20.4); S.pose(S.crowd(['me']), 'sJump'); S.pose('chad', 'cClap'); }, tick(S) { fireworks(S, 0.22, 9); } },
      ],
    },

    // ================================================================== the legend
    'c9-legend:outro': {
      card: ['⭐', 'Do not look under the sheet yet'], r: 5.4, hour: 16.8,
      cast: Object.assign({ me: { at: [0.1, 4.8], face: [0, -3], pose: 'sHero' }, kim: { at: [-0.32, 4.8], face: [0, -3], pose: 'sBear' }, dmitri: { at: [0.42, 4.8], face: [0, -3], pose: 'sBear' }, max: { at: [-1.7, -1.4], face: 'me', pose: 'cheer' }, rosa: { at: [1.8, -1.2], face: 'me', pose: 'cClap' }, jay: { at: [-2.3, 0.4], face: 'me', pose: 'cClap' }, luna: { at: [2.4, 0.5], face: 'me', pose: 'cClap' }, zoe: { at: [-2.1, 2.0], face: 'me', pose: 'dance' }, benny: { at: [2.2, 2.0], face: 'me', pose: 'sJump' }, gold: { who: 'me', at: [0, -2.7, 0], face: [0, 6], pose: 'sStatue', hide: 1 } }, cheerers(2, i => ({ at: [i ? 1.2 : -1.2, 5.6], face: [0, -3], outfit: 'bandleader', pose: 'cConduct' }))),
      things: [['base', 'base', [0, -2.7]], ['drape', 'drape', [0, -2.7, 1.1]], ['couch', 'couch', [3.0, 3.2], { turn: -0.9, hide: 1 }]],
      lines: ['Max: Everybody ready? One, two... PULL!', 'Kim: They got your knees right! Those are championship knees!', 'Max: My cousin, the legend. Want your old couch back? For old times\' sake?'],
      setup(S) { S.gild('gold'); S.up('gold', 1.13); S.A.me.yaw = null; S.up('me', 0.5); S.mood(S.crowd(['gold']), 'joy'); },
      beats: [
        { secs: 6.2, cam: { a: (t, k, S) => [1.5 - k * 1.7, 0.8 + k * 0.5, S.A.me.z - 3 + k * 0.7], la: 'me', fa: 56, fb: 52, low: 0.4 }, start(S) { S.tune(TUNE.joy.concat(TUNE.fanfare), { bpm: 132 }); }, tick(S, t, k) { const z = 4.8 - k * 4.4; for (const [id, x, d] of [['me', 0.05, 0], ['kim', -0.3, 0], ['dmitri', 0.4, 0], ['g0', -1.1, 1.1], ['g1', 1.2, 1.1]]) { const a = S.A[id]; a.x = x; a.z = z + d; a.sp = k < 1 && id !== 'me' ? 0.75 : 0; a.stepPose = null; } S.up('me', 0.5 + abs(sin(t * 5.4)) * 0.06); S.every('p', 0.16, () => S.paper(S.rand(-1.8, 1.8), 3.4, z - 1, 2, { up: 0.4, spread: 1 })); } },
        { line: 0, cam: { a: [-0.6, 1.5, 0.6], b: [-0.9, 1.5, 0.2], la: 'max', fa: 44, fb: 38 }, start(S) { for (const id of ['kim', 'dmitri', 'g0', 'g1']) S.A[id].sp = 0; S.up('me', 0); S.at('me', 0.2, 0.9); S.pose('me', 'cHips'); S.face('me', [0, -3]); S.at('kim', -0.8, 1.1); S.at('dmitri', 1.35, 1.2); S.pose(['kim', 'dmitri'], 'cClap'); S.at('max', -1.25, -1.7); S.face('max', [0, 4]); S.pose('max', null); } },
        { secs: 4.2, cam: { a: [0.35, 0.55, 0.3], b: [0.55, 0.8, 0.5], la: [-0.2, 1.6, -2.7], lb: [0, 2.05, -2.7], fa: 58 }, start(S) { S.pose('max', 'sPull'); S.face('max', [0, -2.7]); }, tick(S, t) { const k = ease(0.9, 1.7, t); S.move('drape', -k * 2.3, 1.1 - k * 1.9, -2.7 + k * 0.6); if (t > 0.9) S.show('gold'); if (k >= 1) S.show('drape', false); if (t > 1.3) S.once('ta', () => { S.tune(TUNE.fanfare, { bpm: 126 }); S.pose(S.crowd(['gold', 'me']), 'sJump'); S.pose('me', 'sGasp'); S.pose('gold', 'sStatue'); S.fx('✨', 0, 2.6, -2.6, 16, { up: 3, spread: 2.2, grav: 1, life: 1.6 }); S.paper(-2, 1, -2.6, 80, { up: 9, col: [0xffc21f, 0xffe08a, 0xffffff] }); S.paper(2, 1, -2.6, 80, { up: 9, col: [0xffc21f, 0xffe08a, 0xffffff] }); }); if (t > 1.3) fireworks(S, 0.4, 8); } },
        { line: 1, cam: { a: [0.5, 1.4, 2.6], b: [0.2, 1.4, 2.3], la: 'kim', fa: 40, fb: 34 }, start(S) { S.face('kim', 'me'); S.pose('kim', 'cPoint'); S.face('me', [0, -3]); S.pose('me', 'cHips'); } },
        { line: 2, cam: { a: [1.0, 1.5, 5.4], b: [1.5, 1.45, 5.0], la: 'max', fa: 44, fb: 40 }, start(S) { S.show('couch'); S.move('couch', 1.5, -0.14, 2.5, 0); S.at('me', 1.95, 2.72); S.at('max', 1.05, 2.72); S.up('me', 0.2); S.up('max', 0.2); S.face(['me', 'max'], [1.5, 9]); S.pose('me', 'sit'); S.pose('max', 'cSitTalk'); S.pose(S.crowd(['me', 'max', 'gold']), 'cGroove'); } },
        { secs: 4, cam: { a: [1.5, 1.4, 5.2], b: [0.6, 3.0, 9.2], la: [1.3, 1.1, 2.4], lb: [0.4, 1.7, -0.4], fa: 44, fb: 54 }, tick(S) { fireworks(S, 0.35, 9); } },   // where it began, and what it became, in one picture
      ],
    },

    // ================================================================== the big gig
    's-max-gig:outro': {
      card: ['🎸', 'One, two, three, four!'], r: 5.4, hour: 20.2,
      cast: Object.assign({ max: { at: [-0.7, -2.0], face: [0, 6], pose: 'sShred' }, zoe: { at: [1.3, -2.2], face: [0, 6], pose: 'cGroove' }, busker: { at: [0.2, -3.05], face: [0, 6], pose: 'sDrums' }, me: { at: [0.5, -1.7], face: [0, 6], pose: 'dance' } }, cheerers(10, i => ({ at: [-1.8 + (i % 5) * 0.9, 1.1 + (i / 5 | 0) * 0.95], face: [0, -3], pose: 'sMosh', outfit: i % 3 ? null : ['music', 'birthday', 'plants', 'parrot'][i / 3 | 0] }))),
      things: [['pod', 'podium', [0, -2.5]], ['rig', 'rig', [0, -2.5]], ['kit', 'kit', [0.2, -2.5, 0.65]], ['mic', 'mic', [-0.7, -1.62, 0.65]]],
      lines: ['Max: HELLO! This one is for my cousin! It has three chords, and we know TWO of them!', 'Max: That was the best night of my life. You\'re the best cousin. Best FRIEND.'],
      setup(S) { for (const id of ['max', 'zoe', 'busker', 'me']) S.up(id, 0.65); const u = S.A.max.g.userData; const g = S.W.crowd.make('guitar'); g.position.set(0.02, 1.06, -0.2); u.body.add(g); },
      tick(S) { if (S.quiet) return; S.every('n', 0.45, () => S.fx(['🎶', '🎵', '⚡'][Math.random() * 3 | 0], S.rand(-2.5, 2.5), 2.6, -2, 1, { up: 3, spread: 1, grav: 1, life: 1.4 })); },
      beats: [
        { secs: 4, cam: { a: [0.4, 1.35, 5.2], b: [0, 1.75, 3.6], la: [0, 1.6, -2.4], fa: 56, fb: 48 }, start(S) { S.tune(TUNE.rock.concat(TUNE.rock, TUNE.rock), { bpm: 132, wave: 'sawtooth', vol: 0.035 }); } },
        { line: 0, cam: { a: [-0.1, 1.9, -0.3], b: [-0.35, 2.0, -0.6], la: 'max', fa: 46, fb: 38 } },
        { secs: 3.4, cam: { a: [2.4, 2.6, -1.0], b: [1.0, 2.3, -0.9], la: [0.2, 1.7, -2.9], fa: 46 }, start(S) { S.tune(TUNE.rock.concat(TUNE.rock), { bpm: 140, wave: 'sawtooth', vol: 0.035 }); } },   // the drums
        { secs: 6.4, cam: { a: [-3.0, 2.0, 2.4], b: [2.4, 3.1, 3.4], la: 'me', fa: 50, fb: 54, low: 0.3 }, start(S) { S.pose('me', 'sJump'); S.pose(S.crowd(['me', 'max', 'zoe', 'busker']), 'sCarry'); },
          tick(S, t) { const a = S.A.me; if (t < 0.9) return; const j = ease(0.9, 1.5, t), q = ease(1.5, 6, t); a.pose = 'sSurf'; a.yaw = PI; a.x = 0.5 - q * 1.2 + sin(t * 1.4) * 0.25; a.z = -1.7 + j * 2.4 + q * 1.2; a.y = 0.65 + j * 1.32 + sin(j * PI) * 0.5 + abs(sin(t * 3)) * 0.06; a.tilt = j * PI / 2; S.once('go', () => S.sfx('whoosh')); S.every('p', 0.3, () => S.paper(S.rand(-2, 2), 3.6, S.rand(0, 2), 3, { up: 0.5 })); } },   // the crowd carries you
        { secs: 3.6, cam: { a: [0, 1.0, 4.4], b: [0, 1.7, 5.6], la: [0, 1.7, -2], fa: 50, fb: 56 }, start(S) { const a = S.A.me; a.tilt = 0; a.yaw = null; a.y = 0.65; S.at('me', 0.4, -1.6); S.pose('me', 'sJump'); S.pose(['max', 'zoe'], 'sJump'); S.pose(S.crowd(['me', 'max', 'zoe', 'busker']), 'sMosh'); S.mood(S.crowd([]), 'joy'); }, tick(S) { S.once('c', () => { for (const x of [-2.6, 2.6]) S.paper(x, 1.5, -1.6, 100, { up: 9, spread: 3 }); }); fireworks(S, 0.35, 8); } },
        { line: 1, cam: { a: [0.95, 2.05, -0.2], b: [0.7, 2.05, -0.45], la: 'max', fa: 40, fb: 32 }, start(S) { S.quiet = 1; S.face('max', 'me'); S.face('me', 'max'); S.pose('max', null); S.pose('me', 'cHips'); S.pose(S.crowd(['me', 'max']), 'cClap'); } },
        { secs: 2.4, cam: { a: [0.2, 2.1, 0.7], b: [0, 2.0, 1.3], la: [-0.1, 1.9, -1.8], fa: 38, fb: 44 }, start(S) { S.at('max', -0.12, -1.8); S.at('me', 0.32, -1.75); S.face('max', 'me'); S.face('me', 'max'); S.pose(['max', 'me'], 'cHug'); }, tick(S) { S.every('h', 0.5, () => S.fx('💛', 0.1, 2.6, -1.7, 1, { up: 1.6, spread: 0.6, grav: 0.4, life: 1.6 })); } },
      ],
    },
  };
  return { scenes, poses, props, glow: new Set(['lantern', 'bulbs', 'heart', 'rig']) };
};
})();
