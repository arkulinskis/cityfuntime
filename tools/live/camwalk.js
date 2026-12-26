// The camera check (2026-12-25): walks along walls on several streets and counts how often you can't see yourself.
// window.__camWalk({walls, spots}) -> {hidden, covered, inWall, minBody, frames, jump, ms, awning, tree}: hidden = share of frames with under 20% of the
// body on the picture, covered = under 55%; inWall = the camera stood inside a building; jump = the biggest camera move in one frame
// on top of your own (m); ms = updateCamera per frame. It draws the city small, once with you in plain pink, and counts pixels.
// Used by camptest.js (--camp); by hand: paste it into the page, then __camWalk({walls: 12}). Needs a graphics card.
window.__camWalk = function (o) {
  o = Object.assign({ walls: 10, steps: 40, every: 5, w: 256, h: 144 }, o);
  const G = window.__cft, W = G.W, THREE = W.THREE, R = W.renderer, pp = W.player.pos, home = { x: pp.x, z: pp.z };
  const rt = new THREE.WebGLRenderTarget(o.w, o.h), px = new Uint8Array(o.w * o.h * 4), pink = new THREE.MeshBasicMaterial({ color: 0xff00ff, fog: false, toneMapped: false, side: THREE.DoubleSide });
  const count = () => { R.readRenderTargetPixels(rt, 0, 0, o.w, o.h, px); let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 240 && px[i + 1] < 12 && px[i + 2] > 240) n++; return n; };
  const seen = () => { // share of the body you see, and how many pixels all of it would be
    if (!W.avatar.visible) return [0, 0];
    const old = [], off = [], a0 = R.shadowMap.autoUpdate; W.avatar.traverse(m => { if (m.isMesh && m.visible) { old.push([m, m.material]); m.material = pink; } });
    // a faint beam of light in front of you only tints you: it doesn't count (it turns the pink into another colour)
    const faint = W.scene.children.filter(c => c.visible && c.isMesh && c.material && c.material.transparent && c.material.opacity < 0.6); faint.forEach(c => { c.visible = false; });
    R.shadowMap.autoUpdate = false; R.setRenderTarget(rt); R.clear(); R.render(W.scene, W.camera); const a = count(); faint.forEach(c => { c.visible = true; });
    for (const c of W.scene.children) if (c.visible && c !== W.avatar) { off.push(c); c.visible = false; }
    const bg = W.scene.background; W.scene.background = null; R.clear(); R.render(W.scene, W.camera); const b = count(); W.scene.background = bg;
    for (const c of off) c.visible = true; for (const [m, k] of old) m.material = k; R.setRenderTarget(null); R.shadowMap.autoUpdate = a0;
    return [b ? Math.min(1, a / b) : 0, b];
  };
  // what is in the way: every visible thing the line from the lens to your chest goes through
  const why = (wi, k, i, v) => {
    const c = W.camera.position, to = new THREE.Vector3(pp.x, pp.y + 0.9, pp.z), d = to.distanceTo(c), rc = new THREE.Raycaster(c.clone(), to.clone().sub(c).normalize(), 0, d); rc.camera = W.camera;
    let l = []; try { l = rc.intersectObjects(W.scene.children.filter(q => q !== W.avatar && q.visible), true); } catch (e) { l = [{ object: { type: 'error ' + e.message }, distance: 0 }]; }
    return { at: [wi, k, i], px: v[1], shown: W.avatar.visible, y: +(pp.y - W.groundAt(pp.x, pp.z)).toFixed(1), cam: +d.toFixed(2), camY: +(c.y - pp.y).toFixed(1), climb: !!W.player.climb, ride: W.ride().mode, cine: !!W.cine, near: G.rt.pickups.filter(q => Math.hypot(q.x - pp.x, q.z - pp.z) < 6).map(q => q.type), things: l.slice(0, 6).map(q => [+q.distance.toFixed(2), q.object.type, q.object.name || (q.object.geometry && q.object.geometry.type) || '', q.object.material && (q.object.material.type || 'many') + ' ' + (q.object.material.transparent ? 'see-through ' + q.object.material.opacity : 'solid'), q.object.parent && (q.object.parent.name || Object.keys(q.object.parent.userData || {}).slice(0, 6).join())]) };
  };
  // the walls: the longest side of the nearest buildings, walked from outside
  const walls = [];
  for (const b of W.standingNear(home.x, home.z, 220)) {
    if (walls.some(w => Math.hypot(w.mx - b.cx, w.mz - b.cz) < 40)) continue;
    const p = b.rings[0], n = p.length / 2; let L = 0, best = null;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, dx = p[2 * j] - p[2 * i], dz = p[2 * j + 1] - p[2 * i + 1], l = Math.hypot(dx, dz); if (l < Math.max(6, L)) continue;
      for (const s of [1, -1]) { const nx = -dz / l * s, nz = dx / l * s, mx = p[2 * i] + dx / 2, mz = p[2 * i + 1] + dz / 2; let ok = true; for (const d of [0.7, 1.6, 3]) for (const k of [0.15, 0.5, 0.85]) if (W.roofAt(p[2 * i] + dx * k + nx * d, p[2 * i + 1] + dz * k + nz * d) != null) ok = false; if (ok) { L = l; best = { x: p[2 * i], z: p[2 * i + 1], dx: dx / l, dz: dz / l, nx, nz, l, mx, mz }; } } }
    if (best) walls.push(best); if (walls.length >= o.walls) break;
  }
  const res = { walls: walls.length, frames: 0, hidden: 0, covered: 0, inWall: 0, minBody: 1, jump: 0, ms: 0, by: {} }; let sum = 0;
  // looking along the wall, half away from it, straight out of it (the camera is pushed into the bricks), and half into it
  const LOOK = { along: 0, half: 0.8, back: Math.PI / 2, into: -0.8 };
  walls.forEach((w, wi) => { for (const k in LOOK) {
    const c = Math.cos(LOOK[k]), s = Math.sin(LOOK[k]), fx = w.dx * c + w.nx * s, fz = w.dz * c + w.nz * s;
    W.teleport(w.x + w.dx * 1.2 + w.nx * 0.55, w.z + w.dz * 1.2 + w.nz * 0.55); W.player.vel.set ? W.player.vel.set(0, 0, 0) : 0; W.player.climb = null;
    W.cam.yaw = Math.atan2(-fx, -fz); W.cam.pitch = 0.32; W.cam.cur = W.cam.dist; W.controls.enabled = true; G.stepSim(12);
    let c0 = 0, last = null, h = 0, n = 0;
    for (let i = 0; i < o.steps; i++) {
      // walk along the wall whatever the camera looks at: turn the wish into camera axes
      const sy = Math.sin(W.cam.yaw), cy = Math.cos(W.cam.yaw); W.input.f = -(w.dx * sy + w.dz * cy) - (k === 'along' ? 0 : 0); W.input.r = w.dx * cy - w.dz * sy;
      if ((pp.x - w.x) * w.dx + (pp.z - w.z) * w.dz > w.l - 1) W.input.f = W.input.r = 0;
      const p0 = { x: pp.x, y: pp.y, z: pp.z }; G.stepSim(1); const q = W.camera.position;
      if (last) { const j = Math.hypot(q.x - last.x - (pp.x - p0.x), q.y - last.y - (pp.y - p0.y), q.z - last.z - (pp.z - p0.z)); if (j > res.jump) { res.jump = j; res.jumpAt = [wi, k, i, +c0.toFixed(2), +W.cam.cur.toFixed(2)]; } }
      c0 = W.cam.cur;
      last = q.clone(); const rf = W.roofAt(q.x, q.z);
      if (rf != null && q.y < rf) res.inWall++;
      if (i % o.every) continue;
      const v = seen(); res.frames++; n++; sum += v[0]; if (v[0] < 0.2) { res.hidden++; h++; if (!res.why || res.why.length < 2) (res.why = res.why || []).push(why(wi, k, i, v)); } if (v[0] < 0.55) res.covered++; res.minBody = Math.min(res.minBody, v[0]);
      if (o.log) res.log = (res.log || []).concat([[wi, k, i, +v[0].toFixed(2), v[1], +W.cam.cur.toFixed(2)]]);
    }
    W.input.f = W.input.r = 0; const a = res.by[k] || (res.by[k] = [0, 0]); a[0] += h; a[1] += n;
  } });
  // standing still under shop awnings and right behind trees (2026-12-25, toxic round 2): each spot looked at from several sides
  const spot = (name, x, z, yaws) => {
    for (const yaw of yaws) {
      W.teleport(x, z); W.player.climb = null; W.player.vel.set(0, 0, 0); W.cam.yaw = yaw; W.cam.pitch = 0.32; W.cam.cur = W.cam.dist; W.controls.enabled = true; G.stepSim(25);
      const v = seen(), a = res[name] || (res[name] = { n: 0, hidden: 0, covered: 0, min: 1, sum: 0 });
      a.n++; a.sum += v[0]; if (v[0] < 0.2) a.hidden++; if (v[0] < 0.55) a.covered++; a.min = Math.min(a.min, +v[0].toFixed(2));
      if (o.log) (a.log = a.log || []).push([+x.toFixed(1), +z.toFixed(1), +yaw.toFixed(2), +v[0].toFixed(2), +W.cam.cur.toFixed(2)]);
    }
  };
  const near = (l, f) => l.filter(f).sort((a, b) => Math.hypot(a.x - home.x, a.z - home.z) - Math.hypot(b.x - home.x, b.z - home.z)).slice(0, o.spots || 6);
  const aws = [...W.signs().values()].filter(s => s.wall && s.obj.userData.aw).map(s => ({ x: s.wall.x + s.wall.nx * 0.6, z: s.wall.z + s.wall.nz * 0.6, w: s.wall }));
  for (const q of near(aws, q => W.clearAt(q.x, q.z, 0.4) && W.clearAt(q.x + q.w.nx * 2, q.z + q.w.nz * 2, 0.5))) { const y = Math.atan2(q.w.nx, q.w.nz); spot('awning', q.x, q.z, [y, y + 0.8, y - 0.8, y + 1.5, y - 1.5, y + 2.4, y + Math.PI]); }
  const trees = []; for (let x = -60; x <= 60; x += 2) for (let z = -60; z <= 60; z += 2) { const e = W.propNear(home.x + x, home.z + z, 1.5); if (e && e.k === 'tree' && !trees.includes(e)) trees.push(e); }
  for (const e of near(trees, e => W.clearAt(e.x, e.z, 2.5))) for (const d of [0.7, 1.2, 2.2]) spot('tree', e.x, e.z + d, [Math.PI, Math.PI + 0.25]);   // the camera on the other side of the trunk
  if (W.testCamera) { const t = performance.now(); for (let i = 0; i < 2000; i++) W.testCamera(0.0005); res.ms = +((performance.now() - t) / 2000).toFixed(4); }
  for (const k of ['awning', 'tree']) if (res[k]) { res[k].seen = +(res[k].sum / res[k].n).toFixed(2); delete res[k].sum; }
  W.teleport(home.x, home.z); rt.dispose(); pink.dispose();
  res.inWall = +(res.inWall / (walls.length * 4 * o.steps)).toFixed(3); res.seen = +(sum / Math.max(1, res.frames)).toFixed(3);
  res.hidden = +(res.hidden / Math.max(1, res.frames)).toFixed(3); res.covered = +(res.covered / Math.max(1, res.frames)).toFixed(3); res.minBody = +res.minBody.toFixed(2); res.jump = +res.jump.toFixed(2);
  return res;
};

