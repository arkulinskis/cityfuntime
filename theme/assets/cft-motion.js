/* City Fun Time: how movement feels (2026-12-29). The user: "smoothness wise too? more intricate animations and motions?"
   Small layers on top of the poses in cft-figures.js; nothing here decides where anybody IS, only how it looks.
     clock(ms)         one frame's time without the timer's wobble: a steady clock is what makes a run look even
     M.rise(p, dt)     kerbs and steps: your feet are on the step at once, what you SEE glides up to it (metres to add)
     M.shake(cam, t)   a jolt as a quick swing that dies away, not random noise   -> [x, y, z, roll]
     M.air(u, dt)      in the air: driving up, floating over the top, reaching for the ground; a long fall gets arms
     M.move(u, dt, o)  on your skates: hips against shoulders, a bent back at speed, a landing that sinks and comes back,
                       a sideways stop, arms that trail a little behind
     M.gaze(u, dt, l)  your head follows who is near
     M.idle(u, dt, ok) left alone for a while you yawn, stretch, check the time   -> a pose of cft-crowd.js or null
     M.gait()          a passer-by's own way of moving (used by skatePose)
   Joints: a positive rotation.x swings a limb forward, people look down -z, body.rotation.x < 0 leans forward.
   u.sp = {x, y, z}: how far the chest is turned from the hips (syncModels shares it over the spine of a real model). */
