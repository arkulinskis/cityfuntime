/* City Fun Time: how you fight looks (2026-12-24, the user: "redo the attack animation to be cooler").
   cft-world.js makes one (W.strike) for your own figure. Nothing here decides damage, reach or timing of the rules: a bonk
   still counts the moment you press; this is what you see of it.
   - MOVES: whole-body attacks as a few key poses each. A key says where the fists and the feet are (metres on the figure,
     x right, y up, -z forward, feet on y 0), how the trunk turns and where the hips go; arms and legs are solved to reach
     there (two-bone inverse kinematics), so wrists always follow the forearm and skates stay planted.
   - CHAINS: attacks that follow each other walk through four of them (three strikes and a finisher), per weapon class.
     Sprinting, in the air and out of a dodge have their own.
   - gestures: shooting (two-handed aim, recoil, muzzle flash) and one casting move per element.
   - effects: a ribbon behind the real weapon tip or fist, and one instanced batch (stars, sparks, rings, cracks, the
     reach crescent, speed lines). Everything is pooled and drawn by two small shaders that S.sample() warms up.
   const S = CFTStrike.create(env)  (env: see cft-world.js)
   S.swing(o) / S.shoot(kind) / S.cast(kind) / S.cancel() / S.pose(u, body, dt, ctx) / S.aimPose(u, k, el, kind) / S.trailTick(u)
   S.tick(dt) / S.hit(x, y, z, o) / S.slam(x, z, r, col) / S.busy() / S.left() / S.impactIn() / S.info() / S.sample() */