// Big things in the way (2026-12-25, toxic round 3): fights with large figments that come at you from the camera's side, and standing in
// what is left of a house. window.__camFight({kinds, houses, views}) -> per kind (and kind-front: right between the lens and you) {n, seen, hidden, covered, back}: shares of sampled views
// as above; back = the camera's average distance. house: the same among the pieces, at several seconds after it broke. van / car: a parked one
// between the lens and you; box: you stand in a house while it goes to pieces; foe = how much you see of a ball 3 m in front of you, inside = views with
// the lens in a car or in a solid piece. {vans: 0} / {box: 0} skip these.
window.__camFight = function (o) {
  o = Object.assign({ kinds: ['stoplight', 'gargoyle', 'brute'], secs: 14, houses: 4, w: 256, h: 144 }, o);
  const G = window.__cft, W = G.W, F = G.fun, THREE = W.THREE, R = W.renderer, pp = W.player.pos, home = { x: pp.x, z: pp.z };
  const rt = new THREE.WebGLRenderTarget(o.w, o.h), px = new Uint8Array(o.w * o.h * 4), pink = new THREE.MeshBasicMaterial({ color: 0xff00ff, fog: false, toneMapped: false, side: THREE.DoubleSide });
  const count = () => { R.readRenderTargetPixels(rt, 0, 0, o.w, o.h, px); let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 240 && px[i + 1] < 12 && px[i + 2] > 240) n++; return n; };
  const seen = who => {
    who = who || W.avatar; if (!who.visible) return 0;
    const old = [], off = [], a0 = R.shadowMap.autoUpdate; who.traverse(m => { if (m.isMesh && m.visible) { old.push([m, m.material]); m.material = pink; } });
    const faint = W.scene.children.filter(c => c.visible && c.isMesh && c.material && c.material.transparent && c.material.opacity < 0.6); faint.forEach(c => { c.visible = false; });
    R.shadowMap.autoUpdate = false; R.setRenderTarget(rt); R.clear(); R.render(W.scene, W.camera); const a = count(); faint.forEach(c => { c.visible = true; });
    for (const c of W.scene.children) if (c.visible && c !== who) { off.push(c); c.visible = false; }
    const bg = W.scene.background; W.scene.background = null; R.clear(); R.render(W.scene, W.camera); const b = count(); W.scene.background = bg;
    for (const c of off) c.visible = true; for (const [m, k] of old) m.material = k; R.setRenderTarget(null); R.shadowMap.autoUpdate = a0;
    return b ? Math.min(1, a / b) : 0;
  };
  const res = {}, add = (k, back) => { const v = seen(), a = res[k] || (res[k] = { n: 0, seen: 0, hidden: 0, covered: 0, back: 0 }); a.n++; a.seen += v; a.back += back; if (v < 0.2) a.hidden++; if (v < 0.55) a.covered++; };
  const well = () => { const f = G.save.fun; if (f) f.hp = 999; W.player.vel.set(0, 0, 0); };
  let spot = home; for (let r = 0, ok = false; r < 80 && !ok; r += 4) for (let a = 0; a < 6.28 && !ok; a += 0.4) { const x = home.x + Math.cos(a) * r, z = home.z + Math.sin(a) * r; if (W.clearAt(x, z, 7)) { spot = { x, z }; ok = true; } }
  for (const kind of o.kinds) {
    for (const m of F.monsters.slice()) F.removeMonster(m);
    W.teleport(spot.x, spot.z); W.cam.pitch = 0.32; W.cam.cur = W.cam.dist; W.controls.enabled = true; let m = null;
    for (let i = 0; i < o.secs * 30; i++) {
      const yaw = Math.floor(i / 60) * 0.9;
      if (i % 60 === 0) { if (m) F.removeMonster(m); W.cam.yaw = yaw; pp.x = spot.x; pp.z = spot.z; m = F.spawnMonster(kind, pp.x + Math.sin(yaw) * 2.6, pp.z + Math.cos(yaw) * 2.6, { lvl: 2, aggro: 30, event: 1e9 }); if (m) m.hp = m.mhp = 1e6; }
      well(); if (!o.still && i % 18 === 9) F.attack();
      G.stepSim(1); if (i % 60 >= 12 && i % 6 === 0) add(kind, W.cam.cur);
    }
    if (m) F.removeMonster(m);
    // the picture of the complaint: it stands right between the camera and you
    for (let i = 0; i < 24; i++) { W.cam.yaw = i * 0.7; pp.x = spot.x; pp.z = spot.z; const d = 1.3 + (i % 4) * 0.4; m = F.spawnMonster(kind, pp.x + Math.sin(W.cam.yaw) * d, pp.z + Math.cos(W.cam.yaw) * d, { lvl: 2, champ: i % 3 === 0, event: 1e9 }); if (!m) continue; const x = m.x, z = m.z; for (let k = 0; k < 24; k++) { m.stun = 9; m.x = x; m.z = z; well(); G.stepSim(1); } add(kind + '-front', W.cam.cur); F.removeMonster(m); }
  }
  const X = G.wreck, tried = new Set();
  if (X && o.houses) for (const b of W.standingNear(home.x, home.z, 160)) {
    if (tried.size >= o.houses) break; const st = X.styleOf(b); if (tried.has(st) || b.h > 14) continue;
    tried.add(st); for (const m of F.monsters.slice()) F.removeMonster(m);
    X.knock(b, { why: 'you', delay: 0, from: { x: b.cx + 6, z: b.cz } }); W.teleport(b.cx, b.cz); G.stepSim(30 * 3);
    for (let t = 0; t < 10; t++) { for (let k = 0; k < 6; k++) { W.teleport(b.cx + Math.cos(t * 2.4) * t * 0.6, b.cz + Math.sin(t * 2.4) * t * 0.6); well(); W.cam.yaw = k * Math.PI / 3; W.cam.pitch = 0.32; G.stepSim(12); add('house', W.cam.cur); add('house-' + st, W.cam.cur); } }
  }
  // parked vans and cars between the lens and you (toxic round 4): you, and a pink ball as big as a figment 3 m in front of you
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: 0x888888 })); W.scene.add(ball);
  const addBall = (k, yaw) => { ball.position.set(pp.x - Math.sin(yaw) * 3, pp.y + 1, pp.z - Math.cos(yaw) * 3); ball.updateMatrixWorld(true); const v = seen(ball), a = res[k]; a.foe = (a.foe || 0) + v; };
  const clearAll = () => { for (const m of F.monsters.slice()) F.removeMonster(m); };
  if (o.vans !== 0) {
    clearAll(); const L = []; for (let x = -90; x <= 90; x += 1.5) for (let z = -90; z <= 90; z += 1.5) { const c = W.carAt(home.x + x, home.z + z, 0); if (c && !L.includes(c)) L.push(c); }
    for (const kind of ['van', 'car']) for (const c of L.filter(q => !!q.van === (kind === 'van')).slice(0, o.vans || 6)) for (const [ux, uz, d] of [[c.ux, c.uz, 3.4], [-c.ux, -c.uz, 3.4], [-c.uz, c.ux, 2], [c.uz, -c.ux, 2]]) {
      const x = c.x + ux * d, z = c.z + uz * d; if (!W.clearAt(x, z, 0.5) || W.carAt(x, z, 0.4) || W.roofAt(c.x - ux * 4, c.z - uz * 4) != null || !W.clearAt(x + ux * 3, z + uz * 3, 1) || W.carAt(x + ux * 3, z + uz * 3, 1)) continue;   // (and the ball must stand free: a wall or the next car over it is not the camera's fault)
      for (const pitch of [0.02, 0.32]) { W.teleport(x, z); well(); W.cam.yaw = Math.atan2(-ux, -uz); W.cam.pitch = pitch; W.cam.cur = W.cam.dist; G.stepSim(20); add(kind, W.cam.cur); addBall(kind, W.cam.yaw); const q = W.camera.position, i = W.carAt(q.x, q.z, 0); if (i && q.y - W.groundAt(q.x, q.z) < (i.van ? 2.1 : 1.45)) res[kind].inside = (res[kind].inside || 0) + 1; }
    }
  }
  // you stand where a house goes to pieces: its boxes are all round you and the camera
  if (X && o.box !== 0) { let n = 0;
    for (const style of ['balloon', 'popcorn', 'jack', 'stage']) for (const b of W.standingNear(home.x, home.z, 200).filter(q => q.h < 12 && q.x1 - q.x0 > 6).slice(n, n += 2)) {
      clearAll(); const r = X.start(b, { style, why: 'you' }); if (!r) continue;
      for (let i = 0; i < 40; i++) { pp.x = b.cx; pp.z = b.cz; well(); W.cam.yaw = i * 0.5; W.cam.pitch = 0.2; G.stepSim(4); add('box', W.cam.cur); addBall('box', W.cam.yaw); if (X.test.boxed && X.test.boxed(W.camera.position)) res.box.inside = (res.box.inside || 0) + 1; }
      X.standUp(r, true);
    } }
  W.scene.remove(ball);
  for (const k in res) { const a = res[k]; if (a.foe != null) a.foe = +(a.foe / a.n).toFixed(2); for (const q of ['seen', 'back', 'hidden', 'covered']) a[q] = +(a[q] / a.n).toFixed(2); }
  W.teleport(home.x, home.z); rt.dispose(); pink.dispose(); return res;
};