(function () {
'use strict';
const sin = Math.sin, cos = Math.cos, max = Math.max, min = Math.min, abs = Math.abs, exp = Math.exp;
const clamp = (x, a, b) => max(a, min(b, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const angDiff = (a, b) => { let d = (a - b) % 6.283185; if (d > 3.141593) d -= 6.283185; if (d < -3.141593) d += 6.283185; return d; };
const ARM_Z = 0.11;

// Frames come 16.7 ms apart, but the timer says 15.9, 17.6, 16.2... Moving by those numbers is a tiny stutter in every step.
// Near the usual frame time we move by the usual frame time and pay the difference back little by little; a real hitch counts in full.
const ring = []; let debt = 0;
function clock(ms) {
  if (!(ms > 0)) return 0;
  ring.push(ms); if (ring.length > 15) ring.shift();
  const m = ring.slice().sort((a, b) => a - b)[ring.length >> 1];
  if (ring.length < 8 || abs(ms - m) > m * 0.4) { debt = 0; return ms; }
  debt += ms - m;
  const pay = clamp(debt * 0.15, -m * 0.08, m * 0.08); debt -= pay;
  return m + pay;
}

function create(ctx) {
  const M = { off: false }, still = !!ctx.still;

  let ly = null, off = 0, lx = 0, lz = 0;
  M.rise = function (p, dt, on) {
    const y = p.pos.y, moved = Math.hypot(p.pos.x - lx, p.pos.z - lz);
    if (on && ly != null && moved < 3) {
      const dy = y - ly, steep = max(0.05, moved * 0.75);   // more than any slope you could have run up in this frame: a step
      if (abs(dy) > steep && abs(dy) < 0.75) off = clamp(off - (dy - Math.sign(dy) * min(abs(dy), moved * 0.4)), -0.7, 0.7);
    } else if (!on || moved >= 3) off = on ? 0 : off;
    ly = on ? y : null; lx = p.pos.x; lz = p.pos.z;
    off *= exp(-15 * dt); if (abs(off) < 0.002) off = 0;
    return off;
  };

  const sh = [0, 0, 0, 0];
  M.shake = function (k, t) {
    const a = t * 47, b = t * 39 + 1.7, c = t * 43 + 4.1;
    sh[0] = k * 0.42 * (sin(a) + 0.45 * sin(a * 1.83 + 2)) * 0.7; sh[1] = k * 0.34 * (sin(b) + 0.45 * sin(b * 1.71 + 1)) * 0.7;
    sh[2] = k * 0.42 * (sin(c) + 0.45 * sin(c * 1.9)) * 0.7; sh[3] = still ? 0 : k * 0.045 * sin(t * 31 + 0.6);
    return sh;
  };

  M.gait = () => ({ cad: 0.88 + Math.random() * 0.26, arm: 0.55 + Math.random() * 0.85, sway: 0.6 + Math.random() * 1.1, out: Math.random() * 0.14, head: (Math.random() - 0.5) * 0.16, back: (Math.random() - 0.35) * 0.09 });

  // u.air = {vy, t}: set by whoever knows how fast you rise or fall
  M.air = function (u, dt) {
    const a = u.air, r = smooth(-6, 7, a.vy), f = 1 - r, top = 1 - abs(r * 2 - 1); u.phase += dt * 5;   // r 1 = going up, 0 = coming down
    const mix = (up, down) => up * r + down * f, L = u.legL.rotation, R = u.legR.rotation, AL = u.armL.rotation, AR = u.armR.rotation, B = u.body.rotation, H = u.head.rotation;
    const wild = smooth(0.9, 2, a.t) * f, w = a.t * (7 + wild * 6);
    L.x = mix(1.05, 0.42) + top * 0.25; u.kneeL.rotation.x = mix(-1.3, -0.5) - top * 0.35;
    R.x = mix(-0.38, 0.16) + top * 0.35 + wild * 0.35 * sin(w); u.kneeR.rotation.x = mix(-0.35, -0.42) - top * 0.5; L.x += wild * -0.35 * sin(w);
    L.z = -0.05 - f * 0.1; R.z = 0.05 + f * 0.1;
    if (u.footL) { u.footL.rotation.x = mix(-0.5, 0.12); u.footR.rotation.x = mix(-0.75, 0.05); }   // toes down on the way up, up to meet the ground
    AL.x = mix(2.35, 0.85) + sin(w) * (0.08 + wild * 0.8) * f; AR.x = mix(2.6, 0.95) + sin(w + 2.6) * (0.08 + wild * 0.8) * f;
    AL.z = -mix(0.35, 1.15) - cos(w) * f * (0.08 + wild * 0.35); AR.z = mix(0.35, 1.15) + cos(w + 2.6) * f * (0.08 + wild * 0.35);
    u.elbowL.rotation.x = u.elbowR.rotation.x = mix(0.3, 0.55);
    B.x = mix(-0.14, -0.03) - top * 0.1; H.x = mix(0.16, -0.28); B.z = 0.05 * sin(u.phase * 0.4) * f;
    u.sp = u.sp || { x: 0, y: 0, z: 0 }; u.sp.x = mix(0.12, -0.12) - top * 0.2; u.sp.y = 0.14 * r; u.sp.z = 0;
  };

  // hits the ground at v metres a second: the knees take it
  M.land = function (u, v) { u.landV = (u.landV || 0) + clamp(v, 0, 16) * 0.62; };

  const lag = (u, i, r, ax, dt, k, c) => {   // a joint on a soft spring: it arrives a moment later and swings a little past
    const s = u.lagS, to = r[ax]; s[i + 1] += ((to - s[i]) * k - s[i + 1] * c) * dt; s[i] += s[i + 1] * dt;
    if (abs(s[i] - to) > 1.2) { s[i] = to; s[i + 1] = 0; } r[ax] = s[i];
  };
  // after skatePose, before the legs are solved (u.hip and u.ft are where hips and feet should be). near = worth the detail
  M.move = function (u, dt, o) {
    const sp = u.spd || 0, mv = min(1, sp / 1.2), run = clamp((sp - 3) / 10, 0, 1), amp = mv * (0.5 + 0.5 * run), s = sin(u.phase), h = min(dt, 0.033);
    const B = u.body.rotation, H = u.head.rotation, AL = u.armL.rotation, AR = u.armR.rotation, S = u.sp = u.sp || { x: 0, y: 0, z: 0 };
    // the hips lead, the shoulders answer; the back bends into speed; the ribs tip against the hips; a breath when you stand
    const br = sin((u.breath = (u.breath || 0) + dt * (1.5 + (u.tired || 0) * 2.2)));
    S.x = -0.1 * mv - 0.2 * run + br * (0.012 + 0.03 * (u.tired || 0)) * (1 - mv); S.y = -s * amp * 0.26; S.z = s * amp * 0.06;
    u.tired = clamp((u.tired || 0) + (run > 0.4 ? dt * 0.06 : -dt * 0.12), 0, 1);   // after a long run you breathe hard for a while
    // a landing: down into the knees, up again, a little past, still
    if (u.landV || u.land) {
      u.landV = (u.landV || 0) + (-(u.land || 0) * 150 - (u.landV || 0) * 15) * h; u.land = clamp((u.land || 0) + u.landV * h, -0.12, 0.42);
      if (abs(u.land) < 0.002 && abs(u.landV) < 0.02) u.land = u.landV = 0;
      const k = u.land; if (u.hip) u.hip.y -= k * 0.62; B.x -= k * 0.75; S.x -= k * 0.7; H.x += k * 0.8;
      AL.z -= k * 1.1; AR.z += k * 1.1; AL.x += k * 0.5; AR.x += k * 0.5; if (u.ft) { u.ft[0].x -= max(0, k) * 0.16; u.ft[1].x += max(0, k) * 0.16; }
    }
    // braking hard: both skates turn across, the weight goes back, one arm up for balance
    const want = o.speed > 0.2 && o.acc > -9 ? 0 : clamp((-o.acc - 9) / 20, 0, 1) * smooth(1.2, 4, sp);
    u.brk = (u.brk || 0) + (want - (u.brk || 0)) * min(1, dt * (want > (u.brk || 0) ? 18 : 7));
    if (u.brk > 0.01 && u.ft) {
      if (!u.brkOn) { u.brkOn = true; u.brkSide = s > 0 ? 1 : -1; }
      const b = u.brk, d = u.brkSide;
      for (let i = 0; i < 2; i++) { const f = u.ft[i]; f.yaw += (d * 1.15 - f.yaw) * b; f.x += ((i ? 0.07 : -0.07) - f.x) * b; f.z += ((i ? 1 : -1) * d * 0.17 - f.z) * b; f.y *= 1 - b; f.pitch *= 1 - b; }
      u.hip.y -= 0.1 * b; B.y += d * 0.55 * b; B.x += 0.2 * b; B.z += d * 0.08 * b; S.y += d * 0.35 * b; H.y -= d * 0.5 * b;
      AL.z -= (d > 0 ? 0.9 : 0.45) * b; AR.z += (d > 0 ? 0.45 : 0.9) * b; AL.x += 0.35 * b; AR.x += 0.35 * b;
    } else u.brkOn = false;
    if (!o.near) return;
    if (!u.lagS || o.fresh) { u.lagS = [AL.x, 0, AR.x, 0, AL.z, 0, AR.z, 0, u.elbowL.rotation.x, 0, u.elbowR.rotation.x, 0]; return; }
    lag(u, 0, AL, 'x', h, 330, 24); lag(u, 2, AR, 'x', h, 330, 24); lag(u, 4, AL, 'z', h, 190, 15); lag(u, 6, AR, 'z', h, 190, 15);
    lag(u, 8, u.elbowL.rotation, 'x', h, 170, 14); lag(u, 10, u.elbowR.rotation, 'x', h, 170, 14);
  };

  // l = {x, z, y} to look at, or null; face = the way the body faces
  const G = { y: 0, vy: 0, x: 0, vx: 0 };
  M.gaze = function (u, dt, me, l, face) {
    let ty = 0, tx = 0; const h = min(dt, 0.033);
    if (l) { const dx = l.x - me.x, dz = l.z - me.z, d = Math.hypot(dx, dz) || 1, a = angDiff(Math.atan2(-dx, -dz), face); if (abs(a) < 1.7) { ty = clamp(a, -1.05, 1.05); tx = clamp(((l.y || 0)) / d, -0.35, 0.45); } }
    G.vy += ((ty - G.y) * 60 - G.vy * 14) * h; G.y += G.vy * h; G.vx += ((tx - G.x) * 60 - G.vx * 14) * h; G.x += G.vx * h;
    if (abs(G.y) + abs(G.x) < 0.004) return;
    u.head.rotation.y += G.y * 0.72; u.head.rotation.x += G.x; u.body.rotation.y += G.y * 0.12;
  };

  const IDLE = [['cYawn', 3.4], ['cHips', 5], ['cWatch', 4.5], ['cStretch', 7], ['cGroove', 5]]; let it = 0, cur = null, lastI = -1;
  M.idle = function (u, dt, ok) {
    if (!ok || still) { it = 0; cur = null; return null; }
    it += dt;
    if (cur) { if (it < cur[1]) return cur[0]; cur = null; it = 0; M.wait = 9 + Math.random() * 9; return null; }
    if (it > (M.wait || 8)) { let i; do i = Math.random() * IDLE.length | 0; while (i === lastI); lastI = i; if (ctx.poses && !ctx.poses(IDLE[i][0])) { it = 0; return null; } cur = IDLE[i]; it = 0; if (u.seed == null) u.seed = Math.random(); u.ct = 0; return cur[0]; }
    return null;
  };
  M.idling = () => cur && cur[0];
  return M;
}
window.CFTMotion = { create, clock };

})();
