/* City Fun Time: STREET ACTIVITIES, a plug-in file (2026-12-29). What people in the street can be doing. Nothing here runs by itself:
   cft-crowd.js (the engine) reads these lists, so a new activity = one new entry here, nothing else to touch.
   How to add one, with examples: docs/dev/street-life.md. Check: node tools/street_check.mjs (tools/quick.py runs it).

     poses     name(u, t, J)          a body doing something on the spot. t = seconds, J = joint rotations: L R (hips) KL KR (knees)
                                      AL AR (arms) EL ER (elbows) B (body) H (head). Arm up in front = +x, right arm out = +z, left arm out = -z
     looks     name(u, t, J, k, p)    arms and head while WALKING, on top of the stride. k = 0..1 fades it in
     props     name(m, colour)        a thing in the right hand (palm at 0, they look along -z), or standing in a scene. m.box / m.add
     errands   {pose, secs, prop, w}  a short stop on the way. who: 'kid' | 'jog' | 'elder' (none = walkers), say: words, now and then
     bench     {pose, prop, w}        what they do on a bench
     habits    {id (a look), prop, w} what a walker does all the way. who: 'kid'
     scenes    a small group in one place, see above that list
   w = how often (weight). Poses that sit or lie low go in `low`. */
(function () {
'use strict';
window.CFTStreetActs = function (K) {
  const { TAU, sin, cos, max, min, abs, floor, rand, pick, ease, beat, ARM, ik, stand, bow, level, sitLegs, sit, to, G } = K;

  // ------------------------------------------------------------------ body language
  const P = {
    cText(u, t, J) { stand(u, t, J); J.AR.x = 0.72; J.AR.z = -0.12; J.ER.x = 1.35 + sin(t * 9) * 0.015; J.H.x = -0.42; J.AL.x = 0.1; const l = beat(t, 11, 7, 7.6, 9.4, 10); J.H.x += l * 0.45; J.H.y = l * 0.5; level(u, -0.5); },
    cCall(u, t, J) {
      stand(u, t, J); J.AR.x = 1.05; J.AR.z = 0.5; J.ER.x = 2.4; J.H.z = 0.12; J.H.y = sin(t * 0.6) * 0.2; const g = 0.5 + 0.5 * sin(t * 0.8 + u.seed);
      J.AL.x = 0.2 + g * 0.6 + sin(t * 3.1) * 0.12 * g; J.EL.x = 0.5 + g * 0.9 + sin(t * 3.7) * 0.18 * g; J.AL.z = -0.15 - g * 0.2; J.B.y = sin(t * 0.37) * 0.22; J.H.x = sin(t * 2.3) * 0.06 * g;
    },
    cSip(u, t, J) { stand(u, t, J); const s = beat(t, 6.5, 2.4, 3.2, 4.4, 5.1); J.AR.x = 0.35 + s * 0.6; J.AR.z = 0.05; J.ER.x = 1.2 + s * 0.98; J.H.x = s * 0.12; J.H.y = (1 - s) * sin(t * 0.5 + u.seed) * 0.4; level(u, s * 0.55); },
    cSelfie(u, t, J) {
      stand(u, t, J, { step: 0.05 }); J.AR.x = 1.62 + sin(t * 0.9) * 0.05; J.AR.z = 0.28; J.ER.x = 0.3; const k = floor(t / 2.6) % 3;
      J.H.z = k === 0 ? 0.2 : k === 1 ? -0.16 : 0.05; J.H.y = 0.12 * (k - 1); J.H.x = 0.06; J.B.z += k === 1 ? 0.06 : -0.04; J.B.y = 0.12;
      if (k === 0) { J.AL.x = 0.95; J.AL.z = -0.3; J.EL.x = 2.15; } else if (k === 1) { J.AL.z = -0.75; J.EL.z = 1.25; J.EL.x = 0.2; } else { J.AL.x = 2.6; J.AL.z = -0.35; J.EL.x = 0.2; }
      level(u, 0.1);
    },
    cWatch(u, t, J) { stand(u, t, J); const l = beat(t, 5, 0.3, 0.8, 2.6, 3.2); J.AL.x = 0.15 + l * 0.7; J.AL.z = -0.12 + l * 0.3; J.EL.x = 0.2 + l * 1.35; J.H.x = -0.4 * l; J.H.y = 0.12 * l + (1 - l) * 0.75 * sin(t * 1.1); },
    cMap(u, t, J) {
      stand(u, t, J); const q = beat(t, 7, 4, 4.6, 6, 6.6);
      J.AL.x = 0.75; J.AL.z = 0.1; J.EL.x = 1.0; J.AR.x = 0.75 + q * 0.75; J.AR.z = -0.1 + q * 0.45; J.ER.x = 1.0 * (1 - q) + 0.08; J.H.x = -0.38 * (1 - q); J.H.y = (1 - q) * sin(t * 1.3) * 0.16 - q * 0.45; J.B.y = -q * 0.2;
    },
    cPoint(u, t, J) { stand(u, t, J); J.AR.x = 1.5 + sin(t * 4) * 0.05; J.AR.z = 0.22; J.ER.x = 0.06; J.H.y = -0.2; J.B.y = -0.16; J.AL.z = -0.6; J.EL.z = 1.15; },
    cTie(u, t, J) { // down on one knee, both hands at the front foot
      u.body.position.y = -0.43; J.B.x = -0.5; J.L.x = 1.85; J.KL.x = -1.75; J.R.x = 0.35; J.KR.x = -1.75; J.R.z = 0.06;
      J.AL.x = 1.0; J.AR.x = 1.05; J.AL.z = 0.12; J.AR.z = -0.12; J.EL.x = 0.35 + sin(t * 5) * 0.12; J.ER.x = 0.35 - sin(t * 5.6) * 0.12; J.H.x = -0.3;
    },
    cStretch(u, t, J) {
      const k = floor(t / 5) % 3, x = t % 5, s = ease(0, 1, x) * (1 - ease(4.2, 5, x));
      if (k === 0) { const d = floor(t / 15) % 2 ? 1 : -1; stand(u, t, J, { w: 0.15 }); J.B.z = d * 0.32 * s; J.AL.x = J.AR.x = 2.85 * s; J.AL.z = -0.12 + 0.2 * s; J.AR.z = 0.12 - 0.2 * s; J.EL.x = J.ER.x = 0.3; }
      else if (k === 1) { bow(u, 1.15 * s, J, { w: 0.13 }); J.AL.x = J.AR.x = 1.25 * s + sin(t * 3) * 0.04; J.H.x = -0.2 * s; }
      else { ik(u, 0, -0.2 * s, 0.04, 0.09, 0.3 * s); J.B.x = 0.02; J.AL.z = -ARM - 0.55 * s; J.AR.z = ARM + 0.55 * s; J.EL.z = 1.2 * s; J.ER.z = -1.2 * s; J.B.y = sin(t * 1.4) * 0.1; }
    },
    cShop(u, t, J) { // a hand on the chin, looking along the window
      const l = sin(t * 0.42 + u.seed); stand(u, t, J, { fwd: 0.02 }); J.B.x = -0.07 - 0.05 * max(0, l); J.AR.x = 0.85; J.AR.z = -0.1; J.ER.x = 2.15; J.AL.x = 0.5; J.AL.z = 0.18; J.EL.x = 1.35; J.H.y = l * 0.55; J.H.x = -0.08 + sin(t * 0.7) * 0.14;
    },
    cHips(u, t, J) { stand(u, t, J, { w: 0.14 }); J.AL.z = -0.75; J.EL.z = 1.25; J.AR.z = 0.75; J.ER.z = -1.25; J.EL.x = J.ER.x = 0.15; J.H.y = sin(t * 0.4 + u.seed) * 0.6; J.H.x = sin(t * 0.27) * 0.12; J.B.y = sin(t * 0.3) * 0.1; },
    cFold(u, t, J) { stand(u, t, J); J.AL.x = 0.62; J.AR.x = 0.55; J.AL.z = 0.22; J.AR.z = -0.24; J.EL.x = 1.5; J.ER.x = 1.6; J.H.x = 0.02 + sin(t * 2.6) * 0.07 * (0.5 + 0.5 * sin(t * 0.7 + u.seed)); J.H.z = sin(t * 0.5) * 0.07; },
    cListen(u, t, J) { stand(u, t, J); const n = max(0, sin(t * 0.8 + u.seed)); J.H.x = -abs(sin(t * 4.2)) * 0.13 * n; J.H.z = 0.08; J.AR.x = 0.12; J.AL.x = 0.18; J.EL.x = 0.4; },
    cTalk(u, t, J) { // hands that go with the words: big, small, counting, shrugging
      stand(u, t, J); const a = 0.5 + 0.5 * sin(t * 0.9 + u.seed), b = 0.5 + 0.5 * sin(t * 0.61 + 2 * u.seed), sg = beat(t, 9, 6, 6.4, 7.2, 7.8);
      J.AR.x = 0.35 + a * 0.55 + sin(t * 4.3) * 0.1; J.ER.x = 0.9 + a * 0.6 + sin(t * 3.7 + 1) * 0.25; J.AR.z = 0.12 + b * 0.2; J.AL.x = 0.2 + b * 0.6; J.EL.x = 0.7 + b * 0.7 + sin(t * 3.1) * 0.2; J.AL.z = -0.12 - a * 0.16;
      J.AL.z -= sg * 0.4; J.AR.z += sg * 0.4; J.H.z = sg * 0.16; J.H.x = sin(t * 3.3) * 0.07; J.H.y = sin(t * 0.8) * 0.14; J.B.y = sin(t * 0.7) * 0.1; J.B.x = -0.04;
    },
    cLaugh(u, t, J) { const s = abs(sin(t * 7)); bow(u, 0.22 + 0.12 * sin(t * 0.9), J); J.B.x += s * 0.05; J.AL.x = 0.6; J.AL.z = 0.2; J.EL.x = 1.35; J.AR.x = 0.35 + s * 0.12; J.AR.z = 0.2; J.ER.x = 0.8; J.H.x = 0.28 - s * 0.12; },
    cHug(u, t, J) { stand(u, t, J, { step: 0.04 }); J.B.x = -0.12; J.AL.x = 1.25; J.AR.x = 1.4; J.AL.z = -0.12; J.AR.z = 0.12; J.EL.x = 0.65; J.ER.x = 0.6; J.EL.z = 0.7; J.ER.z = -0.7; J.H.z = 0.2; J.B.z += sin(t * 2) * 0.04; J.AR.x += abs(sin(t * 6)) * 0.08; },
    cShake(u, t, J) { stand(u, t, J, { step: 0.06 }); J.AR.x = 0.85 + sin(t * 9) * 0.06; J.AR.z = -0.02; J.ER.x = 0.55 + sin(t * 9) * 0.14; J.B.x = -0.07; J.H.x = -abs(sin(t * 4.5)) * 0.1; },
    cFive(u, t, J) { stand(u, t, J, { step: 0.08 }); const s = ease(0, 0.35, t) * (1 - ease(0.9, 1.4, t)); J.AR.x = 0.2 + 1.95 * s; J.AR.z = 0.05; J.ER.x = 0.5 * (1 - 0.6 * s); J.B.y = 0.18 * s; J.H.x = 0.08 * s; u.body.position.y += 0.05 * s; },
    cClap(u, t, J) { stand(u, t, J); const c = abs(sin(t * 5.5 + u.seed)); J.AL.x = J.AR.x = 0.95; J.EL.x = J.ER.x = 1.1; J.AL.z = 0.26 - c * 0.26; J.AR.z = -0.26 + c * 0.26; u.clap = max(0, 0.13 - c * 0.15); J.H.z = sin(t * 1.4) * 0.1; J.H.x = 0.04; },
    cGroove(u, t, J) { // small dancing on the spot
      const s = sin(t * 5.2 + u.seed), c = cos(t * 5.2 + u.seed); ik(u, s * 0.05, -0.05 - abs(c) * 0.04, 0, 0.13, 0); J.B.z = -s * 0.07; J.B.y = s * 0.14; J.AL.x = 0.7 + c * 0.3; J.AR.x = 0.7 - c * 0.3; J.EL.x = J.ER.x = 1.35; J.H.x = -abs(c) * 0.12; J.H.z = s * 0.1;
    },
    cGuitar(u, t, J) { // the guitar hangs on the body (u.worn)
      const s = sin(t * 9.5), v = sin(t * 0.8); stand(u, t, J, { w: 0.13 }); u.body.position.y -= abs(sin(t * 4.75)) * 0.012; J.AL.x = 0.72 + v * 0.05; J.AL.z = -0.62 - sin(t * 0.55) * 0.08; J.EL.x = 1.6; J.EL.z = 0.25;
      J.AR.x = 0.18; J.AR.z = 0.3; J.ER.x = 1.35 + s * 0.16; J.ER.z = -0.75; J.H.x = -0.12 - abs(sin(t * 4.75)) * 0.09; J.H.y = 0.25 * v; J.B.z += v * 0.05;
    },
    cJuggle(u, t, J) { stand(u, t, J, { w: 0.14 }); const a = sin(t * 7.2), b = sin(t * 7.2 + Math.PI); J.AL.x = 0.35 + a * 0.12; J.AR.x = 0.35 + b * 0.12; J.EL.x = 1.25 + a * 0.3; J.ER.x = 1.25 + b * 0.3; J.AL.z = -0.14; J.AR.z = 0.14; J.H.x = 0.24; J.H.y = a * 0.07; },
    cSweep(u, t, J) { // long strokes from side to side, both hands on the stick
      const s = sin(t * 2.4), d = cos(t * 2.4); bow(u, 0.24, J, { w: 0.13, step: 0.08 }); J.B.y = s * 0.38; J.AR.x = 0.62 + d * 0.06; J.AR.z = 0.02 + s * 0.2; J.ER.x = 0.45; J.AL.x = 0.95; J.AL.z = 0.42 + s * 0.12; J.EL.x = 0.85; J.H.x = -0.18; J.H.y = -s * 0.2; level(u, 0.42);
    },
    cPaint(u, t, J) { stand(u, t, J); const w = beat(t, 8, 5.2, 5.8, 7.2, 7.8), s = sin(t * 3.4) * (1 - w), c = cos(t * 1.3); J.AR.x = 1.2 - w * 0.6 + s * 0.12; J.AR.z = c * 0.14; J.ER.x = 0.45 + s * 0.2 + w * 0.8; J.AL.x = 0.55; J.AL.z = -0.1; J.EL.x = 1.2; J.H.z = w * 0.22; J.H.x = -0.04 + 0.1 * w; J.B.x = 0.05 * w; },
    cPhoto(u, t, J) { // the camera at the eye, sometimes from a crouch
      const c = ease(3, 3.8, t % 10) * (1 - ease(8, 8.8, t % 10)); ik(u, 0, -0.02 - c * 0.3, 0.03, 0.13, 0.1 + c * 0.1); J.B.x = -0.1; J.AL.x = J.AR.x = 1.15; J.EL.x = J.ER.x = 1.72; J.AL.z = 0.16; J.AR.z = -0.16; J.H.x = -0.02; J.H.z = 0.05; level(u, 0);
    },
    photo(u, t, J) { // you, taking a picture: up to the eye in a third of a second, a little nod at the click
      const k = ease(0, 0.34, t), n = beat(t, 9, 0.5, 0.58, 0.62, 0.8); stand(u, t, J, { w: 0.14 }); ik(u, 0, -0.03 * k, 0.03, 0.14, 0.12); J.B.x = -0.1 * k; J.AL.x = J.AR.x = 0.1 + 1.05 * k; J.EL.x = J.ER.x = 0.2 + 1.52 * k; J.AL.z = 0.42 * k; J.AR.z = -0.16 * k; J.H.x = -0.02 + n * 0.08; J.H.z = 0.05 * k; level(u, 0);
    },
    cPosing(u, t, J) { const k = floor(t / 2.4) % 4, m = P[['cHips', 'cSelfie', 'cGroove', 'cFold'][k]]; m(u, t, J); if (k === 1) { J.AR.x = 2.75; J.AR.z = 0.35; } J.H.y = 0; J.H.x = 0.05; },
    cChi(u, t, J) { // cloud hands, slowly
      const a = t * 0.62, s = sin(a), c = cos(a); ik(u, s * 0.1, -0.13 - 0.03 * c, 0, 0.2, 0); J.B.y = s * 0.45; J.AR.x = 1.05 + c * 0.42; J.AR.z = 0.1 + s * 0.2; J.ER.x = 0.75; J.ER.z = -0.45; J.AL.x = 1.05 - c * 0.42; J.AL.z = -0.1 + s * 0.2; J.EL.x = 0.75; J.EL.z = 0.45; J.H.y = s * 0.2;
    },
    cYoga(u, t, J) { // warrior, then the tree
      const x = t % 16, a = ease(0, 2, x) * (1 - ease(7, 8, x)), b = ease(8, 10, x) * (1 - ease(15, 16, x));
      if (x < 8) { ik(u, 0, -0.24 * a, -0.05 * a, 0.1, 0.36 * a); J.AL.x = 0; J.AR.x = 0; J.AL.z = -ARM - 1.45 * a; J.AR.z = ARM + 1.45 * a; J.H.y = 0.4 * a; }
      else { J.L.x = 0; J.KL.x = 0; J.R.x = 0.75 * b; J.R.z = 0.75 * b; J.KR.x = -2.1 * b; J.AL.x = J.AR.x = 2.95 * b; J.AL.z = -0.12 + 0.16 * b; J.AR.z = 0.12 - 0.16 * b; J.EL.x = J.ER.x = 0.25; J.B.z = sin(t * 1.9) * 0.02 * b; }
    },
    cWater(u, t, J) { bow(u, 0.2, J, { step: 0.06 }); J.AR.x = 0.62; J.AR.z = 0.1 + sin(t * 1.1) * 0.22; J.ER.x = 0.55; J.AL.z = -0.7; J.EL.z = 1.2; J.H.x = -0.28; J.B.y = sin(t * 1.1) * 0.16; level(u, -0.45); },
    cChalk(u, t, J) { P.cTie(u, t, J); J.AR.x = 1.25 + sin(t * 4.1) * 0.12; J.AR.z = sin(t * 2.3) * 0.25; J.ER.x = 0.12; J.AL.x = 0.7; J.EL.x = 0.9; },
    cHop(u, t, J) { const s = abs(sin(t * 5.4)); u.body.position.y = s * 0.17; J.L.x = 0.35 * s; J.KL.x = -0.6 * s; J.R.x = 0.6; J.KR.x = -1.3; J.AL.z = -0.8 - s * 0.3; J.AR.z = 0.8 + s * 0.3; J.H.x = -0.1; },
    cCatch(u, t, J) { stand(u, t, J, { w: 0.15, down: 0.07 }); J.AL.x = J.AR.x = 0.95; J.EL.x = J.ER.x = 0.8; J.AL.z = 0.02; J.AR.z = -0.02; J.H.x = 0.1; J.B.y = sin(t * 2) * 0.05; },
    cThrow(u, t, J) { const s = ease(0, 0.35, t), f = ease(0.35, 0.6, t); ik(u, 0, -0.05, -0.06 * s + 0.16 * f, 0.13, 0.16); J.B.y = -0.45 * s + 0.75 * f; J.AR.x = 0.4 + 2.2 * s - 1.4 * f; J.AR.z = 0.3; J.ER.x = 1.5 * s * (1 - f) + 0.15; J.AL.x = 0.9 * s * (1 - f); J.AL.z = -0.3; },
    cKick(u, t, J) { const s = ease(0, 0.22, t), f = ease(0.22, 0.42, t) * (1 - ease(0.6, 0.95, t)); J.R.x = -0.6 * s * (1 - ease(0.22, 0.42, t)) + 1.05 * f; J.KR.x = -1.2 * s * (1 - ease(0.22, 0.4, t)); J.AL.x = 0.5 * f; J.AL.z = -0.5; J.AR.z = 0.5; J.AR.x = -0.4 * f; J.B.x = 0.1 * f; J.H.x = -0.15; },
    cYawn(u, t, J) { stand(u, t, J, { w: 0.13 }); const s = ease(0, 1.1, t) * (1 - ease(2.6, 3.4, t)); J.AL.x = J.AR.x = 2.7 * s; J.AL.z = -ARM - 0.4 * s; J.AR.z = ARM + 0.4 * s; J.EL.x = 1.0 * s + 0.15; J.ER.x = 0.5 * s + 0.15; J.H.x = 0.32 * s; J.B.x = 0.09 * s; },
    cSneeze(u, t, J) { const w = ease(0, 0.9, t) * (1 - ease(1.0, 1.1, t)), a = ease(1.0, 1.12, t) * (1 - ease(1.5, 2.3, t)); bow(u, 0.5 * a, J); J.B.x += 0.12 * w; J.H.x = 0.3 * w - 0.25 * a; J.AR.x = 0.95 * max(w, a); J.ER.x = 0.16 + 2.05 * max(w * 0.7, a); J.AR.z = -0.1; },
    cHail(u, t, J) { stand(u, t, J, { step: 0.08 }); J.AR.x = 0.5; J.AR.z = 2.2 + sin(t * 6) * 0.14; J.ER.z = 0.3; J.H.y = 0.7 * sin(t * 0.8); J.B.z += 0.05; },
    cPet(u, t, J) { P.cTie(u, t, J); J.AR.x = 1.3; J.AR.z = sin(t * 5) * 0.14; J.ER.x = 0.1; J.H.x = -0.18; J.H.z = 0.12; },
    cFeed(u, t, J) { sit(u, t, J); const s = beat(t, 3.2, 1.2, 1.5, 1.8, 2.4); J.AR.x = 0.5 + s * 0.7; J.ER.x = 1.0 - s * 0.8; J.H.x = -0.25; J.B.x = -0.12; },
    cSit(u, t, J) { sit(u, t, J, u.seed > 0.5); if (sin(t * 0.21 + u.seed * 9) > 0.35) { J.AL.x = -0.1; J.AL.z = -1.15; J.EL.x = 0.35; J.B.x = 0.14; } },   // an arm along the back of the bench
    cSitText(u, t, J) { sit(u, t, J, u.seed > 0.4); J.AR.x = 0.72; J.AR.z = -0.1; J.ER.x = 1.35 + sin(t * 9) * 0.015; J.H.x = -0.42; J.H.y = 0; J.B.x = -0.06; level(u, -0.5); },
    cSitRead(u, t, J) { sit(u, t, J, true); J.AL.x = J.AR.x = 0.75; J.AL.z = 0.12; J.AR.z = -0.12; const p = beat(t, 8, 6.6, 7, 7.3, 7.8); J.EL.x = 1.2; J.ER.x = 1.2 - p * 0.25; J.AR.z += p * 0.4; J.H.x = -0.32; J.H.y = sin(t * 0.9) * 0.08; level(u, -0.6); },
    cSitTalk(u, t, J) { P.cTalk(u, t, J); u.ikA = null; sitLegs(J, t); u.body.position.set(0, -0.45, 0); J.B.x = 0; },
    cGround(u, t, J) { J.L.x = J.R.x = 1.4; J.L.z = -0.55; J.R.z = 0.55; J.KL.x = J.KR.x = -2.0; u.body.position.y = -0.74; const g = 0.5 + 0.5 * sin(t * 0.6 + u.seed); J.AL.x = 0.5; J.AL.z = -0.2; J.EL.x = 0.9; J.AR.x = 0.45 + g * 0.5; J.ER.x = 0.9 + g * 1.0; J.AR.z = 0.15; J.H.y = sin(t * 0.5 + u.seed) * 0.55; J.H.x = sin(t * 1.9) * 0.05; J.B.z = sin(t * 0.4) * 0.04; },
    cGroundRead(u, t, J) { P.cGround(u, t, J); J.AL.x = J.AR.x = 0.7; J.AL.z = 0.1; J.AR.z = -0.1; J.EL.x = J.ER.x = 1.25; J.H.y = sin(t * 0.8) * 0.07; J.H.x = -0.35; J.B.z = 0; level(u, -0.6); },
      // ---- 2026-12-29, "more things for pedestrians to do"
    cBubble(u, t, J) { stand(u, t, J); const s = beat(t, 3.6, 0.2, 0.7, 2.2, 2.8); J.AR.x = 0.5 + s * 0.75; J.AR.z = 0; J.ER.x = 1.1 + s * 0.8; J.H.x = 0.06 * s; J.AL.x = 0.55; J.AL.z = 0.05; J.EL.x = 1.25; level(u, 0); },
    cReach(u, t, J) { const s = abs(sin(t * 4.6 + u.seed)); u.body.position.y = s * 0.13; J.AL.x = 2.5 + s * 0.3; J.AR.x = 2.3 + s * 0.5; J.AL.z = -0.2; J.AR.z = 0.2; J.H.x = 0.4; J.L.x = 0.15 * s; J.KL.x = J.KR.x = -0.35 * s; },
    cMime(u, t, J) { // a wall nobody else can see, then a rope nobody else can see
      const x = t % 16, a = sin(t * 1.9);
      if (x < 9) { stand(u, t, J, { step: 0.06 }); J.AL.x = 1.35 + 0.3 * max(0, a); J.AR.x = 1.35 + 0.3 * max(0, -a); J.AL.z = -0.3 - 0.25 * cos(t * 0.7); J.AR.z = 0.3 - 0.25 * cos(t * 0.7); J.EL.x = 0.55 - 0.3 * max(0, a); J.ER.x = 0.55 - 0.3 * max(0, -a); J.H.y = sin(t * 0.7) * 0.4; J.B.y = sin(t * 0.7) * 0.15; }
      else { const q = sin(t * 2.4); ik(u, 0, -0.12, -0.03, 0.12, 0.24); J.B.x = 0.2 + q * 0.06; J.AL.x = 1.0 + q * 0.35; J.AR.x = 1.0 - q * 0.35; J.EL.x = 0.7 - q * 0.4; J.ER.x = 0.7 + q * 0.4; J.AL.z = 0.12; J.AR.z = -0.12; J.H.x = 0.1; }
    },
    cFrozen(u, t, J) { // not a muscle, for eight seconds
      const k = floor(t / 8) % 3, s = ease(0, 0.6, t % 8); ik(u, 0, -0.01, 0, 0.12, 0.08);
      if (k === 0) { J.AR.x = 2.3 * s; J.AR.z = 0.35; J.ER.x = 0.05; J.AL.z = -0.75; J.EL.z = 1.25; J.H.x = 0.25 * s; J.B.y = 0.15; }
      else if (k === 1) { J.AR.x = 0.95 * s; J.AR.z = -0.12; J.ER.x = 2.2 * s; J.AL.x = 0.6; J.AL.z = 0.2; J.EL.x = 1.4; J.H.x = -0.2 * s; }
      else { J.AL.z = -1.45 * s; J.AR.z = 1.45 * s; J.EL.z = -1.7 * s; J.ER.z = 1.7 * s; J.H.y = 0.45 * s; }
    },
    cConduct(u, t, J) { stand(u, t, J, { w: 0.13 }); const a = sin(t * 4.2), b = cos(t * 2.1); J.AR.x = 1.25 + a * 0.35; J.AR.z = 0.2 + b * 0.35; J.ER.x = 0.55 + 0.3 * a; J.AL.x = 1.15 - a * 0.22; J.AL.z = -0.3 - b * 0.2; J.EL.x = 0.7; J.B.y = b * 0.14; J.H.x = 0.05 - abs(a) * 0.1; J.H.y = b * 0.3; level(u, 0.4 + a * 0.4); },
    cSing(u, t, J) { stand(u, t, J); u.talk = 0.7; J.AL.x = J.AR.x = 0.62; J.AL.z = 0.22; J.AR.z = -0.22; J.EL.x = J.ER.x = 1.3; J.H.x = 0.14 + sin(t * 2.1) * 0.06; J.H.z = sin(t * 1.05 + u.seed) * 0.12; J.B.z += sin(t * 1.05) * 0.04; },
    cHoop(u, t, J) { // the hoop (worn) goes round a little behind the hips
      const w = t * 7.4; ik(u, sin(w) * 0.06, -0.04, cos(w) * 0.05, 0.14, 0); J.B.z = -sin(w) * 0.07; J.AL.z = -1.25 + sin(t * 1.3) * 0.12; J.AR.z = 1.25 + sin(t * 1.3) * 0.12; J.EL.z = -0.35; J.ER.z = 0.35; J.H.y = sin(t * 0.6) * 0.3;
      if (u.worn) { u.worn.position.set(-sin(w) * 0.17, 1.0, -cos(w) * 0.17); u.worn.rotation.set(cos(w) * 0.12, 0, -sin(w) * 0.12); }
    },
    cRope(u, t, J) { // skipping: in the air when the rope is under the feet
      const w = t * 7.2, up = max(0, cos(w)); u.body.position.y = up * 0.15; J.KL.x = J.KR.x = -0.35 * up; J.L.x = J.R.x = 0.18 * up; J.AL.z = -0.5; J.AR.z = 0.5; J.AL.x = J.AR.x = 0.15; J.EL.x = J.ER.x = 0.8 + sin(w) * 0.15; J.H.x = 0.05;
      if (u.worn) { u.worn.position.set(0, 1.02, 0); u.worn.rotation.set(-w, 0, 0); }
    },
    cFence(u, t, J) { // en garde, with bread
      const x = (t + u.seed * 2.2) % 2.3, l = ease(1.1, 1.3, x) * (1 - ease(1.6, 2.0, x)), w = sin(t * 5 + u.seed * 9); ik(u, 0, -0.1 - l * 0.08, 0.02 + l * 0.12, 0.09, 0.22 + l * 0.12); J.B.y = 0.4; J.B.x = -0.05 - l * 0.12;
      J.AR.x = 1.05 + l * 0.4 + w * 0.08; J.AR.z = -0.05 + w * 0.12 * (1 - l); J.ER.x = 0.75 * (1 - l) + 0.08; J.AL.x = -0.35; J.AL.z = -1.15; J.EL.z = -1.1; J.H.y = -0.35; level(u, 0.25 * (1 - l) + w * 0.15);
    },
    cOffer(u, t, J) { stand(u, t, J, { step: 0.04 }); const s = beat(t, 5, 0.4, 1, 3, 3.6); J.AR.x = 0.6 + s * 0.6; J.AR.z = 0.05; J.ER.x = 0.95 - s * 0.6; J.AL.x = 0.2 + (1 - s) * 2.3; J.AL.z = -0.35; J.EL.x = 0.25; J.EL.z = (1 - s) * sin(t * 8) * 0.35; J.B.x = -0.06 * s; level(u, 0); },
    cBinocs(u, t, J) { stand(u, t, J, { w: 0.13 }); const l = beat(t, 9, 6.4, 6.9, 8, 8.5), y = sin(t * 0.7 + u.seed * 5); J.AL.x = J.AR.x = 1.2 - l * 0.5; J.EL.x = J.ER.x = 1.75 - l * 0.5; J.AL.z = 0.14; J.AR.z = -0.14; J.B.y = y * 0.45; J.H.x = 0.12 - l * 0.1; J.H.y = y * 0.2; level(u, 0); },
    cMagnify(u, t, J) { bow(u, 0.62, J, { w: 0.13, step: 0.14 }); const s = sin(t * 0.9); J.B.y = s * 0.25; J.AR.x = 1.2; J.AR.z = s * 0.18; J.ER.x = 0.5; J.AL.x = -0.55; J.AL.z = 0.1; J.EL.x = 0.5; J.H.x = -0.2 + beat(t, 6, 4, 4.4, 5.2, 5.6) * 0.6; J.H.y = s * 0.1; level(u, -0.9); },
    cTango(u, t, J) { const s = sin(t * 1.7), d = beat(t, 9, 6.4, 7, 8, 8.6); ik(u, 0, -0.05 - 0.04 * abs(s), 0, 0.12, 0.1 * s); J.B.x = d * 0.28; J.B.z = s * 0.05; J.AL.x = 1.2; J.AL.z = -0.5; J.EL.x = 0.35; J.AR.x = 0.95; J.AR.z = 0.05; J.ER.x = 0.8; J.ER.z = -0.4; J.H.y = 0.5 - 0.3 * s; J.H.x = d * 0.25; },
    cCount(u, t, J) { stand(u, t, J); J.AL.x = J.AR.x = 1.35; J.EL.x = J.ER.x = 1.95; J.AL.z = 0.2; J.AR.z = -0.2; J.H.x = -0.25; J.B.x = -0.1; J.H.x -= abs(sin(t * 3)) * 0.05; const l = beat(t, 11, 8, 8.3, 9, 9.3); J.AR.z += l * 0.5; J.H.y = l * 0.4; },   // no peeking (a bit of peeking)
    cPeek(u, t, J) { const s = beat(t, 6, 2.5, 3.1, 4.4, 4.9); P.cTie(u, t, J); u.body.position.y += s * 0.05; J.B.x = -0.6 + s * 0.35; J.H.y = s * 0.7 * (u.seed > 0.5 ? 1 : -1); J.H.x = 0.1 * s; J.AL.x = J.AR.x = 0.6; J.EL.x = J.ER.x = 1.6; },
    cSplash(u, t, J) { const x = t % 1.5, c = ease(0, 0.25, x) * (1 - ease(0.3, 0.42, x)), y = x > 0.35 && x < 0.95 ? sin((x - 0.35) / 0.6 * Math.PI) : 0; u.body.position.y = y * 0.3 - c * 0.12; J.L.x = J.R.x = c * 0.6 + y * 0.5; J.KL.x = J.KR.x = -c * 1.1 - y * 0.9; J.AL.z = -0.5 - y * 1.1; J.AR.z = 0.5 + y * 1.1; J.AL.x = J.AR.x = -c * 0.5; J.B.x = -c * 0.2; J.H.x = -0.2; },
    cKite(u, t, J) { stand(u, t, J, { step: 0.14, w: 0.13 }); const a = sin(t * 1.3); J.B.x = 0.1; J.AR.x = 1.9 + a * 0.18; J.AR.z = 0.12; J.ER.x = 0.35; J.AL.x = 1.35 - a * 0.25; J.AL.z = 0.1; J.EL.x = 0.7; J.H.x = 0.42; J.H.y = a * 0.12; },
    cScope(u, t, J) { const l = beat(t, 10, 7, 7.5, 9, 9.5); bow(u, 0.34 * (1 - l), J, { step: 0.1 }); J.AR.x = 1.15 - l * 0.3; J.ER.x = 0.6; J.AR.z = -0.05; J.AL.x = 0.4 + l * 1.7; J.AL.z = -0.2; J.EL.x = 0.4; J.H.x = l * 0.35; },
    cLost(u, t, J) { // keys. KEYS. where are the keys
      const k = floor(t / 1.3) % 4, pat = abs(sin(t * 9)) * 0.12; stand(u, t, J);
      if (k === 0) { J.AR.x = 0.12 + pat; J.AR.z = 0.02; J.ER.x = 0.7; J.H.x = -0.35; J.H.y = -0.3; } else if (k === 1) { J.AL.x = 0.12 + pat; J.AL.z = -0.02; J.EL.x = 0.7; J.H.x = -0.35; J.H.y = 0.3; }
      else if (k === 2) { J.AL.x = 0.5; J.AR.x = 0.5; J.AL.z = 0.2; J.AR.z = -0.2; J.EL.x = 1.7 + pat; J.ER.x = 1.7 + pat; J.H.x = -0.4; } else { J.AR.x = 2.15; J.AR.z = 0.25; J.ER.x = 2.0 + pat; J.H.z = 0.15; J.H.y = 0.3; J.AL.z = -0.7; J.EL.z = 1.2; }
    },
    cIce(u, t, J) { stand(u, t, J); const s = beat(t, 3.4, 0.6, 1.1, 2, 2.5); J.AR.x = 0.6 + s * 0.42; J.AR.z = 0; J.ER.x = 1.55 + s * 0.45; J.H.x = -0.05 + s * 0.12 * sin(t * 7); J.H.y = (1 - s) * sin(t * 0.7) * 0.4; level(u, 0.1 * s); },
    cYoyo(u, t, J) { stand(u, t, J); const s = abs(sin(t * 2.6)); J.AR.x = 0.75; J.AR.z = 0.12; J.ER.x = 0.75 + (1 - s) * 0.35; J.H.x = -0.32 + (1 - s) * 0.12; J.AL.z = -0.7; J.EL.z = 1.2; level(u, 0); if (u.held) u.held.scale.y = 0.18 + 0.82 * s; },
    cBow(u, t, J) { const s = ease(0, 0.8, t % 5) * (1 - ease(2.0, 2.9, t % 5)), w = beat(t, 5, 3, 3.3, 4.4, 4.8); bow(u, 0.85 * s, J, { step: 0.1 }); J.AR.x = 0.5 * s; J.AR.z = -0.35 * s + 0.1; J.ER.x = 1.5 * s; J.AL.z = -0.2 - 1.0 * s; J.AL.x = -0.3 * s + w * 2.5; J.EL.z = w * sin(t * 9) * 0.3; J.H.x = -0.1 * s; },
    cFlower(u, t, J) { stand(u, t, J); const s = beat(t, 5.5, 0.5, 1.3, 2.8, 3.6); J.AR.x = 0.45 + s * 0.6; J.AR.z = -0.05; J.ER.x = 1.2 + s * 0.85; J.H.x = s * 0.2; J.H.z = s * 0.1; J.AL.x = 0.3; J.EL.x = 0.7 + s * 0.6; J.AL.z = 0.05 * s; level(u, 0); },
    cRobot(u, t, J) { // beep. it snaps from one shape to the next
      const n = floor(t * 1.8), f = ease(0, 0.22, t * 1.8 % 1), r = k => { const a = v => sin((n + v) * 12.9898 + k * 78.2 + u.seed * 9) * 43758.5; return (a(-1) - floor(a(-1))) * (1 - f) + (a(0) - floor(a(0))) * f; };
      ik(u, (r(1) - 0.5) * 0.08, -0.02 - r(2) * 0.06, 0, 0.13, 0); J.AL.x = r(3) * 1.6; J.AR.x = r(4) * 1.6; J.AL.z = -0.15 - r(5) * 0.5; J.AR.z = 0.15 + r(6) * 0.5; J.EL.x = J.ER.x = 1.57 * floor(r(7) * 1.99); J.H.y = (r(8) - 0.5) * 1.2; J.B.y = (r(9) - 0.5) * 0.5; J.B.z = (r(1) - 0.5) * 0.1;
    },
    cRock(u, t, J) { // the broom is a guitar and the street is a stadium
      const s = sin(t * 11), h = abs(sin(t * 5.5)); ik(u, 0, -0.1 - h * 0.03, 0, 0.19, 0.08); J.B.x = 0.14 + sin(t * 0.7) * 0.1; J.AR.x = 0.35; J.AR.z = 0.15; J.ER.x = 1.3 + s * 0.3; J.AL.x = 0.85; J.AL.z = -0.75; J.EL.x = 0.8; J.H.x = -h * 0.38; J.H.z = 0.1; if (u.held) { u.held.rotation.set(-(u.armR.rotation.x + u.elbowR.rotation.x), 0, -1.35); }
    },
    cMagic(u, t, J) { const s = beat(t, 6, 1.5, 2, 3.6, 4.2); stand(u, t, J, { w: 0.13 }); J.AR.x = 0.95 + s * 0.2 + (1 - s) * sin(t * 6) * 0.14; J.AR.z = 0.1 + (1 - s) * cos(t * 3) * 0.18; J.ER.x = 0.6 - s * 0.3; J.AL.x = 0.6 + s * 1.1; J.AL.z = -0.35 - s * 0.7; J.EL.x = 0.6 - s * 0.4; J.H.x = -0.12 + s * 0.2; level(u, -0.3); },
    cKnit(u, t, J) { sit(u, t, J, true); const a = sin(t * 8); J.AL.x = J.AR.x = 0.6; J.AL.z = 0.16; J.AR.z = -0.16; J.EL.x = 1.25 + a * 0.08; J.ER.x = 1.25 - a * 0.08; J.H.x = -0.3 + beat(t, 9, 6, 6.4, 8, 8.4) * 0.35; J.H.y = 0; level(u, -0.3); },
    cLunch(u, t, J) { sit(u, t, J); const s = beat(t, 4.5, 0.6, 1.2, 1.9, 2.4); J.AR.x = 0.55 + s * 0.5; J.AR.z = -0.08; J.ER.x = 1.2 + s * 0.85; J.H.x = s * 0.04 - 0.04 * abs(sin(t * 7)) * (1 - s); level(u, 0); },
    cDoze(u, t, J) { sit(u, t, J); const n = t % 7, d = ease(0, 5, n) * (1 - ease(5.6, 5.9, n)); J.H.x = -0.5 * d; J.H.y = 0; J.H.z = 0.12 * d; J.AL.x = J.AR.x = 0.4; J.AL.z = 0.2; J.AR.z = -0.2; J.EL.x = J.ER.x = 1.1; J.B.x = -0.05 * d; },   // nods off, wakes up, was never asleep
  };
  const LOW = ['cSit', 'cSitText', 'cSitRead', 'cSitTalk', 'cFeed', 'cGround', 'cGroundRead', 'cKnit', 'cLunch', 'cDoze'];

  const LOOKS = {   // while walking: what the arms and the head do on top of the stride
    text(u, t, J, k) { to(J.AR, 0.7, 0, -0.1, k); to(J.ER, 1.35, 0, 0, k); J.H.x += (-0.4 - J.H.x) * k; const l = beat(t, 7, 5, 5.3, 6, 6.4); J.H.x += l * 0.4; level(u, -0.5); },
    call(u, t, J, k) { to(J.AR, 1.05, 0, 0.5, k); to(J.ER, 2.4, 0, 0, k); J.H.z += 0.12 * k; J.AL.x += (0.35 + 0.35 * sin(t * 1.1) + 0.12 * sin(t * 4) - J.AL.x) * k * 0.8; J.EL.x += (0.8 + 0.4 * sin(t * 1.7) - J.EL.x) * k * 0.8; },
    coffee(u, t, J, k) { const s = beat(t, 9, 5, 5.7, 7, 7.6); to(J.AR, 0.35 + s * 0.6, 0, 0.05, k); to(J.ER, 1.2 + s * 0.98, 0, 0, k); J.H.x += s * 0.12 * k; level(u, s * 0.55); },
    music(u, t, J, k) { J.H.x += -abs(sin(t * 5)) * 0.16 * k; J.H.z += sin(t * 2.5) * 0.12 * k; J.B.z += sin(t * 2.5) * 0.04 * k; J.EL.x += 0.5 * k; J.ER.x += 0.5 * k; },
    bags(u, t, J, k) { const s = sin(u.phase) * 0.16; to(J.AR, s, 0, 0.2, k); to(J.ER, 0.06, 0, 0, k); J.B.z += 0.045 * k; if (u.held) u.held.rotation.set(-s * 1.6, 0, 0); },
    stroll(u, t, J, k) { J.H.y += sin(t * 0.55 + u.seed * 6) * 0.65 * k * ease(-0.2, 0.4, sin(t * 0.23 + u.seed * 9)); J.H.x += sin(t * 0.33) * 0.1 * k; },
    brolly(u, t, J, k) { to(J.AR, 0.75, 0, 0.02, k); to(J.ER, 1.45, 0, 0, k); if (u.held) u.held.rotation.set(-(u.armR.rotation.x + u.elbowR.rotation.x) - u.body.rotation.x + 0.08, 0, 0); },
    duck(u, t, J, k) { to(J.AL, 2.3, 0, 0.05, k); to(J.EL, 1.5, 0, 0, k); J.B.x += -0.14 * k; J.H.x += -0.12 * k; },   // rain and no umbrella: a hand over the head
    friend(u, t, J, k, p) { const me = 0.5 + 0.5 * sin(t * 0.5 + p.turn * Math.PI), a = me * k; J.H.y += p.look2 * 0.75 * k * (0.5 + 0.5 * sin(t * 0.7 + p.turn)); J.AR.x += (0.5 + 0.3 * sin(t * 3.1) - J.AR.x) * a * 0.8; J.ER.x += (1.1 + 0.4 * sin(t * 3.9) - J.ER.x) * a * 0.8; J.H.x += -abs(sin(t * 3.6)) * 0.08 * (1 - me) * k; },
      icecream(u, t, J, k) { const s = beat(t, 5, 2, 2.5, 3.6, 4.1); to(J.AR, 0.6 + s * 0.42, 0, 0, k); to(J.ER, 1.5 + s * 0.48, 0, 0, k); J.H.x += s * 0.1 * k * sin(t * 7); level(u, 0.1); },
    tray(u, t, J, k) { to(J.AR, 1.15, 0, 0.42, k); to(J.ER, 1.85, 0, 0, k); to(J.AL, 0.1, 0, 0.12, k * 0.6); J.B.z -= 0.03 * k; if (u.held) u.held.rotation.set(-(u.armR.rotation.x + u.elbowR.rotation.x) - u.body.rotation.x + sin(t * 2.3) * 0.05, 0, -u.armR.rotation.z + sin(t * 1.7) * 0.06); },
    kerb(u, t, J, k) { const w = sin(t * 2.7) * 0.5 + sin(t * 4.3) * 0.3; to(J.AL, 0, 0, -1.35 - w * 0.3, k); to(J.AR, 0, 0, 1.35 - w * 0.3, k); J.B.z += w * 0.1 * k; J.H.x += -0.3 * k; },   // the kerb is a tightrope over a volcano
    skip(u, t, J, k) { const s = sin(u.phase || 0); J.AL.x += (s * 1.2 - J.AL.x) * k; J.AR.x += (-s * 1.2 - J.AR.x) * k; J.EL.x += (0.5 - J.EL.x) * k; J.ER.x += (0.5 - J.ER.x) * k; J.H.z += s * 0.12 * k; J.H.x += 0.08 * k; },
    reading(u, t, J, k) { to(J.AL, 0.8, 0, 0.12, k); to(J.AR, 0.8, 0, -0.12, k); to(J.EL, 1.2, 0, 0, k); to(J.ER, 1.2, 0, 0, k); const l = beat(t, 8, 6, 6.2, 6.9, 7.2); J.H.x += (-0.36 + l * 0.4) * k; J.H.y += l * 0.4 * k; level(u, -0.55); },
    parcels(u, t, J, k) { to(J.AL, 0.75, 0, 0.12, k); to(J.AR, 0.75, 0, -0.12, k); to(J.EL, 0.85, 0, 0, k); to(J.ER, 0.85, 0, 0, k); J.H.z += (0.2 + 0.05 * sin(t)) * k; J.H.y += 0.3 * k; J.B.x += 0.06 * k; level(u, 0.03 * sin(t * 3.1)); },
    drums(u, t, J, k) { const a = sin(t * 11), b = sin(t * 11 + 2.4); to(J.AL, 0.75 + a * 0.15, 0, -0.1, k); to(J.AR, 0.75 + b * 0.15, 0, 0.1, k); to(J.EL, 1.0 + a * 0.4, 0, 0, k); to(J.ER, 1.0 + b * 0.4, 0, 0, k); J.H.x += -abs(sin(t * 5.5)) * 0.2 * k; },
    hello(u, t, J, k) { const s = beat(t, 6, 1, 1.4, 3, 3.5) * k; J.AR.x += (2.6 - J.AR.x) * s; J.AR.z += (0.3 + sin(t * 9) * 0.25 - J.AR.z) * s; J.ER.x += (0.3 - J.ER.x) * s; J.H.y += s * 0.4; },   // says hello to everybody
    bouquet(u, t, J, k) { const s = beat(t, 8, 4, 4.7, 6, 6.6); to(J.AR, 0.55 + s * 0.4, 0, -0.08, k); to(J.ER, 1.25 + s * 0.6, 0, 0, k); J.H.x += s * 0.16 * k; level(u, 0.05); },
    balloon(u, t, J, k) { to(J.AR, 1.25 + sin(t * 1.9) * 0.08, 0, 0.12, k); to(J.ER, 0.7, 0, 0, k); J.H.x += 0.15 * k * ease(0, 0.6, sin(t * 0.7)); if (u.held) u.held.rotation.set(-(u.armR.rotation.x + u.elbowR.rotation.x) - u.body.rotation.x + 0.12 + sin(t * 1.9) * 0.08, 0, sin(t * 1.3) * 0.1); },
    baguette(u, t, J, k) { to(J.AR, 0.35, 0, 0.02, k); to(J.ER, 1.3, 0, 0, k); if (u.held) u.held.rotation.set(-(u.armR.rotation.x + u.elbowR.rotation.x) + 0.45, 0, 0); },
  };

  // ------------------------------------------------------------------ things people hold or stand next to
  const MAKE = {   // upright, the palm at 0, the person looks along -z
    phone(m) { m.box(0.075, 0.155, 0.012, 0x15171c, 0, 0.05, -0.03); m.box(0.066, 0.14, 0.004, 0x9fd4ff, 0, 0.05, -0.022); },
    cup(m) { m.add(G.CYL, 0xf4f1ea, 0, 0.03, -0.03, 0, 0, 0, 0.085, 0.13, 0.085); m.add(G.CYL, 0x8a5a2b, 0, 0.03, -0.03, 0, 0, 0, 0.09, 0.055, 0.09); m.add(G.CYL, 0x2a2e37, 0, 0.1, -0.03, 0, 0, 0, 0.09, 0.016, 0.09); },
    book(m) { m.box(0.17, 0.23, 0.014, 0xb4332a, -0.09, 0.08, -0.05, 0, 0.25); m.box(0.17, 0.23, 0.014, 0xb4332a, -0.25, 0.08, -0.05, 0, -0.25); m.box(0.155, 0.21, 0.016, 0xf6f0e0, -0.09, 0.08, -0.043, 0, 0.25); m.box(0.155, 0.21, 0.016, 0xf6f0e0, -0.25, 0.08, -0.043, 0, -0.25); },
    news(m) { m.box(0.27, 0.36, 0.006, 0xe9e6dd, -0.05, 0.08, -0.05, 0, 0.3); m.box(0.27, 0.36, 0.006, 0xe9e6dd, -0.3, 0.08, -0.05, 0, -0.3); for (let k = 0; k < 5; k++) { m.box(0.2, 0.012, 0.004, 0x55555a, -0.05, 0.19 - k * 0.05, -0.044, 0, 0.3); m.box(0.2, 0.012, 0.004, 0x55555a, -0.3, 0.19 - k * 0.05, -0.044, 0, -0.3); } },
    map(m) { m.box(0.42, 0.3, 0.006, 0xf3ead0, -0.18, 0.06, -0.06, -0.5); m.box(0.4, 0.02, 0.008, 0xe8453c, -0.18, 0.1, -0.055, -0.5, 0, 0.3); m.box(0.16, 0.09, 0.008, 0x9cc988, -0.24, 0.0, -0.05, -0.5); m.box(0.02, 0.28, 0.008, 0x9fcff0, -0.08, 0.06, -0.055, -0.5); },
    bags(m) { for (const [z, c] of [[-0.09, 0xef6aa5], [0.08, 0x3aa6b9]]) { m.box(0.12, 0.27, 0.22, c, 0.02, -0.36, z); m.box(0.125, 0.05, 0.14, 0xf4f1ea, 0.02, -0.34, z); m.box(0.008, 0.2, 0.008, 0x5b4636, 0.02, -0.13, z - 0.05); m.box(0.008, 0.2, 0.008, 0x5b4636, 0.02, -0.13, z + 0.05); } },
    camera(m) { m.box(0.17, 0.11, 0.07, 0x22252c, -0.1, 0.05, -0.03); m.add(G.CYL, 0x15171c, -0.1, 0.05, -0.1, Math.PI / 2, 0, 0, 0.085, 0.09, 0.085); m.box(0.05, 0.03, 0.04, 0x3a3f4a, -0.1, 0.12, -0.03); },
    broom(m) { m.add(G.CYL6, 0xa8774a, 0, -0.32, 0, 0, 0, 0, 0.032, 1.5, 0.032); m.box(0.36, 0.07, 0.08, 0x5b4030, 0, -1.06, 0); for (let k = 0; k < 6; k++) m.box(0.05, 0.16, 0.07, k % 2 ? 0xd9b55c : 0xc9a24a, -0.15 + k * 0.06, -1.16, 0); },
    can(m) { m.add(G.CYL, 0x2f9e6e, 0, -0.17, -0.05, 0, 0, 0, 0.2, 0.22, 0.2); m.add(G.CYL6, 0x2f9e6e, 0, -0.12, -0.25, 0.95, 0, 0, 0.035, 0.32, 0.035); m.add(G.CYL, 0x268058, 0, -0.03, -0.38, 0.95, 0, 0, 0.09, 0.03, 0.09); m.box(0.02, 0.02, 0.2, 0x268058, 0, 0, -0.02); },
    brush(m) { m.add(G.CYL6, 0xc9a26a, 0, 0.0, -0.1, Math.PI / 2, 0, 0, 0.016, 0.22, 0.016); m.add(G.CYL6, 0xe8453c, 0, 0, -0.22, Math.PI / 2, 0, 0, 0.026, 0.05, 0.026); },
    brolly(m, c) { m.add(G.CYL6, 0x2a2e37, 0, 0.42, -0.02, 0, 0, 0, 0.018, 0.95, 0.018); m.add(G.CONE, c, 0, 0.86, -0.02, 0, 0, 0, 1.2, 0.26, 1.2); m.add(G.CYL6, 0x2a2e37, 0, 1.02, -0.02, 0, 0, 0, 0.022, 0.09, 0.022); },
    guitar(m) { // worn: across the belly, the neck to the person's left
      m.add(G.CYL, 0xc07a35, 0.08, 0, 0, Math.PI / 2, 0, 0, 0.36, 0.09, 0.36); m.add(G.CYL, 0xc07a35, -0.1, 0.05, 0, Math.PI / 2, 0, 0, 0.28, 0.09, 0.28); m.add(G.CYL, 0x2a1a10, -0.03, 0.03, -0.046, Math.PI / 2, 0, 0, 0.11, 0.008, 0.11);
      m.box(0.5, 0.045, 0.035, 0x5b4030, -0.42, 0.17, -0.02, 0, 0, -0.3); m.box(0.13, 0.07, 0.03, 0x2a1a10, -0.71, 0.26, -0.02, 0, 0, -0.3); m.box(0.1, 0.02, 0.02, 0x2a1a10, 0.14, -0.02, -0.05);
    },
    kase(m) { m.box(0.95, 0.07, 0.36, 0x2a2e37, 0, 0.035, 0); m.box(0.87, 0.03, 0.29, 0xb4332a, 0, 0.07, 0); m.box(0.95, 0.34, 0.05, 0x2a2e37, 0, 0.2, 0.19, -0.25); for (let k = 0; k < 9; k++) m.add(G.CYL6, k % 3 ? 0xffc21f : 0xc9ccd2, -0.34 + (k * 0.37 % 0.7), 0.09, -0.1 + (k * 0.13 % 0.2), 0, 0, 0, 0.045, 0.01, 0.045); },
    easel(m, c) { for (const x of [-0.24, 0.24]) m.add(G.CYL6, 0xa8774a, x, 0.6, 0.03, 0.08, 0, x * -0.25, 0.03, 1.25, 0.03); m.add(G.CYL6, 0xa8774a, 0, 0.55, -0.22, -0.28, 0, 0, 0.03, 1.15, 0.03); m.box(0.6, 0.03, 0.08, 0x9a6a3c, 0, 0.62, 0.06); m.box(0.62, 0.48, 0.025, 0xf6f2e8, 0, 0.88, 0.05); m.box(0.56, 0.18, 0.006, 0x8fc6ea, 0, 1.0, 0.066); m.box(0.56, 0.13, 0.006, 0x6c9a4e, 0, 0.73, 0.066); m.box(0.14, 0.22, 0.008, c, -0.12, 0.87, 0.068); m.box(0.1, 0.3, 0.008, 0xb4532a, 0.06, 0.9, 0.068); m.add(G.CYL, 0xffc21f, 0.19, 1.02, 0.07, Math.PI / 2, 0, 0, 0.07, 0.006, 0.07); },
    mat(m, c) { m.box(0.62, 0.014, 1.55, c, 0, 0.012, 0); },
    ball(m) { m.add(G.SPHERE, 0xf4f1ea, 0, 0, 0, 0, 0, 0, 0.2, 0.2, 0.2); m.add(G.SPHERE, 0xe8453c, 0, 0.02, 0, 0, 0, 0, 0.19, 0.19, 0.206); },
    jball(m, c) { m.add(G.SPHERE, c, 0, 0, 0, 0, 0, 0, 0.09, 0.09, 0.09); },
    basket(m) { m.box(0.42, 0.2, 0.28, 0xc9a26a, 0, 0.13, 0); m.box(0.44, 0.03, 0.3, 0x9a6a3c, 0, 0.23, 0); m.add(G.SPHERE, 0xe8453c, 0.42, 0.09, 0.1, 0, 0, 0, 0.1, 0.1, 0.1); m.add(G.CYL, 0xf4f1ea, 0.36, 0.05, -0.18, 0, 0, 0, 0.22, 0.015, 0.22); m.box(0.12, 0.05, 0.08, 0xd9b27c, 0.36, 0.08, -0.18); },
    chalk(m) { const C = [0xffffff, 0xffd23f, 0xff8fb8, 0x8fd3ff, 0xa6e38a]; for (let k = 0; k < 7; k++) m.box(k % 3 === 2 ? 0.98 : 0.46, 0.006, 0.46, C[k % 5], k % 3 === 2 ? 0 : k % 3 ? 0.26 : -0.26, 0.004, -k * 0.5); for (let k = 0; k < 7; k++) m.box(k % 3 === 2 ? 0.92 : 0.4, 0.008, 0.4, 0x8f8b84, k % 3 === 2 ? 0 : k % 3 ? 0.26 : -0.26, 0.004, -k * 0.5); },
      wand(m) { m.add(G.CYL6, 0xff5c8a, 0, 0.05, -0.03, 0, 0, 0, 0.018, 0.2, 0.018); for (let k = 0; k < 10; k++) { const a = k * TAU / 10; m.box(0.028, 0.012, 0.012, 0xff5c8a, cos(a) * 0.042, 0.19 + sin(a) * 0.042, -0.03, 0, 0, a + TAU / 4); } },
    baton(m) { m.add(G.CYL6, 0xf4f1ea, 0, 0, -0.16, TAU / 4, 0, 0, 0.012, 0.36, 0.012); m.add(G.SPHERE, 0x8a5a2b, 0, 0, 0.02, 0, 0, 0, 0.035, 0.035, 0.05); },
    baguette(m) { m.add(G.SPHERE, 0xd99a4e, 0, 0, -0.28, 0, 0, 0, 0.085, 0.075, 0.78); for (let k = 0; k < 5; k++) m.box(0.06, 0.012, 0.028, 0xf0cf95, 0, 0.034 - abs(k - 2) * 0.003, -0.5 + k * 0.11, 0, 0.6); m.box(0.092, 0.082, 0.16, 0xf4f1ea, 0, 0, -0.03); },
    binocs(m) { for (const x of [-0.075, -0.145]) { m.add(G.CYL, 0x24272e, x, 0.05, -0.06, TAU / 4, 0, 0, 0.06, 0.13, 0.06); m.add(G.CYL, 0x3d4a5c, x, 0.05, -0.135, TAU / 4, 0, 0, 0.068, 0.025, 0.068); m.add(G.CYL, 0x8fd3ff, x, 0.05, -0.149, TAU / 4, 0, 0, 0.052, 0.004, 0.052); } m.box(0.05, 0.02, 0.06, 0x3a3f4a, -0.11, 0.06, -0.05); },
    lens(m) { m.add(G.CYL6, 0x5b4030, 0, 0.02, -0.03, 0, 0, 0, 0.028, 0.14, 0.028); m.add(G.CYL, 0xe0b23c, 0, 0.17, -0.03, TAU / 4, 0, 0, 0.17, 0.018, 0.17); m.add(G.CYL, 0xcfeaf7, 0, 0.17, -0.03, TAU / 4, 0, 0, 0.145, 0.022, 0.145); },
    icecream(m) { m.add(G.CONE, 0xd9a05b, 0, 0.03, -0.03, Math.PI, 0, 0, 0.075, 0.17, 0.075); m.add(G.SPHERE, 0xff9ec4, 0, 0.14, -0.03, 0, 0, 0, 0.1, 0.09, 0.1); m.add(G.SPHERE, 0x9fe3d0, 0.012, 0.21, -0.03, 0, 0, 0, 0.088, 0.082, 0.088); m.add(G.SPHERE, 0xfff1c9, -0.008, 0.272, -0.03, 0, 0, 0, 0.074, 0.07, 0.074); m.add(G.SPHERE, 0xd7263d, 0, 0.318, -0.03, 0, 0, 0, 0.03, 0.03, 0.03); },
    yoyo(m) { m.add(G.CYL6, 0xf4f1ea, 0, -0.38, -0.04, 0, 0, 0, 0.006, 0.72, 0.006); m.add(G.CYL, 0xe8453c, 0, -0.76, -0.04, 0, 0, TAU / 4, 0.1, 0.045, 0.1); m.add(G.CYL, 0xffc21f, 0, -0.76, -0.04, 0, 0, TAU / 4, 0.045, 0.05, 0.045); },
    knit(m) { m.box(0.2, 0.16, 0.02, 0x7b52c7, -0.1, -0.02, -0.06); m.box(0.2, 0.03, 0.024, 0xffc21f, -0.1, -0.05, -0.06); for (const [x, r] of [[-0.03, 0.5], [-0.17, -0.5]]) { m.add(G.CYL6, 0xc9ced8, x, 0.09, -0.06, 0, 0, r, 0.01, 0.24, 0.01); m.add(G.SPHERE, 0xe8453c, x - sin(r) * 0.12, 0.09 + cos(r) * 0.12, -0.06, 0, 0, 0, 0.022, 0.022, 0.022); } },
    sandwich(m) { m.box(0.14, 0.022, 0.12, 0xe2b777, 0, 0.055, -0.05); m.box(0.15, 0.014, 0.13, 0x7fbf3f, 0, 0.036, -0.05); m.box(0.14, 0.014, 0.12, 0xe8453c, 0, 0.022, -0.05); m.box(0.145, 0.012, 0.125, 0xffd23f, 0, 0.01, -0.05); m.box(0.14, 0.022, 0.12, 0xe2b777, 0, -0.008, -0.05); },
    flower(m) { m.add(G.CYL6, 0x4f9a4a, 0, 0.04, -0.03, 0, 0, 0, 0.012, 0.3, 0.012); for (let k = 0; k < 6; k++) { const a = k * TAU / 6; m.add(G.SPHERE, 0xffffff, cos(a) * 0.045, 0.2 + sin(a) * 0.045, -0.035, 0, 0, a, 0.06, 0.036, 0.02); } m.add(G.SPHERE, 0xffc21f, 0, 0.2, -0.045, 0, 0, 0, 0.045, 0.045, 0.03); m.box(0.05, 0.014, 0.02, 0x4f9a4a, 0.03, 0.03, -0.03, 0, 0, 0.6); },
    bouquet(m) { m.add(G.CONE, 0xf4f1ea, 0, 0.0, -0.04, Math.PI, 0, 0, 0.18, 0.28, 0.18); const c = [0xff6fa8, 0xffc21f, 0xe8453c, 0xf4f1ea, 0xb18cff, 0xff8a1a, 0xff6fa8]; for (let k = 0; k < 7; k++) { const a = k * 2.4, r = k ? 0.062 : 0; m.add(G.SPHERE, c[k], cos(a) * r, 0.17 + (k ? 0 : 0.03), -0.04 + sin(a) * r, 0, 0, 0, 0.08, 0.075, 0.08); m.add(G.SPHERE, 0x4f9a4a, cos(a + 0.4) * 0.09, 0.13, -0.04 + sin(a + 0.4) * 0.09, 0, 0, 0, 0.06, 0.03, 0.06); } },
    tray(m) { m.add(G.CYL, 0xc9ced8, 0, 0.05, 0, 0, 0, 0, 0.42, 0.018, 0.42); for (const [x, z, c] of [[-0.09, 0.05, 0xff8a1a], [0.1, 0.06, 0xe8453c], [0.02, -0.1, 0x7fbf3f]]) { m.add(G.CYL, c, x, 0.12, z, 0, 0, 0, 0.065, 0.12, 0.065); m.add(G.CYL6, 0xf4f1ea, x + 0.015, 0.2, z, 0, 0, 0.25, 0.01, 0.12, 0.01); } },
    parcels(m) { const c = [0xc9a26a, 0xe8a5b8, 0x9fc6e8, 0xc9a26a]; let y = 0.03; [[0.4, 0.2, 0.3], [0.34, 0.16, 0.27], [0.26, 0.2, 0.24], [0.2, 0.12, 0.18]].forEach(([w, h, d], k) => { m.box(w, h, d, c[k], -0.2 + (k % 2 ? 0.02 : -0.02), y + h / 2, -0.14, 0, (k - 1) * 0.12); m.box(w + 0.006, h + 0.004, 0.03, 0xb4532a, -0.2 + (k % 2 ? 0.02 : -0.02), y + h / 2, -0.14, 0, (k - 1) * 0.12); y += h; }); },
    balloon(m, c) { m.add(G.CYL6, 0xf4f1ea, 0, 0.55, -0.02, 0, 0, 0, 0.007, 1.1, 0.007); m.add(G.SPHERE, c || 0xe8453c, 0, 1.32, -0.02, 0, 0, 0, 0.42, 0.5, 0.42); m.add(G.CONE, c || 0xe8453c, 0, 1.06, -0.02, 0, 0, 0, 0.07, 0.06, 0.07); m.add(G.SPHERE, 0xffffff, -0.09, 1.43, -0.18, 0, 0, 0, 0.09, 0.13, 0.05); },
    hoop(m) { const n = 26, r = 0.46, C = [0xff5c8a, 0xffc21f]; for (let k = 0; k < n; k++) { const a = k * TAU / n; m.box(TAU * r / n * 1.12, 0.032, 0.032, C[k >> 1 & 1], cos(a) * r, 0, sin(a) * r, 0, -a + TAU / 4); } },
    rope(m) { const n = 20; for (let k = 0; k < n; k++) { const a = (k + 0.5) / n * Math.PI, x = cos(a) * 0.46, y = -sin(a) * 1.08; m.box(0.022, 0.18, 0.022, 0xf2c14e, x, y, 0, 0, 0, Math.atan2(-0.46 * sin(a), 1.08 * cos(a)) * -1); } for (const s of [-1, 1]) m.add(G.CYL6, 0xe8453c, s * 0.47, 0.02, 0, 0, 0, 0, 0.035, 0.14, 0.035); },
    // ---- what stands in a scene
    plinth(m) { m.box(0.8, 0.12, 0.8, 0x9a9488, 0, 0.06, 0); m.box(0.62, 0.26, 0.62, 0xb5ae9f, 0, 0.24, 0); m.box(0.72, 0.06, 0.72, 0x9a9488, 0, 0.39, 0); },
    lemons(m) { // a stand somebody built out of an old crate and a lot of hope
      m.box(1.2, 0.62, 0.5, 0xc9a26a, 0, 0.31, 0); for (let k = 0; k < 4; k++) m.box(1.22, 0.03, 0.52, 0x9a6a3c, 0, 0.1 + k * 0.15, 0); m.box(1.3, 0.05, 0.6, 0xf4f1ea, 0, 0.645, 0); for (const x of [-0.6, 0.6]) m.box(0.05, 1.6, 0.05, 0x9a6a3c, x, 0.8, 0.22);
      for (let k = 0; k < 7; k++) m.box(0.19, 0.04, 0.62, k % 2 ? 0xffd23f : 0xf4f1ea, -0.57 + k * 0.19, 1.6, 0, 0.18); m.box(0.8, 0.2, 0.02, 0xfff1c9, 0, 0.36, -0.27); for (const x of [-0.24, 0, 0.24]) m.add(G.SPHERE, 0xffd23f, x, 0.36, -0.285, 0, 0, 0.5, 0.15, 0.11, 0.03);
      m.add(G.CYL, 0xffe88a, -0.32, 0.78, 0, 0, 0, 0, 0.17, 0.22, 0.17); m.add(G.CYL, 0xcfeaf7, -0.32, 0.9, 0, 0, 0, 0, 0.18, 0.03, 0.18); for (let k = 0; k < 3; k++) m.add(G.CYL, 0xf4f1ea, 0.05 + k * 0.14, 0.73, 0.03, 0, 0, 0, 0.08, 0.12, 0.08); m.add(G.SPHERE, 0xffd23f, 0.48, 0.71, 0.05, 0, 0, 0, 0.12, 0.1, 0.1);
    },
    table(m) { m.add(G.CYL, 0x7b2d8e, 0, 0.74, 0, 0, 0, 0, 0.7, 0.05, 0.7); m.add(G.CONE, 0x6a2480, 0, 0.42, 0, 0, 0, 0, 0.82, 0.72, 0.82); for (let k = 0; k < 6; k++) { const a = k * TAU / 6; m.add(G.SPHERE, 0xffc21f, cos(a) * 0.35, 0.72, sin(a) * 0.35, 0, 0, 0, 0.05, 0.05, 0.05); } },
    tophat(m) { m.add(G.CYL, 0x1c1a24, 0, 0.77, 0, 0, 0, 0, 0.42, 0.02, 0.42); m.add(G.CYL, 0x1c1a24, 0, 0.9, 0, 0, 0, 0, 0.28, 0.26, 0.28); m.add(G.CYL, 0xe8453c, 0, 0.82, 0, 0, 0, 0, 0.29, 0.05, 0.29); m.add(G.CYL, 0x0c0b12, 0, 1.032, 0, 0, 0, 0, 0.25, 0.006, 0.25); },
    rabbit(m) { m.add(G.SPHERE, 0xf7f4ee, 0, 1.06, 0, 0, 0, 0, 0.19, 0.24, 0.18); m.add(G.SPHERE, 0xf7f4ee, 0, 1.22, -0.02, 0, 0, 0, 0.16, 0.15, 0.16); for (const s of [-1, 1]) { m.add(G.SPHERE, 0xf7f4ee, s * 0.04, 1.36, 0, 0, 0, -s * 0.15, 0.05, 0.2, 0.04); m.add(G.SPHERE, 0xf6b6c4, s * 0.04, 1.36, -0.014, 0, 0, -s * 0.15, 0.026, 0.15, 0.025); m.add(G.SPHERE, 0x1f1a3d, s * 0.035, 1.24, -0.092, 0, 0, 0, 0.022, 0.028, 0.015); } m.add(G.SPHERE, 0xf28aa0, 0, 1.21, -0.1, 0, 0, 0, 0.022, 0.018, 0.018); },
    scope(m) { for (let k = 0; k < 3; k++) { const a = k * TAU / 3; m.add(G.CYL6, 0x8a5a2b, cos(a) * 0.17, 0.52, sin(a) * 0.17, sin(a) * -0.32, 0, cos(a) * 0.32, 0.035, 1.1, 0.035); } m.add(G.CYL, 0x2b4c7e, 0, 1.18, -0.12, 0.95, 0, 0, 0.13, 0.85, 0.13); m.add(G.CYL, 0xe0b23c, 0, 1.44, -0.48, 0.95, 0, 0, 0.16, 0.08, 0.16); m.add(G.CYL, 0x1c1a24, 0, 0.94, 0.22, 0.95, 0, 0, 0.07, 0.12, 0.07); },
    kite(m) { // its middle at 0
      m.box(0.62, 0.62, 0.02, 0xe8453c, 0, 0, 0, 0, 0, TAU / 8); m.box(0.31, 0.31, 0.024, 0xffc21f, 0, 0.22, 0, 0, 0, TAU / 8); m.box(0.31, 0.31, 0.024, 0x2b6cb0, 0, -0.22, 0, 0, 0, TAU / 8); for (const s of [-1, 1]) m.add(G.SPHERE, 0x1f1a3d, s * 0.1, 0.07, -0.02, 0, 0, 0, 0.05, 0.08, 0.02); m.box(0.18, 0.025, 0.02, 0x1f1a3d, 0, -0.08, -0.02);
      for (let k = 0; k < 6; k++) { const x = sin(k * 1.1) * 0.12; m.box(0.015, 0.24, 0.015, 0xf4f1ea, x, -0.55 - k * 0.2, 0); m.box(0.16, 0.06, 0.02, [0xffc21f, 0x2f9e6e, 0xff6fa8][k % 3], x, -0.6 - k * 0.2, 0, 0, 0, 0.3); }
    },
    line(m) { m.box(0.012, 1, 0.012, 0xf4f1ea, 0, 0.5, 0); },   // one metre of string
    puddle(m) { for (const [x, z, r] of [[0, 0, 1.1], [0.45, 0.2, 0.7], [-0.4, -0.25, 0.75]]) m.add(G.CYL, 0x8fb7d6, x, 0.006, z, 0, 0, 0, r, 0.008, r * 0.8); },
    boombox(m) { m.box(0.62, 0.3, 0.18, 0x2a2e37, 0, 0.17, 0); for (const s of [-1, 1]) { m.add(G.CYL, 0xc9ced8, s * 0.2, 0.16, -0.092, TAU / 4, 0, 0, 0.2, 0.02, 0.2); m.add(G.CYL, 0x15171c, s * 0.2, 0.16, -0.1, TAU / 4, 0, 0, 0.14, 0.02, 0.14); } m.box(0.14, 0.09, 0.02, 0xff5c8a, 0, 0.2, -0.09); m.box(0.5, 0.025, 0.03, 0xc9ced8, 0, 0.4, 0); for (const s of [-1, 1]) m.box(0.025, 0.09, 0.03, 0xc9ced8, s * 0.24, 0.355, 0); },
  };
 
  const ERRANDS = [
    { pose: 'cText', secs: 9, prop: 'phone', w: 3 }, { pose: 'cCall', secs: 12, prop: 'phone', w: 2 }, { pose: 'cSelfie', secs: 8, prop: 'phone', w: 1.6 },
    { pose: 'cWatch', secs: 5, w: 1.2 }, { pose: 'cMap', secs: 9, prop: 'map', w: 1.2 }, { pose: 'cPoint', secs: 4, w: 0.8 }, { pose: 'cTie', secs: 6, w: 1.4 },
    { pose: 'cSip', secs: 12, prop: 'cup', w: 2 }, { pose: 'cYawn', secs: 3.4, w: 1 }, { pose: 'cSneeze', secs: 2.4, w: 0.7 }, { pose: 'cHips', secs: 6, w: 1 },
    { pose: 'cLaugh', secs: 4, w: 0.6 }, { pose: 'cGroove', secs: 6, w: 0.9 }, { pose: 'cHail', secs: 5, w: 0.7 },
    { pose: 'cLost', secs: 8, w: 1.1, say: ['Keys. Keys. Where are the keys?', 'They were in this pocket. Or the other pocket. Or the other coat.', 'Found them! They were in my hand.'] },
    { pose: 'cIce', secs: 12, prop: 'icecream', w: 1.3, say: ['Three scoops. I have no regrets.', 'It\'s melting faster than I can think!', 'Every day is an ice cream day if you believe in it.'] },
    { pose: 'cMagnify', secs: 9, prop: 'lens', w: 0.8, say: ['Aha. A crumb.', 'I\'m following an ant. He seems to know where he\'s going.', 'Hmm. Very interesting pavement, this.'] },
    { pose: 'cBinocs', secs: 9, prop: 'binocs', w: 0.6, say: ['There! A pigeon! Oh, wow, another one!', 'I\'m up to four hundred pigeons this month.'] },
    { pose: 'cYoyo', secs: 9, prop: 'yoyo', w: 0.7, say: ['Forty-one, forty-two... don\'t talk to me, I\'m on a record!', 'I bought it for my nephew. He is not getting it.'] },
    { pose: 'cFlower', secs: 8, prop: 'flower', w: 0.9, say: ['Somebody left this on my doorstep. Isn\'t that lovely?', 'Mmm. Smells like a Sunday.'] },
    { pose: 'cBow', secs: 5, w: 0.5, say: ['Thank you, thank you. You\'ve been a wonderful street.'] },
    { pose: 'cRobot', secs: 7, w: 0.5, say: ['Beep. Good afternoon. Beep.', 'My daughter taught me this. She regrets it.'] },
    { who: 'kid', pose: 'cReach', secs: 4, w: 0.7, say: ['I can nearly touch that cloud!'] }, { who: 'kid', pose: 'cYoyo', secs: 7, prop: 'yoyo', w: 0.9, say: ['Watch this! ...Okay, watch THIS!'] },
    { who: 'kid', pose: 'cIce', secs: 9, prop: 'icecream', w: 1, say: ['I had one already, but nobody asked.'] }, { who: 'kid', pose: 'cRobot', secs: 6, w: 0.8, say: ['BEEP BOOP. I AM A REAL CHILD.'] }, { who: 'kid', pose: 'cMagnify', secs: 8, prop: 'lens', w: 0.8, say: ['I found a worm. His name is Steve.'] },
    { who: 'kid', pose: 'cHop', secs: 4.5, w: 1 }, { who: 'kid', pose: 'cGroove', secs: 4.5, w: 1 }, { who: 'kid', pose: 'cTie', secs: 4.5, w: 1 }, { who: 'kid', pose: 'cLaugh', secs: 4.5, w: 1 },
    { who: 'jog', pose: 'cStretch', secs: 15, w: 1 },
  ];
  const BENCH = [
    { pose: 'cSitText', prop: 'phone', w: 3 }, { pose: 'cSitRead', prop: 'book', w: 1.3 }, { pose: 'cSitRead', prop: 'news', w: 1.2 }, { pose: 'cFeed', w: 1.7 }, { pose: 'cSit', w: 2.8 },
    { pose: 'cKnit', prop: 'knit', w: 1.2, say: ['It started as a scarf. Now it\'s eleven metres.', 'It\'s a jumper for a lamp post. They get cold, too.'] },
    { pose: 'cLunch', prop: 'sandwich', w: 1.6, say: ['Best sandwich in the city, and I made it.', 'The pigeon and I have an agreement about the crusts.'] },
    { pose: 'cDoze', w: 1, say: ['I\'m awake! I was resting my eyes.', 'Five more minutes, Mum.'] },
  ];
  const HABITS = [
    { id: null, w: 1.5 }, { id: 'stroll', w: 3.2 }, { id: 'text', prop: 'phone', w: 1.6 }, { id: 'call', prop: 'phone', w: 1.1 }, { id: 'coffee', prop: 'cup', w: 1.5 }, { id: 'music', w: 1 }, { id: 'bags', prop: 'bags', w: 1.2 },
    { id: 'icecream', prop: 'icecream', w: 1 }, { id: 'tray', prop: 'tray', w: 0.6 }, { id: 'reading', prop: 'book', w: 0.8 }, { id: 'parcels', prop: 'parcels', w: 0.9 }, { id: 'drums', w: 0.7 }, { id: 'hello', w: 0.9 }, { id: 'bouquet', prop: 'bouquet', w: 0.9 }, { id: 'baguette', prop: 'baguette', w: 0.9 }, { id: 'kerb', w: 0.5 },
    { who: 'kid', id: 'skip', w: 1.6 }, { who: 'kid', id: 'kerb', w: 1.3 }, { who: 'kid', id: 'balloon', prop: 'balloon', w: 1.3 }, { who: 'kid', id: 'icecream', prop: 'icecream', w: 0.8 }, { who: 'kid', id: 'drums', w: 0.5 },
    { who: 'kid', id: 'music', w: 1 }, { who: 'kid', id: 'stroll', w: 1 },
  ];

  // ------------------------------------------------------------------ scenes
  // name: { where: 'pave' (back half of a pavement, facing the street) | 'park' (grass), w, r (free room, m),
  //   who: [[side (m, right +), forward (m), pose, prop, type ('walk' | 'kid' | 'elder'),
  //          looks ('in' = at the first one, 'mid' = at the middle, 'out' = where the scene faces, or an angle), worn prop, outfit (cft-street-outfits.js)]],
  //   things: [[prop, side, forward, turn, colour]],   on the ground
  //   say: ['...'] (anybody in it, while you are near)   talk: [['first one', 'second one', 'first one'...]] (a conversation you overhear)
  //   fx: { e: emoji, every: seconds, y: height, side, fwd, up, spread }
  //   night: 'only' | 'no'   wet: 'only' (while it rains; the others wait for dry weather)
  //   lift: metres the first one stands higher   sync: 1 (everybody moves together)   juggle: 1   game: 'cThrow' | 'cKick' (a ball goes round)
  //   tick(s, dt, H) (your own movement: s.ps = the people, s.things = the things, H.spot(s, side, fwd) -> {x, y, z}) }
  const SCENES = {
    busker: { where: 'pave', w: 3, r: 1.7, things: [['kase', 0, 0.8]], who: [[0, 0, 'cGuitar', null, 'walk', 'out', 'guitar'], [-0.9, 2.3, 'cClap', null, 'walk', 'in'], [0.2, 2.6, 'cGroove', null, 'walk', 'in'], [1.2, 2.2, 'cListen', null, 'elder', 'in']] },
    juggler: { where: 'pave', w: 2, r: 1.7, juggle: 1, who: [[0, 0, 'cJuggle', null, 'walk', 'out'], [-0.8, 2.3, 'cClap', null, 'kid', 'in'], [0.6, 2.4, 'cClap', null, 'walk', 'in']] },
    painter: { where: 'pave', night: 'no', w: 2, r: 1.2, things: [['easel', 0, 0.85, Math.PI]], who: [[0, 0, 'cPaint', 'brush', 'walk', 'out', null, 'artist'], [0.9, -0.35, 'cFold', null, 'elder', 0.35]] },
    sweeper: { where: 'pave', w: 3, r: 0.8, who: [[0, 0, 'cSweep', 'broom', 'walk', 1.57]] },
    photo: { where: 'pave', w: 2, r: 1, who: [[0, 0, 'cPosing', null, 'walk', 1.57], [-2.3, 0, 'cPhoto', 'camera', 'walk', 'in']] },
    gossip: { where: 'pave', w: 3, r: 1, who: [[0, 0, 'cTalk', null, 'elder', 'out'], [-0.5, 0.8, 'cListen', null, 'walk', 'in'], [0.5, 0.8, 'cSip', 'cup', 'walk', 'in']] },
    tourists: { where: 'pave', w: 2, r: 1, who: [[0, 0, 'cMap', 'map', 'walk', 'out'], [0.7, 0.1, 'cPoint', null, 'walk', 0.3]] },
    chalk: { where: 'pave', night: 'no', w: 2, r: 1, things: [['chalk', 0, 0.4, 1.57]], who: [[0.75, 0, 'cChalk', null, 'kid', 'out'], [-1.6, 0.4, 'cHop', null, 'kid', 1.57]] },
    taichi: { where: 'park', w: 3, r: 2.6, sync: 1, who: [[0, 0, 'cChi', null, 'elder', Math.PI], [-1.6, -1.8, 'cChi', null, 'elder', Math.PI], [0, -1.9, 'cChi', null, 'walk', Math.PI], [1.6, -1.8, 'cChi', null, 'walk', Math.PI]] },
    yoga: { where: 'park', w: 2, r: 2.4, sync: 1, things: [['mat', -1.3, 0], ['mat', 0, 0.2], ['mat', 1.3, 0]], who: [[0, 0.2, 'cYoga', null, 'walk', 'out'], [-1.3, 0, 'cYoga', null, 'walk', 'out'], [1.3, 0, 'cYoga', null, 'walk', 'out']] },
    picnic: { where: 'park', w: 3, r: 2, things: [['blanket', 0, 0], ['basket', 0, 0]], who: [[0, -0.95, 'cGround', null, 'walk', 'mid'], [-0.95, 0.2, 'cGround', null, 'walk', 'mid'], [0.9, 0.45, 'cGround', null, 'kid', 'mid']] },
    toss: { where: 'park', w: 3, r: 3, game: 'cThrow', who: [[-2.6, 0, 'cCatch', null, 'walk', 'mid'], [2.6, 0, 'cCatch', null, 'walk', 'mid']] },
    football: { where: 'park', w: 3, r: 3, game: 'cKick', who: [[-2.2, -1.2, 'cCatch', null, 'kid', 'mid'], [2.2, -1.2, 'cCatch', null, 'kid', 'mid'], [0, 2.3, 'cCatch', null, 'kid', 'mid']] },
    reader: { where: 'park', w: 2, r: 1, who: [[0, 0, 'cGroundRead', 'book', 'walk', 'out']] },
    garden: { where: 'park', w: 2, r: 1, who: [[0, 0, 'cWater', 'can', 'elder', 'out', null, 'gardener']] },
      // ---- 2026-12-29
    bubbles: { where: 'pave', w: 2.5, r: 1.6, who: [[0, 0, 'cBubble', 'wand', 'walk', 'out'], [-0.8, 1.7, 'cReach', null, 'kid', 'in'], [0.9, 1.8, 'cReach', null, 'kid', 'in']], fx: { e: '🫧', every: 0.35, y: 1.65, fwd: 0.6, up: 1.2, spread: 1.4, grav: -0.4, life: 2.6 },
      say: ['That one\'s as big as my head!', 'Make a square one! Make a square one!', [0, 'The trick is to breathe out like you\'re not in a hurry.'], [0, 'I\'m a serious bubble professional.'], 'I ate one! It tastes like Tuesday.'] },
    statue: { where: 'pave', w: 2, r: 1.3, night: 'no', things: [['plinth', 0, 0]], who: [[0, 0, 'cFrozen', null, 'walk', 'out'], [-0.6, 1.8, 'cFold', null, 'walk', 'in'], [0.7, 1.9, 'cSelfie', 'phone', 'walk', 'in']], lift: 0.42,
      say: [[1, 'I think it blinked.'], [1, 'Is that a real person? Those are very real knees.'], [2, 'I\'ve been standing here ten minutes. I have so much respect.'], [0, 'Psst. Is my nose straight?']] },
    mime: { where: 'pave', w: 2, r: 1.6, who: [[0, 0, 'cMime', null, 'walk', 'out', null, 'mime'], [-0.8, 2.2, 'cClap', null, 'walk', 'in'], [0.8, 2.3, 'cLaugh', null, 'kid', 'in']],
      say: [[1, 'That one\'s really stuck in there!'], [1, 'Try the door! There\'s always a door!'], [2, 'Can I go in the box, too?']] },
    duel: { where: 'pave', w: 2, r: 1.6, things: [], who: [[-0.72, 0, 'cFence', 'baguette', 'walk', -1.57], [0.72, 0, 'cFence', 'baguette', 'walk', 1.57], [0.1, 2.2, 'cClap', null, 'walk', 'mid']],
      talk: [['You\'ve insulted my grandmother\'s sourdough!', 'I said it was chewy. Chewy is a compliment!', 'En garde!', 'You\'re getting crumbs on my good shoes.'], ['Give up! Mine is fresher!', 'Mine is from yesterday. It\'s HARDER.', 'That\'s cheating!', 'That\'s baking.'], ['Winner keeps both?', 'Winner makes soup.', 'Oh, good, I love your soup.']] },
    lemonade: { where: 'pave', w: 2.5, r: 1.5, night: 'no', things: [['lemons', 0, 0.55]], who: [[0, 0, 'cOffer', 'cup', 'kid', 'out'], [0.75, -0.1, 'cReach', null, 'kid', 'out']],
      say: [[0, 'Lemonade! It\'s only a bit sour!'], [0, 'One cup is one dollar. Two cups is also one dollar. I haven\'t learned two yet.'], [1, 'We are saving up for a horse!'], [0, 'No lemons were sad while making this.'], [1, 'Special offer! Buy one, say thank you!']] },
    hoops: { where: 'pave', w: 2, r: 1.4, who: [[-0.6, 0, 'cHoop', null, 'walk', 'out', 'hoop'], [0.75, 0.1, 'cHoop', null, 'kid', 'out', 'hoop'], [0.1, 2.2, 'cClap', null, 'elder', 'mid']],
      say: [[2, 'I held the street record in 1968!'], [0, 'Don\'t make me laugh, I\'ll drop it!'], [1, 'I\'m a planet!'], [0, 'Four hundred and six! Four hundred and seven!']] },
    rope: { where: 'pave', w: 2, r: 1.5, night: 'no', who: [[-0.7, 0, 'cRope', null, 'kid', 'out', 'rope'], [0.7, 0, 'cRope', null, 'kid', 'out', 'rope'], [0, 2.1, 'cClap', null, 'walk', 'mid']],
      say: [[0, 'Apple, pear, plum and cherry! How many shoes has Uncle Jerry?'], [1, 'One! Two! Three! Seventeen!'], [0, 'I\'m not even tired. Are you tired? I\'m not tired.']] },
    choir: { where: 'pave', w: 2, r: 1.8, who: [[0, 0.85, 'cConduct', 'baton', 'elder', Math.PI, null, 'bandleader'], [-0.85, -0.1, 'cSing', null, 'walk', 'in'], [0, -0.25, 'cSing', null, 'elder', 'in'], [0.85, -0.1, 'cSing', null, 'walk', 'in']], fx: { e: '🎵', every: 0.8, y: 1.9, fwd: 0, up: 1.6, spread: 1.6, grav: -0.3, life: 1.8 },
      say: [[0, 'Lovely! Now once more, and everybody the same song.'], [1, 'La, la, laaa! Sorry, that was my phone.'], [2, 'I only know the humming part, but I know it very well.'], [0, 'From the top! With feeling! Not that feeling!']] },
    magic: { where: 'pave', w: 2, r: 1.6, things: [['table', 0, 0.75], ['tophat', 0, 0.75], ['rabbit', 0, 0.75, Math.PI]], who: [[0, 0, 'cMagic', 'baton', 'walk', 'out', null, 'magician'], [-0.8, 2.3, 'cReach', null, 'kid', 'in'], [0.7, 2.3, 'cClap', null, 'walk', 'in']],
      say: [[0, 'Is THIS your rabbit?'], [0, 'And now I make this street disappear! ...Everybody close your eyes.'], [1, 'Do it again! Do the bunny!'], [2, 'I\'ve seen this six times. I still don\'t know where the carrots go.']],
      tick(s) { const r = s.things[2], h = s.things[1]; if (!r || !h) return; const k = beat(s.t, 6, 1.6, 2, 3.8, 4.3); r.position.y = h.position.y - 0.32 + k * 0.32; r.visible = k > 0.04; r.rotation.y = s.yaw + sin(s.t * 3) * 0.4; if (k > 0.5 && !s.up) { s.up = 1; const q = s.things[1].position; K.burst(q.x, q.y + 1.3, q.z, '✨', 6, { spread: 1.6, up: 2.4, size: 0.4 }); } if (k < 0.1) s.up = 0; } },
    detective: { where: 'pave', w: 1.8, r: 1.1, who: [[0, 0, 'cMagnify', 'lens', 'walk', 1.2, null, 'sleuth'], [1.3, 0.1, 'cListen', null, 'walk', 'in']],
      talk: [['Footprints. Size forty-three.', 'Those are yours, boss.', 'So I was here before! It all fits.'], ['The biscuit went missing at three o\'clock.', 'You ate it at three o\'clock.', 'The plot thickens.'], ['Nobody leaves this street.', 'I\'ve got a dentist appointment, though.', 'Nobody leaves this street except you.']] },
    tango: { where: 'pave', w: 2, r: 1.7, sync: 1, things: [['boombox', -1.5, -0.1]], who: [[0, 0.3, 'cTango', null, 'walk', Math.PI], [0, -0.3, 'cTango', null, 'walk', 'out']], fx: { e: '🎶', every: 1.4, y: 0.6, side: -1.5, up: 2, spread: 0.5, grav: -0.3, life: 1.6 },
      talk: [['You\'re leading.', 'Somebody has to.', 'I like it when you lead.'], ['Left, left, turn...', 'That was my foot.', 'It\'s a very elegant foot.'], ['People are looking.', 'Then dip me!']],
      tick(s, dt, H) { const a = s.t * 0.55; s.ps.forEach((p, i) => { if (!p.act || p.hold > 0) return; const b = a + i * Math.PI, q = H.spot(s, sin(b) * 0.3, cos(b) * 0.3); p.act.x = q.x; p.act.z = q.z; p.act.yaw = s.yaw - b + Math.PI; }); } },
    puddles: { where: 'pave', w: 5, r: 1.5, wet: 'only', things: [['puddle', 0, 0]], who: [[-0.35, 0, 'cSplash', null, 'kid', 'mid'], [0.5, 0.2, 'cSplash', null, 'kid', 'mid'], [1.6, 0.1, 'cHips', null, 'walk', 'mid']], fx: { e: '💦', every: 0.75, y: 0.15, up: 3, spread: 1.6, life: 0.6 },
      say: [[0, 'It\'s the deepest one in the WORLD!'], [1, 'My socks are swimming!'], [2, 'Those were clean this morning. Oh, move over, I\'m coming in.'], [0, 'I\'m a whale!']] },
    danceoff: { where: 'pave', w: 2, r: 1.7, things: [['boombox', 0, -0.35]], who: [[-0.8, 0.2, 'cRobot', null, 'walk', 'out'], [0.8, 0.2, 'cGroove', null, 'walk', 'out'], [0, 2.3, 'cClap', null, 'kid', 'mid']], fx: { e: '🎶', every: 0.9, y: 0.6, fwd: -0.3, up: 2, spread: 1, grav: -0.3, life: 1.6 },
      say: [[0, 'Beep! I win. Beep!'], [1, 'My hips are writing a poem!'], [2, 'Ten points for the robot! Ten points for the noodle!'], [1, 'This is my ONLY move, and it\'s enough.']] },
    rocksweep: { where: 'pave', w: 1.6, r: 1, who: [[0, 0, 'cRock', 'broom', 'walk', 'out']], fx: { e: '🎸', every: 2.4, y: 1.7, up: 2.4, spread: 1, life: 1.1 },
      say: ['THANK YOU, PAVEMENT! YOU\'VE BEEN AMAZING!', 'This next one is called "Leaves in the Gutter".', 'Nobody told my boss about the solo, please.'] },
    kite: { where: 'park', w: 2.5, r: 1.6, night: 'no', things: [['kite', 0, 5], ['line', 0, 0]], who: [[0, 0, 'cKite', null, 'kid', 'out'], [-0.9, -0.3, 'cPoint', null, 'walk', 0.2]],
      say: [[0, 'He wants to go higher! His name is Gerald!'], [1, 'Let out the string! More string! That\'s all the string!'], [0, 'If I hold on tight, will I fly, too?']],
      tick(s, dt, H) { const k = s.things[0], l = s.things[1], p = s.ps[0]; if (!k || !l) return; const q = H.spot(s, sin(s.t * 0.5) * 2.6, 5 + cos(s.t * 0.37)), h = H.hand(p) || H.spot(s, 0, 0.2); k.position.set(q.x, q.y + 6.4 + sin(s.t * 0.9) * 0.7, q.z); k.rotation.set(0.35, s.yaw, sin(s.t * 1.4) * 0.35); H.tie(l, h, k.position); l.visible = !!p; } },
    birds: { where: 'park', w: 2, r: 1.3, night: 'no', who: [[-0.5, 0, 'cBinocs', 'binocs', 'elder', 'out'], [0.6, 0.1, 'cBinocs', 'binocs', 'walk', 'out', null, 'explorer']],
      talk: [['Is that a hawk?', 'That\'s a plastic bag.', 'Magnificent, though.'], ['Shh. He\'s building a nest.', 'He\'s got somebody\'s glove!', 'It\'s a nest with a glove room.'], ['Two sparrows, one starling.', 'I\'ve got a man on a roof.', 'What colour?', 'Sort of orange.']] },
    hideseek: { where: 'park', w: 2, r: 2.4, night: 'no', who: [[0, 1.6, 'cCount', null, 'kid', 'out'], [-1.6, -0.8, 'cPeek', null, 'kid', 'mid'], [1.5, -1.2, 'cPeek', null, 'kid', 'mid']],
      say: [[0, 'Eight, nine, eleventy, ten! Ready or not!'], [1, 'Shhh! I\'m a bush!'], [2, 'If I can\'t see him, he can\'t see me.'], [0, 'I\'m not peeking! I\'m checking!']] },
    stars: { where: 'park', w: 6, r: 1.4, night: 'only', things: [['scope', 0, 0.55]], who: [[0, 0, 'cScope', null, 'elder', 'out', null, 'wizard'], [-0.9, 0.1, 'cPoint', null, 'kid', 0.2]],
      talk: [['I can see the rings of Saturn!', 'I can see a man eating toast.', 'You\'ve bumped it again.'], ['How far is that one?', 'So far that its light left before you were born.', 'It must be tired.'], ['Make a wish.', 'I wished for another star.', 'Good news, there are plenty.']] },
  };

  return { poses: P, low: LOW, looks: LOOKS, props: MAKE, errands: ERRANDS, bench: BENCH, habits: HABITS, scenes: SCENES };
};
})();
