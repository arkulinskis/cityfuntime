/* City Fun Time: what people in the street are doing (2026-12-27). The user: "give more life and body movements to
   pedestrians. they need to be doing things around the city."
   Passers-by used to walk, stop and look ahead. Now:
     habits    what a walker does while walking: scrolls a phone, takes a call, sips a coffee, nods to music, swings a bag,
               looks around, glances at you; umbrellas or a hand over the head in the rain
     errands   short stops: sits on a bench, looks into a shop window, selfie, map, lace, watch, stretch, yawn, laugh...
     meetings  two people who pass each other stop: a wave, a handshake, a hug or a high five, a chat, goodbye
     friends   pairs (or a grown-up with a child) who walk side by side
     scenes    small groups that stay in one place: busker, juggler, painter, sweeper, photo, gossip, chalk on the pavement;
               in parks tai chi, yoga, a picnic, a game of catch, kids with a ball, a reader, someone watering flowers
   Nobody here ever notices a figment or a broken building (the healing story).
   const C = CFTCrowd.create(ctx)   made by cft-world.js (createWorld), ctx = the few world functions it needs
   C.before(p, dt)  true = this person is busy, the normal walk is skipped   C.after(p, dt)  arms and head while walking
   C.spawned(p)     a new walker gets a habit, maybe a friend                C.tick(dt)      meetings and scenes
   C.poses          name -> function(u, t, J)  (W.animate calls them; joints are at rest when they start)
   Numbers: D.TUNE.crowd. */