(function () {
'use strict';

// ------------------------------------------------------------------ the poses
// channels: by bp br = trunk yaw (+ brings the right shoulder forward), pitch (- leans forward), roll (+ leans left)
// hx hy hz = hips, sp = the whole figure turns (radians), g = how far the weapon lies along the forearm (0 = across the
// fist, 1.5 = straight out), R* / L* = the fists, eR eL = elbows out (0 down .. 1 sideways), a* / b* = right / left foot
// (x, y, z, pitch: - = heel up)
const CH = ['by', 'bp', 'br', 'hx', 'hy', 'hz', 'sp', 'g', 'Rx', 'Ry', 'Rz', 'Lx', 'Ly', 'Lz', 'eR', 'eL', 'ax', 'ay', 'az', 'ap', 'bx', 'by_', 'bz', 'bp_', 'two'];
const IX = {}; CH.forEach((c, i) => { IX[c] = i; });
const N = CH.length;
// the guard: left foot leading, fists up
const GUARD = { by: -0.15, bp: -0.08, br: 0, hx: 0, hy: -0.07, hz: 0, sp: 0, g: 0.35, R: [0.15, 1.36, -0.28], L: [-0.13, 1.4, -0.38], eR: 0.1, eL: 0.1, a: [0.15, 0, 0.2, 0], b: [-0.13, 0, -0.17, 0], two: 0 };
function flat(k, o) {   // {by, R: [x, y, z], a: [x, y, z, pitch]...} over the channels before it
  const f = Float32Array.from(k);
  for (const n in o) {
    if (n === 't') continue;
    const v = o[n];
    if (n === 'R') { f[IX.Rx] = v[0]; f[IX.Ry] = v[1]; f[IX.Rz] = v[2]; } else if (n === 'L') { f[IX.Lx] = v[0]; f[IX.Ly] = v[1]; f[IX.Lz] = v[2]; }
    else if (n === 'a') { f[IX.ax] = v[0]; f[IX.ay] = v[1]; f[IX.az] = v[2]; f[IX.ap] = v[3] || 0; } else if (n === 'b') { f[IX.bx] = v[0]; f[IX.by_] = v[1]; f[IX.bz] = v[2]; f[IX.bp_] = v[3] || 0; }
    else f[IX[n]] = v;
  }
  return f;
}
const GF = flat(new Float32Array(N), GUARD);
// hit = the contact time, rec = when it starts to melt back into walking, T = the end; path: what draws the ribbon;
// wave: tilt of the reach crescent (null = a thrust); legs: the feet are the move's even while running or in the air
const MV = {
  // ---- bare hands
  cross: { hit: 0.115, rec: 0.27, T: 0.5, tip: 'R', keys: [
    { t: 0.055, by: -0.5, bp: -0.04, hy: -0.12, hz: 0.06, R: [0.27, 1.3, -0.02], L: [-0.1, 1.42, -0.42], eR: 0.25 },
    { t: 0.115, by: 0.72, bp: -0.16, hy: -0.1, hz: -0.12, R: [0.0, 1.45, -0.98], L: [-0.17, 1.4, -0.2], eR: 0.3, a: [0.15, 0, 0.14, -0.55], b: [-0.13, 0, -0.32, 0] },
    { t: 0.18, by: 0.86, bp: -0.2, hz: -0.14, R: [-0.07, 1.42, -1.0] },
    { t: 0.32, by: 0.1, bp: -0.08, hz: -0.05, R: [0.14, 1.36, -0.34], L: [-0.14, 1.4, -0.36], a: [0.15, 0, 0.16, -0.1], b: [-0.13, 0, -0.24, 0] }] },
  hook: { hit: 0.13, rec: 0.29, T: 0.52, tip: 'L', wave: 0.1, keys: [
    { t: 0.06, by: 0.95, bp: -0.1, hy: -0.16, hx: 0.05, L: [-0.42, 1.3, 0.0], eL: 0.9, R: [0.12, 1.4, -0.26], b: [-0.17, 0, -0.26, 0] },
    { t: 0.13, by: -0.45, bp: -0.1, br: -0.1, hy: -0.12, hx: -0.02, hz: -0.1, L: [0.02, 1.47, -0.68], eL: 1, R: [0.17, 1.38, -0.18], b: [-0.13, 0, -0.26, -0.5], a: [0.17, 0, 0.18, 0] },
    { t: 0.2, by: -1.0, br: -0.12, L: [0.34, 1.43, -0.42], eL: 1 },
    { t: 0.34, by: -0.5, br: 0, hz: -0.03, L: [0.02, 1.38, -0.36], eL: 0.4, b: [-0.13, 0, -0.22, 0] }] },
  backfist: { hit: 0.18, rec: 0.36, T: 0.56, tip: 'R', wave: 0.06, legs: 0.6, keys: [
    { t: 0.06, by: 0.55, bp: -0.12, hy: -0.2, sp: 0.25, R: [-0.12, 1.32, -0.26], L: [-0.2, 1.34, -0.24], a: [0.13, 0, 0.12, 0], b: [-0.12, 0, -0.12, 0] },
    { t: 0.12, by: 0.1, hy: -0.16, sp: -2.2, R: [0.3, 1.36, -0.24] },
    { t: 0.18, by: -0.25, bp: 0, br: 0.14, hy: -0.08, sp: -4.75, R: [0.86, 1.5, -0.02], L: [-0.34, 1.25, -0.1], eR: 0.8, a: [0.17, 0, 0.03, -0.4], b: [-0.12, 0, -0.05, 0] },
    { t: 0.25, sp: -5.75, R: [0.8, 1.46, 0.14], br: 0.1 },
    { t: 0.36, by: -0.2, br: 0, sp: -6.2832, R: [0.3, 1.32, -0.2], L: [-0.14, 1.36, -0.34], eR: 0.2, a: [0.15, 0, 0.18, 0], b: [-0.13, 0, -0.16, 0] }] },
  uppercut: { fin: 1, hit: 0.19, rec: 0.42, T: 0.72, tip: 'R', wave: 1.5, legs: 0.85, keys: [
    { t: 0.1, by: -0.85, bp: -0.38, hy: -0.34, hz: 0.04, R: [0.3, 0.82, 0.06], L: [-0.1, 1.2, -0.42], a: [0.17, 0, 0.24, -0.3], b: [-0.15, 0, -0.26, 0] },
    { t: 0.145, by: -0.1, bp: -0.2, hy: -0.2, R: [0.22, 0.98, -0.44] },
    { t: 0.19, by: 0.75, bp: 0.12, hy: 0.05, hz: -0.12, R: [0.05, 1.68, -0.6], L: [-0.32, 1.1, -0.08], eR: 0, a: [0.12, 0, 0.1, -0.8], b: [-0.13, 0, -0.3, -0.2] },
    { t: 0.27, by: 0.95, bp: 0.24, hy: 0.34, hz: -0.14, R: [0.03, 2.03, -0.26], a: [0.13, 0.52, -0.1, -0.7], b: [-0.12, 0.26, 0.06, -0.8] },
    { t: 0.35, hy: 0.24, bp: 0.18, R: [0.04, 1.98, -0.28], a: [0.13, 0.36, 0.02, -0.6], b: [-0.12, 0.16, -0.06, -0.6] },
    { t: 0.45, by: 0.3, bp: -0.1, hy: -0.16, hz: -0.05, R: [0.17, 1.45, -0.34], L: [-0.18, 1.34, -0.3], a: [0.16, 0, 0.2, 0], b: [-0.14, 0, -0.2, 0] }] },
  heelkick: { fin: 1, hit: 0.2, rec: 0.42, T: 0.72, tip: 'a', wave: 0.12, legs: 1, keys: [
    { t: 0.07, by: 0.6, bp: -0.16, hy: -0.22, sp: 0.35, R: [0.05, 1.3, -0.32], L: [-0.24, 1.28, -0.28], a: [0.12, 0, 0.12, 0], b: [-0.1, 0, -0.1, 0] },
    { t: 0.13, by: 0.1, hy: -0.1, br: 0.2, sp: -2.3, R: [0.3, 1.2, 0.0], L: [-0.3, 1.3, -0.2], a: [0.3, 0.42, 0.1, -0.2], b: [-0.05, 0, 0, 0] },
    { t: 0.2, by: 0.0, bp: 0, br: 0.62, hx: -0.06, hy: -0.02, sp: -4.75, R: [0.34, 1.12, 0.2], L: [-0.62, 1.28, -0.14], eL: 0.6, a: [0.88, 1.26, -0.02, 0.2], b: [-0.04, 0, 0, -0.35] },
    { t: 0.27, br: 0.5, sp: -5.7, a: [0.8, 1.05, 0.12, 0.1] },
    { t: 0.42, by: -0.15, bp: -0.12, br: 0, hx: 0, hy: -0.14, sp: -6.2832, R: [0.16, 1.34, -0.28], L: [-0.14, 1.38, -0.36], eL: 0.1, a: [0.16, 0, 0.2, 0], b: [-0.13, 0, -0.17, 0] }] },
  superman: { hit: 0.13, rec: 0.32, T: 0.58, tip: 'R', legs: 1, keys: [   // running: a flying cross, back leg kicked out
    { t: 0.055, by: -0.6, bp: 0.02, hy: 0.02, R: [0.32, 1.42, 0.08], L: [-0.08, 1.42, -0.5], a: [0.12, 0.42, -0.2, 0], b: [-0.12, 0, 0.2, -0.6] },
    { t: 0.13, by: 0.8, bp: -0.45, hy: 0.2, hz: -0.1, R: [-0.02, 1.42, -1.08], L: [-0.36, 1.2, 0.1], eR: 0.2, a: [0.14, 0.5, 0.62, -1.0], b: [-0.12, 0.3, 0.2, -0.7] },
    { t: 0.22, by: 0.9, bp: -0.42, hy: 0.16, a: [0.14, 0.42, 0.62, -0.9], b: [-0.12, 0.18, 0.02, -0.3] },
    { t: 0.36, by: 0.1, bp: -0.14, hy: -0.12, hz: 0, R: [0.14, 1.34, -0.36], L: [-0.15, 1.36, -0.34], a: [0.14, 0.04, 0.24, -0.1], b: [-0.13, 0, -0.14, 0] }] },
  divefist: { dive: 1, fin: 1, hit: 0.17, rec: 0.46, T: 0.74, tip: 'R', wave: 1.5, legs: 1, keys: [   // in the air: both fists up, then down like a hammer
    { t: 0.09, by: 0, bp: 0.42, hy: 0.06, R: [0.05, 2.02, 0.12], L: [-0.05, 2.02, 0.12], eR: 0.6, eL: 0.6, a: [0.12, 0.34, 0.5, -0.9], b: [-0.12, 0.4, 0.42, -0.9] },
    { t: 0.17, by: 0, bp: -0.75, hy: -0.12, R: [0.05, 0.86, -0.86], L: [-0.05, 0.86, -0.86], eR: 0.3, eL: 0.3, a: [0.15, 0.2, 0.3, -0.4], b: [-0.15, 0.22, 0.02, -0.2] },
    { t: 0.28, bp: -0.8, hy: -0.4, R: [0.06, 0.36, -0.7], L: [-0.06, 0.36, -0.7], a: [0.18, 0, 0.36, -0.7], b: [-0.17, 0, -0.16, 0] },
    { t: 0.44, bp: -0.6, hy: -0.36, R: [0.1, 0.5, -0.62], L: [-0.1, 0.56, -0.6] }] },
  // ---- one-handed things
  slash: { hit: 0.12, rec: 0.28, T: 0.52, tip: 'W', wave: -0.36, keys: [
    { t: 0.06, by: -0.75, bp: 0.06, hy: -0.05, hz: 0.04, g: -0.9, R: [0.46, 1.84, 0.14], L: [-0.2, 1.35, -0.42], eR: 0.7, a: [0.16, 0, 0.2, 0], b: [-0.13, 0, -0.18, 0] },
    { t: 0.12, by: 0.25, bp: -0.2, hy: -0.13, hz: -0.1, g: 1.15, R: [0.12, 1.42, -0.78], L: [-0.36, 1.2, -0.12], eR: 0.4, a: [0.15, 0, 0.16, -0.4], b: [-0.13, 0, -0.33, 0] },
    { t: 0.175, by: 0.85, bp: -0.32, hy: -0.18, g: 1.25, R: [-0.42, 0.95, -0.52], L: [-0.42, 1.18, 0.08], eR: 0.3 },
    { t: 0.3, by: 0.95, bp: -0.28, hy: -0.16, g: 0.9, R: [-0.5, 0.9, -0.3] }] },
  slashback: { hit: 0.12, rec: 0.29, T: 0.52, tip: 'W', wave: 0.3, keys: [
    { t: 0.055, by: 1.05, bp: -0.2, hy: -0.18, g: 0.5, R: [-0.5, 1.1, -0.12], L: [-0.24, 1.3, -0.1], eR: 0.6, a: [0.15, 0, 0.16, -0.2], b: [-0.13, 0, -0.3, 0] },
    { t: 0.12, by: 0.0, bp: -0.12, hy: -0.12, hz: -0.1, g: 1.25, R: [0.12, 1.4, -0.82], L: [-0.42, 1.24, -0.02], eR: 0.7, a: [0.16, 0, 0.0, 0], b: [-0.13, 0, -0.24, 0] },
    { t: 0.18, by: -0.9, bp: 0.02, br: -0.08, hy: -0.08, g: 1.35, R: [0.76, 1.62, -0.22], L: [-0.36, 1.2, -0.3], eR: 0.7 },
    { t: 0.3, by: -0.95, g: 1.0, R: [0.72, 1.6, 0.0] }] },
  spin: { hit: 0.17, rec: 0.37, T: 0.6, tip: 'W', wave: 0.08, legs: 0.6, keys: [
    { t: 0.065, by: -0.7, bp: -0.12, hy: -0.22, sp: -0.35, g: 0.4, R: [0.5, 1.25, 0.24], L: [-0.1, 1.3, -0.35], eR: 0.4, a: [0.14, 0, 0.1, 0], b: [-0.12, 0, -0.12, 0] },
    { t: 0.17, by: 0.1, bp: -0.06, br: 0.1, hy: -0.2, sp: 1.75, g: 1.4, R: [0.79, 1.28, -0.12], L: [-0.5, 1.2, 0.0], eR: 0.4, eL: 0.6, a: [0.2, 0, 0.0, -0.3], b: [-0.14, 0, 0, 0] },
    { t: 0.26, hy: -0.16, sp: 4.7, R: [0.79, 1.34, -0.06] },
    { t: 0.37, by: 0.45, br: 0, hy: -0.12, sp: 6.2832, g: 0.9, R: [0.2, 1.3, -0.6], L: [-0.24, 1.3, -0.2], a: [0.15, 0, 0.18, 0], b: [-0.13, 0, -0.18, 0] }] },
  slam: { fin: 1, slam: 1, hit: 0.2, rec: 0.43, T: 0.76, tip: 'W', wave: 1.571, legs: 0.85, keys: [
    { t: 0.11, by: -0.1, bp: 0.32, hy: 0.09, hz: 0.06, g: -1.15, R: [0.1, 2.0, 0.18], L: [-0.03, 1.98, 0.12], eR: 0.6, eL: 0.6, a: [0.14, 0, 0.16, -0.6], b: [-0.13, 0.06, -0.12, -0.2] },
    { t: 0.16, by: 0.05, bp: -0.1, hy: 0, hz: -0.06, g: 0.7, R: [0.06, 1.75, -0.62], L: [-0.04, 1.68, -0.52], b: [-0.13, 0.05, -0.36, 0.2] },
    { t: 0.2, by: 0.18, bp: -0.62, hy: -0.3, hz: -0.16, g: 1.15, R: [0.05, 0.92, -0.92], L: [-0.03, 0.94, -0.78], eR: 0.3, eL: 0.3, a: [0.16, 0, 0.3, -0.7], b: [-0.14, 0, -0.46, 0] },
    { t: 0.26, bp: -0.72, hy: -0.37, R: [0.05, 0.7, -0.84], L: [-0.03, 0.74, -0.7] },
    { t: 0.42, bp: -0.62, hy: -0.33, R: [0.06, 0.76, -0.82], L: [-0.03, 0.8, -0.68] }] },
  rise: { hit: 0.12, rec: 0.3, T: 0.56, tip: 'W', wave: 1.2, keys: [   // out of a dodge: up from the floor
    { t: 0.05, by: -0.7, bp: -0.45, hy: -0.32, g: 0.9, R: [0.42, 0.72, 0.04], L: [-0.1, 1.2, -0.4], a: [0.17, 0, 0.26, -0.3], b: [-0.15, 0, -0.26, 0] },
    { t: 0.12, by: 0.45, bp: 0.02, hy: -0.04, hz: -0.1, g: 1.2, R: [0.08, 1.42, -0.8], L: [-0.4, 1.1, -0.02], a: [0.13, 0, 0.12, -0.7], b: [-0.13, 0, -0.28, 0] },
    { t: 0.18, by: 0.75, bp: 0.2, hy: 0.04, g: 0.9, R: [-0.05, 2.0, -0.34] },
    { t: 0.3, by: 0.6, bp: 0.14, hy: 0, g: 0.6, R: [-0.04, 1.96, -0.24] }] },
  dash: { hit: 0.125, rec: 0.31, T: 0.56, tip: 'W', wave: 0.0, legs: 1, keys: [   // running: a low sliding cut
    { t: 0.055, by: 1.0, bp: -0.3, hy: -0.2, g: 0.5, R: [-0.52, 1.02, 0.0], L: [-0.2, 1.24, -0.16], eR: 0.6, a: [0.15, 0, 0.34, -0.5], b: [-0.13, 0, -0.2, 0] },
    { t: 0.125, by: 0, bp: -0.4, hy: -0.34, hz: -0.06, g: 1.3, R: [0.14, 1.12, -0.84], L: [-0.44, 1.1, 0.1], eR: 0.6, a: [0.18, 0, 0.56, -0.8], b: [-0.13, 0, -0.42, 0] },
    { t: 0.19, by: -0.95, bp: -0.3, g: 1.35, R: [0.78, 1.3, -0.16], L: [-0.4, 1.06, -0.1] },
    { t: 0.32, by: -0.8, bp: -0.2, hy: -0.2, R: [0.7, 1.36, 0.02], a: [0.17, 0, 0.36, -0.3], b: [-0.13, 0, -0.26, 0] }] },
  diveslam: { dive: 1, fin: 1, slam: 1, hit: 0.18, rec: 0.48, T: 0.76, tip: 'W', wave: 1.571, legs: 1, keys: [
    { t: 0.1, by: -0.1, bp: 0.45, hy: 0.08, g: -1.15, R: [0.08, 2.0, 0.18], L: [-0.04, 1.98, 0.12], eR: 0.6, eL: 0.6, a: [0.12, 0.34, 0.5, -0.9], b: [-0.12, 0.42, 0.42, -0.9] },
    { t: 0.18, by: 0.1, bp: -0.6, hy: -0.1, g: 1.1, R: [0.05, 1.05, -0.92], L: [-0.04, 1.05, -0.78], eR: 0.3, eL: 0.3, a: [0.15, 0.22, 0.32, -0.5], b: [-0.15, 0.22, -0.06, -0.2] },
    { t: 0.29, bp: -0.78, hy: -0.4, g: 1.1, R: [0.05, 0.66, -0.8], L: [-0.04, 0.68, -0.66], a: [0.18, 0, 0.36, -0.7], b: [-0.17, 0, -0.18, 0] },
    { t: 0.46, bp: -0.66, hy: -0.37 }] },
  // ---- things you poke with
  thrust: { hit: 0.115, rec: 0.26, T: 0.5, tip: 'W', keys: [
    { t: 0.055, by: -0.7, bp: -0.02, hy: -0.12, hz: 0.08, g: 1.45, R: [0.3, 1.2, 0.06], L: [-0.1, 1.34, -0.46], eR: 0.2 },
    { t: 0.115, by: 0.7, bp: -0.2, hy: -0.16, hz: -0.14, g: 1.5, R: [0.03, 1.36, -0.98], L: [-0.42, 1.24, 0.12], a: [0.15, 0, 0.22, -0.6], b: [-0.13, 0, -0.4, 0] },
    { t: 0.17, by: 0.76, bp: -0.22, R: [0.02, 1.35, -1.0] },
    { t: 0.3, by: 0.0, bp: -0.1, hz: -0.02, R: [0.2, 1.26, -0.34], L: [-0.2, 1.3, -0.3], b: [-0.13, 0, -0.26, 0], a: [0.15, 0, 0.2, 0] }] },
  thrustup: { hit: 0.12, rec: 0.28, T: 0.52, tip: 'W', keys: [
    { t: 0.055, by: 0.5, bp: -0.3, hy: -0.26, g: 1.4, R: [-0.1, 0.98, -0.12], L: [-0.24, 1.3, -0.3], eR: 0.7 },
    { t: 0.12, by: 0.35, bp: -0.02, hy: -0.06, hz: -0.14, g: 1.5, R: [0.05, 1.62, -0.86], L: [-0.44, 1.1, 0.0], eR: 0.3, a: [0.15, 0, 0.16, -0.7], b: [-0.13, 0, -0.34, 0] },
    { t: 0.18, bp: 0.04, R: [0.05, 1.7, -0.84] },
    { t: 0.3, by: 0, hz: 0, R: [0.18, 1.34, -0.4], a: [0.15, 0, 0.2, 0] }] },
  spinthrust: { hit: 0.2, rec: 0.34, T: 0.58, tip: 'W', legs: 0.6, keys: [
    { t: 0.07, by: -0.4, hy: -0.2, sp: 0.6, g: 1.2, R: [0.26, 1.2, -0.02], L: [-0.2, 1.3, -0.3], a: [0.13, 0, 0.1, 0], b: [-0.12, 0, -0.1, 0] },
    { t: 0.145, by: -0.7, sp: 4.6, R: [0.28, 1.24, 0.06] },
    { t: 0.2, by: 0.72, bp: -0.22, hy: -0.16, hz: -0.14, sp: 6.2832, g: 1.5, R: [0.02, 1.4, -1.0], L: [-0.44, 1.2, 0.1], a: [0.15, 0, 0.24, -0.6], b: [-0.13, 0, -0.4, 0] },
    { t: 0.34, by: 0.5, R: [0.06, 1.38, -0.86] }] },
  lunge: { fin: 1, hit: 0.18, rec: 0.42, T: 0.74, tip: 'W', legs: 1, keys: [
    { t: 0.1, by: -0.95, bp: 0.06, hy: -0.16, hz: 0.16, g: 1.45, R: [0.36, 1.28, 0.2], L: [0.0, 1.3, -0.42], eR: 0.6, a: [0.16, 0, 0.28, 0], b: [-0.13, 0.12, -0.05, 0.2] },
    { t: 0.18, by: 0.75, bp: -0.42, hy: -0.36, hz: -0.3, g: 1.5, R: [0.02, 1.2, -1.22], L: [-0.5, 1.24, 0.24], eL: 0.4, a: [0.17, 0, 0.42, -0.9], b: [-0.13, 0, -0.74, 0] },
    { t: 0.26, by: 0.82, bp: -0.46, hy: -0.39, hz: -0.34, R: [0.02, 1.18, -1.26] },
    { t: 0.42, by: 0.7, hy: -0.33, hz: -0.28, R: [0.04, 1.2, -1.12] }] },
  // ---- casting: the effect is already on its way when these start, so contact comes at once
  c_water: { cast: 1, hit: 0.05, rec: 0.3, T: 0.52, keys: [   // both palms push a wave
    { t: 0.05, by: 0, bp: -0.16, hy: -0.16, hz: -0.1, R: [0.1, 1.3, -0.72], L: [-0.1, 1.3, -0.72], eR: 0.5, eL: 0.5, b: [-0.14, 0, -0.32, 0], a: [0.16, 0, 0.26, -0.3] },
    { t: 0.12, R: [0.15, 1.36, -0.78], L: [-0.15, 1.36, -0.78], bp: -0.2 }, { t: 0.3, bp: -0.12, R: [0.19, 1.34, -0.66], L: [-0.19, 1.34, -0.66] }] },
  c_volt: { cast: 1, hit: 0.06, rec: 0.3, T: 0.54, keys: [   // called down from the sky, thrown with one finger
    { t: 0.035, by: -0.5, bp: 0.16, hy: 0.02, R: [0.2, 2.0, -0.1], L: [-0.3, 1.0, 0.05], eR: 0.3 },
    { t: 0.1, by: 0.5, bp: -0.2, hy: -0.18, hz: -0.1, R: [0.03, 1.42, -0.9], L: [-0.4, 1.15, 0.2], b: [-0.13, 0, -0.32, 0], a: [0.15, 0, 0.24, -0.5] }, { t: 0.3, R: [0.03, 1.46, -0.86] }] },
  c_ice: { cast: 1, hit: 0.06, rec: 0.3, T: 0.54, keys: [   // arms crossed, flung wide
    { t: 0.04, by: 0, bp: -0.14, hy: -0.1, R: [-0.16, 1.3, -0.4], L: [0.16, 1.36, -0.42], eR: 0.6, eL: 0.6 },
    { t: 0.12, bp: 0.12, hy: -0.04, R: [0.62, 1.42, -0.46], L: [-0.62, 1.42, -0.46], eR: 0.5, eL: 0.5, b: [-0.16, 0, -0.24, 0] }, { t: 0.3, bp: 0.06, R: [0.66, 1.36, -0.34], L: [-0.66, 1.36, -0.34] }] },
  c_fire: { cast: 1, hit: 0.05, rec: 0.3, T: 0.54, keys: [   // a dragon punch from the hip
    { t: 0.03, by: -0.6, bp: -0.12, hy: -0.2, R: [0.28, 1.0, 0.0], L: [-0.08, 1.35, -0.45] },
    { t: 0.09, by: 0.75, bp: -0.22, hy: -0.18, hz: -0.14, R: [0.0, 1.38, -0.98], L: [-0.26, 1.08, 0.08], b: [-0.13, 0, -0.38, 0], a: [0.16, 0, 0.26, -0.6] }, { t: 0.3, by: 0.66, R: [0.02, 1.38, -0.92] }] },
  c_earth: { cast: 1, hit: 0.07, rec: 0.34, T: 0.6, legs: 0.7, keys: [   // a stomp, and both fists pull the ground up
    { t: 0.045, by: 0, bp: -0.4, hy: -0.34, R: [0.24, 0.62, -0.46], L: [-0.24, 0.62, -0.46], b: [-0.17, 0.0, -0.3, 0], a: [0.2, 0, 0.12, 0] },
    { t: 0.14, bp: 0.06, hy: -0.12, R: [0.26, 1.62, -0.48], L: [-0.26, 1.62, -0.48], eR: 0.4, eL: 0.4 }, { t: 0.34, R: [0.27, 1.6, -0.42], L: [-0.27, 1.6, -0.42] }] },
  c_spirit: { cast: 1, hit: 0.06, rec: 0.34, T: 0.6, keys: [   // a circle in the air, then let it go
    { t: 0.05, by: 0.3, hy: -0.04, R: [0.36, 1.86, -0.24], L: [-0.36, 0.95, -0.26], eR: 0.6, eL: 0.4 },
    { t: 0.13, by: -0.1, bp: -0.1, hy: -0.1, hz: -0.06, R: [0.08, 1.5, -0.78], L: [-0.08, 1.26, -0.74], eR: 0.4, eL: 0.4 }, { t: 0.34, bp: 0, R: [0.16, 1.54, -0.7], L: [-0.16, 1.22, -0.66] }] },
  c_web: { cast: 1, hit: 0.03, rec: 0.2, T: 0.42, keys: [   // a flick of the wrist, arm straight
    { t: 0.03, by: 0.55, bp: -0.08, hy: -0.1, R: [0.05, 1.56, -0.86], L: [-0.36, 1.1, 0.08], b: [-0.13, 0, -0.26, 0], a: [0.15, 0, 0.2, -0.3] }, { t: 0.09, R: [0.06, 1.68, -0.78] }, { t: 0.2, R: [0.07, 1.6, -0.74] }] },
  c_throw: { cast: 1, hit: 0.04, rec: 0.24, T: 0.48, keys: [   // overarm: released already, the arm follows through
    { t: 0.02, by: -0.1, bp: 0.02, R: [0.3, 1.86, -0.1], L: [-0.2, 1.4, -0.44], eR: 0.6 },
    { t: 0.08, by: 0.6, bp: -0.26, hy: -0.12, hz: -0.1, R: [0.08, 1.5, -0.88], L: [-0.4, 1.12, 0.08], b: [-0.13, 0, -0.32, 0], a: [0.15, 0, 0.2, -0.5] }, { t: 0.17, by: 0.85, bp: -0.34, R: [-0.26, 0.98, -0.6] }, { t: 0.26, R: [-0.3, 0.95, -0.4] }] },
};
for (const n in MV) {
  const m = MV[n]; m.name = n; let f = GF;
  m.t = m.keys.map(k => k.t); m.f = m.keys.map(k => (f = flat(f, k)));
  if (!m.dive && !m.cast) for (const q of m.f) {   // seen from five metres behind: lean further, stand wider and lower than a real fighter would
    q[IX.bp] = Math.max(-0.85, Math.min(0.5, q[IX.bp] * 1.3)); if (q[IX.hy] < 0) q[IX.hy] *= 1.15;
    for (const c of [IX.az, IX.bz]) q[c] *= 1.25;
  }
}
// what follows what, per class of weapon. The last one is the finisher (fists have two, turn about).
const CHAINS = { fists: ['cross', 'hook', 'backfist', 'uppercut'], light: ['slash', 'slashback', 'spin', 'slam'], two: ['slash', 'slashback', 'spin', 'slam'], poke: ['thrust', 'thrustup', 'spinthrust', 'lunge'], whirl: ['spin', 'slashback', 'spin', 'slam'] };
const CLASS = { baguette: 'light', chicken: 'light', pillow: 'light', fish: 'light', pan: 'light', pin: 'light', guitar: 'two', rake: 'two', noodle: 'two', plunger: 'poke', selfie: 'poke', yoyo: 'poke', tether: 'whirl' };
const HEAVY = { guitar: 1.18, rake: 1.12, pan: 1.06, tether: 1.06, chicken: 0.96, plunger: 0.96 };
// how a shooter is held: throw (nothing to aim along), pistol, long (both hands on it), zooka (on the shoulder), mouth
const GUNS = { straw: 'mouth', launcher: 'long', cannon: 'long', sniper: 'long', potato: 'long', chickenl: 'long', popper: 'pistol', bubble: 'pistol', grenade: 'throw', boomer: 'throw', gnomezooka: 'zooka', blower: 'long' };
const CAST_COL = { water: 0x58c8ff, volt: 0xffe45c, ice: 0xb4f2ff, fire: 0xff7a2a, earth: 0xd09a56, spirit: 0xb79cff, web: 0xffffff, throw: 0xffe9b0 };

// ------------------------------------------------------------------ the effect batch: one quad, many instances
// kinds: 0 star flash, 1 ring, 2 ground crack, 3 reach crescent, 4 spark (flies and falls), 5 speed lines (whole screen),
// 6 soft glow, 7 thrust lance
const FX_VS = `
attribute vec3 iPos; attribute vec4 iQ; attribute vec2 iS; attribute vec3 iC; attribute vec4 iD; attribute vec2 iP;
uniform float uT;
varying vec2 vU; varying vec3 vC; varying vec4 vD; varying vec2 vP; varying float vK;
vec3 rot(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  float age = uT - iD.y, k = age / max(iD.z, 0.001);
  vU = position.xy; vC = iC; vD = iD; vP = iP; vK = k;
  if (k < 0.0 || k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  int kind = int(iD.x + 0.5);
  if (kind == 5) { gl_Position = vec4(position.xy, -0.999, 1.0); return; }
  if (kind == 4 || kind == 7) {   // stretched along its flight
    vec3 v = iQ.xyz, p = iPos;
    vec3 vn = v;
    if (kind == 4) { float dr = 1.0 - exp(-age * 5.0); p += v * dr * 0.2; p.y -= iQ.w * age * age; vn = v * exp(-age * 5.0) + vec3(0.0, -2.0 * iQ.w * age, 0.0); }
    vec4 m = modelViewMatrix * vec4(p, 1.0);
    vec3 d = normalize((modelViewMatrix * vec4(vn, 0.0)).xyz + vec3(0.0001, 0.0, 0.0));
    vec3 s = normalize(cross(d, normalize(m.xyz)));
    float len = kind == 4 ? iS.x * (0.35 + 0.65 * (1.0 - k)) : iS.x;
    m.xyz += d * position.x * len + s * position.y * iS.y * (kind == 4 ? 1.0 - k * 0.6 : 1.0);
    gl_Position = projectionMatrix * m; return;
  }
  if (kind == 0 || kind == 6) {   // faces you, a touch nearer than what it covers
    vec4 m = modelViewMatrix * vec4(iPos, 1.0);
    float c = cos(iP.x), s = sin(iP.x), z = kind == 0 ? 0.6 + 0.5 * (1.0 - (1.0 - k) * (1.0 - k)) : 0.75 + 0.5 * k;
    m.xy += mat2(c, s, -s, c) * position.xy * iS * z;
    m.xyz *= 1.0 - 0.5 / max(length(m.xyz), 1.0);
    gl_Position = projectionMatrix * m; return;
  }
  float g = kind == 1 ? 0.25 + 0.75 * (1.0 - (1.0 - k) * (1.0 - k) * (1.0 - k)) : 1.0;
  vec4 mv = modelViewMatrix * vec4(iPos + rot(iQ, vec3(position.x * iS.x * g, position.y * iS.y * g, 0.0)), 1.0);
  mv.xyz *= 0.986;   // a touch nearer, same place on the screen: never fights the road for depth
  gl_Position = projectionMatrix * mv;
}`;
const FX_FS = `
varying vec2 vU; varying vec3 vC; varying vec4 vD; varying vec2 vP; varying float vK;
uniform float uAsp;
float h1(float n) { return fract(sin(n * 91.345 + floor(vD.w + 0.5) * 17.13) * 43758.5453); }   // whole numbers: an interpolated seed gives every pixel its own dice
void main() {
  int kind = int(vD.x + 0.5);
  float k = clamp(vK, 0.0, 1.0), r = length(vU), a = 0.0, cov = 0.0; vec3 c = vC;
  if (kind == 0) {   // a burst: long and short spikes round a white heart
    float an = atan(vU.y, vU.x), s = abs(cos(an * 4.0)), s2 = abs(cos(an * 2.0 + 0.6));
    float edge = 0.2 + 0.4 * s * s * s * s * s * s + 0.38 * s2 * s2 * s2 * s2 * s2 * s2 * s2 * s2;
    edge *= 1.0 - 0.45 * k;
    float in1 = 1.0 - smoothstep(edge * 0.75, edge, r), ink = 1.0 - smoothstep(edge * 0.95, edge * 1.12 + 0.02, r);
    float hot = 1.0 - smoothstep(0.0, edge * 0.8, r);
    c = mix(vC * 1.15, vec3(1.7), hot); a = in1 * (1.0 - k * k); cov = max(a, ink * 0.55 * (1.0 - k * k));
  } else if (kind == 1) {   // shock ring
    float w = 0.05 + 0.13 * (1.0 - k), d = abs(r - 0.86) / w, b = max(0.0, 1.0 - d);
    a = b * b * (1.0 - k); c = mix(vC, vec3(1.5), b * 0.6); cov = a * 0.7;
  } else if (kind == 2) {   // cracked ground: branching dark lines, glowing for a moment
    float an = atan(vU.y, vU.x), n = 7.0, best = 0.0;
    for (int i = 0; i < 7; i++) {
      float fi = float(i), a0 = (fi + 0.6 * h1(fi)) / n * 6.2832 - 3.1416, len = 0.55 + 0.42 * h1(fi + 9.0);
      float wob = 0.16 * sin(r * 9.0 + fi * 2.1) + 0.07 * sin(r * 23.0 + fi * 5.0), da = abs(mod(an - a0 - wob * r + 3.1416, 6.2832) - 3.1416);
      float w = (0.055 * (1.0 - r / len) + 0.006) / max(r, 0.08);
      if (r < len) best = max(best, 1.0 - smoothstep(w * 0.55, w, da));
      float a1 = a0 + 0.3 * (r - 0.3) * (h1(fi + 4.0) > 0.5 ? 3.0 : -3.0), db = abs(mod(an - a1 - wob * r + 3.1416, 6.2832) - 3.1416);
      if (r > 0.3 && r < len * 0.85) best = max(best, 0.9 * (1.0 - smoothstep(w * 0.4, w * 0.8, db)));
    }
    best = max(best, (1.0 - smoothstep(0.05, 0.16, r)) * 0.8);
    float open = smoothstep(r * 0.9, r * 0.9 + 0.12, k * 14.0), fade = 1.0 - smoothstep(0.55, 1.0, k), heat = max(0.0, 1.0 - k * 9.0);
    a = best * open * fade; c = mix(vec3(0.05, 0.045, 0.06), vC * 1.5, heat); cov = a * 0.85; a = cov;
  } else if (kind == 3) {   // the swing's reach: a thin bright edge flying out, soft inside
    float an = atan(vU.y, vU.x), half_ = vP.x, sweep = 1.0 - (1.0 - k) * (1.0 - k), rr = 0.55 + 0.4 * sweep;
    float side = half_ > 3.1 ? 1.0 : 1.0 - smoothstep(half_ * 0.55, half_, abs(an));
    float d = r - rr, lead = exp(-d * d * 1800.0), tail = d < 0.0 ? exp(d * 9.0) * 0.22 : 0.0;
    float streak = 0.75 + 0.25 * sin(an * 26.0 + vD.w * 6.0);
    a = side * (lead + tail * streak) * (1.0 - k) * (1.0 - smoothstep(0.96, 1.0, r)); c = mix(vC, vec3(1.6), lead * 0.7); cov = a * 0.55;
  } else if (kind == 4) {
    float x = vU.x * 0.5 + 0.5, b = 1.0 - abs(vU.y) / max(0.04, x);
    a = max(0.0, b) * x * (1.0 - k * k); c = mix(vC, vec3(1.8), x * x * max(0.0, b) * 0.5); cov = a * 0.8;
  } else if (kind == 5) {   // speed lines: only round the edge
    vec2 q = vU * vec2(uAsp, 1.0); float an = atan(q.y, q.x) * 13.0, id = floor(an), f = fract(an), rn = h1(id), rr = length(vU);
    float w = 0.12 + 0.3 * rn, st = 0.86 + 0.35 * h1(id + 40.0);
    float ln = (1.0 - smoothstep(w * 0.5, w, abs(f - 0.5) * 2.0)) * smoothstep(st, st + 0.35, rr) * step(0.35, h1(id + 80.0));
    a = ln * 0.5 * (1.0 - k) * vP.x; c = vec3(1.2); cov = a;
  } else if (kind == 6) {
    float b = max(0.0, 1.0 - r); a = b * b * (1.0 - k); c = mix(vC, vec3(1.4), b * b * b * b * 0.7); cov = a * 0.75;
  } else {   // 7: a lance of light along a thrust
    float x = vU.x * 0.5 + 0.5, w = 0.5 * x * (1.0 - x) * 4.0 * (1.0 - 0.5 * k) + 0.02, b = max(0.0, 1.0 - abs(vU.y) / w);
    float run = smoothstep(k * 1.3 - 0.45, k * 1.3, x); a = b * b * run * (1.0 - k); c = mix(vC, vec3(1.6), b * b); cov = a * 0.5;
  }
  if (a < 0.003 && cov < 0.003) discard;
  gl_FragColor = vec4(c * a, cov);
}`;
const TR_VS = 'attribute vec2 iU; varying vec2 vU; void main() { vU = iU; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const TR_FS = `
varying vec2 vU; uniform vec3 uC; uniform float uA;
void main() {   // x: 0 = now, 1 = oldest; y: 0 = the hand's side, 1 = the tip
  float age = clamp(vU.x, 0.0, 1.0), y = clamp(vU.y, 0.0, 1.0), f = (1.0 - age) * (1.0 - age);
  float edge = exp(-(1.0 - y) * 7.0), body = y * y * 0.55, top = 1.0 - smoothstep(0.96, 1.0, y);
  float streak = 0.8 + 0.2 * sin(y * 34.0);
  float a = (edge + body * streak) * f * uA * (0.35 + 0.65 * top);
  vec3 c = mix(uC, vec3(1.7), clamp(edge * (1.0 - age), 0.0, 1.0));
  if (a < 0.004) discard;
  gl_FragColor = vec4(c * a, min(0.8, a * 0.62));
}`;

function create(env) {
  const { THREE, scene, camera, player, CHAR_K, LOW, PERF, hipsAt, skateLegs, standAt } = env;
  const S = { MV, CHAINS, CLASS, GUNS };
  const fxq = () => LOW ? Math.min(1, PERF.fxq == null ? 1 : PERF.fxq) : PERF.fxq == null ? 3 : PERF.fxq;
  let T = 0;                                       // effect clock (game time)
  // ------------------------------------------------------------------ playing a move
  let cur = null, step = -1, kickTurn = 0, lastEnd = -9, clock = 0, w = 0, diveWait = null, muzzle = null, recoil = 0, recoilV = 0, shootT = 0, shootKind = null;
  const ch = Float32Array.from(GF), from = Float32Array.from(GF);
  const wrap = a => a - Math.round(a / 6.283185) * 6.283185;
  function start(name, o) {
    const mv = MV[name];
    if (cur && w > 0.05) { from.set(ch); from[IX.sp] = wrap(from[IX.sp]); }
    else { from.set(GF); if (!o.cast) { from[IX.Ry] = 1.15; from[IX.Ly] = 1.15; from[IX.hy] = -0.03; } }
    cur = { mv, t: 0, k: 1 / (o.slow || 1), w0: w, o, waved: false, landed: false, col: o.col || 0xffc21f };
    trail.n = 0;
    return cur;
  }
  // o: {kind (weapon mesh or null), reach, arc, cd, fast, air, sprint, dodge, col}
  S.swing = function (o) {
    const cls = !o.kind ? 'fists' : o.arc >= 300 ? 'whirl' : CLASS[o.kind] || (o.arc && o.arc <= 70 ? 'poke' : 'light');
    const list = CHAINS[cls];
    step = clock - lastEnd < 0.34 || (cur && !cur.mv.cast) ? (step + 1) % list.length : 0;
    let name = list[step];
    if (name === 'uppercut' && (kickTurn = 1 - kickTurn) === 0) name = 'heelkick';
    if (o.air) { name = o.kind ? 'diveslam' : 'divefist'; step = -1; }
    else if (o.dodge && step === 0) name = o.kind ? 'rise' : 'uppercut';
    else if (o.sprint && step === 0) name = !o.kind ? 'superman' : cls === 'poke' ? 'lunge' : 'dash';
    const slow = (o.fast ? 0.4 : 1) * (HEAVY[o.kind] || 1);
    o.cls = cls; o.slow = slow; o.two = cls === 'two';
    start(name, o);
    lastEnd = clock + MV[name].rec * slow;
    return S.info();
  };
  S.cast = function (kind) { const n = MV['c_' + kind] ? 'c_' + kind : 'c_throw'; start(n, { cast: kind, col: CAST_COL[kind] || 0xffffff }); shootT = 0; muzzle = { cast: 1, col: CAST_COL[kind] || 0xffffff }; };
  // a shot leaves whatever you hold: recoil through the arms, a flash at the muzzle
  S.shoot = function (kind, power, col) {
    const g = GUNS[kind] || 'pistol';
    if (g === 'throw') { S.cast('throw'); muzzle = null; return; }
    if (cur && cur.mv.cast) cur = null;
    shootKind = kind; shootT = 0.42; recoilV += 9 + 9 * Math.min(1, power || 0.4); muzzle = { col: col || 0xffd27a, p: power || 0.4 };
  };
  S.gunHold = kind => GUNS[kind] || null;
  S.cancel = function () { if (cur) { cur.stop = 1; } diveWait = null; };
  S.busy = () => !!cur && !cur.stop;
  S.left = () => cur && !cur.stop ? Math.max(0, cur.mv.T - cur.t) / cur.k : 0;
  S.impactIn = () => cur && !cur.stop && !cur.mv.cast ? Math.max(0, cur.mv.hit - cur.t) / cur.k : 0;
  S.info = () => cur ? { name: cur.mv.name, step, fin: !!cur.mv.fin, slam: !!cur.mv.slam, dive: !!cur.mv.dive, cls: cur.o.cls, col: cur.col, heavy: (HEAVY[cur.o.kind] || 0.9), t: cur.t, w } : null;
  S.weight = () => w;

  function sample(mv, t) {   // a smooth curve through the keys (non-uniform Catmull-Rom); the first key is wherever you were
    const ts = mv.t, F = mv.f, n = ts.length;
    if (t >= ts[n - 1]) { ch.set(F[n - 1]); return; }
    let i = 0; while (t > ts[i]) i++;
    const t1 = i ? ts[i - 1] : 0, t2 = ts[i], P1 = i ? F[i - 1] : from, P2 = F[i], P0 = i > 1 ? F[i - 2] : i ? from : P1, P3 = i + 1 < n ? F[i + 1] : P2;
    const t0 = i > 1 ? ts[i - 2] : i ? 0 : t1 - 0.05, t3 = i + 1 < n ? ts[i + 1] : t2 + 0.05, d = t2 - t1, x = (t - t1) / d, x2 = x * x, x3 = x2 * x;
    const h00 = 2 * x3 - 3 * x2 + 1, h10 = x3 - 2 * x2 + x, h01 = -2 * x3 + 3 * x2, h11 = x3 - x2;
    for (let c = 0; c < N; c++) {
      const m1 = i ? (P2[c] - P0[c]) / (t2 - t0) * d : 0, m2 = i + 1 < n ? (P3[c] - P1[c]) / (t3 - t1) * d : 0;
      ch[c] = h00 * P1[c] + h10 * m1 + h01 * P2[c] + h11 * m2;
    }
  }

  // ------------------------------------------------------------------ arms that reach a point
  const SH_X = 0.19, SH_Y = 1.425, HIP = 0.92, UP = 0.29, FO = 0.335;
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), pol = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qi = new THREE.Quaternion(), mA = new THREE.Matrix4(), mB = new THREE.Matrix4();
  const X = new THREE.Vector3(1, 0, 0), handAt = new THREE.Vector3(), wdir = new THREE.Vector3();
  // (x, y, z) on the figure -> in the trunk's own frame
  function toBody(u, out, x, y, z) { out.set(x, y, z).sub(u.body.position); if (u.model) out.y -= HIP; return out.applyQuaternion(qi.copy(u.body.quaternion).invert()); }
  function armTo(u, side, tgt, out, k) {   // tgt in the trunk's frame; out = elbow lifted sideways 0..1; k = blend
    const arm = side > 0 ? u.armR : u.armL, el = side > 0 ? u.elbowR : u.elbowL;
    v1.copy(tgt); v1.x -= side * SH_X; v1.y -= u.model ? SH_Y - HIP : SH_Y;
    const d = Math.min(UP + FO - 0.004, Math.max(0.16, v1.length())); v1.normalize();
    const e = Math.acos(Math.max(-1, Math.min(1, (d * d - UP * UP - FO * FO) / (2 * UP * FO))));
    pol.set(side * (0.35 + 1.2 * out), -0.9 + 0.95 * out, 0.42 + 0.15 * out);   // where the elbow points
    // the arm's own frame: hand h0, elbow on +z of the line; matched to the wanted frame
    v2.set(0, -UP - FO * Math.cos(e), -FO * Math.sin(e)).normalize();
    v3.set(0, 0, 1).addScaledVector(v2, -v2.z).normalize();
    mA.makeBasis(v2, v3, wdir.crossVectors(v2, v3));
    pol.addScaledVector(v1, -pol.dot(v1)); if (pol.lengthSq() < 1e-4) pol.set(side, 0, 0.2).addScaledVector(v1, -side * v1.x); pol.normalize();
    mB.makeBasis(v1, pol, wdir.crossVectors(v1, pol));
    q1.setFromRotationMatrix(mB.multiply(mA.transpose()));
    if (k < 0.999) { arm.quaternion.slerp(q1, k); el.rotation.x += (e - el.rotation.x) * k; el.rotation.y *= 1 - k; el.rotation.z *= 1 - k; }
    else { arm.quaternion.copy(q1); el.rotation.set(e, 0, 0); }
  }
  // the way the held thing points, and where the fist is, in the trunk's frame (after armTo)
  function weaponLine(u, g) {
    q2.copy(u.armR.quaternion).multiply(q1.setFromAxisAngle(X, u.elbowR.rotation.x));
    wdir.set(0, -Math.sin(g), -Math.cos(g)).applyQuaternion(q2);
    handAt.set(0, -FO, 0).applyQuaternion(q2); v1.set(0, -UP, 0).applyQuaternion(u.armR.quaternion); handAt.add(v1);
    handAt.x += SH_X; handAt.y += u.model ? SH_Y - HIP : SH_Y;
  }
  const tw = new THREE.Vector3(), lq = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()], LEGS = ['legL', 'kneeL', 'footL', 'legR', 'kneeR', 'footR'];
  S.GRIP = -0.3;   // how a carried weapon sits in the fist
  // ctx: {speed, stride (u.hip / u.ft are this frame's), air, weapon (mesh or null), dodgeK}
  S.pose = function (u, body, dt, ctx) {
    clock += dt;
    u.tw = u.tw || new THREE.Vector3(); u.tw.set(0, 0, 0); u.fist = 0;
    recoilV += (-recoil * 420 - recoilV * 26) * Math.min(dt, 0.03); recoil = Math.max(-0.2, Math.min(1, recoil + recoilV * Math.min(dt, 0.03)));
    if (shootT > 0) shootT -= dt;
    const wm = ctx.weapon;
    if (!cur) { w = 0; if (wm) wm.rotation.x = -S.GRIP; return false; }
    cur.t += dt * cur.k;
    const mv = cur.mv, t = cur.t;
    // how much of it shows: in over the wind-up, out through the recovery (or quickly when a dodge cuts it short)
    let want = t < 0.05 ? cur.w0 + (1 - cur.w0) * (t / 0.05) : 1;
    if (t > mv.rec) { const x = Math.min(1, (t - mv.rec) / (mv.T - mv.rec)); want = 1 - x * x * (3 - 2 * x); }
    if (cur.stop) { cur.stopW = cur.stopW == null ? Math.min(w, 1) : cur.stopW - dt * 11; want = Math.min(want, cur.stopW); }
    w = Math.max(0, Math.min(1, want)) * (1 - (ctx.dodgeK || 0));
    sample(mv, t);
    if (t >= mv.T || (cur.stop && want <= 0)) { cur = null; w = 0; if (wm) { wm.rotation.x = -S.GRIP; wm.position.y = -0.03; } return false; }
    if (w <= 0.001) return true;
    const c = n => ch[IX[n]], B = u.body, mvK = Math.min(1, ctx.speed / 3), still = 1 - mvK, legK = ctx.air ? (mv.legs || 0) : Math.max(still, mv.legs || 0), W1 = 1 - w;
    body.rotation.y += wrap(c('sp')) * (t > mv.rec || cur.stop ? w : 1);
    // the trunk
    const rx = B.rotation.x, ry = B.rotation.y, rz = B.rotation.z;
    B.rotation.set(rx * W1 + (c('bp') + rx * 0.45 * mvK) * w, ry * W1 + c('by') * w, rz * W1 + (c('br') + rz * 0.5 * mvK) * w);
    // hips and feet
    const ik = u.ft && u.footL && u.hip && (!ctx.air || mv.legs);
    if (ik) {
      const h = u.hip, F = u.ft, on = ctx.stride, kl = on ? w * legK : legK;
      if (!on) { LEGS.forEach((n, i) => lq[i].copy(u[n].quaternion)); h.x = 0; h.y = -0.022; h.z = 0; }
      h.x += (c('hx') - h.x) * w * Math.max(still, legK); h.y += (c('hy') - h.y) * w * Math.max(0.4, legK); h.z += (c('hz') - h.z) * w * Math.max(still, legK);
      for (let i = 0; i < 2; i++) {
        const f = F[i], o = i ? IX.ax : IX.bx;   // u.ft[0] is the left foot
        f.x += (ch[o] - f.x) * kl; f.y += (Math.max(0, ch[o + 1]) - f.y) * kl; f.z += (ch[o + 2] - f.z) * kl; f.pitch += (ch[o + 3] - f.pitch) * kl; f.yaw += ((i ? -0.35 : 0.05) - f.yaw) * kl;
      }
      const px = B.position.x, py = B.position.y, pz = B.position.z;
      hipsAt(u); skateLegs(u);
      if (!on) { B.position.set(px + (B.position.x - px) * w, py + (B.position.y - py) * w, pz + (B.position.z - pz) * w); LEGS.forEach((n, i) => { const q = u[n].quaternion; q.copy(lq[i].slerp(q, w)); }); }
    }
    // the head stays on the target while the shoulders turn under it
    const H = u.head.rotation, spinning = Math.abs(wrap(c('sp'))) > 0.6;
    H.y = H.y * W1 + (spinning ? 0 : -Math.max(-0.95, Math.min(0.95, c('by') * 0.85))) * w; H.x += -c('bp') * 0.7 * w; H.z += -c('br') * 0.6 * w;
    // arms
    toBody(u, tw, c('Rx'), c('Ry'), c('Rz')); armTo(u, 1, tw, clamp01(c('eR')), w);
    const g = c('g');
    let gg = g;
    if (wm) {
      const lev = mv.slam ? clamp01((t - mv.hit + 0.055) / 0.055) : mv.wave == null && mv.tip === 'W' ? clamp01((g - 1.38) * 9) : 0;
      if (lev) {   // a thrust: the point goes at the target, a slam: into the ground, whatever the arm does
        q2.copy(u.body.quaternion).multiply(u.armR.quaternion).multiply(q1.setFromAxisAngle(X, u.elbowR.rotation.x)).invert();
        v2.set(0, mv.slam ? -0.62 : 0.04, -1).applyQuaternion(q2); gg += (Math.atan2(-v2.y, -v2.z) - g) * lev;
      }
      wm.rotation.x = -(S.GRIP * W1 + gg * w);
    }
    if (cur.o.two && wm) { weaponLine(u, gg); tw.copy(handAt).addScaledVector(wdir, 0.24); armTo(u, -1, tw, clamp01(c('eL')), w); }
    else { toBody(u, tw, c('Lx'), c('Ly'), c('Lz')); armTo(u, -1, tw, clamp01(c('eL')), w); }
    if (!cur.o.kind && !mv.cast) u.fist = w;
    u.tw.set(c('bp') * 0.45 * w, c('by') * 0.5 * w, 0);   // a real model bends and twists through its spine (cft-world syncModels)
    // a yo-yo leaves the hand on its string
    if (wm && cur.o.kind === 'yoyo') { const x = Math.max(0, Math.min(1, (t - 0.06) / (mv.hit - 0.06))), y = Math.max(0, Math.min(1, (t - mv.hit - 0.03) / 0.16)), out = (x * x) * (1 - y * y * (3 - 2 * y)) * Math.max(0, cur.o.reach - 1.2) / CHAR_K; wm.position.set(0, -0.03 - Math.sin(g) * out, -0.02 - Math.cos(g) * out); strand(u, wm, out > 0.15); }
    return true;
  };
  const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
  let string = null;
  function strand(u, wm, on) {   // the yo-yo's string, from the fist to the yo-yo
    if (!string) { string = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 5), new THREE.MeshBasicMaterial({ color: 0xf4f1ea, fog: false })); string.frustumCulled = false; }
    if (string.parent !== wm.parent) wm.parent.add(string);
    string.visible = on; if (!on) return;
    string.position.copy(wm.position).multiplyScalar(0.5); string.scale.y = wm.position.length(); string.quaternion.setFromUnitVectors(v1.set(0, 1, 0), v2.copy(wm.position).normalize());
  }
  // ------------------------------------------------------------------ aiming and shooting
  // k = how far the sight is up, el = up (+) or down along the sight, kind = what is in the hand (null: an open palm)
  S.aimPose = function (u, body, k, el, kind, wm) {
    const sh = shootT > 0 && kind && GUNS[kind] ? Math.min(1, shootT / 0.16) : 0;
    k = Math.max(k, sh);
    if (k < 0.02 || (cur && w > 0.5)) return false;
    const hold = kind ? GUNS[kind] || 'melee' : 'palm', cy = Math.cos(el), sy = Math.sin(el), rc = recoil, B = u.body;
    const side = hold === 'long' || hold === 'zooka' ? 0.42 : hold === 'mouth' ? 0 : 0.2;   // both-handed: the left shoulder leads
    B.rotation.y += (-side - B.rotation.y) * k; B.rotation.x += (-0.04 + rc * 0.2 - B.rotation.x) * k * 0.8;
    u.head.rotation.y += (side * 0.9 - u.head.rotation.y) * k; u.head.rotation.x += (el * 0.6 - rc * 0.12 - u.head.rotation.x) * k;
    let ax = 0.1, ay = 1.42, az = 0, r = 0.62;
    if (hold === 'long') { ax = 0.15; ay = 1.3; r = 0.24; } else if (hold === 'zooka') { ax = 0.24; ay = 1.44; r = 0.24; } else if (hold === 'mouth') { ax = 0.03; ay = 1.55; r = 0.2; } else if (hold === 'melee') { ax = 0.24; ay = 1.2; r = 0.34; }
    r -= rc * 0.16;
    const Rx = ax, Ry = ay + sy * r + rc * 0.05, Rz = az - cy * r;
    toBody(u, tw, Rx, Ry, Rz); armTo(u, 1, tw, hold === 'zooka' ? 0.7 : hold === 'long' ? 0.35 : 0.15, k);
    if (wm && hold !== 'melee') {   // the barrel lies along the sight, whatever the arm does
      q2.copy(u.body.quaternion).multiply(u.armR.quaternion).multiply(q1.setFromAxisAngle(X, u.elbowR.rotation.x)).invert();
      v2.set(0, sy + rc * 0.16, -cy).applyQuaternion(q2); wm.rotation.x = -(S.GRIP * (1 - k) + Math.atan2(-v2.y, -v2.z) * k);
    }
    if (hold === 'long' || hold === 'zooka') toBody(u, tw, Rx - 0.03, Ry + sy * 0.4 - 0.02, Rz - cy * 0.4);
    else if (hold === 'pistol') toBody(u, tw, Rx - 0.05, Ry - 0.05, Rz + 0.05);
    else if (hold === 'mouth') toBody(u, tw, -0.2, 1.05, 0.02);
    else toBody(u, tw, -0.2, 1.32, -0.3);
    armTo(u, -1, tw, hold === 'pistol' ? 0.35 : 0.15, k);
    u.tw.set(0, -side * 0.4 * k, 0);
    return true;
  };

  // the fire extinguisher (2026-12-28): the right fist carries the cylinder by its handle at the hip and squeezes the lever,
  // the left points the nozzle where the foam goes; a planted, leaning stance that shakes with the pressure.
  // k = how far it is out (0..1), p = pressure (0..1, the squeeze), el = up or down
  S.sprayPose = function (u, k, p, el, t) {
    if (k < 0.02) return false;
    const B = u.body, j = p * (Math.sin(t * 71) * 0.6 + Math.sin(t * 113) * 0.4), sweep = Math.sin(t * 3.1) * 0.05 * p, cy = Math.cos(el), sy = Math.sin(el);
    B.rotation.y += (0.3 + sweep - B.rotation.y) * k; B.rotation.x += (-0.1 + 0.07 * p + el * 0.12 + j * 0.012 - B.rotation.x) * k;   // it pushes you back
    u.head.rotation.y += (-0.24 - u.head.rotation.y) * k; u.head.rotation.x += (el * 0.55 + 0.04 - u.head.rotation.x) * k;
    toBody(u, tw, 0.27 + j * 0.006, 0.97 + p * 0.02 + j * 0.01, -0.13); armTo(u, 1, tw, 0.3, k);
    toBody(u, tw, -0.05 + sweep * 1.6 + j * 0.008, 1.2 + sy * 0.4 + j * 0.012, -cy * 0.44 + p * 0.04); armTo(u, -1, tw, 0.25, k);
    return true;
  };

  // a spray can (W.tagPose, cft-world.js): x, y = where on the wall the hand is, -1..1; shake 1 = rattling the can first
  S.tagPose = function (u, k, x, y, shake, t) {
    if (k < 0.02) return false;
    const B = u.body, r = shake * Math.sin(t * 46), tw2 = -x * 0.3;
    B.rotation.y += (tw2 - B.rotation.y) * k; B.rotation.x += (-0.06 * Math.max(0, y) * (1 - shake) - B.rotation.x) * k; B.rotation.z += (-x * 0.07 - B.rotation.z) * k;
    u.head.rotation.y += (-x * 0.25 + shake * 0.3 - u.head.rotation.y) * k; u.head.rotation.x += ((0.25 + y * 0.3) * (1 - shake) - 0.12 * shake - u.head.rotation.x) * k;
    toBody(u, tw, 0.12 + (x * 0.3 + 0.02) * (1 - shake) + 0.16 * shake, 1.2 + (0.3 + y * 0.42) * (1 - shake) + shake * (0.05 + r * 0.09), -0.44 + 0.16 * shake); armTo(u, 1, tw, 0.35, k);
    toBody(u, tw, -0.27, 0.98, -0.1); armTo(u, -1, tw, 0.5, k);   // the free hand rests near the hip
    return true;
  };

  // ------------------------------------------------------------------ the ribbon
  const TN = 18, SUB = 5, TV = (TN - 1) * SUB + 1;
  const trail = { n: 0, p: new Float32Array(TN * 6), t: new Float32Array(TN), dead: 1 };
  const tg = new THREE.BufferGeometry(), tPos = new THREE.BufferAttribute(new Float32Array(TV * 6), 3), tUv = new THREE.BufferAttribute(new Float32Array(TV * 4), 2), tIdx = [];
  tPos.setUsage(THREE.DynamicDrawUsage); tUv.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < TV - 1; i++) { const a = i * 2; tIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  tg.setAttribute('position', tPos); tg.setAttribute('iU', tUv); tg.setIndex(tIdx);
  const PRE = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
  const tMat = new THREE.ShaderMaterial(Object.assign({ vertexShader: TR_VS, fragmentShader: TR_FS, uniforms: { uC: { value: new THREE.Color(0xffc21f) }, uA: { value: 1 } } }, PRE));
  const tMesh = new THREE.Mesh(tg, tMat); tMesh.frustumCulled = false; tMesh.renderOrder = 7; tMesh.visible = false;
  scene.add(tMesh);
  const tipZ = new Map(), a3 = new THREE.Vector3(), b3 = new THREE.Vector3(), c3 = new THREE.Vector3(), d3 = new THREE.Vector3();
  function tipOf(wm, kind) { let z = tipZ.get(kind); if (z == null) { wm.geometry.computeBoundingBox(); z = wm.geometry.boundingBox.min.z; tipZ.set(kind, z); } return z; }
  const LIFE = 0.17;
  // once a frame, after the figure is posed and placed: where is the tip?
  S.trailTick = function (u, wm) {
    const wPos = (o, out) => { o.updateWorldMatrix(true, false); return out.setFromMatrixPosition(o.matrixWorld); };
    if (muzzle && !(muzzle.cast && cur && cur.t < cur.mv.hit)) {   // the flash: from the barrel's end, or between the hands
      const z = muzzle; muzzle = null;
      if (z.cast) { wPos(u.handR, a3); if (cur && /^(water|ice|earth|spirit)$/.test(cur.o.cast)) { wPos(u.handL, b3); a3.lerp(b3, 0.5); } a3.addScaledVector(fwd(d3), 0.2); add(1, 6, a3, null, 0.9, 0.9, z.col, 0.22); quat(d3, 1); add(1, 1, a3, q1, 0.75, 0.75, z.col, 0.3); sparks(a3, fwd(d3), z.col, 6, 4, 0.7); }
      else if (wm) { wm.updateWorldMatrix(true, false); a3.set(0, 0.04, tipOf(wm, shootKind)).applyMatrix4(wm.matrixWorld); const s = 0.32 + 0.4 * z.p; add(1, 0, a3, null, s, s, z.col, 0.09, Math.random() * 6); add(1, 6, a3, null, s * 1.3, s * 1.3, z.col, 0.14); quat(fwd(d3), 1); add(1, 1, a3, q1, s * 0.9, s * 0.9, 0xffffff, 0.24); sparks(a3, d3, z.col, 5, 6, 0.5); }
    }
    if (cur && !cur.mv.cast && w > 0.3 && !cur.stop) {
      const mv = cur.mv, t = cur.t, on = t > mv.hit - 0.06 && t < mv.hit + (mv.fin ? 0.13 : 0.1);
      if (on) {
        if (mv.tip === 'W' && wm) { wm.updateWorldMatrix(true, false); const z = tipOf(wm, cur.o.kind); a3.set(0, 0, z * 0.25).applyMatrix4(wm.matrixWorld); b3.set(0, 0, z * 1.08).applyMatrix4(wm.matrixWorld); const L = b3.distanceTo(a3); if (L < 0.6) b3.sub(a3).multiplyScalar(0.6 / Math.max(0.05, L)).add(a3); }
        else { wPos(mv.tip === 'a' ? u.footR : mv.tip === 'L' ? u.handL : u.handR, b3); d3.set(player.pos.x, b3.y - 0.05, player.pos.z); a3.copy(b3).sub(d3); const l = a3.length() || 1; c3.copy(a3).multiplyScalar(1 / l); a3.copy(b3).addScaledVector(c3, -0.24); b3.addScaledVector(c3, 0.09); }
        if (trail.n === TN) { trail.p.copyWithin(0, 6); trail.t.copyWithin(0, 1); trail.n--; }
        const o = trail.n * 6; trail.p[o] = a3.x; trail.p[o + 1] = a3.y; trail.p[o + 2] = a3.z; trail.p[o + 3] = b3.x; trail.p[o + 4] = b3.y; trail.p[o + 5] = b3.z; trail.t[trail.n++] = T;
        tMat.uniforms.uC.value.setHex(cur.col); tMat.uniforms.uA.value = mv.fin ? 1.15 : 0.95;
      }
      if (!cur.waved && t >= mv.hit) {   // the contact frame: how far it reaches
        cur.waved = true; S.waves++;
        const rch = cur.o.reach, f = fwd(d3);
        if (rch) {
          if (mv.wave != null) { q1.setFromAxisAngle(v1.set(0, 1, 0), player.face + Math.PI / 2); q2.setFromAxisAngle(X, -Math.PI / 2 + 0.0001); q1.multiply(qi.setFromAxisAngle(X, mv.wave)).multiply(q2); a3.set(player.pos.x, player.pos.y + (mv.wave > 1 ? 0.9 : 1.15) * CHAR_K, player.pos.z); const R = rch / 0.95; add(1, 3, a3, q1, R, R, cur.col, mv.fin ? 0.26 : 0.2, mv.wave > 1 ? 0.8 : Math.min(3.14159, (cur.o.arc || 160) * Math.PI / 360 * 1.15)); }
          else { a3.set(player.pos.x + f.x * (rch * 0.5 + 0.25), player.pos.y + 1.28 * CHAR_K, player.pos.z + f.z * (rch * 0.5 + 0.25)); q1.set(f.x, 0, f.z, 0); add(1, 7, a3, q1, rch * 0.5, mv.fin ? 0.5 : 0.32, cur.col, mv.fin ? 0.26 : 0.18); }
        }
        if (mv.slam && !mv.dive) S.slam(player.pos.x + f.x * 1.25, player.pos.z + f.z * 1.25, 1.5, cur.col);
        if (mv.dive) diveWait = { until: T + 1.2, col: cur.col };
      }
    }
    if (diveWait) { if (player.grounded) { const f = fwd(d3); S.slam(player.pos.x + f.x * 0.8, player.pos.z + f.z * 0.8, 2.1, diveWait.col); if (env.kick) env.kick(5, 0.3); diveWait = null; } else if (T > diveWait.until) diveWait = null; }
  };
  S.waves = 0;
  const fwd = out => out.set(-Math.sin(player.face), 0, -Math.cos(player.face));
  const quat = (dir, on) => { fwd(d3); return q1.setFromUnitVectors(v1.set(0, 0, 1), d3); };   // a disc facing the way you do
  function trailMesh() {
    while (trail.n && T - trail.t[0] > LIFE) { trail.p.copyWithin(0, 6); trail.t.copyWithin(0, 1); trail.n--; }
    const n = trail.n; tMesh.visible = n > 1;
    if (n < 2) return;
    const px = player.pos.x, py = player.pos.y + 1.3 * CHAR_K, pz = player.pos.z;
    const P = trail.p, A = tPos.array, U = tUv.array, V = (n - 1) * SUB + 1;
    for (let i = 0; i < V; i++) {
      const s = Math.min(n - 2, Math.floor(i / SUB)), x = (i - s * SUB) / SUB, x2 = x * x, x3 = x2 * x, i0 = Math.max(0, s - 1) * 6, i1 = s * 6, i2 = (s + 1) * 6, i3 = Math.min(n - 1, s + 2) * 6;
      const c0 = -0.5 * x3 + x2 - 0.5 * x, c1 = 1.5 * x3 - 2.5 * x2 + 1, c2 = -1.5 * x3 + 2 * x2 + 0.5 * x, c3_ = 0.5 * x3 - 0.5 * x2;
      const age = Math.min(1, (T - (trail.t[s] + (trail.t[s + 1] - trail.t[s]) * x)) / LIFE), o = i * 6;
      for (let c = 0; c < 6; c++) A[o + c] = P[i0 + c] * c0 + P[i1 + c] * c1 + P[i2 + c] * c2 + P[i3 + c] * c3_;
      for (let e = 0; e < 6; e += 3) {   // between two frames a fast tip travels an arc round you, not a straight line: keep its distance from the chest
        const l1 = Math.hypot(P[i1 + e] - px, P[i1 + e + 1] - py, P[i1 + e + 2] - pz), l2 = Math.hypot(P[i2 + e] - px, P[i2 + e + 1] - py, P[i2 + e + 2] - pz), ax = A[o + e] - px, ay = A[o + e + 1] - py, az = A[o + e + 2] - pz, l = Math.hypot(ax, ay, az);
        if (l > 0.15) { const m = Math.min(2, (l1 + (l2 - l1) * x) / l); A[o + e] = px + ax * m; A[o + e + 1] = py + ay * m; A[o + e + 2] = pz + az * m; }
      }
      for (let c = 0; c < 3; c++) A[o + c] += (A[o + 3 + c] - A[o + c]) * age * 0.75;   // it thins towards the tip as it ages
      const u = i * 4; U[u] = age; U[u + 1] = 0; U[u + 2] = age; U[u + 3] = 1;
    }
    tg.setDrawRange(0, (V - 1) * 6); tPos.needsUpdate = true; tUv.needsUpdate = true;
  }
  S.trailLen = () => trail.n;
  S.trailMesh = tMesh;

  // ------------------------------------------------------------------ the batch: [0] on the ground, under the attack shapes; [1] in the air
  const CAP = [12, 110], uT = { value: 0 }, uAsp = { value: 1.6 };
  const fMat = new THREE.ShaderMaterial(Object.assign({ vertexShader: FX_VS, fragmentShader: FX_FS, uniforms: { uT, uAsp } }, PRE));
  const batches = CAP.map((cap, i) => {
    const g = new THREE.InstancedBufferGeometry(), at = {};
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [n, s] of [['iPos', 3], ['iQ', 4], ['iS', 2], ['iC', 3], ['iD', 4], ['iP', 2]]) { at[n] = new THREE.InstancedBufferAttribute(new Float32Array(cap * s), s); at[n].setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, at[n]); }
    for (let k = 0; k < cap; k++) at.iD.setXYZW(k, 0, -99, 0.01, 0);
    g.instanceCount = cap;
    const m = new THREE.Mesh(g, fMat); m.frustumCulled = false; m.renderOrder = i ? 8 : 3; m.visible = false; scene.add(m);
    return { at, cap, next: 0, until: -1, m };
  });
  const col = new THREE.Color();
  function add(b, kind, p, q, sx, sy, hex, life, p0) {
    const B = batches[b], i = B.next, A = B.at; B.next = (i + 1) % B.cap;
    A.iPos.setXYZ(i, p.x, p.y, p.z); if (q) A.iQ.setXYZW(i, q.x, q.y, q.z, q.w); else A.iQ.setXYZW(i, 0, 0, 0, 1);
    A.iS.setXY(i, sx, sy); col.setHex(hex); A.iC.setXYZ(i, col.r, col.g, col.b); A.iD.setXYZW(i, kind, T, life, Math.floor(Math.random() * 40)); A.iP.setXY(i, p0 || 0, 0);
    for (const n in A) A[n].needsUpdate = true;
    B.until = Math.max(B.until, T + life); B.m.visible = true;
  }
  const sq = new THREE.Quaternion();
  function sparks(p, dir, hex, n, speed, spread) {
    const f = fxq(); n = f >= 3 ? n : f === 2 ? Math.ceil(n * 0.6) : f === 1 ? Math.ceil(n * 0.3) : 0;
    for (let i = 0; i < n; i++) {
      const s = speed * (0.45 + Math.random() * 0.9) * 5;   // the shader's drag: a fifth of it is how far it flies
      sq.set((dir.x + (Math.random() - 0.5) * 2 * spread) * s * 0.35, (dir.y + (Math.random() - 0.15) * 1.4 * spread) * s * 0.35, (dir.z + (Math.random() - 0.5) * 2 * spread) * s * 0.35, 3 + Math.random() * 3);
      add(1, 4, p, sq, 0.16 + Math.random() * 0.2, 0.028, i % 3 ? hex : 0xffffff, 0.22 + Math.random() * 0.22);
    }
  }
  const hp = new THREE.Vector3(), hd = new THREE.Vector3();
  // a blow lands on something: o = {r (its radius), dir {x, z}, crit, fin, kill, col}
  S.hit = function (x, y, z, o) {
    hp.set(x, y, z); hd.set(o.dir ? o.dir.x : 0, 0.25, o.dir ? o.dir.z : 0);
    const big = o.fin ? 1.45 : o.crit ? 1.2 : 1, s = Math.min(1.9, Math.max(0.62, (o.r || 0.6) * 1.25)) * big, c = o.col || 0xffc21f;
    S.hits = (S.hits || 0) + 1;
    if (env.flash) env.flash(x, y, z, s * 1.15, o.crit ? 0xffd23f : c, o.fin ? 0.24 : 0.17);   // a 3D burst (cft-bits.js)
    else add(1, 0, hp, null, s, s, o.crit ? 0xffd23f : c, o.fin ? 0.2 : 0.14, Math.random() * 6.28);
    if (fxq() > 0) { quat(); add(1, 1, hp, q1, s * 1.15, s * 1.15, c, 0.24); }
    sparks(hp, hd, c, o.fin ? 18 : o.crit || o.kill ? 13 : 8, o.fin ? 5 : 3.6, 0.55);
    if (o.fin) {
      if (fxq() > 1) add(1, 5, hp, null, 1, 1, 0xffffff, 0.3, 1);
      v3.set(x, standAt(x, z) + 0.1, z); flatQ(x, z); add(0, 1, v3, q1, s * 2.0, s * 2.0, c, 0.42);
    }
    if (env.kick) env.kick(o.fin ? 6.5 : o.crit ? 4 : 1.8, 0);
  };
  function flatQ(x, z) {   // lying on the ground, along its slope
    const e = 0.5, sx = (standAt(x + e, z) - standAt(x - e, z)) / (2 * e), sz = (standAt(x, z + e) - standAt(x, z - e)) / (2 * e), L = 0.8;
    v2.set(-Math.max(-L, Math.min(L, sx)), 1, -Math.max(-L, Math.min(L, sz))).normalize(); return q1.setFromUnitVectors(v1.set(0, 0, 1), v2);
  }
  // the ground takes it: cracks, a ring, chips of street
  S.slam = function (x, z, r, hex) {
    const y = standAt(x, z); S.slams = (S.slams || 0) + 1;
    hp.set(x, y + 0.09, z); flatQ(x, z);
    if (Math.abs(y - player.pos.y) < 1.2) { add(0, 2, hp, q1, r, r, hex || 0xffc21f, 2.6); add(0, 1, hp, q1, r * 1.5, r * 1.5, 0xffffff, 0.4); }
    hd.set(0, 1.1, 0); hp.y += 0.15; sparks(hp, hd, 0xbdb6ad, 12, 3.2, 0.7);
    if (env.dust) env.dust(x, y, z);
    if (env.shake) env.shake(0.3);
  };

  S.tick = function (dt) {
    T += dt; uT.value = T; uAsp.value = camera.aspect || 1.6;
    for (const b of batches) if (b.m.visible && !b.keep && T > b.until) b.m.visible = false;
    trailMesh();
  };
  S.clear = function () { for (const b of batches) { for (let k = 0; k < b.cap; k++) b.at.iD.setXYZW(k, 0, -99, 0.01, 0); b.at.iD.needsUpdate = true; b.until = -1; b.m.visible = false; } trail.n = 0; cur = null; w = 0; };
  // the loading screen draws both shaders once (cft-world W.warmUp)
  S.warm = function (on) { for (const b of batches) { b.keep = on; b.m.visible = on; } tMesh.visible = on; if (on) tg.setDrawRange(0, 6); };
  S.live = () => batches.map(b => { let n = 0; for (let k = 0; k < b.cap; k++) { const a = T - b.at.iD.getY(k); if (a >= 0 && a < b.at.iD.getZ(k)) n++; } return n; });
  S.dispose = function () { for (const b of batches) b.m.geometry.dispose(); tg.dispose(); fMat.dispose(); tMat.dispose(); };
  return S;
}
// ------------------------------------------------------------------ the things in your hands (2026-12-25, toxic round 4:
// "my weapon is a cardboard box"). Rounded cartoon models, a few hundred to about 2,000 triangles, all made here: surfaces
// written as formulas, painted per vertex. The grip is the origin, the thing points along -z, its face looks up (+y); the
// lengths are those of the old boxes, so reach, swings and the ribbon (tipOf) fit. m = a cft-world Merge; low = half the points.
//   held(m, kind, low, col) -> true, or false when it has no model here (cft-world's boxes)
// surface classes (cft-gfx.js): 0 matte, 1 lacquer, 3 metal, 6 cloth, 9 plastic / rubber, 10 wood
const TAU = Math.PI * 2, hx = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255], sst = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const spow = (x, e) => Math.sign(x) * Math.pow(Math.abs(x), e);
function maker(m, low) {
  const cnt = n => low ? Math.max(3, Math.round(n * 0.55)) : n;
  // f(u, v) -> [x, y, z] (0..1 both); inn(u, v) = a point inside, so it knows which way is out; col = hex or (u, v, p) -> rgb
  function surf(nu, nv, f, inn, col, k) {
    nu = cnt(nu); nv = cnt(nv);
    const P = [], N = [], C = [], c0 = typeof col === 'number' ? hx(col) : null; let vote = 0;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = f(u, v), e = 0.004, vv = Math.max(e, Math.min(1 - e, v)), a = f(u - e, vv), b = f(u + e, vv), c = f(u, vv - e), d = f(u, vv + e);
      const ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2], bx = d[0] - c[0], by = d[1] - c[1], bz = d[2] - c[2];
      const n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx], l = Math.hypot(n[0], n[1], n[2]) || 1, q = inn ? inn(u, v) : [0, 0, 0];
      n[0] /= l; n[1] /= l; n[2] /= l; vote += Math.sign(n[0] * (p[0] - q[0]) + n[1] * (p[1] - q[1]) + n[2] * (p[2] - q[2]));
      P.push(p); N.push(n); C.push(c0 || col(u, v, p));
    }
    const s = vote < 0 ? -1 : 1, W1 = nu + 1;
    const put = i => { const p = P[i], n = N[i], c = C[i]; m.p.push(p[0], p[1], p[2]); m.n.push(n[0] * s, n[1] * s, n[2] * s); m.c.push(c[0], c[1], c[2]); m.mk.push(k || 0); };
    const tri = (a, b, c) => { const A = P[a], B = P[b], D = P[c]; if (Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]) < 1e-5 || Math.hypot(D[0] - B[0], D[1] - B[1], D[2] - B[2]) < 1e-5 || Math.hypot(A[0] - D[0], A[1] - D[1], A[2] - D[2]) < 1e-5) return; put(a); if (s > 0) { put(b); put(c); } else { put(c); put(b); } };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W1 + i; tri(a, a + 1, a + W1 + 1); tri(a, a + W1 + 1, a + W1); }
  }
  // a hose round a line in the y-z plane (x moves it sideways as a whole); r(v), closed at both ends when r goes to 0 there
  function tube(line, r, nu, nv, col, k, flat) {
    const R = typeof r === 'number' ? () => r : r, fl = flat || 1;
    surf(nu, nv, (u, v) => {
      const e = 0.01, a = line(Math.max(0, v - e)), b = line(Math.min(1, v + e)), dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dy, dz) || 1, c = line(v), q = R(v), t = u * TAU, n = Math.sin(t) * q * fl;
      return [c[0] + Math.cos(t) * q, c[1] - dz / l * n, c[2] + dy / l * n];
    }, (u, v) => line(v), col, k);
  }
  const rod = (z0, z1, r0, r1, col, k, nu, y, x) => { tube(v => [x || 0, y || 0, z0 + (z1 - z0) * v], v => r0 + (r1 - r0) * v, nu || 10, 1, col, k); disc(z0, r0, col, k, nu, y, x, 1); disc(z1, r1, col, k, nu, y, x, -1); };
  const disc = (z, r, col, k, nu, y, x, s) => surf(nu || 10, 1, (u, v) => [(x || 0) + Math.cos(u * TAU) * r * v, (y || 0) + Math.sin(u * TAU) * r * v, z], () => [x || 0, y || 0, z - s], typeof col === 'number' ? col : (u, v, p) => col(u, s > 0 ? 0 : 1, p), k);
  // turned on a lathe: pts [[r, a]...] smoothed or not, axis x | y | z, at (x, y, z)
  function lathe(pts, axis, at, nu, nv, col, k, hard) {
    const f = v => { const q = v * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(q)), t = q - i, a = pts[i], b = pts[i + 1]; if (hard) return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; const z = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 2)], g = n => 0.5 * (2 * a[n] + (b[n] - z[n]) * t + (2 * z[n] - 5 * a[n] + 4 * b[n] - c[n]) * t * t + (3 * a[n] - z[n] - 3 * b[n] + c[n]) * t * t * t); return [Math.max(0, g(0)), g(1)]; };
    const lay = (r, a, t) => axis === 'x' ? [at[0] + a, at[1] + Math.cos(t) * r, at[2] + Math.sin(t) * r] : axis === 'y' ? [at[0] + Math.cos(t) * r, at[1] + a, at[2] + Math.sin(t) * r] : [at[0] + Math.cos(t) * r, at[1] + Math.sin(t) * r, at[2] + a];
    surf(nu, nv, (u, v) => { const q = f(v); return lay(q[0], q[1], u * TAU); }, null, col, k);
  }
  // an egg or a soft box: half sizes, e = 1 egg .. 0.25 box with round edges; rx tips it nose down / up, ry turns it
  function blob(x, y, z, a, b, c, col, k, e, nu, nv, rx, ry) {
    const E = e || 1, cx = Math.cos(rx || 0), sx = Math.sin(rx || 0), cy = Math.cos(ry || 0), sy = Math.sin(ry || 0);
    surf(nu || 14, nv || 9, (u, v) => {
      const t = u * TAU, w = (v - 0.5) * Math.PI, cw = spow(Math.cos(w), E), X = a * cw * spow(Math.cos(t), E), Z = c * cw * spow(Math.sin(t), E), Y = b * spow(Math.sin(w), E);
      const Y2 = Y * cx - Z * sx, Z2 = Y * sx + Z * cx; return [x + X * cy + Z2 * sy, y + Y2, z - X * sy + Z2 * cy];
    }, () => [x, y, z], col, k);
  }
  // a flat shape with a round edge: pts = its outline [x, z] (closed, smoothed), h = half its thickness, mid = its middle
  function slab(pts, mid, y, h, round, nu, col, k, ny) {
    const n = pts.length, at = u => { const q = ((u % 1) + 1) % 1 * n, i = Math.floor(q), t = q - i, g = c => { const z = pts[(i + n - 1) % n][c], a = pts[i % n][c], b = pts[(i + 1) % n][c], d = pts[(i + 2) % n][c]; return 0.5 * (2 * a + (b - z) * t + (2 * z - 5 * a + 4 * b - d) * t * t + (3 * a - z - 3 * b + d) * t * t * t); }; return [g(0), g(1)]; };
    surf(nu, ny || 12, (u, v) => { const o = at(u), f = (Math.max(0.35, Math.min(0.65, v)) - 0.5) / 0.3 * Math.PI, q = v < 0.35 ? (1 - round) * v / 0.35 : v > 0.65 ? (1 - round) * (1 - v) / 0.35 : 1 - round + round * Math.cos(f); return [mid[0] + (o[0] - mid[0]) * q, y + h * Math.sin(f), mid[1] + (o[1] - mid[1]) * q]; }, (u, v) => { const o = at(u); return [mid[0] + (o[0] - mid[0]) * 0.5 * Math.min(1, v / 0.35, (1 - v) / 0.35), y, mid[1] + (o[1] - mid[1]) * 0.5 * Math.min(1, v / 0.35, (1 - v) / 0.35)]; }, col, k);
  }
  return { surf, tube, rod, disc, lathe, blob, slab };
}

const HELD = {
  // a red electric guitar, held by the neck like a club: two horns, a white scratch plate, pick-ups, knobs, frets, strings, pegs
  guitar(q) {
    const O = [[0.055, -0.5], [0.1, -0.455], [0.165, -0.44], [0.17, -0.52], [0.142, -0.62], [0.16, -0.71], [0.2, -0.8], [0.2, -0.91], [0.14, -1.0], [0, -1.035], [-0.14, -1.0], [-0.2, -0.91], [-0.2, -0.8], [-0.16, -0.7], [-0.145, -0.6], [-0.18, -0.48], [-0.185, -0.4], [-0.115, -0.42], [-0.055, -0.5]];
    const red = hx(0xf0322c), deep = hx(0x8a0f1c), hot = hx(0xff7a2a);
    q.slab(O, [0, -0.76], 0, 0.045, 0.16, 38, (u, v, p) => { const d = Math.min(1, Math.hypot(p[0] / 0.2, (p[2] + 0.78) / 0.29)); return mixc(mixc(hot, red, sst(0.15, 0.6, d)), deep, sst(0.74, 1.02, d)); }, 1, 14);
    q.slab([[0.045, -0.53], [0.12, -0.55], [0.1, -0.64], [0.12, -0.74], [0.155, -0.84], [0.09, -0.9], [0.02, -0.87], [-0.05, -0.86], [-0.075, -0.7], [-0.1, -0.52]], [0, -0.7], 0.047, 0.006, 0.08, 22, 0xfff6e6, 9, 7);   // the scratch plate
    for (const z of [-0.63, -0.75]) { q.blob(0, 0.058, z, 0.062, 0.013, 0.02, 0x1f1a3d, 9, 0.4, 12, 6); }
    q.blob(0, 0.058, -0.86, 0.066, 0.012, 0.014, 0xd8dde4, 3, 0.4, 12, 6);                                         // the bridge
    for (const [x, z] of [[0.125, -0.86], [0.12, -0.92], [0.075, -0.95]]) q.lathe([[0, 0.022], [0.017, 0.02], [0.019, 0.004], [0.021, 0]], 'y', [x, 0.048, z], 10, 3, 0xffc21f, 3, true);
    q.blob(0, 0.022, -0.2, 0.031, 0.024, 0.345, 0xd99a55, 10, 0.55, 12, 8);                                          // the neck, its board, frets and dots
    q.blob(0, 0.043, -0.235, 0.03, 0.01, 0.31, 0x5b3423, 10, 0.3, 8, 6);
    for (let i = 0; i < 9; i++) q.blob(0, 0.053, 0.03 - i * 0.062, 0.029, 0.0035, 0.0035, 0xe9edf2, 3, 0.6, 6, 4);
    for (const i of [2, 4, 6]) q.blob(0, 0.053, 0.061 - i * 0.062, 0.008, 0.003, 0.008, 0xfff6e6, 9, 1, 8, 4);
    q.slab([[0.03, 0.1], [0.05, 0.16], [0.055, 0.25], [0.035, 0.33], [-0.02, 0.36], [-0.062, 0.32], [-0.05, 0.22], [-0.032, 0.1]], [0, 0.22], 0.018, 0.018, 0.12, 22, 0xe8322c, 1, 8);   // the head
    for (let i = 0; i < 6; i++) { const x = i % 2 ? 0.066 : -0.07, z = 0.17 + (i >> 1) * 0.06; q.blob(x, 0.018, z, 0.016, 0.012, 0.012, 0xe9edf2, 3, 0.7, 8, 5); }
    for (const x of [-0.017, -0.006, 0.006, 0.017]) q.tube(v => [x, 0.061, 0.14 - v * 1.0], 0.0022, 4, 1, 0xf4f1ea, 3);
  },
  // a real baguette: tapered ends, crust that is darker below and at the tips, five slashes with the pale crumb showing
  baguette(q) {
    const crust = hx(0xd98f3a), dark = hx(0x9a5420), gold = hx(0xf0b45c), crumb = hx(0xffe9b8);
    const cut = (z, x) => { let c = 0; for (let i = 0; i < 5; i++) { const d = z - (0.02 - i * 0.165) + 0.06 + x * 1.1; c = Math.max(c, 1 - Math.min(1, Math.abs(d) / 0.034)); } return c; };
    q.tube(v => { const w = v * 2 - 1; return [0, 0.03 - 0.035 * w * w, 0.14 - v * 1.03]; }, v => { const w = Math.abs(v * 2 - 1), z = 0.14 - v * 1.03; return 0.066 * Math.pow(Math.max(0, 1 - Math.pow(w, 5)), 0.5) * (1 + 0.05 * Math.cos((z - 0.04) * 38)); }, 18, 56,
      (u, v, p) => { const up = Math.sin(u * TAU), w = Math.abs(v * 2 - 1), top = up < 0 ? 0 : sst(0.15, 0.6, up); void p; let c = mixc(mixc(dark, crust, sst(-1, 0.1, up)), gold, sst(0.35, 1, up) * 0.6); c = mixc(c, dark, sst(0.8, 1, w) * 0.75); return mixc(c, crumb, sst(0.25, 0.75, cut(p[2], p[0])) * top); }, 0);
    for (let i = 0; i < 5; i++) { const z = -0.04 - i * 0.165, w = Math.abs((0.14 - z) / 1.03 * 2 - 1); q.blob(0, 0.03 - 0.035 * w * w + 0.057, z, 0.046, 0.014, 0.017, crumbOf, 0, 1, 10, 6, 0, -0.72); }
  },
  // the rubber chicken, held by its feet: long neck, open beak, surprised eyes
  chicken(q) {
    const Y = 0xffd93d, R = 0xf0322c, O = 0xff8a1a;
    q.tube(v => [0, 0.01 - 0.02 * Math.sin(v * 3), -0.13 - v * 0.55], v => v < 0.55 ? 0.105 * Math.sqrt(Math.max(0, Math.sin(Math.min(1, v / 0.5) * Math.PI * 0.62) * 1.05)) : 0.0455 + 0.057 * Math.pow(Math.max(0, 1 - (v - 0.55) / 0.2), 2), 16, 22, (u, v) => mixc(hx(0xe9a91c), hx(Y), sst(-0.9, 0.4, Math.sin(u * TAU))), 9);
    q.blob(0, 0.018, -0.7, 0.062, 0.066, 0.072, Y, 9, 1, 14, 10);
    for (const s of [-1, 1]) { q.blob(s * 0.1, 0.0, -0.27, 0.02, 0.052, 0.085, 0xf7c21f, 9, 1, 10, 8, 0.35, s * 0.25); q.blob(s * 0.042, 0.052, -0.735, 0.023, 0.023, 0.023, 0xffffff, 9, 1, 10, 7); q.blob(s * 0.05, 0.057, -0.753, 0.01, 0.011, 0.01, 0x1f1a3d, 9, 1, 8, 6);
      q.tube(v => [s * (0.035 + 0.012 * v), -0.02, -0.17 + v * 0.27], v => 0.014 + 0.01 * Math.sin(v * 6), 8, 8, O, 9);
      for (let i = -1; i <= 1; i++) q.blob(s * 0.047 + i * 0.024, -0.022, 0.13 - Math.abs(i) * 0.012, 0.011, 0.009, 0.036, O, 9, 1, 8, 5, 0, i * 0.4); }
    q.lathe([[0.034, 0], [0.026, 0.045], [0, 0.092]], 'z', [0, 0, 0], 10, 5, O, 9); q.shift(0, 0.012, -0.76, Math.PI + 0.16);                       // beak, open: it is screaming
    q.lathe([[0.03, 0], [0.022, 0.035], [0, 0.07]], 'z', [0, 0, 0], 10, 5, O, 9); q.shift(0, -0.022, -0.752, Math.PI - 0.42);
    for (const [y, z, r] of [[0.092, -0.675, 0.021], [0.1, -0.705, 0.026], [0.09, -0.738, 0.02]]) q.blob(0, y, z, 0.013, r, r, R, 9, 1, 9, 7);
    q.blob(0, -0.062, -0.765, 0.014, 0.033, 0.017, R, 9, 1, 9, 7);
  },
  // a fat feather pillow: four pinched corners, blue ticking stripes, a piped seam
  pillow(q) {
    const W = hx(0xf3ecdc), B = hx(0x4f8fc8), X = 0.29, Z = 0.39, edge = (a, b) => [a * (1 - 0.13 * (1 - b * b)), b * (1 - 0.1 * (1 - a * a))];
    for (const s of [-1, 1]) q.surf(16, 18, (u, v) => { const a = u * 2 - 1, b = v * 2 - 1, e = edge(a, b), t = Math.pow(Math.max(0, (1 - a * a) * (1 - b * b)), 0.42); return [e[0] * X, s * t * 0.125 * (1 + 0.05 * Math.sin(a * 7 + b * 4)), e[1] * Z - 0.4]; }, () => [0, 0, -0.4], (u, v) => { const c = u * 9 % 1; return mixc(W, B, sst(0.62, 0.7, c) * (1 - sst(0.92, 1, c))); }, 6);
    q.surf(44, 6, (u, v) => { const n = ((u % 1) + 1) % 1 * 4, i = Math.floor(n) % 4, t = (n % 1) * 2 - 1, c = [[t, -1], [1, t], [-t, 1], [-1, -t]][i], e = edge(c[0], c[1]), a = v * TAU, l = Math.hypot(e[0], e[1]) || 1; return [e[0] * X + e[0] / l * Math.cos(a) * 0.013, Math.sin(a) * 0.013, e[1] * Z - 0.4 + e[1] / l * Math.cos(a) * 0.013]; }, (u, v) => { const n = ((u % 1) + 1) % 1 * 4, i = Math.floor(n) % 4, t = (n % 1) * 2 - 1, c = [[t, -1], [1, t], [-t, 1], [-1, -t]][i], e = edge(c[0], c[1]); void v; return [e[0] * X, 0, e[1] * Z - 0.4]; }, 0x5b8fc4, 6);
    q.blob(0, 0, 0.0, 0.05, 0.03, 0.05, 0xfffdf6, 6, 1, 10, 6);                                                         // the corner scrunched in your fist
  },
  // a pool noodle: foam with a groove, a hole at the end, and it droops
  noodle(q) {
    const G = hx(0x34d95f), D = hx(0x159a45), L = hx(0xa9f7b2), line = v => [0, 0.03 * Math.sin(v * 3.1), 0.1 - v * 1.5];
    q.tube(line, v => v < 0.012 || v > 0.988 ? 0.062 : 0.074, 18, 30, (u, v) => { const s = Math.abs((u * 6) % 1 - 0.5); return mixc(mixc(G, D, sst(0.36, 0.5, s)), L, sst(0.3, 1, Math.sin(u * TAU)) * 0.45 + (v > 0.9 ? 0.15 : 0)); }, 9);
    for (const v of [0, 1]) { const c = line(v), s = v ? -1 : 1; q.surf(18, 2, (a, b) => [c[0] + Math.cos(a * TAU) * (0.026 + 0.036 * b), c[1] + Math.sin(a * TAU) * (0.026 + 0.036 * b), c[2]], () => [c[0], c[1], c[2] - s], 0x8df09a, 9); q.surf(12, 1, (a, b) => [c[0] + Math.cos(a * TAU) * 0.027 * b, c[1] + Math.sin(a * TAU) * 0.027 * b, c[2] - s * 0.004], () => [c[0], c[1], c[2] - s], 0x0d5a2a, 0); }
  },
  // a paper straw as big as a flute, red and white all the way round
  straw(q) {
    const W = hx(0xffffff), R = hx(0xf0322c);
    q.tube(v => [0, 0.02, 0.1 - v * 0.74], 0.03, 16, 44, (u, v) => { const s = ((u + v * 5.5) % 1 + 1) % 1; return mixc(W, R, sst(0.46, 0.54, s) * (1 - sst(0.94, 1, s))); }, 1);
    for (const [z, s] of [[0.1, 1], [-0.64, -1]]) { q.surf(16, 1, (a, b) => [Math.cos(a * TAU) * (0.021 + 0.009 * b), 0.02 + Math.sin(a * TAU) * (0.021 + 0.009 * b), z], () => [0, 0.02, z - s], 0xffffff, 1); q.surf(12, 1, (a, b) => [Math.cos(a * TAU) * 0.021 * b, 0.02 + Math.sin(a * TAU) * 0.021 * b, z - s * 0.006], () => [0, 0.02, z - s], 0x5b1f26, 0); }
    q.blob(0, 0.026, -0.655, 0.019, 0.019, 0.019, 0xf4f1ea, 0, 1, 8, 6);                                              // the next spitball, half out
  },
  // a selfie stick: rubber grip with a red button, three chrome sections, a phone that is filming you
  selfie(q) {
    q.tube(v => [0, 0, 0.12 - v * 0.34], v => v < 0.02 || v > 0.98 ? 0.0001 : 0.031 + 0.005 * Math.cos(v * 50), 12, 26, 0x2b2540, 9);
    q.blob(0, 0.034, -0.03, 0.011, 0.008, 0.017, 0xf0322c, 9, 1, 8, 5);
    for (const [a, b, r] of [[-0.2, -0.75, 0.018], [-0.72, -1.25, 0.0145], [-1.22, -1.74, 0.011]]) { q.rod(a, b, r, r, 0xd8dde4, 3, 10); q.rod(a - 0.005, a - 0.05, r + 0.006, r + 0.006, 0x8f97a3, 3, 10); }
    q.blob(0, 0.015, -1.76, 0.036, 0.02, 0.026, 0x2b2540, 9, 0.5, 10, 6); q.blob(0, 0.315, -1.76, 0.03, 0.016, 0.026, 0x2b2540, 9, 0.5, 10, 6);
    const phone = (z, h, d, w, c, k) => q.blob(0, 0.165, z, w, h, d, c, k, 0.28, 20, 10);
    phone(-1.78, 0.155, 0.013, 0.085, 0xff5c8a, 1);
    q.surf(8, 14, (u, v) => [(u - 0.5) * 0.146, 0.03 + v * 0.27, -1.7655], () => [0, 0.165, -1.78], (u, v, p) => { const d = Math.hypot(p[0], (p[1] - 0.16)), m = Math.abs(d - 0.032) < 0.011 && p[1] < 0.15; return m ? hx(0x1f1a3d) : d < 0.055 ? hx(0xffd23f) : mixc(hx(0x6fd3ff), hx(0x9b7bff), v); }, 9);   // you, smiling
    q.blob(0, 0.32, -1.766, 0.03, 0.004, 0.003, 0x1f1a3d, 0, 0.6, 6, 4);
    for (const x of [-0.045, -0.015]) q.lathe([[0.012, 0], [0.012, 0.006], [0, 0.006]], 'z', [x, 0.28, -1.8], 8, 2, 0x1f1a3d, 1, true);
  },
  // a yo-yo the size of a dinner plate: two rounded halves with a star, the string wound between them, its loop on your finger
  yoyo(q) {
    const P = hx(0xff4f86), Y = hx(0xffd23f), W = hx(0xffffff), c = [0.03, 0, -0.08];
    for (const s of [-1, 1]) q.surf(30, 11, (u, v) => { const t = u * TAU, r = v < 0.75 ? v / 0.75 * 0.118 : 0.118 + 0.012 * Math.sin((v - 0.75) / 0.25 * Math.PI), a = v < 0.75 ? 0.074 - 0.03 * Math.pow(v / 0.75, 4) : 0.044 - (v - 0.75) / 0.25 * 0.036; return [c[0] + s * a, c[1] + Math.cos(t) * r, c[2] + Math.sin(t) * r]; }, () => [c[0] + s * 0.02, c[1], c[2]],
      (u, v) => { const r = v / 0.75, st = 0.44 + 0.2 * Math.cos(u * TAU * 5); return r < st ? Y : r < 0.86 ? P : r < 1 ? W : hx(0xd92e66); }, 1);
    q.lathe([[0, -0.012], [0.07, -0.012], [0.07, 0.012], [0, 0.012]], 'x', c, 18, 3, 0xf4f1ea, 6, true);
    q.surf(16, 6, (u, v) => { const t = u * TAU, a = v * TAU, r = 0.026 + 0.004 * Math.cos(a); return [0.004 * Math.sin(a), Math.cos(t) * r + 0.02, Math.sin(t) * r]; }, u => [0, Math.cos(u * TAU) * 0.026 + 0.02, Math.sin(u * TAU) * 0.026], 0xf4f1ea, 6);
  },
  // a frozen fish, held by the tail: blue back, silver belly, fins, a very surprised face, ice on top
  fish(q) {
    const back = hx(0x2f6f96), side = hx(0x9ccfe4), belly = hx(0xf3fbff), F = 0x3f86ad, prof = v => 0.135 * Math.pow(Math.sin(Math.pow(v, 0.8) * Math.PI), 0.8) * (0.62 + 0.55 * v) + 0.02 * (1 - v);
    q.surf(18, 26, (u, v) => { const t = u * TAU, r = prof(v); return [Math.cos(t) * r * 0.5, Math.sin(t) * r + 0.012 * Math.sin(v * 3), -0.05 - v * 0.8]; }, (u, v) => [0, 0.012 * Math.sin(v * 3), -0.05 - v * 0.8], (u, v) => { const s = Math.sin(u * TAU), sc = 0.06 * Math.sin(v * 90) * Math.cos(u * TAU * 9); let c = mixc(mixc(belly, side, sst(-0.75, -0.1, s)), back, sst(0.15, 0.7, s)); c = mixc(c, [1, 1, 1], Math.max(0, sc) * 3 * (v < 0.72 ? 1 : 0)); return Math.abs(v - 0.745 - 0.03 * s * s) < 0.018 ? back : c; }, 5);
    const fin = (pts, mid, tf) => { q.slab(pts, mid, 0, 0.012, 0.3, 14, F, 5, 6); q.stand(tf); };   // flat, then stood up on its edge
    fin([[0.0, -0.03], [0.05, 0.02], [0.13, 0.12], [0.1, 0.13], [0.0, 0.075], [-0.1, 0.13], [-0.13, 0.12], [-0.05, 0.02]], [0, 0.045], 0);
    fin([[0.1, -0.2], [0.185, -0.27], [0.17, -0.38], [0.12, -0.52], [0.09, -0.4]], [0.13, -0.36], 0);
    fin([[-0.1, -0.3], [-0.175, -0.29], [-0.17, -0.36], [-0.11, -0.42]], [-0.13, -0.34], 0);
    for (const s of [-1, 1]) { q.blob(s * 0.05, 0.035, -0.735, 0.02, 0.03, 0.03, 0xffffff, 1, 1, 10, 8); q.blob(s * 0.066, 0.036, -0.742, 0.008, 0.014, 0.014, 0x1f1a3d, 1, 1, 8, 6); q.blob(s * 0.066, -0.02, -0.55, 0.012, 0.028, 0.055, F, 5, 1, 8, 6, -0.4, s * 0.4); }
    q.surf(12, 6, (u, v) => { const t = u * TAU, a = v * TAU, r = 0.026 + 0.01 * Math.cos(a); return [Math.cos(t) * r * 0.8, Math.sin(t) * r + 0.002, -0.85 + 0.01 * Math.sin(a)]; }, u => [Math.cos(u * TAU) * 0.021, Math.sin(u * TAU) * 0.026, -0.85], 0xe58a8a, 5);   // oh
    for (const [x, y, z, r] of [[0.01, 0.13, -0.3, 0.05], [-0.02, 0.125, -0.42, 0.042], [0.02, 0.12, -0.52, 0.035], [0.05, 0.05, -0.2, 0.03]]) q.blob(x, y, z, r, r * 0.55, r * 1.1, 0xe6f8ff, 2, 0.6, 9, 6, 0.2, x * 20);
  },
  plunger(q) {
    q.tube(v => [0, 0, 0.12 - v * 0.98], v => v < 0.005 || v > 0.995 ? 0.0001 : v < 0.05 ? 0.036 : 0.026, 12, 22, (u, v) => mixc(hx(0xe0a45e), hx(0xb97836), 0.5 + 0.5 * Math.sin(u * 12 + v * 9)), 10);
    q.lathe([[0.03, 0.09], [0.045, 0.07], [0.05, 0.03], [0.1, 0.0], [0.158, -0.05], [0.172, -0.1], [0.165, -0.115], [0.14, -0.1], [0.05, -0.02], [0, -0.01]], 'z', [0, 0, -0.88], 20, 16, (u, v) => mixc(hx(0xe0402f), hx(0x7c1410), v > 0.72 ? 1 : sst(0.5, 0.62, v) * 0.25), 9);
  },
  pan(q) {
    q.lathe([[0, -0.02], [0.12, -0.02], [0.15, -0.012], [0.172, 0.03], [0.18, 0.034], [0.178, 0.026], [0.15, -0.004], [0.115, -0.008], [0, -0.008]], 'y', [0, 0, -0.42], 26, 14, (u, v) => v > 0.52 ? hx(0x4d4a5c) : hx(0x2b2838), 3);
    q.slab([[0.035, -0.26], [0.024, -0.12], [0.03, 0.06], [0.022, 0.12], [-0.022, 0.12], [-0.03, 0.06], [-0.024, -0.12], [-0.035, -0.26]], [0, -0.07], 0.016, 0.016, 0.3, 18, 0xe8432f, 9, 8);
    q.slab([[0.06, -0.36], [0.09, -0.43], [0.05, -0.5], [-0.02, -0.52], [-0.085, -0.46], [-0.07, -0.37], [-0.01, -0.34]], [0, -0.43], -0.004, 0.006, 0.3, 18, 0xffffff, 9, 6); q.blob(-0.005, 0.003, -0.43, 0.034, 0.02, 0.034, 0xffb81f, 1, 1, 12, 7);   // somebody's breakfast
  },
  // an umbrella, rolled up, hanging from its crook (its own frame: the crook at the origin, the tip straight down)
  furled(q, col) { const C = hx(col); brolly(q);
    q.surf(26, 14, (u, v) => { const t = u * TAU, y = -0.27 - v * 0.6, w = v < 0.1 ? 0.5 + v * 5 : 1 - Math.pow((v - 0.1) / 0.9, 1.6) * 0.8, r = (0.056 + 0.009 * Math.cos(t * 8 + v * 5)) * w; return [Math.cos(t) * r, y, Math.sin(t) * r]; }, (u, v) => [0, -0.27 - v * 0.6, 0], (u, v) => Math.abs(v - 0.32) < 0.04 ? hx(0xffffff) : mixc(C, hx(0x1f1a3d), 0.35 * sst(0.2, 0.9, 0.5 - 0.5 * Math.cos(u * TAU * 8 + v * 5))), 6); },
  // the same one open, facing -z: eight panels in two tones, scalloped edge, ribs inside
  open(q, col) {
    const C = hx(col), L = mixc(C, [1, 1, 1], 0.72), D = mixc(C, [0.12, 0.1, 0.24], 0.35), R = 0.5;
    const f = s => (u, v) => { const t = u * TAU, g = Math.abs(Math.cos(t * 4)), r = v * R * (1 - 0.07 * v * (1 - g)), b = v * v * 0.26 * (1 + 0.1 * (1 - g)) - 0.012 * s; return [Math.cos(t) * r, Math.sin(t) * r, -0.3 + b]; };
    q.surf(40, 9, f(1), () => [0, 0, 0.5], (u, v) => Math.floor(u * 8 + 0.0001 - (u >= 1 ? 1 : 0)) % 2 ? L : v > 0.93 ? D : C, 6);
    q.surf(24, 5, f(-1), () => [0, 0, -9], () => D, 6);
    for (let i = 0; i < 8; i++) { const t = (i + 0) / 8 * TAU, a = Math.cos(t), b = Math.sin(t); q.surf(4, 4, (u, v) => { const r = v * R * 0.98, w = (u - 0.5) * 0.012; return [a * r - b * w, b * r + a * w, -0.3 + v * v * 0.26 + 0.02]; }, () => [0, 0, -9], 0xd8dde4, 3); }
    q.rod(-0.39, 0.3, 0.015, 0.015, 0x2b2540, 1, 8); q.lathe([[0, -0.05], [0.013, -0.03], [0.02, 0]], 'z', [0, 0, -0.37], 10, 4, 0xffc21f, 3);
    const hook = v => v < 0.3 ? [0, 0, 0.28 + v * 0.4] : [0, -0.055 + 0.055 * Math.cos((v - 0.3) / 0.7 * 3.3), 0.4 + 0.055 * Math.sin((v - 0.3) / 0.7 * 3.3)];
    q.tube(hook, v => v < 0.01 || v > 0.99 ? 0.0001 : 0.018, 9, 18, 0xa8642f, 10);
  },
};
const crumbOf = (u, v, p) => { void p; return mixc(hx(0xffe9b8), hx(0xe9b25e), Math.abs(v - 0.5) < 0.12 ? 0.6 : 0); };
function brolly(q) {
  const hook = v => v < 0.25 ? [0, -0.24 + v * 0.8, 0.055] : [0, -0.04 + 0.055 * Math.sin((v - 0.25) / 0.75 * 3.5), 0.055 * Math.cos((v - 0.25) / 0.75 * 3.5)];
  q.tube(v => { const c = hook(v); return [0, c[1], c[2] - 0.055]; }, v => v < 0.01 || v > 0.99 ? 0.0001 : 0.019, 9, 20, 0xa8642f, 10);
  q.tube(v => [0, -0.2 - v * 0.78, 0], 0.012, 8, 2, 0xd8dde4, 3); q.lathe([[0.017, 0], [0.012, -0.05], [0, -0.09]], 'y', [0, -0.88, 0], 8, 4, 0xffc21f, 3);
}
function held(m, kind, low, col) {
  const f = Object.prototype.hasOwnProperty.call(HELD, kind) && HELD[kind]; if (!f) return false;
  const q = maker(m, low); let i0 = 0;
  // the last piece made: turned round x by a and moved there / stood up on its edge (x becomes y)
  const each = fn => { for (let i = i0; i < m.p.length; i += 3) { fn(m.p, i, 1); fn(m.n, i, 0); } };
  for (const n of ['surf', 'slab', 'lathe']) { const g = q[n]; q[n] = (...a) => { i0 = m.p.length; g(...a); }; }
  q.shift = (x, y, z, a) => { const c = Math.cos(a), s = Math.sin(a); each((A, i, mv) => { const Y = A[i + 1], Z = A[i + 2]; A[i] += x * mv; A[i + 1] = Y * c - Z * s + y * mv; A[i + 2] = Y * s + Z * c + z * mv; }); };
  q.stand = () => each((A, i) => { const X = A[i]; A[i] = -A[i + 1]; A[i + 1] = X; });
  f(q, col || 0x7b52c7); return true;
}
window.CFTStrike = { create, MV, CHAINS, held };
})();
