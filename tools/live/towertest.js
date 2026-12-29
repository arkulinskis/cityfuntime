// Tall buildings are solid (2026-12-28, the user: "tallest building around is hard to climb because it doesnt seem solid. i am
// clipping through it"): climbs the tallest buildings near you with the real controls, at the foot, below every edge and over the top,
// and counts the moments your body is inside a wall that is drawn. Run: game_test.py --towers (CFT_START="lat,lon" for another city).
window.__towOut = []; window.__towDone = false;
(async () => {
  const out = window.__towOut, T0 = Date.now(), ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const sleep = ms => new Promise(r => setTimeout(r, ms)), G = window.__cft, W = G.W, U = G.ui, p = W.player, F = G.fun;
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, outposts: false, snag: true }); delete window.CFT_TEST.campaign;
  const inR = (b, x, z) => { let s = false; for (const q of b.rings) { const n = q.length / 2; for (let i = 0, k = n - 1; i < n; k = i++) { const x1 = q[2 * k], z1 = q[2 * k + 1], x2 = q[2 * i], z2 = q[2 * i + 1]; if ((z2 > z) !== (z1 > z) && x < (x1 - x2) * (z - z2) / (z1 - z2) + x2) s = !s; } } return s; };
  const edge = (b, x, z) => { let d = 1e9; for (const q of b.rings) { const n = q.length / 2; for (let i = 0, k = n - 1; i < n; k = i++) { const ax = q[2 * k], az = q[2 * k + 1], dx = q[2 * i] - ax, dz = q[2 * i + 1] - az, L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t)); } } return d; };
  const all = () => { const r = []; for (const s of W.subsNear(p.pos.x, p.pos.z, 260)) for (const b of s.buildings) if (b.base != null && !b.gone) r.push(b); return r; };
  // the drawn wall your middle is in, 0.25 m or deeper
  const inWall = B => { const x = p.pos.x, z = p.pos.z, y = p.pos.y + 0.9; for (const b of B) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && y < b.base + b.h - 0.3 && y > (b.m > 0.5 ? b.base + b.m : b.lo) && inR(b, x, z) && edge(b, x, z) > 0.25) return b; return null; };
  try {
    U.closeAll(); G.rt.busy = false; W.controls.enabled = true; W.stam = { can: () => true, use: () => true };
    const far = []; W.registerAround(p.pos.x, p.pos.z, window.__towR || 900); for (const s of W.subsNear(p.pos.x, p.pos.z, window.__towR || 900)) for (const b of s.buildings) if (b.h >= 24 && b.area > 60) far.push(b);
    far.sort((a, b) => b.h - a.h); const raised = far.filter(b => b.m >= 2.5), picks = [...new Set(raised.slice(0, 5).concat(far.filter(b => b.m < 2.5).slice(0, 5)))];
    out.push('INFO ' + far.length + ' tall buildings or parts of one, ' + raised.length + ' of them stand on another part');
    let bad = 0, tops = 0, tried = 0;
    for (const b of picks) {
      if (Date.now() - T0 > 65000) { out.push('INFO out of time'); break; }
      W.teleport(b.cx, b.cz); for (let i = 0; i < 60 && b.base == null; i++) { await sleep(120); W.frame(0.03, { budget: 60, render: false }); } if (b.base == null) { out.push('INFO not built: ' + b.id); continue; }
      const B = all(), ring = b.p, sides = []; for (let i = 0, n = ring.length / 2; i < n; i++) { const j = (i + 1) % n, dx = ring[2 * j] - ring[2 * i], dz = ring[2 * j + 1] - ring[2 * i + 1], L = Math.hypot(dx, dz); if (L > 4) sides.push({ L, x: ring[2 * i] + dx / 2, z: ring[2 * i + 1] + dz / 2, nx: -dz / L, nz: dx / L }); }
      for (const s of sides) if (inR(b, s.x + s.nx * 0.3, s.z + s.nz * 0.3)) { s.nx = -s.nx; s.nz = -s.nz; }
      const top = b.base + b.h, lo = b.m > 0.5 ? b.base + b.m : b.lo, free = (s, y) => !B.some(o => o !== b && y < o.base + o.h && y > (o.m > 0.5 ? o.base + o.m : o.lo) - 1 && inR(o, s.x + s.nx, s.z + s.nz));
      const foot = q => Math.max(lo + 0.3, W.standAt(q.x + q.nx * 0.7, q.z + q.nz * 0.7)), S = sides.sort((a, c) => c.L - a.L), s = S.find(q => free(q, top - 5)), s1 = S.find(q => free(q, foot(q) + 0.5)); if (!s) { out.push('INFO no free side: ' + b.id); continue; }
      const climb = (s, y0, secs) => { p.climb = p.vault = null; p.vel.set(0, 0, 0); p.noClimb = p.noGrab = 0; W.teleport(s.x + s.nx * 0.7, s.z + s.nz * 0.7); p.pos.y = y0; p.vy = 0; p.grounded = false; p.fell = 0.2; W.cam.yaw = p.face = Math.atan2(s.nx, s.nz); W.input.f = 1; let deep = 0, up = y0, on = false;
        for (let i = 0; i < secs * 30; i++) { for (const m of F.monsters.slice()) F.removeMonster(m); G.stepSim(1); up = Math.max(up, p.pos.y); if (inWall(B)) deep++; if (p.grounded && Math.abs(p.pos.y - top) < 0.7) on = true; if (p.pos.y > top + 0.7) on = true; } /* (higher: already on the wall of the next part) */ W.input.f = 0; return { deep, up, on, y: p.pos.y, st: (p.grounded ? 'standing' : p.climb ? 'climbing' : 'falling') + ' ' + (p.pos.y - W.groundAt(p.pos.x, p.pos.z)).toFixed(1) + ' m up, roof ' + (W.roofAt(p.pos.x, p.pos.z, p.pos.y) == null ? 'none' : (W.roofAt(p.pos.x, p.pos.z, p.pos.y) - p.pos.y).toFixed(1)) }; };
      const y1 = s1 ? foot(s1) : 0, a = s1 ? climb(s1, y1, 2.5) : { deep: 0, up: 0 }, c = climb(s, top - 3.5, 4.5), on = c.on, name = Math.round(b.h) + ' m' + (b.m >= 2.5 ? ', stands ' + Math.round(b.m) + ' m up' : '');
      tried++; if (a.deep + c.deep > 2) bad++; if (on) tops++;
      out.push('INFO ' + name + ' (' + b.id + '): in the wall ' + a.deep + ' + ' + c.deep + ' moments, climbed ' + (a.up - y1).toFixed(1) + ' m (then ' + a.st + '), ' + (on ? 'got on top' : 'top missed by ' + (top - c.up).toFixed(1) + ' m, now at ' + (p.pos.y - top).toFixed(1)));
    }
    ok(tried > 0 && !bad, 'no tall building lets you into its walls (' + bad + ' of ' + tried + ' do)'); ok(tops === tried, 'the top of every one can be stood on (' + tops + ' of ' + tried + ')');
  } catch (err) { ok(false, 'crashed: ' + err.stack); }
  window.__towDone = true;
})();
