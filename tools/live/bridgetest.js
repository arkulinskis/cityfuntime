// Bridges and tunnels, walked and driven for real (2026-12-28, cft-levels.js). Run at a place that has some:
//   BRIDGE_EVAL=tools/live/bridgetest.js VIEWS=none CFT_GPU=1 python -I tools/live/bridge_shots.py stjacques,atwater OUTDIR
// Every bridge or tunnel within 260 m (longest first): from 12 m before it to 12 m after it, along its middle, on foot and by car; and under each deck.
//   jolt = the biggest jump of your feet in one frame off the slope of the way (m) · off = frames you were not on the deck / tunnel floor
//   stuck = you stopped before the end · camIn = frames with the camera inside a slab or tunnel wall · under = feet on the lower road below the deck
(() => {
  const G = window.__cft, W = G.W, L = W.levels, p = W.player, RIDES = (window.CFT_DATA || {}).VEHICLES || null; W.cine = null; G.ui.closeAll(); window.CFT_TEST.norender = true; window.CFT_TEST.calm = true;
  const out = { lines: 0, foot: [], car: [], under: [], bad: [] }, near = L.lifts.filter(r => !r.flat && !r.open && r.st && r.len > 14 && r.drive && r.w > 4).map(r => [r, L.at(r, r.len / 2)]).filter(q => Math.hypot(q[1][0], q[1][1]) < 260).sort((a, b) => b[0].len - a[0].len).slice(0, 7);
  out.lines = near.length;
  const ways = r => { const pts = [], a = L.at(r, 0), b = L.at(r, 0.5), c = L.at(r, r.len), d = L.at(r, r.len - 0.5), e = (q, w, k) => { const n = Math.hypot(q[0] - w[0], q[1] - w[1]) || 1; return [q[0] + (q[0] - w[0]) / n * k, q[1] + (q[1] - w[1]) / n * k]; };
    const air = r.at[0][1].gr.length ? 0 : 1; if (!air) pts.push(e(a, b, 12)); else pts.air = L.lineY(r, 0) + 0.2; for (let s = 0; s <= Math.min(r.len, 240); s += 2) pts.push(L.at(r, s)); if (r.len <= 240 && r.at[r.at.length - 1][1].gr.length) pts.push(e(c, d, 12)); return pts; };
  const here = () => ({ y: +p.pos.y.toFixed(1), g: +W.groundAt(p.pos.x, p.pos.z).toFixed(1), roof: W.roofAt(p.pos.x, p.pos.z), up: !!p.grounded, climb: !!p.climb, x: +p.pos.x.toFixed(1), z: +p.pos.z.toFixed(1), car: +Math.min(99, ...W.life.cars.map(c => Math.hypot(c.obj.position.x - p.pos.x, c.obj.position.z - p.pos.z))).toFixed(1), decks: (a => { L.eachAt(p.pos.x, p.pos.z, 0, (q, h, s) => a.push([q.tu ? 't' : 'b', Math.round(q.len), Math.round(s), +h.toFixed(2)])); return a; })([]) });
  const go = (r, car) => {
    const w = ways(r), n = w.length, res = { t: r.tu ? 'tunnel' : 'bridge', name: r.n || '', len: Math.round(r.len), jolt: 0, off: 0, frames: 0, camIn: 0, air: 0 }; let k = 1;
    W.teleport(w[0][0], w[0][1]); p.climb = p.vault = null; p.pos.y = w.air || W.groundAt(w[0][0], w[0][1]) + 0.02; W.input.f = W.input.b = W.input.l = W.input.r = 0; const y0 = p.pos.y; let last = null, still = 0;
    W.cam.yaw = Math.atan2(-(w[1][0] - w[0][0]), -(w[1][1] - w[0][1])); G.stepSim(4);
    for (let i = 0; i < 3000 && k < n; i++) {
      while (k < n && Math.hypot(w[k][0] - p.pos.x, w[k][1] - p.pos.z) < (car ? 5 : 1.6)) k++; if (k >= n) break;
      const q = w[Math.min(n - 1, k + (car ? 1 : 0))], yaw = Math.atan2(-(q[0] - p.pos.x), -(q[1] - p.pos.z)); W.cam.yaw = yaw; if (car) p.heading = p.face = yaw; W.input.f = 1; W.input.sprint = false; if (car && Math.abs(p.speed) > 14) W.input.f = 0;
      const a = { x: p.pos.x, y: p.pos.y, z: p.pos.z }; G.stepSim(1); res.frames++;
      const h = Math.hypot(p.pos.x - a.x, p.pos.z - a.z), dy = p.pos.y - a.y, j = Math.abs(last == null ? 0 : dy - last * h); if (p.grounded && j > res.jolt) { res.jolt = j; res.at = here(); res.from = +a.y.toFixed(2); }
      last = h > 0.01 ? Math.max(-0.4, Math.min(0.4, dy / h)) : last; if (!p.grounded) res.air++; still = h < 0.005 ? still + 1 : 0; if (still > 60) res.wait = still; if (still > 400) { res.stuck = here(); break; }
      const [s, d] = L.where(r, p.pos.x, p.pos.z); if (s > 2 && s < r.len - 2 && d < r.w / 2 && Math.abs(p.pos.y - L.y(r, p.pos.x, p.pos.z)) > 0.9) { res.off++; res.offAt = res.offAt || Object.assign(here(), { s: Math.round(s) }); }
      const c = W.camera.position; if (L.solid(c.x, c.y, c.z, 0) > 0) res.camIn++;
    }
    W.input.f = 0; res.jolt = +res.jolt.toFixed(2); if (k < n && !res.stuck) res.slow = [k, n]; return res;
  };
  const traffic = W.trafficAt; W.trafficAt = () => null;   // walking into a waiting bus is not what this is about
  for (const [r] of near) out.foot.push(go(r, false));
  const spec = RIDES && RIDES.car; if (spec) { W.setRide(Object.assign({}, spec, { kind: 'car' })); for (const [r] of near) out.car.push(go(r, true)); W.setRide({ mode: 'foot', walk: 4.6, run: 9, jump: 8.5, radius: 0.4 }); } else out.bad.push('no car spec');
  for (const [r] of near) if (!r.tu) for (let s = 4; s < r.len - 4; s += 6) { const m = L.at(r, s), g = W.groundAt(m[0], m[1]), y = L.y(r, m[0], m[1]); if (y - g < 3.4) continue; W.teleport(m[0], m[1]); p.pos.y = g + 0.02; p.vy = 0; p.grounded = true; G.stepSim(3); const y1 = p.pos.y; W.input.jump = true; p.vy = 9; p.grounded = false; let top = 0; for (let i = 0; i < 50; i++) { G.stepSim(1); top = Math.max(top, p.pos.y); } out.under.push([+(y - g).toFixed(1), +(y1 - g).toFixed(2), +(top - g).toFixed(1), +(p.pos.y - g).toFixed(2)]); break; }
  for (const k of ['foot', 'car']) for (const q of out[k]) if (q.stuck || q.off > 3 || q.jolt > 0.4 || q.wait || q.camIn > 5) out.bad.push(k + ' ' + JSON.stringify(q));
  W.trafficAt = traffic;
  const lv = { cars: 0, onDeck: 0, inTunnel: 0, float: 0, peds: 0 }; G.stepSim(200); for (const c of W.life.cars) { const o = c.obj.position; lv.cars++; const g = W.groundAt(o.x, o.z), f = L.floor(o.x, o.z, o.y + 0.6, g), e = Math.abs(o.y - (f ? f.y : g)); if (e > 0.8) { lv.float++; lv.at = [Math.round(o.x), Math.round(o.z), +o.y.toFixed(1), +g.toFixed(1), f && +f.y.toFixed(1)]; } if (o.y > W.groundAt(o.x, o.z) + 2) lv.onDeck++; if (o.y < W.groundAt(o.x, o.z) - 2) lv.inTunnel++; }
  out.foot = out.foot.map(q => q.t[0] + q.len + ' j' + q.jolt + ' off' + q.off + ' cam' + q.camIn); out.car = out.car.map(q => q.t[0] + q.len + ' j' + q.jolt + ' off' + q.off + ' cam' + q.camIn + ' air' + q.air); out.traffic = lv;
  const H = L.holes(-300, -300, 300, 300), inQ = (h, x, z) => { let a = 0; for (let i = 0; i < 8; i += 2) { const j = (i + 2) & 7; a += Math.sign((h[j] - h[i]) * (z - h[i + 1]) - (h[j + 1] - h[i + 1]) * (x - h[i])); } return Math.abs(a) === 4; };
  const st = W.statuesNear(0, 0, 300), wrong = st.filter(q => L.under(q.x, q.z, 0.3) || H.some(h => inQ(h, q.x, q.z)));   // no statue under a deck or over an open ramp
  out.statues = st.length + ' (' + wrong.length + ' in the way)'; if (wrong.length) out.bad.push('statues ' + JSON.stringify(wrong.slice(0, 3)));
  const bad = out.bad; out.bad = bad.length; return 'INFO bridgetest ' + JSON.stringify(out) + bad.map(b => '\n   ' + b).join('');
})()
