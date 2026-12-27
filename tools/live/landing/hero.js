// The cut-out hero (#landing): every move as separate pictures; tools/live/landing_pack.py picks the loops and packs them.
Object.defineProperty(W, 'capeWorn', { get: () => true, set() {} });
const q = W.randomWalkSpot(0, 0, 20, 260, (x, z, sg) => sg.car && sg.w >= 10 && Math.abs(sg.x2 - sg.x1) < Math.abs(sg.z2 - sg.z1) * 0.5) || W.nearestWalk(0, 0, 200);
let best = null; for (let h = 7; h < 17; h += 0.25) { LS.hour(h); LS.step(1); const d = W.skySun(), v = d.x * 0.9 - d.z * 0.4 - Math.abs(d.y - 0.45) * 0.5; if (!best || v > best.v) best = { v, h }; } LS.hour(best.h);
await LS.settle(1500);
const Z = 448, cut = (name, i, o) => LS.save(LS.cut(LS.me(), Object.assign({ yaw: 0, size: Z, tall: 2.9, foot: 0.12, angle: 0.5 }, o)), 'hero/' + name + '/' + String(i).padStart(3, '0') + '.png');
const home = () => { W.input.f = 0; W.input.sprint = false; W.input.jump = false; LS.holdJump = false; W.teleport(q.x, q.z, 0); W.player.vel.set(0, 0, 0); W.player.face = W.cam.yaw = 0; LS.clear(); LS.step(20); W.player.face = W.cam.yaw = 0; };
const roll = async (name, n, every, each, o) => { for (let i = 0; i < n; i++) { if (each) each(i); for (let k = 0; k < every; k++) { W.cam.yaw = 0; W.player.face = 0; LS.step(1); if (o && o.after) o.after(k); } await cut(name, i, o); } };
const gear = w => { s.equip.weapon = w; if (G.rpg && s.rpg) s.rpg.eq.weapon = null; };
const go = k => { W.input.f = 1; W.input.sprint = true; for (let i = 0; i < k; i++) { W.cam.yaw = 0; LS.step(1); } };
const MOVES = {
  run: async () => { go(40); await roll('run', 60, 2); },
  idle: async () => { LS.step(60); await roll('idle', 50, 4, null, { angle: 0.75 }); },
  jump: async () => { go(24); W.input.jump = true; await roll('jump', 34, 2, i => { if (i === 2) W.input.jump = false; }); },
  chicken: async () => { gear('w_chicken'); LS.step(20); await roll('chicken', 56, 2, i => { if (i === 0 || i === 13 || i === 26) G.attack(); }); },
  guitar: async () => { gear('w_guitar'); LS.step(20); await roll('guitar', 44, 2, i => { if (i === 0 || i === 19) G.attack(); }); },
  roll: async () => { gear(null); await roll('roll', 22, 2, i => { if (i === 0) W.dodge(0, -1, 0, true); }); },
  cheer: async () => { gear(null); await roll('cheer', 40, 2, null, { angle: 0.95, after: () => W.animate(W.myBody(), 0, 1 / 60, 'cheer') }); },
  glide: async () => { p.y += 26; W.player.grounded = false; W.player.vy = -4; W.input.f = 1; W.input.sprint = true; LS.holdJump = true; const air = () => { if (G.wild) G.wild.stam = 100; if (p.y < W.groundAt(p.x, p.z) + 10) p.y += 12; };
    for (let k = 0; k < 30; k++) { W.cam.yaw = 0; LS.step(1); air(); } await roll('glide', 30, 2, air, { tall: 3.6, foot: 0.35, up: 0.1, angle: 0.55 }); },
};
for (const k of PART ? PART.split(',') : Object.keys(MOVES)) { home(); await MOVES[k](); }
return best;