(function () {
'use strict';
const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, max = Math.max, min = Math.min, abs = Math.abs;
const rand = (a, b) => a + Math.random() * (b - a), pick = l => l[Math.random() * l.length | 0];
const ease = (a, b, x) => { x = max(0, min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
// 0 -> 1 -> 0 inside a cycle of `len` seconds: up between a and b, down between c and d
const beat = (t, len, a, b, c, d) => { const x = t % len; return ease(a, b, x) * (1 - ease(c, d, x)); };
const ON_FOOT = { walk: 1, elder: 1, kid: 1, jog: 1 };

function create(ctx) {
  const { THREE, W, life, player, scene, mk, MAT, G, standAt, heightAt, onStreet, paveAt, roadAt, segPoint, angDiff, spawn, walkSpot, kindAt } = ctx;
  const ik = (u, x, y, fwd, w, step) => { u.ikA = [x, y, fwd, w, step]; };   // solved once the pose is complete (it needs the body's final lean)
  const T = Object.assign({ errand: 0.035, meet: 0.5, friends: 0.14, scenes: 5, sceneEvery: 2.2 }, ctx.tune || {});
  const ARM = 0.11;

  // ------------------------------------------------------------------ body language
  // J: the joint rotations {L, R (hips), KL, KR, AL, AR, EL, ER, B (body), H (head)}; right arm out = +z, left arm out = -z.
  // stand(): weight on one leg, breathing; the feet stay where they are (ik).
  function stand(u, t, J, o) {
    o = o || {};
    const sh = sin(t * 0.45 + u.seed) * 0.022, br = sin(t * 1.6 + u.seed);
    ik(u, sh, -(o.down || 0.012) - abs(sh) * 0.25, o.fwd || 0, o.w || 0.1, o.step || 0);
    J.B.z = -sh * 0.9; J.H.z += sh * 0.6; J.AL.z = -ARM - br * 0.008; J.AR.z = ARM + br * 0.008; J.EL.x = J.ER.x = 0.16;
  }
  // bend forward from the hips by a (radians), feet planted, knees a little soft
  function bow(u, a, J, o) { J.B.x = -a; ik(u, 0, -(o && o.down || 0.02) - a * 0.03, a * 0.12, (o && o.w) || 0.11, (o && o.step) || 0); }
  function level(u, extra) { if (u.held) u.held.rotation.set(-(u.armR.rotation.x + u.elbowR.rotation.x) - u.body.rotation.x + (extra || 0), 0, 0); }
  const sitLegs = (J, t, k) => { J.L.x = 1.6; J.R.x = 1.6; J.KL.x = -1.55 + sin(t * 0.7) * 0.05; J.KR.x = -1.5; J.L.z = -0.07; J.R.z = 0.07; if (k) { J.R.x = 1.78; J.R.z = -0.2; J.KR.x = -1.25 + sin(t * 1.7) * 0.1; } };
  const sit = (u, t, J, cross) => { u.body.position.y = -0.45; sitLegs(J, t, cross); J.AL.x = 0.4; J.EL.x = 0.55; J.AR.x = 0.4; J.ER.x = 0.55; J.B.x = 0.05; J.H.y = sin(t * 0.31 + u.seed) * 0.5; };

  const P = {
    cText(u, t, J) { stand(u, t, J); J.AR.x = 0.72; J.AR.z = -0.12; J.ER.x = 1.35 + sin(t * 9) * 0.015; J.H.x = -0.42; J.AL.x = 0.1; const l = beat(t, 11, 7, 7.6, 9.4, 10); J.H.x += l * 0.45; J.H.y = l * 0.5; level(u, -0.5); },
    cCall(u, t, J) {
      stand(u, t, J); J.AR.x = 1.05; J.AR.z = 0.5; J.ER.x = 2.4; J.H.z = 0.12; J.H.y = sin(t * 0.6) * 0.2; const g = 0.5 + 0.5 * sin(t * 0.8 + u.seed);
      J.AL.x = 0.2 + g * 0.6 + sin(t * 3.1) * 0.12 * g; J.EL.x = 0.5 + g * 0.9 + sin(t * 3.7) * 0.18 * g; J.AL.z = -0.15 - g * 0.2; J.B.y = sin(t * 0.37) * 0.22; J.H.x = sin(t * 2.3) * 0.06 * g;
    },
    cSip(u, t, J) { stand(u, t, J); const s = beat(t, 6.5, 2.4, 3.2, 4.4, 5.1); J.AR.x = 0.35 + s * 0.6; J.AR.z = 0.05; J.ER.x = 1.2 + s * 0.98; J.H.x = s * 0.12; J.H.y = (1 - s) * sin(t * 0.5 + u.seed) * 0.4; level(u, s * 0.55); },
    cSelfie(u, t, J) {
      stand(u, t, J, { step: 0.05 }); J.AR.x = 1.62 + sin(t * 0.9) * 0.05; J.AR.z = 0.28; J.ER.x = 0.3; const k = Math.floor(t / 2.6) % 3;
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
      const k = Math.floor(t / 5) % 3, x = t % 5, s = ease(0, 1, x) * (1 - ease(4.2, 5, x));
      if (k === 0) { const d = Math.floor(t / 15) % 2 ? 1 : -1; stand(u, t, J, { w: 0.15 }); J.B.z = d * 0.32 * s; J.AL.x = J.AR.x = 2.85 * s; J.AL.z = -0.12 + 0.2 * s; J.AR.z = 0.12 - 0.2 * s; J.EL.x = J.ER.x = 0.3; }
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
    cClap(u, t, J) { stand(u, t, J); const c = abs(sin(t * 5.5 + u.seed)); J.AL.x = J.AR.x = 0.95; J.EL.x = J.ER.x = 1.1; J.AL.z = 0.26 - c * 0.26; J.AR.z = -0.26 + c * 0.26; J.H.z = sin(t * 1.4) * 0.1; J.H.x = 0.04; },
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
    cPosing(u, t, J) { const k = Math.floor(t / 2.4) % 4, m = P[['cHips', 'cSelfie', 'cGroove', 'cFold'][k]]; m(u, t, J); if (k === 1) { J.AR.x = 2.75; J.AR.z = 0.35; } J.H.y = 0; J.H.x = 0.05; },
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
  };
  const LOWP = {}; for (const k of ['cSit', 'cSitText', 'cSitRead', 'cSitTalk', 'cFeed', 'cGround', 'cGroundRead']) LOWP[k] = true;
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
  };
  function to(r, x, y, z, k) { r.x += (x - r.x) * k; r.y += (y - r.y) * k; r.z += (z - r.z) * k; }
  const joints = u => u.cJ || (u.cJ = { L: u.legL.rotation, R: u.legR.rotation, KL: u.kneeL.rotation, KR: u.kneeR.rotation, AL: u.armL.rotation, AR: u.armR.rotation, EL: u.elbowL.rotation, ER: u.elbowR.rotation, B: u.body.rotation, H: u.head.rotation });
  function clock(u, dt) { if (u.seed == null) { u.seed = Math.random(); u.ct = Math.random() * 20; } return (u.ct += dt); }

  // ------------------------------------------------------------------ things people hold or stand next to
  const geos = {};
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
  };
  function thing(kind, col) {
    const key = kind + (col || ''); let g = geos[key];
    if (!g) { const m = mk(); MAKE[kind](m, col); g = geos[key] = W.keepGeo(m.build()); }
    const o = new THREE.Mesh(g, MAT.vc); o.castShadow = !ctx.LOW; return W.handPiece(o, 'h_c_' + kind, col);   // the modelled one (tools/models_hand.py) as soon as it is in
  }
  function hold(p, kind, col) {
    const u = p.fig.userData; if (u.heldK === (kind || null)) return;
    if (u.held) { u.held.parent && u.held.parent.remove(u.held); u.held = null; }
    u.heldK = kind || null;
    if (kind && u.handR) { u.held = thing(kind, col); u.handR.add(u.held); }
  }
  function wear(p, kind) { const u = p.fig.userData; if (u.worn) { u.body.remove(u.worn); u.worn = null; } if (kind) { u.worn = thing(kind); u.worn.position.set(0.02, 1.06, -0.2); u.body.add(u.worn); } }

  // ------------------------------------------------------------------ errands: [pose, seconds, what they hold, who]
  const ERRANDS = [
    ['cText', 9, 'phone', 3], ['cCall', 12, 'phone', 2], ['cSelfie', 8, 'phone', 1.6], ['cWatch', 5, null, 1.2], ['cMap', 9, 'map', 1.2], ['cPoint', 4, null, 0.8], ['cTie', 6, null, 1.4], ['cSip', 12, 'cup', 2],
    ['cYawn', 3.4, null, 1], ['cSneeze', 2.4, null, 0.7], ['cHips', 6, null, 1], ['cLaugh', 4, null, 0.6], ['cGroove', 6, null, 0.9], ['cHail', 5, null, 0.7],
  ];
  const draw = (l, w) => { let n = 0; for (const e of l) n += w(e); n *= Math.random(); for (const e of l) if ((n -= w(e)) <= 0) return e; return l[0]; };
  const pos = p => p.obj.position, dist = (a, b) => Math.hypot(pos(a).x - pos(b).x, pos(a).z - pos(b).z);
  const free = p => !p.ctl && !(p.hold > 0) && !p.act && !p.mate && !p.lead && ON_FOOT[p.type] && p.obj.parent;
  function drop(p) { if (!p.act) return; const a = p.act; p.act = null; hold(p, a.keep || null, a.keepCol); wear(p, null); }

  // x, z = where it happens, yaw = which way they look there
  function start(p, o) { hold(p, null); p.act = Object.assign({ st: 'go', t: 0, x: pos(p).x, z: pos(p).z, yaw: p.obj.rotation.y, secs: 6, keep: p.habitProp, keepCol: p.habitCol }, o); }
  function errand(p) {
    const o = pos(p), r = Math.random();
    if (p.type === 'jog') return start(p, { pose: 'cStretch', secs: 15 });
    if (p.type === 'kid') return start(p, { pose: pick(['cHop', 'cGroove', 'cTie', 'cLaugh']), secs: rand(3, 6) });
    if (p.dog && r < 0.5) { p.act = null; const d = p.dog.position; return start(p, { pose: 'cPet', secs: 6, yaw: Math.atan2(-(d.x - o.x), -(d.z - o.z)) }); }
    if (r < 0.45) {   // a bench close by with a free seat
      const b = W.nearestKind(o.x, o.z, 14, 'bench'), L = b && b.s.props && b.s.props.bench;
      if (L) {
        const yaw = L[b.i * 3 + 2], sd = [0.42, -0.42].find(k => !life.peds.some(q => q.act && q.act.seat === b.key + k));
        const next = sd && life.peds.find(q => q.act && q.act.seat === b.key + -sd);
        if (sd && !onStreet(o.x, o.z)) {
          const x = b.x + cos(yaw) * sd, z = b.z - sin(yaw) * sd, k = Math.random();
          const [pose, prop] = next && k < 0.5 ? ['cSitTalk', null] : k < 0.3 ? ['cSitText', 'phone'] : k < 0.55 ? ['cSitRead', pick(['book', 'news'])] : k < 0.72 ? ['cFeed', null] : ['cSit', null];
          return start(p, { pose, prop, x, z, yaw, seat: b.key + sd, up: 0.15, fx: x - sin(yaw) * 0.55, fz: z - cos(yaw) * 0.55, secs: rand(18, 45) });
        }
      }
    }
    if (r < 0.75) {   // a shop window or a wall within a few steps: look into it
      for (const d of [2, 3, 4]) for (const s of [1, -1]) {
        const y = p.obj.rotation.y, nx = cos(y) * s, nz = -sin(y) * s, x = o.x + nx * d, z = o.z + nz * d;
        if (!heightAt(x, z)) continue;
        const tx = o.x + nx * (d - 1.3), tz = o.z + nz * (d - 1.3);
        if (!heightAt(tx, tz) && !onStreet(tx, tz)) return start(p, { pose: Math.random() < 0.75 ? 'cShop' : 'cPoint', x: tx, z: tz, yaw: Math.atan2(-nx, -nz), secs: rand(7, 15) });
      }
    }
    const e = draw(ERRANDS, q => q[3]), away = Math.random() < 0.6 ? (Math.random() < 0.5 ? 1.2 : -1.2) : 0;
    start(p, { pose: e[0], secs: e[1] * rand(0.8, 1.3), prop: e[2], yaw: p.obj.rotation.y + away });
  }
  const turn = (p, yaw, dt, k) => { p.obj.rotation.y += angDiff(yaw, p.obj.rotation.y) * min(1, dt * (k || 6)); };
  // a few steps straight to (x, z); true when there
  function stepTo(p, x, z, dt) {
    const o = pos(p), dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), v = p.type === 'elder' ? 0.8 : 1.35;
    if (d < 0.06) return true;
    const s = min(d, v * dt); o.x += dx / d * s; o.z += dz / d * s; o.y += (standAt(o.x, o.z) - o.y) * min(1, dt * 12);
    turn(p, Math.atan2(-dx, -dz), dt, 9); W.animate(p.fig, v, dt); if (p.dog) W.animate(p.dog, 0, dt);
    return d <= s + 0.03;
  }
  function before(p, dt) {
    const a = p.act;
    if (p.lead) return follow(p, dt);
    if (!a) { if (p.type !== 'bike' && p.type !== 'skate' && !p.mate && Math.random() < dt * T.errand && free(p) && Math.hypot(pos(p).x - player.pos.x, pos(p).z - player.pos.z) < 70) errand(p); return !!p.act; }
    a.t += dt;
    const o = pos(p);
    if (a.st === 'go') {
      const there = stepTo(p, a.fx == null ? a.x : a.fx, a.fz == null ? a.z : a.fz, dt);
      if (!there && a.t < 8) return true;
      if (!there) { a.st = 'back'; a.t = 0; return true; }
      a.st = 'do'; a.t = 0; p.fig.userData.ct = 0; hold(p, a.prop, a.col); if (a.wear) wear(p, a.wear);
    }
    if (a.st === 'do') {
      const k = min(1, dt * 7); turn(p, a.yaw, dt, 7);
      o.x += (a.x - o.x) * k; o.z += (a.z - o.z) * k; o.y += (standAt(a.fx == null ? o.x : a.fx, a.fz == null ? o.z : a.fz) + (a.up || 0) - o.y) * k;
      W.animate(p.fig, 0, dt, a.pose); if (p.dog) W.animate(p.dog, 0, dt);
      if (a.t < a.secs || a.post) return true;
      if (a.next) { const n = a.next.shift(); if (n) { Object.assign(a, { prop: null }, n, { t: 0 }); p.fig.userData.ct = 0; hold(p, a.prop, a.col); return true; } }
      a.st = 'back'; a.t = 0; hold(p, null); wear(p, null);
    }
    const q = segPoint(p.a);
    if (a.t < 9 && !heightAt(q.x, q.z) && !stepTo(p, q.x, q.z, dt)) return true;
    drop(p); return false;
  }
  // two abreast: the friend walks beside the one who leads
  function follow(p, dt) {
    const l = p.lead;
    if (l.ctl || !l.obj.parent || !life.peds.includes(l)) { p.lead = null; l.mate = null; const a = W.agentOn(pos(p).x, pos(p).z, false); if (a) { a.off = p.a.off; p.a = a; } return false; }
    const y = l.obj.rotation.y, s = p.beside, o = pos(p), x = pos(l).x + cos(y) * s + sin(y) * 0.12, z = pos(l).z - sin(y) * s + cos(y) * 0.12, d = Math.hypot(x - o.x, z - o.z), still = l.pause > 0 || l.hold > 0;
    const k = d > 6 ? 1 : min(1, dt * 5); o.x += (x - o.x) * k; o.z += (z - o.z) * k; o.y = standAt(o.x, o.z);
    if (still && d < 0.5) { turn(p, y + (s > 0 ? 1.2 : -1.2), dt); W.animate(p.fig, 0, dt, p.type === 'kid' ? 'cHop' : 'cTalk'); } else { turn(p, y, dt); W.animate(p.fig, l.speed, dt); after(p, dt); }
    return true;
  }
  function after(p, dt) {
    const u = p.fig.userData; if (!u.head || u.kind !== 'person') return;
    const d = Math.hypot(pos(p).x - player.pos.x, pos(p).z - player.pos.z); if (d > 55) return;
    const t = clock(u, dt), J = joints(u), wet = W.raining ? W.raining() : 0;
    let look = p.lead || p.mate ? 'friend' : p.habit;
    if (wet > 0.3 && (p.type === 'walk' || p.type === 'elder')) { look = p.brolly ? 'brolly' : 'duck'; if (u.heldK !== (p.brolly ? 'brolly' : null)) hold(p, p.brolly ? 'brolly' : null, p.brolly); }
    else if (u.heldK !== (p.habitProp || null)) hold(p, p.habitProp, p.habitCol);
    if (p.lookNow !== look) { p.lookNow = look; p.lookK = 0; }
    p.lookK = min(1, (p.lookK || 0) + dt * 2.5);
    if (look && LOOKS[look]) LOOKS[look](u, t, J, p.lookK, p);
    // everybody walks a little differently
    J.B.z += sin(u.phase || 0) * 0.02 * p.sway; J.H.z -= sin(u.phase || 0) * 0.012 * p.sway;
    // a glance at you when you pass (never at anything strange)
    let g = 0;
    if (d < 5 && look !== 'text') { const y = angDiff(Math.atan2(-(player.pos.x - pos(p).x), -(player.pos.z - pos(p).z)), p.obj.rotation.y); if (abs(y) < 1.5) g = max(-0.9, min(0.9, y)); }
    p.gl = (p.gl || 0) + (g - (p.gl || 0)) * min(1, dt * 4); if (abs(p.gl) > 0.02) J.H.y += (p.gl - J.H.y) * min(1, abs(p.gl) * 4);
  }
  const HABITS = [[null, 0, 1.5], ['stroll', null, 3.2], ['text', 'phone', 1.6], ['call', 'phone', 1.1], ['coffee', 'cup', 1.5], ['music', null, 1], ['bags', 'bags', 1.2]];
  const BROLLY = [0xe8453c, 0x2b6cb0, 0x2a2e37, 0xffc21f, 0x7b52c7, 0x2f9e6e];
  function spawned(p) {
    p.sway = rand(0.3, 2.2); p.brolly = Math.random() < 0.6 ? pick(BROLLY) : 0;
    if (p.type === 'walk' || p.type === 'elder') { const h = draw(HABITS, q => q[2]); p.habit = p.type === 'elder' ? 'stroll' : h[0]; p.habitProp = p.type === 'elder' || (p.look.bag && h[1] === 'bags') ? null : h[1]; }
    else if (p.type === 'kid') p.habit = pick(['music', 'stroll']);
    if (p.type === 'walk' && !p.dog && Math.random() < T.friends) {
      const kid = Math.random() < 0.35, m = spawn(0, { type: kid ? 'kid' : 'walk', x: pos(p).x, z: pos(p).z });
      if (!m) return;
      p.habit = p.habitProp = null; m.habit = m.habitProp = null; m.dog = m.dog || null; p.pause = 0;
      m.a = Object.assign({}, p.a); m.lead = p; p.mate = m; p.speed = min(p.speed, kid ? 1.15 : 1.4); m.beside = (Math.random() < 0.5 ? 1 : -1) * 0.62;
      p.turn = 0; m.turn = 1; p.look2 = -Math.sign(m.beside); m.look2 = Math.sign(m.beside);
    }
  }

  // ------------------------------------------------------------------ meetings: two who pass each other stop for a chat
  function meet() {
    const L = life.peds.filter(p => free(p) && p.type !== 'jog' && !(p.met > life.t) && Math.hypot(pos(p).x - player.pos.x, pos(p).z - player.pos.z) < 60);
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j], d = dist(a, b); if (d > 3.4 || d < 0.4 || (a.type === 'kid') !== (b.type === 'kid') || Math.random() > T.meet) continue;
      const A = pos(a), B = pos(b), ux = (B.x - A.x) / d, uz = (B.z - A.z) / d, mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2;
      if (heightAt(mx, mz) || onStreet(mx, mz)) continue;
      const kid = a.type === 'kid', hi = kid ? ['cFive', 1.6, 0.42] : pick([['wave', 1.8, 0.55], ['cShake', 2.2, 0.36], ['cHug', 2.6, 0.24], ['cFive', 1.6, 0.42]]), far = hi[2], n = 1 + (Math.random() * 3 | 0);
      const say = [], hear = []; for (let k = 0; k < n; k++) { const s = rand(3.5, 6.5), l = Math.random() < 0.3; say.push({ pose: k % 2 ? 'cListen' : 'cTalk', secs: s }); hear.push({ pose: k % 2 ? 'cTalk' : pick(['cListen', 'cFold']), secs: s }); if (l) { say.push({ pose: 'cLaugh', secs: 2.4 }); hear.push({ pose: 'cLaugh', secs: 2.4 }); } }
      say.push({ pose: 'wave', secs: 1.5 }); hear.push({ pose: 'wave', secs: 1.5 });
      start(a, { pose: hi[0], secs: hi[1], next: say, x: mx - ux * far, z: mz - uz * far, yaw: Math.atan2(-ux, -uz) }); start(b, { pose: hi[0], secs: hi[1], next: hear, x: mx + ux * far, z: mz + uz * far, yaw: Math.atan2(ux, uz) });
      a.met = b.met = life.t + 60; return;
    }
  }

  // ------------------------------------------------------------------ scenes
  // where: pave / park. who: [side (m, right +), forward (m), pose, prop, type, looks: 'in' (at the first one), 'out' (away) or an angle]
  const SCENES = {
    busker: { where: 'pave', w: 3, r: 1.7, things: [['kase', 0, 0.8]], who: [[0, 0, 'cGuitar', null, 'walk', 'out', 'guitar'], [-0.9, 2.3, 'cClap', null, 'walk', 'in'], [0.2, 2.6, 'cGroove', null, 'walk', 'in'], [1.2, 2.2, 'cListen', null, 'elder', 'in']] },
    juggler: { where: 'pave', w: 2, r: 1.7, juggle: 1, who: [[0, 0, 'cJuggle', null, 'walk', 'out'], [-0.8, 2.3, 'cClap', null, 'kid', 'in'], [0.6, 2.4, 'cClap', null, 'walk', 'in']] },
    painter: { where: 'pave', w: 2, r: 1.2, things: [['easel', 0, 0.85, Math.PI]], who: [[0, 0, 'cPaint', 'brush', 'walk', 'out'], [0.9, -0.35, 'cFold', null, 'elder', 0.35]] },
    sweeper: { where: 'pave', w: 3, r: 0.8, who: [[0, 0, 'cSweep', 'broom', 'walk', 1.57]] },
    photo: { where: 'pave', w: 2, r: 1, who: [[0, 0, 'cPosing', null, 'walk', 1.57], [-2.3, 0, 'cPhoto', 'camera', 'walk', 'in']] },
    gossip: { where: 'pave', w: 3, r: 1, who: [[0, 0, 'cTalk', null, 'elder', 'out'], [-0.5, 0.8, 'cListen', null, 'walk', 'in'], [0.5, 0.8, 'cSip', 'cup', 'walk', 'in']] },
    tourists: { where: 'pave', w: 2, r: 1, who: [[0, 0, 'cMap', 'map', 'walk', 'out'], [0.7, 0.1, 'cPoint', null, 'walk', 0.3]] },
    chalk: { where: 'pave', w: 2, r: 1, things: [['chalk', 0, 0.4, 1.57]], who: [[0.75, 0, 'cChalk', null, 'kid', 'out'], [-1.6, 0.4, 'cHop', null, 'kid', 1.57]] },
    taichi: { where: 'park', w: 3, r: 2.6, sync: 1, who: [[0, 0, 'cChi', null, 'elder', Math.PI], [-1.6, -1.8, 'cChi', null, 'elder', Math.PI], [0, -1.9, 'cChi', null, 'walk', Math.PI], [1.6, -1.8, 'cChi', null, 'walk', Math.PI]] },
    yoga: { where: 'park', w: 2, r: 2.4, sync: 1, things: [['mat', -1.3, 0], ['mat', 0, 0.2], ['mat', 1.3, 0]], who: [[0, 0.2, 'cYoga', null, 'walk', 'out'], [-1.3, 0, 'cYoga', null, 'walk', 'out'], [1.3, 0, 'cYoga', null, 'walk', 'out']] },
    picnic: { where: 'park', w: 3, r: 2, things: [['blanket', 0, 0], ['basket', 0, 0]], who: [[0, -0.95, 'cGround', null, 'walk', 'mid'], [-0.95, 0.2, 'cGround', null, 'walk', 'mid'], [0.9, 0.45, 'cGround', null, 'kid', 'mid']] },
    toss: { where: 'park', w: 3, r: 3, game: 'cThrow', who: [[-2.6, 0, 'cCatch', null, 'walk', 'mid'], [2.6, 0, 'cCatch', null, 'walk', 'mid']] },
    football: { where: 'park', w: 3, r: 3, game: 'cKick', who: [[-2.2, -1.2, 'cCatch', null, 'kid', 'mid'], [2.2, -1.2, 'cCatch', null, 'kid', 'mid'], [0, 2.3, 'cCatch', null, 'kid', 'mid']] },
    reader: { where: 'park', w: 2, r: 1, who: [[0, 0, 'cGroundRead', 'book', 'walk', 'out']] },
    garden: { where: 'park', w: 2, r: 1, who: [[0, 0, 'cWater', 'can', 'elder', 'out']] },
  };
  const scenes = []; let sceneT = 1, meetT = 0;
  const clear = (x, z, r, park) => { for (let k = 0; k < 8; k++) { const a = k * TAU / 8, u = x + cos(a) * r, v = z + sin(a) * r; if (heightAt(u, v) || onStreet(u, v) || (park && roadAt(u, v))) return false; } return !heightAt(x, z) && !W.propNear(x, z, r + 0.7); };
  function findSpot(def, o) {
    o = o || {};
    const px = player.pos.x, pz = player.pos.z, near = o.near || 24, far = o.far || 78, hidden = (x, z) => { const d = Math.hypot(x - px, z - pz); if (d < near || d > far || scenes.some(s => Math.hypot(s.x - x, s.z - z) < 14)) return false; return o.any || d > 42 || (x - px) * -sin(W.cam.yaw) + (z - pz) * -cos(W.cam.yaw) < 0; };
    if (def.where === 'park') {
      for (let t = 0; t < (o.any ? 300 : 30); t++) {
        const g = rand(0, TAU), R = rand(near, far), x = px + cos(g) * R, z = pz + sin(g) * R, k = kindAt(x, z);
        if ((k === 'park' || k === 'grass' || k === 'pitch') && hidden(x, z) && clear(x, z, def.r, true)) return { x, z, yaw: rand(0, TAU) };
      }
      return null;
    }
    for (let t = 0; t < 12; t++) {   // the back half of a pavement, looking at the street
      const q = walkSpot(px, pz, near, far, (x, z, sg) => sg.car && sg.w >= 6 && !sg.br); if (!q) return null;
      const g = W.agentOn(q.x, q.z, true); if (!g) continue;
      const sd = Math.random() < 0.5 ? 1 : -1; g.off = sd * (g.sg.w / 2 + 1.55); const s = segPoint(g), nx = -s.uz * sd, nz = s.ux * sd;
      if (paveAt(s.x, s.z) && !onStreet(s.x, s.z) && !heightAt(s.x + nx * 0.5, s.z + nz * 0.5) && !W.propNear(s.x, s.z, 1.5) && hidden(s.x, s.z)) return { x: s.x, z: s.z, yaw: Math.atan2(nx, nz), room: 1 };
    }
    return null;
  }
  function stage(id, spot) {
    const def = SCENES[id], s = { id, def, x: spot.x, z: spot.z, yaw: spot.yaw, ps: [], things: [], todo: def.who.slice(), seed: Math.random(), t: 0, off: spot.room ? 0.75 : 1 };
    scenes.push(s); return s;
  }
  // the scene's own directions -> the world. On a pavement the watchers stand along it, not out in the street.
  function at(s, side, fwd) {
    if (s.off < 1 && fwd > 0.9) { side = side < 0 ? side * 0.6 - 1.7 : side * 0.6 + 1.7; fwd = 0.45; }
    const y = s.yaw; return { x: s.x + cos(y) * side - sin(y) * fwd, z: s.z - sin(y) * side - cos(y) * fwd };
  }
  function addOne(s) {
    if (!s.dressed) { s.dressed = true; for (const [k, side, fwd, turnBy] of s.def.things || []) { const m = k === 'blanket' ? W.propMesh(k) : thing(k, k === 'mat' ? pick([0x7b52c7, 0x3aa6b9, 0xef6aa5]) : k === 'easel' ? 0xffc21f : undefined), y = s.yaw, q = { x: s.x + cos(y) * side - sin(y) * fwd, z: s.z - sin(y) * side - cos(y) * fwd }; if (k === 'blanket') m.scale.set(2, 1, 1.5); m.position.set(q.x, standAt(q.x, q.z) + 0.01, q.z); m.rotation.y = y + (turnBy || 0); scene.add(m); s.things.push(m); }
      if (s.def.game) { s.ball = thing('ball'); scene.add(s.ball); } if (s.def.juggle) s.balls = [0xe8453c, 0xffc21f, 0x2b6cb0].map(c => { const b = thing('jball', c); scene.add(b); return b; }); }
    const w = s.todo.shift(); if (!w) return;
    const q = at(s, w[0], w[1]); if (heightAt(q.x, q.z) || onStreet(q.x, q.z)) return;
    const p = spawn(0, { type: w[4], x: q.x, z: q.z }); if (!p) return;
    const first = s.ps[0] ? pos(s.ps[0]) : null, aim = w[5] === 'in' && first ? first : w[5] === 'mid' ? s : null;
    const yaw = aim ? Math.atan2(-(aim.x - q.x), -(aim.z - q.z)) : s.yaw + (typeof w[5] === 'number' ? w[5] : 0);
    if (p.dog) { W.removeObj(p.dog); p.dog = null; }
    p.pause = 0; p.obj.rotation.y = yaw; pos(p).set(q.x, standAt(q.x, q.z), q.z); hold(p, null); p.habit = 'stroll'; p.habitProp = null; p.post = s;
    p.act = { st: 'do', t: 0, x: q.x, z: q.z, yaw, pose: w[2], prop: w[3], secs: 1e9, post: s }; hold(p, w[3]); if (w[6]) wear(p, w[6]);
    const u = p.fig.userData; clock(u, 0); if (s.def.sync) { u.seed = s.seed; u.ct = s.t; }
    s.ps.push(p);
  }
  function strike(s) { for (const m of s.things.concat(s.balls || [], s.ball || [])) scene.remove(m); for (const p of s.ps) { const i = life.peds.indexOf(p); if (i >= 0 && p.act && p.act.post === s) { life.peds.splice(i, 1); W.removeObj(p.obj); } } }
  function runScene(s, dt) {
    s.t += dt; s.ps = s.ps.filter(p => p.act && p.act.post === s && life.peds.includes(p));
    if (s.balls && s.ps[0]) { const p = s.ps[0], y = p.obj.rotation.y, o = pos(p), busy = p.hold > 0; s.balls.forEach((b, i) => { const x = ((s.t * 0.76 + i / 3) % 1), side = (Math.floor(s.t * 0.76 + i / 3) % 2 ? 1 : -1) * (x - 0.5) * 0.36, h = 0.78 + 4 * x * (1 - x) * 0.85; b.visible = !busy; b.position.set(o.x + cos(y) * side - sin(y) * 0.3, o.y + h, o.z - sin(y) * side - cos(y) * 0.3); }); }
    if (s.ball) {
      if (s.ps.length < 2) { s.ball.visible = false; return; }
      const kick = s.def.game === 'cKick', lead = kick ? 0.32 : 0.5, fly = kick ? 0.9 : 1.05;
      if (!s.from || !s.ps.includes(s.from) || !s.ps.includes(s.to)) { s.from = s.ps[0]; s.to = s.ps[1]; s.bt = -1; }
      if (s.from.hold > 0 || s.to.hold > 0) return;   // someone talks to you: the ball waits
      const was = s.bt; s.bt += dt;
      if (was < -lead && s.bt >= -lead) { s.from.act.pose = s.def.game; s.from.act.yaw = Math.atan2(-(pos(s.to).x - pos(s.from).x), -(pos(s.to).z - pos(s.from).z)); s.from.fig.userData.ct = 0; }
      const A = pos(s.from), B = pos(s.to), L = Math.hypot(B.x - A.x, B.z - A.z) || 1, ux = (B.x - A.x) / L, uz = (B.z - A.z) / L, k = max(0, min(1, s.bt / fly)), g = 0.36 + (L - 0.72) * k, h0 = kick ? 0.1 : 0.85;
      s.ball.visible = true; s.ball.position.set(A.x + ux * g, A.y + (B.y - A.y) * k + h0 + (kick ? 0.5 : 1.1) * 4 * k * (1 - k), A.z + uz * g); s.ball.rotation.x += dt * (k > 0 && k < 1 ? 9 : 0);
      if (s.bt > fly) { s.from.act.pose = 'cCatch'; const o = s.ps.filter(q => q !== s.to); s.from = s.to; s.to = pick(o); s.bt = -rand(0.9, 2); }
    }
  }
  function tick(dt) {
    if (ctx.LOW && life.max < 1) return;
    for (let i = scenes.length - 1; i >= 0; i--) { const s = scenes[i]; if (Math.hypot(s.x - player.pos.x, s.z - player.pos.z) > 125 || (!s.todo.length && !s.ps.length)) { strike(s); scenes.splice(i, 1); } else runScene(s, dt); }
    meetT -= dt; if (meetT <= 0) { meetT = 0.8; meet(); }
    sceneT -= dt; if (sceneT > 0) return;
    sceneT = T.sceneEvery / 4;
    const open = scenes.find(s => s.todo.length); if (open) { addOne(open); return; }   // one person at a time: a model build each
    const quiet = W.lifeMul != null && W.lifeMul < 0.5, wet = W.raining && W.raining() > 0.3;
    sceneT = T.sceneEvery; if (quiet || wet || T.off || scenes.length >= Math.round(T.scenes * (W.night > 0.6 ? 0.4 : 1)) || life.peds.length > life.max * 1.25) return;
    const ids = Object.keys(SCENES).filter(k => !scenes.some(s => s.id === k) && (W.night < 0.6 || SCENES[k].where === 'pave' && k !== 'chalk' && k !== 'painter'));
    if (!ids.length) return;
    const id = draw(ids, k => SCENES[k].w), sp = findSpot(SCENES[id]); if (sp) stage(id, sp);
  }
  function reset() { for (const s of scenes) for (const m of s.things.concat(s.balls || [], s.ball || [])) scene.remove(m); scenes.length = 0; }
  // for tests and pictures: this scene right here, everyone at once
  function show(id, x, z, yaw) { const sp = x == null ? findSpot(SCENES[id], { near: 5, far: 90, any: true }) : { x, z, yaw: yaw || 0, room: SCENES[id].where === 'pave' ? 1 : 0 }; if (!sp) return null; const s = stage(id, sp); while (s.todo.length) addOne(s); return s; }

  const poses = {}; for (const k in P) poses[k] = (u, dt) => { const t = clock(u, dt); u.ikA = null; P[k](u, t, joints(u)); if (u.ikA) ctx.plant(u, ...u.ikA); else ctx.pin(u); };
  return { poses, low: LOWP, make: thing, before, after, spawned, tick, reset, drop, scenes, show, errand, start, thing, ids: Object.keys(SCENES), stats: () => ({ busy: life.peds.filter(p => p.act).length, pairs: life.peds.filter(p => p.lead).length, scenes: scenes.map(s => s.id) }) };
}
window.CFTCrowd = { create };
})();
